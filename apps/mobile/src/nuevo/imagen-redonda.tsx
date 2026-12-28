/**
 * Una imagen privada de BE recortada en un círculo: el plato del centro del aro y los platos chicos que giran. La carga es
 * la de siempre (`../cargador-de-imagen.ts`, sin dibujo): se pide el acceso al medio, la ruta firmada vence sola, una
 * descarga fallida se reintenta una vez y una respuesta tardía no reaparece.
 *
 * - **Sin imagen o si no se pudo mostrar,** queda el círculo punteado con el ícono: no es un error que frene nada, y se
 *   puede registrar igual.
 * - **Mientras llega,** el círculo liso del color de la superficie, sin saltos de tamaño.
 * - Pide la medida que le alcanza a su tamaño (`varianteParaElMarco`): la miniatura en un plato chico.
 * - La foto de una receta es una **imagen de referencia**: no mide la porción ni demuestra lo que se comió. El lector de
 *   pantalla la nombra así (`rotulo`); con `rotulo` en `null`, la imagen solo acompaña y el lector no la recorre.
 */
import type { Resultado } from '@be/domain';
import { useEffect, useState } from 'react';
import { Image, PixelRatio, useWindowDimensions, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { api } from '../api';
import { crearAccesoAMedios, crearCargadorDeImagen, varianteParaElMarco, type EstadoDeLaImagen } from '../cargador-de-imagen';
import { relojDelServidor } from '../reloj-del-servidor';
import { Icono, type NombreDeIconoNuevo } from './icono';
import { COLOR, estilosPorTema, RADIO } from './tema';
import { Texto } from './texto';

/** Un solo acceso por proceso para las imágenes de la versión nueva: lo que ya se pidió no se vuelve a pedir. */
const acceso = crearAccesoAMedios({ acceder: (token, mediaId, variante) => api.accederAMedio(token, mediaId, variante), urlDe: (ruta) => api.urlDe(ruta), ahoraMs: () => relojDelServidor.ahora() });

/** La carga de una imagen privada, con la medida que le alcanza a su lado más largo. */
function useImagen(token: string, mediaId: string | null, sesionPerdida: (r: Resultado<unknown>) => boolean, lado: number) {
  const [estado, setEstado] = useState<EstadoDeLaImagen>(mediaId ? { tipo: 'cargando' } : { tipo: 'sin-imagen' });
  const [cargador] = useState(() => crearCargadorDeImagen(acceso, setEstado));
  const variante = varianteParaElMarco(lado, PixelRatio.get());
  useEffect(() => {
    cargador.mostrar(token, mediaId, true, sesionPerdida, variante);
    return () => cargador.soltar();
  }, [cargador, token, mediaId, sesionPerdida, variante]);
  return { estado, cargador };
}

/** Cuánto del círculo ocupa la foto mezclada con el escenario. */
const PARTE_DE_LA_FOTO = 0.86;

export function ImagenRedonda({
  token,
  mediaId,
  sesionPerdida,
  diametro,
  rotulo = null,
  icono = 'comida',
  punteado = true,
  mezclada = false,
}: {
  token: string;
  mediaId: string | null;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
  diametro: number;
  /** Lo que es la imagen, para el lector de pantalla. `null` si solo acompaña a un texto que ya lo dice. */
  rotulo?: string | null;
  /** El ícono de cuando no hay imagen. */
  icono?: NombreDeIconoNuevo;
  /** Si el círculo vacío lleva su borde punteado. En un plato del aro, el borde lo pone el aro. */
  punteado?: boolean;
  /** Mezclada con lo que tiene detrás: el fondo blanco de la foto toma la luz del escenario (`sesion/foto.tsx`). */
  mezclada?: boolean;
}) {
  const { estado, cargador } = useImagen(token, mediaId, sesionPerdida, diametro);

  const forma = { width: diametro, height: diametro, borderRadius: diametro / 2 };
  const paraElLector = rotulo === null ? ({ accessible: false, importantForAccessibility: 'no-hide-descendants', accessibilityElementsHidden: true } as const) : ({ accessible: true, accessibilityRole: 'image', accessibilityLabel: rotulo } as const);
  if (estado.tipo === 'lista' && mezclada) {
    // Entera y un poco más chica que el círculo: la persona llega a los bordes de la foto y se le cortaban la cabeza y los pies.
    const lado = Math.round(diametro * PARTE_DE_LA_FOTO);
    return (
      <View style={[estilos.imagen, estilos.mezclada, estilos.alCentro, forma]} {...paraElLector}>
        <Image source={{ uri: estado.url }} style={{ width: lado, height: lado }} resizeMode="contain" onError={() => cargador.alFallarLaDescarga()} />
      </View>
    );
  }
  if (estado.tipo === 'lista') {
    return <Image source={{ uri: estado.url }} style={[estilos.imagen, forma]} resizeMode="cover" onError={() => cargador.alFallarLaDescarga()} {...paraElLector} />;
  }
  if (estado.tipo === 'cargando') return <View style={[estilos.imagen, forma, mezclada && estilos.mezclada]} {...paraElLector} />;
  return (
    <View style={[estilos.vacio, forma]} {...paraElLector}>
      {punteado ? (
        <Svg width={diametro} height={diametro} style={estilos.borde} pointerEvents="none">
          <Circle cx={diametro / 2} cy={diametro / 2} r={diametro / 2 - 1} fill="none" stroke={COLOR.lineaFuerte} strokeWidth={1.6} strokeDasharray="2 6" strokeLinecap="round" />
        </Svg>
      ) : null}
      <Icono nombre={icono} tamano={Math.round(Math.min(44, Math.max(18, diametro * 0.34)))} color="tenue" />
    </View>
  );
}

/** Una foto propia, entera y a lo ancho. Si no se pudo mostrar, lo dice en su lugar: el registro sigue estando. */
export function FotoAncha({ token, mediaId, sesionPerdida, rotulo, alFallar }: { token: string; mediaId: string; sesionPerdida: (r: Resultado<unknown>) => boolean; rotulo: string; /** Qué se dice si no se pudo mostrar. */ alFallar: string }) {
  const { width } = useWindowDimensions();
  const { estado, cargador } = useImagen(token, mediaId, sesionPerdida, width);
  if (estado.tipo === 'lista') return <Image source={{ uri: estado.url }} style={estilos.ancha} resizeMode="cover" onError={() => cargador.alFallarLaDescarga()} accessible accessibilityRole="image" accessibilityLabel={rotulo} />;
  if (estado.tipo === 'cargando') return <View style={estilos.ancha} />;
  return (
    <View style={[estilos.ancha, estilos.anchaVacia]}>
      <Icono nombre="imagen" tamano={28} color="tenue" />
      <Texto clase="nota" color="tenue">
        {alFallar}
      </Texto>
    </View>
  );
}

/** Un círculo con un ícono, del mismo tamaño que una imagen redonda: para lo que nunca tiene foto (la sesión). */
export function IconoRedondo({ icono, diametro, color = 'tenue' }: { icono: NombreDeIconoNuevo; diametro: number; color?: 'tenue' | 'tinta' | 'entrenamiento1' | 'nutricion1' }) {
  return (
    <View style={[estilos.vacio, { width: diametro, height: diametro, borderRadius: diametro / 2 }]} accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Icono nombre={icono} tamano={Math.round(Math.min(72, Math.max(16, diametro * 0.44)))} color={color} />
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  ancha: { alignSelf: 'stretch', aspectRatio: 4 / 3, borderRadius: RADIO.tarjeta, backgroundColor: C.superficie },
  anchaVacia: { alignItems: 'center', justifyContent: 'center', gap: 8, padding: 16 },
  imagen: { backgroundColor: C.superficieAlta },
  // En un Android que no sabe mezclar, la foto se ve con su fondo blanco: igual que siempre.
  mezclada: { backgroundColor: 'transparent', mixBlendMode: 'multiply' },
  alCentro: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  vacio: { alignItems: 'center', justifyContent: 'center' },
  borde: { position: 'absolute', left: 0, top: 0 },
}));
