/**
 * Para qué lado se abre una lista que cuelga de un botón, en píxeles de la pantalla. Empieza donde empieza el botón; si no entra, termina
 * donde termina él; y si no entra de ningún lado (un teléfono, con el botón en el medio), se corre lo justo para quedar adentro.
 */
export interface LadoDeLaLista {
  readonly hastaElFinal: boolean;
  /** Cuánto se corre desde el comienzo del botón: cero, o hacia la izquierda. */
  readonly corre: number;
}

export function ladoDeLaLista({ boton, ancho, de, a }: { boton: { readonly left: number; readonly right: number }; ancho: number; de: number; a: number }): LadoDeLaLista {
  if (boton.left + ancho <= a) return { hastaElFinal: false, corre: 0 };
  if (boton.right - ancho >= de) return { hastaElFinal: true, corre: 0 };
  return { hastaElFinal: false, corre: Math.max(de, a - ancho) - boton.left };
}

/** Lo que queda entre la lista, su botón y el borde de la pantalla. */
const AIRE = 14;
/** Con menos que esto no se ven ni tres opciones: se deja pasar del borde, y la página se corre. */
const LO_MENOS = 160;

/**
 * Hacia abajo, salvo que no entre y arriba haya más lugar; y nunca más alta que el lugar que hay (adentro se corre). Si arriba tampoco
 * entra lo menos, va abajo: lo que pasa del pie se alcanza corriendo, y lo que pasa del techo no.
 */
export function altoDeLaLista({ boton, alto, techo, piso }: { boton: { readonly top: number; readonly bottom: number }; alto: number; techo: number; piso: number }): { readonly arriba: boolean; readonly entra: number } {
  const [abajo, encima] = [piso - boton.bottom - AIRE, boton.top - techo - AIRE];
  const arriba = alto > abajo && encima > abajo && encima >= LO_MENOS;
  return { arriba, entra: Math.max(LO_MENOS, arriba ? encima : abajo) };
}
