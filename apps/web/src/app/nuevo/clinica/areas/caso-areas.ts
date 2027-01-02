/**
 * Lo que las mesas de trabajo necesitan de Nora y no estaba en `caso.ts`: lo que midió kinesiología, el plan de comidas y lo que anotó.
 * **No existe**, igual que ella, y vale la misma regla: el día que haya servidor, este archivo se borra.
 *
 * Nada de acá contradice los papeles de `caso.ts`: cada número dice de qué hecho es.
 */
import { sumarDias, type DiaDeComidas, type IdDeFrase } from '@be/domain/dist/clinica';
import { TOMA } from '../caso';
import { COMIO_EN_BE, ENTRENO_EN_BE } from '../caso-seguimiento';

/** Los que no firman como médicos y también la atienden. */
export const TAMBIEN_LA_ATIENDEN = { kinesiologia: 'Lucía Ferro', nutricion: 'Bruno Salas', laboratorio: 'Inés Duarte', farmacia: 'Marcos Vega', enfermeria: 'Rosa Medina', anestesia: 'Elena Prado', imagenes: 'Diego Luján', entrenador: 'Gonzalo Ruiz' } as const;

// ─── Lo que toma ───

/** Quién indicó cada uno: sale de sus papeles. */
export const LO_INDICO: Readonly<Record<string, string>> = { Metotrexato: 'Reumatología', Losartán: 'Cardiología', Levotiroxina: 'Endocrinología', Prednisona: 'Reumatología', Ibuprofeno: 'la guardia', 'Ácido fólico': 'Reumatología' };
export type IdDeRemedio = 'losartan' | 'ibuprofeno' | 'metotrexato' | 'folico' | 'levotiroxina' | 'prednisona';
export interface RemedioDeLaLista {
  readonly id: IdDeRemedio;
  readonly nombre: string;
  readonly dosis: string;
  readonly desde: string;
  readonly cada: 'dia' | 'semana' | 'dolor';
  readonly ojo?: string;
}
/** El ácido fólico sale de los mismos papeles que el metotrexato. Si `caso.ts` ya lo trae, vale el de ahí. */
const FOLICO = { nombre: 'Ácido fólico', desde: '2016-09-05', dosis: '5 mg, una vez por semana', cambia: undefined } as const;
const deLaToma = (id: IdDeRemedio, nombre: string, cada: RemedioDeLaLista['cada'], ojo?: string, dosis?: string): RemedioDeLaLista => {
  const t = TOMA.find((x) => x.nombre === nombre) ?? FOLICO;
  return { id, nombre, dosis: dosis ?? t.cambia?.dosis ?? t.dosis, desde: t.desde, cada, ojo };
};
export const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'] as const;
/** «los lunes», «los sábados». */
export const losDias = (d: number): string => `los ${DIAS[d]}${d > 4 ? 's' : ''}`;
/** La lista entera, con los que se cruzan uno al lado del otro: del ibuprofeno salen tres, y por eso va en el medio. */
export const LISTA: readonly RemedioDeLaLista[] = [
  deLaToma('folico', FOLICO.nombre, 'semana'),
  deLaToma('metotrexato', 'Metotrexato', 'semana'),
  deLaToma('ibuprofeno', 'Ibuprofeno', 'dolor', 'Era por 7 días, y los días de dolor lo sigue tomando.'),
  deLaToma('losartan', 'Losartán', 'dia'),
  deLaToma('prednisona', 'Prednisona', 'dia'),
  // Cuál de las dos toma no consta: se dicen las dos.
  deLaToma('levotiroxina', 'Levotiroxina', 'dia', 'Endocrinología indicó 75 µg en junio; Cardiología anotó 50 en diciembre. Cuál toma, ningún papel lo dice.', '75 o 50 µg por día'),
];

// ─── Kinesiología ───

/** Hasta dónde levanta el brazo derecho al costado, sin ayuda: en la primera sesión y en la última. */
export const BRAZO_MEDIDO = [
  { hecho: 'kine-1', fecha: '2026-07-06', grados: 70, dice: 'La primera sesión' },
  { hecho: 'kine-2', fecha: '2026-09-28', grados: 110, dice: 'El cierre' },
] as const;
/** El mismo movimiento con el otro brazo, medido el día del cierre. */
export const EL_OTRO_BRAZO = 150;
export const SESIONES = { anio: '2026', hechas: 20, de: 'kine-2' } as const;
export const COMO_CERRO = 'Mejoró el movimiento y duerme mejor. Sigue sin fuerza para sostener el brazo arriba.';
/** Ejercicios del catálogo de BE que caen en cada frase: lo mismo que ve el entrenador cuando arma el plan. */
export const EN_EL_GIMNASIO: Partial<Readonly<Record<IdDeFrase, readonly string[]>>> = {
  caminar: ['Caminata', 'Bicicleta fija'],
  piernas: ['Prensa de piernas', 'Extensión de cuádriceps en máquina'],
  otroBrazo: ['Curl concentrado con mancuerna'],
  brazoArriba: ['Press militar', 'Elevaciones laterales con mancuernas'],
  empujar: ['Press de banca', 'Remo con barra'],
  colgarse: ['Dominadas', 'Plancha alta'],
};

/** La foto de cada uno, y si se cuenta en series o en minutos. */
export const EJERCICIOS: Readonly<Record<string, { readonly foto: string; readonly en: 'series' | 'minutos' }>> = {
  Caminata: { foto: 'caminata', en: 'minutos' },
  'Bicicleta fija': { foto: 'bicicleta-fija', en: 'minutos' },
  'Prensa de piernas': { foto: 'prensa-de-piernas', en: 'series' },
  'Extensión de cuádriceps en máquina': { foto: 'extension-de-cuadriceps', en: 'series' },
  'Curl concentrado con mancuerna': { foto: 'curl-concentrado', en: 'series' },
  'Press militar': { foto: 'press-militar', en: 'series' },
  'Elevaciones laterales con mancuernas': { foto: 'elevaciones-laterales', en: 'series' },
  'Press de banca': { foto: 'press-de-banca', en: 'series' },
  'Remo con barra': { foto: 'remo-con-barra', en: 'series' },
  Dominadas: { foto: 'dominadas', en: 'series' },
  'Plancha alta': { foto: 'plancha-alta', en: 'series' },
};
/** Lo que hizo cada uno de los días que anotó en BE. Las fechas son las del seguimiento. */
export const LO_QUE_HIZO: readonly { readonly fecha: string; readonly que: 'Caminata' | 'Bicicleta fija'; readonly minutos: number }[] = ENTRENO_EN_BE.map(({ fecha }, i) => ({ fecha, que: i % 3 === 2 ? 'Bicicleta fija' : 'Caminata', minutos: [30, 25, 20, 35, 30][i % 5] }));

// ─── Nutrición ───

export interface Plato {
  /** El código del recetario: con él va la foto. */
  readonly receta: string;
  readonly nombre: string;
  readonly kcal: number;
  readonly proteinas: number;
  readonly carbohidratos: number;
  readonly grasas: number;
}
const plato = (receta: string, nombre: string, [kcal, proteinas, carbohidratos, grasas]: readonly [number, number, number, number]): Plato => ({ receta, nombre, kcal, proteinas, carbohidratos, grasas });
export interface ComidaDelPlan {
  readonly id: string;
  readonly nombre: string;
  readonly hora: string;
  /** La primera es la del plan. */
  readonly platos: readonly Plato[];
}
/** El plan de hoy. Los números son los de cada receta, por porción. */
export const PLAN: readonly ComidaDelPlan[] = [
  { id: 'desayuno', nombre: 'Desayuno', hora: '08:00', platos: [plato('R115', 'Licuado de leche, frutilla y avena', [312, 15, 46, 8]), plato('R112', 'Panqueques de huevo y banana', [382, 18, 44, 16])] },
  { id: 'media-manana', nombre: 'Media mañana', hora: '10:30', platos: [plato('R062', 'Budín de banana, avena y yogur', [188, 5, 29, 6]), plato('R065', 'Galletas caseras de avena y maní con yogur natural', [294, 14, 37, 11])] },
  { id: 'almuerzo', nombre: 'Almuerzo', hora: '13:00', platos: [plato('R049', 'Merluza en papillote con verduras y papa', [402, 36, 48, 8]), plato('R118', 'Ensalada de lentejas, huevo y tomate', [319, 20, 31, 14])] },
  { id: 'merienda', nombre: 'Merienda', hora: '17:00', platos: [plato('R063', 'Scones integrales de queso', [244, 9, 31, 10]), plato('R065', 'Galletas caseras de avena y maní con yogur natural', [294, 14, 37, 11])] },
  { id: 'cena', nombre: 'Cena', hora: '20:30', platos: [plato('R052', 'Guiso de garbanzos, pollo y calabaza', [442, 35, 57, 10]), plato('R145', 'Pollo con puré de calabaza', [337, 34, 25, 12]), plato('R018', 'Tarta de zapallitos y ricota', [568, 26, 54, 28])] },
];
/** Una semana cualquiera, de lunes a domingo, y cuánto se corre de una a la otra. */
const EN_UNA_SEMANA = [1480, 1560, 1610, 1500, 1530, 1640, 1530];
const DE_UNA_A_LA_OTRA = [20, -10, -30, 20];
const LOS_ULTIMOS = [1510, 1620, 1480, 1590, 720, 690, 1350, 1540, 1890, 1760, null, 1490, 1560, 1530];
const DESDE = COMIO_EN_BE[0].fecha;
/** Lo que comió cada día desde que empezó a anotarlo en BE. Las fechas son las del seguimiento; `null`, el día que no anotó. */
export const LO_QUE_COMIO: readonly DiaDeComidas[] = Array.from({ length: 59 }, (_, i) => ({ fecha: sumarDias(DESDE, i)!, kcal: i < 59 - LOS_ULTIMOS.length ? EN_UNA_SEMANA[i % 7] + DE_UNA_A_LA_OTRA[Math.floor(i / 7) % 4] : LOS_ULTIMOS[i - 59 + LOS_ULTIMOS.length] }));
