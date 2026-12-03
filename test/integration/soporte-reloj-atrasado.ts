/**
 * Un reloj de Node que va atrasado respecto del de la base (TEST-RELOJ-01).
 *
 * En esta PC con Windows el `Date` de Node va hasta ~15 ms detrás del `clock_timestamp()` de Postgres; en producción, API y
 * base están en hosts distintos y los separa el desvío del NTP. Cualquier UPDATE que escriba con `new Date()` el extremo
 * «de después» de un CHECK de orden contra una columna que escribió la base falla con ese desvío. Atrasar `Date` a propósito
 * lo vuelve determinista: la prueba falla sin el arreglo siempre, no solo a veces.
 */

/**
 * Atrasa `Date` (`new Date()` y `Date.now()` sin argumentos) `ms` milisegundos y devuelve la función que lo restablece.
 * `performance.now()` y los temporizadores no se tocan. Las instancias creadas antes del cambio siguen siendo `instanceof Date`.
 */
export function atrasarElReloj(ms: number): () => void {
  const Real = Date;
  class Atrasada extends Real {
    constructor(...argumentos: unknown[]) {
      if (argumentos.length === 0) super(Real.now() - ms);
      else super(...(argumentos as [number]));
    }
    static override now(): number {
      return Real.now() - ms;
    }
    static override [Symbol.hasInstance](valor: unknown): boolean {
      return valor instanceof Real;
    }
  }
  (globalThis as { Date: DateConstructor }).Date = Atrasada as unknown as DateConstructor;
  return () => {
    (globalThis as { Date: DateConstructor }).Date = Real;
  };
}

/** Corre `cuerpo` con el reloj atrasado `ms` y lo restablece siempre, también si falla. */
export async function conElRelojAtrasado<T>(ms: number, cuerpo: () => Promise<T>): Promise<T> {
  const restablecer = atrasarElReloj(ms);
  try {
    return await cuerpo();
  } finally {
    restablecer();
  }
}
