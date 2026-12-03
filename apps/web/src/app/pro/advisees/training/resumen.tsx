'use client';

/**
 * Resumen de Entrenamiento (B10-06 §2, §3, §7): estado del seguimiento, objetivo vigente, plan activo, última
 * evaluación, última sesión registrada, última revisión y próxima acción.
 * - Sin puntaje general, sin «fatiga» inferida, sin «riesgo» automático y sin progresión recomendada (B10-06:110-115).
 * - La evaluación marca la fuente de cada dato; el self-reported no se presenta como diagnóstico (B10-06:132-145).
 * - El objetivo es «Nueva versión de objetivo», nunca «Editar objetivo actual» (B10-06:253-259).
 * - PF-02 (DL-102): la evaluación cita respuestas de formulario **por referencia**. Lo citado se muestra como declarado
 *   por la persona, con su fecha, y nunca como un dato observado por el profesional (CA-FOR-04).
 * - WP-EVALUACION-INICIAL-2 (DL-189): la fecha de la evaluación es la del registro, con «cambiar» para una hecha antes
 *   (RP-11), y «Anotaciones» es el texto libre del profesional, a la vista, que la persona no lee (RP-13).
 */
import {
  CONCEPTOS_FRECUENTES_DE_ENTRENAMIENTO,
  COPY_EVALUACION_INICIAL as EI,
  COPY_DE_LA_EVALUACION,
  type ConceptoFrecuente,
  COPY_PRIMER_PLAN,
  COPY_ENTRENAMIENTO,
  COPY_FORMULARIOS,
  ETIQUETA_DE_FUENTE,
  ETIQUETA_DE_RESULTADO,
  fechaCivil,
  leerNumero,
  numero,
  type ContextoDeRevisionDeEntrenamientoResponse,
  type EvaluacionDeEntrenamiento,
  type RespuestaCitada,
  type ResumenDeVersionDePlanDeEntrenamiento,
  type VersionDeObjetivoDeEntrenamiento,
} from '@be/domain';
import { Enlace } from '../../../../components/enlace';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Ayuda, AvisoFlotante } from '../../../../components/ayuda';
import { Aviso, Campo, ResumenDeErrores } from '../../../../components/formulario';
import { api, type Resultado } from '../../../../lib/api';
import { tomarAvisoPara } from '../../../../lib/aviso-al-llegar';
import { Cargando } from '../../../../components/estados';
import { datosDe, fallo, LecturasParciales, SegunLectura, type Lectura } from '../lecturas-parciales';
import { dia, fecha } from '../../../../lib/formato';
import { mensajeDeFallo, useClaveDeIntento } from '../../../../lib/intento';
import {
  alternarSeleccion,
  cargarPaginaDeCitables,
  cargarPaginasDeCitables,
  citasAEnviar,
  claveDe,
  excesoDeSeleccion,
  LIMITE_DE_PAGINA,
  MAXIMO_DE_CITAS,
  reconciliarSeleccion,
  valorDeclarado,
  type Citable,
  type FuenteDeContexto,
} from './contexto-citable';
import { useEntrenamiento } from './entrenamiento';
import { EjemploDelResumenDelArea } from '../ejemplos-de-la-ficha';
import { RecordatorioPorWhatsApp } from '../recordatorio-por-whatsapp';
import { pedidoDesde } from '../forms/formulario-de-inicio';
import { ConceptosFrecuentes, lugarDelConcepto } from '../conceptos-frecuentes';
import { evaluacionMasReciente } from '../evaluacion-reciente';
import { useReceptorDeCitas, type ReceptorDeCitas } from '../contexto/citas';
import { claveDeCitaVista, fundamentoConCitas, sumarCitas } from '../contexto/panel-de-contexto';
import { ElegirFormularios, FormulariosDeLaEvaluacion, vincularAlRegistrar, type VinculosElegidos } from '../evaluacion/formularios-de-la-evaluacion';
import { FechaDeLaEvaluacion } from '../evaluacion/evaluacion-inicial';
import { momentoDeLaEvaluacion } from '../evaluacion/datos-de-la-evaluacion';
import { usePersonaDelArea, useResumenDelMarco } from '../marco-del-area';
import { useListoParaElRecorrido } from '../../../../components/recorrido-guiado';
import { tramoDelCiclo } from '../../../../lib/reloj';
import { CincoCifras, diaConSemana, Pieza, PiezaCargando, usePedidas, usePedido, useResumenDelArea } from '../resumen-del-area/base';
import { CicloDelArea, numerosDelCiclo, type DatosDelCiclo } from '../resumen-del-area/ciclo';
import { BandejaDeLaRevision, RaizDelResumenDelArea, usePeriodoDelResumen } from '../resumen-del-area/marco-del-resumen';
import { LoPendiente, type UltimaRevisionDelRenglon } from '../resumen-del-area/pendiente';
import {
  calendarioDelPlan,
  DuracionYEsfuerzo,
  LaAgenda,
  LoQueCambio,
  LoQueEscribio,
  LoQueViene,
  ProveedorDeLecturasDeEntrenamiento,
  SeriesPorMusculo,
  ultimaRevisionDeEntrenamiento,
  UnoRMEstimado,
  useCifrasDeEntrenamiento,
  useLecturasDeEntrenamiento,
} from '../resumen-del-area/entrenamiento';

interface Lecturas {
  readonly evaluaciones: Lectura<readonly EvaluacionDeEntrenamiento[]>;
  /** El objetivo vigente; adentro, `null` si no hay. */
  readonly objetivo: Lectura<VersionDeObjetivoDeEntrenamiento | null>;
  readonly historia: Lectura<readonly VersionDeObjetivoDeEntrenamiento[]>;
  readonly planes: Lectura<readonly ResumenDeVersionDePlanDeEntrenamiento[]>;
  readonly contexto: Lectura<ContextoDeRevisionDeEntrenamientoResponse['data']>;
}
type Clave = keyof Lecturas;
const TODAS: readonly Clave[] = ['evaluaciones', 'objetivo', 'historia', 'planes', 'contexto'];
const NOMBRE: Readonly<Record<Clave, string>> = {
  evaluaciones: 'las evaluaciones',
  objetivo: 'el objetivo vigente',
  historia: 'el historial de objetivos',
  planes: 'las versiones del plan',
  contexto: 'el estado del seguimiento',
};

/**
 * Bloque 5 del encargo de consolidación (2026-10-19): las cinco lecturas tienen cada una su estado. Si falla una, el
 * resto sigue a la vista, el aviso de arriba dice qué falta y vuelve a pedir solo eso, y cada dato que dependía de lo
 * que falta dice «No se pudo leer», nunca «no hay» (`lecturas-parciales.tsx`).
 *
 * Desde el 2026-12-03 (la maqueta del Resumen de cada área, aprobada por Elián), un tablero del área a fondo con el
 * período de la ficha: lo pendiente, el ciclo con sus fases y cinco cifras, la agenda semana por semana, lo que viene, lo
 * que escribió la persona, las series por músculo, el 1RM, la duración y el esfuerzo, lo que cambió en la sesión, el
 * objetivo y la evaluación, y la bandeja «Para la revisión». Las piezas viven en `resumen-del-area/`.
 */
export function VistaDeResumen({ alQuedarListo }: { alQuedarListo?: () => void } = {}) {
  const { token, asesoradoId, sesionPerdida, irA, ir, parametros, href } = useEntrenamiento();
  const periodo = usePeriodoDelResumen(parametros);
  const [lecturas, setLecturas] = useState<Lecturas>({ evaluaciones: null, objetivo: null, historia: null, planes: null, contexto: null });
  // La presentación de la primera vez (Dirección, 1/12): avisa una vez que leyó lo suyo y los pendientes del marco, para que
  // el recorrido del Resumen encuentre sus anclas.
  const delMarco = useResumenDelMarco();
  const listo = useListoParaElRecorrido(TODAS.every((c) => lecturas[c] !== null), delMarco !== null);
  useEffect(() => {
    if (listo) alQuedarListo?.();
  }, [listo, alQuedarListo]);
  const [formulario, setFormulario] = useState<'evaluacion' | 'objetivo' | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  // Una respuesta que llega después de un pedido más nuevo de la misma lectura no lo pisa.
  const turnos = useRef<Record<Clave, number>>({ evaluaciones: 0, objetivo: 0, historia: 0, planes: 0, contexto: 0 });
  // Lo que alguien dejó dicho para esta página antes de volver a ella: «Solicitud enviada.», cuando el pedido de
  // contexto salió de acá (CA-FOR-06). Se toma una vez.
  useEffect(() => {
    const alLlegar = tomarAvisoPara('/pro/advisees/training');
    if (alLlegar) setAviso(alLlegar);
  }, []);

  /** Lee lo pedido (todo, o solo lo que falló); lo demás queda como está. */
  const leer = useCallback(
    async (cuales: readonly Clave[]) => {
      const turno = Object.fromEntries(cuales.map((c) => [c, ++turnos.current[c]])) as Partial<Record<Clave, number>>;
      const pedido = (c: Clave) => cuales.includes(c);
      // Lo que se vuelve a pedir pasa a «Cargando…» en su lugar; lo demás queda a la vista.
      setLecturas((l) => ({
        evaluaciones: pedido('evaluaciones') ? null : l.evaluaciones,
        objetivo: pedido('objetivo') ? null : l.objetivo,
        historia: pedido('historia') ? null : l.historia,
        planes: pedido('planes') ? null : l.planes,
        contexto: pedido('contexto') ? null : l.contexto,
      }));
      const [ev, ob, hi, pl, cx] = await Promise.all([
        pedido('evaluaciones') ? api.listarEvaluacionesDeEntrenamiento(token, asesoradoId) : null,
        pedido('objetivo') ? api.objetivoDeEntrenamientoEfectivo(token, asesoradoId) : null,
        pedido('historia') ? api.listarObjetivosDeEntrenamiento(token, asesoradoId) : null,
        pedido('planes') ? api.listarPlanesDeEntrenamiento(token, asesoradoId) : null,
        // El período de la ficha (hasta 13 semanas: entra en los 92 días de API-TRN-21): lo usan el ciclo, el 1RM y lo que
        // cambió en la sesión, sin pedir nada más.
        pedido('contexto') ? api.contextoDeRevisionDeEntrenamiento(token, asesoradoId, { periodStart: periodo.desde, periodEnd: periodo.hasta }) : null,
      ]);
      for (const x of [ev, ob, hi, pl, cx]) if (x && sesionPerdida(x)) return;
      const vigente = (c: Clave) => turno[c] === turnos.current[c];
      setLecturas((l) => ({
        evaluaciones: ev && vigente('evaluaciones') ? datosDe(ev) : l.evaluaciones,
        objetivo: ob && vigente('objetivo') ? (ob.ok ? { ok: true, datos: ob.datos.data.objective } : (ob as Resultado<never>)) : l.objetivo,
        historia: hi && vigente('historia') ? datosDe(hi) : l.historia,
        planes: pl && vigente('planes') ? datosDe(pl) : l.planes,
        contexto: cx && vigente('contexto') ? datosDe(cx) : l.contexto,
      }));
    },
    [token, asesoradoId, sesionPerdida, periodo.desde, periodo.hasta],
  );

  useEffect(() => {
    void leer(TODAS);
  }, [leer]);

  const { evaluaciones, objetivo, historia, planes, contexto } = lecturas;
  // Una versión nueva del objetivo se funda en una evaluación y reemplaza a la vigente: hacen falta las dos lecturas.
  const sePuedeEmitir = !!evaluaciones?.ok && !!objetivo?.ok && evaluaciones.datos.length > 0;
  const porQueNo =
    evaluaciones === null || objetivo === null
      ? null
      : !evaluaciones.ok || !objetivo.ok
        ? 'Para una versión nueva del objetivo hay que poder leer las evaluaciones y el objetivo vigente.'
        : evaluaciones.datos.length === 0
          ? 'El objetivo se funda en una evaluación: registrá una primero.'
          : null;
  const { pedidas, pedir } = usePedidas();
  const marco = delMarco === null || delMarco === 'nada' ? null : delMarco;
  // La versión vigente, con su número de activación (v1, v2…), de la lista de planes.
  const vigenteDelPlan = useMemo(() => {
    if (!planes?.ok) return null;
    const activadas = planes.datos.filter((p) => p.activatedAt).sort((a, b) => (a.activatedAt as string).localeCompare(b.activatedAt as string));
    const i = activadas.findIndex((p) => p.isEffective);
    const p = activadas[i];
    return p ? { planId: p.planId, numero: i + 1, desde: fechaCivil(p.activatedAt as string, ZONA_DEL_RESUMEN) } : null;
  }, [planes]);
  const ultima = ultimaRevisionDeEntrenamiento(contexto?.ok ? contexto.datos : null);
  const corte = ultima ? fechaCivil(ultima.recordedAt, ZONA_DEL_RESUMEN) : null;
  const preparar = () => ir({ vista: 'revisiones', preparar: '1', 'graficos-desde': periodo.desde, 'graficos-hasta': periodo.hasta }, { agregarAlHistorial: true });
  const persona = usePersonaDelArea();

  return (
    <LecturasParciales lecturas={TODAS.map((c) => ({ nombre: NOMBRE[c], lectura: lecturas[c] }))} onReintentar={() => void leer(TODAS.filter((c) => fallo(lecturas[c])))}>
      <RaizDelResumenDelArea area="ENTRENAMIENTO" token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} periodo={periodo} destino={href} pedir={pedir}>
        <ProveedorDeLecturasDeEntrenamiento pedidas={pedidas} contexto={contexto?.ok ? contexto.datos : null} vigente={vigenteDelPlan} conAntropometria={marco?.anthropometry.available ?? false}>
          <div className="ra-rejilla resumen-del-area" data-area="ENTRENAMIENTO">
            {aviso ? (
              <AvisoFlotante onCerrar={() => setAviso(null)}>
                <p>{aviso}</p>
              </AvisoFlotante>
            ) : null}
            <PendienteDeEntrenamiento
              ultima={ultima ? { fecha: fechaCivil(ultima.recordedAt, ZONA_DEL_RESUMEN), resultado: ETIQUETA_DE_RESULTADO[ultima.result], aplicada: ultima.application !== null } : null}
              sinLeerLaUltima={contexto !== null && contexto !== undefined && !contexto.ok}
              vigente={vigenteDelPlan}
              hoy={periodo.hoy}
              pedirInformacion={pedidoDesde('entrenamiento', asesoradoId)}
              onPreparar={preparar}
              onVerRevision={(reviewId) => ir({ vista: 'revisiones', revision: reviewId }, { agregarAlHistorial: true })}
              onAbrirPlan={() => irA('plan')}
            />
            <RecordatorioPorWhatsApp area="ENTRENAMIENTO" />
            {/* DL-211: el seguimiento no empezó y las versiones se leyeron sin ninguna: recién ahí, cómo se ve con el área en marcha. */}
            {contexto?.ok && !contexto.datos.process && planes?.ok && planes.datos.length === 0 ? <EjemploDelResumenDelArea area="ENTRENAMIENTO" /> : null}
            <div data-recorrido="ciclo-del-area">
              <CicloDeEntrenamiento lecturas={lecturas} corte={corte} hoy={periodo.hoy} />
            </div>
            <div className="ra-fila ra-fila--principal" data-recorrido="agenda-del-area">
              <LaAgenda corte={corte} />
              <LoQueViene />
            </div>
            <LoQueEscribio nombre={persona} />
            <div className="ra-fila ra-fila--principal">
              <SeriesPorMusculo />
              <UnoRMEstimado />
            </div>
            <div className="ra-fila ra-fila--principal">
              <DuracionYEsfuerzo />
              <LoQueCambio />
            </div>

            <section className="ra-pieza ra-pieza--entera ra-objetivo" aria-labelledby="titulo-objetivo" data-recorrido="objetivo-del-area" data-pieza="objetivo-y-evaluacion">
              <header className="ra-pieza__cabecera">
                <h3 id="titulo-objetivo" className="ra-pieza__titulo">
                  Objetivo y evaluación
                </h3>
              </header>
              <div className="ra-objetivo__columnas">
                <div className="ra-objetivo__objetivo">
                  <SegunLectura lectura={objetivo}>
                    {(vigente) =>
                      vigente ? (
                        <>
                          <p className="ra-sobretitulo">{COPY_ENTRENAMIENTO.objetivoVigente} · desde el {diaConSemana(fechaCivil(vigente.effectiveFrom, ZONA_DEL_RESUMEN), periodo.hoy)}</p>
                          <p className="ra-objetivo__grande">{vigente.objective.statement}</p>
                          <p>
                            <b>Fundamento:</b> {vigente.rationale}
                          </p>
                        </>
                      ) : (
                        <p>{COPY_ENTRENAMIENTO.sinObjetivo}</p>
                      )
                    }
                  </SegunLectura>
                  {historia?.ok && historia.datos.length > 1 ? (
                    <details>
                      <summary>Historial del objetivo ({historia.datos.length} versiones)</summary>
                      <ol className="historial">
                        {historia.datos.map((v) => (
                          <li key={v.versionId}>
                            {fecha(v.createdAt)} · {v.objective.statement} {v.isEffective ? <span className="insignia">vigente</span> : null}
                          </li>
                        ))}
                      </ol>
                    </details>
                  ) : null}
                </div>
                <div className="ra-objetivo__evaluacion" data-recorrido="evaluaciones-del-area">
                  {evaluaciones === null ? <Cargando /> : null}
                  {evaluaciones && !evaluaciones.ok ? <p className="nota">No se pudieron leer las evaluaciones: el aviso de arriba las vuelve a pedir.</p> : null}
                  {evaluaciones?.ok && evaluaciones.datos.length === 0 ? <p>{COPY_ENTRENAMIENTO.sinEvaluacion}</p> : null}
                  {evaluaciones?.ok ? (
                    <ul className="lista">
                      {evaluaciones.datos.map((e) => (
                        <li key={e.evaluationId} className="lista__item">
                          {/* La más reciente, a la vista en fichas; las anteriores, plegadas. */}
                          <details open={e.evaluationId === evaluacionMasReciente(evaluaciones.datos)}>
                            <summary className="ra-sobretitulo">Evaluación del {diaConSemana(fechaCivil(e.occurredAt, ZONA_DEL_RESUMEN), periodo.hoy)}</summary>
                            <ul className="ra-fichas">
                              {e.assessment.entries.map((d, i) => (
                                <li key={i}>
                                  {/* Un dato de evaluación puede ser texto o número: el número se muestra con coma (DL-091 punto 4). */}
                                  <b>{d.concept}</b> {typeof d.value === 'number' ? numero(d.value) : String(d.value)}
                                  {d.unit ? ` ${d.unit}` : ''} <small>{ETIQUETA_DE_FUENTE[d.source].toLowerCase()}{d.methodStatement ? ` · Método: ${d.methodStatement}` : ''}</small>
                                </li>
                              ))}
                            </ul>
                            {e.formResponseReferences.length > 0 ? <ContextoCitado citas={e.formResponseReferences} /> : null}
                            {/* DL-185 (EVF-05, EVF-D12): los formularios vinculados, en la evaluación más reciente (como «Última evaluación» en
                                Nutrición): una lectura por pantalla, no una por evaluación. */}
                            {e.evaluationId === evaluacionMasReciente(evaluaciones.datos) ? (
                              <FormulariosDeLaEvaluacion key={e.evaluationId} area="training" token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} evaluationId={e.evaluationId} />
                            ) : null}
                            {e.context ? <p className="nota">Contexto: {e.context}</p> : null}
                            {e.professionalNotes ? <p className="nota">{e.professionalNotes}</p> : null}
                          </details>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {formulario === null ? (
                    <>
                      <div className="acciones">
                        <button type="button" className="boton boton--secundario" onClick={() => setFormulario('objetivo')} disabled={!sePuedeEmitir}>
                          {objetivo?.ok && objetivo.datos ? COPY_ENTRENAMIENTO.nuevaVersionDeObjetivo : COPY_ENTRENAMIENTO.definirObjetivo}
                        </button>
                        <button type="button" className="boton boton--secundario" onClick={() => setFormulario('evaluacion')}>
                          {COPY_ENTRENAMIENTO.nuevaEvaluacion}
                        </button>
                      </div>
                      {porQueNo ? <p className="nota">{porQueNo}</p> : null}
                      <Ayuda titulo="Qué se le pide a la persona">
                        <p>{COPY_ENTRENAMIENTO.ayudaSolicitarContexto}</p>
                      </Ayuda>
                    </>
                  ) : null}
                </div>
              </div>
              {formulario === 'objetivo' && evaluaciones?.ok ? (
                <FormularioDeObjetivo
                  evaluaciones={evaluaciones.datos}
                  onEmitido={() => {
                    setFormulario(null);
                    setAviso('Nueva versión del objetivo emitida. La anterior se conserva en el historial.');
                    void leer(TODAS);
                  }}
                  onCancelar={() => setFormulario(null)}
                />
              ) : null}
              {formulario === 'evaluacion' ? (
                <FormularioDeEvaluacion
                  onRegistrada={() => {
                    setFormulario(null);
                    setAviso('Evaluación registrada.');
                    void leer(TODAS);
                  }}
                  onCancelar={() => setFormulario(null)}
                />
              ) : null}
            </section>

            <BandejaDeLaRevision area="ENTRENAMIENTO" asesoradoId={asesoradoId} onUsar={preparar} />
          </div>
        </ProveedorDeLecturasDeEntrenamiento>
      </RaizDelResumenDelArea>
    </LecturasParciales>
  );
}

const ZONA_DEL_RESUMEN = 'America/Argentina/Buenos_Aires';

/** «Lo pendiente» de Entrenamiento: suma que la versión vigente termina sin una siguiente (del plan, cuando se lee). */
function PendienteDeEntrenamiento({
  ultima,
  sinLeerLaUltima,
  vigente,
  hoy,
  pedirInformacion,
  onPreparar,
  onVerRevision,
  onAbrirPlan,
}: {
  ultima: UltimaRevisionDelRenglon | null;
  sinLeerLaUltima: boolean;
  vigente: { readonly planId: string; readonly numero: number } | null;
  hoy: string;
  pedirInformacion: string;
  onPreparar: () => void;
  onVerRevision: (reviewId: string) => void;
  onAbrirPlan: () => void;
}) {
  const marco = useResumenDelMarco();
  const borrador = marco && marco !== 'nada' && marco.training.available ? (marco.training.summary?.draftPlan ?? null) : null;
  // El plan lo pide el ciclo, que está justo debajo: acá solo se lee.
  const { plan } = useLecturasDeEntrenamiento();
  const fin = plan.leido?.tipo === 'lista' ? calendarioDelPlan(plan.leido.datos).fin : null;
  const extra = vigente && fin && fin >= hoy ? `la versión ${vigente.numero} termina el ${diaConSemana(fin, hoy)}${borrador ? '' : ' y no tiene una siguiente'}` : null;
  return (
    <LoPendiente area="ENTRENAMIENTO" hoy={hoy} ultima={ultima} extra={extra} sinLeerLaUltima={sinLeerLaUltima} pedirInformacion={pedirInformacion} onPreparar={onPreparar} onVerRevision={onVerRevision} onAbrirPlan={onAbrirPlan} />
  );
}

/** «El ciclo de Entrenamiento» con sus fases y sus cinco cifras: lleva al Plan. */
function CicloDeEntrenamiento({ lecturas, corte, hoy }: { lecturas: Lecturas; corte: string | null; hoy: string }) {
  const cuerpo = useRef<HTMLDivElement>(null);
  usePedido(['trn', 'plan', 'esfuerzo', 'tomas'], cuerpo);
  const { href } = useEntrenamiento();
  const { eje } = useResumenDelArea();
  const { plan, tomas, vigente } = useLecturasDeEntrenamiento();
  const cifras = useCifrasDeEntrenamiento(corte, lecturas.contexto !== null && lecturas.contexto !== undefined && !lecturas.contexto.ok);
  const marco = useResumenDelMarco();
  const resumen = marco && marco !== 'nada' && marco.training.available ? marco.training.summary : null;
  const { planes, historia, contexto } = lecturas;
  // Una lectura que falló no es «nada»: el ciclo se dibuja con lo que llegó y dice lo que falta (el aviso de arriba lo reintenta).
  const sinContexto = contexto !== null && contexto !== undefined && !contexto.ok;
  const fallo = (planes !== null && planes !== undefined && !planes.ok) || (historia !== null && historia !== undefined && !historia.ok);
  const datos: DatosDelCiclo | null = (() => {
    if (!planes?.ok || !historia?.ok || !(contexto?.ok || sinContexto)) return null;
    const civil = (i: string) => fechaCivil(i, ZONA_DEL_RESUMEN);
    const anterior = (f: string) => new Date(Date.parse(`${f}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
    const activadas = planes.datos.filter((p) => p.activatedAt).sort((a, b) => (a.activatedAt as string).localeCompare(b.activatedAt as string));
    const calendario = plan.leido?.tipo === 'lista' ? calendarioDelPlan(plan.leido.datos) : null;
    const ordenados = [...historia.datos].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
    const tramo = tramoDelCiclo(resumen, hoy);
    return {
      planes: activadas.map((p, i) => ({
        desde: civil(p.activatedAt as string),
        hasta: activadas[i + 1] ? anterior(civil(activadas[i + 1]!.activatedAt as string)) : null,
        texto: `Versión ${i + 1} · desde el ${diaConSemana(civil(p.activatedAt as string), hoy)}`,
      })),
      fases: calendario?.fases ?? [],
      finDelPlan: calendario?.fin ?? null,
      objetivos: ordenados.map((o, i) => ({
        desde: civil(o.effectiveFrom),
        hasta: o.effectiveUntil ? anterior(civil(o.effectiveUntil)) : ordenados[i + 1] ? anterior(civil(ordenados[i + 1]!.effectiveFrom)) : null,
        texto: `${o.objective.statement} · desde el ${diaConSemana(civil(o.effectiveFrom), hoy)}`,
      })),
      revisiones: (contexto?.ok ? contexto.datos.previousReviews : []).map((r) => ({ fecha: civil(r.recordedAt), resultado: ETIQUETA_DE_RESULTADO[r.result] })),
      acordada: tramo?.tipo === 'RELOJ' ? { fecha: tramo.acordada, texto: `Revisión acordada para el ${diaConSemana(tramo.acordada, hoy)}` } : null,
      tomas: tomas.lectura === null || tomas.lectura.tipo === 'no-disponible' ? null : tomas.lectura.tipo === 'lista' ? tomas.lectura.tomas.map((t) => ({ fecha: t.fecha, texto: t.datos.get('peso') ? `${numero(t.datos.get('peso')!.valor, 1)} kg` : 'sin peso' })) : [],
      desdeLaRevision: corte,
    };
  })();
  return (
    <Pieza titulo="El ciclo de Entrenamiento" ancla="ciclo-del-area" destino={{ href: href('plan'), texto: 'Plan' }} clase="ra-pieza--entera" cuerpo={cuerpo} numeros={datos ? numerosDelCiclo(datos, 'Entrenamiento') : null}>
      {sinContexto || fallo ? <p className="nota">No se pudo leer. {sinContexto ? 'Faltan las revisiones del ciclo' : 'Faltan las versiones del plan o del objetivo'}: el aviso de arriba lo vuelve a pedir.</p> : null}
      {datos ? (
        <CicloDelArea datos={datos} eje={eje} hoy={hoy} lectura={`El ciclo de Entrenamiento: ${datos.planes.length} ${datos.planes.length === 1 ? 'versión' : 'versiones'} del plan${vigente ? '' : ' (sin versión vigente)'}, ${datos.revisiones.length} ${datos.revisiones.length === 1 ? 'revisión' : 'revisiones'}${datos.acordada ? ` y la próxima acordada para el ${diaConSemana(datos.acordada.fecha, hoy)}` : ''}. La tabla de los números está debajo.`} />
      ) : fallo ? null : (
        <PiezaCargando que="el ciclo de Entrenamiento" forma="tarjeta" />
      )}
      {cifras ? <CincoCifras cifras={cifras} /> : <PiezaCargando que="las cifras del período" forma="tarjeta" />}
    </Pieza>
  );
}

/**
 * Lo citado en una evaluación (DL-102): declarado por la persona, con fecha, y el aviso si lo actualizó después. Desde DL-179
 * también lo usa la evaluación de Nutrición, que cita igual.
 */
export function ContextoCitado({ citas }: { citas: readonly RespuestaCitada[] }) {
  return (
    <div>
      <p className="lista__titulo">{COPY_ENTRENAMIENTO.contextoCitado}</p>
      <dl className="datos datos--alineados">
        {citas.map((c) => (
          <div key={`${c.formResponseId}#${c.fieldCode}`}>
            <dt>{c.label}</dt>
            <dd>
              {valorDeclarado(c.value, c.unit)}{' '}
              <span className="nota">
                · {COPY_FORMULARIOS.declaradoPorLaPersona} el {fecha(c.answeredAt)}
              </span>
              {c.laterVersionExists ? <p className="nota">{COPY_ENTRENAMIENTO.actualizadaDespues}</p> : null}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

type Fuente = 'REPORTED' | 'OBSERVED' | 'CALCULATED';
interface Dato {
  concepto: string;
  valor: string;
  unidad: string;
  fuente: Fuente;
  metodo: string;
}
const datoVacio = (): Dato => ({ concepto: '', valor: '', unidad: '', fuente: 'REPORTED', metodo: '' });
const ahoraLocal = (): string => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

/** Evaluación: datos previos con su fuente (B10-06 §3). Un dato calculado declara su método: BE no calcula. */
/**
 * DL-146: dentro de «Empezar el plan», el paso ya se llama «Evaluación inicial» (`conTitulo={false}`). Los conceptos
 * frecuentes llenan el primer dato vacío; el contexto declarado sin respuestas ocupa una línea; el contexto y las notas,
 * opcionales, van plegados.
 */
export function FormularioDeEvaluacion({ onRegistrada, onCancelar, conTitulo = true }: { onRegistrada: () => void; onCancelar: () => void; conTitulo?: boolean }) {
  const { token, asesoradoId, sesionPerdida, accesoRetirado } = useEntrenamiento();
  const nombre = usePersonaDelArea() ?? EI.persona;
  const intento = useClaveDeIntento();
  const [datos, setDatos] = useState<Dato[]>([datoVacio()]);
  const [notas, setNotas] = useState('');
  const [contexto, setContexto] = useState('');
  // RP-11 (DL-189): `null` es la fecha automática, la del registro; con «cambiar», lo escrito en el campo.
  const [ocurrencia, setOcurrencia] = useState<string | null>(null);
  const momentoDelIntento = useRef<string | null>(null);
  const [errores, setErrores] = useState<{ id: string; texto: string }[]>([]);
  const [envios, setEnvios] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);
  // Contexto declarado (DL-102; auditoría del #102): páginas de FRM-04, versión vista por respuesta y tope de 20 citas.
  const [citables, setCitables] = useState<readonly Citable[]>([]);
  const [siguiente, setSiguiente] = useState<string | null>(null);
  const [paginas, setPaginas] = useState(0);
  const [cargaDeContexto, setCargaDeContexto] = useState<'cargando' | 'listo' | 'error'>('cargando');
  const [citadas, setCitadas] = useState<readonly string[]>([]);
  const [topeAvisado, setTopeAvisado] = useState(false);
  const [conflicto, setConflicto] = useState(false);
  const [cambiadas, setCambiadas] = useState<readonly string[]>([]);
  // DL-185 (EVF-04): los formularios que se vinculan al registrar, con la versión que se vio.
  const [vinculos, setVinculos] = useState<VinculosElegidos>([]);
  const plantillas = useRef(new Map());
  const cambiar = (i: number, cambio: Partial<Dato>) => setDatos((ds) => ds.map((d, j) => (j === i ? { ...d, ...cambio } : d)));
  function elegirConcepto(c: ConceptoFrecuente) {
    const i = lugarDelConcepto(datos);
    setDatos((ds) => (i < ds.length ? ds.map((d, j) => (j === i ? { ...d, concepto: c.concepto, unidad: c.unidad } : d)) : [...ds, { ...datoVacio(), concepto: c.concepto, unidad: c.unidad }]));
    window.setTimeout(() => document.getElementById(`trn-dato-${i}-valor`)?.focus(), 0);
  }
  const fuente = useMemo<FuenteDeContexto>(
    () => ({
      listar: (cursor) => api.listarSolicitudesDeFormulario(token, asesoradoId, { status: 'RESPONDED', limit: LIMITE_DE_PAGINA, ...(cursor ? { cursor } : {}) }),
      // DL-164 D-5: FRM-ENTRENAMIENTO v2 usa tipos nuevos y FRM-05/FRM-02 no la sirven; FRI-03 y FRI-01 sirven cualquier versión.
      vista: (formRequestId) => api.consultarVistaDeSolicitud(token, formRequestId),
      definicion: (templateId, templateVersionId) => api.consultarDefinicionDePlantilla(token, templateId, templateVersionId),
    }),
    [token, asesoradoId],
  );

  const cargarContexto = useCallback(async () => {
    setCargaDeContexto('cargando');
    const r = await cargarPaginasDeCitables(fuente, plantillas.current, { minimo: 1 });
    if (sesionPerdida(r)) return;
    if (!r.ok) return setCargaDeContexto('error');
    setCitables(r.datos.citables);
    setSiguiente(r.datos.siguiente);
    setPaginas(r.datos.paginas);
    setCargaDeContexto('listo');
  }, [fuente, sesionPerdida]);

  useEffect(() => {
    void cargarContexto();
  }, [cargarContexto]);

  /** «Cargar más»: la página siguiente se agrega; la selección se conserva. */
  async function cargarMas() {
    if (!siguiente) return;
    setCargaDeContexto('cargando');
    const r = await cargarPaginaDeCitables(fuente, siguiente, plantillas.current);
    if (sesionPerdida(r)) return;
    if (!r.ok) return setCargaDeContexto('error');
    setCitables((cs) => [...cs, ...r.datos.citables]);
    setSiguiente(r.datos.siguiente);
    setPaginas((n) => n + 1);
    setCargaDeContexto('listo');
  }

  /**
   * Después de un 409: relee desde el principio al menos las páginas que había (y más, si una elegida se corrió) y
   * desmarca, señalándolas, las elegidas que cambiaron.
   */
  async function actualizarContexto() {
    setCargaDeContexto('cargando');
    const r = await cargarPaginasDeCitables(fuente, plantillas.current, { minimo: Math.max(paginas, 1), buscadas: citadas });
    if (sesionPerdida(r)) return;
    if (!r.ok) return setCargaDeContexto('error');
    const { seleccion, cambiadas: nuevas } = reconciliarSeleccion(citadas, citables, r.datos.citables);
    setCitables(r.datos.citables);
    setSiguiente(r.datos.siguiente);
    setPaginas(r.datos.paginas);
    setCitadas(seleccion);
    setCambiadas(nuevas);
    setConflicto(false);
    setCargaDeContexto('listo');
  }

  // DL-179 (CTX-D12): «Citar» desde el panel del contexto suma las respuestas del renglón a las citadas de este formulario,
  // con la versión que se vio en el panel, todas o ninguna en el tope de 20 (`sumarCitas`). Si no estaban entre las citables
  // cargadas, se suman; si estaban con otra versión, se reemplazan en su lugar.
  const receptor = useMemo<ReceptorDeCitas>(() => {
    const elegidas = citables.filter((c) => citadas.includes(claveDe(c)));
    return {
      area: 'ENTRENAMIENTO',
      destino: 'evaluacion',
      citadas: new Set(elegidas.map(claveDeCitaVista)),
      maximo: MAXIMO_DE_CITAS,
      citar: (nuevas) => {
        const propias = nuevas.filter((c) => c.area === 'ENTRENAMIENTO');
        if (propias.length === 0) return 'otra-area';
        const r = sumarCitas<Citable>(
          elegidas,
          propias.map((c) => ({ formResponseId: c.formResponseId, fieldCode: c.fieldCode, expectedVersion: c.expectedVersion, etiqueta: c.pregunta, valor: c.respuesta, fecha: c.fuente.fecha })),
          MAXIMO_DE_CITAS,
        );
        if (r.resultado === 'tope') setTopeAvisado(true);
        if (r.resultado !== 'citada') return r.resultado;
        const porClave = new Map(r.lista.map((c) => [claveDe(c), c] as const));
        setCitables((cs) => {
          const ya = new Set(cs.map(claveDe));
          return [...cs.map((x) => porClave.get(claveDe(x)) ?? x), ...r.lista.filter((c) => !ya.has(claveDe(c)))];
        });
        setCitadas(r.lista.map(claveDe));
        setCambiadas((xs) => xs.filter((x) => !porClave.has(x)));
        return 'citada';
      },
    };
  }, [citadas, citables]);
  useReceptorDeCitas(receptor);

  function alternar(c: Citable) {
    const r = alternarSeleccion(citadas, claveDe(c));
    setCitadas(r.seleccion);
    setTopeAvisado(r.topeAlcanzado);
    if (r.seleccion.includes(claveDe(c))) setCambiadas((cs) => cs.filter((x) => x !== claveDe(c)));
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const problemas: { id: string; texto: string }[] = [];
    // Una fecha vacía, a medio escribir o posterior a ahora se avisa acá. Sin cambiarla, la del registro; el reintento de un
    // resultado incierto manda la misma, para que la clave del intento no cambie de cuerpo.
    const momento = ocurrencia === null && intento.quedoIncierto() && momentoDelIntento.current ? { ok: true as const, iso: momentoDelIntento.current } : momentoDeLaEvaluacion(ocurrencia, new Date());
    if (!momento.ok) problemas.push({ id: 'trn-evaluacion-ocurrencia', texto: momento.problema });
    datos.forEach((d, i) => {
      if (!d.concepto.trim()) problemas.push({ id: `trn-dato-${i}-concepto`, texto: `Dato ${i + 1}: falta el concepto.` });
      if (!d.valor.trim()) problemas.push({ id: `trn-dato-${i}-valor`, texto: `Dato ${i + 1}: falta el valor.` });
      if (d.fuente === 'CALCULATED' && !d.metodo.trim()) problemas.push({ id: `trn-dato-${i}-metodo`, texto: `Dato ${i + 1}: un dato calculado declara su método.` });
    });
    // Tope de citas y conflicto pendiente: se validan también acá, no solo al marcar.
    // RP-22 (DL-188): cada problema con su `id`. Con el mismo (`trn-contexto` los dos), el resumen los junta por `id` y
    // mostraba dos veces el texto del conflicto. El exceso de citas lleva al límite; el conflicto, a su aviso.
    if (excesoDeSeleccion(citadas) !== null) problemas.push({ id: 'trn-contexto-limite', texto: COPY_ENTRENAMIENTO.excesoDeCitas });
    if (conflicto) problemas.push({ id: 'trn-contexto-conflicto', texto: COPY_ENTRENAMIENTO.actualizaAntesDeRegistrar });
    setErrores(problemas);
    setEnvios((n) => n + 1);
    if (problemas.length > 0 || !momento.ok) return;
    momentoDelIntento.current = momento.iso;
    setEnviando(true);
    setFallo(null);
    const r = await api.crearEvaluacionDeEntrenamiento(
      token,
      asesoradoId,
      {
        occurredAt: momento.iso,
        assessment: {
          entries: datos.map((d) => ({
            concept: d.concepto.trim(),
            // Un valor que es un número se guarda como número, escrito con coma o con punto (DL-091 punto 4).
            value: leerNumero(d.valor) ?? d.valor.trim(),
            unit: d.unidad.trim() || null,
            source: d.fuente,
            methodStatement: d.fuente === 'CALCULATED' ? d.metodo.trim() : null,
          })),
        },
        evidenceReferences: [],
        // DL-102: referencias, en el orden en que se muestran, cada una con la versión que se vio (precondición).
        formResponseReferences: citasAEnviar(citables, citadas),
        professionalNotes: notas.trim() || null,
        context: contexto.trim() || null,
      },
      intento.actual(),
    );
    intento.registrar(r);
    setEnviando(false);
    if (sesionPerdida(r) || accesoRetirado(r)) return;
    // 409 por versión: una respuesta elegida cambió. No se registró nada; lo escrito queda y se pide actualizar y revisar.
    if (!r.ok && r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT' && r.issues.some((i) => i.code === 'FORM_RESPONSE_VERSION_CHANGED')) {
      setConflicto(true);
      return;
    }
    if (!r.ok) return setFallo(mensajeDeFallo(r));
    // DL-185 (EVF-D08): la evaluación ya quedó; si los vínculos no se guardan, la evaluación registrada lo avisa.
    setEnviando(true);
    await vincularAlRegistrar(token, 'training', r.datos.data.evaluationId, vinculos);
    setEnviando(false);
    onRegistrada();
  }

  return (
    <form className="formulario avisos-con-lugar" onSubmit={enviar} noValidate data-evaluacion-de-entrenamiento>
      {conTitulo ? <h3>{COPY_ENTRENAMIENTO.nuevaEvaluacion}</h3> : null}
      <ResumenDeErrores titulo="Revisá estos datos:" errores={errores} intento={envios} />
      <FechaDeLaEvaluacion id="trn-evaluacion-ocurrencia" valor={ocurrencia} onCambiar={setOcurrencia} error={errores.find((e) => e.id === 'trn-evaluacion-ocurrencia')?.texto ?? null} />
      <fieldset className="grupo">
        <legend>Datos de la evaluación</legend>
        <p className="campo__ayuda">Cada dato indica de dónde sale: lo que informa la persona no es un diagnóstico.</p>
        <ConceptosFrecuentes conceptos={CONCEPTOS_FRECUENTES_DE_ENTRENAMIENTO} usados={datos.map((d) => d.concepto)} etiqueta={COPY_DE_LA_EVALUACION.paraEmpezar} onElegir={elegirConcepto} />
        {datos.map((d, i) => (
          <div key={i} className="fila-de-dato">
            <Campo id={`trn-dato-${i}-concepto`} etiqueta="Concepto" value={d.concepto} onChange={(e) => cambiar(i, { concepto: e.target.value })} maxLength={120} />
            <Campo id={`trn-dato-${i}-valor`} etiqueta="Valor" value={d.valor} onChange={(e) => cambiar(i, { valor: e.target.value })} maxLength={500} />
            <Campo id={`trn-dato-${i}-unidad`} etiqueta="Unidad (opcional)" value={d.unidad} onChange={(e) => cambiar(i, { unidad: e.target.value })} maxLength={30} />
            <div className="campo">
              <label htmlFor={`trn-dato-${i}-fuente`}>Fuente</label>
              <select id={`trn-dato-${i}-fuente`} value={d.fuente} onChange={(e) => cambiar(i, { fuente: e.target.value as Fuente })}>
                {(Object.keys(ETIQUETA_DE_FUENTE) as Fuente[]).map((f) => (
                  <option key={f} value={f}>
                    {ETIQUETA_DE_FUENTE[f]}
                  </option>
                ))}
              </select>
            </div>
            {d.fuente === 'CALCULATED' ? <Campo id={`trn-dato-${i}-metodo`} etiqueta="Método declarado" value={d.metodo} onChange={(e) => cambiar(i, { metodo: e.target.value })} maxLength={500} /> : null}
            {datos.length > 1 ? (
              <button type="button" className="boton boton--discreto" onClick={() => setDatos((ds) => ds.filter((_, j) => j !== i))}>
                Quitar dato {i + 1}
              </button>
            ) : null}
          </div>
        ))}
        <button type="button" className="boton boton--secundario" onClick={() => setDatos((ds) => [...ds, datoVacio()])}>
          Agregar dato
        </button>
      </fieldset>
      <ElegirFormularios area="training" token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} onCambio={setVinculos} />
      <fieldset className="grupo" id="trn-contexto">
        <legend>{COPY_ENTRENAMIENTO.contextoDeclarado}</legend>
        {/* Sin respuestas que citar, el bloque es una línea: lo que se explica sirve cuando hay algo para marcar. */}
        {cargaDeContexto === 'listo' && citables.length === 0 && !siguiente ? null : (
          <>
            <p className="campo__ayuda">{COPY_ENTRENAMIENTO.ayudaContextoDeclarado}</p>
            <p className="campo__ayuda" id="trn-contexto-limite">
              {COPY_ENTRENAMIENTO.limiteDeCitas} Marcaste {citadas.length} de {MAXIMO_DE_CITAS}.
            </p>
          </>
        )}
        {conflicto ? (
          <div id="trn-contexto-conflicto" tabIndex={-1}>
            <Aviso tipo="error" enfocar>
              <p>{COPY_ENTRENAMIENTO.contextoCambio}</p>
              <button type="button" className="boton boton--secundario" onClick={() => void actualizarContexto()}>
                {COPY_ENTRENAMIENTO.actualizarContexto}
              </button>
            </Aviso>
          </div>
        ) : null}
        {!conflicto && cambiadas.length > 0 ? (
          <Aviso tipo="info" enfocar>
            <p>{COPY_ENTRENAMIENTO.revisarCambiadas}</p>
            {cambiadas.some((k) => !citables.some((c) => claveDe(c) === k)) ? <p>{COPY_ENTRENAMIENTO.respuestaYaNoDisponible}</p> : null}
          </Aviso>
        ) : null}
        {topeAvisado || citadas.length >= MAXIMO_DE_CITAS ? <p className="nota" id="trn-contexto-tope">{COPY_ENTRENAMIENTO.topeDeCitasAlcanzado}</p> : null}
        {citables.map((c) => {
          const clave = claveDe(c);
          const id = `trn-cita-${c.formResponseId}-${c.fieldCode}`;
          const marcada = citadas.includes(clave);
          return (
            <div key={clave} className="campo-de-plantilla">
              <input type="checkbox" id={id} checked={marcada} disabled={!marcada && citadas.length >= MAXIMO_DE_CITAS} onChange={() => alternar(c)} aria-describedby="trn-contexto-limite" />
              <label htmlFor={id}>
                {c.etiqueta}: {c.valor}{' '}
                <span className="nota">
                  · {COPY_FORMULARIOS.declaradoPorLaPersona} el {fecha(c.fecha)}
                </span>
              </label>
              {cambiadas.includes(clave) ? (
                <p className="nota" data-cambiada="si">
                  {COPY_ENTRENAMIENTO.respuestaCambiada}
                </p>
              ) : null}
            </div>
          );
        })}
        {cargaDeContexto === 'cargando' ? <p className="nota">Cargando…</p> : null}
        {cargaDeContexto === 'error' ? (
          // Reintenta lo que falló: la primera página si no se cargó ninguna; si no, la página pendiente (aunque las
          // cargadas no hayan traído respuestas de entrenamiento).
          <button type="button" className="boton boton--discreto" onClick={() => void (paginas === 0 ? cargarContexto() : cargarMas())}>
            No se pudo cargar el contexto declarado. Reintentar
          </button>
        ) : null}
        {cargaDeContexto === 'listo' && citables.length === 0 ? <p className="nota">{siguiente ? COPY_ENTRENAMIENTO.hayMasContexto : COPY_ENTRENAMIENTO.sinContextoParaCitar}</p> : null}
        {cargaDeContexto === 'listo' && siguiente ? (
          <button type="button" className="boton boton--secundario" onClick={() => void cargarMas()}>
            {COPY_ENTRENAMIENTO.cargarMasContexto}
          </button>
        ) : null}
      </fieldset>
      <details className="campos-opcionales" open={contexto !== '' ? true : undefined}>
        <summary>Contexto (opcional)</summary>
        <div className="campo">
          <label htmlFor="trn-evaluacion-contexto">Contexto (opcional)</label>
          <p className="campo__ayuda">En qué situación se hizo la evaluación: consulta inicial, cambio de bloque, vuelta de una lesión.</p>
          <textarea id="trn-evaluacion-contexto" rows={2} value={contexto} onChange={(e) => setContexto(e.target.value)} maxLength={1000} />
        </div>
      </details>
      {/* RP-13: un espacio amplio y privado del profesional; ninguna lectura de la persona lo devuelve (TEST-EVI-010). */}
      <div className="campo evaluacion-inicial__anotaciones">
        <label htmlFor="trn-evaluacion-notas">{EI.anotaciones}</label>
        <p id="trn-evaluacion-notas-ayuda" className="campo__ayuda">
          {EI.ayudaDeLasAnotaciones(nombre)}
        </p>
        <textarea id="trn-evaluacion-notas" rows={6} aria-describedby="trn-evaluacion-notas-ayuda" value={notas} onChange={(e) => setNotas(e.target.value)} maxLength={4000} data-anotaciones />
      </div>
      {fallo ? (
        <Aviso tipo="error" enfocar>
          <p>{fallo}</p>
        </Aviso>
      ) : null}
      <div className="acciones">
        <button type="submit" className="boton boton--primario" disabled={enviando || conflicto} aria-busy={enviando}>
          {enviando ? 'Registrando…' : 'Registrar evaluación'}
        </button>
        <button type="button" className="boton boton--secundario" onClick={onCancelar} disabled={enviando}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

/** Objetivo: un enunciado con fundamento, fundado en una evaluación. El 09 no fija su contenido (09v10:228). */
export function FormularioDeObjetivo({ evaluaciones, onEmitido, onCancelar }: { evaluaciones: readonly EvaluacionDeEntrenamiento[]; onEmitido: () => void; onCancelar: () => void }) {
  const { token, asesoradoId, sesionPerdida, accesoRetirado } = useEntrenamiento();
  const intento = useClaveDeIntento();
  const [evaluacion, setEvaluacion] = useState(evaluacionMasReciente(evaluaciones));
  // En el primer plan, el formulario se abre apenas se registra la evaluación, antes de que la lista vuelva a leerse.
  useEffect(() => {
    if (evaluaciones.length > 0) setEvaluacion((e) => e || evaluacionMasReciente(evaluaciones));
  }, [evaluaciones]);
  const [enunciado, setEnunciado] = useState('');
  const [fundamento, setFundamento] = useState('');
  // DL-179 (CTX-D12): «Citar» desde el panel suma un renglón con la cita y su fuente al fundamento (el objetivo no tiene
  // citas en su contrato: CTX-P07).
  // El receptor se anota una vez y lee el fundamento al citar: anotarlo de nuevo con cada letra encadenaba
  // actualizaciones del proveedor y, tipeando sin pausa, React cortaba con el error #185 (recorrido del simulacro, 1/12).
  const fundamentoActual = useRef(fundamento);
  fundamentoActual.current = fundamento;
  const receptorDelObjetivo = useMemo<ReceptorDeCitas>(
    () => ({
      area: 'ENTRENAMIENTO',
      destino: 'objetivo',
      citadas: new Set<string>(),
      maximo: null,
      // Nunca lo de salud: el objetivo viaja con el plan que la persona comparte (API-RES-06).
      citar: (citas) => {
        const r = fundamentoConCitas(fundamentoActual.current, citas, (iso) => dia(iso));
        if (r.resultado === 'citada') {
          fundamentoActual.current = r.texto;
          setFundamento(r.texto);
        }
        return r.resultado;
      },
    }),
    [],
  );
  useReceptorDeCitas(receptorDelObjetivo);
  const [desde, setDesde] = useState(ahoraLocal());
  const [errores, setErrores] = useState<{ id: string; texto: string }[]>([]);
  const [envios, setEnvios] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const problemas: { id: string; texto: string }[] = [];
    if (!enunciado.trim()) problemas.push({ id: 'trn-objetivo-enunciado', texto: 'Falta el objetivo.' });
    if (!fundamento.trim()) problemas.push({ id: 'trn-objetivo-fundamento', texto: 'Falta el fundamento.' });
    if (!desde || Number.isNaN(new Date(desde).getTime())) problemas.push({ id: 'trn-objetivo-desde', texto: 'Falta desde cuándo rige el objetivo.' });
    setErrores(problemas);
    setEnvios((n) => n + 1);
    if (problemas.length > 0) return;
    setEnviando(true);
    setFallo(null);
    const r = await api.crearObjetivoDeEntrenamiento(
      token,
      asesoradoId,
      { evaluationId: evaluacion, effectiveFrom: new Date(desde).toISOString(), effectiveUntil: null, objective: { statement: enunciado.trim() }, rationale: fundamento.trim() },
      intento.actual(),
    );
    intento.registrar(r);
    setEnviando(false);
    if (sesionPerdida(r) || accesoRetirado(r)) return;
    if (!r.ok) return setFallo(mensajeDeFallo(r));
    onEmitido();
  }

  return (
    <form className="formulario avisos-con-lugar" onSubmit={enviar} noValidate data-objetivo-de-entrenamiento>
      <h3>{COPY_ENTRENAMIENTO.nuevaVersionDeObjetivo}</h3>
      <ResumenDeErrores titulo="Para emitir el objetivo falta:" errores={errores} intento={envios} />
      <div className="campo">
        <label htmlFor="trn-objetivo-evaluacion">Evaluación de referencia</label>
        <select id="trn-objetivo-evaluacion" value={evaluacion} onChange={(e) => setEvaluacion(e.target.value)}>
          {evaluaciones.map((ev) => (
            <option key={ev.evaluationId} value={ev.evaluationId}>
              Evaluación del {fecha(ev.occurredAt)}
            </option>
          ))}
        </select>
      </div>
      <div className="campo">
        <label htmlFor="trn-objetivo-enunciado">Objetivo</label>
        <textarea id="trn-objetivo-enunciado" rows={2} value={enunciado} onChange={(e) => setEnunciado(e.target.value)} maxLength={2000} />
      </div>
      <div className="campo">
        <label htmlFor="trn-objetivo-fundamento">Fundamento</label>
        <textarea id="trn-objetivo-fundamento" rows={3} value={fundamento} onChange={(e) => setFundamento(e.target.value)} maxLength={4000} />
      </div>
      <Campo id="trn-objetivo-desde" etiqueta="Vigente desde" type="datetime-local" value={desde} onChange={(e) => setDesde(e.target.value)} />
      <p className="nota">La versión anterior no se edita: queda en el historial.</p>
      {fallo ? (
        <Aviso tipo="error" enfocar>
          <p>{fallo}</p>
        </Aviso>
      ) : null}
      <div className="acciones">
        <button type="submit" className="boton boton--primario" disabled={enviando} aria-busy={enviando}>
          {enviando ? 'Emitiendo…' : 'Emitir nueva versión'}
        </button>
        <button type="button" className="boton boton--secundario" onClick={onCancelar} disabled={enviando}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
