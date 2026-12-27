/**
 * Dónde queda lo que la app guarda por su cuenta, dicho para la persona.
 *
 * En el teléfono queda aunque se cierre la app. En la web vive mientras la pestaña esté abierta: se guarda cifrado y la
 * clave está en la memoria de la pestaña (`almacen-seguro.web.ts`). Decir ahí «guardada en el teléfono» prometía de más;
 * `donde-se-guarda.web.ts` lo dice como es. Las frases van enteras, para que cada una se lea bien en los dos lados.
 */
export interface DondeSeGuarda {
  // Una serie de la sesión
  readonly guardada: string;
  readonly guardando: string;
  readonly todaviaNoGuardada: string;
  // Lo registrado que falta enviar
  readonly guardadoFaltaEnviar: string;
  readonly quedaGuardado: string;
  readonly noPudimosGuardar: string;
  readonly siSeCierra: string;
  readonly noPudimosLeer: string;
  readonly sinLeer: string;
  readonly seriesSinEnviar: string;
  // La ayuda de la sesión, la búsqueda sin conexión y las sesiones que se cruzan
  readonly loQueEscribis: string;
  readonly loRegistradoSigue: string;
  readonly loRegistradoAcaSigue: string;
  readonly yaSeRegistra: string;
  // Un conflicto con lo que ya está guardado en BE
  readonly serieEnConflicto: string;
  readonly descartarLaDeAca: string;
  readonly descartarLaSerieDeAca: string;
  readonly laSerieQueSeDescarta: (serie: number, ejercicio: string) => string;
  readonly tiemposQueSeDescartan: string;
  readonly descartarLosTiemposDeAca: string;
  // «Algo salió mal» con un entrenamiento en curso
  readonly loAnotadoSigue: string;
  // La sesión de la cuenta
  readonly tuSesionSigue: string;
  readonly podesReintentar: string;
  readonly sesionYDonde: string;
  readonly sesionQueSeRenueva: string;
  readonly sesionHastaQueVenza: string;
  readonly sesionSinGuardar: string;
  // Un formulario, los ajustes del descanso y los colores
  readonly formularioSinGuardar: string;
  readonly estosAjustes: string;
  readonly laListaDeCompras: string;
  readonly loQueElijas: string;
}

export const DONDE_SE_GUARDA: DondeSeGuarda = {
  guardada: 'Guardada en el teléfono',
  guardando: 'Guardando en el teléfono…',
  todaviaNoGuardada: 'Solo en la app: todavía no está guardada en el teléfono',
  guardadoFaltaEnviar: 'Guardado en el teléfono; falta enviarlo.',
  quedaGuardado: 'Queda guardado en el teléfono.',
  noPudimosGuardar: 'No pudimos guardar en el teléfono',
  siSeCierra: 'Lo que registraste sigue en la app, pero todavía no está protegido: si la cerrás, se pierde.',
  noPudimosLeer: 'No pudimos leer lo que había guardado en este teléfono',
  sinLeer: 'No lo borramos ni lo pisamos. Lo que registres ahora queda solo en la app hasta que podamos leerlo: si la cerrás, se pierde.',
  seriesSinEnviar: 'Hay series guardadas en el teléfono que todavía no se enviaron. Revisá el estado del envío y reintentá.',
  loQueEscribis: 'Lo que escribís queda guardado en el teléfono: podés ir a otra pantalla y volver sin perderlo.',
  loRegistradoSigue: 'Lo que ya registraste sigue guardado en el teléfono.',
  loRegistradoAcaSigue: 'Lo que registraste acá sigue en el teléfono.',
  yaSeRegistra: 'Esa sesión ya se está registrando en este teléfono.',
  serieEnConflicto: 'Una serie que guardaste en el teléfono ya está guardada con otros datos. No la pisamos: elegí qué hacer con la del teléfono.',
  descartarLaDeAca: 'Descartar la del teléfono',
  descartarLaSerieDeAca: 'Descartar la serie del teléfono',
  laSerieQueSeDescarta: (serie, ejercicio) => `Se descarta la serie ${serie} de ${ejercicio} guardada en este teléfono.`,
  tiemposQueSeDescartan: 'Se descartan los tiempos marcados en este teléfono que todavía no se guardaron. Lo ya guardado no cambia.',
  descartarLosTiemposDeAca: 'Descartar los del teléfono',
  loAnotadoSigue: 'Lo que anotaste en el entrenamiento en curso sigue guardado en este teléfono: lo encontrás al volver.',
  tuSesionSigue: 'Tu sesión sigue guardada en este teléfono: podés volver a intentarlo sin cerrar la app.',
  podesReintentar: 'Podés volver a intentarlo sin cerrar la app.',
  sesionYDonde: 'Sesión y este teléfono',
  sesionQueSeRenueva: 'Tu sesión queda guardada de forma segura en este teléfono y se renueva sola mientras usás la app. Si pasan 7 días sin abrirla, te pedimos que vuelvas a entrar. Cerrar sesión la borra.',
  sesionHastaQueVenza: 'Tu sesión queda guardada de forma segura en este teléfono hasta que venza, para que no tengas que volver a entrar si cerrás la app. Cerrar sesión la borra.',
  sesionSinGuardar: 'No se pudo guardar la sesión en este teléfono: si cerrás la app, vas a tener que volver a iniciar sesión.',
  formularioSinGuardar: 'No se pudo guardar en este teléfono. Si cerrás la app, se pierde lo que escribiste.',
  estosAjustes: 'Estos ajustes quedan en este teléfono.',
  laListaDeCompras: 'La lista queda en este teléfono: tu profesional no la ve.',
  loQueElijas: 'Lo que elijas se guarda en este teléfono.',
};
