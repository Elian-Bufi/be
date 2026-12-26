/**
 * APK · DL-235 (ratificada por Dirección el 2026-12-10; RF-INF-09) · «Fotos de chequeo», desde «Mi evolución»: los chequeos de la persona por fecha
 * (frente, perfil y espalda), con «Nuevo chequeo» y con borrar. La lógica pura está en `fotos-de-chequeo-en-el-telefono.ts`.
 *
 * - **La captura:** pose por pose, con la guía de la pose a la vista, la cámara del teléfono o una foto de la galería. La
 *   cámara del teléfono (la de `expo-image-picker`, que la app ya usa) no muestra la guía encima: por eso la guía se ve
 *   antes y, después, encima de la foto, para revisar que la persona quedó dentro. Para sacársela sola, se sugiere el
 *   temporizador de la cámara del teléfono (decisión del 7/12: la guía dentro del visor, con `expo-camera`, después de la
 *   entrega). La foto se achica en el teléfono (1600 px) y se sube por API-MED-01 y 02 con CHECK_IN_PHOTO; el chequeo se
 *   guarda con API-FCH-02.
 * - **La guía (pedido de Elián del 21/12):** la figura de Antropometría, de mujer o de hombre según el sexo del perfil,
 *   donde hay una figura para la pose (`guiaDeLaPose`); si no, el contorno punteado. Sola antes de sacar; encima de la
 *   foto de la cámara, semitransparente; chica y arriba con una foto de la galería. Se oculta con un botón.
 * - **Privadas:** las ve ella; un profesional, solo si se las comparte, con su permiso propio. DL-246: se comparten desde
 *   acá mismo, con un botón «Compartir con …» por profesional (y en «Quién ve qué», como todo lo demás).
 * - **Borrar es de verdad:** un chequeo entero o una foto (API-FCH-03 y 04), después de confirmar; se borra el archivo.
 * - **Accesibilidad:** botones de 48 dp o más, cada foto con su pose y su fecha para TalkBack, la cuenta regresiva
 *   anunciada, y los colores del tema (Claro y Azul noche).
 * Nada de reconocimiento ni de análisis de la imagen: el teléfono solo la achica, y ninguna foto va a una IA.
 */
import { COPY, COPY_FOTOS_DE_CHEQUEO, LIMITES_DE_FOTOS_DE_CHEQUEO, NOMBRE_DE_LA_POSE, POSES_DE_CHEQUEO, type ChequeoPropio, type MisFotosDeChequeoResponse, type PoseDeChequeo, type Resultado } from '@be/domain';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { AccessibilityInfo, Image, Modal, Pressable, Text, View, type ImageSourcePropType } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { fotoParaSubir, type Achicador } from '../achicar-la-foto';
import { api, nuevaClaveDeIdempotencia } from '../api';
import { AVISO_DE_FOTO_INVALIDA, fotoDesdeElSelector, leerLaFoto } from '../borrador-de-comida-diferente';
import { CompartirLasFotosDeChequeo } from '../compartir';
import { DialogoDeConfirmacion } from '../dialogo';
import { Cargando, ErrorConReintento } from '../estados';
import { dia } from '../formato';
import {
  CLAVE_DE_LAS_FOTOS,
  OPACIDAD_DE_LA_GUIA,
  SILUETA_DE_LA_POSE,
  chequeoEnInicio,
  claveDelChequeoPospuesto,
  cuantasFotos,
  diaAnterior,
  diaPosterior,
  etiquetaDeLaFoto,
  guiaDeLaPose,
  modoDeLaGuia,
  pasoDeLaPose,
  pedidoDelChequeo,
  poseSiguiente,
  pospuestoDesdeHoy,
  quienesLasVen,
  sePuedeGuardar,
  sexoDeLaGuia,
  tamanoDeLaFigura,
  type FiguraDeLaGuia,
  type FotoDeLaCaptura,
  type FotosDeLaCaptura,
  type GuiaDeLaPose,
  type ModoDeLaGuia,
} from '../fotos-de-chequeo-en-el-telefono';
import { falloDe, useClaveDeIntento } from '../intento';
import { useLecturaRecordada } from '../lecturas';
import { useSesionPerdida, type Ir, type Salida } from '../navegacion';
import { Aviso, Boton, COLOR, estilosPorTema, Parrafo, Tarjeta, TituloSoloEnLaCabecera } from '../ui';

const C = COPY_FOTOS_DE_CHEQUEO;

const SELECTOR: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: false, allowsMultipleSelection: false, quality: 0.85, exif: false };

/** El achique del teléfono (como la foto de una comida): el lado mayor a 1600 px, en JPEG. Suelta lo nativo al terminar. */
const achicarEnElTelefono: Achicador = async (uri, medidas, calidad) => {
  const contexto = ImageManipulator.manipulate(uri).resize(medidas.ancho >= medidas.alto ? { width: medidas.ancho } : { height: medidas.alto });
  try {
    const imagen = await contexto.renderAsync();
    try {
      return await imagen.saveAsync({ compress: calidad, format: SaveFormat.JPEG });
    } finally {
      imagen.release();
    }
  } finally {
    contexto.release();
  }
};

/** «4/12/2026», de una fecha civil. */
const diaDe = (fecha: string): string => dia(`${fecha}T12:00:00Z`);

export function PantallaDeFotosDeChequeo({ token, salir, ir }: { token: string; salir: (m: Salida) => void; ir: Ir; /** Lo usa la versión nueva. */ subir?: () => void }) {
  const sesionPerdida = useSesionPerdida(salir);
  const pedir = useCallback(() => api.misFotosDeChequeo(token), [token]);
  const { r, cargar } = useLecturaRecordada(token, CLAVE_DE_LAS_FOTOS, pedir, sesionPerdida);
  // Pedido del 21/12: la guía es la figura de Antropometría según el sexo del perfil (la misma lectura que Mis datos y Mi
  // evolución). Mientras se lee, ninguna guía (un lugar del mismo tamaño, sin el salto del contorno a la figura); si no se pudo leer, el contorno simple.
  const pedirElPerfil = useCallback(() => api.consultarPerfilPropio(token), [token]);
  const perfil = useLecturaRecordada(token, 'perfil-propio', pedirElPerfil, sesionPerdida);
  const sexo = sexoDeLaGuia(perfil.r?.ok ? perfil.r.datos.data.sex : null);
  const [nuevo, setNuevo] = useState(false);
  const [aviso, setAviso] = useState<{ readonly n: number; readonly texto: string; readonly tipo: 'exito' | 'error' } | null>(null);
  const avisar = (texto: string, tipo: 'exito' | 'error' = 'exito') => setAviso((a) => ({ n: (a?.n ?? 0) + 1, texto, tipo }));

  if (r === null) return <Cargando />;
  // Sin el A3, las fotos no se muestran (08:406); con la función apagada en la API, la pantalla no tiene nada.
  if (!r.ok && r.tipo === 'API' && (r.codigo === 'ACTION_FORBIDDEN' || r.codigo === 'RESOURCE_NOT_FOUND')) {
    const sinA3 = r.codigo === 'ACTION_FORBIDDEN';
    return (
      <View>
        <TituloSoloEnLaCabecera>{C.titulo}</TituloSoloEnLaCabecera>
        <Aviso tipo="info" titulo={sinA3 ? C.necesitaA3 : C.noDisponible}>
          {sinA3 ? <Boton texto="Ir a Privacidad" tipo="secundario" onPress={() => ir({ nombre: 'privacidad' })} /> : null}
        </Aviso>
      </View>
    );
  }
  if (!r.ok) return <ErrorConReintento sinConexion={r.tipo === 'RED'} onReintentar={cargar} />;
  const datos = r.datos.data;
  if (nuevo) {
    return (
      <NuevoChequeo
        token={token}
        hoy={datos.today}
        sexo={sexo}
        perfilCargando={perfil.r === null}
        sesionPerdida={sesionPerdida}
        alTerminar={(guardado) => {
          setNuevo(false);
          if (guardado) {
            avisar(C.guardado);
            cargar();
          }
        }}
      />
    );
  }
  return (
    <View style={estilos.pantalla}>
      <TituloSoloEnLaCabecera>{C.titulo}</TituloSoloEnLaCabecera>
      {aviso ? <Aviso key={aviso.n} tipo={aviso.tipo} titulo={aviso.texto} /> : null}
      <Parrafo tenue>{C.privadas}</Parrafo>
      <Boton texto={C.nuevoChequeo} icono="camara" onPress={() => setNuevo(true)} />
      {/* DL-246 (crítica del 14/12): compartirlas sale de acá, con un botón por profesional y el diálogo por capas; antes era
          un enlace a «Quién ve qué», con el interruptor al fondo. */}
      <Tarjeta>
        <CompartirLasFotosDeChequeo token={token} sesionPerdida={sesionPerdida} alCambiar={cargar} sinPropuesta={quienesLasVen(datos.sharedWith)} />
      </Tarjeta>
      {datos.checkIns.length === 0 ? <Parrafo tenue>{C.sinChequeos}</Parrafo> : null}
      {datos.checkIns.map((c) => (
        <TarjetaDeChequeo key={c.checkInId} token={token} chequeo={c} sesionPerdida={sesionPerdida} alBorrar={() => {
            avisar(C.borrado);
            cargar();
          }}
          alFallar={(texto) => avisar(texto, 'error')}
        />
      ))}
    </View>
  );
}

/** Un chequeo: su fecha, sus fotos (tocar una la abre grande, con «Borrar esta foto») y «Borrar el chequeo». */
function TarjetaDeChequeo({ token, chequeo, sesionPerdida, alBorrar, alFallar }: { token: string; chequeo: ChequeoPropio; sesionPerdida: (r: Resultado<unknown>) => boolean; alBorrar: () => void; alFallar: (texto: string) => void }) {
  const [abierta, setAbierta] = useState<ChequeoPropio['photos'][number] | null>(null);
  const [borrar, setBorrar] = useState<'chequeo' | 'foto' | null>(null);
  const intento = useClaveDeIntento();
  const [enviando, setEnviando] = useState(false);
  const [fallo, setFallo] = useState<ReturnType<typeof falloDe> | null>(null);
  const fecha = diaDe(chequeo.takenOn);

  async function confirmar() {
    if (enviando || !borrar) return;
    setEnviando(true);
    setFallo(null);
    const r = borrar === 'chequeo' ? await api.borrarChequeo(token, chequeo.checkInId, intento.actual()) : abierta ? await api.borrarFotoDeChequeo(token, chequeo.checkInId, abierta.photoId, intento.actual()) : null;
    setEnviando(false);
    if (!r) return;
    intento.registrar(r);
    if (sesionPerdida(r)) return;
    if (!r.ok) {
      setFallo(falloDe(r));
      return alFallar(C.noSeBorro);
    }
    setBorrar(null);
    setAbierta(null);
    AccessibilityInfo.announceForAccessibility(C.borrado);
    alBorrar();
  }

  return (
    <Tarjeta>
      <Text style={estilos.subtitulo} accessibilityRole="header">
        {C.chequeoDel(fecha)}
      </Text>
      <Text style={estilos.tenue}>{C.fotosDelChequeo(chequeo.photos.length)}</Text>
      <View style={estilos.fila}>
        {chequeo.photos.map((f) => (
          <Pressable key={f.photoId} accessibilityRole="imagebutton" accessibilityLabel={etiquetaDeLaFoto(f.pose, fecha)} accessibilityHint="Abre la foto grande" onPress={() => setAbierta(f)} style={({ pressed }) => [estilos.miniatura, pressed && estilos.presionada]}>
            <Image source={{ uri: api.urlDe(f.thumbnail) }} style={estilos.imagenDeLaMiniatura} resizeMode="cover" accessibilityIgnoresInvertColors />
            <Text style={estilos.pose}>{NOMBRE_DE_LA_POSE[f.pose]}</Text>
          </Pressable>
        ))}
      </View>
      <Boton texto={C.borrarChequeo} tipo="peligroSecundario" onPress={() => setBorrar('chequeo')} />
      <Modal visible={abierta !== null} transparent animationType="fade" onRequestClose={() => setAbierta(null)} statusBarTranslucent>
        <View style={estilos.velo}>
          <View style={estilos.hoja} accessibilityViewIsModal>
            {abierta ? (
              <>
                <Text style={estilos.subtitulo} accessibilityRole="header">
                  {etiquetaDeLaFoto(abierta.pose, fecha)}
                </Text>
                <Image source={{ uri: api.urlDe(abierta.image) }} style={estilos.grande} resizeMode="contain" accessible accessibilityLabel={etiquetaDeLaFoto(abierta.pose, fecha)} />
                <Boton texto={C.borrarFoto} tipo="peligroSecundario" onPress={() => setBorrar('foto')} />
              </>
            ) : null}
            <Boton texto="Cerrar" tipo="secundario" onPress={() => setAbierta(null)} />
          </View>
        </View>
      </Modal>
      <DialogoDeConfirmacion
        visible={borrar !== null}
        titulo={borrar === 'foto' ? C.confirmarBorrarFoto : C.confirmarBorrarChequeo}
        textoConfirmar={C.siBorrar}
        textoEnviando="Borrando…"
        peligro
        enviando={enviando}
        fallo={fallo}
        onVolver={() => {
          setBorrar(null);
          setFallo(null);
          intento.descartar();
        }}
        onConfirmar={() => void confirmar()}
        onActualizar={() => {
          setBorrar(null);
          alBorrar();
        }}
      >
        <Parrafo>{C.explicarBorrar}</Parrafo>
      </DialogoDeConfirmacion>
    </Tarjeta>
  );
}

/** Las figuras de Antropometría que sirven de guía (`guiaDeLaPose` dice cuál va en cada pose). */
export const IMAGEN_DE_LA_GUIA: Readonly<Record<FiguraDeLaGuia, ImageSourcePropType>> = {
  MUJER_FRENTE: require('../../assets/figura/mujer-entero.png') as ImageSourcePropType,
  HOMBRE_FRENTE: require('../../assets/figura/hombre-entero.png') as ImageSourcePropType,
  HOMBRE_ESPALDA: require('../../assets/zonas/be-body-m-back.webp') as ImageSourcePropType,
};

/**
 * La guía de la pose, sobre lo que haya debajo (nada, o la foto): la figura de Antropometría, o el contorno punteado del
 * color de acento cuando no hay una figura honesta para la pose (perfil, espalda de mujer, o sin el sexo del perfil).
 * Sobre una foto de la cámara, la figura va del color de acento y semitransparente: se ve sobre cualquier foto.
 */
function GuiaDePose({ pose, guia, modo, alto }: { pose: PoseDeChequeo; guia: GuiaDeLaPose; modo: Exclude<ModoDeLaGuia, 'OCULTA'>; alto: number }) {
  const opacidad = OPACIDAD_DE_LA_GUIA[modo];
  if (guia.tipo === 'FIGURA') {
    const t = tamanoDeLaFigura(guia.figura, alto);
    return (
      <Image
        source={IMAGEN_DE_LA_GUIA[guia.figura]}
        style={{ width: t.ancho, height: t.alto, opacity: opacidad, ...(modo === 'ENCIMA' ? { tintColor: COLOR.acento } : null) }}
        resizeMode="contain"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
    );
  }
  const s = SILUETA_DE_LA_POSE[pose];
  return (
    <Svg width={(alto * 70) / 150} height={alto} viewBox="0 0 70 150" opacity={modo === 'ENCIMA' ? 1 : opacidad} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Circle cx={s.cabeza.cx} cy={s.cabeza.cy} r={s.cabeza.r} fill="none" stroke={COLOR.acento} strokeWidth={1.4} strokeDasharray="3 2" />
      <Path d={s.cuerpo} fill="none" stroke={COLOR.acento} strokeWidth={1.4} strokeDasharray="3 2" />
      {s.linea ? <Path d={s.linea} fill="none" stroke={COLOR.acento} strokeWidth={1} strokeDasharray="2 3" /> : null}
    </Svg>
  );
}

/** Lo que lee TalkBack del visor: la guía (cuál) si se ve, y si hay foto, la pregunta de revisar. */
export function etiquetaDelVisor(pose: PoseDeChequeo, guia: GuiaDeLaPose, modo: ModoDeLaGuia, revisando: boolean): string {
  const nombre = NOMBRE_DE_LA_POSE[pose];
  const deLaGuia = modo === 'OCULTA' ? null : C.guiaConFiguraParaLeer(nombre, guia.tipo === 'FIGURA' ? (guia.sexo === 'MUJER' ? 'mujer' : 'hombre') : null);
  if (!revisando) return deLaGuia ?? C.guiaParaLeer(nombre);
  return [C.revisar, deLaGuia].filter(Boolean).join(' ');
}

type Fase =
  | { readonly tipo: 'guia' }
  | { readonly tipo: 'eligiendo' }
  | { readonly tipo: 'revisar'; readonly foto: FotoDeLaCaptura; readonly origen: 'camara' | 'galeria' }
  | { readonly tipo: 'fecha' }
  | { readonly tipo: 'guardando' };

/** Lo que la captura le entrega a quien la dibuja: la versión nueva de la app pasa su `dibujo`; sin él, se ve como siempre. */
export interface ChequeoParaDibujar {
  readonly fase: Fase['tipo'];
  readonly pose: PoseDeChequeo;
  /** La foto que se está revisando. */
  readonly foto: FotoDeLaCaptura | null;
  readonly guia: GuiaDeLaPose;
  readonly modo: ModoDeLaGuia;
  readonly perfilCargando: boolean;
  readonly conSilueta: boolean;
  readonly fotos: FotosDeLaCaptura;
  readonly fecha: string;
  readonly hoy: string;
  readonly aviso: string | null;
  readonly elegir: (origen: 'camara' | 'galeria') => void;
  readonly usarla: () => void;
  readonly otraVez: () => void;
  readonly saltear: () => void;
  readonly alternarLaSilueta: () => void;
  readonly ponerLaFecha: (fecha: string) => void;
  readonly guardar: () => void;
  readonly cancelar: () => void;
}

/**
 * «Nuevo chequeo»: pose por pose (frente, perfil y espalda), y al final la fecha y «Guardar el chequeo». Cada foto se
 * achica al elegirla y se sube al guardar; si algo falla, lo ya subido no se vuelve a subir (`mediaId`) y el chequeo se
 * reintenta con la misma clave.
 */
export function NuevoChequeo({ token, hoy, sexo, perfilCargando, sesionPerdida, alTerminar, dibujo }: { token: string; hoy: string; sexo: 'MUJER' | 'HOMBRE' | null; perfilCargando: boolean; sesionPerdida: (r: Resultado<unknown>) => boolean; alTerminar: (guardado: boolean) => void; dibujo?: (c: ChequeoParaDibujar) => ReactElement }) {
  const [pose, setPose] = useState<PoseDeChequeo>(POSES_DE_CHEQUEO[0]);
  const [fase, setFase] = useState<Fase>({ tipo: 'guia' });
  // La silueta se puede ocultar (y volver a mostrar) con un botón; vale para todo el chequeo en curso.
  const [conSilueta, setConSilueta] = useState(true);
  const [fotos, setFotos] = useState<FotosDeLaCaptura>({});
  const [fecha, setFecha] = useState(hoy);
  const [aviso, setAviso] = useState<string | null>(null);
  const intento = useClaveDeIntento();
  const montada = useRef(true);
  useEffect(
    () => () => {
      montada.current = false;
    },
    [],
  );

  const siguiente = useCallback(() => {
    const otra = poseSiguiente(pose);
    if (otra) {
      setPose(otra);
      setFase({ tipo: 'guia' });
    } else setFase({ tipo: 'fecha' });
  }, [pose]);

  const elegir = useCallback(
    async (origen: 'camara' | 'galeria') => {
      setAviso(null);
      setFase({ tipo: 'eligiendo' });
      try {
        const permiso = origen === 'camara' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!montada.current) return;
        if (!permiso.granted) {
          setAviso(origen === 'camara' ? C.permisoDeCamara : C.permisoDeGaleria);
          return setFase({ tipo: 'guia' });
        }
        const r = origen === 'camara' ? await ImagePicker.launchCameraAsync(SELECTOR) : await ImagePicker.launchImageLibraryAsync(SELECTOR);
        if (!montada.current) return;
        const original = r.canceled ? null : r.assets[0];
        if (!original) return setFase({ tipo: 'guia' });
        const elegida = fotoDesdeElSelector(await fotoParaSubir(original, achicarEnElTelefono));
        if (!montada.current) return;
        if (elegida.foto === null) {
          setAviso(AVISO_DE_FOTO_INVALIDA[elegida.motivo]);
          return setFase({ tipo: 'guia' });
        }
        setFase({ tipo: 'revisar', foto: { uri: elegida.foto.uri, ancho: elegida.foto.ancho, alto: elegida.foto.alto, mediaId: null }, origen });
        AccessibilityInfo.announceForAccessibility(C.revisar);
      } catch {
        if (!montada.current) return;
        setAviso(C.noSeAbrio);
        setFase({ tipo: 'guia' });
      }
    },
    [],
  );

  async function guardar() {
    if (fase.tipo === 'guardando' || !sePuedeGuardar(fotos)) return;
    setAviso(null);
    setFase({ tipo: 'guardando' });
    let conMedios: FotosDeLaCaptura = fotos;
    for (const p of POSES_DE_CHEQUEO) {
      const f = conMedios[p];
      if (!f || f.mediaId) continue;
      const leida = await leerLaFoto({ uri: f.uri, ancho: f.ancho, alto: f.alto }, (uri) => fetch(uri));
      if (!leida.ok) {
        setAviso(leida.motivo ? AVISO_DE_FOTO_INVALIDA[leida.motivo] : C.noSeGuardo);
        return setFase({ tipo: 'fecha' });
      }
      const intencion = await api.crearIntencionDeSubida(token, { purpose: 'CHECK_IN_PHOTO', contentType: leida.tipo, byteSize: leida.bytes.byteLength, provenance: 'PERSON_PROVIDED', authorship: null }, nuevaClaveDeIdempotencia());
      if (sesionPerdida(intencion)) return;
      const subida = intencion.ok ? await api.subirMedio(intencion.datos.data.uploadPath, leida.bytes, leida.tipo) : intencion;
      if (!montada.current) return;
      if (!subida.ok || !intencion.ok) {
        setAviso(C.noSeGuardo);
        setFotos(conMedios);
        return setFase({ tipo: 'fecha' });
      }
      conMedios = { ...conMedios, [p]: { ...f, mediaId: intencion.datos.data.mediaId } };
    }
    setFotos(conMedios);
    const pedido = pedidoDelChequeo(fecha, conMedios);
    if (!pedido) {
      setAviso(C.faltaUnaFoto);
      return setFase({ tipo: 'fecha' });
    }
    const r = await api.guardarChequeo(token, pedido, intento.actual());
    intento.registrar(r);
    if (sesionPerdida(r) || !montada.current) return;
    if (!r.ok) {
      setAviso(falloDe(r).tipo === 'incierto' ? COPY.resultadoIncierto : C.noSeGuardo);
      return setFase({ tipo: 'fecha' });
    }
    AccessibilityInfo.announceForAccessibility(C.guardado);
    alTerminar(true);
  }

  if (dibujo) {
    return dibujo({
      fase: fase.tipo,
      pose,
      foto: fase.tipo === 'revisar' ? fase.foto : null,
      guia: guiaDeLaPose(pose, sexo),
      modo: modoDeLaGuia(fase.tipo === 'revisar' ? { origen: fase.origen } : null, conSilueta),
      perfilCargando,
      conSilueta,
      fotos,
      fecha,
      hoy,
      aviso,
      elegir: (origen) => void elegir(origen),
      usarla: () => {
        if (fase.tipo !== 'revisar') return;
        setFotos((antes) => ({ ...antes, [pose]: fase.foto }));
        siguiente();
      },
      otraVez: () => setFase({ tipo: 'guia' }),
      saltear: siguiente,
      alternarLaSilueta: () => setConSilueta((v) => !v),
      ponerLaFecha: setFecha,
      guardar: () => void guardar(),
      cancelar: () => alTerminar(false),
    });
  }

  const encabezado = (
    <>
      <TituloSoloEnLaCabecera>{C.nuevoChequeo}</TituloSoloEnLaCabecera>
      {aviso ? (
        <Text style={estilos.error} accessibilityLiveRegion="polite">
          {aviso}
        </Text>
      ) : null}
    </>
  );

  if (fase.tipo === 'fecha' || fase.tipo === 'guardando') {
    const antes = diaAnterior(fecha, hoy);
    const despues = diaPosterior(fecha, hoy);
    return (
      <View style={estilos.pantalla}>
        {encabezado}
        <Tarjeta>
          <Text style={estilos.subtitulo} accessibilityRole="header">
            {C.fecha}
          </Text>
          <Text style={estilos.fecha} accessibilityLiveRegion="polite">
            {fecha === hoy ? `${C.hoy} · ${diaDe(fecha)}` : diaDe(fecha)}
          </Text>
          <View style={estilos.fila}>
            <View style={estilos.accion}>
              <Boton texto="Día anterior" tipo="secundario" icono="izquierda" onPress={() => antes && setFecha(antes)} deshabilitado={!antes || fase.tipo === 'guardando'} />
            </View>
            <View style={estilos.accion}>
              <Boton texto="Día siguiente" tipo="secundario" icono="derecha" iconoAlFinal onPress={() => despues && setFecha(despues)} deshabilitado={!despues || fase.tipo === 'guardando'} />
            </View>
          </View>
        </Tarjeta>
        <Text style={estilos.texto}>{C.fotosDelChequeo(cuantasFotos(fotos))}</Text>
        <View style={estilos.fila}>
          {POSES_DE_CHEQUEO.map((p) => {
            const f = fotos[p];
            return f ? (
              <View key={p} style={estilos.miniatura} accessible accessibilityLabel={etiquetaDeLaFoto(p, diaDe(fecha))}>
                <Image source={{ uri: f.uri }} style={estilos.imagenDeLaMiniatura} resizeMode="cover" />
                <Text style={estilos.pose}>{NOMBRE_DE_LA_POSE[p]}</Text>
              </View>
            ) : (
              <View key={p} style={[estilos.miniatura, estilos.sinFoto]} accessible accessibilityLabel={C.sinFoto(NOMBRE_DE_LA_POSE[p])}>
                <Text style={estilos.pose}>{NOMBRE_DE_LA_POSE[p]}</Text>
              </View>
            );
          })}
        </View>
        {!sePuedeGuardar(fotos) ? <Parrafo tenue>{C.faltaUnaFoto}</Parrafo> : null}
        <Boton texto={fase.tipo === 'guardando' ? C.guardando : C.guardar} onPress={() => void guardar()} ocupado={fase.tipo === 'guardando'} deshabilitado={!sePuedeGuardar(fotos)} />
        <Boton texto={COPY.cancelar} tipo="secundario" onPress={() => alTerminar(false)} deshabilitado={fase.tipo === 'guardando'} />
      </View>
    );
  }

  const guia = guiaDeLaPose(pose, sexo);
  const modo = modoDeLaGuia(fase.tipo === 'revisar' ? { origen: fase.origen } : null, conSilueta);
  return (
    <View style={estilos.pantalla}>
      {encabezado}
      <Text style={estilos.subtitulo} accessibilityRole="header">
        {pasoDeLaPose(pose)}
      </Text>
      <View style={[estilos.visor, fase.tipo === 'revisar' ? null : estilos.visorSinFoto]} accessible accessibilityLabel={etiquetaDelVisor(pose, guia, modo, fase.tipo === 'revisar')}>
        {fase.tipo === 'revisar' ? <Image source={{ uri: fase.foto.uri }} style={estilos.fotoDelVisor} resizeMode="contain" /> : null}
        {modo === 'OCULTA' ? null : (
          <View style={modo === 'REFERENCIA' ? estilos.guiaDeReferencia : estilos.guia} pointerEvents="none">
            {perfilCargando ? (
              // Revisión de PCE (aviso 204): mientras llega el perfil, el lugar de la guía vacío y del mismo tamaño.
              <View style={{ width: ((modo === 'REFERENCIA' ? 96 : 300) * 70) / 150, height: modo === 'REFERENCIA' ? 96 : 300 }} />
            ) : (
              <GuiaDePose pose={pose} guia={guia} modo={modo} alto={modo === 'REFERENCIA' ? 96 : 300} />
            )}
          </View>
        )}
      </View>
      {/* Para qué es la silueta, en pantalla (no solo para TalkBack), y el botón para ocultarla o volver a mostrarla. */}
      <Parrafo tenue>{modo === 'REFERENCIA' ? `${C.siluetaDeReferencia} ${C.paraQueLaSilueta}` : C.paraQueLaSilueta}</Parrafo>
      <Boton texto={conSilueta ? C.ocultarLaSilueta : C.mostrarLaSilueta} tipo="secundario" onPress={() => setConSilueta((v) => !v)} deshabilitado={fase.tipo === 'eligiendo'} />
      {fase.tipo === 'revisar' ? (
        <>
          <Text style={estilos.texto}>{C.revisar}</Text>
          <Boton
            texto={C.usarEsta}
            onPress={() => {
              setFotos((antes) => ({ ...antes, [pose]: fase.foto }));
              siguiente();
            }}
          />
          <Boton texto={C.otraVez} tipo="secundario" onPress={() => setFase({ tipo: 'guia' })} />
        </>
      ) : (
        <>
          <Parrafo>{C.guia[pose]}</Parrafo>
          <Parrafo tenue>{C.consejo}</Parrafo>
          <Parrafo tenue>{C.laCamaraNoTieneGuia}</Parrafo>
          <Parrafo tenue>{C.consejoDelTemporizador(LIMITES_DE_FOTOS_DE_CHEQUEO.temporizadorSegundos)}</Parrafo>
          <Boton texto={C.abrirLaCamara} icono="camara" onPress={() => void elegir('camara')} ocupado={fase.tipo === 'eligiendo'} />
          <Boton texto={C.desdeLaGaleria} tipo="secundario" icono="imagen" onPress={() => void elegir('galeria')} deshabilitado={fase.tipo === 'eligiendo'} />
          {/* DL-246 (crítica del 14/12): «Saltear» y «Cancelar» son acciones: botones, no texto en el color del acento. */}
          <Boton texto={C.saltear} tipo="secundario" onPress={siguiente} deshabilitado={fase.tipo === 'eligiendo'} />
          <Boton texto={COPY.cancelar} tipo="secundario" onPress={() => alTerminar(false)} deshabilitado={fase.tipo === 'eligiendo'} />
        </>
      )}
    </View>
  );
}

/** Lo que muestra «Mi evolución» de las fotos: una tarjeta que abre la pantalla (solo con la función prendida). */
export function EntradaDeFotosDeChequeo({ r, ir }: { r: Resultado<MisFotosDeChequeoResponse> | null; ir: Ir }) {
  // Con la función apagada (404), sin el A3 (403) o mientras se lee, nada: «Mi evolución» queda como estaba.
  if (!r?.ok) return null;
  const n = r.datos.data.checkIns.length;
  return (
    <Tarjeta>
      <Text style={estilos.subtitulo} accessibilityRole="header">
        {C.titulo}
      </Text>
      <Text style={estilos.texto}>{C.entrada}</Text>
      {n > 0 ? <Text style={estilos.tenue}>{C.chequeoDel(diaDe(r.datos.data.checkIns[0]!.takenOn))}</Text> : null}
      <Boton texto={n > 0 ? C.verTusFotos : C.nuevoChequeo} tipo="secundario" icono="derecha" iconoAlFinal onPress={() => ir({ nombre: 'fotos-de-chequeo' })} />
    </Tarjeta>
  );
}

/**
 * DL-246 (pedido de Elián del 14/12) · en Inicio, debajo de «Tu día»: la tarjeta del chequeo, solo cuando toca
 * (`chequeoEnInicio`: nunca hubo uno, o el último fue hace 14 días o más). «Nuevo chequeo» abre la pantalla de las fotos;
 * «Ahora no» la pospone 14 días en este teléfono. Lee la misma API-FCH-01 que «Mi evolución» (una sola lectura): al
 * guardar un chequeo, la tarjeta se va. Con la función apagada, sin el A3 o mientras se lee, nada.
 */
export function ChequeoEnInicio({ token, identidadId, sesionPerdida, ir }: { token: string; identidadId: string; sesionPerdida: (r: Resultado<unknown>) => boolean; ir: Ir }) {
  const pedir = useCallback(() => api.misFotosDeChequeo(token), [token]);
  const { r } = useLecturaRecordada(token, CLAVE_DE_LAS_FOTOS, pedir, sesionPerdida);
  const clave = claveDelChequeoPospuesto(identidadId);
  // `undefined` mientras se lee la marca de «Ahora no»: hasta saberlo, no se dibuja (no aparece y desaparece).
  const [pospuesto, setPospuesto] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let vigente = true;
    AsyncStorage.getItem(clave).then(
      (v) => vigente && setPospuesto(v),
      () => vigente && setPospuesto(null),
    );
    return () => {
      vigente = false;
    };
  }, [clave]);
  if (!r?.ok || pospuesto === undefined) return null;
  const datos = r.datos.data;
  const toca = chequeoEnInicio(datos.checkIns, datos.today, pospuesto);
  if (!toca) return null;
  const posponer = () => {
    const hasta = pospuestoDesdeHoy(datos.today);
    setPospuesto(hasta);
    AsyncStorage.setItem(clave, hasta).catch(() => undefined);
  };
  return (
    <Tarjeta>
      <Text style={estilos.subtitulo} accessibilityRole="header">
        {C.titulo}
      </Text>
      <Text style={estilos.texto}>{toca.ultimo !== null && toca.dias !== null ? C.inicio.ultimo(diaDe(toca.ultimo), toca.dias) : C.inicio.primero}</Text>
      <Boton texto={C.nuevoChequeo} icono="camara" onPress={() => ir({ nombre: 'fotos-de-chequeo' })} />
      <Boton texto={C.inicio.ahoraNo} tipo="secundario" onPress={posponer} />
    </Tarjeta>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  pantalla: { gap: 12 },
  texto: { fontSize: 16, lineHeight: 23, color: COLOR.texto },
  tenue: { fontSize: 14, lineHeight: 20, color: COLOR.tenue },
  error: { fontSize: 15, lineHeight: 21, color: COLOR.error },
  subtitulo: { fontSize: 18, fontWeight: '800', color: COLOR.texto },
  fecha: { fontSize: 20, fontWeight: '700', color: COLOR.texto, marginVertical: 6 },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginVertical: 6 },
  accion: { flexGrow: 1, flexBasis: 140 },
  miniatura: { width: 96, minHeight: 168, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: COLOR.borde, backgroundColor: COLOR.superficieElevada, alignItems: 'center' },
  imagenDeLaMiniatura: { width: 96, height: 144 },
  sinFoto: { justifyContent: 'center' },
  pose: { fontSize: 13, fontWeight: '700', color: COLOR.texto, paddingVertical: 4 },
  presionada: { opacity: 0.7 },
  velo: { flex: 1, justifyContent: 'center', padding: 16, backgroundColor: COLOR.velo },
  hoja: { backgroundColor: COLOR.superficie, borderRadius: 20, padding: 16, gap: 10 },
  grande: { width: '100%', height: 420, borderRadius: 12, backgroundColor: COLOR.fondo },
  visor: { height: 340, borderRadius: 16, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLOR.borde, backgroundColor: COLOR.fondo },
  fotoDelVisor: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  guia: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  // Sin foto, la figura va sobre el fondo de la lámina de Antropometría (la misma de Mi evolución, en los dos temas).
  visorSinFoto: { backgroundColor: COLOR.laminaFondo },
  // De una foto de la galería: la silueta chica, arriba a la derecha, en su recuadro, sin tapar la foto.
  guiaDeReferencia: { position: 'absolute', top: 8, right: 8, padding: 4, borderRadius: 10, borderWidth: 1, borderColor: COLOR.borde, backgroundColor: COLOR.laminaFondo, alignItems: 'center' },
}));
