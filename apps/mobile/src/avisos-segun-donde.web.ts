/**
 * App web: los avisos todavía no llegan (ver `avisos-segun-donde.ts` y `avisos-del-telefono.web.ts`). Cuando BE tenga Web
 * Push, `llegan` pasa a `true` y las pantallas los vuelven a ofrecer.
 */
import type { AvisosSegunDonde } from './avisos-segun-donde';

export const AVISOS_SEGUN_DONDE: AvisosSegunDonde = {
  llegan: false,
  detalleDeLaFila: 'Por ahora, solo en la app para Android',
  sinAvisos: {
    titulo: 'A la app web todavía no le llegan avisos',
    texto: 'Lo nuevo lo ves en la campana, arriba a la derecha. En la app para Android sí llegan: se activan ahí.',
  },
  vibraSoloAlaVista: 'Vibra solo con esta pestaña a la vista, si tu navegador lo permite.',
};
