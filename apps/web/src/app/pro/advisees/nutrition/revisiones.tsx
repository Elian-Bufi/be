'use client';

/**
 * NUT-14 Contexto, NUT-15 Registrar revisión y NUT-16 Aplicar continuidad (B05:1134-1295).
 * - Abrir esta pantalla no es revisar (RF-034; 06:5881): hace falta «Registrar revisión» con todos sus componentes.
 * - Resultados: Mantener / Ajustar / Sustituir / Reprogramar revisión / Cambiar objetivo / Finalizar (B05:1197-1204).
 *   Sin «Recomendación BE: ajustar» (B05:1162-1176): BE no sugiere un resultado.
 * - Aplicar es un paso aparte (B05:1240-1261): la revisión queda registrada aunque todavía no se aplique.
 * - «Finalizar» no es «Eliminar plan»: la historia se conserva (B05:1283-1295).
 * WP-ESCRITORIO-AREAS, parte 10 (maqueta 06; DEC-17 a DEC-20): por defecto se ve la lista de revisiones registradas, con
 * «Nueva revisión». La revisión nueva es otra pantalla de la misma sección (`preparar=1`, también desde la ficha), en tres
 * pasos y con la barra de «Registrar revisión» pegada abajo; al registrar o cancelar se vuelve a la lista. Las piezas
 * comunes con Entrenamiento están en `revision-en-preparacion.tsx`.
 * DL-154 (hallazgo UX-02): cada revisión registrada dice su período, quién la registró y la evidencia que se marcó al
 * registrarla, consultable con «Ver la evidencia» (`evidencia-registrada.tsx`): las comidas y las versiones del plan se
 * abren en el panel, con el permiso de hoy.
 */
import {
  cantidad,
  comidasDelPlanEnPalabras,
  COPY_NUTRICION,
  EFECTO_VISIBLE_DE_RESULTADO,
  ETIQUETA_DE_RESULTADO,
  fechaCivil,
  todasLasPaginas,
  type ContextoDeRevisionResponse,
  type EvaluacionNutricional,
  type EvidenciaResuelta,
  type GraficoAdjunto,
  type OrigenDeDato,
  type Revision,
  type VersionDeObjetivo,
  type VersionDePlan,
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
import { avisoDeMarcasQuitadas, diasDelPeriodo, marcasDelPeriodoNuevo, referenciasMarcadas, versionesDelPlan } from '../evidencia';
import { SeleccionDeEvidencia, type CandidataDeEvidencia } from '../evidencia-de-revision';
import { EvidenciaRegistrada } from '../evidencia-registrada';
import { InterpretacionDeLaRevision, lineaDeLaInterpretacion } from '../interpretacion-de-la-revision';
import { EjemploDeRevisiones } from '../ejemplos-de-la-ficha';
import { useCambiosSinGuardar, usePersonaDelArea } from '../marco-del-area';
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
  EvidenciaDelPeriodo,
  LecturaDelPeriodo,
  PasoDeLaRevision,
  ResultadoDeLaRevision,
  SALIR_DE_LA_REVISION,
  useContextoDeLaRevision,
} from '../revision-en-preparacion';
import { DetalleDeRegistroDeComida } from './detalle-de-registro';
import { CamposDeObjetivo, aObjetivo, erroresDeObjetivo, objetivoVacio } from './formularios';
import { EstadoDeLectura, useNutricion } from './nutricion';
import { GraficoDelPeriodo } from '../grafico-del-periodo';
import { IndicadoYRegistradoPorDia } from '../graficos/nutricion/indicado-y-registrado-por-dia-en-pantalla';
import { hoyEn } from '../seguimiento/estado';
import { OtrasAreas } from '../seguimiento/otras-areas-en-pantalla';
import { graficosDeLaBandeja, vaciarLaBandeja } from '../resumen-del-area/bandeja';
import { EleccionDeGraficos, GraficosAdjuntos, loQueFaltaEnLosGraficos, periodoDeLosGraficos } from '../seguimiento/graficos-adjuntos';
import { useSearchParams } from 'next/navigation';
import { VersionSoloLectura } from './plan';
import { useNombres } from '../../../../lib/nombres-ocultos';
import { LoQueDejoLaRevision, useVersionesDelPlan, type VersionesDelPlan } from '../lo-que-dejo-la-revision';
import { textoDelMacro } from '../seguimiento/tira-del-objetivo';
import { textoDeLaCobertura } from '../seguimiento/cobertura-en-palabras';
import { KcalDelObjetivo } from './suma-de-los-rangos';
import { gramosDelObjetivo, macrosEnProporcion } from './planificacion';

type Contexto = ContextoDeRevisionResponse['data'];
type ResultadoApi = keyof typeof ETIQUETA_DE_RESULTADO;
const RESULTADOS = Object.keys(ETIQUETA_DE_RESULTADO) as ResultadoApi[];
const COMIDAS: readonly [string, string] = ['comida', 'comidas'];

export function VistaDeRevisiones() {
  const { asesoradoId, irA, ir } = useNutricion();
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
            setAviso({ texto: noSePreparo ? `${COPY_NUTRICION.revisionRegistrada}, sin aplicar: no se pudo preparar el plan. ${noSePreparo}` : `${COPY_NUTRICION.revisionRegistrada}. Todavía no se aplicó: aplicala desde la lista.`, alPlan: false, volver: retorno.href });
            // RR-21: de vuelta en la lista, la revisión recién registrada queda abierta y con el foco, con su botón.
            // Registrar y aplicar siguen siendo dos operaciones; «Registrar y preparar…» es un gesto único opcional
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
  const { token, asesoradoId, sesionPerdida, ir, parametros } = useNutricion();
  // RR-10: las versiones del plan, una sola lectura para toda la lista (lo que dejó cada revisión aplicada).
  const leerLasVersiones = useCallback(() => todasLasPaginas((f) => api.listarPlanes(token, asesoradoId, f)), [token, asesoradoId]);
  const planes = useVersionesDelPlan(leerLasVersiones, sesionPerdida);
  const [r, setR] = useState<Resultado<{ data: Contexto }> | null>(null);
  const cargar = useCallback(async () => {
    setR(null);
    const res = await api.contextoDeRevision(token, asesoradoId, {});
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
    <section className="revisiones" aria-labelledby="titulo-revisiones">
      <div className="revisiones__encabezado">
        <h2 id="titulo-revisiones">Revisiones registradas</h2>
        {contexto?.process?.state === 'ABIERTO' ? (
          <button type="button" className="boton boton--primario" onClick={() => ir({ preparar: '1' }, { agregarAlHistorial: true })}>
            {COPY_NUTRICION.nuevaRevision}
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
            {/* RR-12: los hitos del último año, desde la Línea de tiempo del servidor; las «Mantener» seguidas, en un renglón. */}
            <HitosDelPeriodo area="NUTRICION" token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} revisiones={paraLosHitos} onVerRevision={verRevision} />
            {/* RR-13: «Patrones» del plan que se revisa, plegado; se lee al abrirlo. */}
            <EstrategiaEnElTiempo area="NUTRICION" token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} planId={planes.versiones.tipo === 'lista' ? (planes.versiones.versiones[0]?.nutritionPlanId ?? null) : null} />
            <h3 className="revisiones__subtitulo">Cada revisión</h3>
            {contexto.previousReviews.length === 0 ? (
              <>
                <p>Todavía no hay revisiones registradas.</p>
                {/* DL-211: el contexto se leyó bien y no trae ninguna; recién ahí, el ejemplo. */}
                <EjemploDeRevisiones area="NUTRICION" />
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
      <p>{contexto.process ? 'El seguimiento nutricional está cerrado. La historia se conserva.' : 'El seguimiento empieza al activar el primer plan.'}</p>
    </Aviso>
  );
}

/** La revisión nueva (maqueta 06): la cabecera con el período, fuera del formulario, y el formulario en tres pasos. */
// DL-236: el armado del informe trae el registro de los gráficos: se carga solo con el interruptor prendido.
const ArmadoDelInforme = dynamic(() => import('../informe/armado-del-informe').then((m) => m.ArmadoDelInforme), { ssr: false, loading: () => <Cargando forma="tarjeta" que="el informe de la revisión" /> });

function RevisionNueva({ onRegistrada }: { onRegistrada: (reviewId: string, noSePreparo?: string) => void }) {
  const area = useNutricion();
  const { token, asesoradoId, sesionPerdida, ir, irA } = area;
  const leer = useCallback((p: { periodStart?: string; periodEnd?: string }) => api.contextoDeRevision(token, asesoradoId, p), [token, asesoradoId]);
  const lectura = useContextoDeLaRevision<Contexto>(leer, area);
  // DL-236: el informe de revisión, si el interruptor está prendido para este profesional (API-INF-01).
  const informe = useInformePrendido(token);
  const [sinInforme, setSinInforme] = useState(false);
  const nombreDeLaPersona = usePersonaDelArea() ?? 'la persona';
  // Las evaluaciones no dependen del período: se leen una vez (las pide «Cambiar objetivo»).
  const [evaluaciones, setEvaluaciones] = useState<Resultado<{ data: EvaluacionNutricional[] }> | null>(null);
  const leerEvaluaciones = useCallback(async () => {
    setEvaluaciones(null);
    const res = await api.listarEvaluaciones(token, asesoradoId);
    if (!sesionPerdida(res)) setEvaluaciones(res);
  }, [token, asesoradoId, sesionPerdida]);
  useEffect(() => {
    void leerEvaluaciones();
  }, [leerEvaluaciones]);
  const estado = lectura.primera && !lectura.primera.ok ? lectura.primera : evaluaciones && !evaluaciones.ok ? evaluaciones : lectura.contexto && evaluaciones ? evaluaciones : null;

  return (
    <section className="revision-nueva" aria-labelledby="titulo-revision-nueva">
      <CabeceraDeLaRevision titulo="Nueva revisión de Nutrición" idDelTitulo="titulo-revision-nueva" periodo={lectura.periodo} procedencia={lectura.procedencia} onElegirPeriodo={lectura.elegirPeriodo} />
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
                area="NUTRICION"
                persona={{ token, asesoradoId, sesionPerdida }}
                periodo={lectura.contexto.period}
                nombreDeLaPersona={nombreDeLaPersona}
                registrar={(c, k) => api.registrarRevision(token, asesoradoId, c as never, k)}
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
  evaluaciones: readonly EvaluacionNutricional[];
  hoy: string;
  lectura: { readonly leyendo: boolean; readonly falloDelPeriodo: string | null; readonly bloqueo: string | null; readonly reintentar: () => void };
  onRegistrada: (reviewId: string, noSePreparo?: string) => void;
  /** «Registrar y preparar…» salió bien: se abre el borrador del plan. */
  onPlanPreparado: () => void;
  onCancelar: () => void;
}) {
  const { token, asesoradoId, sesionPerdida, accesoRetirado } = useNutricion();
  const intento = useClaveDeIntento();
  // DL-242: «Registrar y preparar…», con la misma pieza que aplica desde la lista.
  const aplicacion = useAplicarLaRevision({ area: 'nutrition', revisionId: null, token, sesionPerdida, accesoRetirado, enPalabras: (i) => dia(i), alAplicar: (hecho) => (hecho.borrador ? onPlanPreparado() : undefined) });
  const [evidencia, setEvidencia] = useState<Set<string>>(new Set());
  const [interpretacion, setInterpretacion] = useState('');
  const [resultado, setResultado] = useState<ResultadoApi | ''>('');
  const [fundamento, setFundamento] = useState('');
  const [accion, setAccion] = useState('');
  // TB-15: «¿Cuándo la revisás?», con nada elegido; la fecha que resulta es la de la próxima acción.
  const [cuando, setCuando] = useState<EleccionDeLaProxima>(NADA_ELEGIDO);
  const proxima = fechaQueResulta(cuando, hoy);
  const [objetivo, setObjetivo] = useState(objetivoVacio(evaluaciones[0]?.evaluationId ?? ''));
  // DL-220: hasta tres gráficos de la Vista general, con su nota; el período, el de la tarjeta de la que se vino. DL-221: la
  // revisión empieza con lo que quedó en la bandeja «Para la revisión» del Resumen del área.
  const [graficos, setGraficos] = useState<GraficoAdjunto[]>(() => graficosDeLaBandeja(asesoradoId, 'NUTRICION'));
  const parametros = useSearchParams();
  const periodoDeGraficos = periodoDeLosGraficos(new URLSearchParams(parametros.toString()), contexto.period);
  // ED-04: los avisos se muestran al enviar y se actualizan al salir de cada campo.
  const avisos = useAvisosVivos(loQueFaltaParaRegistrar);
  const errores = avisos.errores;
  useCambiosSinGuardar(evidencia.size > 0 || resultado !== '' || cuando.tipo !== 'NADA' || graficos.length > 0 || [interpretacion, fundamento, accion].some((t) => t.trim() !== ''), 'la revisión');
  const [enviando, setEnviando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);

  // Las comidas, por su día civil (lo dice el grupo) con la hora y el tipo; la planificación y el objetivo, aparte.
  const candidatas: CandidataDeEvidencia[] = useMemo(
    () => [
      ...contexto.registeredIntakes.map((i) => ({
        tipo: 'EXECUTION' as const,
        id: i.executionId,
        dia: i.localDate,
        texto: `${horaEnZona(i.occurredAt, i.timeZone)} · ${i.origin === 'PRESCRIBED' ? 'Comida del plan' : 'Comida fuera del plan'}${i.description ? ` · «${i.description}»` : ''}`,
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
    if (evidencia.size === 0) problemas.push({ id: 'revision-evidencia', texto: 'Elegí la evidencia que examinaste.' });
    if (!interpretacion.trim()) problemas.push({ id: 'revision-interpretacion', texto: 'Falta la interpretación.' });
    problemas.push(...loQueFaltaEnLosGraficos(graficos, 'revision-graficos', { asesoradoId, area: 'NUTRICION' }));
    if (!resultado) problemas.push({ id: 'revision-resultado', texto: 'Elegí un resultado.' });
    if (!fundamento.trim()) problemas.push({ id: 'revision-fundamento', texto: 'Falta el fundamento.' });
    if (!accion.trim()) problemas.push({ id: 'revision-accion', texto: resultado === 'FINALIZE' ? 'Describí el cierre.' : 'Falta la próxima acción.' });
    // TB-15: la fecha se elige siempre, también «Sin fecha por ahora»; con «Finalizar» no hay próxima revisión.
    const faltaLaFecha = sePregunta(resultado) ? loQueFalta(cuando, hoy, resultado || null) : null;
    if (faltaLaFecha) problemas.push({ id: 'revision-proxima', texto: faltaLaFecha });
    if (resultado === 'CHANGE_OBJECTIVE') problemas.push(...erroresDeObjetivo(objetivo, 'revision-objetivo'));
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
    const r = await api.registrarRevision(
      token,
      asesoradoId,
      {
        period: contexto.period,
        // Cada referencia, una por una: marcar un día marca sus registros, y el contrato no cambia.
        evidenceReferences: referenciasMarcadas(candidatas, evidencia),
        interpretation: interpretacion.trim(),
        result: resultado,
        rationale: fundamento.trim(),
        nextAction: {
          description: accion.trim(),
          ...(proxima && resultado !== 'FINALIZE' ? { nextReviewAt: proxima } : {}),
          ...(resultado === 'CHANGE_OBJECTIVE' ? { objective: aObjetivo(objetivo) } : {}),
        },
        ...(graficos.length > 0 ? { attachedCharts: graficos.map((g) => ({ ...g, note: g.note.trim() })) } : {}),
      },
      intento.actual(),
    );
    intento.registrar(r);
    setEnviando(false);
    // Una escritura denegada retira el contenido de la pestaña entera (B10-06:1145-1148).
    if (sesionPerdida(r) || accesoRetirado(r)) return;
    if (!r.ok) return setFallo(mensajeDeFallo(r));
    // DL-221: lo de la bandeja ya viajó con la revisión.
    vaciarLaBandeja(asesoradoId, 'NUTRICION');
    // Si se prepara bien, se abre el plan (`onPlanPreparado`); si no, vuelve a la lista con la revisión registrada y la causa.
    const noSePreparo = yPreparar ? await aplicacion.aplicar(false, r.datos.data.reviewId) : null;
    if (yPreparar && noSePreparo === null) return;
    onRegistrada(r.datos.data.reviewId, noSePreparo ?? undefined);
  }

  // El mismo error que enumera el resumen se marca en su campo (B10-10:164-165; DL-091 punto 3).
  const porCampo = erroresPorCampo(errores);

  return (
    <form className="revision-nueva__formulario" onSubmit={enviar} onBlur={avisos.alSalir} onKeyDown={avisos.alEnter} noValidate data-periodo={periodoLeido}>
      <ResumenDeErrores titulo="Para registrar la revisión falta:" errores={errores} intento={avisos.envios} />
      <AnuncioDeLosAvisos texto={avisos.anuncio(COPY_AVISOS_VIVOS.listoParaRegistrar)} />
      <div className="revision-nueva__columnas">
        <div className="revision-nueva__tarjeta">
          <PasoDeLaRevision
            numero={1}
            titulo="Lo que miraste"
            idDeLaAyuda="revision-evidencia-ayuda"
            ayuda="Marcá solo lo que examinaste: nada viene marcado. Marcar un día marca cada una de sus comidas; dejá marcadas solo las que miraste."
          >
            <LecturaDelPeriodo leyendo={lectura.leyendo} fallo={lectura.falloDelPeriodo} onReintentar={lectura.reintentar} />
            {/* RR-21: lo registrado en el período, con la cuenta de la ficha; no marca nada. */}
            <EvidenciaDeNutricionDelPeriodo desde={contexto.period.start} hasta={contexto.period.end} />
            <SeleccionDeEvidencia
              id="revision-evidencia"
              hoy={hoy}
              candidatas={candidatas}
              elegidas={evidencia}
              onCambiar={(siguiente) => {
                setEvidencia(siguiente);
                setAvisoDeMarcas(null);
              }}
              registros={COMIDAS}
              sinRegistros="No hay comidas registradas en el período."
              diasDelPeriodo={diasDelPeriodo(contexto.period.start, contexto.period.end)}
              idDeLaAyuda="revision-evidencia-ayuda"
              aviso={avisoDeMarcas}
              error={porCampo['revision-evidencia'] ?? null}
            />
            {/* TB-54 (DL-163 D-13, ampliada): «Otras áreas», al revisar. Lee API-RES-04 al abrir; sin otra área, nada. */}
            <OtrasAreas token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} area="NUTRICION" />
          </PasoDeLaRevision>
        </div>
        <div className="revision-nueva__tarjeta">
          <PasoDeLaRevision numero={2} titulo="Lo que observaste">
            <AreaDeTexto id="revision-interpretacion" etiqueta="Interpretación" ayuda={AYUDA_DE_LA_INTERPRETACION} valor={interpretacion} onCambiar={setInterpretacion} maximo={4000} porCampo={porCampo} />
            <EleccionDeGraficos id="revision-graficos" area="NUTRICION" periodo={periodoDeGraficos} valor={graficos} onCambiar={setGraficos} lectura={{ token, asesoradoId, sesionPerdida }} errores={porCampo} />
          </PasoDeLaRevision>
          <PasoDeLaRevision numero={3} titulo="Lo que decidís">
            <ResultadoDeLaRevision
              id="revision-resultado"
              nombre="resultado"
              resultados={RESULTADOS}
              etiquetas={ETIQUETA_DE_RESULTADO}
              efectos={EFECTO_VISIBLE_DE_RESULTADO}
              valor={resultado}
              alElegir={(r) => {
                setResultado(r);
                setCuando((c) => eleccionAlCambiarElResultado(c, r));
              }}
              error={porCampo['revision-resultado'] ?? null}
            />
            <AreaDeTexto id="revision-fundamento" etiqueta="Fundamento" valor={fundamento} onCambiar={setFundamento} filas={2} maximo={4000} porCampo={porCampo} />
            <AreaDeTexto id="revision-accion" etiqueta={resultado === 'FINALIZE' ? 'Cierre' : 'Próxima acción'} valor={accion} onCambiar={setAccion} filas={2} maximo={2000} porCampo={porCampo} />
            {sePregunta(resultado) ? (
              <CuandoLaRevisas
                id="revision-proxima"
                hoy={hoy}
                momento="REVISION"
                conSinFecha={admiteSinFecha(resultado)}
                eleccion={cuando}
                alElegir={setCuando}
                ciclo={ciclo}
                error={porCampo['revision-proxima'] ?? null}
              />
            ) : null}
            {resultado === 'CHANGE_OBJECTIVE' ? (
              <fieldset className="grupo">
                <legend>Nuevo objetivo</legend>
                <CamposDeObjetivo valores={objetivo} onCambiar={setObjetivo} evaluaciones={evaluaciones} prefijo="revision-objetivo" errores={porCampo} />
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
      <BarraDeLaRevision enviando={enviando} bloqueo={lectura.bloqueo} textoDelBoton={COPY_NUTRICION.registrarRevision} alCancelar={onCancelar} preparar={resultado && PREPARAN_UN_BORRADOR.has(resultado) ? queHaceElBoton(resultado).boton : null} />
    </form>
  );
}

/**
 * RR-21: lo registrado en el período de la revisión, con la misma lectura y el mismo texto que la ficha y el Resumen
 * (API-PRJ-01, `coverage`; `textoDeLaCobertura`): una cobertura sin porcentaje. Una falla se dice; sin acceso, nada.
 */
function EvidenciaDeNutricionDelPeriodo({ desde, hasta }: { desde: string; hasta: string }) {
  const { token, asesoradoId, sesionPerdida } = useNutricion();
  const [estado, setEstado] = useState<{ readonly tipo: 'cargando' | 'falla' | 'sin-acceso' } | { readonly tipo: 'lista'; readonly renglones: readonly string[] }>({ tipo: 'cargando' });
  const turno = useRef(0);
  const leer = useCallback(async () => {
    const este = ++turno.current;
    setEstado({ tipo: 'cargando' });
    const r = await api.proyeccion(token, asesoradoId, 'NUTRITION_PRESCRIBED_VS_RECORDED', { periodStart: desde, periodEnd: hasta, metric: 'RECORDS' });
    if (sesionPerdida(r) || este !== turno.current) return;
    if (!r.ok) return setEstado({ tipo: r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND' ? 'sin-acceso' : 'falla' });
    if (r.datos.data.dataState === 'NOT_AVAILABLE_TO_VIEW') return setEstado({ tipo: 'sin-acceso' });
    const resultado = r.datos.data.result;
    const c = resultado?.kind === 'NUTRITION_PRESCRIBED_VS_RECORDED' ? resultado.coverage : null;
    setEstado({
      tipo: 'lista',
      renglones: c && c.records > 0 ? [`${textoDeLaCobertura(c)}.`, `Comidas del plan, sin contar hoy: ${comidasDelPlanEnPalabras(c.planMeals)}.`] : ['Sin registros en el período.'],
    });
  }, [token, asesoradoId, sesionPerdida, desde, hasta]);
  useEffect(() => {
    void leer();
  }, [leer]);
  if (estado.tipo === 'sin-acceso') return null;
  return <EvidenciaDelPeriodo renglones={estado.tipo === 'lista' ? estado.renglones : null} fallo={estado.tipo === 'falla'} onReintentar={() => void leer()} />;
}

function ItemDeRevision({
  revision,
  primera,
  versiones,
  onAplicada,
  onReleer,
}: {
  revision: Revision;
  primera: boolean;
  versiones: VersionesDelPlan;
  onAplicada: (texto: string, alPlan: boolean) => void;
  /** Algo cambió (otra aplicación, el seguimiento): volver a leer la lista. */
  onReleer: () => void;
}) {
  const { delProfesional } = useNombres();
  // TB-09: «Aplicar la revisión» desde la ficha trae esta revisión a la vista, con su «Aplicar».
  const pedida = useLaRevisionPedida(revision.reviewId);
  const { token, asesoradoId, sesionPerdida, accesoRetirado, irA } = useNutricion();
  // El gráfico del período lee con estos dos: estables, para que un re-render (aplicar) no lo vuelva a pedir.
  const lecturaDelGrafico = useMemo(() => ({ token, asesoradoId, sesionPerdida }), [token, asesoradoId, sesionPerdida]);
  const periodoDelGrafico = useMemo(() => ({ desde: revision.period.start, hasta: revision.period.end, hoy: hoyEn(), desdeElVinculo: null }), [revision.period.start, revision.period.end]);
  // Se decide al montar: después, abrir y cerrar es de quien mira.
  const [abiertaDeEntrada] = useState(() => primera || !revision.application || pedida.pedida);
  // Los textos y los conflictos, los mismos que en el cajón «De a una» (TB-15): aplicar desde el cajón es aplicar. Con un
  // borrador del plan como resultado, se abre (crítica de Elián del 2026-12-10).
  const { aplicar, aplicando, noSeAplica, fallo } = useAplicarLaRevision({
    area: 'nutrition',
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
        Nutrición · período revisado: {rangoCivil(revision.period.start, revision.period.end)} · registró: {delProfesional(revision.author)}
      </p>
      {/* DL-245: con informe, cada hallazgo con su título aparte de su explicación. */}
      <InterpretacionDeLaRevision revision={revision} />
      <p className="nota">
        Fundamento: {revision.rationale} · {revision.result === 'FINALIZE' ? 'Cierre' : 'Próxima acción'}: {revision.nextAction.description}
      </p>
      <GraficoDelPeriodo>
        {() => (
          <IndicadoYRegistradoPorDia
            lectura={lecturaDelGrafico}
            periodo={periodoDelGrafico}
            densidad="COMPLETA"
            ejercicio={null}
            medida={null}
            bandas={[]}
          />
        )}
      </GraficoDelPeriodo>
      {/* DL-220: los gráficos de la Vista general que se adjuntaron, con su nota. */}
      <GraficosAdjuntos area="NUTRICION" graficos={revision.attachedCharts} lectura={lecturaDelGrafico} />
      {/* DL-236: con informe, sus salidas. */}
      {revision.report ? <EnlacesALasSalidas asesoradoId={lecturaDelGrafico.asesoradoId} reviewId={revision.reviewId} version={revision.report.version} area="nutrition" /> : null}
      <EvidenciaRegistrada
        conInforme={Boolean(revision.report)}
        area="NUTRITION"
        revision={revision}
        leer={() => api.evidenciaDeRevision(token, revision.reviewId)}
        sesionPerdida={sesionPerdida}
        abrible={(o, item) => o.type === 'MEAL_RECORD' || (o.type === 'NUTRITION_PLAN_VERSION' && item.what?.kind === 'PLAN_VERSION' && item.what.number !== null)}
        contenidoDelOrigen={(o, item, alNoEstarDisponible) => <OrigenDeLaEvidencia origen={o} item={item} onNoDisponible={alNoEstarDisponible} />}
      />
      {revision.application ? (
        <>
          {/* La marca «Aplicada» ya está en el renglón: acá va solo cuándo (pasada de fineza, 30/11). */}
          <p className="nota">Aplicada el {fecha(revision.application.appliedAt)}.</p>
          {/* RR-10: lo que dejó, con un destino que no se confunde; RR-14: las dos etapas, si las hay. */}
          <LoQueDejoLaRevision
            area="NUTRICION"
            asesoradoId={asesoradoId}
            aplicacion={revision.application}
            versiones={versiones}
            onAbrirElBorrador={() => irA('plan')}
            versionDelPlan={(planId, numero) => <VersionDeLaEvidencia planId={planId} numero={numero} onNoDisponible={() => undefined} />}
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
 * El origen de un elemento de la evidencia, en el panel (DL-154): la comida o la versión del plan, leídas por su propia
 * operación con el permiso de hoy. Si ya no se pueden leer, lo dicen y avisan a quien las abrió.
 */
function OrigenDeLaEvidencia({ origen, item, onNoDisponible }: { origen: OrigenDeDato; item: EvidenciaResuelta; onNoDisponible: () => void }) {
  const { token, sesionPerdida } = useNutricion();
  if (origen.type === 'MEAL_RECORD') return <DetalleDeRegistroDeComida registroId={origen.id} token={token} sesionPerdida={sesionPerdida} onNoDisponible={onNoDisponible} />;
  return <VersionDeLaEvidencia planId={origen.id} numero={item.what?.kind === 'PLAN_VERSION' ? (item.what.number ?? 0) : 0} onNoDisponible={onNoDisponible} />;
}

function VersionDeLaEvidencia({ planId, numero, onNoDisponible }: { planId: string; numero: number; onNoDisponible: () => void }) {
  const { token, sesionPerdida } = useNutricion();
  const [r, setR] = useState<Resultado<{ data: VersionDePlan }> | null>(null);
  const cargar = useCallback(async () => {
    setR(null);
    const res = await api.consultarPlan(token, planId);
    if (sesionPerdida(res)) return;
    setR(res);
  }, [token, planId, sesionPerdida]);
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
  if (sinAcceso) return <p className="nota">Esta versión del plan no está disponible con tu acceso actual.</p>;
  if (!r.ok) return <ErrorConReintento mensaje={textoDeFalla(motivoDeFalla(r), 'la versión del plan')} onReintentar={() => void cargar()} />;
  return <VersionSoloLectura version={r.datos.data} numero={numero} />;
}

/**
 * RR-10: la versión del objetivo que emitió una revisión al aplicarse, por su id: la del momento, con lo que decía y si
 * todavía rige. Se lee con la lista de objetivos (API-NUT-04), todas las páginas; si ya no está, se dice.
 */
function ObjetivoQueEmitio({ versionId }: { versionId: string }) {
  const { token, asesoradoId, sesionPerdida } = useNutricion();
  const [r, setR] = useState<Resultado<{ data: VersionDeObjetivo[] }> | null>(null);
  const cargar = useCallback(async () => {
    setR(null);
    const res = await todasLasPaginas((f) => api.listarObjetivos(token, asesoradoId, f));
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
  const m = o.macronutrientDistribution;
  return (
    <div className="version-del-objetivo" data-version-del-objetivo={versionId}>
      <p className="nota">
        Rige desde el {dia(o.effectiveFrom)} · {o.isEffective ? 'es la que rige hoy' : 'ya no rige: la reemplazó otra versión'}
      </p>
      <dl className="datos datos--alineados">
        <div>
          <dt>Requerimiento energético</dt>
          <dd>{cantidad(o.estimatedEnergyRequirement.value, 'kcal')} por día</dd>
        </div>
        <div>
          <dt>Proteínas · carbohidratos · grasas</dt>
          <dd>
            {textoDelMacro(m.protein)} · {textoDelMacro(m.carbohydrate)} · {textoDelMacro(m.fat)} por día
            <KcalDelObjetivo kcal={o.estimatedEnergyRequirement.value} gramos={gramosDelObjetivo(o)} enProporcion={macrosEnProporcion(o)} enLectura />
          </dd>
        </div>
        <div>
          <dt>Fundamento</dt>
          <dd>{o.rationale}</dd>
        </div>
      </dl>
    </div>
  );
}
