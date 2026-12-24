/** La estrella de una plantilla: marcarla o sacarla de las favoritas. Dónde se guardan, en `datos/favoritas.ts`. */
import { Estrella } from './dibujos';

export function BotonDeFavorita({ nombre, favorita, alAlternar, className = '' }: { nombre: string; favorita: boolean; alAlternar: () => void; className?: string }) {
  return (
    <button type="button" className={`be-favorita ${className}`} aria-pressed={favorita} aria-label={`Favorita: ${nombre}`} onClick={alAlternar}>
      <Estrella tamano={19} />
    </button>
  );
}
