/**
 * Pedido del 10/12 (críticas 1 y 3 de Elián) · el panel de recetas del editor del plan de Nutrición, sin React. «Agregar
 * receta como opción» deja de ser la franja lateral y pasa a ser un cuadro grande: los filtros en una columna fija, las
 * recetas en una grilla de tarjetas, y varias se suman sin cerrar. Lee lo mismo que el cajón (API-REC-02 y API-RCT-01, con
 * los filtros de DL-238): cambia cómo se ve y cómo se suma.
 *
 * Acá vive lo que se puede probar sin pantalla: cómo se suma una receta a la comida y cómo se deshace, qué se dice de lo
 * pedido y de cada tarjeta.
 */
import { NOMBRE_DE_SIN_TIPO, NOMBRE_DEL_TIPO_DE_COMIDA, SIN_TIPO_DE_COMIDA, type TipoDeComidaDeReceta } from '@be/domain';
import type { FranjasDeLaComida } from './franjas-por-comida';
import { MAXIMO_DE_OPCIONES } from './opcion-de-otra-comida';
import { opcionesConLaReceta, opcionesQueSiguen } from './receta-en-el-plan';
import { numeroEscrito, type FiltrosElegidos } from '../../recipes/filtros-de-recetas-reglas';

type Opcion = Parameters<typeof opcionesConLaReceta>[0][number];

/** Una receta sumada desde el panel: con qué versión y qué opciones reemplazó (la inicial sin tocar), para deshacerla. */
export interface AgregadaEnElPanel {
  readonly recipeVersionId: string;
  readonly nombre: string;
  readonly reemplazadas: readonly Opcion[];
}

/**
 * La comida con la receta sumada (ED-33: si solo tenía su opción inicial sin tocar, la receta la reemplaza; si no, va al
 * final), el lugar donde quedó y lo necesario para deshacerla. No toca `opciones`.
 */
export function sumarLaReceta(opciones: readonly Opcion[], receta: { readonly recipeVersionId: string; readonly name: string }): { readonly opciones: Opcion[]; readonly k: number; readonly agregada: AgregadaEnElPanel } {
  const { opciones: nuevas, k } = opcionesConLaReceta(opciones, receta);
  return { opciones: nuevas, k, agregada: { recipeVersionId: receta.recipeVersionId, nombre: receta.name, reemplazadas: opciones.slice(k) } };
}

/**
 * Deshace una receta sumada desde el panel: saca la última opción con esa versión y, si había reemplazado a la opción inicial
 * sin tocar, la devuelve a su lugar. Busca por la versión, no por el lugar: el autoguardado puede darle identidad mientras
 * el panel está abierto, y la opción sigue siendo la misma. Sin esa opción, deja todo como está.
 */
export function deshacerLaReceta(opciones: readonly Opcion[], a: AgregadaEnElPanel): Opcion[] {
  let donde = -1;
  opciones.forEach((o, i) => {
    if (o.recipeVersionId === a.recipeVersionId) donde = i;
  });
  if (donde < 0) return [...opciones];
  return [...opciones.slice(0, donde), ...a.reemplazadas, ...opciones.slice(donde + 1)];
}

/** Por qué una receta no se puede sumar a la comida: ya está (esa misma versión), o la comida llegó al máximo de opciones. */
export function porQueNoSeSuma(opciones: readonly Opcion[], recipeVersionId: string): 'YA_ESTA' | 'TOPE' | null {
  if (opciones.some((o) => o.recipeVersionId === recipeVersionId)) return 'YA_ESTA';
  return opcionesQueSiguen(opciones) >= MAXIMO_DE_OPCIONES ? 'TOPE' : null;
}

/** «a», «a y b», «a, b y c». */
const enLista = (ns: readonly string[]): string => (ns.length <= 1 ? (ns[0] ?? '') : `${ns.slice(0, -1).join(', ')} y ${ns[ns.length - 1]}`);
const cifra = (n: number): string => String(n).replace('.', ',');

/**
 * Lo pedido, en palabras, para el renglón de arriba de la grilla: «almuerzo o cena · con pollo · 30 g de proteína o más ·
 * las que más usás primero». Lo que todavía no se puede pedir (un número mal escrito) no se nombra: no se mandó.
 */
export function loPedidoEnPalabras(f: FiltrosElegidos, texto: string): string[] {
  const partes: string[] = [];
  const q = texto.trim();
  if (q) partes.push(`«${q}» en el nombre`);
  if (f.tipos.length > 0) {
    const nombres = f.tipos.map((t) => (t === SIN_TIPO_DE_COMIDA ? NOMBRE_DE_SIN_TIPO : (NOMBRE_DEL_TIPO_DE_COMIDA[t as TipoDeComidaDeReceta] ?? t)).toLowerCase());
    partes.push(nombres.join(' o '));
  }
  if (f.contiene) partes.push(`con ${f.contiene.nombre.toLowerCase()}`);
  if (f.sin) partes.push(`sin ${f.sin.nombre.toLowerCase()}`);
  const proteina = numeroEscrito(f.proteinaMinima, 500);
  if (proteina !== null) partes.push(`${cifra(proteina)} g de proteína o más`);
  const desde = numeroEscrito(f.kcalMinima, 5000);
  const hasta = numeroEscrito(f.kcalMaxima, 5000);
  if (desde !== null && hasta !== null) partes.push(`de ${cifra(desde)} a ${cifra(hasta)} kcal`);
  else if (desde !== null) partes.push(`${cifra(desde)} kcal o más`);
  else if (hasta !== null) partes.push(`${cifra(hasta)} kcal o menos`);
  if (f.porUso) partes.push('las que más usás primero');
  return partes;
}

/** Las iniciales de cada renglón de la franja, como en las tarjetas («kcal», «P», «C», «G»). */
const INICIAL: Readonly<Record<string, string>> = { kcal: 'kcal', protein: 'P', carbohydrate: 'C', fat: 'G' };

/**
 * RP-20 (C) en una tarjeta: qué cifras de una porción caen dentro del rango de la comida, en un renglón. Ubica, no califica:
 * dice cuáles están adentro, sin colores ni juicio. `null` si la comida no tiene rango.
 */
export function dentroDelRangoEnPalabras(f: FranjasDeLaComida | null, comida: string): string | null {
  if (!f) return null;
  const conRango = f.renglones.filter((r) => r.limites && r.tope !== null);
  if (conRango.length === 0) return null;
  const adentro = conRango.filter((r) => r.marcas[0]?.ubicacion.tipo === 'dentro').map((r) => INICIAL[r.renglon] ?? r.renglon);
  if (adentro.length === 0) return `Ninguna cifra dentro del rango de ${comida}`;
  if (adentro.length === conRango.length) return `Todo dentro del rango de ${comida}`;
  return `Dentro del rango de ${comida}: ${enLista(adentro)}`;
}

export const COPY_PANEL_DE_RECETAS = {
  titulo: 'Agregar recetas como opción',
  /** «Almuerzo · Día habitual · ya tiene 3 opciones». */
  sobretitulo: (comida: string, dia: string, opciones: number): string => `${comida} · ${dia} · ${opciones === 0 ? 'todavía sin opciones' : opciones === 1 ? 'ya tiene 1 opción' : `ya tiene ${opciones} opciones`}`,
  buscar: 'Buscar receta',
  ejemploDeBusqueda: 'Buscá por nombre: «pollo», «puré»…',
  deDonde: 'De dónde es la receta',
  recetario: (n: number | null): string => (n === null ? 'Recetario de BE' : `Recetario de BE · ${n}`),
  propias: (n: number | null): string => (n === null ? 'Tus recetas' : `Tus recetas · ${n}`),
  cuantas: (n: number): string => (n === 0 ? 'Ninguna receta' : n === 1 ? 'Una receta' : `${n} recetas`),
  porPorcion: 'por porción',
  sinDato: 'Sin dato',
  sinFoto: 'Sin foto',
  uso: (n: number): string => (n === 0 ? 'Todavía no la usaste' : n === 1 ? 'La usaste en 1 plan' : `La usaste en ${n} planes`),
  agregar: 'Agregar',
  agregada: 'Agregada ✓',
  yaEsta: 'Ya está en esta comida',
  tope: `La comida ya tiene ${MAXIMO_DE_OPCIONES} opciones, el máximo.`,
  agregadas: (n: number, comida: string): string => `${n === 1 ? '1 agregada' : `${n} agregadas`} a ${comida}:`,
  ningunaTodavia: 'Tocá «Agregar» en las que quieras: se suman al plan sin cerrar este cuadro.',
  deshacer: 'Deshacer',
  deshacerLaUltima: (nombre: string): string => `Deshacer «${nombre}»`,
  listo: 'Listo, volver al plan',
  verMas: 'Ver más',
  ningunaConFiltros: 'Ninguna receta con lo pedido.',
} as const;
