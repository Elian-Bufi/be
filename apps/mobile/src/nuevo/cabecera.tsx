/**
 * La cabecera de la versión nueva. Hace lo mismo que la de siempre (`../cabecera.tsx`) y recibe lo mismo de App.tsx, para
 * que cualquier pantalla, nueva o de siempre, quede bien debajo de ella:
 * - **a la izquierda**, en las cinco raíces, la esfera de BE (el lector dice «BE» una vez); en un detalle, el botón de
 *   volver, que al lector le dice adónde vuelve («Volver a Inicio»);
 * - **al lado**, el título de la pantalla, alineado a la izquierda. Si la pantalla lo fijó (Inicio con su fecha, Nutrición),
 *   está siempre y es el encabezado; si tiene título grande en el contenido, aparece cuando el grande ya subió;
 * - **a la derecha**, lo que otra persona espera de vos (`pedido-en-la-cabecera.ts`), la ayuda de la pantalla si la tiene,
 *   y la campana de Novedades con un punto mientras haya algo sin leer (el número lo dice su nombre);
 * - **durante una sesión de entrenamiento**, a la derecha van el tiempo, que se toca para pausar, y «Terminar»;
 * - **debajo**, el aviso de prueba en las builds que lo muestran, y la línea de actualización.
 *
 * No tiene fondo propio: va sobre el fondo liso de la app, y con contenido detrás le aparece una línea fina abajo. Arriba
 * deja el lugar de la hora y la batería. Los textos crecen con la letra hasta 1,15 veces: la cabecera queda compacta y el
 * contenido de cada pantalla crece sin tope.
 *
 * **En una computadora** empieza al lado de los destinos, que ya tienen la esfera; el título de una raíz va grande y, al
 * lado, sus pestañas (`pestanas-en-la-cabecera.ts`).
 */
import { AVISOS_DE_PRUEBA } from '@be/domain';
import Constants from 'expo-constants';
import { useState } from 'react';
import { Animated, Image, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AVISOS_DE_PRUEBA_VISIBLES } from '../ambiente';
import { useApariencia } from '../apariencia';
import { registrarElBotonDeAyuda, useAyudaVigente } from '../ayuda-en-la-cabecera';
import { TEXTO_DE_LA_AYUDA } from '../cabecera';
import { LineaDeActualizacion } from '../estados';
import { useGuiaVigente } from '../guia-en-la-pantalla';
import { textoDeVolverA, type Ruta } from '../navegacion';
import { PALETAS_NUEVAS } from '../tema';
import { TEXTOS_DEL_DESCANSO } from '../textos-del-descanso';
import { useTituloDeLaCabecera, type TituloCompartido } from '../titulo-en-la-cabecera';
import { HojaDeAyuda } from './ayuda';
import { COMPU } from './compu';
import { Icono } from './icono';
import { medidasDelMarco } from './medidas-del-marco';
import { usePedidoVigente } from './pedido-en-la-cabecera';
import { DiaQueSeMira } from './dia-que-se-mira';
import { TiraDePestanas } from './pestanas';
import { usePestanasVigentes } from './pestanas-en-la-cabecera';
import { useMarcoDeLaSesion } from './sesion/marco-de-la-sesion';
import { ESPACIO, estilosPorTema, MARGEN, TOQUE } from './tema';
import { Texto, type ClaseDeTexto } from './texto';
import { useAireAlCostado, useConCostado, useEsCompu } from './usar-compu';

const ISOTIPO = require('../../assets/isotipo.png');

export function CabeceraNueva({
  volverA,
  conLogo,
  conSesion,
  actualizando,
  volver,
  sinLeer = null,
  abrirNovedades,
  titulo,
  cubierta,
}: {
  /** Adónde vuelve el botón de volver. `null`: la pantalla no lo lleva (una raíz). */
  readonly volverA: Ruta | null;
  readonly conLogo: boolean;
  readonly conSesion: boolean;
  readonly actualizando: boolean;
  readonly volver: () => void;
  /** Las novedades sin leer; `null` mientras no se sabe. */
  readonly sinLeer?: number | null;
  readonly abrirNovedades?: () => void;
  readonly titulo?: TituloCompartido;
  /** De 0 a 1: si hay contenido detrás. Lo mueve App.tsx al desplazar. */
  readonly cubierta?: Animated.Value;
}) {
  const { tema } = useApariencia();
  const ayuda = useAyudaVigente();
  const guia = useGuiaVigente();
  const pedido = usePedidoVigente();
  const sesion = useMarcoDeLaSesion();
  const mando = sesion?.datos.mando ?? null;
  const [ayudaAbierta, setAyudaAbierta] = useState(false);
  // En la web `Constants.statusBarHeight` es siempre 0: el lugar lo da el área segura (0 en el navegador; con la app
  // instalada en un iPhone, no).
  const insets = useSafeAreaInsets();
  const barraDelSistema = Platform.OS === 'web' ? insets.top : Constants.statusBarHeight;
  const compu = useEsCompu();
  const conCostado = useConCostado();
  const aire = useAireAlCostado();
  const pestanas = usePestanasVigentes();
  return (
    <View onLayout={(e) => medidasDelMarco.medirLaCabecera(e.nativeEvent.layout.height)} style={[{ paddingTop: barraDelSistema + 2 }, conCostado && estilos.alLadoDeLosDestinos]}>
      {/* En el iPhone, la app instalada recibe la hora y la batería siempre en blanco: en Claro, esa franja queda en Azul noche. */}
      {Platform.OS === 'web' && tema === 'claro' && barraDelSistema > 0 ? <View pointerEvents="none" style={[estilos.franja, { height: barraDelSistema, backgroundColor: PALETAS_NUEVAS['azul-noche'].fondo }]} /> : null}
      <View style={[estilos.fila, compu && [estilos.filaEnLaCompu, { paddingLeft: COMPU.margen + aire }]]}>
        {volverA ? (
          <Pressable accessibilityRole="button" accessibilityLabel={textoDeVolverA(volverA)} onPress={volver} hitSlop={4} style={({ pressed }) => [estilos.volver, pressed && estilos.apretado]}>
            <Icono nombre="izquierda" tamano={24} />
          </Pressable>
        ) : conLogo && conSesion && !conCostado ? (
          <View style={estilos.logo} accessible accessibilityLabel="BE">
            <Image source={ISOTIPO} style={estilos.isotipo} accessible={false} />
          </View>
        ) : null}
        <View style={[estilos.lugarDelTitulo, compu && pestanas && estilos.tituloConPestanas]}>{titulo ? <TituloDeLaPantalla titulo={titulo} clase={!compu ? 'seccion' : volverA ? 'pantalla' : 'frase'} /> : null}</View>
        {compu && pestanas ? (
          <View style={estilos.lugarDeLasPestanas}>
            <TiraDePestanas {...pestanas.pestanas} separadas alElegir={(v) => pestanas.elegir.current(v)} />
            {pestanas.pestanas.dia ? <DiaQueSeMira dia={pestanas.pestanas.dia} mover={(dias) => pestanas.mover?.current(dias)} /> : null}
          </View>
        ) : null}
        {sesion && mando ? (
          <View style={estilos.derecha}>
            {mando.tiempo !== null ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${mando.pausada ? TEXTOS_DEL_DESCANSO.reanudarLaSesion : TEXTOS_DEL_DESCANSO.pausarLaSesion}. ${mando.paraLeer}`}
                onPress={() => sesion.acciones.current.pausa()}
                style={({ pressed }) => [estilos.mando, mando.pausada && estilos.mandoEnPausa, pressed && estilos.apretado]}
              >
                <Icono nombre={mando.pausada ? 'empezar' : 'pausa'} tamano={18} />
                <Texto clase="botonChico" numberOfLines={1} maxFontSizeMultiplier={1.15}>
                  {mando.tiempo}
                </Texto>
              </Pressable>
            ) : null}
            {mando.conTerminar ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Terminar la sesión" onPress={() => sesion.acciones.current.terminar()} style={({ pressed }) => [estilos.mando, pressed && estilos.apretado]}>
                <Texto clase="botonChico" numberOfLines={1} maxFontSizeMultiplier={1.15}>
                  Terminar
                </Texto>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        {mando ? null : (
        <View style={estilos.derecha}>
          {conSesion && pedido ? (
            <Pressable accessibilityRole="button" accessibilityLabel={pedido.etiqueta ?? pedido.texto} onPress={pedido.alTocar} style={({ pressed }) => [estilos.pedido, pressed && estilos.apretado]}>
              <Texto clase="botonChico" color="senal" numberOfLines={1} maxFontSizeMultiplier={1.15}>
                {pedido.texto}
              </Texto>
            </Pressable>
          ) : null}
          {ayuda ? (
            <Pressable accessibilityRole="button" accessibilityLabel={TEXTO_DE_LA_AYUDA} accessibilityHint={ayuda.titulo} ref={registrarElBotonDeAyuda} onPress={() => setAyudaAbierta(true)} style={({ pressed }) => [estilos.redondo, pressed && estilos.apretado]}>
              <Icono nombre="pregunta" tamano={24} />
            </Pressable>
          ) : null}
          {conSesion && abrirNovedades ? (
            <Pressable accessibilityRole="button" accessibilityLabel={sinLeer ? `Novedades, ${sinLeer} sin leer` : 'Novedades'} onPress={abrirNovedades} style={({ pressed }) => [estilos.redondo, pressed && estilos.apretado]}>
              <Icono nombre="novedades" tamano={24} />
              {sinLeer ? <View style={estilos.punto} accessible={false} importantForAccessibility="no-hide-descendants" /> : null}
            </Pressable>
          ) : null}
        </View>
        )}
      </View>
      {AVISOS_DE_PRUEBA_VISIBLES ? (
        <Texto clase="nota" color="tenue" style={estilos.ambiente} numberOfLines={2} maxFontSizeMultiplier={1.15}>
          {AVISOS_DE_PRUEBA.franja}
        </Texto>
      ) : null}
      {cubierta ? <Animated.View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={[estilos.linea, { opacity: cubierta }]} /> : null}
      <LineaDeActualizacion activa={actualizando} />
      {ayuda ? <HojaDeAyuda titulo={ayuda.titulo} pasos={ayuda.pasos} detalle={ayuda.detalle} visible={ayudaAbierta} alCerrar={() => setAyudaAbierta(false)} verLaGuia={guia} /> : null}
    </View>
  );
}

/**
 * El título, de una línea. Fijo, es el encabezado de la pantalla y lo lee el lector. El que sube al desplazar no se recorre:
 * el título se lee una sola vez, el grande, que está en el contenido.
 */
function TituloDeLaPantalla({ titulo, clase }: { titulo: TituloCompartido; clase: ClaseDeTexto }) {
  const actual = useTituloDeLaCabecera(titulo.registro);
  if (!actual) return null;
  if (actual.fijo) {
    return (
      <Texto clase={clase} numberOfLines={1} ellipsizeMode="tail" maxFontSizeMultiplier={1.15} accessibilityRole="header">
        {actual.texto}
      </Texto>
    );
  }
  return (
    <Animated.View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ opacity: titulo.valor }}>
      <Texto clase={clase} numberOfLines={1} ellipsizeMode="tail" maxFontSizeMultiplier={1.15}>
        {actual.texto}
      </Texto>
    </Animated.View>
  );
}

const estilos = estilosPorTema((C) => ({
  franja: { position: 'absolute', top: 0, left: 0, right: 0 },
  fila: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingLeft: MARGEN, paddingRight: 12, gap: 8 },
  // En la computadora, el mismo aire que el contenido de abajo.
  alLadoDeLosDestinos: { marginLeft: COMPU.costado },
  filaEnLaCompu: { minHeight: 64, paddingRight: COMPU.margen },
  tituloConPestanas: { flexGrow: 0, flexBasis: 'auto' },
  lugarDeLasPestanas: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', columnGap: ESPACIO.grande, marginLeft: ESPACIO.grande },
  apretado: { opacity: 0.6 },
  // El botón de volver se corre 10 a la izquierda: la flecha queda alineada con el borde del contenido.
  volver: { width: TOQUE, height: TOQUE, marginLeft: -10, borderRadius: TOQUE / 2, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 32, height: TOQUE, alignItems: 'center', justifyContent: 'center' },
  isotipo: { width: 30, height: 30 },
  lugarDelTitulo: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, justifyContent: 'center' },
  derecha: { flexDirection: 'row', alignItems: 'center', flexShrink: 1, gap: 4 },
  redondo: { width: TOQUE, height: TOQUE, borderRadius: TOQUE / 2, alignItems: 'center', justifyContent: 'center' },
  // Lo que pide otra persona: borde ámbar, sin relleno. Se achica antes de empujar al título.
  pedido: { flexShrink: 1, minHeight: TOQUE, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: C.senalBorde, alignItems: 'center', justifyContent: 'center' },
  // Lo de la sesión: dos botones de 44 que entran al lado del título.
  mando: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, minHeight: TOQUE, paddingHorizontal: 13, borderRadius: 999, borderWidth: 1, borderColor: C.bordeBoton, backgroundColor: C.boton },
  mandoEnPausa: { borderColor: C.accion },
  // El punto de lo sin leer, arriba a la derecha de la campana, sin número.
  punto: { position: 'absolute', top: 9, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: C.senal },
  ambiente: { fontSize: 12, lineHeight: 16, textAlign: 'center', paddingHorizontal: 16, paddingBottom: 6 },
  linea: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 1, backgroundColor: C.suave },
}));
