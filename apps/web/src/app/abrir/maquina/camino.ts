/**
 * El camino desde la entrada hasta una máquina. Es la misma cuenta que hace el salón en 3D (`caminoHasta`, en `g-camino.js`): acá se corre la
 * versión liviana que sale de ese mismo archivo (`caminos.js`), en otro hilo, sin traer el motor (`test/camino.test.mjs` compara las dos).
 */
import type { MaquinaEnElSalon } from '@be/domain';

/** Un piso caminado (`[x, z]`) o una escalera (`e`, con la altura de cada punto: `[x, z, y]`). En metros. */
export interface Tramo {
  readonly p: number;
  readonly e?: number;
  readonly P: readonly (readonly number[])[];
}
export interface Camino {
  /** En el orden en que se caminan. */
  readonly T: readonly Tramo[];
  /** Los metros, con las escaleras. */
  readonly m: number;
}

const LA_CUENTA = '/gimnasio-3d/js/caminos.js';
/** Si en este rato no contestó, se sigue sin el camino: las palabras y el plano se entienden igual. */
const LO_QUE_SE_ESPERA = 4000;

/** Quien hace la cuenta. Se lo prende antes de tener el plano, así baja mientras tanto. `null`: este navegador no puede. */
export function prenderLaCuenta(crear: () => Worker = () => new Worker(LA_CUENTA)) {
  let hilo: Worker | null = null;
  try {
    hilo = crear();
  } catch {
    // Sin otro hilo no hay camino, y nada más.
  }
  let roto = hilo === null;
  const avisan = new Set<() => void>();
  if (hilo)
    hilo.onerror = () => {
      roto = true;
      for (const avisa of [...avisan]) avisa();
    };
  let pedidos = 0;
  return {
    /** `null`: caminando no se llega, o no se pudo calcular. */
    pensar(salon: MaquinaEnElSalon['plan'], equipo: number): Promise<Camino | null> {
      const h = hilo;
      if (!h || roto) return Promise.resolve(null);
      const n = ++pedidos;
      return new Promise((contesta) => {
        const termina = (c: Camino | null) => {
          clearTimeout(tope);
          avisan.delete(nada);
          h.removeEventListener('message', oye);
          contesta(c);
        };
        const nada = () => termina(null);
        const oye = ({ data }: MessageEvent<{ n: number; camino: Camino | null }>) => {
          if (data.n === n) termina(data.camino);
        };
        const tope = setTimeout(nada, LO_QUE_SE_ESPERA);
        avisan.add(nada);
        h.addEventListener('message', oye);
        h.postMessage({ n, salon, equipo });
      });
    },
    apagar() {
      hilo?.terminate();
      hilo = null;
      for (const avisa of [...avisan]) avisa();
    },
  };
}
export type LaCuenta = ReturnType<typeof prenderLaCuenta>;
