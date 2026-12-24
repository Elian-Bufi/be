/** Las direcciones de Plantillas, sin React: la lista y una abierta son la misma página con otra dirección. */
const conId = (ruta: string, parametro: string, id: string): string => `${ruta}?${parametro}=${encodeURIComponent(id)}`;

export const RUTA_DE_PLANTILLAS = '/nuevo/plantillas';
export const hrefDeUnaPropia = (templateId: string): string => conId(RUTA_DE_PLANTILLAS, 'plantilla', templateId);
export const hrefDeUnaDeBe = (clave: string): string => conId(RUTA_DE_PLANTILLAS, 'be', clave);

export const RUTA_DE_COMIDAS = '/nuevo/plantillas/comidas';
export const hrefDeUnaDeComidas = (templateId: string): string => conId(RUTA_DE_COMIDAS, 'plantilla', templateId);

export const RUTA_DE_HABITUALES = '/nuevo/plantillas/habituales';

/** El plan de una persona, que todavía se arma en la versión anterior. Al llegar, muestra el aviso que se le deja. */
export const RUTA_DE_SU_ENTRENAMIENTO = '/pro/advisees/training';
export const hrefDeSuPlan = (personaId: string): string => `${conId(RUTA_DE_SU_ENTRENAMIENTO, 'id', personaId)}&vista=plan`;
/** Donde se escribe su objetivo. */
export const hrefDeSuResumen = (personaId: string): string => `${conId(RUTA_DE_SU_ENTRENAMIENTO, 'id', personaId)}&vista=resumen`;

/** Lo mismo, de su alimentación. */
export const RUTA_DE_SU_NUTRICION = '/pro/advisees/nutrition';
export const hrefDeSuPlanDeComidas = (personaId: string): string => `${conId(RUTA_DE_SU_NUTRICION, 'id', personaId)}&vista=plan`;
export const hrefDeSuResumenDeNutricion = (personaId: string): string => `${conId(RUTA_DE_SU_NUTRICION, 'id', personaId)}&vista=resumen`;
