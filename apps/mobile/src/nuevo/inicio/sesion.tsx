/**
 * La sesión del día en el Inicio nuevo. Las reglas son las de siempre (`../../pantallas/inicio-entrenamiento.tsx`), con
 * otro dibujo:
 *
 * - **Con una sesión en curso** (de cualquier día y de cualquier teléfono), se ve solo esa: «Continuar». Ninguna otra
 *   ofrece empezar (AV2-09). Si es de otro día, también «Dejarlo incompleto», que pregunta antes de escribir.
 * - **Con agenda**, la de hoy; lo pendiente y lo próximo se dicen en una línea y se resuelven en Entrenamiento.
 * - **Sin agenda y con varias sesiones**, la que sigue en el orden del plan (PG-01), y «Otra sesión» para elegir.
 * - **Abrir una sesión** usa el circuito de Entrenamiento (`useAbrirOcurrencia`): el mismo borrador, la misma red de
 *   seguridad si había otra en curso. «Ya la hice» lleva al registro por pasos.
 * - Una sesión registrada como no realizada no se presenta como hecha, y un borrador sin corrida no dice «En curso».
 *
 * BE no elige por la hora ni por el día, no oculta sesiones y no marca nada como atrasado.
 */
import { COPY_AGENDA_DE_ENTRENAMIENTO as AG, COPY, COPY_ENTRENAMIENTO, COPY_ENTRENAMIENTO_POR_SERIE, vistaDeOcurrencia, type HoyDeEntrenamientoResponse, type Ocurrencia, type Resultado } from '@be/domain';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { api } from '../../api';
import { corridaAbierta } from '../../corrida-de-entrenamiento';
import { useEntrenamientoLocal } from '../../entrenamiento-en-curso';
import { fechaCivil } from '../../formato';
import { encabezadoDeLaQueSigue, estadoEnLaSemana, sesionQueSigue, usaLaQueSigue, type SesionRegistrada } from '../../la-que-sigue';
import { useLecturaRecordada, useSeleccionRecordada, type LecturaRecordada } from '../../lecturas';
import { useAccesoRetirado, type Ir } from '../../navegacion';
import { useAbrirOcurrencia, useDejarIncompleto } from '../../pantallas/entrenamiento';
import { aRegistroRapido } from '../../pantallas/registro-rapido';
import { sePuedeOfrecer, TEXTOS_DEL_REGISTRO_RAPIDO } from '../../registro-rapido';
import { ejerciciosYSeries } from '../../series-de-la-sesion';
import { laSerieQueCorre } from '../sesion/cambiados';
import { marchaDeLaSesionEnCurso, sesionEnCursoParaMostrar, sesionRealizada, vistaDeLaSesion, type EnCurso, type MarchaDeLaCorrida } from '../../sesion-en-curso';
import { TEXTOS_DE_LA_VUELTA as T } from '../../textos-de-la-vuelta';
import { TEXTOS_DEL_PULIDO as TP } from '../../textos-del-pulido';
import { Boton } from '../boton';
import { OtraEnCurso } from '../entrenamiento/otra-en-curso';
import { Hoja } from '../hoja';
import { Icono } from '../icono';
import { Renglon } from '../tarjeta';
import { laQueSeHizoHoy } from './dia';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';

export type Falla = Exclude<Resultado<unknown>, { ok: true }>;
export type AlPerderLaSesion = (r: Resultado<unknown>) => boolean;

/** Para elegir otra sesión del plan por hoy (PG-01). */
export interface OtrasSesiones {
  readonly ocurrencias: readonly Ocurrencia[];
  readonly registradas: readonly SesionRegistrada[] | null;
  /** Si la que se ve la eligió la persona, y no es la que sigue. */
  readonly conEleccion: boolean;
  readonly elegir: (sessionId: string | null) => void;
  /** Hoy ya se registró una del plan: es la que se ve, y a la que se vuelve. */
  readonly yaEntreno: boolean;
  /** La que sigue en el orden del plan. */
  readonly laQueSigue: string | null;
  /** La que se ve ahora en Inicio: en la lista va marcada. */
  readonly aLaVista: string;
}

export type SesionDeInicio =
  | { readonly tipo: 'cargando' }
  /** Una escritura respondió que eso ya no es de la persona: se retira lo que se mostraba. */
  | { readonly tipo: 'retirado' }
  | { readonly tipo: 'falla'; readonly falla: Falla; readonly reintentar: () => void }
  | { readonly tipo: 'sin-plan' }
  | { readonly tipo: 'no-disponible' }
  /** Hoy no hay sesión: lo dice `texto`; `notas`, lo pendiente y lo próximo de la agenda. */
  | { readonly tipo: 'nada-hoy'; readonly texto: string; readonly notas: readonly string[] }
  | {
      readonly tipo: 'en-curso';
      readonly enCurso: EnCurso;
      readonly marcha: MarchaDeLaCorrida;
      /** «5 ejercicios · 18 series», y la fecha si es de otro día. */
      readonly detalle: string | null;
      /** Lo mismo, en corto, para la fila de la otra mitad del día: «5 ejercicios», y la fecha si es de otro día. */
      readonly enCorto: string | null;
      /** «Sentadilla goblet · serie 3», si corre en este teléfono. */
      readonly serie: string | null;
      readonly deOtroDia: boolean;
      readonly sesiones: number;
      readonly alTerminar: () => void;
    }
  | {
      readonly tipo: 'sesiones';
      readonly hoy: string;
      readonly ocurrencias: readonly Ocurrencia[];
      /** «Sigue en tu plan» o «Elegiste esta sesión»: de dónde sale la que se ve. */
      readonly encabezado: string | null;
      readonly notas: readonly string[];
      readonly otras: OtrasSesiones | null;
    };

/**
 * Lo que Inicio muestra de la sesión de hoy. Las lecturas y sus claves son las de Entrenamiento y las del Inicio de
 * siempre: lo que una ya pidió, la otra no lo vuelve a pedir.
 */
export function useSesionDeInicio({
  token,
  dia,
  lectura,
  registradas,
  sesionPerdida,
}: {
  token: string;
  dia: string;
  lectura: LecturaRecordada<HoyDeEntrenamientoResponse>;
  /** Lo registrado en 30 días; `undefined` mientras se lee y `null` si no se pudo leer. */
  registradas: readonly SesionRegistrada[] | null | undefined;
  sesionPerdida: AlPerderLaSesion;
}): { readonly sesion: SesionDeInicio; readonly accesoRetirado: (r: Resultado<unknown>) => boolean; readonly sinActualizar: boolean } {
  const { r, cargar, sinActualizar } = lectura;
  const pedirEnCurso = useCallback(() => api.sesionEnCurso(token), [token]);
  const enCurso = useLecturaRecordada(token, 'entrenamiento-en-curso', pedirEnCurso, sesionPerdida);
  const pedirAgenda = useCallback(() => api.agendaDeEntrenamiento(token), [token]);
  const lecturaDeLaAgenda = useLecturaRecordada(token, `entrenamiento-agenda:${dia}`, pedirAgenda, sesionPerdida);
  const agenda = lecturaDeLaAgenda.r?.ok && lecturaDeLaAgenda.r.datos.data.planState === 'AVAILABLE' && lecturaDeLaAgenda.r.datos.data.startDate ? lecturaDeLaAgenda.r.datos.data : null;
  const local = useEntrenamientoLocal();
  const remota = enCurso.r?.ok ? enCurso.r.datos.data.inProgress : null;
  const ahora = sesionEnCursoParaMostrar(remota, local.sesiones());
  const delTelefono = ahora ? (local.sesiones().find((s) => s.draftId === ahora.draftId) ?? null) : null;
  const { retirado, accesoRetirado } = useAccesoRetirado();
  // La elección vale por hoy y mientras dure la sesión, como el día del plan de Nutrición.
  const [elegida, elegir] = useSeleccionRecordada<string | null>(token, `inicio-otra-sesion:${dia}`, null);
  const recargarEnCurso = enCurso.cargar;
  const alTerminar = useCallback(() => {
    void recargarEnCurso();
    void cargar();
  }, [recargarEnCurso, cargar]);

  const sesion = ((): SesionDeInicio => {
    if (retirado) return { tipo: 'retirado' };
    if (!r) return { tipo: 'cargando' };
    if (!r.ok) return { tipo: 'falla', falla: r, reintentar: () => void cargar() };
    const hoy = r.datos.data;
    if (ahora) {
      const deHoy = hoy.occurrences.find((o) => o.occurrenceId === ahora.occurrenceId) ?? null;
      const prescripciones = deHoy?.plannedSession.prescriptions ?? delTelefono?.sesion?.prescriptions ?? null;
      const conSuFecha = (texto: string | null): string | null => [texto, deHoy === null ? fechaCivil(ahora.fecha) : null].filter((p): p is string => p !== null).join(' · ') || null;
      return { tipo: 'en-curso', enCurso: ahora, marcha: marchaDeLaSesionEnCurso(remota, delTelefono), detalle: conSuFecha(prescripciones ? ejerciciosYSeries(prescripciones) : null), enCorto: conSuFecha(prescripciones ? cuantosEjercicios(prescripciones.length) : null), serie: laSerieQueCorre(delTelefono), deOtroDia: deHoy === null, sesiones: hoy.occurrences.length, alTerminar };
    }
    if (hoy.planState === 'NO_ACTIVE_PLAN') return { tipo: 'sin-plan' };
    if (hoy.planState === 'NOT_AVAILABLE') return { tipo: 'no-disponible' };
    if (hoy.occurrences.length === 0) return { tipo: 'nada-hoy', texto: 'Tu plan no tiene sesiones para hoy.', notas: [] };
    if (agenda) {
      const etiqueta = (sessionId: string): string => hoy.occurrences.find((o) => o.plannedSession.sessionId === sessionId)?.plannedSession.label ?? AG.sesion;
      const deHoy = hoy.occurrences.filter((o) => agenda.today.some((f) => f.sessionId === o.plannedSession.sessionId));
      const notas = agenda.pending.map((p) => `${AG.tePendiente}: ${AG.pendiente(etiqueta(p.sessionId), p.plannedDate)}`);
      if (deHoy.length > 0) return { tipo: 'sesiones', hoy: hoy.date, ocurrencias: deHoy, encabezado: null, notas, otras: null };
      const proxima = agenda.upcoming[0];
      return { tipo: 'nada-hoy', texto: AG.hoyNoHaySesion, notas: proxima ? [...notas, AG.proxima(etiqueta(proxima.sessionId), proxima.plannedDate, hoy.date)] : notas };
    }
    if (!usaLaQueSigue(hoy.occurrences.length, false)) return { tipo: 'sesiones', hoy: hoy.date, ocurrencias: hoy.occurrences, encabezado: null, notas: [], otras: null };
    if (registradas === undefined) return { tipo: 'cargando' };
    const sigue = sesionQueSigue(hoy.occurrences.map((o) => o.plannedSession), registradas);
    const indiceElegido = elegida ? hoy.occurrences.findIndex((o) => o.plannedSession.sessionId === elegida) : -1;
    // Ya se entrenó hoy: el día muestra esa, hecha. La que sigue en el plan es para otro día, y está a un toque.
    const hecha = laQueSeHizoHoy(hoy.occurrences.map((x) => x.plannedSession), registradas, hoy.date);
    const deSiempre = hecha ?? sigue?.indice ?? 0;
    const o = hoy.occurrences[indiceElegido >= 0 ? indiceElegido : deSiempre];
    if (!o || !sigue) return { tipo: 'nada-hoy', texto: 'Tu plan no tiene sesiones para hoy.', notas: [] };
    const conEleccion = indiceElegido >= 0 && indiceElegido !== deSiempre;
    const laDeSiempre = hoy.occurrences[deSiempre]?.plannedSession.sessionId ?? null;
    const laQueSigue = hoy.occurrences[sigue.indice]?.plannedSession.sessionId ?? null;
    return {
      tipo: 'sesiones',
      hoy: hoy.date,
      ocurrencias: [o],
      encabezado: conEleccion ? TP.elegidaPorVos : hecha !== null ? 'Ya entrenaste hoy' : encabezadoDeLaQueSigue(sigue.motivo),
      notas: [],
      otras: { ocurrencias: hoy.occurrences, registradas, conEleccion, elegir: (sessionId) => elegir(sessionId === laDeSiempre ? null : sessionId), laQueSigue, yaEntreno: hecha !== null, aLaVista: o.plannedSession.sessionId },
    };
  })();
  return { sesion, accesoRetirado, sinActualizar };
}

const cuantosEjercicios = (n: number): string => (n === 1 ? '1 ejercicio' : `${n} ejercicios`);

/** La sesión que representa al día en el aro y en la otra mitad: la primera sin registrar o, si no queda, la primera. */
export const sesionPrincipal = (ocurrencias: readonly Ocurrencia[]): Ocurrencia | null => ocurrencias.find((o) => o.execution.state !== 'REGISTERED') ?? ocurrencias[0] ?? null;

/** Si una sesión de hoy quedó registrada como realizada (entera o con cambios). */
export const estaHecha = (o: Pick<Ocurrencia, 'execution'>): boolean => o.execution.state === 'REGISTERED' && sesionRealizada(o.execution);

/** El texto de una falla de lectura, como en el Inicio de siempre. */
export const textoDeLaFalla = (falla: Falla): string => (falla.tipo === 'RED' ? 'Sin conexión: no pudimos confirmar esto.' : 'No pudimos cargar esto.');

// ─── El dibujo ──────────────────────────────────────────────────────────────────────────────────

/** El recuadro con el ícono de entrenamiento, al lado del nombre de la sesión. */
export function MarcaDeLaSesion({ hecha = false }: { hecha?: boolean }) {
  return (
    <View style={estilos.marca} accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Icono nombre={hecha ? 'tilde' : 'entrenamiento'} tamano={26} color="entrenamiento1" marcado={hecha} />
    </View>
  );
}

/**
 * Los botones de una sesión de hoy, con su estado real. `aLoAncho`: los dos botones grandes del centro; si no, el botón
 * chico de la fila.
 */
export function AccionesDeLaOcurrencia({
  ocurrencia: o,
  token,
  sesionPerdida,
  accesoRetirado,
  ir,
  aLoAncho = false,
}: {
  ocurrencia: Ocurrencia;
  token: string;
  sesionPerdida: AlPerderLaSesion;
  accesoRetirado: (r: Resultado<unknown>) => boolean;
  ir: Ir;
  aLoAncho?: boolean;
}) {
  const { abriendo, fallo, abrir, otraEnCurso } = useAbrirOcurrencia({ ocurrencia: o, token, sesionPerdida, accesoRetirado, ir });
  const local = useEntrenamientoLocal();
  const continuar = o.execution.state === 'DRAFT_IN_PROGRESS' || local.sesiones().some((s) => s.occurrenceId === o.occurrenceId && corridaAbierta(s.corrida));
  const executionId = o.execution.state === 'REGISTERED' ? o.execution.executionId : null;
  const yaLaHice = !continuar && sePuedeOfrecer(o, false, local.sesiones());
  const nombre = o.plannedSession.label;
  const principal = executionId ? (
    <Boton texto="Ver registro" etiqueta={`Ver el registro de ${nombre}`} alto={aLoAncho ? 'grande' : 'normal'} alTocar={() => ir({ nombre: 'ejecucion-de-entrenamiento', id: executionId })} style={aLoAncho ? estilos.principal : null} />
  ) : (
    <Boton
      texto={continuar ? T.continuar : T.empezar}
      etiqueta={`${continuar ? COPY_ENTRENAMIENTO_POR_SERIE.continuarEntrenamiento : T.empezar} ${nombre}`}
      tipo={aLoAncho ? 'principal' : 'entrenamiento'}
      alto={aLoAncho ? 'grande' : 'normal'}
      icono={aLoAncho ? 'empezar' : undefined}
      alTocar={() => void abrir()}
      ocupado={abriendo}
      style={aLoAncho ? estilos.principal : null}
    />
  );
  return (
    <View style={aLoAncho ? estilos.columna : estilos.alCostado}>
      {fallo ? (
        <Texto clase="nota" color="error" accessibilityRole="alert">
          {fallo}
        </Texto>
      ) : null}
      {/* La red de seguridad: si la lectura estaba vieja y había otra en curso, se ofrece continuarla o dejarla incompleta. */}
      {otraEnCurso ? <OtraEnCurso enCurso={otraEnCurso} token={token} sesionPerdida={sesionPerdida} ir={ir} alTerminar={() => void abrir()} /> : null}
      {aLoAncho ? (
        <View style={estilos.fila}>
          {principal}
          {yaLaHice && !executionId ? <Boton texto={TEXTOS_DEL_REGISTRO_RAPIDO.yaLaHice} alto="grande" icono="ya-la-hice" alTocar={() => ir(aRegistroRapido(o))} deshabilitado={abriendo} style={estilos.secundario} /> : null}
        </View>
      ) : (
        principal
      )}
    </View>
  );
}

/** El estado de una sesión de hoy en palabras, o `null` si no hay nada que decir («No iniciada» repetiría el botón). */
export function estadoDeLaOcurrencia(o: Ocurrencia, hoy: string): string | null {
  const vista = vistaDeLaSesion(vistaDeOcurrencia(o, hoy), o.execution, null);
  return vista.texto === COPY_ENTRENAMIENTO.noIniciada ? null : vista.texto;
}

/**
 * Lo que se lee debajo del nombre de una sesión de hoy: su estado, si hay, y lo que tiene. Ya registrada, solo el estado:
 * los ejercicios y las series del plan no son los que se hicieron, y eso se ve en el registro.
 */
export const detalleDeLaOcurrencia = (o: Ocurrencia, hoy: string): string => [estadoDeLaOcurrencia(o, hoy), o.execution.state === 'REGISTERED' ? null : ejerciciosYSeries(o.plannedSession.prescriptions)].filter(Boolean).join(' · ');

/**
 * Lo mismo, en corto, para la fila de la otra mitad del día: el estado, si hay, y cuántos ejercicios tiene. Ya registrada, solo
 * cómo resultó: que está registrada lo dicen la tilde y «Ver registro», y entero se cortaba justo en «con desvío».
 */
export const detalleCortoDeLaOcurrencia = (o: Ocurrencia, hoy: string): string => {
  const estado = estadoDeLaOcurrencia(o, hoy);
  if (o.execution.state === 'REGISTERED') return estado?.replace(`${COPY_ENTRENAMIENTO.registrada} · `, '') ?? '';
  return [estado, cuantosEjercicios(o.plannedSession.prescriptions.length)].filter(Boolean).join(' · ');
};

/** Los botones de la sesión en curso: «Continuar» y, si es de otro día, «Dejarlo incompleto». */
export function AccionesDeLaSesionEnCurso({
  sesion: s,
  token,
  sesionPerdida,
  ir,
  aLoAncho = false,
}: {
  sesion: Extract<SesionDeInicio, { tipo: 'en-curso' }>;
  token: string;
  sesionPerdida: AlPerderLaSesion;
  ir: Ir;
  aLoAncho?: boolean;
}) {
  const e = s.enCurso;
  const { dejando, fallo, dejarIncompleto } = useDejarIncompleto({ enCurso: e, token, sesionPerdida, alTerminar: s.alTerminar });
  const continuar = (
    <Boton
      texto={T.continuar}
      etiqueta={`${T.continuar} ${e.etiqueta}`}
      tipo={aLoAncho ? 'principal' : 'entrenamiento'}
      alto={aLoAncho ? 'grande' : 'normal'}
      icono={aLoAncho ? 'empezar' : undefined}
      alTocar={() => ir({ nombre: 'sesion-de-entrenamiento', draftId: e.draftId, occurrenceId: e.occurrenceId, fecha: e.fecha, modo: 'en-vivo', etiqueta: e.etiqueta })}
      style={aLoAncho ? estilos.principal : null}
    />
  );
  if (!aLoAncho) return continuar;
  return (
    <View style={estilos.columna}>
      {fallo ? (
        <Texto clase="nota" color="error" accessibilityRole="alert">
          {fallo}
        </Texto>
      ) : null}
      <View style={estilos.fila}>
        {continuar}
        {s.deOtroDia ? <Boton texto={COPY_ENTRENAMIENTO_POR_SERIE.dejarSesionIncompleta} alto="grande" alTocar={() => void dejarIncompleto()} ocupado={dejando} style={estilos.secundario} /> : null}
      </View>
      {s.sesiones > 1 ? <Boton texto={T.verLasSesiones(s.sesiones)} icono="derecha" iconoAlFinal alTocar={() => ir({ nombre: 'entrenamiento' })} /> : null}
    </View>
  );
}

/** La hoja de «Otra sesión»: todas las del plan, en su orden y con el mismo peso, cada una con lo que pasó esta semana. */
export function HojaDeLasSesiones({ visible, otras, hoy, alCerrar }: { visible: boolean; otras: OtrasSesiones; hoy: string; alCerrar: () => void }) {
  return (
    <Hoja visible={visible} titulo={TP.lasSesionesDeTuPlan(otras.ocurrencias.length)} nota="Tu plan tiene varias sesiones. Elegí la que hiciste o vas a hacer." alCerrar={alCerrar} textoDeCerrar={TP.cerrarLaLista}>
      <View>
        {otras.ocurrencias.map((x) => {
          // Se elige una: cada renglón lleva su redondel, y el de la que se ve ahora va lleno.
          const elegida = x.plannedSession.sessionId === otras.aLaVista;
          const detalle = [x.plannedSession.sessionId === otras.laQueSigue ? TP.sigueEnTuPlan : null, estadoEnLaSemana(x.plannedSession.sessionId, otras.registradas, hoy)].filter(Boolean).join(' · ') || null;
          return (
            <Renglon
              key={x.occurrenceId}
              titulo={x.plannedSession.label}
              detalle={detalle}
              etiqueta={[x.plannedSession.label, detalle, elegida ? 'Es la que se ve ahora' : null].filter(Boolean).join('. ')}
              antes={<View style={[estilos.opcion, elegida && estilos.opcionElegida]}>{elegida ? <View style={estilos.puntoDeLaOpcion} /> : null}</View>}
              conFlecha={false}
              alTocar={() => {
                otras.elegir(x.plannedSession.sessionId);
                alCerrar();
              }}
            />
          );
        })}
      </View>
    </Hoja>
  );
}

/** «Otra sesión» y, si la persona eligió una, volver: a la que ya hizo hoy o, si no entrenó, a la que sigue. */
export function OtraSesion({ otras, hoy }: { otras: OtrasSesiones; hoy: string }) {
  const [hoja, setHoja] = useState(false);
  return (
    <>
      <Boton texto={TP.otraSesion} etiqueta={TP.otraSesionParaLeer(otras.ocurrencias.length)} alto="chico" alTocar={() => setHoja(true)} style={estilos.chico} />
      {otras.conEleccion ? <Boton texto={otras.yaEntreno ? 'Volver a la de hoy' : TP.volverALaQueSigue} alto="chico" alTocar={() => otras.elegir(null)} style={estilos.chico} /> : null}
      <HojaDeLasSesiones visible={hoja} otras={otras} hoy={hoy} alCerrar={() => setHoja(false)} />
    </>
  );
}

/** «Reintentar», con el texto de la app. */
export const TEXTO_DE_REINTENTAR = COPY.reintentar;

const estilos = estilosPorTema((C) => ({
  marca: { width: 56, height: 60, borderRadius: RADIO.control, alignItems: 'center', justifyContent: 'center', backgroundColor: C.superficie, borderWidth: 1, borderColor: C.linea },
  columna: { gap: ESPACIO.chico },
  opcion: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.6, borderColor: C.bordeControl, alignItems: 'center', justifyContent: 'center' },
  opcionElegida: { borderColor: C.tinta },
  puntoDeLaOpcion: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.tinta },
  alCostado: { alignItems: 'flex-end', gap: ESPACIO.minimo },
  fila: { flexDirection: 'row', gap: ESPACIO.chico },
  principal: { flexGrow: 1.4, flexBasis: 0 },
  secundario: { flexGrow: 1, flexBasis: 0 },
  chico: { flexGrow: 1, flexBasis: 0 },
}));
