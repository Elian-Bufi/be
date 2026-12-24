/** Las direcciones de Plantillas de entrenamiento, sin React: la lista y una abierta son la misma página con otra dirección. */
export const RUTA_DE_PLANTILLAS = '/nuevo/plantillas';
export const hrefDeUnaPropia = (templateId: string): string => `${RUTA_DE_PLANTILLAS}?plantilla=${encodeURIComponent(templateId)}`;
export const hrefDeUnaDeBe = (clave: string): string => `${RUTA_DE_PLANTILLAS}?be=${encodeURIComponent(clave)}`;

/** El plan de una persona, que todavía se arma en la versión anterior. Al llegar, muestra el aviso que se le deja. */
export const RUTA_DE_SU_ENTRENAMIENTO = '/pro/advisees/training';
export const hrefDeSuPlan = (personaId: string): string => `${RUTA_DE_SU_ENTRENAMIENTO}?id=${encodeURIComponent(personaId)}&vista=plan`;
/** Donde se escribe su objetivo. */
export const hrefDeSuResumen = (personaId: string): string => `${RUTA_DE_SU_ENTRENAMIENTO}?id=${encodeURIComponent(personaId)}&vista=resumen`;
