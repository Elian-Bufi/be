/**
 * El recorrido guiado de la ficha nueva. Un paso cuya marca (`data-recorrido`) no está en la pantalla se saltea: los de General se dicen
 * solo ahí. Va con el nombre del de la versión anterior, que es el que la API sabe guardar; por eso se abre a pedido, desde «Más», y no
 * aparece solo: quien ya vio aquel no tiene por qué ver este.
 */
import type { DefinicionDelRecorrido } from '@be/domain';

export const RECORRIDO_DE_LA_FICHA_NUEVA: DefinicionDelRecorrido = {
  id: 'advisee-record',
  nombre: 'Recorrido de la ficha de la persona',
  pasos: [
    { id: 'persona', anclas: ['ficha-persona'], titulo: 'De quién es', texto: 'Quién es, qué áreas comparte con vos y desde cuándo. Lo decide en su app, y lo puede cambiar cuando quiera.' },
    { id: 'pestanas', anclas: ['ficha-pestanas'], titulo: 'Las pestañas', texto: 'General junta todas sus áreas en las mismas fechas. Después, cada área con lo suyo y, al final, las revisiones.' },
    { id: 'contexto', anclas: ['ficha-contexto'], titulo: 'Contexto', texto: 'Lo que respondió, tus notas, las del equipo y lo que le pediste. Queda abierto mientras mirás otra pestaña. También con Alt + C.' },
    { id: 'pedir', anclas: ['ficha-pedir'], titulo: 'Pedir información', texto: 'Le mandás un formulario para que lo responda en su app, o lo cargan juntos en la charla y después lo confirma.' },
    { id: 'momento', anclas: ['ficha-momento'], titulo: 'Lo que toca ahora', texto: 'Una sola cosa: aplicar o preparar una revisión, seguir el borrador o empezar el plan. Con todo al día, no está.' },
    { id: 'mas', anclas: ['ficha-mas'], titulo: 'Más', texto: 'WhatsApp, una nota para quien la acompaña en otra área, lo que trajo de antes de BE y qué comparte con vos.' },
    { id: 'linea', anclas: ['ficha-linea'], titulo: 'Todo en las mismas fechas', texto: 'Cada banda es un área. Tocá un día para ver qué pasó, o elegí otro período.' },
  ],
};
