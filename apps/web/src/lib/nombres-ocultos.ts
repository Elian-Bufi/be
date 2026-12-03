'use client';

/**
 * «Ocultar nombres» (WP-TABLERO-ALTA-GAMA TB-05; DL-163 D-2) **ya no se ofrece**: decisión de Dirección del 2026-12-03,
 * que lo sacó del menú de la cuenta. Sin la opción nadie lo podría desactivar, así que una marca que haya quedado guardada
 * en un navegador (`be.nombres-ocultos`) **deja de aplicarse**: los nombres se ven siempre.
 *
 * Lo que sigue es el camino por el que pasa cada nombre de /pro (`useNombres`, y la prueba TEST-TAG-004 que lo cuida):
 * queda en su lugar, con los nombres a la vista, por si Dirección vuelve a pedir una forma de mostrar la pantalla sin
 * nombres. Las piezas puras (`nombreQueSeVe`, `textoSinNombres`) siguen probadas.
 */
import { useMemo } from 'react';
import { nombreQueSeVe, rolDe, textoSinNombres, type Actor, type RolDeQuien } from './retrato';

/** Los nombres van siempre a la vista: «Ocultar nombres» ya no existe (2026-12-03). */
export const NOMBRES_OCULTOS = false;

/** Si los nombres van ocultos en esta pantalla: nunca, desde que la opción salió del menú (2026-12-03). */
export function useNombresOcultos(): boolean {
  return NOMBRES_OCULTOS;
}

export interface Nombres {
  readonly ocultos: boolean;
  /** Una persona que el profesional acompaña (la fila de un pendiente, el directorio, el marco de la ficha). */
  readonly delAsesorado: (a: Actor) => string;
  /** Un profesional (quien escribió una nota, los destinatarios de una nota de coordinación). */
  readonly delProfesional: (a: Actor) => string;
  /** Quien registró algo en la ficha de `asesoradoId`: la persona o uno de sus profesionales. */
  readonly deQuien: (a: Actor, asesoradoId: string) => string;
  /** Un texto que arma la API con esos nombres adentro. */
  readonly enElTexto: (texto: string, conocidos: readonly { readonly actor: Actor; readonly rol: RolDeQuien }[]) => string;
}

/** Los nombres de la pantalla (hoy, siempre a la vista). Toda lectura de `displayName` en /pro pasa por acá. */
export function useNombres(): Nombres {
  const ocultos = useNombresOcultos();
  return useMemo(
    () => ({
      ocultos,
      delAsesorado: (a) => nombreQueSeVe(a, ocultos, 'asesorado'),
      delProfesional: (a) => nombreQueSeVe(a, ocultos, 'profesional'),
      deQuien: (a, asesoradoId) => nombreQueSeVe(a, ocultos, rolDe(a, asesoradoId)),
      enElTexto: (texto, conocidos) => textoSinNombres(texto, conocidos, ocultos),
    }),
    [ocultos],
  );
}
