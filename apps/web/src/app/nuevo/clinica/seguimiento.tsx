'use client';

/** El seguimiento: lo que se mide en casa, el electrocardiograma explicado, los análisis todos juntos y lo que va y viene con BE. */
import { Segmento } from '../piezas/segmento';
import { SeguirElectro } from './seguir-electro';
import { SeguirGlucosa } from './seguir-glucosa';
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
const PANTALLA: Readonly<Record<ParteDelSeguimiento, () => React.ReactNode>> = { presion: SeguirPresion, glucosa: SeguirGlucosa, electro: SeguirElectro, juntos: SeguirJuntos, puente: SeguirPuente };

export function Seguimiento({ parte, alElegir }: { parte: ParteDelSeguimiento; alElegir: (p: ParteDelSeguimiento) => void }) {
  const Una = PANTALLA[parte];
  return (
    <div className="be-seguir">
      <Segmento etiqueta="Qué se sigue" valor={parte} opciones={PARTES_DEL_SEGUIMIENTO} alElegir={alElegir} />
      <Una />
    </div>
  );
}
