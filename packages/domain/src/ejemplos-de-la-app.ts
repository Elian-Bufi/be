/**
 * Los ejemplos de los vacíos en la app de la persona (DL-211, la parte de la app; decisión de Dirección del
 * 2026-12-02). Siguen las reglas de `ejemplos.ts`, del que toman la marca, el prefijo y las fechas:
 * - **Solo ante un vacío confirmado**, debajo del aviso que ya existe, atenuados, con la marca «Ejemplo», sin poder
 *   tocarse y sin viajar nunca a la API (los identificadores empiezan con `ejemplo-`). Eso lo hacen la pantalla y la
 *   pieza `Ejemplo` de la app (`apps/mobile/src/ejemplo.tsx`); acá no hay estado.
 * - **Con forma de respuesta de la API** y validados con sus mismos esquemas (`ejemplos-de-la-app.test.ts`): la app los
 *   dibuja con su lógica de siempre (las fichas de Inicio, la medida destacada, el gráfico chico).
 * - **Contenido real de BE antes que inventado:** las opciones del plan son recetas del Recetario de BE y los ejercicios,
 *   del catálogo de BE (los mismos nombres que `plantillas-de-be.ts`). Lo inventado lleva «(ejemplo)» en el nombre.
 * - **Los mismos números que la muestra de la portada** (2/12): unos 2.000 kcal por día, tres sesiones por semana y el
 *   peso que baja de 68,9 a 67,4 kg en dos meses. Ninguno califica: sin porcentajes, rachas ni colores que juzguen.
 * - **Las fechas salen de «hoy»**, el día de la API: el ejemplo se ve al día el día que se mire.
 * Son datos de salud de ejemplo: van solo en la app. La web de la persona no los muestra (DL-025).
 */
import { conMarcaDeEjemplo, PREFIJO_DE_EJEMPLO, sumarDiasAlDiaCivil } from './ejemplos';
import type { SesionDeOcurrencia } from './contratos-entrenamiento';
import type { EvolucionResponse } from './contratos-antropometria';
import type { HoyConOpcionesResponse, OpcionConMacros, RegistroDeComida } from './contratos-registro-de-comidas';
import type { DiaDelRegistro } from './contratos-registro-diario';

/** Lo que va después de «Así se va a ver cuando…», en cada vacío de la app. */
export const CUANDO_EN_LA_APP = {
  entrenamiento: 'tu profesional de entrenamiento active tu plan',
  nutricion: 'tu profesional de Nutrición active tu plan',
  mediciones: 'tu profesional registre tu primera toma',
  sesiones: 'registres tus sesiones',
  registroDiario: 'cargues tus pasos, tu peso o tus horas de sueño',
} as const;

const ZONA = 'America/Argentina/Buenos_Aires';
const id = (resto: string): string => `${PREFIJO_DE_EJEMPLO}${resto}`;
/** Un instante de ese día a esa hora de Buenos Aires (UTC−3). */
const aLas = (fecha: string, horaLocal: number, minutos = 0): string => `${fecha}T${String(horaLocal + 3).padStart(2, '0')}:${String(minutos).padStart(2, '0')}:00Z`;

// ─── Nutrición: un día de plan con cuatro comidas, del Recetario de BE ───────────────────────────────

const valor = (v: number) => ({ value: String(v), missing: [] });
const nutrientes = (kcal: number, hc: number, grasas: number, proteinas: number, fibra: number) => ({
  energyKcal: valor(kcal),
  carbohydrateG: valor(hc),
  fatG: valor(grasas),
  proteinG: valor(proteinas),
  fiberG: valor(fibra),
});

/** Cada comida con sus opciones: el nombre es el de la receta del Recetario de BE, y sus macros, los del plan. */
const COMIDAS_DE_EJEMPLO = [
  {
    clave: 'desayuno',
    nombre: 'Desayuno',
    opciones: [
      { nombre: 'Avena cocida con banana y canela', macros: nutrientes(410, 68, 9, 15, 7) },
      { nombre: 'Tostadas integrales con palta y huevo', macros: nutrientes(430, 38, 22, 19, 9) },
    ],
  },
  {
    clave: 'almuerzo',
    nombre: 'Almuerzo',
    opciones: [
      { nombre: 'Milanesa de carne al horno con puré de calabaza', macros: nutrientes(640, 62, 18, 52, 6) },
      { nombre: 'Bife a la plancha con papas al horno y ensalada', macros: nutrientes(660, 58, 22, 50, 7) },
      { nombre: 'Merluza al horno con puré de papa y brócoli', macros: nutrientes(560, 60, 12, 46, 8) },
    ],
  },
  {
    clave: 'merienda',
    nombre: 'Merienda',
    opciones: [
      { nombre: 'Yogur natural con granola y frutillas', macros: nutrientes(330, 44, 11, 13, 4) },
      { nombre: 'Licuado de banana con leche y avena', macros: nutrientes(350, 56, 8, 14, 4) },
    ],
  },
  {
    clave: 'cena',
    nombre: 'Cena',
    opciones: [
      { nombre: 'Wok de pollo con verduras y arroz', macros: nutrientes(610, 70, 14, 44, 6) },
      { nombre: 'Guiso de lentejas con verduras', macros: nutrientes(560, 82, 9, 28, 16) },
      { nombre: 'Tarta de acelga con ensalada de tomate', macros: nutrientes(540, 48, 28, 22, 8) },
    ],
  },
] as const;

const PLAN_DE_EJEMPLO = id('plan-de-nutricion');
const DIA_DE_EJEMPLO = id('dia-habitual');

function opcion(comida: string, n: number, o: (typeof COMIDAS_DE_EJEMPLO)[number]['opciones'][number]): OpcionConMacros {
  return { optionId: id(`${comida}-opcion-${n}`), label: o.nombre, order: n, recipe: null, image: null, items: [], planned: o.macros };
}

/** Un registro de la primera opción de una comida, a esa hora. */
function registro(hoy: string, comida: (typeof COMIDAS_DE_EJEMPLO)[number], horaLocal: number, minutos: number): RegistroDeComida {
  const cuando = aLas(hoy, horaLocal, minutos);
  return {
    recordId: id(`registro-${comida.clave}`),
    version: 'v1',
    kind: 'PLAN_OPTION',
    planId: PLAN_DE_EJEMPLO,
    localDate: hoy,
    timeZone: ZONA,
    occurredAt: cuando,
    recordedAt: cuando,
    dayTypeId: DIA_DE_EJEMPLO,
    meal: { mealId: id(comida.clave), label: comida.nombre },
    option: opcion(comida.clave, 1, comida.opciones[0]),
    consumption: null,
    consumed: null,
    observation: null,
    description: null,
    approximateQuantity: null,
    evidence: [],
    annulment: null,
  };
}

/**
 * El día de hoy con un plan de Nutrición de ejemplo (API-ING-01): cuatro comidas con dos o tres opciones cada una, y el
 * desayuno y el almuerzo ya registrados, así se ve también cómo queda lo registrado y cuál sigue.
 */
export function hoyDeNutricionDeEjemplo(hoy: string): HoyConOpcionesResponse {
  const [desayuno, almuerzo] = COMIDAS_DE_EJEMPLO;
  const records = [registro(hoy, desayuno, 8, 10), registro(hoy, almuerzo, 13, 5)];
  return {
    data: {
      date: hoy,
      timeZone: ZONA,
      planState: 'AVAILABLE',
      plan: { planId: PLAN_DE_EJEMPLO, version: 'v1', activatedAt: aLas(sumarDiasAlDiaCivil(hoy, -20), 10) },
      dayTypes: [{ dayTypeId: DIA_DE_EJEMPLO, label: 'Día habitual', order: 1 }],
      selectedDayTypeId: DIA_DE_EJEMPLO,
      meals: COMIDAS_DE_EJEMPLO.map((c, i) => ({
        mealId: id(c.clave),
        label: c.nombre,
        order: i + 1,
        options: c.opciones.map((o, n) => opcion(c.clave, n + 1, o)),
        recordId: records.find((r) => r.meal?.mealId === id(c.clave))?.recordId ?? null,
      })),
      records,
    },
  };
}

// ─── Entrenamiento: «Piernas A (ejemplo)», con ejercicios del catálogo de BE ────────────────────────

const serie = (setIndex: number, min: number, max: number) => ({ setIndex, repetitions: min === max ? { value: min } : { min, max }, note: null, setKind: 'WORKING' as const });
const series = (cuantas: number, min: number, max: number) => Array.from({ length: cuantas }, (_, i) => serie(i + 1, min, max));
const rir = (v: number) => ({ criterion: 'RIR' as const, target: { value: v, reference: null } });

/**
 * Una sesión de ejemplo (la forma de API-TRN-14): sentadilla trasera 4 × 6–8, peso muerto rumano 3 × 8–10 y sentadilla
 * búlgara 3 × 10, con RIR 2. Los nombres son los del catálogo de BE; la sesión lleva «(ejemplo)».
 */
export function sesionDeEjemplo(): SesionDeOcurrencia {
  const ejercicio = (n: number, wger: string, nombre: string, sets: ReturnType<typeof series>, esfuerzo: number | null) => ({
    prescriptionId: id(`piernas-a-${n}`),
    order: n,
    exerciseId: id(`ejercicio-${wger}`),
    exerciseVersionId: id(`ejercicio-${wger}-v1`),
    exerciseName: nombre,
    sets,
    intensity: esfuerzo === null ? null : rir(esfuerzo),
    suggestedLoad: null,
    professionalParameters: [],
    note: null,
  });
  return {
    sessionId: id('piernas-a'),
    label: conMarcaDeEjemplo('Piernas A'),
    order: 1,
    instructions: null,
    prescriptions: [
      ejercicio(1, '615', 'Sentadilla trasera con barra', series(4, 6, 8), 2),
      ejercicio(2, '507', 'Peso muerto rumano con barra', series(3, 8, 10), 2),
      ejercicio(3, '1706', 'Sentadilla búlgara con mancuernas', series(3, 10, 10), null),
    ],
    blockId: id('fase-1'),
    blockLabel: 'Fase 1',
    microcycleId: null,
    microcycleLabel: null,
  };
}

/** Las tres sesiones del plan de ejemplo, en el orden en que se repiten. */
export const SESIONES_DEL_PLAN_DE_EJEMPLO = [conMarcaDeEjemplo('Piernas A'), conMarcaDeEjemplo('Torso A'), conMarcaDeEjemplo('Piernas B')] as const;

/**
 * Los días con una sesión realizada de ejemplo, de los últimos `dias` hasta hoy inclusive: lunes, miércoles y viernes,
 * de la más vieja a la más nueva. La tira de la semana, la actividad de 30 días y «Tu historial» salen de acá, así se
 * cuentan igual en todos lados.
 */
export function diasConSesionDeEjemplo(hoy: string, dias: number): readonly string[] {
  const fechas: string[] = [];
  for (let n = dias - 1; n >= 0; n--) {
    const fecha = sumarDiasAlDiaCivil(hoy, -n);
    const dia = new Date(`${fecha}T12:00:00Z`).getUTCDay();
    if (dia === 1 || dia === 3 || dia === 5) fechas.push(fecha);
  }
  return fechas;
}

/** Las últimas `cuantas` sesiones realizadas de ejemplo, de la más nueva a la más vieja, con el nombre de su sesión. */
export function sesionesRegistradasDeEjemplo(hoy: string, cuantas = 3): readonly { readonly id: string; readonly fecha: string; readonly sesion: string }[] {
  const fechas = diasConSesionDeEjemplo(hoy, 21);
  return fechas
    .map((fecha, i) => ({ id: id(`sesion-${fecha}`), fecha, sesion: SESIONES_DEL_PLAN_DE_EJEMPLO[i % SESIONES_DEL_PLAN_DE_EJEMPLO.length]! }))
    .reverse()
    .slice(0, cuantas);
}

// ─── Inicio · «Hoy»: el registro diario ─────────────────────────────────────────────────────────

/**
 * Un día del registro diario de ejemplo (la forma de API-DIA-01): pasos, el peso de la balanza y las horas de sueño, los
 * tres cargados. El peso es el mismo de la última toma de ejemplo; ninguno califica (ni metas ni «bien»).
 */
export function diaDelRegistroDeEjemplo(hoy: string): DiaDelRegistro {
  return { date: hoy, version: 'v1', steps: 8400, weightKg: 67.4, sleepHours: 7.5, provenance: 'SELF_REPORTED', recordedAt: aLas(hoy, 8, 30) };
}

// ─── Antropometría: el peso en tres tomas ────────────────────────────────────────────────────────

/** El peso de ejemplo, de la toma más vieja a la más nueva, y cuántos días antes de hoy fue cada una. */
export const PESO_DE_EJEMPLO = [
  { diasAntes: 56, kg: 68.9 },
  { diasAntes: 28, kg: 68.1 },
  { diasAntes: 7, kg: 67.4 },
] as const;

/**
 * «Mi evolución» de ejemplo (API-ANT-06 propia): el peso en tres tomas de los últimos 90 días, con el mismo protocolo, así
 * se puede comparar cada una con la anterior. Sin huecos inventados ni valores arrastrados (`honesty`).
 */
export function evolucionDeEjemplo(hoy: string): EvolucionResponse {
  const grupo = id('grupo-peso');
  return {
    data: {
      adviseeId: id('persona'),
      period: { start: sumarDiasAlDiaCivil(hoy, -89), end: hoy, timeZone: ZONA },
      metrics: [
        {
          metricCode: 'peso',
          series: PESO_DE_EJEMPLO.map((p, i) => {
            const fecha = sumarDiasAlDiaCivil(hoy, -p.diasAntes);
            return {
              occurredAt: aLas(fecha, 9),
              recordedAt: aLas(fecha, 9, 20),
              value: p.kg,
              unit: 'kg',
              sourceEvaluationId: id(`toma-${i + 1}`),
              sourceId: id(`peso-${i + 1}`),
              dataClass: 'MEASURED' as const,
              comparabilityGroup: grupo,
              correctionState: 'EFFECTIVE' as const,
              incomparableWithPrevious: [],
            };
          }),
          gaps: [],
          comparability: { groups: [{ comparabilityGroup: grupo, protocolVersionId: id('protocolo-v1'), protocolName: conMarcaDeEjemplo('Protocolo'), methodVersionId: null, unit: 'kg' }] },
        },
      ],
      partialView: false,
      honesty: { interpolated: false, imputed: false, carriedForward: false },
    },
  };
}
