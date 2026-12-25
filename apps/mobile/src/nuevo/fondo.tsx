/**
 * El fondo de la versión nueva: liso, de un solo color. La luz va detrás de lo que importa en cada pantalla (el plato del
 * aro), no en toda la pantalla. Es el primer hijo de la raíz, absoluto; no recibe toques ni lo recorre el lector. En la web,
 * la página toma el mismo color, así no se ve otro al estirar la pantalla en un iPhone.
 */
import { useEffect } from 'react';
import { View } from 'react-native';
import { useApariencia } from '../contexto-de-apariencia';
import { pintarLaPagina } from '../fondo-dibujado';
import { medidasDelMarco } from './medidas-del-marco';
import { estilosPorTema, COLOR } from './tema';

export function FondoNuevo() {
  const { tema } = useApariencia();
  const color = COLOR.fondo;
  useEffect(() => pintarLaPagina(color), [color, tema]);
  // Ocupa la raíz entera: su alto es el de la pantalla, y lo avisa para quien llena la vista justa (`medidas-del-marco.ts`).
  return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" onLayout={(e) => medidasDelMarco.medirLaRaiz(e.nativeEvent.layout.height)} style={estilos.fondo} />;
}

const estilos = estilosPorTema((C) => ({
  fondo: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.fondo },
}));
