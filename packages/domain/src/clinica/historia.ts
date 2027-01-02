/**
 * La historia es una lista de hechos. **Nada se pisa ni se borra**: si algo estaba mal, se agrega otro hecho que lo corrige
 * y el anterior queda, con quién lo escribió y cuándo.
 *
 * De la lista se arma todo lo demás: lo vigente, un valor en el tiempo, lo que pasaba alrededor y lo que quedó abierto.
 *
 * Ante la duda, algo queda **abierto**: un resultado sin rango, una fecha a medias o dos números del mismo día no cierran nada.
 */
import { COMPARADORES, diasEntre, entreQueDias, esAnteriorSeguro, esFechaCivil, sumarDias, type Comparador } from './comun';
import { ANALISIS, lugarEnElRango, type IdAnalisis, type Lugar, type RangoDelInforme } from './laboratorio';
import { presionQueNoEntra, type Presion } from './presion-y-corazon';
import type { AreaMedica } from './quien-ve';

/** De dónde salió. Lo que contó la persona vale, y se dice que lo contó ella. */
export type OrigenDelHecho = 'papel' | 'laboratorio' | 'consulta' | 'lo-conto' | 'lo-anoto' | 'aparato';
export type ClaseDeHecho = 'consulta' | 'laboratorio' | 'imagen' | 'funcion' | 'cirugia' | 'kinesiologia' | 'anotacion';

export interface ValorMedido {
  readonly valor: number;
  /** «<5» se guarda como 5 y «<»: es un resultado de primera, no un texto suelto. */
  readonly comparador?: Comparador;
  /** El que vino con el resultado. Nunca uno nuestro. */
  readonly rango: RangoDelInforme | null;
  /** Lo que mandó el laboratorio, si vino en otra unidad: el número de arriba es la cuenta. */
  readonly original?: { readonly valor: number; readonly ucum: string; readonly loinc: string };
  /** Solo la creatinina: si el laboratorio dice que es trazable. */
  readonly trazable?: boolean;
}
export type IdDeValor = IdAnalisis | 'peso';
/** Lo que puede pesar una persona: fuera de acá es un error de carga. */
export const PESO_POSIBLE: readonly [number, number] = [0.3, 500];

export interface Pedido {
  /** No se repite en toda la historia. */
  readonly id: string;
  readonly que: string;
  /** Para cuándo. `null`: quien lo pidió no puso fecha. */
  readonly antesDe: string | null;
  /** Si son varios estudios, cada uno: el pedido sigue abierto hasta que estén todos. */
  readonly partes?: readonly string[];
  /** Qué valores se pidió medir, si son de los que BE conoce. */
  readonly mide?: readonly IdDeValor[];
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
  /** La que se tomó en esa consulta. Van los dos números juntos, y el corte no lo trae el papel. */
  readonly presion?: Presion;
  readonly pide?: readonly Pedido[];
  /** Pedidos que este hecho contesta. Si el pedido tiene partes, cuáles. */
  readonly contesta?: readonly { readonly pedido: string; readonly partes?: readonly string[] }[];
  /** Pedidos que ya no hacen falta, y por qué. Es la única forma de cerrar uno sin respuesta. */
  readonly retiraPedido?: readonly { readonly pedido: string; readonly porque: string }[];
  /** Resultados que esta consulta miró, por hecho y valor. */
  readonly reviso?: readonly { readonly hecho: string; readonly valor: IdDeValor }[];
  /**
   * Este hecho reemplaza a otro, y por qué. `retira`: el anterior no era de esta persona o no pasó. Un retiro por error se
   * deshace igual: con otro hecho, entero, que corrige al retiro. `quita`: los valores que estaban y no van más. Si la
   * corrección se olvida de uno no entra: un resultado fuera de rango no desaparece por un descuido.
   */
  readonly corrige?: { readonly hecho: string; readonly porque: string; readonly retira?: boolean; readonly quita?: readonly (IdDeValor | 'presion')[] };
  /** La persona no corrige lo que escribió un profesional: deja lo suyo al lado, y se leen los dos. */
  readonly alLadoDe?: string;
}
export type Historia = readonly Hecho[];

export const esFechaDeHecho = (f: string): boolean => entreQueDias(f) !== null;
/** Nadie vivo nació antes: una fecha anterior es un error de carga. */
const LA_MAS_VIEJA = '1900-01-01';

function congelar<T>(v: T): T {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) {
    Object.freeze(v);
    Object.values(v).forEach(congelar);
  }
  return v;
}

/** Cada hecho con todas sus versiones, de la primera a la última. La última es la que vale. */
function cadenasDe(historia: Historia): readonly (readonly Hecho[])[] {
  const deQuien = new Map<string, Hecho[]>();
  const todas: Hecho[][] = [];
  for (const h of historia) {
    const suya = h.corrige ? deQuien.get(h.corrige.hecho) : undefined;
    if (suya) suya.push(h);
    else todas.push([h]);
    deQuien.set(h.id, suya ?? todas[todas.length - 1]);
  }
  return todas;
}
const laUltima = (cadena: readonly Hecho[]): Hecho => cadena[cadena.length - 1];
const estaRetirada = (cadena: readonly Hecho[]): boolean => laUltima(cadena).corrige?.retira === true;

interface PedidoEnPie {
  readonly pedido: Pedido;
  /** La versión que vale del hecho que lo pidió. */
  readonly hecho: Hecho;
}
/**
 * Los pedidos de la historia. **Corregir un hecho no borra lo que pidió**: se busca en todas sus versiones y vale la última
 * vez que se lo escribió. Solo se van con el hecho entero, si se retiró por no ser de esta persona.
 */
function pedidosDe(historia: Historia): ReadonlyMap<string, PedidoEnPie> {
  const van = new Map<string, PedidoEnPie>();
  for (const cadena of cadenasDe(historia)) if (!estaRetirada(cadena)) for (const v of cadena) for (const pedido of v.pide ?? []) van.set(pedido.id, { pedido, hecho: laUltima(cadena) });
  return van;
}

function valorQueNoEntra(id: string, v: ValorMedido | undefined): string | null {
  const conocido = id === 'peso' ? { nombre: 'Peso', posible: PESO_POSIBLE } : Object.hasOwn(ANALISIS, id) ? ANALISIS[id as IdAnalisis] : null;
  if (!conocido) return `BE no conoce el valor «${id}».`;
  if (!v || !Number.isFinite(v.valor)) return `Falta el número de ${conocido.nombre}.`;
  if (v.comparador !== undefined && !COMPARADORES.includes(v.comparador)) return `El signo de ${conocido.nombre} no se conoce.`;
  // «<0,05» puede quedar por debajo de lo posible: el número es el límite del aparato, no lo que tiene la persona.
  const desde = v.comparador ? 0 : conocido.posible[0];
  return v.valor < desde || v.valor > conocido.posible[1] ? `${conocido.nombre}: ese número no puede ser. Hay que mirar el papel o llamar al laboratorio.` : null;
}

export type AlAgregar = { readonly ok: true; readonly historia: Historia } | { readonly ok: false; readonly motivo: string };
/**
 * La única forma de cambiar una historia: sumarle un hecho. Devuelve otra lista; la de antes queda como estaba.
 * Con `nacimiento`, tampoco entra algo de antes de que la persona naciera.
 */
export function agregarHecho(historia: Historia, hecho: Hecho, nacimiento?: string): AlAgregar {
  const no = (motivo: string): AlAgregar => ({ ok: false, motivo });
  const esDeLaPersona = hecho.autor.area === 'persona';
  if (!hecho.id || historia.some((h) => h.id === hecho.id)) return no('Ya hay un hecho con esa identificación.');
  if (!esFechaDeHecho(hecho.fecha)) return no('La fecha no existe.');
  if (!esFechaCivil(hecho.cargado)) return no('Falta cuándo se cargó.');
  if (hecho.fecha > hecho.cargado) return no('No se carga algo que todavía no pasó.');
  if (esAnteriorSeguro(hecho.fecha, nacimiento && esFechaCivil(nacimiento) ? nacimiento : LA_MAS_VIEJA)) return no('La fecha es de antes de que naciera.');
  if (!hecho.autor.nombre.trim()) return no('Falta quién lo escribe.');
  if (historia.length && hecho.cargado < historia[historia.length - 1].cargado) return no('La carga no puede ser anterior a la última.');
  for (const [k, v] of Object.entries(hecho.valores ?? {})) {
    const mal = valorQueNoEntra(k, v);
    if (mal) return no(mal);
  }
  const malLaPresion = hecho.presion ? presionQueNoEntra(hecho.presion) : null;
  if (malLaPresion) return no(malLaPresion);

  const cadenas = cadenasDe(historia);
  const cadenaDe = (id: string) => cadenas.find((c) => c.some((h) => h.id === id));
  const c = hecho.corrige;
  const suya = c ? cadenaDe(c.hecho) : undefined;
  if (c) {
    if (!suya) return no('Corrige un hecho que no está.');
    const corregido = laUltima(suya);
    if (corregido.id !== c.hecho) return no('Ese hecho ya tiene una corrección: se corrige la última versión.');
    if (!c.porque.trim()) return no('Una corrección dice por qué.');
    if (corregido.corrige?.retira && c.retira) return no('Ese hecho ya se retiró.');
    const laDeAntes = [...suya].reverse().find((h) => !h.corrige?.retira);
    const habia = Object.keys(laDeAntes?.valores ?? {}) as IdDeValor[];
    if (!c.retira && laDeAntes?.presion && !hecho.presion && !c.quita?.includes('presion')) return no('La corrección no dice qué pasa con la presión: va de nuevo, o se dice que se quita.');
    const olvida = c.retira ? undefined : habia.find((v) => !hecho.valores?.[v] && !c.quita?.includes(v));
    if (olvida) return no(`La corrección no dice qué pasa con ${olvida === 'peso' ? 'el peso' : ANALISIS[olvida].nombre}: va de nuevo, o se dice que se quita.`);
    if (esDeLaPersona && suya.some((h) => h.autor.area !== 'persona')) return no('Lo escribió un profesional: no se corrige, se agrega al lado lo que dice la persona.');
  }
  if (hecho.alLadoDe !== undefined && (!cadenaDe(hecho.alLadoDe) || estaRetirada(cadenaDe(hecho.alLadoDe)!))) return no('Va al lado de un hecho que no está.');

  const enPie = pedidosDe(historia);
  const propios = new Set((suya ?? []).flatMap((h) => (h.pide ?? []).map((p) => p.id)));
  const nuevos = new Set<string>();
  for (const p of hecho.pide ?? []) {
    if (!p.id || !p.que.trim()) return no('Falta qué se pide.');
    if (nuevos.has(p.id) || (!propios.has(p.id) && historia.some((h) => h.pide?.some((x) => x.id === p.id)))) return no('Ya hay un pedido con esa identificación.');
    if (p.antesDe !== null && !esFechaCivil(p.antesDe)) return no('La fecha del pedido no existe.');
    if (p.partes && (!p.partes.length || p.partes.some((x) => !x.trim()) || new Set(p.partes).size !== p.partes.length)) return no('Las partes de un pedido tienen nombre y no se repiten.');
    nuevos.add(p.id);
  }
  for (const r of [...(hecho.contesta ?? []), ...(hecho.retiraPedido ?? [])]) {
    const p = enPie.get(r.pedido);
    if (!p) return no('Ese pedido no está.');
    if (esAnteriorSeguro(hecho.fecha, p.hecho.fecha)) return no('No se contesta un pedido antes de que se haga.');
  }
  if (hecho.contesta?.length && (hecho.origen === 'lo-conto' || hecho.origen === 'lo-anoto')) return no('Que lo haya contado no contesta un pedido: falta el papel o quien lo vio.');
  for (const r of hecho.contesta ?? []) {
    const partes = enPie.get(r.pedido)!.pedido.partes;
    if (partes && !r.partes?.length) return no('Ese pedido son varios estudios: hay que decir cuáles contesta.');
    if (r.partes?.some((x) => !partes?.includes(x))) return no('Contesta algo que ese pedido no tiene.');
  }
  if (hecho.retiraPedido?.length && esDeLaPersona) return no('Un pedido lo retira un profesional.');
  if (hecho.retiraPedido?.some((r) => !r.porque.trim())) return no('Un pedido se retira con un motivo.');
  if (hecho.reviso?.length && esDeLaPersona) return no('Un resultado lo revisa un profesional.');
  for (const r of hecho.reviso ?? []) {
    const cadena = cadenaDe(r.hecho);
    const mirado = cadena?.find((h) => h.id === r.hecho);
    if (!cadena || !mirado?.valores?.[r.valor] || estaRetirada(cadena)) return no('Revisa un resultado que no está.');
    if (esAnteriorSeguro(hecho.fecha, mirado.fecha)) return no('No se revisa un resultado antes de que exista.');
  }
  // Copia: quien cargó el hecho puede seguir usando el suyo sin que cambie el de la historia.
  return { ok: true, historia: Object.freeze([...historia, congelar(structuredClone(hecho))]) };
}
/** Arma una historia desde cero. Con un hecho que no entra, no hay historia a medias. */
export function historiaDesde(hechos: readonly Hecho[], nacimiento?: string): AlAgregar {
  let historia: Historia = Object.freeze([]);
  for (const h of [...hechos].sort((a, b) => (a.cargado < b.cargado ? -1 : a.cargado > b.cargado ? 1 : 0))) {
    const r = agregarHecho(historia, h, nacimiento);
    if (!r.ok) return { ok: false, motivo: `${h.id}: ${r.motivo}` };
    historia = r.historia;
  }
  return { ok: true, historia };
}

const antes = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
/** Por fecha. Dos del mismo día van siempre en el mismo orden, sin importar cuál se cargó primero. */
const porFecha = (a: Hecho, b: Hecho): number => antes(a.fecha, b.fecha) || antes(a.id, b.id);
/** Lo que vale hoy: la última versión de cada hecho, sin los retirados, del más viejo al más nuevo. */
export const vigentes = (historia: Historia): Historia =>
  cadenasDe(historia)
    .filter((c) => !estaRetirada(c))
    .map(laUltima)
    .sort(porFecha);

/** Lo único que se dice de un hecho retirado: cuándo y quién. Ni el motivo, que también puede nombrar a otra persona. */
export interface Retirado {
  readonly cuando: string;
  readonly quien: Hecho['autor'];
}
export interface Versiones {
  /** De la primera a la última. Vacía si el hecho se retiró. */
  readonly versiones: Historia;
  readonly retirado: Retirado | null;
}
const loQueSeLee = (cadena: readonly Hecho[]): Versiones => (estaRetirada(cadena) ? { versiones: [], retirado: { cuando: laUltima(cadena).cargado, quien: laUltima(cadena).autor } } : { versiones: cadena, retirado: null });
/** Todas las versiones de un hecho. Sirve cualquiera de sus identificaciones. Si se retiró, no va nada de lo que decía. */
export function versionesDe(historia: Historia, id: string): Versiones | null {
  const cadena = cadenasDe(historia).find((c) => c.some((h) => h.id === id));
  return cadena ? loQueSeLee(cadena) : null;
}
/** Lo que se entrega en una copia: cada hecho con sus versiones y, de los retirados, solo cuándo y quién. */
export const copiaDeLaHistoria = (historia: Historia): readonly Versiones[] => [...cadenasDe(historia)].sort((a, b) => porFecha(laUltima(a), laUltima(b))).map(loQueSeLee);
/** Quién pide ver lo retirado, y para qué. Solo la auditoría de la clínica, con un motivo escrito. */
export interface PermisoDeAuditoria {
  readonly deAuditoria: boolean;
  readonly quien: string;
  readonly motivo: string;
}
/** El contenido entero, también el retirado. Sin permiso de auditoría, con nombre y motivo, no hay nada. */
export function versionesParaAuditoria(historia: Historia, id: string, permiso: PermisoDeAuditoria): Historia | null {
  if (permiso.deAuditoria !== true || !permiso.quien.trim() || !permiso.motivo.trim()) return null;
  return cadenasDe(historia).find((c) => c.some((h) => h.id === id)) ?? null;
}
/** Lo que la persona dejó al lado de un hecho, de cualquiera de sus versiones. */
export function loQueDiceAlLado(historia: Historia, id: string): Historia {
  const suya = cadenasDe(historia).find((c) => c.some((h) => h.id === id));
  return suya ? vigentes(historia).filter((h) => h.alLadoDe !== undefined && suya.some((v) => v.id === h.alLadoDe)) : [];
}

export interface PuntoDeLaSerie extends ValorMedido {
  readonly fecha: string;
  readonly hecho: Hecho;
  readonly lugar: Lugar;
}
const puntosDe = (van: Historia, valor: IdDeValor): readonly PuntoDeLaSerie[] =>
  van.flatMap((hecho) => {
    const v = hecho.valores?.[valor];
    return v ? [{ ...v, fecha: hecho.fecha, hecho, lugar: lugarEnElRango(v, v.rango) }] : [];
  });
/** Un valor en el tiempo, cada punto contra el rango de su propio informe. Sin día exacto no hay punto. */
export const serieDe = (historia: Historia, valor: IdDeValor): readonly PuntoDeLaSerie[] => puntosDe(vigentes(historia), valor).filter((p) => esFechaCivil(p.fecha));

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
  /** Fuera de rango y nadie lo miró. `punto` es el más nuevo. */
  | { readonly clase: 'sin-revisar'; readonly valor: IdDeValor; readonly punto: PuntoDeLaSerie; readonly cuantos: number }
  /** Dos resultados de la misma fecha que no dicen lo mismo: no se sabe cuál vale hasta que alguien los mire. */
  | { readonly clase: 'contradiccion'; readonly valor: IdDeValor; readonly puntos: readonly PuntoDeLaSerie[] }
  /** `faltan`: las partes sin respuesta, si son varios estudios. */
  | { readonly clase: 'pedido'; readonly pedido: Pedido; readonly hecho: Hecho; readonly vencido: boolean; readonly faltan: readonly string[] };

const estaFuera = (p: PuntoDeLaSerie): boolean => p.lugar === 'por-encima' || p.lugar === 'por-debajo';
/**
 * Lo que quedó abierto y se puede saber solo.
 * - Un resultado fuera del rango de su informe. Se cierra si alguien lo revisó, o si hay otro **posterior y adentro** del
 *   rango. Uno sin rango, con el rango al revés o con una fecha que no se sabe si es posterior no cierra nada.
 * - Dos del mismo día que se contradicen: van juntos, para mirar.
 * - Un pedido sin respuesta entera que nadie retiró.
 */
export function loQueQuedoAbierto(historia: Historia, hoy: string): readonly Abierto[] {
  const van = vigentes(historia);
  const mirado = new Set(van.flatMap((h) => (h.reviso ?? []).map((r) => `${r.hecho}·${r.valor}`)));
  const deAnalisis = (Object.keys(ANALISIS) as IdAnalisis[]).flatMap((valor): readonly Abierto[] => {
    // Acá entran también los de fecha a medias: no van a un gráfico, pero que no se sepa el día no los cierra.
    const todos = puntosDe(van, valor);
    // Corregir un resultado no borra que alguien lo había mirado, pero el número nuevo todavía no lo vio nadie.
    const abiertos = todos.filter((p) => estaFuera(p) && !mirado.has(`${p.hecho.id}·${valor}`) && !todos.some((q) => q.lugar === 'dentro' && esAnteriorSeguro(p.fecha, q.fecha)));
    const contra = (p: PuntoDeLaSerie) => todos.filter((q) => q.fecha === p.fecha && q.lugar !== p.lugar && (estaFuera(q) || q.lugar === 'dentro'));
    const enContradiccion = new Map(abiertos.filter((p) => contra(p).length).map((p) => [p.fecha, todos.filter((q) => q.fecha === p.fecha)]));
    const solos = abiertos.filter((p) => !enContradiccion.has(p.fecha));
    const ultimo = [...solos].sort((a, b) => antes(entreQueDias(a.fecha)![1], entreQueDias(b.fecha)![1])).at(-1);
    return [...(ultimo ? [{ clase: 'sin-revisar' as const, valor, punto: ultimo, cuantos: solos.length }] : []), ...[...enContradiccion.values()].map((puntos) => ({ clase: 'contradiccion' as const, valor, puntos }))];
  });

  const respondido = new Map<string, Set<string>>();
  for (const r of van.flatMap((h) => h.contesta ?? [])) respondido.set(r.pedido, new Set([...(respondido.get(r.pedido) ?? []), ...(r.partes ?? [''])]));
  const retirados = new Set(van.flatMap((h) => (h.retiraPedido ?? []).map((r) => r.pedido)));
  const pedidos = [...pedidosDe(historia).values()].flatMap(({ pedido, hecho }): readonly Abierto[] => {
    const hay = respondido.get(pedido.id);
    const faltan = (pedido.partes ?? []).filter((p) => !hay?.has(p));
    if (retirados.has(pedido.id) || (pedido.partes ? !faltan.length : hay)) return [];
    return [{ clase: 'pedido', pedido, hecho, vencido: pedido.antesDe !== null && hoy > pedido.antesDe, faltan }];
  });
  return [...deAnalisis, ...pedidos];
}

/** Una fecha a tantas semanas de otra: «repetir en 8 semanas». */
export const enSemanas = (desde: string, semanas: number): string | null => sumarDias(desde, semanas * 7);
