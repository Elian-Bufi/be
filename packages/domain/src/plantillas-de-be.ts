/**
 * DL-199 (WP-EDITOR-ENTRENAMIENTO-TANDA-3, ET3-01 a ET3-06) · **las Plantillas de BE** de Entrenamiento: planes completos,
 * con su planificación (fases por semanas, aproximaciones, progresión e intensidad), que BE ofrece a todos los profesionales
 * de Entrenamiento, como el Recetario de BE en Nutrición (DL-191).
 * - **Son datos versionados de BE** (ET3-D01): cada una tiene su clave y su número de versión; corregirla es una versión nueva,
 *   nunca reescribir una versión ya publicada. Administración decide si cada una se ofrece o se retira (API-TPB-03 y 04).
 *   **DL-212 (pedido de Dirección del 2026-12-02, a ratificar; reemplaza la parte de ET3-D01 que dejaba el contenido en el
 *   código):** las plantillas viven en la base (`plantilla_de_be` y `version_de_plantilla_de_be`) y Administración las da
 *   de alta y emite versiones nuevas (API-TPB-05 y 06). `PLANTILLAS_DE_BE` queda como la fuente de la siembra (migración
 *   20261203120000) y de las pruebas.
 * - **Son una propuesta, a validar por Dirección** (ET3-D02): el estado `PROPOSAL` queda en los datos, pero la pantalla
 *   no lo muestra (pasada final A2): el profesional ve «Plantilla de BE», sin insignia ni nombres propios.
 * - **Nombran los ejercicios por su número de wger** (el catálogo base de DL-141): al aplicarlas, BE busca la versión vigente
 *   de cada uno en el catálogo de ese entorno. Lo que no está, no entra, y se dice (ET3-D05).
 * - **Las cargas van en % RM** en los ejercicios principales; al aplicarla a una persona, BE resuelve cada carga con el 1RM de
 *   referencia de esa persona (DL-198) y, si no lo tiene, lo dice y deja la carga para completar (ET3-D03). Los accesorios van
 *   sin intensidad, con repeticiones y la carga «Sin indicar» (ET3-D04).
 */
import type { EstructuraDePlanDeEntrenamientoEntrada, IntensidadDelPlan, PasoDeRedondeo, ProgresionDeLaFase } from './contratos-entrenamiento';
import type { PlanificacionDeLaPlantilla } from './contratos-plantillas';
import type { ContenidoDePlantillaDeBe, EstadoDePlantillaDeBe, PlantillaDeBeApi } from './contratos-plantillas-de-be';
import { numero } from './formato-numeros';
import { progresionEnPalabras } from './progresiones';
import { implementoDelEjercicio, pasoPorOmision, porcentajesPara, seriesDeAproximacion } from './planificacion-del-plan';
import { cargaDelPorcentajeDe, unoRMEnUnRenglon, type UnoRMVigente } from './repeticion-maxima';

/** Cómo reparte el entrenamiento: lo que el profesional busca al elegir (ET3-01). */
export type DivisionDeLaPlantillaDeBe = 'FULL_BODY' | 'UPPER_LOWER' | 'PUSH_PULL_LEGS' | 'BODY_PART_SPLIT';

export const NOMBRE_DE_LA_DIVISION: Readonly<Record<DivisionDeLaPlantillaDeBe, string>> = {
  FULL_BODY: 'Cuerpo completo',
  UPPER_LOWER: 'Torso y pierna',
  PUSH_PULL_LEGS: 'Empuje, tracción y pierna',
  BODY_PART_SPLIT: 'Por grupo muscular',
};

/**
 * Un ejercicio de la plantilla: su número de wger (las de la semilla) o, desde DL-212, su identidad en el catálogo de todos
 * (`exerciseId`, lo que elige Administración: así entra también un ejercicio que cargó Administración); uno de los dos. Más
 * el nombre con el que se lo escribió y lo que se pide.
 */
export interface EjercicioDeLaPlantillaDeBe {
  readonly wger?: string;
  readonly exerciseId?: string;
  /** El nombre del catálogo base, para leer la plantilla sin la base (la pantalla muestra el del catálogo vigente). */
  readonly nombre: string;
  readonly series: number;
  readonly repeticiones: number | { readonly min: number; readonly max: number };
  /** El % RM de las series efectivas; `null`: un accesorio, sin intensidad (ET3-D04). */
  readonly porcentaje: number | null;
  readonly descanso: number;
  /** Cuántas aproximaciones «Por %» lleva (solo los de % RM). */
  readonly aproximaciones?: number;
}

export interface SesionDeLaPlantillaDeBe {
  readonly nombre: string;
  readonly ejercicios: readonly EjercicioDeLaPlantillaDeBe[];
}

export interface FaseDeLaPlantillaDeBe {
  readonly nombre: string;
  readonly proposito: string;
  readonly semanas: number;
  readonly sesiones: readonly SesionDeLaPlantillaDeBe[];
  /** La progresión de la fase (EE-D30), sobre los ejercicios en % RM. */
  readonly progresion: Pick<ProgresionDeLaFase, 'model' | 'loadStep' | 'repStep' | 'repRange' | 'waves' | 'deload'> | null;
}

export interface PlantillaDeBe {
  readonly clave: string;
  readonly version: number;
  readonly nombre: string;
  readonly descripcion: string;
  readonly division: DivisionDeLaPlantillaDeBe;
  readonly diasPorSemana: number;
  /** Los días que se sugieren, en palabras (los elige el profesional en «Días de la semana»). */
  readonly diasSugeridos: string;
  readonly intensidad: IntensidadDelPlan;
  readonly fases: readonly FaseDeLaPlantillaDeBe[];
}

// ─── Los ejercicios del catálogo base que usan (número de wger y nombre de BE) ───────────────────────────────

const SENTADILLA = { wger: '615', nombre: 'Sentadilla trasera con barra' } as const;
const PRESS_BANCA = { wger: '73', nombre: 'Press de banca plano con barra' } as const;
const REMO_BARRA = { wger: '83', nombre: 'Remo inclinado con barra, agarre prono' } as const;
const PESO_MUERTO = { wger: '184', nombre: 'Peso muerto convencional' } as const;
const RUMANO = { wger: '507', nombre: 'Peso muerto rumano con barra' } as const;
const PRESS_HOMBROS = { wger: '566', nombre: 'Press de hombros con barra' } as const;
const PRESS_INCLINADO_MANCUERNAS = { wger: '537', nombre: 'Press inclinado con mancuernas' } as const;
const JALON = { wger: '355', nombre: 'Jalón al pecho' } as const;
const REMO_POLEA = { wger: '394', nombre: 'Remo sentado en polea baja' } as const;
const DOMINADAS = { wger: '475', nombre: 'Dominadas con agarre prono' } as const;
const PRENSA = { wger: '371', nombre: 'Prensa de piernas' } as const;
const HIP_THRUST = { wger: '294', nombre: 'Hip thrust con barra' } as const;
const BULGARA = { wger: '1706', nombre: 'Sentadilla búlgara con mancuernas' } as const;
const CURL_FEMORAL = { wger: '365', nombre: 'Curl femoral acostado' } as const;
const EXTENSION_CUADRICEPS = { wger: '369', nombre: 'Extensión de cuádriceps en máquina' } as const;
const GEMELOS = { wger: '622', nombre: 'Elevación de talones de pie' } as const;
const LATERALES = { wger: '348', nombre: 'Elevaciones laterales con mancuernas' } as const;
const FACE_PULL = { wger: '222', nombre: 'Face pull en polea' } as const;
const APERTURAS = { wger: '135', nombre: 'Aperturas en máquina' } as const;
const FONDOS = { wger: '194', nombre: 'Fondos en paralelas' } as const;
const CURL_BARRA = { wger: '91', nombre: 'Curl de bíceps con barra' } as const;
const CURL_MARTILLO = { wger: '272', nombre: 'Curl martillo con mancuernas' } as const;
const TRICEPS_POLEA = { wger: '659', nombre: 'Extensión de tríceps en polea' } as const;
const PRESS_FRANCES = { wger: '246', nombre: 'Press francés con barra Z' } as const;
const PALLOF = { wger: '1194', nombre: 'Press Pallof' } as const;

type Base = { readonly wger: string; readonly nombre: string };
/** Un principal: en % RM, con sus aproximaciones y un descanso largo. */
const principal = (e: Base, series: number, repeticiones: EjercicioDeLaPlantillaDeBe['repeticiones'], porcentaje: number, aproximaciones = 3, descanso = 150): EjercicioDeLaPlantillaDeBe => ({
  ...e,
  series,
  repeticiones,
  porcentaje,
  descanso,
  aproximaciones,
});
/** Un accesorio: sin intensidad, con repeticiones; la carga la completa el profesional. */
const accesorio = (e: Base, series: number, repeticiones: EjercicioDeLaPlantillaDeBe['repeticiones'], descanso = 90): EjercicioDeLaPlantillaDeBe => ({ ...e, series, repeticiones, porcentaje: null, descanso });

const lineal = (loadStep: number, deload: ProgresionDeLaFase['deload'] = null): FaseDeLaPlantillaDeBe['progresion'] => ({ model: 'LINEAR', loadStep, repStep: null, repRange: null, waves: null, deload });
const doble = (min: number, max: number, loadStep: number): FaseDeLaPlantillaDeBe['progresion'] => ({ model: 'DOUBLE', loadStep, repStep: null, repRange: { min, max }, waves: null, deload: null });
const descargaEn = (week: number): ProgresionDeLaFase['deload'] => ({ week, mode: 'LOAD', workingLoadShare: 85, setsRemoved: 1 });

/**
 * Las cuatro de la semilla (ET3-D02): **propuesta de BE, a validar por Elián.** Criterio: lo clásico de un gimnasio
 * argentino, con barra, mancuernas, poleas y máquinas comunes; los principales en % RM (del 65 al 82 %), con dos o tres
 * aproximaciones; dos fases (una de base y otra más pesada), progresión lineal o doble y una semana de descarga.
 */
export const PLANTILLAS_DE_BE: readonly PlantillaDeBe[] = [
  {
    clave: 'BE-CUERPO-COMPLETO',
    version: 1,
    nombre: 'Cuerpo completo · 3 días',
    descripcion: 'Tres sesiones de cuerpo entero (A, B y C): un empuje, una tracción y una pierna en cada una. Para quien empieza o vuelve, o tiene tres días.',
    division: 'FULL_BODY',
    diasPorSemana: 3,
    diasSugeridos: 'lun · mié · vie',
    intensidad: 'PERCENT_RM',
    fases: [
      {
        nombre: 'Base',
        proposito: 'Aprender los movimientos y sumar trabajo de a poco.',
        semanas: 4,
        progresion: lineal(2.5),
        sesiones: [
          { nombre: 'Cuerpo completo A', ejercicios: [principal(SENTADILLA, 3, 10, 65), principal(PRESS_BANCA, 3, 10, 65), accesorio(REMO_POLEA, 3, 12), accesorio(PALLOF, 3, 12, 60)] },
          { nombre: 'Cuerpo completo B', ejercicios: [principal(RUMANO, 3, 10, 60), principal(PRESS_HOMBROS, 3, 10, 60), accesorio(JALON, 3, 12), accesorio(LATERALES, 3, 15, 60)] },
          { nombre: 'Cuerpo completo C', ejercicios: [accesorio(PRENSA, 3, 12, 120), accesorio(PRESS_INCLINADO_MANCUERNAS, 3, 10), principal(REMO_BARRA, 3, 10, 60), accesorio(CURL_FEMORAL, 3, 12)] },
        ],
      },
      {
        nombre: 'Fuerza',
        proposito: 'Más carga y menos repeticiones en los principales. La última semana, descarga.',
        semanas: 4,
        progresion: lineal(2.5, descargaEn(4)),
        sesiones: [
          { nombre: 'Cuerpo completo A', ejercicios: [principal(SENTADILLA, 4, 6, 77, 3, 180), principal(PRESS_BANCA, 4, 6, 77, 3, 180), accesorio(REMO_POLEA, 3, 10), accesorio(PALLOF, 3, 12, 60)] },
          { nombre: 'Cuerpo completo B', ejercicios: [principal(RUMANO, 4, 8, 70), principal(PRESS_HOMBROS, 4, 6, 75, 3, 180), accesorio(JALON, 3, 10), accesorio(LATERALES, 3, 15, 60)] },
          { nombre: 'Cuerpo completo C', ejercicios: [accesorio(PRENSA, 3, 10, 120), accesorio(PRESS_INCLINADO_MANCUERNAS, 3, 8), principal(REMO_BARRA, 4, 8, 70), accesorio(CURL_FEMORAL, 3, 10)] },
        ],
      },
    ],
  },
  {
    clave: 'BE-TORSO-PIERNA',
    version: 1,
    nombre: 'Torso y pierna · 4 días',
    descripcion: 'Dos sesiones de torso y dos de pierna por semana: cada grupo, dos veces. Para quien ya entrena y tiene cuatro días.',
    division: 'UPPER_LOWER',
    diasPorSemana: 4,
    diasSugeridos: 'lun · mar · jue · vie',
    intensidad: 'PERCENT_RM',
    fases: [
      {
        nombre: 'Acumulación',
        proposito: 'Series de 8 en los principales para sumar trabajo semana a semana.',
        semanas: 5,
        progresion: lineal(2.5),
        sesiones: [
          { nombre: 'Torso A', ejercicios: [principal(PRESS_BANCA, 4, 8, 70), principal(REMO_BARRA, 4, 8, 70), accesorio(PRESS_INCLINADO_MANCUERNAS, 3, 10), accesorio(JALON, 3, 10), accesorio(TRICEPS_POLEA, 3, 12, 60), accesorio(CURL_BARRA, 3, 12, 60)] },
          { nombre: 'Pierna A', ejercicios: [principal(SENTADILLA, 4, 8, 70, 3, 180), principal(RUMANO, 3, 10, 65), accesorio(PRENSA, 3, 12, 120), accesorio(CURL_FEMORAL, 3, 12), accesorio(GEMELOS, 4, 12, 60)] },
          { nombre: 'Torso B', ejercicios: [principal(PRESS_HOMBROS, 4, 8, 68), accesorio(DOMINADAS, 4, 8, 120), accesorio(REMO_POLEA, 3, 10), accesorio(LATERALES, 3, 15, 60), accesorio(FACE_PULL, 3, 15, 60)] },
          { nombre: 'Pierna B', ejercicios: [principal(PESO_MUERTO, 4, 6, 72, 3, 180), principal(HIP_THRUST, 3, 10, 70), accesorio(BULGARA, 3, 10), accesorio(EXTENSION_CUADRICEPS, 3, 12, 60), accesorio(PALLOF, 3, 12, 60)] },
        ],
      },
      {
        nombre: 'Intensificación',
        proposito: 'Series de 5 más pesadas en los principales. La última semana, descarga.',
        semanas: 3,
        progresion: lineal(2.5, descargaEn(3)),
        sesiones: [
          { nombre: 'Torso A', ejercicios: [principal(PRESS_BANCA, 4, 5, 80, 3, 180), principal(REMO_BARRA, 4, 6, 77), accesorio(PRESS_INCLINADO_MANCUERNAS, 3, 8), accesorio(JALON, 3, 8), accesorio(TRICEPS_POLEA, 3, 10, 60), accesorio(CURL_BARRA, 3, 10, 60)] },
          { nombre: 'Pierna A', ejercicios: [principal(SENTADILLA, 4, 5, 80, 3, 180), principal(RUMANO, 3, 8, 70), accesorio(PRENSA, 3, 10, 120), accesorio(CURL_FEMORAL, 3, 10), accesorio(GEMELOS, 4, 10, 60)] },
          { nombre: 'Torso B', ejercicios: [principal(PRESS_HOMBROS, 4, 5, 78, 3, 180), accesorio(DOMINADAS, 4, 6, 120), accesorio(REMO_POLEA, 3, 8), accesorio(LATERALES, 3, 12, 60), accesorio(FACE_PULL, 3, 15, 60)] },
          { nombre: 'Pierna B', ejercicios: [principal(PESO_MUERTO, 4, 4, 82, 3, 180), principal(HIP_THRUST, 3, 8, 75), accesorio(BULGARA, 3, 8), accesorio(EXTENSION_CUADRICEPS, 3, 10, 60), accesorio(PALLOF, 3, 12, 60)] },
        ],
      },
    ],
  },
  {
    clave: 'BE-EMPUJE-TRACCION-PIERNA',
    version: 1,
    nombre: 'Empuje, tracción y pierna · 3 o 6 días',
    descripcion: 'Tres sesiones por patrón: empuje, tracción y pierna. Se hacen una vez por semana (3 días) o dos (6 días).',
    division: 'PUSH_PULL_LEGS',
    diasPorSemana: 3,
    diasSugeridos: 'lun · mié · vie (o de lunes a sábado, dos vueltas)',
    intensidad: 'PERCENT_RM',
    fases: [
      {
        nombre: 'Hipertrofia',
        proposito: 'Doble progresión: primero las repeticiones de 8 a 10; al llegar a 10, más carga.',
        semanas: 6,
        progresion: doble(8, 10, 2.5),
        sesiones: [
          { nombre: 'Empuje', ejercicios: [principal(PRESS_BANCA, 3, { min: 8, max: 10 }, 70), principal(PRESS_HOMBROS, 3, { min: 8, max: 10 }, 65), accesorio(PRESS_INCLINADO_MANCUERNAS, 3, 10), accesorio(LATERALES, 3, 15, 60), accesorio(TRICEPS_POLEA, 3, 12, 60)] },
          { nombre: 'Tracción', ejercicios: [principal(REMO_BARRA, 3, { min: 8, max: 10 }, 70), accesorio(JALON, 3, 10), accesorio(REMO_POLEA, 3, 12), accesorio(FACE_PULL, 3, 15, 60), accesorio(CURL_MARTILLO, 3, 12, 60)] },
          { nombre: 'Pierna', ejercicios: [principal(SENTADILLA, 3, { min: 8, max: 10 }, 70, 3, 180), principal(RUMANO, 3, { min: 8, max: 10 }, 65), accesorio(PRENSA, 3, 12, 120), accesorio(CURL_FEMORAL, 3, 12), accesorio(GEMELOS, 4, 12, 60)] },
        ],
      },
      {
        nombre: 'Fuerza',
        proposito: 'Series de 5 en los principales, lineal. La última semana, descarga.',
        semanas: 3,
        progresion: lineal(2.5, descargaEn(3)),
        sesiones: [
          { nombre: 'Empuje', ejercicios: [principal(PRESS_BANCA, 4, 5, 80, 3, 180), principal(PRESS_HOMBROS, 4, 5, 77, 3, 180), accesorio(PRESS_INCLINADO_MANCUERNAS, 3, 8), accesorio(LATERALES, 3, 12, 60), accesorio(TRICEPS_POLEA, 3, 10, 60)] },
          { nombre: 'Tracción', ejercicios: [principal(REMO_BARRA, 4, 6, 77), accesorio(JALON, 3, 8), accesorio(REMO_POLEA, 3, 10), accesorio(FACE_PULL, 3, 15, 60), accesorio(CURL_MARTILLO, 3, 10, 60)] },
          { nombre: 'Pierna', ejercicios: [principal(SENTADILLA, 4, 5, 80, 3, 180), principal(RUMANO, 3, 6, 75), accesorio(PRENSA, 3, 10, 120), accesorio(CURL_FEMORAL, 3, 10), accesorio(GEMELOS, 4, 10, 60)] },
        ],
      },
    ],
  },
  {
    clave: 'BE-POR-GRUPO-MUSCULAR',
    version: 1,
    nombre: 'Por grupo muscular · 5 días',
    descripcion: 'Una sesión por grupo: pecho, espalda, piernas, hombros y brazos. Cada grupo, una vez por semana con más series.',
    division: 'BODY_PART_SPLIT',
    diasPorSemana: 5,
    diasSugeridos: 'de lunes a viernes',
    intensidad: 'PERCENT_RM',
    fases: [
      {
        nombre: 'Hipertrofia 1',
        proposito: 'Series de 10 a 12 para sumar trabajo por grupo.',
        semanas: 4,
        progresion: lineal(2.5),
        sesiones: [
          { nombre: 'Pecho', ejercicios: [principal(PRESS_BANCA, 4, 10, 67), accesorio(PRESS_INCLINADO_MANCUERNAS, 3, 10), accesorio(APERTURAS, 3, 12, 60), accesorio(FONDOS, 3, 10)] },
          { nombre: 'Espalda', ejercicios: [principal(REMO_BARRA, 4, 10, 65), accesorio(DOMINADAS, 3, 8, 120), accesorio(JALON, 3, 12), accesorio(REMO_POLEA, 3, 12)] },
          { nombre: 'Piernas', ejercicios: [principal(SENTADILLA, 4, 10, 67, 3, 180), principal(RUMANO, 3, 10, 62), accesorio(PRENSA, 3, 12, 120), accesorio(CURL_FEMORAL, 3, 12), accesorio(GEMELOS, 4, 15, 60)] },
          { nombre: 'Hombros', ejercicios: [principal(PRESS_HOMBROS, 4, 10, 62), accesorio(LATERALES, 4, 15, 60), accesorio(FACE_PULL, 3, 15, 60), accesorio(PALLOF, 3, 12, 60)] },
          { nombre: 'Brazos', ejercicios: [accesorio(CURL_BARRA, 4, 10, 75), accesorio(PRESS_FRANCES, 4, 10, 75), accesorio(CURL_MARTILLO, 3, 12, 60), accesorio(TRICEPS_POLEA, 3, 12, 60)] },
        ],
      },
      {
        nombre: 'Hipertrofia 2',
        proposito: 'Series de 8 con más carga. La última semana, descarga.',
        semanas: 4,
        progresion: lineal(2.5, descargaEn(4)),
        sesiones: [
          { nombre: 'Pecho', ejercicios: [principal(PRESS_BANCA, 4, 8, 72), accesorio(PRESS_INCLINADO_MANCUERNAS, 3, 8), accesorio(APERTURAS, 3, 10, 60), accesorio(FONDOS, 3, 8)] },
          { nombre: 'Espalda', ejercicios: [principal(REMO_BARRA, 4, 8, 70), accesorio(DOMINADAS, 3, 6, 120), accesorio(JALON, 3, 10), accesorio(REMO_POLEA, 3, 10)] },
          { nombre: 'Piernas', ejercicios: [principal(SENTADILLA, 4, 8, 72, 3, 180), principal(RUMANO, 3, 8, 67), accesorio(PRENSA, 3, 10, 120), accesorio(CURL_FEMORAL, 3, 10), accesorio(GEMELOS, 4, 12, 60)] },
          { nombre: 'Hombros', ejercicios: [principal(PRESS_HOMBROS, 4, 8, 68), accesorio(LATERALES, 4, 12, 60), accesorio(FACE_PULL, 3, 15, 60), accesorio(PALLOF, 3, 12, 60)] },
          { nombre: 'Brazos', ejercicios: [accesorio(CURL_BARRA, 4, 8, 75), accesorio(PRESS_FRANCES, 4, 8, 75), accesorio(CURL_MARTILLO, 3, 10, 60), accesorio(TRICEPS_POLEA, 3, 10, 60)] },
        ],
      },
    ],
  },
];

/** La plantilla de BE de esa clave y versión, o `null`. */
export const plantillaDeBe = (clave: string, version: number): PlantillaDeBe | null => PLANTILLAS_DE_BE.find((p) => p.clave === clave && p.version === version) ?? null;

/** Las semanas del plan: la suma de sus fases. */
export const semanasDeLaPlantillaDeBe = (p: PlantillaDeBe): number => p.fases.reduce((n, f) => n + f.semanas, 0);

/**
 * DL-212 · cómo se busca un ejercicio de la plantilla en el catálogo de este entorno: por su identidad, si la tiene, o por
 * su número de wger. Es la clave del mapa del catálogo (`EjercicioResuelto`): una identidad (UUID) y un número de wger no
 * se confunden.
 */
export const referenciaDelEjercicioDeBe = (e: Pick<EjercicioDeLaPlantillaDeBe, 'wger' | 'exerciseId'>): string => e.exerciseId ?? e.wger ?? '';

/** Las referencias que usa (números de wger o identidades), sin repetir. */
export const ejerciciosDeLaPlantillaDeBe = (p: PlantillaDeBe): string[] => [...new Set(p.fases.flatMap((f) => f.sesiones.flatMap((s) => s.ejercicios.map(referenciaDelEjercicioDeBe))))];

/** «3 × 10 · 65 % RM» o «3 × 8–10» (el renglón de cada ejercicio en la vista previa). */
export function renglonDelEjercicioDeBe(e: EjercicioDeLaPlantillaDeBe): string {
  const reps = typeof e.repeticiones === 'number' ? String(e.repeticiones) : `${e.repeticiones.min}–${e.repeticiones.max}`;
  return e.porcentaje === null ? `${e.series} × ${reps}` : `${e.series} × ${reps} · ${numero(e.porcentaje)} % RM`;
}

/** El ejercicio del catálogo de ese entorno que corresponde a un número de wger. */
export interface EjercicioResuelto {
  readonly exerciseId: string;
  readonly exerciseVersionId: string;
  readonly nombre: string;
}

/** Lo que dice el armado de una plantilla de BE: la estructura y la planificación, con los ejercicios que no estaban. */
export interface PlantillaDeBeArmada {
  readonly estructura: EstructuraDePlanDeEntrenamientoEntrada;
  readonly planificacion: PlanificacionDeLaPlantilla;
  /** Los nombres (de la plantilla) de los que no están en el catálogo de este entorno: no entran (ET3-D05). */
  readonly noDisponibles: readonly string[];
}

const idDe = (...partes: (string | number)[]): string => `be-${partes.join('-')}`.slice(0, 64);

/**
 * La estructura de entrada (la de API-TRN-07) y la planificación de la plantilla, con los ejercicios del catálogo de este
 * entorno. Cada fase es un bloque, sin microciclos; los identificadores de nodo son estables (la planificación los nombra y
 * `planificacionDesdeLaPlantilla` los lleva al plan nuevo por su lugar). Sin cargas: las pone `conLasCargasDeLaPlantillaDeBe`.
 */
export function armarPlantillaDeBe(p: PlantillaDeBe, catalogo: ReadonlyMap<string, EjercicioResuelto>): PlantillaDeBeArmada {
  const noDisponibles = new Set<string>();
  const warmUps: NonNullable<PlanificacionDeLaPlantilla['warmUps']> = [];
  const progressions: NonNullable<PlanificacionDeLaPlantilla['progressions']> = [];
  const withoutIntensity: string[] = [];
  const blocks = p.fases.map((f, i) => {
    const blockId = idDe(i + 1);
    const principales: string[] = [];
    const sessions = f.sesiones.map((s, j) => ({
      sessionId: idDe(i + 1, j + 1),
      label: s.nombre,
      prescriptions: s.ejercicios.flatMap((e, k) => {
        const delCatalogo = catalogo.get(referenciaDelEjercicioDeBe(e));
        if (!delCatalogo) {
          noDisponibles.add(e.nombre);
          return [];
        }
        const prescriptionId = idDe(i + 1, j + 1, k + 1);
        const repetitions = typeof e.repeticiones === 'number' ? { value: e.repeticiones } : { min: e.repeticiones.min, max: e.repeticiones.max };
        if (e.porcentaje !== null) {
          principales.push(prescriptionId);
          if (e.aproximaciones) {
            const paso: PasoDeRedondeo = pasoPorOmision(implementoDelEjercicio(delCatalogo.nombre), null);
            warmUps.push({ prescriptionId, mode: 'FROM_WORKING_LOAD', workingLoadShares: [...porcentajesPara(e.aproximaciones)], step: paso });
          }
        } else withoutIntensity.push(prescriptionId);
        return [
          {
            prescriptionId,
            exerciseVersionId: delCatalogo.exerciseVersionId,
            sets: Array.from({ length: e.series }, () => ({ repetitions })),
            intensity: e.porcentaje === null ? null : { criterion: 'PERCENT_RM', target: { value: e.porcentaje, reference: null } },
            suggestedLoad: null,
            restSeconds: e.descanso,
          },
        ];
      }),
    }));
    if (f.progresion && principales.length > 0) progressions.push({ blockId, ...f.progresion, prescriptionIds: principales });
    return { blockId, label: f.nombre, purpose: f.proposito, sessions };
  });
  const planificacion: PlanificacionDeLaPlantilla = {
    weeks: semanasDeLaPlantillaDeBe(p),
    phases: p.fases.map((f, i) => ({ blockId: idDe(i + 1), weeks: f.semanas })),
    ...(warmUps.length > 0 ? { warmUps } : {}),
    ...(progressions.length > 0 ? { progressions } : {}),
    intensity: p.intensidad,
    ...(withoutIntensity.length > 0 ? { withoutIntensity } : {}),
  };
  return { estructura: { blocks }, planificacion, noDisponibles: [...noDisponibles] };
}

/** Cómo quedó la carga de un ejercicio en % RM al aplicar la plantilla a una persona (ET3-03). */
export type CargaResuelta =
  | { readonly prescriptionId: string; readonly nombre: string; readonly porcentaje: number; readonly estado: 'RESUELTA'; readonly carga: { readonly value: number; readonly unit: 'kg' | 'lb' }; readonly base: string }
  | { readonly prescriptionId: string; readonly nombre: string; readonly porcentaje: number; readonly estado: 'SIN_UNO_RM' };

/**
 * ET3-03 y ET3-D03 · las cargas de los ejercicios en % RM con el 1RM de referencia de la persona (DL-198): la carga común
 * de las efectivas, redondeada al paso del implemento (`cargaDelPorcentajeDe`), la referencia del % RM con el origen del
 * 1RM (la que ve la persona) y sus aproximaciones «Por %» arriba. Sin 1RM, la carga queda sin indicar y se dice: el
 * profesional la completa, o calibra el 1RM y usa «Poner las cargas desde el 1RM». Nada se inventa.
 * `vigentes` va por el identificador del ejercicio del catálogo (no de su versión).
 */
export function conLasCargasDeLaPlantillaDeBe(
  armada: PlantillaDeBeArmada,
  ejercicioDeLaVersion: ReadonlyMap<string, { readonly exerciseId: string; readonly nombre: string }>,
  vigentes: ReadonlyMap<string, UnoRMVigente | null>,
): { readonly estructura: EstructuraDePlanDeEntrenamientoEntrada; readonly planificacion: PlanificacionDeLaPlantilla; readonly cargas: readonly CargaResuelta[] } {
  const cargas: CargaResuelta[] = [];
  // El paso de las aproximaciones, ya con la carga y la unidad de la persona (como «Por %» en el editor): al armar no se
  // las conocía, y con una carga chica (menos de 40 kg) o en libras el paso por omisión es otro.
  const pasos = new Map<string, PasoDeRedondeo>();
  const aproximaciones = new Map((armada.planificacion.warmUps ?? []).map((w) => [w.prescriptionId, w]));
  const blocks = armada.estructura.blocks.map((b) => ({
    ...b,
    sessions: (b.sessions ?? []).map((s) => ({
      ...s,
      prescriptions: s.prescriptions.map((pr) => {
        if (pr.intensity?.criterion !== 'PERCENT_RM' || !pr.prescriptionId) return pr;
        const ej = ejercicioDeLaVersion.get(pr.exerciseVersionId);
        const nombre = ej?.nombre ?? '';
        const porcentaje = pr.intensity.target.value;
        const vigente = ej ? (vigentes.get(ej.exerciseId) ?? null) : null;
        if (!vigente) {
          cargas.push({ prescriptionId: pr.prescriptionId, nombre, porcentaje, estado: 'SIN_UNO_RM' });
          return pr;
        }
        const carga = cargaDelPorcentajeDe(porcentaje, vigente.valor, nombre, pr.loadBasis ?? null);
        cargas.push({ prescriptionId: pr.prescriptionId, nombre, porcentaje, estado: 'RESUELTA', carga, base: `${numero(porcentaje)} % de ${numero(vigente.valor.value, 2)} ${vigente.valor.unit} = ${numero(carga.value, 2)} ${carga.unit}` });
        const w = aproximaciones.get(pr.prescriptionId);
        const paso = w ? pasoPorOmision(implementoDelEjercicio(nombre, pr.loadBasis ?? null), carga.value, carga.unit) : null;
        if (w && paso !== null) pasos.set(pr.prescriptionId, paso);
        const previas = w && paso !== null ? seriesDeAproximacion(carga.value, w.workingLoadShares, paso, carga.unit) : [];
        return {
          ...pr,
          suggestedLoad: carga,
          // Sin `rir`: el criterio es % RM, y una serie con `rir` (aunque sea `null`) la rechaza la normalización de la API
          // (SET_RIR_WITHOUT_RIR_CRITERION, 422). `seriesDeAproximacion` lo pone para el criterio RIR.
          sets: [...previas.map(({ rir: _sinRir, ...x }) => ({ ...x, repetitions: { ...x.repetitions }, suggestedLoad: { ...x.suggestedLoad } })), ...pr.sets],
          intensity: { ...pr.intensity, target: { ...pr.intensity.target, reference: { description: unoRMEnUnRenglon(vigente) } } },
        };
      }),
    })),
  }));
  const warmUps = armada.planificacion.warmUps?.map((w) => (pasos.has(w.prescriptionId) ? { ...w, step: pasos.get(w.prescriptionId)! } : w));
  return { estructura: { blocks }, planificacion: warmUps ? { ...armada.planificacion, warmUps } : armada.planificacion, cargas };
}

/** El resumen de lo que se resolvió, en un renglón (ET3-03): «4 de 6 cargas con el 1RM de la persona». */
export function resumenDeLasCargas(cargas: readonly Pick<CargaResuelta, 'estado'>[]): string {
  const resueltas = cargas.filter((c) => c.estado === 'RESUELTA').length;
  if (cargas.length === 0) return 'La plantilla no tiene ejercicios en % RM.';
  if (resueltas === cargas.length) return `Las ${cargas.length} cargas en % RM salen del 1RM de la persona.`;
  if (resueltas === 0) return `La persona no tiene 1RM en ninguno de los ${cargas.length} ejercicios en % RM: las cargas quedan para completar.`;
  return `${resueltas} de ${cargas.length} cargas en % RM salen del 1RM de la persona; las otras quedan para completar.`;
}

/**
 * La plantilla como la lee el profesional (API-TPB-01) y Administración (API-TPB-03): sus fases, sesiones y ejercicios con
 * el nombre del catálogo de este entorno (o el de la plantilla, y `exerciseId: null`, si no está).
 */
export function plantillaDeBeParaLaApi(
  p: PlantillaDeBe,
  catalogo: ReadonlyMap<string, EjercicioResuelto>,
  estado: EstadoDePlantillaDeBe,
  /** DL-212: la de la semilla es una propuesta (ET3-D02); la que escribió Administración, no. */
  validacion: 'PROPOSAL' | 'VALIDATED' = 'PROPOSAL',
): PlantillaDeBeApi {
  return {
    key: p.clave,
    version: p.version,
    name: p.nombre,
    description: p.descripcion,
    split: p.division,
    daysPerWeek: p.diasPorSemana,
    suggestedDays: p.diasSugeridos,
    weeks: semanasDeLaPlantillaDeBe(p),
    intensity: p.intensidad,
    validation: validacion,
    state: estado,
    phases: p.fases.map((f) => ({
      name: f.nombre,
      purpose: f.proposito,
      weeks: f.semanas,
      progression: f.progresion ? progresionEnPalabras({ blockId: 'x', ...f.progresion, prescriptionIds: null }, 'kg') : null,
      sessions: f.sesiones.map((s) => ({
        label: s.nombre,
        exercises: s.ejercicios.map((e) => {
          const c = catalogo.get(referenciaDelEjercicioDeBe(e));
          return { exerciseId: c?.exerciseId ?? null, name: c?.nombre ?? e.nombre, prescription: renglonDelEjercicioDeBe(e), oneRepMaxShare: e.porcentaje };
        }),
      })),
    })),
  };
}

// ─── DL-212 · las plantillas en la base, editadas por Administración ─────────────────────────────

/** El contenido de una plantilla en la forma de la API (la que edita Administración, API-TPB-05 y 06). */
export function contenidoDeLaPlantillaDeBe(p: PlantillaDeBe): ContenidoDePlantillaDeBe {
  return {
    name: p.nombre,
    description: p.descripcion,
    split: p.division,
    daysPerWeek: p.diasPorSemana,
    suggestedDays: p.diasSugeridos,
    intensity: p.intensidad === 'PERCENT_RM' ? 'PERCENT_RM' : 'NONE',
    phases: p.fases.map((f) => ({
      name: f.nombre,
      purpose: f.proposito,
      weeks: f.semanas,
      progression: f.progresion ? { ...f.progresion } : null,
      sessions: f.sesiones.map((s) => ({
        label: s.nombre,
        exercises: s.ejercicios.map((e) => ({
          ...(e.exerciseId ? { exerciseId: e.exerciseId } : {}),
          ...(e.wger && !e.exerciseId ? { wger: e.wger } : {}),
          name: e.nombre,
          sets: e.series,
          repetitions: typeof e.repeticiones === 'number' ? e.repeticiones : { min: e.repeticiones.min, max: e.repeticiones.max },
          oneRepMaxShare: e.porcentaje,
          restSeconds: e.descanso,
          ...(e.aproximaciones !== undefined ? { warmUpSets: e.aproximaciones } : {}),
        })),
      })),
    })),
  };
}

/** La plantilla de esa clave y versión, desde el contenido que escribió Administración (lo que guarda la base). */
export function plantillaDesdeElContenido(clave: string, version: number, c: ContenidoDePlantillaDeBe): PlantillaDeBe {
  return {
    clave,
    version,
    nombre: c.name.trim(),
    descripcion: c.description.trim(),
    division: c.split,
    diasPorSemana: c.daysPerWeek,
    diasSugeridos: c.suggestedDays.trim(),
    intensidad: c.intensity,
    fases: c.phases.map((f) => ({
      nombre: f.name.trim(),
      proposito: f.purpose.trim(),
      semanas: f.weeks,
      progresion: f.progression ? { model: f.progression.model, loadStep: f.progression.loadStep, repStep: f.progression.repStep, repRange: f.progression.repRange, waves: f.progression.waves, deload: f.progression.deload } : null,
      sesiones: f.sessions.map((s) => ({
        nombre: s.label.trim(),
        ejercicios: s.exercises.map((e) => ({
          ...(e.exerciseId ? { exerciseId: e.exerciseId.toLowerCase() } : { wger: e.wger }),
          nombre: e.name.trim(),
          series: e.sets,
          repeticiones: typeof e.repetitions === 'number' ? e.repetitions : { min: e.repetitions.min, max: e.repetitions.max },
          porcentaje: e.oneRepMaxShare,
          descanso: e.restSeconds,
          ...(e.oneRepMaxShare !== null && e.warmUpSets ? { aproximaciones: e.warmUpSets } : {}),
        })),
      })),
    })),
  };
}

/** Lo que la base guarda de una versión, aparte de la clave, el número y el nombre (sus columnas). */
export type ContenidoGuardadoDePlantillaDeBe = Omit<PlantillaDeBe, 'clave' | 'version' | 'nombre'>;
export const contenidoGuardado = ({ clave: _c, version: _v, nombre: _n, ...resto }: PlantillaDeBe): ContenidoGuardadoDePlantillaDeBe => resto;

/** El máximo de semanas de una plantilla (la suma de sus fases): el de un plan. */
export const SEMANAS_MAXIMAS_DE_LA_PLANTILLA_DE_BE = 52;

/**
 * DL-212 · lo que el esquema no dice de una plantilla, con su ruta (un 422 del contrato; la web los muestra igual):
 * - cada ejercicio, del catálogo por su identidad o por su número de wger, uno de los dos (`EXERCISE_REFERENCE_REQUIRED`);
 * - las repeticiones en rango, con el máximo arriba del mínimo (`REPETITION_RANGE_INVALID`);
 * - sin intensidad, ningún % RM (`ONE_REP_MAX_SHARE_WITHOUT_INTENSITY`); las aproximaciones, solo en los de % RM
 *   (`WARM_UP_WITHOUT_ONE_REP_MAX_SHARE`);
 * - la descarga, dentro de las semanas de su fase (`DELOAD_WEEK_OUT_OF_PHASE`), y la doble progresión con su rango
 *   (`DOUBLE_PROGRESSION_WITHOUT_RANGE`);
 * - hasta 52 semanas en total (`TOO_MANY_WEEKS`).
 * El armado de la estructura y la disponibilidad de cada ejercicio los controla la API con el catálogo de su entorno.
 */
export function problemasDeLaPlantillaDeBe(c: ContenidoDePlantillaDeBe, prefijo = 'content'): { code: string; path: string }[] {
  const problemas: { code: string; path: string }[] = [];
  const total = c.phases.reduce((n, f) => n + f.weeks, 0);
  if (total > SEMANAS_MAXIMAS_DE_LA_PLANTILLA_DE_BE) problemas.push({ code: 'TOO_MANY_WEEKS', path: `${prefijo}.phases` });
  c.phases.forEach((f, i) => {
    const fase = `${prefijo}.phases[${i}]`;
    const p = f.progression;
    if (p?.deload && p.deload.week > f.weeks) problemas.push({ code: 'DELOAD_WEEK_OUT_OF_PHASE', path: `${fase}.progression.deload.week` });
    if (p?.model === 'DOUBLE' && !p.repRange) problemas.push({ code: 'DOUBLE_PROGRESSION_WITHOUT_RANGE', path: `${fase}.progression.repRange` });
    f.sessions.forEach((s, j) =>
      s.exercises.forEach((e, k) => {
        const ruta = `${fase}.sessions[${j}].exercises[${k}]`;
        if (Boolean(e.exerciseId) === Boolean(e.wger)) problemas.push({ code: 'EXERCISE_REFERENCE_REQUIRED', path: `${ruta}.exerciseId` });
        if (typeof e.repetitions !== 'number' && e.repetitions.max <= e.repetitions.min) problemas.push({ code: 'REPETITION_RANGE_INVALID', path: `${ruta}.repetitions.max` });
        if (c.intensity === 'NONE' && e.oneRepMaxShare !== null) problemas.push({ code: 'ONE_REP_MAX_SHARE_WITHOUT_INTENSITY', path: `${ruta}.oneRepMaxShare` });
        if (e.oneRepMaxShare === null && (e.warmUpSets ?? 0) > 0) problemas.push({ code: 'WARM_UP_WITHOUT_ONE_REP_MAX_SHARE', path: `${ruta}.warmUpSets` });
      }),
    );
  });
  return problemas;
}

/** Un nombre de plantilla como se compara: sin tildes, en minúsculas y con un espacio entre palabras. */
export function nombreDePlantillaComparable(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** La clave de una plantilla nueva, con su nombre: «Cuerpo completo · 3 días» → «BE-CUERPO-COMPLETO-3-DIAS» (con «-2»… si ya está). */
export function claveParaUnaPlantillaDeBe(nombre: string, tomadas: ReadonlySet<string>): string {
  const base = `BE-${nombreDePlantillaComparable(nombre)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50)
    .replace(/-+$/g, '')}`;
  const raiz = base.length >= 5 ? base : `${base}-PLANTILLA`.replace(/^BE--/, 'BE-');
  if (!tomadas.has(raiz)) return raiz;
  for (let n = 2; ; n++) if (!tomadas.has(`${raiz}-${n}`)) return `${raiz}-${n}`;
}

/** Los textos de las Plantillas de BE en el website (ET3-02 y ET3-03). */
export const COPY_PLANTILLAS_DE_BE = {
  deDonde: 'De dónde es la plantilla',
  mias: 'Mis plantillas',
  deBe: 'Plantillas de BE',
  queTraen: 'Planes completos de BE, con sus fases, aproximaciones y progresión. Las cargas en % RM salen del 1RM de la persona.',
  detalle: (division: string, dias: number, semanas: number): string => `${division} · ${dias} ${dias === 1 ? 'día' : 'días'} por semana · ${semanas} semanas`,
  dias: (sugeridos: string): string => `Días sugeridos: ${sugeridos}. Se eligen en «Días de la semana».`,
  semanas: (n: number): string => `${n} ${n === 1 ? 'semana' : 'semanas'}`,
  elegiUna: 'Elegí una para ver sus fases, sus sesiones y sus ejercicios.',
  noDisponible: 'no está en el catálogo: no entra',
  ninguna: 'Por ahora no hay Plantillas de BE para ofrecer.',
  noCargaron: 'No se pudieron leer las Plantillas de BE.',
  // Pasada final M09: el aviso en una línea; el detalle de cargas va como cuenta, sin la lista entera de ejercicios.
  aplicada: 'Borrador creado desde la Plantilla de BE. La persona no lo ve hasta que lo actives.',
  paraCompletarCuenta: (n: number): string => `${n} ${n === 1 ? 'ejercicio' : 'ejercicios'} en % RM sin 1RM: las cargas quedan para completar.`,
  paraCompletar: (nombres: readonly string[]): string => `Sin 1RM, para completar: ${nombres.join(', ')}.`,
  noEntraron: (nombres: readonly string[]): string => `No entraron (no están en el catálogo): ${nombres.join(', ')}.`,
} as const;

/** Los textos de las Plantillas de BE en la consola de Administración (ET3-05). */
export const COPY_PLANTILLAS_DE_BE_EN_ADMINISTRACION = {
  titulo: 'Plantillas de BE',
  bajada:
    'Los planes completos de Entrenamiento que BE ofrece a todos los profesionales. Acá los creás, los corregís y los retirás. Cambiar o retirar una no toca los planes que ya salieron de ella: son de cada persona.',
  menu: 'Plantillas de BE',
  menuNota: 'Crearlas, cambiarlas, ofrecerlas o retirarlas',
  // DL-212: la barra, la fila y el editor.
  buscar: 'Buscar por nombre',
  buscarAyuda: 'Sin importar las tildes ni las mayúsculas.',
  filtro: { PUBLISHED: 'Ofrecidas', WITHDRAWN: 'Retiradas', ALL: 'Todas' } as const,
  ningunaSinBuscar: { PUBLISHED: 'Todavía no hay Plantillas de BE ofrecidas.', WITHDRAWN: 'No hay plantillas retiradas.', ALL: 'Todavía no hay Plantillas de BE.' } as const,
  ningunaConBusqueda: 'No hay plantillas con esa búsqueda.',
  nueva: 'Nueva plantilla',
  editar: 'Editar',
  editarLa: (nombre: string): string => `Editar «${nombre}»`,
  tituloNueva: 'Nueva Plantilla de BE',
  creada: (nombre: string): string => `«${nombre}» ya es una Plantilla de BE y se ofrece a los profesionales.`,
  guardada: (nombre: string, version: number): string => `Se guardó la versión ${version} de «${nombre}». Los planes que ya salieron de ella no cambian.`,
  sinCambios: 'No cambiaste nada todavía.',
  historiaDeVersiones: 'Versiones',
  autorDeLaVersion: { ADMINISTRATION: 'Administración', BE: 'BE' } as const,
  retirarPregunta: (nombre: string): string => `¿Retirar «${nombre}»?`,
  retirarExplica: 'Deja de aparecer en «Empezar desde una plantilla» y ya no se aplica. No se borra nada: los planes que ya salieron de ella no cambian, y la podés volver a ofrecer cuando quieras.',
  noSeRetira: 'No, dejarla como está',
  retirando: 'Retirando…',
  nombreRepetido: 'Ya hay una Plantilla de BE ofrecida con ese nombre.',
  nombreRepetidoAlOfrecer: 'Ya hay otra plantilla ofrecida con este nombre: cambiale el nombre a esa antes de volver a ofrecer esta.',
  cambioEnOtraPestana: 'Esta plantilla cambió en otra pestaña o la cambió otra persona de Administración. Volvé a abrirla para ver cómo está ahora.',
  ejercicioNoDisponible: 'Este ejercicio está dado de baja en el catálogo o no está en este entorno: elegí otro.',
  editor: {
    datos: 'Datos de la plantilla',
    nombre: 'Nombre',
    nombreAyuda: 'Como lo ve el profesional en «Empezar desde una plantilla».',
    descripcion: 'Descripción',
    descripcionAyuda: 'Para quién es y cómo reparte el entrenamiento, en una o dos oraciones.',
    division: 'Cómo reparte el entrenamiento',
    dias: 'Días por semana',
    diasSugeridos: 'Días sugeridos',
    diasSugeridosAyuda: 'En palabras, como «lun · mié · vie». El profesional los elige en «Días de la semana».',
    intensidad: 'Intensidad',
    intensidades: { PERCENT_RM: '% RM (las cargas salen del 1RM de la persona)', NONE: 'Sin intensidad' } as const,
    fases: 'Fases',
    fase: (n: number): string => `Fase ${n}`,
    nombreDeLaFase: 'Nombre de la fase',
    proposito: 'Propósito',
    semanas: 'Semanas',
    progresion: 'Progresión de los ejercicios en % RM',
    progresiones: { NINGUNA: 'Sin progresión', LINEAR: 'Lineal', DOUBLE: 'Doble' } as const,
    pasoDeCarga: 'Carga por semana (kg)',
    rangoDesde: 'Repeticiones desde',
    rangoHasta: 'hasta',
    descarga: 'Semana de descarga (opcional)',
    descargaAyuda: 'Esa semana la carga baja al 85 % de la anterior.',
    agregarFase: 'Agregar una fase',
    quitarFase: (n: number): string => `Quitar la fase ${n}`,
    sesiones: 'Sesiones',
    sesion: (n: number): string => `Sesión ${n}`,
    nombreDeLaSesion: 'Nombre de la sesión',
    agregarSesion: 'Agregar una sesión',
    quitarSesion: (nombre: string): string => `Quitar la sesión «${nombre || 'sin nombre'}»`,
    ejercicios: 'Ejercicios',
    agregarEjercicio: 'Agregar un ejercicio',
    buscarEjercicio: 'Buscar en el catálogo de ejercicios',
    buscarEjercicioAyuda: 'Los disponibles del catálogo de BE, también por sus otros nombres.',
    sinResultados: 'No hay ejercicios disponibles con ese nombre.',
    elegir: (nombre: string): string => `Elegir «${nombre}»`,
    quitarEjercicio: (nombre: string): string => `Quitar «${nombre}»`,
    subir: (nombre: string): string => `Subir «${nombre}»`,
    bajar: (nombre: string): string => `Bajar «${nombre}»`,
    series: 'Series',
    repeticiones: 'Repeticiones',
    repeticionesAyuda: 'Un número (10) o un rango (8-10).',
    porcentaje: '% RM',
    porcentajeAyuda: 'Vacío: un accesorio, sin intensidad.',
    descanso: 'Descanso (s)',
    aproximaciones: 'Aproximaciones',
    crear: 'Crear la plantilla',
    guardar: 'Guardar una versión nueva',
    guardando: 'Guardando…',
    cancelar: 'Cancelar',
  },
  problemas: {
    faltaElNombre: 'Escribí el nombre de la plantilla.',
    faltaElNombreDeLaFase: 'Escribí el nombre de la fase.',
    faltaElNombreDeLaSesion: 'Escribí el nombre de la sesión.',
    sinFases: 'La plantilla necesita al menos una fase.',
    sinSesiones: 'Cada fase necesita al menos una sesión.',
    sinEjercicios: 'Cada sesión necesita al menos un ejercicio.',
    semanas: 'Las semanas van de 1 a 26 por fase, y hasta 52 en total.',
    dias: 'Los días por semana van de 1 a 7.',
    series: 'Las series van de 1 a 20.',
    repeticiones: 'Escribí un número de 1 a 100, o un rango como 8-10 con el segundo más alto.',
    porcentaje: 'El % RM va de 1 a 100, o vacío para un accesorio.',
    porcentajeSinIntensidad: 'Sin intensidad, los ejercicios no llevan % RM: dejalo vacío o elegí «% RM».',
    descanso: 'El descanso va de 0 a 900 segundos.',
    aproximaciones: 'Las aproximaciones van de 0 a 5, y solo en los ejercicios con % RM.',
    pasoDeCarga: 'La carga por semana va de 0 a 50 kg.',
    rango: 'El rango va de 1 a 50 repeticiones, con el segundo más alto.',
    descarga: 'La semana de descarga tiene que estar dentro de las semanas de la fase.',
  },
  estado: { PUBLISHED: 'Se ofrece', WITHDRAWN: 'Retirada' } as const,
  version: (n: number): string => `Versión ${n}`,
  verContenido: 'Las fases, las sesiones y los ejercicios',
  historia: 'Lo decidido',
  sinHistoria: 'Se ofrece desde la semilla: nadie decidió nada todavía.',
  motivo: 'Por qué se retira (opcional)',
  retirar: 'Retirar',
  ofrecer: 'Volver a ofrecer',
  retirada: (nombre: string): string => `«${nombre}» quedó retirada.`,
  ofrecida: (nombre: string): string => `«${nombre}» se vuelve a ofrecer.`,
  yaEstaba: 'Ya estaba así: otra sesión lo decidió antes. Volvé a cargar la página.',
} as const;
