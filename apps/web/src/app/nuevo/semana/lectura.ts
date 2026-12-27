/**
 * Tu semana: qué va en cada día de la línea, qué hay para empezar y cómo se dice, sin React ni red
 * (`test/nuevo-semana-lectura.test.mjs`). Parte de las mismas personas que muestra Personas (`personas/lectura.ts`): lo que se lee en una
 * pantalla y en la otra es lo mismo.
 * - **En la línea va lo que tiene día:** las revisiones (vencidas, hechas sin aplicar y por venir), los planes en borrador y las tomas en
 *   preparación, cada una en el suyo. Lo que es de antes o de después de lo que entra se junta en una columna de cada punta: no se pierde.
 * - **Cada cosa está en un solo lugar.** «Para empezar» es lo que te toca; lo que quedó a medio hacer y lo que espera a otra persona van
 *   aparte.
 * - **Se habla del trabajo, nunca de cómo es la persona.** «Venció» es una fecha que se acordó y pasó.
 */
import { diasEntreFechas, fechaCivil, numero, type InvitacionEnLaLista, type SolicitudDeVinculo } from '@be/domain';
import { nombreDelDiaDeLaSemana } from '../../../lib/formato';
import { agruparInvitaciones } from '../../pro/invitaciones-por-grupo';
import { primerNombre } from '../../pro/mesa';
import { AREA, AREAS, comparar, cuando, elDiaCivil, enDosRenglones, laQueSigue, masDias, queHacer, type Area, type Pendiente, type Persona, type Que } from '../personas/lectura';

export const RUTA_DE_LA_SEMANA = '/nuevo/semana';

// ─── Lo que se elige ──────────────────────────────────────────────────────────────────────────

export const VISTAS = ['linea', 'lista'] as const;
export type Vista = (typeof VISTAS)[number];
export interface Filtros {
  readonly ver: Vista;
  readonly area: Area | null;
}
/** De la dirección. Lo que no se reconoce se ignora: un enlace viejo abre igual. */
export const leerFiltros = (p: { readonly get: (nombre: string) => string | null }): Filtros => ({
  ver: VISTAS.find((v) => v === p.get('ver')) ?? 'linea',
  area: AREAS.find((a) => a === p.get('area')) ?? null,
});
/** `abierto`: la persona que se mira o, con «de a una», en qué se está. */
export function hrefDeLaSemana({ ver, area }: Filtros, abierto: { readonly parametro: 'persona' | 'de-a-una'; readonly valor: string } | null = null): string {
  const partes = [ver === 'linea' ? null : `ver=${ver}`, area ? `area=${area}` : null, abierto ? `${abierto.parametro}=${encodeURIComponent(abierto.valor)}` : null].filter((x) => x !== null);
  return partes.length > 0 ? `${RUTA_DE_LA_SEMANA}?${partes.join('&')}` : RUTA_DE_LA_SEMANA;
}

// ─── La línea ─────────────────────────────────────────────────────────────────────────────────

const EN_LA_LINEA: ReadonlySet<Que> = new Set(['borrador', 'toma']);

/** Lo de una persona en un área y un día. Si ese día tiene más de una cosa, van juntas: es una sola cara. */
export interface Marca {
  readonly clave: string;
  readonly persona: Persona;
  readonly area: Area;
  readonly dia: string;
  /** La primera es la que se dibuja. */
  readonly cosas: readonly [Pendiente, ...Pendiente[]];
}

/** Todas, por día y, en el mismo día, por nombre. */
export function marcasDe(personas: readonly Persona[], hoy: string): Marca[] {
  const marcas = personas.flatMap((persona) => {
    const cosa = (que: Que, area: Area, dia: string): Pendiente => persona.pendientes?.find((x) => x.que === que && x.area === area && x.dia === dia) ?? { que, area, dia, dias: diasEntreFechas(dia, hoy), revisionId: null };
    const suyas = [
      ...persona.hilos.flatMap((h) => {
        const sigue = laQueSigue(h, hoy);
        return [...(h.revision ? [cosa(h.revision.como === 'acordada' ? 'proxima' : h.revision.como, h.area, h.revision.dia)] : []), ...(sigue ? [cosa('proxima', h.area, sigue)] : [])];
      }),
      ...(persona.pendientes?.filter((x) => EN_LA_LINEA.has(x.que)) ?? []),
    ];
    const porDia = new Map<string, Marca>();
    for (const x of suyas) {
      if (!x.dia) continue;
      const clave = `${persona.identityId}|${x.area}|${x.dia}`;
      const hay = porDia.get(clave);
      porDia.set(clave, { clave, persona, area: x.area, dia: x.dia, cosas: hay ? [hay.cosas[0], ...hay.cosas.slice(1), x] : [x] });
    }
    return [...porDia.values()];
  });
  return marcas.sort((a, b) => a.dia.localeCompare(b.dia) || a.persona.nombre.localeCompare(b.persona.nombre, 'es'));
}

/** Los días que se ven para cada lado. Uno o dos de más para atrás entran igual; con más, lo viejo va junto en la punta. */
const PARA_ATRAS = 12;
const ENTRAN_IGUAL = 14;
const PARA_ADELANTE = 7;
/** Una fecha escrita cada tantos días. */
const CADA = 3;

export interface EjeDeLosDias {
  readonly hoy: string;
  readonly desde: string;
  readonly hasta: string;
  /** Hay algo de antes, o de después, de los días que se ven: tiene su columna en la punta. */
  readonly antes: boolean;
  readonly despues: boolean;
  /** Cuántas columnas son, con las de las puntas. */
  readonly columnas: number;
}
export function ejeDe(marcas: readonly Pick<Marca, 'dia'>[], hoy: string): EjeDeLosDias {
  const lejos = marcas.map((m) => diasEntreFechas(hoy, m.dia));
  const masVieja = -Math.min(0, ...lejos);
  const atras = masVieja > ENTRAN_IGUAL ? PARA_ATRAS : Math.max(7, masVieja);
  const [antes, despues] = [masVieja > atras, Math.max(0, ...lejos) > PARA_ADELANTE];
  return { hoy, desde: masDias(hoy, -atras), hasta: masDias(hoy, PARA_ADELANTE), antes, despues, columnas: atras + 1 + PARA_ADELANTE + Number(antes) + Number(despues) };
}
/** En qué columna va un día. */
function columnaDe({ desde, hasta, antes, columnas }: EjeDeLosDias, dia: string): number {
  if (dia < desde) return 0;
  return dia > hasta ? columnas - 1 : diasEntreFechas(desde, dia) + Number(antes);
}
/** El medio de una columna, de 0 a 100. */
const enElMedio = (columna: number, columnas: number): number => ((columna + 0.5) / columnas) * 100;
export const lugarDe = (eje: EjeDeLosDias, dia: string): number => enElMedio(columnaDe(eje, dia), eje.columnas);

export type Punta = 'antes' | 'despues';
/** Los días que llevan la fecha escrita, de hoy hacia los dos lados. Uno pegado a una punta no: se pisarían. */
export function fechasDelEje(eje: EjeDeLosDias): { readonly dia: string; readonly en: number }[] {
  const desdeHoy = (n: number): string => masDias(eje.hoy, n);
  const cuantos = (hasta: string): number => Math.floor(Math.abs(diasEntreFechas(eje.hoy, hasta)) / CADA);
  const dias = [...Array.from({ length: cuantos(eje.desde) }, (_, i) => desdeHoy(-CADA * (i + 1))).reverse(), ...Array.from({ length: cuantos(eje.hasta) }, (_, i) => desdeHoy(CADA * (i + 1)))];
  const pegado = (dia: string): boolean => (eje.antes && dia === eje.desde) || (eje.despues && dia === eje.hasta);
  return dias.filter((d) => !pegado(d)).map((dia) => ({ dia, en: lugarDe(eje, dia) }));
}
export const lasPuntas = ({ antes, despues, columnas }: EjeDeLosDias): { readonly punta: Punta; readonly en: number }[] => [
  ...(antes ? [{ punta: 'antes' as const, en: enElMedio(0, columnas) }] : []),
  ...(despues ? [{ punta: 'despues' as const, en: enElMedio(columnas - 1, columnas) }] : []),
];

/** Lo que hay en un área en un día o en una punta. */
export interface Columna {
  readonly clave: string;
  readonly area: Area;
  readonly en: number;
  readonly punta: Punta | null;
  readonly marcas: readonly [Marca, ...Marca[]];
  /** Cuántas columnas puede ocupar el nombre, repartidas para los dos lados, sin pisar a otro ni salirse. */
  readonly libre: number;
}
export function columnasDe(marcas: readonly Marca[], area: Area, eje: EjeDeLosDias): Columna[] {
  const porColumna = new Map<number, [Marca, ...Marca[]]>();
  for (const m of marcas) {
    if (m.area !== area) continue;
    const n = columnaDe(eje, m.dia);
    const hay = porColumna.get(n);
    if (hay) hay.push(m);
    else porColumna.set(n, [m]);
  }
  const ocupadas = [...porColumna.keys()];
  return [...porColumna].map(([n, suyas]) => ({
    clave: `${area}|${n}`,
    area,
    en: enElMedio(n, eje.columnas),
    punta: suyas[0].dia < eje.desde ? 'antes' : suyas[0].dia > eje.hasta ? 'despues' : null,
    marcas: suyas,
    libre: Math.min(3, 2 * Math.min(n, eje.columnas - 1 - n) + 1, ...ocupadas.filter((o) => o !== n).map((o) => Math.abs(o - n))),
  }));
}

/** Las áreas con renglón propio: Nutrición y Entrenamiento si las ves, y Antropometría solo con algo adentro (no tiene revisiones). */
export const areasDeLaLinea = (deQuienMira: readonly Area[], marcas: readonly Marca[]): Area[] => deQuienMira.filter((a) => a !== 'antropometria' || marcas.some((m) => m.area === a));

/** El nombre que va debajo de la cara: el de pila. */
export const enCorto = (nombre: string): string => primerNombre(nombre) ?? nombre;
/** «Revisión de Nutrición: venció hace 15 días, el jueves 10 dic». */
export const loQueDice = (m: Marca, hoy: string): string[] =>
  m.cosas.map((x) => {
    const { que, como } = enDosRenglones(x, hoy);
    return `${que}: ${como}`;
  });

// ─── Como lista ───────────────────────────────────────────────────────────────────────────────

export type Tramo = 'pasaron' | 'hoy' | 'siete' | 'despues';
export const NOMBRE_DEL_TRAMO: Readonly<Record<Tramo, string>> = { pasaron: 'Hasta ayer', hoy: 'Hoy', siete: 'En los próximos 7 días', despues: 'Más adelante' };
export interface RenglonDeLaLista {
  readonly clave: string;
  readonly persona: Persona;
  readonly cosa: Pendiente & { readonly dia: string };
}
/** Lo mismo que la línea, un renglón por cosa, en tramos. */
export function enTramos(marcas: readonly Marca[], hoy: string): { readonly tramo: Tramo; readonly renglones: readonly RenglonDeLaLista[] }[] {
  const tramoDe = (dia: string): Tramo => (dia < hoy ? 'pasaron' : dia === hoy ? 'hoy' : dia <= masDias(hoy, PARA_ADELANTE) ? 'siete' : 'despues');
  const todos = marcas.flatMap((m) => m.cosas.map((x): RenglonDeLaLista => ({ clave: `${m.clave}|${x.que}`, persona: m.persona, cosa: { ...x, dia: m.dia } })));
  return (['pasaron', 'hoy', 'siete', 'despues'] as const).map((tramo) => ({ tramo, renglones: todos.filter((r) => tramoDe(r.cosa.dia) === tramo) })).filter((t) => t.renglones.length > 0);
}
/** En la lista el día tiene su columna: acá solo cómo está. */
export function comoEsta(x: Pendiente): string {
  switch (x.que) {
    case 'vencida':
    case 'proxima':
      return `Revisión, ${cuando(x)}`;
    case 'sin-aplicar':
      return 'Revisión hecha, sin aplicar';
    case 'borrador':
      return 'Plan en borrador';
    case 'toma':
      return 'Toma en preparación';
    default:
      return cuando(x);
  }
}
/** «jue 10 dic», y con el año si es de otro. */
export const elDiaYSuNombre = (dia: string, hoy: string): string => `${nombreDelDiaDeLaSemana(dia).slice(0, 3)}\u00a0${elDiaCivil(dia, hoy)}`;

// ─── Lo que hay para hacer ────────────────────────────────────────────────────────────────────

/** Lo que te toca a vos. */
const PARA_EMPEZAR: ReadonlySet<Que> = new Set(['vencida', 'sin-aplicar', 'proxima', 'sin-fecha', 'sin-plan', 'sin-acordar']);
const A_MEDIO_HACER: ReadonlySet<Que> = new Set(['borrador', 'toma']);

/** Una cosa por hacer con alguien. */
export interface ParaHacer {
  readonly clave: string;
  readonly persona: Persona;
  readonly cosa: Pendiente;
}
function lasDe(personas: readonly Persona[], cuales: ReadonlySet<Que>): ParaHacer[] {
  const todas = personas.flatMap((persona) => (persona.pendientes ?? []).filter((x) => cuales.has(x.que)).map((cosa): ParaHacer => ({ clave: claveDe(persona.identityId, cosa), persona, cosa })));
  return todas.sort((a, b) => comparar(a.cosa, b.cosa) || a.persona.nombre.localeCompare(b.persona.nombre, 'es'));
}
export const paraEmpezar = (personas: readonly Persona[]): ParaHacer[] => lasDe(personas, PARA_EMPEZAR);
export const aMedioHacer = (personas: readonly Persona[]): ParaHacer[] => lasDe(personas, A_MEDIO_HACER);

/** Cada una por sus identificadores, sin nombres: es lo que se guarda para retomar «de a una» (`pro/cajon.ts` dice con qué forma). */
export const claveDe = (personaId: string, { que, area }: Pick<Pendiente, 'que' | 'area'>): string => `${que.toUpperCase().replaceAll('-', '_')}|${AREA[area].dominio}|${personaId}`;

/** Todo lo de cada persona junto, y las personas por lo primero que tienen. */
export function porPersona(cosas: readonly ParaHacer[]): { readonly persona: Persona; readonly cosas: readonly ParaHacer[] }[] {
  const grupos = new Map<string, ParaHacer[]>();
  for (const c of cosas) grupos.set(c.persona.identityId, [...(grupos.get(c.persona.identityId) ?? []), c]);
  return [...grupos.values()].flatMap((suyas) => (suyas[0] ? [{ persona: suyas[0].persona, cosas: suyas }] : []));
}

/** Los dos renglones de algo para empezar, sin repetir de quién ni de qué área es. */
export function comoSeDice({ persona, cosa }: ParaHacer, hoy: string): { readonly que: string; readonly mas: string } {
  const ultimo = persona.hilos.find((h) => h.area === cosa.area)?.ultimo;
  const registro = ultimo === undefined ? null : ultimo === null ? 'sin registros todavía' : `último registro, ${elDiaCivil(ultimo, hoy)}`;
  const dia = cosa.dia ? `${nombreDelDiaDeLaSemana(cosa.dia)} ${elDiaCivil(cosa.dia, hoy)}` : null;
  const que = ((): string => {
    switch (cosa.que) {
      case 'vencida':
      case 'proxima':
        return `La revisión ${cuando(cosa)}`;
      case 'sin-aplicar':
        return 'Revisión hecha, falta aplicarla';
      case 'sin-fecha':
        return 'La revisión no tiene fecha';
      case 'sin-acordar':
        return 'No hay una revisión acordada';
      case 'sin-plan':
        return 'No tiene un plan activo';
      default:
        return comoEsta(cosa);
    }
  })();
  const conDia = cosa.que === 'vencida' || cosa.que === 'sin-aplicar' || (cosa.que === 'proxima' && cosa.dias !== 0);
  return { que, mas: [conDia ? dia : null, registro].filter((x) => x !== null).join(' · ') };
}
/** «borrador del 14 dic; todavía no lo ve». */
export const deMedioHacer = ({ cosa }: ParaHacer, hoy: string): string => `${cosa.que === 'toma' ? 'toma en preparación' : 'borrador'}${cosa.dia ? ` del ${elDiaCivil(cosa.dia, hoy)}` : ''}${cosa.que === 'toma' ? '' : '; todavía no lo ve'}`;

// ─── Lo que espera una respuesta ──────────────────────────────────────────────────────────────

/** Lo que mandaste y todavía no contestaron. */
export interface LoQueMandaste {
  readonly solicitudes: readonly SolicitudDeVinculo[];
  readonly invitaciones: readonly InvitacionEnLaLista[];
  /** Falso si alguna de las dos se cortó a mitad: hay más. */
  readonly completo: boolean;
}
/** La lista trae también las que esta cuenta recibió. */
export const lasQueMandaste = (solicitudes: readonly SolicitudDeVinculo[], profesionalId: string): SolicitudDeVinculo[] => solicitudes.filter((s) => s.professional.identityId === profesionalId && s.initiatedBy === 'PROFESSIONAL');
export interface LoQueEspera {
  readonly clave: string;
  readonly que: 'formulario' | 'solicitud' | 'invitaciones';
  /** De quién se espera. En las invitaciones, cuántas son: todavía no hay una persona del otro lado. */
  readonly quien: string;
  /** Con un vínculo, va su retrato. */
  readonly persona: Persona | null;
  readonly como: string;
  /** Dónde se mira, si depende de quién es. */
  readonly href: string | null;
}
const EN_LETRAS = ['Ninguna', 'Una', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis', 'Siete', 'Ocho', 'Nueve', 'Diez'] as const;
export const enLetras = (n: number): string => EN_LETRAS[n] ?? numero(n);

const deEsa = (area: Area | null, alcance: string): boolean => area === null || AREA[area].alcance === alcance;
/** Los formularios y los pedidos, por lo que hace que esperan; las invitaciones, al final y en un solo renglón. */
export function loQueEspera(personas: readonly Persona[], mandaste: LoQueMandaste | null, area: Area | null, { hoy, zona }: { readonly hoy: string; readonly zona: string }, nombreDe: (quien: SolicitudDeVinculo['advisee']) => string): LoQueEspera[] {
  const dia = (instante: string): string => fechaCivil(instante, zona);
  const formularios = lasDe(personas, new Set(['formulario'])).map(({ clave, persona, cosa }) => ({
    desde: cosa.dia ?? '9',
    espera: { clave, que: 'formulario' as const, quien: persona.nombre, persona, como: `formulario de ${AREA[cosa.area].nombre}${cosa.dia ? `, pedido el ${elDiaCivil(cosa.dia, hoy)}` : ''}`, href: queHacer(persona.identityId, cosa).href },
  }));
  const pedidos = (mandaste?.solicitudes ?? [])
    .filter((s) => s.state === 'PENDIENTE' && deEsa(area, s.scope.code))
    .map((s) => ({
      desde: dia(s.createdAt),
      espera: { clave: s.relationshipRequestId, que: 'solicitud' as const, quien: nombreDe(s.advisee), persona: null, como: `vínculo de ${s.scope.label}, pedido el ${elDiaCivil(dia(s.createdAt), hoy)}`, href: null },
    }));
  const invitaciones = agruparInvitaciones((mandaste?.invitaciones ?? []).filter((i) => i.state === 'PENDING' && deEsa(area, i.scope.code)));
  const vence = invitaciones.map((r) => dia(r.tipo === 'grupo' ? r.expiresAt : r.invitacion.expiresAt)).sort().at(0);
  return [
    ...[...formularios, ...pedidos].sort((a, b) => a.desde.localeCompare(b.desde) || a.espera.quien.localeCompare(b.espera.quien, 'es')).map((x) => x.espera),
    ...(vence
      ? [
          {
            clave: 'invitaciones',
            que: 'invitaciones' as const,
            quien: invitaciones.length === 1 ? 'Una invitación' : `${enLetras(invitaciones.length)} invitaciones`,
            persona: null,
            como: `${invitaciones.length === 1 ? 'vence' : 'la primera vence'} el ${elDiaCivil(vence, hoy)}`,
            href: null,
          },
        ]
      : []),
  ];
}

// ─── La frase de arriba ───────────────────────────────────────────────────────────────────────

/** Una línea vacía. Que no hay nada se afirma solo si se terminó de leer: con una lectura cortada o fallida, falta una parte. */
export const nadaEnLaLinea = (seLeyoTodo: boolean): string => (seLeyoTodo ? 'Nada en estos días, ni una próxima revisión acordada.' : 'Nada en lo que se leyó: falta una parte.');
export const nadaEnElArea = (seLeyoTodo: boolean): string => (seLeyoTodo ? 'Nada en estos días.' : 'Nada en lo que se leyó.');

/** Lo que se dice al lado del saludo. `fuerte` es lo que hay que ver primero. */
export interface Frase {
  readonly antes: string;
  readonly fuerte: string | null;
  readonly despues: string;
}
const revisiones = (n: number): string => (n === 1 ? 'revisión' : 'revisiones');
export function laFrase(cosas: readonly ParaHacer[], marcas: readonly Marca[], area: Area | null, { hoy, completo, lasProximas }: { readonly hoy: string; readonly completo: boolean; /** Si se terminaron de leer las próximas revisiones: si no, puede haber una antes. */ readonly lasProximas: boolean }): Frase {
  const cuales = (...que: readonly Que[]): readonly ParaHacer[] => cosas.filter((c) => que.includes(c.cosa.que));
  const [porHacer, porAplicar, vencidas] = [cuales('vencida', 'proxima', 'sin-fecha').length, cuales('sin-aplicar').length, cuales('vencida')];
  const [de, tenes] = [area ? ` de ${AREA[area].nombre}` : '', completo ? 'Tenés' : 'Tenés al menos'];
  const sigue = marcas.find((m) => m.dia >= hoy && m.cosas.some((x) => x.que === 'proxima'));
  if (porHacer + porAplicar === 0) {
    const laQueViene = sigue && lasProximas ? ` La próxima es el ${elDiaCivil(sigue.dia, hoy)}.` : '';
    if (!completo) return { antes: 'No se terminó de leer lo pendiente.', fuerte: null, despues: '' };
    return { antes: cosas.length === 0 ? `Nada pendiente${de} con lo registrado.${laQueViene}` : `No hay revisiones${de} por hacer esta semana.${laQueViene}`, fuerte: null, despues: '' };
  }
  const cuantas = porHacer > 0 ? `${numero(porHacer)} ${revisiones(porHacer)}${de} por hacer${porAplicar > 0 ? ` y ${numero(porAplicar)} por aplicar` : ''}` : `${numero(porAplicar)} ${revisiones(porAplicar)}${de} por aplicar`;
  const antes = `${tenes} ${cuantas}. `;
  const masVieja = Math.max(0, ...vencidas.map((v) => v.cosa.dias ?? 0));
  const hace = masVieja === 1 ? 'ayer' : `hace ${numero(masVieja)} días`;
  if (vencidas.length === 0) return { antes: `${antes}${porHacer > 0 ? 'Ninguna venció.' : ''}`.trim(), fuerte: null, despues: '' };
  if (vencidas.length === 1) return { antes, fuerte: 'Una ya venció', despues: masVieja === 1 ? ', ayer.' : `, ${hace}.` };
  return { antes, fuerte: vencidas.length === porHacer ? 'Todas ya vencieron' : `${enLetras(vencidas.length)} ya vencieron`, despues: `; la más atrasada, ${hace}.` };
}
