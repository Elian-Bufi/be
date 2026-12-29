/**
 * La lámina de una plantilla, sin React (`test/nuevo-plantillas.test.mjs`): qué músculos llevan rótulo, en cuál de las dos
 * figuras, qué ejercicios cuelgan de cada uno y a qué altura van.
 * - **De una sesión,** cada ejercicio cuelga de un solo músculo: de sus principales, el que mejor cuenta el movimiento. Los
 *   otros principales también llevan rótulo, y una línea punteada los une con él (`lazosDe`).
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
export type Anclas = Readonly<Record<VistaAnatomica, Readonly<Partial<Record<IdDeZonaMuscular, readonly [x: number, y: number]>>>>>;
export const ANCLAS: Anclas = {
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
/** Los mismos puntos, en la figura de mujer. */
export const ANCLAS_DE_MUJER: Anclas = {
  ANTERIOR: {
    antebrazo: [19.1, 36],
    deltoides: [25, 18.9],
    biceps: [24.1, 29],
    pectoral: [38.4, 21.4],
    oblicuos: [33.1, 37.6],
    'recto-abdominal': [44.4, 40.8],
    aductores: [40.3, 52.4],
    cuadriceps: [30.6, 52.3],
    tibial: [32.5, 77.4],
  },
  POSTERIOR: {
    trapecio: [59.4, 17.9],
    deltoides: [73.8, 18.9],
    romboides: [55.6, 25.1],
    triceps: [75.9, 28.1],
    dorsal: [62.8, 36.1],
    erectores: [54.4, 39.9],
    antebrazo: [80.6, 36.3],
    gluteos: [62.8, 47],
    isquios: [61.3, 54.8],
    gemelos: [64.1, 76.6],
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
export function vistaDe(zona: string, principales: readonly string[]): VistaAnatomica | null {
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

// ─── El mismo ejercicio, en varios músculos ───────────────────────────────────────────────────

/** Con los músculos de su lado: un corchete por afuera de los rótulos. Los ejercicios que trabajan los mismos lo comparten. */
export interface Corchete {
  readonly vista: VistaAnatomica;
  readonly musculos: readonly Rotulo[];
  /** Cada ejercicio, con el rótulo del que cuelga. */
  readonly ejercicios: readonly { readonly ejercicio: EjercicioLeido; readonly casa: Rotulo }[];
  /** Cuántos corchetes le quedan adentro: el más largo va siempre por afuera del que abarca. */
  readonly carril: number;
}
/** Con un músculo de la otra figura: un arco de uno al otro. Aunque los unan varios ejercicios, es uno solo. */
export interface Arco {
  readonly musculos: readonly [deFrente: Rotulo, deEspalda: Rotulo];
  readonly ejercicios: readonly EjercicioLeido[];
}

/** Los rótulos tienen que venir de arriba abajo, como los da `rotulosDeLaSesion`. */
export function lazosDe(rotulos: readonly Rotulo[]): { readonly corchetes: readonly Corchete[]; readonly arcos: readonly Arco[] } {
  const arcos = new Map<string, { musculos: readonly [Rotulo, Rotulo]; ejercicios: EjercicioLeido[] }>();
  const juntos = new Map<string, Omit<Corchete, 'carril'> & { lugares: number[] }>();
  rotulos.forEach((casa, lugar) =>
    casa.ejercicios.forEach((ejercicio, i) => {
      const otros = rotulos.filter((r) => r.tambien.includes(ejercicio));
      for (const otro of otros.filter((r) => r.vista !== casa.vista)) {
        const musculos = casa.vista === 'ANTERIOR' ? ([casa, otro] as const) : ([otro, casa] as const);
        const clave = musculos.map((m) => m.clave).join('|');
        arcos.set(clave, { musculos, ejercicios: [...(arcos.get(clave)?.ejercicios ?? []), ejercicio] });
      }
      const musculos = otros.filter((r) => r.vista === casa.vista);
      if (musculos.length === 0) return;
      const clave = musculos.map((m) => m.clave).join('|');
      const este = juntos.get(clave);
      juntos.set(clave, {
        vista: casa.vista,
        musculos,
        ejercicios: [...(este?.ejercicios ?? []), { ejercicio, casa }],
        lugares: [...(este?.lugares ?? musculos.map((r) => rotulos.indexOf(r))), lugar + (i + 1) / 100],
      });
    }),
  );
  // Del más corto al más largo, cada uno en el carril de más adentro que le deje libre el camino.
  const puestos: { corchete: Corchete; desde: number; hasta: number }[] = [];
  const conSuTramo = [...juntos.values()].map(({ lugares, ...corchete }) => ({ corchete, desde: Math.min(...lugares), hasta: Math.max(...lugares) }));
  for (const { corchete, desde, hasta } of conSuTramo.sort((a, b) => a.hasta - a.desde - (b.hasta - b.desde))) {
    const ocupados = new Set(puestos.filter((p) => p.corchete.vista === corchete.vista && p.desde <= hasta && desde <= p.hasta).map((p) => p.corchete.carril));
    let carril = 0;
    while (ocupados.has(carril)) carril += 1;
    puestos.push({ corchete: { ...corchete, carril }, desde, hasta });
  }
  return { corchetes: puestos.map((p) => p.corchete), arcos: [...arcos.values()] };
}

export type Punto = readonly [x: number, y: number];
const enPx = (n: number): string => n.toFixed(1);

/**
 * Las puntas de un corchete, juntas en una vertical en `x`: la de más arriba y la de más abajo doblan; las del medio llegan
 * derecho. Mientras falte medir una (`null`), nada.
 */
export function trazoDelCorchete(puntas: readonly (Punto | null)[], x: number): string {
  const [primera, ...resto] = puntas.flatMap((p) => (p ? [p] : [])).sort((a, b) => a[1] - b[1]);
  const ultima = resto.at(-1);
  if (!ultima || resto.length + 1 < puntas.length) return '';
  const r = Math.min(7, (ultima[1] - primera[1]) / 2);
  const dobla = enPx(x + Math.sign(primera[0] - x) * r);
  const [x0, y0, x1, y1] = [...primera, ...ultima].map(enPx);
  const entero = `M${x0} ${y0}H${dobla}Q${enPx(x)} ${y0} ${enPx(x)} ${enPx(primera[1] + r)}V${enPx(ultima[1] - r)}Q${enPx(x)} ${y1} ${dobla} ${y1}H${x1}`;
  return [entero, ...resto.slice(0, -1).map((p) => `M${enPx(p[0])} ${enPx(p[1])}H${enPx(x)}`)].join('');
}

/** De un músculo al otro, por arriba de los dos; si hay varios arcos, cada uno un poco más alto que el anterior. */
export function trazoDelArco([a, b]: Punto, [c, d]: Punto, cual: number): string {
  return `M${enPx(a + 10)} ${enPx(b)}Q${enPx((a + c) / 2)} ${enPx(Math.min(b, d) - 32 - cual * 6)} ${enPx(c - 10)} ${enPx(d)}`;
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
