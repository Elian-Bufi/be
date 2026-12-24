/**
 * Quién tiene más, al lado del número: verde y «bastante más», o amarilla y «un poco más». Dice cuánto, nunca cuál conviene
 * (`plantillas/comparacion.ts`). El color va siempre con las palabras para el lector de pantalla y con su clave a la vista.
 */
import { FlechaLlena } from './dibujos';

const DICE_LA_FLECHA = { bastante: 'bastante más', 'un-poco': 'un poco más' } as const;

export function Flecha({ cuanto }: { cuanto: keyof typeof DICE_LA_FLECHA }) {
  return (
    <span className="be-flecha" data-cuanto={cuanto}>
      <FlechaLlena />
      <span className="visualmente-oculto">, {DICE_LA_FLECHA[cuanto]}</span>
    </span>
  );
}

/** Qué quiere decir cada flecha, debajo de donde aparecen. */
export function ClaveDeLasFlechas() {
  return (
    <p className="be-nota be-vs__clave" aria-hidden="true">
      <span>
        <Flecha cuanto="bastante" /> tiene bastante más
      </span>
      <span>
        <Flecha cuanto="un-poco" /> un poco más
      </span>
    </p>
  );
}
