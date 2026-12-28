'use client';

/**
 * Decidir sobre un área: qué cambia, qué sigue igual y a quién se avisa, antes de confirmar; el fundamento, que ve solo
 * Administración, y el texto que recibe el profesional.
 * - **Verificar y habilitar** son dos pedidos seguidos (`decisiones.ts`). Si el segundo no llega a hacerse, se dice que quedó
 *   verificada y se reintenta solo eso: nunca se verifica dos veces.
 * - **Si la situación cambió** desde que se abrió, BE no la pisa: se vuelve a leer, se muestra cómo está ahora y lo escrito queda.
 */
import { COPY_ADMINISTRACION, DECISIONES_CON_MENSAJE_OBLIGATORIO, LARGO_MAXIMO_DEL_FUNDAMENTO, LARGO_MAXIMO_DEL_MENSAJE, type AreaDeLaFicha, type DecisionAdministrativa, type DecisionRegistradaResponse, type ResultadoAdministrativo } from '@be/domain';
import { useId, useState, type FormEvent } from 'react';
import { apiAdministrativa } from '../../../../lib/api-administrativa';
import { algoCambio } from '../../datos/administracion';
import { Campo, Casilla } from '../../piezas/campo';
import { Falla } from '../../piezas/falla';
import { Cancelar, Ventana } from '../../piezas/ventana';
import { BotonQueManda, QuePasa } from '../piezas';
import { porQueNoSeHizo, useErrores, useMandar } from '../usar-mandar';
import { CORTA, estadoDe, queVaAPasar, seHabilitaJunto } from './decisiones';

const D = COPY_ADMINISTRACION.decision;
type Registrada = DecisionRegistradaResponse['data'];

export function Decidir({ profesionalId, profesional, area, decision, alCerrar, alDecidir }: { profesionalId: string; profesional: string; area: AreaDeLaFicha; decision: DecisionAdministrativa; alCerrar: () => void; alDecidir: (dice: string) => void }) {
  const id = useId();
  const { mandando, enDuda, quieto, mandar } = useMandar();
  const { formulario, errores, marcar } = useErrores<'fundamento' | 'mensaje'>();
  const [fundamento, setFundamento] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [quiereLasDos, setQuiereLasDos] = useState(true);
  const [falla, setFalla] = useState<string | null>(null);
  /** La versión del área que ya no era: con otra a la vista, ya se releyó. */
  const [choco, setChoco] = useState<string | null>(null);
  /** Se verificó y faltó habilitar: lo que queda es solo eso. */
  const [verificada, setVerificada] = useState<Registrada | null>(null);
  /** La que había al empezar: con otra a la vista, alguien la cambió mientras se escribía. */
  const [alEmpezar] = useState(area.version);
  const laCambiaron = !quieto && !verificada && area.version !== alEmpezar;
  const seHabilita = seHabilitaJunto(estadoDe(area), decision);
  const juntas = quiereLasDos && seHabilita;
  const deLaVerificada = verificada ? { ...area, ...verificada.scope } : null;
  const efecto = deLaVerificada ? queVaAPasar({ area: deLaVerificada, decision: 'GRANT_ENABLEMENT', profesional, juntas: false }) : queVaAPasar({ area, decision, profesional, juntas });
  const conMensaje = DECISIONES_CON_MENSAJE_OBLIGATORIO.has(decision);
  const nombre = COPY_ADMINISTRACION.nombreDeLaDecision;

  const decidir = (cual: DecisionAdministrativa, version: string, conTexto: boolean) => {
    const pedido = { expectedVersion: version, decision: cual, rationale: fundamento.trim(), ...(conTexto && mensaje.trim() ? { messageToProfessional: mensaje.trim() } : {}) };
    return mandar(pedido, (token, clave) => apiAdministrativa.decidir(token, profesionalId, area.scope, pedido, clave));
  };
  const listo = (que: string, r: Registrada) => {
    alDecidir([D.registrada(que), D.avisados(r.notified.professional, r.notified.linkedPeople)].filter(Boolean).join(' '));
    algoCambio();
  };
  function noQuedo(r: Extract<ResultadoAdministrativo<unknown>, { ok: false }>, version: string) {
    if (r.tipo === 'API') {
      if (['VERSION_CONFLICT', 'INVALID_STATE_TRANSITION', 'IDEMPOTENCY_KEY_REUSED'].includes(r.codigo)) {
        setVerificada(null);
        setChoco(version);
        return algoCambio();
      }
      if (r.codigo === 'RATIONALE_REQUIRED') return void marcar({ fundamento: D.faltaFundamento });
      if (r.codigo === 'VALIDATION_FAILED' && r.issues.some((i) => i.code === 'MESSAGE_TO_PROFESSIONAL_REQUIRED')) return void marcar({ mensaje: D.faltaMensaje });
      if (r.codigo === 'RESOURCE_NOT_FOUND') return setFalla(COPY_ADMINISTRACION.ficha.noDisponible);
    }
    setFalla(porQueNoSeHizo(r));
  }

  async function confirmar(e: FormEvent) {
    e.preventDefault();
    if (mandando || (!efecto && !enDuda)) return;
    setFalla(null);
    setChoco(null);
    if (marcar({ fundamento: fundamento.trim() ? undefined : D.faltaFundamento, mensaje: conMensaje && !mensaje.trim() ? D.faltaMensaje : undefined })) return;
    let hecha = verificada;
    if (!hecha) {
      const r = await decidir(decision, area.version, true);
      if (!r) return;
      if (!r.ok) return noQuedo(r, area.version);
      if (!juntas) return listo(nombre[decision], r.datos.data);
      hecha = r.datos.data;
      setVerificada(hecha);
    }
    const r = await decidir('GRANT_ENABLEMENT', hecha.scope.version, false);
    if (!r) return;
    if (r.ok) return listo('Verificar y habilitar', r.datos.data);
    noQuedo(r, hecha.scope.version);
  }

  const relei = area.version !== (choco ?? alEmpezar);
  const cerrar = () => {
    if (enDuda || verificada) algoCambio();
    alCerrar();
  };
  return (
    <Ventana
      titulo={efecto?.titulo ?? `${nombre[decision]} · ${profesional}`}
      enviando={mandando}
      sinGuardar={verificada ? 'la habilitación' : fundamento || mensaje ? 'la decisión' : null}
      enDuda={enDuda}
      alCerrar={cerrar}
      pie={
        <>
          <Cancelar />
          {efecto || enDuda ? <BotonQueManda forma={id} dice={efecto && juntas && !verificada ? efecto.confirmar : nombre[verificada ? 'GRANT_ENABLEMENT' : decision]} mandandoDice={D.registrando} mandando={mandando} peligro={CORTA.has(decision)} /> : null}
        </>
      }
    >
      <form ref={formulario} id={id} className="be-formulario" onSubmit={confirmar} noValidate>
        {verificada && !mandando ? <p className="be-aparte">El área quedó verificada. Falta concederle la habilitación: al reintentar se hace solo eso.</p> : null}
        {falla ? <Falla texto={falla} /> : null}
        {(choco && !enDuda) || laCambiaron ? (
          <div className="be-aparte" role="alert">
            <p>
              <strong>{D.conflictoTitulo}.</strong> {relei ? `${D.ahora(COPY_ADMINISTRACION.situacion[area.situation])} ${efecto ? 'Lo que escribiste sigue acá: si corresponde, confirmala de nuevo.' : 'Esta decisión ya no corresponde.'}` : 'Buscando cómo está ahora…'}
            </p>
          </div>
        ) : null}
        {efecto ? (
          <QuePasa
            partes={[
              { titulo: D.queCambia, cosas: efecto.cambia },
              { titulo: D.queSigueIgual, cosas: efecto.sigueIgual },
              { titulo: D.aQuienSeAvisa, cosas: efecto.avisos },
            ]}
          />
        ) : null}
        {seHabilita && !verificada ? (
          <Casilla marcada={quiereLasDos} alCambiar={setQuiereLasDos} deshabilitada={quieto} detalle="Sin esto queda verificada, y todavía no puede operar.">
            Habilitarlo también para operar en BE
          </Casilla>
        ) : null}
        {verificada ? null : <Campo etiqueta={D.mensaje} opcional={!conMensaje} ayuda={D.mensajeAyuda} valor={mensaje} alCambiar={setMensaje} error={errores.mensaje} maximo={LARGO_MAXIMO_DEL_MENSAJE} renglones={3} deshabilitado={quieto} />}
        <Campo etiqueta={D.fundamento} ayuda={D.fundamentoAyuda} valor={fundamento} alCambiar={setFundamento} error={errores.fundamento} maximo={LARGO_MAXIMO_DEL_FUNDAMENTO} renglones={3} deshabilitado={quieto} />
      </form>
    </Ventana>
  );
}
