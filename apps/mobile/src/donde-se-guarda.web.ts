/**
 * App web: las mismas frases que `donde-se-guarda.ts`, con lo que es cierto en el navegador.
 *
 * - Lo escrito y lo registrado viven mientras la pestaña esté abierta; recargar o cerrarla los pierde, y por eso pregunta
 *   (`lo-que-se-pierde-al-recargar.ts`).
 * - La sesión de la cuenta sí vuelve al recargar, hasta que vence: la retoma una cookie que la página no puede leer
 *   (DL-147). En la web no se renueva sola (DL-229 es del teléfono).
 * - Los ajustes y los colores quedan en el navegador.
 */
import type { DondeSeGuarda } from './donde-se-guarda';

const SESION_HASTA_QUE_VENZA = 'Tu sesión sigue abierta en este navegador hasta que venza, aunque recargues la página. Cerrar sesión la borra.';

export const DONDE_SE_GUARDA: DondeSeGuarda = {
  guardada: 'Guardada en esta pestaña',
  guardando: 'Guardando en esta pestaña…',
  todaviaNoGuardada: 'Todavía no está guardada',
  guardadoFaltaEnviar: 'Guardado en esta pestaña; falta enviarlo.',
  quedaGuardado: 'Queda guardado mientras esta pestaña esté abierta.',
  noPudimosGuardar: 'No pudimos guardarlo en esta pestaña',
  siSeCierra: 'Lo que registraste sigue a la vista, pero todavía no está protegido: si recargás o cerrás la pestaña, se pierde.',
  noPudimosLeer: 'No pudimos leer lo que había guardado en esta pestaña',
  sinLeer: 'No lo borramos ni lo pisamos. Lo que registres ahora queda solo a la vista hasta que podamos leerlo: si recargás o cerrás la pestaña, se pierde.',
  seriesSinEnviar: 'Hay series guardadas en esta pestaña que todavía no se enviaron. Revisá el estado del envío y reintentá.',
  loQueEscribis: 'Lo que escribís queda guardado mientras esta pestaña esté abierta: podés ir a otra pantalla y volver sin perderlo.',
  loRegistradoSigue: 'Lo que ya registraste sigue guardado en esta pestaña.',
  loRegistradoAcaSigue: 'Lo que registraste acá sigue en esta pestaña.',
  yaSeRegistra: 'Esa sesión ya se está registrando en esta pestaña.',
  serieEnConflicto: 'Una serie que guardaste en esta pestaña ya está guardada con otros datos. No la pisamos: elegí qué hacer con la de esta pestaña.',
  descartarLaDeAca: 'Descartar la de esta pestaña',
  descartarLaSerieDeAca: 'Descartar la serie de esta pestaña',
  laSerieQueSeDescarta: (serie, ejercicio) => `Se descarta la serie ${serie} de ${ejercicio} guardada en esta pestaña.`,
  tiemposQueSeDescartan: 'Se descartan los tiempos marcados en esta pestaña que todavía no se guardaron. Lo ya guardado no cambia.',
  descartarLosTiemposDeAca: 'Descartar los de esta pestaña',
  loAnotadoSigue: 'Lo que anotaste en el entrenamiento en curso sigue guardado mientras no recargues ni cierres esta pestaña: lo encontrás al volver.',
  tuSesionSigue: 'Tu sesión sigue abierta en este navegador: podés volver a intentarlo sin recargar la página.',
  podesReintentar: 'Podés volver a intentarlo sin recargar la página.',
  sesionYDonde: 'Sesión y este navegador',
  sesionQueSeRenueva: SESION_HASTA_QUE_VENZA,
  sesionHastaQueVenza: SESION_HASTA_QUE_VENZA,
  sesionSinGuardar: 'No se pudo guardar la sesión en este navegador: si recargás la página, puede que tengas que volver a iniciar sesión.',
  formularioSinGuardar: 'No se pudo guardar en esta pestaña. Si la recargás o la cerrás, se pierde lo que escribiste.',
  estosAjustes: 'Estos ajustes quedan en este navegador.',
  laListaDeCompras: 'La lista queda en esta pestaña y se borra si la recargás o la cerrás. Tu profesional no la ve.',
  loQueElijas: 'Lo que elijas se guarda en este navegador.',
};
