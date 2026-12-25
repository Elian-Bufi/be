/**
 * Rediseño de Entrenamiento (maqueta aprobada por Dirección el 2026-12-03) · las piezas que muestran una sesión con
 * imágenes en lugar de texto:
 * - **La silueta de la sesión** (`SiluetaDeLaSesion`): el cuerpo de frente y de espalda, chiquitos y uno al lado del otro
 *   (respuesta de Dirección), con las zonas principales que trabaja pintadas con el acento, sin escala de intensidad. Son
 *   las capas del set de Dirección que usa el website (`assets/zonas`, DL-081): el cuerpo y una máscara por zona y vista,
 *   teñida con el color del tema. TalkBack la lee como una imagen con su texto («Zonas que trabaja: …»). Sin zonas, el
 *   ícono de siempre.
 * - **El carrusel** (`CarruselDeLaSesion`): una miniatura por ejercicio con «4×5» debajo (sin el nombre, respuesta de
 *   Dirección), de unos 82 dp de alto, que se desliza y deja asomar la siguiente.
 * - **La grilla de Inicio** (`GrillaDeLaSesion`): 3 columnas (2 si no entran), con el esquema y el nombre cortado con «…».
 * Cada miniatura se toca entera (al menos 48 dp) y abre la técnica del ejercicio; TalkBack lee el nombre y lo
 * planificado en palabras («Sentadilla: 4 series de 5 repeticiones»). Las imágenes y las zonas salen de la ficha visual de
 * cada ejercicio (`fichas-de-ejercicios.ts`).
 */
import { COPY_ENTRENAMIENTO_POR_SERIE, type FichaVisualDeEjercicio, type IdDeZonaMuscular, type PrescripcionConObjetivos, type Resultado, type SesionDeOcurrencia, type VistaAnatomica } from '@be/domain';
import { useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, Text, View, type ImageSourcePropType } from 'react-native';
import { partesParaMostrar } from '../bloques-en-la-sesion';
import { esquemaDeLaMiniatura } from '../esquema-de-la-sesion';
import type { EstadoDeLasFichas } from '../fichas-de-ejercicios';
import { IconoDeEjercicio } from '../iconos-de-entrenamiento';
import { ImagenDeMedio } from '../imagen-de-medio';
import { sesionDesdeLaOcurrencia } from '../series-de-la-sesion';
import { COLOR, estilosPorTema } from '../ui';
import type { ZonasDeLaSesion } from '../zonas-de-la-sesion';
import { RESPALDO_DE_EJERCICIO, TecnicaDelEjercicio } from './sesion-enfocada';

type AlPerderLaSesion = (r: Resultado<unknown>) => boolean;
type Ficha = FichaVisualDeEjercicio;

// ─── La silueta ─────────────────────────────────────────────────────────────────────────────────

/** El lienzo del set: 320 × 944, el mismo para el cuerpo y para cada máscara. */
export const PROPORCION_DEL_CUERPO = 320 / 944;

export const CUERPO: Readonly<Record<VistaAnatomica, ImageSourcePropType>> = {
  ANTERIOR: require('../../assets/zonas/be-body-m-front.webp') as ImageSourcePropType,
  POSTERIOR: require('../../assets/zonas/be-body-m-back.webp') as ImageSourcePropType,
};

/** Una máscara por zona y vista. La máscara cita la zona, nunca al revés (REG-06-138). */
export const MASCARAS: Readonly<Record<VistaAnatomica, Partial<Record<IdDeZonaMuscular, ImageSourcePropType>>>> = {
  ANTERIOR: {
    deltoides: require('../../assets/zonas/be-mask-m-front-deltoides.png') as ImageSourcePropType,
    pectoral: require('../../assets/zonas/be-mask-m-front-pectoral.png') as ImageSourcePropType,
    biceps: require('../../assets/zonas/be-mask-m-front-biceps.png') as ImageSourcePropType,
    antebrazo: require('../../assets/zonas/be-mask-m-front-antebrazo.png') as ImageSourcePropType,
    'recto-abdominal': require('../../assets/zonas/be-mask-m-front-recto-abdominal.png') as ImageSourcePropType,
    oblicuos: require('../../assets/zonas/be-mask-m-front-oblicuos.png') as ImageSourcePropType,
    cuadriceps: require('../../assets/zonas/be-mask-m-front-cuadriceps.png') as ImageSourcePropType,
    aductores: require('../../assets/zonas/be-mask-m-front-aductores.png') as ImageSourcePropType,
    tibial: require('../../assets/zonas/be-mask-m-front-tibial.png') as ImageSourcePropType,
  },
  POSTERIOR: {
    trapecio: require('../../assets/zonas/be-mask-m-back-trapecio.png') as ImageSourcePropType,
    deltoides: require('../../assets/zonas/be-mask-m-back-deltoides.png') as ImageSourcePropType,
    romboides: require('../../assets/zonas/be-mask-m-back-romboides.png') as ImageSourcePropType,
    dorsal: require('../../assets/zonas/be-mask-m-back-dorsal.png') as ImageSourcePropType,
    triceps: require('../../assets/zonas/be-mask-m-back-triceps.png') as ImageSourcePropType,
    antebrazo: require('../../assets/zonas/be-mask-m-back-antebrazo.png') as ImageSourcePropType,
    erectores: require('../../assets/zonas/be-mask-m-back-erectores.png') as ImageSourcePropType,
    gluteos: require('../../assets/zonas/be-mask-m-back-gluteos.png') as ImageSourcePropType,
    isquios: require('../../assets/zonas/be-mask-m-back-isquios.png') as ImageSourcePropType,
    gemelos: require('../../assets/zonas/be-mask-m-back-gemelos.png') as ImageSourcePropType,
  },
};

const VISTAS: readonly VistaAnatomica[] = ['ANTERIOR', 'POSTERIOR'];

/**
 * La silueta de la sesión en su caja. `alto` es el de cada cuerpo; la caja suma su margen. Mientras se leen las fichas,
 * la caja vacía (sin parpadear de la pesa a la silueta); sin zonas, la pesa.
 */
export function SiluetaDeLaSesion({ zonas, cargando, alto = 64 }: { zonas: ZonasDeLaSesion | null; cargando: boolean; alto?: number }) {
  const ancho = Math.round(alto * PROPORCION_DEL_CUERPO);
  const caja = { width: ancho * 2 + 3 + 12, height: alto + 10 };
  // Cada capa lleva su tamaño explícito: una imagen local de `require` toma como ancho y alto los del archivo
  // (320 × 944) y en Yoga esos ganan sobre `top/left/right/bottom`, así que sin esto la silueta se dibujaba enorme,
  // por detrás de las tarjetas (crítica a la 0.36 del 4/12). El recorte de la caja es la segunda red.
  const capa = [estilos.capa, { width: ancho, height: alto }];
  if (!zonas)
    return (
      <View style={[estilos.caja, caja]} accessible={false} importantForAccessibility="no-hide-descendants">
        {cargando ? null : <IconoDeEjercicio color={COLOR.acento} tamano={30} />}
      </View>
    );
  return (
    <View style={[estilos.caja, caja, estilos.dosVistas]} accessible accessibilityRole="image" accessibilityLabel={zonas.paraLeer}>
      {VISTAS.map((v) => (
        <View key={v} style={{ width: ancho, height: alto }} importantForAccessibility="no-hide-descendants">
          <Image source={CUERPO[v]} style={capa} resizeMode="stretch" />
          {zonas.porVista[v].map((z) => {
            const mascara = MASCARAS[v][z];
            return mascara ? <Image key={z} source={mascara} style={[...capa, { tintColor: COLOR.acento }]} resizeMode="stretch" /> : null;
          })}
        </View>
      ))}
    </View>
  );
}

// ─── Las miniaturas ─────────────────────────────────────────────────────────────────────────────

/** La prescripción armada desde «Hoy», con la imagen de su ficha, para «Ver técnica». */
function paraLaTecnica(sesion: SesionDeOcurrencia, prescriptionId: string, ficha: Ficha | undefined): PrescripcionConObjetivos | null {
  const p = sesionDesdeLaOcurrencia(sesion).prescriptions.find((x) => x.prescriptionId === prescriptionId);
  return p ? { ...p, image: ficha?.image ?? null } : null;
}

const fichasDe = (estado: EstadoDeLasFichas): ReadonlyMap<string, Ficha> | null => (estado.tipo === 'listas' ? estado.fichas : null);

function Miniatura({
  nombre,
  esquema,
  paraLeer,
  ficha,
  cargando,
  lado,
  conNombre,
  token,
  sesionPerdida,
  onTocar,
}: {
  nombre: string;
  esquema: string;
  paraLeer: string;
  ficha: Ficha | undefined;
  cargando: boolean;
  /** El lado de la imagen en dp; sin él, el ancho de la celda. */
  lado?: number;
  conNombre: boolean;
  token: string;
  sesionPerdida: AlPerderLaSesion;
  onTocar: () => void;
}) {
  const imagen: ReactNode = cargando ? (
    <View style={[estilos.marcoVacio, lado === undefined ? estilos.cuadrado : { width: lado, height: lado }]} />
  ) : (
    <ImagenDeMedio token={token} mediaId={ficha?.image?.mediaId ?? null} sesionPerdida={sesionPerdida} rotulo={ficha?.image?.altText || nombre} tamano={lado} proporcion={1} respaldo={RESPALDO_DE_EJERCICIO} respaldoCompacto rotuloVisible={false} ajuste="contener" />
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${nombre}: ${paraLeer}`}
      accessibilityHint={TEXTOS_DE_LAS_MINIATURAS.abreLaTecnica}
      onPress={onTocar}
      style={({ pressed }) => [lado === undefined ? estilos.celda : { width: lado }, pressed && estilos.presionada]}
    >
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={estilos.miniatura}>
        {imagen}
        <Text style={estilos.esquema}>{esquema}</Text>
        {conNombre ? (
          <Text style={estilos.nombre} numberOfLines={1} ellipsizeMode="tail">
            {nombre}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Lo común del carrusel y de la grilla: la lista, la ficha de cada uno y la técnica que se abre al tocar. */
function useMiniaturas(sesion: SesionDeOcurrencia, estado: EstadoDeLasFichas) {
  const [tecnica, setTecnica] = useState<string | null>(null);
  const fichas = fichasDe(estado);
  const elegida = tecnica ? paraLaTecnica(sesion, tecnica, fichas?.get(sesion.prescriptions.find((p) => p.prescriptionId === tecnica)?.exerciseId ?? '')) : null;
  // DL-181: en el orden de la lista con sus bloques (los encabezados quedan en el Plan, donde se lee cada ejercicio).
  const enOrden = partesParaMostrar(sesion).flatMap((parte) => (parte.tipo === 'suelto' ? [parte.ejercicio.prescripcion] : parte.ejercicios.map((e) => e.prescripcion)));
  const ejercicios = enOrden.map((p) => ({ p, esquema: esquemaDeLaMiniatura(p), ficha: fichas?.get(p.exerciseId) }));
  return { ejercicios, cargando: estado.tipo === 'cargando', elegida, abrir: setTecnica, cerrar: () => setTecnica(null) };
}

/** El carrusel de una sesión: una miniatura de 64 dp por ejercicio, con «4×5» debajo. */
export function CarruselDeLaSesion({ sesion, fichas, token, sesionPerdida }: { sesion: SesionDeOcurrencia; fichas: EstadoDeLasFichas; token: string; sesionPerdida: AlPerderLaSesion }) {
  const m = useMiniaturas(sesion, fichas);
  if (m.ejercicios.length === 0) return null;
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.carrusel} accessibilityLabel={TEXTOS_DE_LAS_MINIATURAS.carrusel(m.ejercicios.length)}>
        {m.ejercicios.map(({ p, esquema, ficha }) => (
          <Miniatura
            key={p.prescriptionId}
            nombre={p.exerciseName}
            esquema={esquema.texto}
            paraLeer={esquema.paraLeer}
            ficha={ficha}
            cargando={m.cargando}
            lado={LADO_DEL_CARRUSEL}
            conNombre={false}
            token={token}
            sesionPerdida={sesionPerdida}
            onTocar={() => m.abrir(p.prescriptionId)}
          />
        ))}
      </ScrollView>
      <TecnicaDelEjercicio visible={m.elegida !== null} prescripcion={m.elegida} token={token} sesionPerdida={sesionPerdida} onCerrar={m.cerrar} />
    </View>
  );
}

/** La grilla de Inicio: 3 columnas (2 en un ancho chico), con el esquema y el nombre cortado. */
export function GrillaDeLaSesion({ sesion, fichas, token, sesionPerdida }: { sesion: SesionDeOcurrencia; fichas: EstadoDeLasFichas; token: string; sesionPerdida: AlPerderLaSesion }) {
  const m = useMiniaturas(sesion, fichas);
  const [ancho, setAncho] = useState<number | null>(null);
  if (m.ejercicios.length === 0) return null;
  const columnas = ancho !== null && ancho < 260 ? 2 : 3;
  const celda = ancho === null ? null : Math.floor((ancho - ESPACIO_DE_LA_GRILLA * (columnas - 1)) / columnas);
  return (
    <View onLayout={(e) => setAncho(Math.round(e.nativeEvent.layout.width))} accessibilityLabel={TEXTOS_DE_LAS_MINIATURAS.grilla(m.ejercicios.length)}>
      {celda === null ? null : (
        <View style={estilos.grilla}>
          {m.ejercicios.map(({ p, esquema, ficha }) => (
            <View key={p.prescriptionId} style={{ width: celda }}>
              <Miniatura
                nombre={p.exerciseName}
                esquema={esquema.texto}
                paraLeer={esquema.paraLeer}
                ficha={ficha}
                cargando={m.cargando}
                lado={celda}
                conNombre
                token={token}
                sesionPerdida={sesionPerdida}
                onTocar={() => m.abrir(p.prescriptionId)}
              />
            </View>
          ))}
        </View>
      )}
      <TecnicaDelEjercicio visible={m.elegida !== null} prescripcion={m.elegida} token={token} sesionPerdida={sesionPerdida} onCerrar={m.cerrar} />
    </View>
  );
}

/** El lado de la miniatura del carrusel: con el esquema debajo, unos 82 dp (un botón y medio). */
const LADO_DEL_CARRUSEL = 64;
const ESPACIO_DE_LA_GRILLA = 10;

export const TEXTOS_DE_LAS_MINIATURAS = {
  carrusel: (n: number) => `Ejercicios de la sesión, ${n === 1 ? 'uno' : `${n}`}. Deslizá para ver más.`,
  grilla: (n: number) => `Ejercicios de la sesión, ${n === 1 ? 'uno' : `${n}`}`,
  abreLaTecnica: `Abre «${COPY_ENTRENAMIENTO_POR_SERIE.verTecnica}»`,
} as const;

const estilos = estilosPorTema((COLOR) => ({
  caja: { borderRadius: 14, backgroundColor: COLOR.iconoFondo, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  dosVistas: { flexDirection: 'row', gap: 3 },
  capa: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  carrusel: { gap: 10, paddingVertical: 2, paddingRight: 24 },
  grilla: { flexDirection: 'row', flexWrap: 'wrap', columnGap: ESPACIO_DE_LA_GRILLA, rowGap: 12 },
  celda: { flex: 1 },
  miniatura: { gap: 3, alignItems: 'center' },
  marcoVacio: { borderRadius: 12, borderWidth: 1, borderColor: COLOR.borde, backgroundColor: COLOR.superficieElevada },
  cuadrado: { alignSelf: 'stretch', aspectRatio: 1 },
  esquema: { fontSize: 13, lineHeight: 16, fontWeight: '700', color: COLOR.texto, fontVariant: ['tabular-nums'] },
  nombre: { alignSelf: 'stretch', fontSize: 12.5, lineHeight: 16, color: COLOR.tenue, textAlign: 'center' },
  presionada: { opacity: 0.6 },
}));
