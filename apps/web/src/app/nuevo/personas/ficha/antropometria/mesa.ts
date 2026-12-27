/**
 * La mesa de una toma nueva, sin React ni red (`test/nuevo-antropo-mesa.test.mjs`): qué se mide, cuánto vale lo que se escribió y qué se
 * manda a BE.
 * - **De cada medida se guarda un valor.** Si se mide dos veces es el promedio y, con tres, el del medio, como pide ISAK. BE no tiene
 *   dónde guardar cada repetición: cuál se guarda se dice al lado.
 * - **Elegir qué se mide no esconde lo medido:** lo que ya tiene algo escrito sigue a la vista.
 * - **Cambiar de protocolo no pierde nada.** Lo que el nuevo no admite en esa unidad queda como otra medida, y BE no convierte.
 * - **Cuándo se tomó** va en el horario de BE, no en el del navegador.
 */
import {
  diasEntreFechas,
  FAMILIA_DE_METRICA,
  fechaCivil,
  medicionesDelPaquete,
  medicionesDelPrograma,
  metricasDeLaToma,
  metricasDelProtocolo,
  numeroConPrecision,
  PAQUETES_DE_MEDICION,
  pasosDelResultado,
  PROGRAMAS_DE_RESULTADO,
  programasDeLasMetricas,
  repartirEnElProtocolo,
  resultadoDelMetodo,
  UNIDAD_DE_METRICA,
  valoresParaLaCadena,
  type EvaluacionAntropometricaApi,
  type MetodoApi,
  type MetricaDelProtocolo,
  type ResultadoDelMetodo,
} from '@be/domain';
import { numeroEnCampo } from '../../../../../lib/formato';
import { observacionesDeLasTomas } from '../../../../pro/advisees/graficos/antropometria/tomas';
import type { DatosDeLaEvolucion } from '../../../datos/antropometria';
import { leerValor } from './controles';
import { loSuyo, todoLoQueSale, type Conversion, type Ecuaciones, type Sexo } from './cuentas';
import { comoSeLlama, enSuFamilia, type Medida } from './lectura';

export type Origen = 'DIRECT_CAPTURE' | 'SELF_REPORTED';

/** Una que el catálogo no tiene, o que se midió en otra unidad: su nombre y su unidad los escribe quien mide. */
export interface OtraMedida {
  readonly nombre: string;
  readonly unidad: string;
}
/** Todo lo que hay en la mesa. */
export interface LoDeLaMesa {
  readonly dia: string;
  /** «14:30». */
  readonly hora: string;
  readonly protocolo: string;
  readonly origen: Origen;
  readonly contexto: string;
  /** Las del catálogo que se van a medir. */
  readonly elegidas: readonly string[];
  readonly otras: readonly OtraMedida[];
  /** Solo si no es la primera que admite el protocolo. */
  readonly unidades: Readonly<Record<string, string>>;
  /** Lo que se escribió en cada una, una vez por cada repetición. */
  readonly escritos: Readonly<Record<string, readonly string[]>>;
}

// ─── Qué se mide ──────────────────────────────────────────────────────────────────────────────

export const GRUPOS = ['basicas', 'pliegues', 'perimetros', 'diametros', 'otras'] as const;
export type Grupo = (typeof GRUPOS)[number];
export const GRUPO: Readonly<Record<Grupo, string>> = { basicas: 'Peso y talla', pliegues: 'Pliegues', perimetros: 'Perímetros', diametros: 'Diámetros', otras: 'Otras' };
const DE_CADA_FAMILIA: Readonly<Record<string, Grupo>> = { PLIEGUES: 'pliegues', PERIMETROS: 'perimetros', DIAMETROS: 'diametros' };

export interface Renglon {
  /** Con esto se guarda lo que se escribe en él. */
  readonly clave: string;
  /** Cómo la conoce BE. */
  readonly metrica: string;
  readonly grupo: Grupo;
  /** Corto: va debajo del título de su grupo. */
  readonly nombre: string;
  readonly completo: string;
  readonly unidades: readonly string[];
}
export const claveDeOtra = (o: OtraMedida): string => `otra:${o.nombre}|${o.unidad}`;

const DEL_CATALOGO = Object.keys(FAMILIA_DE_METRICA);
/** En el orden en que se toman. El peso, la talla y la edad van juntos. */
const EN_ORDEN = ['peso', 'talla', 'talla-sentado', 'edad', ...DEL_CATALOGO.filter((c) => !['peso', 'talla', 'talla-sentado', 'edad'].includes(c))];

/** Todo lo que puede ir en un renglón: lo que declara el protocolo y, además, el resto del catálogo de BE. */
export const loQueAdmite = (contenido: unknown): MetricaDelProtocolo[] => {
  const suyas = metricasDelProtocolo(contenido);
  return metricasDeLaToma(suyas, [...new Set([...EN_ORDEN, ...suyas.map((m) => m.clave)])]);
};
export const loDelProtocolo = (contenido: unknown): string[] => metricasDelProtocolo(contenido).map((m) => m.clave);

function elRenglon(m: MetricaDelProtocolo): Renglon {
  const { nombre, completo } = comoSeLlama(m.clave);
  const delCatalogo = Object.hasOwn(FAMILIA_DE_METRICA, m.clave);
  return { clave: m.clave, metrica: m.clave, grupo: DE_CADA_FAMILIA[m.familia] ?? 'basicas', nombre: delCatalogo ? enSuFamilia({ nombre }) : m.nombre, completo: delCatalogo ? completo : m.nombre, unidades: m.unidades };
}
/** Todos los que se pueden elegir, en su orden. */
export const losQueHay = (admite: readonly MetricaDelProtocolo[]): Renglon[] => admite.map(elRenglon);

const escribioAlgo = (veces: readonly string[] | undefined): boolean => veces?.some((v) => v.trim() !== '') ?? false;

/** Los renglones de la mesa: lo elegido y todo lo que ya tiene algo escrito. */
export function losRenglones(mesa: Pick<LoDeLaMesa, 'elegidas' | 'otras' | 'escritos'>, admite: readonly MetricaDelProtocolo[]): Renglon[] {
  const va = new Set(mesa.elegidas);
  return [
    ...losQueHay(admite).filter((r) => va.has(r.clave) || escribioAlgo(mesa.escritos[r.clave])),
    ...mesa.otras.map((o): Renglon => ({ clave: claveDeOtra(o), metrica: o.nombre, grupo: 'otras', nombre: o.nombre, completo: o.nombre, unidades: [o.unidad] })),
  ];
}
/** La que se eligió, la del catálogo si el protocolo la admite o, si no, la primera del protocolo. */
export const laUnidad = (mesa: Pick<LoDeLaMesa, 'unidades'>, r: Pick<Renglon, 'clave' | 'unidades'>): string => {
  const [elegida, deSiempre] = [mesa.unidades[r.clave], UNIDAD_DE_METRICA[r.clave]];
  return elegida && r.unidades.includes(elegida) ? elegida : deSiempre && r.unidades.includes(deSiempre) ? deSiempre : (r.unidades[0] ?? '');
};

export const lasDelCatalogo = (metricas: readonly string[]): string[] => metricas.filter((c) => Object.hasOwn(FAMILIA_DE_METRICA, c));
/** Las que quien mide agregó con su nombre en la toma anterior: también se vuelven a pedir. */
export const lasPropias = (deLaAnterior: readonly { readonly metric: string; readonly magnitude: { readonly unit: string } }[], admite: readonly MetricaDelProtocolo[]): OtraMedida[] =>
  deLaAnterior.filter((m) => !admite.some((a) => a.clave === m.metric)).map((m) => ({ nombre: m.metric, unidad: m.magnitude.unit }));
/**
 * Con cuáles se empieza: las de la toma anterior, para que las dos se puedan comparar. Si es la primera, las que piden los cálculos que
 * se vienen haciendo con las demás personas; y si tampoco hay, las del protocolo.
 */
export function conCualesEmpieza(deLaAnterior: readonly string[], calculosDeSiempre: readonly string[], delProtocolo: readonly string[], sexo: Sexo): string[] {
  const conocidas = lasDelCatalogo(deLaAnterior);
  if (conocidas.length > 0) return conocidas;
  const pedidas = programasDeLasMetricas(calculosDeSiempre).flatMap((p) => medicionesDelPrograma(p, sexo));
  return pedidas.length > 0 ? [...new Set(['peso', 'talla', 'edad', ...pedidas])] : [...delProtocolo];
}

/** La última edad que se anotó antes de ese momento, y que vale: no siempre es la de la última toma, y una anulada no cuenta. */
export function laUltimaEdad(evolucion: readonly DatosDeLaEvolucion[], hasta: string): Antes | null {
  const suya = observacionesDeLasTomas(evolucion).filter((o) => o.metrica === 'edad' && o.en < hasta).at(-1);
  return suya ? { valor: suya.valor, dia: suya.fecha } : null;
}

/** Hasta cuántos días para atrás se busca una toma más completa, y cuántas medidas de más tiene que traer para ofrecerla. */
const [HACE_CUANTO, DE_MAS] = [183, 4];
/**
 * Si la vez pasada se midió poco, la toma más completa de los seis meses de antes: se ofrece, no se cambia sola. Entre dos iguales, la más
 * nueva. `null`: no hay ninguna que sume bastante a lo que ya está en la mesa.
 */
export function laMasCompleta<T extends { readonly dia: string; readonly metricas: Iterable<string> }>(tomas: readonly T[], elegidas: readonly string[], elDiaDeEsta: string): { readonly toma: T; readonly medidas: readonly string[] } | null {
  const mejor = tomas
    .filter((t) => diasEntreFechas(t.dia, elDiaDeEsta) <= HACE_CUANTO)
    .map((toma) => ({ toma, medidas: lasDelCatalogo([...toma.metricas]) }))
    .reduce<{ readonly toma: T; readonly medidas: readonly string[] } | null>((a, b) => (a === null || b.medidas.length >= a.medidas.length ? b : a), null);
  // Si la más completa es la última, lo que falta se sacó a propósito.
  return mejor && mejor.toma !== tomas[tomas.length - 1] && mejor.medidas.filter((m) => !elegidas.includes(m)).length >= DE_MAS ? mejor : null;
}

/** Lo que se mide siempre: sin esto no sale casi ningún cálculo. */
const DE_BASE = ['peso', 'talla', 'edad'];
const mismas = (a: Iterable<string>, b: Iterable<string>): boolean => JSON.stringify([...new Set(a)].sort()) === JSON.stringify([...new Set(b)].sort());

/** Un conjunto que se elige de un toque: reemplaza a lo que estaba elegido. */
export interface Conjunto {
  readonly clave: string;
  readonly nombre: string;
  readonly medidas: readonly string[];
}
export const losConjuntos = (sexo: Sexo): Conjunto[] => PAQUETES_DE_MEDICION.filter((p) => p.principal).map((p) => ({ clave: p.clave, nombre: p.nombre, medidas: [...new Set([...DE_BASE, ...medicionesDelPaquete(p, sexo)])] }));
/** El que coincide entero con lo elegido. `null`: se eligió de a una. */
export const elConjunto = (elegidas: readonly string[], conjuntos: readonly Conjunto[]): string | null => conjuntos.find((c) => mismas(c.medidas, elegidas))?.clave ?? null;

/** Las demás ecuaciones de grasa: cada una suma lo que pide a lo que ya está. */
export const SUELTAS: readonly string[] = PAQUETES_DE_MEDICION.filter((p) => !p.principal).map((p) => p.clave);
const pideLa = (clave: string, sexo: Sexo): string[] => medicionesDelPrograma(clave, sexo);
export const lasPrendidas = (elegidas: readonly string[], sexo: Sexo): string[] => SUELTAS.filter((c) => pideLa(c, sexo).every((m) => elegidas.includes(m)));
/** Prendida suma lo que pide; apagada saca lo suyo, menos lo que se mide siempre y lo que usa otra que sigue prendida. */
export function tocarUnaSuelta(elegidas: readonly string[], clave: string, sexo: Sexo): string[] {
  const pide = pideLa(clave, sexo);
  const prendidas = lasPrendidas(elegidas, sexo);
  if (!prendidas.includes(clave)) return [...new Set([...elegidas, ...pide])];
  const queda = new Set([...DE_BASE, ...prendidas.filter((c) => c !== clave && !pideLa(c, sexo).every((m) => pide.includes(m))).flatMap((c) => pideLa(c, sexo))]);
  return elegidas.filter((m) => !pide.includes(m) || queda.has(m));
}

/** Dónde se toma, cuando la figura no alcanza para saberlo: es como lo pide la ecuación que lo usa. */
const EN_DETALLE: Readonly<Record<string, string>> = {
  'perimetro-muslo': 'A mitad de camino entre el pliegue inguinal y el borde de arriba de la rótula.',
  'perimetro-muslo-gluteo': 'A un centímetro del pliegue glúteo.',
  'perimetro-pecho': 'A la altura del punto mesoesternal.',
  'pliegue-cresta-iliaca': 'Inmediatamente por encima de la cresta ilíaca.',
};
/** `sitio`: el que tiene en la figura, si tiene. */
export function dondeVa({ clave, grupo }: Pick<Renglon, 'clave' | 'grupo'>, sitio: { readonly posterior: boolean } | null): string | null {
  const comun = grupo === 'perimetros' ? 'La cinta va donde está el aro.' : grupo === 'pliegues' ? (sitio?.posterior ? 'Se toma de atrás, a la altura del punto.' : 'Se toma donde está el punto.') : null;
  if (grupo === 'diametros') return 'De hueso a hueso: la figura no lo marca.';
  return [sitio ? comun : null, EN_DETALLE[clave]].filter(Boolean).join(' ') || null;
}

// ─── Cuánto vale lo que se escribió ───────────────────────────────────────────────────────────

/** Cuántas veces se puede medir lo mismo. */
export const VECES = 3;
/** Cuánto pueden diferir las dos primeras sin que haga falta una tercera, según ISAK: 5 % en los pliegues y 1 % en lo demás. */
const TOLERA: Readonly<Partial<Record<Grupo, number>>> = { pliegues: 5 };
const TOLERA_LO_DEMAS = 1;

export interface Vale {
  /** El que se guarda. `null`: no hay ninguno, o alguno no se entiende. */
  readonly valor: number | null;
  readonly de: 'una' | 'promedio' | 'medio';
  /** Por qué no se entiende, y en cuál de las veces. */
  readonly falta: { readonly dice: string; readonly vez: number } | null;
  /** Las dos difieren más de lo que se tolera, en porcentaje: conviene una tercera. */
  readonly difieren: number | null;
}
const redondo = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

export function loQueVale(veces: readonly string[] | undefined, grupo: Grupo): Vale {
  const nada: Vale = { valor: null, de: 'una', falta: null, difieren: null };
  const leidos: number[] = [];
  for (const [vez, texto] of (veces ?? []).entries()) {
    if (texto.trim() === '') continue;
    const l = leerValor(texto);
    if ('falta' in l) return { ...nada, falta: { dice: l.falta, vez } };
    leidos.push(l.valor);
  }
  const [a, b] = leidos;
  if (a === undefined) return nada;
  if (b === undefined) return { ...nada, valor: a };
  if (leidos.length > 2) return { ...nada, valor: [...leidos].sort((x, y) => x - y)[1]!, de: 'medio' };
  const difieren = (Math.abs(a - b) / ((a + b) / 2)) * 100;
  return { ...nada, valor: redondo((a + b) / 2), de: 'promedio', difieren: difieren > (TOLERA[grupo] ?? TOLERA_LO_DEMAS) + 1e-9 ? Math.round(difieren * 10) / 10 : null };
}

export interface Lugar {
  readonly clave: string;
  readonly vez: number;
}
/**
 * Cuántos lugares para escribir tiene un renglón: los que se pidieron para todos (una vez o dos), los que se agregaron a mano y, si las
 * dos primeras no coinciden, el de la tercera. Mientras se escribe la segunda no aparece: se estaría contando un número a medias.
 */
export function cuantasVeces(mesa: Pick<LoDeLaMesa, 'escritos'>, r: Pick<Renglon, 'clave' | 'grupo'>, paraTodos: 1 | 2, enCurso: Lugar | null): number {
  if (r.clave === 'edad') return 1;
  const suyas = mesa.escritos[r.clave] ?? [];
  const escribiendo = enCurso?.clave === r.clave && enCurso.vez < 2;
  const hacen = suyas.length < VECES && !escribiendo && loQueVale(suyas, r.grupo).difieren !== null ? VECES : 0;
  return Math.min(VECES, Math.max(paraTodos, suyas.length, hacen));
}
/** En qué orden se pasa de uno a otro: la vuelta entera y, recién después, la segunda. Es como lo pide ISAK. */
export function elOrden(renglones: readonly Pick<Renglon, 'clave'>[], veces: (clave: string) => number): Lugar[] {
  return Array.from({ length: VECES }, (_, vez) => renglones.filter((r) => vez < veces(r.clave)).map((r) => ({ clave: r.clave, vez }))).flat();
}
/** Los lugares que se agregaron y quedaron vacíos se van al volver a medir una sola vez. */
export const sinLosVacios = (escritos: LoDeLaMesa['escritos']): LoDeLaMesa['escritos'] =>
  Object.fromEntries(Object.entries(escritos).map(([clave, veces]) => [clave, veces.filter((v, i) => i === 0 || v.trim() !== '')]));

/** «+0,4», «−1,2», «igual»: contra la vez pasada. */
export function laDiferencia(valor: number, antes: number): string {
  const decimales = Math.max(...[valor, antes].map((v) => (String(Number(v.toPrecision(10))).split('.')[1] ?? '').length));
  const delta = Number((valor - antes).toFixed(decimales));
  return delta === 0 ? 'igual' : `${delta > 0 ? '+' : '−'}${numeroConPrecision(Math.abs(delta), decimales)}`;
}

/** Lo que dio esa medida la última vez antes de esta, en la misma unidad. */
export interface Antes {
  readonly valor: number;
  readonly dia: string;
}
export function laVezPasada(medidas: readonly Pick<Medida, 'clave' | 'todas'>[], metrica: string, unidad: string, hasta: string): Antes | null {
  const suyas = (medidas.find((m) => m.clave === metrica)?.todas ?? []).filter((o) => o.unidad === unidad && o.en < hasta).sort((a, b) => a.en.localeCompare(b.en));
  const ultima = suyas[suyas.length - 1];
  return ultima ? { valor: ultima.valor, dia: ultima.fecha } : null;
}

/** Los valores de la mesa, para calcular con ellos. */
export function losValores(mesa: LoDeLaMesa, renglones: readonly Renglon[]): Readonly<Record<string, number>> {
  return valoresParaLaCadena(
    renglones.flatMap((r) => {
      const { valor } = loQueVale(mesa.escritos[r.clave], r.grupo);
      return valor === null ? [] : [{ metric: r.metrica, condition: 'EFFECTIVE', effectiveMagnitude: { value: valor, unit: laUnidad(mesa, r) } }];
    }),
  ).valores;
}

// ─── Lo que va saliendo ───────────────────────────────────────────────────────────────────────

const PRIMERAS = ['isak-6', 'imc', 'cintura-cadera', 'cintura-talla', 'rfm', 'bai'];
/** Cuántas se ven al lado mientras se mide. */
const AL_LADO = 4;

/** Con cuál de las dos conversiones se viene calculando su grasa. */
export const conQueConversion = (medidas: readonly Pick<Medida, 'familia' | 'manera'>[]): Conversion => (medidas.some((m) => m.familia === 'calculos' && m.manera.includes('Brožek')) ? 'BROZEK' : 'SIRI');

/** Las ecuaciones que dan lo que se viene guardando (`metricas`): cada una por lo suyo, no por la suma que comparte con otras. */
export function lasQueSeSiguen(metricas: readonly string[], catalogo: readonly MetodoApi[], e: Pick<Ecuaciones, 'sexo' | 'conversion'>): string[] {
  const van = new Set(catalogo.filter((m) => metricas.includes(m.output.metric)).map((m) => m.key));
  return PROGRAMAS_DE_RESULTADO.filter((p) => pasosDelResultado(loSuyo(resultadoDelMetodo(p.clave, {}, e.sexo, e.conversion)!)).some((x) => x.metodoDelCatalogo !== null && van.has(x.metodoDelCatalogo))).map((p) => p.clave);
}
/** Si algo de lo que dio se puede guardar en la historia. */
export const seGuarda = (r: ResultadoDelMetodo, catalogo: readonly MetodoApi[]): boolean =>
  pasosDelResultado(loSuyo(r)).some((p) => p.valor !== null && catalogo.some((m) => m.key === p.metodoDelCatalogo && m.status === 'SELECTABLE'));

export interface Cuenta {
  readonly clave: string;
  readonly nombre: string;
  readonly detalle: string;
  /** `null`: todavía no sale. */
  readonly valor: string | null;
  /** Cambia según sea mujer u hombre. */
  readonly porSexo: boolean;
  /** Cuántas de las medidas que pide ya están. */
  readonly tiene: number;
  readonly pide: number;
}
/** Las que se miran mientras se mide: las que se siguen o, si no hay, las más simples de las que van a salir con lo elegido. */
export function lasCuentas(siguen: readonly string[], valores: Readonly<Record<string, number>>, vaAMedir: readonly string[], e: Pick<Ecuaciones, 'sexo' | 'conversion'>): Cuenta[] {
  const { grupos, noSalen } = todoLoQueSale({ id: '', dia: '', en: '', protocolo: '', valores }, e);
  const alcanzan = (c: string): boolean => medicionesDelPrograma(c, e.sexo).every((m) => vaAMedir.includes(m));
  const cuales = siguen.length > 0 ? siguen : PRIMERAS.filter(alcanzan);
  return cuales.slice(0, AL_LADO).flatMap((clave) => {
    const sale = grupos.flatMap((g) => g.salen).find((s) => s.clave === clave);
    const suya = sale ?? noSalen.find((n) => n.clave === clave);
    const pide = medicionesDelPrograma(clave, e.sexo);
    return suya ? [{ clave, nombre: suya.nombre, detalle: suya.detalle, valor: sale?.valor ?? null, porSexo: !!sale?.resultado.programa.porSexo, tiene: pide.filter((m) => Object.hasOwn(valores, m)).length, pide: pide.length }] : [];
  });
}

// ─── Cuándo se tomó ───────────────────────────────────────────────────────────────────────────

/** «14:30», «14.30», «1430», «9»: la hora como la escribe cada uno. `null`: no es una hora. */
export function leerHora(texto: string): string | null {
  const m = /^(\d{1,2})(?:[:.\s]?([0-5]\d))?$/.exec(texto.trim().replace(/\s*(hs?\.?)$/i, ''));
  return m && Number(m[1]) < 24 ? `${m[1]!.padStart(2, '0')}:${m[2] ?? '00'}` : null;
}
const partesEn = (zona: string): Intl.DateTimeFormat => new Intl.DateTimeFormat('en-CA', { timeZone: zona, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
function enLaZona(t: number, zona: string): { readonly dia: string; readonly hora: string; readonly comoUtc: number } {
  const p = Object.fromEntries(partesEn(zona).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  return { dia: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}`, comoUtc: Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute)) };
}
export const elMomentoDe = (iso: string, zona: string): { readonly dia: string; readonly hora: string } => ({ dia: fechaCivil(iso, zona), hora: enLaZona(Date.parse(iso), zona).hora });
/** El instante de ese día y esa hora en el horario de BE. */
export function elInstante(dia: string, hora: string, zona: string): string {
  const quiere = Date.parse(`${dia}T${hora}:00Z`);
  let t = quiere;
  for (let i = 0; i < 2; i += 1) t += quiere - enLaZona(t, zona).comoUtc;
  return new Date(t).toISOString();
}
export const esFutura = (mesa: Pick<LoDeLaMesa, 'dia' | 'hora'>, zona: string, ahora: number): boolean => Date.parse(elInstante(mesa.dia, mesa.hora, zona)) > ahora;

const alMediodia = (dia: string): Date => new Date(`${dia}T12:00:00Z`);
const elDia = (d: Date): string => d.toISOString().slice(0, 10);
export function correrElDia(dia: string, dias: number): string {
  const d = alMediodia(dia);
  d.setUTCDate(d.getUTCDate() + dias);
  return elDia(d);
}
/** El mismo día de otro mes o, si ese mes no lo tiene, el último. */
export function correrElMes(dia: string, meses: number): string {
  const [a, m, d] = dia.split('-').map(Number) as [number, number, number];
  const ultimo = new Date(Date.UTC(a, m + meses, 0, 12)).getUTCDate();
  return elDia(new Date(Date.UTC(a, m - 1 + meses, Math.min(d, ultimo), 12)));
}
const NOMBRE_DEL_MES = new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
/** El mes de ese día, de a semanas que empiezan el lunes. `null`: es de otro mes. */
export function elMes(dia: string): { readonly titulo: string; readonly semanas: readonly (readonly (string | null)[])[] } {
  const primero = `${dia.slice(0, 7)}-01`;
  const corre = (alMediodia(primero).getUTCDay() + 6) % 7;
  const cuantos = Number(correrElDia(correrElMes(primero, 1), -1).slice(8));
  const celdas = Array.from({ length: Math.ceil((corre + cuantos) / 7) * 7 }, (_, i) => (i < corre || i >= corre + cuantos ? null : correrElDia(primero, i - corre)));
  return { titulo: NOMBRE_DEL_MES.format(alMediodia(dia)), semanas: Array.from({ length: celdas.length / 7 }, (_, s) => celdas.slice(s * 7, s * 7 + 7)) };
}

// ─── Lo que se guarda y lo que se lee ─────────────────────────────────────────────────────────

export interface Contenido {
  readonly occurredAt: string;
  readonly specificationVersionId: string;
  readonly source: { readonly type: Origen };
  readonly directMeasurements: { metricCode: string; value: number; unit: string }[];
  readonly professionalNotes: string | null;
}
export function elContenido(mesa: LoDeLaMesa, renglones: readonly Renglon[], zona: string): Contenido {
  return {
    occurredAt: elInstante(mesa.dia, mesa.hora, zona),
    specificationVersionId: mesa.protocolo,
    source: { type: mesa.origen },
    directMeasurements: renglones.flatMap((r) => {
      const { valor } = loQueVale(mesa.escritos[r.clave], r.grupo);
      return valor === null ? [] : [{ metricCode: r.metrica, value: valor, unit: laUnidad(mesa, r) }];
    }),
    professionalNotes: mesa.contexto.trim() || null,
  };
}

type Guardada = Pick<EvaluacionAntropometricaApi, 'context' | 'occurredAt'> & { readonly measurements: readonly { readonly metric: string; readonly magnitude: { readonly value: number; readonly unit: string }; readonly origin: string; readonly protocol: { readonly protocolVersionId: string } }[] };
/** Si lo que quedó en BE es esto mismo: después de un corte, dice si se guardó. */
export function esLoMismo(guardada: Guardada, c: Contenido): boolean {
  const lista = (xs: readonly (readonly [string, number, string])[]): string => JSON.stringify([...xs].sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1]));
  return (
    Date.parse(guardada.occurredAt) === Date.parse(c.occurredAt) &&
    (guardada.context ?? null) === c.professionalNotes &&
    guardada.measurements.every((m) => m.protocol.protocolVersionId === c.specificationVersionId && m.origin === c.source.type) &&
    lista(guardada.measurements.map((m) => [m.metric, m.magnitude.value, m.magnitude.unit])) === lista(c.directMeasurements.map((m) => [m.metricCode, m.value, m.unit]))
  );
}

/**
 * Tras un corte al crear, se vuelve a preguntar y aparece (o no) una toma empezada: de quién es. La respuesta se había perdido, así que
 * no se sabe si la de acá llegó.
 * - `ninguna`: no llegó nada; se crea.
 * - `la-de-aca`: tiene lo que se mandó a crear; se sigue sobre esa, aunque acá ya se haya escrito algo más.
 * - `ya-guardada`: no es la que se mandó, pero dice lo mismo que hay acá ahora: está guardada.
 * - `de-otro-lado`: es otra; no se pisa, elige quien carga.
 */
export type QueAparecio = 'ninguna' | 'la-de-aca' | 'ya-guardada' | 'de-otro-lado';
export function queAparecio(alla: Guardada | null, mandado: Contenido | null, deAca: Contenido): QueAparecio {
  if (!alla) return 'ninguna';
  if (mandado && esLoMismo(alla, mandado)) return 'la-de-aca';
  return esLoMismo(alla, deAca) ? 'ya-guardada' : 'de-otro-lado';
}

/** Lo que se empezó y no se registró, de vuelta en la mesa. De cada medida viene el valor que se guardó. */
export function desdeLoGuardado(guardada: Guardada, nueva: LoDeLaMesa, admiteDe: (protocolo: string) => readonly MetricaDelProtocolo[], zona: string): LoDeLaMesa {
  const primera = guardada.measurements[0];
  const protocolo = primera?.protocol.protocolVersionId ?? nueva.protocolo;
  const { enSuCampo, fuera } = repartirEnElProtocolo(
    guardada.measurements.map((m) => ({ metrica: m.metric, valor: numeroEnCampo(m.magnitude.value), unidad: m.magnitude.unit })),
    admiteDe(protocolo),
  );
  const propias = fuera.map((m): OtraMedida => ({ nombre: m.metrica, unidad: m.unidad }));
  return {
    ...nueva,
    ...elMomentoDe(guardada.occurredAt, zona),
    protocolo,
    origen: primera?.origin === 'SELF_REPORTED' ? 'SELF_REPORTED' : 'DIRECT_CAPTURE',
    contexto: guardada.context ?? '',
    otras: [...propias, ...nueva.otras.filter((o) => !propias.some((p) => claveDeOtra(p) === claveDeOtra(o)))],
    // La unidad de lo que todavía no se midió también se había elegido.
    unidades: { ...nueva.unidades, ...Object.fromEntries([...enSuCampo].map(([clave, m]) => [clave, m.unidad])) },
    escritos: Object.fromEntries([...[...enSuCampo].map(([clave, m]) => [clave, [m.valor]] as const), ...fuera.map((m) => [claveDeOtra({ nombre: m.metrica, unidad: m.unidad }), [m.valor]] as const)]),
  };
}

/** Lo mismo que había, con otro protocolo. */
export function conOtroProtocolo(mesa: LoDeLaMesa, protocolo: string, admiteAntes: readonly MetricaDelProtocolo[], admite: readonly MetricaDelProtocolo[]): LoDeLaMesa {
  const nuevas = new Map(admite.map((m) => [m.clave, m]));
  const seVan = losQueHay(admiteAntes).filter((r) => escribioAlgo(mesa.escritos[r.clave]) && !nuevas.get(r.clave)?.unidades.includes(laUnidad(mesa, r)));
  const vuelven = mesa.otras.filter((o) => nuevas.get(o.nombre)?.unidades.includes(o.unidad) && !escribioAlgo(mesa.escritos[o.nombre]));
  const escritos: Record<string, readonly string[]> = { ...mesa.escritos };
  // La unidad con que se escribió queda dicha: la que el protocolo nuevo pone primero puede ser otra.
  const unidades: Record<string, string> = { ...mesa.unidades, ...Object.fromEntries(losQueHay(admiteAntes).filter((r) => escribioAlgo(mesa.escritos[r.clave])).map((r) => [r.clave, laUnidad(mesa, r)])) };
  const otras = mesa.otras.filter((o) => !vuelven.includes(o));
  for (const r of seVan) {
    const o = { nombre: r.clave, unidad: laUnidad(mesa, r) };
    escritos[claveDeOtra(o)] = escritos[r.clave]!;
    delete escritos[r.clave];
    delete unidades[r.clave];
    otras.push(o);
  }
  for (const o of vuelven) {
    const suyo = escritos[claveDeOtra(o)];
    if (suyo) escritos[o.nombre] = suyo;
    delete escritos[claveDeOtra(o)];
    unidades[o.nombre] = o.unidad;
  }
  return { ...mesa, protocolo, escritos, unidades, otras };
}

/** Para saber si hay algo sin guardar: qué se elige medir no cuenta, porque BE no lo guarda. */
export const laFirma = (mesa: LoDeLaMesa): string =>
  JSON.stringify([
    mesa.dia,
    mesa.hora,
    mesa.protocolo,
    mesa.origen,
    mesa.contexto.trim(),
    Object.entries(mesa.escritos)
      .flatMap(([clave, veces]) => (escribioAlgo(veces) ? [[clave, mesa.unidades[clave] ?? '', ...veces.filter((v) => v.trim() !== '')]] : []))
      .sort((a, b) => a[0]!.localeCompare(b[0]!)),
  ]);
