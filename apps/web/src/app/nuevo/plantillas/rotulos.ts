/**
 * La lámina de una plantilla, sin React (`test/nuevo-plantillas.test.mjs`): qué músculos llevan rótulo, en cuál de las dos
 * figuras, qué ejercicios cuelgan de cada uno y a qué altura van.
 * - **De una sesión,** cada ejercicio cuelga de un solo músculo: de sus principales, el que mejor cuenta el movimiento. Los
 *   otros principales también llevan rótulo y dicen con cuál se trabajan.
 * - **De la semana,** cada músculo dice cuántas series lleva y qué días; quiénes lo trabajan se ve al pasar por él.
 */
import { nombreDeZona, ordenDeZona, vistasDeZona, type IdDeZonaMuscular, type VistaAnatomica } from '@be/domain';
import { distribucionDeLaSemana, type EjercicioLeido, type SemanaLeida, type SesionLeida, type ZonasDeLosEjercicios } from './lectura';

export const VISTAS = ['ANTERIOR', 'POSTERIOR'] as const satisfies readonly VistaAnatomica[];

/**
 * Dónde está cada músculo en las figuras de `public/zonas`, en partes del ancho y del alto: el punto de más adentro de su
 * máscara. En la de frente, el del lado izquierdo del dibujo; en la de espalda, el del derecho: para esos lados salen las
 * líneas.
 */
export const ANCLAS: Readonly<Record<VistaAnatomica, Readonly<Partial<Record<IdDeZonaMuscular, readonly [x: number, y: number]>>>>> = {
  ANTERIOR: {
    antebrazo: [12.2, 37.4],
    deltoides: [17.8, 19.8],
    biceps: [18.1, 28.7],
    pectoral: [35.9, 21.6],
    oblicuos: [32.8, 35.9],
    'recto-abdominal': [44.1, 28.2],
    aductores: [40, 53],
    cuadriceps: [30, 55.6],
    tibial: [28.4, 75.5],
  },
  POSTERIOR: {
    trapecio: [61.3, 18.1],
    deltoides: [80.9, 19.4],
    romboides: [57.2, 24.9],
    triceps: [83.4, 27.4],
    dorsal: [66.6, 30.5],
    erectores: [55.3, 32.8],
    antebrazo: [88.8, 38.3],
    gluteos: [62.2, 46.6],
    isquios: [63.1, 55.4],
    gemelos: [68.8, 75.3],
  },
};

/** De los principales de un ejercicio, cuál lo cuenta mejor: el remo, el dorsal antes que el trapecio; el peso muerto, los isquios. */
const EL_QUE_LO_CUENTA: readonly IdDeZonaMuscular[] = ['dorsal', 'pectoral', 'isquios', 'cuadriceps', 'gluteos', 'deltoides', 'recto-abdominal', 'oblicuos', 'gemelos', 'biceps', 'triceps', 'romboides', 'trapecio', 'erectores', 'aductores', 'antebrazo', 'tibial'];
const lugarParaContar = (zona: string): number => {
  const i = (EL_QUE_LO_CUENTA as readonly string[]).indexOf(zona);
  return i < 0 ? EL_QUE_LO_CUENTA.length : i;
};
const enOrden = (zonas: Iterable<string>): string[] => [...new Set(zonas)].sort((a, b) => ordenDeZona(a) - ordenDeZona(b));

/** Los músculos de un ejercicio, por su papel: el que figura de las dos formas es principal. */
export function musculosDe(e: EjercicioLeido, zonas: ZonasDeLosEjercicios): { readonly principales: readonly string[]; readonly acompanan: readonly string[] } {
  const suyas = e.exerciseId ? (zonas.get(e.exerciseId) ?? []) : [];
  const principales = enOrden(suyas.filter((z) => z.role === 'PRIMARY').map((z) => z.zoneId));
  return { principales, acompanan: enOrden(suyas.map((z) => z.zoneId)).filter((z) => !principales.includes(z)) };
}

/** Los de varios ejercicios juntos: principal de uno, principal del conjunto. */
export function musculosDeTodos(ejercicios: readonly EjercicioLeido[], zonas: ZonasDeLosEjercicios): { readonly principales: readonly string[]; readonly acompanan: readonly string[] } {
  const deCada = ejercicios.map((e) => musculosDe(e, zonas));
  const principales = enOrden(deCada.flatMap((m) => m.principales));
  return { principales, acompanan: enOrden(deCada.flatMap((m) => m.acompanan)).filter((z) => !principales.includes(z)) };
}

export interface Rotulo {
  readonly clave: string;
  readonly vista: VistaAnatomica;
  readonly zona: string;
  readonly nombre: string;
  /** Dónde llega su línea, en partes del ancho y del alto de su figura. */
  readonly punto: readonly [x: number, y: number];
  /** «6 series · días 1 y 3». */
  readonly dice: string | null;
  /** Los ejercicios que cuelgan de él. */
  readonly ejercicios: readonly EjercicioLeido[];
  /** Los que también lo trabajan y cuelgan de otro. */
  readonly tambien: readonly EjercicioLeido[];
}

/** En qué figura va un músculo de un ejercicio. El que está en las dos (deltoides, antebrazo) va donde está el resto. */
function vistaDe(zona: string, principales: readonly string[]): VistaAnatomica | null {
  const vistas = vistasDeZona(zona);
  if (vistas.length < 2) return vistas[0] ?? null;
  const soloEn = (v: VistaAnatomica) => principales.filter((z) => vistasDeZona(z).length === 1 && vistasDeZona(z)[0] === v).length;
  return soloEn('POSTERIOR') > soloEn('ANTERIOR') ? 'POSTERIOR' : 'ANTERIOR';
}
const deArribaAbajo = (a: Rotulo, b: Rotulo): number => a.punto[1] - b.punto[1];

export function rotulosDeLaSesion(sesion: SesionLeida, zonas: ZonasDeLosEjercicios): Rotulo[] {
  const rotulos = new Map<string, { vista: VistaAnatomica; zona: string; ejercicios: EjercicioLeido[]; tambien: EjercicioLeido[] }>();
  for (const e of sesion.ejercicios) {
    const { principales } = musculosDe(e, zonas);
    const elSuyo = [...principales].sort((a, b) => lugarParaContar(a) - lugarParaContar(b))[0];
    for (const zona of principales) {
      const vista = vistaDe(zona, principales);
      if (!vista) continue;
      const clave = `${vista}:${zona}`;
      const uno = rotulos.get(clave) ?? { vista, zona, ejercicios: [], tambien: [] };
      (zona === elSuyo ? uno.ejercicios : uno.tambien).push(e);
      rotulos.set(clave, uno);
    }
  }
  return [...rotulos].flatMap(([clave, r]): Rotulo[] => armar(clave, r.vista, r.zona, null, r.ejercicios, r.tambien)).sort(deArribaAbajo);
}

export function rotulosDeLaSemana(semana: SemanaLeida, zonas: ZonasDeLosEjercicios, dice: (series: number, dias: readonly number[]) => string): Rotulo[] {
  const porDia = semana.sesiones.map((s) => new Set<string>(distribucionDeLaSemana([s], zonas).zonas.filter((z) => z.series > 0).map((z) => z.zoneId)));
  return distribucionDeLaSemana(semana.sesiones, zonas)
    .zonas.filter((z) => z.series > 0)
    .flatMap((z): Rotulo[] => {
      const vista = vistaDe(z.zoneId, []);
      return vista ? armar(`${vista}:${z.zoneId}`, vista, z.zoneId, dice(z.series, porDia.flatMap((d, i) => (d.has(z.zoneId) ? [i + 1] : []))), [], []) : [];
    })
    .sort(deArribaAbajo);
}

function armar(clave: string, vista: VistaAnatomica, zona: string, dice: string | null, ejercicios: readonly EjercicioLeido[], tambien: readonly EjercicioLeido[]): Rotulo[] {
  const punto = ANCLAS[vista][zona as IdDeZonaMuscular];
  return punto ? [{ clave, vista, zona, nombre: nombreDeZona(zona) ?? zona, punto, dice, ejercicios, tambien }] : [];
}

/** Quiénes trabajan un músculo y con cuántas series suyas; el mismo ejercicio en dos sesiones va una vez, sumado. */
export function quienesTrabajan(sesiones: readonly SesionLeida[], zonas: ZonasDeLosEjercicios, zona: string): { readonly nombre: string; readonly series: number; readonly principal: boolean }[] {
  const porNombre = new Map<string, { nombre: string; series: number; principal: boolean }>();
  for (const e of sesiones.flatMap((s) => s.ejercicios)) {
    const m = musculosDe(e, zonas);
    const principal = m.principales.includes(zona);
    if (!principal && !m.acompanan.includes(zona)) continue;
    porNombre.set(e.nombre, { nombre: e.nombre, series: (porNombre.get(e.nombre)?.series ?? 0) + (e.efectivas ?? 0), principal });
  }
  return [...porNombre.values()].sort((a, b) => Number(b.principal) - Number(a.principal) || b.series - a.series);
}

/**
 * Dónde empieza cada rótulo: lo más cerca posible de donde quisiera, sin que se toquen y sin salirse. Van en orden; los que
 * chocan se corren juntos, lo mismo para cada lado (es un ajuste por mínimos cuadrados). Sirve de arriba abajo y a lo ancho.
 */
export function acomodar(deseados: readonly number[], medidas: readonly number[], total: number): number[] {
  const antes = medidas.map((_, i) => medidas.slice(0, i).reduce((a, b) => a + b, 0));
  const juntos: { suma: number; n: number }[] = [];
  deseados.forEach((d, i) => {
    let este = { suma: d - antes[i], n: 1 };
    for (let previo = juntos.at(-1); previo && previo.suma / previo.n > este.suma / este.n; previo = juntos.at(-1)) {
      juntos.pop();
      este = { suma: previo.suma + este.suma, n: previo.n + este.n };
    }
    juntos.push(este);
  });
  const sobra = Math.max(0, total - medidas.reduce((a, b) => a + b, 0));
  return juntos.flatMap((j) => Array.from({ length: j.n }, () => Math.min(sobra, Math.max(0, j.suma / j.n)))).map((v, i) => v + antes[i]);
}
