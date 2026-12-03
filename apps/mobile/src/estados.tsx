/**
 * Estados de carga compartidos (10-B10:343-378): la silueta de lo que viene, sin ningún valor (nunca un dato de ejemplo
 * mientras carga: los ejemplos de DL-211 aparecen solo ante un vacío confirmado, `ejemplo.tsx`), error con «Reintentar»
 * (offline en el APK = «Sin conexión», 10-B10:68-82) y «Ver más» para las listas por cursor.
 */
import { COPY } from '@be/domain';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import type { EstadoDeLista } from './lista';
import { useMovimientoReducido } from './movimiento-reducido';
import { Aviso, Boton, Parrafo, estilosPorTema } from './ui';
import { useSuperficie } from './vidrio';

/**
 * La silueta de lo que viene, sin ningún valor (DL-211, decisión de Dirección del 2026-12-02: «una app sin contenido
 * hasta que se cargue», con formas grises en lugar de «Cargando…» o de una pantalla en blanco):
 * - `lista`: tres bloques del alto de una fila (la forma por omisión de `EstadoDeCarga`);
 * - `figura`: el título, la figura de la toma y sus datos (Mi evolución);
 * - `renglones`: dos renglones finos, para una parte dentro de una sección ya dibujada (Cuenta, Privacidad);
 * - `plan`: el título y tres ejercicios, para una sesión o un plan.
 * El primer bloque de `figura` y de `plan` es un renglón: el lugar del título.
 */
export type FormaDeLaCarga = 'lista' | 'figura' | 'renglones' | 'plan';

const ALTOS_DE_LA_CARGA: Readonly<Record<FormaDeLaCarga, readonly number[]>> = {
  lista: [72, 72, 72],
  figura: [22, 56, 306, 56, 72],
  renglones: [14, 14],
  plan: [22, 96, 96, 96],
};

/**
 * Lo que se ve mientras una pantalla espera a la API. Con `forma`, la pantalla conserva su estructura (bloques del alto
 * de lo que viene) y no muestra ningún valor hasta que la API confirma el acceso (etapa A, 2026-10-03; 10-B10 §15:
 * «skeleton sin valores ficticios»). El lector de pantalla oye «Cargando». Los bloques no se animan: el movimiento lo da
 * la línea del encabezado, que respeta «reducir movimiento». Con el vidrio (DL-170), los bloques son de nivel 1, como las
 * tarjetas que van a llegar. Sin `forma` queda el texto de siempre, para un botón o un renglón dentro de otra pieza.
 */
export function Cargando({ forma }: { forma?: FormaDeLaCarga } = {}) {
  const { estilo } = useSuperficie();
  if (!forma) return <Parrafo tenue>Cargando…</Parrafo>;
  const altos = ALTOS_DE_LA_CARGA[forma];
  const conTitulo = forma === 'figura' || forma === 'plan';
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Cargando" accessibilityLiveRegion="polite">
      {altos.map((alto, i) =>
        forma === 'renglones' ? (
          <View key={i} style={[estilosDeCarga.renglonFino, i === 1 ? estilosDeCarga.renglonCorto : null]} />
        ) : (
          <View key={i} style={[estilosDeCarga.bloque, estilo, { height: alto }, i === 0 && conTitulo ? estilosDeCarga.renglon : null]} />
        ),
      )}
    </View>
  );
}

const estilosDeCarga = estilosPorTema((COLOR) => ({
  bloque: { borderRadius: 12, marginVertical: 6, borderWidth: 1, borderColor: COLOR.borde },
  renglon: { width: '60%', borderRadius: 6 },
  // Como los renglones de las tarjetas de Inicio (`Verificando`): sin porcentajes, con un margen fijo a la derecha.
  renglonFino: { height: 14, borderRadius: 7, marginVertical: 6, marginRight: 72, backgroundColor: COLOR.superficieElevada },
  renglonCorto: { marginRight: 160 },
}));

export function ErrorConReintento({ mensaje = COPY.errorDeVista, sinConexion, onReintentar }: { mensaje?: string; sinConexion: boolean; onReintentar: () => void }) {
  return (
    <Aviso tipo="error" titulo={sinConexion ? 'Sin conexión' : mensaje}>
      <Boton texto={COPY.reintentar} tipo="secundario" onPress={onReintentar} />
    </Aviso>
  );
}

/**
 * Estado de una lista: la silueta de la lista (DL-211; `forma`, `lista` por omisión), el error con «Reintentar», o nada
 * (la pantalla dibuja los ítems).
 */
export function EstadoDeCarga<T>({ estado, onReintentar, forma = 'lista' }: { estado: EstadoDeLista<T>; onReintentar: () => void; forma?: FormaDeLaCarga }) {
  if (estado.tipo === 'cargando') return <Cargando forma={forma} />;
  if (estado.tipo === 'error') return <ErrorConReintento sinConexion={estado.sinConexion} onReintentar={onReintentar} />;
  return null;
}

/** «Ver más» mientras la API diga que hay más (`page.hasMore`). Si la página siguiente falla, se reintenta desde acá. */
export function VerMas<T>({ estado, onVerMas }: { estado: EstadoDeLista<T>; onVerMas: () => void }) {
  if (estado.tipo !== 'listo' || !estado.siguiente) return null;
  const fallo = estado.mas === 'error' || estado.mas === 'sin-conexion';
  return (
    <>
      {fallo ? <Aviso tipo="error" titulo={estado.mas === 'sin-conexion' ? 'Sin conexión' : COPY.errorDeVista} /> : null}
      <Boton
        texto={estado.mas === 'cargando' ? 'Cargando…' : fallo ? COPY.reintentar : 'Ver más'}
        tipo="secundario"
        onPress={onVerMas}
        ocupado={estado.mas === 'cargando'}
      />
    </>
  );
}

/**
 * Navegación (2026-10-03). Una pantalla volvió a pedir lo que ya muestra y no pudo: queda lo leído antes en esta sesión,
 * con el aviso y «Reintentar». Mientras el pedido sigue en curso no se muestra nada acá: lo dice la línea del
 * encabezado (`LineaDeActualizacion`), que no corre la pantalla.
 */
export function SinActualizar({ visible, onReintentar }: { visible: boolean; onReintentar: () => void }) {
  if (!visible) return null;
  return (
    <Aviso tipo="info" titulo="No pudimos actualizar" icono="actualizar">
      <Parrafo tenue>Ves lo último que leímos en esta sesión.</Parrafo>
      <Boton texto={COPY.reintentar} tipo="secundario" onPress={onReintentar} />
    </Aviso>
  );
}

// «Reducir movimiento» vive en su módulo, para que la casilla de ui.tsx lo use sin que ui.tsx y este archivo se importen
// entre sí; se reexporta acá para las pantallas que ya lo traían de estados.
export { useMovimientoReducido };

/**
 * Navegación (2026-10-03). Una línea fina que corre sobre el borde inferior del encabezado mientras una pantalla vuelve a
 * pedir lo que ya muestra. No ocupa lugar ni tapa contenido: el refresco es discreto. El lector de pantalla no la
 * anuncia, porque lo que se ve ya es la lectura anterior; si el pedido falla, lo dice `SinActualizar`.
 */
export function LineaDeActualizacion({ activa }: { activa: boolean }) {
  const reducido = useMovimientoReducido();
  const avance = useRef(new Animated.Value(0)).current;
  const [ancho, setAncho] = useState(0);

  useEffect(() => {
    if (!activa || reducido || ancho === 0) return;
    avance.setValue(0);
    const vuelta = Animated.loop(Animated.timing(avance, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.quad), useNativeDriver: true }));
    vuelta.start();
    return () => vuelta.stop();
  }, [activa, reducido, ancho, avance]);

  if (!activa) return null;
  const tramo = ancho / 3;
  return (
    <View style={estilos.carril} onLayout={(e) => setAncho(e.nativeEvent.layout.width)} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
      {reducido ? (
        <View style={[estilos.tramo, estilos.quieto]} />
      ) : (
        <Animated.View style={[estilos.tramo, { width: tramo, transform: [{ translateX: avance.interpolate({ inputRange: [0, 1], outputRange: [-tramo, ancho] }) }] }]} />
      )}
    </View>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  carril: { position: 'absolute', left: 0, right: 0, bottom: -1, height: 2, overflow: 'hidden' },
  // Corre sobre el borde fino de la cabecera (DL-117), en el color del acento: se ve en los dos temas.
  tramo: { height: 2, backgroundColor: COLOR.acento },
  quieto: { width: '100%', opacity: 0.6 },
}));
