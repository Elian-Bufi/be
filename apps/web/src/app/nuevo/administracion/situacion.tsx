/** Cómo está un área de un profesional: siempre con la palabra, y el color la acompaña. */
import { COPY_ADMINISTRACION, type Alcance, type SituacionDeArea } from '@be/domain';
import { AREA, AREAS } from '../personas/lectura';
import { IconoDelArea } from '../personas/pulso';

const COMO: Readonly<Record<SituacionDeArea, 'opera' | 'espera' | 'no-opera' | 'nada'>> = {
  CAN_OPERATE: 'opera',
  PENDING_REVIEW: 'espera',
  VERIFIED_NOT_ENABLED: 'espera',
  SUSPENDED: 'no-opera',
  REJECTED: 'no-opera',
  NOT_PRESENTED: 'nada',
};

export function Situacion({ situacion }: { situacion: SituacionDeArea }) {
  return (
    <span className="be-admin-situacion" data-como={COMO[situacion]}>
      {COPY_ADMINISTRACION.situacion[situacion]}
    </span>
  );
}

export const areaDelAlcance = (alcance: Alcance) => AREAS.find((a) => AREA[a].alcance === alcance) ?? 'nutricion';

export function IconoDelAlcance({ alcance, tamano = 18 }: { alcance: Alcance; tamano?: 15 | 18 | 20 }) {
  return <IconoDelArea area={areaDelAlcance(alcance)} tamano={tamano} />;
}
