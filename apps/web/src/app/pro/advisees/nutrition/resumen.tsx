'use client';

/**
 * NUT-01 Resumen (B05:157-210): el estado operativo sin abrir todas las fuentes. Objetivo efectivo, plan activo,
 * última evaluación, estado del seguimiento y revisión pendiente. Sin «score de adherencia», semáforo clínico ni
 * «paciente en riesgo» (B05:171-177). Los valores del objetivo se muestran como «declarados por el profesional», nunca
 * como «BE recomienda» (B05:195-210).
 *
 * Bloque 5 del encargo de consolidación (2026-10-19): las cuatro lecturas tienen cada una su estado. Si falla una, el
 * resto sigue a la vista, el aviso de arriba dice qué falta y vuelve a pedir solo eso, y cada dato que dependía de lo
 * que falta dice «No se pudo leer», nunca «no hay» (`lecturas-parciales.tsx`).
 *
 * PF-02 (WP-FORMULARIOS-RONDA-2, FR-02): «Pedir información» está acá, como en el Resumen de Entrenamiento. Abre el
 * pedido con «Cómo comés hoy» elegido y su «para qué» sugerido, que se pueden cambiar, y al enviarlo se vuelve acá, con
 * «Solicitud enviada.».
 *
 * «Qué cambió esta semana» (auditoría de profundidad, el tablero de Nutrición; `tablero-de-nutricion.tsx`): el contexto
 * se lee de 14 días en lugar de 7 (la misma lectura) y el peso sale de «Última toma» (la misma lectura); suma una sola, la
 * de lo registrado y lo indicado por día (API-PRJ-01), que la API contesta por métrica.
 */
import { COPY_PRIMER_PLAN, cantidad, COPY_NUTRICION, type ContextoDeRevisionResponse, type CuerpoDelContextoResponse, type EvaluacionNutricional, type VersionDeObjetivo, type VersionDePlan } from '@be/domain';
import { Enlace } from '../../../../components/enlace';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Ayuda, AvisoFlotante } from '../../../../components/ayuda';
import { Cargando } from '../../../../components/estados';
import { api } from '../../../../lib/api';
import { tomarAvisoPara } from '../../../../lib/aviso-al-llegar';
import { dia, fecha } from '../../../../lib/formato';
import { pedidoDesde } from '../forms/formulario-de-inicio';
import { datosDe, fallo, LecturasParciales, SegunLectura, type Lectura } from '../lecturas-parciales';
import { useNutricion } from './nutricion';
import { numerosDeVersion } from './plan';
import { FormularioDeEvaluacion, FormularioDeObjetivo } from './formularios';
import { ReferenciaDelObjetivo } from './referencia-del-objetivo';
import { ContextoCitado } from '../training/resumen';
import { UltimaRevision } from '../ultima-revision';
import { PendientesDelArea, type AccionesDeLosPendientes } from '../pendientes-del-area';
import { useResumenDelMarco } from '../marco-del-area';
import { useListoParaElRecorrido } from '../../../../components/recorrido-guiado';
import { RegistrosDeLaSemana } from './registros-de-la-semana';
import { LaSemanaEnElResumen } from './la-semana-en-el-resumen';
import { AlLeerLaUltimaToma, UltimaTomaEnElResumen } from '../anthropometry/ultima-toma-en-resumen';
import { LoRegistradoFrenteAlObjetivo } from './lo-registrado-frente-al-objetivo';
import { textoDelMacro } from '../seguimiento/tira-del-objetivo';
import { KcalDelObjetivo } from './suma-de-los-rangos';
import { gramosDelObjetivo, macrosEnProporcion } from './planificacion';
import { useNombres } from '../../../../lib/nombres-ocultos';
import { FormulariosDeLaEvaluacion } from '../evaluacion/formularios-de-la-evaluacion';
import { CorreccionesDespuesDeLaEvaluacion } from '../evaluacion/evaluacion-inicial';
import { hoyEn } from '../seguimiento/estado';
import { semanasDelTablero, type SemanasDelTablero } from './que-cambio-esta-semana';
import { QueCambioEstaSemana } from './tablero-de-nutricion';

interface Lecturas {
  readonly evaluaciones: Lectura<EvaluacionNutricional[]>;
  readonly objetivos: Lectura<VersionDeObjetivo[]>;
  readonly planes: Lectura<Omit<VersionDePlan, 'dayTypes'>[]>;
  readonly contexto: Lectura<ContextoDeRevisionResponse['data']>;
}
type Clave = keyof Lecturas;
const TODAS: readonly Clave[] = ['evaluaciones', 'objetivos', 'planes', 'contexto'];
const NOMBRE: Readonly<Record<Clave, string>> = {
  evaluaciones: 'las evaluaciones',
  objetivos: 'los objetivos',
  planes: 'las versiones del plan',
  contexto: 'el estado del seguimiento',
};

/**
 * `alQuedarListo` (la presentación de la primera vez, Dirección 1/12): avisa una vez que el Resumen leyó lo suyo, los
 * pendientes del marco y la última toma, para que su recorrido guiado encuentre las anclas.
 */
export function VistaDeResumen({ alQuedarListo }: { alQuedarListo?: () => void } = {}) {
  const { token, asesoradoId, sesionPerdida, irA, ir } = useNutricion();
  const [lecturas, setLecturas] = useState<Lecturas>({ evaluaciones: null, objetivos: null, planes: null, contexto: null });
  const delMarco = useResumenDelMarco();
  const [tomaLeida, setTomaLeida] = useState(false);
  // Lo que leyó «Última toma»: de ahí sale el peso de los g/kg de «Qué cambió esta semana», sin otra lectura.
  const [cuerpo, setCuerpo] = useState<CuerpoDelContextoResponse['data'] | null>(null);
  const alLeerLaToma = useCallback((datos: CuerpoDelContextoResponse['data'] | null) => {
    setTomaLeida(true);
    setCuerpo(datos);
  }, []);
  // Las dos semanas de «Qué cambió esta semana»: el contexto se lee de sus 14 días (antes, de 7), en la misma lectura.
  const semanas = useMemo(() => semanasDelTablero(hoyEn()), []);
  const listo = useListoParaElRecorrido(TODAS.every((c) => lecturas[c] !== null), delMarco !== null && tomaLeida);
  useEffect(() => {
    if (listo) alQuedarListo?.();
  }, [listo, alQuedarListo]);
  const [formulario, setFormulario] = useState<'evaluacion' | 'objetivo' | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  // Una respuesta que llega después de un pedido más nuevo de la misma lectura no lo pisa.
  const turnos = useRef<Record<Clave, number>>({ evaluaciones: 0, objetivos: 0, planes: 0, contexto: 0 });
  // Lo que alguien dejó dicho para esta página antes de volver a ella: «Solicitud enviada.», cuando el pedido de
  // información salió de acá (FR-02). Se toma una vez.
  useEffect(() => {
    const alLlegar = tomarAvisoPara('/pro/advisees/nutrition');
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
        objetivos: pedido('objetivos') ? null : l.objetivos,
        planes: pedido('planes') ? null : l.planes,
        contexto: pedido('contexto') ? null : l.contexto,
      }));
      const [ev, ob, pl, cx] = await Promise.all([
        pedido('evaluaciones') ? api.listarEvaluaciones(token, asesoradoId) : null,
        pedido('objetivos') ? api.listarObjetivos(token, asesoradoId) : null,
        pedido('planes') ? api.listarPlanes(token, asesoradoId) : null,
        pedido('contexto') ? api.contextoDeRevision(token, asesoradoId, { periodStart: semanas.anterior.desde, periodEnd: semanas.hoy }) : null,
      ]);
      for (const x of [ev, ob, pl, cx]) if (x && sesionPerdida(x)) return;
      const vigente = (c: Clave) => turno[c] === turnos.current[c];
      setLecturas((l) => ({
        evaluaciones: ev && vigente('evaluaciones') ? datosDe(ev) : l.evaluaciones,
        objetivos: ob && vigente('objetivos') ? datosDe(ob) : l.objetivos,
        planes: pl && vigente('planes') ? datosDe(pl) : l.planes,
        contexto: cx && vigente('contexto') ? datosDe(cx) : l.contexto,
      }));
    },
    [token, asesoradoId, sesionPerdida, semanas],
  );

  useEffect(() => {
    void leer(TODAS);
  }, [leer]);

  return (
    <LecturasParciales
      lecturas={TODAS.map((c) => ({ nombre: NOMBRE[c], lectura: lecturas[c] }))}
      onReintentar={() => void leer(TODAS.filter((c) => fallo(lecturas[c])))}
    >
      <Resumen
        lecturas={lecturas}
        formulario={formulario}
        aviso={aviso}
        onCerrarAviso={() => setAviso(null)}
        onFormulario={(f) => {
          setAviso(null);
          setFormulario(f);
        }}
        onListo={(texto) => {
          setFormulario(null);
          setAviso(texto);
          void leer(TODAS);
        }}
        onIrAlPlan={() => irA('plan')}
        onIrARevisiones={() => irA('revisiones')}
        onVerRevision={(reviewId) => (reviewId ? ir({ vista: 'revisiones', revision: reviewId }, { agregarAlHistorial: true }) : irA('revisiones'))}
        pedirInformacion={pedidoDesde('nutricion', asesoradoId)}
        alLeerLaToma={alLeerLaToma}
        semanas={semanas}
        cuerpo={cuerpo}
      />
    </LecturasParciales>
  );
}

function Resumen({
  lecturas,
  formulario,
  aviso,
  onCerrarAviso,
  onFormulario,
  onListo,
  onIrAlPlan,
  onIrARevisiones,
  onVerRevision,
  pedirInformacion,
  alLeerLaToma,
  semanas,
  cuerpo,
}: {
  lecturas: Lecturas;
  formulario: 'evaluacion' | 'objetivo' | null;
  aviso: string | null;
  onCerrarAviso: () => void;
  onFormulario: (f: 'evaluacion' | 'objetivo' | null) => void;
  onListo: (texto: string) => void;
  onIrAlPlan: () => void;
  onIrARevisiones: () => void;
  /** RR-01: abre esa revisión en la lista, enfocada; sin revisión, la lista. */
  onVerRevision: (reviewId: string | null) => void;
  /** PF-02 (FR-02): la dirección del pedido, con «Cómo comés hoy» elegido y la vuelta a este Resumen. */
  pedirInformacion: string;
  /** La última toma terminó de leerse: el recorrido del Resumen ya sabe si su paso está, y el tablero tiene el peso. */
  alLeerLaToma: (datos: CuerpoDelContextoResponse['data'] | null) => void;
  /** Las dos semanas de «Qué cambió esta semana». */
  semanas: SemanasDelTablero;
  cuerpo: CuerpoDelContextoResponse['data'] | null;
}) {
  const { delProfesional } = useNombres();
  const { token, asesoradoId, sesionPerdida, ir, irA } = useNutricion();
  // RR-04: lo que hace cada pendiente, sin salir del área.
  const acciones: AccionesDeLosPendientes = {
    verRevision: (reviewId) => onVerRevision(reviewId),
    prepararRevision: () => ir({ vista: 'revisiones', preparar: '1' }, { agregarAlHistorial: true }),
    abrirPlan: onIrAlPlan,
  };
  const { evaluaciones, objetivos, planes, contexto } = lecturas;
  const efectivo = objetivos?.ok ? (objetivos.datos.find((o) => o.isEffective) ?? null) : null;
  const borrador = planes?.ok ? (planes.datos.find((p) => p.state === 'DRAFT') ?? null) : null;
  // Una versión nueva del objetivo se funda en una evaluación y reemplaza a la vigente: hacen falta las dos lecturas.
  const objetivoNoSePuede = !evaluaciones?.ok || !objetivos?.ok ? 'Para una versión nueva del objetivo hay que poder leer las evaluaciones y el objetivo vigente.' : null;

  return (
    <div className="secciones resumen-del-area">
      {aviso ? (
        <AvisoFlotante onCerrar={onCerrarAviso}>
          <p>{aviso}</p>
        </AvisoFlotante>
      ) : null}

      <PendientesDelArea area="NUTRICION" acciones={acciones} />

      <section className="seccion seccion--media" aria-labelledby="titulo-estado" data-recorrido="estado-del-seguimiento">
        <h2 id="titulo-estado">Estado del seguimiento</h2>
        <dl className="datos datos--alineados">
          <div>
            <dt>Seguimiento nutricional</dt>
            <dd>
              <SegunLectura lectura={contexto}>
                {(c) => (c.process ? (c.process.state === 'ABIERTO' ? 'Abierto' : 'Cerrado') : 'Todavía no empezó: empieza al activar el primer plan.')}
              </SegunLectura>
            </dd>
          </div>
          <div>
            <dt>{COPY_NUTRICION.planActivo}</dt>
            <dd>
              <SegunLectura lectura={planes}>
                {(versiones) => {
                  const activo = versiones.find((p) => p.isEffective) ?? null;
                  return activo ? (
                    <>
                      Versión {numerosDeVersion(versiones).get(activo.planId)} · activada el {fecha(activo.activatedAt as string)}{' '}
                      <button type="button" className="boton boton--discreto boton--con-flecha" data-navega onClick={onIrAlPlan}>
                        Ver plan
                      </button>
                    </>
                  ) : (
                    <>
                      {COPY_NUTRICION.sinPlanActivo}{' '}
                      <button type="button" className="boton boton--discreto boton--con-flecha" data-navega onClick={onIrAlPlan}>
                        {COPY_PRIMER_PLAN.titulo}
                      </button>
                    </>
                  );
                }}
              </SegunLectura>
            </dd>
          </div>
          {borrador ? (
            <div>
              <dt>{COPY_NUTRICION.borrador}</dt>
              <dd>
                Hay un borrador en preparación. La persona no lo ve.{' '}
                <button type="button" className="boton boton--discreto boton--con-flecha" data-navega onClick={onIrAlPlan}>
                  Abrir borrador
                </button>
              </dd>
            </div>
          ) : null}
          <div>
            <dt>Última evaluación</dt>
            <dd>
              <SegunLectura lectura={evaluaciones}>
                {(lista) =>
                  lista[0] ? (
                    <>
                      {dia(lista[0].occurredAt)}
                      {/* DL-179: lo que cita la última evaluación, como en Entrenamiento. */}
                      {lista[0].formResponseReferences.length > 0 ? <ContextoCitado citas={lista[0].formResponseReferences} /> : null}
                      {/* DL-185 (EVF-05): los formularios vinculados a la última evaluación. */}
                      {/* DL-189 (RP-16): al pie, lo que la persona corrigió al confirmar, después de esta evaluación. */}
                      <FormulariosDeLaEvaluacion key={lista[0].evaluationId} area="nutrition" token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} evaluationId={lista[0].evaluationId} pie={<CorreccionesDespuesDeLaEvaluacion area="nutrition" token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} evaluacion={lista[0]} />} />
                    </>
                  ) : (
                    'Sin evaluaciones registradas.'
                  )
                }
              </SegunLectura>
            </dd>
          </div>
          <RegistrosDeLaSemana />
          <div>
            <dt>Última revisión</dt>
            <dd>
              <SegunLectura lectura={contexto}>{(c) => <UltimaRevision revision={c.previousReviews[0] ?? null} onVer={onVerRevision} />}</SegunLectura>
            </dd>
          </div>
          <div>
            <dt>{COPY_NUTRICION.revisionPendiente}</dt>
            <dd>
              <SegunLectura lectura={contexto}>
                {(c) =>
                  c.pendingReview.pending ? (
                    <>
                      Pendiente desde el {dia(`${c.pendingReview.since}T12:00:00Z`)}{' '}
                      <button type="button" className="boton boton--discreto boton--con-flecha" data-navega onClick={onIrARevisiones}>
                        Ir a Revisiones
                      </button>
                    </>
                  ) : (
                    'No hay una revisión pendiente.'
                  )
                }
              </SegunLectura>
            </dd>
          </div>
        </dl>
      </section>

      <section className="seccion seccion--media" aria-labelledby="titulo-objetivo" data-recorrido="objetivo-del-area">
        <h2 id="titulo-objetivo">Objetivo</h2>
        {objetivos === null ? <Cargando /> : null}
        {objetivos && !objetivos.ok ? <p className="nota">No se pudo leer el objetivo: el aviso de arriba lo vuelve a pedir.</p> : null}
        {objetivos?.ok && efectivo ? (
          <>
            <p className="nota">{COPY_NUTRICION.objetivoDeclarado}</p>
            <dl className="datos datos--alineados">
              <div>
                <dt>Requerimiento energético</dt>
                <dd>{cantidad(efectivo.estimatedEnergyRequirement.value, 'kcal')} por día</dd>
              </div>
              <LoRegistradoFrenteAlObjetivo />
              <div>
                <dt>Proteínas · carbohidratos · grasas</dt>
                {/* RR-02: cada macro con su unidad (uno en proporción de las kcal no son gramos), y debajo la cuenta de los
                    gramos y la parte de cada uno: la pieza del formulario del objetivo, que parte los renglones (la compacta
                    del editor se salía de la tarjeta). */}
                <dd>
                  {textoDelMacro(efectivo.macronutrientDistribution.protein)} · {textoDelMacro(efectivo.macronutrientDistribution.carbohydrate)} ·{' '}
                  {textoDelMacro(efectivo.macronutrientDistribution.fat)} por día
                  <KcalDelObjetivo kcal={efectivo.estimatedEnergyRequirement.value} gramos={gramosDelObjetivo(efectivo)} enProporcion={macrosEnProporcion(efectivo)} enLectura />
                </dd>
              </div>
              <div>
                <dt>Fundamento</dt>
                <dd>{efectivo.rationale}</dd>
              </div>
              <div>
                <dt>Vigente desde</dt>
                <dd>{dia(efectivo.effectiveFrom)}</dd>
              </div>
            </dl>
            {/* DL-186 (OBC-06): la toma de referencia y el cálculo con los que se escribió, si los hay. */}
            <ReferenciaDelObjetivo versionId={efectivo.versionId} />
            {objetivos.datos.length > 1 ? (
              <details>
                <summary>Historia del objetivo ({objetivos.datos.length} versiones)</summary>
                <ol className="historial">
                  {objetivos.datos.map((o, i) => (
                    <li key={o.versionId}>
                      <span className="historial__evento">
                        V{objetivos.datos.length - i} · {o.isEffective ? 'vigente' : 'anterior'}
                      </span>{' '}
                      {cantidad(o.estimatedEnergyRequirement.value, 'kcal')} · {dia(o.createdAt)} · {delProfesional(o.authoredBy)}
                    </li>
                  ))}
                </ol>
              </details>
            ) : null}
          </>
        ) : null}
        {objetivos?.ok && !efectivo ? <p>{COPY_NUTRICION.sinObjetivo}</p> : null}
      </section>

      {/* Lo que mira quien hace el seguimiento (auditoría de profundidad): esta semana frente a la anterior, como en
          Entrenamiento. Va a todo el ancho DESPUÉS del par Estado | Objetivo, que a 1440 van lado a lado (RR-08). */}
      <QueCambioEstaSemana contexto={contexto} semanas={semanas} cuerpo={cuerpo} onVerRegistros={() => irA('registros')} />

      {/* RR-07: la última toma, según el permiso efectivo (el servidor lo decide en una sola lectura). */}
      {/* La presentación de la primera vez: el recorrido espera a saber si «Última toma» está (`AlLeerLaUltimaToma`). */}
      <AlLeerLaUltimaToma.Provider value={alLeerLaToma}>
        <UltimaTomaEnElResumen token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} />
      </AlLeerLaUltimaToma.Provider>

      <LaSemanaEnElResumen />

      {formulario === 'evaluacion' ? (
        <section className="seccion">
          <FormularioDeEvaluacion onRegistrada={() => onListo(COPY_NUTRICION.evaluacionRegistrada)} onCancelar={() => onFormulario(null)} />
        </section>
      ) : null}
      {formulario === 'objetivo' && evaluaciones?.ok ? (
        <section className="seccion">
          <FormularioDeObjetivo evaluaciones={evaluaciones.datos} onEmitido={() => onListo('Nueva versión de objetivo guardada.')} onCancelar={() => onFormulario(null)} />
        </section>
      ) : null}
      {formulario === null ? (
        <>
          <div className="acciones">
            <button type="button" className="boton boton--primario" onClick={() => onFormulario('evaluacion')}>
              {COPY_NUTRICION.nuevaEvaluacion}
            </button>
            <button type="button" className="boton boton--secundario" onClick={() => onFormulario('objetivo')} disabled={!!objetivoNoSePuede} aria-describedby={objetivoNoSePuede ? 'objetivo-no-se-puede' : undefined}>
              {efectivo ? COPY_NUTRICION.nuevaVersionDeObjetivo : COPY_NUTRICION.definirObjetivo}
            </button>
            {/* PF-02 (FR-02): pedir información desde acá y volver acá al enviarla, como en Entrenamiento. */}
            <Enlace className="boton boton--secundario" href={pedirInformacion}>
              {COPY_NUTRICION.pedirInformacion}
            </Enlace>
          </div>
          {objetivoNoSePuede && (evaluaciones !== null && objetivos !== null) ? (
            <p id="objetivo-no-se-puede" className="nota">
              {objetivoNoSePuede}
            </p>
          ) : null}
          <Ayuda titulo="Qué se le pide a la persona">
            <p>{COPY_NUTRICION.ayudaPedirInformacion}</p>
          </Ayuda>
        </>
      ) : null}
    </div>
  );
}
