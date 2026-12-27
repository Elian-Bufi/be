/**
 * Un ícono de la versión nueva: el mismo dibujo de la familia de BE (`../icono.tsx`, que lo toma del dominio), en un color
 * del tema nuevo. Como allá, solo acompaña: el lector de pantalla no lo recorre y el control lleva el nombre de lo que hace.
 *
 * `evolucion` (la línea que sube, el destino de la barra) todavía no está en la familia del dominio, que comparten la app y
 * el website. Se dibuja acá, con el mismo lienzo y el mismo grosor, hasta que entre allá.
 */
import { GROSOR_DE_ICONO, LIENZO_DE_ICONO } from '@be/domain';
import Svg, { Path } from 'react-native-svg';
import { DibujoDeIcono, type NombreDeIcono } from '../icono';
import { COLOR, type PaletaNueva } from './tema';

export type NombreDeIconoNuevo = NombreDeIcono | 'evolucion';

/** El trazo de lo elegido: la señal que no depende del color. */
const GROSOR_MARCADO = 2.1;

export function Icono({ nombre, tamano = 20, color = 'tinta', marcado = false }: { nombre: NombreDeIconoNuevo; tamano?: number; color?: keyof PaletaNueva; marcado?: boolean }) {
  if (nombre !== 'evolucion') return <DibujoDeIcono nombre={nombre} color={COLOR[color]} tamano={tamano} marcado={marcado} />;
  return (
    <Svg
      width={tamano}
      height={tamano}
      viewBox={`0 0 ${LIENZO_DE_ICONO} ${LIENZO_DE_ICONO}`}
      fill="none"
      stroke={COLOR[color]}
      strokeWidth={marcado ? GROSOR_MARCADO : GROSOR_DE_ICONO}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    >
      <Path d="M3.5 17.5l5.2-5.4 3.6 3.4 8-8.6" />
      <Path d="M15.4 6.9h4.9v4.9" />
    </Svg>
  );
}
