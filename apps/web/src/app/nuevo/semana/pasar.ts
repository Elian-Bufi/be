/**
 * Pasar de a una lo que hay para hacer: en cuál se está, qué se pregunta y qué se sumó desde la última revisión. Sin React ni red
 * (`test/nuevo-semana-pasar.test.mjs`). La pantalla es `de-a-una.tsx`.
 * - **Dónde se iba** se guarda en la pestaña con los identificadores, sin nombres (`pro/cajon.ts`, el mismo lugar que usa la versión
 *   anterior). Al volver de la ficha se sigue en la misma o, si ya se resolvió, en la que venía después.
 */
import { fechaCivil, partesDeObservacion, sintesisDelResumen, type ParteDeObservacion } from '@be/domain';
import { dondeSigue, type LugarEnLaCola } from '../../pro/cajon';
import type { LoQueSeSumo } from '../datos/de-a-una';
import type { TableroDeUnaPersona } from '../datos/personas';
import type { AreaConRevision } from '../personas/ficha/revisiones/lectura';
import { AREA, elDiaCivil, enDosRenglones, masDias, type Pendiente } from '../personas/lectura';

/** Lo que va en la dirección después de la última. */
export const AL_FINAL = 'fin';

/** En cuál se está: `null`, al final. `lugar` es donde se había quedado, leído al abrir. */
export function enCual(pedida: string, claves: readonly string[], lugar: LugarEnLaCola | null): number | null {
  if (pedida === AL_FINAL || claves.length === 0) return null;
  const i = claves.indexOf(pedida);
  if (i >= 0) return i;
  // Ya no está: se resolvió. Sigue la que venía después.
  return lugar && lugar.cola[lugar.indice] === pedida ? dondeSigue(lugar, claves) : 0;
}
/** Por cuál se sigue al volver a entrar; `null`, se empieza por la primera. */
export function porDondeIba(lugar: LugarEnLaCola | null, claves: readonly string[]): string | null {
  if (!lugar) return null;
  const i = claves.indexOf(lugar.cola[lugar.indice] ?? '');
  const n = i >= 0 ? i : (dondeSigue(lugar, claves) ?? 0);
  return n > 0 ? (claves[n] ?? null) : null;
}

export function laPregunta({ que, area }: Pick<Pendiente, 'que' | 'area'>): string {
  const de = `de ${AREA[area].nombre}`;
  switch (que) {
    case 'sin-aplicar':
      return `¿Aplicás la revisión ${de}?`;
    case 'sin-plan':
      return `¿Empezás el plan ${de}?`;
    case 'borrador':
      return `¿Seguís el borrador ${de}?`;
    case 'toma':
      return '¿Seguís la toma en preparación?';
    case 'formulario':
      return `¿Mirás el formulario ${de}?`;
    default:
      return `¿Preparás la revisión ${de}?`;
  }
}
/** Lo que dice el botón que lleva a hacerlo. */
export function elBoton({ que }: Pick<Pendiente, 'que'>): string {
  switch (que) {
    case 'sin-aplicar':
      return 'Ver la revisión';
    case 'sin-plan':
      return 'Empezar el plan';
    case 'borrador':
    case 'toma':
      return 'Seguir';
    case 'formulario':
      return 'Verlo';
    default:
      return 'Preparar la revisión';
  }
}
/** «Venció hace 15 días, el jueves 10 dic.» Qué es ya lo dice la pregunta. */
export function deCuando(p: Pendiente, hoy: string): string {
  const { como } = enDosRenglones(p, hoy);
  return `${como.charAt(0).toUpperCase()}${como.slice(1)}.`;
}

/** Se lee un año para atrás, con hoy: es lo que admite una lectura. */
const UN_ANIO = 365;
/** Desde qué instante se cuenta lo nuevo: la última revisión de esa área. `null`, todavía no hubo ninguna. */
export function laUltimaRevision({ domains: { nutrition, training } }: TableroDeUnaPersona, area: AreaConRevision, hoy: string): { readonly instante: string; readonly desde: string; readonly hasta: string } | null {
  const suyo = area === 'nutricion' ? nutrition : training;
  const instante = suyo.available ? (suyo.summary?.lastReview?.recordedAt ?? null) : null;
  return instante ? { instante, desde: masDias(hoy, -UN_ANIO), hasta: hoy } : null;
}
/** Lo que se sumó desde la última revisión, con las mismas cuentas y palabras que el resto de BE (`sintesis-del-resumen.ts`). */
export function loNuevo(tablero: TableroDeUnaPersona, area: AreaConRevision, conteos: LoQueSeSumo, { hoy, zona }: { readonly hoy: string; readonly zona: string }): { readonly desde: string; readonly partes: readonly ParteDeObservacion[] } | null {
  const corte = laUltimaRevision(tablero, area, hoy);
  if (!corte || !conteos) return null;
  const novedades = { estado: 'LISTA', valor: { conteos, leidoDesde: corte.desde } } as const;
  const { nutrition, training } = tablero.domains;
  const [n, e] = [area === 'nutricion' && nutrition.available ? nutrition.summary : null, area === 'entrenamiento' && training.available ? training.summary : null];
  const una = sintesisDelResumen({
    hoy,
    zonaHoraria: zona,
    periodo: { desde: corte.desde, hasta: hoy },
    nutricion: n ? { resumen: n, novedades, cobertura: { estado: 'NO_APLICA' } } : null,
    entrenamiento: e ? { resumen: e, novedades, cobertura: { estado: 'NO_APLICA' } } : null,
    antropometria: null,
  }).find((o) => o.regla === 'NOVEDADES_DESDE_EL_CORTE');
  if (!una) return null;
  const dia = (civil: string): string => elDiaCivil(civil, hoy);
  return { desde: dia(fechaCivil(corte.instante, zona)), partes: partesDeObservacion(una, { fecha: dia, dia: (i) => dia(fechaCivil(i, zona)) }) };
}
