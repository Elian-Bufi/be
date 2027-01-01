/**
 * Las imágenes de una revisión para compartir, sin dibujo: qué va en cada una y en qué lugar, en puntos de la imagen real
 * (1080 de ancho). Las pintan `lamina-dibujada.tsx` en la pantalla y `sacar.web.ts` en el archivo: las dos salen de la misma
 * lista de piezas, así lo que se ve es lo que se comparte.
 *
 * - **Cuáles son lo decide el profesional** (`../../../informe-en-la-app.ts`, RD-05): la portada, los hallazgos que eligió, el
 *   progreso que marcó y lo que sigue. Acá no se agrega ninguna.
 * - **Una idea por imagen,** con la letra que se lee en un teléfono: la más chica es de 34.
 * - **En la historia, arriba y abajo quedan libres:** son los lugares que tapa la red donde se publica.
 * - **La portada no dice qué días faltó un registro.** Es una imagen para mostrar: el aro son los días que se miraron.
 */
import type { InformeParaLasSalidas } from '@be/domain';
import { fechaCorta } from '../../../formato';
import { pantallasDelRecap, periodoDelHallazgo, TAMANO_DEL_RECAP, type PantallaDelRecap } from '../../../informe-en-la-app';
import { punto, trazoDelArco } from '../../aro/geometria';
import type { PaletaNueva } from '../../tema';
import { HUECO, MARCA, MARCA_DEL_PROFESIONAL, PISTA, TRAZO } from '../aro-del-gesto';
import { afueraDelAro, fechasDelAro, marcaEnElAro, marcasDeLosDias, partesDelAro, radioQueEntra, separarEnElAro, tramoEncendido } from '../aro-geometria';
import { componerElGrafico, marcasDelPeriodo, type MarcaDelProfesional } from '../dibujo';
import { avances, deDondeSaleLaFuerza, LO_QUE_DECIDIO, NOMBRE_DEL_AREA, unidadALaVista, vistasDelHallazgo, type Avance, type VistaDelGrafico } from '../relato';
import { anchoDe, type NombreDeLetra } from './anchos-de-letra';

// ─── Las piezas ───────────────────────────────────────────────────────────────

export type Pieza =
  | { readonly t: 'caja'; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly r: number; readonly relleno?: string; readonly opacidad?: number; readonly borde?: string }
  | { readonly t: 'circulo'; readonly x: number; readonly y: number; readonly r: number; readonly relleno?: string; readonly borde?: string; readonly grosor?: number }
  | { readonly t: 'trazo'; readonly d: string; readonly color: string; readonly grosor: number; readonly redondo?: boolean; readonly cortado?: readonly number[] }
  /** Una luz suave: el color en el centro y nada en el borde. */
  | { readonly t: 'luz'; readonly x: number; readonly y: number; readonly r: number; readonly color: string; readonly opacidad: number }
  /** Un renglón; `y` es la línea donde se apoya la letra. */
  | { readonly t: 'texto'; readonly x: number; readonly y: number; readonly texto: string; readonly letra: NombreDeLetra; readonly tamano: number; readonly color: string; readonly juntas: number; readonly desde: 'start' | 'middle' | 'end' }
  /** La esfera de BE. */
  | { readonly t: 'esfera'; readonly x: number; readonly y: number; readonly lado: number };

export interface Lamina {
  readonly clave: string;
  /** Cómo se la nombra en la lista: «Portada», «Lo que vimos, 1». */
  readonly nombre: string;
  /** Lo que muestra, para el lector de pantalla. */
  readonly paraLeer: string;
  readonly piezas: readonly Pieza[];
}

export interface Laminas {
  readonly ancho: number;
  readonly alto: number;
  readonly historia: boolean;
  readonly laminas: readonly Lamina[];
}

const MARGEN = 84;
const ANCHO = 1080;
const UTIL = ANCHO - 2 * MARGEN;
/** Lo que se deja libre arriba y abajo. */
const LIBRE = { historia: 250, carrusel: 84 } as const;
/** La letra de una nota: la más chica de la imagen. */
const NOTA = 34;
/** El ajuste entre letras de cada familia, el mismo de `texto.tsx`. */
const JUNTAS: Readonly<Record<NombreDeLetra, number>> = { tituloFino: -0.035, titulo: -0.03, texto: -0.008, textoFuerte: -0.008, dato: 0, realce: -0.02 };

// ─── El texto en renglones ───────────────────────────────────────────────────────

const largoDe = (texto: string, letra: NombreDeLetra, tamano: number): number => anchoDe(texto, letra, tamano, JUNTAS[letra]);

/** Parte un texto en renglones que entran en `ancho`. Una palabra más larga que el renglón se corta: nunca se sale. */
export function enRenglones(texto: string, letra: NombreDeLetra, tamano: number, ancho: number): string[] {
  const renglones: string[] = [];
  let actual = '';
  const entra = (t: string) => largoDe(t, letra, tamano) <= ancho;
  for (let palabra of texto.trim().split(/[ \n\t]+/).filter(Boolean)) {
    const junto = actual ? `${actual} ${palabra}` : palabra;
    if (entra(junto)) {
      actual = junto;
      continue;
    }
    if (actual) renglones.push(actual);
    while (!entra(palabra)) {
      const letras = [...palabra];
      let n = letras.length - 1;
      while (n > 1 && !entra(letras.slice(0, n).join(''))) n--;
      renglones.push(letras.slice(0, n).join(''));
      palabra = letras.slice(n).join('');
    }
    actual = palabra;
  }
  if (actual) renglones.push(actual);
  return renglones;
}

/** El tamaño más grande con el que un texto entra en `maximo` renglones; si con el más chico no entra, se corta y se nota. */
export function queEntre(texto: string, letra: NombreDeLetra, tamanos: readonly number[], ancho: number, maximo: number): { readonly tamano: number; readonly renglones: readonly string[] } {
  for (const tamano of tamanos) {
    const renglones = enRenglones(texto, letra, tamano, ancho);
    if (renglones.length <= maximo) return { tamano, renglones };
  }
  const tamano = tamanos[tamanos.length - 1]!;
  const renglones = enRenglones(texto, letra, tamano, ancho).slice(0, maximo);
  let ultimo = renglones[maximo - 1]!;
  while (ultimo.includes(' ') && largoDe(`${ultimo}…`, letra, tamano) > ancho) ultimo = ultimo.slice(0, ultimo.lastIndexOf(' '));
  renglones[maximo - 1] = `${ultimo.replace(/[\s,;:.]+$/, '')}…`;
  return { tamano, renglones };
}

// ─── Los bloques, uno debajo del otro ─────────────────────────────────────────────────

interface Bloque {
  readonly alto: number;
  /** El aire que lo separa del de arriba. */
  readonly aire?: number;
  readonly piezas: (y: number) => readonly Pieza[];
}

interface Estilo {
  readonly letra: NombreDeLetra;
  readonly tamanos: readonly number[];
  readonly color: string;
  /** El alto del renglón, en partes del tamaño. */
  readonly renglon?: number;
  readonly maximo?: number;
  readonly aire?: number;
  readonly desde?: 'start' | 'middle';
  readonly x?: number;
  readonly ancho?: number;
}

function texto(contenido: string, { letra, tamanos, color, renglon = 1.32, maximo = 4, aire, desde = 'start', x = desde === 'middle' ? ANCHO / 2 : MARGEN, ancho = UTIL }: Estilo): Bloque {
  const { tamano, renglones } = queEntre(contenido, letra, tamanos, ancho, maximo);
  const paso = tamano * renglon;
  return {
    alto: paso * renglones.length,
    ...(aire === undefined ? {} : { aire }),
    piezas: (y) => renglones.map((r, i) => ({ t: 'texto', x, y: y + paso * i + (paso - tamano) / 2 + tamano * 0.8, texto: r, letra, tamano, color, juntas: JUNTAS[letra], desde })),
  };
}

/** Una frase de la app: lo primero en la letra fina y lo que importa, en la cursiva. */
const frase = (antes: string, realce: string, C: PaletaNueva, tamano: number): Bloque[] => [
  texto(antes, { letra: 'tituloFino', tamanos: [tamano, tamano * 0.86, tamano * 0.72], color: C.tinta, renglon: 1.12, maximo: 1 }),
  texto(realce, { letra: 'realce', tamanos: [tamano * 1.16, tamano, tamano * 0.84], color: C.enlace, renglon: 1.08, maximo: 1, aire: 0 }),
];

const AIRE = 22;
const aireDe = (b: Bloque, i: number): number => (i === 0 ? 0 : (b.aire ?? AIRE));
const altoDe = (bloques: readonly Bloque[]): number => bloques.reduce((s, b, i) => s + b.alto + aireDe(b, i), 0);

const nota = (contenido: string, C: PaletaNueva, aire = 22, maximo = 2): Bloque => texto(contenido, { letra: 'texto', tamanos: [NOTA + 2, NOTA], color: C.tenue, aire, maximo });

const TAMANO_DEL_CAMBIO = 46;
const TAMANOS_DEL_NOMBRE = [40, 36, NOTA] as const;
const anchoDelNombre = (a: Avance): number => UTIL - largoDe(a.cambio, 'titulo', TAMANO_DEL_CAMBIO) - 36;
/** Si algún nombre no entra al lado de su cambio: entonces, en todos, el cambio va abajo, entre los dos valores. */
const conElCambioAbajo = (suyos: readonly Avance[]): boolean => suyos.some((a) => largoDe(a.nombre, 'textoFuerte', NOTA) > anchoDelNombre(a));

/** Un punto con su valor al que se llega desde otro: sube si subió y baja si bajó. No es a escala: los números lo dicen. */
function deAntesAAhora(a: Avance, C: PaletaNueva, color: string, cambioAbajo: boolean): Bloque {
  const escrito = conDecimales(a.decimales);
  const alto = 164;
  const izquierda = MARGEN + 14;
  const derecha = ANCHO - MARGEN - 14;
  const desnivel = a.ahora === a.antes ? 0 : a.ahora > a.antes ? -1 : 1;
  const unidad = a.unidad ? ` ${a.unidad}` : '';
  return {
    alto,
    aire: 40,
    piezas: (y) => {
      const medio = y + 88;
      const [y0, y1] = [medio - desnivel * 16, medio + desnivel * 16];
      const nombre = queEntre(a.nombre, 'textoFuerte', TAMANOS_DEL_NOMBRE, cambioAbajo ? UTIL : anchoDelNombre(a), 1);
      return [
        { t: 'texto', x: MARGEN, y: y + 36, texto: nombre.renglones[0] ?? '', letra: 'textoFuerte', tamano: nombre.tamano, color: C.tinta, juntas: JUNTAS.textoFuerte, desde: 'start' },
        cambioAbajo
          ? { t: 'texto', x: ANCHO / 2, y: y + 160, texto: a.cambio, letra: 'titulo', tamano: TAMANO_DEL_CAMBIO, color, juntas: JUNTAS.titulo, desde: 'middle' }
          : { t: 'texto', x: ANCHO - MARGEN, y: y + 38, texto: a.cambio, letra: 'titulo', tamano: TAMANO_DEL_CAMBIO, color, juntas: JUNTAS.titulo, desde: 'end' },
        { t: 'trazo', d: `M${izquierda + 14} ${y0}L${derecha} ${y1}`, color, grosor: 5, redondo: true },
        { t: 'circulo', x: izquierda, y: y0, r: 12, relleno: C.fondo, borde: color, grosor: 5 },
        { t: 'circulo', x: derecha, y: y1, r: 15, relleno: color },
        { t: 'texto', x: MARGEN, y: y + 158, texto: `${escrito(a.antes)}${unidad}`, letra: 'dato', tamano: NOTA, color: C.tenue, juntas: 0, desde: 'start' },
        { t: 'texto', x: ANCHO - MARGEN, y: y + 158, texto: `${escrito(a.ahora)}${unidad}`, letra: 'dato', tamano: NOTA, color: C.tinta, juntas: 0, desde: 'end' },
      ];
    },
  };
}

const conDecimales = (decimales: number) => (v: number): string => new Intl.NumberFormat('es-AR', { maximumFractionDigits: decimales }).format(v);

/** La letra de una marca del profesional, en su redondel ámbar. */
const letraDeLaMarca = (x: number, y: number, letra: string, C: PaletaNueva, r = 28): Pieza[] => [
  { t: 'circulo', x, y, r, relleno: C.senal },
  { t: 'texto', x, y: y + r * 0.46, texto: letra, letra: 'textoFuerte', tamano: r * 1.28, color: C.sobreSenal, juntas: 0, desde: 'middle' },
];

// ─── El aro ───────────────────────────────────────────────────────────────────

const RADIO_DEL_ARO = 368;

/** Lo que mide en la imagen un punto del aro de la app. */
const PUNTO_DEL_ARO = 2.8;

/** Los días que se miraron, uno por marca, con sus fechas por fuera, las marcas del profesional y la decisión adentro. */
function aroDelPeriodo(informe: InformeParaLasSalidas, marcas: readonly MarcaDelProfesional[], C: PaletaNueva, color: string): Bloque {
  const alrededor = 32 * PUNTO_DEL_ARO;
  const periodo = { start: informe.period.start, end: informe.period.end };
  const R = radioQueEntra(periodo, UTIL, RADIO_DEL_ARO, 280, PUNTO_DEL_ARO);
  const e = PUNTO_DEL_ARO;
  const r = R * PISTA;
  const raya = r - MARCA_DEL_PROFESIONAL.raya * e;
  const letra = r - MARCA_DEL_PROFESIONAL.letra * e;
  const grosor = TRAZO.encendida * e;
  const cx = ANCHO / 2;
  const { antes, realce } = LO_QUE_DECIDIO[informe.decision.result];
  // Con letras, lo de adentro les deja su lugar a los costados.
  const adentro = Math.min(2 * R * 0.7, marcas.length > 0 ? 2 * (letra - 28 - 10) : Infinity);
  const primera = queEntre(antes, 'tituloFino', [80, 70, 60], adentro, 1);
  const segunda = queEntre(realce, 'realce', [104, 92, 80, 68, 58], adentro, 1);
  return {
    alto: 2 * (R + alrededor),
    piezas: (y) => {
      const cy = y + alrededor + R;
      const lugares = marcas.map((m) => marcaEnElAro(m, periodo));
      const medios = separarEnElAro(lugares.map((l) => l.medio), 68 / (2 * Math.PI * letra));
      return [
        { t: 'luz', x: cx, y: cy, r: R * 1.25, color, opacidad: 0.3 },
        { t: 'circulo', x: cx, y: cy, r: R, borde: C.aroRaya, grosor: TRAZO.corona * e },
        ...marcasDeLosDias(periodo).map((m): Pieza => {
          const [a, b] = [punto(cx, cy, R, m.vuelta), punto(cx, cy, R * (m.mayor ? MARCA.mayor : MARCA.dia), m.vuelta)];
          return { t: 'trazo', d: `M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${b.x.toFixed(1)} ${b.y.toFixed(1)}`, color: m.mayor ? C.aroRayaMayor : C.aroRaya, grosor: (m.mayor ? TRAZO.marcaMayor : TRAZO.marca) * e };
        }),
        // Parejo de punta a punta: la imagen se comparte, y no dice qué días faltó un registro.
        ...partesDelAro(periodo, (HUECO * e) / (2 * Math.PI * r)).map((t): Pieza => ({ t: 'trazo', d: trazoDelArco(cx, cy, r, tramoEncendido(t, 1, grosor, r)!), color, grosor, redondo: true })),
        ...fechasDelAro(periodo, R, e).map((f): Pieza => {
          const q = punto(cx, cy, R * MARCA.mayor + afueraDelAro(f.texto, f.medio, e), f.medio);
          return { t: 'texto', x: q.x, y: q.y + NOTA * 0.34, texto: f.texto, letra: 'dato', tamano: NOTA, color: C.tenue, juntas: 0, desde: 'middle' };
        }),
        ...lugares.map((l): Pieza => ({ t: 'trazo', d: trazoDelArco(cx, cy, raya, l), color: C.senal, grosor: TRAZO.senal * e, redondo: true })),
        ...marcas.flatMap((m, i): Pieza[] => {
          const [a, q] = [punto(cx, cy, raya, lugares[i]!.medio), punto(cx, cy, letra, medios[i]!)];
          return [{ t: 'trazo', d: `M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${q.x.toFixed(1)} ${q.y.toFixed(1)}`, color: C.senal, grosor: TRAZO.union * e }, ...letraDeLaMarca(q.x, q.y, m.letra, C)];
        }),
        { t: 'texto', x: cx, y: cy - 14, texto: primera.renglones[0]!, letra: 'tituloFino', tamano: primera.tamano, color: C.tinta, juntas: JUNTAS.tituloFino, desde: 'middle' },
        { t: 'texto', x: cx, y: cy + segunda.tamano * 0.84, texto: segunda.renglones[0]!, letra: 'realce', tamano: segunda.tamano, color: C.enlace, juntas: JUNTAS.realce, desde: 'middle' },
      ];
    },
  };
}

/** «12 de 14», en una vuelta de 14: cuántas hubo, sin decir cuáles. */
function aroDeLaCuenta(cuenta: number, base: number, C: PaletaNueva, color: string): Bloque {
  const R = RADIO_DEL_ARO;
  const cx = ANCHO / 2;
  const aire = Math.min(0.012, 0.28 / Math.max(1, base));
  return {
    alto: 2 * (R + 24),
    piezas: (y) => {
      const cy = y + 24 + R;
      const partes = Array.from({ length: base }, (_, i) => ({ desde: i / base + aire / 2, hasta: (i + 1) / base - aire / 2 }));
      return [
        { t: 'luz', x: cx, y: cy, r: R * 1.25, color, opacidad: 0.3 },
        ...partes.map((p, i): Pieza => ({ t: 'trazo', d: trazoDelArco(cx, cy, R, p), color: i < cuenta ? color : C.aroRayaMayor, grosor: (i < cuenta ? TRAZO.encendida : TRAZO.pista) * PUNTO_DEL_ARO, redondo: i < cuenta })),
        { t: 'texto', x: cx, y: cy + 62, texto: String(cuenta), letra: 'titulo', tamano: 250, color: C.tinta, juntas: -0.05, desde: 'middle' },
        { t: 'texto', x: cx, y: cy + 152, texto: `de ${base}`, letra: 'realce', tamano: 84, color: C.enlace, juntas: JUNTAS.realce, desde: 'middle' },
      ];
    },
  };
}

// ─── El gráfico de un hallazgo ───────────────────────────────────────────────────────

/** El gráfico de la app se compone en puntos de teléfono: esta es la escala para que su letra se lea en la imagen. */
const ESCALA = 2.9;
const AIRE_DEL_GRAFICO = 52;

const TAMANOS_CON_GRAFICO = [84, 74, 66, 58, 52] as const;

/** El que muestra la imagen: uno solo, el que lleva lo indicado o el primero, igual que en la web del profesional. */
export function vistaDeLaLamina(vistas: readonly VistaDelGrafico[]): VistaDelGrafico | null {
  const delPrimero = vistas.filter((v) => v.grafico === vistas[0]!.grafico);
  return delPrimero.find((v) => v.serie.indicated) ?? delPrimero[0] ?? null;
}

const cabezaDelGrafico = (vista: VistaDelGrafico): number => (vista.de ? 134 : 76);
/** Con menos, las fechas se pisan con los días sin registro: es lo que ocupan la letra de la marca, un dibujo bajo, la tira y dos renglones. */
const altoMinimoDelGrafico = (vista: VistaDelGrafico): number => Math.round(cabezaDelGrafico(vista) + 80 + 132 * ESCALA);

function grafico(vista: VistaDelGrafico, informe: InformeParaLasSalidas, marcas: readonly MarcaDelProfesional[], alto: number, C: PaletaNueva, color: string): Bloque {
  const relleno = 40;
  const cabeza = cabezaDelGrafico(vista);
  const g = componerElGrafico({
    serie: vista.serie,
    periodo: vista.periodo,
    datosAl: informe.chartData?.dataAsOf ?? informe.dataAsOf,
    revision: { start: informe.period.start, end: informe.period.end },
    marcas,
    ancho: (UTIL - 2 * relleno) / ESCALA,
    alto: (alto - cabeza - 2 * relleno) / ESCALA,
  });
  const unidad = unidadALaVista(vista.nombre, vista.serie.unit);
  const titulo = queEntre(`${vista.nombre}${unidad ? `, en ${unidad}` : ''}`, 'texto', [NOTA + 2, NOTA], UTIL - 2 * relleno, 1);
  return {
    alto,
    aire: AIRE_DEL_GRAFICO,
    piezas: (y) => {
      const x0 = MARGEN + relleno;
      const y0 = y + relleno + cabeza;
      const X = (x: number) => Math.round((x0 + x * ESCALA) * 10) / 10;
      const Y = (v: number) => Math.round((y0 + v * ESCALA) * 10) / 10;
      const de = vista.de ? queEntre(vista.de, 'textoFuerte', [44, 40, 36], UTIL - 2 * relleno, 1) : null;
      const piezas: Pieza[] = [{ t: 'caja', x: MARGEN, y, w: UTIL, h: alto, r: 44, relleno: C.superficie, opacidad: 0.72, borde: C.linea }];
      if (de) piezas.push({ t: 'texto', x: x0, y: y + relleno + 44, texto: de.renglones[0]!, letra: 'textoFuerte', tamano: de.tamano, color: C.tinta, juntas: JUNTAS.textoFuerte, desde: 'start' });
      piezas.push({ t: 'texto', x: x0, y: y + relleno + (de ? 100 : 40), texto: titulo.renglones[0] ?? '', letra: 'texto', tamano: titulo.tamano, color: C.tenue, juntas: JUNTAS.texto, desde: 'start' });
      for (const m of g.marcas) piezas.push({ t: 'caja', x: X(m.x0), y: Y(g.arriba - 8), w: Math.max(6, (m.x1 - m.x0) * ESCALA), h: (g.abajo - g.arriba + 8) * ESCALA, r: 10, relleno: C.senal, opacidad: 0.16 });
      for (const e of g.escala) {
        piezas.push({ t: 'trazo', d: `M${X(g.izquierda)} ${Y(e.y)}L${X(g.derecha)} ${Y(e.y)}`, color: C.linea, grosor: 2 });
        piezas.push({ t: 'texto', x: X(g.izquierda - 6), y: Y(e.y) + NOTA * 0.34, texto: e.texto, letra: 'dato', tamano: NOTA, color: C.tenue, juntas: 0, desde: 'end' });
      }
      for (const s of g.indicado?.tramos ?? []) {
        if (g.indicado!.tipo === 'RANGE') piezas.push({ t: 'caja', x: X(s.x0), y: Y(s.yAlto), w: (s.x1 - s.x0) * ESCALA, h: (s.yBajo - s.yAlto) * ESCALA, r: 6, relleno: C.tenue, opacidad: 0.2 });
        else piezas.push({ t: 'trazo', d: `M${X(s.x0)} ${Y(s.yAlto)}L${X(s.x1)} ${Y(s.yAlto)}`, color: C.tenue, grosor: 4, cortado: [14, 10] });
      }
      for (const l of g.lineas) if (l.length > 1) piezas.push({ t: 'trazo', d: l.map((p, i) => `${i === 0 ? 'M' : 'L'}${X(p.x)} ${Y(p.y)}`).join(''), color, grosor: 6, redondo: true });
      for (const p of g.puntos) piezas.push({ t: 'circulo', x: X(p.x), y: Y(p.y), r: Math.max(5, g.radio * ESCALA), relleno: color });
      for (const h of g.huecos) piezas.push({ t: 'circulo', x: X(h.x), y: Y(g.yDeLosHuecos), r: Math.min(8, Math.max(4, g.porDia * ESCALA * 0.3)), borde: C.tenue, grosor: 2 });
      for (const m of g.marcas) piezas.push(...letraDeLaMarca(X(m.xDeLaLetra), Y(g.yDeLasLetras), m.letra, C, 30));
      for (const e of g.eje) {
        piezas.push({ t: 'texto', x: X(e.x), y: Y(g.yDelEje) + NOTA, texto: e.texto, letra: 'dato', tamano: NOTA, color: C.tenue, juntas: 0, desde: 'middle' });
        if (e.semana) piezas.push({ t: 'texto', x: X(e.x), y: Y(g.yDelEje + 16) + NOTA, texto: e.semana, letra: 'dato', tamano: NOTA, color: C.tenue, juntas: 0, desde: 'middle' });
      }
      return piezas;
    },
  };
}

/** Si el gráfico tiene días sin registro, qué quiere decir el redondel vacío. */
const conHuecos = (vista: VistaDelGrafico, informe: InformeParaLasSalidas): boolean =>
  componerElGrafico({ serie: vista.serie, periodo: vista.periodo, datosAl: informe.chartData?.dataAsOf ?? informe.dataAsOf, revision: vista.periodo, marcas: [], ancho: 300, alto: 200 }).huecos.length > 0;

// ─── Cada imagen ──────────────────────────────────────────────────────────────────

interface Contexto {
  readonly informe: InformeParaLasSalidas;
  readonly C: PaletaNueva;
  readonly historia: boolean;
  /** El alto que queda entre la cabeza y el pie. */
  readonly lugar: number;
  /** El color del área de la revisión. */
  readonly color: string;
  readonly marcas: readonly MarcaDelProfesional[];
  readonly nombreDelEjercicio: NombreDelEjercicio;
}
/** El nombre del catálogo, para un gráfico guardado sin decir de qué ejercicio es. `null`, no se sabe. */
export type NombreDelEjercicio = (id: string) => string | null;

const sinRepetir = (partes: readonly (string | null)[]): string => partes.filter(Boolean).join(' ');

function bloquesDe(p: PantallaDelRecap, { informe, C, historia, lugar, color, marcas, nombreDelEjercicio }: Contexto): { readonly nombre: string; readonly paraLeer: string; readonly bloques: readonly Bloque[] } | null {
  if (p.tipo === 'portada') {
    const { antes, realce } = LO_QUE_DECIDIO[informe.decision.result];
    return { nombre: 'Portada', paraLeer: `Portada. ${antes} ${realce}. ${p.periodo}.`, bloques: [aroDelPeriodo(informe, marcas, C, color)] };
  }
  if (p.tipo === 'hallazgo') {
    const h = informe.findings.find((f) => f.number === p.numero)!;
    const guardada = vistaDeLaLamina(vistasDelHallazgo(informe, h).vistas);
    const vista = guardada?.ejercicioId ? { ...guardada, de: nombreDelEjercicio(guardada.ejercicioId) } : guardada;
    const suyas = marcasDelPeriodo(h.signals, vista ? vista.periodo : periodoDelHallazgo(h, informe));
    const entrada = texto('Lo que vimos', { letra: 'realce', tamanos: [64], color: C.enlace, renglon: 1.2, maximo: 1 });
    const conLaFrase = (tamanos: readonly number[]): Bloque[] => [entrada, texto(p.frase, { letra: 'tituloFino', tamanos, color: C.tinta, renglon: 1.16, maximo: vista ? (historia ? 4 : 3) : 6 })];
    let bloques = conLaFrase(vista ? TAMANOS_CON_GRAFICO : [104, 92, 80, 70]);
    if (vista) {
      const abajo = conHuecos(vista, informe) ? [nota('Los redondeles vacíos son días sin registro.', C, 26, 1)] : [];
      // El gráfico toma lo que dejan los textos, sin volverse una torre. Si no le alcanza, se achica la frase.
      const libre = (): number => lugar - altoDe([...bloques, ...abajo]) - AIRE_DEL_GRAFICO - 28;
      for (let i = 1; i < TAMANOS_CON_GRAFICO.length && libre() < altoMinimoDelGrafico(vista); i++) bloques = conLaFrase(TAMANOS_CON_GRAFICO.slice(i));
      bloques.push(grafico(vista, informe, suyas, Math.round(Math.min(720, libre())), C, color), ...abajo);
    } else if (p.cambioPrincipal && p.medidas.length === 0) {
      bloques.push({ ...texto(p.cambioPrincipal.cambio, { letra: 'titulo', tamanos: [190, 160, 130], color: C.antropometria2, renglon: 1.1, maximo: 1 }), aire: 60 }, nota(`${p.cambioPrincipal.medida} · ${p.cambioPrincipal.base}`, C, 6));
    }
    if (!vista && h.evidence.kind === 'FIGURE') {
      const deLaFigura = h.evidence.measures;
      const medidas = p.medidas.flatMap((m, i) => medidaComoAvance(deLaFigura[i]!, m.nombre, m.cambio) ?? []).slice(0, historia ? 4 : 3);
      bloques.push(...medidas.map((m) => deAntesAAhora(m, C, C.antropometria2, conElCambioAbajo(medidas))));
    }
    return { nombre: `Lo que vimos, ${p.numero}`, paraLeer: `Lo que vimos, ${p.numero}. ${p.frase}${vista ? ` Con su gráfico: ${sinRepetir([vista.de ? `${vista.de},` : null, vista.nombre])}.` : ''}`, bloques };
  }
  if (p.tipo === 'fisico' || p.tipo === 'fuerza') {
    const tipo = p.tipo === 'fisico' ? 'cuerpo' : 'fuerza';
    const suyos = avances(informe).filter((a) => a.tipo === tipo).slice(0, historia ? 4 : 3);
    if (suyos.length === 0) return null;
    const { antes, realce } = tipo === 'cuerpo' ? { antes: 'Vas hacia', realce: 'tu objetivo' } : { antes: 'Más fuerza', realce: 'que al empezar' };
    const aclara = p.tipo === 'fisico' ? `${p.base.charAt(0).toLocaleUpperCase('es-AR')}${p.base.slice(1)}.` : (deDondeSaleLaFuerza(informe) ?? p.nota);
    const suColor = tipo === 'cuerpo' ? C.antropometria2 : C.entrenamiento2;
    return {
      nombre: tipo === 'cuerpo' ? 'Tu cuerpo' : 'Tu fuerza',
      paraLeer: `${antes} ${realce}. ${suyos.map((a) => `${a.nombre}, ${a.cambio}`).join('; ')}. ${aclara}`,
      bloques: [...frase(antes, realce, C, suyos.length > 3 ? 88 : 104), ...suyos.map((a, i) => ({ ...deAntesAAhora(a, C, suColor, conElCambioAbajo(suyos)), ...(i === 0 ? { aire: 52 } : {}) })), nota(aclara, C, 40)],
    };
  }
  if (p.tipo === 'constancia') {
    const que = p.texto.replace(/^\d+ de \d+ /, '');
    return {
      nombre: 'Tu constancia',
      paraLeer: `${p.texto}.${p.antes ? ` ${p.antes}` : ''}`,
      bloques: [
        aroDeLaCuenta(p.cuenta, p.base, C, color),
        texto(que, { letra: 'tituloFino', tamanos: [64, 56, 48], color: C.tinta, renglon: 1.2, maximo: 1, aire: 52, desde: 'middle' }),
        ...(p.antes ? [texto(p.antes, { letra: 'texto', tamanos: [NOTA + 4], color: C.tenue, maximo: 1, aire: 12, desde: 'middle' })] : []),
      ],
    };
  }
  const { antes, realce } = p.fecha ? { antes: 'La próxima,', realce: `el ${p.fecha}` } : { antes: 'Lo que', realce: 'sigue' };
  const que = p.texto.trim();
  return {
    nombre: 'Lo que sigue',
    paraLeer: `${antes} ${realce}.${que ? ` ${que}` : ''}`,
    bloques: [
      ...frase(antes, realce, C, 132),
      ...(que
        ? [
            ...(p.fecha ? [texto('Hasta entonces', { letra: 'textoFuerte', tamanos: [NOTA + 4], color: C.tenue, maximo: 1, aire: 70 })] : []),
            texto(que, { letra: 'texto', tamanos: [54, 48, 42, 38], color: C.tinta, renglon: 1.42, maximo: historia ? 10 : 7, aire: p.fecha ? 14 : 60 }),
          ]
        : []),
    ],
  };
}

type MedidaDeLaFigura = Extract<InformeParaLasSalidas['findings'][number]['evidence'], { kind: 'FIGURE' }>['measures'][number];

function medidaComoAvance(m: MedidaDeLaFigura, nombre: string, cambio: string | null): Avance | null {
  if (!m.current || !m.compared || cambio === null) return null;
  return { clave: m.key, nombre, antes: m.compared.value, ahora: m.current.value, unidad: m.current.unit, decimales: 1, cambio, desde: null, hasta: null, tipo: 'cuerpo' };
}

/** Lo que se repite en todas: el fondo, de qué revisión es, de cuándo, y quién la hizo. */
function marco(numero: number, { informe, C, color }: Contexto, alto: number, libre: number): Pieza[] {
  const area = NOMBRE_DEL_AREA[informe.area === 'NUTRITION' ? 'NUTRICION' : 'ENTRENAMIENTO'];
  const pie = alto - libre;
  const { start, end } = informe.period;
  const quien = queEntre(`con ${informe.author.name}`, 'texto', [NOTA + 2, NOTA], 470, 1);
  return [
    { t: 'caja', x: 0, y: 0, w: ANCHO, h: alto, r: 0, relleno: C.fondo },
    { t: 'luz', x: numero % 2 === 0 ? ANCHO * 0.92 : ANCHO * 0.06, y: alto * 0.08, r: 760, color: C.accion, opacidad: 0.15 },
    { t: 'luz', x: numero % 2 === 0 ? ANCHO * 0.04 : ANCHO * 0.96, y: alto * 0.94, r: 820, color, opacidad: 0.2 },
    { t: 'circulo', x: MARGEN + 9, y: libre + 24, r: 9, relleno: color },
    { t: 'texto', x: MARGEN + 34, y: libre + 36, texto: `Revisión de ${area}`, letra: 'textoFuerte', tamano: NOTA + 2, color: C.tinta, juntas: JUNTAS.textoFuerte, desde: 'start' },
    { t: 'texto', x: ANCHO - MARGEN, y: libre + 36, texto: start === end ? fechaCorta(end) : `${fechaCorta(start)} – ${fechaCorta(end)}`, letra: 'dato', tamano: NOTA, color: C.tenue, juntas: 0, desde: 'end' },
    { t: 'esfera', x: MARGEN - 6, y: pie - 68, lado: 72 },
    { t: 'texto', x: MARGEN + 80, y: pie - 20, texto: 'hecho con BE', letra: 'textoFuerte', tamano: NOTA + 2, color: C.tinta, juntas: JUNTAS.textoFuerte, desde: 'start' },
    { t: 'texto', x: ANCHO - MARGEN, y: pie - 20, texto: quien.renglones[0]!, letra: 'texto', tamano: quien.tamano, color: C.tenue, juntas: JUNTAS.texto, desde: 'end' },
  ];
}

/** Los bloques, al medio del lugar que les queda entre la cabeza y el pie. */
function componer(bloques: readonly Bloque[], desde: number, hasta: number): Pieza[] {
  let y = desde + Math.max(0, (hasta - desde - altoDe(bloques)) / 2);
  return bloques.flatMap((b, i) => {
    y += aireDe(b, i);
    const piezas = b.piezas(y);
    y += b.alto;
    return piezas;
  });
}

/** Lo que ocupan la cabeza y el pie, con su aire. */
const CABEZA = 84;
const PIE = 108;

/** Los ejercicios de los que hay que buscar el nombre. */
export const ejerciciosSinNombrar = (informe: InformeParaLasSalidas): string[] => [
  ...new Set(
    informe.recap.items.flatMap(({ finding }) => {
      const h = informe.findings.find((f) => f.number === finding);
      return h ? vistasDelHallazgo(informe, h).vistas.flatMap((v) => (v.ejercicioId ? [v.ejercicioId] : [])) : [];
    }),
  ),
];

/** Las imágenes de una revisión, en orden. Vacío si el profesional no eligió nada para compartir. */
export function laminasDeLaRevision(informe: InformeParaLasSalidas, C: PaletaNueva, nombreDelEjercicio: NombreDelEjercicio = () => null): Laminas {
  const { ancho, alto } = TAMANO_DEL_RECAP[informe.recap.format];
  const historia = informe.recap.format === 'STORY_9_16';
  const libre = historia ? LIBRE.historia : LIBRE.carrusel;
  const pantallas = pantallasDelRecap(informe);
  const elegidos = new Set(pantallas.flatMap((p) => (p.tipo === 'hallazgo' ? [p.numero] : [])));
  const contexto: Contexto = {
    informe,
    C,
    historia,
    nombreDelEjercicio,
    lugar: alto - 2 * libre - CABEZA - PIE,
    color: informe.area === 'NUTRITION' ? C.nutricion2 : C.entrenamiento2,
    // Una letra que no se explica en ninguna imagen no le dice nada a quien la mira.
    marcas: marcasDelPeriodo(informe.findings.filter((h) => elegidos.has(h.number)).flatMap((h) => h.signals), { start: informe.period.start, end: informe.period.end }),
  };
  const laminas = pantallas.flatMap((p, i): Lamina[] => {
    const armada = bloquesDe(p, contexto);
    if (!armada) return [];
    return [
      {
        clave: p.tipo === 'hallazgo' ? `hallazgo-${p.numero}` : p.tipo,
        nombre: armada.nombre,
        paraLeer: armada.paraLeer,
        piezas: [...marco(i, contexto, alto, libre), ...componer(armada.bloques, libre + CABEZA, alto - libre - PIE)],
      },
    ];
  });
  return { ancho, alto, historia, laminas };
}

/** El nombre del archivo: «revision-de-nutricion-2.png». Sin el nombre de nadie: se guarda en un teléfono que se presta. */
export const archivoDeLaLamina = (informe: Pick<InformeParaLasSalidas, 'area'>, i: number): string => `revision-de-${informe.area === 'NUTRITION' ? 'nutricion' : 'entrenamiento'}-${i + 1}.png`;
