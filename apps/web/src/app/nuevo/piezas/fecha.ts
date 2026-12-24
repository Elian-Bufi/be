/** «13 dic», y con el año si es de otro. El día y el mes van siempre en el mismo renglón. */
import { diaSinElAnioEnCurso } from '../../../lib/formato';

export const elDia = (iso: string): string => diaSinElAnioEnCurso(iso).replaceAll(' ', '\u00a0');
