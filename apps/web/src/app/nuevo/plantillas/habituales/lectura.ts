/**
 * Cómo se leen tus habituales en la versión nueva, sin React (`test/nuevo-habituales.test.mjs`).
 *
 * Una sesión habitual es una sesión suelta, y una comida habitual, un día con una sola comida. Acá pasan a la misma forma que
 * las plantillas: de ahí salen sus cuentas, sus dibujos y su detalle, sin otra cuenta aparte.
 */
import { nombreDeZona, numero, zonasJuntas, type ComidaHabitual, type Composicion, type RepartoHabitual, type SesionHabitual } from '@be/domain';
import { loBuscado, loDice } from '../../piezas/como-se-busca';
import { alimentosDe, leerPlantillaDeComidas, repartoDelDia, type AlimentosDelCatalogo, type DiaLeido, type Exactos } from '../comidas/lectura';
import { cuantasSeries, enEjercicios, leerSesion, type SesionLeida, type ZonaDelEjercicio } from '../lectura';

// ─── Un ejercicio ─────────────────────────────────────────────────────────────────────────────

/** Sus músculos por el papel que tienen, en el orden de BE. El que figura de las dos formas es principal. */
export function porPapel(zonas: readonly ZonaDelEjercicio[]): { readonly principales: readonly string[]; readonly acompanan: readonly string[] } {
  const suyas = zonasJuntas([zonas]);
  const de = (role: ZonaDelEjercicio['role']) => suyas.filter((z) => z.role === role).map((z) => z.zoneId);
  return { principales: de('PRIMARY'), acompanan: de('SECONDARY') };
}

/** «Glúteos, cuádriceps»: en un renglón, con mayúscula solo al empezar. */
export function enUnRenglon(ids: readonly string[]): string {
  const juntos = ids.map(nombreDeZona).join(', ').toLowerCase();
  return juntos.charAt(0).toUpperCase() + juntos.slice(1);
}
/** Los mismos, para un renglón corto: «Glúteos, cuádriceps» los principales y «aductores» los que acompañan, que van después. */
export function musculosEnCorto(zonas: readonly ZonaDelEjercicio[]): { readonly principales: string; readonly acompanan: string } {
  const { principales, acompanan } = porPapel(zonas);
  return { principales: enUnRenglon(principales), acompanan: enUnRenglon(acompanan).toLowerCase() };
}

/** De lo que se encontró, primero los que llevan todo lo escrito en el nombre: «sentadilla» también trae los que se le parecen. */
export function porSuNombrePrimero<E extends { readonly name: string }>(encontrados: readonly E[], texto: string): readonly E[] {
  const buscado = loBuscado(texto);
  if (buscado.length === 0) return encontrados;
  const seLlamaAsi = (e: E) => loDice(e.name, buscado);
  return [...encontrados.filter(seLlamaAsi), ...encontrados.filter((e) => !seLlamaAsi(e))];
}

/** «Prensa de piernas»: no pudimos confirmar el resultado. Reintentá. Un cambio que no quedó, con el nombre de lo que se tocó. */
export const conSuNombre = (nombre: string, motivo: string): string => `«${nombre}»: ${motivo.charAt(0).toLowerCase()}${motivo.slice(1)}`;

// ─── Una sesión ───────────────────────────────────────────────────────────────────────────────

export const leerSesionHabitual = (h: Pick<SesionHabitual, 'presetId' | 'structure' | 'exercises'>): SesionLeida => leerSesion(h.structure, h.presetId, h.exercises);

/** «3 ejercicios · 9 series · unos 14 min», «2 ejercicios · 2 series · 10 min de cardio · unos 13 min». */
export function cuantoLleva(s: SesionLeida): string {
  const cardio = s.ejercicios.reduce((n, e) => n + (e.minutosDeCardio ?? 0), 0);
  const entero = s.duracion && s.duracion.totalMinutos > cardio ? `unos ${numero(s.duracion.totalMinutos)}\u00a0min` : null;
  return [enEjercicios(s.ejercicios.length), cuantasSeries(s.ejercicios), cardio > 0 ? `${numero(cardio)}\u00a0min de cardio` : null, entero].filter(Boolean).join(' · ');
}

/**
 * Si todo lo que lleva sigue en el catálogo. Una que se quita vuelve guardándola de nuevo, y BE no deja guardar algo que ya no
 * está: quitar esa no tiene vuelta, y se pregunta antes.
 */
export const sesionEntera = (h: Pick<SesionHabitual, 'structure' | 'exercises'>): boolean => h.structure.prescriptions.every((p) => h.exercises[p.exerciseVersionId]?.available === true);

// ─── Una comida ───────────────────────────────────────────────────────────────────────────────

const comoDia = (c: Pick<ComidaHabitual, 'structure'>) => ({ dayTypes: [{ label: '', meals: [c.structure] }] });

export const leerComidaHabitual = (c: Pick<ComidaHabitual, 'name' | 'structure' | 'items'>, delCatalogo: AlimentosDelCatalogo): DiaLeido => leerPlantillaDeComidas({ name: c.name, description: null, structure: comoDia(c), items: c.items }, delCatalogo).dias[0];

/** Los alimentos de varias, cada uno una vez y primero los que están en más de ellas: así se proponen antes de buscar. */
export function alimentosDeLasComidas(comidas: readonly Pick<ComidaHabitual, 'structure'>[]): string[] {
  const enCuantas = new Map<string, number>();
  for (const c of comidas) for (const id of alimentosDe({ structure: comoDia(c) })) enCuantas.set(id, (enCuantas.get(id) ?? 0) + 1);
  return [...enCuantas].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

/** Lo mismo que `sesionEntera`, para una comida. */
export const comidaEntera = (c: Pick<ComidaHabitual, 'structure' | 'items'>): boolean => c.structure.options.every((o) => o.items.every((it) => c.items[it.catalogItemId]?.available === true));

// ─── Un reparto ───────────────────────────────────────────────────────────────────────────────

/** Sus gramos y las calorías que suman, con 4, 4 y 9 por gramo. */
export function leerReparto({ distribution: d }: Pick<RepartoHabitual, 'distribution'>): { readonly total: Exactos; readonly partes: ReturnType<typeof repartoDelDia> } {
  const [p, c, g] = [d.protein.value, d.carbohydrate.value, d.fat.value];
  const total: Exactos = { energyKcal: String(p * 4 + c * 4 + g * 9), proteinG: String(p), carbohydrateG: String(c), fatG: String(g) };
  return { total, partes: repartoDelDia(total) };
}

// ─── Un alimento ──────────────────────────────────────────────────────────────────────────────

/** Lo que trae cada 100 g (o 100 ml), como lo piden las piezas de las comidas. */
export const cadaCien = (c: Composicion): { readonly total: Exactos; readonly de: string } => ({
  total: { energyKcal: String(c.energyKcal), proteinG: String(c.proteinG), carbohydrateG: String(c.carbohydrateG), fatG: String(c.fatG) },
  de: c.referenceAmount === '100ml' ? '100 ml' : '100 g',
});
