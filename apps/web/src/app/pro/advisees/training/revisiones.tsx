'use client';

/**
 * Revisiones de entrenamiento (B10-06 §42-§47).
 * - Ver el contexto no es revisar: hace falta «Registrar revisión» con todos sus componentes.
 * - Seis resultados, ninguno más: no hay un séptimo «Progresar». Una progresión se registra como «Ajustar» o
 *   «Sustituir» según su efecto sobre el plan, y la decide el profesional (B10-06:1053-1073; REG-06-117).
 * - El contexto no muestra volumen, marcas, mapa ni puntaje: esas proyecciones no existen en P0 (09v10 §40).
 * - Aplicar es un paso aparte: la revisión queda registrada aunque todavía no se aplique (B10-06:1077-1093).
 * - El período se elige (B10-06:1027-1036): al cerrar un bloque de cuatro semanas, la evidencia es de cuatro semanas.
 * WP-ESCRITORIO-AREAS, parte 10 (la maqueta 06, dibujada para Nutrición; DEC-17 a DEC-20): la misma pantalla que en
 * Nutrición, con las piezas de `revision-en-preparacion.tsx`. Lo que difiere: la evidencia son sesiones, la grilla trae
 * solo los días con sesiones y la cuenta de los demás (DEC-18), y el nuevo objetivo es un enunciado con su fundamento.
 * Los errores ahora se dicen también en cada campo, como en Nutrición.
 * DL-154 (hallazgo UX-02): cada revisión registrada dice su período, quién la registró y la evidencia que se marcó al
 * registrarla, consultable con «Ver la evidencia» (`evidencia-registrada.tsx`); una sesión se abre en el panel, con el
 * permiso de hoy.
 */
import {
  componerLasSesiones,
  COPY_ENTRENAMIENTO,
  EFECTO_VISIBLE_DE_RESULTADO_DE_ENTRENAMIENTO,
  ETIQUETA_DE_RESULTADO,
  etiquetaDeCondicionRegistrada,
  fechaCivil,
  registroVigente,
  sesionesDelPeriodoEnPalabras,
  todasLasPaginas,
  type ContextoDeRevisionDeEntrenamientoResponse,
  type EjecucionDeEntrenamiento,
  type EvaluacionDeEntrenamiento,
  type GraficoAdjunto,
  type OrigenDeDato,
  type PlanConObjetivos,
  type RevisionDeEntrenamiento,
  type VersionDeObjetivoDeEntrenamiento,
} from '@be/domain';
import { Enlace } from '../../../../components/enlace';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AvisoFlotante } from '../../../../components/ayuda';
import { Cargando, ErrorConReintento } from '../../../../components/estados';
import { useInformePrendido } from '../informe/interruptor';
import { EnlacesALasSalidas } from '../informe/enlaces-a-las-salidas';
import { AnuncioDeLosAvisos, Aviso, erroresPorCampo, ResumenDeErrores, useAvisosVivos } from '../../../../components/formulario';
import { COPY_AVISOS_VIVOS } from '../../../../components/validacion-viva';
import { api, type Resultado } from '../../../../lib/api';
import { motivoDeFalla, textoDeFalla } from '../../../../lib/fallas';
import { dia, diaDelAnioEnCurso, fecha, horaEnZona, rangoCivil } from '../../../../lib/formato';
import { mensajeDeFallo, useClaveDeIntento } from '../../../../lib/intento';
import { useCambiosSinGuardar, usePersonaDelArea } from '../marco-del-area';
import { EstadoDeLectura, useEntrenamiento } from './entrenamiento';
import { GraficoDelPeriodo } from '../grafico-del-periodo';
import { EjemploDeRevisiones } from '../ejemplos-de-la-ficha';
import { SesionesDelPeriodo } from './las-ultimas-semanas';
import { OtrasAreas } from '../seguimiento/otras-areas-en-pantalla';
import { graficosDeLaBandeja, vaciarLaBandeja } from '../resumen-del-area/bandeja';
import { EleccionDeGraficos, GraficosAdjuntos, loQueFaltaEnLosGraficos, periodoDeLosGraficos } from '../seguimiento/graficos-adjuntos';
import { useSearchParams } from 'next/navigation';
import { avisoDeMarcasQuitadas, marcasDelPeriodoNuevo, referenciasMarcadas, versionesDelPlan } from '../evidencia';
import { SeleccionDeEvidencia, type CandidataDeEvidencia } from '../evidencia-de-revision';
import { EvidenciaRegistrada } from '../evidencia-registrada';
import { InterpretacionDeLaRevision, lineaDeLaInterpretacion } from '../interpretacion-de-la-revision';
import { Registro } from './ejecuciones';
import { admiteSinFecha, cicloAcordadoAntes, eleccionAlCambiarElResultado, fechaQueResulta, loQueFalta, NADA_ELEGIDO, sePregunta, type EleccionDeLaProxima } from '../../../../lib/cuando-la-revisas';
import { CuandoLaRevisas } from '../cuando-la-revisas';
import { avisoDeLaRevisionPendiente, COPY_APLICAR, PREPARAN_UN_BORRADOR, queHaceElBoton } from '../aplicar-la-revision';
import { NoSeAplicaConSalida, useAplicarLaRevision } from '../aplicar-la-revision-ui';
import { enfocarLaRevision, useLaRevisionPedida, usePreparar, useRetornoALaFicha } from '../retorno-y-preparacion';
import { HitosDelPeriodo, revisionesParaLosHitos } from '../hitos-del-periodo';
import { EstrategiaEnElTiempo } from '../estrategia-en-el-tiempo';
import {
  AreaDeTexto,
  AYUDA_DE_LA_INTERPRETACION,
  BarraDeLaRevision,
  conPreparar,
  CabeceraDeLaRevision,
  ErrorDelCampo,
  EvidenciaDelPeriodo,
  LecturaDelPeriodo,
  PasoDeLaRevision,
  ResultadoDeLaRevision,
  SALIR_DE_LA_REVISION,
  useContextoDeLaRevision,
} from '../revision-en-preparacion';
import { useNombres } from '../../../../lib/nombres-ocultos';
import { LoQueDejoLaRevision, useVersionesDelPlan, type VersionesDelPlan } from '../lo-que-dejo-la-revision';
import { PlanSoloLectura } from './plan';

type Contexto = ContextoDeRevisionDeEntrenamientoResponse['data'];
type ResultadoApi = keyof typeof ETIQUETA_DE_RESULTADO;
const RESULTADOS = Object.keys(ETIQUETA_DE_RESULTADO) as ResultadoApi[];
const SESIONES: readonly [string, string] = ['sesión', 'sesiones'];

export function VistaDeRevisiones() {
  const { asesoradoId, irA, ir } = useEntrenamiento();
  // WP-DASHBOARD-COMPRENSION (eje 5): «Preparar la revisión» desde la ficha abre la revisión nueva con el período desde la
  // última revisión, dicho como preparado por BE. Ver no es revisar: nada se registra hasta «Registrar revisión».
  const preparar = usePreparar();
  const retorno = useRetornoALaFicha(asesoradoId);
  const [aviso, setAviso] = useState<{ texto: string; alPlan?: boolean; volver?: string | null } | null>(null);

  return (
    <>
      {/* DL-113: el atajo al borrador va en el aviso, que por eso se queda hasta que se cierra. */}
      {aviso ? (
        <AvisoFlotante onCerrar={() => setAviso(null)} seQueda={!!aviso.alPlan || !!aviso.volver}>
          <p>{aviso.texto}</p>
          {aviso.volver ? (
            <p>
              {/* Un `Link`, no un ancla suelta: recargar la página cortaría la sesión, que vive en memoria (DL-012). */}
              <Enlace href={aviso.volver}>Volver a la ficha, donde estabas</Enlace>
            </p>
          ) : null}
          {aviso.alPlan ? (
            <p>
              <button type="button" className="boton boton--discreto boton--con-flecha" data-navega onClick={() => irA('plan')}>
                Abrir el borrador en Plan
              </button>
            </p>
          ) : null}
        </AvisoFlotante>
      ) : null}
      {preparar ? (
        <RevisionNueva
          onRegistrada={(reviewId, noSePreparo) => {
            setAviso({ texto: noSePreparo ? `Revisión registrada, sin aplicar: no se pudo preparar el plan. ${noSePreparo}` : 'Revisión registrada. Todavía no se aplicó: aplicala desde la lista.', volver: retorno.href });
            // RR-41 (RR-21): de vuelta en la lista, la revisión recién registrada queda abierta y con el foco, con su
            // botón. Registrar y aplicar siguen siendo dos operaciones; «Registrar y preparar…» es un gesto único opcional
            // (DL-242, crítica de Elián del 2026-12-10) que, si sale bien, abre el plan en vez de volver acá.
            ir({ ...SALIR_DE_LA_REVISION, revision: reviewId });
          }}
        />
      ) : (
        <ListaDeRevisiones onAplicada={(texto, alPlan) => setAviso({ texto, alPlan })} />
      )}
    </>
  );
}

/** La lista de revisiones registradas, con «Nueva revisión» (DEC-17). Su lectura no depende de un período. */
function ListaDeRevisiones({ onAplicada }: { onAplicada: (texto: string, alPlan: boolean) => void }) {
  const { token, asesoradoId, sesionPerdida, ir, parametros } = useEntrenamiento();
  // RR-41 (RR-10): las versiones del plan, una sola lectura para toda la lista (lo que dejó cada revisión aplicada).
  const leerLasVersiones = useCallback(() => todasLasPaginas((f) => api.listarPlanesDeEntrenamiento(token, asesoradoId, f)), [token, asesoradoId]);
  const planes = useVersionesDelPlan(leerLasVersiones, sesionPerdida);
  const [r, setR] = useState<Resultado<{ data: Contexto }> | null>(null);
  const cargar = useCallback(async () => {
    setR(null);
    const res = await api.contextoDeRevisionDeEntrenamiento(token, asesoradoId, {});
    if (sesionPerdida(res)) return;
    setR(res);
  }, [token, asesoradoId, sesionPerdida]);
  useEffect(() => {
    void cargar();
  }, [cargar]);
  const contexto = r?.ok ? r.datos.data : null;
  const paraLosHitos = useMemo(() => revisionesParaLosHitos(contexto?.previousReviews ?? []), [contexto]);
  // Sigue pendiente hasta aplicar la última revisión registrada: si es eso lo que falta, se dice (crítica del 2026-12-10).
  const pendiente = contexto ? avisoDeLaRevisionPendiente(contexto.pendingReview, contexto.previousReviews[0] ?? null, dia) : null;
  // RR-12: «Ver la revisión» desde los hitos la abre en la lista; si la dirección ya la pedía, se la vuelve a mostrar.
  const verRevision = (reviewId: string) => (parametros.get('revision') === reviewId ? enfocarLaRevision(reviewId) : ir({ revision: reviewId }));

  return (
    <section className="revisiones" aria-labelledby="titulo-revisiones-trn">
      <div className="revisiones__encabezado">
        <h2 id="titulo-revisiones-trn">Revisiones registradas</h2>
        {contexto?.process?.state === 'ABIERTO' ? (
          <button type="button" className="boton boton--primario" onClick={() => ir({ preparar: '1' }, { agregarAlHistorial: true })}>
            Nueva revisión
          </button>
        ) : null}
      </div>
      <EstadoDeLectura r={r} onReintentar={cargar}>
        {contexto ? (
          <div className="secciones">
            {pendiente ? (
              <Aviso tipo="info">
                <p data-revision-pendiente={pendiente.tipo}>{pendiente.texto}</p>
              </Aviso>
            ) : null}
            {contexto.process?.state !== 'ABIERTO' ? <SinSeguimientoAbierto contexto={contexto} /> : null}
            {/* RR-41 (RR-12): los hitos del último año, desde la Línea de tiempo del servidor; las «Mantener» seguidas, en un renglón. */}
            <HitosDelPeriodo area="ENTRENAMIENTO" token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} revisiones={paraLosHitos} onVerRevision={verRevision} />
            {/* RR-41 (RR-13): «Patrones» del plan que se revisa, plegado; la carga y el máximo, de a un ejercicio. */}
            <EstrategiaEnElTiempo area="ENTRENAMIENTO" token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} planId={planes.versiones.tipo === 'lista' ? (planes.versiones.versiones[0]?.trainingPlanId ?? null) : null} />
            <h3 className="revisiones__subtitulo">Cada revisión</h3>
            {contexto.previousReviews.length === 0 ? (
              <>
                <p>Todavía no hay revisiones registradas.</p>
                {/* DL-211: el contexto se leyó bien y no trae ninguna; recién ahí, el ejemplo. */}
                <EjemploDeRevisiones area="ENTRENAMIENTO" />
              </>
            ) : null}
            <ul className="lista lista--unida">
              {contexto.previousReviews.map((rev, i) => (
                <ItemDeRevision
                  key={rev.reviewId}
                  revision={rev}
                  primera={i === 0}
                  versiones={planes.versiones}
                  onAplicada={(texto, alPlan) => {
                    onAplicada(texto, alPlan);
                    void cargar();
                    planes.recargar();
                  }}
                  onReleer={() => void cargar()}
                />
              ))}
            </ul>
          </div>
        ) : null}
      </EstadoDeLectura>
    </section>
  );
}

function SinSeguimientoAbierto({ contexto }: { contexto: Contexto }) {
  return (
    <Aviso tipo="info">
      <p>{contexto.process ? 'El seguimiento de entrenamiento está cerrado. La historia se conserva.' : 'El seguimiento empieza al activar el primer plan.'}</p>
    </Aviso>
  );
}

/** La revisión nueva (maqueta 06): la cabecera con el período, fuera del formulario, y el formulario en tres pasos. */
// DL-236: el armado del informe trae el registro de los gráficos: se carga solo con el interruptor prendido.
const ArmadoDelInforme = dynamic(() => import('../informe/armado-del-informe').then((m) => m.ArmadoDelInforme), { ssr: false, loading: () => <Cargando forma="tarjeta" que="el informe de la revisión" /> });

function RevisionNueva({ onRegistrada }: { onRegistrada: (reviewId: string, noSePreparo?: string) => void }) {
  const area = useEntrenamiento();
  const { token, asesoradoId, sesionPerdida, ir, irA } = area;
  const leer = useCallback((p: { periodStart?: string; periodEnd?: string }) => api.contextoDeRevisionDeEntrenamiento(token, asesoradoId, p), [token, asesoradoId]);
  const lectura = useContextoDeLaRevision<Contexto>(leer, area);
  // DL-236: el informe de revisión, si el interruptor está prendido para este profesional (API-INF-01).
  const informe = useInformePrendido(token);
  const [sinInforme, setSinInforme] = useState(false);
  const nombreDeLaPersona = usePersonaDelArea() ?? 'la persona';
  // Las evaluaciones no dependen del período: se leen una vez (las pide «Cambiar objetivo»).
  const [evaluaciones, setEvaluaciones] = useState<Resultado<{ data: EvaluacionDeEntrenamiento[] }> | null>(null);
  const leerEvaluaciones = useCallback(async () => {
    setEvaluaciones(null);
    const res = await api.listarEvaluacionesDeEntrenamiento(token, asesoradoId);
    if (!sesionPerdida(res)) setEvaluaciones(res);
  }, [token, asesoradoId, sesionPerdida]);
  useEffect(() => {
    void leerEvaluaciones();
  }, [leerEvaluaciones]);
  const estado = lectura.primera && !lectura.primera.ok ? lectura.primera : evaluaciones && !evaluaciones.ok ? evaluaciones : lectura.contexto && evaluaciones ? evaluaciones : null;

  return (
    <section className="revision-nueva" aria-labelledby="titulo-revision-nueva-trn">
      <CabeceraDeLaRevision titulo="Nueva revisión de Entrenamiento" idDelTitulo="titulo-revision-nueva-trn" periodo={lectura.periodo} procedencia={lectura.procedencia} onElegirPeriodo={lectura.elegirPeriodo} />
      <EstadoDeLectura
        r={estado}
        onReintentar={() => {
          if (!lectura.contexto) lectura.reintentar();
          if (!evaluaciones?.ok) void leerEvaluaciones();
        }}
      >
        {lectura.contexto && evaluaciones?.ok ? (
          lectura.contexto.process?.state === 'ABIERTO' ? (
            // DL-236 (RF-INF-19): con el interruptor prendido, el informe de revisión; apagado, el formulario de siempre (CA-07).
            informe === null ? (
              <Cargando forma="tarjeta" que="la revisión" />
            ) : informe && !sinInforme ? (
              <ArmadoDelInforme
                area="ENTRENAMIENTO"
                persona={{ token, asesoradoId, sesionPerdida }}
                periodo={lectura.contexto.period}
                nombreDeLaPersona={nombreDeLaPersona}
                registrar={(c, k) => api.registrarRevisionDeEntrenamiento(token, asesoradoId, c as never, k)}
                onRegistrada={onRegistrada}
                onPlanPreparado={() => irA('plan')}
                onSinInforme={() => setSinInforme(true)}
              />
            ) : (
              <FormularioDeRevision contexto={lectura.contexto} evaluaciones={evaluaciones.datos.data} hoy={lectura.hoy} lectura={lectura} onRegistrada={onRegistrada} onPlanPreparado={() => irA('plan')} onCancelar={() => ir(SALIR_DE_LA_REVISION)} />
            )
          ) : (
            <div className="secciones">
              <SinSeguimientoAbierto contexto={lectura.contexto} />
              <div className="acciones">
                <button type="button" className="boton boton--secundario" onClick={() => ir(SALIR_DE_LA_REVISION)}>
                  Ver las revisiones registradas
                </button>
              </div>
            </div>
          )
        ) : null}
      </EstadoDeLectura>
    </section>
  );
}

function FormularioDeRevision({
  contexto,
  evaluaciones,
  hoy,
  lectura,
  onRegistrada,
  onPlanPreparado,
  onCancelar,
}: {
  contexto: Contexto;
  evaluaciones: readonly EvaluacionDeEntrenamiento[];
  hoy: string;
  lectura: { readonly leyendo: boolean; readonly falloDelPeriodo: string | null; readonly bloqueo: string | null; readonly reintentar: () => void };
  onRegistrada: (reviewId: string, noSePreparo?: string) => void;
  /** «Registrar y preparar…» salió bien: se abre el borrador del plan. */
  onPlanPreparado: () => void;
  onCancelar: () => void;
}) {
  const { token, asesoradoId, sesionPerdida, accesoRetirado } = useEntrenamiento();
  const intento = useClaveDeIntento();
  // DL-242: «Registrar y preparar…», con la misma pieza que aplica desde la lista.
  const aplicacion = useAplicarLaRevision({ area: 'training', revisionId: null, token, sesionPerdida, accesoRetirado, enPalabras: (i) => dia(i), alAplicar: (hecho) => (hecho.borrador ? onPlanPreparado() : undefined) });
  const [evidencia, setEvidencia] = useState<Set<string>>(new Set());
  const [interpretacion, setInterpretacion] = useState('');
  const [resultado, setResultado] = useState<ResultadoApi | ''>('');
  const [fundamento, setFundamento] = useState('');
  const [accion, setAccion] = useState('');
  // TB-15: «¿Cuándo la revisás?», con nada elegido; la fecha que resulta es la de la próxima acción.
  const [cuando, setCuando] = useState<EleccionDeLaProxima>(NADA_ELEGIDO);
  const proxima = fechaQueResulta(cuando, hoy);
  const [nuevoObjetivo, setNuevoObjetivo] = useState('');
  const [fundamentoDelObjetivo, setFundamentoDelObjetivo] = useState('');
  // DL-220: hasta tres gráficos de la Vista general, con su nota; el período, el de la tarjeta de la que se vino. DL-221: la
  // revisión empieza con lo que quedó en la bandeja «Para la revisión» del Resumen del área.
  const [graficos, setGraficos] = useState<GraficoAdjunto[]>(() => graficosDeLaBandeja(asesoradoId, 'ENTRENAMIENTO'));
  const parametros = useSearchParams();
  const periodoDeGraficos = periodoDeLosGraficos(new URLSearchParams(parametros.toString()), contexto.period);
  // ED-04: los avisos se muestran al enviar y se actualizan al salir de cada campo.
  const avisos = useAvisosVivos(loQueFaltaParaRegistrar);
  const errores = avisos.errores;
  useCambiosSinGuardar(evidencia.size > 0 || resultado !== '' || cuando.tipo !== 'NADA' || graficos.length > 0 || [interpretacion, fundamento, accion, nuevoObjetivo, fundamentoDelObjetivo].some((t) => t.trim() !== ''), 'la revisión');
  const [enviando, setEnviando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);

  // Las sesiones, por su día (lo dice el grupo); la planificación y el objetivo, aparte.
  const candidatas: CandidataDeEvidencia[] = useMemo(
    () => [
      ...contexto.registeredExecutions.map((x) => ({
        tipo: 'EXECUTION' as const,
        id: x.executionId,
        dia: x.date,
        texto: `${x.plannedSession.label} · ${etiquetaDeCondicionRegistrada(registroVigente(x))}`,
      })),
      ...versionesDelPlan(
        contexto.activePlanVersions.map((v) => ({
          planId: v.planId,
          dia: diaDelAnioEnCurso(fechaCivil(v.activatedAt as string, contexto.period.timeZone), hoy),
          hora: horaEnZona(v.activatedAt as string, contexto.period.timeZone),
          vigente: v.isEffective,
        })),
      ),
      ...(contexto.objective ? [{ tipo: 'OBJECTIVE_VERSION' as const, id: contexto.objective.versionId, dia: null, texto: 'Objetivo vigente' }] : []),
    ],
    [contexto, hoy],
  );

  // TB-15: lo que acordaste la última vez, como dato y no como opción elegida: de una revisión a la fecha que se acordó en ella.
  const ciclo = useMemo(
    () => cicloAcordadoAntes(contexto.previousReviews.map((r) => ({ dia: fechaCivil(r.recordedAt, contexto.period.timeZone), acordada: r.nextAction.nextReviewAt ?? null }))),
    [contexto],
  );

  // RR-41 (RR-21): las sesiones del período en renglones, con las filas de Registros (`componerLasSesiones`): las series
  // se cuentan solo en las sesiones cargadas serie por serie. Sin los objetivos por serie: acá no se compara nada.
  const sesionesDelPeriodo = useMemo(() => sesionesDelPeriodoEnPalabras(componerLasSesiones(contexto.registeredExecutions, new Map()), 0), [contexto]);

  // DEC-20: con otro período, se quita solo lo marcado que quedó afuera, y se dice. Lo escrito no cambia.
  const [avisoDeMarcas, setAvisoDeMarcas] = useState<string | null>(null);
  const periodoLeido = `${contexto.period.start}|${contexto.period.end}`;
  const periodoAnterior = useRef(periodoLeido);
  useEffect(() => {
    if (periodoAnterior.current === periodoLeido) return;
    periodoAnterior.current = periodoLeido;
    const { quedan, quitadas } = marcasDelPeriodoNuevo(evidencia, candidatas);
    if (quitadas > 0) setEvidencia(quedan);
    setAvisoDeMarcas(quitadas > 0 ? avisoDeMarcasQuitadas(quitadas) : null);
    // A propósito, solo cuando cambia el período leído: marcar o desmarcar no es motivo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodoLeido]);

  /** Lo que falta para registrar, ahora (ED-04: se recalcula al enviar y al salir de cada campo). */
  function loQueFaltaParaRegistrar(): { id: string; texto: string }[] {
    const problemas: { id: string; texto: string }[] = [];
    if (evidencia.size === 0) problemas.push({ id: 'trn-revision-evidencia', texto: 'Elegí la evidencia que examinaste.' });
    if (!interpretacion.trim()) problemas.push({ id: 'trn-revision-interpretacion', texto: 'Falta la interpretación.' });
    problemas.push(...loQueFaltaEnLosGraficos(graficos, 'trn-revision-graficos', { asesoradoId, area: 'ENTRENAMIENTO' }));
    if (!resultado) problemas.push({ id: 'trn-revision-resultado', texto: 'Elegí un resultado.' });
    if (!fundamento.trim()) problemas.push({ id: 'trn-revision-fundamento', texto: 'Falta el fundamento.' });
    if (!accion.trim()) problemas.push({ id: 'trn-revision-accion', texto: resultado === 'FINALIZE' ? 'Describí el cierre.' : 'Falta la próxima acción.' });
    // TB-15: la fecha se elige siempre, también «Sin fecha por ahora»; con «Finalizar» no hay próxima revisión.
    const faltaLaFecha = sePregunta(resultado) ? loQueFalta(cuando, hoy, resultado || null) : null;
    if (faltaLaFecha) problemas.push({ id: 'trn-revision-proxima', texto: faltaLaFecha });
    if (resultado === 'CHANGE_OBJECTIVE' && (!nuevoObjetivo.trim() || !fundamentoDelObjetivo.trim() || !evaluaciones[0])) {
      problemas.push({ id: 'trn-revision-objetivo', texto: 'Para cambiar el objetivo, escribí el nuevo y su fundamento (hace falta una evaluación).' });
    }
    return problemas;
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    // Lo que se ve todavía no es del período elegido: la barra dice por qué.
    if (lectura.bloqueo) return;
    const problemas = avisos.alEnviar();
    if (problemas.length > 0 || !resultado) return;
    // DL-242: con «Registrar y preparar…», después de registrar se aplica, con la misma pieza que la lista.
    const yPreparar = conPreparar(e) && PREPARAN_UN_BORRADOR.has(resultado);
    setEnviando(true);
    setFallo(null);
    const r = await api.registrarRevisionDeEntrenamiento(
      token,
      asesoradoId,
      {
        period: contexto.period,
        evidenceReferences: referenciasMarcadas(candidatas, evidencia),
        interpretation: interpretacion.trim(),
        result: resultado,
        rationale: fundamento.trim(),
        nextAction: {
          description: accion.trim(),
          ...(proxima && resultado !== 'FINALIZE' ? { nextReviewAt: proxima } : {}),
          ...(resultado === 'CHANGE_OBJECTIVE' && evaluaciones[0]
            ? {
                objective: {
                  evaluationId: evaluaciones[0].evaluationId,
                  effectiveFrom: new Date().toISOString(),
                  effectiveUntil: null,
                  objective: { statement: nuevoObjetivo.trim() },
                  rationale: fundamentoDelObjetivo.trim(),
                },
              }
            : {}),
        },
        ...(graficos.length > 0 ? { attachedCharts: graficos.map((g) => ({ ...g, note: g.note.trim() })) } : {}),
      },
      intento.actual(),
    );
    intento.registrar(r);
    setEnviando(false);
    if (sesionPerdida(r) || accesoRetirado(r)) return;
    if (!r.ok) return setFallo(mensajeDeFallo(r));
    // DL-221: lo de la bandeja ya viajó con la revisión.
    vaciarLaBandeja(asesoradoId, 'ENTRENAMIENTO');
    // Si se prepara bien, se abre el plan (`onPlanPreparado`); si no, vuelve a la lista con la revisión registrada y la causa.
    const noSePreparo = yPreparar ? await aplicacion.aplicar(false, r.datos.data.reviewId) : null;
    if (yPreparar && noSePreparo === null) return;
    onRegistrada(r.datos.data.reviewId, noSePreparo ?? undefined);
  }

  // El mismo error que enumera el resumen se marca en su campo (B10-10:164-165; DL-091 punto 3), como en Nutrición.
  const porCampo = erroresPorCampo(errores);
  const errorDelObjetivo = porCampo['trn-revision-objetivo'] ?? null;

  return (
    <form className="revision-nueva__formulario avisos-con-lugar" onSubmit={enviar} onBlur={avisos.alSalir} onKeyDown={avisos.alEnter} noValidate data-periodo={periodoLeido}>
      <ResumenDeErrores titulo="Para registrar la revisión falta:" errores={errores} intento={avisos.envios} />
      <AnuncioDeLosAvisos texto={avisos.anuncio(COPY_AVISOS_VIVOS.listoParaRegistrar)} />
      <div className="revision-nueva__columnas">
        <div className="revision-nueva__tarjeta">
          <PasoDeLaRevision
            numero={1}
            titulo="Lo que miraste"
            idDeLaAyuda="trn-revision-evidencia-ayuda"
            ayuda="Marcá solo lo que examinaste: nada viene marcado. Marcar un día marca cada una de sus sesiones; dejá marcadas solo las que miraste."
          >
            <LecturaDelPeriodo leyendo={lectura.leyendo} fallo={lectura.falloDelPeriodo} onReintentar={lectura.reintentar} />
            {/* RR-41 (RR-21): lo registrado en el período, en sesiones y series; no marca nada. Los días sin registro
                los dice la nota de la grilla, abajo. */}
            <EvidenciaDelPeriodo renglones={sesionesDelPeriodo} />
            <SeleccionDeEvidencia
              id="trn-revision-evidencia"
              hoy={hoy}
              candidatas={candidatas}
              elegidas={evidencia}
              onCambiar={(siguiente) => {
                setEvidencia(siguiente);
                setAvisoDeMarcas(null);
              }}
              registros={SESIONES}
              sinRegistros="No hay sesiones registradas en el período."
              idDeLaAyuda="trn-revision-evidencia-ayuda"
              aviso={avisoDeMarcas}
              nota={contexto.missingData.length > 0 ? <p className="nota evidencia__nota">Días sin registro en el período: {contexto.missingData.length}. No hay dato de esos días.</p> : null}
              error={porCampo['trn-revision-evidencia'] ?? null}
            />
            {/* TB-54 (DL-163 D-13, ampliada): «Otras áreas», al revisar. Lee API-RES-04 al abrir; sin otra área, nada. */}
            <OtrasAreas token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} area="ENTRENAMIENTO" />
          </PasoDeLaRevision>
        </div>
        <div className="revision-nueva__tarjeta">
          <PasoDeLaRevision numero={2} titulo="Lo que observaste">
            <AreaDeTexto id="trn-revision-interpretacion" etiqueta="Interpretación" ayuda={AYUDA_DE_LA_INTERPRETACION} valor={interpretacion} onCambiar={setInterpretacion} maximo={4000} porCampo={porCampo} />
            <EleccionDeGraficos id="trn-revision-graficos" area="ENTRENAMIENTO" periodo={periodoDeGraficos} valor={graficos} onCambiar={setGraficos} lectura={{ token, asesoradoId, sesionPerdida }} errores={porCampo} />
          </PasoDeLaRevision>
          <PasoDeLaRevision numero={3} titulo="Lo que decidís">
            <ResultadoDeLaRevision
              id="trn-revision-resultado"
              nombre="trn-resultado"
              resultados={RESULTADOS}
              etiquetas={ETIQUETA_DE_RESULTADO}
              efectos={EFECTO_VISIBLE_DE_RESULTADO_DE_ENTRENAMIENTO}
              valor={resultado}
              alElegir={(r) => {
                setResultado(r);
                setCuando((c) => eleccionAlCambiarElResultado(c, r));
              }}
              error={porCampo['trn-revision-resultado'] ?? null}
              explicacion={COPY_ENTRENAMIENTO.progresionComoAjuste}
            />
            <AreaDeTexto id="trn-revision-fundamento" etiqueta="Fundamento" valor={fundamento} onCambiar={setFundamento} filas={2} maximo={4000} porCampo={porCampo} />
            <AreaDeTexto id="trn-revision-accion" etiqueta={resultado === 'FINALIZE' ? 'Cierre' : 'Próxima acción'} valor={accion} onCambiar={setAccion} filas={2} maximo={2000} porCampo={porCampo} />
            {sePregunta(resultado) ? (
              <CuandoLaRevisas
                id="trn-revision-proxima"
                hoy={hoy}
                momento="REVISION"
                conSinFecha={admiteSinFecha(resultado)}
                eleccion={cuando}
                alElegir={setCuando}
                ciclo={ciclo}
                error={porCampo['trn-revision-proxima'] ?? null}
              />
            ) : null}
            {resultado === 'CHANGE_OBJECTIVE' ? (
              <fieldset
                className={`grupo${errorDelObjetivo ? ' campo--error' : ''}`}
                id="trn-revision-objetivo"
                tabIndex={-1}
                aria-invalid={errorDelObjetivo ? true : undefined}
                aria-describedby={errorDelObjetivo ? 'trn-revision-objetivo-error' : undefined}
              >
                <legend>Nuevo objetivo</legend>
                <ErrorDelCampo id="trn-revision-objetivo" texto={errorDelObjetivo} />
                <AreaDeTexto id="trn-revision-objetivo-enunciado" etiqueta="Objetivo" valor={nuevoObjetivo} onCambiar={setNuevoObjetivo} filas={2} maximo={2000} porCampo={porCampo} />
                <AreaDeTexto id="trn-revision-objetivo-fundamento" etiqueta="Fundamento del objetivo" valor={fundamentoDelObjetivo} onCambiar={setFundamentoDelObjetivo} filas={2} maximo={4000} porCampo={porCampo} />
              </fieldset>
            ) : null}
          </PasoDeLaRevision>
        </div>
      </div>
      {fallo ? (
        <Aviso tipo="error" enfocar>
          <p>{fallo}</p>
        </Aviso>
      ) : null}
      <BarraDeLaRevision enviando={enviando} bloqueo={lectura.bloqueo} textoDelBoton={COPY_ENTRENAMIENTO.registrarRevision} alCancelar={onCancelar} preparar={resultado && PREPARAN_UN_BORRADOR.has(resultado) ? queHaceElBoton(resultado).boton : null} />
    </form>
  );
}

function ItemDeRevision({
  revision,
  primera,
  versiones,
  onAplicada,
  onReleer,
}: {
  revision: RevisionDeEntrenamiento;
  primera: boolean;
  versiones: VersionesDelPlan;
  onAplicada: (texto: string, alPlan: boolean) => void;
  /** Algo cambió (otra aplicación, el seguimiento): volver a leer la lista. */
  onReleer: () => void;
}) {
  const { delProfesional } = useNombres();
  // TB-09: «Aplicar la revisión» desde la ficha trae esta revisión a la vista, con su «Aplicar».
  const pedida = useLaRevisionPedida(revision.reviewId);
  const { token, asesoradoId, sesionPerdida, accesoRetirado, irA } = useEntrenamiento();
  // Se decide al montar: después, abrir y cerrar es de quien mira.
  const [abiertaDeEntrada] = useState(() => primera || !revision.application || pedida.pedida);
  // Los textos y los conflictos, los mismos que en el cajón «De a una» (TB-15): aplicar desde el cajón es aplicar. Con un
  // borrador del plan como resultado, se abre (crítica de Elián del 2026-12-10).
  const { aplicar, aplicando, noSeAplica, fallo } = useAplicarLaRevision({
    area: 'training',
    revisionId: revision.reviewId,
    token,
    sesionPerdida,
    accesoRetirado,
    enPalabras: (i) => dia(i),
    alAplicar: (hecho) => {
      onAplicada(hecho.texto, hecho.borrador);
      if (hecho.borrador) irA('plan');
    },
  });
  const boton = queHaceElBoton(revision.result);

  return (
    <li ref={pedida.ref} className={`lista__item${pedida.pedida ? ' lista__item--pedida' : ''}`} tabIndex={pedida.pedida ? -1 : undefined} data-revision={revision.reviewId}>
      <details className="revision-registrada" open={abiertaDeEntrada}>
        {/* Una línea por revisión: resultado, fecha, lo observado en un renglón y si está aplicada (Dirección, 30/11). */}
        <summary className="revision-registrada__resumen">
          <span className="lista__titulo">
            {ETIQUETA_DE_RESULTADO[revision.result]} · {fecha(revision.recordedAt)}
          </span>
          <span className="revision-registrada__linea">{lineaDeLaInterpretacion(revision)}</span>
          {revision.application ? <span className="insignia insignia--si">Aplicada</span> : <span className="insignia">Sin aplicar</span>}
        </summary>
      {/* DL-154: el contexto de la revisión, a la vista: qué período se revisó y quién la registró. */}
      <p className="nota">
        Entrenamiento · período revisado: {rangoCivil(revision.period.start, revision.period.end)} · registró: {delProfesional(revision.author)}
      </p>
      {/* DL-245: con informe, cada hallazgo con su título aparte de su explicación. */}
      <InterpretacionDeLaRevision revision={revision} />
      <p className="nota">
        Fundamento: {revision.rationale} · {revision.result === 'FINALIZE' ? 'Cierre' : 'Próxima acción'}: {revision.nextAction.description}
      </p>
      <GraficoDelPeriodo>{() => <SesionesDelPeriodo desde={revision.period.start} hasta={revision.period.end} />}</GraficoDelPeriodo>
      {/* DL-220: los gráficos de la Vista general que se adjuntaron, con su nota. */}
      <GraficosAdjuntos area="ENTRENAMIENTO" graficos={revision.attachedCharts} lectura={{ token, asesoradoId, sesionPerdida }} />
      {/* DL-236: con informe, sus salidas. */}
      {revision.report ? <EnlacesALasSalidas asesoradoId={asesoradoId} reviewId={revision.reviewId} version={revision.report.version} area="training" /> : null}
      <EvidenciaRegistrada
        conInforme={Boolean(revision.report)}
        area="TRAINING"
        revision={revision}
        leer={() => api.evidenciaDeRevisionDeEntrenamiento(token, revision.reviewId)}
        sesionPerdida={sesionPerdida}
        abrible={(o) => o.type === 'TRAINING_EXECUTION'}
        contenidoDelOrigen={(o, _item, alNoEstarDisponible) => <SesionDeLaEvidencia origen={o} onNoDisponible={alNoEstarDisponible} />}
      />
      {revision.application ? (
        <>
          {/* La marca «Aplicada» ya está en el renglón: acá va solo cuándo (pasada de fineza, 30/11). */}
          <p className="nota">Aplicada el {fecha(revision.application.appliedAt)}.</p>
          {/* RR-41 (RR-10 y RR-14): lo que dejó, con un destino que no se confunde, y las dos etapas, si las hay. */}
          <LoQueDejoLaRevision
            area="ENTRENAMIENTO"
            asesoradoId={asesoradoId}
            aplicacion={revision.application}
            versiones={versiones}
            onAbrirElBorrador={() => irA('plan')}
            versionDelPlan={(planId, numero) => <VersionDelPlanQueDejo planId={planId} numero={numero} />}
            versionDelObjetivo={(versionId) => <ObjetivoQueEmitio versionId={versionId} />}
          />
        </>
      ) : (
        <>
          {fallo ? (
            <Aviso tipo="error">
              <p>{fallo}</p>
            </Aviso>
          ) : null}
          {noSeAplica ? (
            <NoSeAplicaConSalida causa={noSeAplica} aplicando={aplicando} alPlan={{ ir: () => irA('plan') }} onUsarElBorrador={() => void aplicar(true)} onActualizar={onReleer} />
          ) : null}
          {/* El botón dice lo que hace; debajo, qué pasa y que el plan vigente no cambia hasta activar. */}
          <button type="button" className="boton boton--primario" data-aplicar-la-revision onClick={() => void aplicar()} disabled={aplicando} aria-busy={aplicando} aria-describedby={`que-hace-${revision.reviewId}`}>
            {aplicando ? COPY_APLICAR.aplicando : boton.boton}
          </button>
          <p className="nota" id={`que-hace-${revision.reviewId}`}>
            {boton.linea}
          </p>
        </>
      )}
      </details>
    </li>
  );
}

/**
 * Una sesión de la evidencia, en el panel (DL-154): leída por API-TRN-19 con el permiso de hoy, con la corrección vigente
 * si la tiene. Si ya no se puede leer, lo dice y avisa a quien la abrió.
 */
function SesionDeLaEvidencia({ origen, onNoDisponible }: { origen: OrigenDeDato; onNoDisponible: () => void }) {
  const { deQuien } = useNombres();
  const { token, sesionPerdida } = useEntrenamiento();
  const [r, setR] = useState<Resultado<{ data: EjecucionDeEntrenamiento }> | null>(null);
  const cargar = useCallback(async () => {
    setR(null);
    const res = await api.consultarEjecucionDeEntrenamiento(token, origen.id);
    if (sesionPerdida(res)) return;
    setR(res);
  }, [token, origen.id, sesionPerdida]);
  useEffect(() => {
    void cargar();
  }, [cargar]);
  // Como el detalle de una comida: un 404 (o un 403) es «sin acceso», el mismo texto para lo revocado y lo inexistente.
  const sinAcceso = r !== null && !r.ok && r.tipo === 'API' && (r.codigo === 'RESOURCE_NOT_FOUND' || r.status === 403);
  const aviso = useRef(onNoDisponible);
  aviso.current = onNoDisponible;
  useEffect(() => {
    if (sinAcceso) aviso.current();
  }, [sinAcceso]);
  if (r === null) return <Cargando />;
  if (sinAcceso) return <p className="nota">Esta sesión no está disponible con tu acceso actual.</p>;
  if (!r.ok) return <ErrorConReintento mensaje={textoDeFalla(motivoDeFalla(r), 'la sesión registrada')} onReintentar={() => void cargar()} />;
  const x = r.datos.data;
  const vigente = registroVigente(x);
  return (
    <div className="detalle-de-valores">
      <p>
        <strong>{x.plannedSession.label}</strong> · ocurrió el {fecha(x.occurredAt)} · registrada el {fecha(x.recordedAt)}
      </p>
      {x.corrections.length > 0 ? (
        <p className="nota">
          {x.effectiveView.kind === 'CORRECTED' ? 'Se muestra la corrección vigente' : 'Tiene correcciones'}: {x.corrections.map((c) => `${deQuien(c.author, x.adviseeId)}, ${fecha(c.recordedAt)}`).join(' · ')}
        </p>
      ) : null}
      {vigente ? <Registro registro={vigente} /> : <p className="nota">La vista vigente de esta sesión no se puede resolver.</p>}
    </div>
  );
}

/** RR-41 (RR-10): la versión activada que preparó una revisión, por su id, con el lector histórico de la ficha. */
function VersionDelPlanQueDejo({ planId, numero }: { planId: string; numero: number }) {
  const { token, sesionPerdida } = useEntrenamiento();
  const [r, setR] = useState<Resultado<{ data: PlanConObjetivos }> | null>(null);
  const cargar = useCallback(async () => {
    setR(null);
    const res = await api.planConObjetivos(token, planId);
    if (sesionPerdida(res)) return;
    setR(res);
  }, [token, planId, sesionPerdida]);
  useEffect(() => {
    void cargar();
  }, [cargar]);
  const sinAcceso = r !== null && !r.ok && r.tipo === 'API' && (r.codigo === 'RESOURCE_NOT_FOUND' || r.status === 403);
  if (r === null) return <Cargando />;
  if (sinAcceso) return <p className="nota">Esta versión del plan no está disponible con tu acceso actual.</p>;
  if (!r.ok) return <ErrorConReintento mensaje={textoDeFalla(motivoDeFalla(r), 'la versión del plan')} onReintentar={() => void cargar()} />;
  return <PlanSoloLectura version={r.datos.data} numero={numero} acceso={{ token, sesionPerdida }} />;
}

/**
 * RR-41 (RR-10): la versión del objetivo que emitió una revisión al aplicarse, por su id: el enunciado y su fundamento,
 * y si todavía rige. Se lee con la lista de objetivos (API-TRN-04); si ya no está, se dice.
 */
function ObjetivoQueEmitio({ versionId }: { versionId: string }) {
  const { token, asesoradoId, sesionPerdida } = useEntrenamiento();
  const [r, setR] = useState<Resultado<{ data: VersionDeObjetivoDeEntrenamiento[] }> | null>(null);
  const cargar = useCallback(async () => {
    setR(null);
    const res = await api.listarObjetivosDeEntrenamiento(token, asesoradoId);
    if (sesionPerdida(res)) return;
    setR(res);
  }, [token, asesoradoId, sesionPerdida]);
  useEffect(() => {
    void cargar();
  }, [cargar]);
  if (r === null) return <Cargando />;
  if (!r.ok) return <ErrorConReintento mensaje={textoDeFalla(motivoDeFalla(r), 'la versión del objetivo')} onReintentar={() => void cargar()} />;
  const o = r.datos.data.find((x) => x.versionId === versionId);
  if (!o) return <p className="nota">Esta versión del objetivo no está disponible con tu acceso actual.</p>;
  return (
    <div className="version-del-objetivo" data-version-del-objetivo={versionId}>
      <p className="nota">
        Rige desde el {dia(o.effectiveFrom)} · {o.isEffective ? 'es la que rige hoy' : 'ya no rige: la reemplazó otra versión'}
      </p>
      <dl className="datos datos--alineados">
        <div>
          <dt>Objetivo</dt>
          <dd>{o.objective.statement}</dd>
        </div>
        <div>
          <dt>Fundamento</dt>
          <dd>{o.rationale}</dd>
        </div>
      </dl>
    </div>
  );
}
