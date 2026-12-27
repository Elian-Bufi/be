/**
 * «Tu lista de compras»: lo que piden las comidas del plan para los días que la persona elija, en cantidades de compra.
 * Lógica pura; la pantalla está en `lista-de-compras.tsx`.
 *
 * - **Arranca con lo que viene comiendo:** cada comida reparte sus opciones según lo que registró en los últimos 28 días, y
 *   los tipos de día, también. Es un punto de partida para comprar, se dice y se cambia; no es una indicación.
 * - **De dónde sale cada cosa:** de los ingredientes de las opciones del plan. La tabla (`../../tabla-de-compras.ts`) dice en
 *   qué parte del negocio está, cómo se lo pide y, si el plan lo pesa cocido, cuánto crudo es.
 * - **Lo que la tabla no conoce** (un alimento que cargó tu profesional) va con su nombre y su cantidad del plan, aparte: no
 *   se le adivina el lugar ni se lo pasa a crudo.
 * - **Un ingrediente sin cantidad** se nombra sin número; una opción sin ingredientes, también se dice.
 */
import { numero } from '@be/domain';
import { TABLA_DE_COMPRAS, type LugarDeCompra } from '../../tabla-de-compras';

// ─── Lo que se lee del plan ──────────────────────────────────────────────────────────────────────

export interface IngredienteDelPlan {
  readonly name: string;
  readonly quantity: { readonly value: number; readonly unit: 'g' | 'ml' | 'unit' } | null;
  readonly preparationState: 'RAW' | 'COOKED' | 'AS_PURCHASED' | null;
}

export interface PlanParaComprar {
  readonly planId: string;
  readonly dayTypes: readonly {
    readonly dayTypeId: string;
    readonly label: string;
    readonly order: number;
    readonly meals: readonly {
      readonly mealId: string;
      readonly label: string;
      readonly order: number;
      readonly options: readonly { readonly optionId: string; readonly label: string; readonly order: number; readonly items: readonly IngredienteDelPlan[] }[];
    }[];
  }[];
}

/** Lo que se usa de un registro para saber qué viene comiendo. */
export interface RegistroParaComprar {
  readonly localDate: string;
  readonly dayTypeId: string | null;
  readonly option: { readonly optionId: string } | null;
  readonly annulment: unknown;
}

// ─── Lo que elige la persona ─────────────────────────────────────────────────────────────────────

export const DIAS_PARA_COMPRAR = [3, 7, 14] as const;
export type DiasParaComprar = (typeof DIAS_PARA_COMPRAR)[number];
export const PERSONAS_COMO_MUCHO = 8;
/** Cuántos días de registros se miran para saber qué viene comiendo. */
export const DIAS_DE_COSTUMBRE = 28;

export interface Compra {
  readonly planId: string;
  readonly dias: DiasParaComprar;
  readonly personas: number;
  /** Cuántos días de cada tipo. */
  readonly porTipo: Readonly<Record<string, number>>;
  /** Cuántas veces cada opción, para una persona. */
  readonly veces: Readonly<Record<string, number>>;
  /** Si la persona cambió el reparto: ya no es «lo que venís comiendo». */
  readonly aMano: boolean;
  /** Lo que ya tiene o ya compró (`CosaDeLaLista.clave`), y lo que sumó ella. */
  readonly tengo: readonly string[];
  readonly mias: readonly string[];
}

const porOrden = <T extends { readonly order: number }>(l: readonly T[]): T[] => [...l].sort((a, b) => a.order - b.order);

/** Reparte un total entero según los pesos, sin perder ni sumar ninguno. Ante un empate, gana el que está antes. */
export function repartir(total: number, pesos: readonly number[]): number[] {
  if (pesos.length === 0) return [];
  const suma = pesos.reduce((a, x) => a + x, 0);
  const exactos = pesos.map((p) => (suma > 0 ? (p / suma) * total : total / pesos.length));
  const partes = exactos.map(Math.floor);
  const faltan = total - partes.reduce((a, x) => a + x, 0);
  exactos
    .map((x, i) => ({ resto: x - partes[i]!, i }))
    .sort((a, b) => b.resto - a.resto || a.i - b.i)
    .slice(0, faltan)
    .forEach(({ i }) => partes[i]!++);
  return partes;
}

/** Cuántas veces va cada opción de una comida, con lo que viene eligiendo. Ninguna arranca en cero por no haberla comido. */
const vecesDeLasOpciones = (opciones: PlanParaComprar['dayTypes'][number]['meals'][number]['options'], dias: number, comidas: ReadonlyMap<string, number>): [string, number][] => {
  const enOrden = porOrden(opciones);
  const partes = repartir(
    dias,
    enOrden.map((o) => 0.6 + (comidas.get(o.optionId) ?? 0)),
  );
  return enOrden.map((o, i) => [o.optionId, partes[i]!]);
};

/** El reparto de partida: los días de cada tipo y las veces de cada opción, según los registros de los últimos días. */
export function loDeSiempre(plan: PlanParaComprar, registros: readonly RegistroParaComprar[], dias: DiasParaComprar): Pick<Compra, 'dias' | 'porTipo' | 'veces' | 'aMano'> {
  const vigentes = registros.filter((r) => r.annulment === null);
  const comidas = new Map<string, number>();
  for (const r of vigentes) if (r.option) comidas.set(r.option.optionId, (comidas.get(r.option.optionId) ?? 0) + 1);
  const tipos = porOrden(plan.dayTypes).filter((t) => t.meals.some((m) => m.options.length > 0));
  const diasDe = (id: string) => new Set(vigentes.filter((r) => r.dayTypeId === id).map((r) => r.localDate)).size;
  const cuantos = repartir(
    dias,
    tipos.map((t) => diasDe(t.dayTypeId)),
  );
  const porTipo = Object.fromEntries(tipos.map((t, i) => [t.dayTypeId, cuantos[i]!]));
  return { dias, aMano: false, porTipo, veces: Object.fromEntries(tipos.flatMap((t) => t.meals.flatMap((m) => vecesDeLasOpciones(m.options, porTipo[t.dayTypeId]!, comidas)))) };
}

export const compraNueva = (plan: PlanParaComprar, registros: readonly RegistroParaComprar[], dias: DiasParaComprar = 7): Compra => ({ planId: plan.planId, personas: 1, tengo: [], mias: [], ...loDeSiempre(plan, registros, dias) });

/** Un día más o menos de un tipo de día: lo cede o lo toma el que más tiene, y las opciones de los dos se reparten otra vez. */
export function moverUnDia(plan: PlanParaComprar, registros: readonly RegistroParaComprar[], c: Compra, tipoId: string, hacia: -1 | 1): Compra {
  const otros = Object.keys(c.porTipo).filter((id) => id !== tipoId);
  const otro = otros.sort((a, b) => (hacia === 1 ? 1 : -1) * (c.porTipo[b]! - c.porTipo[a]!))[0];
  if (!otro || c.porTipo[tipoId]! + hacia < 0 || c.porTipo[otro]! - hacia < 0) return c;
  const porTipo = { ...c.porTipo, [tipoId]: c.porTipo[tipoId]! + hacia, [otro]: c.porTipo[otro]! - hacia };
  const comidas = new Map<string, number>();
  for (const r of registros) if (r.annulment === null && r.option) comidas.set(r.option.optionId, (comidas.get(r.option.optionId) ?? 0) + 1);
  const cambian = plan.dayTypes.filter((t) => t.dayTypeId === tipoId || t.dayTypeId === otro);
  return { ...c, porTipo, aMano: true, veces: { ...c.veces, ...Object.fromEntries(cambian.flatMap((t) => t.meals.flatMap((m) => vecesDeLasOpciones(m.options, porTipo[t.dayTypeId]!, comidas)))) } };
}

export const cambiarLasVeces = (c: Compra, optionId: string, hacia: -1 | 1): Compra => ({ ...c, aMano: true, veces: { ...c.veces, [optionId]: Math.max(0, (c.veces[optionId] ?? 0) + hacia) } });
export const cambiarLasPersonas = (c: Compra, hacia: -1 | 1): Compra => ({ ...c, personas: Math.min(PERSONAS_COMO_MUCHO, Math.max(1, c.personas + hacia)) });
export const tildar = (c: Compra, clave: string): Compra => ({ ...c, tengo: c.tengo.includes(clave) ? c.tengo.filter((x) => x !== clave) : [...c.tengo, clave] });

/** Lo que suma la persona («Yerba»). Lo repetido no se agrega dos veces. */
export function sumarMia(c: Compra, texto: string): Compra {
  const t = texto.trim().slice(0, 40);
  return t === '' || c.mias.some((x) => x.toLowerCase() === t.toLowerCase()) ? c : { ...c, mias: [...c.mias, t] };
}
export const claveMia = (texto: string): string => `mia:${texto}`;
export const quitarMia = (c: Compra, texto: string): Compra => ({ ...c, mias: c.mias.filter((x) => x !== texto), tengo: c.tengo.filter((x) => x !== claveMia(texto)) });

// ─── La lista ────────────────────────────────────────────────────────────────────────────────────

export type LugarDeLaLista = Exclude<LugarDeCompra, 'E' | 'N'> | 'OTRO';
export const NOMBRE_DEL_LUGAR: Readonly<Record<LugarDeLaLista, string>> = { V: 'Verdulería', C: 'Carnicería', P: 'Pescadería', L: 'Lácteos, huevos y fiambres', A: 'Almacén', OTRO: 'Lo demás' };
const ORDEN: readonly LugarDeLaLista[] = ['V', 'C', 'P', 'L', 'A', 'OTRO'];

export interface CosaDeLaLista {
  readonly clave: string;
  readonly nombre: string;
  /** «6», «docenas»; con el número vacío, «una cabeza». Los dos vacíos si el plan no dice cuánto. */
  readonly cuanto: { readonly numero: string; readonly unidad: string };
  /** El plan lo pesa cocido y no se sabe cuánto crudo es: la cantidad es la del plan. */
  readonly yaCocido: boolean;
  /** En qué comidas va: «Guiso de lentejas × 5». */
  readonly para: string;
  /** Cómo se llaman en el plan los ingredientes que junta: «Queso muzzarella de leche entera». Vacío en lo que sumó ella. */
  readonly enElPlan: readonly string[];
}

export interface ListaDeCompras {
  readonly lugares: readonly { readonly lugar: LugarDeLaLista; readonly nombre: string; readonly cosas: readonly CosaDeLaLista[] }[];
  /** De esto va de a poco: aceite, especias. Se nombra para que se fije. */
  readonly enCasa: readonly string[];
  /** Las opciones elegidas que en el plan no tienen sus ingredientes. */
  readonly sinIngredientes: readonly string[];
}

/** Cómo se cuenta lo que se compra por unidad: el peso de una mediana (USDA FoodData Central · SR Legacy). */
const POR_UNIDAD: Readonly<Record<string, readonly [gramos: number, una: string, varias: string]>> = {
  Bananas: [118, 'banana', 'bananas'],
  Manzanas: [182, 'manzana', 'manzanas'],
  Naranjas: [131, 'naranja', 'naranjas'],
  'Naranjas para jugo': [180, 'naranja', 'naranjas'],
  Mandarinas: [88, 'mandarina', 'mandarinas'],
  Peras: [178, 'pera', 'peras'],
  Duraznos: [150, 'durazno', 'duraznos'],
  Kiwis: [69, 'kiwi', 'kiwis'],
  Limones: [58, 'limón', 'limones'],
  'Limones para jugo': [84, 'limón', 'limones'],
  Paltas: [150, 'palta', 'paltas'],
  Tomates: [123, 'tomate', 'tomates'],
  Zanahorias: [61, 'zanahoria', 'zanahorias'],
  Cebollas: [110, 'cebolla', 'cebollas'],
  'Morrones rojos': [119, 'morrón', 'morrones'],
  'Morrones verdes': [119, 'morrón', 'morrones'],
  'Morrones amarillos': [119, 'morrón', 'morrones'],
  Zucchini: [196, 'zucchini', 'zucchini'],
  Choclo: [102, 'choclo', 'choclos'],
};
const PESO_DE_UN_HUEVO = 50;
const DE_A_POCO: Readonly<Record<string, string>> = { Ajo: 'una cabeza', Perejil: 'un atado chico', Albahaca: 'un atado chico' };
const POR_LITRO = /^(Leche (entera|descremada|parcialmente descremada|chocolatada)|Bebida de |Jugo de )/;
/** Menos que esto, de algo de almacén, suele estar en casa. */
const CASI_NADA_G = 45;
/** Lo que se pela o se saca de la verdura que se compra al peso. */
const MERMA_DE_LA_VERDURA = 1.2;

interface Suma {
  readonly nombre: string;
  readonly lugar: LugarDeLaLista;
  gramos: number;
  unidades: number;
  enMl: boolean;
  sinCantidad: boolean;
  yaCocido: boolean;
  readonly para: Map<string, number>;
  readonly enElPlan: Set<string>;
}

/** Para arriba, con un resto que se perdona: 6,1 huevos no son siete. */
const haciaArriba = (x: number, seLePerdona: number): number => Math.max(1, Math.ceil(x - seLePerdona));

function cuantoDe(s: Suma): CosaDeLaLista['cuanto'] {
  const alPeso = s.gramos * (s.lugar === 'V' ? MERMA_DE_LA_VERDURA : 1);
  if (s.gramos === 0 && s.unidades === 0) return { numero: '', unidad: '' };
  if (DE_A_POCO[s.nombre]) return { numero: '', unidad: DE_A_POCO[s.nombre]! };
  if (s.nombre === 'Huevos') {
    // Así se venden: por media docena.
    const medias = haciaArriba((s.unidades + s.gramos / PESO_DE_UN_HUEVO) / 6, 0.1);
    return medias === 1 ? { numero: '½', unidad: 'docena' } : { numero: `${Math.floor(medias / 2)}${medias % 2 ? '½' : ''}`, unidad: medias === 2 ? 'docena' : 'docenas' };
  }
  const suelta = POR_UNIDAD[s.nombre];
  if (suelta) {
    const n = haciaArriba(s.unidades + s.gramos / suelta[0], 0.2);
    return { numero: numero(n), unidad: n === 1 ? suelta[1] : suelta[2] };
  }
  if (s.gramos === 0) return { numero: numero(haciaArriba(s.unidades, 0)), unidad: Math.ceil(s.unidades) === 1 ? 'unidad' : 'unidades' };
  const mas = s.unidades > 0 ? ` y ${numero(haciaArriba(s.unidades, 0))} más` : '';
  if (POR_LITRO.test(s.nombre)) {
    const medios = haciaArriba((s.gramos / 1000) * 2, 0.1);
    return medios === 1 ? { numero: '½', unidad: `litro${mas}` } : { numero: numero(medios / 2), unidad: `${medios === 2 ? 'litro' : 'litros'}${mas}` };
  }
  if (alPeso > 950) return { numero: numero(Math.ceil(alPeso / 100) / 10), unidad: `${s.enMl ? 'litros' : 'kg'}${mas}` };
  return { numero: numero(Math.ceil(alPeso / 50) * 50), unidad: `${s.enMl ? 'ml' : 'g'}${mas}` };
}

export function listaDeCompras(plan: PlanParaComprar, c: Compra): ListaDeCompras {
  const sumas = new Map<string, Suma>();
  const enCasa = new Set<string>();
  const sinIngredientes = new Set<string>();
  for (const o of plan.dayTypes.flatMap((t) => t.meals.flatMap((m) => m.options))) {
    const veces = (c.veces[o.optionId] ?? 0) * c.personas;
    if (veces === 0) continue;
    if (o.items.length === 0) sinIngredientes.add(o.label);
    for (const i of o.items) {
      const [lugar, nombre, factor, siDiceCocido] = TABLA_DE_COMPRAS[i.name] ?? (['OTRO', i.name] as const);
      if (lugar === 'N') continue;
      if (lugar === 'E') {
        enCasa.add(nombre);
        continue;
      }
      const cocido = i.preparationState === 'COOKED';
      const aCrudo = factor !== undefined && (!siDiceCocido || cocido) ? factor : 1;
      const clave = `${lugar}:${nombre}`;
      const s = sumas.get(clave) ?? { nombre, lugar, gramos: 0, unidades: 0, enMl: false, sinCantidad: false, yaCocido: false, para: new Map<string, number>(), enElPlan: new Set<string>() };
      if (i.quantity === null) s.sinCantidad = true;
      else if (i.quantity.unit === 'unit') s.unidades += i.quantity.value * veces;
      else {
        s.gramos += i.quantity.value * aCrudo * veces;
        if (i.quantity.unit === 'ml') s.enMl = true;
      }
      if (cocido && factor === undefined) s.yaCocido = true;
      s.enElPlan.add(i.name);
      s.para.set(o.label, (s.para.get(o.label) ?? 0) + veces);
      sumas.set(clave, s);
    }
  }
  for (const [clave, s] of sumas) {
    if (s.lugar !== 'A' || s.unidades > 0 || s.gramos >= CASI_NADA_G || s.gramos === 0) continue;
    enCasa.add(s.nombre);
    sumas.delete(clave);
  }
  const alfabeto = (a: string, b: string) => a.localeCompare(b, 'es');
  const cosas = [...sumas].map(([clave, s]) => ({
    lugar: s.lugar,
    cosa: { clave, nombre: s.nombre, cuanto: cuantoDe(s), yaCocido: s.yaCocido, para: [...s.para].map(([plato, n]) => (n > 1 ? `${plato} × ${n}` : plato)).join(', '), enElPlan: [...s.enElPlan] },
  }));
  return {
    lugares: ORDEN.map((lugar) => ({ lugar, nombre: NOMBRE_DEL_LUGAR[lugar], cosas: cosas.filter((x) => x.lugar === lugar).map((x) => x.cosa).sort((a, b) => alfabeto(a.nombre, b.nombre)) })).filter((x) => x.cosas.length > 0),
    enCasa: [...enCasa].sort(alfabeto),
    sinIngredientes: [...sinIngredientes].sort(alfabeto),
  };
}

/**
 * Dónde se parte la lista para ir en dos columnas parejas, en el orden de siempre: el primer lugar de la segunda. Un lugar no
 * se corta al medio, y cada título ocupa como un renglón y medio.
 */
export function partirEnDos(lugares: readonly { readonly cosas: readonly unknown[] }[]): number {
  const altos = lugares.map((l) => l.cosas.length + 1.5);
  const total = altos.reduce((a, b) => a + b, 0);
  let mejor = lugares.length;
  let diferencia = total;
  let van = 0;
  altos.slice(0, -1).forEach((alto, i) => {
    van += alto;
    const d = Math.abs(total - 2 * van);
    if (d < diferencia) [mejor, diferencia] = [i + 1, d];
  });
  return mejor;
}

export const cuantoEnTexto = (c: CosaDeLaLista): string => [c.cuanto.numero, c.cuanto.unidad].filter(Boolean).join(' ');

/** Lo que falta comprar, en total. */
export const cuantasFaltan = (l: ListaDeCompras, c: Compra): number => l.lugares.flatMap((x) => x.cosas).filter((x) => !c.tengo.includes(x.clave)).length + c.mias.filter((x) => !c.tengo.includes(claveMia(x))).length;

const cuantosDias = (dias: DiasParaComprar): string => (dias === 7 ? 'una semana' : dias === 14 ? 'dos semanas' : `${dias} días`);

/** Lo que falta, en texto, para mandarlo o anotarlo. Lo ya tildado no va. */
export function textoDeLaLista(l: ListaDeCompras, c: Compra): string {
  const falta = (clave: string) => !c.tengo.includes(clave);
  const mias = c.mias.filter((x) => falta(claveMia(x)));
  return [
    `Compras para ${cuantosDias(c.dias)}${c.personas > 1 ? `, ${c.personas} personas` : ''}`,
    ...l.lugares
      .map((x) => ({ nombre: x.nombre, cosas: x.cosas.filter((y) => falta(y.clave)) }))
      .filter((x) => x.cosas.length > 0)
      .map((x) => `${x.nombre}\n${x.cosas.map((y) => `- ${[y.nombre, cuantoEnTexto(y)].filter(Boolean).join(': ')}`).join('\n')}`),
    ...(mias.length > 0 ? [`Además\n${mias.map((x) => `- ${x}`).join('\n')}`] : []),
    ...(l.enCasa.length > 0 ? [`Fijate si te queda: ${l.enCasa.map((x) => x.toLocaleLowerCase('es')).join(', ')}.`] : []),
  ].join('\n\n');
}

// ─── Lo guardado en el teléfono ──────────────────────────────────────────────────────────────────

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const sonEnteros = (x: unknown): x is Record<string, number> => esObjeto(x) && Object.values(x).every((n) => Number.isInteger(n) && (n as number) >= 0);
const sonTextos = (x: unknown): x is string[] => Array.isArray(x) && x.every((t) => typeof t === 'string');

/**
 * Lo guardado, si todavía corresponde. Con un plan nuevo, el reparto y lo tildado se arman de cero: son de otras comidas. Lo
 * que sumó la persona y para cuántos cocina, quedan.
 */
export function compraGuardada(texto: string | null, plan: PlanParaComprar, registros: readonly RegistroParaComprar[]): Compra {
  const nueva = compraNueva(plan, registros);
  if (texto === null) return nueva;
  try {
    const x: unknown = JSON.parse(texto);
    if (!esObjeto(x) || !sonTextos(x.mias) || !sonTextos(x.tengo) || !Number.isInteger(x.personas) || !DIAS_PARA_COMPRAR.includes(x.dias as DiasParaComprar)) return nueva;
    const comun = { mias: x.mias, personas: Math.min(PERSONAS_COMO_MUCHO, Math.max(1, x.personas as number)) };
    const dias = x.dias as DiasParaComprar;
    if (x.planId !== plan.planId || !sonEnteros(x.porTipo) || !sonEnteros(x.veces)) return { ...nueva, ...comun, ...loDeSiempre(plan, registros, dias) };
    return { ...comun, planId: plan.planId, dias, porTipo: x.porTipo, veces: x.veces, aMano: x.aMano === true, tengo: x.tengo };
  } catch {
    return nueva;
  }
}
