/**
 * «Atrás» del navegador con una ventana abierta, sin React: la cierra por el mismo lugar que la cruz. Si hay algo sin guardar, la
 * ventana pregunta.
 *
 * El navegador avisa cuando ya se movió. Por eso se lo hace volver a donde estaba, y el enrutador no se entera de ninguna de las
 * dos cosas. Uno que no dice en qué lugar del historial está sigue como siempre: se va de la página.
 */
export interface Historial {
  /** `null`: este navegador no lo dice. */
  readonly lugar: () => number | null;
  readonly moverse: (cuantas: number) => void;
}

export function guardiaDeAtras({ lugar, moverse }: Historial) {
  const abiertas: { readonly lugar: number | null; readonly alVolver: () => void }[] = [];
  /** A dónde se lo está haciendo volver. */
  let volviendoA: number | null = null;
  let esNuestro = false;
  return {
    /** Una ventana que se abre. Devuelve cómo avisar que se cerró. */
    abrir: (alVolver: () => void): (() => void) => {
      const esta = { lugar: lugar(), alVolver };
      abiertas.push(esta);
      return () => {
        const i = abiertas.indexOf(esta);
        if (i >= 0) abiertas.splice(i, 1);
      };
    },
    /** Volver desde la página misma: no hay a quién preguntarle. */
    volver: (): void => {
      esNuestro = true;
      moverse(-1);
    },
    /** El navegador se movió. Dice si el aviso se frena acá. */
    alMoverse: (): boolean => {
      if (esNuestro) {
        esNuestro = false;
        return false;
      }
      const ahora = lugar();
      if (ahora === null) return false;
      if (volviendoA !== null) {
        // Llegó. Si no, apretaron «atrás» otra vez en el medio: sigue siendo el mismo pedido.
        if (ahora === volviendoA) volviendoA = null;
        else moverse(volviendoA - ahora);
        return true;
      }
      const arriba = abiertas.at(-1);
      if (!arriba || arriba.lugar === null || arriba.lugar === ahora) return false;
      volviendoA = arriba.lugar;
      moverse(volviendoA - ahora);
      arriba.alVolver();
      return true;
    },
  };
}
