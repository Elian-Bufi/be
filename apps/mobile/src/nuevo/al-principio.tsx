/**
 * Lo que se ve primero, primero también con el teclado. En una computadora los destinos van al costado izquierdo, pero en el
 * armado de App.tsx la barra es lo último: con la tecla Tab había que pasar por toda la pantalla para llegar a «Nutrición».
 * En la web (`al-principio.web.tsx`, que Metro elige solo), lo que va adentro de `AlPrincipio` se dibuja en un lugar que está
 * antes que la cabecera. En el teléfono no hay orden de teclado que cuidar: queda donde está.
 */
import type { ReactNode } from 'react';

/** El lugar, antes que todo lo demás. Va en el fondo (`fondo.tsx`), que es la primera pieza de la raíz. */
export function LugarDelPrincipio() {
  return null;
}

export function AlPrincipio({ children }: { readonly children: ReactNode }) {
  return <>{children}</>;
}
