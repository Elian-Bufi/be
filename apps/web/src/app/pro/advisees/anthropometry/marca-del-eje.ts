/**
 * El rótulo de una línea del eje de un gráfico de la lámina. Dice dónde está la línea: lleva los decimales que hagan falta (hasta dos)
 * para no correrla más de un 1 % del alto del gráfico. Antes redondeaba a un decimal o a entero, y una línea en 0,42 decía «0,4» y una
 * en 12,5 decía «13»: el punto caía sobre un rótulo que no era su valor.
 */
export function marcaDelEje(valor: number, rango: number): string {
  for (const decimales of [0, 1]) {
    const redondo = Number(valor.toFixed(decimales));
    if (Math.abs(redondo - valor) <= Math.abs(rango) * 0.01) return redondo.toFixed(decimales).replace('.', ',');
  }
  return valor.toFixed(2).replace('.', ',');
}
