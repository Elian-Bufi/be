/**
 * Lo que las mesas de trabajo necesitan de Nora y no estaba en `caso.ts`: lo que midió kinesiología, el plan de comidas y lo que anotó.
 * **No existe**, igual que ella, y vale la misma regla: el día que haya servidor, este archivo se borra.
 *
 * Nada de acá contradice los papeles de `caso.ts`: cada número dice de qué hecho es.
 */
import type { DiaDeComidas, IdDeFrase, TomaEnCasa } from '@be/domain/dist/clinica';
import { TOMA } from '../caso';

/** Los que no firman como médicos y también la atienden. */
export const TAMBIEN_LA_ATIENDEN = { kinesiologia: 'Lucía Ferro', nutricion: 'Bruno Salas', laboratorio: 'Inés Duarte', farmacia: 'Marcos Vega', enfermeria: 'Rosa Medina', anestesia: 'Elena Prado', imagenes: 'Diego Luján' } as const;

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
const deLaToma = (id: IdDeRemedio, nombre: string, cada: RemedioDeLaLista['cada'], ojo?: string): RemedioDeLaLista => {
  const t = TOMA.find((x) => x.nombre === nombre)!;
  return { id, nombre, dosis: t.cambia?.dosis ?? t.dosis, desde: t.desde, cada, ojo };
};
export const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'] as const;
/** La lista entera, con los que se cruzan uno al lado del otro. */
export const LISTA: readonly RemedioDeLaLista[] = [
  deLaToma('losartan', 'Losartán', 'dia'),
  deLaToma('ibuprofeno', 'Ibuprofeno', 'dolor', 'Era por 7 días, y los días de dolor lo sigue tomando.'),
  deLaToma('metotrexato', 'Metotrexato', 'semana'),
  { id: 'folico', nombre: 'Ácido fólico', dosis: '5 mg por semana', desde: '2016-09-05', cada: 'semana' },
  deLaToma('levotiroxina', 'Levotiroxina', 'dia', 'Endocrinología la pasó a 75 µg en junio; un papel de diciembre dice 50.'),
  deLaToma('prednisona', 'Prednisona', 'dia'),
];

// ─── La presión ───

/** Cada día, dos tomas a la mañana y dos a la noche. Son las mismas del seguimiento. */
type Dia = readonly [manana: string, noche: string];
const semana = (desde: string, dias: readonly Dia[]): { readonly desde: string; readonly tomas: readonly TomaEnCasa[] } => ({
  desde,
  tomas: dias.flatMap((dia, i) => {
    const fecha = new Date(Date.parse(`${desde}T12:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10);
    return dia.flatMap((tomas, j) => tomas.split(' ').map((t): TomaEnCasa => ({ fecha, momento: j ? 'noche' : 'manana', alta: Number(t.split('/')[0]), baja: Number(t.split('/')[1]) })));
  }),
});
export const EN_CASA = [
  semana('2026-04-13', [['138/84 134/82', '131/80 129/79'], ['130/80 128/79', '126/77 125/78'], ['131/81 127/78', '128/79 124/76'], ['129/80 127/79', '126/78 127/77'], ['132/81 129/80', '127/78 125/77']]),
  semana('2026-08-10', [['141/87 138/85', '136/83 133/82'], ['136/84 134/83', '132/81 130/80'], ['135/83 133/82', '131/82 129/80'], ['137/85 134/83', '133/82 131/81'], ['134/83 132/82', '130/80 131/79']]),
  semana('2026-12-14', [['149/91 145/90', '142/88 140/87'], ['143/88 141/87', '138/85 136/84'], ['142/88 139/87', '137/85 135/84'], ['144/89 141/87', '139/86 137/85'], ['141/88 140/86', '138/85 136/84']]),
] as const;
/** La que anotó Cardiología. */
export const CONSULTORIO = { fecha: '2026-12-03', alta: 136, baja: 84, quien: 'Alma Ríos' } as const;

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
/** Lo que come en un día común: el promedio de los 28 días que anotó en octubre. */
export const HABITUAL = { kcal: 1550, de: 'Promedio de los 28 días que anotó en octubre' } as const;
/** Los últimos catorce días, como los anotó ella en su app. */
export const LO_QUE_COMIO: readonly DiaDeComidas[] = [1510, 1620, 1480, 1590, 720, 690, 1350, 1540, 1890, 1760, null, 1490, 1560, 1530].map((kcal, i) => ({ fecha: `2026-12-${17 + i}`, kcal }));
