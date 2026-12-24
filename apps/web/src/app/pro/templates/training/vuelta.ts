/**
 * El editor de una plantilla y adónde se vuelve al guardarla o descartarla. Se abre desde «Plantillas y habituales» o, desde
 * la versión nueva del espacio profesional (Dirección, 2026-12-24), desde `/nuevo/plantillas`: el editor es el mismo y cada
 * una recibe a quien salió de ella (`volver=nuevo`). Sin React: lo usan las dos colecciones y el editor.
 */
export const COLECCION = '/pro/templates';
export const COLECCION_DE_LA_NUEVA = '/nuevo/plantillas';
/** Lo que lleva la dirección del editor si se abrió desde la versión nueva. */
export const DESDE_LA_NUEVA = 'nuevo';

/** La colección a la que se vuelve, según la dirección. Cualquier otra cosa es la de siempre. */
export const coleccionDe = (volver: string | null): string => (volver === DESDE_LA_NUEVA ? COLECCION_DE_LA_NUEVA : COLECCION);

/** Adónde vuelve: a la colección, con la plantilla abierta si ya existe. */
export const hrefDeLaPlantilla = (templateId: string, coleccion: string = COLECCION): string => `${coleccion}?plantilla=${encodeURIComponent(templateId)}`;

/** El editor de una preparación. */
export const hrefDelEditor = (draftId: string, desde: typeof DESDE_LA_NUEVA | null = null): string => `/pro/templates/training?preparacion=${encodeURIComponent(draftId)}${desde ? `&volver=${desde}` : ''}`;
