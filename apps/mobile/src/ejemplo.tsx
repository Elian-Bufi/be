/**
 * La pieza que muestra un ejemplo en un vacío de la app (DL-211, la parte de la app; decisión de Dirección del
 * 2026-12-02): «cada espacio vacío […] debería tener unos datos y decir que es un ejemplo de lo que aparecería ahí».
 * - Va **debajo del aviso del vacío** (`EstadoVacio` o la línea de Inicio), nunca en su lugar: la acción real va primero.
 * - Lleva la marca fija «Ejemplo» y la línea «Así se va a ver cuando…»; lo de adentro va **atenuado** y en un borde de
 *   trazos, que en BE dice «esto no es tuyo todavía».
 * - **No se puede tocar** (`pointerEvents="none"`): lo de adentro no recibe la sesión ni acciones, así que tampoco puede
 *   escribir; los datos son de `ejemplos-de-la-app.ts`, con identificadores `ejemplo-`.
 * - **El lector dice «Ejemplo»**: la marca y la línea se leen juntas («Ejemplo: así se va a ver cuando…»), y lo de adentro
 *   no se recorre.
 * - **«Ocultar ejemplos»** vale para todos y queda guardado en este teléfono (AsyncStorage con try/catch, como la
 *   apariencia). Oculto, queda «Mostrar el ejemplo», que los vuelve a mostrar.
 * Cuándo se muestra lo decide cada pantalla con su lectura (`seMuestraElEjemplo`): solo ante un vacío confirmado.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COPY_EJEMPLOS } from '@be/domain';
import { useSyncExternalStore, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { crearPreferenciaDeEjemplos } from './ejemplos-en-el-telefono';
import { Boton, estilosPorTema } from './ui';

export const preferenciaDeEjemplos = crearPreferenciaDeEjemplos(AsyncStorage);
void preferenciaDeEjemplos.leer();

/** Si se ven los ejemplos en este teléfono; `null` hasta leer lo guardado. */
export function useEjemplosVisibles(): boolean | null {
  return useSyncExternalStore(preferenciaDeEjemplos.suscribir, preferenciaDeEjemplos.visibles, preferenciaDeEjemplos.visibles);
}

/** Cuánto se atenúa lo de adentro: se lee, pero no compite con lo real ni con la acción del vacío. */
const ATENUADO = 0.55;
const RELLENO = 12;
/** Lo que el borde de trazos y su relleno le quitan al ancho de lo de adentro, a cada lado sumado. */
export const ANCHO_DEL_BORDE_DEL_EJEMPLO = 2 * (RELLENO + 1);

/**
 * Un ejemplo, si la persona no los ocultó. `cuando` completa «Así se va a ver cuando…» (`CUANDO_EN_LA_APP`). `chico`, para
 * una tarjeta angosta de Inicio: la marca sola arriba y «Ocultar ejemplos» al pie, para que nada se apriete.
 */
export function Ejemplo({
  cuando,
  chico = false,
  aviso,
  children,
}: {
  cuando: string;
  chico?: boolean;
  /**
   * La guía de la primera vez (maqueta del 2026-12-03): el aviso en lugar de «Así se va a ver cuando…» («Estos no son tus
   * datos: así se trabaja en esta pantalla»). Con aviso, el ejemplo se ve aunque se hayan ocultado los ejemplos, y sin
   * «Ocultar ejemplos»: es parte de la guía, que se cierra con «Saltear».
   */
  aviso?: string;
  children: ReactNode;
}) {
  const guardados = useEjemplosVisibles();
  const visibles = aviso ? true : guardados;
  if (visibles === null) return null;
  const ocultar = aviso ? null : <Boton texto={COPY_EJEMPLOS.ocultar} tipo="secundario" onPress={() => void preferenciaDeEjemplos.cambiar(false)} />;
  if (!visibles) {
    return (
      <View style={estilos.oculto}>
        <Boton texto={COPY_EJEMPLOS.mostrar} etiqueta={`${COPY_EJEMPLOS.ocultos} ${COPY_EJEMPLOS.mostrar}`} tipo="secundario" onPress={() => void preferenciaDeEjemplos.cambiar(true)} />
      </View>
    );
  }
  return (
    <View style={[estilos.ejemplo, chico && estilos.chico]}>
      <View style={[estilos.cabeza, chico && estilos.cabezaChica]}>
        <View accessible accessibilityLabel={aviso ? `${COPY_EJEMPLOS.marca}: ${aviso}` : COPY_EJEMPLOS.rotulo(cuando)} style={estilos.marca}>
          <Text style={estilos.textoDeLaMarca}>{COPY_EJEMPLOS.marca}</Text>
        </View>
        {chico ? null : ocultar}
      </View>
      <Text style={estilos.linea} importantForAccessibility="no" accessibilityElementsHidden>
        {aviso ?? COPY_EJEMPLOS.asiSeVa(cuando)}
      </Text>
      <View style={estilos.contenido} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {children}
      </View>
      {chico ? ocultar : null}
    </View>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  ejemplo: { borderWidth: 1, borderStyle: 'dashed', borderColor: COLOR.borde, borderRadius: 16, padding: RELLENO, marginVertical: 8 },
  chico: { padding: 8, marginVertical: 4, borderRadius: 12 },
  cabeza: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8, minHeight: 44 },
  cabezaChica: { justifyContent: 'flex-start', minHeight: 0 },
  // La marca: neutra, sin el acento (no se toca) y sin color que juzgue.
  marca: { borderWidth: 1, borderColor: COLOR.tenue, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2, minHeight: 24, justifyContent: 'center' },
  textoDeLaMarca: { fontSize: 13, fontWeight: '800', letterSpacing: 0.4, color: COLOR.tenue },
  linea: { fontSize: 14, lineHeight: 20, color: COLOR.tenue, marginTop: 6, marginBottom: 4 },
  contenido: { opacity: ATENUADO },
  oculto: { alignItems: 'flex-start', marginVertical: 4 },
}));
