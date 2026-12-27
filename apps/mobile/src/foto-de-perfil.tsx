/**
 * DL-219 (pedido de Dirección del 2026-12-03) · la foto de perfil en la APK.
 * - **El avatar** (`AvatarDePerfil`): la foto redonda si la persona tiene y quien mira la puede ver; si no, lo que la
 *   pantalla ya mostraba (el ícono de la persona o el del área del profesional). Va solo en Perfil (la tuya y la de tus
 *   profesionales): la cabecera no la lleva (decisión de Dirección del 2026-12-03, que mantiene DL-166).
 * - **Tu foto** (`TuFotoDePerfil`, en Perfil): «Cámara» o «Galería», con el recorte cuadrado del teléfono (el selector
 *   lo ofrece; si no, se toma el cuadrado del centro), achicada a 640 px en JPEG y subida por API-MED-01 y 02 con
 *   PROFILE_PHOTO: reemplaza la anterior. «Quitar» la suprime (API-FPF-03), después de confirmar.
 * - Nada de reconocimiento facial ni de análisis: el teléfono solo recorta y achica.
 */
import { LIMITES_DE_MEDIO } from '@be/domain';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AccessibilityInfo, Image, Modal, Pressable, Text, View } from 'react-native';
import { api, nuevaClaveDeIdempotencia } from './api';
import { crearFotosDePerfil, cuadradoDelCentro, type EstadoDeLaFoto } from './fotos-de-perfil';
import { Icono } from './icono';
import { preguntar } from './preguntas';
import { relojDelServidor } from './reloj-del-servidor';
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
  cambiarTuFoto: 'Tu foto. Cambiarla',
  abreLasOpciones: 'Abre Cámara, Galería y Quitar',
  cerrar: 'Cerrar',
} as const;

/** Las fotos de este proceso: una lectura para los avatares del mismo momento (`fotos-de-perfil.ts`). */
const fotos = crearFotosDePerfil({ pedir: (token, ids) => api.fotosDePerfil(token, ids), urlDe: (ruta) => api.urlDe(ruta), ahoraMs: () => relojDelServidor.ahora() });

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

/**
 * Crítica de Dirección a la 0.36 (2026-12-04): la tarjeta «Tu foto» ocupaba media pantalla de Perfil para algo que se
 * hace una o dos veces. La foto de la cabecera de Perfil es la que se toca para cambiarla: lleva una camarita en la
 * esquina y abre una hoja desde abajo con «Cámara», «Galería», «Quitar» (con foto) y quién la ve. Al guardarse o
 * quitarse, la hoja se cierra y el lector lo anuncia; si algo falla, queda abierta con el motivo.
 */
export function FotoDePerfilEditable({ token, identidad, nombre, tamano }: { token: string; identidad: string | undefined; nombre: string | null; tamano: number }) {
  const [abierta, setAbierta] = useState(false);
  // Mientras se elige, se guarda o se quita, la hoja no se cierra: si se cerrara, un fallo no se diría y al reabrirla se
  // podría subir otra foto a la vez (auditoría del 4/12). Al terminar bien, la cierra `alTerminar`.
  const [ocupada, setOcupada] = useState(false);
  const cerrar = () => {
    if (!ocupada) setAbierta(false);
  };
  const insignia = 26;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={TEXTOS_DE_LA_FOTO.cambiarTuFoto}
        accessibilityHint={TEXTOS_DE_LA_FOTO.abreLasOpciones}
        disabled={!identidad}
        onPress={() => setAbierta(true)}
        hitSlop={8}
        style={({ pressed }) => [{ width: tamano, height: tamano }, pressed && estilos.presionada]}
      >
        <AvatarDePerfil
          token={token}
          identidad={identidad}
          nombre={nombre ?? TEXTOS_DE_LA_FOTO.tuFoto}
          tamano={tamano}
          decorativo
          respaldo={
            <View style={[estilos.sinFoto, { width: tamano, height: tamano, borderRadius: tamano / 2 }]}>
              <Icono nombre="persona" tamano={24} tono="acento" />
            </View>
          }
        />
        <View style={[estilos.insignia, { width: insignia, height: insignia, borderRadius: insignia / 2 }]} importantForAccessibility="no-hide-descendants">
          <Icono nombre="camara" tamano={15} tono="acento" />
        </View>
      </Pressable>
      <Modal visible={abierta} transparent animationType="slide" onRequestClose={cerrar} statusBarTranslucent>
        <View style={estilos.fondo}>
          <Pressable style={estilos.capaQueCierra} onPress={cerrar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
          <View style={estilos.hoja} accessibilityViewIsModal>
            <View style={estilos.asa} />
            <TuFotoDePerfil token={token} identidad={identidad} nombre={nombre} alTerminar={() => {
                setOcupada(false);
                setAbierta(false);
              }}
              alCambiarOcupado={setOcupada}
            />
            <Boton texto={TEXTOS_DE_LA_FOTO.cerrar} tipo="secundario" onPress={cerrar} deshabilitado={ocupada} />
          </View>
        </View>
      </Modal>
    </>
  );
}

/** Lo que hace falta para dibujar «Tu foto» de otra manera: la versión nueva la pinta con sus piezas (`nuevo/cuenta/foto.tsx`). */
export interface FotoParaDibujar {
  readonly conFoto: boolean;
  readonly haciendo: Estado['tipo'];
  readonly aviso: { readonly tono: 'bien' | 'mal'; readonly texto: string } | null;
  readonly elegir: (origen: 'camara' | 'galeria') => void;
  /** Quita la foto sin preguntar: quien dibuja pregunta antes. */
  readonly quitar: () => void;
}

/** «Tu foto», en la hoja de la foto de Perfil: el avatar grande, «Cámara», «Galería» y, con foto, «Quitar». */
export function TuFotoDePerfil({
  token,
  identidad,
  nombre,
  alTerminar,
  alCambiarOcupado,
  dibujo,
}: {
  token: string;
  identidad: string | undefined;
  nombre: string | null;
  alTerminar?: () => void;
  alCambiarOcupado?: (ocupado: boolean) => void;
  dibujo?: (p: FotoParaDibujar) => ReactNode;
}) {
  const foto = useFotoDePerfil(token, identidad);
  const [estado, setEstado] = useState<Estado>({ tipo: 'quieto' });
  useEffect(() => {
    alCambiarOcupado?.(estado.tipo !== 'quieto');
  }, [estado.tipo, alCambiarOcupado]);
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
      alTerminar?.();
    } catch {
      avisar({ tono: 'mal', texto: TEXTOS_DE_LA_FOTO.noSeAbrio });
    } finally {
      if (montada.current) setEstado({ tipo: 'quieto' });
    }
  }

  async function preguntarQuitar() {
    const si = await preguntar<boolean>({
      titulo: TEXTOS_DE_LA_FOTO.confirmarQuitar,
      detalle: TEXTOS_DE_LA_FOTO.explicarQuitar,
      cancelar: { texto: TEXTOS_DE_LA_FOTO.noQuitar, valor: false },
      opciones: [{ texto: TEXTOS_DE_LA_FOTO.siQuitar, valor: true, tipo: 'peligro' }],
    });
    if (si) await quitar();
  }

  async function quitar() {
    if (!identidad) return;
    setEstado({ tipo: 'quitando' });
    const r = await api.quitarMiFotoDePerfil(token, nuevaClaveDeIdempotencia());
    if (montada.current) setEstado({ tipo: 'quieto' });
    if (!r.ok) return avisar({ tono: 'mal', texto: TEXTOS_DE_LA_FOTO.noSeQuito });
    fotos.olvidar(identidad);
    avisar({ tono: 'bien', texto: TEXTOS_DE_LA_FOTO.quitada });
    alTerminar?.();
  }

  if (dibujo) return <>{dibujo({ conFoto: foto.tipo === 'lista', haciendo: estado.tipo, aviso, elegir: (origen) => void elegir(origen), quitar: () => void quitar() })}</>;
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
            <Boton texto={TEXTOS_DE_LA_FOTO.quitar} tipo="peligroSecundario" onPress={() => void preguntarQuitar()} deshabilitado={ocupado} ocupado={estado.tipo === 'quitando'} />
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

const estilos = estilosPorTema((COLOR) => ({
  tarjeta: { gap: 12 },
  presionada: { opacity: 0.7 },
  insignia: { position: 'absolute', right: -2, bottom: -2, alignItems: 'center', justifyContent: 'center', backgroundColor: COLOR.superficieElevada, borderWidth: 1.5, borderColor: COLOR.borde },
  fondo: { flex: 1, justifyContent: 'flex-end', backgroundColor: COLOR.velo },
  capaQueCierra: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  hoja: { backgroundColor: COLOR.superficie, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 18, paddingTop: 10, paddingBottom: 24, gap: 8 },
  asa: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: COLOR.borde, marginBottom: 6 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  sinFoto: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: COLOR.acento, backgroundColor: COLOR.superficieElevada },
  lado: { flex: 1, gap: 4 },
  titulo: { fontSize: 18, fontWeight: '800', color: COLOR.texto },
  nota: { fontSize: 14, lineHeight: 20, color: COLOR.tenue },
  mal: { color: COLOR.error },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  accion: { flexGrow: 1, flexBasis: 100 },
}));
