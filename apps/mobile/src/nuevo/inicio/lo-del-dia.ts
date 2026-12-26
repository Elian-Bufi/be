/**
 * «Tu día», sin dibujo: lo que se escribe en la hoja (los pasos, el peso, el sueño y la nota, juntos), qué se manda al
 * guardar y las tiras de los últimos días. Lo prueba `lo-del-dia.test.ts`.
 *
 * - **Un solo guardado para todo el día.** API-DIA-02 recibe el estado completo: lo que no se tocó va como estaba, y la nota
 *   solo si cambió.
 * - **Nada se propone solo.** Un dato sin cargar queda vacío; «más» y «menos» arrancan en lo último que se cargó, y recién
 *   con el toque aparece escrito.
 * - **Si el día cambió en otro lado**, lo que la persona escribió se conserva y lo que no tocó se pone al día.
 * - Un día sin el dato es un hueco, nunca un cero.
 */
import {
  leerDato,
  LIMITES_DEL_REGISTRO_DIARIO,
  mismosValores,
  normalizarNotaDelDia,
  textoDelDato,
  textoParaEditar,
  ultimosDiasCiviles,
  valorDelDato,
  type DatoDelRegistroDiario,
  type DiaDelRegistro,
  type GuardarDiaDelRegistroRequest,
} from '@be/domain';
import { fechaCorta } from '../../formato';
import { notaDelDia, sumarAlSueno } from '../../registro-diario-en-el-telefono';

/** Lo que se carga de un día: los tres datos y la nota para el profesional. */
export type CampoDelDia = DatoDelRegistroDiario | 'nota';
export const CAMPOS_DEL_DIA: readonly CampoDelDia[] = ['pasos', 'peso', 'sueno', 'nota'];
const DATOS = ['pasos', 'peso', 'sueno'] as const satisfies readonly DatoDelRegistroDiario[];

/** Lo escrito en la hoja, como texto: vacío es «sin dato». */
export type LoEscrito = Readonly<Record<CampoDelDia, string>>;

/** El sueño se escribe como un reloj, «7:30», que es como se lo piensa. «7,5» también vale. */
export function suenoParaEscribir(horas: number): string {
  const minutos = Math.round(horas * 60);
  return `${Math.floor(minutos / 60)}:${String(minutos % 60).padStart(2, '0')}`;
}

export const datoParaEscribir = (dato: DatoDelRegistroDiario, valor: number | null): string =>
  valor === null ? '' : dato === 'sueno' ? suenoParaEscribir(valor) : textoParaEditar(dato, valor);

export const loEscritoDe = (dia: DiaDelRegistro | null): LoEscrito => ({
  pasos: datoParaEscribir('pasos', valorDelDato(dia, 'pasos')),
  peso: datoParaEscribir('peso', valorDelDato(dia, 'peso')),
  sueno: datoParaEscribir('sueno', valorDelDato(dia, 'sueno')),
  nota: notaDelDia(dia) ?? '',
});

export type Motivos = Partial<Readonly<Record<DatoDelRegistroDiario, string>>>;

export type LoParaGuardar =
  | { readonly tipo: 'igual' }
  /** Algo de lo escrito no se entiende: qué, con sus palabras. No se manda nada. */
  | { readonly tipo: 'revisar'; readonly motivos: Motivos }
  | { readonly tipo: 'guardar'; readonly cuerpo: GuardarDiaDelRegistroRequest; readonly cambios: readonly CampoDelDia[] };

export function loParaGuardar(dia: DiaDelRegistro | null, escrito: LoEscrito): LoParaGuardar {
  const motivos: Record<string, string> = {};
  const valores: Record<DatoDelRegistroDiario, number | null> = { pasos: null, peso: null, sueno: null };
  for (const dato of DATOS) {
    const leido = leerDato(dato, escrito[dato]);
    if (leido.ok) valores[dato] = leido.valor;
    else motivos[dato] = leido.motivo;
  }
  if (Object.keys(motivos).length > 0) return { tipo: 'revisar', motivos };
  const antes = { steps: valorDelDato(dia, 'pasos'), weightKg: valorDelDato(dia, 'peso'), sleepHours: valorDelDato(dia, 'sueno') };
  const ahora = { steps: valores.pasos, weightKg: valores.peso, sleepHours: valores.sueno };
  const nota = normalizarNotaDelDia(escrito.nota);
  const cambioLaNota = nota !== notaDelDia(dia);
  if (mismosValores(antes, ahora) && !cambioLaNota) return { tipo: 'igual' };
  const cambios: CampoDelDia[] = DATOS.filter((d) => valorDelDato(dia, d) !== valores[d]);
  if (cambioLaNota) cambios.push('nota');
  return { tipo: 'guardar', cuerpo: { expectedVersion: dia?.version ?? null, ...ahora, ...(cambioLaNota ? { note: nota } : null) }, cambios };
}

/** Si lo escrito ya no es lo que se cargó al abrir: hay algo para guardar (o algo que no se entiende). */
export const hayCambios = (dia: DiaDelRegistro | null, escrito: LoEscrito): boolean => loParaGuardar(dia, escrito).tipo !== 'igual';

/** El día cambió en otro lado: lo que la persona no tocó se pone al día, y lo que escribió se queda. */
export function juntar(escrito: LoEscrito, antes: DiaDelRegistro | null, ahora: DiaDelRegistro | null): LoEscrito {
  const viejo = loEscritoDe(antes);
  const nuevo = loEscritoDe(ahora);
  const sinTocar = (campo: CampoDelDia): boolean => escrito[campo] === viejo[campo];
  return {
    pasos: sinTocar('pasos') ? nuevo.pasos : escrito.pasos,
    peso: sinTocar('peso') ? nuevo.peso : escrito.peso,
    sueno: sinTocar('sueno') ? nuevo.sueno : escrito.sueno,
    nota: sinTocar('nota') ? nuevo.nota : escrito.nota,
  };
}

/** Lo último que se cargó de un dato, hasta esa fecha; si no hay nada antes, lo más cercano de después. */
export function loUltimo(dias: readonly DiaDelRegistro[], dato: DatoDelRegistroDiario, fecha: string): { readonly fecha: string; readonly valor: number } | null {
  const con = dias.flatMap((d) => {
    const valor = valorDelDato(d, dato);
    return valor === null ? [] : [{ fecha: d.date, valor }];
  });
  const orden = [...con].sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  return orden.filter((d) => d.fecha <= fecha).at(-1) ?? orden[0] ?? null;
}

const PASO_DEL_PESO = 0.1;

/**
 * Un toque de «más» o de «menos». Con algo escrito, lo mueve: el peso de a cien gramos, el sueño de a quince minutos. Con el
 * campo vacío, el primer toque escribe lo último que se cargó, tal cual. `null` si no hay de dónde partir.
 */
export function moverElDato(dato: 'peso' | 'sueno', escrito: string, sentido: 1 | -1, ultimo: number | null): string | null {
  const leido = leerDato(dato, escrito);
  if (!leido.ok) return null;
  if (leido.valor === null) return ultimo === null ? null : datoParaEscribir(dato, ultimo);
  if (dato === 'sueno') return suenoParaEscribir(sumarAlSueno(leido.valor, sentido));
  const { minimo, maximo } = LIMITES_DEL_REGISTRO_DIARIO.pesoKg;
  const movido = Math.round((leido.valor + sentido * PASO_DEL_PESO) * 100) / 100;
  return datoParaEscribir('peso', Math.min(maximo, Math.max(minimo, movido)));
}

/** El número grande y su unidad chica: «72,4» «kg», «7» «h» «30» «min». */
export function partesDelValor(texto: string): readonly { readonly texto: string; readonly esNumero: boolean }[] {
  return (texto.match(/\d[\d.,]*|[^\d]+/g) ?? []).map((t) => ({ texto: t, esNumero: /^\d/.test(t) }));
}

// ─── Los catorce días de un dato ─────────────────────────────────────────────────────────

export interface ColumnaDelDia {
  readonly fecha: string;
  readonly valor: number | null;
  /** De 0 a 1: el alto de la barra o del punto. `null` sin dato. */
  readonly altura: number | null;
}

export interface TiraLarga {
  readonly dato: DatoDelRegistroDiario;
  readonly forma: 'barra' | 'punto';
  /** Del más viejo a hoy. */
  readonly dias: readonly ColumnaDelDia[];
  /** El último día con dato: el que se dice al entrar. */
  readonly ultimo: string | null;
  /** «De 5.480 a 9.320». */
  readonly entre: string;
  /** Lo que lee el lector: cada día con dato, y cuántos no tienen. */
  readonly paraLeer: string;
}

/**
 * Las barras arrancan de cero. El peso no: arranca un kilo por debajo del menor, así un cambio de cien gramos se ve como
 * lo que es y no ocupa todo el alto.
 */
export function tiraLarga(hoy: string, dias: readonly DiaDelRegistro[], dato: DatoDelRegistroDiario, cuantos = 14): TiraLarga {
  const porFecha = new Map(dias.map((d) => [d.date, d] as const));
  const lista = ultimosDiasCiviles(hoy, cuantos)
    .reverse()
    .map((fecha) => ({ fecha, valor: valorDelDato(porFecha.get(fecha) ?? null, dato) }));
  const con = lista.filter((d): d is { fecha: string; valor: number } => d.valor !== null);
  const menor = Math.min(...con.map((d) => d.valor));
  const mayor = Math.max(...con.map((d) => d.valor));
  const piso = dato === 'peso' ? menor - 1 : 0;
  const altura = (v: number): number => (mayor > piso ? (v - piso) / (mayor - piso) : 0);
  const entre = con.length === 0 ? 'Sin datos en estos días' : menor === mayor ? textoDelDato(dato, mayor) : `De ${textoDelDato(dato, menor)} a ${textoDelDato(dato, mayor)}`;
  const sinDato = lista.length - con.length;
  return {
    dato,
    forma: dato === 'peso' ? 'punto' : 'barra',
    dias: lista.map((d) => ({ ...d, altura: d.valor === null ? null : altura(d.valor) })),
    ultimo: con.at(-1)?.fecha ?? null,
    entre,
    paraLeer: [...con.map((d) => `${fechaCorta(d.fecha)}: ${textoDelDato(dato, d.valor)}`), ...(sinDato > 0 ? [`${sinDato} ${sinDato === 1 ? 'día' : 'días'} sin dato`] : [])].join('. '),
  };
}

/** Lo cargado un día, en una línea: «8.432 pasos · 72,4 kg · 7 h 30 min». `null` si no tiene ningún dato. */
export function resumenDelDia(dia: DiaDelRegistro | null): string | null {
  const partes = DATOS.flatMap((dato) => {
    const valor = valorDelDato(dia, dato);
    return valor === null ? [] : [dato === 'pasos' ? `${textoDelDato(dato, valor)} ${valor === 1 ? 'paso' : 'pasos'}` : textoDelDato(dato, valor)];
  });
  return partes.length > 0 ? partes.join(' · ') : null;
}
