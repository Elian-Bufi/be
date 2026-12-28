'use client';

/**
 * Una incidencia: lo que contó quien la avisó, en qué está y toda su historia. Se abre al costado, sin perder la lista.
 * - **Cada cambio lleva su motivo,** que ve solo Administración. Al resolverla hay que responderle a quien la avisó.
 * - **Quien la cambia la tiene a cargo.** Si otra persona la cambió mientras tanto, BE no la pisa: se vuelve a leer y se decide de
 *   nuevo, con lo escrito en su lugar.
 */
import { LARGO_MAXIMO_DE_LA_RESPUESTA_DE_INCIDENCIA, LARGO_MAXIMO_DEL_MOTIVO_DE_INCIDENCIA, type EstadoDeIncidencia } from '@be/domain';
import { useId, useState, type FormEvent } from 'react';
import { apiAdministrativa } from '../../../../lib/api-administrativa';
import { fecha } from '../../../../lib/formato';
import { algoCambio, useIncidencia, type IncidenciaEntera } from '../../datos/administracion';
import { textoDelPorQue } from '../../datos/usar-estante';
import { Campo } from '../../piezas/campo';
import { Falla } from '../../piezas/falla';
import { NoEsta } from '../../piezas/no-esta';
import { Novedad } from '../../piezas/novedad';
import { Parte } from '../../piezas/parte';
import { Segmento } from '../../piezas/segmento';
import { Cancelar, Ventana } from '../../piezas/ventana';
import { CATEGORIA, ESTADO, haceCuanto } from '../cola';
import { BotonQueManda, Cita } from '../piezas';
import { INCIDENCIAS } from '../secciones';
import { porQueNoSeHizo, useErrores, useMandar } from '../usar-mandar';

type Cambio = 'tomar' | 'resolver' | 'devolver' | 'reabrir';
const CAMBIO: Readonly<Record<Cambio, { readonly boton: string; readonly titulo: string; readonly a: readonly EstadoDeIncidencia[]; readonly mandando: string; readonly quedo: string }>> = {
  tomar: { boton: 'Tomarla', titulo: 'Tomar la incidencia', a: ['IN_PROGRESS'], mandando: 'Tomándola…', quedo: 'La tomaste: está en curso y a tu cargo.' },
  resolver: { boton: 'Resolver', titulo: 'Resolver la incidencia', a: ['RESOLVED'], mandando: 'Resolviendo…', quedo: 'Quedó resuelta. Quien la avisó ve tu respuesta en su cuenta.' },
  devolver: { boton: 'Volver a abierta', titulo: 'Volverla a abierta', a: ['OPEN'], mandando: 'Guardando…', quedo: 'Volvió a las abiertas.' },
  reabrir: { boton: 'Reabrir', titulo: 'Reabrir la incidencia', a: ['IN_PROGRESS', 'OPEN'], mandando: 'Reabriendo…', quedo: 'Se reabrió. Quien la avisó ve que se está viendo otra vez.' },
};
/** Lo que se puede hacer en cada estado: primero, el paso que sigue. */
const SE_PUEDE: Readonly<Record<EstadoDeIncidencia, readonly Cambio[]>> = { OPEN: ['tomar', 'resolver'], IN_PROGRESS: ['resolver', 'devolver'], RESOLVED: ['reabrir'] };

export function IncidenciaAbierta({ id, hoy, alCerrar }: { id: string; hoy: string; alCerrar: () => void }) {
  const { lectura, releer } = useIncidencia(id);
  const [cambiando, setCambiando] = useState<Cambio | null>(null);
  const [quedo, setQuedo] = useState<string | null>(null);
  if (lectura.tipo === 'falla' && lectura.motivo === 'NO_ESTA') return <NoEsta que="esa incidencia" puedeSer="que se haya borrado" todos={`${INCIDENCIAS}?estado=todas`} enFemenino reintentar={null} alCerrar={alCerrar} />;
  const i = lectura.tipo === 'lista' ? lectura.valor : null;
  return (
    <>
      <Ventana
        titulo={i ? CATEGORIA[i.category] : 'Incidencia'}
        bajada={i ? `${i.reporter.email ?? 'Una cuenta sin correo de acceso'} · avisó ${haceCuanto(i.createdAt, hoy)}` : null}
        ancho="cajon"
        enLaDireccion
        alCerrar={alCerrar}
        pie={
          i
            ? SE_PUEDE[i.state].map((c, n) => (
                <button key={c} type="button" className={`be-boton${n > 0 || c === 'reabrir' ? ' be-boton--secundario' : ''}`} aria-haspopup="dialog" onClick={() => setCambiando(c)}>
                  {CAMBIO[c].boton}
                </button>
              ))
            : null
        }
      >
        <Novedad dice={quedo} />
        {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'esa incidencia')} reintentar={() => releer(true)} /> : null}
        {lectura.tipo === 'lista' && lectura.sinActualizar ? <Falla texto="No se pudo actualizar: puede haber cambiado." reintentar={() => releer(true)} /> : null}
        {i ? <LoQueSeSabe incidencia={i} /> : lectura.tipo === 'cargando' ? <span className="be-espera be-admin-que-viene" /> : null}
      </Ventana>
      {i && cambiando ? (
        <Cambiar
          key={cambiando}
          incidencia={i}
          cambio={cambiando}
          alCerrar={() => setCambiando(null)}
          alCambiar={() => {
            setQuedo(CAMBIO[cambiando].quedo);
            setCambiando(null);
          }}
        />
      ) : null}
    </>
  );
}

function LoQueSeSabe({ incidencia: i }: { incidencia: IncidenciaEntera }) {
  return (
    <>
      <p className="be-admin-en-que-esta">
        <span className="be-admin-situacion" data-como={i.state === 'OPEN' ? 'espera' : i.state === 'IN_PROGRESS' ? 'en-curso' : 'opera'}>
          {ESTADO[i.state]}
        </span>
        <span className="be-nota">{i.assignee ? (i.state === 'RESOLVED' ? `La resolvió ${i.assignee.name}` : i.state === 'OPEN' ? `La cambió por última vez ${i.assignee.name}` : `A cargo de ${i.assignee.name}`) : 'Nadie la tomó todavía'}</span>
      </p>
      <Cita de="Lo que contó">{i.description}</Cita>
      {i.response ? <Cita de="Lo último que se le respondió">{i.response}</Cita> : null}
      <Parte titulo="Historia">
        {i.history.length === 0 ? (
          <p className="be-nota">Se avisó el {fecha(i.createdAt)}. Todavía no tuvo cambios.</p>
        ) : (
          <ol className="be-admin-historia">
            {[...i.history].reverse().map((c) => (
              <li key={c.number}>
                <p>
                  <strong>
                    De {ESTADO[c.from].toLowerCase()} a {ESTADO[c.to].toLowerCase()}
                  </strong>
                </p>
                <p className="be-nota">
                  {fecha(c.at)} · {c.administrator.name}
                </p>
                <Cita de="Motivo interno">{c.reason}</Cita>
                {c.response ? <Cita de="Se le respondió">{c.response}</Cita> : null}
              </li>
            ))}
            <li>
              <p>
                <strong>Se avisó</strong>
              </p>
              <p className="be-nota">{fecha(i.createdAt)}</p>
            </li>
          </ol>
        )}
      </Parte>
    </>
  );
}

function Cambiar({ incidencia: i, cambio, alCerrar, alCambiar }: { incidencia: IncidenciaEntera; cambio: Cambio; alCerrar: () => void; alCambiar: () => void }) {
  const id = useId();
  const { titulo, a, boton, mandando: mandandoDice } = CAMBIO[cambio];
  const { mandando, enDuda, quieto, mandar } = useMandar();
  const { formulario, errores, marcar } = useErrores<'motivo' | 'respuesta'>();
  const [estado, setEstado] = useState<EstadoDeIncidencia>(a[0]!);
  const [motivo, setMotivo] = useState('');
  const [respuesta, setRespuesta] = useState('');
  const [falla, setFalla] = useState<string | null>(null);
  /** La versión que otra persona cambió: con una más nueva a la vista, ya se releyó. */
  const [choco, setChoco] = useState<string | null>(null);
  /** La que había al empezar: con otra a la vista, alguien la cambió mientras se escribía. */
  const [alEmpezar] = useState(i.version);
  const laCambiaron = i.version !== alEmpezar;
  const resuelve = estado === 'RESOLVED';
  const yaEstaAsi = i.state === estado && !enDuda;

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (mandando || yaEstaAsi) return;
    setFalla(null);
    if (marcar({ motivo: motivo.trim() ? undefined : 'Escribí el motivo del cambio.', respuesta: resuelve && !respuesta.trim() ? 'Para resolverla, escribí la respuesta para quien la avisó.' : undefined })) return;
    setChoco(null);
    const pedido = { state: estado, reason: motivo.trim(), ...(respuesta.trim() ? { response: respuesta.trim() } : {}), expectedVersion: i.version };
    const r = await mandar(pedido, (token, clave) => apiAdministrativa.cambiarEstadoDeIncidencia(token, i.incidentId, pedido, clave));
    if (!r) return;
    if (r.ok) {
      alCambiar();
      return algoCambio();
    }
    if (r.tipo === 'API' && (r.codigo === 'VERSION_CONFLICT' || r.codigo === 'INVALID_STATE_TRANSITION')) {
      setChoco(i.version);
      return algoCambio();
    }
    if (r.tipo === 'API' && r.codigo === 'VALIDATION_FAILED' && marcar(r.issues.some((x) => x.path === 'response') ? { respuesta: 'Revisá la respuesta.' } : { motivo: 'Revisá el motivo.' })) return;
    setFalla(porQueNoSeHizo(r));
  }

  return (
    <Ventana
      titulo={titulo}
      enviando={mandando}
      sinGuardar={motivo || respuesta ? 'el cambio' : null}
      enDuda={enDuda}
      alCerrar={() => {
        if (enDuda) algoCambio();
        alCerrar();
      }}
      pie={
        <>
          <Cancelar />
          {yaEstaAsi ? null : <BotonQueManda forma={id} dice={boton} mandandoDice={mandandoDice} mandando={mandando} />}
        </>
      }
    >
      <form ref={formulario} id={id} className="be-formulario" onSubmit={guardar} noValidate>
        {falla ? <Falla texto={falla} /> : null}
        {!enDuda && (choco || laCambiaron) ? (
          <p className="be-aparte" role="alert">
            {i.version === choco ? 'Alguien la cambió mientras la mirabas. Buscando cómo está ahora…' : `Alguien la cambió mientras la mirabas: ahora está ${ESTADO[i.state].toLowerCase()}${i.assignee && i.state === 'IN_PROGRESS' ? ` y a cargo de ${i.assignee.name}` : ''}. ${yaEstaAsi ? 'No hace falta este cambio.' : 'Lo que escribiste sigue acá: si corresponde, mandalo igual.'}`}
          </p>
        ) : null}
        {a.length > 1 ? <Segmento etiqueta="Cómo queda" valor={estado} opciones={a.map((x) => ({ valor: x, texto: ESTADO[x] }))} alElegir={(x) => (quieto ? undefined : setEstado(x))} /> : null}
        <Campo etiqueta="Respuesta para quien la avisó" opcional={!resuelve} ayuda="La lee en su cuenta." valor={respuesta} alCambiar={setRespuesta} error={errores.respuesta} maximo={LARGO_MAXIMO_DE_LA_RESPUESTA_DE_INCIDENCIA} renglones={3} deshabilitado={quieto} />
        <Campo etiqueta="Motivo interno" ayuda="Qué se hizo, o qué falta. Lo ve solo Administración." valor={motivo} alCambiar={setMotivo} error={errores.motivo} maximo={LARGO_MAXIMO_DEL_MOTIVO_DE_INCIDENCIA} renglones={2} deshabilitado={quieto} />
      </form>
    </Ventana>
  );
}
