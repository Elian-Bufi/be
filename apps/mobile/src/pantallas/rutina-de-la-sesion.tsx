/**
 * «Ver rutina» (DL-214, crítica E09 de la 0.33: «quedó sosa»): una hoja desde abajo, hasta el 85 % del alto, con su lista
 * desplazable. Por ejercicio, bajo su bloque si la sesión tiene (DL-181):
 * - la imagen de 56 dp (o la mancuerna de la app), el número y el nombre; el activo con «Ahora» y un borde de acento a la
 *   izquierda; el ejecutado, si se sustituyó;
 * - el calentamiento en un renglón y las series efectivas con su plan (reps · peso · esfuerzo), con ✓ en las registradas y,
 *   si lo registrado difiere, «Registrada: …» debajo y tenue (`rutina-en-la-sesion.ts`);
 * - una barra de 6 dp con lo registrado y «2 de 4» a su derecha. Al completar: la barra llena, el tilde en círculo en lugar
 *   de «2 de 4» y la imagen con borde de acento y un halo leve, que aparece con un fundido de 300 ms si se completa con la
 *   hoja abierta (sin animación con movimiento reducido). Acento y no verde: el tilde dice «registrado», no «bien»;
 * - «Ver técnica ›».
 * La fila de otro ejercicio se toca entera para pasar a él («Pasar a Zancadas»); la del activo no. En pausa no se pasa,
 * y se dice por qué. Al pie, «Finalizar entrenamiento» (abre «Antes de finalizar») y «Volver a la sesión»; la X de arriba
 * también cierra.
 */
import { COPY_ENTRENAMIENTO_POR_SERIE, numero, type PrescripcionConObjetivos, type Resultado, type SesionConObjetivos } from '@be/domain';
import { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ejerciciosConSusBloques } from '../bloques-en-pantalla';
import { BotonDeIcono, Icono } from '../icono';
import { Flecha, IconoDeRegistrado } from '../iconos-de-nutricion';
import { ImagenDeMedio } from '../imagen-de-medio';
import { useMovimientoReducido } from '../movimiento-reducido';
import type { NotacionDelEsfuerzo } from '../esfuerzo-en-la-app';
import { cardioDeLaPrescripcion } from '../cronometro-del-cardio';
import { renglonesDelEjercicio, TEXTOS_DE_LA_RUTINA, type EjercicioEnLaRutina } from '../rutina-en-la-sesion';
import type { FilaDeLaTabla, ResumenDelEjercicio } from '../series-de-la-sesion';
import { Boton, COLOR, estilosPorTema, Insignia, Parrafo } from '../ui';
import { LineaDeLaSustitucion, RESPALDO_DE_EJERCICIO } from './sesion-enfocada';

type AlPerderLaSesion = (r: Resultado<unknown>) => boolean;

/** El lado de la imagen de cada ejercicio en la hoja, en dp. */
export const TAMANO_DE_LA_IMAGEN_EN_LA_RUTINA = 56;

export function RutinaDeLaSesion({
  visible,
  sesion,
  activo,
  resumen,
  filasDe,
  notacion,
  token,
  sesionPerdida,
  puedeCambiar,
  motivoParaNoCambiar,
  onVerTecnica,
  onPasarA,
  onFinalizar,
  onCerrar,
}: {
  visible: boolean;
  sesion: SesionConObjetivos;
  activo: string;
  resumen: readonly ResumenDelEjercicio[];
  /** Las filas de la tabla de cada ejercicio, las mismas de la sesión: lo registrado, lo del teléfono y las de más. */
  filasDe: (p: PrescripcionConObjetivos) => FilaDeLaTabla[];
  notacion: NotacionDelEsfuerzo;
  token: string;
  sesionPerdida: AlPerderLaSesion;
  puedeCambiar: boolean;
  motivoParaNoCambiar: string | null;
  onVerTecnica: (prescriptionId: string) => void;
  onPasarA: (prescriptionId: string) => void;
  onFinalizar: () => void;
  onCerrar: () => void;
}) {
  const t = TEXTOS_DE_LA_RUTINA;
  const { height } = useWindowDimensions();
  // Android es edge-to-edge: sin el inset de abajo, el pie de la hoja quedaba bajo la barra del sistema (capturas del 15/12).
  const { bottom: abajo } = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCerrar} statusBarTranslucent>
      <View style={estilos.fondo}>
        {/* Tocar fuera de la hoja la cierra, como en las apps; TalkBack la cierra con la X o con «Atrás». */}
        <Pressable style={estilos.capaQueCierra} onPress={onCerrar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
        <View style={[estilos.hoja, { maxHeight: Math.round(height * 0.85) }]} accessibilityViewIsModal>
          <View style={estilos.cabeza}>
            <Text style={estilos.titulo} accessibilityRole="header" numberOfLines={2}>
              {sesion.label}
            </Text>
            <BotonDeIcono nombre="cerrar" etiqueta={t.cerrar} onPress={onCerrar} />
          </View>
          <ScrollView contentContainerStyle={[estilos.lista, { paddingBottom: 24 + abajo }]}>
            {/* DL-181: bajo su bloque si la sesión tiene, con el número de siempre (su lugar en la sesión). */}
            {ejerciciosConSusBloques(sesion, (p, i) => (
              <EjercicioDeLaRutina
                key={p.prescriptionId}
                posicion={i + 1}
                prescripcion={p}
                activo={p.prescriptionId === activo}
                ejecutado={resumen.find((x) => x.prescriptionId === p.prescriptionId)?.ejecutado ?? null}
                renglones={renglonesDelEjercicio(filasDe(p), notacion, cardioDeLaPrescripcion(p)?.indicado ?? null)}
                token={token}
                sesionPerdida={sesionPerdida}
                puedeCambiar={puedeCambiar}
                onPasarA={() => onPasarA(p.prescriptionId)}
                onVerTecnica={() => onVerTecnica(p.prescriptionId)}
              />
            ))}
            {!puedeCambiar && motivoParaNoCambiar ? <Parrafo tenue>{motivoParaNoCambiar}</Parrafo> : null}
            <View style={estilos.pie}>
              <Boton texto={t.finalizar} tipo="secundario" onPress={onFinalizar} />
              <Boton texto={t.volverALaSesion} tipo="secundario" onPress={onCerrar} />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function EjercicioDeLaRutina({
  posicion,
  prescripcion: p,
  activo,
  ejecutado,
  renglones: r,
  token,
  sesionPerdida,
  puedeCambiar,
  onPasarA,
  onVerTecnica,
}: {
  posicion: number;
  prescripcion: PrescripcionConObjetivos;
  activo: boolean;
  ejecutado: string | null;
  renglones: EjercicioEnLaRutina;
  token: string;
  sesionPerdida: AlPerderLaSesion;
  puedeCambiar: boolean;
  onPasarA: () => void;
  onVerTecnica: () => void;
}) {
  const t = TEXTOS_DE_LA_RUTINA;
  const nombre = `${numero(posicion, 0)}. ${p.exerciseName}`;
  const completo = r.avance.completo;
  const reducido = useMovimientoReducido();
  // El halo del ejercicio completo: a la vista si ya lo estaba al abrir; con un fundido si se completa con la hoja abierta.
  const halo = useRef(new Animated.Value(completo ? 1 : 0)).current;
  useEffect(() => {
    if (reducido) halo.setValue(completo ? 1 : 0);
    else Animated.timing(halo, { toValue: completo ? 1 : 0, duration: 300, useNativeDriver: true }).start();
  }, [completo, reducido, halo]);
  // Lo que lee TalkBack de la fila entera: el nombre, si es el activo, cada renglón y la cuenta.
  const lectura = [
    nombre,
    activo ? t.ahora : null,
    ejecutado ? `Ejecutado: ${ejecutado}` : null,
    r.calentamiento ? (r.calentamiento.registrado ? t.calentamientoRegistrado : t.calentamientoSinRegistrar) : null,
    ...r.efectivas.map((s) => s.paraLeer),
    r.avance.planificadas > 0 ? t.avanceParaLeer(r.avance.registradas, r.avance.planificadas) : null,
  ].filter((x): x is string => x !== null);
  const sePuedePasar = !activo && puedeCambiar;
  const contenido = (
    <View style={estilos.filaDelEjercicio}>
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Animated.View style={[estilos.halo, { opacity: halo }]}>
          <View style={estilos.colorDelHalo} />
        </Animated.View>
        <View style={[estilos.marcoDeLaImagen, completo && estilos.marcoCompleto]}>
          <ImagenDeMedio
            token={token}
            mediaId={p.image?.mediaId ?? null}
            sesionPerdida={sesionPerdida}
            rotulo={p.image?.altText || p.exerciseName}
            tamano={TAMANO_DE_LA_IMAGEN_EN_LA_RUTINA}
            respaldo={RESPALDO_DE_EJERCICIO}
            respaldoCompacto
            rotuloVisible={false}
            ajuste="contener"
          />
        </View>
      </View>
      <View style={estilos.datos} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <View style={estilos.encabezado}>
          <Text style={estilos.nombre}>{nombre}</Text>
          {activo ? <Insignia texto={t.ahora} /> : null}
        </View>
        {ejecutado ? <LineaDeLaSustitucion ejecutado={ejecutado} /> : null}
        {r.calentamiento ? (
          <View style={estilos.renglon}>
            <Text style={[estilos.textoDelRenglon, estilos.estira]}>{t.calentamiento}</Text>
            {r.calentamiento.registrado ? <Icono nombre="tilde" tamano={18} tono="acento" /> : null}
          </View>
        ) : null}
        {r.efectivas.map((s) => (
          <View key={s.numero}>
            <View style={estilos.renglon}>
              <Text style={estilos.numeroDeLaSerie}>{numero(s.numero, 0)}</Text>
              <Text style={[estilos.textoDelRenglon, estilos.estira]}>{s.plan}</Text>
              {s.registrada ? <Icono nombre="tilde" tamano={18} tono="acento" /> : null}
            </View>
            {s.registradaDistinta ? <Text style={estilos.registradaDistinta}>{s.registradaDistinta}</Text> : null}
          </View>
        ))}
        {r.avance.planificadas > 0 ? <BarraDelEjercicio registradas={r.avance.registradas} planificadas={r.avance.planificadas} completo={completo} /> : null}
      </View>
    </View>
  );
  return (
    <View style={[estilos.ejercicio, activo && estilos.ejercicioActivo]}>
      {sePuedePasar ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${t.pasarA(p.exerciseName)}. ${lectura.join('. ')}`} onPress={onPasarA} style={({ pressed }) => [pressed && estilos.presionado]}>
          {contenido}
        </Pressable>
      ) : (
        <View accessible accessibilityLabel={lectura.join('. ')}>
          {contenido}
        </View>
      )}
      <Pressable accessibilityRole="button" accessibilityLabel={`${COPY_ENTRENAMIENTO_POR_SERIE.verTecnica}: ${p.exerciseName}`} onPress={onVerTecnica} style={({ pressed }) => [estilos.verTecnica, pressed && estilos.presionado]}>
        <Text style={estilos.textoDeEnlace}>{COPY_ENTRENAMIENTO_POR_SERIE.verTecnica}</Text>
        <Flecha color={COLOR.acento} hacia="derecha" tamano={18} />
      </Pressable>
    </View>
  );
}

/**
 * La barra del ejercicio: 6 dp, con el ancho medido (`onLayout`) y el relleno en dp, sin porcentajes (T13) ni el atajo
 * `flex` (la causa probable de E10). A su derecha, «2 de 4»; al completar, el tilde en círculo. La lee la fila entera.
 */
function BarraDelEjercicio({ registradas, planificadas, completo }: { registradas: number; planificadas: number; completo: boolean }) {
  const [ancho, setAncho] = useState(0);
  const llenado = planificadas === 0 ? 0 : Math.min(1, registradas / planificadas);
  return (
    <View style={estilos.barra}>
      <View style={estilos.pista} onLayout={(e) => setAncho(e.nativeEvent.layout.width)}>
        <View style={[estilos.relleno, { width: Math.round(ancho * llenado) }]} />
      </View>
      {completo ? <IconoDeRegistrado color={COLOR.botonTexto} fondo={COLOR.acento} tamano={20} /> : <Text style={estilos.cuenta}>{TEXTOS_DE_LA_RUTINA.avance(registradas, planificadas)}</Text>}
    </View>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  fondo: { flex: 1, justifyContent: 'flex-end', backgroundColor: COLOR.velo },
  capaQueCierra: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  hoja: { backgroundColor: COLOR.superficie, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 12 },
  cabeza: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 20, paddingRight: 8 },
  titulo: { flex: 1, fontSize: 19, fontWeight: '800', color: COLOR.texto },
  lista: { paddingHorizontal: 16, paddingBottom: 24, gap: 10 },
  ejercicio: { borderWidth: 1, borderColor: COLOR.borde, borderRadius: 14, padding: 12 },
  // El activo: un borde de acento a la izquierda, como el de antes.
  ejercicioActivo: { borderLeftWidth: 4, borderLeftColor: COLOR.acento },
  filaDelEjercicio: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  // El halo: una sombra de acento, leve, detrás de la imagen. No es verde: dice «registrado», no «bien».
  halo: { position: 'absolute', left: -4, top: -4, right: -4, bottom: -4 },
  colorDelHalo: { flex: 1, borderRadius: 14, backgroundColor: COLOR.acento, opacity: 0.18 },
  marcoDeLaImagen: { borderRadius: 10, borderWidth: 2, borderColor: 'transparent', overflow: 'hidden' },
  marcoCompleto: { borderColor: COLOR.acento },
  datos: { flex: 1, gap: 2 },
  encabezado: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 },
  nombre: { flexShrink: 1, fontSize: 16, fontWeight: '800', color: COLOR.texto },
  renglon: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 24 },
  numeroDeLaSerie: { width: 18, fontSize: 14, fontWeight: '800', color: COLOR.tenue, textAlign: 'right' },
  textoDelRenglon: { fontSize: 14, color: COLOR.texto, fontVariant: ['tabular-nums'] },
  estira: { flex: 1 },
  registradaDistinta: { fontSize: 13, color: COLOR.tenue, marginLeft: 26 },
  barra: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, minHeight: 22 },
  pista: { flex: 1, height: 6, borderRadius: 3, backgroundColor: COLOR.borde, overflow: 'hidden' },
  relleno: { height: 6, borderRadius: 3, backgroundColor: COLOR.acento },
  cuenta: { fontSize: 13, fontWeight: '700', color: COLOR.tenue, fontVariant: ['tabular-nums'] },
  verTecnica: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 48, alignSelf: 'flex-start' },
  textoDeEnlace: { fontSize: 16, fontWeight: '700', color: COLOR.acento },
  pie: { gap: 4, marginTop: 4 },
  presionado: { opacity: 0.75 },
}));
