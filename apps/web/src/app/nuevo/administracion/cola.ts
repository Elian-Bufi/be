/**
 * Lo que espera a Administración, en una sola cola: qué es, de quién, desde cuándo y con qué se resuelve. Sin React ni red, con su
 * prueba (`test/nuevo-admin-personas.test.mjs`).
 * - **Primero lo que tiene plazo:** los pedidos de datos, por vencimiento. Después lo demás, desde lo que espera hace más.
 * - **Lo del catálogo va al final y junto:** son muchos iguales, y se resuelven en su lugar.
 * - **El tiempo se dice en días, y en palabras:** «vence mañana», «hace 3 días». Los días son los de BE, no los del navegador.
 */
import {
  ETIQUETA_DE_ALCANCE,
  fechaCivil,
  type Alcance,
  type CategoriaDeIncidencia,
  type EstadoDeIncidencia,
  type IncidenciaAdministrativa,
  type NombreDeIcono,
  type PedidoDeDerechoAdministrativoResponse,
  type PedidoParaSerProfesionalAdministrativo,
  type ProfesionalDeLaLista,
} from '@be/domain';

/** Un pedido sobre sus datos, como lo ve Administración. */
export type PedidoDeDatos = PedidoDeDerechoAdministrativoResponse['data'];

export const ZONA = 'America/Argentina/Buenos_Aires';
/** Un renglón de la cola muestra el comienzo de lo escrito: lo entero está adentro. */
const HASTA = 140;

export const TIPOS = ['datos', 'quiere-serlo', 'area', 'incidencia', 'alimentos', 'recetas'] as const;
export type Tipo = (typeof TIPOS)[number];

export const TIPO: Readonly<Record<Tipo, { readonly texto: string; readonly icono: NombreDeIcono; readonly noLeido: string }>> = {
  datos: { texto: 'Pedidos de datos', icono: 'solicitud', noLeido: 'los pedidos de datos' },
  'quiere-serlo': { texto: 'Quieren ser profesionales', icono: 'persona', noLeido: 'quiénes quieren ser profesionales' },
  area: { texto: 'Áreas por revisar', icono: 'revision', noLeido: 'las áreas por revisar' },
  incidencia: { texto: 'Incidencias', icono: 'pregunta', noLeido: 'las incidencias' },
  alimentos: { texto: 'Alimentos', icono: 'alimento', noLeido: 'los alimentos sin revisar' },
  recetas: { texto: 'Recetas', icono: 'receta', noLeido: 'las recetas propuestas' },
};

// ─── Cómo se dice cada cosa del lado de Administración ─────────────────────────────────────────

/** La cuenta lo pidió en primera persona («Suprimir mis datos»); acá se lee de otra. */
export const PIDE: Readonly<Record<PedidoDeDatos['type'], string>> = {
  ACCESS: 'Quiere saber qué datos tiene BE',
  RECTIFICATION: 'Pide corregir un dato',
  SUPPRESSION: 'Pide borrar sus datos',
};
export const CATEGORIA: Readonly<Record<CategoriaDeIncidencia, string>> = {
  ACCESS: 'Entrar a la cuenta',
  PROFILE: 'Perfil o datos de la cuenta',
  RELATIONSHIP: 'Un vínculo con un profesional',
  DATA_INTEGRITY: 'Un dato que no coincide o falta',
  APP_FUNCTIONING: 'Algo que no funciona',
};
export const ESTADO: Readonly<Record<EstadoDeIncidencia, string>> = { OPEN: 'Abierta', IN_PROGRESS: 'En curso', RESOLVED: 'Resuelta' };

export const enLista = (cosas: readonly string[]): string => (cosas.length < 2 ? (cosas[0] ?? '') : `${cosas.slice(0, -1).join(', ')} y ${cosas.at(-1)}`);
export const lasAreas = (areas: readonly Alcance[]): string => enLista(areas.map((a) => ETIQUETA_DE_ALCANCE[a]));

export function elComienzo(texto: string, hasta = HASTA): string {
  const seguido = texto.replace(/\s+/g, ' ').trim();
  if (seguido.length <= hasta) return seguido;
  const corte = seguido.lastIndexOf(' ', hasta);
  return `${seguido.slice(0, corte > hasta / 2 ? corte : hasta)}…`;
}

// ─── El tiempo ─────────────────────────────────────────────────────────────────────────────────

const UN_DIA = 86_400_000;
const enDias = (civil: string): number => Math.round(Date.parse(`${civil}T12:00:00Z`) / UN_DIA);
export const diasEntre = (desde: string, hasta: string): number => enDias(hasta) - enDias(desde);

export function haceCuanto(iso: string, hoy: string): string {
  const dias = diasEntre(fechaCivil(iso, ZONA), hoy);
  return dias <= 0 ? 'hoy' : dias === 1 ? 'ayer' : `hace ${dias} días`;
}

/** Cuánto le queda a un pedido con plazo. `vencido` y `pronto` se ven distinto; lo demás, no. */
export type Apuro = 'vencido' | 'pronto' | null;
export function cuandoVence(plazo: string, hoy: string): { readonly dice: string; readonly apuro: Apuro } {
  const dias = diasEntre(hoy, plazo);
  if (dias < 0) return { dice: dias === -1 ? 'venció ayer' : `venció hace ${-dias} días`, apuro: 'vencido' };
  if (dias === 0) return { dice: 'vence hoy', apuro: 'pronto' };
  return { dice: dias === 1 ? 'vence mañana' : `vence en ${dias} días`, apuro: dias <= 2 ? 'pronto' : null };
}

// ─── La cola ───────────────────────────────────────────────────────────────────────────────────

export interface EnLaCola {
  readonly tipo: Tipo;
  readonly id: string;
  /** `datos.<id>`: lo que va en la dirección con esto abierto. */
  readonly clave: string;
  readonly titulo: string;
  readonly detalle: string;
  readonly cuando: string | null;
  readonly apuro: Apuro;
  /** De quién es la foto; sin cuenta, el ícono de su tipo. */
  readonly retrato: { readonly nombre: string; readonly identidad: string } | null;
  /** Uno propio, en lugar del de su tipo. */
  readonly icono?: NombreDeIcono;
  readonly accion: string;
  /** Se resuelve en otra página. */
  readonly href?: string;
}

const LETRA_DE: Readonly<Record<Tipo, string>> = { datos: 'datos', 'quiere-serlo': 'pedido', area: 'profesional', incidencia: 'incidencia', alimentos: 'alimentos', recetas: 'recetas' };
export const claveDe = (tipo: Tipo, id: string): string => `${LETRA_DE[tipo]}.${id}`;
export function queDiceLaClave(clave: string | null): { readonly tipo: Tipo; readonly id: string } | null {
  const [letra, id] = clave?.split('.') ?? [];
  const tipo = TIPOS.find((t) => LETRA_DE[t] === letra);
  return tipo && id ? { tipo, id } : null;
}

const SIN_CORREO = 'Sin correo de acceso';

export const deUnPedidoDeDatos = (p: PedidoDeDatos, hoy: string): EnLaCola => ({
  tipo: 'datos',
  id: p.requestId,
  clave: claveDe('datos', p.requestId),
  titulo: PIDE[p.type],
  detalle: [p.subject.email ?? SIN_CORREO, p.note ? `«${elComienzo(p.note)}»` : null].filter(Boolean).join(' · '),
  ...(({ dice, apuro }) => ({ cuando: dice, apuro }))(cuandoVence(p.deadline, hoy)),
  retrato: null,
  accion: 'Responder',
});

export const deQuienQuiereSerlo = (p: PedidoParaSerProfesionalAdministrativo, hoy: string): EnLaCola => ({
  tipo: 'quiere-serlo',
  id: p.requestId,
  clave: claveDe('quiere-serlo', p.requestId),
  titulo: `${p.professionalName} quiere ser profesional`,
  detalle: [lasAreas(p.scopes), p.license ? `matrícula ${p.license.number}` : 'sin matrícula', p.certificate && !p.certificate.deleted ? 'con certificado' : 'sin certificado'].join(' · '),
  cuando: haceCuanto(p.createdAt, hoy),
  apuro: null,
  retrato: { nombre: p.professionalName, identidad: p.account.identityId },
  accion: 'Ver el pedido',
});

/** Las áreas de un profesional que esperan una decisión, y desde cuándo la más vieja. */
export function porRevisar(p: ProfesionalDeLaLista): { readonly areas: readonly Alcance[]; readonly desde: string | null } {
  const pendientes = p.scopes.filter((a) => a.situation === 'PENDING_REVIEW');
  const desde = pendientes.map((a) => a.verification.since).filter((s): s is string => s !== null);
  return { areas: pendientes.map((a) => a.scope), desde: desde.length > 0 ? desde.reduce((a, b) => (a < b ? a : b)) : null };
}

export function deUnAreaPorRevisar(p: ProfesionalDeLaLista, hoy: string): EnLaCola {
  const { areas, desde } = porRevisar(p);
  return {
    tipo: 'area',
    id: p.professionalId,
    clave: claveDe('area', p.professionalId),
    titulo: `${p.displayName} espera una decisión`,
    detalle: `${lasAreas(areas)}: ${areas.length === 1 ? 'pendiente' : 'pendientes'} de revisión`,
    cuando: desde ? haceCuanto(desde, hoy) : null,
    apuro: null,
    retrato: { nombre: p.displayName, identidad: p.professionalId },
    accion: 'Decidir',
  };
}

export const deUnaIncidencia = (i: IncidenciaAdministrativa, hoy: string): EnLaCola => ({
  tipo: 'incidencia',
  id: i.incidentId,
  clave: claveDe('incidencia', i.incidentId),
  titulo: CATEGORIA[i.category],
  detalle: [i.state === 'OPEN' ? null : `${ESTADO[i.state]}${i.assignee ? `, con ${i.assignee.name}` : ''}`, i.reporter.email ?? SIN_CORREO, `«${elComienzo(i.description)}»`].filter(Boolean).join(' · '),
  cuando: haceCuanto(i.createdAt, hoy),
  apuro: null,
  retrato: null,
  accion: 'Abrir',
});

export interface Cuantos {
  readonly n: number;
  /** Hay más de los que se leyeron: «200+». */
  readonly alMenos: boolean;
}
export const enCifra = (c: Cuantos): string => `${c.n}${c.alMenos ? '+' : ''}`;
/** Varias cuentas en una sola. `null`: no hay nada, o todavía no se leyó. */
export function juntas(cuentas: readonly (Cuantos | null)[]): Cuantos | null {
  const leidas = cuentas.filter((c) => c !== null);
  const n = leidas.reduce((suma, c) => suma + c.n, 0);
  return n === 0 ? null : { n, alMenos: leidas.some((c) => c.alMenos) };
}
/** En la barra no entra cualquier número. */
export const enLaBarra = (c: Cuantos): string => (c.n > 99 ? '99+' : enCifra(c));

const DEL_CATALOGO = {
  alimentos: { uno: '1 alimento sin revisar', varios: (n: string) => `${n} alimentos sin revisar`, detalle: 'Los cargó a mano un profesional', href: '/nuevo/administracion/alimentos' },
  recetas: { uno: '1 receta propuesta', varios: (n: string) => `${n} recetas propuestas`, detalle: 'Para sumarla o no al Recetario de BE', href: '/nuevo/administracion/recetas' },
} as const;

export function delCatalogo(tipo: keyof typeof DEL_CATALOGO, cuantos: Cuantos): EnLaCola | null {
  if (cuantos.n === 0) return null;
  const { uno, varios, detalle, href } = DEL_CATALOGO[tipo];
  return { tipo, id: tipo, clave: claveDe(tipo, tipo), titulo: cuantos.n === 1 && !cuantos.alMenos ? uno : varios(enCifra(cuantos)), detalle, cuando: null, apuro: null, retrato: null, accion: 'Revisar', href };
}

export interface LoQueEspera {
  readonly datos: readonly PedidoDeDatos[];
  readonly quierenSerlo: readonly PedidoParaSerProfesionalAdministrativo[];
  readonly areas: readonly ProfesionalDeLaLista[];
  readonly incidencias: readonly IncidenciaAdministrativa[];
  readonly alimentos: Cuantos;
  readonly recetas: Cuantos;
}

const de = <T, K extends string>(cosas: readonly T[], clave: (t: T) => K): T[] => [...cosas].sort((a, b) => (clave(a) < clave(b) ? -1 : clave(a) > clave(b) ? 1 : 0));

export function armarLaCola(p: LoQueEspera, hoy: string): EnLaCola[] {
  const lasDemas = de(
    [
      ...p.quierenSerlo.map((x) => ({ desde: x.createdAt, va: deQuienQuiereSerlo(x, hoy) })),
      ...p.areas.map((x) => ({ desde: porRevisar(x).desde ?? '', va: deUnAreaPorRevisar(x, hoy) })),
      ...p.incidencias.map((x) => ({ desde: x.createdAt, va: deUnaIncidencia(x, hoy) })),
    ],
    (x) => x.desde,
  );
  return [
    ...de(p.datos, (x) => x.deadline).map((x) => deUnPedidoDeDatos(x, hoy)),
    ...lasDemas.map((x) => x.va),
    ...[delCatalogo('alimentos', p.alimentos), delCatalogo('recetas', p.recetas)].filter((x) => x !== null),
  ];
}
