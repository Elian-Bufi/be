/**
 * Personas: lo que se sabe de cada una y cómo se dice, sin React ni red (`test/nuevo-personas.test.mjs`).
 *
 * Sale de tres lecturas que ya existían: los vínculos (quién es y qué áreas ves), la cartera (qué está pendiente, con el último
 * registro de esa área) y la cola de revisiones (cuáles se hicieron y falta aplicar, y qué plan no tiene ninguna acordada).
 * - **Una revisión hecha que falta aplicar no va también como vencida:** lo que queda por hacer es aplicarla (`cola-de-revisiones.ts`).
 * - **Lo que no se sabe no se inventa.** La cartera trae las áreas con algo pendiente: de las demás no se dice cuándo fue el último
 *   registro ni cuándo toca la próxima revisión. Eso lo lee el vistazo, de a una persona.
 * - **Se habla de lo que hay que hacer, nunca de cómo es la persona:** nada la califica, ni por lo que registra ni por lo que no.
 */
import { diasEntreFechas, fechaCivil, numero, type Alcance, type DashboardResponse, type ItemDeLaCola, type NombreDeIcono, type PendienteDeCartera, type TipoDePendiente } from '@be/domain';
import { diaDelAnioEnCurso, nombreDelDiaDeLaSemana } from '../../../lib/formato';
import { buscarEnElDirectorio, enOrdenAlfabetico, type PersonaDelDirectorio } from '../../pro/directorio';

export const RUTA_DE_PERSONAS = '/nuevo/personas';

// ─── Las áreas ────────────────────────────────────────────────────────────────────────────────

export const AREAS = ['nutricion', 'entrenamiento', 'antropometria'] as const;
export type Area = (typeof AREAS)[number];

/** El nombre de cada área acá, en el vínculo (`alcance`) y en las rutas y las lecturas (`dominio`). */
export const AREA: Readonly<Record<Area, { readonly nombre: string; readonly icono: NombreDeIcono; readonly alcance: Alcance; readonly dominio: PendienteDeCartera['domain'] }>> = {
  nutricion: { nombre: 'Nutrición', icono: 'nutricion', alcance: 'NUTRICION', dominio: 'nutrition' },
  entrenamiento: { nombre: 'Entrenamiento', icono: 'entrenamiento', alcance: 'ENTRENAMIENTO', dominio: 'training' },
  antropometria: { nombre: 'Antropometría', icono: 'antropometria', alcance: 'ANTROPOMETRIA', dominio: 'anthropometry' },
};
const delDominio = (dominio: string): Area => AREAS.find((a) => AREA[a].dominio === dominio.toLowerCase()) ?? 'nutricion';

// ─── Lo pendiente ─────────────────────────────────────────────────────────────────────────────

export type Que = 'vencida' | 'proxima' | 'sin-aplicar' | 'sin-fecha' | 'sin-acordar' | 'borrador' | 'sin-plan' | 'formulario' | 'toma';

export interface Pendiente {
  readonly que: Que;
  readonly area: Area;
  /** Para cuándo estaba acordada la revisión o, en lo demás, desde cuándo espera. */
  readonly dia: string | null;
  /** Los días que pasaron desde ese día; negativos, los que faltan. */
  readonly dias: number | null;
  /** De una revisión hecha que falta aplicar: cuál es. */
  readonly revisionId: string | null;
}

const QUE_ES: Readonly<Record<TipoDePendiente, Que>> = {
  REVIEW_OVERDUE: 'vencida',
  REVIEW_DUE_SOON: 'proxima',
  REVIEW_UNDATED: 'sin-fecha',
  PLAN_DRAFT_PENDING: 'borrador',
  NO_ACTIVE_PLAN: 'sin-plan',
  FORM_REQUEST_OPEN: 'formulario',
  ANTHRO_DRAFT_PENDING: 'toma',
};
/** Las que dejan de decirse cuando la revisión ya está hecha. */
const ES_LA_ACORDADA: ReadonlySet<Que> = new Set(['vencida', 'proxima', 'sin-fecha']);
/** En qué orden van: primero lo que ya esperó, por lo que esperó; después lo que viene, por lo que falta; y al final lo que no tiene día. */
const PUESTO: Readonly<Record<Que, number>> = { vencida: 0, 'sin-aplicar': 0, proxima: 1, 'sin-fecha': 2, borrador: 3, 'sin-plan': 4, 'sin-acordar': 5, formulario: 6, toma: 7 };
const comparar = (a: Pendiente, b: Pendiente): number => PUESTO[a.que] - PUESTO[b.que] || (b.dias ?? -9999) - (a.dias ?? -9999) || AREAS.indexOf(a.area) - AREAS.indexOf(b.area);

/** Los atajos de arriba de la lista: qué tiene cada persona, en grupos. */
export const GRUPOS = ['vencida', 'proxima', 'sin-aplicar', 'a-medias', 'sin-responder', 'sin-plan', 'sin-fecha', 'nada'] as const;
export type Grupo = (typeof GRUPOS)[number];
const GRUPO_DE: Readonly<Record<Que, Grupo>> = {
  vencida: 'vencida',
  proxima: 'proxima',
  'sin-aplicar': 'sin-aplicar',
  borrador: 'a-medias',
  toma: 'a-medias',
  formulario: 'sin-responder',
  'sin-plan': 'sin-plan',
  'sin-fecha': 'sin-fecha',
  'sin-acordar': 'sin-fecha',
};
export const GRUPO: Readonly<Record<Grupo, { readonly texto: string; readonly con: string }>> = {
  vencida: { texto: 'Revisión vencida', con: 'con una revisión vencida' },
  proxima: { texto: 'Próximos 7 días', con: 'con una revisión en los próximos 7 días' },
  'sin-aplicar': { texto: 'Sin aplicar', con: 'con una revisión sin aplicar' },
  'a-medias': { texto: 'A medio hacer', con: 'con algo a medio hacer' },
  'sin-responder': { texto: 'Formulario sin responder', con: 'con un formulario sin responder' },
  'sin-plan': { texto: 'Sin plan activo', con: 'sin plan activo' },
  'sin-fecha': { texto: 'Sin fecha de revisión', con: 'sin fecha de revisión' },
  nada: { texto: 'Nada pendiente', con: 'sin nada pendiente' },
};

const enDias = (n: number): string => (n === 1 ? '1 día' : `${numero(n)} días`);
/** «venció hace 11 días», «es mañana», «plan en borrador». */
export function cuando({ que, dias }: Pick<Pendiente, 'que' | 'dias'>): string {
  const pasaron = dias ?? 0;
  switch (que) {
    case 'vencida':
      return pasaron === 1 ? 'venció ayer' : `venció hace ${enDias(pasaron)}`;
    case 'proxima':
      return pasaron === 0 ? 'es hoy' : pasaron === -1 ? 'es mañana' : `en ${enDias(-pasaron)}`;
    case 'sin-aplicar':
      return 'revisada y sin aplicar';
    case 'sin-fecha':
      return 'revisión sin fecha';
    case 'sin-acordar':
      return 'sin revisión acordada';
    case 'borrador':
      return 'plan en borrador';
    case 'sin-plan':
      return 'sin plan activo';
    case 'formulario':
      return 'formulario sin responder';
    case 'toma':
      return 'toma en preparación';
  }
}
const conMayuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
/** «Nutrición, venció hace 11 días». Mirando una sola área, su nombre no se repite en cada renglón. */
export const enUnaFrase = (p: Pendiente, unaSolaArea = false): string => (unaSolaArea ? conMayuscula(cuando(p)) : `${AREA[p.area].nombre}, ${cuando(p)}`);

/** Dónde se resuelve, en la versión anterior mientras la ficha no se pase a la nueva: el botón dice qué se hace. */
export function queHacer(personaId: string, p: Pendiente): { readonly texto: string; readonly href: string } {
  const id = encodeURIComponent(personaId);
  const en = (resto: string): string => `/pro/advisees/${AREA[p.area].dominio}?id=${id}&${resto}`;
  switch (p.que) {
    case 'vencida':
    case 'proxima':
    case 'sin-fecha':
    case 'sin-acordar':
      return { texto: 'Revisar', href: en('vista=revisiones&preparar=1') };
    case 'sin-aplicar':
      return { texto: 'Aplicar', href: en(`vista=revisiones${p.revisionId ? `&revision=${encodeURIComponent(p.revisionId)}` : ''}`) };
    case 'borrador':
      return { texto: 'Seguir', href: en('vista=plan') };
    case 'sin-plan':
      return { texto: 'Empezarlo', href: en('vista=plan') };
    case 'formulario':
      return { texto: 'Ver', href: `/pro/advisees/forms?id=${id}&vista=solicitudes` };
    case 'toma':
      return { texto: 'Seguir', href: en('vista=preparacion') };
  }
}
/** La ficha de la persona, por ahora en la versión anterior. */
export const hrefDeLaFicha = (personaId: string): string => `/pro/advisees?id=${encodeURIComponent(personaId)}`;
export const hrefDelArea = (personaId: string, area: Area): string => `/pro/advisees/${AREA[area].dominio}?id=${encodeURIComponent(personaId)}&vista=${area === 'antropometria' ? 'evaluaciones' : 'resumen'}`;

// ─── El recorrido de cada área: del último registro a la próxima revisión ─────────────────────

export interface Hilo {
  readonly area: Area;
  /** El último registro: `null`, todavía no tiene ninguno; `undefined`, no se sabe. */
  readonly ultimo: string | null | undefined;
  readonly revision: { readonly dia: string; readonly como: 'vencida' | 'acordada' | 'sin-aplicar' } | null;
}

/** El día de cada marca: primero los de las revisiones. */
export const diasDe = (hilos: readonly Hilo[]): string[] => [...hilos.map((h) => h.revision?.dia), ...hilos.map((h) => h.ultimo)].filter((d) => typeof d === 'string');

const DIA = 86_400_000;
const masDias = (dia: string, n: number): string => new Date(Date.parse(`${dia}T00:00:00Z`) + n * DIA).toISOString().slice(0, 10);
const lunesDe = (dia: string): string => masDias(dia, -((new Date(`${dia}T00:00:00Z`).getUTCDay() + 6) % 7));
/** Hasta dónde llega el eje para cada lado, como mucho. Lo que queda afuera se marca en el borde. */
const PARA_ATRAS = 35;
const PARA_ADELANTE = 42;

/** Un eje de semanas enteras, de lunes a domingo, con hoy en su lugar. */
export interface Escala {
  readonly desde: string;
  readonly dias: number;
  readonly hoy: string;
  /** Los lunes, con su lugar de 0 a 100. */
  readonly lunes: readonly { readonly dia: string; readonly en: number }[];
}
/** Sale de las marcas que hay, con una semana para cada lado al menos: filtrar no lo cambia si se le dan las de todas. */
export function escalaDe(marcas: readonly string[], hoy: string): Escala {
  const lejos = marcas.map((d) => diasEntreFechas(hoy, d));
  const desde = lunesDe(masDias(hoy, Math.max(-PARA_ATRAS, Math.min(-7, ...lejos))));
  const hasta = masDias(lunesDe(masDias(hoy, Math.min(PARA_ADELANTE, Math.max(7, ...lejos)))), 6);
  const dias = diasEntreFechas(desde, hasta) + 1;
  return { desde, dias, hoy, lunes: Array.from({ length: dias / 7 }, (_, i) => ({ dia: masDias(desde, i * 7), en: enElMedio(i * 7, dias) })) };
}
/** Cada cosa va en el medio de su día: lo de un lunes cae justo sobre la línea de ese lunes. */
const enElMedio = (n: number, dias: number): number => ((n + 0.5) / dias) * 100;
/** El lugar de un día en el eje, de 0 a 100. `afuera`: es de antes o de después de lo que entra. */
export function lugarEn({ desde, dias }: Pick<Escala, 'desde' | 'dias'>, dia: string): { readonly en: number; readonly afuera: 'antes' | 'despues' | null } {
  const n = diasEntreFechas(desde, dia);
  return { en: enElMedio(Math.min(Math.max(n, 0), dias - 1), dias), afuera: n < 0 ? 'antes' : n >= dias ? 'despues' : null };
}
/** De esos días, los que entran con su fecha escrita en un eje de ese ancho: en el orden en que vienen, cada uno que no se pise con hoy ni con uno ya puesto. */
export function conSuFecha(dias: readonly string[], escala: Escala, ancho: number, haceFalta: number): { readonly dia: string; readonly en: number }[] {
  const ocupados = [lugarEn(escala, escala.hoy).en];
  return dias.flatMap((dia) => {
    const { en, afuera } = lugarEn(escala, dia);
    if (afuera || ocupados.some((o) => (Math.abs(o - en) / 100) * ancho < haceFalta)) return [];
    ocupados.push(en);
    return [{ dia, en }];
  });
}
/** Los lunes del eje, de hoy hacia afuera. */
export const losLunes = ({ lunes, hoy }: Escala): string[] => lunes.map((l) => l.dia).sort((a, b) => Math.abs(diasEntreFechas(hoy, a)) - Math.abs(diasEntreFechas(hoy, b)));

// ─── Cada persona ─────────────────────────────────────────────────────────────────────────────

export interface Persona extends PersonaDelDirectorio {
  /** Hay otra que se llama igual: al lado del nombre va su referencia. */
  readonly conReferencia: boolean;
  /** Las áreas que ves. */
  readonly areas: readonly Area[];
  /** Lo pendiente en ellas, en orden. `null`: no se pudo leer. */
  readonly pendientes: readonly Pendiente[] | null;
  /** Falso si no se terminó de leer: que acá no haya nada no quiere decir que no haya. */
  readonly pendienteEntero: boolean;
  readonly hilos: readonly Hilo[];
}

/** Lo que dicen la cartera y la cola, y con qué día y en qué zona lo dicen. */
export interface LoPendiente {
  readonly hoy: string;
  readonly zona: string;
  readonly cartera: readonly PendienteDeCartera[];
  readonly cola: readonly ItemDeLaCola[];
  /** Falso si alguna de las dos se cortó a mitad: hay más. */
  readonly completo: boolean;
}

const agrupar = <T,>(items: readonly T[], de: (t: T) => string): ReadonlyMap<string, readonly T[]> => {
  const grupos = new Map<string, T[]>();
  for (const i of items) grupos.set(de(i), [...(grupos.get(de(i)) ?? []), i]);
  return grupos;
};

export function juntar(directorio: readonly PersonaDelDirectorio[], loPendiente: LoPendiente | null): Persona[] {
  const cuantasSeLlaman = new Map<string, number>();
  for (const p of directorio) cuantasSeLlaman.set(p.nombre, (cuantasSeLlaman.get(p.nombre) ?? 0) + 1);
  const cartera = agrupar(loPendiente?.cartera ?? [], (p) => p.advisee.identityId);
  const cola = agrupar(loPendiente?.cola ?? [], (q) => q.advisee.identityId);
  return directorio.map((p) => {
    const suya = cartera.get(p.identityId) ?? [];
    const enCola = cola.get(p.identityId) ?? [];
    return {
      ...p,
      conReferencia: (cuantasSeLlaman.get(p.nombre) ?? 0) > 1 && !p.nombre.endsWith(p.referencia),
      areas: AREAS.filter((a) => p.vinculos.some((v) => v.alcance === AREA[a].alcance && v.conAcceso)),
      pendientes: loPendiente ? pendientesDe(suya, enCola, loPendiente.hoy) : null,
      pendienteEntero: loPendiente?.completo ?? false,
      hilos: loPendiente ? hilosDe(suya, enCola, loPendiente.zona) : [],
    };
  });
}

function pendientesDe(cartera: readonly PendienteDeCartera[], cola: readonly ItemDeLaCola[], hoy: string): Pendiente[] {
  const hechas = new Set(cola.filter((q) => q.reason.code === 'NEXT_ACTION_PENDING').map((q) => delDominio(q.domain)));
  const conDias = (que: Que, area: Area, dia: string | null, revisionId: string | null = null): Pendiente => ({ que, area, dia, dias: dia ? diasEntreFechas(dia, hoy) : null, revisionId });
  const deLaCartera = cartera.map((p) => conDias(QUE_ES[p.kind], delDominio(p.domain), p.since)).filter((p) => !(ES_LA_ACORDADA.has(p.que) && hechas.has(p.area)));
  const deLaCola = cola.flatMap((q) => {
    if (q.reason.code === 'NEXT_ACTION_PENDING') return [conDias('sin-aplicar', delDominio(q.domain), q.pendingSince, q.sourceReferences.find((f) => f.type === 'REVIEW')?.id ?? null)];
    return q.reason.code === 'ACTIVE_PLAN_WITHOUT_REVIEW' ? [conDias('sin-acordar', delDominio(q.domain), q.pendingSince)] : [];
  });
  return [...deLaCartera, ...deLaCola].sort(comparar);
}

function hilosDe(cartera: readonly PendienteDeCartera[], cola: readonly ItemDeLaCola[], zona: string): Hilo[] {
  return AREAS.flatMap((area): Hilo[] => {
    const suya = cartera.filter((p) => delDominio(p.domain) === area);
    const hecha = cola.find((q) => delDominio(q.domain) === area && q.reason.code === 'NEXT_ACTION_PENDING');
    const acordada = suya.find((p) => (p.kind === 'REVIEW_OVERDUE' || p.kind === 'REVIEW_DUE_SOON') && p.since);
    if (suya.length === 0 && !hecha) return [];
    const ultimo = suya.length === 0 ? undefined : suya[0].lastActivityAt ? fechaCivil(suya[0].lastActivityAt, zona) : null;
    const revision = hecha
      ? ({ dia: hecha.pendingSince, como: 'sin-aplicar' } as const)
      : acordada?.since
        ? ({ dia: acordada.since, como: acordada.kind === 'REVIEW_OVERDUE' ? 'vencida' : 'acordada' } as const)
        : null;
    return [{ area, ultimo, revision }];
  });
}

/** Lo que se ve de una persona con un área elegida: solo lo de esa. */
export const deEsaArea = (p: Persona, area: Area | null): Persona => (area === null ? p : { ...p, pendientes: p.pendientes?.filter((x) => x.area === area) ?? null, hilos: p.hilos.filter((h) => h.area === area) });

// ─── Lo que se elige ──────────────────────────────────────────────────────────────────────────

export const ORDENES = ['atraso', 'registro', 'nombre', 'con-vos'] as const;
export type Orden = (typeof ORDENES)[number];
export interface Filtros {
  readonly area: Area | null;
  readonly grupo: Grupo | null;
  readonly orden: Orden;
}
export const SIN_FILTROS: Filtros = { area: null, grupo: null, orden: 'atraso' };
/** Si no se pudo leer lo pendiente, no se puede elegir ni ordenar por eso. */
export const sinLoPendiente = (f: Filtros): Filtros => ({ ...f, grupo: null, orden: f.orden === 'con-vos' ? 'con-vos' : 'nombre' });
/** Sin los filtros, en el mismo orden. */
export const limpios = (f: Filtros): Filtros => ({ ...SIN_FILTROS, orden: f.orden });
export const hayFiltros = (f: Filtros): boolean => f.area !== null || f.grupo !== null;

const uno = <V extends string>(de: readonly V[], valor: string | null): V | null => de.find((v) => v === valor) ?? null;
/** De la dirección. Lo que no se reconoce se ignora: un enlace viejo abre igual. */
export const leerFiltros = (p: { readonly get: (nombre: string) => string | null }): Filtros => ({
  area: uno(AREAS, p.get('area')),
  grupo: uno(GRUPOS, p.get('que')),
  orden: uno(ORDENES, p.get('orden')) ?? SIN_FILTROS.orden,
});
export function hrefDePersonas({ area, grupo, orden }: Filtros, persona: string | null = null): string {
  const partes = [area ? `area=${area}` : null, grupo ? `que=${grupo}` : null, orden === SIN_FILTROS.orden ? null : `orden=${orden}`, persona ? `persona=${encodeURIComponent(persona)}` : null].filter((x) => x !== null);
  return partes.length > 0 ? `${RUTA_DE_PERSONAS}?${partes.join('&')}` : RUTA_DE_PERSONAS;
}

export const conAcceso = (personas: readonly Persona[]): Persona[] => personas.filter((p) => p.areas.length > 0);
/** Las que hoy no ves en ninguna área: pausaron, terminaron o todavía no te dieron el permiso. */
export const sinAcceso = (personas: readonly Persona[], area: Area | null = null): Persona[] =>
  enOrdenAlfabetico(personas.filter((p) => p.areas.length === 0 && (area === null || p.vinculos.some((v) => v.alcance === AREA[area].alcance))));
export const buscar = (personas: readonly Persona[], texto: string): Persona[] => buscarEnElDirectorio(personas, texto);

/** Quiénes ves en esa área, ya con lo de esa área solo. */
export const enElArea = (personas: readonly Persona[], area: Area | null): Persona[] => (area === null ? [...personas] : personas.filter((p) => p.areas.includes(area)).map((p) => deEsaArea(p, area)));
/** Se leyó todo y no hay nada. */
export const sinNadaPendiente = (p: Pick<Persona, 'pendientes' | 'pendienteEntero'>): boolean => p.pendienteEntero && p.pendientes?.length === 0;
const esta = (p: Persona, grupo: Grupo): boolean => (grupo === 'nada' ? sinNadaPendiente(p) : (p.pendientes?.some((x) => GRUPO_DE[x.que] === grupo) ?? false));
/** Las que tienen eso, con eso adelante: es lo que se vino a mirar. */
export const delGrupo = (personas: readonly Persona[], grupo: Grupo | null): Persona[] =>
  grupo === null
    ? [...personas]
    : personas.filter((p) => esta(p, grupo)).map((p) => ({ ...p, pendientes: p.pendientes && [...p.pendientes].sort((a, b) => Number(GRUPO_DE[b.que] === grupo) - Number(GRUPO_DE[a.que] === grupo)) }));
export const cuantasPorGrupo = (personas: readonly Persona[]): ReadonlyMap<Grupo, number> => new Map(GRUPOS.map((g) => [g, personas.filter((p) => esta(p, g)).length]));

/** El último registro que se conoce de una persona, en cualquiera de las áreas a la vista. */
export function ultimoRegistro(p: Pick<Persona, 'hilos'>): string | null | undefined {
  const conocidos = p.hilos.map((h) => h.ultimo).filter((u) => u !== undefined);
  const conDia = conocidos.filter((u) => u !== null).sort();
  return conDia.at(-1) ?? (conocidos.length > 0 ? null : undefined);
}
export function ordenar(personas: readonly Persona[], orden: Orden): Persona[] {
  const porNombre = enOrdenAlfabetico(personas);
  if (orden === 'nombre') return porNombre;
  if (orden === 'con-vos') return porNombre.sort((a, b) => (a.conVosDesde ?? '9').localeCompare(b.conVosDesde ?? '9'));
  if (orden === 'registro') {
    // Primero quien todavía no registró nada; al final, de quien no se sabe.
    const peso = (p: Persona): string => {
      const u = ultimoRegistro(p);
      return u === undefined ? '9' : (u ?? '0');
    };
    return porNombre.sort((a, b) => peso(a).localeCompare(peso(b)));
  }
  return porNombre.sort((a, b) => {
    const [x, y] = [a.pendientes?.[0], b.pendientes?.[0]];
    return x && y ? PUESTO[x.que] - PUESTO[y.que] || (y.dias ?? -9999) - (x.dias ?? -9999) : Number(!x) - Number(!y);
  });
}

// ─── Cómo se dice ─────────────────────────────────────────────────────────────────────────────

export const enPersonas = (n: number): string => (n === 0 ? 'Nadie' : n === 1 ? '1 persona' : `${numero(n)} personas`);
/** «3 personas con una revisión vencida, en Nutrición». */
export function tituloDeLaLista(n: number, { area, grupo }: Pick<Filtros, 'area' | 'grupo'>, buscado = ''): string {
  return `${enPersonas(n)}${buscado ? ` con «${buscado}»` : ''}${grupo ? ` ${GRUPO[grupo].con}` : ''}${area ? `${grupo ? ',' : ''} en ${AREA[area].nombre}` : ''}`;
}
const JUNTO = '\u00a0';
/** «10 dic», y con el año si es de otro. Nunca se corta en dos renglones. */
export const elDiaCivil = (dia: string, hoy: string): string => diaDelAnioEnCurso(dia, hoy).replaceAll(' ', JUNTO);
export const elDiaDe = (instante: string, hoy: string, zona: string): string => elDiaCivil(fechaCivil(instante, zona), hoy);
/** «con vos desde nov 2025». */
export const conVosDesde = (instante: string, zona: string): string => `con vos desde ${new Intl.DateTimeFormat('es-AR', { month: 'short', year: 'numeric', timeZone: zona }).format(new Date(instante)).replaceAll(' ', JUNTO)}`;
/** El segundo renglón: lo que ordena la lista si no es el atraso y, si no, qué más hay pendiente o desde cuándo están juntos. */
export function deQuePaso(p: Persona, orden: Orden, unaSolaArea: boolean, { hoy, zona }: Pick<LoPendiente, 'hoy' | 'zona'>): string {
  const juntos = p.conVosDesde ? conVosDesde(p.conVosDesde, zona) : '';
  if (orden === 'con-vos') return juntos;
  if (orden === 'registro') {
    const u = ultimoRegistro(p);
    return u === undefined ? 'el último registro se ve al abrirla' : u === null ? 'sin registros todavía' : `último registro, ${elDiaCivil(u, hoy)}`;
  }
  const [, segunda, ...mas] = p.pendientes ?? [];
  if (!segunda) return juntos;
  const frase = enUnaFrase(segunda, unaSolaArea);
  return mas.length === 0 ? frase : `${frase} y ${numero(mas.length)} más`;
}
/** El recorrido de un área, para quien no ve el dibujo. */
export function enPalabras({ area, ultimo, revision }: Hilo, hoy: string): string {
  const COMO = { vencida: 'la revisión venció el', acordada: 'la próxima revisión es el', 'sin-aplicar': 'hay una revisión sin aplicar, del' } as const;
  const partes = [ultimo === undefined ? null : ultimo === null ? 'todavía sin registros' : `último registro el ${elDiaCivil(ultimo, hoy)}`, revision ? `${COMO[revision.como]} ${elDiaCivil(revision.dia, hoy)}` : null];
  const dice = partes.filter((x) => x !== null).join('; ');
  return dice ? `${AREA[area].nombre}: ${dice}.` : `${AREA[area].nombre}.`;
}

/** Lo pendiente en dos renglones: qué es, y cómo está con su día. */
export function enDosRenglones(p: Pendiente, hoy: string): { readonly que: string; readonly como: string } {
  const { nombre } = AREA[p.area];
  const corto = p.dia ? elDiaCivil(p.dia, hoy) : null;
  const largo = p.dia ? `el ${nombreDelDiaDeLaSemana(p.dia)} ${corto}` : null;
  const con = (dice: string, dia: string | null): string => (dia ? `${dice}${dia}` : dice);
  switch (p.que) {
    case 'vencida':
    case 'proxima':
      return { que: `Revisión de ${nombre}`, como: p.dias === 0 ? cuando(p) : con(`${cuando(p)}, `, largo) };
    case 'sin-aplicar':
      return { que: `Revisión de ${nombre}`, como: corto ? `se hizo el ${corto} y falta aplicarla` : 'se hizo y falta aplicarla' };
    case 'sin-fecha':
      return { que: `Revisión de ${nombre}`, como: 'acordada, sin una fecha' };
    case 'sin-acordar':
      return { que: `Revisión de ${nombre}`, como: 'no hay una acordada' };
    case 'borrador':
      return { que: `Plan de ${nombre}`, como: corto ? `en borrador desde el ${corto}` : 'en borrador' };
    case 'sin-plan':
      return { que: `Plan de ${nombre}`, como: 'no tiene uno activo' };
    case 'formulario':
      return { que: `Formulario de ${nombre}`, como: corto ? `enviado el ${corto}, sin responder` : 'sin responder' };
    case 'toma':
      return { que: `Toma de ${nombre}`, como: corto ? `en preparación desde el ${corto}` : 'en preparación' };
  }
}

// ─── El vistazo: lo que dice el tablero de una persona ────────────────────────────────────────

type Tablero = DashboardResponse['data'];
export interface DatoDelArea {
  readonly nombre: string;
  /** `null`: no tiene, y se dice con `falta`. */
  readonly valor: string | null;
  readonly falta: string;
}
export interface AreaDelTablero {
  readonly area: Area;
  readonly hilo: Hilo;
  readonly datos: readonly DatoDelArea[];
}
/**
 * El tablero trae la última fecha que se acordó, aunque después se haya aplicado una revisión sin acordar otra. Si esa fecha todavía
 * vale lo sabe la cola: con «sin revisión acordada» entre lo pendiente, no hay una próxima (`motivoDeLaCola`).
 */
export function areasDelTablero(tablero: Tablero, pendientes: readonly Pendiente[] | null, hoy: string, zona: string): AreaDelTablero[] {
  const elDia = (instante: string): string => fechaCivil(instante, zona);
  const desdeEl = (instante: string | undefined): string | null => (instante ? `desde el ${elDiaDe(instante, hoy, zona)}` : null);
  const { nutrition, training, anthropometry } = tablero.domains;
  const conPlan = (area: 'nutricion' | 'entrenamiento', resumen: PartesDeUnPlan | null, objetivo: string | null, ultimoRegistroEn: string | null): AreaDelTablero => {
    const ultimo = ultimoRegistroEn ? elDia(ultimoRegistroEn) : null;
    const revisadaEl = resumen?.lastReview ? elDia(resumen.lastReview.recordedAt) : null;
    // Con el seguimiento cerrado no queda nada que aplicar.
    const sinAplicar = Boolean(resumen?.activePlan) && resumen?.lastReview?.application === null;
    const proxima = pendientes?.some((p) => p.area === area && p.que === 'sin-acordar') ? null : (resumen?.activePlan?.nextReviewAt ?? null);
    const faltan = proxima ? diasEntreFechas(hoy, proxima) : 0;
    const revision: Hilo['revision'] = sinAplicar && revisadaEl ? { dia: revisadaEl, como: 'sin-aplicar' } : proxima ? { dia: proxima, como: faltan < 0 ? 'vencida' : 'acordada' } : null;
    return {
      area,
      hilo: { area, ultimo, revision },
      datos: [
        { nombre: 'Plan activo', valor: desdeEl(resumen?.activePlan?.activatedAt), falta: 'Todavía no tiene' },
        { nombre: 'Objetivo', valor: objetivo, falta: 'Todavía no tiene' },
        { nombre: 'Última revisión', valor: revisadaEl ? `${elDiaCivil(revisadaEl, hoy)}${sinAplicar ? ', sin aplicar' : ''}` : null, falta: 'Todavía ninguna' },
        { nombre: 'Próxima revisión', valor: proxima ? `${elDiaCivil(proxima, hoy)}, ${cuando({ que: faltan < 0 ? 'vencida' : 'proxima', dias: -faltan })}` : null, falta: 'Sin acordar' },
        { nombre: 'Último registro', valor: ultimo ? elDiaCivil(ultimo, hoy) : null, falta: 'Todavía ninguno' },
        ...(resumen?.draftPlan ? [{ nombre: 'Plan en borrador', valor: desdeEl(resumen.draftPlan.recordedAt), falta: '' }] : []),
      ],
    };
  };
  const areas: AreaDelTablero[] = [];
  if (nutrition.available) {
    const kcal = nutrition.summary?.objective?.estimatedEnergyRequirement.value;
    areas.push(conPlan('nutricion', nutrition.summary, kcal === undefined ? null : `${numero(kcal)}${JUNTO}kcal por día`, nutrition.summary?.lastIntakeAt ?? null));
  }
  if (training.available) areas.push(conPlan('entrenamiento', training.summary, training.summary?.objective?.statement ?? null, training.summary?.lastExecutionAt ?? null));
  if (anthropometry.available) {
    const toma = anthropometry.summary?.lastEvaluation?.occurredAt ?? null;
    const ultimo = toma ? elDia(toma) : null;
    areas.push({
      area: 'antropometria',
      hilo: { area: 'antropometria', ultimo, revision: null },
      datos: [
        { nombre: 'Última toma', valor: ultimo ? elDiaCivil(ultimo, hoy) : null, falta: 'Todavía ninguna' },
        { nombre: 'Tomas registradas', valor: numero(anthropometry.summary?.registeredEvaluations ?? 0), falta: '' },
      ],
    });
  }
  return areas;
}
/** Lo que tienen igual los resúmenes de Nutrición y de Entrenamiento. */
type PartesDeUnPlan = {
  readonly activePlan: { readonly activatedAt: string; readonly nextReviewAt: string | null } | null;
  readonly lastReview: { readonly recordedAt: string; readonly application: unknown } | null;
  readonly draftPlan: { readonly recordedAt: string } | null;
};
