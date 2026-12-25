/**
 * Las mesas: la pantalla entera donde se arma un plan de comidas o de entrenamiento, el de una persona o el de una plantilla.
 * - Con `id`, el plan de esa persona: sigue el borrador que haya o pregunta desde dónde empezar. `plan` dice cuál.
 * - Con `preparacion`, la de una plantilla.
 */
export type Mesa = 'comidas' | 'entrenamiento';

export const rutaDeLaMesa = (mesa: Mesa): string => `/nuevo/mesa/${mesa}`;
export const hrefDeLaMesa = (mesa: Mesa, personaId: string, planId: string | null = null): string => `${rutaDeLaMesa(mesa)}?${new URLSearchParams({ id: personaId, ...(planId ? { plan: planId } : {}) }).toString()}`;
export const hrefDeLaMesaDePlantilla = (mesa: Mesa, preparacionId: string): string => `${rutaDeLaMesa(mesa)}?${new URLSearchParams({ preparacion: preparacionId }).toString()}`;
