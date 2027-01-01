import type { ReactNode } from 'react';
import { ConLasRutasNuevas } from '../../../../lib/rutas-de-la-entrada';
import { Escena } from './escena';

/**
 * La entrada de la versión nueva (`/nuevo/entrar…`). Va en un grupo de rutas aparte porque todavía no hay sesión: el marco de
 * `/nuevo` y sus compuertas la piden.
 */
export default function LayoutDeLaEntrada({ children }: { children: ReactNode }) {
  return (
    <Escena>
      <ConLasRutasNuevas>{children}</ConLasRutasNuevas>
    </Escena>
  );
}
