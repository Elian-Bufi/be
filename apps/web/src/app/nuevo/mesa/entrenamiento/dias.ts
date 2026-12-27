/**
 * Los días de cada sesión, sin React. Las cuentas son las de `agenda-del-plan.tsx` del editor anterior, que están adentro de una
 * pantalla: se pasaron tal cual, porque lo que se manda al guardar tiene que ser lo mismo.
 */
import { DIAS_DE_LA_SEMANA, nombreDeLaFase, problemasDeAgenda, PROBLEMA_DE_AGENDA, type AgendaDeEntrenamiento, type DiaDeLaSemana, type VentanasDeLasSesiones } from '@be/domain';
import type { Bloques } from './borrador';

export interface SesionDeLaAgenda {
  readonly sessionId: string | null;
  /** Con la fase, si hay más de una. */
  readonly nombre: string;
  readonly corto: string;
}

const nombreO = (label: string, queEs: string, n: number): string => label.trim() || `${queEs} ${n + 1}`;

/** Todas las sesiones del plan, en orden. */
export function sesionesParaLaAgenda(bloques: Bloques): SesionDeLaAgenda[] {
  const una = (sessionId: string | undefined, corto: string, contexto: readonly string[]): SesionDeLaAgenda => ({
    sessionId: sessionId ?? null,
    corto,
    nombre: contexto.length > 0 ? `${corto} (${contexto.join(', ')})` : corto,
  });
  return bloques.flatMap((b, i) => {
    const deLaFase = bloques.length > 1 ? [nombreDeLaFase(b.label, i)] : [];
    return [
      ...(b.sessions ?? []).map((s, k) => una(s.sessionId, nombreO(s.label, 'Sesión', k), deLaFase)),
      ...(b.microcycles ?? []).flatMap((m, j) => m.sessions.map((s, k) => una(s.sessionId, nombreO(s.label, 'Sesión', k), [...deLaFase, nombreO(m.label, 'Semana', j)]))),
    ];
  });
}

/** La agenda sin las sesiones que ya no están ni las fechas movidas que perdieron sentido: es lo que se ve y lo que se guarda. */
export function agendaVigente(agenda: AgendaDeEntrenamiento | null, sesiones: readonly SesionDeLaAgenda[]): AgendaDeEntrenamiento | null {
  if (!agenda) return null;
  const ids = new Set(sesiones.flatMap((s) => (s.sessionId ? [s.sessionId] : [])));
  let limpia: AgendaDeEntrenamiento = {
    startDate: agenda.startDate,
    sessions: agenda.sessions.filter((s) => ids.has(s.sessionId)),
    moves: agenda.moves.filter((m) => ids.has(m.sessionId)),
  };
  // Se repite porque sacar una puede arreglar otra.
  for (let vuelta = 0; vuelta < 5; vuelta += 1) {
    const malas = new Set(problemasDeAgenda(limpia, ids).flatMap((p) => /^agenda\.moves\[(\d+)\]/.exec(p.path)?.[1] ?? []).map(Number));
    if (malas.size === 0) break;
    limpia = { ...limpia, moves: limpia.moves.filter((_, n) => !malas.has(n)) };
  }
  return limpia;
}

export const diasDe = (agenda: AgendaDeEntrenamiento | null, sessionId: string | null | undefined): readonly DiaDeLaSemana[] =>
  (sessionId ? agenda?.sessions.find((s) => s.sessionId === sessionId)?.weekdays : undefined) ?? [];

const CORTO: Readonly<Record<DiaDeLaSemana, string>> = { MONDAY: 'lun', TUESDAY: 'mar', WEDNESDAY: 'mié', THURSDAY: 'jue', FRIDAY: 'vie', SATURDAY: 'sáb', SUNDAY: 'dom' };
export const diaCorto = (d: DiaDeLaSemana): string => CORTO[d];

const enumerar = (partes: readonly string[]): string => (partes.length <= 1 ? (partes[0] ?? '') : `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`);
/** «lun, mié y vie», en el orden de la semana. */
export const diasEnPalabras = (dias: readonly DiaDeLaSemana[]): string => enumerar(DIAS_DE_LA_SEMANA.filter((d) => dias.includes(d)).map(diaCorto));

/** Una sesión por día, en orden, en los días que puede. Si no alcanzan, las últimas quedan sin día. */
export const unDiaPorSesion = (cuantas: number, puede: readonly DiaDeLaSemana[]): (readonly DiaDeLaSemana[])[] => Array.from({ length: cuantas }, (_, n) => (puede[n] ? [puede[n]] : []));

/** Los días en que caen dos sesiones o más: se puede, y conviene verlo antes. */
export const diasConDos = (filas: readonly (readonly DiaDeLaSemana[])[]): readonly DiaDeLaSemana[] => DIAS_DE_LA_SEMANA.filter((d) => filas.filter((f) => f.includes(d)).length > 1);

/** La agenda que empieza el día en que empieza el plan, sin las fechas movidas de antes, que BE no acepta. */
export const agendaDesde = (agenda: AgendaDeEntrenamiento | null, inicio: string | null): AgendaDeEntrenamiento | null =>
  !agenda || !inicio || agenda.startDate === inicio ? agenda : { ...agenda, startDate: inicio, moves: agenda.moves.filter((m) => m.from >= inicio && m.to >= inicio) };

export type FechaMovida = { readonly tipo: 'movida'; readonly agenda: AgendaDeEntrenamiento } | { readonly tipo: 'no-se-puede'; readonly porque: string };

/** Pasa una sola fecha de una sesión a otro día. Si ya estaba movida, cambia su destino; si vuelve a su día, deja de estarlo. */
export function moverUnaFecha(agenda: AgendaDeEntrenamiento, sesion: string, desde: string, hacia: string, ids: ReadonlySet<string>, ventanas: VentanasDeLasSesiones): FechaMovida {
  const previo = agenda.moves.find((m) => m.sessionId === sesion && m.to === desde);
  const origen = previo ? previo.from : desde;
  const resto = agenda.moves.filter((m) => m !== previo);
  const nueva = { ...agenda, moves: origen === hacia ? resto : [...resto, { sessionId: sesion, from: origen, to: hacia }] };
  const problemas = problemasDeAgenda(nueva, ids, ventanas);
  return problemas.length > 0 ? { tipo: 'no-se-puede', porque: `${problemas.map((p) => PROBLEMA_DE_AGENDA[p.code]).join('; ')}.` } : { tipo: 'movida', agenda: nueva };
}
