/**
 * La fila fija de acciones de la sesión (PV-11 y PV-12, DL-166; AV-13 y AV-14): Pausar o Reanudar, la acción del momento
 * («Empezar serie N» o «Terminar serie N») y Siguiente ejercicio, apilada sobre la navegación, también fija. La arma la
 * sesión (`pantallas/entrenamiento.tsx`) con `filaDeAcciones` y la dibuja App.tsx fuera del contenido que se desplaza:
 * queda abajo y nada flota sobre lo que se lee.
 *
 * La sesión publica los datos de la fila (los textos y si se puede tocar) y sus acciones por una referencia, que siempre
 * apunta a las de su último dibujo. App.tsx se vuelve a dibujar solo cuando cambian los datos: así no hay un ciclo entre
 * las dos, y un toque nunca usa una acción vieja.
 *
 * - Un doble toque es una sola acción: después de tocar la del medio, la fila no acepta otro toque por un momento (la
 *   regla de la corrida, además, rechaza abrir dos mediciones).
 * - Con letra grande sigue en una fila: los textos largos bajan a dos renglones dentro de su botón, sin cortarse ni
 *   achicarse (PV-13).
 * - Con el teclado abierto no se dibuja, como la barra.
 * - «Registrar serie N» lleva arriba lo que falta para registrarla (AV2-30): el motivo queda junto al botón, no solo en
 *   la fila de la tabla, que puede estar fuera de la vista.
 * - DL-214 (críticas de la 0.33, E07): como un reproductor. Izquierda ⏸ «Pausar»; centro ▶ «Empezar serie N», ✓
 *   «Terminar serie N», ⏭ «Siguiente ejercicio» o ⚑ «Finalizar entrenamiento» cuando no queda nada; derecha ⏭
 *   «Siguiente». En pausa, solo ▶ «Reanudar». El descanso que corre va en una línea arriba, con su engranaje.
 */
import type { NombreDeIcono } from '@be/domain';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTecladoAbierto } from './barra-de-zonas';
import { crearAlmacenDeLaFila } from './almacen-de-la-fila';
import type { FilaDeAcciones } from './descanso-automatico';
import { BotonDeIcono, Icono } from './icono';
import { TEXTOS_DEL_DESCANSO } from './textos-del-descanso';
import { estilosPorTema } from './ui';
import { estadoParaElLector } from './para-el-lector';

export interface AccionesDeLaFila {
  izquierda(): void;
  /** Lo del centro, según su tipo: empezar, terminar o registrar la serie, reanudar, pasar al siguiente o finalizar. */
  medio(): void;
  siguiente(): void;
  /** DL-214: el engranaje de la línea del descanso. */
  ajustesDelDescanso(): void;
}

export interface FilaPublicada {
  readonly datos: FilaDeAcciones;
  readonly ocupado: boolean;
  readonly acciones: { readonly current: AccionesDeLaFila };
}

const almacen = crearAlmacenDeLaFila<FilaPublicada>();
const fijar = almacen.fijar;
const suscribir = almacen.suscribir;
const actual = almacen.actual;

/** La sesión publica su fila en cada dibujo y la retira al desmontarse. `null`: sin fila (otro día, sin corrida). */
export function usePublicarFilaFija(datos: FilaDeAcciones | null, ocupado: boolean, acciones: AccionesDeLaFila): void {
  const ref = useRef(acciones);
  ref.current = acciones;
  useEffect(() => {
    fijar(datos ? { datos, ocupado, acciones: ref } : null);
  });
  useEffect(() => () => fijar(null), []);
}

/** La fila publicada, para App.tsx. */
export function useFilaFija(): FilaPublicada | null {
  return useSyncExternalStore(suscribir, actual, actual);
}

/** Lo que tarda en volver a aceptar la acción del medio: un doble toque es una sola acción. */
const ESPERA_ENTRE_TOQUES_MS = 700;

/** La fila, dibujada por App.tsx sobre la navegación fija. Informa su alto para que el contenido lo deje libre. */
export function FilaFijaDeLaSesion({ fila, abajo, alMedir }: { fila: FilaPublicada; abajo: number; alMedir: (alto: number) => void }) {
  const tecladoAbierto = useTecladoAbierto();
  const ultimoToque = useRef(0);
  useEffect(() => {
    if (tecladoAbierto) alMedir(0);
  }, [tecladoAbierto, alMedir]);
  if (tecladoAbierto) return null;
  const { datos, ocupado, acciones } = fila;
  const medio = datos.medio;
  const medioHabilitado = medio !== null && !ocupado;
  // Un doble toque es una sola acción, en el centro y en «Siguiente» (los dos cambian lo que se ve debajo del dedo).
  const unaSolaVez = (accion: () => void) => () => {
    const ahora = Date.now();
    if (ahora - ultimoToque.current < ESPERA_ENTRE_TOQUES_MS) return;
    ultimoToque.current = ahora;
    accion();
  };
  const derecha = datos.derecha;
  return (
    <View style={[estilos.fila, { bottom: abajo }]} onLayout={(e) => alMedir(Math.ceil(e.nativeEvent.layout.height))}>
      {datos.nota ? (
        <Text style={estilos.nota} accessibilityLiveRegion="polite">
          {datos.nota}
        </Text>
      ) : null}
      {datos.pausa ? (
        <Text style={estilos.pausa} accessibilityLiveRegion="polite">
          {datos.pausa}
        </Text>
      ) : null}
      {datos.descanso ? <LineaDelDescanso descanso={datos.descanso} onAjustes={() => acciones.current.ajustesDelDescanso()} /> : null}
      <View style={estilos.botones} accessibilityLabel={TEXTOS_DEL_DESCANSO.accionesDeLaSesion}>
        {datos.izquierda ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={datos.izquierda.paraLeer}
            onPress={() => acciones.current.izquierda()}
            disabled={ocupado}
            style={({ pressed }) => [estilos.lateral, pressed && estilos.presionado]}
          >
            <Icono nombre="pausa" tamano={24} tono="acento" />
            <Text style={estilos.textoLateral}>{datos.izquierda.texto}</Text>
          </Pressable>
        ) : (
          <View style={estilos.lateral} />
        )}
        {medio ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={['paraLeer' in medio ? medio.paraLeer : medio.texto, datos.nota].filter(Boolean).join('. ')}
            {...estadoParaElLector({ disabled: !medioHabilitado })}
            onPress={unaSolaVez(() => acciones.current.medio())}
            disabled={!medioHabilitado}
            style={({ pressed }) => [estilos.medio, !medioHabilitado && estilos.deshabilitado, pressed && estilos.presionado]}
          >
            <Icono nombre={ICONO_DEL_MEDIO[medio.tipo]} tamano={24} tono="botonTexto" />
            <Text style={estilos.textoDelMedio}>{medio.texto}</Text>
          </Pressable>
        ) : (
          <View style={estilos.medioVacio} />
        )}
        {derecha ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={derecha.paraLeer}
            {...estadoParaElLector({ disabled: !derecha.habilitado || ocupado })}
            disabled={!derecha.habilitado || ocupado}
            onPress={unaSolaVez(() => acciones.current.siguiente())}
            style={({ pressed }) => [estilos.lateral, (!derecha.habilitado || ocupado) && estilos.deshabilitado, pressed && estilos.presionado]}
          >
            <Icono nombre="siguiente" tamano={24} tono="acento" />
            <Text style={estilos.textoLateral}>{derecha.texto}</Text>
          </Pressable>
        ) : (
          <View style={estilos.lateral} />
        )}
      </View>
    </View>
  );
}

/** DL-214 (E07): el ícono de cada acción del centro. ▶ empieza o reanuda, ✓ termina o registra, ⏭ pasa, ⚑ finaliza. */
const ICONO_DEL_MEDIO: Readonly<Record<NonNullable<FilaDeAcciones['medio']>['tipo'], NombreDeIcono>> = {
  'empezar-serie': 'empezar',
  'terminar-serie': 'tilde',
  'registrar-serie': 'tilde',
  reanudar: 'empezar',
  'siguiente-ejercicio': 'siguiente',
  finalizar: 'hito',
};

/**
 * DL-214 (E07): el descanso que corre, en una línea arriba de los botones: «Descanso · 0:42 de 1:30», una barra de 4 dp que
 * no se anima ni cambia de color al pasar el recomendado, y el engranaje de sus ajustes. Para TalkBack es un solo
 * elemento que cambia por minuto («Descanso tras la serie 2, 1 minuto de 1 minuto recomendado»); el conteo no se lee.
 */
function LineaDelDescanso({ descanso, onAjustes }: { descanso: NonNullable<FilaDeAcciones['descanso']>; onAjustes: () => void }) {
  const [ancho, setAncho] = useState(0);
  return (
    <View style={estilos.lineaDelDescanso}>
      <View style={estilos.textosDelDescanso} accessible accessibilityLabel={descanso.paraLeer}>
        <View style={estilos.renglonDelDescanso} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <Icono nombre="descanso" tamano={18} tono="acento" />
          <Text style={estilos.textoDelDescanso}>{descanso.texto}</Text>
        </View>
        {descanso.llenado !== null ? (
          <View style={estilos.pistaDelDescanso} onLayout={(e) => setAncho(e.nativeEvent.layout.width)} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            {/* El relleno va en dp, medido sobre la pista: sin porcentajes (T13) ni el atajo `flex`. */}
            <View style={[estilos.llenoDelDescanso, { width: Math.round(ancho * descanso.llenado) }]} />
          </View>
        ) : null}
      </View>
      <BotonDeIcono nombre="engranaje" etiqueta={TEXTOS_DEL_DESCANSO.ajustesDelDescanso} onPress={onAjustes} />
    </View>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  // Opaca y de lado a lado: nada se ve a través de ella.
  fila: { position: 'absolute', left: 0, right: 0, backgroundColor: COLOR.superficie, borderTopWidth: 1, borderTopColor: COLOR.borde },
  botones: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, paddingVertical: 6 },
  nota: { fontSize: 14, lineHeight: 19, fontWeight: '600', color: COLOR.error, paddingHorizontal: 16, paddingTop: 8 },
  pausa: { fontSize: 14, lineHeight: 19, fontWeight: '600', color: COLOR.tenue, paddingHorizontal: 16, paddingTop: 8 },
  // La línea del descanso: el texto y su barra a la izquierda, el engranaje (48 dp) a la derecha.
  lineaDelDescanso: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 16, paddingRight: 4, paddingTop: 4 },
  textosDelDescanso: { flex: 1, gap: 4 },
  renglonDelDescanso: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  textoDelDescanso: { fontSize: 15, fontWeight: '700', color: COLOR.texto, fontVariant: ['tabular-nums'] },
  pistaDelDescanso: { height: 4, borderRadius: 2, backgroundColor: COLOR.borde, overflow: 'hidden' },
  llenoDelDescanso: { height: 4, borderRadius: 2, backgroundColor: COLOR.acento },
  lateral: { width: 76, minHeight: 56, alignItems: 'center', justifyContent: 'center', borderRadius: 12, paddingVertical: 4, gap: 2 },
  textoLateral: { fontSize: 12, lineHeight: 15, fontWeight: '700', color: COLOR.acento, textAlign: 'center' },
  medio: { flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, paddingHorizontal: 10, backgroundColor: COLOR.botonFondo },
  medioVacio: { flex: 1 },
  textoDelMedio: { fontSize: 17, fontWeight: '800', color: COLOR.botonTexto, flexShrink: 1, textAlign: 'center' },
  deshabilitado: { opacity: 0.5 },
  presionado: { opacity: 0.7 },
}));
