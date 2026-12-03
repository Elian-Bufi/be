/**
 * «Mi evolución» → Mapa corporal, en carrusel (maqueta de la app aprobada por Dirección el 2026-12-03, sección 5). Es la
 * lógica pura, sin React: la usa `pantallas/mapa-en-carrusel.tsx` y la prueba `mapa-en-carrusel.test.ts`.
 *
 * - **La figura grande.** El cuerpo va desde el renglón Perímetros/Pliegues hasta casi la barra de abajo: su alto sale
 *   del alto de la pantalla, no del ancho.
 * - **Dos páginas, Miembros y Tronco.** En «Miembros», las tarjetas van a la izquierda (brazo, muslo y pantorrilla se
 *   toman del lado derecho de la persona, que en la figura queda a la izquierda) y el cuerpo, a la derecha; en «Tronco»,
 *   al revés. El cuerpo no se va: solo se corre. El reparto es el de las columnas del mapa (`ladoDelSitio`).
 * - **Cada medida, una tarjeta**, una debajo de la otra a la altura de su sitio, con su valor y su cambio contra la
 *   PRIMERA toma del período (decisión de Dirección del 2026-12-03: siempre la primera, sin opción de cambiarla). Si a la
 *   primera le falta la medida, se dice «sin dato el 30 jun»: un dato que falta no es un cero.
 * - **Ningún sitio se mueve** (DL-113): anillos y puntos salen de `figura-de-lamina.ts` (en @be/domain), con la imagen
 *   entera escalada; solo cambian el tamaño y el corrimiento del cuerpo, las tarjetas y las guías.
 * - **Nada califica** (TEST-PRJ-009): el cambio es un número con signo y una flecha que dice para dónde, del mismo color
 *   para subir y para bajar.
 */
import {
  anilloEnLaLamina,
  apilarTarjetas,
  esPliegueDeLaCaraPosterior,
  FIGURAS_DE_LA_LAMINA,
  numero,
  puntoEnLaLamina,
  ROTULO_EN_LA_LAMINA,
  TARJETAS_DE_PERIMETROS,
  TARJETAS_DE_PLIEGUES,
  UNIDAD_ADIMENSIONAL,
  type ClaveDeLaLamina,
  type MedidaDeLaToma,
  type RectanguloEnLaLamina,
  type SexoDeLaLamina,
  type UltimaToma,
} from '@be/domain';
import { anchoEstimado, ESCALA_DESDE_LA_QUE_VAN_NUMEROS, ladoDelSitio, letraDelRotulo, type FamiliaDeLaFigura, type GuiaDeLaFigura } from './composicion-de-la-figura';
import { fechaCorta, medidaConUnDecimal } from './formato';

// ─── Las páginas ─────────────────────────────────────────────────────────────────────────────────────────────────────

export type PaginaDelMapa = 'MIEMBROS' | 'TRONCO';
export const PAGINAS_DEL_MAPA: readonly PaginaDelMapa[] = ['MIEMBROS', 'TRONCO'];
export const NOMBRE_DE_LA_PAGINA: Readonly<Record<PaginaDelMapa, string>> = { MIEMBROS: 'Miembros', TRONCO: 'Tronco' };

/** En qué página va un sitio: los miembros en «Miembros» (columna de la izquierda); el resto, en «Tronco». */
export const paginaDelSitio = (clave: ClaveDeLaLamina): PaginaDelMapa => (ladoDelSitio(clave) === 'IZQUIERDA' ? 'MIEMBROS' : 'TRONCO');

/**
 * El reparto de las medidas con sitio en la figura, en el orden de las tarjetas del compositor. Una medida sin sitio en la
 * familia (o de la otra familia) no va en ninguna página.
 */
export function repartirEnPaginas(familia: FamiliaDeLaFigura, medidas: readonly Pick<MedidaDeLaToma, 'metrica'>[]): Readonly<Record<PaginaDelMapa, readonly ClaveDeLaLamina[]>> {
  const conValor = new Set(medidas.map((m) => m.metrica));
  const orden = (familia === 'PERIMETROS' ? TARJETAS_DE_PERIMETROS.ENTERO : TARJETAS_DE_PLIEGUES.ENTERO).flat();
  const claves = orden.filter((c) => conValor.has(c));
  return { MIEMBROS: claves.filter((c) => paginaDelSitio(c) === 'MIEMBROS'), TRONCO: claves.filter((c) => paginaDelSitio(c) === 'TRONCO') };
}

/** Las páginas que tienen alguna medida: sin miembros medidos, el carrusel es de una sola página. */
export function paginasConMedidas(reparto: Readonly<Record<PaginaDelMapa, readonly ClaveDeLaLamina[]>>): readonly PaginaDelMapa[] {
  return PAGINAS_DEL_MAPA.filter((p) => reparto[p].length > 0);
}

// ─── El cambio contra la primera toma ───────────────────────────────────────────────────────────────────────────────

/**
 * El cambio de una medida contra la primera toma del período:
 * - `CAMBIO`: la primera la tiene, del mismo grupo comparable; `delta` es la resta (puede ser 0);
 * - `SIN_DATO`: la primera toma no tiene esa medida. No se resta contra un cero;
 * - `OTRO_GRUPO`: la tiene, pero con otro protocolo, método o unidad: no se restan (REG-06-162/164);
 * - `ES_LA_PRIMERA`: la toma que se ve es la primera: no hay contra qué.
 */
export type CambioContraLaPrimera =
  | { readonly tipo: 'CAMBIO'; readonly delta: number; readonly unidad: string; readonly fecha: string }
  | { readonly tipo: 'SIN_DATO'; readonly fecha: string }
  | { readonly tipo: 'OTRO_GRUPO'; readonly fecha: string }
  | { readonly tipo: 'ES_LA_PRIMERA' };

/** La primera toma, en lo que importa para restar: su evaluación, su fecha y sus medidas y resultados. */
export type PrimeraToma = Pick<UltimaToma, 'evaluacionId' | 'fecha' | 'medidas' | 'derivadas'>;

export function cambioContraLaPrimera(medida: Pick<MedidaDeLaToma, 'metrica' | 'actual'>, evaluacionDeLaToma: string, primera: PrimeraToma): CambioContraLaPrimera {
  if (primera.evaluacionId === evaluacionDeLaToma) return { tipo: 'ES_LA_PRIMERA' };
  const enLaPrimera = [...primera.medidas, ...primera.derivadas].find((m) => m.metrica === medida.metrica);
  if (!enLaPrimera) return { tipo: 'SIN_DATO', fecha: primera.fecha };
  if (enLaPrimera.actual.punto.comparabilityGroup !== medida.actual.punto.comparabilityGroup) return { tipo: 'OTRO_GRUPO', fecha: primera.fecha };
  const delta = Number((medida.actual.punto.value - enLaPrimera.actual.punto.value).toPrecision(12));
  return { tipo: 'CAMBIO', delta, unidad: medida.actual.punto.unit, fecha: primera.fecha };
}

/** Para dónde va el cambio: la flecha dice la dirección, nunca si es bueno o malo. Sin cambio, ninguna. */
export const flechaDelCambio = (c: CambioContraLaPrimera): 'sube' | 'baja' | null => (c.tipo === 'CAMBIO' && c.delta !== 0 ? (c.delta > 0 ? 'sube' : 'baja') : null);

/** «+1,2 cm», «−0,8 mm», «−2,3 puntos» (un % se resta en puntos), o «sin cambio». */
export function diferenciaContraLaPrimera(delta: number, unidad: string): string {
  if (delta === 0) return 'sin cambio';
  const signo = delta > 0 ? '+' : '−';
  if (unidad === '%') return `${signo}${numero(Math.abs(delta))} ${Math.abs(delta) === 1 ? 'punto' : 'puntos'}`;
  return `${signo}${numero(Math.abs(delta))}${unidad && unidad !== UNIDAD_ADIMENSIONAL ? ` ${unidad}` : ''}`;
}

/** Lo que dice la tarjeta, corto: «+1,2 cm», «sin dato el 30 jun», «otro método el 30 jun» o «primera toma». */
export function textoCortoDelCambio(c: CambioContraLaPrimera): string {
  switch (c.tipo) {
    case 'CAMBIO':
      return diferenciaContraLaPrimera(c.delta, c.unidad);
    case 'SIN_DATO':
      return `sin dato el ${fechaCorta(c.fecha)}`;
    case 'OTRO_GRUPO':
      return `otro método el ${fechaCorta(c.fecha)}`;
    case 'ES_LA_PRIMERA':
      return 'primera toma';
  }
}

/** Lo que lee TalkBack: «+1,2 cm desde el 30 jun»; los demás casos, como en la tarjeta. */
export function textoLargoDelCambio(c: CambioContraLaPrimera): string {
  if (c.tipo === 'CAMBIO') return c.delta === 0 ? `Sin cambio desde el ${fechaCorta(c.fecha)}` : `${diferenciaContraLaPrimera(c.delta, c.unidad)} desde el ${fechaCorta(c.fecha)}`;
  if (c.tipo === 'SIN_DATO') return `La toma del ${fechaCorta(c.fecha)} no tiene esta medida`;
  if (c.tipo === 'OTRO_GRUPO') return `La toma del ${fechaCorta(c.fecha)} la tiene con otro protocolo o método: no se comparan`;
  return 'Es la primera toma del período';
}

/** La línea de debajo de los controles: con qué toma se compara cada medida. */
export function lineaDeLaComparacion(primera: Pick<PrimeraToma, 'fecha'>, esLaPrimera: boolean): string {
  return esLaPrimera ? `Esta es la primera toma del período, del ${fechaCorta(primera.fecha)}.` : `El cambio es contra la primera toma, del ${fechaCorta(primera.fecha)}.`;
}

// ─── La suma de los pliegues ────────────────────────────────────────────────────────────────────────────────────────

/** La suma que muestra el mapa con Pliegues: la de los 6 de ISAK, la misma de Progreso y de Indicadores. */
export const SUMA_DEL_MAPA = 'suma-6-pliegues-isak';

/** «Suma de 6: 77,4 mm» y su cambio contra la primera toma; `null` si la toma no la tiene. */
export function sumaDePliegues(toma: Pick<UltimaToma, 'evaluacionId' | 'medidas' | 'derivadas'>, primera: PrimeraToma): { readonly valor: string; readonly cambio: CambioContraLaPrimera } | null {
  const suma = [...toma.derivadas, ...toma.medidas].find((m) => m.metrica === SUMA_DEL_MAPA);
  if (!suma) return null;
  return { valor: medidaConUnDecimal(suma.actual.punto.value, suma.actual.punto.unit), cambio: cambioContraLaPrimera(suma, toma.evaluacionId, primera) };
}

// ─── La composición del carrusel ────────────────────────────────────────────────────────────────────────────────────

/** Las medidas del carrusel, en dp antes de la escala de la letra. */
export const CARRUSEL = {
  /** El alto de la lámina: el de la pantalla menos lo que va arriba y abajo, entre estos topes. */
  altoMinimo: 380,
  altoMaximo: 620,
  /** Lo que ocupan la cabecera, las pestañas, los controles, el paginador y la barra de abajo. */
  loQueVaAlrededor: 320,
  margen: 12,
  /** Entre la columna de tarjetas y la caja del cuerpo: ahí doblan las guías. */
  calle: 18,
  /** El ancho de una tarjeta, en fracción del ancho de la lámina, entre estos topes. */
  fraccionDeLaTarjeta: 0.4,
  anchoMinimoDeTarjeta: 120,
  anchoMaximoDeTarjeta: 152,
  separacion: 8,
  relleno: { horizontal: 10, vertical: 6 },
  letra: { nombre: 12, valor: 16.5, unidad: 12, cambio: 11.5 },
  interlinea: { nombre: 15, valor: 21, cambio: 15 },
  /** El ancho del ícono de la flecha y su aire, en la línea del cambio. */
  flecha: 14,
  /** El radio del punto de un pliegue con su halo: la guía llega a su borde. */
  radioDelPunto: 7,
} as const;

/** El alto de la lámina para la pantalla: el cuerpo llega casi hasta la barra de abajo. */
export const altoDeLaLamina = (altoDeLaPantalla: number): number => Math.round(Math.min(CARRUSEL.altoMaximo, Math.max(CARRUSEL.altoMinimo, altoDeLaPantalla - CARRUSEL.loQueVaAlrededor)));

/** El ancho de una tarjeta para el ancho de la lámina. */
export const anchoDeTarjeta = (ancho: number): number => Math.round(Math.min(CARRUSEL.anchoMaximoDeTarjeta, Math.max(CARRUSEL.anchoMinimoDeTarjeta, ancho * CARRUSEL.fraccionDeLaTarjeta)));

export interface SitioDelCarrusel {
  readonly clave: ClaveDeLaLamina;
  /** En las coordenadas de la lámina, con el cuerpo en el lugar de su página. */
  readonly cx: number;
  readonly cy: number;
  readonly anillo: { readonly rx: number; readonly ry: number } | null;
  readonly posterior: boolean;
}

export interface TarjetaDelCarrusel {
  readonly clave: ClaveDeLaLamina;
  readonly medida: MedidaDeLaToma;
  readonly rotulo: string;
  /** «30,1» y «cm», para escribir la unidad más chica. */
  readonly numero: string;
  readonly unidad: string;
  readonly cambio: CambioContraLaPrimera;
  /** Lo que dice la línea del cambio: «+1,2 cm» y, en un pliegue de la cara posterior, «· posterior». */
  readonly textoDelCambio: string;
  readonly x: number;
  readonly y: number;
  readonly ancho: number;
  readonly alto: number;
  /** La letra del nombre: se achica antes de partir una palabra (`letraDelRotulo`). */
  readonly letraDelNombre: number;
  readonly lineasDelNombre: 1 | 2;
  readonly lineasDelCambio: 1 | 2;
}

export interface PaginaCompuesta {
  readonly pagina: PaginaDelMapa;
  /** El rectángulo de la imagen entera de la figura, con el cuerpo en el lugar de esta página. */
  readonly imagen: RectanguloEnLaLamina;
  readonly sitios: readonly SitioDelCarrusel[];
  readonly tarjetas: readonly TarjetaDelCarrusel[];
  readonly guias: readonly GuiaDeLaFigura[];
}

export interface CarruselDelMapa {
  readonly ancho: number;
  readonly alto: number;
  /** Solo las páginas con medidas, en el orden Miembros, Tronco. */
  readonly paginas: readonly PaginaCompuesta[];
}

export interface EntradaDelCarrusel {
  /** El ancho de la lámina, en dp. */
  readonly ancho: number;
  /** El alto que se le da a la lámina (`altoDeLaLamina`). */
  readonly alto: number;
  readonly sexo: SexoDeLaLamina;
  readonly familia: FamiliaDeLaFigura;
  /** La toma que se ve. */
  readonly toma: Pick<UltimaToma, 'evaluacionId' | 'medidas'>;
  /** La primera toma del período, para el cambio. */
  readonly primera: PrimeraToma;
  readonly escalaDeLetra: number;
}

/** El número y la unidad de un valor con su unidad («30,1 cm» → «30,1» y «cm»). */
function partes(valor: string): { readonly numero: string; readonly unidad: string } {
  const corte = valor.lastIndexOf(' ');
  return corte < 0 ? { numero: valor, unidad: '' } : { numero: valor.slice(0, corte), unidad: valor.slice(corte + 1) };
}

/**
 * Dónde va cada cosa en las dos páginas. `null` si el texto no entra con la letra de la persona (desde ×1,3, o si un
 * valor no entra a lo ancho de la tarjeta): entonces la pantalla usa la figura con números, que crece sin tope.
 */
export function componerElCarrusel(e: EntradaDelCarrusel): CarruselDelMapa | null {
  const escala = Math.max(1, e.escalaDeLetra);
  if (escala >= ESCALA_DESDE_LA_QUE_VAN_NUMEROS || e.ancho <= 0) return null;
  const figura = FIGURAS_DE_LA_LAMINA[e.sexo].ENTERO;
  const { cuerpo } = figura;
  const porClave = new Map(e.toma.medidas.map((m) => [m.metrica, m]));
  const reparto = repartirEnPaginas(e.familia, e.toma.medidas);
  const lugares = (e.familia === 'PERIMETROS' ? figura.perimetros : figura.pliegues) as Readonly<Record<string, unknown>>;
  const enLaFigura = (c: ClaveDeLaLamina) => lugares[c] !== undefined;
  const conMedidas = paginasConMedidas({ MIEMBROS: reparto.MIEMBROS.filter(enLaFigura), TRONCO: reparto.TRONCO.filter(enLaFigura) });
  if (conMedidas.length === 0) return null;

  const { margen, calle, relleno, letra, interlinea, separacion } = CARRUSEL;
  const anchoT = anchoDeTarjeta(e.ancho);
  const util = anchoT - 2 * relleno.horizontal;
  // El cuerpo: tan alto como deja la lámina, salvo que no entre a lo ancho junto a la columna de tarjetas.
  const proporcion = figura.altoPx / figura.anchoPx;
  const porAlto = (e.alto - 2 * margen) / (cuerpo.alto / 100) / proporcion;
  const porAncho = (e.ancho - margen - anchoT - calle) / (cuerpo.ancho / 100);
  const anchoDeImagen = Math.min(porAlto, porAncho);
  if (!(anchoDeImagen > 0)) return null;
  const altoDeImagen = anchoDeImagen * proporcion;
  const anchoDelCuerpo = (anchoDeImagen * cuerpo.ancho) / 100;
  const y = margen - (cuerpo.arriba / 100) * altoDeImagen;
  // La caja del cuerpo va al medio del lugar que deja la columna de tarjetas.
  const imagenDe = (pagina: PaginaDelMapa): RectanguloEnLaLamina => {
    const desde = pagina === 'MIEMBROS' ? margen / 2 + anchoT + calle : margen / 2;
    const hasta = pagina === 'MIEMBROS' ? e.ancho - margen / 2 : e.ancho - margen / 2 - anchoT - calle;
    const centro = Math.max(desde + anchoDelCuerpo / 2, (desde + hasta) / 2);
    return { x: centro - (cuerpo.centroX / 100) * anchoDeImagen, y, ancho: anchoDeImagen, alto: altoDeImagen };
  };

  // Las tarjetas: el nombre (una o dos líneas, sin partir palabras), el valor y el cambio.
  const disponer = (clave: ClaveDeLaLamina) => {
    const medida = porClave.get(clave)!;
    const rotulo = ROTULO_EN_LA_LAMINA[clave];
    const valor = partes(medidaConUnDecimal(medida.actual.punto.value, medida.actual.punto.unit));
    const cambio = cambioContraLaPrimera(medida, e.toma.evaluacionId, e.primera);
    const textoDelCambio = `${textoCortoDelCambio(cambio)}${esPliegueDeLaCaraPosterior(clave) ? ' · posterior' : ''}`;
    const anchoDelValor = anchoEstimado(valor.numero, letra.valor * escala, true) + (valor.unidad ? anchoEstimado(` ${valor.unidad}`, letra.unidad * escala) : 0);
    const anchoDelCambio = anchoEstimado(textoDelCambio, letra.cambio * escala) + (flechaDelCambio(cambio) ? CARRUSEL.flecha : 0);
    // El cambio va en una línea o, si no entra («sin dato el 30 jun · posterior»), en dos; nunca se corta con «…».
    const lineasDelCambio: 1 | 2 | null = anchoDelCambio <= util * 1.05 ? 1 : anchoDelCambio <= 2 * util * 0.95 ? 2 : null;
    if (anchoDelValor > util || lineasDelCambio === null) return null;
    const letraDelNombre = letraDelRotulo(rotulo, util, escala, letra.nombre);
    const lineasDelNombre: 1 | 2 = anchoEstimado(rotulo, letraDelNombre * escala) <= util ? 1 : 2;
    const alto = Math.max(48, Math.ceil((lineasDelNombre * interlinea.nombre + interlinea.valor + lineasDelCambio * interlinea.cambio) * escala) + 2 * relleno.vertical);
    return { clave, medida, rotulo, numero: valor.numero, unidad: valor.unidad, cambio, textoDelCambio, letraDelNombre, lineasDelNombre, lineasDelCambio, alto };
  };

  const paginas: PaginaCompuesta[] = [];
  let alto = e.alto;
  const borradores: { pagina: PaginaDelMapa; imagen: RectanguloEnLaLamina; sitios: SitioDelCarrusel[]; fichas: NonNullable<ReturnType<typeof disponer>>[] }[] = [];
  for (const pagina of conMedidas) {
    const imagen = imagenDe(pagina);
    const claves = reparto[pagina].filter(enLaFigura);
    const sitios: SitioDelCarrusel[] = claves.map((clave) => {
      if (e.familia === 'PERIMETROS') {
        const a = anilloEnLaLamina(imagen, figura.perimetros[clave as keyof typeof figura.perimetros]!);
        return { clave, cx: a.cx, cy: a.cy, anillo: { rx: a.rx, ry: Math.max(a.ry, 3) }, posterior: false };
      }
      const p = puntoEnLaLamina(imagen, figura.pliegues[clave as keyof typeof figura.pliegues]!);
      return { clave, cx: p.cx, cy: p.cy, anillo: null, posterior: esPliegueDeLaCaraPosterior(clave) };
    });
    const fichas: NonNullable<ReturnType<typeof disponer>>[] = [];
    for (const clave of claves) {
      const f = disponer(clave);
      if (!f) return null;
      fichas.push(f);
    }
    // Si las tarjetas no entran en el alto, la lámina crece: el cuerpo no se achica.
    alto = Math.max(alto, fichas.reduce((t, f) => t + f.alto, 0) + Math.max(0, fichas.length - 1) * separacion + 2 * margen);
    borradores.push({ pagina, imagen, sitios, fichas });
  }
  for (const { pagina, imagen, sitios, fichas } of borradores) {
    const bordes = apilarTarjetas(
      fichas.map((f, i) => ({ alto: f.alto, centroDeseado: sitios[i]!.cy })),
      { tope: margen, piso: alto - margen, separacion },
      'CENTRO',
    );
    const x = pagina === 'MIEMBROS' ? margen / 2 : e.ancho - margen / 2 - anchoT;
    const tarjetas: TarjetaDelCarrusel[] = fichas.map((f, i) => ({ ...f, x, y: bordes[i]!, ancho: anchoT }));
    const guias: GuiaDeLaFigura[] = tarjetas.map((t, i) => {
      const s = sitios[i]!;
      const centro = t.y + t.alto / 2;
      const medio = s.anillo ? s.anillo.rx : CARRUSEL.radioDelPunto;
      return pagina === 'MIEMBROS'
        ? { clave: t.clave, desde: { x: x + anchoT + 2, y: centro }, quiebre: x + anchoT + 10, hasta: { x: s.cx - medio - 3, y: s.cy }, posterior: s.posterior }
        : { clave: t.clave, desde: { x: x - 2, y: centro }, quiebre: x - 10, hasta: { x: s.cx + medio + 3, y: s.cy }, posterior: s.posterior };
    });
    paginas.push({ pagina, imagen, sitios, tarjetas, guias });
  }
  return { ancho: e.ancho, alto, paginas };
}

/** Lo que lee TalkBack de una medida del mapa, en la lista: «Brazo contraído, 30,1 cm. +1,2 cm desde el 30 jun.». */
export function lecturaDeLaMedida(rotulo: string, valor: string, cambio: CambioContraLaPrimera, posterior: boolean): string {
  return `${rotulo}${posterior ? ', posterior' : ''}, ${valor}. ${textoLargoDelCambio(cambio)}.`;
}
