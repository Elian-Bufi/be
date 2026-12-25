/**
 * DL-211 · un ejemplo de cómo se va a ver una pantalla que todavía no tiene datos. Es de verdad el mismo dibujo, con datos
 * inventados: va marcado «Ejemplo», atenuado, no se toca y el lector de pantalla lee solo la marca. Ocultarlo vale para
 * todos los ejemplos de la app (la preferencia es la de siempre, `../ejemplo.tsx`).
 */
import { COPY_EJEMPLOS } from '@be/domain';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { preferenciaDeEjemplos, useEjemplosVisibles } from '../ejemplo';
import { Boton } from './boton';
import { ESPACIO, estilosPorTema, RADIO } from './tema';
import { Texto } from './texto';

export function Ejemplo({ cuando, children }: { readonly cuando: string; readonly children: ReactNode }) {
  const visibles = useEjemplosVisibles();
  if (visibles === null) return null;
  if (!visibles) {
    return <Boton texto={COPY_EJEMPLOS.mostrar} etiqueta={`${COPY_EJEMPLOS.ocultos} ${COPY_EJEMPLOS.mostrar}`} alto="chico" alTocar={() => void preferenciaDeEjemplos.cambiar(true)} style={estilos.suelto} />;
  }
  return (
    <View style={estilos.ejemplo}>
      <View style={estilos.cabeza}>
        <View accessible accessibilityLabel={COPY_EJEMPLOS.rotulo(cuando)} style={estilos.marca}>
          <Texto clase="notaFuerte" color="tenue">
            {COPY_EJEMPLOS.marca}
          </Texto>
        </View>
        <Boton texto={COPY_EJEMPLOS.ocultar} alto="chico" alTocar={() => void preferenciaDeEjemplos.cambiar(false)} />
      </View>
      <Texto clase="nota" color="tenue" importantForAccessibility="no" accessibilityElementsHidden>
        {COPY_EJEMPLOS.asiSeVa(cuando)}
      </Texto>
      <View style={estilos.dibujo} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {children}
      </View>
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  suelto: { alignSelf: 'flex-start' },
  ejemplo: { gap: ESPACIO.medio, padding: ESPACIO.medio, borderRadius: RADIO.tarjeta, borderWidth: 1, borderStyle: 'dashed', borderColor: C.lineaFuerte },
  cabeza: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: ESPACIO.chico },
  // La marca es neutra: ni celeste, porque no se toca, ni un color que juzgue.
  marca: { borderWidth: 1, borderColor: C.lineaFuerte, borderRadius: RADIO.pildora, paddingHorizontal: ESPACIO.medio, paddingVertical: 3 },
  dibujo: { opacity: 0.6 },
}));
