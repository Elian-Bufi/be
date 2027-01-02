/**
 * Lo que se sigue en casa, para mostrar BE Clínica. Como Nora en `caso.ts`, **Ernesto no existe**: lo escribió BE. Está acá porque Nora no
 * tiene diabetes, y ponérsela para mostrar un gráfico sería mentirle a su historia. El día que haya servidor, este archivo se borra.
 */
import { sumarDias, type LecturaDelSensor, type MetaDelDedo, type MetaDelSensor, type MomentoDelDedo, type PermisoDeCruce, type PresionConFecha, type TomaDelDedo, type TomaEnCasa } from '@be/domain/dist/clinica';
import { HECHOS } from './caso';

// ─── La presión de Nora ───
type Dia = readonly [manana: readonly [number, number][], noche: readonly [number, number][]];
const semana = (desde: string, dias: readonly Dia[]): readonly TomaEnCasa[] =>
  dias.flatMap(([m, n], i) => {
    const fecha = sumarDias(desde, i)!;
    return [...m.map(([alta, baja]): TomaEnCasa => ({ fecha, alta, baja, momento: 'manana' })), ...n.map(([alta, baja]): TomaEnCasa => ({ fecha, alta, baja, momento: 'noche' }))];
  });
export const PRESION_EN_CASA: readonly TomaEnCasa[] = [
  ...semana('2026-04-13', [[[[138, 84], [134, 82]], [[131, 80], [129, 79]]], [[[130, 80], [128, 79]], [[126, 77], [125, 78]]], [[[131, 81], [127, 78]], [[128, 79], [124, 76]]], [[[129, 80], [127, 79]], [[126, 78], [127, 77]]], [[[132, 81], [129, 80]], [[127, 78], [125, 77]]]]),
  ...semana('2026-08-10', [[[[141, 87], [138, 85]], [[136, 83], [133, 82]]], [[[136, 84], [134, 83]], [[132, 81], [130, 80]]], [[[135, 83], [133, 82]], [[131, 82], [129, 80]]], [[[137, 85], [134, 83]], [[133, 82], [131, 81]]], [[[134, 83], [132, 82]], [[130, 80], [131, 79]]]]),
  ...semana('2026-12-14', [[[[149, 91], [145, 90]], [[142, 88], [140, 87]]], [[[143, 88], [141, 87]], [[138, 85], [136, 84]]], [[[142, 88], [139, 87]], [[137, 85], [135, 84]]], [[[144, 89], [141, 87]], [[139, 86], [137, 85]]], [[[141, 88], [140, 86]], [[138, 85], [136, 84]]]]),
];
/** La última que se tomó en una consulta: se lee de su papel. */
const LA_DEL_CONSULTORIO = HECHOS.findLast((h) => h.presion)!;
export const EN_EL_CONSULTORIO: PresionConFecha & { readonly quien: string } = { fecha: LA_DEL_CONSULTORIO.fecha, ...LA_DEL_CONSULTORIO.presion!, quien: `${LA_DEL_CONSULTORIO.autor.nombre}, de Cardiología` };

// ─── El electrocardiograma de Nora: los mismos números que su papel del 26 de noviembre ───
export const ELECTRO = { fecha: '2026-11-26', hecho: 'electro', latidos: 72, pr: 160, qrs: 90, qt: 390 } as const;

// ─── Ernesto ───
export const ERNESTO = { nombre: 'Ernesto', apellido: 'Funes', nacimiento: '1968-03-22', presenta: 'Diabetes tipo 2 desde 2014. Se aplica insulina antes de acostarse. Entrena y come con BE.', medica: 'Mora Luna', metaDelDedo: 'general' as MetaDelDedo, metaDelSensor: 'general' as MetaDelSensor } as const;

export interface Comida {
  readonly minuto: number;
  readonly momento: string;
  readonly que: string;
}
export interface DiaDeErnesto {
  readonly fecha: string;
  readonly comidas: readonly Comida[];
  /** Lo que registró en BE, si entrenó ese día. */
  readonly entreno: { readonly desde: number; readonly hasta: number; readonly que: string } | null;
}
const DESDE_EL_SENSOR = '2026-12-17';
const COMIO = {
  Desayuno: ['Mate con tostadas y queso', 'Yogur con avena', 'Café con leche y tostadas'],
  Almuerzo: ['Fideos con tuco', 'Pollo con ensalada', 'Milanesa con puré', 'Lentejas guisadas', 'Tarta de verdura'],
  Merienda: ['Mate con una fruta', 'Café con tostadas', 'Yogur con frutos secos'],
  Cena: ['Bife con ensalada', 'Pizza casera', 'Tortilla de papas', 'Pescado con arroz', 'Sopa y queso'],
} as const;
/** Cuánto levanta cada plato en esta curva de ejemplo. */
const LEVANTA: Readonly<Record<string, number>> = { 'Fideos con tuco': 118, 'Pollo con ensalada': 48, 'Milanesa con puré': 104, 'Lentejas guisadas': 70, 'Tarta de verdura': 74, 'Bife con ensalada': 42, 'Pizza casera': 132, 'Tortilla de papas': 96, 'Pescado con arroz': 88, 'Sopa y queso': 50, 'Mate con tostadas y queso': 62, 'Yogur con avena': 50, 'Café con leche y tostadas': 74, 'Mate con una fruta': 30, 'Café con tostadas': 46, 'Yogur con frutos secos': 20 };
/** Siempre lo mismo para el mismo número: el ejemplo no cambia entre una visita y otra. */
const vaiven = (n: number): number => {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};
export const DIAS_DE_ERNESTO: readonly DiaDeErnesto[] = Array.from({ length: 14 }, (_, d) => {
  const hora = (base: number, i: number) => base + Math.round(vaiven(d * 7 + i) * 4) * 5;
  const comida = (momento: keyof typeof COMIO, base: number, i: number): Comida => ({ minuto: hora(base, i), momento, que: COMIO[momento][(d * (i + 1) + i) % COMIO[momento].length]! });
  return {
    fecha: sumarDias(DESDE_EL_SENSOR, d)!,
    comidas: [comida('Desayuno', 480, 0), comida('Almuerzo', 780, 1), comida('Merienda', 1020, 2), comida('Cena', 1275, 3)],
    entreno: [0, 2, 4, 7, 9, 11].includes(d) ? { desde: 1110, hasta: 1165, que: d % 4 ? 'Cuerpo entero B' : 'Cuerpo entero A' } : null,
  };
});
const CADA = 15;
export const CADA_CUANTO = CADA;
export const SENSOR_DE_ERNESTO: readonly LecturaDelSensor[] = DIAS_DE_ERNESTO.flatMap((dia, d) =>
  Array.from({ length: 1440 / CADA }, (_, i): LecturaDelSensor => {
    const minuto = i * CADA;
    const antes = d ? DIAS_DE_ERNESTO[d - 1]! : null;
    const sube = (c: Comida, hace: number) => (hace <= 0 ? 0 : LEVANTA[c.que]! * 1.18 * (hace / 85) * Math.exp(1 - hace / 85));
    const entreno = (e: DiaDeErnesto['entreno'], hace: number) => (e && hace > 0 && hace < 600 ? 46 * (1 - Math.exp(-hace / 30)) * Math.exp(-hace / 300) : 0);
    const valor =
      114 +
      16 * Math.exp(-(((minuto - 420) / 110) ** 2)) +
      dia.comidas.reduce((s, c) => s + sube(c, minuto - c.minuto), 0) +
      (antes ? sube(antes.comidas[3]!, minuto + 1440 - antes.comidas[3]!.minuto) : 0) -
      entreno(dia.entreno, minuto - (dia.entreno?.desde ?? 0)) -
      (antes ? entreno(antes.entreno, minuto + 1440 - (antes.entreno?.desde ?? 0)) : 0) -
      // Dos noches con una baja.
      (d === 5 || d === 10 ? 62 * Math.exp(-(((minuto - 195) / 48) ** 2)) : 0) +
      vaiven(d * 1000 + i) * 4 +
      vaiven(d) * 7;
    return { fecha: dia.fecha, minuto, valor: Math.round(valor) };
    // Una tarde sin el sensor puesto.
  }).filter((l) => !(d === 6 && l.minuto >= 840 && l.minuto < 1080)),
);

const dedo = (fecha: string, hora: string, momento: MomentoDelDedo, valor: number): TomaDelDedo => ({ fecha, hora, momento, valor });
/** Las dos semanas de antes de ponerse el sensor. */
export const DEDO_DE_ERNESTO: readonly TomaDelDedo[] = [
  dedo('2026-12-01', '07:40', 'antes-de-comer', 128), dedo('2026-12-02', '07:35', 'antes-de-comer', 134), dedo('2026-12-02', '15:05', 'dos-horas-despues', 196), dedo('2026-12-03', '07:30', 'antes-de-comer', 119),
  dedo('2026-12-04', '07:45', 'antes-de-comer', 122), dedo('2026-12-04', '23:10', 'dos-horas-despues', 171), dedo('2026-12-05', '08:10', 'antes-de-comer', 138), dedo('2026-12-06', '08:30', 'antes-de-comer', 126),
  dedo('2026-12-06', '15:20', 'dos-horas-despues', 212), dedo('2026-12-07', '07:30', 'antes-de-comer', 117), dedo('2026-12-08', '03:20', 'otro', 66), dedo('2026-12-08', '07:40', 'antes-de-comer', 109),
  dedo('2026-12-09', '07:35', 'antes-de-comer', 124), dedo('2026-12-09', '15:00', 'dos-horas-despues', 158), dedo('2026-12-10', '07:30', 'antes-de-comer', 131), dedo('2026-12-11', '07:40', 'antes-de-comer', 121),
  dedo('2026-12-11', '23:00', 'dos-horas-despues', 187), dedo('2026-12-12', '08:15', 'antes-de-comer', 127), dedo('2026-12-13', '08:20', 'antes-de-comer', 133), dedo('2026-12-13', '15:10', 'dos-horas-despues', 176),
];

// ─── El puente: lo que Nora eligió en su teléfono ───
/** Con lo que entró: cada uno arranca antes de lo primero que anotó de eso. Lo que vale ahora lo dice `usePermisosDeNora`. */
export const PERMISOS_DE_NORA: readonly PermisoDeCruce[] = [
  { dato: 'presion', desde: '2026-04-06', hasta: null, retirado: null },
  { dato: 'peso', desde: '2026-04-06', hasta: null, retirado: null },
  { dato: 'entrenamiento', desde: '2026-09-01', hasta: null, retirado: null },
  { dato: 'comidas', desde: '2026-11-02', hasta: null, retirado: null },
];
export const PESOS_EN_BE: readonly { readonly fecha: string; readonly kg: number }[] = [
  { fecha: '2026-07-06', kg: 64 }, { fecha: '2026-08-03', kg: 63.7 }, { fecha: '2026-09-07', kg: 63.3 }, { fecha: '2026-10-05', kg: 62.9 }, { fecha: '2026-11-02', kg: 62.5 }, { fecha: '2026-12-07', kg: 62.1 },
];
const cadaTantos = (desde: string, cuantos: number, cada: readonly number[]): readonly { readonly fecha: string }[] => {
  let n = 0;
  return Array.from({ length: cuantos }, (_, i) => ({ fecha: sumarDias(desde, i ? (n += cada[i % cada.length]!) : 0)! }));
};
/** Los días que caminó o hizo bicicleta, y las noches y comidas que anotó. */
export const ENTRENO_EN_BE = cadaTantos('2026-09-07', 42, [2, 3, 2, 4]);
export const DURMIO_EN_BE = cadaTantos('2026-10-01', 80, [1]);
/** Todos los días hasta ayer, salvo uno en que no anotó. */
export const COMIO_EN_BE = cadaTantos('2026-11-02', 59, [1]).filter((d) => d.fecha !== '2026-12-27');
