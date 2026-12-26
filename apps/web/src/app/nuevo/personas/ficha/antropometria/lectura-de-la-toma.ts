/**
 * Una toma abierta: sus medidas en renglones, cómo se tomó y qué pasó después con cada una, sin React
 * (`test/nuevo-antropo-medidas.test.mjs`).
 *
 * El detalle (API-ANT-04) tarda un momento más que el resto. Mientras llega, los renglones salen de la evolución que ya está leída, y
 * cuando llega mandan los suyos: trae también lo anulado, la edad y dos mediciones de lo mismo, si las hubo.
 */
import {
  compararPorCatalogo,
  COPY_ANTROPOMETRIA,
  ETIQUETA_DE_ORIGEN,
  excepcionesDeLaMedicion,
  fechaCivil,
  historiaDeLaMedicion,
  numero,
  resumenDeLaToma,
  type ClaseDeMarca,
  type EvaluacionAntropometricaApi,
  type Medicion,
} from '@be/domain';
import { horaEnZona } from '../../../../../lib/formato';
import { elDiaCivil } from '../../lectura';
import { cambio, comoSeLlama, elAnterior, elValor, enLaToma, entre, familiaDe, FAMILIAS, laRestaDicha, unidadALaVista, type Cambio, type Familia, type Medida, type Toma } from './lectura';

export interface Renglon {
  /** Una por medición: si se midió dos veces lo mismo, van las dos. */
  readonly id: string;
  readonly clave: string;
  readonly familia: Familia;
  readonly nombre: string;
  readonly completo: string;
  /** Lo que rige, sin su unidad y con los decimales de su serie. `null`: no hay un valor que valga. */
  readonly valor: string | null;
  readonly unidad: string;
  readonly anulada: boolean;
  /** «Corregida», «Anulada», «Reportado»: solo lo que se sale de lo común. */
  readonly marcas: readonly { readonly clase: ClaseDeMarca; readonly texto: string }[];
  /** Su serie, si se sigue en el tiempo. */
  readonly medida: Medida | null;
  readonly desdeLaAnterior: Cambio | null;
  readonly desdeLaPrimera: Cambio | null;
  /** Las de antes se tomaron con otro protocolo, otro método u otra unidad: hay, y no se restan. */
  readonly deOtraManera: boolean;
}

/** Cuánto cambió hasta esa toma. La medida va vista desde ella (`vistaDesde`): así se compara con las que se tomaron igual. */
export function losCambios(medida: Medida | null, tomaId: string): Pick<Renglon, 'desdeLaAnterior' | 'desdeLaPrimera' | 'deOtraManera'> {
  const hay = medida ? enLaToma(medida, tomaId) : null;
  if (!medida || hay?.tipo !== 'valor') return { desdeLaAnterior: null, desdeLaPrimera: null, deOtraManera: hay?.tipo === 'de-otra-manera' };
  const antes = elAnterior(medida, tomaId);
  return { desdeLaAnterior: antes ? entre(antes, hay.punto) : null, desdeLaPrimera: cambio(medida, null, hay.punto.en), deOtraManera: antes === null && medida.deOtraManera.some((p) => p.en < hay.punto.en) };
}

export function losRenglones(medidas: readonly Medida[], tomaId: string, detalle: EvaluacionAntropometricaApi | null): Renglon[] {
  if (!detalle) {
    return medidas.flatMap((m): Renglon[] => {
      const hay = enLaToma(m, tomaId);
      if (m.familia === 'calculos' || hay.tipo === 'falta') return [];
      const unidad = hay.tipo === 'valor' ? m.unidad : hay.punto.unidad;
      return [{ id: m.clave, clave: m.clave, familia: m.familia, nombre: m.nombre, completo: m.completo, valor: escrito(m, hay.punto.valor), unidad, anulada: false, marcas: [], medida: m, ...losCambios(m, tomaId) }];
    });
  }
  const medidoYDicho = new Set(detalle.measurements.map((m) => m.dataClass)).size > 1;
  return [...detalle.measurements]
    .sort((a, b) => FAMILIAS.indexOf(familiaDe(a.metric)) - FAMILIAS.indexOf(familiaDe(b.metric)) || lugar(medidas, a.metric) - lugar(medidas, b.metric) || compararPorCatalogo(a.metric, b.metric) || a.recordedAt.localeCompare(b.recordedAt))
    .map((m): Renglon => {
      const medida = medidas.find((x) => x.clave === m.metric) ?? null;
      const anulada = m.condition === 'ANNULLED';
      return {
        id: m.measurementId,
        clave: m.metric,
        familia: familiaDe(m.metric),
        ...comoSeLlama(m.metric),
        valor: m.effectiveMagnitude ? escrito(medida, m.effectiveMagnitude.value) : null,
        unidad: unidadALaVista((m.effectiveMagnitude ?? m.magnitude).unit),
        anulada,
        marcas: [...(medidoYDicho && m.dataClass === 'REPORTED' ? [{ clase: 'reportado' as const, texto: 'La dijo la persona' }] : []), ...excepcionesDeLaMedicion(m)],
        medida,
        ...(anulada ? { desdeLaAnterior: null, desdeLaPrimera: null, deOtraManera: false } : losCambios(medida, tomaId)),
      };
    });
}
/** Con los decimales de su serie, si con esos entra entero: un valor nunca se redondea para que quede parejo. */
const escrito = (m: Medida | null, valor: number): string => (m && Number(valor.toFixed(m.decimales)) === Number(valor.toPrecision(12)) ? elValor(m, valor) : numero(valor));
/** El orden de las listas, para lo que se sigue en el tiempo; lo demás, después. */
const lugar = (medidas: readonly Medida[], clave: string): number => {
  const i = medidas.findIndex((m) => m.clave === clave);
  return i < 0 ? medidas.length : i;
};

// ─── Cómo se tomó ─────────────────────────────────────────────────────────────────────────────

export interface DatoDeLaToma {
  readonly nombre: string;
  readonly valor: string | null;
  readonly falta?: string;
}
const unoDe = (textos: readonly string[]): string => [...new Set(textos)].join(' y ');

export function comoSeTomo(t: EvaluacionAntropometricaApi, hoy: string, zona: string): DatoDeLaToma[] {
  const { protocolo, cuentas } = resumenDeLaToma(t.measurements);
  const mediciones = t.measurements.length;
  const referencias = t.measurements.flatMap((m) => (m.preparationReference ? [m.preparationReference] : []));
  const dia = (iso: string): string => elDiaCivil(fechaCivil(iso, zona), hoy);
  const repetidas = mediciones - new Set(t.measurements.map((m) => m.metric)).size;
  return [
    { nombre: 'Protocolo', valor: protocolo, falta: 'No lo dice' },
    { nombre: 'Cómo se obtuvo', valor: unoDe(t.measurements.map((m) => ETIQUETA_DE_ORIGEN[m.origin] ?? m.origin)) || null },
    { nombre: 'Cuándo', valor: `${dia(t.occurredAt)}, ${horaEnZona(t.occurredAt, zona)}` },
    { nombre: 'Quién', valor: t.author.displayName },
    { nombre: 'Se registró', valor: t.registeredAt ? `${dia(t.registeredAt)}, ${horaEnZona(t.registeredAt, zona)}` : null, falta: 'Todavía no' },
    {
      nombre: 'Mediciones',
      valor: [`${mediciones}`, cuentas.corregidas ? `${cuentas.corregidas} ${cuentas.corregidas === 1 ? 'corregida' : 'corregidas'}` : null, cuentas.anuladas > 0 ? `${cuentas.anuladas} ${cuentas.anuladas === 1 ? 'anulada' : 'anuladas'}` : null].filter(Boolean).join(', '),
    },
    // Quien mide dos veces busca acá las dos: el servidor guarda la que se cargó, y eso también es una respuesta.
    { nombre: 'Repeticiones', valor: repetidas > 0 ? `${repetidas} ${repetidas === 1 ? 'medida se tomó' : 'medidas se tomaron'} más de una vez` : null, falta: 'No se guardan: queda un valor por medida' },
    ...(referencias.length > 0 ? [{ nombre: 'De dónde se trajo', valor: unoDe(referencias) }] : []),
  ];
}

// ─── Lo que pasó después con una medida ───────────────────────────────────────────────────────

export interface Suceso {
  readonly id: string;
  readonly dia: string;
  readonly que: string;
  readonly valor: string | null;
  readonly motivo: string | null;
  readonly rige: boolean;
}
const quienFue = (verbo: string, propio: boolean, autor: string | null): string => (propio ? `La ${verbo}aste vos` : `La ${verbo}ó ${autor ?? 'otra cuenta'}`);

/** La historia de una medición, de lo más nuevo a lo más viejo. Nada se borra: el valor que se tomó queda siempre al final. */
export function suHistoria(m: Medicion, identidadId: string, hoy: string, zona: string): Suceso[] {
  return historiaDeLaMedicion(m, identidadId).map((e) => ({
    id: e.id,
    dia: elDiaCivil(fechaCivil(e.cuando, zona), hoy),
    que: e.tipo === 'ANULACION' ? quienFue('anul', e.propio, e.autor) : e.tipo === 'CORRECCION' ? corrigio(e.propio, e.autor) : m.corrections.length === 0 && !m.annulment ? 'Es el valor que se tomó. Sin correcciones.' : 'El valor que se tomó',
    valor: e.valor,
    motivo: e.motivo,
    rige: e.rige,
  }));
}
const corrigio = (propio: boolean, autor: string | null): string => (propio ? COPY_ANTROPOMETRIA.laCorregisteVos : `La corrigió ${autor ?? 'otra cuenta'}`);

type Corrida = EvaluacionAntropometricaApi['derivedResults'][number];

/**
 * Los cálculos de la toma, sin los que otro reemplazó, separados: los que valen, y los que quedaron sin efecto porque una medida que
 * usaban se anuló o se corrigió y no se volvieron a hacer. La API los da todos juntos.
 */
function lasCorridas(t: EvaluacionAntropometricaApi): { readonly valen: readonly Corrida[]; readonly sinEfecto: readonly Corrida[] } {
  const reemplazadas = new Set(t.derivedResults.map((r) => r.supersedesRunId));
  const suyas = t.derivedResults.filter((r) => !reemplazadas.has(r.runId));
  const yaNoEsEse = (i: Corrida['inputs'][number]): boolean => {
    const m = t.measurements.find((x) => x.measurementId === i.measurementId);
    if (!m) return false;
    const rige = m.effectiveMagnitude;
    return m.condition === 'ANNULLED' || rige === null || (rige.unit === i.magnitude.unit && rige.value !== i.magnitude.value);
  };
  const sinEfecto = suyas.filter((r) => r.inputs.some(yaNoEsEse));
  return { valen: suyas.filter((r) => !sinEfecto.includes(r)), sinEfecto };
}

/** Lo que se había calculado con la toma y dejó de valer: su nombre, una vez. */
export function losSinEfecto(t: EvaluacionAntropometricaApi): string[] {
  const { valen, sinEfecto } = lasCorridas(t);
  const claves = [...new Set(sinEfecto.map((r) => r.metric))].filter((c) => !valen.some((r) => r.metric === c));
  return claves.sort(compararPorCatalogo).map((c) => comoSeLlama(c).nombre);
}

/** Los cálculos de la toma que usaron una medición, y que valen hoy. */
export function losQueLaUsan(t: EvaluacionAntropometricaApi, medicionId: string): { readonly clave: string; readonly nombre: string; readonly metodo: string | null }[] {
  return lasCorridas(t)
    .valen.filter((r) => r.inputs.some((i) => i.measurementId === medicionId))
    .map((r) => ({ clave: r.metric, nombre: comoSeLlama(r.metric).nombre, metodo: otroNombre(r.methodName, r.metric) }))
    .sort((a, b) => compararPorCatalogo(a.clave, b.clave));
}
/** El método, sin el nombre de lo que calcula: «Masa grasa (Durnin y Womersley), hombres» es «Durnin y Womersley, hombres». `null`: no dice más. */
function otroNombre(metodo: string, clave: string): string | null {
  const { nombre, metodo: suyo } = comoSeLlama(clave);
  if (!metodo.toLowerCase().startsWith(nombre.toLowerCase())) return metodo;
  const resto = metodo.slice(nombre.length);
  const con = /^ \((.+)\)(.*)$/.exec(resto);
  // Entre paréntesis puede ir la sigla, «(IMC)»: eso es el nombre otra vez.
  return (con ? suyo && `${con[1]}${con[2]}` : resto.replace(/^[\s,·]+/, '')) || null;
}
/** Con qué se hizo un cálculo de la toma: cada dato, con el valor que se usó. */
export function conQueSeCalculo(t: EvaluacionAntropometricaApi | null, clave: string): { readonly metodo: string | null; readonly datos: readonly { readonly clave: string; readonly nombre: string; readonly valor: string }[] } | null {
  if (!t) return null;
  const suyo = [...lasCorridas(t).valen].reverse().find((r) => r.metric === clave);
  return suyo ? { metodo: otroNombre(suyo.methodName, clave), datos: suyo.inputs.map((i) => ({ clave: i.metric, nombre: comoSeLlama(i.metric).nombre, valor: `${numero(i.magnitude.value)} ${unidadALaVista(i.magnitude.unit)}`.trim() })) } : null;
}

/** La anterior y la que sigue de una toma. */
export function lasVecinas(tomas: readonly Toma[], tomaId: string): { readonly antes: Toma | null; readonly despues: Toma | null } {
  const i = tomas.findIndex((t) => t.id === tomaId);
  return { antes: i > 0 ? tomas[i - 1]! : null, despues: i >= 0 ? (tomas[i + 1] ?? null) : null };
}

/** «Igual que la del 14 nov.», «0,4 cm menos que la del 14 nov.» */
export const conLaDel = (m: Medida, c: Cambio, hoy: string): string => {
  return `${c.cuanto === 'igual' ? 'Igual' : laRestaDicha(m, c.delta)} que la del ${elDiaCivil(c.de.dia, hoy)}`;
};
