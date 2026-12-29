/**
 * Los músculos de un ejercicio sobre el cuerpo, de frente y de espalda. Son las capas del set de Dirección que ya usan la app
 * y el website (`assets/zonas`, DL-081): el cuerpo y una máscara por zona. Los principales van en el color de Entrenamiento
 * y los que acompañan, en uno más apagado; el nombre de cada uno va escrito al lado, así el color no es la única señal.
 *
 * El cuerpo es el de la persona, el mismo que hace los ejercicios (`cuerpo/cual-cuerpo.ts`). Mientras se averigua, el lugar queda
 * vacío: mejor eso que uno que después cambia. Quien prefirió no decir su sexo y no eligió una figura lee los nombres, sin cuerpo.
 */
import { enumerarZonas, vistasDeZona, zonasEnTexto, zonasJuntas, type IdDeZonaMuscular, type Resultado, type VistaAnatomica } from '@be/domain';
import { Image, View } from 'react-native';
import { CUERPO, MASCARAS, PROPORCION_DEL_CUERPO } from '../../pantallas/miniaturas-de-la-sesion';
import type { ZonasDelEjercicio } from '../../zonas-de-la-sesion';
import { useCualCuerpo } from '../cuerpo/cual-cuerpo';
import { COLOR, estilosPorTema } from '../tema';
import { CUERPO_DE_MUJER, MASCARAS_DE_MUJER } from './figura-de-mujer';

export interface MusculosDelEjercicio {
  readonly principales: readonly IdDeZonaMuscular[];
  readonly acompanan: readonly IdDeZonaMuscular[];
  /** «Cuádriceps y Glúteos». */
  readonly texto: string;
  /** «Isquiotibiales», o `null`. */
  readonly textoDeLosQueAcompanan: string | null;
}

/** Los músculos de la ficha de un ejercicio, o `null` si no tiene principales cargados: no se inventan. */
export const musculosDe = (ficha: ZonasDelEjercicio | undefined): MusculosDelEjercicio | null => (ficha ? musculosDeVarios([ficha]) : null);

/** Los de varios ejercicios juntos: un músculo que en alguno es el principal, es principal. */
export function musculosDeVarios(fichas: readonly ZonasDelEjercicio[]): MusculosDelEjercicio | null {
  const zonas = zonasJuntas(fichas.map((f) => f.muscleZones));
  const principales = zonas.filter((z) => z.role === 'PRIMARY').map((z) => z.zoneId);
  if (principales.length === 0) return null;
  const nombres = zonasEnTexto(zonas);
  return {
    principales,
    acompanan: zonas.filter((z) => z.role === 'SECONDARY').map((z) => z.zoneId),
    texto: enumerarZonas(nombres.principales),
    textoDeLosQueAcompanan: nombres.secundarias.length > 0 ? enumerarZonas(nombres.secundarias) : null,
  };
}

const VISTAS: readonly VistaAnatomica[] = ['ANTERIOR', 'POSTERIOR'];

export function DosCuerpos({
  musculos,
  alto,
  separacion = 6,
  token,
  sesionPerdida,
}: {
  readonly musculos: MusculosDelEjercicio;
  readonly alto: number;
  readonly separacion?: number;
  readonly token: string;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
}) {
  const quien = useCualCuerpo(token, sesionPerdida);
  if (quien === 'ninguno') return null;
  const [cuerpo, mascaras] = quien === 'mujer' ? [CUERPO_DE_MUJER, MASCARAS_DE_MUJER] : [CUERPO, MASCARAS];
  const ancho = Math.round(alto * PROPORCION_DEL_CUERPO);
  // Cada capa lleva su tamaño: una imagen local toma como medida la de su archivo, y esa le gana a `top/left/right/bottom`.
  const capa = { position: 'absolute', left: 0, top: 0, width: ancho, height: alto } as const;
  const pintar = (vista: VistaAnatomica, zonas: readonly IdDeZonaMuscular[], color: string) =>
    zonas
      .filter((z) => vistasDeZona(z).includes(vista))
      .map((z) => {
        const mascara = mascaras[vista][z];
        return mascara ? <Image key={z} source={mascara} style={[capa, { tintColor: color }]} resizeMode="stretch" /> : null;
      });
  return (
    <View
      style={[estilos.dos, { gap: separacion }]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Músculos que trabaja: ${musculos.texto}.${musculos.textoDeLosQueAcompanan ? ` Acompañan: ${musculos.textoDeLosQueAcompanan}.` : ''}`}
    >
      {VISTAS.map((v) => (
        <View key={v} style={{ width: ancho, height: alto }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {quien === null ? null : (
            <>
              <Image source={cuerpo[v]} style={capa} resizeMode="stretch" />
              {pintar(v, musculos.acompanan, COLOR.entrenamiento4)}
              {pintar(v, musculos.principales, COLOR.entrenamiento2)}
            </>
          )}
        </View>
      ))}
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  dos: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
}));
