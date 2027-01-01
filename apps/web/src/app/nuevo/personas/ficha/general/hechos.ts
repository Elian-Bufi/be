/**
 * Los hechos que ordenan la historia: la frase de arriba, las marcas de cada banda (revisiones y planes), lo que está abierto y lo
 * último que pasó. Sin React ni red (`test/nuevo-ficha-general.test.mjs`).
 * - **La frase cuenta hechos, con su base:** «registró comidas 5 de 10 días». Nunca dice si está bien ni cómo es la persona.
 * - **Lo de hoy no cuenta como que faltó:** el día sigue en curso.
 */
import { diasEntreFechas, fechaCivil, numero, type EntradaDeLineaDeTiempo, type VigenciaDePlan } from '@be/domain';
import { MESES_LARGOS, sumarDias } from '../../../../../lib/fecha-en-palabras';
import type { TableroDeUnaPersona } from '../../../datos/personas';
import { AREA, cuando, queHacer, type Area, type Pendiente } from '../../lectura';
import { enUnaLista } from '../cabeza/lo-nuevo';
import { hrefDeFicha, hrefDelDia, hrefDeLaRevision, hrefDeLaToma } from '../rutas';
import type { Rango } from './mirada';

// ─── Las revisiones y los planes ──────────────────────────────────────────────────────────────

export interface Revision {
  readonly id: string;
  readonly area: Area;
  readonly dia: string;
}
const REVISION: Readonly<Partial<Record<EntradaDeLineaDeTiempo['eventType'], Area>>> = { NUTRITION_REVIEW_RECORDED: 'nutricion', TRAINING_REVIEW_RECORDED: 'entrenamiento' };
export const TIPOS_DE_REVISION = Object.keys(REVISION).join(',');
/** De la más nueva a la más vieja. Dos del mismo día se marcan una vez, con la última. */
export function revisionesDe(entradas: readonly EntradaDeLineaDeTiempo[]): Revision[] {
  const vistas = new Set<string>();
  return entradas.flatMap((e) => {
    const area = REVISION[e.eventType];
    if (!area || e.state === 'ANNULLED' || vistas.has(`${area}|${e.occurredDate}`)) return [];
    vistas.add(`${area}|${e.occurredDate}`);
    return [{ id: e.source.id, area, dia: e.occurredDate }];
  });
}

/** Lo que va arriba de una banda, en su día. */
export type Marca =
  | { readonly que: 'revision'; readonly dia: string; readonly id: string }
  | { readonly que: 'plan'; readonly dia: string; readonly nombre: string }
  /** Ya regía cuando empiezan las fechas que se miran. */
  | { readonly que: 'plan-de-antes'; readonly dia: string; readonly nombre: string }
  | { readonly que: 'proxima'; readonly dia: string; readonly paso: boolean };
/** `proxima`: para cuándo quedó acordada la próxima revisión, haya pasado o no. */
export function marcasDe(area: Area, { desde, hasta }: Rango, hoy: string, revisiones: readonly Revision[], planes: readonly VigenciaDePlan[], proxima: string | null): Marca[] {
  const antes = planes.filter((p) => p.from < desde && (p.to === null || p.to >= desde)).at(-1);
  return [
    ...(antes ? [{ que: 'plan-de-antes', dia: desde, nombre: antes.label } as const] : []),
    ...planes.filter((p) => p.from >= desde && p.from <= hasta).map((p) => ({ que: 'plan', dia: p.from, nombre: p.label }) as const),
    ...revisiones.filter((r) => r.area === area && r.dia >= desde && r.dia <= hasta).map((r) => ({ que: 'revision', dia: r.dia, id: r.id }) as const),
    ...(proxima && hasta >= hoy && proxima >= desde ? [{ que: 'proxima', dia: proxima, paso: proxima < hoy } as const] : []),
  ].sort((a, b) => a.dia.localeCompare(b.dia));
}

/** Desde dónde se puede mirar con un toque: cada plan y la última revisión. */
export interface Etapa {
  readonly clave: string;
  readonly texto: string;
  readonly rango: Rango;
}
export function etapasDe(hoy: string, primerDia: string, planes: Readonly<Partial<Record<Area, readonly VigenciaDePlan[]>>>, revisiones: readonly Revision[]): Etapa[] {
  const deLasRevisiones = (['nutricion', 'entrenamiento'] as const).flatMap((area): Etapa[] => {
    const ultima = revisiones.find((r) => r.area === area);
    return ultima && ultima.dia < hoy ? [{ clave: `r-${area}`, texto: `Desde la última revisión de ${AREA[area].nombre}`, rango: { desde: ultima.dia, hasta: hoy } }] : [];
  });
  const deLosPlanes = (['nutricion', 'entrenamiento'] as const).flatMap((area) =>
    [...(planes[area] ?? [])]
      .reverse()
      .filter((p) => (p.to ?? hoy) > primerDia && p.from < hoy)
      .map((p): Etapa => ({ clave: `p-${p.planVersionId}`, texto: p.to === null ? `Desde que empezó este plan de ${AREA[area].nombre}` : `Con el plan ${p.label} de ${AREA[area].nombre}`, rango: { desde: p.from < primerDia ? primerDia : p.from, hasta: p.to ?? hoy } })),
  );
  return [...deLasRevisiones, ...deLosPlanes];
}

// ─── La frase ─────────────────────────────────────────────────────────────────────────────────

export interface Trozo {
  readonly texto: string;
  readonly fuerte?: true;
}
const fuerte = (texto: string): Trozo => ({ texto, fuerte: true });
/** «14 de diciembre», y con el año si es de otro. */
export const diaLargo = (dia: string, hoy: string): string => `${Number(dia.slice(8))}\u00a0de\u00a0${MESES_LARGOS[Number(dia.slice(5, 7)) - 1]}${dia.slice(0, 4) === hoy.slice(0, 4) ? '' : ` de ${dia.slice(0, 4)}`}`;

/** Con menos días que esto, la última revisión no dice nada todavía; con más que lo otro, ya no es desde ahí. */
const DESDE_LA_REVISION = { alMenos: 3, comoMucho: 90 } as const;
const LAS_ULTIMAS = 28;
/** Desde cuándo cuenta la frase en un área: su última revisión, si fue hace poco; si no, las últimas cuatro semanas o desde que empezó. */
export function desdeCuando(area: Area, hoy: string, revisiones: readonly Revision[], empezo: string | null): { readonly desde: string; readonly como: 'revision' | 'semanas' | 'empezo'; readonly dia: string } {
  const ultima = revisiones.find((r) => r.area === area);
  const hace = ultima ? diasEntreFechas(ultima.dia, hoy) : null;
  if (ultima && hace !== null && hace >= DESDE_LA_REVISION.alMenos && hace <= DESDE_LA_REVISION.comoMucho) return { desde: sumarDias(ultima.dia, 1), como: 'revision', dia: ultima.dia };
  const semanas = sumarDias(hoy, -LAS_ULTIMAS);
  return empezo && empezo > semanas ? { desde: empezo, como: 'empezo', dia: empezo } : { desde: semanas, como: 'semanas', dia: semanas };
}
type Cuando = ReturnType<typeof desdeCuando>;
/** Sin plan en un área y sin haber registrado nunca nada ahí, no falta nada: la frase no la nombra. */
export function noSeEsperaNada(area: 'nutricion' | 'entrenamiento', tablero: TableroDeUnaPersona): boolean {
  const { nutricion, entrenamiento } = loDeCadaArea(tablero);
  return area === 'nutricion' ? !nutricion?.activePlan && !nutricion?.registeredIntakes : !entrenamiento?.activePlan && !entrenamiento?.registeredExecutions;
}
/** El día que empieza su plan todavía no faltó a ninguna; la que ya hizo, sí se cuenta. */
export const seCuentanLasSesiones = (desde: string, hoy: string, hechas: number): boolean => hechas > 0 || diasEntreFechas(desde, hoy) > 0;

export interface ParaLaFrase {
  readonly hoy: string;
  /** Los días con comidas registradas, de los que pasaron desde ese día. */
  readonly comidas: { readonly desde: Cuando; readonly con: number; readonly de: number; /** Hoy ya anotó alguna: el día no terminó y no entra en la cuenta, pero se dice. */ readonly hoy?: boolean } | null;
  readonly sesiones: { readonly desde: Cuando; readonly hechas: number } | null;
  /** Su última toma. */
  readonly toma: string | null;
  readonly pendientes: readonly Pendiente[];
  /** La próxima revisión acordada, si no venció. */
  readonly proxima: { readonly area: Area; readonly dia: string; /** La otra área, si es el mismo día. */ readonly tambien?: Area } | null;
}
const enDias = (n: number): string => (n === 1 ? '1 día' : `${numero(n)} días`);
const conMayuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const elPrincipio = (c: Cuando, hoy: string): string => (c.como === 'semanas' ? 'En las últimas cuatro semanas' : c.como === 'empezo' ? `Desde que empezó su plan, ${c.dia === hoy ? 'hoy' : `el ${diaLargo(c.dia, hoy)}`},` : `Desde la revisión del ${diaLargo(c.dia, hoy)}`);
const lasComidas = (c: NonNullable<ParaLaFrase['comidas']>): Trozo[] =>
  c.de === 0
    ? // Empezó hoy: no hay días de los que contar, pero lo que anotó se dice.
      [{ texto: 'registró ' }, fuerte('comidas')]
    : c.con === 0
    ? c.hoy
      ? [{ texto: 'registró comidas ' }, fuerte('solo hoy')]
      : [fuerte('no hay comidas registradas')]
    : [{ texto: 'registró comidas ' }, fuerte(`${c.con === c.de ? (c.de === 1 ? 'ese día' : `los ${enDias(c.de)}`) : `${numero(c.con)} de ${enDias(c.de)}`}${c.hoy ? ' y hoy' : ''}`)];
const lasSesiones = (s: NonNullable<ParaLaFrase['sesiones']>): Trozo[] => (s.hechas === 0 ? [fuerte('no hay sesiones registradas')] : [{ texto: 'hizo ' }, fuerte(s.hechas === 1 ? '1 sesión' : `${numero(s.hechas)} sesiones`)]);

/** Lo que registró desde la última revisión y qué pasa con la próxima. En trozos: lo que importa va más fuerte. */
export function laFrase({ hoy, comidas, sesiones, toma, pendientes, proxima }: ParaLaFrase): Trozo[] {
  const que: Trozo[] = [];
  const c = comidas && (comidas.de > 0 || comidas.hoy) ? comidas : null;
  const juntas = c && sesiones && c.desde.desde === sesiones.desde.desde;
  if (juntas) {
    que.push({ texto: `${elPrincipio(c.desde, hoy)} ` });
    if (c.con === 0 && !c.hoy && sesiones.hechas === 0) que.push(fuerte('no hay comidas ni sesiones registradas'));
    else if (c.con === 0 && !c.hoy) que.push(...lasSesiones(sesiones), { texto: ' y ' }, ...lasComidas(c));
    else que.push(...lasComidas(c), { texto: `${c.con > 0 && c.hoy ? ',' : ''}${sesiones.hechas === 0 ? ' y ' : ' e '}` }, ...lasSesiones(sesiones));
    que.push({ texto: '.' });
  } else {
    if (c) que.push({ texto: `${elPrincipio(c.desde, hoy)} ` }, ...lasComidas(c), { texto: '.' });
    if (sesiones) {
      const suya = c && sesiones.desde.como === 'revision' ? `Desde la de Entrenamiento, del ${diaLargo(sesiones.desde.dia, hoy)},` : elPrincipio(sesiones.desde, hoy);
      que.push({ texto: `${c ? ' ' : ''}${suya} ` }, ...lasSesiones(sesiones), { texto: '.' });
    }
  }
  const yaDijoRevision = [c?.desde, sesiones?.desde].some((d) => d?.como === 'revision');
  const deQue = (area: Area): string => (yaDijoRevision ? `La de ${AREA[area].nombre}` : `La revisión de ${AREA[area].nombre}`);
  const vencida = pendientes.find((p) => p.que === 'vencida');
  const sinAplicar = pendientes.filter((p) => p.que === 'sin-aplicar');
  if (vencida) que.push({ texto: ` ${deQue(vencida.area)} ` }, fuerte(cuando(vencida)), { texto: '.' });
  else if (sinAplicar.length > 0) que.push({ texto: ' Falta aplicar ' }, fuerte(sinAplicar.length > 1 ? 'las dos revisiones' : deQue(sinAplicar[0].area).replace('La', 'la')), { texto: '.' });
  else if (proxima) que.push({ texto: ` La próxima${yaDijoRevision ? '' : ' revisión'}, de ${enUnaLista([proxima.area, ...(proxima.tambien ? [proxima.tambien] : [])].map((a) => AREA[a].nombre))}, ` }, fuerte(proxima.dia === hoy ? 'es hoy' : `es el ${diaLargo(proxima.dia, hoy)}`), { texto: '.' });
  // Sin comidas ni sesiones para contar, lo que hay es la toma.
  if (toma && !c && !sesiones) que.push({ texto: `${que.length > 0 ? ' ' : ''}La última toma ` }, fuerte(`es del ${diaLargo(toma, hoy)}`), { texto: '.' });
  return que.map((t, i) => (i === 0 ? { ...t, texto: conMayuscula(t.texto.trimStart()) } : t));
}

/** Lo que dice el tablero de cada área; `null`, no se puede ver. */
export function loDeCadaArea({ domains: { nutrition, training, anthropometry } }: TableroDeUnaPersona) {
  return { nutricion: nutrition.available ? nutrition.summary : null, entrenamiento: training.available ? training.summary : null, antropometria: anthropometry.available ? anthropometry.summary : null };
}
/** De quien todavía no registró nada en ninguna de esas áreas: qué hay y qué falta. */
export function sinNadaTodavia(tablero: TableroDeUnaPersona): boolean {
  const { nutricion, entrenamiento, antropometria } = loDeCadaArea(tablero);
  return !nutricion?.registeredIntakes && !entrenamiento?.registeredExecutions && !antropometria?.registeredEvaluations;
}
export interface ComoEmpieza {
  readonly area: Area;
  /** El día en que se activó su plan; `null`, no tiene uno activo. */
  readonly plan: string | null;
  readonly borrador: boolean;
  /** Lo que indica su objetivo, en kcal por día. */
  readonly energia: number | null;
}
export function comoEmpieza(tablero: TableroDeUnaPersona, zona: string): ComoEmpieza[] {
  const lo = loDeCadaArea(tablero);
  return (['nutricion', 'entrenamiento'] as const).flatMap((area) => {
    const suyo = lo[area];
    return suyo ? [{ area, plan: suyo.activePlan ? fechaCivil(suyo.activePlan.activatedAt, zona) : null, borrador: suyo.draftPlan !== null, energia: area === 'nutricion' ? (lo.nutricion?.objective?.estimatedEnergyRequirement.value ?? null) : null }] : [];
  });
}
export function laFraseDeQuienEmpieza(como: readonly ComoEmpieza[], hoy: string): Trozo[] {
  const con = como.filter((c) => c.plan !== null);
  const sin = como.filter((c) => c.plan === null);
  return [
    { texto: 'Todavía ' },
    fuerte('no hay nada registrado'),
    { texto: '.' },
    ...con.flatMap((c) => [{ texto: ` El plan de ${AREA[c.area].nombre} empezó el ` }, fuerte(diaLargo(c.plan!, hoy)), ...(c.energia === null ? [] : [{ texto: ', con un objetivo de ' }, fuerte(`${numero(c.energia)}\u00a0kcal por día`)]), { texto: '.' }]),
    ...(sin.length > 0 ? [{ texto: ` En ${enUnaLista(sin.map((c) => AREA[c.area].nombre))} ` }, fuerte(sin.every((c) => c.borrador) ? 'el plan está en borrador' : 'falta activar un plan'), { texto: '.' }] : []),
  ];
}

// ─── Lo que está abierto ──────────────────────────────────────────────────────────────────────

export type Resolver = { readonly href: string } | { readonly abre: 'whatsapp' | 'pedidos' };
export interface Abierto {
  readonly clave: string;
  readonly area: Area;
  readonly que: string;
  readonly como: string;
  readonly boton: string;
  readonly resolver: Resolver;
}
function deUnPendiente(id: string, p: Pendiente): Pick<Abierto, 'que' | 'boton' | 'resolver'> {
  const { href } = queHacer(id, p);
  switch (p.que) {
    case 'vencida':
    case 'proxima':
    case 'sin-fecha':
    case 'sin-acordar':
      return { que: `Revisión de ${AREA[p.area].nombre}`, boton: 'Preparar', resolver: { href } };
    case 'sin-aplicar':
      return { que: `Revisión de ${AREA[p.area].nombre}`, boton: 'Aplicar', resolver: { href } };
    case 'borrador':
      return { que: `Plan de ${AREA[p.area].nombre}`, boton: 'Seguir', resolver: { href } };
    case 'sin-plan':
      return { que: `Plan de ${AREA[p.area].nombre}`, boton: 'Empezarlo', resolver: { href } };
    case 'formulario':
      return { que: `Formulario de ${AREA[p.area].nombre}`, boton: 'Ver', resolver: { abre: 'pedidos' } };
    case 'toma':
      return { que: 'Toma de Antropometría', boton: 'Seguir', resolver: { href } };
  }
}
const COMO: Readonly<Partial<Record<Pendiente['que'], string>>> = { borrador: 'En borrador', 'sin-plan': 'No tiene uno activo', formulario: 'Sin responder', toma: 'En preparación', 'sin-aplicar': 'Hecha, sin aplicar', 'sin-fecha': 'Sin fecha', 'sin-acordar': 'Sin fecha acordada' };
/** Con menos días, no llama la atención: puede ser un fin de semana. */
const SIN_REGISTRAR = 4;
export function loAbierto(id: string, hoy: string, pendientes: readonly Pendiente[], ultimos: readonly { readonly area: Area; readonly dia: string }[], dice: (dia: string) => string): Abierto[] {
  const deLaCartera = pendientes.map((p): Abierto => ({ clave: `${p.que}-${p.area}`, area: p.area, ...deUnPendiente(id, p), como: COMO[p.que] ?? conMayuscula(cuando(p)) }));
  const callados = ultimos.flatMap(({ area, dia }): Abierto[] => {
    const hace = diasEntreFechas(dia, hoy);
    return hace < SIN_REGISTRAR ? [] : [{ clave: `callado-${area}`, area, que: area === 'nutricion' ? 'Sin comidas registradas' : 'Sin sesiones registradas', como: `Desde el ${dice(dia)}, hace ${enDias(hace)}`, boton: 'Escribirle', resolver: { abre: 'whatsapp' } }];
  });
  // Escribirle es una sola cosa, aunque falten las dos.
  return [...deLaCartera, ...callados.map((c, i) => (i === 0 ? c : { ...c, boton: '' }))];
}

// ─── Lo último ────────────────────────────────────────────────────────────────────────────────

export interface LoQuePaso {
  readonly clave: string;
  readonly area: Area;
  readonly dia: string;
  readonly que: string;
  readonly detalle: string | null;
  readonly href: string | null;
}
const DE_CADA_DOMINIO: Readonly<Record<string, Area>> = { NUTRITION: 'nutricion', TRAINING: 'entrenamiento', ANTHROPOMETRY: 'antropometria' };
const detalleDe = (e: EntradaDeLineaDeTiempo, rotulo: string): string | null => e.details.find((d) => d.label === rotulo)?.value ?? null;
const despuesDelPunto = (titulo: string): string | null => titulo.split(' · ')[1] ?? null;

const enMinuscula = (t: string): string => t.charAt(0).toLocaleLowerCase('es-AR') + t.slice(1);
function queEs(e: EntradaDeLineaDeTiempo, area: Area): { readonly que: string; readonly detalle: string | null } {
  switch (e.eventType) {
    case 'TRAINING_SESSION_RECORDED': {
      const como = detalleDe(e, 'Condición');
      return { que: despuesDelPunto(e.title) ?? 'Una sesión', detalle: como ? `Sesión ${enMinuscula(como)}` : null };
    }
    case 'ANTHROPOMETRIC_EVALUATION_RECORDED':
      return { que: 'Toma de Antropometría', detalle: detalleDe(e, 'Protocolo') };
    case 'NUTRITION_REVIEW_RECORDED':
    case 'TRAINING_REVIEW_RECORDED':
      return { que: `Revisión de ${AREA[area].nombre}`, detalle: detalleDe(e, 'Resultado') };
    case 'NUTRITION_PLAN_ACTIVATED':
    case 'TRAINING_PLAN_ACTIVATED':
      return { que: `Empezó un plan de ${AREA[area].nombre}`, detalle: conMayuscula(despuesDelPunto(e.title) ?? '') || null };
    default:
      return { que: e.title, detalle: null };
  }
}
function adonde(id: string, area: Area, e: EntradaDeLineaDeTiempo): string | null {
  switch (e.eventType) {
    case 'TRAINING_SESSION_RECORDED':
      return hrefDelDia(id, 'entrenamiento', e.occurredDate);
    case 'ANTHROPOMETRIC_EVALUATION_RECORDED':
      return hrefDeLaToma(id, e.source.id);
    case 'NUTRITION_REVIEW_RECORDED':
    case 'TRAINING_REVIEW_RECORDED':
      return hrefDeLaRevision(id, e.source.id);
    case 'NUTRITION_PLAN_ACTIVATED':
    case 'TRAINING_PLAN_ACTIVATED':
      return hrefDeFicha(id, area, 'plan');
    default:
      return null;
  }
}
/** Lo más nuevo primero. Lo que se repite un mismo día va junto: lo que comió, o dos revisiones de un área (se abre la última). */
export function loUltimo(id: string, entradas: readonly EntradaDeLineaDeTiempo[], cuantas: number): LoQuePaso[] {
  const cosas: LoQuePaso[] = [];
  const comidas = new Map<string, { lugar: number; nombres: string[] }>();
  const revisiones = new Map<string, { lugar: number; cuantas: number }>();
  for (const e of entradas) {
    // Lo corregido o completado después sigue contando: solo no va lo anulado.
    if (e.state === 'ANNULLED') continue;
    const area = DE_CADA_DOMINIO[e.domain] ?? 'nutricion';
    if (e.eventType === 'MEAL_RECORDED') {
      const suyas = comidas.get(e.occurredDate) ?? { lugar: cosas.length, nombres: [] };
      const nombre = despuesDelPunto(e.title);
      if (nombre) suyas.nombres.unshift(nombre);
      if (!comidas.has(e.occurredDate)) cosas.push({ clave: `c-${e.occurredDate}`, area, dia: e.occurredDate, que: '', detalle: null, href: hrefDelDia(id, 'nutricion', e.occurredDate) });
      comidas.set(e.occurredDate, suyas);
      continue;
    }
    if (TIPOS_DE_REVISION.includes(e.eventType)) {
      const deEseDia = `${area}-${e.occurredDate}`;
      const otra = revisiones.get(deEseDia);
      revisiones.set(deEseDia, { lugar: otra?.lugar ?? cosas.length, cuantas: (otra?.cuantas ?? 0) + 1 });
      if (otra) continue;
    }
    cosas.push({ clave: e.timelineEntryId, area, dia: e.occurredDate, ...queEs(e, area), href: adonde(id, area, e) });
  }
  for (const { lugar, nombres } of comidas.values()) {
    const n = Math.max(1, nombres.length);
    cosas[lugar] = { ...cosas[lugar], que: n === 1 ? 'Una comida' : `${numero(n)} comidas`, detalle: enUnaLista([...new Set(nombres)]) || null };
  }
  for (const { lugar, cuantas: n } of revisiones.values()) if (n > 1) cosas[lugar] = { ...cosas[lugar], que: `${numero(n)} revisiones de ${AREA[cosas[lugar].area].nombre}`, detalle: cosas[lugar].detalle && `La última: ${enMinuscula(cosas[lugar].detalle)}` };
  return cosas.slice(0, cuantas);
}
