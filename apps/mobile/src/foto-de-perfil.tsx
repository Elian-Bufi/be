/**
 * DL-219 (pedido de Dirección del 2026-12-03) · la foto de perfil en la APK.
 * - **El avatar** (`AvatarDePerfil`): la foto redonda si la persona tiene y quien mira la puede ver; si no, lo que la
 *   pantalla ya mostraba (el ícono de la persona o el del área del profesional). Va en Perfil (la tuya y la de tus
 *   profesionales) y en la cabecera, a la derecha, cuando tenés foto.
 * - **Tu foto** (`TuFotoDePerfil`, en Perfil): «Cámara» o «Galería», con el recorte cuadrado del teléfono (el selector
 *   lo ofrece; si no, se toma el cuadrado del centro), achicada a 640 px en JPEG y subida por API-MED-01 y 02 con
 *   PROFILE_PHOTO: reemplaza la anterior. «Quitar» la suprime (API-FPF-03), después de confirmar.
 * - Nada de reconocimiento facial ni de análisis: el teléfono solo recorta y achica.
 */
import { LIMITES_DE_MEDIO } from '@be/domain';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AccessibilityInfo, Alert, Image, Pressable, Text, View } from 'react-native';
import { api, nuevaClaveDeIdempotencia } from './api';
import { crearFotosDePerfil, cuadradoDelCentro, type EstadoDeLaFoto } from './fotos-de-perfil';
import { Icono } from './icono';
import { COLOR, estilosPorTema } from './tema';
import { Boton } from './ui';

export const TEXTOS_DE_LA_FOTO = {
  tuFoto: 'Tu foto',
  camara: 'Cámara',
  galeria: 'Galería',
  quitar: 'Quitar',
  quienLaVe: 'La ven vos y tus profesionales mientras el vínculo esté activo (no en pausa ni terminado). Nadie más.',
  guardando: 'Guardando tu foto…',
  guardada: 'Listo: ya está tu foto.',
  quitada: 'Quitamos tu foto.',
  noSeGuardo: 'No pudimos guardar tu foto. Probá de nuevo.',
  noSeQuito: 'No pudimos quitar tu foto. Probá de nuevo.',
  noSeAbrio: 'No se pudo abrir la foto. Probá de nuevo.',
  permisoDeCamara: 'Para sacar tu foto, BE necesita usar la cámara. Podés darle permiso en los ajustes del teléfono.',
  permisoDeGaleria: 'Para elegir tu foto, BE necesita ver tus fotos. Podés darle permiso en los ajustes del teléfono.',
  confirmarQuitar: '¿Quitamos tu foto?',
  explicarQuitar: 'Vuelve a verse el ícono en su lugar.',
  siQuitar: 'Sí, quitarla',
  noQuitar: 'No',
  fotoDe: (nombre: string) => `Foto de ${nombre}`,
} as const;

/** Las fotos de este proceso: una lectura para los avatares del mismo momento (`fotos-de-perfil.ts`). */
const fotos = crearFotosDePerfil({ pedir: (token, ids) => api.fotosDePerfil(token, ids), urlDe: (ruta) => api.urlDe(ruta), ahoraMs: () => Date.now() });

/** La foto de perfil de `identidad`, pedida al dibujarse. Sin identidad: sin foto. */
export function useFotoDePerfil(token: string | null, identidad: string | null | undefined): EstadoDeLaFoto {
  useSyncExternalStore(fotos.suscribir, fotos.version);
  useEffect(() => {
    if (token && identidad) fotos.pedir(token, identidad);
  });
  if (!token || !identidad) return { tipo: 'sin-foto' };
  return fotos.estado(token, identidad);
}

/**
 * El avatar: la foto redonda de `tamano` dp o, sin foto, `respaldo` (lo de siempre). Con foto, el lector dice «Foto de
 * <nombre>»; si el nombre ya está escrito al lado, `decorativo` la calla.
 */
export function AvatarDePerfil({ token, identidad, nombre, tamano, respaldo, decorativo = false }: { token: string | null; identidad: string | null | undefined; nombre: string; tamano: number; respaldo: ReactNode; decorativo?: boolean }) {
  const foto = useFotoDePerfil(token, identidad);
  if (foto.tipo !== 'lista') return <>{respaldo}</>;
  return (
    <Image
      source={{ uri: tamano > 64 ? foto.urlGrande : foto.url }}
      style={{ width: tamano, height: tamano, borderRadius: tamano / 2, backgroundColor: COLOR.superficieElevada }}
      accessible={!decorativo}
      accessibilityRole={decorativo ? undefined : 'image'}
      accessibilityLabel={decorativo ? undefined : TEXTOS_DE_LA_FOTO.fotoDe(nombre)}
      importantForAccessibility={decorativo ? 'no-hide-descendants' : 'auto'}
    />
  );
}

const SELECTOR: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  // El recorte cuadrado del teléfono, antes de volver a BE.
  allowsEditing: true,
  aspect: [1, 1],
  allowsMultipleSelection: false,
  quality: 0.9,
  exif: false,
};

/** El cuadrado de hasta 640 px, en JPEG: recortado al centro si el selector no lo recortó. */
async function cuadradoParaSubir(asset: ImagePicker.ImagePickerAsset): Promise<string> {
  const lado = LIMITES_DE_MEDIO.ladoDeLaFotoDePerfil;
  let contexto = ImageManipulator.manipulate(asset.uri);
  if (asset.width > 0 && asset.height > 0 && asset.width !== asset.height) contexto = contexto.crop(cuadradoDelCentro(asset.width, asset.height));
  const menor = asset.width > 0 && asset.height > 0 ? Math.min(asset.width, asset.height) : lado;
  if (menor > lado) contexto = contexto.resize({ width: lado, height: lado });
  try {
    const imagen = await contexto.renderAsync();
    try {
      return (await imagen.saveAsync({ compress: LIMITES_DE_MEDIO.calidadAlAchicarEnElCliente, format: SaveFormat.JPEG })).uri;
    } finally {
      imagen.release();
    }
  } finally {
    contexto.release();
  }
}

type Estado = { readonly tipo: 'quieto' } | { readonly tipo: 'eligiendo' } | { readonly tipo: 'guardando' } | { readonly tipo: 'quitando' };

/** «Tu foto», en Perfil: el avatar grande, «Cámara», «Galería» y, con foto, «Quitar». */
export function TuFotoDePerfil({ token, identidad, nombre }: { token: string; identidad: string | undefined; nombre: string | null }) {
  const foto = useFotoDePerfil(token, identidad);
  const [estado, setEstado] = useState<Estado>({ tipo: 'quieto' });
  const [aviso, setAviso] = useState<{ readonly tono: 'bien' | 'mal'; readonly texto: string } | null>(null);
  const montada = useRef(true);
  useEffect(
    () => () => {
      montada.current = false;
    },
    [],
  );
  const ocupado = estado.tipo !== 'quieto';
  const avisar = (a: { tono: 'bien' | 'mal'; texto: string }) => {
    if (!montada.current) return;
    setAviso(a);
    AccessibilityInfo.announceForAccessibility(a.texto);
  };

  async function elegir(origen: 'camara' | 'galeria') {
    if (!identidad || ocupado) return;
    setAviso(null);
    setEstado({ tipo: 'eligiendo' });
    try {
      const permiso = origen === 'camara' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permiso.granted) return avisar({ tono: 'mal', texto: origen === 'camara' ? TEXTOS_DE_LA_FOTO.permisoDeCamara : TEXTOS_DE_LA_FOTO.permisoDeGaleria });
      const r = origen === 'camara' ? await ImagePicker.launchCameraAsync(SELECTOR) : await ImagePicker.launchImageLibraryAsync(SELECTOR);
      const asset = r.canceled ? null : r.assets[0];
      if (!asset || !montada.current) return;
      setEstado({ tipo: 'guardando' });
      const uri = await cuadradoParaSubir(asset);
      const bytes = new Uint8Array(await (await fetch(uri)).arrayBuffer());
      const intencion = await api.crearIntencionDeSubida(token, { purpose: 'PROFILE_PHOTO', contentType: 'image/jpeg', byteSize: bytes.byteLength, provenance: 'PERSON_PROVIDED', authorship: null }, nuevaClaveDeIdempotencia());
      const subida = intencion.ok ? await api.subirMedio(intencion.datos.data.uploadPath, bytes, 'image/jpeg') : intencion;
      if (!subida.ok) return avisar({ tono: 'mal', texto: TEXTOS_DE_LA_FOTO.noSeGuardo });
      fotos.olvidar(identidad);
      avisar({ tono: 'bien', texto: TEXTOS_DE_LA_FOTO.guardada });
    } catch {
      avisar({ tono: 'mal', texto: TEXTOS_DE_LA_FOTO.noSeAbrio });
    } finally {
      if (montada.current) setEstado({ tipo: 'quieto' });
    }
  }

  function preguntarQuitar() {
    Alert.alert(TEXTOS_DE_LA_FOTO.confirmarQuitar, TEXTOS_DE_LA_FOTO.explicarQuitar, [
      { text: TEXTOS_DE_LA_FOTO.noQuitar, style: 'cancel' },
      { text: TEXTOS_DE_LA_FOTO.siQuitar, style: 'destructive', onPress: () => void quitar() },
    ]);
  }

  async function quitar() {
    if (!identidad) return;
    setEstado({ tipo: 'quitando' });
    const r = await api.quitarMiFotoDePerfil(token, nuevaClaveDeIdempotencia());
    if (montada.current) setEstado({ tipo: 'quieto' });
    if (!r.ok) return avisar({ tono: 'mal', texto: TEXTOS_DE_LA_FOTO.noSeQuito });
    fotos.olvidar(identidad);
    avisar({ tono: 'bien', texto: TEXTOS_DE_LA_FOTO.quitada });
  }

  return (
    <View style={estilos.tarjeta}>
      <View style={estilos.fila}>
        <AvatarDePerfil
          token={token}
          identidad={identidad}
          nombre={nombre ?? TEXTOS_DE_LA_FOTO.tuFoto}
          tamano={88}
          respaldo={
            <View style={estilos.sinFoto}>
              <Icono nombre="persona" tamano={24} tono="acento" />
            </View>
          }
        />
        <View style={estilos.lado}>
          <Text style={estilos.titulo} accessibilityRole="header">
            {TEXTOS_DE_LA_FOTO.tuFoto}
          </Text>
          <Text style={estilos.nota}>{TEXTOS_DE_LA_FOTO.quienLaVe}</Text>
        </View>
      </View>
      <View style={estilos.acciones}>
        <View style={estilos.accion}>
          <Boton texto={TEXTOS_DE_LA_FOTO.camara} icono="camara" tipo="secundario" onPress={() => void elegir('camara')} deshabilitado={ocupado || !identidad} ocupado={estado.tipo === 'guardando'} />
        </View>
        <View style={estilos.accion}>
          <Boton texto={TEXTOS_DE_LA_FOTO.galeria} icono="imagen" tipo="secundario" onPress={() => void elegir('galeria')} deshabilitado={ocupado || !identidad} />
        </View>
        {foto.tipo === 'lista' ? (
          <View style={estilos.accion}>
            <Boton texto={TEXTOS_DE_LA_FOTO.quitar} tipo="peligroSecundario" onPress={preguntarQuitar} deshabilitado={ocupado} ocupado={estado.tipo === 'quitando'} />
          </View>
        ) : null}
      </View>
      {estado.tipo === 'guardando' ? <Text style={estilos.nota}>{TEXTOS_DE_LA_FOTO.guardando}</Text> : null}
      {aviso ? (
        <Text style={[estilos.nota, aviso.tono === 'mal' ? estilos.mal : null]} accessibilityLiveRegion="polite">
          {aviso.texto}
        </Text>
      ) : null}
    </View>
  );
}

/** En la cabecera, a la derecha: tu foto, si tenés; lleva a Perfil. Sin foto, nada (el avatar vive en Perfil, DL-166). */
export function TuFotoEnLaCabecera({ token, identidad, abrirPerfil }: { token: string | null; identidad: string | null; abrirPerfil: () => void }) {
  const foto = useFotoDePerfil(token, identidad);
  if (foto.tipo !== 'lista') return null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Perfil" onPress={abrirPerfil} hitSlop={6} style={({ pressed }) => [estilos.enLaCabecera, pressed && estilos.presionado]}>
      <Image source={{ uri: foto.url }} style={estilos.fotoDeLaCabecera} accessible={false} importantForAccessibility="no-hide-descendants" />
    </Pressable>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  tarjeta: { borderRadius: 16, borderWidth: 1, borderColor: COLOR.borde, padding: 14, marginBottom: 12, gap: 12 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  sinFoto: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: COLOR.acento, backgroundColor: COLOR.superficieElevada },
  lado: { flex: 1, gap: 4 },
  titulo: { fontSize: 18, fontWeight: '800', color: COLOR.texto },
  nota: { fontSize: 14, lineHeight: 20, color: COLOR.tenue },
  mal: { color: COLOR.error },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  accion: { flexGrow: 1, flexBasis: 100 },
  enLaCabecera: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  fotoDeLaCabecera: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: COLOR.borde },
  presionado: { opacity: 0.7 },
}));
