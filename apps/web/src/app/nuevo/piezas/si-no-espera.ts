/**
 * Un botón que espera una respuesta sin soltar el foco. Con `disabled`, el navegador se lo saca: al volver, quien usa el
 * teclado o un lector de pantalla no está en ningún lado y no se entera de que quedó marcado. Este sigue ahí, dice que por
 * ahora no se puede usar y no hace nada al tocarlo.
 */
export const siNoEspera = (espera: boolean, alTocar: () => void) => ({
  'aria-disabled': espera || undefined,
  onClick: () => {
    if (!espera) alTocar();
  },
});
