/**
 * La lámina de Medidas, sin dibujo: el cuerpo en el medio y cada medida al costado, atada a su lugar. Es la forma de las
 * láminas de Dirección (Circunferencias y Pliegues) llevada al teléfono: las cintas y los puntos van sobre el cuerpo, y el
 * número, al lado, con el cambio y la línea de todas las tomas.
 *
 * - **Ningún lugar se mueve** (DL-113): cintas y puntos salen de `figura-de-lamina.ts` (en @be/domain), con la imagen
 *   entera escalada. Lo que se acomoda es el tamaño del cuerpo, las tarjetas y los hilos.
 * - **Los miembros van a la izquierda y el tronco a la derecha,** como en el mapa de siempre (`ladoDelSitio`): los
 *   miembros se miden del lado derecho de la persona, que de frente queda a la izquierda de quien mira.
 * - **Si una columna tiene muchas medidas,** las tarjetas van sin la línea chica: el número y el cambio no se achican.
 * - **Con la letra grande** no entran al costado: cada lugar lleva un número y los valores van en una lista, abajo.
 */
import {
  anilloEnLaLamina,
  apilarTarjetas,
  esPliegueDeLaCaraPosterior,
  FIGURAS_DE_LA_LAMINA,
  puntoEnLaLamina,
  ROTULO_EN_LA_LAMINA,
  TARJETAS_DE_PERIMETROS,
  TARJETAS_DE_PLIEGUES,
  type ClaveDeLaLamina,
  type RectanguloEnLaLamina,
  type SexoDeLaLamina,
} from '@be/domain';
import { ESCALA_DESDE_LA_QUE_VAN_NUMEROS, ladoDelSitio, type FamiliaDeLaFigura, type LadoDelMapa } from '../../composicion-de-la-figura';
import { anchoDelNombre } from './ancho-del-nombre';

/** La imagen de la figura mide 900 × 1350: el ancho es dos tercios del alto. */
const PROPORCION_DE_LA_IMAGEN = 2 / 3;

export const LAMINA = {
  /** El alto del cuerpo, si entra con sus dos columnas. */
  altoDelCuerpo: 388,
  /** Con el cuerpo más chico que esto, los lugares quedan tan juntos que el dibujo deja de orientar. */
  altoMinimoDelCuerpo: 250,
  /** El ancho de una tarjeta, en fracción del ancho de la lámina, entre estos topes. */
  fraccionDeLaTarjeta: 0.312,
  anchoMinimoDeTarjeta: 111,
  anchoMaximoDeTarjeta: 168,
  /** Lo mínimo entre una tarjeta y el cuerpo: por ahí bajan los hilos. */
  calle: 10,
  /** Con menos que esto entre las dos columnas, el cuerpo no entra: van los números. */
  minimoParaElCuerpo: 70,
  separacion: 7,
  relleno: { horizontal: 9, vertical: 7 },
  letra: { nombre: 13, cambio: 12 },
  interlinea: { nombre: 16, valor: 24, cambio: 16 },
  /** La línea chica con todas las tomas y el aire que lleva arriba. */
  linea: 22,
  /** Con más tarjetas que estas en una columna, van sin la línea chica. */
  conLineaHasta: 4,
  /** El punto de un pliegue. */
  radioDelPunto: 5,
  /** El redondel con el número, si los valores van en una lista. */
  numero: 26,
} as const;

export interface LugarDeLaMedida {
  readonly clave: ClaveDeLaLamina;
  readonly cx: number;
  readonly cy: number;
  /** La cinta de una circunferencia; `null` en un pliegue, que es un punto. */
  readonly anillo: { readonly rx: number; readonly ry: number } | null;
  /** Se mide atrás: la figura está de frente, y ahí el punto va hueco. */
  readonly posterior: boolean;
}

export interface TarjetaDeLaMedida {
  readonly clave: ClaveDeLaLamina;
  readonly lado: LadoDelMapa;
  /** El número que ata el lugar con su renglón, cuando los valores van en una lista. */
  readonly numero: number;
  readonly rotulo: string;
  readonly renglonesDelRotulo: 1 | 2;
  readonly x: number;
  readonly y: number;
  readonly ancho: number;
  readonly alto: number;
}

export interface HiloDeLaMedida {
  readonly clave: ClaveDeLaLamina;
  readonly posterior: boolean;
  readonly desde: { readonly x: number; readonly y: number };
  readonly quiebre: number;
  readonly hasta: { readonly x: number; readonly y: number };
}

export interface LaminaCompuesta {
  readonly modo: 'TARJETAS' | 'NUMEROS';
  readonly ancho: number;
  readonly alto: number;
  /** Dónde va la imagen entera de la figura. */
  readonly imagen: RectanguloEnLaLamina;
  readonly conLinea: boolean;
  readonly lugares: readonly LugarDeLaMedida[];
  readonly tarjetas: readonly TarjetaDeLaMedida[];
  readonly hilos: readonly HiloDeLaMedida[];
}

/** Las medidas de una familia que tienen lugar en la figura, en el orden de las láminas. */
export function lugaresDeLaFamilia(familia: FamiliaDeLaFigura, medidas: readonly { readonly metrica: string }[]): readonly ClaveDeLaLamina[] {
  const conValor = new Set(medidas.map((m) => m.metrica));
  return (familia === 'PERIMETROS' ? TARJETAS_DE_PERIMETROS.ENTERO : TARJETAS_DE_PLIEGUES.ENTERO).flat().filter((c) => conValor.has(c));
}

const entra = (texto: string, util: number, escala: number): boolean => anchoDelNombre(texto, LAMINA.letra.nombre * escala) <= util;
const renglonesDe = (rotulo: string, util: number, escala: number): 1 | 2 => (entra(rotulo, util, escala) ? 1 : 2);
/** El lugar para escribir adentro de una tarjeta: su ancho sin el aire de los costados ni el borde. */
const utilDe = (anchoDeTarjeta: number): number => anchoDeTarjeta - 2 * LAMINA.relleno.horizontal - 2;

/** El alto de una tarjeta con su nombre, su número, su cambio y, si va, su línea. */
function altoDeLaTarjeta(renglones: 1 | 2, conLinea: boolean, escala: number): number {
  const { interlinea, relleno, linea } = LAMINA;
  return Math.ceil((renglones * interlinea.nombre + interlinea.valor + interlinea.cambio) * escala + 2 * relleno.vertical + 2 + (conLinea ? linea : 0));
}

export function componerLaLamina({
  ancho,
  sexo,
  familia,
  medidas,
  escalaDeLetra = 1,
  tope = LAMINA.altoDelCuerpo,
}: {
  readonly ancho: number;
  readonly sexo: SexoDeLaLamina;
  readonly familia: FamiliaDeLaFigura;
  readonly medidas: readonly { readonly metrica: string }[];
  readonly escalaDeLetra?: number;
  /** Lo más alto que puede ser el cuerpo, si el lugar es menos que el de siempre. */
  readonly tope?: number;
}): LaminaCompuesta | null {
  const figura = FIGURAS_DE_LA_LAMINA[sexo].ENTERO;
  const perimetro = (c: ClaveDeLaLamina) => figura.perimetros[c as keyof typeof figura.perimetros];
  const pliegue = (c: ClaveDeLaLamina) => figura.pliegues[c as keyof typeof figura.pliegues];
  const claves = lugaresDeLaFamilia(familia, medidas).filter((c) => (familia === 'PERIMETROS' ? perimetro(c) : pliegue(c)) !== undefined);
  if (ancho <= 0 || claves.length === 0) return null;
  const escala = Math.max(1, escalaDeLetra);
  const conNombre = Math.round(Math.min(LAMINA.anchoMaximoDeTarjeta, Math.max(LAMINA.anchoMinimoDeTarjeta, ancho * LAMINA.fraccionDeLaTarjeta)));
  // Un nombre nunca se parte por la mitad de una palabra: si una no entra, o el cuerpo se queda sin lugar, van los números.
  const enNumeros =
    escala >= ESCALA_DESDE_LA_QUE_VAN_NUMEROS ||
    ancho - 2 * (conNombre + LAMINA.calle) < LAMINA.minimoParaElCuerpo ||
    claves.some((c) => ROTULO_EN_LA_LAMINA[c].split(' ').some((palabra) => !entra(palabra, utilDe(conNombre), escala)));
  const anchoDeTarjeta = enNumeros ? LAMINA.numero : conNombre;

  // El cuerpo entra entre las dos columnas: si no hay lugar, se achica entero, nunca se deforma.
  const libre = ancho - 2 * (anchoDeTarjeta + LAMINA.calle);
  const porElAncho = (libre / (figura.cuerpo.ancho / 100) / PROPORCION_DE_LA_IMAGEN) * (figura.cuerpo.alto / 100);
  const altoDelCuerpo = Math.max(LAMINA.altoMinimoDelCuerpo, Math.min(tope, porElAncho));
  const altoDeLaImagen = altoDelCuerpo / (figura.cuerpo.alto / 100);
  const anchoDeLaImagen = altoDeLaImagen * PROPORCION_DE_LA_IMAGEN;

  const lados = { IZQUIERDA: claves.filter((c) => ladoDelSitio(c) === 'IZQUIERDA'), DERECHA: claves.filter((c) => ladoDelSitio(c) === 'DERECHA') };
  const conLinea = !enNumeros && Math.max(lados.IZQUIERDA.length, lados.DERECHA.length) <= LAMINA.conLineaHasta;
  const util = utilDe(anchoDeTarjeta);
  const medida = (clave: ClaveDeLaLamina) => {
    const rotulo = ROTULO_EN_LA_LAMINA[clave];
    const renglones = renglonesDe(rotulo, util, escala);
    return { rotulo, renglones, alto: enNumeros ? LAMINA.numero : altoDeLaTarjeta(renglones, conLinea, escala) };
  };
  const altoDeLaColumna = (cuales: readonly ClaveDeLaLamina[]): number => cuales.reduce((s, c) => s + medida(c).alto, 0) + Math.max(0, cuales.length - 1) * LAMINA.separacion;
  const alto = Math.ceil(Math.max(altoDelCuerpo, altoDeLaColumna(lados.IZQUIERDA), altoDeLaColumna(lados.DERECHA)));

  const imagen: RectanguloEnLaLamina = {
    x: ancho / 2 - (anchoDeLaImagen * figura.cuerpo.centroX) / 100,
    y: (alto - altoDelCuerpo) / 2 - (altoDeLaImagen * figura.cuerpo.arriba) / 100,
    ancho: anchoDeLaImagen,
    alto: altoDeLaImagen,
  };

  const lugares = claves.map((clave): LugarDeLaMedida => {
    if (familia === 'PERIMETROS') {
      const a = anilloEnLaLamina(imagen, perimetro(clave)!);
      return { clave, cx: a.cx, cy: a.cy, anillo: { rx: a.rx, ry: a.ry }, posterior: false };
    }
    const p = puntoEnLaLamina(imagen, pliegue(clave)!);
    return { clave, cx: p.cx, cy: p.cy, anillo: null, posterior: esPliegueDeLaCaraPosterior(clave) };
  });
  const lugarDe = new Map(lugares.map((l) => [l.clave, l]));

  const columna = (lado: LadoDelMapa): Omit<TarjetaDeLaMedida, 'numero'>[] => {
    const cuales = lados[lado];
    const datos = cuales.map(medida);
    const bordes = apilarTarjetas(
      cuales.map((c, i) => ({ alto: datos[i]!.alto, centroDeseado: lugarDe.get(c)!.cy })),
      { tope: 0, piso: alto, separacion: LAMINA.separacion },
      'CENTRO',
    );
    return cuales.map((clave, i) => ({
      clave,
      lado,
      rotulo: datos[i]!.rotulo,
      renglonesDelRotulo: datos[i]!.renglones,
      x: lado === 'IZQUIERDA' ? 0 : ancho - anchoDeTarjeta,
      y: Math.round(bordes[i]!),
      ancho: anchoDeTarjeta,
      alto: datos[i]!.alto,
    }));
  };
  // Los números van de arriba hacia abajo, primero los miembros: es el orden en que se lee la lista.
  const tarjetas = (['IZQUIERDA', 'DERECHA'] as const).flatMap((lado) => columna(lado).sort((a, b) => a.y - b.y)).map((t, i): TarjetaDeLaMedida => ({ ...t, numero: i + 1 }));

  const hilos = tarjetas.map((t): HiloDeLaMedida => {
    const lugar = lugarDe.get(t.clave)!;
    const izquierda = t.lado === 'IZQUIERDA';
    const borde = lugar.anillo ? lugar.anillo.rx : LAMINA.radioDelPunto;
    const x = izquierda ? t.x + t.ancho : t.x;
    return {
      clave: t.clave,
      posterior: lugar.posterior,
      // Sale de la altura del número, y no del medio de la tarjeta, si el lugar queda más arriba o más abajo que ella.
      desde: { x, y: Math.min(t.y + t.alto - 12, Math.max(t.y + 12, lugar.cy)) },
      quiebre: izquierda ? x + LAMINA.calle * 0.7 : x - LAMINA.calle * 0.7,
      hasta: { x: izquierda ? lugar.cx - borde : lugar.cx + borde, y: lugar.cy },
    };
  });
  return { modo: enNumeros ? 'NUMEROS' : 'TARJETAS', ancho, alto, imagen, conLinea, lugares, tarjetas, hilos };
}
