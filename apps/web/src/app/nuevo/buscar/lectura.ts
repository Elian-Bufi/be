/**
 * Buscar desde cualquier lado, sin React ni red (`test/nuevo-buscar-en-todo.test.mjs`): qué se encuentra con lo que se escribe, en qué
 * orden y cuánto se ve.
 * - **Primero las personas,** que es lo que más se busca; después lo que se puede hacer, adónde ir y las bibliotecas.
 * - **Con el nombre y un área se va derecho a esa parte:** «caro nutri» es la Nutrición de Carolina.
 * - Se busca con la misma regla que cada biblioteca (`piezas/como-se-busca.ts`). Lo parecido se ofrece solo si no hay nada más.
 */
import { normalizarTexto, type NombreDeIcono } from '@be/domain';
import { buscarEnElDirectorio, type PersonaDelDirectorio } from '../../pro/directorio';
import type { Abierta } from '../marco/abrir';
import { BIBLIOTECA, RUTA_DE_NOVEDADES, TU_TRABAJO } from '../marco/secciones';
import { hrefDeFicha, PESTANAS, type PestanaDeLaFicha } from '../personas/ficha/rutas';
import { AREA, hrefDePersonas, SIN_FILTROS } from '../personas/lectura';
import { loBuscado, loDice, type LoEncontrado } from '../piezas/como-se-busca';
import { RUTA_DE_COMIDAS, RUTA_DE_HABITUALES } from '../plantillas/rutas';
import type { UnaReceta } from '../recetas/lectura';

export type ClaveDelGrupo = 'personas' | 'hacer' | 'ir' | 'plantillas' | 'ejercicios' | 'recetas' | 'alimentos';

/** Con qué se reconoce: la cara, la foto, el plato o un dibujo. */
export type ComoSeVe =
  | { readonly que: 'persona'; readonly identidad: string }
  | { readonly que: 'ejercicio'; readonly exerciseId: string }
  | { readonly que: 'receta'; readonly receta: UnaReceta }
  | { readonly que: 'icono'; readonly icono: NombreDeIcono };

export interface Hallado {
  readonly clave: string;
  readonly texto: string;
  readonly detalle: string | null;
  readonly seVe: ComoSeVe;
  /** Una dirección, o una ventana del marco. */
  readonly va: { readonly href: string } | { readonly abre: Abierta };
}

export interface GrupoHallado {
  readonly clave: ClaveDelGrupo;
  readonly titulo: string;
  readonly hallados: readonly Hallado[];
  /** Cuántos hay, si son más de los que se ven. */
  readonly deCuantos: number | null;
}

/** Cuántos se ven de cada grupo: para el resto está la biblioteca. */
export const POR_GRUPO = 5;

const TITULO: Readonly<Record<ClaveDelGrupo, string>> = {
  personas: 'Personas',
  hacer: 'Hacer',
  ir: 'Ir a',
  plantillas: 'Plantillas',
  ejercicios: 'Ejercicios',
  recetas: 'Recetas',
  alimentos: 'Alimentos',
};
const ORDEN = Object.keys(TITULO) as ClaveDelGrupo[];

// ─── Hacer e ir ───────────────────────────────────────────────────────────────────────────────

/** `tambien`: otras palabras con las que se lo busca. */
type Fijo = Hallado & { readonly tambien: string };
const icono = (nombre: NombreDeIcono): ComoSeVe => ({ que: 'icono', icono: nombre });

const HACER: readonly Fijo[] = [
  { clave: 'hacer-invitar', texto: 'Invitar a alguien', detalle: 'Con un enlace, un QR o un código', seVe: icono('mas'), va: { abre: { que: 'invitar' } }, tambien: 'nueva persona sumar agregar whatsapp' },
  { clave: 'hacer-pedir', texto: 'Pedir un vínculo', detalle: 'A alguien que ya usa BE', seVe: icono('solicitar'), va: { abre: { que: 'pedir' } }, tambien: 'solicitar solicitud codigo' },
  { clave: 'hacer-esperan', texto: 'Ver lo que espera una respuesta', detalle: 'Las invitaciones y los pedidos que mandaste', seVe: icono('espera'), va: { abre: { que: 'esperan' } }, tambien: 'invitacion solicitudes vinculos anular pendientes' },
];

const IR: readonly Fijo[] = [
  ...[...TU_TRABAJO, ...BIBLIOTECA].map((s): Fijo => ({ clave: `ir-${s.href}`, texto: s.texto, detalle: null, seVe: icono(s.icono), va: { href: s.href }, tambien: '' })),
  { clave: 'ir-comidas', texto: 'Plantillas de comidas', detalle: null, seVe: icono('nutricion'), va: { href: RUTA_DE_COMIDAS }, tambien: 'nutricion' },
  { clave: 'ir-habituales', texto: 'Habituales', detalle: null, seVe: icono('habitual'), va: { href: RUTA_DE_HABITUALES }, tambien: 'favoritos plantillas' },
  { clave: 'ir-novedades', texto: 'Novedades', detalle: null, seVe: icono('novedades'), va: { href: RUTA_DE_NOVEDADES }, tambien: 'avisos notificaciones' },
  { clave: 'ir-cuenta', texto: 'Tu cuenta', detalle: null, seVe: icono('persona'), va: { href: '/nuevo/cuenta' }, tambien: 'datos perfil privacidad seguridad contraseña foto sesion asistente' },
  { clave: 'ir-ayuda', texto: 'Ayuda', detalle: null, seVe: icono('ayuda'), va: { href: '/nuevo/ayuda' }, tambien: 'guia como hago tutorial problema soporte' },
];

const losFijos = (todos: readonly Fijo[], texto: string): Hallado[] => {
  const buscado = loBuscado(texto);
  return buscado.length === 0 ? [...todos] : todos.filter((f) => loDice(`${f.texto} ${f.tambien}`, buscado));
};

// ─── Las personas ─────────────────────────────────────────────────────────────────────────────

const comoPersona = (p: PersonaDelDirectorio, repetidos: ReadonlySet<string>): Hallado => ({
  clave: `persona-${p.identityId}`,
  texto: p.nombre,
  detalle: [repetidos.has(p.nombre) ? p.referencia : null, p.conAcceso.length > 0 ? p.conAcceso.join(', ') : (p.sinAcceso[0]?.estado ?? null)].filter(Boolean).join(' · ') || null,
  seVe: { que: 'persona', identidad: p.identityId },
  // Sin acceso a nada, su ficha no tiene qué mostrar: en Personas se dice cómo está el vínculo.
  va: { href: p.conAcceso.length > 0 ? hrefDeFicha(p.identityId) : hrefDePersonas(SIN_FILTROS, p.identityId) },
});
const losQueSeRepiten = (personas: readonly PersonaDelDirectorio[]): ReadonlySet<string> => {
  const vistos = new Set<string>();
  return new Set(personas.map((p) => p.nombre).filter((n) => vistos.has(n) || !vistos.add(n)));
};
const veEsaParte = (p: PersonaDelDirectorio, { area }: PestanaDeLaFicha): boolean => (area === null ? p.conAcceso.length > 0 : p.vinculos.some((v) => v.conAcceso && v.alcance === AREA[area].alcance));

/** Con menos letras, la última palabra todavía puede ser un apellido. */
const LETRAS_DE_UNA_PARTE = 3;

export function lasPersonas(personas: readonly PersonaDelDirectorio[], texto: string): Hallado[] {
  const repetidos = losQueSeRepiten(personas);
  const porNombre = porCercania(buscarEnElDirectorio(personas, texto), texto, (p) => p.nombre);
  if (porNombre.length > 0) return porNombre.map((p) => comoPersona(p, repetidos));
  const palabras = normalizarTexto(texto).split(/\s+/).filter(Boolean);
  const ultima = palabras.pop() ?? '';
  if (palabras.length === 0 || ultima.length < LETRAS_DE_UNA_PARTE) return [];
  const partes = PESTANAS.filter((p) => normalizarTexto(p.texto).startsWith(ultima));
  return buscarEnElDirectorio(personas, palabras.join(' ')).flatMap((p) =>
    partes
      .filter((parte) => veEsaParte(p, parte))
      .map((parte): Hallado => ({ ...comoPersona(p, repetidos), clave: `persona-${p.identityId}-${parte.clave}`, detalle: `Ir a ${parte.texto}`, va: { href: hrefDeFicha(p.identityId, parte.clave) } })),
  );
}

/** Las últimas que se abrieron, si se las sigue viendo. */
export function lasUltimasPersonas(personas: readonly PersonaDelDirectorio[], ultimas: readonly string[]): Hallado[] {
  const repetidos = losQueSeRepiten(personas);
  return ultimas.flatMap((id) => personas.filter((p) => p.identityId === id && p.conAcceso.length > 0).map((p) => comoPersona(p, repetidos)));
}

// ─── Todo junto ───────────────────────────────────────────────────────────────────────────────

/** Primero los que empiezan con lo escrito, después los que tienen una palabra que empieza así, y al final el resto. */
export function porCercania<E>(lista: readonly E[], texto: string, nombreDe: (e: E) => string): E[] {
  const buscado = normalizarTexto(texto);
  const lugar = (e: E): number => {
    const nombre = normalizarTexto(nombreDe(e));
    return nombre.startsWith(buscado) ? 0 : nombre.includes(` ${buscado}`) ? 1 : 2;
  };
  return lista.map((e) => ({ e, n: lugar(e) })).sort((a, b) => a.n - b.n).map(({ e }) => e);
}

/** Lo que se encontró en una biblioteca, y si es solo parecido. */
export type EnLaBiblioteca = LoEncontrado<Hallado>;
export type LasBibliotecas = Readonly<Record<'plantillas' | 'ejercicios' | 'recetas' | 'alimentos', EnLaBiblioteca>>;

const grupo = (clave: ClaveDelGrupo, hallados: readonly Hallado[], titulo = TITULO[clave]): GrupoHallado => ({ clave, titulo, hallados: hallados.slice(0, POR_GRUPO), deCuantos: hallados.length > POR_GRUPO ? hallados.length : null });

/** Sin nada escrito: por dónde se anduvo, qué se puede hacer y adónde ir. */
export const deEntrada = (ultimas: readonly Hallado[]): GrupoHallado[] =>
  [grupo('personas', ultimas, 'Las últimas que abriste'), grupo('hacer', HACER), { ...grupo('ir', IR), hallados: IR, deCuantos: null }].filter((g) => g.hallados.length > 0);

export function loHallado(texto: string, personas: readonly Hallado[], { plantillas, ejercicios, recetas, alimentos }: LasBibliotecas): GrupoHallado[] {
  const deCada: Readonly<Record<ClaveDelGrupo, EnLaBiblioteca>> = {
    personas: { encontrados: personas, sonParecidos: false },
    hacer: { encontrados: losFijos(HACER, texto), sonParecidos: false },
    ir: { encontrados: losFijos(IR, texto), sonParecidos: false },
    plantillas,
    ejercicios,
    recetas,
    alimentos,
  };
  const exactos = ORDEN.filter((c) => !deCada[c].sonParecidos && deCada[c].encontrados.length > 0);
  if (exactos.length > 0) return exactos.map((c) => grupo(c, deCada[c].encontrados));
  return ORDEN.filter((c) => deCada[c].encontrados.length > 0).map((c) => grupo(c, deCada[c].encontrados, `${TITULO[c]} con un nombre parecido`));
}

/** La que queda elegida al moverse. Las flechas dan la vuelta: la lista es corta y se la recorre sin mirar el borde. */
export function alMoverse(tecla: string, cuantas: number, desde: number): number | null {
  if (cuantas === 0) return null;
  if (tecla === 'ArrowDown') return (desde + 1) % cuantas;
  if (tecla === 'ArrowUp') return (desde - 1 + cuantas) % cuantas;
  return null;
}
