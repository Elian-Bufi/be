/**
 * Antropometría de una persona: qué se midió, cuánto cambió y cómo se dice, sin React ni red (`test/nuevo-antropo-medidas.test.mjs`).
 *
 * Sale de la lista de sus tomas (API-ANT-03) y de su evolución (API-ANT-06), que trae los valores en tramos de hasta 92 días.
 * - **Solo se compara lo que se tomó igual:** mismo protocolo, método y unidad. La evolución nombra esos grupos en cada respuesta
 *   (`cmp-1`…), así que entre tramos se juntan por lo que son, nunca por el nombre. Lo que se tomó de otra manera se muestra, y no
 *   se resta ni se une. Mirando una toma, manda cómo se tomó esa (`vistaDesde`): las viejas también se comparan entre ellas.
 * - **Lo que falta, falta:** si una toma no tiene una medida, se dice y el tramo va punteado. No se completa, y no es un cero.
 * - **Una diferencia es una resta.** Dice para dónde fue y cuánto; nunca si está bien ni por qué.
 */
import { compararPorCatalogo, diasEntreFechas, FAMILIA_DE_METRICA, fechaCivil, nombreCortoDeMetrica, nombreDelGrupo, nombreDeMetodo, nombreDeMetrica, numeroConPrecision, POSES_DE_CHEQUEO, UNIDAD_ADIMENSIONAL, type PoseDeChequeo, type ResumenDeEvaluacionApi, type SexoDeLaLamina } from '@be/domain';
import { observacionesDeLasTomas, type ObservacionDeLaToma } from '../../../../pro/advisees/graficos/antropometria/tomas';
import { esFechaCivil } from '../../../../../lib/fecha-en-palabras';
import { horaEnZona } from '../../../../../lib/formato';
import type { DatosDeLaEvolucion } from '../../../datos/antropometria';
import { elDiaCivil } from '../../lectura';
import { hrefDeFicha, PESTANAS, vistaDe } from '../rutas';

// ─── Las tomas ────────────────────────────────────────────────────────────────────────────────

export interface Toma {
  readonly id: string;
  /** El día en que se tomó, en la zona de BE. */
  readonly dia: string;
  /** El instante, para ordenar dos del mismo día. */
  readonly en: string;
  /** «13:06», solo si ese día hubo otra: con una sola alcanza el día. */
  readonly hora?: string | null;
  readonly autor: string;
  /** Lo que se midió, según la lista: también lo que después se anuló. */
  readonly metricas: ReadonlySet<string>;
}

/** De la más vieja a la más nueva. */
export function lasTomas(lista: readonly ResumenDeEvaluacionApi[], zona: string): Toma[] {
  const dias = lista.map((t) => fechaCivil(t.occurredAt, zona));
  return lista
    .map((t, i) => ({ id: t.evaluationId, dia: dias[i]!, en: t.occurredAt, hora: dias.some((d, j) => j !== i && d === dias[i]) ? horaEnZona(t.occurredAt, zona) : null, autor: t.author.displayName, metricas: new Set(t.summary.metrics) }))
    .sort((a, b) => a.en.localeCompare(b.en) || a.id.localeCompare(b.id));
}
/** «26 dic» o, si ese día hubo dos, «26 dic, 13:06». */
export const cuandoFue = ({ dia, hora }: Pick<Toma, 'dia' | 'hora'>, hoy: string): string => `${elDiaCivil(dia, hoy)}${hora ? `, ${hora}` : ''}`;
/** La última de cada día: donde va una fecha escrita, dos del mismo día la pondrían dos veces. */
export const unaPorDia = <T>(tomas: readonly T[], dia: (t: T) => string): T[] => tomas.filter((t, i) => i === tomas.length - 1 || dia(tomas[i + 1]!) !== dia(t));

/** Las que tienen algo de eso: una toma que fue solo de peso no dice nada en la figura. */
export const conAlgoDe = (tomas: readonly Toma[], medidas: readonly Medida[]): Toma[] => tomas.filter((t) => medidas.some((m) => enLaToma(m, t.id).tipo !== 'falta'));

// ─── Las medidas ──────────────────────────────────────────────────────────────────────────────

export const FAMILIAS = ['basicas', 'perimetros', 'pliegues', 'diametros', 'calculos'] as const;
export type Familia = (typeof FAMILIAS)[number];
export const FAMILIA: Readonly<Record<Familia, string>> = { basicas: 'Lo básico', perimetros: 'Perímetros', pliegues: 'Pliegues', diametros: 'Diámetros', calculos: 'Lo que se calcula' };

/** El valor de una medida en una toma. */
export interface Punto {
  readonly toma: string;
  readonly dia: string;
  /** Solo si ese día hubo otra toma. */
  readonly hora: string | null;
  readonly en: string;
  readonly valor: number;
  readonly corregido: boolean;
  /** Lo dijo la persona: no lo midió un profesional. */
  readonly reportado: boolean;
}

/** Uno que no se compara con los demás, y cómo se tomó: «ISAK, perfil completo · cm». */
export interface DeOtraManera extends Punto {
  readonly unidad: string;
  readonly manera: string;
}

export interface Medida {
  readonly clave: string;
  readonly familia: Familia;
  /** Como se la nombra en una lista donde conviven todas: «Cintura», «Pliegue tricipital», «Diámetro del codo». */
  readonly nombre: string;
  /** El nombre entero del catálogo. */
  readonly completo: string;
  /** De algo que se calcula, con qué método. */
  readonly metodo: string | null;
  /** Vacía si no lleva: un índice. */
  readonly unidad: string;
  readonly decimales: number;
  /** Las que se comparan con la última, de la más vieja a la más nueva. Nunca está vacía. */
  readonly puntos: readonly Punto[];
  /** Con qué protocolo, qué método y en qué unidad se tomaron esas. */
  readonly manera: string;
  /** Las que se tomaron con otro protocolo, otro método u otra unidad. */
  readonly deOtraManera: readonly DeOtraManera[];
  /** Todas, y cómo se llama cada manera: para mirarla desde una toma que se hizo distinto. */
  readonly todas: readonly Observacion[];
  readonly maneras: ReadonlyMap<string, string>;
  /** Las tomas donde se midió y acá no hay un valor, con el porqué. En las demás que faltan, no se midió. */
  readonly sinValor: ReadonlyMap<string, PorQueFalta>;
}
type Observacion = ObservacionDeLaToma & { readonly hora: string | null };
/** `anulada`: se midió y después se anuló. */
export type PorQueFalta = 'anulada';
/** Lo que se escribe donde iría el número, y lo que oye quien no lo ve. */
export const SIN_DATO: Readonly<Record<PorQueFalta | 'sin-medir', { readonly corto: string; readonly dicho: string }>> = {
  'sin-medir': { corto: 'sin dato', dicho: 'no se midió en esa toma' },
  anulada: { corto: 'anulada', dicho: 'se midió y se anuló' },
};

/** En qué orden van dentro de su familia: las que más se miran primero y, las demás, como en el catálogo. */
const PRIMERO = ['peso', 'perimetro-cintura', 'perimetro-cadera', 'perimetro-muslo', 'perimetro-brazo-relajado', 'perimetro-brazo-flexionado', 'perimetro-pantorrilla'];
const puesto = (clave: string): number => (PRIMERO.includes(clave) ? PRIMERO.indexOf(clave) : PRIMERO.length);
const enOrden = (a: string, b: string): number => puesto(a) - puesto(b) || compararPorCatalogo(a, b);

const DE_CADA_FAMILIA: Readonly<Record<string, Familia>> = { MASA_Y_ESTATURA: 'basicas', OTRAS: 'basicas', PLIEGUES: 'pliegues', PERIMETROS: 'perimetros', DIAMETROS: 'diametros' };
/** De qué familia es una medida del catálogo. Lo que no está ahí se calculó. */
export const familiaDe = (clave: string): Familia => DE_CADA_FAMILIA[FAMILIA_DE_METRICA[clave] ?? ''] ?? 'calculos';

/** Los que el catálogo nombra más largo de lo que hace falta en una lista. */
const EN_CORTO: Readonly<Record<string, string>> = {
  edad: 'Edad',
  'perimetro-brazo-flexionado': 'Brazo flexionado',
  'perimetro-muslo-gluteo': 'Muslo, bajo el glúteo',
  'diametro-humero': 'Diámetro del codo',
  'diametro-biestiloideo': 'Diámetro de la muñeca',
  'diametro-femur': 'Diámetro de la rodilla',
  'diametro-biacromial': 'Diámetro de hombros',
  'diametro-biiliocrestal': 'Diámetro de crestas ilíacas',
  imc: 'Índice de masa corporal',
};
/** «Grasa corporal (Durnin y Womersley, Siri)»: el nombre, y con qué se calculó. */
function partido(completo: string): { readonly nombre: string; readonly metodo: string | null } {
  const con = /^(.+?) \((.+)\)$/.exec(completo);
  return con ? { nombre: con[1]!, metodo: con[2]! } : { nombre: completo, metodo: null };
}
export function comoSeLlama(clave: string): { readonly nombre: string; readonly completo: string; readonly metodo: string | null } {
  const completo = nombreDeMetrica(clave);
  const familia = familiaDe(clave);
  if (familia === 'calculos') return { ...partido(completo), completo };
  return { nombre: EN_CORTO[clave] ?? (familia === 'perimetros' ? nombreCortoDeMetrica(clave) : completo), completo, metodo: null };
}

/** El nombre debajo del de su familia: «Pliegue del muslo» es «Muslo» entre los pliegues. */
export const enSuFamilia = ({ nombre }: Pick<Medida, 'nombre'>): string => nombre.replace(/^(Pliegue|Diámetro) (de la |de las |de los |del |de )?/, '').replace(/^./, (l) => l.toUpperCase());

/** Cuántos decimales trae el que más trae, hasta tres: así «58» se escribe «58,0» al lado de «54,5». */
const decimalesDe = (valores: readonly number[]): number => Math.min(3, Math.max(0, ...valores.map((v) => (String(Number(v.toPrecision(12))).split('.')[1] ?? '').length)));

/** Los símbolos del catálogo se muestran tal cual; un índice no lleva unidad. */
export const unidadALaVista = (unidad: string): string => (unidad === UNIDAD_ADIMENSIONAL ? '' : unidad);

const punto = (o: Observacion): Punto => ({ toma: o.evaluacionId, dia: o.fecha, hora: o.hora, en: o.en, valor: o.valor, corregido: o.corregido, reportado: o.clase === 'REPORTED' });

/** Por qué una toma no tiene valor de algo que ahí se midió. */
function losSinValor(clave: string, conValor: readonly ObservacionDeLaToma[], tomas: readonly Toma[]): Map<string, PorQueFalta> {
  const conSuValor = new Set(conValor.map((o) => o.evaluacionId));
  return new Map(tomas.filter((t) => t.metricas.has(clave) && !conSuValor.has(t.id)).map((t) => [t.id, 'anulada']));
}

/** Cómo se llama cada manera de tomar una medida, por lo que es: la misma clave que arma `observacionesDeLasTomas`. */
function lasManeras(evolucion: readonly DatosDeLaEvolucion[], clave: string): Map<string, string> {
  const grupos = evolucion
    .flatMap((r) => r.metrics.filter((m) => m.metricCode === clave).flatMap((m) => m.comparability.groups))
    .map((g) => ({ ...g, comparabilityGroup: `${g.protocolVersionId}|${g.methodVersionId ?? ''}|${g.unit}` }));
  return new Map(grupos.map((g) => [g.comparabilityGroup, nombreDelGrupo(g, grupos)]));
}

/** La medida, comparando las que se tomaron de una manera. Las demás van aparte. */
function comparando(m: Omit<Medida, 'unidad' | 'decimales' | 'puntos' | 'manera' | 'deOtraManera'>, manera: string): Medida {
  const iguales = m.todas.filter((o) => o.comparable === manera);
  return {
    ...m,
    unidad: unidadALaVista(iguales[0]!.unidad),
    decimales: decimalesDe(iguales.map((o) => o.valor)),
    puntos: iguales.map(punto),
    manera: m.maneras.get(manera) ?? '',
    deOtraManera: m.todas.filter((o) => o.comparable !== manera).map((o) => ({ ...punto(o), unidad: unidadALaVista(o.unidad), manera: m.maneras.get(o.comparable) ?? '' })),
  };
}
/** La medida como se ve desde una toma: se compara con las que se tomaron igual que esa, aunque después se haya cambiado de manera. */
export function vistaDesde(m: Medida, tomaId: string): Medida {
  const suya = m.puntos.some((p) => p.toma === tomaId) ? undefined : m.todas.find((o) => o.evaluacionId === tomaId);
  return suya ? comparando(m, suya.comparable) : m;
}

/** Todas las medidas que hay, y lo que se calculó con ellas. La edad no va: no es algo que se siga en el tiempo. */
export function lasMedidas(evolucion: readonly DatosDeLaEvolucion[], tomas: readonly Toma[]): Medida[] {
  const [porClave, horas] = [new Map<string, Observacion[]>(), new Map(tomas.map((t) => [t.id, t.hora ?? null]))];
  for (const o of observacionesDeLasTomas(evolucion)) if (o.metrica !== 'edad') porClave.set(o.metrica, [...(porClave.get(o.metrica) ?? []), { ...o, hora: horas.get(o.evaluacionId) ?? null }]);
  return [...porClave]
    .map(([clave, todas]) => comparando({ clave, familia: familiaDe(clave), ...comoSeLlama(clave), todas, maneras: lasManeras(evolucion, clave), sinValor: losSinValor(clave, todas, tomas) }, todas[todas.length - 1]!.comparable))
    .sort((a, b) => FAMILIAS.indexOf(a.familia) - FAMILIAS.indexOf(b.familia) || enOrden(a.clave, b.clave));
}

/** Con qué método se calculó, dicho entero («Durnin y Womersley, mujeres · Siri»). */
export const metodoEntero = (id: string): string | null => nombreDeMetodo(id);

/** Las de una familia o, sin elegir, todo lo que se midió: lo que se calcula tiene su lugar aparte. */
export const lasDe = (medidas: readonly Medida[], familia: Familia | null): Medida[] => medidas.filter((m) => (familia === null ? m.familia !== 'calculos' : m.familia === familia));

// ─── Un valor y cuánto cambió ─────────────────────────────────────────────────────────────────

export const elValor = (m: Pick<Medida, 'decimales'>, valor: number): string => numeroConPrecision(valor, m.decimales);
/** «63,5 kg», con el espacio que no se corta. */
export const conUnidad = (m: Pick<Medida, 'decimales' | 'unidad'>, valor: number): string => `${elValor(m, valor)}${m.unidad ? `\u00a0${m.unidad}` : ''}`;

export interface Cambio {
  readonly de: Punto;
  readonly a: Punto;
  readonly delta: number;
  readonly dias: number;
}

export const entre = (de: Punto, a: Punto): Cambio => ({ de, a, delta: Number((a.valor - de.valor).toPrecision(12)) || 0, dias: diasEntreFechas(de.dia, a.dia) });
/** Desde la primera, desde un día o, con `hasta`, solo hasta ese. `null`: hay una sola, no hay qué restar. */
export function cambio({ puntos }: Pick<Medida, 'puntos'>, desde: string | null = null, hasta: string | null = null): Cambio | null {
  const suyos = puntos.filter((p) => (desde === null || p.dia >= desde) && (hasta === null || p.en <= hasta));
  return suyos.length < 2 ? null : entre(suyos[0]!, suyos[suyos.length - 1]!);
}
/** «−8,0», «+0,4», «igual». */
export const laResta = (m: Pick<Medida, 'decimales'>, delta: number): string => (delta === 0 ? 'igual' : `${delta > 0 ? '+' : '−'}${numeroConPrecision(Math.abs(delta), m.decimales)}`);
/** «8,0 kg menos», para decirlo entero. Lo que ya es un porcentaje se resta en puntos: «6,1 % menos» se leería como una parte del valor. */
export const laRestaDicha = (m: Pick<Medida, 'decimales' | 'unidad'>, delta: number): string => (delta === 0 ? 'igual' : `${conUnidad(m.unidad === '%' ? { ...m, unidad: 'puntos' } : m, Math.abs(delta))} ${delta > 0 ? 'más' : 'menos'}`);

/** «12 semanas», «7 meses», «un año», «un año y 4 meses»: cuánto hay entre dos tomas, en la medida en que se habla de eso. */
export function enCuanto(dias: number): string {
  if (dias < 14) return dias === 1 ? 'un día' : `${dias} días`;
  if (dias < 120) return `${Math.round(dias / 7)} semanas`;
  const meses = Math.round(dias / 30.4375);
  if (meses < 12) return `${meses} meses`;
  const [anios, resto] = [Math.floor(meses / 12), meses % 12];
  return `${anios === 1 ? 'un año' : `${anios} años`}${resto === 0 ? '' : ` y ${resto === 1 ? 'un mes' : `${resto} meses`}`}`;
}
/** «en el año», «en 12 semanas»: al lado de una resta. */
export const enEseTiempo = (dias: number): string => (dias === 0 ? 'el mismo día' : enCuanto(dias) === 'un año' ? 'en el año' : `en ${enCuanto(dias)}`);

// ─── Cómo viene ───────────────────────────────────────────────────────────────────────────────

/** Desde cuándo se mira, contando para atrás desde la última toma: el día de hoy no agrega nada si no hubo una toma hoy. */
export const DESDES = ['3m', '6m', '1a', 'todo'] as const;
export type Desde = (typeof DESDES)[number];
export const DESDE: Readonly<Record<Desde, string>> = { '3m': '3 meses', '6m': '6 meses', '1a': 'Un año', todo: 'Desde la primera' };
const DIAS_DE: Readonly<Record<Exclude<Desde, 'todo'>, number>> = { '3m': 91, '6m': 183, '1a': 365 };
/** Una toma que se hizo unos días antes de cumplirse el plazo es la de ese plazo: nadie va justo el mismo día. */
const DE_MAS = 14;

export function desdeCuando(tomas: readonly Pick<Toma, 'dia'>[], desde: Desde): string | null {
  const ultima = tomas[tomas.length - 1]?.dia;
  if (!ultima || desde === 'todo') return null;
  const d = new Date(`${ultima}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - DIAS_DE[desde] - DE_MAS);
  return d.toISOString().slice(0, 10);
}
/** Los plazos que dicen algo distinto con lo que hay: con tres meses de tomas, «Un año» es lo mismo que «Desde la primera». */
export function desdesQueHay(tomas: readonly Pick<Toma, 'dia'>[]): Desde[] {
  const cuantas = (d: Desde): number => {
    const de = desdeCuando(tomas, d);
    return tomas.filter((t) => de === null || t.dia >= de).length;
  };
  return DESDES.filter((d) => d === 'todo' || (cuantas(d) >= 2 && cuantas(d) < tomas.length));
}
/** Sin elegir: el último año o, si hay menos, todo. */
export const desdePorOmision = (tomas: readonly Pick<Toma, 'dia'>[]): Desde => (desdesQueHay(tomas).includes('1a') ? '1a' : 'todo');

/** Unas fechas propias: de un día a otro, con los dos adentro. */
export interface Rango {
  readonly desde: string;
  readonly hasta: string;
}
export const alDerecho = ({ desde, hasta }: Rango): Rango => (desde > hasta ? { desde: hasta, hasta: desde } : { desde, hasta });
/** De cuándo a cuándo se mira. `plazo`: cuál de los de siempre; `null` si son unas fechas propias. */
export interface Tiempo {
  readonly plazo: Desde | null;
  readonly desde: string | null;
  readonly hasta: string | null;
}
export const enElTiempo = ({ desde, hasta }: Pick<Tiempo, 'desde' | 'hasta'>, dia: string): boolean => (desde === null || dia >= desde) && (hasta === null || dia <= hasta);
/** Unas fechas propias sin ninguna toma adentro no se usan: va lo de siempre. */
export function elTiempo(tomas: readonly Pick<Toma, 'dia'>[], { desde, rango }: Pick<Mirando, 'desde' | 'rango'>): Tiempo {
  if (rango && tomas.some((t) => enElTiempo(rango, t.dia))) return { plazo: null, ...rango };
  const plazo = desde !== null && desdesQueHay(tomas).includes(desde) ? desde : desdePorOmision(tomas);
  return { plazo, desde: desdeCuando(tomas, plazo), hasta: null };
}
/** «Del 4 abr al 18 oct». */
export const elRangoDicho = ({ desde, hasta }: Rango, hoy: string): string => (desde === hasta ? `El ${elDiaCivil(desde, hoy)}` : `Del ${elDiaCivil(desde, hoy)} al ${elDiaCivil(hasta, hoy)}`);
export const lasQueCaen = (cuantas: number, rango: Rango, hoy: string): string => `${elRangoDicho(rango, hoy)} ${cuantas === 0 ? 'no hay ninguna toma' : cuantas === 1 ? 'hay 1 toma' : `hay ${cuantas} tomas`}.`;
/** Las medidas como se veían ese día: lo de después no está, y se comparan como se tomaban entonces. */
export const hastaElDia = (medidas: readonly Medida[], hasta: string | null): readonly Medida[] =>
  hasta === null
    ? medidas
    : medidas.flatMap((m) => {
        const todas = m.todas.filter((o) => o.fecha <= hasta);
        return todas.length === 0 ? [] : [todas.length === m.todas.length ? m : comparando({ ...m, todas }, todas[todas.length - 1]!.comparable)];
      });

/** Las cuatro que abren «Cómo viene»; de las que no tomó, la que sigue. */
const LAS_QUE_ABREN = ['peso', 'perimetro-cintura', 'perimetro-cadera', 'perimetro-muslo', 'perimetro-brazo-relajado', 'perimetro-brazo-flexionado', 'perimetro-pecho', 'perimetro-abdomen', 'perimetro-pantorrilla'];
/** Con una elegida en el cuerpo que no está entre ellas, entra en el lugar de la última. */
export function lasPrimeras(medidas: readonly Medida[], elegida: string | null, cuantas = 4): Medida[] {
  const lugar = (m: Medida): number => (LAS_QUE_ABREN.includes(m.clave) ? LAS_QUE_ABREN.indexOf(m.clave) : LAS_QUE_ABREN.length);
  const midio = lasDe(medidas, null).filter((m) => m.clave !== 'talla');
  const primeras = [...midio].sort((a, b) => lugar(a) - lugar(b)).slice(0, cuantas);
  const suya = midio.find((m) => m.clave === elegida);
  return suya && !primeras.includes(suya) ? [...primeras.slice(0, cuantas - 1), suya] : primeras;
}

/** Un pedazo de una frase: lo fuerte es adonde llegó. */
export interface Pedazo {
  readonly texto: string;
  readonly fuerte?: boolean;
}
const EN_LA_FRASE: Readonly<Record<string, string>> = { peso: 'el peso', 'perimetro-cintura': 'la cintura', 'perimetro-cadera': 'la cadera', 'perimetro-muslo': 'el muslo' };
/** «En un año, el peso pasó de 71,5 a 63,5 kg y la cintura, de 84,3 a 74,7 cm.» Con unas fechas propias (`hasta`), dice cuáles. */
export function laFrase(medidas: readonly Medida[], desde: string | null, hoy: string, hasta: string | null = null): Pedazo[] {
  const suyas = Object.keys(EN_LA_FRASE).flatMap((clave) => medidas.filter((m) => m.clave === clave));
  const conCambio = suyas.flatMap((m) => {
    const c = cambio(m, desde);
    return c ? [{ m, c }] : [];
  });
  if (conCambio.length === 0) {
    const una = suyas[0] ?? medidas[0];
    if (!una) return [];
    const p = una.puntos[una.puntos.length - 1]!;
    return [{ texto: `El ${elDiaCivil(p.dia, hoy)}, ${EN_LA_FRASE[una.clave] ?? una.nombre.toLowerCase()} dio ` }, { texto: conUnidad(una, p.valor), fuerte: true }, { texto: hasta === null ? '. Con otra toma se ve cuánto cambió.' : '. En esas fechas no hay otra con que compararlo.' }];
  }
  const { m: uno, c: suyo } = conCambio[0]!;
  // Las dos hablan del mismo tiempo: si la otra empezó otro día, no entra en la misma frase.
  const otro = conCambio.slice(1).find((x) => x.c.de.dia === suyo.de.dia && x.c.a.dia === suyo.a.dia);
  const paso = (m: Medida, c: Cambio, sigue: boolean): Pedazo[] =>
    c.delta === 0
      ? [{ texto: `${EN_LA_FRASE[m.clave]} quedó en ` }, { texto: conUnidad(m, c.a.valor), fuerte: true }]
      : [{ texto: `${EN_LA_FRASE[m.clave]}${sigue ? ',' : ' pasó'} de ${elValor(m, c.de.valor)} a ` }, { texto: conUnidad(m, c.a.valor), fuerte: true }];
  return [
    { texto: suyo.dias === 0 ? 'En el mismo día, ' : `${hasta === null ? `En ${enCuanto(suyo.dias)}` : elRangoDicho({ desde: suyo.de.dia, hasta: suyo.a.dia }, hoy)}, ` },
    ...paso(uno, suyo, false),
    ...(otro ? [{ texto: ' y ' }, ...paso(otro.m, otro.c, suyo.delta !== 0 && otro.c.delta !== 0)] : []),
    { texto: '.' },
  ];
}

// ─── El tiempo, de costado ────────────────────────────────────────────────────────────────────

/** El tiempo que se dibuja: de la primera toma que se mira a la última. */
export interface Eje {
  readonly desde: string;
  readonly hasta: string;
}
export const elEje = (tomas: readonly Pick<Toma, 'dia'>[]): Eje => ({ desde: tomas[0]?.dia ?? '', hasta: tomas[tomas.length - 1]?.dia ?? '' });
/** Dónde cae un día, de 0 a 1. Con una sola toma, en el medio. */
export function lugarDelDia({ desde, hasta }: Eje, dia: string): number {
  const largo = diasEntreFechas(desde, hasta);
  return largo <= 0 ? 0.5 : Math.min(1, Math.max(0, diasEntreFechas(desde, dia) / largo));
}

const MES = new Intl.DateTimeFormat('es-AR', { month: 'short', timeZone: 'UTC' });
/** Los comienzos de mes que caen adentro: el nombre va desde su marca. El de enero dice el año. Si no entran, de a dos, de a tres… */
export function losMeses({ desde, hasta }: Eje, cuantosEntran = 14): { readonly dia: string; readonly texto: string; readonly en: number }[] {
  if (!desde || diasEntreFechas(desde, hasta) < 20) return [];
  const meses: { dia: string; texto: string; en: number }[] = [];
  const d = new Date(`${desde.slice(0, 7)}-01T12:00:00Z`);
  for (d.setUTCMonth(d.getUTCMonth() + 1); d.toISOString().slice(0, 10) <= hasta; d.setUTCMonth(d.getUTCMonth() + 1)) {
    const dia = d.toISOString().slice(0, 10);
    meses.push({ dia, texto: dia.slice(5, 7) === '01' ? dia.slice(0, 4) : MES.format(d).replace('.', ''), en: lugarDelDia({ desde, hasta }, dia) });
  }
  const cada = [1, 2, 3, 6, 12].find((n) => Math.ceil(meses.length / n) <= cuantosEntran) ?? 12;
  if (cada === 1) return meses;
  // De a varios, enero siempre está: es el que dice el año.
  return meses.filter((m) => (Number(m.dia.slice(5, 7)) - 1) % cada === 0);
}

/** De las tomas, hasta `cuantas` con su fecha escrita: la primera, la última y las del medio que queden más parejas. */
export function conFechaEscrita<T>(tomas: readonly T[], cuantas: number): T[] {
  if (tomas.length <= cuantas) return [...tomas];
  if (cuantas <= 1) return tomas.slice(-1);
  return Array.from({ length: cuantas }, (_, i) => tomas[Math.round((i * (tomas.length - 1)) / (cuantas - 1))]!);
}

/**
 * Lo mismo, sobre una línea de tiempo: las tomas no están parejas, así que se mira el lugar de cada una y ninguna fecha pisa a otra. La
 * primera empieza y la última termina en su marca (`borde`); las del medio van centradas. Si no entran ni esas dos, queda la última.
 */
export function conFechaQueEntra<T>(tomas: readonly T[], en: (t: T) => number, { fecha, borde, hasta }: { readonly fecha: number; readonly borde: number; readonly hasta: number }): T[] {
  if (tomas.length < 2) return [...tomas];
  const [primera, ultima, delMedio] = [tomas[0]!, tomas[tomas.length - 1]!, tomas.slice(1, -1)];
  const [inicio, fin] = [en(primera), en(ultima)];
  const entran = (medio: readonly T[]): boolean => {
    const puntas = [inicio - borde + fecha, ...medio.flatMap((t) => [en(t) - fecha / 2, en(t) + fecha / 2]), fin + borde - fecha];
    return puntas.every((p, i) => i % 2 === 1 || p <= puntas[i + 1]!);
  };
  for (let cuantas = Math.min(hasta, tomas.length); cuantas > 2; cuantas -= 1) {
    const buscados = Array.from({ length: cuantas - 2 }, (_, i) => inicio + ((i + 1) * (fin - inicio)) / (cuantas - 1));
    const medio = [...new Set(buscados.map((x) => delMedio.reduce((a, b) => (Math.abs(en(b) - x) < Math.abs(en(a) - x) ? b : a))))];
    if (entran(medio)) return [primera, ...medio, ultima];
  }
  return entran([]) ? [primera, ultima] : [ultima];
}

/**
 * Los dos extremos de la escala de una medida. Cada una va en la suya, y para que lo que casi no se mueve se vea así, la escala abarca
 * al menos la vigésima parte del valor: si no, dos milímetros de talla llenarían el renglón.
 */
const LO_MENOS = 0.05;
export function laEscala(valores: readonly number[]): { readonly abajo: number; readonly arriba: number } {
  const [min, max] = [Math.min(...valores), Math.max(...valores)];
  const falta = Math.max(0, Math.max(Math.abs(max), Math.abs(min)) * LO_MENOS - (max - min)) / 2 || (max === min ? 0.5 : 0);
  return { abajo: min - falta, arriba: max + falta };
}

/** Los valores que se dibujan en un tiempo: solo los que se comparan, y los de otra manera si van en la misma unidad. */
export function enElDibujo(m: Medida, eje: Eje): { readonly puntos: readonly Punto[]; readonly deOtraManera: readonly Punto[] } {
  const adentro = (p: Punto): boolean => p.dia >= eje.desde && p.dia <= eje.hasta;
  return { puntos: m.puntos.filter(adentro), deOtraManera: m.deOtraManera.filter((p) => p.unidad === m.unidad && adentro(p)) };
}

/** Si entre dos valores seguidos hubo otro día con una toma que no trae esa medida: ese tramo va punteado. */
export const faltaEnElMedio = (tomas: readonly Pick<Toma, 'dia'>[], a: Punto, b: Punto): boolean => tomas.some((t) => t.dia > a.dia && t.dia < b.dia);

/** Una medida en dos tomas: qué dio en cada una y, si se tomaron igual, cuánto cambió. */
export interface Par {
  readonly medida: Medida;
  readonly antes: EnLaToma;
  readonly despues: EnLaToma;
  readonly cambio: Cambio | null;
}
/** Todas las que se midieron en alguna de las dos. */
export const deATomas = (medidas: readonly Medida[], contra: string, mirada: string): Par[] =>
  medidas.flatMap((m) => {
    const medida = vistaDesde(m, mirada);
    const [antes, despues] = [enLaToma(medida, contra), enLaToma(medida, mirada)];
    if (antes.tipo === 'falta' && despues.tipo === 'falta') return [];
    return [{ medida, antes, despues, cambio: contra !== mirada && antes.tipo === 'valor' && despues.tipo === 'valor' ? entre(antes.punto, despues.punto) : null }];
  });

/** Por qué no hay resta, si las dos tomas la tienen. */
export const sinResta = (p: Par): string => (p.cambio || p.antes.tipo === 'falta' || p.despues.tipo === 'falta' ? '' : 'de otra manera');
/** «74,7 cm; 9,6 cm menos que el 14 dic 2025». */
export function enPalabras(p: Par, hoy: string): string {
  if (p.despues.tipo === 'falta') return SIN_DATO[p.despues.porQue].dicho;
  const ahora = conUnidad(p.medida, p.despues.punto.valor);
  return p.cambio ? `${ahora}; ${laRestaDicha(p.medida, p.cambio.delta)} que el ${cuandoFue(p.cambio.de, hoy)}` : ahora;
}

/** Qué tiene una medida en una toma. */
export type EnLaToma = { readonly tipo: 'valor'; readonly punto: Punto } | { readonly tipo: 'de-otra-manera'; readonly punto: DeOtraManera } | { readonly tipo: 'falta'; readonly porQue: PorQueFalta | 'sin-medir' };
export function enLaToma(m: Medida, tomaId: string): EnLaToma {
  const suyo = m.puntos.find((p) => p.toma === tomaId);
  if (suyo) return { tipo: 'valor', punto: suyo };
  const otro = m.deOtraManera.find((p) => p.toma === tomaId);
  return otro ? { tipo: 'de-otra-manera', punto: otro } : { tipo: 'falta', porQue: m.sinValor.get(tomaId) ?? 'sin-medir' };
}
/** El valor anterior que se compara con el de esa toma. */
export const elAnterior = (m: Medida, tomaId: string): Punto | null => {
  const i = m.puntos.findIndex((p) => p.toma === tomaId);
  return i > 0 ? m.puntos[i - 1]! : null;
};

// ─── La figura ────────────────────────────────────────────────────────────────────────────────

/** Si los métodos con que se calculó son de un solo sexo: es lo único que las tomas dicen de la figura. */
export function figuraDeLosMetodos(evolucion: readonly DatosDeLaEvolucion[]): SexoDeLaLamina | null {
  const nombres = evolucion.flatMap((r) => r.metrics.flatMap((m) => m.comparability.groups.map((g) => nombreDeMetodo(g.methodVersionId) ?? '')));
  const [hombre, mujer] = [nombres.some((n) => /\bhombres\b/.test(n)), nombres.some((n) => /\bmujeres\b/.test(n))];
  return hombre === mujer ? null : hombre ? 'HOMBRE' : 'MUJER';
}

// ─── Lo que dice la dirección ─────────────────────────────────────────────────────────────────

export const FORMAS = ['tiempo', 'numeros', 'cuerpo'] as const;
export type Forma = (typeof FORMAS)[number];
/** Las maneras de mirar las fotos. */
export const MANERAS = ['lado', 'cortina', 'fundido', 'tiempo', 'poses'] as const;
export type Manera = (typeof MANERAS)[number];
/** En los cálculos: cómo se lee de qué está hecho el peso. */
export const EN_QUE = ['kilos', 'porcentaje', 'numeros'] as const;
export type EnQue = (typeof EN_QUE)[number];
export const MANERA: Readonly<Record<Manera, string>> = { lado: 'Lado a lado', cortina: 'Cortina', fundido: 'Fundido', tiempo: 'En el tiempo', poses: 'Las tres poses' };
export const FORMA: Readonly<Record<Forma, string>> = { tiempo: 'En el tiempo', numeros: 'En números', cuerpo: 'En el cuerpo' };

/** Lo que se está mirando. La toma abierta va aparte (`toma`): la maneja `useEnLaDireccion`. */
export interface Mirando {
  readonly persona: string;
  readonly vista: string;
  readonly forma: Forma;
  readonly familia: Familia | null;
  /** `null`: sin elegir. */
  readonly desde: Desde | null;
  /** Unas fechas propias, en vez de un plazo. Van en `desde` y `hasta`. */
  readonly rango: Rango | null;
  readonly medida: string | null;
  /** Dos tomas que se comparan en el cuerpo: la que se mira y contra cuál. `null`: la última, y la primera. */
  readonly mirada: string | null;
  readonly contra: string | null;
  /** En las fotos: cómo se miran, qué pose y de qué dos chequeos. */
  readonly como: Manera;
  readonly pose: PoseDeChequeo | null;
  readonly antes: string | null;
  readonly despues: string | null;
  /** En los cálculos: en qué se leen y con qué ecuaciones. `null`: sin elegir. `mirada` es la toma, y `contra`, con cuál se compara. */
  readonly en: EnQue;
  readonly grasa: string | null;
  readonly musculo: string | null;
  readonly conversion: 'brozek' | null;
  readonly ecuaciones: 'mujer' | 'hombre' | null;
}
const LA_PESTANA = PESTANAS.find((p) => p.clave === 'antropometria')!;
const una = <V extends string>(de: readonly V[], pedida: string | null): V | null => de.find((v) => v === pedida) ?? null;
const leerRango = (desde: string | null, hasta: string | null): Rango | null => (esFechaCivil(desde) && esFechaCivil(hasta) ? alDerecho({ desde, hasta }) : null);

export const leerMirando = (p: { readonly get: (nombre: string) => string | null }): Mirando => ({
  persona: p.get('id') ?? '',
  vista: vistaDe(LA_PESTANA, p.get('vista')) ?? 'como-viene',
  forma: una(FORMAS, p.get('forma')) ?? 'tiempo',
  familia: una(FAMILIAS, p.get('familia')),
  desde: una(DESDES, p.get('desde')),
  rango: leerRango(p.get('desde'), p.get('hasta')),
  medida: p.get('medida') || null,
  mirada: p.get('mirada') || null,
  contra: p.get('contra') || null,
  como: una(MANERAS, p.get('como')) ?? 'lado',
  pose: una(POSES_DE_CHEQUEO, p.get('pose')),
  antes: p.get('antes') || null,
  despues: p.get('despues') || null,
  en: una(EN_QUE, p.get('en')) ?? 'kilos',
  grasa: p.get('grasa') || null,
  musculo: p.get('musculo') || null,
  conversion: una(['brozek'], p.get('conversion')),
  ecuaciones: una(['mujer', 'hombre'], p.get('ecuaciones')),
});
export function hrefDeMirando({ persona, vista, forma, familia, desde, rango, medida, mirada, contra, como, pose, antes, despues, en, grasa, musculo, conversion, ecuaciones }: Mirando, toma: string | null = null): string {
  const enTomas = vista === 'tomas';
  const conMirada = (enTomas && forma === 'cuerpo') || vista === 'calculos';
  return hrefDeFicha(persona, 'antropometria', vista, {
    ...(enTomas && forma !== 'tiempo' ? { forma } : {}),
    ...(enTomas && familia ? { familia } : {}),
    ...(rango ?? (desde ? { desde } : {})),
    ...(medida ? { medida } : {}),
    ...(conMirada && mirada ? { mirada } : {}),
    ...(conMirada && contra ? { contra } : {}),
    ...(vista === 'fotos' ? { ...(como !== 'lado' ? { como } : {}), ...(pose ? { pose } : {}), ...(antes ? { antes } : {}), ...(despues ? { despues } : {}) } : {}),
    ...(vista === 'calculos' ? { ...(en !== 'kilos' ? { en } : {}), ...(grasa ? { grasa } : {}), ...(musculo ? { musculo } : {}), ...(conversion ? { conversion } : {}), ...(ecuaciones ? { ecuaciones } : {}) } : {}),
    ...(toma ? { toma } : {}),
  });
}
