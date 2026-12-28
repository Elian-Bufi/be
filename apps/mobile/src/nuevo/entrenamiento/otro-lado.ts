/**
 * «Hoy entreno en otro lado»: qué ejercicios de la sesión no se pueden hacer con lo que la persona tiene a mano, y cuáles se
 * le proponen en su lugar. Acá está la cuenta, sin pantallas: la hoja es `entreno-en-otro-lado.tsx`.
 *
 * - **Es solo la sesión de hoy.** El plan no cambia: cada cambio se registra como lo que es, un ejercicio hecho en lugar de
 *   otro, y su profesional ve los dos (DL-151).
 * - **No recomienda ni equipara.** Propone lo que trabaja el mismo músculo principal y se puede hacer ahí, en un orden que se
 *   explica: primero el mismo movimiento. La persona elige otro, o deja el del plan.
 * - **Lo que no se sabe, no se propone.** Un ejercicio sin su equipamiento cargado queda como está en el plan, y no aparece
 *   como cambio de otro.
 */
import { esCardio, type BorradorDeEjecucion, type EjercicioEncontrado, type EjercicioRegistradoEntrada, type Equipamiento, type PrescripcionConObjetivos } from '@be/domain';
import { esPorTiempo } from '../../registro-rapido';
import { ejerciciosParaGuardar } from '../../series-de-la-sesion';

export const LUGARES = [
  { codigo: 'casa', texto: 'En casa', en: 'en casa' },
  { codigo: 'aire', texto: 'Al aire libre', en: 'al aire libre' },
  { codigo: 'gimnasio', texto: 'Otro gimnasio', en: 'en otro gimnasio' },
  { codigo: 'box', texto: 'Un box', en: 'en un box' },
] as const;
export type Lugar = (typeof LUGARES)[number]['codigo'];

/** Lo que se puede tener a mano. La colchoneta no se pregunta: no hay ejercicio que dependa de ella. */
export const COSAS = [
  { codigo: 'mancuernas', texto: 'Mancuernas', da: ['DUMBBELL'] },
  { codigo: 'kettlebell', texto: 'Kettlebell', da: ['KETTLEBELL'] },
  { codigo: 'barra', texto: 'Barra y discos', da: ['BARBELL', 'EZ_BAR'] },
  { codigo: 'banco', texto: 'Un banco', da: ['BENCH', 'INCLINE_BENCH'] },
  { codigo: 'banda', texto: 'Bandas', da: ['BAND'] },
  { codigo: 'dominadas', texto: 'Barra de dominadas', da: ['PULL_UP_BAR'] },
] as const satisfies readonly { readonly codigo: string; readonly texto: string; readonly da: readonly Equipamiento[] }[];
export type Cosa = (typeof COSAS)[number]['codigo'];

/** Dónde se pregunta con qué cuenta, y qué se ofrece. En un gimnasio o en un box no hace falta. */
const SE_PREGUNTA: Readonly<Record<Lugar, readonly Cosa[] | null>> = {
  casa: ['mancuernas', 'kettlebell', 'barra', 'banco', 'banda', 'dominadas'],
  aire: ['dominadas', 'banda', 'kettlebell', 'mancuernas'],
  gimnasio: null,
  box: null,
};
export const cosasDe = (lugar: Lugar) => SE_PREGUNTA[lugar]?.map((c) => COSAS.find((x) => x.codigo === c)!) ?? null;

const EN_UN_BOX: readonly Equipamiento[] = ['BARBELL', 'EZ_BAR', 'DUMBBELL', 'KETTLEBELL', 'BENCH', 'PULL_UP_BAR', 'BAND', 'SWISS_BALL'];
const EN_UN_GIMNASIO: readonly Equipamiento[] = [...EN_UN_BOX, 'INCLINE_BENCH', 'CABLE', 'MACHINE'];

/** Dónde entrena hoy y con qué cuenta. Se recuerda en el teléfono: la próxima vez viene igual. */
export interface OtroLado {
  readonly lugar: Lugar;
  /** Lo marcado en cada lugar: pasar de «casa» a «aire libre» y volver no lo pierde. */
  readonly tengo: Readonly<Partial<Record<Lugar, readonly Cosa[]>>>;
}
/** Nada marcado es el propio cuerpo: no se supone que alguien tenga mancuernas en su casa. */
export const OTRO_LADO_NUEVO: OtroLado = { lugar: 'casa', tengo: {} };

export const loQueHay = (o: OtroLado): ReadonlySet<Equipamiento> =>
  new Set(o.lugar === 'gimnasio' ? EN_UN_GIMNASIO : o.lugar === 'box' ? EN_UN_BOX : COSAS.filter((c) => (o.tengo[o.lugar] ?? []).includes(c.codigo)).flatMap((c): readonly Equipamiento[] => c.da));

export const elegirElLugar = (o: OtroLado, lugar: Lugar): OtroLado => ({ ...o, lugar });
export function marcarLaCosa(o: OtroLado, cosa: Cosa): OtroLado {
  const tiene = o.tengo[o.lugar] ?? [];
  return { ...o, tengo: { ...o.tengo, [o.lugar]: tiene.includes(cosa) ? tiene.filter((c) => c !== cosa) : [...tiene, cosa] } };
}

/** Lo guardado en el teléfono, leído con cuidado: lo que no se entiende no cuenta. */
export function otroLadoGuardado(texto: string | null): OtroLado {
  try {
    const x = JSON.parse(texto ?? '') as { readonly lugar?: unknown; readonly tengo?: Record<string, unknown> } | null;
    const lugar = LUGARES.find((l) => l.codigo === x?.lugar)?.codigo ?? OTRO_LADO_NUEVO.lugar;
    const tengo = Object.fromEntries(
      LUGARES.flatMap(({ codigo }) => {
        const lista = x?.tengo?.[codigo];
        const ofrecidas = SE_PREGUNTA[codigo];
        return Array.isArray(lista) && ofrecidas ? [[codigo, ofrecidas.filter((c) => lista.includes(c))]] : [];
      }),
    ) as OtroLado['tengo'];
    return { lugar, tengo };
  } catch {
    return OTRO_LADO_NUEVO;
  }
}

// ─── Qué se puede hacer con lo que hay ──────────────────────────────────────────────────────────

export type DelCatalogo = Pick<EjercicioEncontrado, 'exerciseId' | 'versionId' | 'name' | 'muscleZones' | 'classification' | 'available'>;

/** Con cualquiera de cada grupo alcanza: la ficha «Barra + Mancuernas» es una o la otra, y «Barra + Banco», las dos. */
const ALTERNATIVAS: readonly (readonly Equipamiento[])[] = [
  ['BARBELL', 'EZ_BAR', 'DUMBBELL', 'KETTLEBELL'],
  ['CABLE', 'MACHINE'],
  ['BENCH', 'INCLINE_BENCH'],
];
const NUNCA_HACE_FALTA: readonly Equipamiento[] = ['MAT', 'BODYWEIGHT'];
/** El banco es solo para apoyar la mano: sin banco sirve una silla firme, y se dice (`apoyoSinBanco`). */
const SOLO_APOYA_LA_MANO = /^remo con mancuerna a un brazo/i;
export const apoyoSinBanco = (e: Pick<DelCatalogo, 'name'>, hay: ReadonlySet<Equipamiento>): boolean => SOLO_APOYA_LA_MANO.test(e.name) && !hay.has('BENCH');
/** Su ficha dice «peso corporal» pero piden algo que nadie tiene por las dudas: no se proponen. */
const PIDEN_ALGO_MAS = /en paralelas|n[oó]rdico|al caj[oó]n/i;

/**
 * Lo que falta para hacerlo: grupos de equipamiento de los que hace falta uno. Vacío, se puede. `null`, no se sabe: no tiene
 * la clasificación cargada, o pide algo que el catálogo no nombra («Otro»).
 */
export function leFalta(e: Pick<DelCatalogo, 'name' | 'classification'>, hay: ReadonlySet<Equipamiento>): readonly (readonly Equipamiento[])[] | null {
  const pide = e.classification?.equipment ?? [];
  if (pide.length === 0 || pide.includes('OTHER')) return null;
  const deVerdad = pide.filter((q) => !NUNCA_HACE_FALTA.includes(q) && (q !== 'SWISS_BALL' || pide.length === 1) && (q !== 'BENCH' || !SOLO_APOYA_LA_MANO.test(e.name)));
  const grupos = ALTERNATIVAS.map((g) => g.filter((q) => deVerdad.includes(q))).filter((g) => g.length > 0);
  const solos = deVerdad.filter((q) => !ALTERNATIVAS.some((g) => g.includes(q))).map((q) => [q]);
  return [...grupos, ...solos].filter((g) => !g.some((q) => hay.has(q)));
}

/** Los de la sesión de los que no se sabe qué piden: quedan como en el plan, y se dice. */
export function losQueNoSeSaben(ejercicios: readonly PrescripcionConObjetivos[], catalogo: readonly DelCatalogo[]): readonly string[] {
  const porId = new Map(catalogo.map((e) => [e.exerciseId, e]));
  return ejercicios.filter((p) => !porId.has(p.exerciseId) || leFalta(porId.get(p.exerciseId)!, new Set()) === null).map((p) => p.exerciseName);
}

const COMO_SE_LLAMA: Readonly<Record<Equipamiento, string>> = {
  BARBELL: 'una barra',
  EZ_BAR: 'una barra Z',
  DUMBBELL: 'mancuernas',
  KETTLEBELL: 'una kettlebell',
  CABLE: 'una polea',
  MACHINE: 'una máquina',
  BENCH: 'un banco',
  INCLINE_BENCH: 'un banco inclinado',
  PULL_UP_BAR: 'una barra de dominadas',
  BAND: 'una banda',
  MAT: 'una colchoneta',
  SWISS_BALL: 'una pelota suiza',
  BODYWEIGHT: 'nada',
  OTHER: 'algo más',
};
/** «una polea», «una barra y un banco», «una barra o mancuernas». */
export const loQueFaltaEnPalabras = (falta: readonly (readonly Equipamiento[])[]): string => falta.map((g) => g.map((q) => COMO_SE_LLAMA[q]).join(' o ')).join(' y ');

// ─── Cuáles se parecen ──────────────────────────────────────────────────────────────────────────

const ES_DE_AGUANTAR = /plancha|isom[eé]tric|^hollow|l-sit/i;
const ES_DE_MOVILIDAD = /estiramiento|^postura|movilidad|libro abierto|gato-vaca/i;
type Clase = 'cardio' | 'aguantar' | 'movilidad' | 'fuerza';

const claseDelCatalogo = (e: DelCatalogo): Clase =>
  e.classification?.movementPattern === 'CARDIO' || e.classification?.muscleGroup === 'CARDIO' ? 'cardio' : ES_DE_MOVILIDAD.test(e.name) ? 'movilidad' : ES_DE_AGUANTAR.test(e.name) ? 'aguantar' : 'fuerza';
/** El del plan se mira por cómo está indicado: el que va por tiempo se cambia por otro que se aguanta. */
const claseDelPlan = (p: PrescripcionConObjetivos, e: DelCatalogo): Clase => (esCardio(p) ? 'cardio' : ES_DE_MOVILIDAD.test(p.exerciseName) ? 'movilidad' : esPorTiempo(p) ? 'aguantar' : claseDelCatalogo(e));

/** Piden saltar, equilibrio, técnica o mucha fuerza: se ofrecen, pero no son lo primero en lugar de uno que no lo pide. */
const PIDE_MAS = /\bsalt[oa]|a una pierna|pistol|parada de manos|renegado|turca|burpees|^arranque|^cargada|^envi[oó]n/i;
/** Son casi el mismo gesto aunque se llamen distinto y el catálogo no lo diga. */
const CASI_IGUALES = [/hip thrust|puente de gl[uú]teos/i, /face pull|elevaciones posteriores/i];
const casiIguales = (a: string, b: string): boolean => CASI_IGUALES.some((x) => x.test(a) && x.test(b));
/** El cardio que se sostiene (caminar, correr, pedalear) y el que va por ráfagas no reemplazan lo mismo. */
const SE_SOSTIENE = /caminata|correr|trote|bici|cicl|el[ií]ptic|remo|nataci|escaladora\b|esqu[ií]/i;
const CON_CARGA: readonly Equipamiento[] = ['BARBELL', 'EZ_BAR', 'DUMBBELL', 'KETTLEBELL', 'CABLE', 'MACHINE'];
const conCarga = (e: DelCatalogo): boolean => (e.classification?.equipment ?? []).some((q) => CON_CARGA.includes(q));
/** Las palabras que dicen el movimiento, sin las que dicen con qué: «Press de hombros con barra» es «press hombros». */
const palabras = (nombre: string): readonly string[] =>
  nombre
    .toLocaleLowerCase('es')
    .split(/ (?:con|en) /)[0]!
    .split(/[^\p{L}]+/u)
    .filter((w) => w.length > 2);

const zonas = (e: DelCatalogo, rol: 'PRIMARY' | 'SECONDARY'): readonly string[] => e.muscleZones.filter((z) => z.role === rol).map((z) => z.zoneId);
const comparten = (a: readonly string[], b: readonly string[]): number => a.filter((z) => b.includes(z)).length;
/**
 * Trabaja lo mismo: comparten un músculo principal. Si a alguno de los dos todavía no se le cargaron los músculos, vale el
 * mismo movimiento del mismo grupo; es más exigente, porque es menos lo que se sabe.
 */
function trabajaLoMismo(a: DelCatalogo, b: DelCatalogo): boolean {
  const [deA, deB] = [zonas(a, 'PRIMARY'), zonas(b, 'PRIMARY')];
  if (deA.length > 0 && deB.length > 0) return comparten(deA, deB) > 0;
  const [x, y] = [a.classification, b.classification];
  return !!x?.muscleGroup && !!x.movementPattern && x.movementPattern !== 'OTHER' && x.muscleGroup === y?.muscleGroup && x.movementPattern === y.movementPattern;
}
/** Cuánto se parece uno del catálogo al del plan; a más puntos, antes se ofrece. */
function puntosDeParecido(delPlan: DelCatalogo, clase: Clase, yaHechos: ReadonlySet<string>): (e: DelCatalogo) => number {
  const principales = zonas(delPlan, 'PRIMARY');
  const { movementPattern: patron = null, joints = null, muscleGroup: grupo = null } = delPlan.classification ?? {};
  // Primero el mismo movimiento del mismo grupo (un remo al mentón es de hombros: no reemplaza a uno de espalda); después, que se llame igual, que también lleve carga, y que mueva las mismas articulaciones.
  return (e) =>
    (e.classification?.movementPattern === patron ? 8 : 0) +
    (e.classification?.muscleGroup === grupo ? 8 : 0) +
    (clase === 'cardio' && SE_SOSTIENE.test(e.name) === SE_SOSTIENE.test(delPlan.name) ? 8 : 0) +
    Math.min(3, comparten(palabras(delPlan.name), palabras(e.name)) * 1.5) +
    (casiIguales(e.name, delPlan.name) ? 12 : 0) +
    (conCarga(e) === conCarga(delPlan) ? 3 : 0) +
    (e.classification?.joints === joints ? 3 : 0) +
    (yaHechos.has(e.name) ? 2 : 0) -
    (PIDE_MAS.test(e.name) && !PIDE_MAS.test(delPlan.name) ? 16 : 0) +
    Math.min(1.9, comparten(principales, zonas(e, 'PRIMARY')) * 0.6 + comparten(zonas(delPlan, 'SECONDARY'), zonas(e, 'SECONDARY')) * 0.3);
}

/** Cuántos se ofrecen al cambiar uno en plena sesión: más que estos ya es buscar por el nombre, que está arriba. */
const CUANTOS_AL_CAMBIAR = 12;
/**
 * Los que tienen el mismo músculo principal que el del plan, primero los más parecidos. Sin los músculos cargados no van: se
 * muestran como «Trabajan el mismo músculo», y de esos no se sabe.
 */
export function losDelMismoMusculo<E extends DelCatalogo>(exerciseId: string, catalogo: readonly E[]): readonly E[] {
  const delPlan = catalogo.find((e) => e.exerciseId === exerciseId);
  if (!delPlan) return [];
  const [clase, principales] = [claseDelCatalogo(delPlan), zonas(delPlan, 'PRIMARY')];
  const puntos = puntosDeParecido(delPlan, clase, new Set());
  return catalogo
    .filter((e) => e.available && e.exerciseId !== exerciseId && claseDelCatalogo(e) === clase && comparten(principales, zonas(e, 'PRIMARY')) > 0)
    .sort((a, b) => puntos(b) - puntos(a) || a.name.localeCompare(b.name, 'es'))
    .slice(0, CUANTOS_AL_CAMBIAR);
}

/** Cuántos se ofrecen de a uno: más que estos ya es buscar, y eso se hace dentro de la sesión. */
const CUANTOS = 5;

export interface Cambio {
  readonly prescriptionId: string;
  /** El del plan. */
  readonly nombre: string;
  /** Lo que se propone, en orden; vacío si no hay uno parecido que se pueda hacer ahí. */
  readonly opciones: readonly DelCatalogo[];
  /** El que va, o `null` si queda el del plan: porque no hay otro, o porque la persona lo dejó. */
  readonly por: DelCatalogo | null;
  /** «una polea»: lo que pide el del plan y ahí no hay. */
  readonly falta: string;
}

/** Lo que eligió la persona para cada ejercicio: el número de opción, o `null` si deja el del plan. */
export type Elegidos = Readonly<Record<string, number | null>>;

/**
 * Los ejercicios de la sesión que no se pueden hacer con lo que hay, cada uno con lo que va en su lugar. Nunca se propone uno
 * que ya está en la sesión, ni dos veces el mismo.
 */
export function cambiosParaOtroLado({
  ejercicios,
  catalogo,
  hay,
  elegidos,
  yaHechos,
}: {
  readonly ejercicios: readonly PrescripcionConObjetivos[];
  readonly catalogo: readonly DelCatalogo[];
  readonly hay: ReadonlySet<Equipamiento>;
  readonly elegidos: Elegidos;
  /** Los nombres de los que la persona ya hizo alguna vez: a igual parecido, van antes. */
  readonly yaHechos: ReadonlySet<string>;
}): readonly Cambio[] {
  const porId = new Map(catalogo.map((e) => [e.exerciseId, e]));
  const usados = new Set(ejercicios.map((p) => p.exerciseId));
  const cambios: Cambio[] = [];
  for (const p of ejercicios) {
    const delPlan = porId.get(p.exerciseId);
    const falta = delPlan ? leFalta(delPlan, hay) : null;
    if (!delPlan || !falta || falta.length === 0) continue;
    const clase = claseDelPlan(p, delPlan);
    const patron = delPlan.classification?.movementPattern ?? null;
    const puntos = puntosDeParecido(delPlan, clase, yaHechos);
    const opciones = catalogo
      .filter(
        (e) =>
          e.available &&
          !usados.has(e.exerciseId) &&
          !PIDEN_ALGO_MAS.test(e.name) &&
          leFalta(e, hay)?.length === 0 &&
          claseDelCatalogo(e) === clase &&
          // El cardio del catálogo no siempre tiene músculos: alcanza con que sea cardio.
          (clase === 'cardio' || trabajaLoMismo(delPlan, e)) &&
          // «Otro» no es un movimiento: solo se cambia por otro que tampoco lo tiene.
          (patron === 'OTHER') === (e.classification?.movementPattern === 'OTHER'),
      )
      .sort((a, b) => puntos(b) - puntos(a) || a.name.localeCompare(b.name, 'es'))
      .slice(0, CUANTOS);
    const cual = elegidos[p.prescriptionId];
    const por = cual === null || opciones.length === 0 ? null : opciones[(cual ?? 0) % opciones.length]!;
    if (por) usados.add(por.exerciseId);
    cambios.push({ prescriptionId: p.prescriptionId, nombre: p.exerciseName, opciones, por, falta: loQueFaltaEnPalabras(falta) });
  }
  return cambios;
}

/** «Otro»: la opción que sigue; después de la última, vuelve a la primera. */
export const elegirOtro = (elegidos: Elegidos, c: Cambio): Elegidos => ({ ...elegidos, [c.prescriptionId]: c.opciones.length === 0 ? null : ((elegidos[c.prescriptionId] ?? 0) + 1) % c.opciones.length });
export const dejarElDelPlan = (elegidos: Elegidos, c: Cambio): Elegidos => ({ ...elegidos, [c.prescriptionId]: null });
export const volverACambiarlo = (elegidos: Elegidos, c: Cambio): Elegidos => ({ ...elegidos, [c.prescriptionId]: 0 });

// ─── Lo que viaja ───────────────────────────────────────────────────────────────────────────────

/**
 * Los cambios de API-TRN-17 para empezar con esos ejercicios, todos juntos. Va lo que el borrador ya tiene, y el que ya tiene
 * algo registrado no se toca: si alguien volvió a abrir una sesión empezada, lo hecho manda. Un cambio de antes que quedó sin
 * series (el intento anterior no llegó a empezar) se reemplaza por lo elegido ahora. `null` si no hay nada que cambiar.
 */
export function cambiosDelBorrador(borrador: Pick<BorradorDeEjecucion, 'exercises'>, cambios: readonly Cambio[]): { readonly granularity: 'SET'; readonly exercises: EjercicioRegistradoEntrada[] } | null {
  const { exercises } = ejerciciosParaGuardar(borrador, []);
  const conAlgo = exercises.filter((e) => !('sets' in e) || e.sets.length > 0);
  const nuevos = cambios.flatMap((c) => (c.por && !conAlgo.some((e) => e.prescriptionId === c.prescriptionId) ? [{ prescriptionId: c.prescriptionId, performedExerciseVersionId: c.por.versionId, sets: [] }] : []));
  const quedaria = [...conAlgo, ...nuevos];
  const igual = quedaria.length === exercises.length && quedaria.every((e) => exercises.some((x) => x.prescriptionId === e.prescriptionId && x.performedExerciseVersionId === e.performedExerciseVersionId));
  return igual ? null : { granularity: 'SET', exercises: quedaria };
}

/**
 * El motivo del desvío, ya escrito al cerrar la sesión: «Entrené en casa, con mancuernas y un banco.». Queda a la vista en su
 * campo y la persona lo cambia o lo borra antes de confirmar; así su profesional entiende por qué hizo otros ejercicios.
 */
export function motivoDeOtroLado(o: OtroLado): string {
  const lugar = LUGARES.find((l) => l.codigo === o.lugar)!;
  const cosas = cosasDe(o.lugar);
  if (!cosas) return `Entrené ${lugar.en}.`;
  const tengo = cosas.filter((c) => (o.tengo[o.lugar] ?? []).includes(c.codigo)).map((c) => EN_LA_FRASE[c.codigo]);
  return `Entrené ${lugar.en}, ${tengo.length === 0 ? 'sin equipamiento' : `con ${enumerados(tengo)}`}.`;
}
const EN_LA_FRASE: Readonly<Record<Cosa, string>> = { mancuernas: 'mancuernas', kettlebell: 'una kettlebell', barra: 'barra y discos', banco: 'un banco', banda: 'bandas', dominadas: 'una barra de dominadas' };

// ─── Los textos ─────────────────────────────────────────────────────────────────────────────────

const enumerados = (nombres: readonly string[]): string => (nombres.length < 2 ? (nombres[0] ?? '') : `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`);

export const TEXTOS_DE_OTRO_LADO = {
  boton: 'En otro lado',
  titulo: 'Hoy entreno en otro lado',
  nota: (sesion: string): string => `${sesion}, con lo que tengas a mano. Cambia solo la de hoy: tu plan queda igual.`,
  donde: 'Dónde entrenás hoy',
  conQue: 'Con qué contás',
  sinNada: 'Sin marcar nada, la armamos con tu propio peso.',
  loQueSuele: (lugar: Lugar): string => (lugar === 'box' ? 'Contamos con barras, mancuernas, kettlebells y cajones, sin máquinas ni poleas.' : 'Contamos con peso libre, poleas y máquinas.') + ' Si falta algo, lo cambiás en la sesión.',
  buscando: 'Buscando con qué cambiar lo que ahí no se puede…',
  noSePudoLeer: 'No pudimos leer los ejercicios.',
  reintentar: 'Reintentar',
  cuantosCambian: (n: number): string => (n === 0 ? 'Lo que ahí no se puede' : n === 1 ? 'Uno cambia' : `${n} cambian`),
  cuantosQuedan: (n: number): string => (n === 1 ? 'Uno queda igual' : `${n} quedan igual`),
  seHaceEntera: 'Se hace entera, sin cambiar nada',
  enLugarDe: (nombre: string): string => `en lugar de ${nombre}`,
  laUltima: (texto: string): string => `La última vez: ${texto}`,
  apoyo: 'Sin banco, apoyá la mano en una silla firme.',
  quedaElDelPlan: (falta: string): string => `Queda el de tu plan. Pide ${falta}.`,
  sinParecido: (falta: string): string => `Pide ${falta}, y no tenemos uno parecido. Si no podés hacerlo, no lo registres.`,
  noSabemos: (nombres: readonly string[]): string => `No sabemos qué ${nombres.length === 1 ? 'pide' : 'piden'} ${enumerados(nombres)}: fijate si ahí ${nombres.length === 1 ? 'lo' : 'los'} podés hacer.`,
  otro: 'Otro',
  otroParaLeer: (nombre: string): string => `Otro en lugar de ${nombre}`,
  dejarElDelPlan: 'Dejar el de tu plan',
  dejarParaLeer: (nombre: string): string => `Dejar ${nombre}, el de tu plan`,
  cambiarlo: 'Cambiarlo',
  cambiarloParaLeer: (nombre: string): string => `Cambiar ${nombre}`,
  empezar: (en: string): string => `Empezar ${en}`,
  /** Antes de empezar: qué va a leer su profesional. Al terminar, el texto está en «Motivo» y se cambia o se borra. */
  leQueda: (motivo: string): string => `Tu profe va a leer «${motivo.replace(/\.$/, '')}». Lo podés cambiar al terminar.`,
  noQuedaNinguno: 'Con eso no queda ningún ejercicio que puedas hacer. Sumá algo a lo que tenés.',
} as const;
