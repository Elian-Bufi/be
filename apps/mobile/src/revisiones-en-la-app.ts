/**
 * Las revisiones en la app de la persona: el único interruptor.
 *
 * Con `false`, la persona no ve sus revisiones en la app. La profesional se las comparte por fuera: le manda el informe en
 * PDF por correo, le muestra la presentación del website en una reunión (presencial o virtual) y, si la persona quiere,
 * le pasa las imágenes del recap por WhatsApp. Todo sale de la revisión registrada en el website.
 *
 * Lo que mira este interruptor:
 * - el botón «Ver las revisiones de tu profesional» de Nutrición y de Entrenamiento;
 * - adónde lleva la novedad de una revisión (`rutaDeNovedad`): con `false` se queda en Novedades, y su texto suma cómo
 *   le llega la revisión (`cuerpoDeNovedad`).
 *
 * Las pantallas (`pantallas/revisiones.tsx`), el informe en la app y la API siguen como están: con `true` vuelve todo.
 * La fecha de la próxima revisión solo se mostraba dentro de la revisión: la persona la recibe en el informe.
 */
export const REVISIONES_EN_LA_APP = false;

/** Lo que suma la novedad de una revisión cuando la persona no la ve en la app. */
export const LA_REVISION_LLEGA_POR_FUERA = 'Te la comparte por fuera de la app: el informe por correo y la presentación en una reunión.';
