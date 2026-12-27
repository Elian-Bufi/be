/**
 * La lámina de Medidas, dibujada (dónde va cada cosa, en `lamina.ts`): el cuerpo en el medio, las cintas y los puntos donde
 * se toman, y cada medida al costado con su cambio y su línea del año, atada a su lugar por un hilo.
 *
 * - Se elige una medida tocando su tarjeta o su lugar en el cuerpo. La elegida lleva borde y su cinta se enciende; las demás
 *   se atenúan, pero se siguen leyendo.
 * - El cuerpo es el maniquí de BE: dice dónde se mide, no cómo es la persona. No cambia con las medidas.
 * - Un pliegue que se toma en la espalda va hueco y punteado: la figura está de frente.
 * - Con la letra grande, cada lugar lleva un número y los valores van en una lista, debajo.
 * - El lector de pantalla recorre las tarjetas (o la lista), cada una con su valor, su cambio y su fecha.
 */
import { ACHATAMIENTO_DEL_ANILLO, type MedidaDeLaToma, type SexoDeLaLamina } from '@be/domain';
import { useMemo, useState } from 'react';
import { Image, Pressable, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useApariencia } from '../../apariencia';
import { distanciaAlSitio, type FamiliaDeLaFigura } from '../../composicion-de-la-figura';
import { arcoDeLaElipse, trazoDeLaGuia } from '../../dibujo-de-la-figura';
import { valorConUnDecimal } from '../../formato';
import type { FilaDelMismoTiempo } from '../../medidas-en-el-mismo-tiempo';
import { CORRIMIENTOS_DEL_CONTORNO, IMAGEN } from '../../pantallas/figura-de-la-toma';
import { estadoParaElLector } from '../../para-el-lector';
import { Icono } from '../icono';
import { COLOR, estilosPorTema, partido, RADIO } from '../tema';
import { Texto } from '../texto';
import type { CambioDeLaMedida } from './comparar';
import { componerLaLamina, LAMINA, type LugarDeLaMedida, type TarjetaDeLaMedida } from './lamina';
import { LineaChica } from './linea-chica';

export interface MedidaDeLaLamina {
  readonly medida: MedidaDeLaToma;
  readonly cambio: CambioDeLaMedida;
  readonly fila: FilaDelMismoTiempo | null;
}

/** Hasta cuántos puntos de su dibujo responde un lugar del cuerpo. */
const ALCANCE_DEL_DEDO = 26;

export function Lamina({
  sexo,
  familia,
  medidas,
  tomas,
  indice,
  elegida,
  alElegir,
  tope,
}: {
  readonly sexo: SexoDeLaLamina;
  readonly familia: FamiliaDeLaFigura;
  readonly medidas: readonly MedidaDeLaLamina[];
  readonly tomas: readonly { readonly instante: number }[];
  /** El lugar de la toma que se mira, entre las del año. */
  readonly indice: number;
  readonly elegida: string | null;
  readonly alElegir: (metrica: string) => void;
  /** Lo más alto que puede ser el cuerpo, si el lugar es menos que el de siempre. */
  readonly tope?: number;
}) {
  const { fontScale } = useWindowDimensions();
  const { tema } = useApariencia();
  const [ancho, setAncho] = useState(0);
  const porClave = useMemo(() => new Map(medidas.map((m) => [m.medida.metrica, m])), [medidas]);
  const lamina = useMemo(
    () => componerLaLamina({ ancho, sexo, familia, medidas: medidas.map((m) => m.medida), escalaDeLetra: fontScale, tope }),
    [ancho, sexo, familia, medidas, fontScale, tope],
  );
  const tocarElCuerpo = (x: number, y: number) => {
    if (!lamina) return;
    let mejor: LugarDeLaMedida | null = null;
    for (const l of lamina.lugares) if (distanciaAlSitio(l, x, y) <= ALCANCE_DEL_DEDO && (mejor === null || distanciaAlSitio(l, x, y) < distanciaAlSitio(mejor, x, y))) mejor = l;
    if (mejor) alElegir(mejor.clave);
  };
  return (
    <View onLayout={(e) => setAncho(Math.round(e.nativeEvent.layout.width))} style={lamina ? null : estilos.sinMedir}>
      {lamina ? (
        <View style={{ height: lamina.alto }}>
          <Luz ancho={ancho} alto={lamina.alto} />
          <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={estilos.capa}>
            {/* En Claro el cuerpo es casi del color del fondo: lleva su contorno, como en la app de siempre. */}
            {tema === 'claro'
              ? CORRIMIENTOS_DEL_CONTORNO.map(([dx, dy]) => (
                  <Image key={`${dx},${dy}`} source={IMAGEN[sexo]} style={[estilos.cuerpo, lugarDeLaImagen(lamina.imagen, dx, dy), { tintColor: COLOR.antropometria3 }]} resizeMode="stretch" />
                ))
              : null}
            <Image source={IMAGEN[sexo]} style={[estilos.cuerpo, lugarDeLaImagen(lamina.imagen)]} resizeMode="stretch" />
          </View>
          <Svg width={ancho} height={lamina.alto} style={estilos.capa} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
            {lamina.hilos.map((h) => {
              const esta = h.clave === elegida;
              return (
                <Path
                  key={`hilo-${h.clave}`}
                  d={trazoDeLaGuia(h.desde, h.quiebre, h.hasta)}
                  fill="none"
                  stroke={esta ? COLOR.accion : COLOR.antropometria3}
                  strokeWidth={esta ? 1.6 : 1}
                  strokeDasharray={esta ? undefined : [3, 3]}
                  opacity={esta || elegida === null ? 1 : 0.55}
                />
              );
            })}
            {lamina.lugares.map((l) => (l.anillo ? <Cinta key={l.clave} lugar={l} elegida={l.clave === elegida} /> : <PuntoDelPliegue key={l.clave} lugar={l} elegida={l.clave === elegida} />))}
          </Svg>
          {/* El cuerpo se toca entero: elige el lugar más cercano al dedo. Las tarjetas dicen lo mismo, con palabras. */}
          <View
            style={[estilos.zonaDelCuerpo, { left: lamina.tarjetas[0]!.ancho, right: lamina.tarjetas[0]!.ancho }]}
            importantForAccessibility="no-hide-descendants"
            onStartShouldSetResponder={() => true}
            onResponderRelease={(e) => tocarElCuerpo(e.nativeEvent.locationX + lamina.tarjetas[0]!.ancho, e.nativeEvent.locationY)}
            onResponderTerminationRequest={() => true}
          />
          {lamina.tarjetas.map((t) => {
            const m = porClave.get(t.clave)!;
            return lamina.modo === 'TARJETAS' ? (
              <Tarjeta key={t.clave} tarjeta={t} m={m} tomas={tomas} indice={indice} conLinea={lamina.conLinea} elegida={t.clave === elegida} alTocar={() => alElegir(t.clave)} />
            ) : (
              <View key={t.clave} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={[estilos.numero, { left: t.x, top: t.y }, t.clave === elegida && estilos.numeroElegido]}>
                <Texto clase="datoChico" color={t.clave === elegida ? 'fondo' : 'tinta'} maxFontSizeMultiplier={1.2}>
                  {t.numero}
                </Texto>
              </View>
            );
          })}
        </View>
      ) : null}
      {lamina?.modo === 'NUMEROS' ? (
        <View style={estilos.lista}>
          {lamina.tarjetas.map((t) => (
            <RenglonDeLaLista key={t.clave} tarjeta={t} m={porClave.get(t.clave)!} elegida={t.clave === elegida} alTocar={() => alElegir(t.clave)} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const lugarDeLaImagen = (i: { readonly x: number; readonly y: number; readonly ancho: number; readonly alto: number }, dx = 0, dy = 0) => ({ left: i.x + dx, top: i.y + dy, width: i.ancho, height: i.alto });

/** Lo que lee el lector de una medida: el nombre, el valor con su unidad y el cambio con su fecha. */
const paraLeer = (m: MedidaDeLaLamina): string => `${m.medida.nombre}, ${valorConUnDecimal(m.medida.actual.punto.value)} ${m.medida.actual.punto.unit}. ${m.cambio.largo}`;

function Tarjeta({ tarjeta: t, m, tomas, indice, conLinea, elegida, alTocar }: { tarjeta: TarjetaDeLaMedida; m: MedidaDeLaLamina; tomas: readonly { readonly instante: number }[]; indice: number; conLinea: boolean; elegida: boolean; alTocar: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={paraLeer(m)}
      accessibilityHint="Muestra su año, abajo"
      {...estadoParaElLector({ selected: elegida }, 'button')}
      onPress={alTocar}
      style={({ pressed }) => [estilos.tarjeta, { left: t.x, top: t.y, width: t.ancho, height: t.alto }, elegida && estilos.tarjetaElegida, pressed && estilos.apretada]}
    >
      <Texto clase="notaFuerte" color={elegida ? 'tinta' : 'tenue'} numberOfLines={t.renglonesDelRotulo} style={estilos.nombre}>
        {t.rotulo}
      </Texto>
      <Texto clase="cifra" numberOfLines={1} style={estilos.valor}>
        {valorConUnDecimal(m.medida.actual.punto.value)}
        <Texto clase="nota" color="tenue">{` ${m.medida.actual.punto.unit}`}</Texto>
      </Texto>
      <Cambio cambio={m.cambio} />
      {conLinea && m.fila ? <LineaChica fila={m.fila} tomas={tomas} elegida={indice} ancho={t.ancho - 2 * LAMINA.relleno.horizontal - 2} alto={LAMINA.linea} /> : null}
    </Pressable>
  );
}

function Cambio({ cambio }: { cambio: CambioDeLaMedida }) {
  return (
    <View style={estilos.cambio}>
      {cambio.flecha ? <Icono nombre={cambio.flecha} tamano={13} color="antropometria2" /> : null}
      <Texto clase="datoChico" color="tenue" numberOfLines={1} style={estilos.textoDelCambio}>
        {cambio.otraFecha ? `${cambio.corto} · ${cambio.otraFecha}` : cambio.corto}
      </Texto>
    </View>
  );
}

function RenglonDeLaLista({ tarjeta: t, m, elegida, alTocar }: { tarjeta: TarjetaDeLaMedida; m: MedidaDeLaLamina; elegida: boolean; alTocar: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={paraLeer(m)}
      accessibilityHint="Muestra su año, abajo"
      {...estadoParaElLector({ selected: elegida }, 'button')}
      onPress={alTocar}
      style={({ pressed }) => [estilos.renglon, elegida && estilos.renglonElegido, pressed && estilos.apretada]}
    >
      <View style={[estilos.numero, estilos.numeroDeLaLista, elegida && estilos.numeroElegido]}>
        <Texto clase="datoChico" color={elegida ? 'fondo' : 'tinta'} maxFontSizeMultiplier={1.2}>
          {t.numero}
        </Texto>
      </View>
      <View style={estilos.delRenglon}>
        <Texto clase="nombre">{t.rotulo}</Texto>
        <Texto clase="nombre">
          {valorConUnDecimal(m.medida.actual.punto.value)}
          <Texto clase="nota" color="tenue">{` ${m.medida.actual.punto.unit}`}</Texto>
        </Texto>
        <Texto clase="nota" color="tenue">
          {m.cambio.largo}
        </Texto>
      </View>
    </Pressable>
  );
}

/** La cinta: la mitad de atrás, punteada, se ve a través del cuerpo; la de adelante, llena y con su luz. */
function Cinta({ lugar, elegida }: { lugar: LugarDeLaMedida; elegida: boolean }) {
  const e = { cx: lugar.cx, cy: lugar.cy, rx: lugar.anillo!.rx, ry: Math.max(2.5, lugar.anillo!.rx * ACHATAMIENTO_DEL_ANILLO) };
  const color = elegida ? COLOR.accion : COLOR.antropometria3;
  return (
    <G>
      <Path d={arcoDeLaElipse(e, 'TRASERO')} fill="none" stroke={color} strokeWidth={1} strokeDasharray={[2.6, 2.4]} opacity={0.7} />
      <Path d={arcoDeLaElipse(e, 'DELANTERO')} fill="none" stroke={color} strokeWidth={elegida ? 8 : 5} strokeLinecap="round" opacity={0.2} />
      <Path d={arcoDeLaElipse(e, 'DELANTERO')} fill="none" stroke={color} strokeWidth={elegida ? 2.6 : 1.9} strokeLinecap="round" />
    </G>
  );
}

function PuntoDelPliegue({ lugar: { cx, cy, posterior }, elegida }: { lugar: LugarDeLaMedida; elegida: boolean }) {
  const color = elegida ? COLOR.accion : COLOR.antropometria3;
  const r = LAMINA.radioDelPunto;
  return (
    <G>
      <Circle cx={cx} cy={cy} r={r + (elegida ? 5 : 3)} fill={color} opacity={0.2} />
      <Circle cx={cx} cy={cy} r={r} fill={posterior ? 'none' : COLOR.fondo} stroke={color} strokeWidth={1.8} strokeDasharray={posterior ? [2.4, 2.2] : undefined} />
      {posterior ? null : <Circle cx={cx} cy={cy} r={1.9} fill={color} />}
    </G>
  );
}

function Luz({ ancho, alto }: { ancho: number; alto: number }) {
  const [adentro, medio, afuera] = [partido(COLOR.luz), partido(COLOR.luzMedia), partido(COLOR.luzFin)];
  return (
    <Svg width={ancho} height={alto} style={estilos.capa} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
      <Defs>
        <RadialGradient id="luz-de-la-lamina" cx={ancho / 2} cy={alto * 0.45} rx={ancho * 0.42} ry={alto * 0.56} gradientUnits="userSpaceOnUse">
          <Stop offset={0} stopColor={adentro.color} stopOpacity={adentro.opacidad} />
          <Stop offset={0.5} stopColor={medio.color} stopOpacity={medio.opacidad} />
          <Stop offset={1} stopColor={afuera.color} stopOpacity={afuera.opacidad} />
        </RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={ancho} height={alto} fill="url(#luz-de-la-lamina)" />
    </Svg>
  );
}

const estilos = estilosPorTema((C) => ({
  sinMedir: { height: LAMINA.altoDelCuerpo },
  capa: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  cuerpo: { position: 'absolute' },
  zonaDelCuerpo: { position: 'absolute', top: 0, bottom: 0 },
  tarjeta: { position: 'absolute', borderRadius: RADIO.control, borderWidth: 1, borderColor: C.linea, backgroundColor: C.superficie, paddingHorizontal: LAMINA.relleno.horizontal, paddingVertical: LAMINA.relleno.vertical, overflow: 'hidden' },
  tarjetaElegida: { borderColor: C.accion, backgroundColor: C.superficieAlta },
  apretada: { opacity: 0.75 },
  nombre: { fontSize: LAMINA.letra.nombre, lineHeight: LAMINA.interlinea.nombre },
  valor: { fontSize: 20, lineHeight: LAMINA.interlinea.valor },
  cambio: { flexDirection: 'row', alignItems: 'center', gap: 2, height: LAMINA.interlinea.cambio },
  textoDelCambio: { flexShrink: 1 },
  numero: { position: 'absolute', width: LAMINA.numero, height: LAMINA.numero, borderRadius: LAMINA.numero / 2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.bordeControl, backgroundColor: C.superficie },
  numeroDeLaLista: { position: 'relative' },
  numeroElegido: { backgroundColor: C.accion, borderColor: C.accion },
  lista: { marginTop: 14 },
  renglon: { flexDirection: 'row', gap: 12, paddingVertical: 12, paddingHorizontal: 8, borderTopWidth: 1, borderTopColor: C.suave },
  renglonElegido: { backgroundColor: C.superficieAlta, borderRadius: RADIO.control },
  delRenglon: { flex: 1, gap: 2 },
}));
