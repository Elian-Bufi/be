'use client';

/** El seguimiento: lo que se mide en casa, el electrocardiograma explicado, los análisis todos juntos y lo que va y viene con BE. */
import { Segmento } from '../piezas/segmento';
import { SeguirElectro } from './seguir-electro';
import { GlucosaDeNora } from './seguir-glucosa-de-nora';
import { SeguirJuntos } from './seguir-juntos';
import { SeguirPresion } from './seguir-presion';
import { SeguirPuente } from './seguir-puente';
import './seguimiento.css';

export const PARTES_DEL_SEGUIMIENTO = [
  { valor: 'presion', texto: 'Presión' },
  { valor: 'glucosa', texto: 'Glucosa' },
  { valor: 'electro', texto: 'Electrocardiograma' },
  { valor: 'juntos', texto: 'Los análisis, juntos' },
  { valor: 'puente', texto: 'Con BE' },
] as const;
export type ParteDelSeguimiento = (typeof PARTES_DEL_SEGUIMIENTO)[number]['valor'];
/** Todas son de la misma persona. `alAbrirAlOtro` lo llama solo el botón que dice a quién abre. */
const PANTALLA: Readonly<Record<ParteDelSeguimiento, (p: { alAbrirAlOtro: () => void }) => React.ReactNode>> = { presion: SeguirPresion, glucosa: GlucosaDeNora, electro: SeguirElectro, juntos: SeguirJuntos, puente: SeguirPuente };

export function Seguimiento({ parte, alElegir, alAbrirAlOtro }: { parte: ParteDelSeguimiento; alElegir: (p: ParteDelSeguimiento) => void; alAbrirAlOtro: () => void }) {
  const Una = PANTALLA[parte];
  return (
    <div className="be-seguir">
      <Segmento etiqueta="Qué se sigue" valor={parte} opciones={PARTES_DEL_SEGUIMIENTO} alElegir={alElegir} />
      <Una alAbrirAlOtro={alAbrirAlOtro} />
    </div>
  );
}
