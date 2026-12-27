'use client';

/**
 * Pedirle el vínculo a alguien que ya usa BE, con el código que ve en su cuenta. Decide ella: aceptar el vínculo y dar el acceso a sus
 * datos son dos cosas.
 * - Con varias áreas salen varios pedidos. Si alguno no salió, los demás quedan y se vuelve a mandar solo ese.
 * - Lo que no se pudo no dice por qué: contar que ese código no es de nadie sería decir quién usa BE.
 */
import { COPY_VINCULO, type Alcance } from '@be/domain';
import { useId, useRef, useState } from 'react';
import { Icono } from '../../../components/icono';
import { useAreasParaInvitar, usePedirUnVinculo } from '../datos/invitaciones';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { Campo } from '../piezas/campo';
import { Falla } from '../piezas/falla';
import { Cancelar, Listo, Ventana } from '../piezas/ventana';
import { AreasParaElegir } from './areas';
import { elCodigo, LARGO_DEL_CODIGO, queTieneDeMalo, type ComoQuedo } from './lectura';
import './invitar.css';

const NINGUNA: ReadonlyMap<Alcance, ComoQuedo> = new Map();

export function VentanaDePedir({ token, identidadId, sesionPerdida, alCerrar }: { token: string; identidadId: string; sesionPerdida: SesionPerdida; alCerrar: () => void }) {
  const id = useId();
  const campo = useRef<HTMLInputElement>(null);
  const { lectura, releer } = useAreasParaInvitar(token, sesionPerdida);
  const { pidiendo, pedir, releer: releerLoMandado } = usePedirUnVinculo(token, identidadId, sesionPerdida);
  const [codigo, setCodigo] = useState('');
  const [tocadas, setTocadas] = useState<readonly Alcance[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [falta, setFalta] = useState<string | null>(null);
  const [quedaron, setQuedaron] = useState(NINGUNA);
  const [listo, setListo] = useState(false);

  const areas = lectura.tipo === 'lista' ? lectura.valor : [];
  const marcadas = tocadas ?? areas.map((a) => a.scope.code as Alcance).filter((a) => a !== 'ANTROPOMETRIA' || areas.length === 1);
  const respuestas = [...quedaron.values()];
  const enDuda = respuestas.some((q) => q.enDuda);
  // De una que se desmarcó ya no hace falta decir que no salió.
  const noSalio = marcadas.map((a) => quedaron.get(a)).find((q) => q && !q.quedo)?.dice ?? null;

  const mandar = async () => {
    if (pidiendo || lectura.tipo !== 'lista') return;
    const malo = queTieneDeMalo(codigo, identidadId);
    setError(malo);
    setFalta(marcadas.length === 0 ? 'Marcá al menos un área.' : null);
    if (malo) campo.current?.focus();
    if (malo || marcadas.length === 0) return;
    const faltan = marcadas.filter((a) => !quedaron.get(a)?.quedo);
    // Se desmarcó la que no salía: lo demás ya está.
    if (faltan.length === 0) return setListo(true);
    const r = await pedir(elCodigo(codigo), faltan);
    if (!r) return;
    setQuedaron((antes) => new Map([...antes, ...r]));
    setListo(faltan.every((a) => r.get(a)?.quedo));
  };
  const otroPedido = () => {
    setCodigo('');
    setQuedaron(NINGUNA);
    setListo(false);
  };

  if (listo) {
    return (
      <Ventana
        titulo="Pedir un vínculo"
        bajada="La persona decide si lo acepta y, aparte, si te da el acceso a sus datos."
        ancho="chica"
        queMuestra="listo"
        alCerrar={alCerrar}
        pie={
          <>
            <button type="button" className="be-boton be-boton--secundario" onClick={otroPedido}>
              Pedir otro
            </button>
            <Listo />
          </>
        }
      >
        <ul className="be-por-hacer">
          {areas
            .filter((a) => quedaron.get(a.scope.code as Alcance)?.quedo)
            .map((a) => (
              <li key={a.scope.code}>
                <Icono nombre="tilde" tamano={20} />
                <p>
                  <strong>{a.scope.label}</strong>
                  <small>{quedaron.get(a.scope.code as Alcance)?.dice}</small>
                </p>
              </li>
            ))}
        </ul>
      </Ventana>
    );
  }
  const conAlgo = respuestas.length > 0;
  return (
    <Ventana
      titulo="Pedir un vínculo"
      bajada="A alguien que ya usa BE, con el código que ve en su cuenta."
      ancho="chica"
      queMuestra="escribir"
      enfocar={campo}
      enviando={pidiendo}
      sinGuardar={codigo.trim() ? 'el pedido de vínculo' : null}
      enDuda={enDuda}
      alCerrar={() => {
        if (enDuda) void releerLoMandado();
        alCerrar();
      }}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={`${id}-pedido`} className="be-boton" aria-disabled={pidiendo || lectura.tipo !== 'lista'}>
            {pidiendo ? COPY_VINCULO.enviando : enDuda ? 'Reintentar' : 'Enviar el pedido'}
          </button>
        </>
      }
    >
      <form
        id={`${id}-pedido`}
        className="be-formulario"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void mandar();
        }}
      >
        {noSalio && !pidiendo ? <Falla texto={noSalio} /> : null}
        <Campo
          etiqueta="Su código de vínculo"
          ayuda={COPY_VINCULO.ayudaIdentificador}
          error={error}
          valor={codigo}
          // Pegado puede traer espacios: se limpia al mandarlo.
          maximo={LARGO_DEL_CODIGO + 24}
          alCambiar={(v) => {
            setCodigo(v);
            setError(null);
            // Es otra persona: lo que se pidió era de la anterior.
            if (elCodigo(v) !== elCodigo(codigo)) setQuedaron(NINGUNA);
          }}
          alSalir={() => (codigo.trim() ? setError(queTieneDeMalo(codigo, identidadId)) : undefined)}
          referencia={campo}
          deshabilitado={pidiendo || conAlgo}
        />
        {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'las áreas en las que trabajás')} reintentar={releer} /> : null}
        {lectura.tipo === 'cargando' ? <span className="be-espera be-invitar-espera" aria-hidden="true" /> : null}
        {lectura.tipo === 'lista' && areas.length === 0 ? <p className="be-vacio">Tu cuenta todavía no está habilitada en ningún área.</p> : null}
        {areas.length > 0 ? (
          <AreasParaElegir
            titulo="Qué le pedís compartir"
            areas={areas.map((a) => ({ area: a.scope.code as Alcance, nombre: a.scope.label }))}
            marcadas={marcadas}
            alTocar={(a) => {
              setFalta(null);
              setTocadas(marcadas.includes(a) ? marcadas.filter((x) => x !== a) : [...marcadas, a]);
            }}
            quietas={pidiendo}
            solaAntropometria
            // Si no salió ninguno, ya lo dice el aviso de arriba.
            quedaron={respuestas.some((q) => q.quedo) ? quedaron : NINGUNA}
          />
        ) : null}
        {falta ? <Falla texto={falta} /> : null}
        {conAlgo && !pidiendo ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto be-invitar-otro" onClick={otroPedido}>
            Escribir otro código
          </button>
        ) : null}
      </form>
    </Ventana>
  );
}
