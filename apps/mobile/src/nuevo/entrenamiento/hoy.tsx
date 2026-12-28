/**
 * Entrenamiento · Hoy: una sesión, la que toca, con su aro en minutos, la foto del ejercicio que se mira y lo que se puede
 * hacer con ella. Cuál se ve y por qué lo decide `dia.ts`: la que está en curso, la que eligió la persona, la de la agenda, o
 * la que sigue en el orden del plan. Las demás quedan a un toque.
 *
 * Abajo, lo que quedó pendiente, las indicaciones del profesional y los ejercicios con la última vez de cada uno.
 */
import { COPY_ENTRENAMIENTO, COPY_ENTRENAMIENTO_POR_SERIE, type Ocurrencia, type PrescripcionConObjetivos, type Resultado } from '@be/domain';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { api } from '../../api';
import { useEntrenamientoLocal } from '../../entrenamiento-en-curso';
import { esquemaDeLaMiniatura } from '../../esquema-de-la-sesion';
import { useFichasDeEjercicios } from '../../fichas-de-ejercicios';
import type { SesionRegistrada } from '../../la-que-sigue';
import { useLecturaRecordada, useSeleccionRecordada } from '../../lecturas';
import type { Ir } from '../../navegacion';
import { estadoParaElLector } from '../../para-el-lector';
import { agendaDeLasSemanas } from '../../semanas-de-entrenamiento';
import { marchaDeLaSesionEnCurso, sesionEnCursoParaMostrar, type EnCurso, type MarchaDeLaCorrida } from '../../sesion-en-curso';
import { AVISO_SIN_PLAN_POR_SERIE } from '../../series-de-la-sesion';
import { TEXTOS_DEL_PULIDO as TP } from '../../textos-del-pulido';
import { Boton, type ConPuntero } from '../boton';
import { Columnas } from '../columnas';
import { COMPU } from '../compu';
import { LaFrase } from '../frase';
import { Guia, sector } from '../guia/guia';
import { Icono } from '../icono';
import { ImagenRedonda } from '../imagen-redonda';
import { Verificando } from '../inicio/bloques';
import { Aviso, Renglon, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema, RADIO, TOQUE } from '../tema';
import { Texto } from '../texto';
import { useEsCompu } from '../usar-compu';
import { comoSeEstaHaciendo, laSerieQueCorre, useEjerciciosCambiados } from '../sesion/cambiados';
import { AccionesDeLaSesion, EnCursoDeOtroDia, type Pendiente } from './acciones';
import { cargaQuePideElPlan, deCuando, fraseDeLaSesion, fueHecha, minutosDeLaSesion, noSePudo, previstasPorSemana, sesionALaVista, textoDeLaSemana, textoDelPorQue, type LaQueSeguia, type SesionALaVista } from './dia';
import { musculosDe } from '../sesion/musculos';
import { fichaDe, fotoDe, ListaDeEjercicios, TecnicaDelEjercicio } from './ejercicio';
import { AroDeLaSesion } from './escena';
import { useAgenda, useLoEmpezado, useRegistradas, useRegistrosRecientes, useSesionEntera, type Agenda, type AlPerderLaSesion, type EntrenamientoDeHoy } from './lecturas';
import { HojaDeOtroLado } from './entreno-en-otro-lado';
import { HojaDeNoPuedo } from './no-puedo';
import { OtraCosaHoy } from './hice-otra-actividad';
import { HojaDeOtraSesion } from './otra-sesion';
import { HojaDeOtroDia } from './otro-dia';
import { TEXTOS_DE_OTRO_LADO } from './otro-lado';
import { TusDias } from './pendientes';
import { lineaDeLaSesion } from './textos';

/** El radio del aro: en un teléfono bajo se achica para que «Empezar» quede en la primera vista. */
const RADIOS = { compu: 196, telefono: 124, telefonoBajo: 104 } as const;
const ALTO_BAJO = 850;
const FOTO_CHICA = 40;

/** Las sesiones del plan que rige: «Hoy» puede traer también una de la versión anterior, con un borrador de hoy. */
export const sesionesDelPlan = (hoy: EntrenamientoDeHoy): readonly Ocurrencia[] => hoy.occurrences.filter((o) => !hoy.activePlan || o.planId === hoy.activePlan.planId);

/** La sesión en curso de cualquier día, de este o de otro dispositivo. Si la API no la puede dar, vale la del teléfono. */
export function useEnCurso(token: string, sesionPerdida: AlPerderLaSesion) {
  const { r, cargar } = useLecturaRecordada(token, 'entrenamiento-en-curso', useCallback(() => api.sesionEnCurso(token), [token]), sesionPerdida);
  const local = useEntrenamientoLocal();
  const remota = r?.ok ? r.datos.data.inProgress : null;
  const ahora = sesionEnCursoParaMostrar(remota, local.sesiones());
  const delTelefono = ahora ? (local.sesiones().find((s) => s.draftId === ahora.draftId) ?? null) : null;
  return { ahora, marcha: marchaDeLaSesionEnCurso(remota, delTelefono), serie: laSerieQueCorre(delTelefono), foco: delTelefono?.foco?.prescriptionId ?? null, confirmado: r?.ok === true && ahora === null, cargar } as const;
}

/** La sesión que toca, con lo que hace falta para decidirlo: Hoy y Plan abren en la misma. */
export function useLaQueSeVe({ dia, datos, token, sesionPerdida }: { readonly dia: string; readonly datos: EntrenamientoDeHoy; readonly token: string; readonly sesionPerdida: AlPerderLaSesion }) {
  const enCurso = useEnCurso(token, sesionPerdida);
  const { agenda, llego, cargar: cargarAgenda } = useAgenda(token, dia, sesionPerdida);
  const registradas = useRegistradas(token, dia, sesionPerdida);
  // La misma elección de Inicio: vale por hoy y mientras dure la sesión.
  const [elegida, elegir] = useSeleccionRecordada<string | null>(token, `inicio-otra-sesion:${dia}`, null);
  const plan = useMemo(() => sesionesDelPlan(datos), [datos]);
  const [laQueSeguia, recordarLaQueSigue] = useSeleccionRecordada<LaQueSeguia | null>(token, `entrenamiento-la-que-sigue:${dia}`, null);
  const vista = sesionALaVista({ plan, enCurso: enCurso.ahora?.occurrenceId ?? null, elegida, agenda, registradas, laQueSeguia, hoy: datos.date });
  const aRecordar = vista && registradas && (vista.porQue.tipo === 'sigue' || vista.porQue.tipo === 'primera') ? vista : null;
  const laQueSigue = aRecordar ? plan[aRecordar.indice]!.plannedSession.sessionId : null;
  useEffect(() => {
    if (aRecordar && laQueSigue && laQueSigue !== laQueSeguia?.sessionId) recordarLaQueSigue({ sessionId: laQueSigue, porQue: aRecordar.porQue });
  }, [aRecordar, laQueSigue, laQueSeguia, recordarLaQueSigue]);
  return { plan, vista: llego ? vista : null, enCurso, agenda, registradas, elegir, cargarAgenda } as const;
}

export function HoyDeEntrenamiento({
  hoy: dia,
  datos,
  identidadId,
  recargar,
  token,
  sesionPerdida,
  accesoRetirado,
  ir,
}: {
  readonly hoy: string;
  readonly datos: EntrenamientoDeHoy;
  readonly identidadId: string;
  readonly recargar: () => void;
  readonly token: string;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly accesoRetirado: (r: Resultado<unknown>) => boolean;
  readonly ir: Ir;
}) {
  const { plan, vista, enCurso, agenda, registradas, elegir, cargarAgenda } = useLaQueSeVe({ dia, datos, token, sesionPerdida });
  const recargarTodo = () => {
    recargar();
    void cargarAgenda();
    void enCurso.cargar();
  };
  // La que corre es de otro día, o de una versión anterior del plan: no es ninguna de estas.
  const deOtroDia = enCurso.ahora && !plan.some((o) => o.occurrenceId === enCurso.ahora?.occurrenceId) ? enCurso.ahora : null;

  return (
    <View style={estilos.pantalla}>
      {deOtroDia ? <EnCursoDeOtroDia enCurso={deOtroDia} cuando={deCuando(deOtroDia.fecha, datos.date)} token={token} sesionPerdida={sesionPerdida} ir={ir} alTerminar={recargarTodo} /> : null}
      {plan.length === 0 ? (
        <Texto clase="nota" color="tenue">
          {COPY_ENTRENAMIENTO.planSinSesiones}
        </Texto>
      ) : !vista ? (
        <Verificando />
      ) : (
        <LaSesion
          key={plan[vista.indice]!.occurrenceId}
          ocurrencia={plan[vista.indice]!}
          vista={vista}
          plan={plan}
          dia={datos.date}
          agenda={agenda}
          registradas={registradas ?? null}
          marcha={enCurso.marcha}
          serie={enCurso.serie}
          foco={enCurso.foco}
          enCurso={enCurso.ahora}
          bloqueadaPor={deOtroDia}
          elegir={elegir}
          recargar={recargarTodo}
          identidadId={identidadId}
          token={token}
          sesionPerdida={sesionPerdida}
          accesoRetirado={accesoRetirado}
          ir={ir}
        />
      )}
    </View>
  );
}

function LaSesion({
  ocurrencia: o,
  vista,
  plan,
  dia,
  agenda,
  registradas,
  marcha,
  serie,
  foco,
  enCurso,
  bloqueadaPor,
  elegir,
  recargar,
  identidadId,
  token,
  sesionPerdida,
  accesoRetirado,
  ir,
}: {
  readonly ocurrencia: Ocurrencia;
  readonly vista: SesionALaVista;
  readonly plan: readonly Ocurrencia[];
  readonly dia: string;
  readonly agenda: Agenda | null;
  readonly registradas: readonly SesionRegistrada[] | null;
  readonly marcha: MarchaDeLaCorrida;
  readonly serie: string | null;
  /** El ejercicio en el que va la que está en curso, si corre en este teléfono. */
  readonly foco: string | null;
  readonly enCurso: EnCurso | null;
  readonly bloqueadaPor: EnCurso | null;
  readonly elegir: (sessionId: string | null) => void;
  readonly recargar: () => void;
  readonly identidadId: string;
  readonly token: string;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly accesoRetirado: (r: Resultado<unknown>) => boolean;
  readonly ir: Ir;
}) {
  const compu = useEsCompu();
  const alto = useWindowDimensions().height;
  const { sesion: delPlan, entera, fallo, notacion, semana, cargar } = useSesionEntera(token, o, sesionPerdida);
  // Empezada con ejercicios cambiados, se muestra lo que se está haciendo.
  const local = useEntrenamientoLocal();
  const empezada = local.sesiones().find((s) => s.occurrenceId === o.occurrenceId) ?? null;
  const loEmpezado = useLoEmpezado(token, o, empezada?.borrador ?? null, sesionPerdida);
  const cambiados = useEjerciciosCambiados(
    (loEmpezado?.exercises ?? []).flatMap((e) => (e.substituted ? [{ prescriptionId: e.prescriptionId, versionId: e.performedExerciseVersionId, nombre: e.performedExerciseName }] : [])),
    (texto) => api.buscarEjercicios(token, texto, null),
  );
  const sesion = useMemo(() => ({ ...delPlan, prescriptions: [...comoSeEstaHaciendo(delPlan.prescriptions, cambiados)] }), [delPlan, cambiados]);
  const fichas = useFichasDeEjercicios(token, sesion.prescriptions.map((p) => p.exerciseId).filter((id) => id !== ''), sesionPerdida);
  const registros = useRegistrosRecientes(token, dia, sesionPerdida);
  const [mirado, setMirado] = useState(() => Math.max(0, o.plannedSession.prescriptions.findIndex((p) => p.prescriptionId === foco)));
  const [tecnica, setTecnica] = useState<PrescripcionConObjetivos | null>(null);
  const [hoja, setHoja] = useState<'no-puedo' | 'otra' | 'otro-dia' | 'otro-lado' | null>(null);
  // La hoja lee el catálogo entero: se arma la primera vez que se pide, y después queda armada.
  const [conOtroLado, setConOtroLado] = useState(false);
  const [anchoDeLaFrase, setAnchoDeLaFrase] = useState<number>(COMPU.pie);
  const cerrar = () => setHoja(null);

  const minutos = useMemo(() => (entera ? minutosDeLaSesion(sesion) : null), [entera, sesion]);
  const ejercicios = sesion.prescriptions;
  const elegido = Math.min(mirado, Math.max(0, ejercicios.length - 1));
  const elQueSeMira = ejercicios[elegido] ?? null;
  const otrasDeHoy = plan.filter((x) => x.occurrenceId !== o.occurrenceId && x.execution.state === 'REGISTERED');
  const hizoOtra = otrasDeHoy.some(fueHecha);
  const { porQue } = vista;
  const corriendo = porQue.tipo === 'en-curso';
  const sinRegistrar = o.execution.state !== 'REGISTERED';
  const esLaDeHoy = porQue.tipo === 'elegida' || porQue.tipo === 'toca-hoy' || (porQue.tipo !== 'proxima' && !hizoOtra);
  const frase = fraseDeLaSesion({ sesion: o, porQue, enPausa: marcha === 'en-pausa', hizoOtra });
  const linea = lineaDeLaSesion(sesion, minutos, fichas);
  const aclaracion = [corriendo ? serie : textoDelPorQue(porQue, dia), textoDeLaSemana(registradas, previstasPorSemana(agenda ? agendaDeLasSemanas(agenda) : null), dia)].filter(Boolean).join(' · ');
  const pendiente = pendienteParaPreguntar(agenda, plan, o);
  // Solo antes de empezarla: ya empezada, los ejercicios se cambian de a uno adentro de la sesión.
  const sinEmpezar = o.execution.state !== 'REGISTERED' && o.execution.state !== 'DRAFT_IN_PROGRESS' && !empezada;

  const aro =
    ejercicios.length > 0 ? (
      <AroDeLaSesion
        ejercicios={ejercicios.map((p) => ({ prescriptionId: p.prescriptionId, nombre: p.exerciseName, mediaId: fotoDe(fichas, p), musculos: musculosDe(fichaDe(fichas, p)) }))}
        minutos={minutos}
        elegido={elegido}
        alElegir={setMirado}
        paraLeer={[o.plannedSession.label, linea, ejercicios.map((p) => p.exerciseName).join(', ')].filter(Boolean).join('. ')}
        token={token}
        sesionPerdida={sesionPerdida}
        tope={compu ? RADIOS.compu : alto < ALTO_BAJO ? RADIOS.telefonoBajo : RADIOS.telefono}
      />
    ) : null;

  const loQueSeHace = (
    <View style={estilos.columna} onLayout={(e) => setAnchoDeLaFrase(Math.round(e.nativeEvent.layout.width))}>
      <View style={estilos.textos}>
        <LaFrase frase={frase} anchoDeLaCompu={compu ? anchoDeLaFrase : null} />
        {linea ? <Texto clase="nombre">{linea}</Texto> : null}
        {aclaracion ? (
          <Texto clase="nota" color="tenue">
            {aclaracion}
          </Texto>
        ) : null}
        {semana ? (
          <Texto clase="nota" color="tenue">
            {semana}
          </Texto>
        ) : null}
      </View>
      {ejercicios.length > 0 ? (
        <View style={estilos.fotos}>
          {ejercicios.map((p, i) => (
            <Pressable
              key={p.prescriptionId}
              accessibilityRole="button"
              accessibilityLabel={`${p.exerciseName}, ${i + 1} de ${ejercicios.length}`}
              {...estadoParaElLector({ selected: i === elegido }, 'button')}
              onPress={() => setMirado(i)}
              style={({ pressed, hovered }: ConPuntero) => [estilos.foto, i === elegido && estilos.fotoElegida, hovered && i !== elegido && estilos.fotoEncima, pressed && estilos.apretado]}
            >
              <ImagenRedonda token={token} mediaId={fotoDe(fichas, p)} sesionPerdida={sesionPerdida} diametro={FOTO_CHICA} icono="entrenamiento" />
            </Pressable>
          ))}
        </View>
      ) : (
        <Texto clase="nota" color="tenue">
          {COPY_ENTRENAMIENTO.sinPrescripciones}
        </Texto>
      )}
      {elQueSeMira ? (
        <View ref={sector('entrenamiento:ejercicio')} collapsable={false}>
          <ElEjercicio p={elQueSeMira} alTocar={() => setTecnica(elQueSeMira)} />
        </View>
      ) : null}
      <View ref={esLaDeHoy && sinEmpezar && !bloqueadaPor && ejercicios.length > 0 ? sector('entrenamiento:acciones') : undefined} collapsable={false}>
        <AccionesDeLaSesion
          ocurrencia={o}
          esLaDeHoy={esLaDeHoy}
          bloqueadaPor={bloqueadaPor}
          pendiente={pendiente}
          token={token}
          sesionPerdida={sesionPerdida}
          accesoRetirado={accesoRetirado}
          ir={ir}
          alSaltear={recargar}
        />
      </View>
      {corriendo ? null : (
        <View style={estilos.chicos}>
          {plan.length > 1 ? <Boton texto={TP.otraSesion} etiqueta={TP.otraSesionParaLeer(plan.length)} alto="chico" alTocar={() => setHoja('otra')} style={estilos.chico} /> : null}
          {porQue.tipo === 'elegida' ? <Boton texto={TP.volverALaQueSigue} alto="chico" alTocar={() => elegir(null)} style={estilos.chico} /> : null}
          {esLaDeHoy && sinEmpezar && !bloqueadaPor && ejercicios.length > 0 ? (
            <Boton
              texto={TEXTOS_DE_OTRO_LADO.boton}
              etiqueta={`${TEXTOS_DE_OTRO_LADO.titulo}: ${o.plannedSession.label}`}
              alto="chico"
              alTocar={() => {
                setConOtroLado(true);
                setHoja('otro-lado');
              }}
              style={estilos.chico}
            />
          ) : null}
          {esLaDeHoy && sinRegistrar ? <Boton texto="Hoy no puedo" etiqueta={`Hoy no puedo con ${o.plannedSession.label}`} alto="chico" alTocar={() => setHoja('no-puedo')} style={estilos.chico} /> : null}
        </View>
      )}
    </View>
  );

  return (
    <>
      <Guia de="entrenamiento" />
      <Columnas
        parte="54%"
        primera={
          aro ? (
            <View ref={sector('entrenamiento:aro')} collapsable={false}>
              {aro}
            </View>
          ) : null
        }
        segunda={loQueSeHace}
      />
      <Columnas
        separacion={ESPACIO.grande}
        primera={
          <>
            {otrasDeHoy.length > 0 ? <LoDeHoy sesiones={otrasDeHoy} ir={ir} /> : null}
            {agenda ? <TusDias agenda={agenda} plan={plan} hoy={dia} primera={compu} enCurso={enCurso} token={token} sesionPerdida={sesionPerdida} accesoRetirado={accesoRetirado} ir={ir} alSaltear={recargar} /> : null}
            {sesion.instructions ? (
              <Seccion titulo="Lo que te indicó tu profesional" primera={compu}>
                <Texto clase="lectura">{sesion.instructions}</Texto>
              </Seccion>
            ) : null}
            <OtraCosaHoy hoy={dia} token={token} sesionPerdida={sesionPerdida} primera={compu} />
            <Seccion titulo="¿Fue otro día?" primera={compu}>
              <Texto clase="nota" color="tenue">
                Si hiciste una sesión y no la registraste, todavía podés.
              </Texto>
              <Boton texto={COPY_ENTRENAMIENTO.registrarOtroDia} icono="calendario" alTocar={() => setHoja('otro-dia')} style={estilos.suelto} />
            </Seccion>
          </>
        }
        segunda={
          ejercicios.length > 0 ? (
            <Seccion titulo="Los ejercicios" primera={compu}>
              {fallo ? (
                <Aviso titulo={AVISO_SIN_PLAN_POR_SERIE} icono="info">
                  <Boton texto={COPY_ENTRENAMIENTO_POR_SERIE.reintentar} alTocar={() => void cargar()} />
                </Aviso>
              ) : null}
              <ListaDeEjercicios sesion={sesion} fichas={fichas} registros={registros} hoy={dia} notacion={notacion} token={token} sesionPerdida={sesionPerdida} />
            </Seccion>
          ) : null
        }
      />
      <TecnicaDelEjercicio prescripcion={tecnica} fichas={fichas} token={token} sesionPerdida={sesionPerdida} alCerrar={() => setTecnica(null)} />
      <HojaDeOtraSesion visible={hoja === 'otra'} plan={plan} aLaVista={o.plannedSession.sessionId} registradas={registradas} hoy={dia} token={token} sesionPerdida={sesionPerdida} elegir={elegir} alCerrar={cerrar} />
      <HojaDeOtroDia visible={hoja === 'otro-dia'} hoy={dia} token={token} sesionPerdida={sesionPerdida} accesoRetirado={accesoRetirado} ir={ir} alCerrar={cerrar} />
      {conOtroLado ? (
        <HojaDeOtroLado
          visible={hoja === 'otro-lado'}
          ocurrencia={o}
          ejercicios={ejercicios}
          fichas={fichas}
          registros={registros}
          pendiente={pendiente}
          identidadId={identidadId}
          token={token}
          sesionPerdida={sesionPerdida}
          accesoRetirado={accesoRetirado}
          ir={ir}
          alSaltear={recargar}
          alCerrar={cerrar}
        />
      ) : null}
      <HojaDeNoPuedo
        visible={hoja === 'no-puedo'}
        etiqueta={o.plannedSession.label}
        occurrenceId={o.occurrenceId}
        token={token}
        sesionPerdida={sesionPerdida}
        alCerrar={cerrar}
        alAvisar={() => {
          cerrar();
          recargar();
        }}
      />
    </>
  );
}

/** El ejercicio que se mira en el aro, con lo que pide: abre su técnica. */
function ElEjercicio({ p, alTocar }: { readonly p: PrescripcionConObjetivos; readonly alTocar: () => void }) {
  const esquema = esquemaDeLaMiniatura(p);
  const pedida = cargaQuePideElPlan(p);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[p.exerciseName, pedida, esquema.paraLeer].filter(Boolean).join(', ')}
      accessibilityHint="Abre la técnica"
      onPress={alTocar}
      style={({ pressed, hovered }: ConPuntero) => [estilos.ejercicio, hovered && estilos.encima, pressed && estilos.apretado]}
    >
      <Texto clase="notaFuerte" numberOfLines={2} style={estilos.nombreDelEjercicio}>
        {p.exerciseName}
      </Texto>
      <Texto clase="dato" color="tenue">
        {[pedida, esquema.texto].filter(Boolean).join(' · ')}
      </Texto>
      <Icono nombre="derecha" tamano={18} color="tenue" />
    </Pressable>
  );
}

/** Lo que ya se registró hoy, además de la sesión que se ve. */
function LoDeHoy({ sesiones, ir }: { readonly sesiones: readonly Ocurrencia[]; readonly ir: Ir }) {
  return (
    <Seccion titulo="Lo que registraste hoy" primera>
      {sesiones.map((o) => {
        const id = o.execution.executionId;
        return <Renglon key={o.occurrenceId} titulo={o.plannedSession.label} detalle={noSePudo(o) ? 'Avisaste que no podías' : 'Hecha'} alTocar={id ? () => ir({ nombre: 'ejecucion-de-entrenamiento', id }) : undefined} />;
      })}
    </Seccion>
  );
}

/** La primera pendiente de otro día, para preguntar por ella antes de empezar esta. La misma sesión se resuelve sola al hacerla. */
function pendienteParaPreguntar(agenda: Agenda | null, plan: readonly Ocurrencia[], o: Ocurrencia): Pendiente | null {
  const p = agenda?.pending.find((x) => x.sessionId !== o.plannedSession.sessionId);
  const etiqueta = p ? plan.find((x) => x.plannedSession.sessionId === p.sessionId)?.plannedSession.label : undefined;
  return p && etiqueta ? { etiqueta, fecha: p.plannedDate, occurrenceId: p.occurrenceId } : null;
}

const estilos = estilosPorTema((C) => ({
  pantalla: { gap: ESPACIO.grande },
  columna: { gap: ESPACIO.medio },
  textos: { gap: ESPACIO.minimo },
  fotos: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.minimo },
  foto: { width: TOQUE + 4, height: TOQUE + 4, alignItems: 'center', justifyContent: 'center', borderRadius: RADIO.pildora, borderWidth: 2, borderColor: 'transparent' },
  fotoElegida: { borderColor: C.accion },
  fotoEncima: { borderColor: C.bordeControl },
  ejercicio: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico, minHeight: TOQUE, paddingVertical: ESPACIO.chico, paddingHorizontal: ESPACIO.normal, borderRadius: RADIO.pildora, borderWidth: 1, borderColor: C.bordeControl },
  nombreDelEjercicio: { flex: 1, minWidth: 0 },
  encima: { backgroundColor: C.velo },
  apretado: { opacity: 0.6 },
  chicos: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  // Menos aire a los costados: los tres entran en un renglón del teléfono. «Hoy no puedo» solo, abajo, quedaba tapado por la barra.
  chico: { flexGrow: 0, paddingHorizontal: 10 },
  suelto: { alignSelf: 'flex-start' },
}));
