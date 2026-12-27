/**
 * Las novedades, sin React ni red (`test/nuevo-novedades.test.mjs`): cómo se juntan por día y por persona, adónde lleva cada una y qué
 * cambia al marcarlas.
 */
import { fechaCivil, type Alcance, type Novedad } from '@be/domain';
import { hrefDeFicha } from '../personas/ficha/rutas';
import { AREA, AREAS, masDias, type Area } from '../personas/lectura';
import { elDiaYSuNombre, RUTA_DE_LA_SEMANA } from '../semana/lectura';

export interface LasNovedades {
  /** De la más nueva a la más vieja. */
  readonly items: readonly Novedad[];
  /** `null`: no hay más. */
  readonly siguiente: string | null;
  /** Entre todas, también las que todavía no se trajeron. */
  readonly sinLeer: number;
}

const conLasDemas = (primeras: readonly Novedad[], otras: readonly Novedad[]): Novedad[] => {
  const estan = new Set(primeras.map((n) => n.newsId));
  return [...primeras, ...otras.filter((n) => !estan.has(n.newsId))];
};
export const conOtraPagina = (hay: LasNovedades, pagina: LasNovedades): LasNovedades => ({ ...pagina, items: conLasDemas(hay.items, pagina.items) });

/**
 * Al volver a leer llega solo la primera página. Lo que ya se había traído de más abajo sigue estando, salvo que hayan llegado tantas
 * que entre una y otra falten: ahí se empieza de nuevo.
 */
export function alVolverALeer(antes: LasNovedades | null, primera: LasNovedades): LasNovedades {
  if (!antes || primera.siguiente === null || antes.items.length <= primera.items.length) return primera;
  const estaban = new Set(antes.items.map((n) => n.newsId));
  return primera.items.some((n) => estaban.has(n.newsId)) ? { items: conLasDemas(primera.items, antes.items), siguiente: antes.siguiente, sinLeer: primera.sinLeer } : primera;
}

// ─── Marcar ───────────────────────────────────────────────────────────────────────────────────

export type Cuales = { readonly ids: readonly string[] } | { readonly hasta: string };
const entra = (n: Novedad, cuales: Cuales): boolean => ('ids' in cuales ? cuales.ids.includes(n.newsId) : Date.parse(n.recordedAt) <= Date.parse(cuales.hasta));
export const marcadas = (hay: LasNovedades, cuales: Cuales, cuando: string, sinLeer: number): LasNovedades => ({ ...hay, sinLeer, items: hay.items.map((n) => (!n.readAt && entra(n, cuales) ? { ...n, readAt: cuando } : n)) });

/** Hasta dónde llega «Marcar todas»: la más nueva que se ve. Una que entró mientras se miraba no se marca sin verla. */
export const hastaDonde = (items: readonly Novedad[]): string | null => items.reduce<string | null>((max, n) => (max === null || Date.parse(n.recordedAt) > Date.parse(max) ? n.recordedAt : max), null);

export const cuantasFaltan = (sinLeer: number): string => (sinLeer === 0 ? 'Las viste todas.' : sinLeer === 1 ? 'Tenés una sin ver.' : `Tenés ${sinLeer} sin ver.`);

// ─── Adónde lleva ─────────────────────────────────────────────────────────────────────────────

/** «…sobre Silvia D..»: el nombre ya trae su punto, y el de la frase sobra. */
export const sinPuntoDeMas = (texto: string): string => texto.replace(/([^.])\.\.(?!\.)/g, '$1.');

export const cuandoFue = (n: Novedad): string => n.occurredAt ?? n.recordedAt;

/** `abre`: el cajón de lo que se mandó, en lo que ya se contestó. */
export type Lleva = { readonly href: string } | { readonly abre: 'lo-anterior' } | null;
/** Donde se la entiende o se la resuelve. `null`: se lee entera acá. */
export function adondeLleva(n: Novedad): Lleva {
  const { view, referenceId } = n.open;
  if (view === 'ADVISEE') {
    if (!referenceId) return { href: RUTA_DE_LA_SEMANA };
    // Con la nota, o con el pedido, a la vista: es lo que se fue a leer.
    const contexto = n.kind === 'COORDINATION_NOTE_RECEIVED' ? 'equipo' : n.kind.startsWith('FORM_') ? 'pedidos' : null;
    return { href: hrefDeFicha(referenceId, 'general', null, contexto ? { contexto } : {}) };
  }
  if (view === 'PRO_HOME' && n.kind === 'RELATIONSHIP_REQUEST_REJECTED') return { abre: 'lo-anterior' };
  // Un pedido que te mandaron se contesta en Vínculos.
  if (view === 'RELATIONSHIPS' || n.kind === 'RELATIONSHIP_REQUEST_RECEIVED') return { href: '/account/relationships' };
  if (view === 'PRO_HOME') return { href: RUTA_DE_LA_SEMANA };
  return null;
}
/** De esta cuenta como persona acompañada: su plan, su revisión o un recordatorio. En la web no tienen pantalla. */
export const seVeEnLaApp = (n: Novedad): boolean => !['ADVISEE', 'PRO_HOME', 'RELATIONSHIPS', 'NEWS'].includes(n.open.view);

// ─── Por día y por persona ────────────────────────────────────────────────────────────────────

export const delArea = (alcance: Alcance | null): Area | null => AREAS.find((a) => AREA[a].alcance === alcance) ?? null;

/** De quién habla: la persona de la ficha a la que lleva o, si no lleva a ninguna, quien la originó. Las de BE, de nadie. */
export interface DeQuien {
  readonly clave: string;
  readonly identidad: string | null;
  readonly nombre: string;
}
export interface DeUnaPersona {
  readonly quien: DeQuien;
  readonly novedades: readonly Novedad[];
}
export interface DeUnDia {
  readonly dia: string;
  readonly titulo: string;
  readonly personas: readonly DeUnaPersona[];
}

type Actor = NonNullable<Novedad['source']>;
export interface Nombres {
  readonly delAsesorado: (a: Actor) => string;
  readonly delProfesional: (a: Actor) => string;
}

export function deQuien(n: Novedad, acompanas: ReadonlyMap<string, string>, nombres: Nombres): DeQuien {
  const ficha = n.open.view === 'ADVISEE' ? n.open.referenceId : null;
  const suyo = ficha ? acompanas.get(ficha) : undefined;
  if (ficha && suyo) return { clave: ficha, identidad: ficha, nombre: suyo };
  if (!n.source) return { clave: 'be', identidad: null, nombre: 'BE' };
  return { clave: n.source.identityId, identidad: n.source.identityId, nombre: ficha === n.source.identityId ? nombres.delAsesorado(n.source) : nombres.delProfesional(n.source) };
}

const tituloDelDia = (dia: string, hoy: string): string => (dia === hoy ? 'Hoy' : dia === masDias(hoy, -1) ? 'Ayer' : elDiaYSuNombre(dia, hoy));

/** En el orden en que llegaron: el día por cuándo pasó y, adentro, cada persona una sola vez, donde aparece primero. */
export function porDia(items: readonly Novedad[], hoy: string, zona: string, quien: (n: Novedad) => DeQuien): DeUnDia[] {
  const dias = new Map<string, Map<string, { quien: DeQuien; novedades: Novedad[] }>>();
  for (const n of [...items].sort((a, b) => Date.parse(cuandoFue(b)) - Date.parse(cuandoFue(a)))) {
    const dia = fechaCivil(cuandoFue(n), zona);
    const personas = dias.get(dia) ?? new Map<string, { quien: DeQuien; novedades: Novedad[] }>();
    dias.set(dia, personas);
    const q = quien(n);
    const suyas = personas.get(q.clave);
    if (suyas) suyas.novedades.push(n);
    else personas.set(q.clave, { quien: q, novedades: [n] });
  }
  return [...dias].map(([dia, personas]) => ({ dia, titulo: tituloDelDia(dia, hoy), personas: [...personas.values()] }));
}
