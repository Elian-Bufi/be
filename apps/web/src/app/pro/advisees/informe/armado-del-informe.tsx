'use client';

/**
 * El armado web del informe de revisión (WP-INFORME-REVISION, DL-236; lienzo «Informe»: Inicio, Elegir, Armado, Señalar,
 * Alineados y Decisión). Con el interruptor prendido (API-INF-01), «Preparar la revisión» abre esto en lugar del formulario
 * de siempre; apagado, la revisión de hoy queda idéntica (CA-07). Tres pasos en tres pantallas (UX-4):
 * 1. **Empezar** (RF-INF-01 a 04): los gráficos del enfoque de la persona como candidatos, ninguno marcado (CA-01), y
 *    «Agregar otros gráficos» con el selector de gráficos. «Empezar con N gráficos» arma un hallazgo por gráfico. Arriba
 *    de todo y ya tildado, lo que el profesional marcó «Para la revisión» (la bandeja), con su nota como explicación.
 * 2. **Hallazgos** (RF-INF-05 a 07, 10): cada uno con su evidencia (un gráfico, hasta 3 alineados con el mismo eje, o la
 *    figura de dos tomas), sus señales (tramos o puntos, con el puntero y con el teclado), su título y su explicación,
 *    obligatorios. Se ordenan con arrastre y con «Subir» y «Bajar»; lo último que se quitó o se movió se puede deshacer por
 *    10 s (UX-6). Las fotos de chequeo (pedido de Dirección del 2026-12-10): un hallazgo con dos chequeos de una misma
 *    pose, elegidos en el comparador (`ComparadorDeFotos`), lado a lado o con la cortina; solo si la persona le compartió sus
 *    fotos al profesional (API-FCH-05).
 * 3. **Decisión y salidas** (RF-INF-12 a 14): la decisión de siempre, lo que falta para registrar con su lugar (CA-03) y
 *    las salidas (la app de la persona, la presentación, el recap y el PDF), que se abren desde la revisión registrada.
 *
 * El borrador se guarda solo (API-INF-03, con la versión que se vio) y se retoma al volver (API-INF-02). Registrar va con
 * la revisión (`report`, con `interpretation: ''` y sin gráficos adjuntos: lo de la bandeja ya va en los hallazgos) y vacía
 * la bandeja, como la revisión sin informe. Todo con los tokens: la señal es `--senal`.
 */
import {
  areaDelGraficoDeAnalizar,
  COPY_FOTOS_DE_CHEQUEO,
  claveDelGraficoAdjunto,
  conLetras,
  eleccionQueRige,
  informeParaGuardar,
  MAXIMO_DE_GRAFICOS_ALINEADOS,
  MAXIMO_DE_HALLAZGOS,
  MAXIMO_DE_SENALES_POR_HALLAZGO,
  LARGO_DE_LA_EXPLICACION_DEL_HALLAZGO,
  LARGO_DEL_NOMBRE_DE_LA_SENAL,
  LARGO_DEL_TITULO_DEL_HALLAZGO,
  NOMBRE_DEL_AREA,
  numero,
  RECAP_POR_DEFECTO,
  todasLasPaginas,
  valoresParaLaCadena,
  type DecisionDelBorrador,
  type GraficoDelEnfoque,
  type Hallazgo,
  type InformeDeRevision,
  type Senal,
} from '@be/domain';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { BloqueDeEstado, Cargando } from '../../../../components/estados';
import { Icono } from '../../../../components/icono';
import { api, nuevaClaveDeIdempotencia, type Resultado } from '../../../../lib/api';
import { mensajeDeFallo } from '../../../../lib/intento';
import { ComparadorDeFotos, DosFotos, type SeleccionDelComparador } from '../../../../components/comparador-de-fotos';
import { useFotosParaComparar, type FotosParaComparar } from '../../../../lib/use-fotos-para-comparar';
import { contextoDelRegistro } from '../graficos/cruces/preguntas-con-graficos';
import { useElecciones, useEnfoques } from '../graficos/patrones/lecturas-de-los-enfoques';
import { MARGEN_DERECHO, MARGEN_IZQUIERDO } from '../graficos/medidas-del-grafico';
import { REGISTRO_DE_GRAFICOS } from '../graficos/registros';
import { ProveedorDeLaRevision, ProveedorDeSenales, type SenalDibujable } from '../graficos/senales-en-el-grafico';
import { useCambiosSinGuardar } from '../marco-del-area';
import { ProveedorDeUnGrafico } from '../seguimiento/contexto';
import { DibujoDelGraficoDeAnalizar } from '../seguimiento/grafico-de-analizar-adjunto';
import { useBandeja, vaciarLaBandeja } from '../resumen-del-area/bandeja';
import {
  candidatosParaEmpezar,
  conDatosEnElPeriodo,
  datosDelPeriodo,
  deLaBandeja,
  deUnEnfoque,
  marcadosAlEmpezar,
  ROTULO_DE_LA_BANDEJA,
  sugeridosDelArea,
  textoDeLoQueNoEntra,
  vaApagado,
  type CandidatoParaEmpezar,
  type OpcionDelSelector,
} from '../seguimiento/selector-de-graficos-reglas';
import { accesoDeLosDisponibles } from '../seguimiento/selector';
import { useDisponibles } from '../seguimiento/series';
import {
  ALCANCE_POR_OMISION,
  ALCANCES,
  alcancesDelPeriodo,
  anuncioDeLaSenal,
  ColaDeGuardado,
  conAlcance,
  conIdLocal,
  creaUnaSenal,
  cruzaAreas,
  devolverALaPosicion,
  diaDelPunto,
  diasDelPeriodo,
  esperaDelReintento,
  fechasEnPalabras,
  figuraConOtraToma,
  idLocalDe,
  letraDeLaSenalNueva,
  loQueFaltaParaRegistrar,
  conPuntoFinal,
  medidasDeLaFigura,
  mover,
  moverBorde,
  nombreDeLaMedida,
  periodoDelAlcance,
  PISTA_DE_AREAS_CRUZADAS,
  puntoInicial,
  reponerEnSuLugar,
  resumenDeLoQueFalta,
  SEGUNDOS_PARA_DESHACER,
  SELECTOR_DE_CONTROLES,
  textoDeEmpezar,
  tramoDelArrastre,
  tramoInicial,
  type Alcance,
  type Periodo,
} from './armado-reglas';
import { comparacionGuardada, comparacionParaAgregar } from './fotos-del-informe-reglas';
import { hrefDeLaSalida, type Salida } from './salidas-reglas';
import { CampoDeFecha } from '../../../../components/campo-de-fecha';
import { dia } from '../../../../lib/formato';
import { PREPARAN_UN_BORRADOR, queHaceElBoton } from '../aplicar-la-revision';
import { NoSeAplicaConSalida, useAplicarLaRevision } from '../aplicar-la-revision-ui';
import { armarLaInstantanea } from './instantanea';
import { hoyEn } from '../seguimiento/estado';
import './informe.css';

const FOTOS = COPY_FOTOS_DE_CHEQUEO.informe;

/**
 * Las fotos del hallazgo: el mismo comparador de Antropometría, con lo que el hallazgo guarda (la pose, los dos chequeos y
 * cómo comparar). Lo que se cambia en el comparador se guarda en el hallazgo (la posición de la cortina no: es de quien
 * mira). Si la persona dejó de compartirlas, lo dice, y el hallazgo no se puede registrar (REPORT_PHOTO_NOT_SHARED).
 *
 * Revisión del PR 397: la comparación guardada no se cambia sola. El comparador solo avisa lo que elige el profesional;
 * y si un chequeo guardado ya no está con esa pose (se borró o quedó afuera), ese lado dice «foto retirada» y el
 * profesional elige otro a mano con «Elegir otras fotos». Si la lectura falla, se dice y se reintenta; no se confunde con
 * que la persona no las compartió.
 */
type EvidenciaDeFotos = Extract<NonNullable<Hallazgo['evidence']>, { kind: 'PHOTOS' }>;

function FotosEnElArmado({ evidencia, fotos, onCambiar }: { evidencia: EvidenciaDeFotos; fotos: FotosParaComparar; onCambiar: (f: (h: Hallazgo) => Hallazgo) => void }) {
  // Estable para el comparador (que avisa en un efecto): lee lo último por referencia, y solo cambia el hallazgo si la
  // selección es otra (mover la cortina no guarda nada).
  const ultimo = useRef({ evidencia, onCambiar });
  ultimo.current = { evidencia, onCambiar };
  const alCambiar = useCallback((s: SeleccionDelComparador) => {
    const { evidencia: e, onCambiar: cambiar } = ultimo.current;
    if (!s.antes || !s.despues) return;
    const mode = s.modo === 'cortina' ? 'CURTAIN' : 'SIDE_BY_SIDE';
    if (e.pose === s.pose && e.checkAId === s.antes && e.checkBId === s.despues && e.mode === mode) return;
    const nueva: EvidenciaDeFotos = { kind: 'PHOTOS', pose: s.pose, checkAId: s.antes, checkBId: s.despues, mode };
    cambiar((h): Hallazgo => (h.evidence?.kind === 'PHOTOS' ? { ...h, evidence: nueva } : h));
  }, []);
  const [eligiendo, setEligiendo] = useState(false);
  if (fotos.lectura.tipo === 'cargando') return <Cargando forma="tarjeta" que="las fotos de chequeo" />;
  if (fotos.lectura.tipo === 'error') return <NoSeLeyeronLasFotos fotos={fotos} />;
  if (fotos.lectura.tipo !== 'lista') return <p className="informe__falta">{FOTOS.sinCompartir}</p>;
  const guardada = comparacionGuardada(fotos.lectura.chequeos, evidencia);
  const modo = evidencia.mode === 'CURTAIN' ? 'cortina' : 'lado-a-lado';
  if (!guardada.completa && !eligiendo) {
    // Lo guardado, tal cual: el lado que ya no está dice «foto retirada», nunca otra foto en su lugar.
    return (
      <div className="informe__fotos-guardadas" data-comparacion-incompleta>
        <p className="informe__falta">{FOTOS.ladoRetirado}</p>
        <DosFotos pose={evidencia.pose} antes={guardada.antes} despues={guardada.despues} foto={fotos.foto} pedirFotos={fotos.pedirFotos} modo={modo} />
        <button type="button" className="boton boton--secundario boton--compacto" onClick={() => setEligiendo(true)} data-elegir-otras-fotos>
          {FOTOS.elegirOtras}
        </button>
      </div>
    );
  }
  return (
    <ComparadorDeFotos
      chequeos={fotos.lectura.chequeos}
      foto={fotos.foto}
      pedirFotos={fotos.pedirFotos}
      seleccionInicial={{ pose: evidencia.pose, antes: evidencia.checkAId, despues: evidencia.checkBId, modo }}
      alCambiar={alCambiar}
      avisarSoloAlTocar
      eyebrow={FOTOS.eyebrow}
    />
  );
}

/** La lectura de las fotos falló (no es lo mismo que no tenerlas compartidas): se dice y se reintenta. */
function NoSeLeyeronLasFotos({ fotos }: { fotos: FotosParaComparar }) {
  return (
    <p className="informe__falta" data-fotos-sin-leer>
      {FOTOS.noSeLeyeron}{' '}
      <button type="button" className="boton boton--secundario boton--compacto" onClick={fotos.volverALeer}>
        {COPY_FOTOS_DE_CHEQUEO.comparar.reintentar}
      </button>
    </p>
  );
}

const SelectorDeGraficos = dynamic(() => import('../seguimiento/selector-de-graficos').then((m) => m.SelectorDeGraficos), { ssr: false, loading: () => null });

type Area = 'NUTRICION' | 'ENTRENAMIENTO';
type Paso = 'EMPEZAR' | 'HALLAZGOS' | 'DECISION';
const RUTA: Readonly<Record<Area, 'nutrition' | 'training'>> = { NUTRICION: 'nutrition', ENTRENAMIENTO: 'training' };

export interface Persona {
  readonly token: string;
  readonly asesoradoId: string;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
}

// ─── El armado ────────────────────────────────────────────────────────────────────────────────

const RESULTADOS: readonly { readonly valor: NonNullable<DecisionDelBorrador['result']>; readonly texto: string }[] = [
  { valor: 'MAINTAIN', texto: 'Mantener' },
  { valor: 'ADJUST', texto: 'Ajustar' },
  { valor: 'REPLACE', texto: 'Sustituir' },
  { valor: 'RESCHEDULE_REVIEW', texto: 'Reprogramar' },
  { valor: 'FINALIZE', texto: 'Finalizar' },
];

const DECISION_VACIA: DecisionDelBorrador = { result: null, rationale: '', nextAction: { description: '', nextReviewAt: null } };
// DL-244 · un gráfico nuevo muestra las 4 semanas que terminan con la revisión (nunca menos que la revisión): se ve lo de antes.
// La explicación arranca con la nota de la bandeja, si la tiene (lo que vio al marcarlo); el título lo escribe después.
const hallazgoDeGraficos = (graficos: readonly GraficoDelEnfoque[], p: Periodo, explicacion = ''): Hallazgo =>
  conIdLocal({ title: '', explanation: explicacion, evidence: { kind: 'CHARTS', charts: [...graficos], period: periodoDelAlcance({ start: p.start, end: p.end }, ALCANCE_POR_OMISION) }, signals: [] });
/** Las claves de los gráficos que ya son hallazgos del informe (`claveDelGraficoAdjunto`, la misma de la bandeja). */
const clavesDeLosHallazgos = (hallazgos: readonly Hallazgo[]): ReadonlySet<string> =>
  new Set(hallazgos.flatMap((h) => (h.evidence?.kind === 'CHARTS' ? h.evidence.charts.map((graph) => claveDelGraficoAdjunto({ chart: 'ANALYSIS', graph })) : [])));

/** Lo que deshace «Deshacer»: solo esa acción, aplicada sobre lo que hay ahora (no una foto de antes). */
interface Deshacer {
  readonly que: string;
  readonly aplicar: (i: InformeDeRevision) => InformeDeRevision;
}
/** Lo mismo, dentro de un hallazgo (una señal o un gráfico quitados). */
interface DeshacerEnElHallazgo {
  readonly que: string;
  readonly aplicar: (h: Hallazgo) => Hallazgo;
}

export interface PropsDelArmado {
  readonly area: Area;
  readonly persona: Persona;
  /** El período de la revisión (`review-context`): desde la anterior hasta hoy. */
  readonly periodo: Periodo & { readonly timeZone: string };
  readonly nombreDeLaPersona: string;
  readonly registrar: (cuerpo: Record<string, unknown>, clave: string) => Promise<Resultado<{ data: { reviewId: string } }>>;
  readonly onRegistrada: (reviewId: string) => void;
  /**
   * «Registrar y preparar el plan ajustado» (crítica de Elián del 2026-12-10): registrada la revisión con «Ajustar» o
   * «Sustituir», se aplica en el mismo gesto y el borrador del plan se abre. Sin esto, solo se registra.
   */
  readonly onPlanPreparado?: () => void;
  /** «Hacer la revisión sin informe»: el formulario de siempre. */
  readonly onSinInforme: () => void;
}

export function ArmadoDelInforme(p: PropsDelArmado) {
  return (
    <ProveedorDeUnGrafico token={p.persona.token} asesoradoId={p.persona.asesoradoId} sesionPerdida={p.persona.sesionPerdida} desde={p.periodo.start} hasta={p.periodo.end}>
      <Armado {...p} />
    </ProveedorDeUnGrafico>
  );
}

function Armado({ area, persona, periodo, nombreDeLaPersona, registrar, onRegistrada, onPlanPreparado, onSinInforme }: PropsDelArmado) {
  const { token, asesoradoId, sesionPerdida } = persona;
  const [lectura, setLectura] = useState<'cargando' | 'lista' | 'falla'>('cargando');
  const [paso, setPaso] = useState<Paso>('EMPEZAR');
  const [informe, setInforme] = useState<InformeDeRevision>({ findings: [], recap: RECAP_POR_DEFECTO });
  const [decision, setDecision] = useState<DecisionDelBorrador>(DECISION_VACIA);
  const [version, setVersion] = useState(0);
  const [guardadoA, setGuardadoA] = useState<string | null>(null);
  const [estadoDelGuardado, setEstadoDelGuardado] = useState<'al-dia' | 'pendiente' | 'guardando' | 'conflicto' | 'falla'>('al-dia');
  const [deshacer, setDeshacer] = useState<Deshacer | null>(null);
  const [enviando, setEnviando] = useState(false);
  // La revisión ya registrada (DL-236): el armado muestra las salidas para abrir, en vez de volver enseguida a la lista.
  const [registrada, setRegistrada] = useState<string | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const cambios = useRef(0);
  /** El autoguardado, de a uno, con la versión que se vio (ver `guardar`). */
  const cola = useRef(new ColaDeGuardado(0));

  // API-INF-02: el borrador, si hay.
  const leer = useCallback(async () => {
    setLectura('cargando');
    const r = await api.leerBorradorDelInforme(token, asesoradoId, RUTA[area]);
    if (sesionPerdida(r)) return;
    if (!r.ok) return setLectura('falla');
    const b = r.datos.data;
    if (b) {
      setInforme({ findings: (b.report.findings as Hallazgo[]).map(conIdLocal), recap: b.report.recap });
      setDecision(b.decision ?? DECISION_VACIA);
      setVersion(b.version);
      cola.current.version = b.version;
      setGuardadoA(b.savedAt);
      if (b.report.findings.length > 0) setPaso('HALLAZGOS');
    }
    setLectura('lista');
  }, [token, asesoradoId, area, sesionPerdida]);
  useEffect(() => {
    void leer();
  }, [leer]);

  // API-INF-03: guardado solo, 1,2 s después del último cambio, con la versión que se vio. De a uno (revisión del
  // 2026-12-09): si se pide mientras otro está en vuelo, no sale un segundo con la misma versión (daba VERSION_CONFLICT y el
  // cartel falso de «cambió en otra pestaña»); queda anotado y sale después, con la versión que devolvió el primero. Lo que
  // se manda es lo de ese momento (las refs), no lo de cuando se programó.
  const informeRef = useRef(informe);
  informeRef.current = informe;
  const decisionRef = useRef(decision);
  decisionRef.current = decision;
  const intentos = useRef(0);
  const guardar = useCallback(async () => {
    if (!cola.current.pedir()) return;
    const enviado = cambios.current;
    setEstadoDelGuardado('guardando');
    const r = await api.guardarBorradorDelInforme(token, asesoradoId, RUTA[area], {
      expectedVersion: cola.current.version,
      period: { start: periodo.start, end: periodo.end },
      report: informeParaGuardar(informeRef.current),
      decision: decisionRef.current,
    });
    if (sesionPerdida(r)) {
      cola.current.terminar(null);
      return;
    }
    if (!r.ok) {
      cola.current.terminar(null);
      return setEstadoDelGuardado(r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT' ? 'conflicto' : 'falla');
    }
    intentos.current = 0;
    if (r.datos.data) {
      setVersion(r.datos.data.version);
      setGuardadoA(r.datos.data.savedAt);
    }
    const otraVez = cola.current.terminar(r.datos.data ? r.datos.data.version : null);
    // Lo que se cambió mientras tanto (o el pedido que quedó anotado) sale en el próximo guardado, con la versión nueva.
    setEstadoDelGuardado(cambios.current === enviado && !otraVez ? 'al-dia' : 'pendiente');
  }, [token, asesoradoId, area, periodo.start, periodo.end, sesionPerdida]);
  useEffect(() => {
    // Registrada la revisión, el borrador ya se descartó en la API: no se vuelve a guardar (crearía uno de una revisión hecha).
    if (registrada || lectura !== 'lista' || estadoDelGuardado !== 'pendiente') return;
    const t = window.setTimeout(() => void guardar(), 1200);
    return () => window.clearTimeout(t);
  }, [registrada, lectura, estadoDelGuardado, guardar]);
  // Un guardado que falló se reintenta solo: a los 5 s y después cada 15 s, sin esperar el próximo cambio.
  useEffect(() => {
    if (registrada || estadoDelGuardado !== 'falla') return;
    const t = window.setTimeout(() => void guardar(), esperaDelReintento(intentos.current));
    intentos.current++;
    return () => window.clearTimeout(t);
  }, [registrada, estadoDelGuardado, guardar]);
  // Salir con algo sin guardar pregunta, también con un guardado que falló o con el conflicto de otra pestaña.
  useCambiosSinGuardar(!registrada && estadoDelGuardado !== 'al-dia', 'el informe de la revisión');

  const cambiarInforme = (f: (i: InformeDeRevision) => InformeDeRevision, paraDeshacer: Deshacer | null = null) => {
    setInforme(f);
    if (paraDeshacer) setDeshacer(paraDeshacer);
    cambios.current++;
    if (estadoDelGuardado !== 'conflicto') setEstadoDelGuardado('pendiente');
  };
  const cambiarDecision = (d: DecisionDelBorrador) => {
    setDecision(d);
    cambios.current++;
    if (estadoDelGuardado !== 'conflicto') setEstadoDelGuardado('pendiente');
  };
  useEffect(() => {
    if (!deshacer) return;
    const t = window.setTimeout(() => setDeshacer(null), SEGUNDOS_PARA_DESHACER * 1000);
    return () => window.clearTimeout(t);
  }, [deshacer]);

  const falta = useMemo(() => loQueFaltaParaRegistrar(informe, decision), [informe, decision]);
  const irAlLugar = (lugar: string) => {
    if (lugar.startsWith('hallazgo-') || lugar === 'informe-hallazgos') setPaso('HALLAZGOS');
    else setPaso('DECISION');
    window.setTimeout(() => {
      const el = document.getElementById(lugar);
      el?.scrollIntoView({ block: 'center' });
      el?.focus({ preventScroll: true });
    }, 50);
  };

  // Registrar y preparar el plan: la aplicación de siempre (API-NUT-20 o API-TRN-24), con sus causas si no se puede.
  const aplicacion = useAplicarLaRevision({
    area: area === 'NUTRICION' ? 'nutrition' : 'training',
    revisionId: registrada,
    token,
    sesionPerdida,
    enPalabras: (i) => dia(i),
    alAplicar: (hecho) => (hecho.borrador && onPlanPreparado ? onPlanPreparado() : undefined),
  });

  async function registrarLaRevision(yPreparar = false) {
    if (falta.length > 0 || !decision.result || enviando) return;
    setEnviando(true);
    setFallo(null);
    // DL-240: lo que muestran los gráficos hoy, guardado con el informe (las mismas lecturas que dibujaron el armado).
    const instantanea = await armarLaInstantanea(persona, informeParaGuardar(informe), hoyEn()).catch(() => null);
    const r = await registrar(
      {
        period: periodo,
        evidenceReferences: [],
        interpretation: '',
        result: decision.result,
        rationale: decision.rationale.trim(),
        nextAction: { description: decision.nextAction.description.trim(), ...(decision.nextAction.nextReviewAt && decision.result !== 'FINALIZE' ? { nextReviewAt: decision.nextAction.nextReviewAt } : {}) },
        report: informeParaGuardar(informe),
        ...(instantanea ? { reportChartData: instantanea } : {}),
      },
      nuevaClaveDeIdempotencia(),
    );
    setEnviando(false);
    if (sesionPerdida(r)) return;
    if (!r.ok) return setFallo(mensajeDeFallo(r));
    // Lo de la bandeja «Para la revisión» ya entró como hallazgos: se vacía al registrar, como en la revisión sin informe.
    vaciarLaBandeja(asesoradoId, area);
    // Registrada: las salidas se abren desde acá (y desde la revisión en la lista); «Listo» vuelve a las revisiones.
    setRegistrada(r.datos.data.reviewId);
    setEstadoDelGuardado('al-dia');
    // Con «Registrar y preparar»: se aplica enseguida y, si sale, se abre el borrador. Si no se puede, la causa queda
    // en la pantalla de la revisión registrada, con su salida.
    if (yPreparar) await aplicacion.aplicar(false, r.datos.data.reviewId);
  }

  if (registrada) {
    return (
      <div className="informe" data-informe-registrado>
        <div className="informe__listo informe__listo--si" role="status">
          <p>
            <Icono nombre="tilde" tamano={15} />
            Revisión registrada. Las salidas ya se pueden abrir: el PDF para mandarle a {nombreDeLaPersona} por correo, la presentación para mostrársela en una reunión y las imágenes del recap.
          </p>
        </div>
        {aplicacion.aplicando ? (
          <p className="cargando" role="status">
            Preparando el plan…
          </p>
        ) : null}
        {aplicacion.noSeAplica ? (
          <NoSeAplicaConSalida
            causa={aplicacion.noSeAplica}
            aplicando={aplicacion.aplicando}
            alPlan={{ ir: () => onPlanPreparado?.() }}
            onUsarElBorrador={() => void aplicacion.aplicar(true)}
          />
        ) : null}
        {aplicacion.fallo ? (
          <p className="campo__error" role="alert">
            No se pudo preparar el plan: {aplicacion.fallo} La revisión quedó registrada: la podés aplicar desde la lista.
          </p>
        ) : null}
        <SalidasDelInforme nombreDeLaPersona={nombreDeLaPersona} asesoradoId={persona.asesoradoId} reviewId={registrada} area={area} />
        <div className="acciones">
          <button type="button" className="boton boton--primario" onClick={() => onRegistrada(registrada)} data-listo-informe>
            Listo, volver a las revisiones
          </button>
        </div>
      </div>
    );
  }
  if (lectura === 'cargando') return <Cargando forma="tarjeta" que="el informe de la revisión" />;
  if (lectura === 'falla') {
    return (
      <BloqueDeEstado tipo="error" icono="aviso" onReintentar={() => void leer()} textoDelBoton="Reintentar" rol="alert">
        No pudimos leer el borrador del informe.
      </BloqueDeEstado>
    );
  }

  const pasos: readonly { readonly clave: Paso; readonly texto: string }[] = [
    { clave: 'EMPEZAR', texto: 'Empezar' },
    { clave: 'HALLAZGOS', texto: `Hallazgos · ${informe.findings.length}` },
    { clave: 'DECISION', texto: 'Decisión y salidas' },
  ];
  const textoDelGuardado =
    estadoDelGuardado === 'guardando'
      ? 'Guardando…'
      : estadoDelGuardado === 'pendiente'
        ? 'Con cambios sin guardar'
        : estadoDelGuardado === 'conflicto'
          ? 'Este informe cambió en otra pestaña: lo tuyo no se guardó.'
          : estadoDelGuardado === 'falla'
            ? 'No se pudo guardar. Se vuelve a intentar solo en unos segundos.'
            : guardadoA
              ? `Guardado ${new Date(guardadoA).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}`
              : 'Sin guardar todavía';

  return (
    <div className="informe" data-informe-armado data-paso={paso}>
      <div className="informe__cabecera">
        <ol className="informe__pasos" aria-label="Los pasos del informe">
          {pasos.map((x, i) => (
            <li key={x.clave} aria-current={paso === x.clave ? 'step' : undefined}>
              <button type="button" className="informe__paso" onClick={() => setPaso(x.clave)} disabled={x.clave !== 'EMPEZAR' && informe.findings.length === 0 && paso === 'EMPEZAR'}>
                <span className="informe__paso-numero" aria-hidden="true">
                  {i + 1}
                </span>
                {x.texto}
              </button>
            </li>
          ))}
        </ol>
        <p className="informe__guardado" role="status" data-estado-del-guardado={estadoDelGuardado}>
          {textoDelGuardado}
        </p>
        {estadoDelGuardado === 'conflicto' ? (
          <button type="button" className="boton boton--secundario boton--compacto" onClick={() => void leer().then(() => setEstadoDelGuardado('al-dia'))}>
            Cargar el guardado
          </button>
        ) : null}
        {paso === 'HALLAZGOS' ? (
          <button type="button" className="boton boton--primario" onClick={() => setPaso('DECISION')} data-siguiente-decision>
            Siguiente: Decisión
          </button>
        ) : null}
      </div>

      {paso === 'EMPEZAR' ? (
        <Empezar
          area={area}
          persona={persona}
          periodo={periodo}
          nombreDeLaPersona={nombreDeLaPersona}
          hallazgos={informe.findings}
          onEmpezar={(graficos) => {
            cambiarInforme((i) => ({ ...i, findings: [...i.findings, ...graficos.map((g) => hallazgoDeGraficos([g.graph], periodo, g.nota))].slice(0, MAXIMO_DE_HALLAZGOS) }));
            setPaso('HALLAZGOS');
          }}
          onSinInforme={onSinInforme}
        />
      ) : paso === 'HALLAZGOS' ? (
        <>
          <Hallazgos area={area} persona={persona} periodo={periodo} informe={informe} onCambiar={cambiarInforme} />
          {/* Al terminar de mirar los gráficos se queda al pie: el mismo «Siguiente» que arriba, con «Volver a Empezar». */}
          <div className="acciones informe__pie-del-paso" data-pie-de-hallazgos>
            <button type="button" className="boton boton--secundario" onClick={() => setPaso('EMPEZAR')} data-volver-a-empezar>
              ← Volver a Empezar
            </button>
            <button type="button" className="boton boton--primario" onClick={() => setPaso('DECISION')} data-siguiente-decision-al-pie>
              Siguiente: Decisión
            </button>
          </div>
        </>
      ) : (
        <Decision
          decision={decision}
          onCambiar={cambiarDecision}
          falta={falta}
          hallazgos={informe.findings.length}
          nombreDeLaPersona={nombreDeLaPersona}
          enviando={enviando}
          fallo={fallo}
          onIrAlLugar={irAlLugar}
          onVolver={() => setPaso('HALLAZGOS')}
          onRegistrar={(yPreparar) => void registrarLaRevision(yPreparar)}
          conPreparar={Boolean(onPlanPreparado)}
        />
      )}

      {deshacer ? (
        <div className="informe__deshacer" role="status" data-deshacer>
          <span>{deshacer.que}</span>
          <button
            type="button"
            className="boton boton--secundario boton--compacto"
            onClick={() => {
              const aplicar = deshacer.aplicar;
              setDeshacer(null);
              cambiarInforme(aplicar);
            }}
          >
            <Icono nombre="deshacer" tamano={18} />
            Deshacer
          </button>
        </div>
      ) : null}
    </div>
  );
}

// ─── 1 · Empezar ──────────────────────────────────────────────────────────────────────────────

function Empezar({
  area,
  persona,
  periodo,
  nombreDeLaPersona,
  hallazgos,
  onEmpezar,
  onSinInforme,
}: {
  area: Area;
  persona: Persona;
  periodo: Periodo;
  nombreDeLaPersona: string;
  /** Los hallazgos que ya tiene el informe: lo de la bandeja que ya está ahí no se vuelve a tildar. */
  hallazgos: readonly Hallazgo[];
  onEmpezar: (graficos: readonly Pick<CandidatoParaEmpezar, 'graph' | 'nota'>[]) => void;
  onSinInforme: () => void;
}) {
  const id = useId();
  // Lo que marcó «Para la revisión» en los gráficos de esta persona y esta área (la bandeja de la pestaña).
  const bandeja = useBandeja(persona.asesoradoId, area);
  const marcado = useMemo(() => deLaBandeja(bandeja.elegidos), [bandeja]);
  const disponibles = useDisponibles();
  const acceso = useMemo(() => accesoDeLosDisponibles(disponibles), [disponibles]);
  const contexto = useMemo(() => contextoDelRegistro(acceso, disponibles), [acceso, disponibles]);
  const enfoques = useEnfoques(persona.token, persona.sesionPerdida);
  const elecciones = useElecciones(persona.token, persona.asesoradoId, persona.sesionPerdida, 0);
  const lista = elecciones.lectura.tipo === 'lista' ? elecciones.lectura.elecciones : [];
  const rige = eleccionQueRige(lista, { tipo: 'PERSONA' });
  const mios = enfoques.lectura.tipo === 'lista' ? enfoques.lectura.enfoques : [];
  const enfoque = rige ? (mios.find((e) => e.setId === rige.eleccion.set.setId) ?? null) : null;
  const delEnfoque = useMemo(() => (disponibles.cargando || !enfoque ? [] : deUnEnfoque(enfoque.content.charts, contexto, REGISTRO_DE_GRAFICOS, area)), [disponibles.cargando, enfoque, contexto, area]);
  // DL-245: los sugeridos del área van siempre, también con un enfoque (después de los suyos, sin repetirlos). Si tienen
  // datos sale de lo que la pantalla ya leyó (`useDisponibles`): ninguna lectura por gráfico.
  const sugeridos = useMemo(() => (disponibles.cargando ? [] : sugeridosDelArea(contexto, REGISTRO_DE_GRAFICOS, area)), [disponibles.cargando, contexto, area]);
  const datos = useMemo(() => datosDelPeriodo(disponibles), [disponibles]);
  const [otros, setOtros] = useState<readonly OpcionDelSelector[]>([]);
  const candidatos = useMemo(
    () => candidatosParaEmpezar(delEnfoque, sugeridos, otros, (o) => conDatosEnElPeriodo(o.graph, datos, REGISTRO_DE_GRAFICOS), marcado.opciones),
    [delEnfoque, sugeridos, otros, datos, marcado],
  );
  // CA-01: nada viene marcado, salvo lo que él mismo marcó «Para la revisión» (y no es ya un hallazgo del informe).
  const [elegidos, setElegidos] = useState<ReadonlySet<string>>(() => marcadosAlEmpezar(marcado.opciones, clavesDeLosHallazgos(hallazgos), MAXIMO_DE_HALLAZGOS - hallazgos.length));
  const [vista, setVista] = useState<string | null>(null);
  const [selector, setSelector] = useState<'nunca' | 'abierto' | 'cerrado'>('nunca');
  const cargando = disponibles.cargando || elecciones.lectura.tipo === 'cargando' || (rige !== null && enfoques.lectura.tipo === 'cargando');

  return (
    <section className="informe__seccion" aria-labelledby={`${id}-titulo`} data-paso-empezar>
      <h2 id={`${id}-titulo`}>Empezá el informe de esta revisión</h2>
      <p className="nota">
        {fechasEnPalabras(periodo.start, periodo.end).replace(/^del /, 'Del ')}, desde la revisión anterior. Elegí con qué gráficos arrancar: se ven con los datos de {conPuntoFinal(nombreDeLaPersona)} Después sumás la
        figura u otros gráficos.
      </p>
      <p className="informe__enfoque">
        {marcado.opciones.length > 0 ? `${ROTULO_DE_LA_BANDEJA} va arriba, ya tildado; la nota que le escribiste arranca la explicación de su hallazgo. ` : null}
        {enfoque
          ? `Primero, el enfoque «${enfoque.name}», el que elegiste para ${nombreDeLaPersona} en Patrones; después, los sugeridos de ${NOMBRE_DEL_AREA[area]} con datos en el período.`
          : `Sin un enfoque elegido para ${nombreDeLaPersona}: los sugeridos de ${NOMBRE_DEL_AREA[area]}, primero los que tienen datos en el período.`}
      </p>
      {cargando ? (
        <Cargando forma="lista" que="los gráficos para empezar" />
      ) : (
        <ul className="informe__candidatos" data-candidatos>
          {candidatos.map((c) => {
            const marcado = elegidos.has(c.clave);
            // DL-245: un sugerido sin datos en el período va al final y apagado: no se marca ni se mira.
            const apagado = vaApagado(c);
            return (
              <li key={c.clave} className="informe__candidato" data-marcado={marcado ? 'si' : 'no'} data-origen={c.origen} data-apagado={apagado ? 'si' : undefined}>
                <label className="casilla">
                  <input
                    type="checkbox"
                    checked={marcado}
                    disabled={apagado}
                    onChange={(e) => setElegidos((s) => (e.target.checked ? new Set([...s, c.clave]) : new Set([...s].filter((x) => x !== c.clave))))}
                    data-candidato={c.clave}
                  />
                  <span>
                    <b>{c.titulo}</b> <span className="tenue">· {c.detalle}</span>
                    {c.nota ? <span className="informe__nota-de-la-bandeja">Tu nota: «{c.nota}»</span> : null}
                    {c.conDatos ? null : <span className="informe__sin-datos">Sin datos en este período</span>}
                  </span>
                </label>
                {apagado ? null : (
                  // Una acción es un botón, no un texto con apariencia de enlace (regla de Elián del 14/12).
                  <button type="button" className="boton boton--secundario boton--compacto" aria-expanded={vista === c.clave} onClick={() => setVista(vista === c.clave ? null : c.clave)} data-ver-con-sus-datos>
                    {vista === c.clave ? 'Ocultar' : 'Ver con sus datos'}
                  </button>
                )}
                {vista === c.clave && !apagado ? <DibujoDelGraficoDeAnalizar graph={c.graph} disponibles={disponibles} /> : null}
              </li>
            );
          })}
          {candidatos.length === 0 ? <li className="nota">No hay gráficos para proponer con este período: agregá otros o empezá en blanco.</li> : null}
        </ul>
      )}
      {/* Las piezas del Resumen no son gráficos de Analizar: el informe no las lleva. Se dice antes de empezar, no se pierden en silencio. */}
      {marcado.queNoEntran.length > 0 ? (
        <p className="nota" data-no-entran-en-el-informe>
          {textoDeLoQueNoEntra(marcado.queNoEntran)}
        </p>
      ) : null}
      <div className="informe__acciones-de-empezar">
        <button type="button" className="boton boton--secundario" onClick={() => setSelector('abierto')} data-agregar-otros>
          <Icono nombre="mas" tamano={18} />
          Agregar otros gráficos
        </button>
        <button
          type="button"
          className="boton boton--primario"
          onClick={() => onEmpezar(candidatos.filter((c) => elegidos.has(c.clave)))}
          data-empezar
        >
          {textoDeEmpezar(elegidos.size)}
        </button>
      </div>
      <p className="nota">{marcado.opciones.length > 0 ? 'Fuera de lo que marcaste para la revisión, nada viene tildado: elegí vos.' : 'Nada viene marcado: elegí vos.'} Con lo que marques, el botón dice «Empezar con N gráficos».</p>
      <p>
        {/* El otro camino del flujo: un botón, no un enlace (regla de Elián del 14/12). */}
        <button type="button" className="boton boton--secundario" onClick={onSinInforme} data-sin-informe>
          Hacer la revisión sin informe
        </button>
      </p>
      {selector !== 'nunca' ? (
        <SelectorDeGraficos
          abierto={selector === 'abierto'}
          area={area}
          persona={persona}
          periodo={periodo}
          elegidos={new Set(candidatos.filter((c) => elegidos.has(c.clave)).map((c) => c.clave))}
          tope={MAXIMO_DE_HALLAZGOS}
          textoDelPrincipal="Agregar al informe"
          sobretitulo={`Informe de ${NOMBRE_DEL_AREA[area]}`}
          onElegir={(graph, titulo) => {
            const clave = claveDelGraficoAdjunto({ chart: 'ANALYSIS', graph });
            setOtros((xs) => (xs.some((x) => x.clave === clave) ? xs : [...xs, { clave, graph, titulo, detalle: 'agregado' }]));
            setElegidos((s) => new Set([...s, clave]));
            setSelector('cerrado');
          }}
          onCerrar={() => setSelector('cerrado')}
        />
      ) : null}
    </section>
  );
}

// ─── 2 · Hallazgos ────────────────────────────────────────────────────────────────────────────

function Hallazgos({ area, persona, periodo, informe, onCambiar }: { area: Area; persona: Persona; periodo: Periodo; informe: InformeDeRevision; onCambiar: (f: (i: InformeDeRevision) => InformeDeRevision, paraDeshacer?: Deshacer | null) => void }) {
  const [selector, setSelector] = useState<{ readonly para: number | null; readonly abierto: boolean } | null>(null);
  // Las fotos de chequeo que la persona le compartió (API-FCH-05): sin el permiso, no hay qué sumar.
  // Revisión del PR 397: las fotos (API-FCH-05) se leen solo si el informe ya tiene un hallazgo con fotos o si el
  // profesional toca «Fotos»: abrir un armado no deja una denegación en cada apertura.
  const [conFotos, setConFotos] = useState(() => informe.findings.some((h) => h.evidence?.kind === 'PHOTOS'));
  const [agregarAlLeer, setAgregarAlLeer] = useState(false);
  const fotos = useFotosParaComparar(conFotos ? persona.token : null, persona.asesoradoId, persona.sesionPerdida);
  const fotosParaAgregar = fotos.lectura.tipo === 'lista' ? comparacionParaAgregar(fotos.lectura.chequeos) : null;
  const agregarFotos = useCallback(
    (par: NonNullable<typeof fotosParaAgregar>) =>
      onCambiar((x) => ({ ...x, findings: [...x.findings, conIdLocal<Hallazgo>({ title: '', explanation: '', evidence: { kind: 'PHOTOS', ...par, mode: 'CURTAIN' }, signals: [] })].slice(0, MAXIMO_DE_HALLAZGOS) })),
    [onCambiar],
  );
  // «Fotos» tocado antes de leer: apenas llega la lectura, se agrega (si hay dos chequeos de una pose) o se dice por qué no.
  useEffect(() => {
    if (!agregarAlLeer || fotos.lectura.tipo === 'cargando') return;
    setAgregarAlLeer(false);
    if (fotosParaAgregar && informe.findings.length < MAXIMO_DE_HALLAZGOS) agregarFotos(fotosParaAgregar);
  }, [agregarAlLeer, fotos.lectura.tipo, fotosParaAgregar, agregarFotos, informe.findings.length]);
  const [arrastrado, setArrastrado] = useState<number | null>(null);
  const [anuncio, setAnuncio] = useState('');
  const conLetra = useMemo(() => conLetras(informe.findings), [informe.findings]);
  const lleno = informe.findings.length >= MAXIMO_DE_HALLAZGOS;
  /** Cambia el hallazgo con ese `idLocal`; lo que se deshace, también por su `idLocal` (aunque se haya movido). */
  const cambiarHallazgo = (id: string, f: (h: Hallazgo) => Hallazgo, paraDeshacer: DeshacerEnElHallazgo | null = null) =>
    onCambiar(
      (x) => ({ ...x, findings: x.findings.map((h) => (idLocalDe(h) === id ? f(h) : h)) }),
      paraDeshacer ? { que: paraDeshacer.que, aplicar: (x) => ({ ...x, findings: x.findings.map((h) => (idLocalDe(h) === id ? paraDeshacer.aplicar(h) : h)) }) } : null,
    );
  const moverHallazgo = (desde: number, hasta: number) => {
    const id = idLocalDe(informe.findings[desde]!);
    onCambiar((x) => ({ ...x, findings: mover(x.findings, desde, hasta) }), { que: `Moviste el hallazgo ${desde + 1}.`, aplicar: (x) => ({ ...x, findings: devolverALaPosicion(x.findings, id, desde) }) });
    setAnuncio(`Hallazgo ${desde + 1} movido al lugar ${hasta + 1} de ${informe.findings.length}.`);
  };
  const quitarHallazgo = (i: number) => {
    const quitado = informe.findings[i]!;
    const id = idLocalDe(quitado);
    onCambiar((x) => ({ ...x, findings: x.findings.filter((h) => idLocalDe(h) !== id) }), {
      que: `Quitaste el hallazgo ${i + 1}.`,
      // Vuelve a su lugar; si mientras tanto se llegó al tope, no se repone (no se quita otro para hacerle lugar).
      aplicar: (x) => (x.findings.length >= MAXIMO_DE_HALLAZGOS || x.findings.some((h) => idLocalDe(h) === id) ? x : { ...x, findings: reponerEnSuLugar(x.findings, quitado, i) }),
    });
  };
  const graficosDe = (h: Hallazgo) => (h.evidence?.kind === 'CHARTS' ? h.evidence.charts : []);
  const enLaPara = selector?.para !== null && selector?.para !== undefined ? informe.findings[selector.para] : null;

  return (
    <section className="informe__seccion" aria-labelledby="informe-hallazgos-titulo" id="informe-hallazgos" tabIndex={-1}>
      <div className="informe__titulo-de-seccion">
        <h2 id="informe-hallazgos-titulo">Hallazgos</h2>
        <p className="nota">
          {informe.findings.length} de {MAXIMO_DE_HALLAZGOS} · arrastrá para ordenar, o usá «Subir» y «Bajar».
        </p>
      </div>
      <ol className="informe__hallazgos">
        {informe.findings.map((h, i) => (
          <li
            key={idLocalDe(h) || `posicion-${i}`}
            className="informe__hallazgo"
            data-hallazgo={i + 1}
            data-arrastrado={arrastrado === i ? 'si' : undefined}
            onDragOver={(e) => {
              if (arrastrado !== null) e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (arrastrado !== null && arrastrado !== i) moverHallazgo(arrastrado, i);
              setArrastrado(null);
            }}
          >
            <TarjetaDelHallazgo
              numero={i + 1}
              total={informe.findings.length}
              hallazgo={h}
              letras={conLetra[i]?.signals.map((s) => s.letter) ?? []}
              letraDeLaNueva={(s) => letraDeLaSenalNueva(informe.findings, i, s)}
              area={area}
              persona={persona}
              periodo={periodo}
              onCambiar={(f, d) => cambiarHallazgo(idLocalDe(h), f, d)}
              onQuitar={() => quitarHallazgo(i)}
              onMover={(paso) => moverHallazgo(i, i + paso)}
              onAgregarGrafico={() => setSelector({ para: i, abierto: true })}
              fotos={fotos}
              onArrastrar={(si) => setArrastrado(si ? i : null)}
            />
          </li>
        ))}
      </ol>
      <span className="visualmente-oculto" role="status">
        {anuncio}
      </span>
      <div className="informe__agregar-evidencia" role="group" aria-label="Agregar evidencia">
        <span className="informe__rotulo">Agregar evidencia</span>
        <button type="button" className="boton boton--secundario boton--compacto" aria-disabled={lleno ? true : undefined} onClick={() => !lleno && setSelector({ para: null, abierto: true })} data-agregar-grafico>
          <Icono nombre="mas" tamano={18} />
          Gráficos
        </button>
        <button
          type="button"
          className="boton boton--secundario boton--compacto"
          aria-disabled={lleno ? true : undefined}
          onClick={() => !lleno && onCambiar((x) => ({ ...x, findings: [...x.findings, conIdLocal<Hallazgo>({ title: '', explanation: '', evidence: null, signals: [] })] }))}
          data-agregar-figura
        >
          <Icono nombre="mas" tamano={18} />
          Figura
        </button>
        <button
          type="button"
          className="boton boton--secundario boton--compacto"
          aria-disabled={lleno || (conFotos && fotos.lectura.tipo !== 'cargando' && !fotosParaAgregar) ? true : undefined}
          aria-describedby="informe-fotos-pista"
          onClick={() => {
            if (lleno) return;
            if (!conFotos || fotos.lectura.tipo === 'cargando') {
              setConFotos(true);
              setAgregarAlLeer(true);
              return;
            }
            if (fotos.lectura.tipo === 'error') return fotos.volverALeer();
            if (fotosParaAgregar) agregarFotos(fotosParaAgregar);
          }}
          data-agregar-fotos
        >
          <Icono nombre="mas" tamano={18} />
          {FOTOS.agregar}
        </button>
        <span id="informe-fotos-pista" className="nota">
          {lleno
            ? `Ya hay ${MAXIMO_DE_HALLAZGOS} hallazgos: para sumar otro, quitá uno.`
            : fotos.lectura.tipo === 'no-disponible'
              ? FOTOS.sinCompartir
              : fotos.lectura.tipo === 'error'
                ? FOTOS.noSeLeyeron
                : fotos.lectura.tipo === 'lista' && !fotosParaAgregar
                  ? FOTOS.faltanDos
                  : null}
        </span>
      </div>
      {selector ? (
        <SelectorDeGraficos
          abierto={selector.abierto}
          area={area}
          persona={persona}
          periodo={periodo}
          elegidos={new Set((enLaPara ? graficosDe(enLaPara) : informe.findings.flatMap(graficosDe)).map((g) => claveDelGraficoAdjunto({ chart: 'ANALYSIS', graph: g })))}
          tope={enLaPara ? MAXIMO_DE_GRAFICOS_ALINEADOS : MAXIMO_DE_HALLAZGOS}
          textoDelPrincipal={enLaPara ? 'Alinear en este hallazgo' : 'Agregar como hallazgo'}
          sobretitulo={enLaPara ? `Hallazgo ${(selector.para ?? 0) + 1} · gráficos alineados` : `Informe de ${NOMBRE_DEL_AREA[area]}`}
          onElegir={(graph) => {
            if (selector.para !== null && informe.findings[selector.para]) cambiarHallazgo(idLocalDe(informe.findings[selector.para]!), (h) => (h.evidence?.kind === 'CHARTS' ? { ...h, evidence: { ...h.evidence, charts: [...h.evidence.charts, graph].slice(0, MAXIMO_DE_GRAFICOS_ALINEADOS) } } : h));
            else onCambiar((x) => ({ ...x, findings: [...x.findings, hallazgoDeGraficos([graph], periodo)].slice(0, MAXIMO_DE_HALLAZGOS) }));
            setSelector({ ...selector, abierto: false });
          }}
          onCerrar={() => setSelector({ ...selector, abierto: false })}
        />
      ) : null}
    </section>
  );
}

function TarjetaDelHallazgo({
  numero: n,
  total,
  hallazgo: h,
  letras,
  letraDeLaNueva,
  area,
  persona,
  periodo,
  onCambiar,
  onQuitar,
  onMover,
  onAgregarGrafico,
  onArrastrar,
  fotos,
}: {
  /** Las fotos de chequeo de la persona, para el hallazgo con fotos. */
  fotos: FotosParaComparar;
  numero: number;
  total: number;
  hallazgo: Hallazgo;
  letras: readonly string[];
  /** La letra que tendría una señal nueva de este hallazgo (la regla de `conLetras`), para anunciarla. */
  letraDeLaNueva: (s: Senal) => string;
  area: Area;
  persona: Persona;
  periodo: Periodo;
  onCambiar: (f: (h: Hallazgo) => Hallazgo, paraDeshacer?: DeshacerEnElHallazgo | null) => void;
  onQuitar: () => void;
  onMover: (paso: -1 | 1) => void;
  onAgregarGrafico: () => void;
  onArrastrar: (si: boolean) => void;
}) {
  const [confirmarQuitar, setConfirmarQuitar] = useState(false);
  const conTexto = h.title.trim() !== '' || h.explanation.trim() !== '';
  const graficos = h.evidence?.kind === 'CHARTS' ? h.evidence.charts : [];
  const periodoDeLaEvidencia: Periodo = h.evidence?.kind === 'CHARTS' ? h.evidence.period : periodo;
  const nombre =
    h.evidence?.kind === 'CHARTS' ? (graficos.length > 1 ? `${graficos.length} gráficos alineados` : 'Gráfico') : h.evidence?.kind === 'FIGURE' ? 'Figura' : h.evidence?.kind === 'PHOTOS' ? FOTOS.nombreDelHallazgo : 'Figura (elegí las tomas)';
  return (
    <article className="informe__tarjeta" aria-labelledby={`hallazgo-${n}-nombre`}>
      <div className="informe__tarjeta-cabecera">
        <span className="informe__asa" draggable onDragStart={() => onArrastrar(true)} onDragEnd={() => onArrastrar(false)} aria-hidden="true" title="Arrastrá para ordenar">
          ⋮⋮
        </span>
        <span className="informe__numero" aria-hidden="true">
          {n}
        </span>
        <h3 id={`hallazgo-${n}-nombre`} className="informe__nombre">
          <span className="visualmente-oculto">Hallazgo {n}: </span>
          {nombre}
        </h3>
        <div className="informe__orden">
          <button type="button" className="boton boton--secundario boton--compacto" onClick={() => onMover(-1)} disabled={n === 1}>
            Subir<span className="visualmente-oculto"> el hallazgo {n}</span>
          </button>
          <button type="button" className="boton boton--secundario boton--compacto" onClick={() => onMover(1)} disabled={n === total}>
            Bajar<span className="visualmente-oculto"> el hallazgo {n}</span>
          </button>
          <button type="button" className="boton boton--secundario boton--compacto" onClick={() => (conTexto ? setConfirmarQuitar(true) : onQuitar())} data-quitar-hallazgo>
            Quitar<span className="visualmente-oculto"> el hallazgo {n}</span>
          </button>
        </div>
      </div>
      {confirmarQuitar ? (
        <div className="informe__confirmar" role="alertdialog" aria-labelledby={`hallazgo-${n}-confirmar`}>
          <p id={`hallazgo-${n}-confirmar`}>¿Quitar el hallazgo {n}, con su título y su explicación? Lo podés deshacer por 10 s.</p>
          <button type="button" className="boton boton--secundario boton--compacto" onClick={() => setConfirmarQuitar(false)}>
            No, dejarlo
          </button>
          <button type="button" className="boton boton--quieto boton--compacto" onClick={onQuitar}>
            Quitar
          </button>
        </div>
      ) : null}

      <div id={`hallazgo-${n}-evidencia`} tabIndex={-1}>
        {h.evidence?.kind === 'CHARTS' ? (
          // DL-244 · el gráfico se lee y se dibuja con el período del hallazgo («Mostrar desde»), no solo con el de la revisión;
          // si muestra semanas de antes, la revisión va resaltada.
          <ProveedorDeUnGrafico token={persona.token} asesoradoId={persona.asesoradoId} sesionPerdida={persona.sesionPerdida} desde={periodoDeLaEvidencia.start} hasta={periodoDeLaEvidencia.end}>
          <ProveedorDeLaRevision value={periodoDeLaEvidencia.start < periodo.start ? { desde: periodo.start, hasta: periodo.end } : null}>
          <GraficosConSenales
            numero={n}
            graficos={graficos}
            periodo={periodoDeLaEvidencia}
            revision={periodo}
            onAlcance={(a) => {
              const antes = h;
              const { quitadas, recortadas } = conAlcance(h, periodo, a);
              onCambiar(
                (x) => conAlcance(x, periodo, a).hallazgo,
                quitadas + recortadas > 0
                  ? { que: quitadas > 0 ? `Quitaste ${quitadas === 1 ? 'una señal que quedaba' : `${quitadas} señales que quedaban`} fuera de lo que se ve.` : 'Recortaste una señal a lo que se ve.', aplicar: (x) => (x.evidence?.kind === 'CHARTS' && antes.evidence?.kind === 'CHARTS' ? { ...x, evidence: { ...x.evidence, period: antes.evidence.period }, signals: antes.signals } : x) }
                  : null,
              );
            }}
            senales={h.signals}
            letras={letras}
            letraDeLaNueva={letraDeLaNueva}
            onSenales={(senales, d) => onCambiar((x) => ({ ...x, signals: senales }), d)}
            onQuitarGrafico={(k) => {
              const grafico = graficos[k];
              if (!grafico) return;
              onCambiar((x) => (x.evidence?.kind === 'CHARTS' && x.evidence.charts.length > 1 ? { ...x, evidence: { ...x.evidence, charts: x.evidence.charts.filter((_, j) => j !== k) } } : x), {
                que: 'Quitaste un gráfico del hallazgo.',
                aplicar: (x) => (x.evidence?.kind === 'CHARTS' && x.evidence.charts.length < MAXIMO_DE_GRAFICOS_ALINEADOS ? { ...x, evidence: { ...x.evidence, charts: reponerEnSuLugar(x.evidence.charts, grafico, k) } } : x),
              });
            }}
            onAgregarGrafico={onAgregarGrafico}
          />
          </ProveedorDeLaRevision>
          </ProveedorDeUnGrafico>
        ) : h.evidence?.kind === 'PHOTOS' ? (
          <FotosEnElArmado evidencia={h.evidence} fotos={fotos} onCambiar={onCambiar} />
        ) : (
          <FiguraDelHallazgo numero={n} hallazgo={h} letras={letras} persona={persona} onCambiar={onCambiar} />
        )}
      </div>

      <div className="campo">
        <label htmlFor={`hallazgo-${n}-titulo`}>Título · la conclusión</label>
        <input id={`hallazgo-${n}-titulo`} type="text" maxLength={LARGO_DEL_TITULO_DEL_HALLAZGO} value={h.title} onChange={(e) => onCambiar((x) => ({ ...x, title: e.target.value }))} aria-describedby={`hallazgo-${n}-titulo-cuenta`} />
        <p id={`hallazgo-${n}-titulo-cuenta`} className="campo__pista">
          {h.title.length} de {LARGO_DEL_TITULO_DEL_HALLAZGO}
        </p>
      </div>
      <div className="campo">
        <label htmlFor={`hallazgo-${n}-explicacion`}>Lo que deducís · para la persona</label>
        <textarea
          id={`hallazgo-${n}-explicacion`}
          rows={4}
          maxLength={LARGO_DE_LA_EXPLICACION_DEL_HALLAZGO}
          value={h.explanation}
          onChange={(e) => onCambiar((x) => ({ ...x, explanation: e.target.value }))}
          aria-describedby={`hallazgo-${n}-explicacion-pista`}
        />
        <p id={`hallazgo-${n}-explicacion-pista`} className="campo__pista">
          Contalo como en la consulta. Nombrá cada señal por su letra. {h.explanation.length} de {numero(LARGO_DE_LA_EXPLICACION_DEL_HALLAZGO)}
        </p>
        {h.explanation.trim() === '' ? (
          <p className="informe__falta" data-falta-explicacion>
            <Icono nombre="aviso" tamano={15} />
            Falta tu explicación: sin ella, este hallazgo no se puede registrar.
          </p>
        ) : null}
      </div>
      {cruzaAreas(graficos.map((g) => areaDelGraficoDeAnalizar(g))) ? (
        <p className="nota informe__pista" data-areas-cruzadas>
          <Icono nombre="info" tamano={15} />
          {PISTA_DE_AREAS_CRUZADAS}
        </p>
      ) : null}
    </article>
  );
}

/**
 * Los gráficos del hallazgo, apilados con el mismo eje (RF-INF-05), y sus señales (CA-02). Las dibuja cada gráfico sobre su
 * área de trazado y con su escala (`senales-en-el-grafico.tsx`): un tramo queda como una franja de días en cada gráfico, una
 * debajo de la otra con la misma letra; un punto, una línea vertical fina. Cada gráfico va compacto: la pregunta, el título
 * y el dibujo con su leyenda; «Lo último», la tabla y «Cómo leerlo», detrás de un solo «Detalle» cerrado.
 */
function GraficosConSenales({
  numero: n,
  graficos,
  periodo,
  revision,
  onAlcance,
  senales,
  letras,
  letraDeLaNueva,
  onSenales,
  onQuitarGrafico,
  onAgregarGrafico,
}: {
  numero: number;
  graficos: readonly GraficoDelEnfoque[];
  /** El período del gráfico del hallazgo: el de la revisión o más largo («Mostrar desde»). */
  periodo: Periodo;
  /** El período de la revisión. */
  revision: Periodo;
  onAlcance: (a: Alcance) => void;
  senales: readonly Senal[];
  letras: readonly string[];
  letraDeLaNueva: (s: Senal) => string;
  onSenales: (s: Senal[], paraDeshacer?: DeshacerEnElHallazgo | null) => void;
  onQuitarGrafico: (k: number) => void;
  onAgregarGrafico: () => void;
}) {
  const disponibles = useDisponibles();
  const [modo, setModo] = useState<'TRAMO' | 'PUNTO' | null>(null);
  const [arrastre, setArrastre] = useState<{ readonly x0: number; readonly x1: number } | null>(null);
  const [anuncio, setAnuncio] = useState('');
  const [conDetalle, setConDetalle] = useState<ReadonlySet<number>>(new Set());
  const pila = useRef<HTMLDivElement>(null);
  const lleno = senales.length >= MAXIMO_DE_SENALES_POR_HALLAZGO;
  const sinDias = diasDelPeriodo(periodo) < 1;
  const dibujables = useMemo<SenalDibujable[]>(
    () =>
      senales.flatMap((s, k): SenalDibujable[] => {
        const letra = letras[k] ?? '';
        if (s.kind === 'RANGE') return [{ letra, tipo: 'TRAMO' as const, desde: s.start, hasta: s.end }];
        const dia = diaDelPunto(s);
        return dia ? [{ letra, tipo: 'PUNTO' as const, desde: dia, hasta: dia }] : [];
      }),
    [senales, letras],
  );
  // El área de trazado del primer gráfico, en píxeles de la pantalla: el arrastre se lee contra ese eje, no contra la tarjeta.
  const areaDeTrazado = (): { readonly izquierda: number; readonly ancho: number } | null => {
    const svg = pila.current?.querySelector<SVGSVGElement>('.grafico-base__svg');
    if (!svg) return null;
    const r = svg.getBoundingClientRect();
    const total = svg.viewBox.baseVal.width || r.width;
    const escala = r.width / total;
    return { izquierda: r.left + MARGEN_IZQUIERDO * escala, ancho: (total - MARGEN_IZQUIERDO - MARGEN_DERECHO) * escala };
  };
  const sumar = (s: Senal) => {
    if (lleno || sinDias) return;
    // La letra de la nueva, con la regla de `conLetras` (las letras siguen de un hallazgo al otro).
    const letra = letraDeLaNueva(s);
    onSenales([...senales, s]);
    setAnuncio(`${conPuntoFinal(anuncioDeLaSenal(s, letra, graficos.length))} Las flechas mueven el borde derecho; con Mayúscula, el izquierdo.`);
    setModo(null);
  };
  const enTrazado = (clientX: number) => {
    const a = areaDeTrazado();
    return a ? { x: clientX - a.izquierda, ancho: a.ancho } : null;
  };

  const elegidos = alcancesDelPeriodo(revision, periodo);
  const elegido = elegidos[0] ?? null;
  const alTecladoDelAlcance = (e: KeyboardEvent<HTMLButtonElement>, k: number) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const otro = ALCANCES[(k + (e.key === 'ArrowRight' ? 1 : ALCANCES.length - 1)) % ALCANCES.length]!;
    onAlcance(otro.valor);
    window.setTimeout(() => document.getElementById(`hallazgo-${n}-alcance-${otro.valor}`)?.focus(), 0);
  };

  return (
    <div className="informe__evidencia">
      {/* DL-244 · «Mostrar desde»: lo que pasó antes de la revisión, para verlo y marcarlo. Termina siempre con la revisión. */}
      <div className="informe__alcance">
        <span className="informe__alcance-rotulo" id={`hallazgo-${n}-alcance`}>
          Mostrar desde
        </span>
        <div className="control-segmentado" role="radiogroup" aria-labelledby={`hallazgo-${n}-alcance`}>
          {ALCANCES.map((a, k) => (
            <button
              key={a.valor}
              id={`hallazgo-${n}-alcance-${a.valor}`}
              type="button"
              role="radio"
              aria-checked={elegidos.includes(a.valor)}
              tabIndex={(elegido ?? ALCANCES[0]!.valor) === a.valor ? 0 : -1}
              className="control-segmentado__opcion"
              onClick={() => onAlcance(a.valor)}
              onKeyDown={(e) => alTecladoDelAlcance(e, k)}
              data-alcance={a.valor}
            >
              {a.texto}
            </button>
          ))}
        </div>
        <span className="nota" data-periodo-del-grafico>
          {fechasEnPalabras(periodo.start, periodo.end).replace(/^del /, 'Del ').replace(/^el /, 'El ')}
          {periodo.start < revision.start ? ` · la revisión, ${fechasEnPalabras(revision.start, revision.end)}` : ''}.
        </span>
      </div>
      <div className="informe__herramientas" role="toolbar" aria-label={`Señales del hallazgo ${n}`}>
        <button
          type="button"
          className="boton boton--secundario boton--compacto"
          aria-pressed={modo === 'TRAMO'}
          aria-disabled={lleno || sinDias ? true : undefined}
          onClick={(e) => {
            // Sin días en el período (o lleno), ni el puntero ni el teclado crean señales.
            if (lleno || sinDias) return;
            // Con el teclado (sin puntero) se crea un tramo y se ajusta con las flechas; con el puntero, se arrastra.
            if (e.detail === 0) sumar(tramoInicial(periodo));
            else setModo(modo === 'TRAMO' ? null : 'TRAMO');
          }}
          data-modo-tramo
        >
          ▭ Tramo{graficos.length > 1 ? ` en los ${graficos.length}` : ''}
        </button>
        <button
          type="button"
          className="boton boton--secundario boton--compacto"
          aria-pressed={modo === 'PUNTO'}
          aria-disabled={lleno || sinDias ? true : undefined}
          onClick={(e) => {
            if (lleno || sinDias) return;
            if (e.detail === 0) sumar(puntoInicial(periodo));
            else setModo(modo === 'PUNTO' ? null : 'PUNTO');
          }}
          data-modo-punto
        >
          ◎ Punto
        </button>
        <button type="button" className="boton boton--secundario boton--compacto" aria-disabled={graficos.length >= MAXIMO_DE_GRAFICOS_ALINEADOS ? true : undefined} onClick={() => graficos.length < MAXIMO_DE_GRAFICOS_ALINEADOS && onAgregarGrafico()} data-alinear-grafico>
          + Gráfico
        </button>
        <span className="nota">
          {lleno
            ? `Hasta ${MAXIMO_DE_SENALES_POR_HALLAZGO} señales por hallazgo, para que siga diciendo una sola cosa.`
            : modo === 'TRAMO'
              ? 'Arrastrá sobre el gráfico: la banda se ajusta a días enteros.'
              : modo === 'PUNTO'
                ? 'Tocá el día que querés marcar.'
                : periodo.start < revision.start
                  ? 'Podés marcar cualquier día que se ve, también antes de la revisión.'
                  : ''}
        </span>
      </div>

      <ProveedorDeSenales value={dibujables}>
        <div
          ref={pila}
          className="informe__pila"
          data-graficos-alineados={graficos.length}
          data-modo={modo ?? 'ninguno'}
          onPointerDown={(e) => {
            if (!modo || lleno || sinDias) return;
            // «Detalle», «Quitar este gráfico» o cualquier control hacen lo suyo; un toque fuera del área de trazado, nada.
            const enUnControl = e.target instanceof Element && e.target.closest(SELECTOR_DE_CONTROLES) !== null;
            const p = enTrazado(e.clientX);
            if (!p || !creaUnaSenal(enUnControl, p.x, p.ancho)) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            setArrastre({ x0: p.x, x1: p.x });
          }}
          onPointerMove={(e) => {
            const p = arrastre ? enTrazado(e.clientX) : null;
            if (arrastre && p) setArrastre({ ...arrastre, x1: p.x });
          }}
          onPointerUp={() => {
            const a = areaDeTrazado();
            if (!arrastre || !modo || !a) return setArrastre(null);
            const t = tramoDelArrastre(arrastre.x0, arrastre.x1, a.ancho, periodo);
            setArrastre(null);
            sumar(modo === 'TRAMO' ? { kind: 'RANGE', start: t.start, end: t.end, label: null } : { kind: 'POINT', at: { kind: 'DAY', date: t.start }, label: null });
          }}
        >
          {graficos.map((g, k) => {
            const abierto = conDetalle.has(k);
            return (
              <div key={claveDelGraficoAdjunto({ chart: 'ANALYSIS', graph: g })} className="informe__grafico" data-detalle={abierto ? 'abierto' : 'cerrado'}>
                <DibujoDelGraficoDeAnalizar graph={g} disponibles={disponibles} />
                <div className="informe__grafico-pie">
                  <button
                    type="button"
                    className="boton boton--secundario boton--compacto"
                    aria-expanded={abierto}
                    onClick={() => setConDetalle((s) => (s.has(k) ? new Set([...s].filter((x) => x !== k)) : new Set([...s, k])))}
                    data-detalle-del-grafico
                  >
                    {abierto ? 'Ocultar el detalle' : 'Detalle'}
                    <span className="visualmente-oculto"> del gráfico {k + 1}: lo último, la tabla y cómo leerlo</span>
                  </button>
                  {graficos.length > 1 ? (
                    <button type="button" className="boton boton--secundario boton--compacto" onClick={() => onQuitarGrafico(k)}>
                      Quitar este gráfico
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
          {arrastre && modo === 'TRAMO' ? (
            <span
              className="informe__arrastre"
              style={{ left: `${(areaDeTrazado()?.izquierda ?? 0) - (pila.current?.getBoundingClientRect().left ?? 0) + Math.min(arrastre.x0, arrastre.x1)}px`, width: `${Math.abs(arrastre.x1 - arrastre.x0)}px` }}
              aria-hidden="true"
            />
          ) : null}
        </div>
      </ProveedorDeSenales>

      {senales.length > 0 ? (
        <ul className="informe__senales" aria-label="Señales">
          {senales.map((s, k) => (
            <ChipDeLaSenal
              key={k}
              senal={s}
              letra={letras[k] ?? ''}
              graficos={graficos.length}
              periodo={periodo}
              onCambiar={(nueva) => {
                onSenales(senales.map((x, j) => (j === k ? nueva : x)));
                setAnuncio(anuncioDeLaSenal(nueva, letras[k] ?? '', graficos.length));
              }}
              onQuitar={() =>
                onSenales(
                  senales.filter((_, j) => j !== k),
                  { que: `Quitaste la señal ${letras[k] ?? ''}.`, aplicar: (x) => (x.signals.length < MAXIMO_DE_SENALES_POR_HALLAZGO ? { ...x, signals: reponerEnSuLugar(x.signals, s, k) } : x) },
                )
              }
            />
          ))}
        </ul>
      ) : null}
      <span className="visualmente-oculto" role="status" aria-live="polite">
        {anuncio}
      </span>
    </div>
  );
}
/** Una señal: su letra, sus fechas, un nombre opcional. Con el foco, las flechas mueven los bordes y Enter confirma. */
function ChipDeLaSenal({ senal: s, letra, graficos, periodo, onCambiar, onQuitar }: { senal: Senal; letra: string; graficos: number; periodo: Periodo; onCambiar: (s: Senal) => void; onQuitar: () => void }) {
  const id = useId();
  const alTeclado = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    onCambiar(moverBorde(s, e.shiftKey ? 'start' : 'end', e.key === 'ArrowLeft' ? -1 : 1, periodo));
  };
  const cuando = s.kind === 'RANGE' ? fechasEnPalabras(s.start, s.end) : s.at.kind === 'DAY' ? fechasEnPalabras(s.at.date, s.at.date) : 'en la toma';
  return (
    <li className="informe__senal" data-senal-lista={letra}>
      <button type="button" className="informe__senal-borde" onKeyDown={alTeclado} onClick={(e) => e.currentTarget.blur()} aria-label={`${conPuntoFinal(anuncioDeLaSenal(s, letra, graficos))} Flechas: mover el borde derecho; con Mayúscula, el izquierdo. Enter confirma.`}>
        <span className="informe__letra">{letra}</span> {s.kind === 'RANGE' ? 'Tramo' : 'Punto'} {cuando}
        {graficos > 1 && s.kind === 'RANGE' ? ` · en los ${graficos} gráficos` : ''}
      </button>
      <label className="visualmente-oculto" htmlFor={`${id}-nombre`}>
        Nombre de la señal {letra}, opcional
      </label>
      <input id={`${id}-nombre`} className="informe__senal-nombre" type="text" maxLength={LARGO_DEL_NOMBRE_DE_LA_SENAL} placeholder="Nombre, opcional" value={s.label ?? ''} onChange={(e) => onCambiar({ ...s, label: e.target.value || null })} />
      <button type="button" className="boton boton--secundario boton--compacto" onClick={onQuitar}>
        Quitar<span className="visualmente-oculto"> la señal {letra}</span>
      </button>
    </li>
  );
}

/** El hallazgo de figura (RF-INF-07): dos tomas, las medidas elegidas con su diferencia, y un punto sobre un sitio. */
function FiguraDelHallazgo({ numero: n, hallazgo: h, letras, persona, onCambiar }: { numero: number; hallazgo: Hallazgo; letras: readonly string[]; persona: Persona; onCambiar: (f: (h: Hallazgo) => Hallazgo, paraDeshacer?: DeshacerEnElHallazgo | null) => void }) {
  const [tomas, setTomas] = useState<readonly { readonly id: string; readonly fecha: string; readonly metricas: readonly string[] }[] | null>(null);
  const [valores, setValores] = useState<Readonly<Record<string, Readonly<Record<string, number>>>>>({});
  const { token, asesoradoId, sesionPerdida } = persona;
  // La lista de tomas, una vez por persona (no con cada dibujo: `persona` es un objeto nuevo en cada uno).
  useEffect(() => {
    let vigente = true;
    void (async () => {
      const r = await todasLasPaginas((f) => api.listarEvaluacionesAntropometricas(token, asesoradoId, f));
      if (!vigente || sesionPerdida(r)) return;
      if (!r.ok) return setTomas([]);
      setTomas(
        r.datos.data
          .filter((t) => t.state === 'REGISTERED')
          .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
          .map((t) => ({ id: t.evaluationId, fecha: t.occurredAt.slice(0, 10), metricas: t.summary.metrics })),
      );
    })();
    return () => {
      vigente = false;
    };
    // `sesionPerdida` no cambia lo que se lee.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, asesoradoId]);
  const fig = h.evidence?.kind === 'FIGURE' ? h.evidence : null;
  // Las medidas de cada toma, una sola vez cada una: los ids ya pedidos van en una ref (un pedido en vuelo no se repite).
  const pedidas = useRef(new Set<string>());
  const actualElegida = fig?.currentTakeId ?? null;
  const comparadaElegida = fig?.comparedTakeId ?? null;
  useEffect(() => {
    pedidas.current = new Set();
  }, [token, asesoradoId]);
  useEffect(() => {
    for (const idDeToma of [actualElegida, comparadaElegida]) {
      if (!idDeToma || pedidas.current.has(idDeToma)) continue;
      pedidas.current.add(idDeToma);
      void api.consultarEvaluacionAntropometrica(token, idDeToma).then((r) => {
        if (sesionPerdida(r)) return;
        // Si falló, se puede volver a pedir la próxima vez que se elija.
        if (!r.ok) return void pedidas.current.delete(idDeToma);
        setValores((v) => ({ ...v, [idDeToma]: valoresParaLaCadena(r.datos.data.measurements).valores as Record<string, number> }));
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actualElegida, comparadaElegida, token]);
  if (tomas === null) return <Cargando forma="lista" que="las tomas" />;
  if (tomas.length < 2) return <p className="nota">Para la figura hacen falta dos tomas registradas de la persona.</p>;
  const actual = fig?.currentTakeId ?? tomas[0]!.id;
  const comparada = fig?.comparedTakeId ?? tomas[1]!.id;
  // DL-245: solo lo medido (sin la edad), y cada medida distinguible («Pantorrilla · pliegue» y «· perímetro»).
  const deLaActual = medidasDeLaFigura(tomas.find((t) => t.id === actual)?.metricas ?? []);
  const medidas = fig?.measures ?? [];
  const poner = (cambios: Partial<{ currentTakeId: string; comparedTakeId: string; measures: string[] }>) =>
    onCambiar((x) => ({ ...x, evidence: { kind: 'FIGURE', currentTakeId: actual, comparedTakeId: comparada, measures: medidas.length > 0 ? [...medidas] : deLaActual.slice(0, 4).map((m) => m.clave), ...cambios } }));
  const punto = h.signals.find((s) => s.kind === 'POINT');
  return (
    <div className="informe__figura" data-figura>
      <div className="informe__tomas">
        <label className="campo">
          <span>La toma</span>
          <select
            value={actual}
            onChange={(e) => {
              const nueva = e.target.value;
              // «Frente a» nunca es la misma toma, y los puntos sobre la toma pasan a la nueva (o se quitan si no mide ese sitio).
              onCambiar((x) => {
                const previa = x.evidence?.kind === 'FIGURE' ? x.evidence : { currentTakeId: actual, comparedTakeId: comparada, measures: medidas.length > 0 ? [...medidas] : deLaActual.slice(0, 4).map((m) => m.clave) };
                const r = figuraConOtraToma(previa, x.signals, tomas, nueva);
                return { ...x, evidence: { kind: 'FIGURE', currentTakeId: r.currentTakeId, comparedTakeId: r.comparedTakeId, measures: [...previa.measures] }, signals: r.senales };
              });
            }}
          >
            {tomas.map((t) => (
              <option key={t.id} value={t.id}>
                {fechasEnPalabras(t.fecha, t.fecha).replace(/^el /, '')}
              </option>
            ))}
          </select>
        </label>
        <label className="campo">
          <span>Frente a</span>
          <select value={comparada} onChange={(e) => poner({ comparedTakeId: e.target.value })}>
            {tomas
              .filter((t) => t.id !== actual)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {fechasEnPalabras(t.fecha, t.fecha).replace(/^el /, '')}
                </option>
              ))}
          </select>
        </label>
      </div>
      {!fig ? (
        <button type="button" className="boton boton--secundario boton--compacto" onClick={() => poner({})} data-usar-figura>
          Usar estas tomas
        </button>
      ) : (
        <>
          <fieldset className="informe__medidas">
            <legend>Las medidas</legend>
            {deLaActual.map((m) => (
              <label key={m.clave} className="casilla">
                <input type="checkbox" checked={medidas.includes(m.clave)} onChange={(e) => poner({ measures: e.target.checked ? [...medidas, m.clave] : medidas.filter((x) => x !== m.clave) })} />
                <span>{m.nombre}</span>
              </label>
            ))}
          </fieldset>
          <table className="tabla informe__tabla-de-medidas">
            <caption className="visualmente-oculto">Diferencias contra la toma comparada</caption>
            <thead>
              <tr>
                <th scope="col">Medida</th>
                <th scope="col">Ahora</th>
                <th scope="col">Diferencia</th>
                <th scope="col">Señal</th>
              </tr>
            </thead>
            <tbody>
              {medidas.map((m) => {
                const a = valores[actual]?.[m];
                const b = valores[comparada]?.[m];
                const esElPunto = punto?.kind === 'POINT' && punto.siteKey === m;
                return (
                  <tr key={m}>
                    <th scope="row">{nombreDeLaMedida(m, deLaActual)}</th>
                    <td>{typeof a === 'number' ? numero(a) : '—'}</td>
                    <td>{typeof a === 'number' && typeof b === 'number' ? `${a - b > 0 ? '+' : ''}${numero(Math.round((a - b) * 10) / 10)}` : '—'}</td>
                    <td>
                      <button
                        type="button"
                        className="boton boton--secundario boton--compacto"
                        aria-pressed={esElPunto}
                        onClick={() =>
                          onCambiar((x) => ({
                            ...x,
                            signals: esElPunto
                              ? x.signals.filter((s) => s !== punto)
                              : [...x.signals.filter((s) => s.kind !== 'POINT'), { kind: 'POINT' as const, at: { kind: 'TAKE' as const, takeId: actual }, siteKey: m, label: null }].slice(0, MAXIMO_DE_SENALES_POR_HALLAZGO),
                          }))
                        }
                      >
                        {esElPunto ? `◎ ${letras[h.signals.indexOf(punto!)] ?? ''}` : 'Marcar'}
                        <span className="visualmente-oculto"> el punto en {nombreDeLaMedida(m, deLaActual)}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="nota">Diferencias contra la toma comparada. La dirección se dice contra el objetivo de la persona, no por el color.</p>
        </>
      )}
      <span className="visualmente-oculto">Hallazgo {n}</span>
    </div>
  );
}

// ─── 3 · Decisión y salidas ───────────────────────────────────────────────────────────────────

function Decision({
  decision: d,
  onCambiar,
  falta,
  hallazgos,
  nombreDeLaPersona,
  enviando,
  fallo,
  onIrAlLugar,
  onVolver,
  onRegistrar,
  conPreparar,
}: {
  decision: DecisionDelBorrador;
  onCambiar: (d: DecisionDelBorrador) => void;
  falta: ReturnType<typeof loQueFaltaParaRegistrar>;
  hallazgos: number;
  nombreDeLaPersona: string;
  enviando: boolean;
  fallo: string | null;
  onIrAlLugar: (lugar: string) => void;
  onVolver: () => void;
  /** `yPreparar`: registrar y, en el mismo gesto, preparar el borrador del plan. */
  onRegistrar: (yPreparar: boolean) => void;
  /** Si quien muestra el armado sabe abrir el plan: con «Ajustar» o «Sustituir», se ofrece registrar y prepararlo. */
  conPreparar: boolean;
}) {
  const id = useId();
  const listo = falta.length === 0;
  // Crítica de Elián del 2026-12-10: que preparar el plan no quede como un paso suelto y escondido en la lista.
  const preparar = conPreparar && d.result !== null && PREPARAN_UN_BORRADOR.has(d.result) ? queHaceElBoton(d.result) : null;
  return (
    <div className="informe__decision-y-salidas">
      <section className="informe__seccion" aria-labelledby={`${id}-decision`}>
        <h2 id={`${id}-decision`}>Lo que decidís</h2>
        <fieldset className="segmentos" id="informe-resultado" tabIndex={-1}>
          <legend>Resultado</legend>
          <div className="segmentos__fila">
            {RESULTADOS.map((r) => (
              <label key={r.valor} className="segmento">
                <input type="radio" name={`${id}-resultado`} checked={d.result === r.valor} onChange={() => onCambiar({ ...d, result: r.valor, nextAction: { ...d.nextAction, nextReviewAt: r.valor === 'FINALIZE' ? null : d.nextAction.nextReviewAt } })} />
                {r.texto}
              </label>
            ))}
          </div>
          <p className="nota">Para cambiar el objetivo, hacé la revisión sin informe.</p>
        </fieldset>
        <div className="campo">
          <label htmlFor="informe-por-que">Por qué · nombrá los hallazgos</label>
          <textarea id="informe-por-que" rows={3} maxLength={4000} value={d.rationale} onChange={(e) => onCambiar({ ...d, rationale: e.target.value })} />
        </div>
        <div className="campo">
          <label htmlFor="informe-que-cambia">Qué cambia</label>
          <textarea id="informe-que-cambia" rows={3} maxLength={2000} value={d.nextAction.description} onChange={(e) => onCambiar({ ...d, nextAction: { ...d.nextAction, description: e.target.value } })} />
        </div>
        {d.result !== 'FINALIZE' ? (
          <CampoDeFecha
            id="informe-proxima"
            etiqueta="Próxima revisión"
            value={d.nextAction.nextReviewAt ?? ''}
            vaciable
            onChange={(fecha) => onCambiar({ ...d, nextAction: { ...d.nextAction, nextReviewAt: fecha || null } })}
          />
        ) : null}
        <div className={`informe__listo${listo ? ' informe__listo--si' : ''}`} role="status" data-lo-que-falta={falta.length}>
          <p>
            {listo ? <Icono nombre="tilde" tamano={15} /> : null}
            {resumenDeLoQueFalta(falta, hallazgos)}
          </p>
          {falta.length > 0 ? (
            <ul>
              {falta.map((f) => (
                <li key={f.lugar + f.texto}>
                  <button type="button" className="boton boton--secundario boton--compacto" onClick={() => onIrAlLugar(f.lugar)}>
                    {f.texto}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        {fallo ? (
          <p className="campo__error" role="alert">
            {fallo}
          </p>
        ) : null}
        <div className="acciones">
          <button type="button" className="boton boton--secundario" onClick={onVolver}>
            ← Volver a los hallazgos
          </button>
          {preparar ? (
            <button
              type="button"
              className="boton boton--primario"
              aria-disabled={!listo ? true : undefined}
              disabled={enviando}
              onClick={() => (listo ? onRegistrar(true) : falta[0] && onIrAlLugar(falta[0].lugar))}
              aria-describedby={`${id}-preparar`}
              data-registrar-y-preparar
            >
              {enviando ? 'Registrando…' : `Registrar y ${preparar.boton.charAt(0).toLowerCase()}${preparar.boton.slice(1)}`}
            </button>
          ) : null}
          <button
            type="button"
            className={`boton ${preparar ? 'boton--secundario' : 'boton--primario'}`}
            aria-disabled={!listo ? true : undefined}
            disabled={enviando}
            onClick={() => (listo ? onRegistrar(false) : falta[0] && onIrAlLugar(falta[0].lugar))}
            data-registrar-informe
          >
            {enviando ? 'Registrando…' : preparar ? 'Solo registrar' : 'Registrar revisión'}
          </button>
        </div>
        {preparar ? (
          <p className="nota" id={`${id}-preparar`}>
            {preparar.linea} «Solo registrar» deja la revisión sin aplicar, para hacerlo después desde la lista.
          </p>
        ) : null}
      </section>
      <SalidasDelInforme nombreDeLaPersona={nombreDeLaPersona} asesoradoId={null} reviewId={null} />
    </div>
  );
}

/**
 * Las salidas (RF-INF-15 a 18). Antes de registrar dicen qué va a salir; registrada la revisión, cada tarjeta abre su
 * salida (la presentación, el recap y el PDF, en una pestaña nueva) y «Ver como la persona» sigue en la revisión.
 */
export function SalidasDelInforme({ nombreDeLaPersona, asesoradoId, reviewId, area = null }: { nombreDeLaPersona: string; asesoradoId: string | null; reviewId: string | null; area?: Area | null }): ReactNode {
  const salidas: readonly { titulo: string; texto: string; accion: string; salida: Salida | null }[] = [
    { titulo: `En la app de ${nombreDeLaPersona}`, texto: 'Le llega al registrar, con un aviso sin datos de salud.', accion: `Ver como ${nombreDeLaPersona}`, salida: null },
    { titulo: 'Presentación', texto: 'Para la consulta: portada, un hallazgo por pantalla y cierre.', accion: 'Presentar', salida: 'presentacion' },
    { titulo: 'Recap vertical', texto: `Un resumen para WhatsApp o para que ${nombreDeLaPersona} lo comparta.`, accion: 'Armar el recap', salida: 'recap' },
    { titulo: 'PDF', texto: 'A4, con tu firma y la fecha de los datos.', accion: 'Descargar PDF', salida: 'pdf' },
  ];
  return (
    <section className="informe__seccion informe__salidas" aria-labelledby="informe-salidas">
      <h2 id="informe-salidas">Así sale</h2>
      <p className="nota">Nada se manda solo: vos elegís qué y cuándo. {reviewId ? 'Cada salida se abre en una pestaña nueva.' : 'Cada salida se abre desde la revisión registrada.'}</p>
      <ul className="informe__tarjetas-de-salida">
        {salidas.map((s) => (
          <li key={s.titulo} className="informe__salida">
            <b>{s.titulo}</b>
            <span className="nota">{s.texto}</span>
            {reviewId && asesoradoId && s.salida ? (
              // Una acción es un botón, no un texto con apariencia de enlace (regla de Elián del 14/12).
              <a className="boton boton--secundario boton--compacto informe__salida-accion" href={hrefDeLaSalida(s.salida, asesoradoId, reviewId, area === null ? null : area === 'NUTRICION' ? 'nutrition' : 'training')} target="_blank" rel="noopener" data-abrir-salida={s.salida}>
                {s.accion}
              </a>
            ) : (
              <span className="informe__salida-accion" aria-disabled="true">
                {s.accion}
                {reviewId ? '' : ' · al registrar'}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}