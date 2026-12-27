/**
 * El ancho del contenido de cada pantalla. En el teléfono no cambia nada; en una computadora deja el lugar de los destinos,
 * al costado, y no deja que un renglón cruce la ventana de punta a punta (`compu.ts`).
 *
 * Es siempre la misma caja, con otro lugar: achicar o agrandar la ventana no la vuelve a montar, y un formulario a medio
 * escribir sigue como estaba. Cubre también el aire de arriba del contenido, así lo que una pantalla mide de sí misma vale igual que
 * antes de tenerla.
 *
 * Antes de entrar no hay destinos ni columnas: el lugar es otro (`acceso/marco-del-acceso.tsx`).
 */
import { useLayoutEffect, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { MomentoDeLaApp } from '../momento-de-la-app';
import type { Ruta } from '../navegacion';
import { MarcoDelAcceso } from './acceso/marco-del-acceso';
import { AIRE_DE_LA_APP, formaDe, lugarEnLaCompu } from './compu';
import { publicarElMomento, publicarLaForma, useConCostado } from './usar-compu';

export function AnchoNuevo({ ruta, momento, children }: { readonly ruta: Ruta['nombre']; readonly momento: MomentoDeLaApp; readonly children: ReactNode }) {
  const { width } = useWindowDimensions();
  const conCostado = useConCostado();
  const forma = formaDe(ruta);
  // Antes de pintar: el título y el contenido cambian de lugar juntos.
  useLayoutEffect(() => publicarLaForma(forma), [forma]);
  useLayoutEffect(() => publicarElMomento(momento), [momento]);
  if (momento !== 'app') {
    return (
      <MarcoDelAcceso momento={momento} bienvenida={ruta === 'bienvenida'}>
        {children}
      </MarcoDelAcceso>
    );
  }
  return <View style={[estilos.caja, lugarEnLaCompu({ ancho: width, conCostado, forma })]}>{children}</View>;
}

const estilos = StyleSheet.create({
  caja: { marginTop: -AIRE_DE_LA_APP, paddingTop: AIRE_DE_LA_APP },
});
