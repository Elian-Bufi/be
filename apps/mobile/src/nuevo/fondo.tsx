/**
 * El fondo de la versión nueva: liso, de un solo color. La luz va detrás de lo que importa en cada pantalla (el plato del
 * aro), no en toda la pantalla. Es el primer hijo de la raíz, absoluto; no recibe toques ni lo recorre el lector. En la web,
 * la página toma el mismo color, así no se ve otro al estirar la pantalla en un iPhone.
 */
import { useEffect } from 'react';
import { View } from 'react-native';
import { useApariencia } from '../contexto-de-apariencia';
import { pintarLaPagina } from '../fondo-dibujado';
import { estilosPorTema, COLOR } from './tema';

export function FondoNuevo() {
  const { tema } = useApariencia();
  const color = COLOR.fondo;
  useEffect(() => pintarLaPagina(color), [color, tema]);
  return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={estilos.fondo} />;
}

const estilos = estilosPorTema((C) => ({
  fondo: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.fondo },
}));
