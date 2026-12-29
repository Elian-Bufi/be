/**
 * Las cuentas de la página para instituciones: solo números, sin pantalla. Todo sale del gimnasio de muestra
 * (`muestra.ts` y `muestra.json`); nada de esto lee datos de BE.
 */

export type Area = 'N' | 'E';

export interface Profesional {
  readonly id: string;
  readonly nombre: string;
  readonly area: Area;
  /** Qué parte de la cuota de su área se lleva, de cada 100. */
  readonly parte: number;
  readonly seSuma?: boolean;
  /** Su retrato, en `public/instituciones/equipo`. */
  readonly cara: string;
}

export interface PersonaDeMuestra {
  readonly entrena: string | null;
  readonly come: string | null;
  readonly pago: boolean;
}

export interface EjercicioDeMuestra {
  readonly nombre: string;
  readonly zona: string;
  /** Cada lista es una forma de hacerlo: alcanza con tener todo lo de una. Vacía: no pide nada. `null`: no se sabe. */
  readonly pide: readonly (readonly string[])[] | null;
  readonly foto: string | null;
}

export interface Maquina {
  readonly id: string;
  readonly nombre: string;
  readonly grupo: string;
  /** Qué permite hacer: lo que piden los ejercicios. */
  readonly da: readonly string[];
}

export interface TramoDeMuestra {
  readonly nombre: string;
  readonly area: string;
  /** Mes en que empezó, desde 0. */
  readonly desde: number;
  /** Mes en que dejó; `null` si sigue. */
  readonly hasta: number | null;
}

export const enLista = (l: readonly string[]) => l.join(', ').replace(/, ([^,]*)$/, ' y $1');
export const iniciales = (n: string) => n.split(' ').map((p) => p[0]).slice(0, 2).join('');
export const dePila = (n: string) => n.split(' ')[0] ?? n;
export const pesos = (v: number) => `$\u00a0${Math.round(v).toLocaleString('es-AR')}`;

/** Con quién va cada persona, por su lugar en la lista. */
export const deQuien = (personas: readonly PersonaDeMuestra[], id: string) => personas.flatMap((p, i) => (p.entrena === id || p.come === id ? [i] : []));

/* ─── El salón ─── */

/** Los ejercicios que se pueden hacer con esas máquinas y lo que hay en el piso. */
export function seHacen(ejercicios: readonly EjercicioDeMuestra[], maquinas: readonly Maquina[], piso: readonly string[], tiene: ReadonlySet<string>): Set<string> {
  const hay = new Set([...piso, ...maquinas.filter((m) => tiene.has(m.id)).flatMap((m) => m.da)]);
  return new Set(ejercicios.filter((e) => e.pide?.some((forma) => forma.every((x) => hay.has(x)))).map((e) => e.nombre));
}

/** Los ejercicios que usan esa máquina y no piden nada más que ella y lo que hay en el piso. */
export const seHacenCon = (ejercicios: readonly EjercicioDeMuestra[], da: readonly string[], piso: readonly string[]) =>
  ejercicios.filter((e) => e.pide?.some((forma) => forma.some((x) => da.includes(x)) && forma.every((x) => da.includes(x) || piso.includes(x))));

/** La máquina que falta y más ejercicios agregaría; `null` si ninguna agrega. */
export function laQueMasAgrega(ejercicios: readonly EjercicioDeMuestra[], maquinas: readonly Maquina[], piso: readonly string[], tiene: ReadonlySet<string>) {
  const hoy = seHacen(ejercicios, maquinas, piso, tiene).size;
  let mejor: { readonly maquina: Maquina; readonly suma: number } | null = null;
  for (const maquina of maquinas) {
    if (tiene.has(maquina.id)) continue;
    const suma = seHacen(ejercicios, maquinas, piso, new Set([...tiene, maquina.id])).size - hoy;
    if (suma > (mejor?.suma ?? 0)) mejor = { maquina, suma };
  }
  return mejor;
}

/* ─── Los cobros ─── */

/** El reparto de lo que entró. Si alguien hace las dos áreas, su cuota se parte según el precio de cada una. */
export function repartoDelMes(personas: readonly PersonaDeMuestra[], partes: Readonly<Record<string, number>>, precio: { readonly N: number; readonly E: number; readonly NE: number }) {
  const de: Record<string, number> = {};
  let [entro, falta, gimnasio] = [0, 0, 0];
  for (const { entrena, come, pago } of personas) {
    const cuota = entrena && come ? precio.NE : entrena ? precio.E : precio.N;
    if (!pago) {
      falta += cuota;
      continue;
    }
    entro += cuota;
    const deNutricion = Math.round((cuota * precio.N) / (precio.N + precio.E) / 100) * 100;
    const tramos: [string | null, number][] = entrena && come ? [[come, deNutricion], [entrena, cuota - deNutricion]] : [[entrena ?? come, cuota]];
    for (const [id, valor] of tramos) {
      if (!id) continue;
      const suya = Math.round((valor * (partes[id] ?? 0)) / 100);
      de[id] = (de[id] ?? 0) + suya;
      gimnasio += valor - suya;
    }
  }
  return { entro, falta, gimnasio, de };
}

/* ─── Cuánto se quedan ─── */

/** Cuántos meses completos siguió después del primero; quien sigue, hasta el último mes. */
export const siguio = (t: TramoDeMuestra, ultimo: number) => (t.hasta ?? ultimo) - t.desde;
/** Si ya pasó tiempo suficiente para haber llegado. Quien empezó hace poco no cuenta como que dejó. */
export const pudoLlegar = (t: TramoDeMuestra, k: number, ultimo: number) => ultimo - t.desde >= k;

export function cuantosLlegan(historia: readonly TramoDeMuestra[], k: number, ultimo: number) {
  const pudieron = historia.filter((t) => pudoLlegar(t, k, ultimo));
  const dejaron = historia.filter((t) => t.hasta !== null);
  return {
    llegaron: pudieron.filter((t) => siguio(t, ultimo) >= k).length,
    de: pudieron.length,
    todavia: historia.length - pudieron.length,
    dejaron: dejaron.length,
    enElPrimero: dejaron.filter((t) => t.hasta === t.desde).length,
  };
}

/* ─── El mensaje ─── */

export type TipoDeLugar = 'gimnasio' | 'estudio' | 'club' | 'consultorio';

export interface Lugar {
  readonly tipo: TipoDeLugar;
  readonly sedes: number;
  readonly profesionales: number;
  readonly personas: number;
}

export function mensajeDelLugar({ tipo, sedes, profesionales, personas }: Lugar) {
  const n = (v: number) => v.toLocaleString('es-AR');
  const lugar = `Hola. Tengo un ${tipo}${sedes > 1 ? ` con ${n(sedes)} sedes` : ''}.`;
  const gente = personas === 1 ? 'una persona' : `${n(personas)} personas`;
  const equipo = profesionales === 1 ? `Trabaja un profesional con ${gente}.` : `Trabajan ${n(profesionales)} profesionales con ${gente}.`;
  return `${lugar} ${equipo} Quiero saber cómo sumar BE y cuánto sale.`;
}
