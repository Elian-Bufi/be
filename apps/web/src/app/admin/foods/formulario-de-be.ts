/**
 * DL-215 · el formulario de un alimento del catálogo de BE en Administración, sin React (para las pruebas): lo que se escribe
 * (el borrador), lo que falta o está mal, la energía esperada, y el pedido que sale para la API.
 * - **El alta** (API-ALI-12) manda todo lo cargado, siempre al canon y con la fuente; los otros nombres sin completar no viajan.
 * - **Los cambios** (API-ALI-13) mandan solo lo que cambió y lo que el origen deja cambiar (`editable`, que dice la API),
 *   contra la versión que se vio: sin cambios no hay pedido. Cambiar los valores del canon manda también la fuente.
 * - Las reglas de los valores son las del dominio (`problemasDeComposicion`, `energiaCoherente`): las mismas que la API.
 */
import {
  claveDeNombreAlternativo,
  COPY_CATALOGO_DE_ALIMENTOS_EN_ADMINISTRACION as C,
  energiaCoherente,
  energiaEsperada,
  LIMITES_DE_LA_COMPOSICION,
  mismaComposicion,
  nombreDeAlimentoComparable,
  problemasDeComposicion,
  problemasDeNombresAlternativos,
  TIPOS_DE_MEDIDA_CASERA,
  type AlimentoDeBeAdministrado,
  type CambiarAlimentoDeBeRequest,
  type Composicion,
  type CrearAlimentoDeBeRequest,
  type MedidaCasera,
  type NombreAlternativoPedido,
} from '@be/domain';
import { alimentoEscrito, valoresDelAlimento, type AlimentoEscrito } from '../../pro/advisees/nutrition/valores-del-alimento';

export interface OtroNombre {
  /** Solo para la lista de la pantalla (la clave de React y el id de cada campo). */
  readonly clave: string;
  readonly nombre: string;
  readonly idioma: 'ES' | 'EN';
  readonly region: string;
}

/** Lo escrito: el nombre, los valores, el grupo y las medidas como texto (como el formulario del profesional), y lo propio de BE. */
export interface BorradorDeAlimentoDeBe extends AlimentoEscrito {
  /** La base de los valores: se elige en el alta y no cambia después. */
  readonly base: '100g' | '100ml';
  readonly otros: readonly OtroNombre[];
  /** La cita del canon: obligatoria en el alta y al cambiar los valores. */
  readonly fuente: string;
}

let contador = 0;
/** Una clave nueva para un renglón de «Otro nombre». */
export const claveDeRenglon = (): string => `otro-alimento-${++contador}`;

/** El borrador de un alimento: el que se edita, o uno vacío para el alta. */
export function borradorDe(a?: AlimentoDeBeAdministrado | null): BorradorDeAlimentoDeBe {
  const escrito = a ? alimentoEscrito(a) : { nombre: '', kcal: '', c: '', g: '', p: '', fibra: '', grupo: '' as const, medidas: {} };
  return {
    ...escrito,
    base: a?.composition.referenceAmount ?? '100g',
    otros: (a?.alternativeNames ?? []).map((n) => ({ clave: claveDeRenglon(), nombre: n.name, idioma: n.language, region: n.region ?? '' })),
    fuente: a?.source.citation ?? '',
  };
}

/**
 * «Crear uno del canon a partir de este» (la tabla oficial u Open Food Facts): los mismos valores, el grupo y las medidas,
 * para corregirlos; el nombre, para cambiarlo (el mismo choca con el original); y la fuente sugerida, para completarla.
 */
export function borradorDesde(a: AlimentoDeBeAdministrado): BorradorDeAlimentoDeBe {
  const fdc = a.source.external?.provider === 'USDA_FDC_SR_LEGACY' ? a.source.external.externalId : null;
  return { ...borradorDe(a), otros: [], fuente: fdc ? C.formulario.fuenteSugerida(fdc) : '' };
}

/** Los otros nombres completos, como los pide la API (los renglones vacíos no viajan; el país, en mayúsculas). */
export function otrosNombresDelBorrador(b: Pick<BorradorDeAlimentoDeBe, 'otros'>): NombreAlternativoPedido[] {
  return b.otros
    .filter((o) => o.nombre.trim() !== '')
    .map((o) => ({ name: o.nombre.trim(), language: o.idioma, ...(o.region.trim() ? { region: o.region.trim().toUpperCase() } : {}) }));
}

/** Un problema del formulario, con el id del campo que lo tiene (el resumen enumera y el campo se marca). */
export interface ProblemaDelFormulario {
  readonly campo: string;
  readonly texto: string;
}

/** El campo de cada valor de la composición (la ruta de la API → el campo de la pantalla). */
const CAMPO_DEL_VALOR: Readonly<Record<string, string>> = { energyKcal: 'kcal', proteinG: 'p', carbohydrateG: 'c', fatG: 'g', fiberG: 'fibra' };

/** Lo que dice cada problema de los valores, en voseo, con la base del alimento. */
function textoDelProblema(code: string, ml: boolean): string {
  const limites = ml ? LIMITES_DE_LA_COMPOSICION.porCienMililitros : LIMITES_DE_LA_COMPOSICION.porCienGramos;
  if (code === 'VALUE_OUT_OF_RANGE') return C.validacion.macroFueraDeRango(limites.macro, ml);
  if (code === 'MACROS_OVER_TOTAL') return C.validacion.sumaFueraDeRango(limites.suma, ml);
  if (code === 'FIBER_OVER_CARBOHYDRATE') return C.validacion.fibraMayor;
  return C.validacion.energiaFueraDeRango(ml);
}

/** Los valores escritos, si se pueden leer (para la energía esperada en vivo); si falta alguno, `null`. */
export function composicionDelBorrador(b: BorradorDeAlimentoDeBe): Composicion | null {
  const v = valoresDelAlimento({ ...b, nombre: b.nombre || 'x', medidas: {} }, b.base);
  return v.tipo === 'listo' ? v.composicion : null;
}

/** La energía esperada de lo escrito, o `null` si todavía falta un valor. */
export function energiaEsperadaDelBorrador(b: BorradorDeAlimentoDeBe): number | null {
  const c = composicionDelBorrador(b);
  return c ? energiaEsperada(c) : null;
}

/** Si la energía escrita no es coherente con los macronutrientes (un aviso que se puede confirmar, no un error). */
export function energiaRaraEnElBorrador(b: BorradorDeAlimentoDeBe): boolean {
  const c = composicionDelBorrador(b);
  return c !== null && !energiaCoherente(c);
}

/** Si los valores escritos son otros que los del alimento que se edita. */
export function cambiaronLosValores(a: AlimentoDeBeAdministrado, b: BorradorDeAlimentoDeBe): boolean {
  const c = composicionDelBorrador(b);
  return c !== null && !mismaComposicion(c, a.composition);
}

/**
 * Lo que falta o está mal, antes de mandar nada. `idDe` arma el id de cada campo como lo dibuja la pantalla. `a` es el que se
 * edita (con lo que su origen deja cambiar) o `null` en el alta.
 */
export function problemasDelBorrador(b: BorradorDeAlimentoDeBe, idDe: (campo: string) => string, a: AlimentoDeBeAdministrado | null = null): ProblemaDelFormulario[] {
  const problemas: ProblemaDelFormulario[] = [];
  const puede = a?.editable ?? { name: true, composition: true, source: true, details: true };
  const ml = b.base === '100ml';
  const v = valoresDelAlimento(b, b.base);
  if (v.tipo === 'faltan') {
    for (const [clave, texto] of Object.entries(v.problemas)) {
      // Lo que el origen no deja cambiar no se marca: no viaja.
      if (clave === 'nombre') {
        if (puede.name) problemas.push({ campo: idDe('nombre'), texto: C.validacion.faltaElNombre });
      } else if (clave.startsWith('medida-')) {
        if (puede.details) problemas.push({ campo: idDe(clave), texto });
      } else if (puede.composition) problemas.push({ campo: idDe(clave), texto });
    }
  } else if (puede.composition) {
    for (const p of problemasDeComposicion(v.composicion)) {
      const campo = CAMPO_DEL_VALOR[p.path.split('.')[1] ?? ''] ?? 'valores';
      problemas.push({ campo: idDe(campo), texto: textoDelProblema(p.code, ml) });
    }
  }
  if (puede.details && a?.foodGroup && b.grupo === '') problemas.push({ campo: idDe('grupo'), texto: C.formulario.grupoNoSeQuita });
  if (puede.source) {
    const pideFuente = a === null || cambiaronLosValores(a, b);
    if (pideFuente && b.fuente.trim() === '') problemas.push({ campo: idDe('fuente'), texto: C.validacion.faltaLaFuente });
  }
  if (puede.details) {
    const completos = b.otros.filter((o) => o.nombre.trim() !== '');
    for (const o of completos) {
      if (o.region.trim() && !/^[A-Za-z]{2}$/.test(o.region.trim())) problemas.push({ campo: idDe(`region-${o.clave}`), texto: C.validacion.regionInvalida });
    }
    if (b.nombre.trim()) {
      for (const p of problemasDeNombresAlternativos(b.nombre, otrosNombresDelBorrador(b))) {
        const i = Number(/\[(\d+)\]/.exec(p.path)?.[1] ?? -1);
        const o = completos[i];
        if (o) problemas.push({ campo: idDe(`otro-${o.clave}`), texto: C.validacion.alternativoRepetido });
      }
    }
  }
  return problemas;
}

/** Las medidas escritas, como las pide la API (las vacías no viajan). Se llama con el borrador sin problemas. */
function medidasDelBorrador(b: BorradorDeAlimentoDeBe): MedidaCasera[] {
  const v = valoresDelAlimento({ ...b, nombre: b.nombre || 'x' }, b.base);
  return v.tipo === 'listo' ? [...v.medidas] : [];
}

/** API-ALI-12: todo lo cargado, al canon. Se llama con el borrador sin problemas. */
export function pedidoDeAlta(b: BorradorDeAlimentoDeBe): CrearAlimentoDeBeRequest {
  const v = valoresDelAlimento(b, b.base);
  if (v.tipo !== 'listo') throw new Error('El borrador tiene problemas: no hay pedido.');
  const otros = otrosNombresDelBorrador(b);
  return {
    name: v.nombre,
    composition: v.composicion,
    source: b.fuente.trim(),
    ...(v.grupo ? { group: v.grupo } : {}),
    ...(v.medidas.length > 0 ? { householdMeasures: [...v.medidas] } : {}),
    ...(otros.length > 0 ? { alternativeNames: otros } : {}),
  };
}

const mismosOtros = (a: readonly NombreAlternativoPedido[], b: readonly NombreAlternativoPedido[]): boolean => {
  const x = a.map(claveDeNombreAlternativo).sort();
  const y = b.map(claveDeNombreAlternativo).sort();
  return x.length === y.length && x.every((k, i) => k === y[i]);
};
const clavesDeMedidas = (m: readonly MedidaCasera[]): string =>
  [...m]
    .map((x) => `${x.kind}:${x.amount}`)
    .sort()
    .join('|');

/**
 * API-ALI-13: solo lo que cambió respecto del alimento que se abrió, y solo lo que su origen deja cambiar, con su versión.
 * Sin cambios, `null`. Un nombre que solo cambia en los espacios de los bordes no es un cambio. Cambiar los valores del canon
 * manda también la fuente (la API la pide para los nuevos).
 */
export function pedidoDeCambio(a: AlimentoDeBeAdministrado, b: BorradorDeAlimentoDeBe): CambiarAlimentoDeBeRequest | null {
  const pedido: { -readonly [K in keyof CambiarAlimentoDeBeRequest]: CambiarAlimentoDeBeRequest[K] } = { expectedVersion: a.version };
  const puede = a.editable;
  const nombre = b.nombre.trim();
  if (puede.name && nombre !== '' && nombre !== a.name) pedido.name = nombre;
  const c = composicionDelBorrador(b);
  const cambianValores = puede.composition && c !== null && !mismaComposicion(c, a.composition);
  if (cambianValores) pedido.composition = c;
  const fuente = b.fuente.trim();
  if (puede.source && fuente !== '' && (cambianValores || fuente !== (a.source.citation ?? ''))) pedido.source = fuente;
  if (puede.details) {
    if (b.grupo && b.grupo !== a.foodGroup) pedido.group = b.grupo;
    const medidas = medidasDelBorrador(b);
    if (clavesDeMedidas(medidas) !== clavesDeMedidas(a.householdMeasures)) pedido.householdMeasures = medidas;
    const otros = otrosNombresDelBorrador(b);
    if (!mismosOtros(otros, a.alternativeNames.map((n) => ({ name: n.name, language: n.language, ...(n.region ? { region: n.region } : {}) })))) pedido.alternativeNames = otros;
  }
  return Object.keys(pedido).length > 1 ? pedido : null;
}

/**
 * La clave de idempotencia de un envío: la de la pantalla abierta y la huella de lo que se manda. Reintentar lo mismo (un
 * corte de red) repite la clave y la API responde lo mismo; mandar otra cosa usa otra clave.
 */
export function claveDelEnvio(base: string, pedido: unknown): string {
  const texto = JSON.stringify(pedido);
  let h = 5381;
  for (let i = 0; i < texto.length; i++) h = ((h << 5) + h + texto.charCodeAt(i)) >>> 0;
  return `${base}-${h.toString(36)}`;
}

type Comparable = Pick<AlimentoDeBeAdministrado, 'catalogItemId' | 'name' | 'available'> & { readonly alternativeNames: readonly { readonly name: string }[] };

/** Si el nombre escrito es el de otro alimento disponible que ya se ve en la lista (un aviso temprano; la API decide). */
export function nombreYaEnLaLista(nombre: string, lista: readonly Comparable[], salvo: string | null): boolean {
  const buscado = nombreDeAlimentoComparable(nombre);
  return buscado !== '' && lista.some((a) => a.available && a.catalogItemId !== salvo && nombreDeAlimentoComparable(a.name) === buscado);
}

/** Si el nombre escrito es otro nombre de un alimento de la lista: el nombre de ese, para preguntar si es el mismo. */
export function esOtroNombreDe(nombre: string, lista: readonly Comparable[], salvo: string | null): string | null {
  const buscado = nombreDeAlimentoComparable(nombre);
  if (buscado === '') return null;
  return lista.find((a) => a.available && a.catalogItemId !== salvo && a.alternativeNames.some((n) => nombreDeAlimentoComparable(n.name) === buscado))?.name ?? null;
}

/** Un valor cada 100 g (o 100 ml) en la fila: lo que no hay es «sin dato», nunca cero. */
const numero = (v: number | null | undefined, unidad: string): string => (v === null || v === undefined ? C.sinDato : `${String(Math.round(v * 10) / 10).replace('.', ',')} ${unidad}`);

/** Los valores en un renglón: «Cada 100 g: 379 kcal · P 13,2 g · C 67,7 g · G 6,5 g · fibra 10,1 g». */
export function valoresEnUnRenglon(c: Composicion): string {
  return `${C.cadaCien(c.referenceAmount === '100ml')}: ${numero(c.energyKcal, 'kcal')} · P ${numero(c.proteinG, 'g')} · C ${numero(c.carbohydrateG, 'g')} · G ${numero(c.fatG, 'g')} · fibra ${numero(c.fiberG, 'g')}`;
}

/** Los tipos de medida casera, en el orden en que se ofrecen (los mismos que en la carga a mano). */
export const TIPOS_DE_MEDIDA = TIPOS_DE_MEDIDA_CASERA;
