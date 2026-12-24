/**
 * Si los avisos llegan a donde corre la app, y qué se dice de ellos. Solo textos y un sí o no: lo que los pide y los
 * registra está en `avisos.ts` y `avisos-del-telefono.ts`.
 *
 * En el teléfono llegan. En la app web todavía no: van por Web Push, que BE no tiene. Ofrecerlos ahí terminaba en «Android
 * no le dio permiso a BE», también en un iPhone o en una computadora, y desde la primera pantalla. Con `llegan` en `false`
 * no se ofrecen en ningún lado, y `avisos-segun-donde.web.ts` dice dónde se ve lo nuevo.
 */
export interface AvisosSegunDonde {
  /** Si se pueden activar acá. Con `false`, ninguna pantalla los ofrece. */
  readonly llegan: boolean;
  /** El detalle de la fila «Avisos», en Ajustes. */
  readonly detalleDeLaFila: string;
  /** Lo que dice esa pantalla cuando acá no llegan; `null` si llegan. */
  readonly sinAvisos: { readonly titulo: string; readonly texto: string } | null;
  /** Cuándo vibra el descanso si no hay aviso que lo haga. */
  readonly vibraSoloAlaVista: string;
}

export const AVISOS_SEGUN_DONDE: AvisosSegunDonde = {
  llegan: true,
  detalleDeLaFila: 'Comidas y entrenamiento',
  sinAvisos: null,
  vibraSoloAlaVista: 'Vibra solo con la app abierta. Podés dar el permiso de avisos en Perfil, en «Avisos».',
};
