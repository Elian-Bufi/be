/**
 * Lo que se ve grande en una serie, y qué pasa al tocar − y +. La regla de la versión nueva es una: **lo que se ve grande es
 * lo que queda registrado**. De dónde sale cada número:
 *
 * - **La carga:** lo escrito; si no, lo que la persona viene usando hoy en este ejercicio, cuando lo cambió y a las dos series
 *   les tocaba lo mismo (el plan decía 70 y se hizo con 65: la próxima ofrece 65); si no, la del plan; y si el plan no la
 *   dice, la de la vez pasada en esa misma serie. Lo que no sale del plan se escribe en la fila al registrar, porque la
 *   persona lo vio y lo aceptó: queda como dicho por ella, nunca como del plan.
 * - **Las repeticiones:** lo escrito o las del plan. Un rango se muestra como rango («6 a 8») y **nunca se convierte solo en un
 *   número** (DL-231): el primer + da el mayor, el primer − el menor, y registrar sin tocar pregunta cuántas fueron.
 * - **El RIR** no se propone nunca: el que pide el plan se ve punteado, y lo que elige la persona se ve lleno.
 *
 * Lo que no hay es «—», nunca cero. Es lógica pura (`serie.test.ts`): lo que se guarda lo decide, como siempre,
 * `../../series-de-la-sesion.ts`.
 */
import { leerNumero, numero, registroVigente, seMuestraElEsfuerzoDeLaSerie, tipoDeSerie, vecesPasadas, type EjecucionDeEntrenamiento, type ObjetivoDeSerie, type PrescripcionConObjetivos, type SerieEjecutadaApi, type TipoDeSerie, soloRepeticiones, tiempoDeLaSerie } from '@be/domain';
import { esfuerzoParaMostrar, OPCIONES_DEL_RPE, rotuloDelEsfuerzo, type NotacionDelEsfuerzo } from '../../esfuerzo-en-la-app';
import type { EjercicioEnLaRutina } from '../../rutina-en-la-sesion';
import { FILA_VACIA, segundosQuePideElPlan, sinNumerosEnElPlan, valoresDelPlan, type FilaDeLaTabla, type FilaEscrita, type Unidad } from '../../series-de-la-sesion';

export interface Carga {
  readonly value: number;
  readonly unit: Unidad;
}

const mismaCarga = (a: Carga | null, b: Carga | null): boolean => (a === null || b === null ? a === b : a.value === b.value && a.unit === b.unit);

// ─── La vez pasada, serie por serie ─────────────────────────────────────────────────────────────

export interface SerieDeAntes {
  readonly tipo: TipoDeSerie;
  /** Qué número de su tipo fue: la segunda efectiva, el primer calentamiento. */
  readonly orden: number;
  readonly carga: Carga | null;
  readonly repeticiones: number | null;
  readonly segundos: number | null;
}

/** Las series de la última vez que se hizo ese otro ejercicio, estuviera en el plan o en lugar de otro. */
function seriesDelSustituto(historia: readonly EjecucionDeEntrenamiento[], versionId: string, fechaDeLaSesion: string): readonly SerieEjecutadaApi[] {
  let ultima: { readonly fecha: string; readonly series: readonly SerieEjecutadaApi[] } | null = null;
  for (const x of historia) {
    if (x.date > fechaDeLaSesion || (ultima && x.date <= ultima.fecha)) continue;
    const series = registroVigente(x).exercises.find((e) => e.performedExerciseVersionId === versionId)?.sets ?? [];
    if (series.length > 0) ultima = { fecha: x.date, series };
  }
  return ultima?.series ?? [];
}

/**
 * Las series de la última vez que se hizo este ejercicio, o una lista vacía: sin historia leída, o si aquella vez fue con
 * otro ejercicio o resumida (no se compara con lo que no es lo mismo). Sustituido hoy (`sustituto`: la versión del que se
 * hace), las de ese otro: nunca las del planificado.
 */
export function seriesDeLaVezPasada(historia: readonly EjecucionDeEntrenamiento[] | null, exerciseId: string, fechaDeLaSesion: string, sustituto: string | null): readonly SerieDeAntes[] {
  if (!historia) return [];
  let series: readonly SerieEjecutadaApi[] = [];
  if (sustituto) series = seriesDelSustituto(historia, sustituto, fechaDeLaSesion);
  else {
    const vez = vecesPasadas(historia, exerciseId, { cuantas: 1, hasta: fechaDeLaSesion })[0];
    if (!vez || !vez.comparable) return [];
    const ejecucion = historia.find((x) => x.executionId === vez.executionId);
    series = ejecucion ? (registroVigente(ejecucion).exercises.find((e) => e.prescriptionId === vez.prescriptionId)?.sets ?? []) : [];
  }
  const cuantas: Record<TipoDeSerie, number> = { WORKING: 0, WARM_UP: 0 };
  return [...series]
    .sort((a, b) => a.setIndex - b.setIndex)
    .map((s) => {
      const tipo = tipoDeSerie(s);
      cuantas[tipo] += 1;
      return { tipo, orden: cuantas[tipo], carga: s.load ? { value: s.load.value, unit: s.load.unit } : null, repeticiones: s.completedRepetitions, segundos: s.durationSeconds ?? null };
    });
}

/** Qué número de su tipo es una fila: las efectivas y las de calentamiento se cuentan por separado. */
export const ordenDeLaFila = (filas: readonly FilaDeLaTabla[], setIndex: number): number => {
  const fila = filas.find((f) => f.setIndex === setIndex);
  return fila ? filas.filter((f) => f.tipo === fila.tipo && f.setIndex <= setIndex).length : 0;
};

const laMismaDeAntes = (antes: readonly SerieDeAntes[], filas: readonly FilaDeLaTabla[], fila: FilaDeLaTabla): SerieDeAntes | null =>
  antes.find((s) => s.tipo === fila.tipo && s.orden === ordenDeLaFila(filas, fila.setIndex)) ?? null;

// ─── La carga ───────────────────────────────────────────────────────────────────────────────────

/** De dónde sale el número que se ve. `sesion`: lo que viene usando hoy. */
export type DeDonde = 'escrito' | 'plan' | 'sesion' | 'vez-pasada' | 'nada';

export interface CargaALaVista {
  /** Lo que se ve: «67,5», o «—». */
  readonly texto: string;
  readonly valor: number | null;
  readonly unidad: Unidad;
  readonly deDonde: DeDonde;
  /** La línea chica de abajo: contra qué se lee ese número. `null`, nada que decir. */
  readonly nota: string | null;
}

export const SIN_DATO = '—';

/** Una carga en la unidad de la columna, sin inventar: con otra unidad, se convierte solo para partir de ahí al tocar. */
const LIBRAS_POR_KILO = 2.2046226218;
const enLaUnidad = (c: Carga, unidad: Unidad): number => (c.unit === unidad ? c.value : unidad === 'lb' ? c.value * LIBRAS_POR_KILO : c.value / LIBRAS_POR_KILO);

const conSuUnidad = (c: Carga, unidad: Unidad): string => (c.unit === unidad ? numero(c.value) : `${numero(c.value)} ${c.unit}`);

export function cargaALaVista({ fila, filas, escrita, antes, unidad }: { readonly fila: FilaDeLaTabla; readonly filas: readonly FilaDeLaTabla[]; readonly escrita: FilaEscrita; readonly antes: readonly SerieDeAntes[]; readonly unidad: Unidad }): CargaALaVista {
  const delPlan = (f: FilaDeLaTabla): Carga | null => valoresDelPlan(f.objetivo).carga ?? null;
  const deAntes = (f: FilaDeLaTabla): Carga | null => laMismaDeAntes(antes, filas, f)?.carga ?? null;
  const plan = delPlan(fila);
  const vezPasada = deAntes(fila);
  const enElPlan = plan ? `en el plan, ${conSuUnidad(plan, unidad)}` : null;
  const laVezPasada = vezPasada ? `la vez pasada, ${conSuUnidad(vezPasada, unidad)}` : null;

  const texto = escrita.carga.trim();
  if (texto !== '') {
    const valor = leerNumero(texto);
    const comoElPlan = plan !== null && valor !== null && mismaCarga(plan, { value: valor, unit: unidad });
    return { texto, valor, unidad, deDonde: 'escrito', nota: comoElPlan ? (laVezPasada ?? 'como el plan') : (enElPlan ?? laVezPasada) };
  }

  // Lo que viene usando hoy: la última serie registrada antes que esta, del mismo tipo, si cambió lo que se le ofrecía y a
  // esta le tocaba lo mismo. En una pirámide (60, 70, 80) cada serie tiene lo suyo: no se arrastra nada.
  const base = plan ?? (vezPasada?.unit === unidad ? vezPasada : null);
  const previas = filas.filter((f) => f.tipo === fila.tipo && f.setIndex < fila.setIndex && f.registrada !== null);
  const previa = previas[previas.length - 1];
  const usada = previa?.registrada?.load ?? null;
  if (previa && usada && usada.unit === unidad) {
    const antesDeLaPrevia = deAntes(previa);
    const baseDeLaPrevia = delPlan(previa) ?? (antesDeLaPrevia?.unit === unidad ? antesDeLaPrevia : null);
    const laCambio = !mismaCarga(baseDeLaPrevia, usada);
    if (laCambio && (base === null || mismaCarga(base, baseDeLaPrevia))) {
      return { texto: numero(usada.value), valor: usada.value, unidad, deDonde: 'sesion', nota: enElPlan ?? (vezPasada && !mismaCarga(vezPasada, usada) ? laVezPasada : 'igual que la anterior') };
    }
  }
  if (plan) return { texto: numero(plan.value), valor: plan.value, unidad: plan.unit, deDonde: 'plan', nota: laVezPasada ?? 'como el plan' };
  if (vezPasada && vezPasada.unit === unidad) return { texto: numero(vezPasada.value), valor: vezPasada.value, unidad, deDonde: 'vez-pasada', nota: 'como la vez pasada' };
  return { texto: SIN_DATO, valor: null, unidad, deDonde: 'nada', nota: laVezPasada ?? 'sin carga indicada' };
}

/**
 * Lo que hay que escribir en la fila antes de registrarla, o `null`: solo si la carga que se ve no está escrita ni es la del
 * plan. Las repeticiones y el RIR que faltan los completa la regla de siempre.
 */
export const cargaPorEscribir = (c: CargaALaVista): string | null => ((c.deDonde === 'sesion' || c.deDonde === 'vez-pasada') && c.valor !== null ? numero(c.valor) : null);

// ─── Las repeticiones ───────────────────────────────────────────────────────────────────────────

export interface RepeticionesALaVista {
  /** «8», «6 a 8» si el plan da un rango y todavía no se eligió, o «—». */
  readonly texto: string;
  readonly valor: number | null;
  readonly rango: { readonly min: number; readonly max: number } | null;
  readonly nota: string | null;
}

const rangoDe = (objetivo: ObjetivoDeSerie | null): { readonly min: number; readonly max: number } | null => {
  const r = objetivo?.repetitions;
  return r && 'min' in r ? { min: r.min, max: r.max } : null;
};

export function repeticionesALaVista({ fila, filas, escrita, antes }: { readonly fila: FilaDeLaTabla; readonly filas: readonly FilaDeLaTabla[]; readonly escrita: FilaEscrita; readonly antes: readonly SerieDeAntes[] }): RepeticionesALaVista {
  const plan = valoresDelPlan(fila.objetivo).repeticiones;
  const rango = rangoDe(fila.objetivo);
  const vezPasada = laMismaDeAntes(antes, filas, fila)?.repeticiones ?? null;
  const laVezPasada = vezPasada === null ? null : `la vez pasada, ${numero(vezPasada, 0)}`;
  const texto = escrita.repeticiones.trim();
  if (texto !== '') {
    const valor = leerNumero(texto);
    const nota = rango ? `en el plan, ${numero(rango.min, 0)} a ${numero(rango.max, 0)}` : plan !== null ? (valor === plan ? (laVezPasada ?? 'como el plan') : `en el plan, ${numero(plan, 0)}`) : laVezPasada;
    return { texto, valor, rango: null, nota };
  }
  if (rango) return { texto: `${numero(rango.min, 0)} a ${numero(rango.max, 0)}`, valor: null, rango, nota: laVezPasada ?? 'como el plan' };
  if (plan !== null) return { texto: numero(plan, 0), valor: plan, rango: null, nota: laVezPasada ?? 'como el plan' };
  return { texto: SIN_DATO, valor: null, rango: null, nota: laVezPasada ?? 'sin repeticiones indicadas' };
}

// ─── Los pasos de − y + ─────────────────────────────────────────────────────────────────────────

/** Con qué se hace, para saber de a cuánto se sube: una mancuerna no salta de a 2,5 en los pesos chicos. */
export type ConQue = 'mancuerna' | 'maquina' | 'barra' | 'otro';

export function conQueSeHace(p: Pick<PrescripcionConObjetivos, 'exerciseName' | 'loadBasis'>): ConQue {
  const nombre = p.exerciseName.toLowerCase();
  if (/mancuerna|pesa rusa|kettlebell/.test(nombre)) return 'mancuerna';
  if (/m[áa]quina|polea|prensa|cable|smith|jal[óo]n/.test(nombre)) return 'maquina';
  if (/barra/.test(nombre)) return 'barra';
  return p.loadBasis === 'SINGLE_IMPLEMENT' || p.loadBasis === 'PER_IMPLEMENT' ? 'mancuerna' : 'otro';
}

/** De a cuánto se mueve la carga desde un peso. En libras, los discos y las mancuernas van de a 5 (2,5 en lo más liviano). */
export function pasoDeLaCarga(desde: number, unidad: Unidad, conQue: ConQue): number {
  if (unidad === 'lb') return desde < 20 ? 2.5 : 5;
  if (conQue === 'mancuerna') return desde < 10 ? 1 : 2.5;
  if (conQue === 'maquina') return desde < 40 ? 2.5 : 5;
  // Los discos más chicos son de 1,25: una barra sube de a 2,5, pese lo que pese.
  if (conQue === 'barra') return 2.5;
  return desde < 40 ? 1 : 2.5;
}

/** La barra sola: por ahí empieza el primer + en un ejercicio con barra que no tiene de dónde partir. */
const LA_BARRA: Readonly<Record<Unidad, number>> = { kg: 20, lb: 45 };

/** La carga que queda escrita al tocar − o +, o `null` si no cambia nada. */
export function moverLaCarga(c: CargaALaVista, hacia: -1 | 1, unidad: Unidad, conQue: ConQue): string | null {
  if (c.valor === null) {
    if (hacia < 0 || (c.texto !== SIN_DATO && c.texto !== '')) return null;
    return numero(conQue === 'barra' ? LA_BARRA[unidad] : pasoDeLaCarga(0, unidad, conQue));
  }
  const convertida = c.unidad !== unidad;
  const desde = enLaUnidad({ value: c.valor, unit: c.unidad }, unidad);
  // Al bajar manda el paso del peso de abajo: de 10 con mancuernas se baja a 9, no a 7,5.
  const paso = pasoDeLaCarga(hacia < 0 ? desde - 0.001 : desde, unidad, conQue);
  // Una carga del plan en la otra unidad cae en el escalón de al lado: 70 kg son 154,3 lb y el + da 155.
  const siguiente = convertida ? (hacia > 0 ? Math.floor(desde / paso) + 1 : Math.ceil(desde / paso) - 1) * paso : desde + hacia * paso;
  const valor = Math.max(0, Math.round(siguiente * 100) / 100);
  return valor === c.valor && !convertida ? null : numero(valor);
}

/** Las repeticiones que quedan escritas al tocar − o +, o `null`. Con un rango sin elegir: el mayor con +, el menor con −. */
export function moverLasRepeticiones(r: RepeticionesALaVista, hacia: -1 | 1, desdeDonde: number | null): string | null {
  if (r.valor !== null) {
    const valor = Math.max(0, Math.min(1000, Math.round(r.valor) + hacia));
    return valor === r.valor ? null : String(valor);
  }
  if (r.rango) return String(hacia > 0 ? r.rango.max : r.rango.min);
  if (r.texto !== SIN_DATO) return null;
  // Sin nada indicado, el primer toque trae lo último que se hizo; y si tampoco hay, se cuenta desde uno.
  return hacia < 0 && desdeDonde === null ? null : String(desdeDonde ?? 1);
}

/** Desde dónde contar sin repeticiones indicadas: las de la serie anterior de hoy, o las de la vez pasada. */
export function repeticionesDeReferencia({ fila, filas, antes }: { readonly fila: FilaDeLaTabla; readonly filas: readonly FilaDeLaTabla[]; readonly antes: readonly SerieDeAntes[] }): number | null {
  const previas = filas.filter((f) => f.tipo === fila.tipo && f.setIndex < fila.setIndex && f.registrada !== null);
  return previas[previas.length - 1]?.registrada?.completedRepetitions ?? laMismaDeAntes(antes, filas, fila)?.repeticiones ?? null;
}

// ─── El esfuerzo ────────────────────────────────────────────────────────────────────────────────

export interface OpcionDelEsfuerzo {
  /** Lo que se escribe en la fila: «2», o «8,5» en RPE. */
  readonly valor: string;
  /** Lo que se ve en el botón. */
  readonly texto: string;
  readonly elegida: boolean;
  /** La que pide el plan. */
  readonly pedida: boolean;
}

export interface FilaDelEsfuerzo {
  readonly rotulo: string;
  readonly opciones: readonly OpcionDelEsfuerzo[];
  /** El último botón, que abre la hoja con todos los valores: «4+» o, elegido uno de esos, su número. */
  readonly mas: { readonly texto: string; readonly elegida: boolean; readonly pedida: boolean };
}

const HASTA_CUANTO_RIR = 10;

/** El RIR que se ve de una fila sin registrar: solo el escrito. El del plan se marca, no se elige solo. */
export function filaDelEsfuerzo(fila: FilaDeLaTabla, escrita: FilaEscrita, notacion: NotacionDelEsfuerzo, loPide: boolean): FilaDelEsfuerzo | null {
  if (!seMuestraElEsfuerzoDeLaSerie(loPide, fila.tipo)) return null;
  const pedido = esfuerzoParaMostrar(fila.objetivo?.rir ?? null, notacion);
  const elegido = escrita.rir.trim();
  const aLaVista = notacion === 'RIR' ? ['0', '1', '2', '3'] : ['10', '9', '8', '7'];
  const opciones = aLaVista.map((v) => ({ valor: v, texto: v, elegida: elegido === v, pedida: pedido === v }));
  const enOtro = (v: string | null): boolean => v !== null && v !== '' && !aLaVista.includes(v);
  return {
    rotulo: rotuloDelEsfuerzo(notacion),
    opciones,
    mas: { texto: enOtro(elegido) ? (elegido.startsWith('6 o') ? '≤ 6' : elegido) : notacion === 'RIR' ? '4+' : 'Otro', elegida: enOtro(elegido), pedida: enOtro(pedido) },
  };
}

/** Todos los valores, para la hoja: RIR de 0 a 10, o las opciones del RPE con sus medios puntos. */
export function opcionesDelEsfuerzo(fila: FilaDeLaTabla, escrita: FilaEscrita, notacion: NotacionDelEsfuerzo): readonly OpcionDelEsfuerzo[] {
  const pedido = esfuerzoParaMostrar(fila.objetivo?.rir ?? null, notacion);
  const elegido = escrita.rir.trim();
  const valores = notacion === 'RIR' ? Array.from({ length: HASTA_CUANTO_RIR + 1 }, (_, i) => String(i)) : OPCIONES_DEL_RPE.map((o) => o.texto);
  return valores.map((v) => ({ valor: v, texto: v, elegida: elegido === v, pedida: pedido === v }));
}

// ─── Cómo se nombra una serie ───────────────────────────────────────────────────────────────────

const repeticionesDelPlan = (objetivo: ObjetivoDeSerie | null): string | null => {
  const segundos = segundosQuePideElPlan(objetivo);
  if (segundos !== null) return tiempoDeLaSerie(segundos);
  const r = soloRepeticiones(objetivo?.repetitions);
  if (!r) return null;
  return 'value' in r ? `${numero(r.value, 0)} reps` : `${numero(r.min, 0)} a ${numero(r.max, 0)} reps`;
};

/** «Serie 3 de 4», «Calentamiento 1 de 2» o «Serie 5, sin planificar». */
export function nombreDeLaSerie(filas: readonly FilaDeLaTabla[], fila: FilaDeLaTabla): string {
  const orden = ordenDeLaFila(filas, fila.setIndex);
  const delPlan = filas.filter((f) => f.tipo === fila.tipo && f.planificada).length;
  if (fila.tipo === 'WARM_UP') return delPlan > 1 ? `Calentamiento ${numero(orden, 0)} de ${numero(delPlan, 0)}` : 'Calentamiento';
  return fila.planificada ? `Serie ${numero(orden, 0)} de ${numero(delPlan, 0)}` : `Serie ${numero(orden, 0)}, sin planificar`;
}

/** Lo que pide el plan para esa serie: «4 a 6 reps · RIR 2», o `null` si no dice nada. */
export function loQuePideElPlan(fila: FilaDeLaTabla, notacion: NotacionDelEsfuerzo, conEsfuerzo: boolean): string | null {
  const esfuerzo = conEsfuerzo && fila.tipo !== 'WARM_UP' ? esfuerzoParaMostrar(fila.objetivo?.rir ?? null, notacion) : null;
  const partes = [repeticionesDelPlan(fila.objetivo), esfuerzo === null ? null : `${rotuloDelEsfuerzo(notacion)} ${esfuerzo}`].filter((x): x is string => x !== null);
  return partes.length === 0 ? null : partes.join(' · ');
}

/** «Serie 3 hecha», «Calentamiento hecho»: lo que dice el botón principal. */
export function textoDeHecha(filas: readonly FilaDeLaTabla[], fila: FilaDeLaTabla): string {
  return fila.tipo === 'WARM_UP' ? 'Calentamiento hecho' : `Serie ${numero(ordenDeLaFila(filas, fila.setIndex), 0)} hecha`;
}

/** Lo registrado en una serie, corto: «67,5 kg × 8», «8 reps», «1:30» o «sin dato». */
export function loRegistrado(fila: FilaDeLaTabla, textoDelTiempo: (s: number) => string): string {
  const s = fila.registrada;
  if (!s) return SIN_DATO;
  const carga = s.load ? `${numero(s.load.value)} ${s.load.unit}` : null;
  const reps = s.completedRepetitions;
  if (carga && reps !== null) return `${carga} × ${numero(reps, 0)}`;
  if (carga) return s.durationSeconds && segundosQuePideElPlan(fila.objetivo) !== null ? `${textoDelTiempo(s.durationSeconds)} · ${carga}` : carga;
  if (reps !== null) return `${numero(reps, 0)} ${reps === 1 ? 'rep' : 'reps'}`;
  return s.durationSeconds ? textoDelTiempo(s.durationSeconds) : 'sin dato';
}

/** Lo que viene en una serie sin registrar, corto: «67,5 kg × 6 a 8». `null` si no hay nada para decir. */
export function loQueViene(c: CargaALaVista, r: RepeticionesALaVista): string | null {
  const carga = c.valor === null ? null : `${c.texto} ${c.unidad}`;
  const reps = r.texto === SIN_DATO ? null : r.texto;
  if (carga && reps) return `${carga} × ${reps}`;
  return carga ?? (reps ? `${reps} reps` : null);
}

/**
 * Una serie que se hace por tiempo (una plancha): el plan pide unos segundos (DL-263), o no trae repeticiones ni carga. Ahí manda
 * el reloj, y si la persona prefiere contar repeticiones, lo cambia.
 */
export const vaPorTiempo = (fila: FilaDeLaTabla): boolean => fila.planificada && (segundosQuePideElPlan(fila.objetivo) !== null || sinNumerosEnElPlan(fila.objetivo));

/** Lo que viene en una serie por tiempo: «40 s», o «40 s · 20 kg» si además lleva carga. `null` si el plan no dice cuánto. */
export function elTiempoQueViene(fila: FilaDeLaTabla, c: Pick<CargaALaVista, 'valor' | 'texto' | 'unidad'> | null): string | null {
  const segundos = segundosQuePideElPlan(fila.objetivo);
  if (segundos === null) return null;
  return c === null || c.valor === null ? tiempoDeLaSerie(segundos) : `${tiempoDeLaSerie(segundos)} · ${c.texto} ${c.unidad}`;
}

export const filaEscritaDe = (escritas: ReadonlyMap<number, FilaEscrita>, setIndex: number): FilaEscrita => escritas.get(setIndex) ?? FILA_VACIA;

/** Las series iguales van juntas: «Series 1 a 4 · 4–6 reps · RIR 2», en lugar de cuatro renglones que dicen lo mismo. */
export function renglonesJuntos(e: EjercicioEnLaRutina): readonly { readonly texto: string; readonly paraLeer: string; readonly registrada: boolean }[] {
  const grupos: { desde: number; hasta: number; plan: string; registrada: boolean; distinta: string | null; leer: string[] }[] = [];
  for (const x of e.efectivas) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.plan === x.plan && ultimo.registrada === x.registrada && ultimo.distinta === x.registradaDistinta) {
      ultimo.hasta = x.numero;
      ultimo.leer.push(x.paraLeer);
    } else grupos.push({ desde: x.numero, hasta: x.numero, plan: x.plan, registrada: x.registrada, distinta: x.registradaDistinta, leer: [x.paraLeer] });
  }
  return grupos.map((g) => ({
    texto: `${g.desde === g.hasta ? `Serie ${numero(g.desde, 0)}` : `Series ${numero(g.desde, 0)} a ${numero(g.hasta, 0)}`} · ${g.distinta ?? g.plan}`,
    paraLeer: g.leer.join('. '),
    registrada: g.registrada,
  }));
}
