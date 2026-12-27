/**
 * Lo que se escribe al evaluar: qué dice cada campo, qué falta y qué se registra. Sin React ni red
 * (`test/nuevo-ficha-evaluacion.test.mjs`). De dónde sale cada dato del cálculo lo resuelve el dominio (`loQueNecesitaElCalculo`).
 */
import {
  COPY_EVALUACION_INICIAL as EI,
  entradasDelCalculo,
  fechaCivil,
  leerNumero,
  numero,
  SEXOS_DE_LA_EVALUACION,
  valorEscrito,
  type CrearEvaluacionRequest,
  type DatoDeLaEvaluacionInicial,
  type DatoParaElCalculo,
  type EvaluacionNutricional,
  type FuenteDeRespuestas,
} from '@be/domain';
import { elInstante, esFutura, leerHora } from '../../antropometria/mesa';

export const SIN_VINCULAR = 'La evaluación quedó registrada, pero los formularios que respondió no quedaron vinculados.';

export type FuenteDelDato = 'REPORTED' | 'OBSERVED' | 'CALCULATED';
/** Algo que no está entre lo del cálculo: «Cintura, 82 cm, medido». */
export interface OtroDato {
  readonly clave: number;
  readonly concepto: string;
  readonly valor: string;
  readonly unidad: string;
  readonly fuente: FuenteDelDato;
  readonly metodo: string;
}
export const FUENTES: readonly { readonly valor: FuenteDelDato; readonly texto: string }[] = [
  { valor: 'REPORTED', texto: 'Lo contó' },
  { valor: 'OBSERVED', texto: 'Lo medí' },
  { valor: 'CALCULATED', texto: 'Lo calculé' },
];
export const unDatoVacio = (otros: readonly OtroDato[]): OtroDato => ({ clave: Math.max(0, ...otros.map((x) => x.clave)) + 1, concepto: '', valor: '', unidad: '', fuente: 'REPORTED', metodo: '' });

export type Cambiados = Readonly<Partial<Record<DatoDeLaEvaluacionInicial, string>>>;
/** Una respuesta elegida como evidencia, en la versión que se vio. */
export interface Citada {
  readonly formResponseId: string;
  readonly fieldCode: string;
  readonly expectedVersion: string;
}
export interface LoQueSeAnota {
  readonly cambiados: Cambiados;
  readonly otros: readonly OtroDato[];
  readonly contexto: string;
  readonly notas: string;
  readonly citadas: readonly Citada[];
  /** `null`: el momento en que se registra. */
  readonly cuando: { readonly dia: string; readonly hora: string } | null;
}
export const NADA_ANOTADO: LoQueSeAnota = { cambiados: {}, otros: [], contexto: '', notas: '', citadas: [], cuando: null };

/** Lo que dice el campo: lo que se escribió o, si no se tocó, lo que ya se sabía. */
export function loQueDiceElCampo(d: DatoParaElCalculo, cambiados: Cambiados): string {
  const escrito = cambiados[d.dato];
  if (escrito !== undefined) return escrito;
  if (d.valor === null) return '';
  if (d.dato === 'sexo') return SEXOS_DE_LA_EVALUACION.find((s) => s.texto === d.valor)?.valor ?? '';
  return typeof d.valor === 'number' ? String(d.valor).replace('.', ',') : d.valor;
}

export const LUGAR_DE_LA_EVALUACION = { hora: 'evaluacion-hora', dato: (d: DatoDeLaEvaluacionInicial) => `evaluacion-${d}`, otro: (clave: number, campo: 'concepto' | 'valor' | 'metodo') => `evaluacion-otro-${clave}-${campo}` } as const;
export interface Falta {
  readonly lugar: string;
  readonly texto: string;
}
export function loQueLeFalta(a: LoQueSeAnota, datos: readonly DatoParaElCalculo[], { zona, ahora }: { readonly zona: string; readonly ahora: number }): Falta[] {
  const falta: Falta[] = [];
  for (const d of datos) {
    const escrito = a.cambiados[d.dato];
    if (escrito?.trim() && valorEscrito(d.dato, escrito) === null) falta.push({ lugar: LUGAR_DE_LA_EVALUACION.dato(d.dato), texto: EI.valorIlegible(d.concepto) });
  }
  for (const o of a.otros) {
    if (!o.concepto.trim()) falta.push({ lugar: LUGAR_DE_LA_EVALUACION.otro(o.clave, 'concepto'), texto: 'Falta qué es.' });
    if (!o.valor.trim()) falta.push({ lugar: LUGAR_DE_LA_EVALUACION.otro(o.clave, 'valor'), texto: 'Falta el valor.' });
    if (o.fuente === 'CALCULATED' && !o.metodo.trim()) falta.push({ lugar: LUGAR_DE_LA_EVALUACION.otro(o.clave, 'metodo'), texto: 'Falta con qué método.' });
  }
  if (a.cuando) {
    const hora = leerHora(a.cuando.hora);
    if (hora === null) falta.push({ lugar: LUGAR_DE_LA_EVALUACION.hora, texto: 'Escribila así: 14:30.' });
    else if (esFutura({ dia: a.cuando.dia, hora }, zona, ahora)) falta.push({ lugar: LUGAR_DE_LA_EVALUACION.hora, texto: EI.fechaFutura });
  }
  return falta;
}

/** `null`: no hay ningún dato, y una evaluación lleva al menos uno. */
export function laEvaluacionNueva(a: LoQueSeAnota, datos: readonly DatoParaElCalculo[], { zona, ahora, enPalabras }: { readonly zona: string; readonly ahora: string; readonly enPalabras: (isoODia: string) => string }): CrearEvaluacionRequest | null {
  const { entries, evidencias } = entradasDelCalculo(datos, enPalabras);
  const otros = a.otros.map((o) => ({
    concept: o.concepto.trim(),
    value: leerNumero(o.valor) ?? o.valor.trim(),
    unit: o.unidad.trim() || null,
    source: o.fuente,
    methodStatement: o.fuente === 'CALCULATED' ? o.metodo.trim() : null,
  }));
  if (entries.length + otros.length === 0) return null;
  const hora = a.cuando && leerHora(a.cuando.hora);
  return {
    occurredAt: a.cuando && hora ? elInstante(a.cuando.dia, hora, zona) : ahora,
    context: a.contexto.trim() || null,
    assessment: { entries: [...entries, ...otros].slice(0, 100) },
    evidenceReferences: evidencias.slice(0, 20),
    professionalNotes: a.notas.trim() || null,
    ...(a.citadas.length > 0 ? { formResponseReferences: a.citadas.map(({ formResponseId, fieldCode, expectedVersion }) => ({ formResponseId, fieldCode, expectedVersion })) } : {}),
  };
}

const esLaMisma = (a: Pick<Citada, 'formResponseId' | 'fieldCode'>, b: Pick<Citada, 'formResponseId' | 'fieldCode'>): boolean => a.formResponseId === b.formResponseId && a.fieldCode === b.fieldCode;
export const estaCitada = (citadas: readonly Citada[], c: Citada): boolean => citadas.some((x) => esLaMisma(x, c));
/** Una respuesta de después de la evaluación no la sostiene: la cita no va. Queda elegida, y vuelve si la fecha la alcanza. */
export function lasCitasDeEseDia(citadas: readonly Citada[], respondidos: readonly { readonly form: { readonly formResponseId: string; readonly answeredAt: string } }[], dia: string, zona: string): readonly Citada[] {
  const cuando = new Map(respondidos.map((r) => [r.form.formResponseId, r.form.answeredAt]));
  return citadas.filter((c) => {
    const instante = cuando.get(c.formResponseId);
    return instante !== undefined && yaEstaba(instante, dia, zona);
  });
}
export const citarOSacar = (citadas: readonly Citada[], c: Citada): readonly Citada[] => (estaCitada(citadas, c) ? citadas.filter((x) => !esLaMisma(x, c)) : [...citadas, c]);

// ─── Lo que se sabía ese día ──────────────────────────────────────────────────────────────────
/** La última toma hasta ese día. Una evaluación con fecha de marzo no lleva el peso de diciembre. */
export const laTomaHasta = <T extends { readonly measuredOn: string }>(tomas: readonly T[], dia: string): T | null => [...tomas].filter((t) => t.measuredOn <= dia).sort((a, b) => b.measuredOn.localeCompare(a.measuredOn))[0] ?? null;
/** Si se respondió ese día o antes. */
export const yaEstaba = (instante: string, dia: string, zona: string): boolean => fechaCivil(instante, zona) <= dia;
export const lasQueYaEstaban = (fuentes: readonly FuenteDeRespuestas[], dia: string, zona: string): readonly FuenteDeRespuestas[] => fuentes.filter((f) => yaEstaba(f.origen.fecha, dia, zona));

/** «Lo contó», «Lo calculé: suma de 7 pliegues». */
export const comoSeSabe = (e: { readonly source: string; readonly methodStatement?: string | null }): string => [FUENTES.find((f) => f.valor === e.source)?.texto, e.methodStatement?.trim()].filter(Boolean).join(': ');
/** «63,5 kg», «Moderado». */
export const elValor = (e: { readonly value: string | number; readonly unit?: string | null }): string => `${typeof e.value === 'number' ? numero(e.value, 2) : e.value}${e.unit ? ` ${e.unit}` : ''}`;
export const laUltima = (todas: readonly EvaluacionNutricional[]): EvaluacionNutricional | null => deLaUltimaAtras(todas)[0] ?? null;
export const deLaUltimaAtras = (todas: readonly EvaluacionNutricional[]): readonly EvaluacionNutricional[] => [...todas].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
