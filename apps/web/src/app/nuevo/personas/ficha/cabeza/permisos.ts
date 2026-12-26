/**
 * Qué se ve de cada área y, si no se ve, qué se sabe, sin React (`test/nuevo-ficha-cabeza.test.mjs`). Solo se dice lo que BE dice de ese
 * vínculo: si no se sabe la causa, no se supone.
 */
import { COPY_VINCULO, sinAccesoPorAhoraPorque, type Vinculo } from '@be/domain';
import { AREA, type Area } from '../../lectura';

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
  if (area === null) return queFalta(vinculos);
  const suyos = vinculos.filter((v) => v.scope.code === AREA[area].alcance);
  if (suyos.some((v) => v.relationshipState === 'ACEPTADO')) return queFalta(suyos);
  const { nombre } = AREA[area];
  if (suyos.some((v) => v.relationshipState === 'PAUSADO')) return [`${nombre} está en pausa: hasta que la reanudes no se ve ni se escribe ahí.`];
  return [`Hoy no acompañás a esta persona en ${nombre}.`];
}
