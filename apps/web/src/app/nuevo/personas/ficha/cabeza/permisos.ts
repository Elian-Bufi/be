/**
 * Qué se ve de cada área y, si no se ve, qué se sabe, sin React (`test/nuevo-ficha-cabeza.test.mjs`). Solo se dice lo que BE dice de ese
 * vínculo: si no se sabe la causa, no se supone.
 */
import { COPY_VINCULO, sinAccesoPorAhoraPorque, type Vinculo } from '@be/domain';
import { AREA, AREAS, type Area } from '../../lectura';

export type QueConElVinculo = 'pausar' | 'reanudar' | 'terminar';

/** Lo que puede hacer el profesional con un área: reanuda quien pausó (DL-033), y lo que terminó no se toca. */
export function quePuedeHacer({ relationshipState, pausedBy }: Pick<Vinculo, 'relationshipState' | 'pausedBy'>): readonly QueConElVinculo[] {
  if (relationshipState === 'FINALIZADO') return [];
  if (relationshipState === 'ACEPTADO') return ['pausar', 'terminar'];
  return pausedBy === 'PROFESSIONAL' ? ['reanudar', 'terminar'] : ['terminar'];
}

/** «Pausar o terminar»: el nombre del botón que lo abre. */
export function diceQuePuede(puede: readonly QueConElVinculo[]): string {
  if (puede.includes('reanudar')) return 'Reanudar o terminar';
  return puede.includes('pausar') ? 'Pausar o terminar' : 'Terminar';
}

/** Lo que pasa si se confirma, antes de confirmar. */
export function loQuePasa(que: QueConElVinculo, area: string, quien: string): readonly string[] {
  switch (que) {
    case 'pausar':
      return [`Dejás de ver y de escribir en ${area} hasta que la reanudes. Lo guardado no se borra.`, `A ${quien} le llega un aviso, y el motivo queda en su historial.`];
    case 'reanudar':
      return [`Volvés a ver y a escribir en ${area}, si ${quien} mantiene su permiso. Le llega un aviso.`];
    case 'terminar':
      return [`Dejás de ver y de escribir en ${area}. Lo guardado no se borra: queda para ${quien}.`, 'Si es la última área que comparten, también se retira el permiso de sus fotos de chequeo.', 'No se deshace: para volver hace falta una invitación nueva.', `A ${quien} le llega un aviso, y el motivo queda en su historial.`];
  }
}

/** Si el vínculo ya está como se pidió: después de un corte, es lo que dice si había quedado. */
export const yaQuedo = (que: QueConElVinculo, { relationshipState, pausedBy }: Pick<Vinculo, 'relationshipState' | 'pausedBy'>): boolean =>
  que === 'pausar' ? relationshipState === 'PAUSADO' && pausedBy === 'PROFESSIONAL' : relationshipState === (que === 'reanudar' ? 'ACEPTADO' : 'FINALIZADO');

/** Lo que se dice abajo de la pantalla cuando quedó. */
export const quedoAsi = (que: QueConElVinculo, area: string, quien: string): string =>
  que === 'pausar' ? `${area} quedó en pausa. La reanudás cuando quieras.` : que === 'reanudar' ? `Reanudaste ${area} con ${quien}.` : `Terminó el acompañamiento en ${area} con ${quien}.`;

/** En dos o tres palabras, para el renglón del área. */
export function comoEsta(v: Pick<Vinculo, 'relationshipState' | 'consentState'>, seVe: boolean): string {
  if (v.relationshipState === 'FINALIZADO') return 'Terminó';
  if (v.relationshipState === 'PAUSADO') return 'En pausa';
  if (v.consentState === 'REVOKED') return 'Ya no la comparte';
  if (v.consentState === 'REQUIRED') return 'Falta su permiso';
  return seVe ? 'La comparte con vos' : 'Hoy no la ves';
}

/** Sin su última línea: acá no hay que actualizar nada, se vuelve a leer sola. */
const queFalta = (vinculos: readonly Vinculo[]): readonly string[] => sinAccesoPorAhoraPorque(vinculos).filter((t) => t !== COPY_VINCULO.sinAccesoAlActualizar);

/** Lo que se dice en lugar de un área que no se puede ver (`area`), o de toda la ficha si no se ve ninguna. */
export function porQueNoSeVe(vinculos: readonly Vinculo[], area: Area | null): readonly string[] {
  if (area === null) {
    if (vinculos.some((v) => v.relationshipState === 'ACEPTADO')) return queFalta(AREAS.flatMap((a) => vinculos.filter((v) => v.scope.code === AREA[a].alcance)));
    const enPausa = vinculos.filter((v) => v.relationshipState === 'PAUSADO');
    if (enPausa.length === 0) return ['El seguimiento terminó. Lo guardado no se borra.'];
    return [enPausa.every((v) => v.pausedBy === 'ADVISEE') ? 'La persona puso el seguimiento en pausa: hasta que lo reanude no se ve ni se escribe nada.' : 'El seguimiento está en pausa: hasta que lo reanudes no se ve ni se escribe nada.'];
  }
  const suyos = vinculos.filter((v) => v.scope.code === AREA[area].alcance);
  if (suyos.some((v) => v.relationshipState === 'ACEPTADO')) return queFalta(suyos);
  const { nombre } = AREA[area];
  const enPausa = suyos.find((v) => v.relationshipState === 'PAUSADO');
  if (enPausa) return [enPausa.pausedBy === 'ADVISEE' ? `La persona puso ${nombre} en pausa: hasta que la reanude no se ve ni se escribe ahí.` : `${nombre} está en pausa: hasta que la reanudes no se ve ni se escribe ahí.`];
  return [`Hoy no acompañás a esta persona en ${nombre}.`];
}
