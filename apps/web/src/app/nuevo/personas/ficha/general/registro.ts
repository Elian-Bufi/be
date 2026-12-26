/**
 * Lo que la persona carga cada día en su app (pasos, sueño, el peso de su balanza y una nota) y lo que escribe en sus sesiones. Sin React
 * ni red (`test/nuevo-ficha-general.test.mjs`).
 * - **Es lo que ella declara:** BE no lo mide, no lo compara con una cifra de referencia y no lo relaciona con nada.
 * - **Un día sin dato es un hueco,** nunca un cero; y los pasos de hoy, que siguen sumando, no entran en la media (DL-209).
 * - **El peso de su balanza no es el de la toma:** van con la misma escala, sin unirse, sin promediarse y sin corregirse.
 */
import { cantidad, numero, type NotasDeLasSesionesResponse, type RegistroDiarioDeLaPersonaResponse } from '@be/domain';
import { diaDelAnioEnCurso } from '../../../../../lib/formato';
import { textoDeLosDiasConDato, tiraDelRegistro, valorDeLaTira, type DatoDeLaTira, type TiraDelRegistro } from '../../../../pro/advisees/graficos/registro-diario/tiras-del-registro';
import type { PuntoDeUnDia } from './entrenamiento';
import type { Rango } from './mirada';

export type DiaCargado = RegistroDiarioDeLaPersonaResponse['data']['days'][number];
export interface LoCargado {
  /** Del más viejo al más nuevo. */
  readonly dias: readonly DiaCargado[];
  /** Desde qué día los ve quien mira: de antes no se sabe. */
  readonly desde: string | null;
}
/** `null` en una respuesta: los dejó de compartir. */
export function juntarLoCargado(respuestas: readonly (RegistroDiarioDeLaPersonaResponse['data'] | null)[]): LoCargado {
  const dias = new Map<string, DiaCargado>();
  for (const r of respuestas) for (const d of r?.days ?? []) dias.set(d.date, d);
  return { dias: [...dias.values()].sort((a, b) => a.date.localeCompare(b.date)), desde: respuestas.findLast((r) => r !== null)?.visibleFrom ?? null };
}

/** El peso de su balanza, día por día. */
export const deSuBalanza = (dias: readonly DiaCargado[], { desde, hasta }: Rango): PuntoDeUnDia[] => dias.flatMap((d) => (d.weightKg !== null && d.date >= desde && d.date <= hasta ? [{ dia: d.date, valor: d.weightKg }] : []));

/** El de ese día o, sin cursor, el último: aparte de la toma, y sin promediar (dos balanzas no miden igual). */
export function elPesoQueVale(balanza: readonly PuntoDeUnDia[], hoy: string, dia: string | null): { readonly valor: string; readonly como: string } {
  const suyo = dia === null ? balanza.at(-1) : balanza.find((b) => b.dia === dia);
  return suyo ? { valor: cantidad(suyo.valor, 'kg', 1), como: dia === null ? `el ${diaDelAnioEnCurso(suyo.dia, hoy)}, ${numero(balanza.length)} ${balanza.length === 1 ? 'día' : 'días'} con dato` : 'ese día' } : { valor: 'Sin dato', como: 'ese día' };
}

// ─── Cada dato, en un renglón ─────────────────────────────────────────────────────────────────

export interface RenglonDeLoCargado {
  readonly dato: DatoDeLaTira;
  readonly nombre: string;
  readonly tira: TiraDelRegistro;
  /** La media de esas fechas o, con el cursor en un día, lo de ese día. */
  readonly valor: string;
  readonly como: string;
}
/** El sueño y los pasos. El que no cargó en esas fechas no va. */
export function renglonesDeLoCargado(dias: readonly DiaCargado[], rango: Rango, hoy: string, dia: string | null): RenglonDeLoCargado[] {
  return (['sueno', 'pasos'] as const).flatMap((dato) => {
    const tira = tiraDelRegistro(dato, dias, { ...rango, hoy });
    if (tira.conDato === 0) return [];
    if (dia !== null) {
      const valor = tira.dias.find((d) => d.fecha === dia)?.valor ?? null;
      return [{ dato, nombre: tira.nombre, tira, valor: valor === null ? 'Sin dato' : valorDeLaTira(dato, valor), como: valor !== null && dato === 'pasos' && dia === hoy ? 'hoy, hasta ahora' : 'ese día' }];
    }
    // Solo los pasos de hoy: todavía no hay de qué hacer una media.
    if (tira.promedio === null) return [{ dato, nombre: tira.nombre, tira, valor: valorDeLaTira(dato, tira.maximo), como: 'hoy, hasta ahora' }];
    // Los días que se cuentan son los que entran en la media.
    const deLaMedia = textoDeLosDiasConDato({ dato, conDato: tira.conDato - (tira.sinHoyEnElPromedio ? 1 : 0) });
    return [{ dato, nombre: tira.nombre, tira, valor: valorDeLaTira(dato, tira.promedio), como: tira.conDato === 1 ? deLaMedia : `de media, ${deLaMedia}` }];
  });
}

// ─── Lo que escribió ──────────────────────────────────────────────────────────────────────────

export interface Escrito {
  readonly clave: string;
  readonly dia: string;
  readonly texto: string;
  readonly donde: 'sesion' | 'dia';
}
/** Tal cual lo escribió, lo más nuevo primero. */
export function loQueEscribio(deLasSesiones: NotasDeLasSesionesResponse['data']['notes'], dias: readonly DiaCargado[]): Escrito[] {
  return [
    ...deLasSesiones.map((n) => ({ clave: n.noteId, dia: n.executionDate, texto: n.text, donde: 'sesion' as const })),
    ...dias.flatMap((d) => (d.note?.trim() ? [{ clave: `d-${d.date}`, dia: d.date, texto: d.note, donde: 'dia' as const }] : [])),
  ].sort((a, b) => b.dia.localeCompare(a.dia));
}
