'use client';

/**
 * Las tarjetas por área de la Vista general (rediseño del 2026-12-03, aprobado por Dirección: «me gusta, son gráficos que
 * aportan»; maqueta `res-herramientas/fuente.html`). Antes (WP-ESCRITORIO-AMABLE, TB-10, TB-24, TB-50) cada tarjeta
 * contaba lo suyo en renglones; ahora lo cuenta con formas, sobre **siete filas compartidas** entre las tres tarjetas
 * (`grid-template-rows: subgrid`): cabecera, ciclo, cifras, anillo, semanas, detalle y acción quedan a la misma altura.
 *
 * - **Cabecera:** el plan vigente, lo pendiente de hoy (una revisión sin aplicar, un borrador) y la pastilla de la
 *   próxima revisión, sin color de urgencia: la fecha la fijó el profesional y BE no decide qué es urgente.
 * - **Ciclo:** de la última revisión a la próxima, con «hoy» sobre la línea, y lo nuevo desde la revisión. En
 *   Antropometría, que no tiene revisiones, las tomas numeradas sobre el mismo eje de semanas.
 * - **Cifras:** lo indicado (cuadro hueco) y lo registrado (lleno), del mismo tamaño y sin restar.
 * - **Anillo:** un reparto (macros, series por zona, el peso), con su tabla al lado y el pie que dice que no es un avance.
 * - **Semanas:** el eje común de las tres tarjetas, con la franja «desde la revisión» y la matriz de los días.
 * - **Detalle:** los macros en gramos, el 1RM (o la mejor serie) de los tres ejercicios con más sesiones o la tabla de
 *   las medidas.
 * - **Acción:** preparar la revisión (el botón principal, con los gráficos para adjuntar, DL-220) o una toma.
 *
 * Segunda pasada (pedido de Elián del 2026-12-03, probada con Carolina R.): la tarjeta se toca entera y lleva al área (el
 * título es el enlace; los controles de adentro hacen lo suyo), «Ver los números» se fue de la vista (las tablas quedan
 * para el lector de pantalla), las medidas en tabla, la toma en el cuerpo como botón-tarjeta, los rótulos de cada parte en
 * «Toma a toma», el detalle por músculo de cada grupo y la mejor serie del ejercicio sin 1RM.
 *
 * Cada gráfico tiene su lectura en texto y su tabla para el lector. Un área sin acceso no tiene tarjeta. Las cuentas salen
 * de `vista-general-de-la-ficha.ts` (dominio); las lecturas, de `lecturas-de-la-vista-general.ts`.
 */
import {
  baseDeLaMediaDeLaTarjeta,
  claveDeObservacion,
  composicionDeLosMacros,
  COPY_PRIMER_PLAN,
  COPY_VINCULO,
  cuentaDeLasSesiones,
  diaDeLaSemanaCivil,
  diasConRegistrosDesde,
  diasDeLaAgendaEnPalabras,
  diasEntreFechasCiviles,
  cambioDeLaMedida,
  detalleDeLosGrupos,
  ejeDeLasSemanas,
  fechaCivil,
  gruposDeLasZonas,
  mejorSerieDeCadaSemana,
  MACROS_EN_ORDEN,
  mediaDeLosDias,
  NOMBRE_DEL_AREA,
  noRealizadasEnPalabras,
  numero,
  numeroConPrecision,
  partesDeObservacion,
  rangoDeLosDias,
  ritmoDeLasTomas,
  rotulosSinPisarse,
  semanaDelEje,
  semanasDeEntrenamiento,
  subtotalesDelPeriodo,
  textoDelAlcance,
  textoDeLaMejorSerie,
  ultimaDeCadaSemana,
  type AccionDelResumen,
  type AreaDelResumen,
  type ClaveDeMacro,
  type EjeDeLasSemanas,
  type FormatoDeLaSintesis,
  type GraficoDeLaRevision,
  type NombreDeIcono,
  type ObservacionDelResumen,
  type ParteDeObservacion,
  type ReglaDelResumen,
  type ResultadoDeEntrenamientoIndicadoYRegistrado,
  type ResumenDeEntrenamiento,
  type ResumenDeNutricion,
  type SemanaDeEntrenamiento,
  type VigenciaDePlan,
} from '@be/domain';
import { useMemo, useId, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Enlace } from '../../../../components/enlace';
import { BloqueDeEstado, Cargando } from '../../../../components/estados';
import { Icono } from '../../../../components/icono';
import { Pista } from '../../../../components/pista';
import { COPY_PISTAS } from '@be/domain';
import { api } from '../../../../lib/api';
import { diaDelAnioEnCurso, diaSinElAnioEnCurso, nombreDelDiaDeLaSemana } from '../../../../lib/formato';
import { textosDelTramo, tramoDelCiclo, type TramoDelCiclo } from '../../../../lib/reloj';
import { accionDelPlan, areaDelBotonLleno } from '../accion-de-la-ficha';
import { CLAVES_CON_SITIO, tomasDeLaComposicion } from '../anthropometry/silueta-de-las-tomas';
import { enLaDireccion, SiluetaDeLasTomas, type HrefDeAntropometria } from '../anthropometry/silueta-de-las-tomas-en-pantalla';
import { semanasDeNutricion } from '../graficos/cruces/semanas-de-nutricion';
import { repartoDelObjetivo, proporcionDeclarada } from '../nutrition/macros-del-objetivo';
import { composicionDe, laUltimaToma, loQueLeFaltaParaRepartir, METRICAS_DE_LA_COMPOSICION, METRICAS_DEL_REPARTO, pesosDeLasTomas, repartoDe, textoDeLoQueLeFalta, type TomaDeLaComposicion } from './composicion';
import { useLecturaDeLaComposicion } from './composicion-en-pantalla';
import { razonDeFalla, useLectura, useSeguimiento } from './contexto';
import { useDisponibles, type Disponibles } from './series';
import { conRetorno, hoyEn, valorDeRetorno } from './estado';
import { evolucionDeLasTomas, METRICAS_DE_LA_EVOLUCION } from './evolucion-de-las-tomas';
import {
  AnilloDeComposicion,
  BarrasPareadas,
  CicloDeRevision,
  CifrasLadoALado,
  FechasDelEje,
  FranjaDesdeLaRevision,
  geometriaDelEje,
  GraficoPorSemana,
  Leyenda,
  LineasDeFuerza,
  MARCA,
  MARGEN,
  ANCHO,
  RotulosDeLosDias,
  NumerosParaElLector,
  TomasSobreElEje,
  type FilaDeFuerza,
  type GeometriaDelEje,
  type ParteDelAnillo,
} from './graficos-de-la-vista-general';
import { ICONO_DE_FALLA, ICONO_DEL_AREA } from './iconos-de-metrica';
import { useComparador } from '../graficos/entrenamiento/lecturas-del-ejercicio';
import {
  diasDeLaSerie,
  useEntrenamientoDeLaVistaGeneral,
  useFuerzaDeLaVistaGeneral,
  useNutricionDeLaVistaGeneral,
  type FuerzaDeUnEjercicio,
  type LecturaDeNutricion,
} from './lecturas-de-la-vista-general';
import { PrimerPlanEnMiniatura } from './pieza-del-area';
import { Panel } from '../../../../components/panel';
import type { MacrosDelObjetivo } from './tira-del-objetivo';

type AreaConPlan = 'NUTRICION' | 'ENTRENAMIENTO';
const RUTA_DEL_AREA: Readonly<Record<AreaDelResumen, string>> = { NUTRICION: 'nutrition', ENTRENAMIENTO: 'training', ANTROPOMETRIA: 'anthropometry' };
const ZONA_DE_LA_FICHA = 'America/Argentina/Buenos_Aires';

/** El ícono de un pendiente: se reconoce por su forma, no por un color. */
const ICONO_DE_LA_REGLA: Readonly<Partial<Record<ReglaDelResumen, NombreDeIcono>>> = {
  REVISION_SIN_APLICAR: 'revision',
  PROXIMA_REVISION: 'reloj',
  BORRADOR_SIN_ACTIVAR: 'borrador',
  PLAN_ACTIVADO_DESPUES_DEL_CORTE: 'activar',
  OBJETIVO_NUEVO_DESPUES_DEL_CORTE: 'objetivo',
  CAMBIO_DE_COMPARABILIDAD: 'protocolo',
};

export interface PropsDeLasAreas {
  readonly disponibles: Disponibles;
  /** Las observaciones de la síntesis, de todas las áreas; `null` mientras se leen. */
  readonly observaciones: readonly ObservacionDelResumen[] | null;
  readonly formato: FormatoDeLaSintesis;
  readonly macros: MacrosDelObjetivo;
  readonly onReintentarMacros: () => void;
  readonly onAbrirToma: (evaluationId: string) => void;
}

/** «jue 26 nov»: el día de la semana y la fecha, como en la pastilla y el ciclo. */
const conSemana = (formato: FormatoDeLaSintesis, civil: string) => `${nombreDelDiaDeLaSemana(civil).replace(/\.$/, '')} ${formato.fecha(civil)}`;

/** Una tarjeta por área disponible, en el orden de todo BE: Nutrición, Entrenamiento y Antropometría. */
export function TarjetasDeArea(p: PropsDeLasAreas) {
  const { panel, asesoradoId, parametros, href, periodo } = useSeguimiento();
  const hoy = hoyEn();
  const eje = useMemo(() => ejeDeLasSemanas(periodo.desde, periodo.hasta, hoy), [periodo.desde, periodo.hasta, hoy]);
  if (panel.tipo !== 'listo') return null;
  const d = panel.datos.domains;
  const volver = valorDeRetorno(parametros);
  const ruta = (area: AreaDelResumen, vista?: string, extra = '') => conRetorno(`/pro/advisees/${RUTA_DEL_AREA[area]}?id=${encodeURIComponent(asesoradoId)}${vista ? `&vista=${vista}` : ''}${extra}`, volver);
  const enlaceDe = (a: AccionDelResumen): { href: string; texto: string } | null => {
    switch (a.tipo) {
      case 'REVISIONES':
        return { href: ruta(a.area, 'revisiones'), texto: 'Abrir las revisiones' };
      case 'PLANIFICACION':
        return { href: ruta(a.area, 'plan'), texto: 'Ir a la planificación' };
      case 'LINEA_DE_TIEMPO':
        return { href: href({ vista: 'linea', areas: a.dominio, novedades: a.desde, tipos: null, estados: null, calidad: null, tardias: null, plan: null, ej: null }), texto: 'Ver en la línea de tiempo' };
      case 'ANTROPOMETRIA':
        return { href: ruta('ANTROPOMETRIA', 'evaluaciones'), texto: 'Abrir Antropometría' };
      case 'PREGUNTA':
        return { href: href({ vista: 'analizar', pregunta: a.pregunta, area: a.area }), texto: a.pregunta === 'informacion-para-revisar' ? 'Ver la información disponible' : 'Comparar etapas' };
      case 'TOMA':
        return null;
    }
  };
  // UX-F03: el botón lleno es uno solo, con la misma regla que la cabecera de la ficha.
  const llena = areaDelBotonLleno(d, hoy);
  const delArea = (area: AreaDelResumen) => (p.observaciones === null ? null : p.observaciones.filter((o) => o.area === area));
  const comunes = { formato: p.formato, enlaceDe, eje, hoy };
  return (
    <>
      {d.nutrition.available ? (
        <Tarjeta area="NUTRICION" abrir={ruta('NUTRICION')}>
          {d.nutrition.summary ? (
            <TarjetaDeNutricion
              resumen={d.nutrition.summary}
              observaciones={delArea('NUTRICION')}
              vigencias={p.disponibles.vigencias.nutricion}
              macros={p.macros}
              onReintentarMacros={p.onReintentarMacros}
              llena={llena === 'NUTRICION'}
              ruta={(vista, extra) => ruta('NUTRICION', vista, extra)}
              {...comunes}
            />
          ) : (
            <EmpezarElPlan area="NUTRICION" href={ruta('NUTRICION', 'plan')} />
          )}
        </Tarjeta>
      ) : null}
      {d.training.available ? (
        <Tarjeta area="ENTRENAMIENTO" abrir={ruta('ENTRENAMIENTO')}>
          {d.training.summary ? (
            <TarjetaDeEntrenamiento
              resumen={d.training.summary}
              observaciones={delArea('ENTRENAMIENTO')}
              vigencias={p.disponibles.vigencias.entrenamiento}
              ejercicios={p.disponibles.ejercicios}
              llena={llena === 'ENTRENAMIENTO'}
              ruta={(vista, extra) => ruta('ENTRENAMIENTO', vista, extra)}
              {...comunes}
            />
          ) : (
            <EmpezarElPlan area="ENTRENAMIENTO" href={ruta('ENTRENAMIENTO', 'plan', '')} />
          )}
        </Tarjeta>
      ) : null}
      {d.anthropometry.available ? (
        <Tarjeta area="ANTROPOMETRIA" abrir={ruta('ANTROPOMETRIA', 'evaluaciones')}>
          {d.anthropometry.summary ? (
            <TarjetaDeAntropometria
              observaciones={delArea('ANTROPOMETRIA')}
              ultima={d.anthropometry.summary.lastEvaluation ? { evaluationId: d.anthropometry.summary.lastEvaluation.evaluationId, occurredAt: d.anthropometry.summary.lastEvaluation.occurredAt } : null}
              onAbrirToma={p.onAbrirToma}
              ruta={(vista, extra) => ruta('ANTROPOMETRIA', vista, extra)}
              {...comunes}
            />
          ) : (
            <>
              <TodaviaSinTomas />
              <AccionDeTomar href={ruta('ANTROPOMETRIA', 'preparacion')} />
            </>
          )}
        </Tarjeta>
      ) : null}
    </>
  );
}

interface Comunes {
  readonly formato: FormatoDeLaSintesis;
  readonly enlaceDe: (a: AccionDelResumen) => { href: string; texto: string } | null;
  readonly eje: EjeDeLasSemanas;
  readonly hoy: string;
}

// ─── La cabecera: el plan, lo pendiente y la pastilla de la revisión ───────────────────────────────

/** «Revisión en 14 días · mié 16 dic»: ícono y texto, sin color de urgencia (crítica 3, punto 9). */
function textoDeLaPastilla(tramo: TramoDelCiclo | null, formato: FormatoDeLaSintesis, hoy: string): string | null {
  if (!tramo || tramo.tipo !== 'RELOJ') return null;
  const t = textosDelTramo(tramo, { fecha: formato.fecha, diaDeLaSemana: (c) => nombreDelDiaDeLaSemana(c).replace(/\.$/, '') }, hoy);
  return tramo.avance.tipo === 'EN_CURSO' ? `Revisión ${t.detalle} · ${conSemana(formato, tramo.acordada)}` : `Revisión del ${conSemana(formato, tramo.acordada)} · ${t.detalle}`;
}

function etiquetaDelPlan(resumen: ResumenDeNutricion | ResumenDeEntrenamiento, vigencias: readonly VigenciaDePlan[]): string | null {
  const vigente = resumen.activePlan;
  if (!vigente) return null;
  const etiqueta = vigencias.find((x) => x.planVersionId === vigente.planVersionId)?.label;
  return etiqueta ? `versión ${etiqueta.replace(/^v/, '')}` : 'versión vigente';
}

function Cabecera({
  area,
  resumen,
  vigencias,
  observaciones,
  tramo,
  llena,
  ruta,
  formato,
  enlaceDe,
  hoy,
  extra,
}: Comunes & {
  area: AreaConPlan;
  resumen: ResumenDeNutricion | ResumenDeEntrenamiento;
  vigencias: readonly VigenciaDePlan[];
  observaciones: readonly ObservacionDelResumen[] | null;
  tramo: TramoDelCiclo | null;
  llena: boolean;
  ruta: (vista?: string, extra?: string) => string;
  extra: ReactNode;
}) {
  const plan = etiquetaDelPlan(resumen, vigencias);
  const pastilla = textoDeLaPastilla(tramo, formato, hoy);
  // Lo pendiente de hoy, con su ícono. La próxima revisión ya está en la pastilla y en el ciclo: no se repite.
  const pendientes = (observaciones ?? []).filter((o) => o.alcance.tipo === 'HOY' && o.regla !== 'PARTE_NO_DISPONIBLE' && !(tramo?.tipo === 'RELOJ' && o.regla === 'PROXIMA_REVISION'));
  const fallas = (observaciones ?? []).filter((o) => o.regla === 'PARTE_NO_DISPONIBLE');
  return (
    <div className="area__fila area__fila--cabecera">
      <p className="vg-plan">
        {plan ? (
          <>
            Plan{' '}
            <Enlace href={ruta('plan')}>
              <b>{plan}</b>
              <span className="visualmente-oculto"> · ver la planificación de {NOMBRE_DEL_AREA[area]}</span>
            </Enlace>
            , desde el {formato.dia(resumen.activePlan!.activatedAt)}
          </>
        ) : (
          'Sin plan vigente hoy'
        )}
        {extra}
      </p>
      {pastilla ? (
        <p className={llena ? 'vg-pastilla' : 'vg-pastilla vg-pastilla--tenue'}>
          <Icono nombre="reloj" tamano={18} />
          {pastilla}
        </p>
      ) : null}
      {fallas.length > 0 ? (
        <div className="observaciones__fallas" role="status">
          <BloqueDeEstado tipo="error" icono="aviso">
            {fallas.map((o) => (
              <span key={claveDeObservacion(o)} className="observaciones__falla" data-regla={o.regla}>
                {partesDeObservacion(o, formato)
                  .map((x) => (x.cifra ? `${x.cifra} ${x.texto}` : x.texto))
                  .join(' ')}
              </span>
            ))}
          </BloqueDeEstado>
        </div>
      ) : null}
      {pendientes.length > 0 ? (
        <ul className="observaciones observaciones--pendientes">
          {pendientes.map((o) => (
            <Hecho key={claveDeObservacion(o)} o={o} formato={formato} enlace={o.accion ? enlaceDe(o.accion) : null} />
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** Un hecho pendiente: un renglón entero que abre su evidencia. */
function Hecho({ o, formato, enlace }: { o: ObservacionDelResumen; formato: FormatoDeLaSintesis; enlace: { href: string; texto: string } | null }) {
  const icono = ICONO_DE_LA_REGLA[o.regla];
  const contenido = (
    <>
      {icono ? <Icono nombre={icono} tamano={18} /> : null}
      <span className="observacion__cuerpo">
        <span className="observacion__alcance visualmente-oculto">
          {NOMBRE_DEL_AREA[o.area]} · {textoDelAlcance(o.alcance, formato)}:{' '}
        </span>
        <span className="observacion__texto">
          {partesDeObservacion(o, formato).map((p: ParteDeObservacion, i) => (
            <span key={i} className={p.cifra === null ? 'observacion__frase' : 'observacion__cuenta'}>
              {p.cifra !== null ? (
                <>
                  <strong className="cifra">{p.cifra}</strong>{' '}
                </>
              ) : null}
              {p.texto}
            </span>
          ))}
        </span>
      </span>
      {enlace ? (
        <>
          <span className="visualmente-oculto"> · {enlace.texto}</span>
          <Icono nombre="derecha" tamano={18} />
        </>
      ) : null}
    </>
  );
  return (
    <li className="observacion" data-regla={o.regla} data-prioridad={o.prioridad}>
      {enlace ? (
        <Enlace className="observacion__fila" href={enlace.href}>
          {contenido}
        </Enlace>
      ) : (
        <div className="observacion__fila">{contenido}</div>
      )}
    </li>
  );
}

// ─── El ciclo ─────────────────────────────────────────────────────────────────────────────────────

function Ciclo({
  area,
  resumen,
  tramo,
  formato,
  hoy,
  observaciones,
  revisiones,
  antes,
  cargando,
}: {
  area: AreaConPlan;
  resumen: ResumenDeNutricion | ResumenDeEntrenamiento;
  tramo: TramoDelCiclo | null;
  formato: FormatoDeLaSintesis;
  hoy: string;
  observaciones: readonly ObservacionDelResumen[] | null;
  revisiones: string;
  /** Lo que va antes de las cuentas de lo nuevo (en Nutrición, los días con registros). */
  antes: ReactNode;
  /**
   * Lo nuevo desde la revisión todavía se está leyendo (la síntesis o, en Nutrición, los días): va el esqueleto, no «nada
   * nuevo registrado todavía», que decía algo que no se sabía (crítica externa del 2026-12-07; Dirección, 2/12: esqueletos
   * en lugar de «Cargando…»).
   */
  cargando: boolean;
}) {
  const revision = resumen.lastReview;
  const novedades = (observaciones ?? []).find((o) => o.regla === 'NOVEDADES_DESDE_EL_CORTE') ?? null;
  const partes = novedades ? partesDeObservacion(novedades, formato).filter((x) => x.cifra !== null) : [];
  let dibujo: ReactNode = null;
  if (tramo?.tipo === 'RELOJ') {
    const t = textosDelTramo(tramo, { fecha: formato.fecha, diaDeLaSemana: (c) => nombreDelDiaDeLaSemana(c).replace(/\.$/, '') }, hoy);
    const aplicada = revision?.application ? '· aplicada' : revision ? '· sin aplicar' : '';
    dibujo = (
      <CicloDeRevision
        desde={tramo.desde === 'REVISION' ? { fuerte: `Revisión ${conSemana(formato, tramo.inicio)}`, tenue: aplicada } : { fuerte: `Plan ${conSemana(formato, tramo.inicio)}`, tenue: '' }}
        hasta={tramo.avance.tipo === 'EN_CURSO' ? { fuerte: `Próxima: ${conSemana(formato, tramo.acordada)}`, tenue: `· ${t.detalle ?? ''}` } : { fuerte: `Acordada: ${conSemana(formato, tramo.acordada)}`, tenue: `· ${t.detalle ?? ''}` }}
        hoy={tramo.avance.posicionDeHoy}
        lectura={`Ciclo de revisión de ${NOMBRE_DEL_AREA[area]}: ${t.enPalabras ?? t.titulo}`}
      />
    );
  } else if (tramo) {
    const t = textosDelTramo(tramo, { fecha: formato.fecha, diaDeLaSemana: (c) => nombreDelDiaDeLaSemana(c) }, hoy);
    dibujo = (
      <p className="vg-ciclo__sin-fecha">
        <Icono nombre="reloj" tamano={18} />
        <span>
          <strong>{t.titulo}</strong>
          {t.detalle ? <span className="tenue"> · {t.detalle}</span> : null}
        </span>
      </p>
    );
  }
  const cuentas = partes.map((x, i) => (
    <span key={i}>
      {' · '}
      <b>{x.cifra}</b> {x.texto}
    </span>
  ));
  return (
    <div className="area__fila area__fila--ciclo vg-ciclo">
      {dibujo}
      <p className="vg-ciclo__nuevo">
        {revision ? (
          <>
            Desde la{' '}
            {/* RR-11: lleva a esa revisión, abierta y enfocada (`revision=`), no al principio de la lista. */}
            <Enlace href={`${revisiones}&revision=${encodeURIComponent(revision.reviewId)}`}>
              revisión del {formato.dia(revision.recordedAt)}
              <span className="visualmente-oculto"> · verla en las revisiones de {NOMBRE_DEL_AREA[area]}</span>
            </Enlace>
            :
            {cargando ? (
              <span className="vg-ciclo__cargando" data-cargando-lo-nuevo>
                {' '}
                <span className="esqueleto__barra vg-ciclo__esqueleto" aria-hidden="true" />
                <span className="visualmente-oculto">leyendo lo nuevo desde la revisión…</span>
              </span>
            ) : (
              <>
                {antes}
                {cuentas}
                {/* Sin días cerrados ni novedades desde la revisión (hecha hoy, por ejemplo), el renglón no termina en «:». */}
                {!antes && cuentas.length === 0 ? ' nada nuevo registrado todavía' : null}
              </>
            )}
          </>
        ) : (
          <>
            Sin revisiones registradas: lo nuevo se mira en el período{antes}
          </>
        )}
      </p>
    </div>
  );
}

// ─── Lo que falta mientras se lee, o lo que no se pudo leer ───────────────────────────────────────

/** Las filas de datos de una tarjeta mientras se leen: la forma, sin valores (DL-211), y un solo aviso para el lector. */
function FilasCargando({ que }: { que: string }) {
  return (
    <>
      <div className="area__fila area__fila--cifras">
        <Cargando forma="tarjeta" filas={2} que={que} />
      </div>
      <div className="area__fila area__fila--anillo">
        <Cargando forma="tarjeta" filas={3} mudo />
      </div>
      <div className="area__fila area__fila--banda">
        <Cargando forma="grafico" mudo />
      </div>
      <div className="area__fila area__fila--detalle">
        <Cargando forma="tarjeta" filas={3} mudo />
      </div>
    </>
  );
}

/** Lo que no se pudo leer, en el lugar de los gráficos: una falla no es un vacío. */
function FilasConFalla({ que, motivo, onReintentar }: { que: string; motivo: Parameters<typeof razonDeFalla>[0]; onReintentar: () => void }) {
  return (
    <div className="area__fila area__fila--falla">
      <BloqueDeEstado tipo="error" icono={ICONO_DE_FALLA[motivo]} titulo={`No pudimos leer ${que}`} onReintentar={onReintentar} deQue={que}>
        {razonDeFalla(motivo)}
      </BloqueDeEstado>
    </div>
  );
}

// ─── Nutrición ────────────────────────────────────────────────────────────────────────────────────

const NOMBRE_DEL_MACRO: Readonly<Record<ClaveDeMacro, string>> = { proteinas: 'Proteínas', carbohidratos: 'Carbohidratos', grasas: 'Grasas' };
const COLOR_DEL_MACRO: Readonly<Record<ClaveDeMacro, string>> = { proteinas: '--vg-prot', carbohidratos: '--vg-carb', grasas: '--vg-gras' };
const CLAVE_DE_LA_API: Readonly<Record<ClaveDeMacro, 'protein' | 'carbohydrate' | 'fat'>> = { proteinas: 'protein', carbohidratos: 'carbohydrate', grasas: 'fat' };
const METRICA_DEL_MACRO: Readonly<Record<ClaveDeMacro, 'PROTEIN' | 'CARBOHYDRATE' | 'FAT'>> = { proteinas: 'PROTEIN', carbohidratos: 'CARBOHYDRATE', grasas: 'FAT' };

const kcal = (x: number) => numero(Math.round(x));
const porcentaje = (x: number | null) => (x === null ? '—' : `${numero(x, 1)} %`);

function TarjetaDeNutricion({
  resumen,
  observaciones,
  vigencias,
  macros,
  onReintentarMacros,
  llena,
  ruta,
  formato,
  enlaceDe,
  eje,
  hoy,
}: Comunes & {
  resumen: ResumenDeNutricion;
  observaciones: readonly ObservacionDelResumen[] | null;
  vigencias: readonly VigenciaDePlan[];
  macros: MacrosDelObjetivo;
  onReintentarMacros: () => void;
  llena: boolean;
  ruta: (vista?: string, extra?: string) => string;
}) {
  const tramo = tramoDelCiclo(resumen, hoy);
  const { lectura, recargar } = useNutricionDeLaVistaGeneral(true);
  const objetivo = resumen.objective;
  const comun = { formato, enlaceDe, eje, hoy };
  const energia = lectura?.ENERGY;
  const datos = useMemo(() => (lectura && energia?.tipo === 'lista' ? datosDeNutricion(lectura, eje, hoy) : null), [lectura, energia, eje, hoy]);
  const corte = resumen.lastReview ? fechaCivil(resumen.lastReview.recordedAt, ZONA_DE_LA_FICHA) : null;
  const desde = datos && corte ? diasConRegistrosDesde(datos.dias, corte, hoy) : null;
  return (
    <>
      <Cabecera
        area="NUTRICION"
        resumen={resumen}
        vigencias={vigencias}
        observaciones={observaciones}
        tramo={tramo}
        llena={llena}
        ruta={ruta}
        extra={objetivo ? <span> · objetivo desde el {formato.dia(objetivo.effectiveFrom)}</span> : null}
        {...comun}
      />
      <Ciclo
        area="NUTRICION"
        resumen={resumen}
        tramo={tramo}
        formato={formato}
        hoy={hoy}
        observaciones={observaciones}
        revisiones={ruta('revisiones')}
        cargando={observaciones === null || !lectura || !energia || energia.tipo === 'cargando'}
        antes={
          desde && desde.de > 0 ? (
            <span>
              {' '}
              <b>{numero(desde.con)}</b> de {numero(desde.de)} {desde.de === 1 ? 'día' : 'días'} con registros
            </span>
          ) : null
        }
      />
      {!lectura || !energia || energia.tipo === 'cargando' ? (
        <FilasCargando que="los gráficos de Nutrición" />
      ) : energia.tipo === 'error' ? (
        <FilasConFalla que="los registros de Nutrición del período" motivo={energia.motivo} onReintentar={recargar} />
      ) : energia.tipo === 'sin-acceso' || !datos ? (
        <div className="area__fila area__fila--falla">
          <p className="tenue">Nutrición no está disponible con tu acceso actual.</p>
        </div>
      ) : (
        <ContenidoDeNutricion datos={datos} objetivoKcal={objetivo?.estimatedEnergyRequirement.value ?? null} objetivoDesde={objetivo ? formato.dia(objetivo.effectiveFrom) : null} macros={macros} onReintentarMacros={onReintentarMacros} corte={corte} {...comun} />
      )}
      <AccionDeRevisar area="NUTRICION" resumen={resumen} href={ruta('revisiones', conLosGraficos(eje))} />
    </>
  );
}

interface DatosDeNutricion {
  readonly dias: ReturnType<typeof diasDeLaSerie>;
  readonly media: { readonly media: number | null; readonly dias: number };
  readonly semanas: readonly { readonly lunes: string; readonly media: number | null; readonly rango: { minimo: number; maximo: number } | null; readonly con: number; readonly hueco: number; readonly sin: number; readonly enCurso: boolean; readonly futura: boolean }[];
  /** El escalón del objetivo de las kcal, por tramos de fecha. */
  readonly escalones: readonly { readonly desde: string; readonly hasta: string | null; readonly valor: number }[];
  readonly gramos: Readonly<Record<ClaveDeMacro, number | null>>;
  readonly cobertura: { readonly con: number; readonly hueco: number; readonly sin: number };
  /**
   * Los días cerrados con valor que son un subtotal (a medio cargar): la media de la tarjeta no los cuenta y el indicador
   * de calorías sí (la regla de la métrica, `resumirPeriodo`). Se dicen al lado de la media, para que la diferencia entre
   * los dos números se lea en la pantalla (crítica externa del 2026-12-07).
   */
  readonly subtotales: number;
}

function datosDeNutricion(l: LecturaDeNutricion, eje: EjeDeLasSemanas, hoy: string): DatosDeNutricion | null {
  const e = l.ENERGY;
  if (e.tipo !== 'lista') return null;
  const serie = e.datos.recorded;
  const dias = diasDeLaSerie(serie, eje.desde, eje.hasta, hoy);
  const medias = new Map(semanasDeNutricion(serie.points, 'ENERGY', eje.desde, eje.hasta, hoy).map((s) => [s.lunes, s.valor]));
  const semanas = eje.semanas.map((s) => {
    const deLaSemana = dias.filter((x) => x.fecha >= s.lunes && x.fecha <= s.domingo && x.fecha < hoy);
    return {
      lunes: s.lunes,
      media: s.enCurso ? null : (medias.get(s.lunes) ?? null),
      rango: rangoDeLosDias(deLaSemana, hoy),
      con: deLaSemana.filter((x) => x.estado === 'con').length,
      hueco: deLaSemana.filter((x) => x.estado === 'hueco').length,
      sin: deLaSemana.filter((x) => x.estado === 'sin' || x.estado === 'nada').length,
      enCurso: s.enCurso,
      futura: s.lunes > hoy,
    };
  });
  const cerrados = dias.filter((x) => x.fecha < hoy);
  const gramos = Object.fromEntries(
    MACROS_EN_ORDEN.map((m) => {
      const s = l[METRICA_DEL_MACRO[m]];
      return [m, s.tipo === 'lista' ? mediaDeLosDias(diasDeLaSerie(s.datos.recorded, eje.desde, eje.hasta, hoy), hoy).media : null];
    }),
  ) as Record<ClaveDeMacro, number | null>;
  return {
    dias,
    media: mediaDeLosDias(dias, hoy),
    semanas,
    escalones: e.datos.prescribed.objectiveSteps.flatMap((x) => (x.amount ? [{ desde: x.from, hasta: x.to, valor: x.amount.value }] : [])),
    gramos,
    cobertura: { con: cerrados.filter((x) => x.estado === 'con').length, hueco: cerrados.filter((x) => x.estado === 'hueco').length, sin: cerrados.filter((x) => x.estado === 'sin' || x.estado === 'nada').length },
    // Los mismos días que el indicador cuenta como subtotales, con su misma regla: cerrados, con valor y PARTIAL.
    subtotales: subtotalesDelPeriodo(serie.points, eje.desde, eje.hasta, hoy),
  };
}

/** El objetivo de los macros (API-NUT-06): en gramos, su reparto de las kcal; en proporción, el que declara (sin gramos). */
function objetivoDeLosMacros(macros: MacrosDelObjetivo, objetivoKcal: number | null) {
  const objetivo = macros?.estado === 'listos' ? macros.valor : null;
  const gramosDelObjetivo = Object.fromEntries(
    MACROS_EN_ORDEN.map((m) => {
      const x = objetivo?.[CLAVE_DE_LA_API[m]];
      return [m, x && x.unit === 'g/day' ? x.value : null];
    }),
  ) as Record<ClaveDeMacro, number | null>;
  const repartoDelPlan = objetivo
    ? (composicionDeLosMacros(gramosDelObjetivo)?.partes ??
      (objetivoKcal
        ? Object.fromEntries(
            MACROS_EN_ORDEN.map((m) => {
              const x = objetivo[CLAVE_DE_LA_API[m]];
              const r = repartoDelObjetivo({ estimatedEnergyRequirement: { value: objetivoKcal }, macronutrientDistribution: objetivo } as Parameters<typeof repartoDelObjetivo>[0]);
              const arco = r.arcos.find((a) => a.macro === CLAVE_DE_LA_API[m]);
              return [m, x && x.unit !== 'g/day' ? Math.round(proporcionDeclarada(x.value) * 1000) / 10 : arco ? Math.round(arco.largo * 1000) / 10 : 0];
            }),
          )
        : null))
    : null;
  const enProporcion = objetivo !== null && MACROS_EN_ORDEN.some((m) => gramosDelObjetivo[m] === null);
  return { gramosDelObjetivo, repartoDelPlan, enProporcion };
}

const gramos = (x: number | null) => (x === null ? null : `${numero(x, x < 100 ? 1 : 0)} g`);

function ContenidoDeNutricion({
  datos,
  objetivoKcal,
  objetivoDesde,
  macros,
  onReintentarMacros,
  corte,
  eje,
}: Comunes & {
  datos: DatosDeNutricion;
  objetivoKcal: number | null;
  objetivoDesde: string | null;
  macros: MacrosDelObjetivo;
  onReintentarMacros: () => void;
  corte: string | null;
}) {
  return (
    <>
      <div className="area__fila area__fila--cifras">
        <CifrasLadoALado
          izquierda={{ rotulo: 'Objetivo', marca: 'hueco', valor: objetivoKcal !== null ? kcal(objetivoKcal) : '—', unidad: 'kcal/día', regla: objetivoDesde ? `desde el ${objetivoDesde}` : 'sin indicar' }}
          derecha={{
            rotulo: 'Registrado',
            marca: 'lleno',
            valor: datos.media.media !== null ? kcal(datos.media.media) : '—',
            unidad: 'kcal/día',
            // La base a la vista: los días con cantidades y los subtotales que no cuenta (el indicador de calorías, sí).
            regla: baseDeLaMediaDeLaTarjeta(datos.media.dias, datos.subtotales),
          }}
        />
      </div>
      <RepartoDeLasKcal datos={datos} macros={macros} objetivoKcal={objetivoKcal} onReintentarMacros={onReintentarMacros} />
      <BandaDeNutricion datos={datos} eje={eje} objetivoKcal={objetivoKcal} corte={corte} />
      <MacrosPorDia datos={datos} macros={macros} objetivoKcal={objetivoKcal} />
    </>
  );
}

/** El anillo del reparto de las kcal: afuera el objetivo, adentro lo registrado, con su tabla al lado. */
function RepartoDeLasKcal({ datos, macros, objetivoKcal, onReintentarMacros }: { datos: DatosDeNutricion; macros: MacrosDelObjetivo; objetivoKcal: number | null; onReintentarMacros: (() => void) | null }) {
  const { gramosDelObjetivo, repartoDelPlan } = objetivoDeLosMacros(macros, objetivoKcal);
  const registrado = composicionDeLosMacros(datos.gramos);
  const anillos = [
    ...(repartoDelPlan ? [{ radio: 43, grosor: 9, partes: MACROS_EN_ORDEN.map((m): ParteDelAnillo => ({ valor: repartoDelPlan[m] ?? 0, color: COLOR_DEL_MACRO[m], titulo: `Objetivo · ${NOMBRE_DEL_MACRO[m]} ${porcentaje(repartoDelPlan[m] ?? null)}` })) }] : []),
    ...(registrado ? [{ radio: 30, grosor: 9, partes: MACROS_EN_ORDEN.map((m): ParteDelAnillo => ({ valor: registrado.partes[m], color: COLOR_DEL_MACRO[m], titulo: `Registrado · ${NOMBRE_DEL_MACRO[m]} ${porcentaje(registrado.partes[m])}` })) }] : []),
  ];
  const g = gramos;
  return (
    <div className="area__fila area__fila--anillo vg-anillo-con-tabla">
      {anillos.length > 0 ? (
        <AnilloDeComposicion
          anillos={anillos}
          lectura={`Reparto de las kcal de los macros. ${repartoDelPlan ? `Objetivo: ${MACROS_EN_ORDEN.map((m) => `${NOMBRE_DEL_MACRO[m].toLowerCase()} ${porcentaje(repartoDelPlan[m] ?? null)}`).join(', ')}.` : ''} ${registrado ? `Registrado: ${MACROS_EN_ORDEN.map((m) => `${NOMBRE_DEL_MACRO[m].toLowerCase()} ${porcentaje(registrado.partes[m])}`).join(', ')}.` : 'Sin días con cantidades para el registrado.'}`}
        />
      ) : (
        <span className="vg-anillo vg-anillo--vacio" aria-hidden="true" />
      )}
      <table className="vg-tabla">
        <thead>
          <tr>
            <th scope="col">Parte de las kcal</th>
            <th scope="col">Objetivo</th>
            <th scope="col">Registrado</th>
          </tr>
        </thead>
        <tbody>
          {MACROS_EN_ORDEN.map((m) => (
            <tr key={m}>
              <th scope="row">
                <span>
                  <i className="vg-muestra" style={{ background: `var(${COLOR_DEL_MACRO[m]})` }} aria-hidden="true" />
                  {NOMBRE_DEL_MACRO[m]}
                </span>
              </th>
              <td>
                {repartoDelPlan ? porcentaje(repartoDelPlan[m] ?? null) : '—'}
                {g(gramosDelObjetivo[m]) ? <small>{g(gramosDelObjetivo[m])}</small> : null}
              </td>
              <td>
                {registrado ? porcentaje(registrado.partes[m]) : '—'}
                {g(datos.gramos[m]) ? <small>{g(datos.gramos[m])}</small> : null}
              </td>
            </tr>
          ))}
        </tbody>
        <caption>
          Afuera el objetivo, adentro lo registrado. Base: las kcal de los tres macros (4, 4 y 9 por gramo). Cada anillo suma 100 %: muestra el reparto, no un avance.
          {macros?.estado === 'falla' && onReintentarMacros ? (
            <>
              {' '}
              No pudimos leer los macros del objetivo.{' '}
              <button type="button" className="boton boton--discreto boton--compacto" onClick={onReintentarMacros}>
                Reintentar
              </button>
            </>
          ) : null}
        </caption>
      </table>
    </div>
  );
}

/** Los macros por día, en gramos: hueco el objetivo, lleno lo registrado. */
function MacrosPorDia({ datos, macros, objetivoKcal }: { datos: DatosDeNutricion; macros: MacrosDelObjetivo; objetivoKcal: number | null }) {
  const { gramosDelObjetivo, enProporcion } = objetivoDeLosMacros(macros, objetivoKcal);
  const g = gramos;
  return (
    <div className="area__fila area__fila--detalle vg-detalle">
      <p className="vg-detalle__titulo">
        Macros por día <small>gramos · objetivo y registrado</small>
      </p>
      <BarrasPareadas
        filas={MACROS_EN_ORDEN.map((m) => ({ nombre: NOMBRE_DEL_MACRO[m], color: COLOR_DEL_MACRO[m], indicado: gramosDelObjetivo[m], registrado: datos.gramos[m], unidad: 'g' }))}
        lectura={`Macros por día. ${MACROS_EN_ORDEN.map((m) => `${NOMBRE_DEL_MACRO[m]}: objetivo ${g(gramosDelObjetivo[m]) ?? 'como parte de las kcal'}, registrado ${g(datos.gramos[m]) ?? 'sin días con cantidades'}`).join('. ')}.`}
      />
      <p className="vg-nota">
        {/* Un faltante no es un cero: sin días con cantidades no hay media «de 0 días». */}
        {datos.media.dias === 0 ? 'Registrado: todavía ningún día con cantidades en el período.' : datos.media.dias === 1 ? 'Registrado: el único día con cantidades.' : `Registrado: media de los ${numero(datos.media.dias)} días con cantidades.`}
        {enProporcion ? ' Un macro del objetivo es una parte de las kcal: no se inventan sus gramos.' : ''}
      </p>
    </div>
  );
}
/** «Semana a semana» de Nutrición: la media de cada semana como línea, el rango de sus días como banda y el objetivo como escalón; la matriz de los días debajo. */
function BandaDeNutricion({ datos, eje, objetivoKcal, corte }: { datos: DatosDeNutricion; eje: EjeDeLasSemanas; objetivoKcal: number | null; corte: string | null }) {
  const geo = geometriaDelEje(eje.semanas.length);
  const H = 190;
  const base = 86;
  const valores = [...datos.semanas.flatMap((s) => (s.rango ? [s.rango.minimo, s.rango.maximo] : [])), ...datos.escalones.map((e) => e.valor), ...(objetivoKcal ? [objetivoKcal] : [])];
  const bajo = valores.length ? Math.max(0, Math.floor((Math.min(...valores) - 100) / 100) * 100) : 0;
  const alto = valores.length ? Math.ceil((Math.max(...valores) + 100) / 100) * 100 : 2500;
  const y = (v: number) => base - ((v - bajo) / (alto - bajo || 1)) * 72;
  const paso = alto - bajo > 1200 ? 1000 : 500;
  const lineas = Array.from({ length: 6 }, (_, i) => Math.ceil(bajo / paso) * paso + i * paso).filter((v) => v > bajo && v < alto);
  const tramos: number[][] = [];
  let tramo: number[] = [];
  datos.semanas.forEach((s, i) => {
    if (s.media === null || !s.rango) {
      if (tramo.length) tramos.push(tramo);
      tramo = [];
    } else tramo.push(i);
  });
  if (tramo.length) tramos.push(tramo);
  const ultimaConMedia = [...datos.semanas.keys()].reverse().find((i) => datos.semanas[i]!.media !== null);
  const porFecha = new Map(datos.dias.map((d) => [d.fecha, d]));
  const desdeLaSemana = (i: number) => diaYMes(eje.semanas[i]!.lunes);
  const textoDeLaSemana = (i: number) => {
    const s = datos.semanas[i]!;
    const cuentas = `${numero(s.con)} ${s.con === 1 ? 'día' : 'días'} con cantidades, ${numero(s.hueco)} sin cantidades, ${numero(s.sin)} sin registros`;
    if (s.futura) return `Semana del ${desdeLaSemana(i)}: todavía no llegó`;
    if (s.enCurso) return `Semana del ${desdeLaSemana(i)}, en curso: todavía sin media · ${cuentas}`;
    if (s.media === null) return `Semana del ${desdeLaSemana(i)}: sin media · ${cuentas}`;
    return `Semana del ${desdeLaSemana(i)}: ${kcal(s.media)} kcal/día de media${s.rango ? ` · entre ${kcal(s.rango.minimo)} y ${kcal(s.rango.maximo)}` : ''} · ${cuentas}`;
  };
  const conMedia = datos.semanas.filter((s) => s.media !== null);
  const lectura = `Nutrición semana a semana, del ${diaYMes(eje.semanas[0]?.lunes ?? eje.desde)} a hoy. ${conMedia.length ? `Media de kcal por día de cada semana entre ${kcal(Math.min(...conMedia.map((s) => s.media as number)))} y ${kcal(Math.max(...conMedia.map((s) => s.media as number)))}` : 'Ninguna semana con media'}${objetivoKcal ? `; objetivo ${kcal(objetivoKcal)}` : ''}. ${numero(datos.semanas.filter((s) => s.media === null && !s.enCurso && !s.futura).length)} semanas sin media. ${numero(datos.cobertura.con)} días con cantidades, ${numero(datos.cobertura.hueco)} con registros sin cantidades, ${numero(datos.cobertura.sin)} sin registros.`;
  // Los días, cada 11 (antes 10): con seis o siete días por semana, los rombos de días seguidos no se tocan (Elián, 3/12).
  const y0 = 104;
  const pasoDia = 11;
  const total = datos.cobertura.con + datos.cobertura.hueco + datos.cobertura.sin;
  return (
    <figure className="area__fila area__fila--banda vg-banda">
      <figcaption className="vg-banda__titulo">
        Semana a semana <small>kcal por día · media y rango de los días</small>
      </figcaption>
      {/* GPT, idea 5: la cobertura de los días cerrados, como resumen arriba de la matriz (sin repetir su leyenda). */}
      {total > 0 ? (
        <div className="vg-cobertura">
          <p className="vg-cobertura__titulo">Cobertura del registro · {numero(total)} días cerrados</p>
          <div className="vg-cobertura__barra" role="img" aria-label={`Cobertura del registro en los ${numero(total)} días cerrados del período: ${numero(datos.cobertura.con)} con cantidades, ${numero(datos.cobertura.hueco)} sin cantidades y ${numero(datos.cobertura.sin)} sin registros.`}>
            {datos.cobertura.con > 0 ? <span className="vg-cobertura__con" style={{ flexGrow: datos.cobertura.con }} /> : null}
            {datos.cobertura.hueco > 0 ? <span className="vg-cobertura__hueco" style={{ flexGrow: datos.cobertura.hueco }} /> : null}
            {datos.cobertura.sin > 0 ? <span className="vg-cobertura__sin" style={{ flexGrow: datos.cobertura.sin }} /> : null}
          </div>
          <p className="vg-cobertura__numeros" aria-hidden="true">
            <span>
              <b>{numero(datos.cobertura.con)}</b> con cantidades
            </span>
            <span>
              <b>{numero(datos.cobertura.hueco)}</b> sin cantidades
            </span>
            <span>
              <b>{numero(datos.cobertura.sin)}</b> sin registros
            </span>
          </p>
        </div>
      ) : null}
      <GraficoPorSemana alto={H} lectura={lectura} semanas={eje.semanas.length} geo={geo} textoDeLaSemana={textoDeLaSemana} hasta={H - 18}>
        {corte ? <FranjaDesdeLaRevision eje={eje} geo={geo} desde={corte} alto={H - 22} texto="desde la revisión" /> : null}
        {lineas.map((v) => (
          <g key={v}>
            <line x1={MARGEN} x2={ANCHO} y1={y(v)} y2={y(v)} className="vg-grilla" />
            <text x={MARGEN - 6} y={y(v) + 3.5} textAnchor="end">
              {kcal(v)}
            </text>
          </g>
        ))}
        {datos.semanas.map((s, i) =>
          s.enCurso ? (
            <rect key={i} x={geo.centro(i) - 10} y={14} width={20} height={base - 14} rx={4} className="vg-semana-en-curso" />
          ) : s.media === null && !s.futura && s.con + s.hueco + s.sin > 0 ? (
            <rect key={i} x={geo.centro(i) - 10} y={14} width={20} height={base - 14} rx={4} className="vg-semana-sin" />
          ) : null,
        )}
        {tramos.map((t, k) => (
          <g key={k}>
            <polygon
              points={[...t.map((i) => `${geo.centro(i)},${y(datos.semanas[i]!.rango!.maximo).toFixed(1)}`), ...[...t].reverse().map((i) => `${geo.centro(i)},${y(datos.semanas[i]!.rango!.minimo).toFixed(1)}`)].join(' ')}
              className="vg-velo"
            />
            {t.length > 1 ? <polyline points={t.map((i) => `${geo.centro(i)},${y(datos.semanas[i]!.media as number).toFixed(1)}`).join(' ')} className="vg-linea" /> : null}
          </g>
        ))}
        {datos.escalones.map((e, k) => {
          const desde = semanaDelEje(eje, e.desde < eje.semanas[0]!.lunes ? eje.semanas[0]!.lunes : e.desde);
          const fin = e.hasta ? semanaDelEje(eje, e.hasta) : null;
          if (desde === null) return null;
          const x1 = geo.inicio(desde);
          const x2 = fin === null ? geo.inicio(eje.semanas.length) : geo.inicio(fin);
          return (
            <g key={k}>
              <line x1={x1} x2={Math.max(x1 + 4, x2)} y1={y(e.valor)} y2={y(e.valor)} className="vg-objetivo" />
              {k === 0 ? (
                // Con halo: puede caer sobre el contorno de una semana sin media; cerca del borde, alineado a la derecha.
                <text x={x1 > ANCHO - 50 ? ANCHO - 2 : x1 + 2} y={y(e.valor) - 5} textAnchor={x1 > ANCHO - 50 ? 'end' : 'start'} className="vg-fuerte vg-chico vg-con-halo">
                  objetivo
                </text>
              ) : null}
            </g>
          );
        })}
        {datos.semanas.map((s, i) => (s.media !== null ? <circle key={i} cx={geo.centro(i)} cy={y(s.media)} r={3.4} className="vg-dato vg-dato--con-borde" /> : null))}
        {ultimaConMedia !== undefined ? (
          <text x={geo.centro(ultimaConMedia)} y={y(datos.semanas[ultimaConMedia]!.media as number) + 15} textAnchor="middle" className="vg-fuerte">
            {kcal(datos.semanas[ultimaConMedia]!.media as number)}
          </text>
        ) : null}
        <RotulosDeLosDias y0={y0} paso={pasoDia} />
        {eje.semanas.map((s, i) =>
          Array.from({ length: 7 }, (_, d) => {
            const f = sumar(s.lunes, d);
            const cx = geo.centro(i);
            const yy = y0 + d * pasoDia;
            if (f < eje.desde) return null;
            if (f > eje.hoy) return <line key={`${i}-${d}`} x1={cx - 3} x2={cx + 3} y1={yy} y2={yy} className="vg-raya" />;
            const dia = porFecha.get(f);
            const hoyAca = f === eje.hoy;
            return (
              <g key={`${i}-${d}`}>
                {dia?.estado === 'con' ? <circle cx={cx} cy={yy} r={3.2} className="vg-dato" /> : null}
                {dia?.estado === 'hueco' ? <circle cx={cx} cy={yy} r={3} className="vg-aro-dato" /> : null}
                {dia?.estado === 'sin' || (dia?.estado === 'nada' && !hoyAca) ? <circle cx={cx} cy={yy} r={1.4} className="vg-hueco" /> : null}
                {hoyAca ? <circle cx={cx} cy={yy} r={5.6} className="vg-hoy" /> : null}
              </g>
            );
          }),
        )}
        <FechasDelEje eje={eje} geo={geo} y={H - 4} />
      </GraficoPorSemana>
      <Leyenda
        items={[
          [MARCA.linea, 'media de la semana'],
          [MARCA.velo, 'rango de los días'],
          [MARCA.sinDatos, 'semana sin media'],
          [MARCA.lleno, 'día con cantidades'],
          [MARCA.aro, 'sin cantidades'],
          [MARCA.hueco, 'sin registros'],
          [MARCA.raya, 'todavía no llegó'],
        ]}
      />
      <NumerosParaElLector
        titulo="Nutrición semana a semana"
        cabecera={['Semana del', 'Media kcal', 'Rango de los días', 'Con cantidades', 'Sin cantidades', 'Sin registros']}
        filas={datos.semanas.map((s, i) => [
          `${desdeLaSemana(i)}${s.enCurso ? ' (en curso)' : ''}`,
          s.enCurso ? 'en curso' : s.futura ? '—' : s.media === null ? 'sin media' : kcal(s.media),
          s.rango ? `${kcal(s.rango.minimo)} a ${kcal(s.rango.maximo)}` : '—',
          numero(s.con),
          numero(s.hueco),
          numero(s.sin),
        ])}
      />
    </figure>
  );
}

const sumar = (f: string, n: number) => new Date(Date.parse(`${f}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const diaYMes = (f: string) => diaDelAnioEnCurso(f, hoyEn());

// ─── Entrenamiento ────────────────────────────────────────────────────────────────────────────────

const COLOR_DEL_GRUPO = { PIERNAS: '--vg-prot', TIRON: '--vg-gras', EMPUJE: '--vg-carb', CORE: '--vg-resto' } as const;

function TarjetaDeEntrenamiento({
  resumen,
  observaciones,
  vigencias,
  ejercicios,
  llena,
  ruta,
  formato,
  enlaceDe,
  eje,
  hoy,
}: Comunes & {
  resumen: ResumenDeEntrenamiento;
  observaciones: readonly ObservacionDelResumen[] | null;
  vigencias: readonly VigenciaDePlan[];
  ejercicios: Disponibles['ejercicios'];
  llena: boolean;
  ruta: (vista?: string, extra?: string) => string;
}) {
  const tramo = tramoDelCiclo(resumen, hoy);
  const { lectura, recargar } = useEntrenamientoDeLaVistaGeneral(true);
  const { fuerza, recargar: recargarFuerza } = useFuerzaDeLaVistaGeneral(ejercicios, true);
  // La carga rápida (Dirección, 2026-12-09): el comparador de «1RM estimado o mejor serie» sale con la tarjeta, a la vez que
  // las sesiones y la fuerza, y no cuando ya se dibuja la fila (dos vueltas más a la API en cascada).
  const { token, asesoradoId, sesionPerdida } = useSeguimiento();
  const lecturaDelComparador = useMemo(() => ({ token, asesoradoId, sesionPerdida }), [token, asesoradoId, sesionPerdida]);
  const periodoDelComparador = useMemo(() => ({ desde: eje.desde, hasta: eje.hasta, hoy: eje.hoy, desdeElVinculo: null }), [eje.desde, eje.hasta, eje.hoy]);
  // Sin acceso a Entrenamiento, no se pide (la fila tampoco se dibuja).
  const comparador = useComparador(lecturaDelComparador, periodoDelComparador, lectura.tipo !== 'sin-acceso');
  const comun = { formato, enlaceDe, eje, hoy };
  const corte = resumen.lastReview ? fechaCivil(resumen.lastReview.recordedAt, ZONA_DE_LA_FICHA) : null;
  const semanas = useMemo(() => (lectura.tipo === 'lista' ? semanasDeEntrenamiento(eje, lectura.datos) : null), [lectura, eje]);
  const accion = accionDelPlan(resumen);
  const enunciado = resumen.objective?.statement?.trim();
  return (
    <>
      <Cabecera
        area="ENTRENAMIENTO"
        resumen={resumen}
        vigencias={vigencias}
        observaciones={observaciones}
        tramo={tramo}
        llena={llena}
        ruta={ruta}
        extra={
          <>
            {enunciado ? <span className="vg-plan__enunciado"> · «{enunciado}»</span> : null}
            {/* ED-16: la acción del plan según su estado (crear, ajustar o seguir el borrador), en una palabra. */}{' '}
            <Enlace className="vg-plan__accion" href={ruta('plan', accion.extra)} data-accion-del-plan={accion.tipo}>
              {accion.texto}
            </Enlace>
          </>
        }
        {...comun}
      />
      <Ciclo area="ENTRENAMIENTO" resumen={resumen} tramo={tramo} formato={formato} hoy={hoy} observaciones={observaciones} revisiones={ruta('revisiones')} antes={null} cargando={observaciones === null} />
      {lectura.tipo === 'cargando' ? (
        <FilasCargando que="los gráficos de Entrenamiento" />
      ) : lectura.tipo === 'error' ? (
        <FilasConFalla que="las sesiones del período" motivo={lectura.motivo} onReintentar={recargar} />
      ) : lectura.tipo === 'sin-acceso' || !semanas ? (
        <div className="area__fila area__fila--falla">
          <p className="tenue">Entrenamiento no está disponible con tu acceso actual.</p>
        </div>
      ) : (
        <>
          <CifrasDeEntrenamiento datos={lectura.datos} />
          <AnilloDeLasZonas datos={lectura.datos} />
          <BandaDeEntrenamiento semanas={semanas} eje={eje} corte={corte} />
          <FuerzaEstimada fuerza={fuerza} eje={eje} onReintentar={recargarFuerza} comparadorDeLaTarjeta={comparador} />
        </>
      )}
      <AccionDeRevisar area="ENTRENAMIENTO" resumen={resumen} href={ruta('revisiones', conLosGraficos(eje))} />
    </>
  );
}

type DatosDeEntrenamiento = ResultadoDeEntrenamientoIndicadoYRegistrado;

function CifrasDeEntrenamiento({ datos }: { datos: DatosDeEntrenamiento }) {
  const plan = datos.setsByZone.prescribed;
  // Las realizadas, y al lado las «no realizadas», que también son un registro: «Actividad reciente» dice lo mismo, de las
  // mismas sesiones (crítica externa del 2026-12-07: una decía 32 y la otra 33).
  const { realizadas: hechas, noRealizadas } = cuentaDeLasSesiones(datos.sessions);
  return (
    <div className="area__fila area__fila--cifras">
      <CifrasLadoALado
        izquierda={{
          rotulo: 'Indicado en el plan',
          marca: 'hueco',
          valor: plan && plan.sessionsPerWeek > 0 ? numero(plan.sessionsPerWeek) : '—',
          unidad: 'por semana',
          regla: plan && plan.weekdays.length > 0 ? diasDeLaAgendaEnPalabras(plan.weekdays) : 'sin días en la agenda',
        }}
        derecha={{ rotulo: 'Registrado', marca: 'lleno', valor: numero(hechas), unidad: hechas === 1 ? 'sesión' : 'sesiones', regla: `${hechas === 1 ? 'realizada' : 'realizadas'} en el período${noRealizadas > 0 ? ` · ${noRealizadasEnPalabras(noRealizadas)}` : ''}` }}
      />
    </div>
  );
}

/** El anillo de las series por zona (DL-217): afuera el plan vigente (por semana), adentro lo registrado en el período. */
function AnilloDeLasZonas({ datos }: { datos: DatosDeEntrenamiento }) {
  const plan = datos.setsByZone.prescribed ? gruposDeLasZonas(datos.setsByZone.prescribed.zones) : null;
  const hecho = gruposDeLasZonas(datos.setsByZone.recorded.zones);
  const s = (x: number) => numero(x, x % 1 ? 1 : 0);
  const anillos = [
    ...(plan && plan.total > 0 ? [{ radio: 43, grosor: 9, partes: plan.grupos.map((g): ParteDelAnillo => ({ valor: g.series, color: COLOR_DEL_GRUPO[g.clave], titulo: `Plan · ${g.nombre}: ${s(g.series)} series por semana` })) }] : []),
    ...(hecho.total > 0 ? [{ radio: 30, grosor: 9, partes: hecho.grupos.map((g): ParteDelAnillo => ({ valor: g.series, color: COLOR_DEL_GRUPO[g.clave], titulo: `Registrado · ${g.nombre}: ${s(g.series)} series` })) }] : []),
  ];
  const r = datos.setsByZone.recorded;
  const notas = [
    r.setsWithoutZones > 0 ? `${s(r.setsWithoutZones)} ${r.setsWithoutZones === 1 ? 'serie' : 'series'} de ejercicios sin zonas no suman.` : null,
    r.sessionsWithoutSets > 0 ? `${numero(r.sessionsWithoutSets)} ${r.sessionsWithoutSets === 1 ? 'sesión resumida no tiene' : 'sesiones resumidas no tienen'} series.` : null,
  ].filter(Boolean);
  const detalle = detalleDeLosGrupos(datos.setsByZone);
  // Ni el plan ni lo registrado tienen series con zona (ejercicios sin zonas cargadas): un renglón que lo dice, no un
  // anillo gris con una tabla de rayas. Lo que tiene un grupo general se dice por grupo, sin detalle por músculo.
  if (anillos.length === 0) {
    const porGrupo = [
      ...detalle.grupos.flatMap((g) => (g.sinDetalle ? [{ nombre: g.nombre, plan: g.sinDetalle.plan, registradas: g.sinDetalle.registradas }] : [])),
      ...detalle.fuera,
    ];
    return (
      <div className="area__fila area__fila--anillo">
        <p className="vg-detalle__titulo">Series por zona</p>
        <p className="vg-nota">
          Ni el plan vigente ni lo registrado en el período tienen series de ejercicios con zonas: no hay reparto para mostrar.
          {notas.length ? ` ${notas.join(' ')}` : ''}
        </p>
        {porGrupo.length > 0 ? (
          <ul className="vg-sin-detalle">
            {porGrupo.map((g) => (
              <li key={g.nombre}>
                <b>{g.nombre}</b> · sin detalle por músculo: {g.plan === null ? 'sin plan' : `plan ${s(g.plan)} por semana`}, {s(g.registradas)} registradas
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    );
  }
  const conPlan = plan !== null && plan.total > 0;
  const cifra = (valor: number | null, parte: number | null, de: 'plan' | 'registradas') =>
    valor === null || (de === 'plan' ? !conPlan : hecho.total === 0) ? (
      '—'
    ) : (
      <>
        {s(valor)}
        {parte !== null ? <small>{numero(parte)} %</small> : null}
      </>
    );
  return (
    <div className="area__fila area__fila--anillo vg-anillo-con-tabla">
      <AnilloDeComposicion
        anillos={anillos}
        lectura={`Series por zona. ${plan && plan.total > 0 ? `Plan vigente, por semana: ${plan.grupos.map((g) => `${g.nombre.toLowerCase()} ${s(g.series)}`).join(', ')}; ${s(plan.total)} en total.` : 'Sin series indicadas por zona.'} ${hecho.total > 0 ? `Registradas en el período: ${hecho.grupos.map((g) => `${g.nombre.toLowerCase()} ${s(g.series)}`).join(', ')}; ${s(hecho.total)} en total.` : 'Sin series registradas por zona en el período.'}`}
      />
      {/* Pedido de Elián del 2026-12-03: cada grupo es un plegable chico con el detalle por músculo, su plan y lo
          registrado. Lo que solo tiene un grupo general va en «sin detalle por músculo», sin inventar a qué músculo va. */}
      <div className="vg-grupos">
        <p className="vg-grupos__fila vg-grupos__fila--cabecera" aria-hidden="true">
          <span>Series por zona</span>
          <span>Plan</span>
          <span>Registradas</span>
        </p>
        <ul className="vg-grupos__lista">
          {hecho.grupos.map((g, i) => {
            const p = plan?.grupos[i] ?? null;
            const d = detalle.grupos[i]!;
            const fila = (
              <>
                <span className="vg-grupos__nombre">
                  <i className="vg-muestra" style={{ background: `var(${COLOR_DEL_GRUPO[g.clave]})` }} aria-hidden="true" />
                  {g.nombre}
                </span>
                <span className="vg-grupos__cifra">
                  <span className="visualmente-oculto">Plan, por semana: </span>
                  {cifra(p?.series ?? null, p?.parte ?? null, 'plan')}
                </span>
                <span className="vg-grupos__cifra">
                  <span className="visualmente-oculto">Registradas en el período: </span>
                  {cifra(g.series, g.parte, 'registradas')}
                </span>
              </>
            );
            if (d.musculos.length === 0 && !d.sinDetalle)
              return (
                <li key={g.clave}>
                  <div className="vg-grupos__fila">{fila}</div>
                </li>
              );
            return (
              <li key={g.clave}>
                <details className="vg-grupo">
                  <summary className="vg-grupos__fila">{fila}</summary>
                  <table className="vg-tabla vg-tabla--musculos">
                    <caption className="visualmente-oculto">{`${g.nombre}: series por músculo, del plan por semana y registradas en el período`}</caption>
                    <thead className="visualmente-oculto">
                      <tr>
                        <th scope="col">Músculo</th>
                        <th scope="col">Plan, por semana</th>
                        <th scope="col">Registradas</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.musculos.map((m) => (
                        <tr key={m.zoneId}>
                          <th scope="row">{m.nombre}</th>
                          <td>{m.plan === null || !conPlan ? '—' : s(m.plan)}</td>
                          <td>{s(m.registradas)}</td>
                        </tr>
                      ))}
                      {d.sinDetalle ? (
                        <tr className="vg-tabla__aparte">
                          <th scope="row">Sin detalle por músculo</th>
                          <td>{d.sinDetalle.plan === null ? '—' : s(d.sinDetalle.plan)}</td>
                          <td>{s(d.sinDetalle.registradas)}</td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                  {d.sinDetalle ? <p className="vg-nota">«Sin detalle por músculo»: ejercicios que en el catálogo solo tienen su grupo general. No suman al anillo.</p> : null}
                </details>
              </li>
            );
          })}
        </ul>
        <p className="vg-nota vg-grupos__pie">
          Afuera el plan vigente, por semana; adentro lo registrado en el período (1 por serie si la zona es principal, ½ si es secundaria, sin el calentamiento). Cada anillo suma 100 %: muestra el reparto, no un avance.
          {notas.length ? ` ${notas.join(' ')}` : ''}
          {detalle.fuera.length > 0 ? ` Sin detalle por músculo ni grupo del anillo: ${detalle.fuera.map((x) => `${x.nombre.toLowerCase()}, ${x.plan === null || !conPlan ? 'sin plan' : `${s(x.plan)} de plan por semana`} y ${s(x.registradas)} registradas`).join('; ')}.` : ''}
        </p>
      </div>
    </div>
  );
}
/** «Semana a semana» de Entrenamiento: sesiones registradas por semana con la marca de lo indicado, y los días debajo. */
function BandaDeEntrenamiento({ semanas, eje, corte }: { semanas: readonly SemanaDeEntrenamiento[]; eje: EjeDeLasSemanas; corte: string | null }) {
  const geo = geometriaDelEje(eje.semanas.length);
  const H = 190;
  const base = 86;
  // 60 (antes 68): con seis o más sesiones, el número de la columna no se encima con «desde la revisión».
  const altoDeLasColumnas = 60;
  const max = Math.max(4, ...semanas.map((s) => Math.max(s.registradas ?? 0, s.indicadas ?? 0)));
  const y = (v: number) => base - (v / max) * altoDeLasColumnas;
  const frecuente = moda(semanas.flatMap((s) => (s.indicadas !== null ? [s.indicadas] : [])));
  const hay = (estado: string) => semanas.some((s) => s.dias.some((d) => d.estado === estado));
  const textoDeLaSemana = (i: number) => {
    const s = semanas[i]!;
    const lunes = diaYMes(s.lunes);
    if (s.registradas === null) return `Semana del ${lunes}: todavía no llegó`;
    const reg = s.registradas === 0 ? 'sin sesiones registradas' : `${numero(s.registradas)} ${s.registradas === 1 ? 'sesión registrada' : 'sesiones registradas'}`;
    const ind = s.indicadas !== null ? ` · indicadas: ${numero(s.indicadas)}` : ' · sin sesiones previstas por la agenda';
    const sin = s.sinRegistro > 0 ? ` · ${numero(s.sinRegistro)} del plan sin registro` : '';
    const no = s.noRealizadas > 0 ? ` · ${numero(s.noRealizadas)} registrada${s.noRealizadas === 1 ? '' : 's'} «no realizada»` : '';
    return `Semana del ${lunes}${s.enCurso ? ', en curso' : ''}: ${reg}${ind}${sin}${no}`;
  };
  const total = semanas.reduce((n, s) => n + (s.registradas ?? 0), 0);
  const lectura = `Entrenamiento semana a semana, del ${diaYMes(eje.semanas[0]?.lunes ?? eje.desde)} a hoy. ${frecuente !== null ? `Indicadas: ${numero(frecuente)} sesiones por semana. ` : ''}Registradas por semana: ${semanas
    .filter((s) => s.registradas !== null)
    .map((s) => (s.registradas === 0 ? 'ninguna' : numero(s.registradas as number)))
    .join(', ')}. ${numero(total)} en total.`;
  // Los días, cada 11 (antes 10): con seis o siete días por semana, los rombos de días seguidos no se tocan (Elián, 3/12).
  const y0 = 104;
  const pasoDia = 11;
  return (
    <figure className="area__fila area__fila--banda vg-banda">
      <figcaption className="vg-banda__titulo">
        Semana a semana <small>sesiones por semana</small>
      </figcaption>
      <GraficoPorSemana alto={H} lectura={lectura} semanas={eje.semanas.length} geo={geo} textoDeLaSemana={textoDeLaSemana} hasta={H - 18}>
        {corte ? <FranjaDesdeLaRevision eje={eje} geo={geo} desde={corte} alto={H - 22} texto="desde la revisión" /> : null}
        <line x1={MARGEN} x2={ANCHO} y1={base} y2={base} className="vg-base" />
        {frecuente !== null ? (
          <text x={MARGEN - 6} y={y(frecuente) + 3.5} textAnchor="end" className="vg-fuerte">
            {numero(frecuente)}
          </text>
        ) : null}
        {semanas.map((s, i) => {
          const x = geo.centro(i);
          return (
            <g key={s.lunes}>
              {s.registradas === 0 && !s.enCurso ? <rect x={x - 9} y={y(max)} width={18} height={altoDeLasColumnas} rx={3} className="vg-semana-sin" /> : null}
              {s.enCurso ? <rect x={x - 9} y={y(max)} width={18} height={altoDeLasColumnas} rx={3} className="vg-semana-en-curso" /> : null}
              {s.registradas !== null && s.registradas > 0 ? (
                <>
                  <path d={`M${x - 6} ${base}V${y(s.registradas) + 3}q0 -3 3 -3h6q3 0 3 3V${base}z`} className="vg-dato" />
                  <text x={x} y={y(s.registradas) - 4} textAnchor="middle" className="vg-fuerte">
                    {numero(s.registradas)}
                  </text>
                </>
              ) : null}
              {s.indicadas !== null ? <line x1={x - 10} x2={x + 10} y1={y(s.indicadas)} y2={y(s.indicadas)} className="vg-marca-del-plan" /> : null}
            </g>
          );
        })}
        <RotulosDeLosDias y0={y0} paso={pasoDia} />
        {semanas.map((s, i) =>
          s.dias.map((d, k) => {
            const cx = geo.centro(i);
            const yy = y0 + k * pasoDia;
            if (d.fecha < eje.desde) return null;
            switch (d.estado) {
              case 'REGISTRADA':
                return <circle key={d.fecha} cx={cx} cy={yy} r={3.2} className="vg-dato" />;
              case 'OTRO_DIA':
                return <path key={d.fecha} d={`M${cx} ${yy - 3.4}L${cx + 3.4} ${yy}L${cx} ${yy + 3.4}L${cx - 3.4} ${yy}z`} className="vg-dato" />;
              case 'PLAN_SIN_REGISTRO':
                return <circle key={d.fecha} cx={cx} cy={yy} r={3} className="vg-aro-indicado" />;
              case 'HOY_PLAN':
                return (
                  <g key={d.fecha}>
                    <circle cx={cx} cy={yy} r={3} className="vg-aro-indicado" />
                    <circle cx={cx} cy={yy} r={5.4} className="vg-hoy" />
                  </g>
                );
              case 'NO_REALIZADA':
                return (
                  <g key={d.fecha}>
                    <circle cx={cx} cy={yy} r={3} className="vg-aro-indicado" />
                    <line x1={cx - 2.6} x2={cx + 2.6} y1={yy + 2.6} y2={yy - 2.6} className="vg-tachado" />
                  </g>
                );
              case 'HECHA_OTRO_DIA':
                return <circle key={d.fecha} cx={cx} cy={yy} r={3} className="vg-aro-indicado vg-aro-indicado--punteado" />;
              case 'DESPUES':
                return <line key={d.fecha} x1={cx - 3} x2={cx + 3} y1={yy} y2={yy} className="vg-raya" />;
              default:
                return d.fecha === eje.hoy ? <circle key={d.fecha} cx={cx} cy={yy} r={5.6} className="vg-hoy" /> : null;
            }
          }),
        )}
        <FechasDelEje eje={eje} geo={geo} y={H - 4} />
      </GraficoPorSemana>
      <Leyenda
        items={[
          [MARCA.barra(), 'registradas'],
          [MARCA.marca, 'indicadas'],
          [MARCA.sinDatos, 'semana sin registros'],
          [MARCA.lleno, 'sesión registrada'],
          [MARCA.rombo, 'en otro día que el del plan'],
          [MARCA.aroIndicado, 'del plan, sin registro'],
          ...(hay('NO_REALIZADA') ? ([[MARCA.aroIndicado, 'tachado: registrada «no realizada»']] as const) : []),
          ...(hay('HECHA_OTRO_DIA') ? ([[MARCA.aroIndicado, 'punteado: del plan, hecha otro día']] as const) : []),
          [MARCA.raya, 'todavía no llegó'],
        ]}
      />
      <NumerosParaElLector
        titulo="Entrenamiento semana a semana"
        cabecera={['Semana del', 'Registradas', 'Indicadas', 'Del plan, sin registro', 'En otro día', '«No realizada»']}
        filas={semanas.map((s) => [
          `${diaYMes(s.lunes)}${s.enCurso ? ' (en curso)' : ''}`,
          s.registradas === null ? '—' : numero(s.registradas),
          s.indicadas === null ? '—' : numero(s.indicadas),
          numero(s.sinRegistro),
          numero(s.dias.filter((d) => d.estado === 'OTRO_DIA').length),
          numero(s.noRealizadas),
        ])}
      />
    </figure>
  );
}

/** El valor más frecuente (a igual frecuencia, el más alto); `null` sin valores. */
function moda(xs: readonly number[]): number | null {
  const n = new Map<number, number>();
  for (const x of xs) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? null;
}

/**
 * «1RM estimado o mejor serie» (pedido de Elián del 2026-12-03): los tres ejercicios con más sesiones. El que tiene 1RM
 * estimable, su 1RM de cada semana; el que no (fuera de la lista de la estimación, o con series de más de 10
 * repeticiones), su mejor serie de cada semana en carga × repeticiones, del comparador (que se lee de entrada). Cada fila
 * dice cuál de las dos muestra.
 */
function FuerzaEstimada({
  fuerza,
  eje,
  onReintentar,
  comparadorDeLaTarjeta = null,
}: {
  fuerza: readonly FuerzaDeUnEjercicio[] | null;
  eje: EjeDeLasSemanas;
  onReintentar: () => void;
  /** El que ya lee la tarjeta de Entrenamiento con el mismo período; sin él (un gráfico adjunto), lo lee esta fila. */
  comparadorDeLaTarjeta?: ReturnType<typeof useComparador> | null;
}) {
  const { token, asesoradoId, sesionPerdida } = useSeguimiento();
  const conUnoRM = useMemo(() => (fuerza ?? []).map((f) => (f.lectura.tipo === 'lista' ? ultimaDeCadaSemana(eje, f.lectura.datos) : null)), [fuerza, eje]);
  const sinUnoRM = (fuerza ?? []).some((f, i) => f.lectura.tipo === 'lista' && !(conUnoRM[i] ?? []).some((v) => v !== null));
  const lectura = useMemo(() => ({ token, asesoradoId, sesionPerdida }), [token, asesoradoId, sesionPerdida]);
  const delGrafico = useMemo(() => ({ desde: eje.desde, hasta: eje.hasta, hoy: eje.hoy, desdeElVinculo: null }), [eje.desde, eje.hasta, eje.hoy]);
  // La carga rápida (Dirección, 2026-12-09): el comparador se lee desde el principio, a la vez que la fuerza, y no después
  // de saber si hace falta. Son dos pedidos más en paralelo cuando ninguno lo necesita, en lugar de dos vueltas más a la API
  // en cascada cuando alguno sí. En la tarjeta lo lee la tarjeta (sale antes); acá, solo si no viene.
  const propio = useComparador(lectura, delGrafico, comparadorDeLaTarjeta === null);
  const { comparador, recargar: recargarComparador } = comparadorDeLaTarjeta ?? propio;
  const titulo = (
    <p className="vg-detalle__titulo">
      1RM estimado o mejor serie <small>los 3 ejercicios con más sesiones</small>
    </p>
  );
  if (fuerza === null || (sinUnoRM && comparador.tipo === 'cargando'))
    return (
      <div className="area__fila area__fila--detalle vg-detalle">
        {titulo}
        <Cargando forma="tarjeta" filas={3} que="la fuerza de los ejercicios" />
      </div>
    );
  const fallida = fuerza.find((f) => f.lectura.tipo === 'error');
  const motivo = fallida && fallida.lectura.tipo === 'error' ? fallida.lectura.motivo : sinUnoRM && comparador.tipo === 'error' ? comparador.motivo : null;
  if (motivo)
    return (
      <div className="area__fila area__fila--detalle vg-detalle">
        {titulo}
        <BloqueDeEstado
          tipo="error"
          icono={ICONO_DE_FALLA[motivo]}
          onReintentar={() => {
            onReintentar();
            recargarComparador();
          }}
          deQue="la fuerza de los ejercicios"
        >
          {razonDeFalla(motivo)}
        </BloqueDeEstado>
      </div>
    );
  const kg = (v: number) => `${numero(v, v % 1 ? 1 : 0)} kg`;
  const filas: FilaDeFuerza[] = fuerza.flatMap((f, i): FilaDeFuerza[] => {
    const uno = conUnoRM[i];
    if (uno && uno.some((v) => v !== null)) return [{ nombre: f.nombre, tipo: '1RM', porSemana: uno, textos: uno.map((v) => (v === null ? null : kg(v))) }];
    if (comparador.tipo !== 'lista') return [];
    const mejores = mejorSerieDeCadaSemana(eje, comparador.ejecuciones, f.exerciseId);
    if (!mejores.some((m) => m !== null)) return [];
    return [{ nombre: f.nombre, tipo: 'MEJOR_SERIE', porSemana: mejores.map((m) => m?.carga ?? null), textos: mejores.map((m) => (m ? textoDeLaMejorSerie(m) : null)) }];
  });
  const enPalabras = (f: FilaDeFuerza) => {
    const t = f.textos.filter((x): x is string => x !== null);
    return f.tipo === '1RM' ? `${f.nombre}, 1RM estimado: primera ${t[0]}, última ${t[t.length - 1]}` : `${f.nombre}, mejor serie de cada semana: primera ${t[0]}, última ${t[t.length - 1]}`;
  };
  return (
    <div className="area__fila area__fila--detalle vg-detalle">
      {titulo}
      {filas.length === 0 ? (
        <p className="vg-nota">Sin series con carga en el período: el 1RM sale de las series de hasta 10 repeticiones equivalentes de los ejercicios de la lista, y la mejor serie, de las que tienen carga.</p>
      ) : (
        <>
          <LineasDeFuerza filas={filas} lectura={`Fuerza de los ejercicios con más sesiones. ${filas.map(enPalabras).join('. ')}. Las semanas sin sesión de ese ejercicio cortan la línea.`} />
          {filas.some((f) => f.tipo === 'MEJOR_SERIE') ? <p className="vg-nota">La mejor serie es la de más carga de la semana (a igual carga, la de más repeticiones), sin el calentamiento: se muestra cuando el ejercicio no tiene un 1RM estimable.</p> : null}
          <NumerosParaElLector
            titulo="Fuerza por semana: 1RM estimado o mejor serie"
            cabecera={['Semana del', ...filas.map((f) => `${f.nombre} (${f.tipo === '1RM' ? '1RM estimado' : 'mejor serie'})`)]}
            filas={eje.semanas.map((s, i) => [diaYMes(s.lunes), ...filas.map((f) => f.textos[i] ?? 'sin sesión')])}
          />
        </>
      )}
    </div>
  );
}
// ─── Antropometría ────────────────────────────────────────────────────────────────────────────────

/**
 * Lo que pide la tarjeta de Antropometría en su única lectura: el peso y las masas, las medidas de los pares (TB-50) y,
 * desde RR-31, los perímetros y los pliegues con sitio en la figura.
 */
const METRICAS_DE_LA_TARJETA: readonly string[] = [...new Set([...METRICAS_DE_LA_COMPOSICION, ...METRICAS_DE_LA_EVOLUCION, ...CLAVES_CON_SITIO, ...METRICAS_DEL_REPARTO])];

const COLOR_DE_LA_PARTE = { grasa: '--vg-grasa', musculo: '--vg-musc', libre: '--vg-musc', resto: '--vg-resto' } as const;

function TarjetaDeAntropometria({
  observaciones,
  ultima,
  onAbrirToma,
  ruta,
  formato,
  eje,
  hoy,
}: Comunes & {
  observaciones: readonly ObservacionDelResumen[] | null;
  ultima: { evaluationId: string; occurredAt: string } | null;
  onAbrirToma: (evaluationId: string) => void;
  ruta: (vista?: string, extra?: string) => string;
}) {
  const { token, asesoradoId, sesionPerdida } = useSeguimiento();
  // La ventana es la del período de la ficha (antes, los 92 días que terminaban en la última toma): así las columnas caen
  // en el eje común. `tramosDeLectura` ya parte un período de más de 92 días.
  const { lectura, recargar } = useLecturaDeLaComposicion(token, asesoradoId, eje.desde, eje.hasta, sesionPerdida, METRICAS_DE_LA_TARJETA);
  const fallas = (observaciones ?? []).filter((o) => o.regla === 'PARTE_NO_DISPONIBLE');
  return (
    <>
      <div className="area__fila area__fila--cabecera">
        {/* Antropometría no tiene objetivo, plan ni revisiones en BE: lo nuevo se mira en el período elegido. */}
        <p className="vg-plan">Sin revisiones en BE: lo nuevo se mira en el período</p>
        {fallas.length > 0 ? (
          <div className="observaciones__fallas" role="status">
            <BloqueDeEstado tipo="error" icono="aviso">
              {fallas.map((o) => (
                <span key={claveDeObservacion(o)} className="observaciones__falla" data-regla={o.regla}>
                  {partesDeObservacion(o, formato)
                    .map((x) => (x.cifra ? `${x.cifra} ${x.texto}` : x.texto))
                    .join(' ')}
                </span>
              ))}
            </BloqueDeEstado>
          </div>
        ) : null}
      </div>
      {lectura.tipo === 'cargando' ? (
        <>
          <div className="area__fila area__fila--ciclo">
            <Cargando forma="tarjeta" filas={1} mudo />
          </div>
          <FilasCargando que="los gráficos de Antropometría" />
        </>
      ) : lectura.tipo === 'error' ? (
        <>
          <div className="area__fila area__fila--ciclo" />
          <FilasConFalla que="las tomas del período" motivo={lectura.motivo} onReintentar={recargar} />
        </>
      ) : lectura.tipo === 'no-disponible' ? (
        <div className="area__fila area__fila--falla">
          <p className="tenue">Antropometría no está disponible con tu acceso actual.</p>
        </div>
      ) : lectura.tomas.length === 0 ? (
        <SinTomasEnElPeriodo ultima={ultima} onAbrirToma={onAbrirToma} hoy={hoy} formato={formato} />
      ) : (
        <ContenidoDeAntropometria tomas={lectura.tomas} ultima={ultima} onAbrirToma={onAbrirToma} eje={eje} hoy={hoy} ruta={ruta} formato={formato} />
      )}
      <AccionDeTomar href={ruta('preparacion')} />
    </>
  );
}

/**
 * Hay tomas, pero ninguna en el período: un renglón honesto con la última (que se abre) en lugar de los gráficos vacíos.
 * Sin «0 tomas · ninguna todavía» (había una antes) y sin el marco de «Toma a toma» sin barras.
 */
function SinTomasEnElPeriodo({
  ultima,
  onAbrirToma,
  hoy,
  formato,
}: {
  ultima: { evaluationId: string; occurredAt: string } | null;
  onAbrirToma: (evaluationId: string) => void;
  hoy: string;
  formato: FormatoDeLaSintesis;
}) {
  const fecha = ultima ? fechaCivil(ultima.occurredAt, ZONA_DE_LA_FICHA) : null;
  const hace = fecha ? diasEntreFechasCiviles(fecha, hoy) : null;
  return (
    <div className="area__fila area__fila--vacia vg-vacio">
      <p className="vg-vacio__texto">Ninguna toma en el período.</p>
      {ultima && fecha ? (
        <p className="vg-ciclo__nuevo">
          <button type="button" className="boton boton--discreto" onClick={() => onAbrirToma(ultima.evaluationId)}>
            <span className="visualmente-oculto">Ver la toma: </span>La última, el {conSemana(formato, fecha)}
          </button>
          {hace !== null && hace > 0 ? (
            <span>
              {' · '}hace <b>{numero(hace)}</b> {hace === 1 ? 'día' : 'días'}
            </span>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}

/** Antropometría sin ninguna toma registrada: lo dice en una línea y qué aparece con la primera. */
function TodaviaSinTomas() {
  return (
    <div className="area__fila area__fila--vacia vg-vacio">
      <p className="vg-vacio__texto">Todavía no hay tomas.</p>
      <p className="vg-nota">Con la primera aparecen acá el peso, la composición y las medidas, toma a toma.</p>
    </div>
  );
}

function ContenidoDeAntropometria({
  tomas,
  ultima,
  onAbrirToma,
  eje,
  hoy,
  ruta,
  formato,
}: {
  tomas: readonly TomaDeLaComposicion[];
  ultima: { evaluationId: string; occurredAt: string } | null;
  onAbrirToma: (evaluationId: string) => void;
  eje: EjeDeLasSemanas;
  hoy: string;
  ruta: (vista?: string, extra?: string) => string;
  formato: FormatoDeLaSintesis;
}) {
  const fecha = (c: string) => diaDelAnioEnCurso(c, hoy);
  const enOrden = [...tomas].sort((a, b) => a.instante.localeCompare(b.instante));
  const familia = composicionDe(enOrden).familia;
  const repartidas = enOrden.map((t) => ({ t, r: repartoDe(t, familia) }));
  const laUltima = laUltimaToma(enOrden);
  const pesos = pesosDeLasTomas(enOrden);
  const peso = pesos[pesos.length - 1] ?? null;
  const geo = geometriaDelEje(eje.semanas.length);
  const enElEje = enOrden.flatMap((t) => {
    const s = semanaDelEje(eje, t.fecha);
    return s === null ? [] : [{ fecha: t.fecha, semana: s, dia: diaDeLaSemanaCivil(t.fecha) }];
  });
  const ritmo = ritmoDeLasTomas(enOrden.map((t) => t.fecha));
  const silueta = tomasDeLaComposicion(enOrden, fecha);
  const medidas = silueta ? silueta.ultima.valores.size : 0;
  const ultimaFecha = enOrden[enOrden.length - 1]?.fecha ?? null;
  const hace = ultimaFecha ? diasEntreFechasCiviles(ultimaFecha, hoy) : null;
  // «Medidas»: la toma anterior y la última con medidas (TB-50), en una tabla (pedido de Elián del 2026-12-03: las
  // mancuernas no se entendían). Sin el peso, que va arriba.
  const evolucion = evolucionDeLasTomas(enOrden, 2);
  const filas =
    evolucion.columnas.length === 2
      ? evolucion.pares.flatMap((p) =>
          p.filas.flatMap((f) => {
            const [a, b] = f.valores;
            if (f.metrica === 'peso' || !a || !b || a.comparable !== b.comparable) return [];
            return [{ nombre: f.nombre, unidad: b.unidad, anterior: a.valor, ultima: b.valor }];
          }),
        )
      : [];
  return (
    <>
      <div className="area__fila area__fila--ciclo vg-ciclo">
        {enElEje.length > 0 ? (
          <TomasSobreElEje eje={eje} geo={geo} tomas={enElEje} lectura={`${enElEje.length === 1 ? 'Una toma' : `Las ${numero(enElEje.length)} tomas`} del período: ${enElEje.map((t) => fecha(t.fecha)).join(', ')}.`} />
        ) : null}
        <p className="vg-ciclo__nuevo">
          {ultima && ultimaFecha ? (
            <>
              {/* La última toma es lo que se toca para abrirla: su fecha a la vista; «Ver la toma», para el lector de pantalla. */}
              <button type="button" className="boton boton--discreto" onClick={() => onAbrirToma(ultima.evaluationId)}>
                <span className="visualmente-oculto">Ver la toma: </span>La última, el {conSemana(formato, ultimaFecha)}
              </button>
              {hace !== null ? (
                <span>
                  {' · '}hace <b>{numero(hace)}</b> {hace === 1 ? 'día' : 'días'}
                </span>
              ) : null}
              {medidas > 0 ? (
                <span>
                  {' · '}
                  <b>{numero(medidas)}</b> {medidas === 1 ? 'medida' : 'medidas'}
                </span>
              ) : null}
            </>
          ) : (
            'Ninguna toma en el período'
          )}
        </p>
      </div>
      <div className="area__fila area__fila--cifras">
        <CifrasLadoALado
          izquierda={{ rotulo: 'Peso', marca: null, valor: peso ? numero(peso.valor, 1) : '—', unidad: 'kg', regla: peso ? `toma del ${fecha(peso.fecha)}` : 'sin peso en el período' }}
          derecha={{ rotulo: 'Tomas', marca: null, valor: numero(enOrden.length), unidad: 'en el período', regla: ritmo !== null ? `una cada ${numero(ritmo)} días en promedio` : enOrden.length === 1 ? 'una sola: el ritmo aparece con la segunda' : 'ninguna todavía' }}
        />
      </div>
      <div className="area__fila area__fila--anillo vg-anillo-con-tabla">
        {/* RR-31: la silueta de la última toma frente a la anterior, de la misma lectura, en el panel del costado. Desde el
            2026-12-03, un botón-tarjeta debajo de Peso y Tomas, antes del anillo. */}
        <LaTomaEnElCuerpo tomas={enOrden} hoy={hoy} href={(vista, extra) => ruta(vista, enLaDireccion(extra))} />
        {laUltima ? (
          <>
            <AnilloDeComposicion
              anillos={[{ radio: 40, grosor: 14, partes: laUltima.reparto.partes.map((x): ParteDelAnillo => ({ valor: x.kg, color: COLOR_DE_LA_PARTE[x.clave], titulo: `${x.nombre} · ${numero(x.kg, 1)} kg · ${numero(x.porcentaje, 1)} %` })) }]}
              centro={{ grande: numero(laUltima.reparto.peso, 1), chico: `kg · ${fecha(laUltima.fecha)}` }}
              lectura={`Composición de la toma del ${fecha(laUltima.fecha)} sobre ${numero(laUltima.reparto.peso, 1)} kg: ${laUltima.reparto.partes.map((x) => `${x.nombre.toLowerCase()} ${numero(x.kg, 1)} kg (${numero(x.porcentaje, 1)} %)`).join(', ')}.`}
            />
            <table className="vg-tabla">
              <thead>
                <tr>
                  <th scope="col">Sobre el peso</th>
                  <th scope="col">kg</th>
                  <th scope="col">Parte</th>
                  {laUltima.anterior ? <th scope="col">Desde {fecha(laUltima.anterior.fecha)}</th> : null}
                </tr>
              </thead>
              <tbody>
                {laUltima.reparto.partes.map((x) => {
                  const antes = laUltima.anterior?.reparto.partes.find((y) => y.clave === x.clave) ?? null;
                  const dif = antes ? Math.round((x.kg - antes.kg) * 10) / 10 : null;
                  return (
                    <tr key={x.clave}>
                      <th scope="row">
                        <span>
                          <i className="vg-muestra" style={{ background: `var(${COLOR_DE_LA_PARTE[x.clave]})` }} aria-hidden="true" />
                          {x.nombre}
                        </span>
                      </th>
                      <td>{numeroConPrecision(x.kg, 1)}</td>
                      <td>{numeroConPrecision(x.porcentaje, 1)} %</td>
                      {laUltima.anterior ? <td>{dif === null ? '—' : `${dif > 0 ? '+' : dif < 0 ? '−' : ''}${numero(Math.abs(dif), 1)} kg`}</td> : null}
                    </tr>
                  );
                })}
              </tbody>
              <caption>
                {laUltima.reparto.metodo}
                {laUltima.reparto.resto ? ' · resto, por diferencia' : ''}. El anillo suma el peso de la toma: muestra el reparto, no un avance.
                {laUltima.cambioDeMetodo ? ' La toma anterior se repartió con otro método o protocolo: no se comparan.' : ''}
              </caption>
            </table>
          </>
        ) : (
          <FaltaParaRepartir tomas={enOrden} fecha={fecha} onAbrirToma={onAbrirToma} />
        )}
      </div>
      <BandaDeAntropometria repartidas={repartidas} eje={eje} geo={geo} />
      <div className="area__fila area__fila--detalle vg-detalle">
        <p className="vg-detalle__titulo">
          Medidas <small>las dos últimas tomas con medidas</small>
        </p>
        {filas.length > 0 ? (
          <table className="vg-tabla vg-tabla--medidas">
            <caption className="visualmente-oculto">{`Medidas de la toma del ${fecha(evolucion.columnas[0]!.fecha)} y de la del ${fecha(evolucion.columnas[1]!.fecha)}, con el cambio entre las dos`}</caption>
            <thead>
              <tr>
                <th scope="col">Medida</th>
                <th scope="col">{fecha(evolucion.columnas[0]!.fecha)}</th>
                <th scope="col">{fecha(evolucion.columnas[1]!.fecha)}</th>
                <th scope="col">Cambio</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((m) => (
                <tr key={m.nombre}>
                  <th scope="row">
                    {m.nombre} <small>{m.unidad}</small>
                  </th>
                  <td>{numeroConPrecision(m.anterior, 1)}</td>
                  <td>{numeroConPrecision(m.ultima, 1)}</td>
                  <td>{cambioDeLaMedida(m.anterior, m.ultima, m.unidad)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="vg-nota">{evolucion.columnas.length < 2 ? 'Con una sola toma con medidas, la comparación aparece con la segunda.' : 'Las dos últimas tomas no comparten medidas comparables.'}</p>
        )}
      </div>
    </>
  );
}

/** «Toma a toma»: la composición de cada toma en kg, en su semana, con el peso escrito arriba. */
function BandaDeAntropometria({ repartidas, eje, geo }: { repartidas: readonly { t: TomaDeLaComposicion; r: ReturnType<typeof repartoDe> }[]; eje: EjeDeLasSemanas; geo: GeometriaDelEje }) {
  const H = 190;
  const base = 154;
  const alto = 136;
  const pesoDe = (t: TomaDeLaComposicion) => t.datos.get('peso')?.valor ?? null;
  const conDato = repartidas.filter((x) => x.r !== null || pesoDe(x.t) !== null);
  const max = Math.max(20, Math.ceil((Math.max(0, ...conDato.map((x) => x.r?.peso ?? pesoDe(x.t) ?? 0)) * 1.1) / 20) * 20);
  const y = (v: number) => base - (v / max) * alto;
  const ticks = Array.from({ length: Math.floor(max / 20) }, (_, i) => (i + 1) * 20).filter((v) => v < max);
  const posicion = (t: TomaDeLaComposicion) => {
    const s = semanaDelEje(eje, t.fecha);
    return s === null ? null : geo.dia(s, diaDeLaSemanaCivil(t.fecha));
  };
  const textoDeLaSemana = (i: number) => {
    const s = eje.semanas[i]!;
    const deLaSemana = conDato.filter((x) => x.t.fecha >= s.lunes && x.t.fecha <= s.domingo);
    if (deLaSemana.length === 0) return `Semana del ${diaYMes(s.lunes)}: sin tomas`;
    return `Semana del ${diaYMes(s.lunes)}: ${deLaSemana
      .map((x) => `toma del ${diaYMes(x.t.fecha)}, ${x.r ? `${numero(x.r.peso, 1)} kg · ${x.r.partes.map((p) => `${p.nombre.toLowerCase()} ${numero(p.kg, 1)}`).join(' · ')}` : `${numero(pesoDe(x.t) ?? 0, 1)} kg, sin reparto`}`)
      .join('; ')}`;
  };
  const claves = [...new Set(conDato.flatMap((x) => x.r?.partes.map((p) => p.clave) ?? []))];
  // Tomas cercanas (cada pocos días): las barras se angostan para no encimarse, y el peso se escribe solo si hay lugar,
  // desde la última hacia atrás (la última siempre). El número de cada toma sigue en el globo y en la tabla del lector.
  const xs = conDato.map(({ t }) => posicion(t));
  const ancho = (i: number) => {
    const x = xs[i];
    if (x === null || x === undefined) return 20;
    const vecinos = [xs[i - 1], xs[i + 1]].filter((v): v is number => v !== null && v !== undefined).map((v) => Math.abs(v - x));
    return Math.max(5, Math.min(20, ...vecinos.map((d) => d - 3)));
  };
  const conPeso = new Set<number>();
  for (let i = xs.length - 1, ultima = Infinity; i >= 0; i--) {
    const x = xs[i];
    if (x === null || x === undefined) continue;
    if (ultima - x >= 30) {
      conPeso.add(i);
      ultima = x;
    }
  }
  // Pedido de Elián del 2026-12-03: cada parte con sus kilos y su % escritos («18,8 kg · 30 %»), no solo en el globo. Van
  // al costado de la barra (a la derecha, o a la izquierda si no hay lugar), a la altura de su parte; si la parte es fina,
  // el rótulo se corre lo justo y una guía lo une a su parte. Con tomas juntas, se escriben las que tienen lugar, desde la
  // última hacia atrás, sin pisar otra barra ni otro rótulo: las demás siguen en el globo de su semana.
  const ROTULO = 78;
  const bordes = xs.map((x, i) => (x === null || x === undefined ? null : ([x - ancho(i) / 2, x + ancho(i) / 2] as const)));
  const ocupados: (readonly [number, number])[] = [];
  const ladoDe = new Map<number, 'derecha' | 'izquierda'>();
  for (let i = conDato.length - 1; i >= 0; i--) {
    const b = bordes[i];
    if (!b || !conDato[i]!.r) continue;
    const libre = (a: number, z: number) =>
      a >= MARGEN + 2 && z <= ANCHO && bordes.every((o, k) => k === i || !o || o[1] + 4 < a || o[0] - 4 > z) && ocupados.every(([oa, oz]) => oz + 6 < a || oa - 6 > z);
    const lado = libre(b[1] + 4, b[1] + 4 + ROTULO) ? 'derecha' : libre(b[0] - 4 - ROTULO, b[0] - 4) ? 'izquierda' : null;
    if (!lado) continue;
    ladoDe.set(i, lado);
    ocupados.push(lado === 'derecha' ? [b[1] + 4, b[1] + 4 + ROTULO] : [b[0] - 4 - ROTULO, b[0] - 4]);
  }
  return (
    <figure className="area__fila area__fila--banda vg-banda">
      <figcaption className="vg-banda__titulo">
        Toma a toma <small>composición en kg y % del peso de cada toma</small>
      </figcaption>
      <GraficoPorSemana
        alto={H}
        lectura={`Composición de cada toma en kg: ${conDato.length ? conDato.map((x) => `${diaYMes(x.t.fecha)} ${x.r ? `${numero(x.r.peso, 1)} (${x.r.partes.map((p) => `${p.nombre.toLowerCase()} ${numero(p.kg, 1)}`).join(', ')})` : `${numero(pesoDe(x.t) ?? 0, 1)}, sin reparto`}`).join('; ') : 'sin tomas en el período'}.`}
        semanas={eje.semanas.length}
        geo={geo}
        textoDeLaSemana={textoDeLaSemana}
        hasta={H - 18}
      >
        <line x1={MARGEN} x2={ANCHO} y1={base} y2={base} className="vg-base" />
        {ticks.map((v) => (
          <g key={v}>
            <line x1={MARGEN} x2={ANCHO} y1={y(v)} y2={y(v)} className="vg-grilla" />
            <text x={MARGEN - 6} y={y(v) + 3.5} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {conDato.map(({ t, r }, i) => {
          const x = xs[i];
          if (x === null || x === undefined) return null;
          const w = ancho(i);
          if (!r) {
            const p = pesoDe(t);
            if (p === null) return null;
            return (
              <g key={t.evaluacionId}>
                <rect x={x - w / 2} y={y(p)} width={w} height={base - y(p)} rx={Math.min(3, w / 3)} className="vg-dato" />
                {conPeso.has(i) ? (
                  <text x={x} y={y(p) - 5} textAnchor="middle" className="vg-fuerte">
                    {numero(p, 1)}
                  </text>
                ) : null}
              </g>
            );
          }
          // De abajo hacia arriba: el músculo (o la libre de grasa), el resto y la grasa arriba, como la maqueta.
          const orden = [...r.partes].sort((a, b) => ORDEN_DE_LA_PILA[a.clave] - ORDEN_DE_LA_PILA[b.clave]);
          const tramos = orden.reduce<{ y1: number; y2: number }[]>((acc, p, j) => {
            const desde = j === 0 ? 0 : orden.slice(0, j).reduce((n, q) => n + q.kg, 0);
            return [...acc, { y1: y(desde + p.kg), y2: y(desde) }];
          }, []);
          const lado = ladoDe.get(i) ?? null;
          const rotulos = lado ? rotulosSinPisarse(tramos.map((s) => (s.y1 + s.y2) / 2), 11, y(r.peso) + 4, base - 3) : [];
          const borde = lado === 'derecha' ? x + w / 2 : x - w / 2;
          const xTexto = lado === 'derecha' ? borde + 7 : borde - 7;
          return (
            <g key={t.evaluacionId}>
              {orden.map((p, j) => {
                const { y1, y2 } = tramos[j]!;
                return <rect key={p.clave} x={x - w / 2} y={y1} width={w} height={Math.max(0, y2 - y1 - (j > 0 ? 2 : 0))} rx={j === orden.length - 1 ? Math.min(3, w / 3) : 0} style={{ fill: `var(${COLOR_DE_LA_PARTE[p.clave]})` }} />;
              })}
              {lado
                ? orden.map((p, j) => {
                    const r0 = rotulos[j]!;
                    const centro = (tramos[j]!.y1 + tramos[j]!.y2) / 2;
                    return (
                      <g key={`rotulo-${p.clave}`}>
                        {/* La guía une cada rótulo con su barra: corta si va a la altura de su parte, quebrada si se corrió. */}
                        <polyline points={`${borde},${centro.toFixed(1)} ${(lado === 'derecha' ? borde + 3 : borde - 3).toFixed(1)},${r0.y.toFixed(1)} ${(lado === 'derecha' ? xTexto - 2 : xTexto + 2).toFixed(1)},${r0.y.toFixed(1)}`} className={r0.corrido ? 'vg-guia' : 'vg-guia vg-guia--corta'} />
                        <text x={xTexto} y={r0.y + 3.5} textAnchor={lado === 'derecha' ? 'start' : 'end'} className="vg-chico vg-con-halo vg-rotulo-de-parte">
                          {`${numero(p.kg, 1)} kg · ${numero(p.porcentaje, 0)} %`}
                        </text>
                      </g>
                    );
                  })
                : null}
              {conPeso.has(i) ? (
                <text x={x} y={y(r.peso) - 5} textAnchor="middle" className="vg-fuerte">
                  {numero(r.peso, 1)}
                </text>
              ) : null}
            </g>
          );
        })}
        <text x={MARGEN} y={H - 22} className="vg-chico">
          kg
        </text>
        <FechasDelEje eje={eje} geo={geo} y={H - 4} />
      </GraficoPorSemana>
      {claves.length > 0 ? <Leyenda items={claves.map((c) => [MARCA.barra(COLOR_DE_LA_PARTE[c]), NOMBRE_DE_LA_PARTE[c]] as const)} /> : null}
      <NumerosParaElLector
        titulo="Composición de cada toma"
        cabecera={['Toma', 'Peso', ...claves.map((c) => NOMBRE_DE_LA_PARTE[c])]}
        filas={conDato.map(({ t, r }, i) => [
          `${i + 1} · ${diaYMes(t.fecha)}`,
          `${numero(r?.peso ?? pesoDe(t) ?? 0, 1)} kg`,
          ...claves.map((c) => {
            const p = r?.partes.find((x) => x.clave === c);
            return p ? numero(p.kg, 1) : '—';
          }),
        ])}
      />
    </figure>
  );
}

const ORDEN_DE_LA_PILA = { musculo: 0, libre: 0, resto: 1, grasa: 2 } as const;
const NOMBRE_DE_LA_PARTE = { grasa: 'grasa', musculo: 'músculo', libre: 'libre de grasa', resto: 'resto' } as const;

/**
 * RR-31 en la tarjeta (pedido de Elián del 2026-12-03: «un plegable chico» pasa a ser un botón-tarjeta con entidad): el
 * cuerpo, «Ver la toma en el cuerpo» y lo que se va a ver (la última frente a la anterior y cuántas medidas). Abre el panel
 * del costado con la silueta y de dónde sale cada medida; abrirlo no lee nada (lo de adentro ya está leído).
 */
function LaTomaEnElCuerpo({ tomas, hoy, href }: { tomas: Parameters<typeof tomasDeLaComposicion>[0]; hoy: string; href: HrefDeAntropometria }) {
  const [abierto, setAbierto] = useState(false);
  const dos = tomasDeLaComposicion(tomas, (c) => diaDelAnioEnCurso(c, hoy));
  if (!dos) return null;
  const cuantas = dos.ultima.valores.size;
  const detalle = `${dos.ultima.texto}${dos.anterior ? ` frente al ${dos.anterior.texto}` : ''} · ${cuantas === 1 ? 'una medida' : `${numero(cuantas, 0)} medidas`}`;
  return (
    <div className="vg-toma-en-el-cuerpo">
      <button type="button" className="vg-boton-tarjeta" aria-haspopup="dialog" onClick={() => setAbierto(true)}>
        <span className="vg-boton-tarjeta__icono" aria-hidden="true">
          <Icono nombre="antropometria" tamano={24} />
        </span>
        <span className="vg-boton-tarjeta__texto">
          <strong>Ver la toma en el cuerpo</strong>
          <span className="tenue">{detalle}</span>
        </span>
        <Icono nombre="derecha" tamano={18} />
      </button>
      <Panel abierto={abierto} titulo="La última toma en el cuerpo" onCerrar={() => setAbierto(false)}>
        <div className="pieza-del-area__cuerpo pieza-del-area__cuerpo--en-el-panel">
          <SiluetaDeLasTomas ultima={dos.ultima} anterior={dos.anterior} href={href} />
        </div>
      </Panel>
    </div>
  );
}
// ─── Un área sin nada registrado, la tarjeta y las acciones ───────────────────────────────────────

/**
 * Un área todavía sin nada registrado (ni objetivo, ni plan, ni registros): lo que hay que hacer es empezar el plan. Desde
 * TB-10, los tres pasos en miniatura (R-8), con el que toca a la vista; el botón lleva al Plan del área, donde están los
 * formularios (DL-145). Para saber si ya hay una evaluación, una lectura más por área sin plan (A15 de la propuesta). Si
 * esa lectura falla, quedan las palabras de antes y el botón.
 */
function EmpezarElPlan({ area, href }: { area: 'NUTRICION' | 'ENTRENAMIENTO'; href: string }) {
  const { token, asesoradoId } = useSeguimiento();
  const { lectura } = useLectura<{ readonly data: readonly { readonly occurredAt: string }[] }>(
    `evaluaciones|${area}|${asesoradoId}`,
    () => (area === 'NUTRICION' ? api.listarEvaluaciones(token, asesoradoId) : api.listarEvaluacionesDeEntrenamiento(token, asesoradoId)),
    area === 'NUTRICION' ? 'NUTRITION' : 'TRAINING',
  );
  if (lectura.tipo === 'error' || lectura.tipo === 'no-disponible') {
    return (
      <div className="area__fila area__fila--vacia area__sin-datos">
        <p className="tenue">{COPY_VINCULO.sinDatosTodavia}</p>
        <Enlace className="boton boton--secundario" href={href}>
          <Icono nombre="plan" tamano={18} />
          {COPY_PRIMER_PLAN.titulo}
        </Enlace>
      </div>
    );
  }
  const ultima = lectura.tipo === 'listo' ? ([...lectura.datos.data].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))[0] ?? null) : undefined;
  return (
    <div className="area__fila area__fila--vacia">
      <PrimerPlanEnMiniatura evaluacion={ultima === undefined ? null : ultima ? diaSinElAnioEnCurso(ultima.occurredAt) : false} href={href} />
    </div>
  );
}

/**
 * Lo que dentro de una tarjeta es un control propio: tocarlo hace lo suyo en la pantalla y no lleva al área. Las semanas de
 * los gráficos tienen `tabindex`; un plegable abierto (su resumen y su contenido) y el panel lateral, también cuentan.
 */
const CONTROLES_DE_LA_TARJETA = 'a, button, summary, details, input, select, textarea, label, dialog, [role="button"], [tabindex]';

/**
 * Una tarjeta que se toca entera (pedido de Elián del 2026-12-03): un clic en cualquier parte que no sea un control lleva
 * al área. Con teclado y con lector de pantalla, el enlace es el título (el patrón del «clic redundante» de la tarjeta:
 * un solo enlace real, sin anidar controles); el clic en el resto de la tarjeta repite ese enlace, así pasa por la misma
 * guardia de salida y respeta Ctrl o Cmd (pestaña nueva). Si el clic terminó de seleccionar texto, no navega.
 */
function Tarjeta({ area, abrir, children }: { area: AreaDelResumen; abrir: string; children: ReactNode }) {
  const id = useId();
  const enlace = useRef<HTMLAnchorElement>(null);
  const alTocar = (e: MouseEvent<HTMLElement>) => {
    const destino = e.target as Element;
    if (e.defaultPrevented || e.button !== 0 || !e.currentTarget.contains(destino)) return;
    if (destino.closest(CONTROLES_DE_LA_TARJETA)) return;
    if ((window.getSelection()?.toString() ?? '').trim().length > 0) return;
    enlace.current?.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey }));
  };
  return (
    <section className="area area--tocable" data-area={area} aria-labelledby={`${id}-titulo`} onClick={alTocar}>
      <header className="area__cabecera">
        <h2 id={`${id}-titulo`}>
          <Enlace ref={enlace} className="area__titulo-enlace" href={abrir}>
            <span className="area__icono">
              <Icono nombre={ICONO_DEL_AREA[area]} tamano={20} />
            </span>
            {NOMBRE_DEL_AREA[area]}
            <span className="visualmente-oculto"> · abrir el área</span>
          </Enlace>
        </h2>
      </header>
      {children}
    </section>
  );
}

/**
 * La acción del área: preparar su revisión. Solo con un plan vigente (sin plan no hay qué revisar). El botón lleno es
 * uno solo en todo el Resumen, y solo cuando lo que toca es preparar la revisión de esa área, con la misma regla que la
 * cabecera de la ficha (`areaDelBotonLleno`, UX-F03). La fecha la fijó el profesional; BE no decide qué es urgente.
 */
function AccionDeRevisar({ area, resumen, href }: { area: AreaConPlan; resumen: ResumenDeNutricion | ResumenDeEntrenamiento; href: string }) {
  if (!resumen.activePlan) return <div className="area__accion" />;
  // Pedido de Elián del 2026-12-03: al pie de cada tarjeta, el botón principal. Lleva el período de los gráficos de la
  // tarjeta, para adjuntarlos a la revisión con su nota (DL-220).
  return (
    <div className="area__accion">
      <Pista texto={COPY_PISTAS.revision.preparar}>
        <Enlace className="boton boton--primario area__accion-principal" href={href}>
          <Icono nombre="revision" tamano={20} />
          Preparar la revisión de {NOMBRE_DEL_AREA[area]}
        </Enlace>
      </Pista>
    </div>
  );
}

/** El pedido de «Preparar la revisión»: el período de los gráficos de la tarjeta viaja con él (DL-220). */
const conLosGraficos = (eje: EjeDeLasSemanas) => `&preparar=1&graficos-desde=${eje.desde}&graficos-hasta=${eje.hasta}`;

/** Abre la toma en preparación: no guarda ni registra nada hasta que se confirme allá. */
function AccionDeTomar({ href }: { href: string }) {
  return (
    <div className="area__accion">
      <Enlace className="boton boton--secundario area__accion-principal" href={href}>
        <Icono nombre="mas" tamano={20} />
        Preparar una toma
      </Enlace>
    </div>
  );
}

// ─── DL-220: un gráfico de la tarjeta fuera de la ficha (adjunto a una revisión) ───────────────────────────────────────

type ObjetivoEfectivoDelAdjunto = Extract<Awaited<ReturnType<typeof api.objetivoEfectivo>>, { ok: true }>['datos'];

/**
 * Un gráfico de la Vista general dentro de `ProveedorDeUnGrafico` (el período con que se adjuntó): las mismas piezas y las
 * mismas lecturas de la tarjeta, con el acceso de hoy. Sin la franja «desde la revisión» (la revisión es esta).
 */
export function GraficoDeLaTarjetaEnPantalla({ chart }: { chart: GraficoDeLaRevision }) {
  const { periodo } = useSeguimiento();
  const hoy = hoyEn();
  const eje = useMemo(() => ejeDeLasSemanas(periodo.desde, periodo.hasta, hoy), [periodo.desde, periodo.hasta, hoy]);
  return chart.startsWith('NUTRITION') ? <AdjuntoDeNutricion chart={chart} eje={eje} hoy={hoy} /> : <AdjuntoDeEntrenamiento chart={chart} eje={eje} />;
}

function AdjuntoDeNutricion({ chart, eje, hoy }: { chart: GraficoDeLaRevision; eje: EjeDeLasSemanas; hoy: string }) {
  const { token, asesoradoId } = useSeguimiento();
  const { lectura, recargar } = useNutricionDeLaVistaGeneral(true);
  const objetivo = useLectura<ObjetivoEfectivoDelAdjunto>(`adjunto-objetivo|${asesoradoId}`, () => api.objetivoEfectivo(token, asesoradoId), 'NUTRITION');
  const energia = lectura?.ENERGY;
  const datos = useMemo(() => (lectura && energia?.tipo === 'lista' ? datosDeNutricion(lectura, eje, hoy) : null), [lectura, energia, eje, hoy]);
  if (!lectura || !energia || energia.tipo === 'cargando' || objetivo.lectura.tipo === 'cargando') return <Cargando forma="grafico" que="el gráfico adjunto" />;
  if (energia.tipo === 'error') return <FilasConFalla que="los registros de Nutrición de ese período" motivo={energia.motivo} onReintentar={recargar} />;
  if (energia.tipo === 'sin-acceso' || !datos) return <p className="tenue">Nutrición no está disponible con tu acceso actual.</p>;
  const efectivo = objetivo.lectura.tipo === 'listo' ? objetivo.lectura.datos.data.objective : null;
  const macros: MacrosDelObjetivo = efectivo ? { estado: 'listos', valor: efectivo.macronutrientDistribution } : null;
  const objetivoKcal = efectivo?.estimatedEnergyRequirement?.value ?? null;
  if (chart === 'NUTRITION_MACRO_SHARE') return <RepartoDeLasKcal datos={datos} macros={macros} objetivoKcal={objetivoKcal} onReintentarMacros={null} />;
  if (chart === 'NUTRITION_MACROS_PER_DAY') return <MacrosPorDia datos={datos} macros={macros} objetivoKcal={objetivoKcal} />;
  return <BandaDeNutricion datos={datos} eje={eje} objetivoKcal={objetivoKcal} corte={null} />;
}

function AdjuntoDeEntrenamiento({ chart, eje }: { chart: GraficoDeLaRevision; eje: EjeDeLasSemanas }) {
  const { lectura, recargar } = useEntrenamientoDeLaVistaGeneral(chart !== 'TRAINING_STRENGTH');
  const disponibles = useDisponibles();
  const { fuerza, recargar: recargarFuerza } = useFuerzaDeLaVistaGeneral(disponibles.cargando ? null : disponibles.ejercicios, chart === 'TRAINING_STRENGTH');
  const semanas = useMemo(() => (lectura.tipo === 'lista' ? semanasDeEntrenamiento(eje, lectura.datos) : null), [lectura, eje]);
  if (chart === 'TRAINING_STRENGTH') return <FuerzaEstimada fuerza={disponibles.cargando ? null : fuerza} eje={eje} onReintentar={recargarFuerza} />;
  if (lectura.tipo === 'cargando') return <Cargando forma="grafico" que="el gráfico adjunto" />;
  if (lectura.tipo === 'error') return <FilasConFalla que="las sesiones de ese período" motivo={lectura.motivo} onReintentar={recargar} />;
  if (lectura.tipo === 'sin-acceso' || !semanas) return <p className="tenue">Entrenamiento no está disponible con tu acceso actual.</p>;
  if (chart === 'TRAINING_SETS_BY_ZONE') return <AnilloDeLasZonas datos={lectura.datos} />;
  return <BandaDeEntrenamiento semanas={semanas} eje={eje} corte={null} />;
}

/** DL-240 (crítica 9): sin reparto, qué le falta a la última toma y un botón para ir a ella. */
function FaltaParaRepartir({ tomas, fecha, onAbrirToma }: { tomas: readonly TomaDeLaComposicion[]; fecha: (c: string) => string; onAbrirToma: (evaluationId: string) => void }) {
  const falta = loQueLeFaltaParaRepartir(tomas);
  if (!falta) return <p className="vg-nota">Sin tomas en el período.</p>;
  return (
    <div className="vg-nota falta-para-repartir" data-falta-para-repartir>
      <p>{textoDeLoQueLeFalta(falta, fecha)}</p>
      <button type="button" className="boton boton--secundario boton--compacto" onClick={() => onAbrirToma(falta.evaluacionId)}>
        Ir a la toma
      </button>
    </div>
  );
}