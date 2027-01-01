/** Dos escalas de sala que se suman a mano todos los días. Las decide una persona: la cuenta solo evita el error de suma. */
import { fueraDeLoQueEntra, primerMotivo, redondear, sinCuenta, type Cuenta } from './comun';

export interface SignosDeNews2 {
  readonly edad: number;
  readonly embarazada: boolean;
  readonly respiraciones: number;
  readonly saturacion: number;
  readonly conOxigeno: boolean;
  /** La escala 2 de saturación la indica un médico, para quien retiene dióxido de carbono. */
  readonly escala2: boolean;
  readonly presionAlta: number;
  readonly pulso: number;
  /** Alerta; si no, confusión nueva, responde a la voz, al dolor o no responde. */
  readonly alerta: boolean;
  readonly temperatura: number;
}
export interface Puntos {
  readonly respiraciones: number;
  readonly saturacion: number;
  readonly oxigeno: number;
  readonly presion: number;
  readonly pulso: number;
  readonly conciencia: number;
  readonly temperatura: number;
}
export interface News2 {
  readonly total: number;
  readonly puntos: Puntos;
  readonly unoSoloEnTres: boolean;
  /** Cada cuánto volver a medir, como mínimo. */
  readonly control: 'cada 12 horas' | 'cada 4 a 6 horas' | 'cada hora' | 'sin parar';
}
export function news2(e: SignosDeNews2): Cuenta<News2> {
  if (e.embarazada) return sinCuenta('Esta escala no se usa en el embarazo.');
  const mal = primerMotivo(
    fueraDeLoQueEntra('La edad', e.edad, 16, 115),
    fueraDeLoQueEntra('Las respiraciones', e.respiraciones, 0, 80),
    fueraDeLoQueEntra('La saturación', e.saturacion, 40, 100),
    fueraDeLoQueEntra('La presión alta', e.presionAlta, 30, 300),
    fueraDeLoQueEntra('El pulso', e.pulso, 0, 300),
    fueraDeLoQueEntra('La temperatura', e.temperatura, 25, 45),
  );
  if (mal) return sinCuenta(mal);
  // La tabla está en enteros y en décimas: se lleva a eso para que nada caiga entre dos casilleros.
  const [fr, s, pas, fc, t] = [redondear(e.respiraciones), redondear(e.saturacion), redondear(e.presionAlta), redondear(e.pulso), redondear(e.temperatura, 1)];
  const deLaEscala2 = s <= 83 ? 3 : s <= 85 ? 2 : s <= 87 ? 1 : s <= 92 || !e.conOxigeno ? 0 : s <= 94 ? 1 : s <= 96 ? 2 : 3;
  const puntos: Puntos = {
    respiraciones: fr <= 8 ? 3 : fr <= 11 ? 1 : fr <= 20 ? 0 : fr <= 24 ? 2 : 3,
    saturacion: e.escala2 ? deLaEscala2 : s <= 91 ? 3 : s <= 93 ? 2 : s <= 95 ? 1 : 0,
    oxigeno: e.conOxigeno ? 2 : 0,
    presion: pas <= 90 ? 3 : pas <= 100 ? 2 : pas <= 110 ? 1 : pas <= 219 ? 0 : 3,
    pulso: fc <= 40 ? 3 : fc <= 50 ? 1 : fc <= 90 ? 0 : fc <= 110 ? 1 : fc <= 130 ? 2 : 3,
    conciencia: e.alerta ? 0 : 3,
    temperatura: t <= 35 ? 3 : t <= 36 ? 1 : t <= 38 ? 0 : t <= 39 ? 1 : 2,
  };
  const valores = Object.values(puntos) as readonly number[];
  const total = valores.reduce((a, b) => a + b, 0);
  const unoSoloEnTres = valores.some((p) => p === 3);
  return {
    ok: true,
    total,
    puntos,
    unoSoloEnTres,
    control: total >= 7 ? 'sin parar' : total >= 5 || unoSoloEnTres ? 'cada hora' : total >= 1 ? 'cada 4 a 6 horas' : 'cada 12 horas',
    fuentes: ['newsTabla', 'newsUmbral', 'newsHora', 'newsFrecuencia', 'newsEscala2', 'newsNo'],
    noDice: 'No dice qué tiene. Si la persona se ve mal, se llama aunque el número sea bajo.',
  };
}

export interface RespuestaDeGlasgow {
  /** `null`: no se pudo evaluar. */
  readonly ojos: 1 | 2 | 3 | 4 | null;
  readonly palabra: 1 | 2 | 3 | 4 | 5 | null;
  readonly movimiento: 1 | 2 | 3 | 4 | 5 | 6 | null;
}
/** Si falta una de las tres, no se suma: un total incompleto parece peor de lo que es. */
export function glasgow(r: RespuestaDeGlasgow, totalAnterior: number | null = null): Cuenta<{ readonly total: number; readonly bajo: number | null }> {
  if (r.ojos === null || r.palabra === null || r.movimiento === null) return sinCuenta('No se suma: hay una respuesta que no se pudo evaluar. Se anotan las otras dos por separado.');
  const mal = primerMotivo(
    fueraDeLoQueEntra('Los ojos', r.ojos, 1, 4),
    fueraDeLoQueEntra('La palabra', r.palabra, 1, 5),
    fueraDeLoQueEntra('El movimiento', r.movimiento, 1, 6),
    totalAnterior === null ? null : fueraDeLoQueEntra('El total anterior', totalAnterior, 3, 15),
    [r.ojos, r.palabra, r.movimiento, totalAnterior ?? 3].every(Number.isInteger) ? null : 'Cada respuesta es un número entero.',
  );
  if (mal) return sinCuenta(mal);
  const total = r.ojos + r.palabra + r.movimiento;
  return { ok: true, total, bajo: totalAnterior === null ? null : Math.max(0, totalAnterior - total), fuentes: ['gcs', 'newsConfusion'], noDice: 'Las tres respuestas dicen más que la suma. Si bajó, en NEWS2 cuenta como confusión nueva.' };
}
