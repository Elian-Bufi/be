/**
 * La historia es una lista de hechos. **Nada se pisa ni se borra**: si algo estaba mal, se agrega otro hecho que lo corrige
 * y el anterior queda, con quién lo escribió y cuándo.
 *
 * De la lista se arma todo lo demás: lo vigente, un valor en el tiempo, lo que pasaba alrededor y lo que quedó abierto.
 */
import { diasEntre, esFechaCivil, sumarDias } from './comun';
import { ANALISIS, lugarEnElRango, type IdAnalisis, type Lugar, type RangoDelInforme } from './laboratorio';
import type { AreaMedica } from './quien-ve';

/** De dónde salió. Lo que contó la persona vale, y se dice que lo contó ella. */
export type OrigenDelHecho = 'papel' | 'laboratorio' | 'consulta' | 'lo-conto' | 'lo-anoto' | 'aparato';
export type ClaseDeHecho = 'consulta' | 'laboratorio' | 'imagen' | 'funcion' | 'cirugia' | 'kinesiologia' | 'anotacion';

export interface ValorMedido {
  readonly valor: number;
  /** El que vino con el resultado. Nunca uno nuestro. */
  readonly rango: RangoDelInforme | null;
  /** Solo la creatinina: si el laboratorio dice que es trazable. */
  readonly trazable?: boolean;
}
export type IdDeValor = IdAnalisis | 'peso';

export interface Pedido {
  readonly id: string;
  readonly que: string;
  /** Para cuándo. `null`: quien lo pidió no puso fecha. */
  readonly antesDe: string | null;
}
export interface Hecho {
  readonly id: string;
  /** Cuándo pasó: un día, un mes o un año, según lo que se sepa. Nunca se completa lo que falta. */
  readonly fecha: string;
  /** Cuándo entró en BE. */
  readonly cargado: string;
  readonly autor: { readonly nombre: string; readonly area: AreaMedica | 'persona' };
  readonly origen: OrigenDelHecho;
  readonly clase: ClaseDeHecho;
  readonly titulo: string;
  readonly texto?: string;
  readonly valores?: Partial<Record<IdDeValor, ValorMedido>>;
  readonly pide?: readonly Pedido[];
  /** Pedidos que este hecho contesta. */
  readonly contesta?: readonly string[];
  /** Resultados que esta consulta miró, por hecho y valor. */
  readonly reviso?: readonly { readonly hecho: string; readonly valor: IdDeValor }[];
  /** Este hecho reemplaza a otro, y por qué. `retira`: el anterior no era de esta persona o no pasó. */
  readonly corrige?: { readonly hecho: string; readonly porque: string; readonly retira?: boolean };
}
export type Historia = readonly Hecho[];

export const esFechaDeHecho = (f: string): boolean => /^\d{4}$/.test(f) || (/^\d{4}-\d{2}$/.test(f) && esFechaCivil(`${f}-01`)) || esFechaCivil(f);

function congelar<T>(v: T): T {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) {
    Object.freeze(v);
    Object.values(v).forEach(congelar);
  }
  return v;
}

export type AlAgregar = { readonly ok: true; readonly historia: Historia } | { readonly ok: false; readonly motivo: string };
/** La única forma de cambiar una historia: sumarle un hecho. Devuelve otra lista; la de antes queda como estaba. */
export function agregarHecho(historia: Historia, hecho: Hecho): AlAgregar {
  const no = (motivo: string): AlAgregar => ({ ok: false, motivo });
  if (!hecho.id || historia.some((h) => h.id === hecho.id)) return no('Ya hay un hecho con esa identificación.');
  if (!esFechaDeHecho(hecho.fecha)) return no('La fecha no existe.');
  if (!esFechaCivil(hecho.cargado)) return no('Falta cuándo se cargó.');
  if (hecho.fecha > hecho.cargado) return no('No se carga algo que todavía no pasó.');
  if (!hecho.autor.nombre.trim()) return no('Falta quién lo escribe.');
  if (historia.length && hecho.cargado < historia[historia.length - 1].cargado) return no('La carga no puede ser anterior a la última.');
  for (const [k, v] of Object.entries(hecho.valores ?? {})) if (!v || !Number.isFinite(v.valor)) return no(`Falta el número de ${k}.`);
  const c = hecho.corrige;
  if (c) {
    if (!historia.some((h) => h.id === c.hecho)) return no('Corrige un hecho que no está.');
    if (historia.some((h) => h.corrige?.hecho === c.hecho)) return no('Ese hecho ya tiene una corrección: se corrige la última versión.');
    if (historia.some((h) => h.id === c.hecho && h.corrige?.retira)) return no('Ese hecho se retiró.');
    if (!c.porque.trim()) return no('Una corrección dice por qué.');
  }
  // Copia: quien cargó el hecho puede seguir usando el suyo sin que cambie el de la historia.
  return { ok: true, historia: Object.freeze([...historia, congelar(structuredClone(hecho))]) };
}
/** Arma una historia desde cero. Con un hecho que no entra, no hay historia a medias. */
export function historiaDesde(hechos: readonly Hecho[]): AlAgregar {
  let historia: Historia = Object.freeze([]);
  for (const h of [...hechos].sort((a, b) => (a.cargado < b.cargado ? -1 : a.cargado > b.cargado ? 1 : 0))) {
    const r = agregarHecho(historia, h);
    if (!r.ok) return { ok: false, motivo: `${h.id}: ${r.motivo}` };
    historia = r.historia;
  }
  return { ok: true, historia };
}

const porFecha = (a: Hecho, b: Hecho): number => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0);
/** Lo que vale hoy: la última versión de cada hecho, sin los retirados, del más viejo al más nuevo. */
export function vigentes(historia: Historia): Historia {
  const corregidos = new Set(historia.map((h) => h.corrige?.hecho).filter(Boolean));
  return historia.filter((h) => !corregidos.has(h.id) && !h.corrige?.retira).sort(porFecha);
}
/** Todas las versiones de un hecho, de la primera a la última. Sirve cualquiera de las identificaciones. */
export function versionesDe(historia: Historia, id: string): Historia {
  let primero = historia.find((h) => h.id === id);
  if (!primero) return [];
  for (let antes = primero; antes.corrige; ) {
    const a = historia.find((h) => h.id === antes.corrige!.hecho);
    if (!a) break;
    primero = antes = a;
  }
  const van = [primero];
  for (let sigue = historia.find((h) => h.corrige?.hecho === primero!.id); sigue; ) {
    van.push(sigue);
    const ultimo = sigue.id;
    sigue = historia.find((h) => h.corrige?.hecho === ultimo);
  }
  return van;
}

export interface PuntoDeLaSerie extends ValorMedido {
  readonly fecha: string;
  readonly hecho: Hecho;
  readonly lugar: Lugar;
}
/** Un valor en el tiempo, cada punto contra el rango de su propio informe. Sin día exacto no hay punto. */
export function serieDe(historia: Historia, valor: IdDeValor): readonly PuntoDeLaSerie[] {
  return vigentes(historia).flatMap((hecho) => {
    const v = hecho.valores?.[valor];
    return v && esFechaCivil(hecho.fecha) ? [{ ...v, fecha: hecho.fecha, hecho, lugar: lugarEnElRango(v.valor, v.rango) }] : [];
  });
}

export const COINCIDE_NO_ES_CAUSA = 'Pasaba en esos días. Que coincida no quiere decir que una cosa venga de la otra.';
/** Lo que pasaba alrededor de una fecha, sin el hecho mismo. Lo cercano primero. */
export function alrededorDe(historia: Historia, hecho: Hecho, dias: number): Historia {
  if (!esFechaCivil(hecho.fecha)) return [];
  const lejos = (h: Hecho) => Math.abs(diasEntre(hecho.fecha, h.fecha) ?? Infinity);
  return vigentes(historia)
    .filter((h) => h.id !== hecho.id && lejos(h) <= dias)
    .sort((a, b) => lejos(a) - lejos(b) || porFecha(a, b));
}

export type Abierto =
  | { readonly clase: 'sin-revisar'; readonly valor: IdDeValor; readonly punto: PuntoDeLaSerie; readonly cuantos: number }
  | { readonly clase: 'pedido'; readonly pedido: Pedido; readonly hecho: Hecho; readonly vencido: boolean };
/**
 * Lo que quedó abierto y se puede saber solo: un resultado fuera del rango de su informe que ninguna consulta miró, si
 * después no hubo otro adentro; y un pedido que no tiene respuesta.
 */
export function loQueQuedoAbierto(historia: Historia, hoy: string): readonly Abierto[] {
  const van = vigentes(historia);
  const mirado = new Set(van.flatMap((h) => (h.reviso ?? []).map((r) => `${r.hecho}·${r.valor}`)));
  const sinRevisar = (Object.keys(ANALISIS) as IdAnalisis[]).flatMap((valor): Abierto[] => {
    const fuera: PuntoDeLaSerie[] = [];
    for (const p of [...serieDe(historia, valor)].reverse()) {
      if (p.lugar !== 'por-encima' && p.lugar !== 'por-debajo') break;
      // Corregir un resultado no borra que alguien lo había mirado, pero el número nuevo todavía no lo vio nadie.
      if (mirado.has(`${p.hecho.id}·${valor}`)) break;
      fuera.push(p);
    }
    return fuera.length ? [{ clase: 'sin-revisar', valor, punto: fuera[0], cuantos: fuera.length }] : [];
  });
  const contestados = new Set(van.flatMap((h) => h.contesta ?? []));
  const pedidos = van.flatMap((hecho) => (hecho.pide ?? []).filter((p) => !contestados.has(p.id)).map((pedido): Abierto => ({ clase: 'pedido', pedido, hecho, vencido: pedido.antesDe !== null && hoy > pedido.antesDe })));
  return [...sinRevisar, ...pedidos];
}

/** Una fecha a tantas semanas de otra: «repetir en 8 semanas». */
export const enSemanas = (desde: string, semanas: number): string | null => sumarDias(desde, semanas * 7);
