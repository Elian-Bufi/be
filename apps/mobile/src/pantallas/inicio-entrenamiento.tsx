/**
 * Inicio · las tarjetas de Entrenamiento (DL-117, DL-166 y DL-170): las sesiones de hoy con su estado real, y la actividad
 * de los últimos 30 días. Abrir un borrador usa el mismo circuito de Entrenamiento (`useAbrirOcurrencia`) y va solo al
 * tocar: «Empezar» empieza la sesión enfocada (WP-ENTRENAMIENTO-SERIES §7.1).
 *
 * **Con una sesión en curso** (API-TIE-04, o la corrida del teléfono si la API no responde), Inicio muestra solo esa
 * (DL-170, AV2-09; error 1 de la crítica de la 0.23, cuando las otras seguían ofreciendo «Empezar»): su nombre, «En
 * curso» o «En pausa» como etiqueta neutra con el reloj, «2 ejercicios · 7 series» y, si la corrida es de este teléfono,
 * el ejercicio y la serie («Sentadilla goblet · serie 3»); «Continuar», ancho, y «Ver las N sesiones ›». Si es de otro
 * día, también «Dejarlo incompleto». «Ya la hice» de otras sesiones no se ofrece acá (AV2-D4): queda en Entrenamiento.
 */
import {
  COPY_AGENDA_DE_ENTRENAMIENTO as AG,
  COPY_ENTRENAMIENTO,
  COPY_ENTRENAMIENTO_POR_SERIE,
  CUANDO_EN_LA_APP,
  numero,
  sesionDeEjemplo,
  vistaDeOcurrencia,
  type HoyDeEntrenamientoResponse,
  type Ocurrencia,
  type Resultado,
} from '@be/domain';
import { useCallback, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../api';
import { corridaAbierta } from '../corrida-de-entrenamiento';
import { useDiaDeLaApi } from '../dia-de-la-api';
import { ANCHO_DEL_BORDE_DEL_EJEMPLO, Ejemplo, useEjemplosVisibles } from '../ejemplo';
import { actividadDeInicioDeEjemplo, seMuestraElEjemplo, tiraDeEjemplo, vacioDeInicioDeEntrenamiento, vacioDeLaActividad } from '../ejemplos-en-el-telefono';
import { useEntrenamientoLocal } from '../entrenamiento-en-curso';
import { SinActualizar } from '../estados';
import { ejerciciosYSeries } from '../series-de-la-sesion';
import { fechaCivil } from '../formato';
import { BotonDeIcono } from '../icono';
import { encabezadoDeLaQueSigue, estadoEnLaSemana, sesionQueSigue, usaLaQueSigue, type SesionRegistrada } from '../la-que-sigue';
import { useLecturaRecordada, useSeleccionRecordada, type LecturaRecordada } from '../lecturas';
import { useMovimientoReducido } from '../movimiento-reducido';
import type { ActividadDeEntrenamiento as ActividadLeida } from '../lecturas-de-inicio';
import { useAccesoRetirado, type Ir } from '../navegacion';
import { sePuedeOfrecer, TEXTOS_DEL_REGISTRO_RAPIDO } from '../registro-rapido';
import { lineaDeLaSerie, marchaDeLaSesionEnCurso, sesionEnCursoParaMostrar, vistaDeLaSesion, type EnCurso, type MarchaDeLaCorrida } from '../sesion-en-curso';
import { actividadDeInicio, detalleDeLaSesion } from '../inicio-de-hoy';
import { TEXTOS_DE_LA_VUELTA, TEXTOS_DE_LA_VUELTA as T } from '../textos-de-la-vuelta';
import { TEXTOS_DEL_PULIDO as TP } from '../textos-del-pulido';
import { Aviso, Boton, Cifra, Desplegable, estilosPorTema, Insignia, Parrafo } from '../ui';
import { AvisoDeEntrenamientoEnCurso, MOTIVO_ANTES_DE_INICIAR, useAbrirOcurrencia, useDejarIncompleto } from './entrenamiento';
import { ejerciciosDeLaSesion, useFichasDeEjercicios } from '../fichas-de-ejercicios';
import { GrillaDeLaSesion } from './miniaturas-de-la-sesion';
import { AlLado, aRegistroRapido } from './registro-rapido';
import { estilos, faltaElA3, LineaDeInicio, NoSePudo, SinA3, TarjetaDeInicio, Verificando, type AlPerderLaSesion } from './tarjeta-de-inicio';
import { TiraDeLaSemana } from './tira-de-la-semana';

/**
 * API-TRN-14, con la misma clave que Entrenamiento de hoy. Sin el A3, la API responde «no disponible», no un 403. La
 * lectura la hace Inicio y la comparte con la tira de la semana (AV2-08), así no se pide dos veces.
 */
export function EntrenamientoDeHoy({
  token,
  dia,
  lectura,
  registradas,
  sesionPerdida,
  ir,
}: {
  token: string;
  dia: string;
  lectura: LecturaRecordada<HoyDeEntrenamientoResponse>;
  /** PG-01: lo registrado en 30 días, sesión por sesión; `undefined` mientras se leen y `null` si no se pudieron leer. */
  registradas: readonly SesionRegistrada[] | null | undefined;
  sesionPerdida: AlPerderLaSesion;
  ir: Ir;
}) {
  const { r, cargar, sinActualizar } = lectura;
  // La sesión en curso de cualquier día y dispositivo (API-TIE-04), con la misma clave que Entrenamiento; si la API no la
  // da, vale la del teléfono.
  const pedirEnCurso = useCallback(() => api.sesionEnCurso(token), [token]);
  const enCurso = useLecturaRecordada(token, 'entrenamiento-en-curso', pedirEnCurso, sesionPerdida);
  // DL-137: con agenda, Inicio muestra lo que toca hoy y lo pendiente (la misma lectura que Entrenamiento, API-AGE-01).
  const pedirAgenda = useCallback(() => api.agendaDeEntrenamiento(token), [token]);
  const lecturaDeLaAgenda = useLecturaRecordada(token, `entrenamiento-agenda:${dia}`, pedirAgenda, sesionPerdida);
  const agenda = lecturaDeLaAgenda.r?.ok && lecturaDeLaAgenda.r.datos.data.planState === 'AVAILABLE' && lecturaDeLaAgenda.r.datos.data.startDate ? lecturaDeLaAgenda.r.datos.data : null;
  const local = useEntrenamientoLocal();
  const remota = enCurso.r?.ok ? enCurso.r.datos.data.inProgress : null;
  const ahora = sesionEnCursoParaMostrar(remota, local.sesiones());
  // La corrida de este teléfono, si la sesión en curso corre acá: de ella salen la pausa (si la API no respondió) y la serie.
  const delTelefono = ahora ? (local.sesiones().find((s) => s.draftId === ahora.draftId) ?? null) : null;
  // Abrir un borrador es una escritura: con el 404 no revelador, la tarjeta retira lo que mostraba (B10-06:1145-1148).
  const { retirado, accesoRetirado } = useAccesoRetirado();
  const visibles = useEjemplosVisibles();
  let contenido: ReactNode;
  if (retirado) contenido = <Parrafo>{COPY_ENTRENAMIENTO.planNoDisponible}</Parrafo>;
  else if (!r) contenido = <Verificando />;
  else if (!r.ok) contenido = <NoSePudo falla={r} reintentar={() => void cargar()} />;
  else if (ahora) {
    // AV2-09: con una sesión en curso se ve solo esa. Ninguna otra ofrece empezar.
    const deHoy = r.datos.data.occurrences.find((o) => o.occurrenceId === ahora.occurrenceId) ?? null;
    contenido = (
      <SesionEnCursoDeInicio
        enCurso={ahora}
        marcha={marchaDeLaSesionEnCurso(remota, delTelefono)}
        prescripciones={deHoy?.plannedSession.prescriptions ?? delTelefono?.sesion?.prescriptions ?? null}
        serie={lineaDeLaSerie(delTelefono)}
        sesiones={r.datos.data.occurrences.length}
        deOtroDia={deHoy === null}
        token={token}
        sesionPerdida={sesionPerdida}
        ir={ir}
        alTerminar={() => {
          void enCurso.cargar();
          void cargar();
        }}
      />
    );
  } else {
    const hoy = r.datos.data;
    // AV-17: sin plan, una línea con el texto de siempre, no una tarjeta. DL-211: sin plan, sin nada registrado en 30
    // días y con la API diciendo que no hay ninguna sesión en curso, debajo, el ejemplo de la semana y de la sesión de hoy.
    if (hoy.planState === 'NO_ACTIVE_PLAN')
      return (
        <>
          <LineaDeInicio zona="entrenamiento" texto={COPY_ENTRENAMIENTO.sinPlanAsesorado} />
          {enCurso.r?.ok && seMuestraElEjemplo(vacioDeInicioDeEntrenamiento(r, registradas), visibles) ? <EjemploDeEntrenamientoEnInicio hoy={hoy.date} /> : null}
        </>
      );
    if (hoy.planState === 'NOT_AVAILABLE')
      contenido = (
        <>
          <Parrafo>{COPY_ENTRENAMIENTO.planNoDisponible}</Parrafo>
          <Boton texto="Ver tus vínculos" tipo="secundario" onPress={() => ir({ nombre: 'vinculos' })} />
        </>
      );
    else if (hoy.occurrences.length === 0) contenido = <Parrafo>Tu plan no tiene sesiones para hoy.</Parrafo>;
    else if (agenda) {
      // Con agenda: solo la sesión de hoy, y lo pendiente en un renglón (se resuelve en Entrenamiento).
      const etiqueta = (sessionId: string): string => hoy.occurrences.find((o) => o.plannedSession.sessionId === sessionId)?.plannedSession.label ?? AG.sesion;
      const deHoy = hoy.occurrences.filter((o) => agenda.today.some((f) => f.sessionId === o.plannedSession.sessionId));
      contenido = (
        <>
          {deHoy.length === 0 ? <Parrafo>{AG.hoyNoHaySesion}</Parrafo> : null}
          {deHoy.map((o) => (
            <SesionDeHoy key={o.occurrenceId} ocurrencia={o} hoy={hoy.date} token={token} sesionPerdida={sesionPerdida} accesoRetirado={accesoRetirado} ir={ir} />
          ))}
          {agenda.pending.map((p) => (
            <Parrafo key={p.occurrenceId}>{`${AG.tePendiente}: ${AG.pendiente(etiqueta(p.sessionId), p.plannedDate)}`}</Parrafo>
          ))}
          {deHoy.length === 0 && agenda.upcoming[0] ? <Parrafo tenue>{AG.proxima(etiqueta(agenda.upcoming[0].sessionId), agenda.upcoming[0].plannedDate, hoy.date)}</Parrafo> : null}
        </>
      );
    } else if (usaLaQueSigue(hoy.occurrences.length, false))
      // PG-01 (PG-D1, Dirección 2026-11-13): una sola tarjeta con la que sigue en el orden del plan, y «Otra sesión».
      contenido =
        registradas === undefined ? (
          <Verificando />
        ) : (
          <LaQueSigue ocurrencias={hoy.occurrences} registradas={registradas} hoy={hoy.date} token={token} sesionPerdida={sesionPerdida} accesoRetirado={accesoRetirado} ir={ir} />
        );
    else
      contenido = (
        <>
          {hoy.occurrences.map((o) => (
            <SesionDeHoy key={o.occurrenceId} ocurrencia={o} hoy={hoy.date} token={token} sesionPerdida={sesionPerdida} accesoRetirado={accesoRetirado} ir={ir} />
          ))}
        </>
      );
  }
  return (
    <TarjetaDeInicio zona="entrenamiento" titulo={T.entrenamiento}>
      {contenido}
      <SinActualizar visible={sinActualizar} onReintentar={() => void cargar()} />
    </TarjetaDeInicio>
  );
}

/**
 * DL-211 · el ejemplo de Entrenamiento en Inicio, sin plan y sin nada registrado: la tira de la semana con tres sesiones
 * hechas y la tarjeta con «Piernas A (ejemplo)», como se verían con un plan. No recibe la sesión ni acciones: «Empezar»
 * está solo para que se vea, y la pieza `Ejemplo` no deja tocarlo.
 */
function EjemploDeEntrenamientoEnInicio({ hoy }: { hoy: string }) {
  const sesion = sesionDeEjemplo();
  const detalle = detalleDeLaSesion(sesion);
  return (
    <Ejemplo cuando={CUANDO_EN_LA_APP.entrenamiento}>
      <TiraDeLaSemana tira={tiraDeEjemplo(hoy)} anchoQueFalta={ANCHO_DEL_BORDE_DEL_EJEMPLO} />
      <TarjetaDeInicio zona="entrenamiento" titulo={T.entrenamiento}>
        <Text style={estilos.nombre}>{sesion.label}</Text>
        <Text style={estilos.detalle}>{ejerciciosYSeries(sesion.prescriptions)}</Text>
        {detalle.ejercicios.map((e) => (
          <Text key={e} style={estilos.renglonDeDato}>
            {e}
          </Text>
        ))}
        <Boton texto={TEXTOS_DE_LA_VUELTA.empezar} onPress={() => undefined} />
      </TarjetaDeInicio>
    </Ejemplo>
  );
}

/**
 * La sesión en curso, sola (AV2-09): la etiqueta neutra con el reloj, el nombre, lo que tiene y, si corre en este
 * teléfono, el ejercicio y la serie; «Continuar», ancho, y «Ver las N sesiones ›». Si es de otro día, también «Dejarlo
 * incompleto», que pregunta antes de escribir.
 */
function SesionEnCursoDeInicio({
  enCurso: e,
  marcha,
  prescripciones,
  serie,
  sesiones,
  deOtroDia,
  token,
  sesionPerdida,
  ir,
  alTerminar,
}: {
  enCurso: EnCurso;
  marcha: MarchaDeLaCorrida;
  /** Las de la sesión de hoy o las de la corrida del teléfono: solo se cuentan. */
  prescripciones: readonly { readonly sets: readonly unknown[] }[] | null;
  serie: string | null;
  sesiones: number;
  deOtroDia: boolean;
  token: string;
  sesionPerdida: AlPerderLaSesion;
  ir: Ir;
  alTerminar: () => void;
}) {
  const { dejando, fallo, dejarIncompleto } = useDejarIncompleto({ enCurso: e, token, sesionPerdida, alTerminar });
  const lo = [prescripciones ? ejerciciosYSeries(prescripciones) : null, deOtroDia ? fechaCivil(e.fecha) : null].filter((p): p is string => p !== null).join(' · ');
  return (
    <View>
      <Insignia texto={marcha === 'en-pausa' ? T.enPausa : COPY_ENTRENAMIENTO.enCurso} icono="reloj" etiqueta="Estado" />
      <Text style={estilos.nombre}>{e.etiqueta}</Text>
      {lo ? <Text style={estilos.detalle}>{lo}</Text> : null}
      {serie ? <Text style={estilos.detalle}>{serie}</Text> : null}
      {fallo ? <Aviso tipo="error" titulo={fallo} /> : null}
      <Boton
        texto={T.continuar}
        etiqueta={`${T.continuar} ${e.etiqueta}`}
        onPress={() => ir({ nombre: 'sesion-de-entrenamiento', draftId: e.draftId, occurrenceId: e.occurrenceId, fecha: e.fecha, modo: 'en-vivo', etiqueta: e.etiqueta })}
      />
      {deOtroDia ? <Boton texto={COPY_ENTRENAMIENTO_POR_SERIE.dejarSesionIncompleta} tipo="secundario" onPress={() => void dejarIncompleto()} ocupado={dejando} /> : null}
      {sesiones > 1 ? <Boton texto={T.verLasSesiones(sesiones)} tipo="enlace" icono="derecha" iconoAlFinal onPress={() => ir({ nombre: 'entrenamiento' })} /> : null}
    </View>
  );
}

/**
 * Una sesión de hoy con su estado real, sin otra en curso. «Registrada · No realizada» no se presenta como hecha, y un
 * borrador sin corrida no dice «En curso» (AV2-09).
 */
function SesionDeHoy({
  ocurrencia: o,
  hoy,
  token,
  sesionPerdida,
  accesoRetirado,
  ir,
  encabezado = null,
  alLadoDelNombre = null,
}: {
  ocurrencia: Ocurrencia;
  hoy: string;
  token: string;
  sesionPerdida: AlPerderLaSesion;
  accesoRetirado: (r: Resultado<unknown>) => boolean;
  ir: Ir;
  /** PG-01: «Sigue en tu plan» sobre el nombre; el lector lo lee junto con él, una sola vez. */
  encabezado?: string | null;
  /** 0.36 · B: lo que va a la derecha del nombre, chico («Otra sesión ›»). */
  alLadoDelNombre?: ReactNode;
}) {
  const { abriendo, fallo, abrir, otraEnCurso } = useAbrirOcurrencia({ ocurrencia: o, token, sesionPerdida, accesoRetirado, ir });
  const vista = vistaDeLaSesion(vistaDeOcurrencia(o, hoy), o.execution, null);
  const local = useEntrenamientoLocal();
  // «Continuar» si hay un borrador en curso o si en este teléfono corre su entrenamiento.
  const continuar = o.execution.state === 'DRAFT_IN_PROGRESS' || local.sesiones().some((s) => s.occurrenceId === o.occurrenceId && corridaAbierta(s.corrida));
  const executionId = o.execution.state === 'REGISTERED' ? o.execution.executionId : null;
  // PA-03 (DL-160): «Ya la hice», al lado de «Empezar», para registrarla por pasos y sin cronómetros.
  const yaLaHice = !continuar && sePuedeOfrecer(o, false, local.sesiones());
  // DL-166 (AV-06): el nombre y el estado a la vista; el bloque, la semana y los ejercicios, plegados (III.7).
  const detalle = detalleDeLaSesion(o.plannedSession);
  return (
    <View style={encabezado ? null : estilos.fila}>
      {encabezado ? (
        <Text style={estilosDeLaQueSigue.encabezado} importantForAccessibility="no" accessibilityElementsHidden>
          {encabezado}
        </Text>
      ) : null}
      <View style={estilosDeLaQueSigue.filaDelNombre}>
        <Text style={[estilos.nombre, estilosDeLaQueSigue.nombreEnLaFila]} accessibilityLabel={encabezado ? TP.paraLeerLaQueSigue(encabezado, o.plannedSession.label) : undefined}>
          {o.plannedSession.label}
        </Text>
        {alLadoDelNombre}
      </View>
      {/* 0.36 · B (Dirección, 2026-12-03): sin «No iniciada», que repetía el botón; los otros estados quedan. */}
      {vista.texto === COPY_ENTRENAMIENTO.noIniciada ? null : <Insignia texto={vista.texto} hecha={vista.hecha} etiqueta="Estado" icono={vista.icono} />}
      {fallo ? <Aviso tipo="error" titulo={fallo} /> : null}
      {/* La red de seguridad: si la lectura estaba vieja y había otra en curso, se ofrece continuarla o dejarla incompleta. */}
      {otraEnCurso ? <AvisoDeEntrenamientoEnCurso enCurso={otraEnCurso} token={token} sesionPerdida={sesionPerdida} ir={ir} alTerminar={() => void abrir()} motivo={MOTIVO_ANTES_DE_INICIAR} /> : null}
      {executionId ? (
        <Boton texto="Ver registro" tipo="secundario" onPress={() => ir({ nombre: 'ejecucion-de-entrenamiento', id: executionId })} />
      ) : (
        <AlLado>
          <Boton texto={continuar ? COPY_ENTRENAMIENTO_POR_SERIE.continuarEntrenamiento : TEXTOS_DE_LA_VUELTA.empezar} onPress={() => void abrir()} ocupado={abriendo} />
          {yaLaHice ? <Boton texto={TEXTOS_DEL_REGISTRO_RAPIDO.yaLaHice} tipo="secundario" onPress={() => ir(aRegistroRapido(o))} deshabilitado={abriendo} icono="ya-la-hice" /> : null}
        </AlLado>
      )}
      <Desplegable titulo={ejerciciosYSeries(o.plannedSession.prescriptions)} icono="lista">
        {detalle.bloque ? <Text style={estilos.detalle}>{detalle.bloque}</Text> : null}
        {/* Rediseño (maqueta del 2026-12-03): la grilla de miniaturas con «3×12» y el nombre cortado. Lo plegado se monta
            al abrir, así las imágenes se piden recién ahí: abrir Inicio no suma lecturas. */}
        <EjerciciosEnMiniatura ocurrencia={o} token={token} sesionPerdida={sesionPerdida} />
      </Desplegable>
    </View>
  );
}

/**
 * Los ejercicios de la sesión en la grilla de miniaturas (rediseño de Entrenamiento, maqueta del 2026-12-03). Se monta
 * al abrir el desplegable: recién ahí pide la ficha visual de los ejercicios (`fichas-de-ejercicios.ts`, en memoria), y si
 * Entrenamiento ya la pidió, no pide nada.
 */
function EjerciciosEnMiniatura({ ocurrencia: o, token, sesionPerdida }: { ocurrencia: Ocurrencia; token: string; sesionPerdida: AlPerderLaSesion }) {
  const fichas = useFichasDeEjercicios(token, ejerciciosDeLaSesion(o.plannedSession), sesionPerdida);
  return <GrillaDeLaSesion sesion={o.plannedSession} fichas={fichas} token={token} sesionPerdida={sesionPerdida} />;
}

/**
 * PG-01 (WP-PULIDO-GRANDES, con PG-D1 decidida por Dirección el 2026-11-13): un plan sin días con dos o más sesiones
 * muestra una sola: la que sigue en el orden del plan, después de la última realizada (`la-que-sigue.ts`). «Sigue en tu
 * plan» dice de dónde sale el orden. «Otra sesión» abre una hoja desde abajo con todas, en el orden del plan y con el
 * mismo peso, cada una con lo que pasó esta semana; elegir una la pone en la tarjeta por hoy, y «Volver a la que sigue»
 * deshace la elección. BE no elige por la hora ni por el día, no oculta sesiones ni marca nada como atrasado.
 */
function LaQueSigue({
  ocurrencias,
  registradas,
  hoy,
  token,
  sesionPerdida,
  accesoRetirado,
  ir,
}: {
  ocurrencias: readonly Ocurrencia[];
  registradas: readonly SesionRegistrada[] | null;
  hoy: string;
  token: string;
  sesionPerdida: AlPerderLaSesion;
  accesoRetirado: (r: Resultado<unknown>) => boolean;
  ir: Ir;
}) {
  const [hoja, setHoja] = useState(false);
  // La elección vale por hoy y mientras dure la sesión, como el día del plan de Nutrición.
  const [elegida, elegir] = useSeleccionRecordada<string | null>(token, `inicio-otra-sesion:${hoy}`, null);
  const sigue = sesionQueSigue(ocurrencias.map((o) => o.plannedSession), registradas);
  const indiceElegido = elegida ? ocurrencias.findIndex((o) => o.plannedSession.sessionId === elegida) : -1;
  const o = ocurrencias[indiceElegido >= 0 ? indiceElegido : (sigue?.indice ?? 0)];
  if (!o || !sigue) return null;
  const conEleccion = indiceElegido >= 0 && indiceElegido !== sigue.indice;
  return (
    <View>
      <SesionDeHoy
        key={o.occurrenceId}
        ocurrencia={o}
        hoy={hoy}
        token={token}
        sesionPerdida={sesionPerdida}
        accesoRetirado={accesoRetirado}
        ir={ir}
        encabezado={conEleccion ? TP.elegidaPorVos : encabezadoDeLaQueSigue(sigue.motivo)}
        alLadoDelNombre={
          // 0.36 · B: «Otra sesión ›», chico, a la derecha del nombre de la sesión.
          <Boton texto={TP.otraSesion} etiqueta={TP.otraSesionParaLeer(ocurrencias.length)} tipo="secundario" icono="derecha" iconoAlFinal onPress={() => setHoja(true)} />
        }
      />
      {/* 0.36 · B: sin «En el orden que armó tu profesional.»; «Sigue en tu plan» ya lo dice arriba del nombre. */}
      {conEleccion ? <Boton texto={TP.volverALaQueSigue} tipo="secundario" onPress={() => elegir(null)} /> : null}
      <HojaDeLasSesiones
        visible={hoja}
        ocurrencias={ocurrencias}
        registradas={registradas}
        hoy={hoy}
        onElegir={(sessionId) => {
          elegir(sessionId === ocurrencias[sigue.indice]?.plannedSession.sessionId ? null : sessionId);
          setHoja(false);
        }}
        onCerrar={() => setHoja(false)}
      />
    </View>
  );
}

/**
 * La hoja de «Otra sesión»: todas las sesiones del plan, en su orden y con el mismo peso (ninguna destacada), cada una
 * con su estado de la semana. Tocar una la elige. Se cierra con la cruz, tocando afuera o con el botón atrás. Con
 * «reducir movimiento», aparece sin deslizarse.
 */
function HojaDeLasSesiones({
  visible,
  ocurrencias,
  registradas,
  hoy,
  onElegir,
  onCerrar,
}: {
  visible: boolean;
  ocurrencias: readonly Ocurrencia[];
  registradas: readonly SesionRegistrada[] | null;
  hoy: string;
  onElegir: (sessionId: string) => void;
  onCerrar: () => void;
}) {
  const reducido = useMovimientoReducido();
  const { height } = useWindowDimensions();
  // Android es edge-to-edge: el pie de la hoja no puede quedar bajo la barra del sistema.
  const { bottom: abajo } = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType={reducido ? 'none' : 'slide'} onRequestClose={onCerrar} statusBarTranslucent>
      <View style={estilosDeLaQueSigue.fondo}>
        <Pressable style={estilosDeLaQueSigue.afuera} onPress={onCerrar} accessible={false} importantForAccessibility="no" />
        <ScrollView style={[estilosDeLaQueSigue.hoja, { maxHeight: Math.round(height * 0.8) }]} contentContainerStyle={[estilosDeLaQueSigue.contenido, { paddingBottom: abajo + 32 }]} accessibilityViewIsModal>
          <View style={estilosDeLaQueSigue.cabeza}>
            <Text style={estilosDeLaQueSigue.titulo} accessibilityRole="header">
              {TP.lasSesionesDeTuPlan(ocurrencias.length)}
            </Text>
            <BotonDeIcono nombre="cerrar" etiqueta={TP.cerrarLaLista} onPress={onCerrar} />
          </View>
          <Parrafo tenue>Tu plan tiene varias sesiones. Elegí la que hiciste o vas a hacer.</Parrafo>
          {ocurrencias.map((x) => {
            const estado = estadoEnLaSemana(x.plannedSession.sessionId, registradas, hoy);
            return (
              <Pressable
                key={x.occurrenceId}
                accessibilityRole="button"
                accessibilityLabel={[x.plannedSession.label, estado].filter(Boolean).join('. ')}
                onPress={() => onElegir(x.plannedSession.sessionId)}
                style={({ pressed }) => [estilosDeLaQueSigue.renglon, pressed && estilosDeLaQueSigue.presionado]}
              >
                <Text style={estilos.nombre}>{x.plannedSession.label}</Text>
                {estado ? <Text style={estilos.detalle}>{estado}</Text> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}

const estilosDeLaQueSigue = estilosPorTema((COLOR) => ({
  // 0.36 · B: el nombre de la sesión y, a la derecha, «Otra sesión ›» chico; si no entran, el botón baja.
  filaDelNombre: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 },
  nombreEnLaFila: { flexShrink: 1, flexGrow: 1 },
  encabezado: { fontSize: 13, fontWeight: '700', letterSpacing: 0.4, color: COLOR.tenue, marginBottom: 2 },
  fondo: { flex: 1, justifyContent: 'flex-end', backgroundColor: COLOR.velo },
  afuera: { flex: 1 },
  hoja: { backgroundColor: COLOR.superficieElevada, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  contenido: { padding: 20, paddingBottom: 32, gap: 4 },
  cabeza: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  titulo: { flex: 1, fontSize: 20, fontWeight: '800', color: COLOR.texto },
  // Todas con el mismo peso: el mismo renglón, sin color de estado ni marca para ninguna.
  renglon: { minHeight: 56, justifyContent: 'center', paddingVertical: 10, borderTopWidth: 1, borderTopColor: COLOR.borde },
  presionado: { opacity: 0.6 },
}));

// ─── La actividad de 30 días, en una tarjeta chica (AV2-07, AV2-12) ─────────────────────────────

/**
 * API-TRN-19-LISTA, la lista de «Tu historial», de los últimos 30 días: solo se cuenta. La lectura la hace Inicio y la
 * comparte con la tira de la semana; es la misma clave que «Tu historial». Una tarjeta chica, al lado de la medida, como
 * en la maqueta: «2 realizadas · 1 no realizada · 30 días», y el lector, «Actividad de los últimos 30 días: 2 realizadas
 * y 1 no realizada» (§3.4).
 */
export function ActividadDeEntrenamiento({ lectura, ir, ancho, iconoArriba }: { lectura: LecturaRecordada<ActividadLeida>; ir: Ir; ancho: number; iconoArriba: boolean }) {
  const { r, cargar, sinActualizar } = lectura;
  const visibles = useEjemplosVisibles();
  let contenido: ReactNode;
  if (!r) contenido = <Verificando />;
  else if (faltaElA3(r)) contenido = <SinA3 texto={COPY_ENTRENAMIENTO.historialNecesitaA3} ir={ir} />;
  else if (!r.ok) contenido = <NoSePudo falla={r} reintentar={() => void cargar()} />;
  else {
    // DL-170 (AV2-12, con AV2-D2): lo hecho y lo no hecho por separado, de la misma lectura que «Tu historial».
    const a = actividadDeInicio(r.datos);
    contenido = a.vacia ? (
      <>
        <Parrafo tenue>{a.texto}</Parrafo>
        {/* DL-211: sin ninguna sesión registrada, debajo, cómo se va a ver. */}
        {seMuestraElEjemplo(vacioDeLaActividad(r), visibles) ? <EjemploDeActividad /> : null}
      </>
    ) : (
      <View accessible accessibilityLabel={a.paraLeer}>
        {a.realizadas !== null ? <Cifra valor={numero(a.realizadas)} unidad={a.unidad} tamano={26} /> : null}
        <Text style={estilos.detalle}>{a.detalle}</Text>
      </View>
    );
  }
  return (
    <TarjetaDeInicio zona="entrenamiento" titulo={T.actividad} icono="linea-de-tiempo" ancho={ancho} iconoArriba={iconoArriba}>
      {contenido}
      <SinActualizar visible={sinActualizar} onReintentar={() => void cargar()} />
    </TarjetaDeInicio>
  );
}

/** DL-211 · la actividad de ejemplo, en la tarjeta chica: las sesiones realizadas de los últimos 30 días. */
function EjemploDeActividad() {
  const a = actividadDeInicioDeEjemplo(useDiaDeLaApi());
  return (
    <Ejemplo cuando={CUANDO_EN_LA_APP.sesiones} chico>
      {a.realizadas !== null ? <Cifra valor={numero(a.realizadas)} unidad={a.unidad} tamano={26} /> : null}
      <Text style={estilos.detalle}>{a.detalle}</Text>
    </Ejemplo>
  );
}
