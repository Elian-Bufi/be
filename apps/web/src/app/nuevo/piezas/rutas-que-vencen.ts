/**
 * En Administración una foto viene con su ruta firmada, que vence a los 15 minutos, y no hay una sesión con que pedir otra: hay que
 * volver a leer lo que la trae. Se pide solo, una vez por ruta y sin amontonarse: la misma lectura trae las de todas.
 */
const pedidas = new Set<string>();
const ENTRE_UNA_Y_OTRA = 10_000;
let ultima = -Infinity;

export function pedirRutasNuevas(ruta: string, releer: () => void, ahora: number = Date.now()): void {
  if (pedidas.has(ruta)) return;
  pedidas.add(ruta);
  if (ahora - ultima < ENTRE_UNA_Y_OTRA) return;
  ultima = ahora;
  releer();
}
