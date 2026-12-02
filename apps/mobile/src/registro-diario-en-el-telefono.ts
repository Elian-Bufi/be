/**
 * DL-209 · El registro diario en el teléfono: pasos, peso y horas de sueño (pedido de Dirección del 2026-12-02). Lo puro
 * de la tarjeta «Hoy» de Inicio y de «Tus últimos 14 días», sin React, para probarlo con Jest:
 * - qué se ve de cada dato (su valor, o «Cargar» si falta: un faltante no es un cero);
 * - la línea de quién lo ve, con lo que dice la API de la autorización de los hábitos;
 * - qué decir después de guardar: sin calificar, sin avisos insistentes. Un 409 vuelve a leer y lo dice una vez.
 */
import {
  COPY_REGISTRO_DIARIO as C,
  cuerpoParaGuardarElDato,
  DATOS_DEL_REGISTRO_DIARIO,
  textoDelDato,
  valorDelDato,
  type DatoDelRegistroDiario,
  type DiaDelRegistro,
  type GuardarDiaDelRegistroRequest,
  type MiRegistroDiarioResponse,
  type Resultado,
} from '@be/domain';

export const NOMBRE_DEL_DATO: Readonly<Record<DatoDelRegistroDiario, string>> = { pasos: C.pasos, peso: C.peso, sueno: C.sueno };
export const PISTA_DEL_DATO: Readonly<Record<DatoDelRegistroDiario, string>> = { pasos: C.pistaPasos, peso: C.pistaPeso, sueno: C.pistaSueno };
/** El teclado de cada dato: los pasos sin coma; el peso y el sueño con ella. */
export const TECLADO_DEL_DATO: Readonly<Record<DatoDelRegistroDiario, 'number-pad' | 'decimal-pad'>> = { pasos: 'number-pad', peso: 'decimal-pad', sueno: 'decimal-pad' };

/** Lo vigente de una fecha en la lectura, o `null` si ese día no tiene ninguna versión. */
export function diaDe(datos: MiRegistroDiarioResponse['data'], fecha: string): DiaDelRegistro | null {
  return datos.days.find((d) => d.date === fecha) ?? null;
}

export interface CeldaDelDato {
  readonly dato: DatoDelRegistroDiario;
  readonly nombre: string;
  /** El valor con su unidad («8.432», «72,4 kg», «7 h 30 min»), o `null` si falta. */
  readonly texto: string | null;
  /** Lo que dice el lector de pantalla al tocarla. */
  readonly paraLeer: string;
}

/** Las tres celdas de un día, en el orden de siempre: pasos, peso y sueño. */
export function celdasDelDia(dia: DiaDelRegistro | null): CeldaDelDato[] {
  return DATOS_DEL_REGISTRO_DIARIO.map((dato) => {
    const valor = valorDelDato(dia, dato);
    const texto = valor === null ? null : textoDelDato(dato, valor);
    return { dato, nombre: NOMBRE_DEL_DATO[dato], texto, paraLeer: C.paraLeer(NOMBRE_DEL_DATO[dato], texto) };
  });
}

/** La línea de quién lo ve: con la autorización activa y alguien que la recibe, «Lo ven los profesionales…». */
export function lineaDeQuienLoVe(sharing: MiRegistroDiarioResponse['data']['sharing']): string {
  return sharing.status === 'ACTIVE' && sharing.receivingProfessionals > 0 ? C.quienLoVeCompartido : C.quienLoVe;
}

/** El cuerpo de API-DIA-02 para cambiar (o quitar, con `null`) un dato del día sin tocar los otros. */
export function cuerpoDelDato(dia: DiaDelRegistro | null, dato: DatoDelRegistroDiario, valor: number | null): GuardarDiaDelRegistroRequest {
  return cuerpoParaGuardarElDato(dia, dato, valor);
}

export type DespuesDeGuardar =
  | { readonly tipo: 'guardado' }
  /** Otro teléfono cambió ese día: se vuelve a leer y se dice una vez, sin pisar nada. */
  | { readonly tipo: 'releer'; readonly texto: string }
  | { readonly tipo: 'sin-a3'; readonly texto: string }
  /** Se queda en el campo, con lo escrito, para volver a intentar. */
  | { readonly tipo: 'error'; readonly texto: string };

export function despuesDeGuardar(r: Resultado<unknown>): DespuesDeGuardar {
  if (r.ok) return { tipo: 'guardado' };
  if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') return { tipo: 'releer', texto: C.cambioEnOtroLado };
  if (r.tipo === 'API' && r.codigo === 'ACTION_FORBIDDEN') return { tipo: 'sin-a3', texto: C.necesitaA3 };
  return { tipo: 'error', texto: C.noSeGuardo };
}
