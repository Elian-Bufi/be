/**
 * El cuerpo que hace el ejercicio, en la APK: todavía no está. Necesita un dibujante 3D que la APK no trae, y sumarlo es una
 * versión nueva para instalar. En la web lo muestra `en-movimiento.web.tsx`, que Metro elige solo; acá queda la foto.
 */
import type { Resultado } from '@be/domain';
import type { ReactNode } from 'react';
import type { LoQueCarga } from '../sesion/barra';
import type { MusculosDelEjercicio } from '../sesion/musculos';
import type { AireDelCuerpo, VistaDelCuerpo } from './movimiento';

export interface CuerpoQueSeMueve {
  readonly token: string;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
  /** El nombre del ejercicio, como está en el catálogo. */
  readonly ejercicio: string;
  readonly musculos: MusculosDelEjercicio | null;
  readonly vista?: VistaDelCuerpo;
  readonly aire: AireDelCuerpo;
  /** El reloj del gesto alrededor y el nombre de cada parte: «Ida», «Punta», «Vuelta», «Descanso». */
  readonly conReloj?: boolean;
  readonly lento?: boolean;
  /** Quieto donde está, hasta que se saque. */
  readonly enPausa?: boolean;
  /** Termina la repetición y espera, sin moverse. */
  readonly descansa?: boolean;
  /** Se puede girar con el dedo o con las flechas. Si no, es un dibujo más y no recibe el toque. */
  readonly seGira?: boolean;
  /** Los discos de cada lado o los kilos de cada mancuerna. Sin nada, lo que trae el dibujo. */
  readonly carga?: LoQueCarga | null;
  /** Lo que se ve mientras llega, y si no llega. */
  readonly children?: ReactNode;
}

/** Si ese ejercicio se puede ver en movimiento en este aparato. */
export const useSeMueve = (_ejercicio: string | null): boolean => false;

export function CuerpoEnMovimiento({ children }: CuerpoQueSeMueve) {
  return <>{children}</>;
}
