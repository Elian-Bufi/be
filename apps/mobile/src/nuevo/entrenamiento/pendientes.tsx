/**
 * Los días del plan (DL-137): lo que quedó pendiente, con lo que se puede hacer con cada una, y lo que viene. Pendiente no es
 * una falta: se hace hoy, se cuenta que se hizo ese día o se saltea, y saltearla se confirma.
 */
import { COPY, COPY_AGENDA_DE_ENTRENAMIENTO as AG, type Ocurrencia, type Resultado } from '@be/domain';
import { useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { useEntrenamientoLocal } from '../../entrenamiento-en-curso';
import { useClaveDeIntento } from '../../intento';
import type { Ir } from '../../navegacion';
import { AvisoDeEntrenamientoEnCurso, MOTIVO_ANTES_DE_INICIAR, saltearSesion, useAbrirOcurrencia } from '../../pantallas/entrenamiento';
import { aRegistroRapido } from '../../pantallas/registro-rapido';
import { preguntar } from '../../preguntas';
import { TEXTOS_DEL_REGISTRO_RAPIDO } from '../../registro-rapido';
import { sePuedeIniciar, type EnCurso } from '../../sesion-en-curso';
import { Boton } from '../boton';
import { Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';
import { Falla } from './acciones';
import type { Agenda, AlPerderLaSesion } from './lecturas';

interface Comun {
  readonly token: string;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly accesoRetirado: (r: Resultado<unknown>) => boolean;
  readonly ir: Ir;
  readonly alSaltear: () => void;
  readonly enCurso: EnCurso | null;
}

/** Los nombres salen de las sesiones de «Hoy», que trae todas las del plan. */
export function TusDias({ agenda, plan, hoy, primera, ...comun }: Comun & { readonly agenda: Agenda; readonly plan: readonly Ocurrencia[]; readonly hoy: string; readonly primera: boolean }) {
  const laDe = (sessionId: string) => plan.find((o) => o.plannedSession.sessionId === sessionId);
  const pendientes = agenda.pending.flatMap((p) => {
    const deHoy = laDe(p.sessionId);
    // La que se está haciendo ahora ya está arriba, «En curso»: no se ofrece saltearla ni contarla como pendiente.
    const corre = comun.enCurso !== null && (comun.enCurso.occurrenceId === p.occurrenceId || comun.enCurso.occurrenceId === deHoy?.occurrenceId);
    return deHoy && !corre ? [{ ...p, deHoy }] : [];
  });
  if (pendientes.length === 0 && agenda.upcoming.length === 0) return null;
  return (
    <Seccion titulo="Tus días" primera={primera}>
      {pendientes.map((p) => (
        <UnaPendiente key={p.occurrenceId} prevista={p.plannedDate} occurrenceId={p.occurrenceId} deHoy={p.deHoy} {...comun} />
      ))}
      {agenda.upcoming.length > 0 ? (
        <View style={estilos.loQueViene}>
          <Texto clase="notaFuerte">{AG.loQueViene}</Texto>
          {agenda.upcoming.map((u) => (
            <Texto key={`${u.plannedDate}-${u.sessionId}`} clase="nota" color="tenue">
              {AG.proxima(laDe(u.sessionId)?.plannedSession.label ?? AG.sesion, u.plannedDate, hoy)}
            </Texto>
          ))}
        </View>
      ) : null}
    </Seccion>
  );
}

function UnaPendiente({
  prevista,
  occurrenceId,
  deHoy: o,
  token,
  sesionPerdida,
  accesoRetirado,
  ir,
  alSaltear,
  enCurso,
}: Comun & {
  readonly prevista: string;
  readonly occurrenceId: string;
  /** La de hoy de esa misma sesión: hacerla hoy la resuelve. */
  readonly deHoy: Ocurrencia;
}) {
  const { abriendo, fallo, abrir, otraEnCurso } = useAbrirOcurrencia({ ocurrencia: o, token, sesionPerdida, accesoRetirado, ir });
  const intento = useClaveDeIntento();
  const [salteando, setSalteando] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  // Si la de esa fecha corre en este teléfono, se continúa ahí: no se cuenta aparte.
  const local = useEntrenamientoLocal();
  const laHiceEseDia = !local.sesiones().some((s) => s.occurrenceId === occurrenceId);
  const seHaceHoy = o.execution.state !== 'REGISTERED' && sePuedeIniciar(o.occurrenceId, enCurso);
  const etiqueta = o.plannedSession.label;

  async function saltear() {
    const si = await preguntar<boolean>({ titulo: AG.saltearTitulo, detalle: AG.saltearDetalle(etiqueta, prevista), cancelar: { texto: 'Cancelar', valor: false }, opciones: [{ texto: AG.saltearla, valor: true, tipo: 'primario' }] });
    if (!si) return;
    setSalteando(true);
    setProblema(null);
    const motivo = await saltearSesion(token, occurrenceId, intento.actual(), sesionPerdida);
    setSalteando(false);
    if (motivo === 'sesion') return;
    if (motivo !== COPY.resultadoIncierto) intento.descartar();
    if (motivo) return setProblema(motivo);
    void AccessibilityInfo.announceForAccessibility(AG.salteada);
    alSaltear();
  }

  const quieto = abriendo || salteando;
  return (
    <View style={estilos.pendiente}>
      <View>
        <Texto clase="nota" color="senal">
          {AG.tePendiente}
        </Texto>
        <Texto clase="nombre">{AG.pendiente(etiqueta, prevista)}</Texto>
      </View>
      <Falla texto={fallo ?? problema} />
      {otraEnCurso ? <AvisoDeEntrenamientoEnCurso enCurso={otraEnCurso} token={token} sesionPerdida={sesionPerdida} ir={ir} alTerminar={() => void abrir()} motivo={MOTIVO_ANTES_DE_INICIAR} /> : null}
      <View style={estilos.botones}>
        {seHaceHoy ? <Boton texto={AG.hacerlaHoy} etiqueta={`${AG.hacerlaHoy}: ${etiqueta}`} icono="empezar" alTocar={() => void abrir()} ocupado={abriendo} deshabilitado={salteando} /> : null}
        {laHiceEseDia ? (
          <Boton
            texto={TEXTOS_DEL_REGISTRO_RAPIDO.laHiceEseDia}
            etiqueta={`${TEXTOS_DEL_REGISTRO_RAPIDO.laHiceEseDia}: ${etiqueta}`}
            icono="ya-la-hice"
            alTocar={() => ir(aRegistroRapido(o, { occurrenceId, fecha: prevista }))}
            deshabilitado={quieto}
          />
        ) : null}
        <Boton texto={AG.saltearla} etiqueta={`${AG.saltearla}: ${etiqueta}`} icono="salteada" alTocar={() => void saltear()} ocupado={salteando} deshabilitado={abriendo} />
      </View>
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  pendiente: { gap: ESPACIO.medio, padding: ESPACIO.normal, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: C.linea, backgroundColor: C.superficie },
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  loQueViene: { gap: ESPACIO.minimo },
}));
