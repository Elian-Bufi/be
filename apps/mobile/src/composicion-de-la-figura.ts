/**
 * La composición de la figura de la toma en el teléfono (DL-111): dónde van el cuerpo, cada sitio, cada tarjeta con sus
 * filas y cada guía. Es lógica pura, sin React: la usan el componente (`pantallas/figura-de-la-toma.tsx`) y la maqueta del
 * navegador, que así dibuja exactamente lo mismo que la APK.
 *
 * Dos modos. En la prueba de la 0.13.1, con la letra al máximo, los rótulos se cortaban y el texto de la figura no crecía
 * con el resto (Dirección, 2026-10-03).
 * - **TARJETAS** (el mapa; propuesta de Antropometría del 2026-12-02, A1). El cuerpo mide 286 dp de alto (eran unos 432),
 *   va centrado, y una tarjeta por sitio lo rodea: los miembros a la izquierda (se miden del lado derecho de la persona,
 *   que de frente queda a la izquierda) y el tronco a la derecha, cada una de 96 × 56 dp con el nombre y el valor, unida a
 *   su sitio por una guía. Así la figura y sus valores entran en la primera pantalla de un teléfono de 360 × 800. Se usa
 *   cuando todo el texto entra con la letra que eligió la persona; un nombre largo va en dos líneas y la tarjeta crece.
 * - **NUMEROS.** Si el texto no entra, cada sitio lleva un número en una columna angosta, unido por su guía. Los valores
 *   van debajo de la figura, en una lista con los mismos números que crece con la letra sin tope. El cuerpo queda más
 *   grande, porque las tarjetas ya no ocupan la mitad del ancho.
 *
 * Los sitios no se mueven nunca (DL-113): cambian las tarjetas, las guías y el tamaño del cuerpo, que se escala entero
 * con su capa de puntos. En cada columna, las tarjetas se apilan por el centro de sus sitios (`apilarTarjetas`).
 *
 * **Mapa corporal** (DL-118, Dirección 2026-10-05). Las filas llevan el nombre y el valor de la toma: el mapa responde
 * «¿cuáles son mis medidas más recientes?». Los gráficos chicos por orden de toma que llevaban las filas desde el cierre
 * del 2026-10-04 se retiraron: el progreso va en la vista Progreso, con fechas reales y la figura de cada zona
 * (`componerLaFiguraDeZona`, al final de este módulo).
 *
 * **Encuadre.** En el mapa (`MAPA`), el cuerpo mide 286 dp si entra con sus dos columnas; en una lámina más angosta se
 * achica lo justo, entero. Con números (`ENCUADRE`; entero desde AV2-19), el cuerpo es grande y va a la derecha, con el
 * borde derecho de su caja a un margen del de la lámina (AV2-D6). En los dos, el tamaño sale del ancho de la lámina y de
 * los sitios posibles de la familia, no de cuántas medidas tiene la toma, y el cuerpo empieza arriba: sumar medidas
 * alarga las columnas hacia abajo, pero no achica el cuerpo ni deja un hueco encima. Figura, anillos, puntos, guías y
 * zonas de toque salen del mismo rectángulo de la imagen: la misma escala y el mismo desplazamiento.
 *
 * **Tarjetas del mapa.** El nombre arriba, a 12 sp, y el valor abajo, a 16 sp en negrita con la unidad más chica; si la
 * composición pide la diferencia, va en una tercera línea. Cada tarjeta es el objetivo táctil de su sitio.
 *
 * El ancho de un texto se estima por la cantidad de letras, con un ancho medio holgado para Roboto. Si la estimación se
 * pasa, la fila queda más alta o la figura pasa a números, nunca se corta.
 */
import {
  ACHATAMIENTO_DEL_ANILLO,
  anilloEnLaLamina,
  apilarTarjetas,
  esPliegueDeLaCaraPosterior,
  FIGURAS_DE_LA_LAMINA,
  numero,
  puntoEnLaLamina,
  ROTULO_EN_LA_LAMINA,
  TARJETAS_DE_PERIMETROS,
  TARJETAS_DE_PLIEGUES,
  type ClaveDeLaLamina,
  type MedidaDeLaToma,
  type RectanguloEnLaLamina,
  type SexoDeLaLamina,
} from '@be/domain';
import { medidaConUnDecimal } from './formato';

export type FamiliaDeLaFigura = 'PERIMETROS' | 'PLIEGUES';
export type ModoDeLaFigura = 'TARJETAS' | 'NUMEROS';

/** Tamaños de letra de la figura en sp, antes de la escala de la persona, y sus interlineados. */
export const LETRA = { rotulo: 13, valor: 15, detalle: 12, ficha: 12 } as const;
export const INTERLINEA = { rotulo: 17, valor: 20, detalle: 16 } as const;

/**
 * El mapa (propuesta de Antropometría del 2026-12-02, A1): el cuerpo a dos tercios, centrado, con una tarjeta por sitio a
 * cada lado. Ver el comentario del módulo.
 */
export const MAPA = {
  /** El alto del cuerpo, en dp, si entra con sus dos columnas: se fija por el alto de la pantalla, no por el ancho. */
  altoDelCuerpo: 286,
  /** La tarjeta de un sitio: su ancho, y su alto con el nombre en una línea. */
  anchoDeTarjeta: 96,
  altoDeTarjeta: 56,
  /** Entre dos tarjetas de la misma columna. */
  separacion: 6,
  /**
   * Lo mínimo entre una tarjeta y el dibujo del cuerpo o de un sitio: ahí dobla la guía. Con 10, en la lámina de un
   * teléfono de 360 dp (320 de ancho) el cuerpo entra con sus 286 dp, también el anillo de la muñeca del hombre.
   */
  calle: 10,
  /**
   * Si el cuerpo tiene que bajar de esta fracción de su alto para que entren las columnas, la figura pasa a números: más
   * chico, los sitios quedan tan juntos que el dibujo ya no orienta.
   */
  achiqueMaximo: 0.75,
  letra: { nombre: 12, valor: 16, unidad: 12, diferencia: 12 },
  interlinea: { nombre: 16, valor: 22, diferencia: 16 },
  relleno: { horizontal: 8, vertical: 6 },
} as const;

/** El ancho promedio de una letra del rótulo (en semibold), como fracción de su tamaño: una estimación conservadora. */
export const ANCHO_DE_LA_LETRA = 0.6;
/** Lo mínimo a que se achica el nombre de un sitio para que su palabra más larga entre entera, en sp. */
export const LETRA_MINIMA_DEL_ROTULO = 9;

/**
 * Crítica de Dirección del 2026-12-03 (prueba de la 0.35): los nombres de los sitios partían una palabra por la mitad
 * («Subesca pular», «Supraespina l»). El rótulo corta entre palabras; si su palabra más larga no entra a lo ancho de la
 * tarjeta con la letra de la persona, se achica la letra (de a medio punto, hasta 9 sp) en vez de partirla. Si ni así
 * entra, la pantalla parte con guion (`android_hyphenationFrequency`), nunca sin él.
 */
export function letraDelRotulo(rotulo: string, anchoUtil: number, escalaDeLetra = 1, letra: number = MAPA.letra.nombre): number {
  const larga = Math.max(0, ...rotulo.split(/\s+/).map((p) => p.length));
  if (larga === 0 || anchoUtil <= 0) return letra;
  const porPunto = larga * ANCHO_DE_LA_LETRA * Math.max(1, escalaDeLetra);
  if (porPunto * letra <= anchoUtil) return letra;
  return Math.max(LETRA_MINIMA_DEL_ROTULO, Math.floor((anchoUtil / porPunto) * 2) / 2);
}

/**
 * Los sitios de los miembros: van en la columna de la izquierda del mapa. Los demás, los del tronco, en la de la derecha.
 * Es una regla del dibujo, no de la anatomía: ningún sitio se mueve.
 */
export const SITIOS_DE_LOS_MIEMBROS: readonly ClaveDeLaLamina[] = [
  'perimetro-brazo-relajado',
  'perimetro-brazo-flexionado',
  'perimetro-antebrazo',
  'perimetro-muneca',
  'perimetro-muslo',
  'perimetro-pantorrilla',
  'perimetro-tobillo',
  'pliegue-triceps',
  'pliegue-biceps',
  'pliegue-antebrazo',
  'pliegue-muslo-frontal',
  'pliegue-pantorrilla',
];

export type LadoDelMapa = 'IZQUIERDA' | 'DERECHA';

/** En qué columna del mapa va un sitio: los miembros a la izquierda, el tronco a la derecha. */
export const ladoDelSitio = (clave: ClaveDeLaLamina): LadoDelMapa => (SITIOS_DE_LOS_MIEMBROS.includes(clave) ? 'IZQUIERDA' : 'DERECHA');

/** El número y la unidad de un valor de la figura («78,4 cm» → «78,4» y «cm»), para escribir la unidad más chica. */
export function partesDelValor(valor: string): { readonly numero: string; readonly unidad: string } {
  const corte = valor.lastIndexOf(' ');
  return corte < 0 ? { numero: valor, unidad: '' } : { numero: valor.slice(0, corte), unidad: valor.slice(corte + 1) };
}

/**
 * El encuadre del cuerpo con números (pulido del 2026-10-04): grande, a la derecha y, desde AV2-19, entero. Ver el
 * comentario del módulo.
 */
export const ENCUADRE = {
  /**
   * El ancho de la imagen de la lámina, en veces el ancho de la lámina en el teléfono. Era 1,44, con el hombro derecho
   * recortado; desde AV2-19 (AV2-D6) el cuerpo se ve entero.
   */
  anchoDeLaImagen: 1.0,
  /**
   * Lo que queda entre el borde derecho de la caja del cuerpo y el de la lámina, en fracción del ancho de la imagen
   * (AV2-19). Lo que se ve a la derecha del eje sale de la caja de cada figura (`aLaDerechaDelEje`): ≈ 0,233 en el hombre
   * y ≈ 0,214 en la mujer. Antes era un 0,13 fijo, que cortaba el hombro.
   */
  margenDelCuerpo: 0.015,
} as const;

/**
 * Cuánto se ve a la derecha del eje de la imagen, en fracción de su ancho: el borde derecho de la caja del cuerpo más el
 * margen (AV2-19). Ningún sitio cambia: la figura entera se escala con su capa de puntos.
 */
export function aLaDerechaDelEje(cuerpo: { readonly centroX: number; readonly ancho: number }): number {
  return (cuerpo.centroX - 50) / 100 + cuerpo.ancho / 200 + ENCUADRE.margenDelCuerpo;
}
/** El radio del punto de un pliegue con su halo, en dp: su dibujo entero queda a la vista. */
const RADIO_DEL_PUNTO = 7;

/**
 * El alto mínimo de una fila de tarjeta: es un objetivo táctil, y la regla de la APK es 48 dp (guía de UX §5). En el
 * mapa, cada tarjeta es una fila y mide 56 o más.
 */
export const ALTO_MINIMO_DE_FILA = 48;
/** Cuánto se aleja un toque del dibujo de un sitio y lo sigue eligiendo: 24 dp alrededor, un objetivo de 48 dp. */
export const RADIO_DE_TOQUE = 24;
/** Si otro sitio queda a menos de esta diferencia de distancia, el toque no elige: sería adivinar. Elige la fila. */
export const MARGEN_DE_AMBIGUEDAD = 8;
const MARGEN = 10;
/** Con números, lo que queda entre la columna y el sitio más a la izquierda: ahí doblan las guías, fuera del cuerpo. */
const CALLE = 28;
/** Desde esta escala de letra, las tarjetas laterales ya no entran bien en un teléfono: la figura pasa a números. */
export const ESCALA_DESDE_LA_QUE_VAN_NUMEROS = 1.3;
/** La ficha numerada crece con la letra hasta este tope; el número completo se repite en la lista, que no tiene tope. */
const ESCALA_MAXIMA_DE_LA_FICHA = 1.6;

export interface SitioDeLaFigura {
  readonly medida: MedidaDeLaToma;
  readonly clave: ClaveDeLaLamina;
  /** El número del sitio en el modo NUMEROS y en su lista, en el orden de las tarjetas del compositor. */
  readonly numero: number;
  readonly rotulo: string;
  readonly valor: string;
  /** La diferencia con la toma anterior comparable, con su signo; `null` si no hay. */
  readonly diferencia: string | null;
  readonly cx: number;
  readonly cy: number;
  /** El borde izquierdo del dibujo del sitio: el anillo o el punto. */
  readonly izquierda: number;
  /** El borde derecho: ahí llega la guía de una tarjeta de la columna de la derecha. */
  readonly derecha: number;
  readonly anillo: { readonly rx: number; readonly ry: number } | null;
  readonly posterior: boolean;
}

export interface FilaDeLaTarjeta {
  readonly sitio: SitioDeLaFigura;
  /** El centro vertical de la fila, donde llega la guía. */
  readonly y: number;
  readonly alto: number;
  readonly lineasDelRotulo: 1 | 2 | 3;
  /** Si el nombre y el valor van en la misma línea; si no, el valor va en la de abajo. La diferencia, si la hay, al final. */
  readonly enLinea: boolean;
}

export interface TarjetaDeLaFigura {
  /** La columna: en el mapa, los miembros a la izquierda y el tronco a la derecha; con números, siempre la izquierda. */
  readonly lado: LadoDelMapa;
  readonly x: number;
  readonly y: number;
  readonly ancho: number;
  readonly alto: number;
  readonly filas: readonly FilaDeLaTarjeta[];
}

export interface GuiaDeLaFigura {
  readonly clave: ClaveDeLaLamina;
  readonly desde: { readonly x: number; readonly y: number };
  readonly quiebre: number;
  readonly hasta: { readonly x: number; readonly y: number };
  readonly posterior: boolean;
}

export interface ComposicionDeLaFigura {
  readonly modo: ModoDeLaFigura;
  readonly ancho: number;
  readonly alto: number;
  readonly imagen: RectanguloEnLaLamina;
  /** En el orden de las tarjetas: es el de los números. */
  readonly sitios: readonly SitioDeLaFigura[];
  /** En NUMEROS, cada tarjeta es la ficha redonda de un número. */
  readonly tarjetas: readonly TarjetaDeLaFigura[];
  readonly guias: readonly GuiaDeLaFigura[];
  /** El diámetro de la ficha numerada (solo NUMEROS). */
  readonly ficha: number;
}

/** El ancho estimado de un texto en dp: letras por un ancho medio holgado de Roboto (más ancho en negrita). */
export function anchoEstimado(texto: string, tamano: number, negrita = false): number {
  return texto.length * tamano * (negrita ? 0.6 : 0.56);
}

/** El rótulo de un sitio en la figura: el del compositor y, en la cara posterior, «· posterior». */
export const rotuloDelSitio = (clave: ClaveDeLaLamina): string => `${ROTULO_EN_LA_LAMINA[clave]}${esPliegueDeLaCaraPosterior(clave) ? ' · posterior' : ''}`;

function diferenciaDe(m: MedidaDeLaToma): string | null {
  if (!m.diferencia) return null;
  const d = m.diferencia.delta;
  return `${d < 0 ? '−' : d > 0 ? '+' : ''}${numero(Math.abs(d))}`;
}

/** El ancho para el texto dentro de una tarjeta del mapa: su ancho menos el relleno de cada lado (el borde es un filo). */
const UTIL_DE_LA_TARJETA = MAPA.anchoDeTarjeta - 2 * MAPA.relleno.horizontal;

/**
 * Cómo va la tarjeta de un sitio en el mapa, o `null` si su texto no entra con la letra de la persona (la figura pasa a
 * números). El nombre puede ir en dos líneas, o en tres con la marca «· posterior», y entonces la tarjeta crece: nunca se
 * corta con «…».
 */
export function disponerTarjeta(s: Pick<SitioDeLaFigura, 'rotulo' | 'valor' | 'diferencia'>, escala: number): { readonly lineasDelRotulo: 1 | 2 | 3; readonly alto: number } | null {
  const { letra, interlinea, relleno } = MAPA;
  const nombre = anchoEstimado(s.rotulo, letra.nombre * escala);
  const partes = partesDelValor(s.valor);
  const valor = anchoEstimado(partes.numero, letra.valor * escala, true) + (partes.unidad ? anchoEstimado(` ${partes.unidad}`, letra.unidad * escala) : 0);
  const diferencia = s.diferencia ? anchoEstimado(s.diferencia, letra.diferencia * escala) : 0;
  // Con un renglón de holgura por línea: el nombre corta entre palabras, no donde llega el ancho.
  const porLinea = UTIL_DE_LA_TARJETA * 0.92;
  if (valor > UTIL_DE_LA_TARJETA || diferencia > UTIL_DE_LA_TARJETA || nombre > 3 * porLinea) return null;
  const lineasDelRotulo: 1 | 2 | 3 = nombre <= UTIL_DE_LA_TARJETA ? 1 : nombre <= 2 * porLinea ? 2 : 3;
  const texto = (lineasDelRotulo * interlinea.nombre + interlinea.valor + (s.diferencia ? interlinea.diferencia : 0)) * escala;
  return { lineasDelRotulo, alto: Math.max(MAPA.altoDeTarjeta, Math.ceil(texto) + 2 * relleno.vertical) };
}

export interface EntradaDeLaComposicion {
  /** El ancho disponible, en dp. */
  readonly ancho: number;
  readonly sexo: SexoDeLaLamina;
  readonly familia: FamiliaDeLaFigura;
  readonly medidas: readonly MedidaDeLaToma[];
  /** La escala de letra del sistema (`useWindowDimensions().fontScale`). */
  readonly escalaDeLetra: number;
  /**
   * Si cada fila lleva la diferencia con el anterior comparable (por omisión, sí). El mapa corporal de DL-118 muestra
   * solo el nombre y el valor: la diferencia y el progreso aparecen al tocar.
   */
  readonly diferencias?: boolean;
}

/**
 * La familia que se dibuja: la elegida, si la toma la tiene; si no, la otra. Con el selector de tomas (DL-117), la
 * elección sobrevive al cambio de toma, y una toma con una sola familia dejaba la silueta vacía.
 */
export function familiaQueSeVe(elegida: FamiliaDeLaFigura, hayPerimetros: boolean, hayPliegues: boolean): FamiliaDeLaFigura {
  if (elegida === 'PERIMETROS') return hayPerimetros ? 'PERIMETROS' : 'PLIEGUES';
  return hayPliegues ? 'PLIEGUES' : 'PERIMETROS';
}

export function componerLaFigura(entrada: EntradaDeLaComposicion): ComposicionDeLaFigura | null {
  const { ancho, sexo, familia, medidas } = entrada;
  const escala = Math.max(1, entrada.escalaDeLetra);
  const figura = FIGURAS_DE_LA_LAMINA[sexo].ENTERO;
  const porClave = new Map(medidas.map((m) => [m.metrica, m]));
  const lugares = (familia === 'PERIMETROS' ? figura.perimetros : figura.pliegues) as Readonly<Record<string, { x: number; ancho?: number } | undefined>>;
  // Los sitios con valor, en el orden de las tarjetas del compositor.
  const grupos: readonly (readonly ClaveDeLaLamina[])[] = familia === 'PERIMETROS' ? TARJETAS_DE_PERIMETROS.ENTERO : TARJETAS_DE_PLIEGUES.ENTERO;
  const claves = grupos.flat().filter((clave) => porClave.has(clave) && lugares[clave] !== undefined);
  if (claves.length === 0) return null;
  const punto = familia === 'PLIEGUES' ? RADIO_DEL_PUNTO : 0;
  // Todos los sitios posibles de la familia, con o sin valor: fijan el tamaño del cuerpo, que no cambia con la toma. `x`
  // es el corrimiento desde el eje de la imagen y `medio`, el medio ancho del anillo, en fracción del ancho de la imagen.
  const posibles = Object.values(lugares).flatMap((l) => (l ? [{ x: l.x / 100, medio: familia === 'PERIMETROS' ? (l.ancho ?? 0) / 200 : 0 }] : []));

  const sitiosEn = (imagen: RectanguloEnLaLamina): SitioDeLaFigura[] =>
    claves.map((clave) => {
      const medida = porClave.get(clave)!;
      const base = { medida, clave, numero: 0, rotulo: rotuloDelSitio(clave), valor: medidaConUnDecimal(medida.actual.punto.value, medida.actual.punto.unit), diferencia: entrada.diferencias === false ? null : diferenciaDe(medida) };
      if (familia === 'PERIMETROS') {
        const a = anilloEnLaLamina(imagen, figura.perimetros[clave as keyof typeof figura.perimetros]!);
        return { ...base, cx: a.cx, cy: a.cy, izquierda: a.cx - a.rx, derecha: a.cx + a.rx, anillo: { rx: a.rx, ry: Math.max(a.ry, 3) }, posterior: false };
      }
      const p = puntoEnLaLamina(imagen, figura.pliegues[clave as keyof typeof figura.pliegues]!);
      return { ...base, cx: p.cx, cy: p.cy, izquierda: p.cx - RADIO_DEL_PUNTO, derecha: p.cx + RADIO_DEL_PUNTO, anillo: null, posterior: esPliegueDeLaCaraPosterior(clave) };
    });

  const mapa = escala < ESCALA_DESDE_LA_QUE_VAN_NUMEROS ? elMapa() : null;
  return mapa ?? conNumeros();

  /** El mapa: el cuerpo de 286 dp, centrado, con los miembros a la izquierda y el tronco a la derecha (`MAPA`). */
  function elMapa(): ComposicionDeLaFigura | null {
    const { cuerpo } = figura;
    const proporcion = figura.altoPx / figura.anchoPx;
    // La caja del cuerpo va en el centro de la lámina. Lo que ocupan, a cada lado de ese centro, la caja y los sitios.
    const corrimiento = (cuerpo.centroX - 50) / 100;
    const deLaCaja = cuerpo.ancho / 200;
    const deLosSitios = Math.max(0, ...posibles.map((s) => Math.abs(s.x - corrimiento) + s.medio));
    // Lo que queda a cada lado del centro, después de la columna de tarjetas y la calle de las guías.
    const libre = ancho / 2 - (MARGEN / 2 + MAPA.anchoDeTarjeta + MAPA.calle);
    const porAlto = MAPA.altoDelCuerpo / (cuerpo.alto / 100) / proporcion;
    const anchoDeImagen = Math.min(porAlto, libre / deLaCaja, deLosSitios > 0 ? (libre - punto) / deLosSitios : Infinity);
    // En una lámina muy angosta las columnas no dejan lugar al cuerpo: van los números.
    if (!(anchoDeImagen >= porAlto * MAPA.achiqueMaximo)) return null;
    const altoDeImagen = anchoDeImagen * proporcion;
    const altoDelCuerpo = (altoDeImagen * cuerpo.alto) / 100;
    // El cuerpo empieza arriba, en el margen, sin importar el alto de las columnas.
    const imagen: RectanguloEnLaLamina = { x: ancho / 2 - (cuerpo.centroX / 100) * anchoDeImagen, y: MARGEN - (cuerpo.arriba / 100) * altoDeImagen, ancho: anchoDeImagen, alto: altoDeImagen };
    const conTarjeta: { readonly sitio: SitioDeLaFigura; readonly lineasDelRotulo: 1 | 2 | 3; readonly alto: number }[] = [];
    for (const sitio of sitiosEn(imagen)) {
      const d = disponerTarjeta(sitio, escala);
      if (!d) return null;
      conTarjeta.push({ sitio, ...d });
    }
    const columnas = (['IZQUIERDA', 'DERECHA'] as const).map((lado) => ({ lado, deLaColumna: conTarjeta.filter((t) => ladoDelSitio(t.sitio.clave) === lado) }));
    const necesario = Math.max(...columnas.map(({ deLaColumna }) => deLaColumna.reduce((t, x) => t + x.alto, 0) + Math.max(0, deLaColumna.length - 1) * MAPA.separacion + 2 * MARGEN));
    const alto = Math.max(altoDelCuerpo + 2 * MARGEN, necesario);
    const tarjetas: TarjetaDeLaFigura[] = [];
    const guias: GuiaDeLaFigura[] = [];
    // Los números: la columna de la izquierda de arriba hacia abajo, después la de la derecha.
    let n = 0;
    for (const { lado, deLaColumna } of columnas) {
      const bordes = apilarTarjetas(
        deLaColumna.map((t) => ({ alto: t.alto, centroDeseado: t.sitio.cy })),
        { tope: MARGEN, piso: alto - MARGEN, separacion: MAPA.separacion },
        'CENTRO',
      );
      const x = lado === 'IZQUIERDA' ? MARGEN / 2 : ancho - MARGEN / 2 - MAPA.anchoDeTarjeta;
      const orden = deLaColumna.map((_, i) => i).sort((a, b) => bordes[a]! - bordes[b]! || a - b);
      for (const i of orden) {
        const t = deLaColumna[i]!;
        const sitio = { ...t.sitio, numero: ++n };
        const y = bordes[i]!;
        const centro = y + t.alto / 2;
        tarjetas.push({ lado, x, y, ancho: MAPA.anchoDeTarjeta, alto: t.alto, filas: [{ sitio, y: centro, alto: t.alto, lineasDelRotulo: t.lineasDelRotulo, enLinea: false }] });
        // La guía sale del borde de la tarjeta que mira al cuerpo y llega al borde del sitio de ese lado.
        guias.push(
          lado === 'IZQUIERDA'
            ? { clave: sitio.clave, desde: { x: x + MAPA.anchoDeTarjeta + 2, y: centro }, quiebre: x + MAPA.anchoDeTarjeta + 5, hasta: { x: sitio.izquierda - 3, y: sitio.cy }, posterior: sitio.posterior }
            : { clave: sitio.clave, desde: { x: x - 2, y: centro }, quiebre: x - 5, hasta: { x: sitio.derecha + 3, y: sitio.cy }, posterior: sitio.posterior },
        );
      }
    }
    return { modo: 'TARJETAS', ancho, alto, imagen, sitios: tarjetas.map((t) => t.filas[0]!.sitio), tarjetas, guias, ficha: 0 };
  }

  /** Con números: el cuerpo grande, a la derecha y entero (`ENCUADRE`, AV2-19), y una columna angosta de números. */
  function conNumeros(): ComposicionDeLaFigura {
    const ficha = Math.round(24 * Math.min(escala, ESCALA_MAXIMA_DE_LA_FICHA));
    const columna = MARGEN / 2 + ficha + 4;
    const aLaIzquierda = -Math.min(...posibles.map((s) => s.x - s.medio));
    // Si la columna no entra con el cuerpo al tamaño buscado, el cuerpo se achica lo justo.
    const tope = (ancho - columna - CALLE - punto) / (aLaDerechaDelEje(figura.cuerpo) + aLaIzquierda);
    const anchoDeImagen = Math.min(ancho * ENCUADRE.anchoDeLaImagen, tope);
    const altoDeImagen = (anchoDeImagen * figura.altoPx) / figura.anchoPx;
    const altoDelCuerpo = (altoDeImagen * figura.cuerpo.alto) / 100;
    const eje = ancho - aLaDerechaDelEje(figura.cuerpo) * anchoDeImagen;
    // El cuerpo empieza arriba, en el margen, sin importar el alto de la columna.
    const imagen: RectanguloEnLaLamina = { x: eje - anchoDeImagen / 2, y: MARGEN - (figura.cuerpo.arriba / 100) * altoDeImagen, ancho: anchoDeImagen, alto: altoDeImagen };
    const ubicados = sitiosEn(imagen);
    // Cada sitio es su propia ficha, para que cada número quede lo más cerca posible de la altura de su sitio.
    const altoDeFicha = ficha + 6;
    const separacion = 2;
    const alto = Math.max(altoDelCuerpo + 2 * MARGEN, ubicados.length * altoDeFicha + (ubicados.length - 1) * separacion + 2 * MARGEN);
    const bordes = apilarTarjetas(
      ubicados.map((s) => ({ alto: altoDeFicha, centroDeseado: s.cy })),
      { tope: MARGEN, piso: alto - MARGEN, separacion },
      'CENTRO',
    );
    // Los números, en el orden de la columna, de arriba hacia abajo: la columna y la lista de abajo se leen 1, 2, 3…
    const orden = ubicados.map((_, i) => i).sort((a, b) => bordes[a]! - bordes[b]! || a - b);
    const numeros = new Map<ClaveDeLaLamina, number>(orden.map((i, n) => [ubicados[i]!.clave, n + 1]));
    const numerados = ubicados.map((s) => ({ ...s, numero: numeros.get(s.clave)! }));
    const tarjetas: TarjetaDeLaFigura[] = numerados.map((sitio, i) => {
      const y = bordes[i]!;
      return { lado: 'IZQUIERDA', x: MARGEN / 2, y, ancho: columna - MARGEN / 2, alto: altoDeFicha, filas: [{ sitio, y: y + altoDeFicha / 2, alto: altoDeFicha, lineasDelRotulo: 1, enLinea: false }] };
    });
    const guias: GuiaDeLaFigura[] = tarjetas.map((t) => {
      const f = t.filas[0]!;
      return { clave: f.sitio.clave, desde: { x: columna + 2, y: f.y }, quiebre: columna + 10, hasta: { x: f.sitio.izquierda - 3, y: f.sitio.cy }, posterior: f.sitio.posterior };
    });
    return { modo: 'NUMEROS', ancho, alto, imagen, sitios: [...numerados].sort((a, b) => a.numero - b.numero), tarjetas, guias, ficha };
  }
}

/**
 * La distancia de un toque al dibujo de un sitio. Para un pliegue, al punto. Para un perímetro, al eje del anillo: los
 * anillos son elipses planas que cruzan el cuerpo, y se miden como el segmento de su eje mayor. Así, tocar el centro de
 * un anillo lo elige aunque otro anillo pase cerca, y dos anillos solo quedan parejos si de verdad coinciden.
 */
export function distanciaAlSitio(sitio: Pick<SitioDeLaFigura, 'cx' | 'cy' | 'anillo'>, x: number, y: number): number {
  if (!sitio.anillo) return Math.hypot(x - sitio.cx, y - sitio.cy);
  const { rx, ry } = sitio.anillo;
  if (rx >= ry) return Math.hypot(Math.max(0, Math.abs(x - sitio.cx) - rx), y - sitio.cy);
  return Math.hypot(x - sitio.cx, Math.max(0, Math.abs(y - sitio.cy) - ry));
}

export type ToqueEnLaFigura = { readonly tipo: 'sitio'; readonly clave: ClaveDeLaLamina } | { readonly tipo: 'ambiguo'; readonly claves: readonly ClaveDeLaLamina[] } | null;

/**
 * Qué elige un toque en la figura. Cada sitio responde hasta 24 dp de su dibujo, un objetivo de 48 dp, sin agrandar lo
 * que se ve. Si otro sitio queda casi a la misma distancia (menos de 8 dp de diferencia), el toque no elige ninguno:
 * sería adivinar. La pantalla lo dice, y la fila de cada sitio elige sin ambigüedad. Pasa, por ejemplo, con el bíceps
 * y el tríceps, que de frente quedan casi en el mismo lugar.
 */
export function sitioTocado(sitios: readonly Pick<SitioDeLaFigura, 'clave' | 'cx' | 'cy' | 'anillo'>[], x: number, y: number): ToqueEnLaFigura {
  const todos = sitios.map((sitio) => ({ sitio, distancia: distanciaAlSitio(sitio, x, y) })).sort((a, b) => a.distancia - b.distancia);
  const masCerca = todos[0];
  if (!masCerca || masCerca.distancia > RADIO_DE_TOQUE) return null;
  // La ventaja se exige contra todos: un sitio apenas fuera de su radio también vuelve dudoso el toque.
  const parejos = todos.filter((c) => c.distancia - masCerca.distancia < MARGEN_DE_AMBIGUEDAD);
  return parejos.length === 1 ? { tipo: 'sitio', clave: masCerca.sitio.clave } : { tipo: 'ambiguo', claves: parejos.map((c) => c.sitio.clave) };
}

// ─── La figura de una zona, en Progreso (DL-118) ─────────────────────────────────────────────────────────────────────

/**
 * Cuánto cuerpo se ve por encima del sitio más alto de la zona y por debajo del más bajo, en fracción del alto de la
 * imagen: el mentón sobre el cuello, un poco de muslo bajo la muñeca.
 */
const CONTEXTO_DE_LA_FRANJA = 0.04;
/**
 * El ancho máximo de la imagen de una zona, en veces el ancho de la figura. Una franja baja, como la de los pliegues del
 * torso, agranda el cuerpo; con este tope se sigue viendo casi entero de ancho.
 */
const ANCHO_MAXIMO_DE_LA_IMAGEN_DE_ZONA = 1.2;

export interface EntradaDeLaFiguraDeZona {
  /** El ancho disponible, en dp. */
  readonly ancho: number;
  readonly sexo: SexoDeLaLamina;
  readonly familia: FamiliaDeLaFigura;
  /** La figura del compositor de la zona: tren superior para el torso, tren inferior para las piernas. */
  readonly encuadre: 'TREN_SUPERIOR' | 'TREN_INFERIOR';
  /** Los sitios del panel que se numeran. */
  readonly claves: readonly ClaveDeLaLamina[];
  /** Todos los sitios con datos de la zona: fijan la franja, el tamaño y el lugar del cuerpo, iguales en los dos paneles. */
  readonly clavesDeLaZona: readonly ClaveDeLaLamina[];
  readonly escalaDeLetra: number;
  /** El alto máximo de la figura, en dp. Los números de los sitios pueden pedir más: nunca se achican para entrar. */
  readonly altoMaximo: number;
  /**
   * Cuántos números tiene el panel más largo de la zona (por omisión, los de este panel). La figura reserva su alto en
   * todos los paneles: si no, con letra grande, el panel de cinco números sería más alto que el de cuatro y el cuerpo se
   * movería al cambiar de panel.
   */
  readonly maximoDeNumeros?: number;
}

/** Un sitio de la figura de una zona: dónde se dibuja y su número, que es el de su tarjeta. */
export interface SitioDeLaZona {
  readonly clave: ClaveDeLaLamina;
  readonly numero: number;
  readonly rotulo: string;
  readonly cx: number;
  readonly cy: number;
  readonly izquierda: number;
  readonly anillo: { readonly rx: number; readonly ry: number } | null;
  readonly posterior: boolean;
}

export interface FiguraDeLaZona {
  readonly ancho: number;
  readonly alto: number;
  readonly imagen: RectanguloEnLaLamina;
  /** En el orden de los números: de arriba hacia abajo en la figura. */
  readonly sitios: readonly SitioDeLaZona[];
  /** El centro de la ficha de cada número, en la columna de la izquierda. */
  readonly fichas: readonly { readonly clave: ClaveDeLaLamina; readonly numero: number; readonly x: number; readonly y: number }[];
  readonly guias: readonly GuiaDeLaFigura[];
  /** El diámetro de la ficha. */
  readonly ficha: number;
  /** Si la franja corta el cuerpo arriba o abajo: ahí la figura se desvanece en el fondo de la lámina. */
  readonly cortadaArriba: boolean;
  readonly cortadaAbajo: boolean;
}

/**
 * La figura de una zona: la del compositor para ese tren, con un número por sitio en una columna angosta a la izquierda,
 * unido por su guía, como la figura con números del mapa. Los valores y los gráficos van en las tarjetas, debajo.
 * - **Una franja del cuerpo** (ajuste de Dirección del 2026-10-05). Se ve la parte del tren donde están los sitios de la
 *   zona, con un poco de cuerpo alrededor, y la figura mide hasta `altoMaximo`: así se ven la figura y las primeras
 *   tarjetas juntas. Los números no se achican: si no entran, la figura crece lo que necesitan.
 * - Figura, anillos, puntos, guías y zonas de toque salen del mismo rectángulo de la imagen, recortado por la franja.
 *   Ningún sitio se mueve.
 * - La franja y el tamaño salen de todos los sitios con datos de la zona, no del panel: pasar de un panel a otro no mueve
 *   el cuerpo.
 * - El cuerpo va centrado en el espacio libre, sin pasar el borde derecho de su caja (`aLaDerechaDelEje`) y
 *   sin que el sitio más a la izquierda quede debajo de la columna de números.
 * - Los números van de arriba hacia abajo, en el orden de la altura de sus sitios.
 */
export function componerLaFiguraDeZona(e: EntradaDeLaFiguraDeZona): FiguraDeLaZona | null {
  const { ancho, familia } = e;
  const figura = FIGURAS_DE_LA_LAMINA[e.sexo][e.encuadre];
  const lugares = (familia === 'PERIMETROS' ? figura.perimetros : figura.pliegues) as Readonly<Record<string, { x: number; y: number; ancho?: number } | undefined>>;
  const claves = e.claves.filter((c) => lugares[c] !== undefined);
  const deLaZona = e.clavesDeLaZona.filter((c) => lugares[c] !== undefined);
  if (claves.length === 0 || deLaZona.length === 0 || ancho <= 0) return null;
  const escala = Math.max(1, e.escalaDeLetra);
  const ficha = Math.round(24 * Math.min(escala, ESCALA_MAXIMA_DE_LA_FICHA));
  const columna = MARGEN / 2 + ficha + 4;
  const punto = familia === 'PLIEGUES' ? RADIO_DEL_PUNTO : 0;
  const aLaIzquierda = Math.max(0, -Math.min(...deLaZona.map((c) => lugares[c]!.x / 100 - (familia === 'PERIMETROS' ? (lugares[c]!.ancho ?? 0) / 200 : 0))));
  const proporcion = figura.altoPx / figura.anchoPx;
  // La franja, en fracción del alto de la imagen: del borde de arriba del sitio más alto al de abajo del más bajo, con
  // su contexto, sin pasar de la caja del cuerpo. El medio alto de un anillo también es una fracción fija de la imagen.
  const medioAlto = (c: string) => (familia === 'PERIMETROS' ? (((lugares[c]!.ancho ?? 0) / 200) * ACHATAMIENTO_DEL_ANILLO) / proporcion : 0);
  const cuerpoArriba = figura.cuerpo.arriba / 100;
  const cuerpoAbajo = (figura.cuerpo.arriba + figura.cuerpo.alto) / 100;
  const desde = Math.max(cuerpoArriba, Math.min(...deLaZona.map((c) => lugares[c]!.y / 100 - medioAlto(c))) - CONTEXTO_DE_LA_FRANJA);
  const hasta = Math.min(cuerpoAbajo, Math.max(...deLaZona.map((c) => lugares[c]!.y / 100 + medioAlto(c))) + CONTEXTO_DE_LA_FRANJA);
  // Entre la franja y el borde de la figura: el margen y, en los pliegues, el radio del punto, que se dibuja entero.
  const borde = MARGEN + punto;
  const porAlto = Math.max(1, e.altoMaximo - 2 * borde) / ((hasta - desde) * proporcion);
  const porAncho = (ancho - columna - CALLE - punto) / (aLaDerechaDelEje(figura.cuerpo) + aLaIzquierda);
  const anchoDeImagen = Math.min(porAlto, porAncho, ancho * ANCHO_MAXIMO_DE_LA_IMAGEN_DE_ZONA);
  const altoDeImagen = anchoDeImagen * proporcion;
  const altoDeLaFranja = (hasta - desde) * altoDeImagen + 2 * borde;
  const libre = columna + CALLE + punto;
  // El eje de la imagen es su centro; la caja del cuerpo puede estar un poco corrida de él.
  const ejeCentrado = (libre + ancho) / 2 - ((figura.cuerpo.centroX - 50) / 100) * anchoDeImagen;
  const ejeMinimo = libre + aLaIzquierda * anchoDeImagen;
  const ejeMaximo = Math.max(ejeMinimo, ancho - aLaDerechaDelEje(figura.cuerpo) * anchoDeImagen);
  const eje = Math.min(Math.max(ejeCentrado, ejeMinimo), ejeMaximo);
  const separacion = 4;
  const numeros = Math.max(claves.length, e.maximoDeNumeros ?? 0);
  const altoDeLosNumeros = numeros * ficha + (numeros - 1) * separacion + 2 * MARGEN;
  const alto = Math.max(altoDeLaFranja, altoDeLosNumeros);
  // Si los números piden más alto que la franja, la franja va en el medio y se ve un poco más de cuerpo.
  const arribaDeLaFranja = borde + (alto - altoDeLaFranja) / 2;
  const imagen: RectanguloEnLaLamina = { x: eje - anchoDeImagen / 2, y: arribaDeLaFranja - desde * altoDeImagen, ancho: anchoDeImagen, alto: altoDeImagen };
  const cortadaArriba = imagen.y + cuerpoArriba * altoDeImagen < -0.5;
  const cortadaAbajo = imagen.y + cuerpoAbajo * altoDeImagen > alto + 0.5;

  const ubicados = claves.map((clave) => {
    const base = { clave, rotulo: rotuloDelSitio(clave) };
    if (familia === 'PERIMETROS') {
      const a = anilloEnLaLamina(imagen, figura.perimetros[clave as keyof typeof figura.perimetros]!);
      return { ...base, cx: a.cx, cy: a.cy, izquierda: a.cx - a.rx, anillo: { rx: a.rx, ry: Math.max(a.ry, 3) }, posterior: false };
    }
    const p = puntoEnLaLamina(imagen, figura.pliegues[clave as keyof typeof figura.pliegues]!);
    return { ...base, cx: p.cx, cy: p.cy, izquierda: p.cx - RADIO_DEL_PUNTO, anillo: null, posterior: esPliegueDeLaCaraPosterior(clave) };
  });
  // De arriba hacia abajo; a la misma altura, en el orden del panel.
  const ordenados = ubicados.map((s, i) => ({ s, i })).sort((a, b) => a.s.cy - b.s.cy || a.i - b.i).map(({ s }, n) => ({ ...s, numero: n + 1 }));
  const bordes = apilarTarjetas(ordenados.map((s) => ({ alto: ficha, centroDeseado: s.cy })), { tope: MARGEN, piso: alto - MARGEN, separacion }, 'CENTRO');
  const fichas = ordenados.map((s, i) => ({ clave: s.clave, numero: s.numero, x: MARGEN / 2 + ficha / 2, y: bordes[i]! + ficha / 2 }));
  const guias: GuiaDeLaFigura[] = ordenados.map((s, i) => ({ clave: s.clave, desde: { x: MARGEN / 2 + ficha + 2, y: fichas[i]!.y }, quiebre: columna + 6, hasta: { x: s.izquierda - 3, y: s.cy }, posterior: s.posterior }));
  return { ancho, alto, imagen, sitios: ordenados, fichas, guias, ficha, cortadaArriba, cortadaAbajo };
}

/**
 * El número de cada sitio de una zona: su orden de arriba hacia abajo en la figura del tren, el mismo que le da
 * `componerLaFiguraDeZona`. No depende del ancho ni de la letra: las tarjetas lo conocen antes de que la figura se mida.
 */
export function numerosDeLaZona(sexo: SexoDeLaLamina, familia: FamiliaDeLaFigura, encuadre: 'TREN_SUPERIOR' | 'TREN_INFERIOR', claves: readonly ClaveDeLaLamina[]): ReadonlyMap<ClaveDeLaLamina, number> {
  const figura = FIGURAS_DE_LA_LAMINA[sexo][encuadre];
  const lugares = (familia === 'PERIMETROS' ? figura.perimetros : figura.pliegues) as Readonly<Record<string, { y: number } | undefined>>;
  const ordenados = claves
    .filter((c) => lugares[c] !== undefined)
    .map((c, i) => ({ c, i, y: lugares[c]!.y }))
    .sort((a, b) => a.y - b.y || a.i - b.i);
  return new Map(ordenados.map((x, n) => [x.c, n + 1]));
}
