'use client';

/**
 * NUT-01 Resumen (B05:157-210): el estado operativo sin abrir todas las fuentes. Sin «score de adherencia», semáforo
 * clínico ni «paciente en riesgo» (B05:171-177). Los valores del objetivo se muestran como «declarados por el
 * profesional», nunca como «BE recomienda» (B05:195-210).
 *
 * Desde el 2026-12-03 (la maqueta del Resumen de cada área, aprobada por Elián: «Está aprobada. Veamos cómo se pasa a la
 * realidad»), es un tablero del área a fondo, con el período de la ficha (12 semanas y la actual): lo pendiente en un
 * renglón; el ciclo (plan, objetivo, revisiones y tomas) con cinco cifras; las calorías y un macro por día; las comidas
 * del plan día por día; a qué hora come; lo que más registra; las proteínas por comida (DL-221); el peso de la balanza y
 * de las tomas; el objetivo y la evaluación; y la bandeja «Para la revisión» (DL-220 y DL-221). Las piezas viven en
 * `resumen-del-area/`; cada una lee al entrar en pantalla.
 *
 * Bloque 5 del encargo de consolidación (2026-10-19): las cuatro lecturas de siempre tienen cada una su estado. Si falla
 * una, el resto sigue a la vista, el aviso de arriba dice qué falta y vuelve a pedir solo eso, y cada dato que dependía de
 * lo que falta dice «No se pudo leer», nunca «no hay» (`lecturas-parciales.tsx`).
 *
 * PF-02 (WP-FORMULARIOS-RONDA-2, FR-02): «Pedir información» está en el renglón de lo pendiente. Abre el pedido con
 * «Cómo comés hoy» elegido y su «para qué» sugerido, y al enviarlo se vuelve acá, con «Solicitud enviada.».
 */
import { cantidad, COPY_NUTRICION, ETIQUETA_DE_FUENTE, ETIQUETA_DE_RESULTADO, fechaCivil, numero, type ContextoDeRevisionResponse, type EvaluacionNutricional, type VersionDeObjetivo, type VersionDePlan } from '@be/domain';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Ayuda, AvisoFlotante } from '../../../../components/ayuda';
import { api } from '../../../../lib/api';
import { tomarAvisoPara } from '../../../../lib/aviso-al-llegar';
import { dia, diaYMesCivil } from '../../../../lib/formato';
import { tramoDelCiclo } from '../../../../lib/reloj';
import { pedidoDesde } from '../forms/formulario-de-inicio';
import { datosDe, fallo, LecturasParciales, SegunLectura, type Lectura } from '../lecturas-parciales';
import { useNutricion } from './nutricion';
import { numerosDeVersion } from './plan';
import { FormularioDeEvaluacion, FormularioDeObjetivo } from './formularios';
import { ReferenciaDelObjetivo } from './referencia-del-objetivo';
import { UltimaTomaEnElResumen } from '../anthropometry/ultima-toma-en-resumen';
import { ContextoCitado } from '../training/resumen';
import { EjemploDelResumenDelArea } from '../ejemplos-de-la-ficha';
import { RecordatorioPorWhatsApp } from '../recordatorio-por-whatsapp';
import { useResumenDelMarco } from '../marco-del-area';
import { useListoParaElRecorrido } from '../../../../components/recorrido-guiado';
import { repartoDelObjetivo } from './macros-del-objetivo';
import { useNombres } from '../../../../lib/nombres-ocultos';
import { FormulariosDeLaEvaluacion } from '../evaluacion/formularios-de-la-evaluacion';
import { CorreccionesDespuesDeLaEvaluacion } from '../evaluacion/evaluacion-inicial';
import { CincoCifras, diaConSemana, Pieza, PiezaCargando, PiezaConFalla, usePedidas, usePedido, useResumenDelArea } from '../resumen-del-area/base';
import { CicloDelArea, numerosDelCiclo, type DatosDelCiclo } from '../resumen-del-area/ciclo';
import { BandejaDeLaRevision, RaizDelResumenDelArea, usePeriodoDelResumen } from '../resumen-del-area/marco-del-resumen';
import { LoPendiente } from '../resumen-del-area/pendiente';
import {
  AQueHoraCome,
  CaloriasYMacrosPorDia,
  ComidasDelPlanDiaPorDia,
  ElPeso,
  LoQueMasRegistra,
  ProteinasPorComida,
  ProveedorDeLecturasDeNutricion,
  ultimaRevisionDelContexto,
  useCifrasDeNutricion,
  useDiasDeEntrenamiento,
  useLecturasDeNutricion,
  useUltimoPeso,
} from '../resumen-del-area/nutricion';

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
const ZONA = 'America/Argentina/Buenos_Aires';

/**
 * `alQuedarListo` (la presentación de la primera vez, Dirección 1/12): avisa una vez que el Resumen leyó lo suyo y los
 * pendientes del marco, para que su recorrido guiado encuentre las anclas.
 */
export function VistaDeResumen({ alQuedarListo }: { alQuedarListo?: () => void } = {}) {
  const { token, asesoradoId, sesionPerdida, irA, ir, parametros, href } = useNutricion();
  const periodo = usePeriodoDelResumen(parametros);
  const [lecturas, setLecturas] = useState<Lecturas>({ evaluaciones: null, objetivos: null, planes: null, contexto: null });
  const delMarco = useResumenDelMarco();
  const listo = useListoParaElRecorrido(TODAS.every((c) => lecturas[c] !== null), delMarco !== null);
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
      // El contexto de revisión, del período de la ficha (hasta 13 semanas: entra en los 92 días de API-NUT-17): lo usan el
      // ciclo, las comidas del plan, la hora de las comidas y lo que más registra, sin pedir nada más.
      const [ev, ob, pl, cx] = await Promise.all([
        pedido('evaluaciones') ? api.listarEvaluaciones(token, asesoradoId) : null,
        pedido('objetivos') ? api.listarObjetivos(token, asesoradoId) : null,
        pedido('planes') ? api.listarPlanes(token, asesoradoId) : null,
        pedido('contexto') ? api.contextoDeRevision(token, asesoradoId, { periodStart: periodo.desde, periodEnd: periodo.hasta }) : null,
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
    [token, asesoradoId, sesionPerdida, periodo.desde, periodo.hasta],
  );

  useEffect(() => {
    void leer(TODAS);
  }, [leer]);

  const { pedidas, pedir } = usePedidas();
  const marco = delMarco === null || delMarco === 'nada' ? null : delMarco;
  const destino = href;

  return (
    <LecturasParciales lecturas={TODAS.map((c) => ({ nombre: NOMBRE[c], lectura: lecturas[c] }))} onReintentar={() => void leer(TODAS.filter((c) => fallo(lecturas[c])))}>
      <RaizDelResumenDelArea area="NUTRICION" token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} periodo={periodo} destino={destino} pedir={pedir}>
        <ProveedorDeLecturasDeNutricion pedidas={pedidas} contexto={lecturas.contexto?.ok ? lecturas.contexto.datos : null} conEntrenamiento={marco?.training.available ?? false} conAntropometria={marco?.anthropometry.available ?? false}>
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
            onVerRevision={(reviewId) => (reviewId ? ir({ vista: 'revisiones', revision: reviewId }, { agregarAlHistorial: true }) : irA('revisiones'))}
            onPreparar={() => ir({ vista: 'revisiones', preparar: '1', 'graficos-desde': periodo.desde, 'graficos-hasta': periodo.hasta }, { agregarAlHistorial: true })}
            pedirInformacion={pedidoDesde('nutricion', asesoradoId)}
            hoy={periodo.hoy}
          />
        </ProveedorDeLecturasDeNutricion>
      </RaizDelResumenDelArea>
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
  onVerRevision,
  onPreparar,
  pedirInformacion,
  hoy,
}: {
  lecturas: Lecturas;
  formulario: 'evaluacion' | 'objetivo' | null;
  aviso: string | null;
  onCerrarAviso: () => void;
  onFormulario: (f: 'evaluacion' | 'objetivo' | null) => void;
  onListo: (texto: string) => void;
  onIrAlPlan: () => void;
  /** RR-01: abre esa revisión en la lista, enfocada; sin revisión, la lista. */
  onVerRevision: (reviewId: string | null) => void;
  /** Abre la revisión nueva con el período de los gráficos (DL-220) y lo de la bandeja. */
  onPreparar: () => void;
  /** PF-02 (FR-02): la dirección del pedido, con «Cómo comés hoy» elegido y la vuelta a este Resumen. */
  pedirInformacion: string;
  hoy: string;
}) {
  const { evaluaciones, objetivos, planes, contexto } = lecturas;
  const { token, asesoradoId, sesionPerdida } = useNutricion();
  const marco = useResumenDelMarco();
  const sinAntropometria = marco !== null && (marco === 'nada' || !marco.anthropometry.available);
  const efectivo = objetivos?.ok ? (objetivos.datos.find((o) => o.isEffective) ?? null) : null;
  const ultima = ultimaRevisionDelContexto(contexto?.ok ? contexto.datos : null);

  return (
    <div className="ra-rejilla resumen-del-area" data-area="NUTRICION">
      {aviso ? (
        <AvisoFlotante onCerrar={onCerrarAviso}>
          <p>{aviso}</p>
        </AvisoFlotante>
      ) : null}

      <LoPendiente
        area="NUTRICION"
        hoy={hoy}
        ultima={ultima ? { fecha: fechaCivil(ultima.recordedAt, ZONA), resultado: ETIQUETA_DE_RESULTADO[ultima.result], aplicada: ultima.application !== null } : null}
        sinLeerLaUltima={contexto !== null && contexto !== undefined && !contexto.ok}
        pedirInformacion={pedirInformacion}
        onPreparar={onPreparar}
        onVerRevision={(id) => onVerRevision(id)}
        onAbrirPlan={onIrAlPlan}
      />
      <RecordatorioPorWhatsApp area="NUTRICION" />
      {/* DL-211: el seguimiento no empezó y las versiones se leyeron sin ninguna: recién ahí, cómo se ve con el área en marcha. */}
      {contexto?.ok && !contexto.datos.process && planes?.ok && planes.datos.length === 0 ? <EjemploDelResumenDelArea area="NUTRICION" /> : null}

      <div data-recorrido="ciclo-del-area">
        <CicloDeNutricion lecturas={lecturas} efectivo={efectivo} hoy={hoy} />
      </div>

      <div className="ra-fila ra-fila--principal" data-recorrido="graficos-del-area">
        <CaloriasYMacrosPorDia corte={ultima ? fechaCivil(ultima.recordedAt, ZONA) : null} />
        <div className="ra-columna">
          <ComidasDelPlanDiaPorDia />
          <AQueHoraCome />
        </div>
      </div>
      <div className="ra-fila ra-fila--tres">
        <LoQueMasRegistra />
        <ProteinasPorComida objetivoGramos={efectivo && efectivo.macronutrientDistribution.protein.unit === 'g/day' ? efectivo.macronutrientDistribution.protein.value : null} />
        <ElPeso />
      </div>
      {/* RR-07: sin acceso a Antropometría, la última toma según el permiso efectivo (el resumen compartido, DL-176), que el
          servidor decide en una sola lectura. Con acceso, las tomas ya están en «El peso» y en el ciclo. */}
      {sinAntropometria ? <UltimaTomaEnElResumen token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} /> : null}

      <ObjetivoYEvaluacion lecturas={lecturas} efectivo={efectivo} formulario={formulario} onFormulario={onFormulario} onListo={onListo} hoy={hoy} />

      <BandejaDeLaRevision area="NUTRICION" asesoradoId={asesoradoId} onUsar={onPreparar} />
    </div>
  );
}

/** «El ciclo de Nutrición» con sus cinco cifras: lleva a Revisiones. */
function CicloDeNutricion({ lecturas, efectivo, hoy }: { lecturas: Lecturas; efectivo: VersionDeObjetivo | null; hoy: string }) {
  const cuerpo = useRef<HTMLDivElement>(null);
  usePedido(['nut', 'tomas'], cuerpo);
  const { href } = useNutricion();
  const { tomas } = useLecturasDeNutricion();
  const marco = useResumenDelMarco();
  const resumen = marco && marco !== 'nada' && marco.nutrition.available ? marco.nutrition.summary : null;
  const { planes, objetivos, contexto } = lecturas;
  // Una lectura que falló no es «nada»: el ciclo se dibuja con lo que llegó y dice lo que falta (el aviso de arriba lo reintenta).
  const sinContexto = contexto !== null && contexto !== undefined && !contexto.ok;
  const fallo = (planes !== null && planes !== undefined && !planes.ok) || (objetivos !== null && objetivos !== undefined && !objetivos.ok);
  const { cifras, falla } = useCifrasDeNutricion(efectivo?.estimatedEnergyRequirement.value ?? null, efectivo ? diaYMesCivil(fechaCivil(efectivo.effectiveFrom, ZONA)) : null, sinContexto);
  const datos: DatosDelCiclo | null = (() => {
    if (!planes?.ok || !objetivos?.ok || !(contexto?.ok || sinContexto)) return null;
    const delContexto = contexto?.ok ? contexto.datos : null;
    const numeros = numerosDeVersion(planes.datos);
    const activadas = planes.datos.filter((p) => p.activatedAt).sort((a, b) => (a.activatedAt as string).localeCompare(b.activatedAt as string));
    const civil = (i: string) => fechaCivil(i, ZONA);
    const anterior = (f: string) => new Date(Date.parse(`${f}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
    const planesDelCiclo = activadas.map((p, i) => {
      const siguiente = activadas[i + 1];
      return { desde: civil(p.activatedAt as string), hasta: siguiente ? anterior(civil(siguiente.activatedAt as string)) : null, texto: `Versión ${numeros.get(p.planId) ?? ''} · desde el ${diaConSemana(civil(p.activatedAt as string), hoy)}` };
    });
    const ordenados = [...objetivos.datos].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
    const objetivosDelCiclo = ordenados.map((o, i) => {
      const m = o.macronutrientDistribution;
      const g = (x: { value: number; unit: string }) => (x.unit === 'g/day' ? `${numero(x.value)} g` : 'parte de las kcal');
      return {
        desde: civil(o.effectiveFrom),
        hasta: o.effectiveUntil ? anterior(civil(o.effectiveUntil)) : ordenados[i + 1] ? anterior(civil(ordenados[i + 1]!.effectiveFrom)) : null,
        texto: `${numero(o.estimatedEnergyRequirement.value)} kcal · proteínas ${g(m.protein)} · carbohidratos ${g(m.carbohydrate)} · grasas ${g(m.fat)} · desde el ${diaConSemana(civil(o.effectiveFrom), hoy)}`,
      };
    });
    const tramo = tramoDelCiclo(resumen, hoy);
    const ultima = ultimaRevisionDelContexto(delContexto);
    return {
      planes: planesDelCiclo,
      objetivos: objetivosDelCiclo,
      revisiones: (delContexto?.previousReviews ?? []).map((r) => ({ fecha: civil(r.recordedAt), resultado: ETIQUETA_DE_RESULTADO[r.result] })),
      acordada: tramo?.tipo === 'RELOJ' ? { fecha: tramo.acordada, texto: `Revisión acordada para el ${diaConSemana(tramo.acordada, hoy)}` } : null,
      tomas: tomas.lectura === null || tomas.lectura.tipo === 'no-disponible' ? null : tomas.lectura.tipo === 'lista' ? tomas.lectura.tomas.map((t) => ({ fecha: t.fecha, texto: t.datos.get('peso') ? `${numero(t.datos.get('peso')!.valor, 1)} kg` : 'sin peso' })) : [],
      desdeLaRevision: ultima ? civil(ultima.recordedAt) : null,
    };
  })();
  return (
    <Pieza titulo="El ciclo de Nutrición" ancla="ciclo-del-area" destino={{ href: href('revisiones'), texto: 'Revisiones' }} clase="ra-pieza--entera" cuerpo={cuerpo} numeros={datos ? numerosDelCiclo(datos, 'Nutrición') : null}>
      {sinContexto || fallo ? <p className="nota">No se pudo leer. {sinContexto ? 'Faltan las revisiones del ciclo' : 'Faltan las versiones del plan o del objetivo'}: el aviso de arriba lo vuelve a pedir.</p> : null}
      {datos ? <CicloDeNutricionDibujado datos={datos} hoy={hoy} /> : fallo ? null : <PiezaCargando que="el ciclo de Nutrición" forma="tarjeta" />}
      {falla ? <PiezaConFalla que="las calorías del período" motivo={falla.motivo} onReintentar={falla.recargar} /> : cifras ? <CincoCifras cifras={cifras} /> : <PiezaCargando que="las cifras del período" forma="tarjeta" />}
    </Pieza>
  );
}

function CicloDeNutricionDibujado({ datos, hoy }: { datos: DatosDelCiclo; hoy: string }) {
  const { eje } = useResumenDelArea();
  return <CicloDelArea datos={datos} eje={eje} hoy={hoy} lectura={`El ciclo de Nutrición: ${datos.planes.length} ${datos.planes.length === 1 ? 'versión' : 'versiones'} del plan, ${datos.revisiones.length} ${datos.revisiones.length === 1 ? 'revisión' : 'revisiones'}${datos.acordada ? ` y la próxima acordada para el ${diaYMesCivil(datos.acordada.fecha)}` : ''}. La tabla de los números está debajo.`} />;
}

/** «Objetivo y evaluación»: el objetivo grande con su fundamento y sus macros, y la evaluación en fichas con su fuente. */
function ObjetivoYEvaluacion({
  lecturas,
  efectivo,
  formulario,
  onFormulario,
  onListo,
  hoy,
}: {
  lecturas: Lecturas;
  efectivo: VersionDeObjetivo | null;
  formulario: 'evaluacion' | 'objetivo' | null;
  onFormulario: (f: 'evaluacion' | 'objetivo' | null) => void;
  onListo: (texto: string) => void;
  hoy: string;
}) {
  const { delProfesional } = useNombres();
  const { token, asesoradoId, sesionPerdida } = useNutricion();
  const cuerpo = useRef<HTMLDivElement>(null);
  usePedido(['tomas', 'balanza', 'sesiones'], cuerpo);
  const peso = useUltimoPeso();
  const diasDeEntrenamiento = useDiasDeEntrenamiento();
  const { evaluaciones, objetivos } = lecturas;
  // Una versión nueva del objetivo se funda en una evaluación y reemplaza a la vigente: hacen falta las dos lecturas.
  const objetivoNoSePuede = !evaluaciones?.ok || !objetivos?.ok ? 'Para una versión nueva del objetivo hay que poder leer las evaluaciones y el objetivo vigente.' : null;
  const reparto = efectivo ? repartoDelObjetivo(efectivo) : null;
  const COLOR = ['var(--vg-prot)', 'var(--vg-carb)', 'var(--vg-gras)'];
  const DIAS: Record<string, string> = { MONDAY: 'lun', TUESDAY: 'mar', WEDNESDAY: 'mié', THURSDAY: 'jue', FRIDAY: 'vie', SATURDAY: 'sáb', SUNDAY: 'dom' };
  return (
    <section className="ra-pieza ra-pieza--entera ra-objetivo" aria-labelledby="titulo-objetivo" data-recorrido="objetivo-del-area" data-pieza="objetivo-y-evaluacion">
      <header className="ra-pieza__cabecera">
        <h3 id="titulo-objetivo" className="ra-pieza__titulo">
          Objetivo y evaluación
        </h3>
      </header>
      <div className="ra-objetivo__columnas" ref={cuerpo}>
        <div className="ra-objetivo__objetivo">
          {objetivos === null ? <PiezaCargando que="el objetivo" forma="tarjeta" /> : null}
          {objetivos && !objetivos.ok ? <p className="nota">No se pudo leer el objetivo: el aviso de arriba lo vuelve a pedir.</p> : null}
          {objetivos?.ok && efectivo && reparto ? (
            <>
              <p className="ra-sobretitulo">
                Objetivo vigente · versión {objetivos.datos.length - objetivos.datos.findIndex((o) => o.versionId === efectivo.versionId)}, desde el {diaConSemana(fechaCivil(efectivo.effectiveFrom, ZONA), hoy)}
              </p>
              <p className="ra-objetivo__grande">{cantidad(efectivo.estimatedEnergyRequirement.value, 'kcal')} por día</p>
              <p className="nota">{COPY_NUTRICION.objetivoDeclarado}</p>
              <div className="ra-objetivo__barra" aria-hidden="true">
                {reparto.partes.map((p, i) => (
                  <i key={p.macro} style={{ width: `${Math.max(0, p.parte * 100)}%`, background: COLOR[i] }} />
                ))}
              </div>
              <ul className="ra-objetivo__macros">
                {reparto.partes.map((p, i) => (
                  <li key={p.macro}>
                    <i className="ra-muestra" style={{ background: COLOR[i] }} aria-hidden="true" />
                    <span>
                      <b>{p.nombre}</b> {p.gramos ?? ''}
                      {p.gramos && peso ? ` · ${numero(efectivo.macronutrientDistribution[p.macro].value / peso.valor, 1)} g/kg` : ''}
                      <small>{p.porcentaje}</small>
                    </span>
                  </li>
                ))}
              </ul>
              {peso && reparto.partes.some((p) => p.gramos) ? <p className="ra-nota">Los g/kg, con el último peso del período: {numero(peso.valor, 1)} kg de la {peso.fuente === 'toma' ? 'toma' : 'balanza'} del {diaYMesCivil(peso.fecha)}.</p> : null}
              <p>
                <b>Fundamento:</b> {efectivo.rationale}
              </p>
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
        </div>
        <div className="ra-objetivo__evaluacion">
          <SegunLectura lectura={evaluaciones}>
            {(lista) =>
              lista[0] ? (
                <>
                  <p className="ra-sobretitulo">Evaluación del {diaConSemana(fechaCivil(lista[0].occurredAt, ZONA), hoy)}</p>
                  <ul className="ra-fichas">
                    {lista[0].assessment.entries.map((d, i) => (
                      <li key={i}>
                        <b>{d.concept}</b> {typeof d.value === 'number' ? numero(d.value) : String(d.value)}
                        {d.unit ? ` ${d.unit}` : ''} <small>{ETIQUETA_DE_FUENTE[d.source].toLowerCase()}</small>
                      </li>
                    ))}
                    {diasDeEntrenamiento && diasDeEntrenamiento.length > 0 ? (
                      <li>
                        <b>Entrena</b> {diasDeEntrenamiento.map((d) => DIAS[d] ?? d).join(', ')} <small>del plan de su área de Entrenamiento</small>
                      </li>
                    ) : null}
                  </ul>
                  {/* DL-179: lo que cita la última evaluación, como en Entrenamiento. */}
                  {lista[0].formResponseReferences.length > 0 ? <ContextoCitado citas={lista[0].formResponseReferences} /> : null}
                  {/* DL-185 (EVF-05): los formularios vinculados a la última evaluación. */}
                  {/* DL-189 (RP-16): al pie, lo que la persona corrigió al confirmar, después de esta evaluación. */}
                  <FormulariosDeLaEvaluacion key={lista[0].evaluationId} area="nutrition" token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} evaluationId={lista[0].evaluationId} pie={<CorreccionesDespuesDeLaEvaluacion area="nutrition" token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} evaluacion={lista[0]} />} />
                </>
              ) : (
                <p>Sin evaluaciones registradas.</p>
              )
            }
          </SegunLectura>
          {formulario === null ? (
            <>
              <div className="acciones">
                <button type="button" className="boton boton--secundario" onClick={() => onFormulario('objetivo')} disabled={!!objetivoNoSePuede} aria-describedby={objetivoNoSePuede ? 'objetivo-no-se-puede' : undefined}>
                  {efectivo ? COPY_NUTRICION.nuevaVersionDeObjetivo : COPY_NUTRICION.definirObjetivo}
                </button>
                <button type="button" className="boton boton--secundario" onClick={() => onFormulario('evaluacion')}>
                  {COPY_NUTRICION.nuevaEvaluacion}
                </button>
              </div>
              {objetivoNoSePuede && evaluaciones !== null && objetivos !== null ? (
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
      </div>
      {formulario === 'evaluacion' ? <FormularioDeEvaluacion onRegistrada={() => onListo(COPY_NUTRICION.evaluacionRegistrada)} onCancelar={() => onFormulario(null)} /> : null}
      {formulario === 'objetivo' && evaluaciones?.ok ? <FormularioDeObjetivo evaluaciones={evaluaciones.datos} onEmitido={() => onListo('Nueva versión de objetivo guardada.')} onCancelar={() => onFormulario(null)} /> : null}
    </section>
  );
}
