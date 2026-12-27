/**
 * Lo que dice la guía de cada pantalla principal, la primera vez que la persona entra. Son dos o tres pasos por pantalla:
 * lo que hace falta para empezar. El resto está en el (?) de la cabecera, que es adonde lleva el último paso.
 *
 * Cada paso señala un sector de la pantalla de verdad (`sector(…)`, en `guia.tsx`), no un ejemplo. Un paso cuyo sector no está
 * —no hay plan, todavía no hay mediciones— no se muestra.
 */
import type { PasoDeLaGuia } from '../../guia-de-la-primera-vez';

export type ClaveDeGuia = 'inicio' | 'nutricion' | 'entrenamiento' | 'evolucion' | 'perfil';

export const PASOS: Readonly<Record<ClaveDeGuia, readonly PasoDeLaGuia[]>> = {
  inicio: [
    { objetivo: 'inicio:aro', titulo: 'El aro es tu día', texto: 'Cada plato está en su hora, y tu entrenamiento también. Tocá uno para verlo.' },
    { objetivo: 'inicio:centro', titulo: 'Lo que toca ahora', texto: 'Acá está lo que sigue en tu día, con su botón para registrarlo.' },
    { objetivo: 'inicio:semana', titulo: 'Tus últimos siete días', texto: 'Cada punto es una comida que registraste; la rayita, una sesión. Tocá un día para verlo.' },
  ],
  nutricion: [
    { objetivo: 'nutricion:comidas', titulo: 'Elegí la comida', texto: 'Son las de tu plan para ese día. Tocá una para ver qué opciones tiene.' },
    { objetivo: 'nutricion:cuanto', titulo: 'Decí cuánto', texto: 'Con menos y más cambiás la porción. En «Receta» están las cantidades.' },
    { objetivo: 'nutricion:registrar', titulo: 'Registrala', texto: 'El botón grande la suma a tu día. Si comiste otra cosa, contalo con «Comí algo diferente».' },
  ],
  entrenamiento: [
    { objetivo: 'entrenamiento:aro', titulo: 'La sesión, en minutos', texto: 'Cada parte del aro es un ejercicio, con lo que lleva. Tocá una para verlo.' },
    { objetivo: 'entrenamiento:ejercicio', titulo: 'Cómo se hace', texto: 'Tocá el nombre del ejercicio y se abre su técnica.' },
    { objetivo: 'entrenamiento:acciones', titulo: 'Cuando estés para entrenar', texto: 'BE te lleva serie por serie. Si ya entrenaste, con «Ya la hice» la registrás después.' },
  ],
  evolucion: [
    { objetivo: 'evolucion:anio', titulo: 'El aro es un año', texto: 'Cada punto violeta es un día en que te midieron, en su fecha.' },
    { objetivo: 'evolucion:toma', titulo: 'Cambiá de fecha', texto: 'Con las flechas pasás de una medición a otra, y todo se acomoda a esa fecha.' },
    { objetivo: 'evolucion:medidas', titulo: 'Cambiá de medida', texto: 'Tocá una y pasa al centro del aro, con su valor y su cambio desde la primera.' },
  ],
  perfil: [
    { objetivo: 'perfil:codigo', titulo: 'Tu código', texto: 'Se lo mandás a quien te vaya a acompañar para que te pida el vínculo.' },
    { objetivo: 'perfil:profesionales', titulo: 'Quién ve qué', texto: 'Cada círculo es algo tuyo que se comparte: lleno, lo ve; punteado, no. Vos lo cambiás cuando quieras.' },
  ],
};

/** Con qué nombre se guarda que ya se vio. Va aparte de las de la versión de siempre: son otras pantallas. */
export const claveGuardada = (clave: ClaveDeGuia): string => `nuevo:${clave}`;
