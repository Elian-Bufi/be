'use client';

/**
 * Con qué figura se dibuja el cuerpo: la de hombre o la de mujer. Se dice una vez, alrededor de lo que es de una persona (su ficha, su
 * mesa), y la toman todos los cuerpos de adentro. Lo que no es de nadie (una plantilla, el catálogo) queda con la de hombre.
 */
import type { SexoDeLaLamina } from '@be/domain';
import { createContext, useContext, type ReactNode } from 'react';

/** Como se llama cada una en los archivos de `public/zonas`. */
export type FiguraDelCuerpo = 'm' | 'f';

const Figura = createContext<FiguraDelCuerpo | null>('m');
/** `null`: se está por saber. El cuerpo guarda su lugar y no se dibuja: aparecer con una y cambiar a la otra sería peor. */
export const useFiguraDelCuerpo = (): FiguraDelCuerpo | null => useContext(Figura);

export function ConLaFigura({ sexo, children }: { /** `null`: no se sabe. */ sexo: SexoDeLaLamina | 'leyendo' | null; children: ReactNode }) {
  return <Figura.Provider value={sexo === 'leyendo' ? null : sexo === 'MUJER' ? 'f' : 'm'}>{children}</Figura.Provider>;
}
