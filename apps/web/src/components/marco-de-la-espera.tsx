'use client';

/**
 * El marco que ya está puesto (versión nueva del espacio profesional, `app/nuevo/`; Dirección, 2026-12-24).
 *
 * Las tres compuertas del espacio profesional —tener el espacio, «Antes de seguir» y el segundo factor— dibujan su propio
 * encabezado mientras preguntan, porque en `/pro` cada página trae el suyo y todavía no se montó. En la versión nueva el
 * marco, con su barra lateral, va por afuera de las compuertas: está siempre y no se vuelve a montar al cambiar de página.
 * Este contexto se lo dice. Adentro de un marco, cada compuerta dibuja solo lo suyo; sin uno (en `/pro` y en la cuenta),
 * todo sigue como estaba.
 *
 * Con un paso que hay que resolver antes de seguir (el nombre, los textos, el código), la barra se queda sin las secciones,
 * igual que el encabezado de siempre: llevarían a una pantalla que todavía no se puede ver.
 */
import { createContext, useContext, useEffect, type ReactNode } from 'react';

export interface MarcoPuesto {
  /** Avisa si hay un paso que resolver antes de seguir. */
  readonly avisarDelPaso: (hay: boolean) => void;
}

const Contexto = createContext<MarcoPuesto | null>(null);
export const ProveedorDelMarco = Contexto.Provider;

/** El marco que ya está puesto alrededor, o `null` si cada página trae el suyo. */
export const useMarcoPuesto = (): MarcoPuesto | null => useContext(Contexto);

/** Un paso que hay que resolver antes de seguir, adentro de un marco. */
export function PasoAdentroDelMarco({ marco, children }: { marco: MarcoPuesto; children: ReactNode }) {
  useEffect(() => {
    marco.avisarDelPaso(true);
    return () => marco.avisarDelPaso(false);
  }, [marco]);
  return <div className="acceso">{children}</div>;
}
