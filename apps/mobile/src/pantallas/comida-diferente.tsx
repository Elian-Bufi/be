/**
 * «Comí algo diferente» (WP-NUTRICION-RECETAS §7 y §9; encargo de Dirección del 2026-10-05, §5; REG-06-133).
 *
 * - **Texto, foto o los dos, y al menos uno.** La cantidad aproximada es opcional y es texto: nada se convierte en
 *   cantidades ni se infiere de la foto o del texto. Los macros quedan «sin calcular».
 * - **La foto, con «Cámara» o «Galería»** (`expo-image-picker`). El permiso se pide al tocarlas, no antes. Cancelar no
 *   cambia nada del borrador, y antes de guardar la foto se puede quitar o reemplazar. Se valida en el teléfono con los
 *   límites de la API (`borrador-de-comida-diferente.ts`), y se sube como bytes con su tipo real (`leerLaFoto`).
 * - **Guardar:** la intención de subida (API-MED-01), los bytes a la ruta firmada (API-MED-02) y el registro (API-ING-02),
 *   con el comando único. El botón dice en qué está: subiendo la foto, guardando, un error que se puede reintentar sin
 *   duplicar (la misma clave), o guardado. No se anuncia nada guardado hasta que la API lo confirma. Si la foto no sube, el
 *   texto queda y se puede guardar sin ella.
 * - **La foto es privada:** la ven la persona y el profesional que la acompaña en Nutrición. No se reusa en recetas.
 * - **Antes de la primera foto para un profesional** (`EVIDENCIA_VISUAL`, 08 §12.4 y §21.3; DL-125), si la API exige el
 *   acto, la intención de subida responde 403 con el vínculo y la versión: se muestra el texto (`InformacionDeFotos`) y,
 *   al aceptar, la subida sigue sola. «Ahora no» deja la foto y lo escrito, y la comida se puede guardar sin la foto.
 * - **Si Android cierra la app con la cámara abierta** (pasa en teléfonos con poca memoria), al volver se recupera lo
 *   escrito y la foto tomada (`getPendingResultAsync`). Lo escrito se guarda en la memoria del proceso solo mientras la
 *   cámara o la galería están abiertas; nunca va a disco.
 * - **La foto se achica en el teléfono al elegirla** (DL-191 REC-03, en la app con DL-194, A32-05; `achicar-la-foto.ts`):
 *   el lado mayor a 1600 px, en JPEG, una sola vez, así un reintento sube lo mismo. Si no se puede, va la original.
 */
import { AyudaEnLaCabecera } from '../ayuda-en-la-cabecera';
import { COPY_EVIDENCIA_VISUAL, COPY_NUTRICION, COPY_REGISTRO_DE_COMIDAS, type DetalleDeEvidenciaVisualRequerida, type Resultado } from '@be/domain';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Image, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { fotoParaSubir, type Achicador } from '../achicar-la-foto';
import { api } from '../api';
import {
  AVISO_DE_FOTO_INVALIDA,
  cuerpoDeLaComidaDiferente,
  EDITANDO,
  estaOcupado,
  fotoDesdeElSelector,
  hayBorrador,
  hayContenido,
  leerLaFoto,
  motivoDelRechazo,
  pasoDeLaSubida,
  textoDelBotonDeGuardar,
  type EstadoDelGuardado,
  type FotoElegida,
  type ImagenDelSelector,
  type SubidaDeLaFoto,
} from '../borrador-de-comida-diferente';
import { preguntarAntesDeSalir, useCambiosSinGuardar } from '../cambios-sin-guardar';
import { intentoDeLaComida } from '../comando-de-registro';
import { InformacionDeFotos } from '../evidencia-visual';
import { fechaLarga } from '../formato';
import { IconoDeCamara, IconoDeGaleria } from '../iconos-de-nutricion';
import { esIncierto, useClaveDeIntento } from '../intento';
import { useAccesoRetirado, useSesionPerdida, type Ir, type Salida } from '../navegacion';
import { ayudaDeLaComidaDiferente } from '../pasos-de-las-ayudas';
import { CajaInformativa } from '../piezas-de-nutricion';
import { ahoraEnElServidor, registrarComida } from '../registro-de-comidas';
import { relojDelServidor } from '../reloj-del-servidor';
import { Aviso, Boton, Campo, COLOR, estilos as ui, estilosPorTema, Parrafo, Superficie, Titulo } from '../ui';
import { estadoParaElLector } from '../para-el-lector';

/** Lo escrito mientras la cámara o la galería están abiertas, por si Android cierra la app (ver arriba). */
const borradoresEnElSelector = new Map<string, { readonly descripcion: string; readonly cantidad: string }>();

const OPCIONES_DEL_SELECTOR: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  // Una sola foto, sin recortar. La calidad baja el peso de la subida; la API la recodifica igual, sin metadatos. Con una
  // calidad menor que 1, además, el selector vuelve a codificar toda imagen en JPEG (o PNG, si lo era): un HEIC, un WebP o
  // un GIF de la galería llegan como JPEG, y `leerLaFoto` declara el tipo que tienen los bytes.
  allowsEditing: false,
  allowsMultipleSelection: false,
  quality: 0.8,
  exif: false,
};

/**
 * El achique con `expo-image-manipulator`: la foto con su lado mayor en la medida dada, guardada como JPEG nuevo. Suelta
 * lo nativo al terminar. Se fija **un solo lado** y el manipulador calcula el otro con la proporción de lo que decodificó:
 * el ancho y el alto del selector pueden venir sin la rotación EXIF de la cámara (la foto en vertical guardada en
 * horizontal con su marca de orientación), y fijar los dos aplastaría la foto. Si la rotación los invierte, sale con el
 * lado mayor algo más grande, nunca deformada; el servidor igual la recodifica.
 */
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

type ResultadoDeLaSubida =
  | { readonly ok: true; readonly mediaId: string }
  | { readonly ok: false; readonly invalida: boolean; readonly evidenciaVisual?: DetalleDeEvidenciaVisualRequerida };

/**
 * Lo que necesita quien dibuja la pantalla con otro aspecto: lo escrito, la foto, en qué está el guardado y las acciones.
 * Las reglas (el permiso, el achique, la subida, el reintento, el borrador, la información de las fotos) quedan acá.
 */
export interface ComidaDiferenteParaDibujar {
  readonly descripcion: string;
  readonly escribirDescripcion: (t: string) => void;
  readonly cantidadAproximada: string;
  readonly escribirCantidad: (t: string) => void;
  readonly foto: FotoElegida | null;
  readonly elegir: (origen: 'camara' | 'galeria') => void;
  readonly quitarFoto: () => void;
  /** Por qué no se pudo usar una imagen o abrir la cámara, o `null`. */
  readonly avisoDeFoto: string | null;
  readonly faltaContenido: boolean;
  readonly estado: EstadoDelGuardado;
  /** Eligió «Ahora no» en la información de las fotos: la foto no se manda hasta que la acepte. */
  readonly sinAceptarFotos: boolean;
  readonly ocupado: boolean;
  readonly guardar: (conFoto: boolean) => void;
  /** Sale sin guardar; si hay algo escrito, pregunta antes. */
  readonly salirSinGuardar: () => void;
}

export function PantallaDeComidaDiferente({
  token,
  planId,
  diaTipoId,
  comidaId,
  comida,
  fecha,
  salir,
  ir,
  volver,
  instante,
  dibujo,
}: {
  token: string;
  planId: string;
  diaTipoId: string;
  comidaId: string;
  /** El nombre de la comida, como lo dice el plan. */
  comida: string;
  /** La fecha civil de «Hoy», la de la API. */
  fecha: string;
  salir: (m: Salida) => void;
  ir: Ir;
  /** Vuelve a «Hoy» sin preguntar: después de guardar no queda nada sin guardar. */
  volver: () => void;
  /** Cuándo la comió, si no es ahora. `fecha` es el día civil de ese instante. */
  instante?: () => string;
  /** Quien la dibuja con otro aspecto (la versión nueva). Sin esto, el dibujo de siempre. */
  dibujo?: (d: ComidaDiferenteParaDibujar) => ReactNode;
}) {
  const sesionPerdida = useSesionPerdida(salir);
  const { retirado, accesoRetirado } = useAccesoRetirado();
  // Los botones de la foto piden un ancho que crece con la letra: con letra grande, cada uno baja a su línea entero.
  // «Cámara» y «Galería» son cortos y van lado a lado a 360 dp; «Reemplazar foto» y «Quitar foto» piden más.
  const { fontScale } = useWindowDimensions();
  const escala = Math.min(Math.max(fontScale, 1), 2.2);
  const anchoDeOrigen = 120 * escala;
  const anchoDeAccion = 150 * escala;
  const claveDelBorrador = `${token}|${fecha}|${comidaId}`;
  const [descripcion, setDescripcion] = useState(() => borradoresEnElSelector.get(claveDelBorrador)?.descripcion ?? '');
  const [cantidadAproximada, setCantidadAproximada] = useState(() => borradoresEnElSelector.get(claveDelBorrador)?.cantidad ?? '');
  const [foto, setFoto] = useState<FotoElegida | null>(null);
  const [eligiendo, setEligiendo] = useState(false);
  const [reemplazando, setReemplazando] = useState(false);
  const [avisoDeFoto, setAvisoDeFoto] = useState<string | null>(null);
  const [faltaContenido, setFaltaContenido] = useState(false);
  const [estado, setEstado] = useState<EstadoDelGuardado>(EDITANDO);
  // DL-125: el texto de las fotos, mientras se muestra; y si la persona eligió «Ahora no».
  const [informacionDeFotos, setInformacionDeFotos] = useState<DetalleDeEvidenciaVisualRequerida | null>(null);
  const [sinAceptarFotos, setSinAceptarFotos] = useState(false);
  const subida = useRef<SubidaDeLaFoto | null>(null);
  const claveDeLaRuta = useClaveDeIntento();
  const montada = useRef(true);
  useEffect(
    () => () => {
      montada.current = false;
    },
    [],
  );
  const ocupado = estaOcupado(estado) || eligiendo;
  const queSePierde = `lo que comiste en «${comida}»`;
  useCambiosSinGuardar(estado.tipo !== 'guardado' && hayBorrador(descripcion, cantidadAproximada, foto) ? queSePierde : null);

  /** Una imagen del selector: si no se puede usar, se dice por qué y queda la foto que había. */
  const usarImagen = async (original: ImagenDelSelector) => {
    // Se achica una sola vez, al elegirla: la que queda es la que se sube, también en un reintento.
    const imagen = await fotoParaSubir(original, achicarEnElTelefono);
    if (!montada.current) return;
    const elegida = fotoDesdeElSelector(imagen);
    if (elegida.foto === null) return setAvisoDeFoto(AVISO_DE_FOTO_INVALIDA[elegida.motivo]);
    setFoto(elegida.foto);
    // Otra foto es otra subida: otra ruta y otra clave.
    subida.current = null;
    claveDeLaRuta.descartar();
    setReemplazando(false);
    setFaltaContenido(false);
    setEstado((e) => (e.tipo === 'error-de-la-foto' ? EDITANDO : e));
  };

  // Si Android cerró la app con la cámara abierta, lo escrito volvió de la memoria del proceso; la foto, del selector.
  useEffect(() => {
    if (!borradoresEnElSelector.has(claveDelBorrador)) return;
    borradoresEnElSelector.delete(claveDelBorrador);
    void ImagePicker.getPendingResultAsync()
      .then((r) => {
        if (!montada.current || !r || !('canceled' in r) || r.canceled) return;
        const imagen = r.assets[0];
        if (imagen) return usarImagen(imagen);
      })
      .catch(() => undefined);
    // Solo al abrir la pantalla: después, la foto la elige la persona.
  }, []);

  async function elegir(origen: 'camara' | 'galeria') {
    setAvisoDeFoto(null);
    setEligiendo(true);
    try {
      // El permiso se pide al usarla, no antes.
      const permiso = origen === 'camara' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!montada.current) return;
      if (!permiso.granted) return setAvisoDeFoto(origen === 'camara' ? COPY_REGISTRO_DE_COMIDAS.permisoDeCamara : COPY_REGISTRO_DE_COMIDAS.permisoDeGaleria);
      borradoresEnElSelector.set(claveDelBorrador, { descripcion, cantidad: cantidadAproximada });
      const r = origen === 'camara' ? await ImagePicker.launchCameraAsync(OPCIONES_DEL_SELECTOR) : await ImagePicker.launchImageLibraryAsync(OPCIONES_DEL_SELECTOR);
      borradoresEnElSelector.delete(claveDelBorrador);
      if (!montada.current) return;
      // Cancelar no cambia nada: el texto y la foto que había siguen.
      if (r.canceled) return;
      const imagen = r.assets[0];
      if (imagen) await usarImagen(imagen);
    } catch {
      borradoresEnElSelector.delete(claveDelBorrador);
      if (montada.current) setAvisoDeFoto(COPY_REGISTRO_DE_COMIDAS.fotoNoSeAbrio);
    } finally {
      if (montada.current) setEligiendo(false);
    }
  }

  const quitarFoto = () => {
    setFoto(null);
    setSinAceptarFotos(false);
    subida.current = null;
    claveDeLaRuta.descartar();
    setReemplazando(false);
    setAvisoDeFoto(null);
    setEstado((e) => (e.tipo === 'error-de-la-foto' ? EDITANDO : e));
  };

  /**
   * Si la API rechazó la foto por lo que es (422 por su tamaño o por sus bytes: un tipo no admitido, o un contenido que no
   * se decodifica o se pasa de las medidas), lo dice y la foto queda para reemplazarla o quitarla. Otra falla, aun un 422
   * por la cabecera, es del envío: se puede reintentar o guardar sin la foto.
   */
  function fotoRechazada(r: Resultado<unknown>): boolean {
    if (r.ok || r.tipo !== 'API') return false;
    const motivo = motivoDelRechazo(r.codigo, r.issues);
    if (motivo) setAvisoDeFoto(AVISO_DE_FOTO_INVALIDA[motivo]);
    return motivo !== null;
  }

  /** Deja la foto disponible en la API: pide la ruta si hace falta y sube los bytes. Devuelve el medio. */
  async function subirLaFoto(elegida: FotoElegida): Promise<ResultadoDeLaSubida> {
    const paso = pasoDeLaSubida(subida.current, elegida, relojDelServidor.ahora());
    if (paso === 'lista' && subida.current) return { ok: true, mediaId: subida.current.mediaId };
    // Los bytes del archivo, con su tipo real y su tamaño, antes de pedir la ruta.
    const leida = await leerLaFoto(elegida, (uri) => fetch(uri));
    if (!leida.ok) {
      if (leida.motivo) setAvisoDeFoto(AVISO_DE_FOTO_INVALIDA[leida.motivo]);
      return { ok: false, invalida: leida.motivo !== null };
    }
    if (paso === 'pedir-ruta') {
      const r = await api.crearIntencionDeSubida(
        token,
        { purpose: 'MEAL_EVIDENCE', contentType: leida.tipo, byteSize: leida.bytes.byteLength, provenance: 'PERSON_PROVIDED', authorship: null },
        claveDeLaRuta.actual(),
      );
      claveDeLaRuta.registrar(r);
      if (sesionPerdida(r)) return { ok: false, invalida: false };
      // DL-125: falta la información destacada para el profesional de Nutrición. No es un error de la foto.
      if (!r.ok && r.tipo === 'API' && r.codigo === 'VISUAL_EVIDENCE_ACT_REQUIRED' && r.evidenciaVisual) return { ok: false, invalida: false, evidenciaVisual: r.evidenciaVisual };
      if (!r.ok) return { ok: false, invalida: fotoRechazada(r) };
      const venceMs = Date.parse(r.datos.data.expiresAt);
      subida.current = { uri: elegida.uri, mediaId: r.datos.data.mediaId, uploadPath: r.datos.data.uploadPath, venceMs: Number.isFinite(venceMs) ? venceMs : 0, subida: false };
    }
    const ruta = subida.current;
    if (!ruta) return { ok: false, invalida: false };
    const r = await api.subirMedio(ruta.uploadPath, leida.bytes, leida.tipo);
    if (!r.ok) {
      // Una respuesta de la API cierra esa ruta: el próximo intento pide otra. Sin respuesta, se vuelve a subir ahí.
      if (r.tipo === 'API') subida.current = null;
      return { ok: false, invalida: fotoRechazada(r) };
    }
    subida.current = { ...ruta, subida: true };
    return { ok: true, mediaId: ruta.mediaId };
  }

  /** Un doble toque, antes de que la pantalla se vuelva a dibujar, no sube ni registra dos veces. */
  const guardando = useRef(false);

  async function guardar(conFoto: boolean) {
    if (guardando.current || estaOcupado(estado)) return;
    guardando.current = true;
    try {
      await guardarUnaVez(conFoto);
    } finally {
      guardando.current = false;
    }
  }

  async function guardarUnaVez(conFoto: boolean) {
    const fotoQueVa = conFoto ? foto : null;
    if (!hayContenido(descripcion, fotoQueVa)) return setFaltaContenido(true);
    setFaltaContenido(false);
    let mediaIds: string[] = [];
    if (fotoQueVa) {
      setEstado({ tipo: 'subiendo' });
      const s = await subirLaFoto(fotoQueVa);
      if (!montada.current) return;
      if (!s.ok && s.evidenciaVisual) {
        setSinAceptarFotos(false);
        setInformacionDeFotos(s.evidenciaVisual);
        return setEstado(EDITANDO);
      }
      if (!s.ok) return setEstado(s.invalida ? EDITANDO : { tipo: 'error-de-la-foto' });
      mediaIds = [s.mediaId];
    }
    setEstado({ tipo: 'guardando' });
    const cuerpo = cuerpoDeLaComidaDiferente(
      { activePlanId: planId, dayTypeId: diaTipoId, mealId: comidaId },
      { descripcion, cantidad: cantidadAproximada, mediaIds, occurredAt: instante ? instante() : ahoraEnElServidor() },
    );
    const r: Resultado<unknown> = await registrarComida(token, `${intentoDeLaComida(token, fecha, comidaId)}|diferente`, cuerpo);
    if (!montada.current) return;
    if (sesionPerdida(r)) return;
    if (r.ok) {
      setEstado({ tipo: 'guardado' });
      return volver();
    }
    // 404 no revelador a una escritura: la pantalla retira el contenido.
    if (accesoRetirado(r)) return;
    if (esIncierto(r)) return setEstado({ tipo: 'error-al-guardar', incierto: true, mensaje: COPY_NUTRICION.noPudimosConfirmar });
    if (r.tipo === 'API' && r.codigo === 'EXECUTION_ALREADY_REGISTERED_INCOMPATIBLY') return setEstado({ tipo: 'error-al-guardar', incierto: false, mensaje: COPY_NUTRICION.yaRegistrada });
    if (r.tipo === 'API' && r.codigo === 'ACTIVE_PLAN_REQUIRED') return setEstado({ tipo: 'error-al-guardar', incierto: false, mensaje: COPY_NUTRICION.planCambio });
    if (r.tipo === 'API' && r.codigo === 'MEDIA_REFERENCE_INVALID') {
      subida.current = null;
      return setEstado({ tipo: 'error-de-la-foto' });
    }
    setEstado({ tipo: 'error-al-guardar', incierto: false, mensaje: COPY_REGISTRO_DE_COMIDAS.noSePudoGuardar });
  }

  const volverAlPlan = () => (hayBorrador(descripcion, cantidadAproximada, foto) ? preguntarAntesDeSalir(queSePierde, volver) : volver());

  if (retirado) {
    return (
      <Aviso tipo="info" titulo={COPY_NUTRICION.planNoDisponible}>
        <Boton texto={COPY_REGISTRO_DE_COMIDAS.irAVinculos} tipo="secundario" onPress={() => ir({ nombre: 'vinculos' })} />
      </Aviso>
    );
  }
  // DL-125: el texto destacado de las fotos, antes de mandar la primera.
  const informacion = informacionDeFotos ? (
    <InformacionDeFotos
      token={token}
      detalle={informacionDeFotos}
      sesionPerdida={sesionPerdida}
      alAceptar={() => {
        setInformacionDeFotos(null);
        void guardar(true);
      }}
      alCerrar={() => {
        setInformacionDeFotos(null);
        setSinAceptarFotos(true);
      }}
    />
  ) : null;
  if (dibujo) {
    return (
      <>
        {dibujo({
          descripcion,
          escribirDescripcion: (t) => {
            setDescripcion(t);
            if (t.trim()) setFaltaContenido(false);
          },
          cantidadAproximada,
          escribirCantidad: setCantidadAproximada,
          foto,
          elegir: (origen) => void elegir(origen),
          quitarFoto,
          avisoDeFoto,
          faltaContenido,
          estado,
          sinAceptarFotos,
          ocupado,
          guardar: (conFoto) => void guardar(conFoto),
          salirSinGuardar: volverAlPlan,
        })}
        {informacion}
      </>
    );
  }
  const origenes = (
    <View style={estilos.origenes}>
      <BotonDeOrigen texto={COPY_REGISTRO_DE_COMIDAS.camara} icono={<IconoDeCamara color={COLOR.acento} />} onPress={() => void elegir('camara')} deshabilitado={ocupado} anchoBase={anchoDeOrigen} />
      <BotonDeOrigen texto={COPY_REGISTRO_DE_COMIDAS.galeria} icono={<IconoDeGaleria color={COLOR.acento} />} onPress={() => void elegir('galeria')} deshabilitado={ocupado} anchoBase={anchoDeOrigen} />
    </View>
  );
  return (
    <View>
      <Titulo>{COPY_REGISTRO_DE_COMIDAS.comiAlgoDiferente}</Titulo>
      <Text style={estilos.contexto}>{`${comida} · ${fechaLarga(fecha)}`}</Text>
      <Parrafo>{COPY_REGISTRO_DE_COMIDAS.podesAgregar}</Parrafo>
      {/* Cómo se registra, en pasos y plegado debajo del título (Dirección, 2026-12-01). */}
      <AyudaEnLaCabecera {...ayudaDeLaComidaDiferente(comida)} />

      <Superficie style={[estilos.cajaDeFoto, foto ? estilos.cajaConFoto : null]} encima={foto ? null : estilos.bordePunteado}>
        {foto ? (
          <>
            <Image source={{ uri: foto.uri }} style={estilos.vistaPrevia} resizeMode="cover" accessible accessibilityRole="image" accessibilityLabel={COPY_REGISTRO_DE_COMIDAS.tuFoto} />
            {reemplazando ? (
              <>
                <Text style={estilos.rotuloDeFoto}>{COPY_REGISTRO_DE_COMIDAS.reemplazarFoto}</Text>
                {origenes}
              </>
            ) : (
              <View style={estilos.origenes}>
                <View style={[estilos.accionDeFoto, { flexBasis: anchoDeAccion }]}>
                  <Boton texto={COPY_REGISTRO_DE_COMIDAS.reemplazarFoto} tipo="secundario" onPress={() => setReemplazando(true)} deshabilitado={ocupado} />
                </View>
                <View style={[estilos.accionDeFoto, { flexBasis: anchoDeAccion }]}>
                  <Boton texto={COPY_REGISTRO_DE_COMIDAS.quitarFoto} tipo="peligroSecundario" onPress={quitarFoto} deshabilitado={ocupado} />
                </View>
              </View>
            )}
          </>
        ) : (
          <>
            <IconoDeCamara color={COLOR.acento} tamano={44} />
            <Text style={estilos.agregarFoto}>{COPY_REGISTRO_DE_COMIDAS.agregarFoto}</Text>
            {origenes}
          </>
        )}
      </Superficie>
      {avisoDeFoto ? <Aviso tipo="error" titulo={avisoDeFoto} /> : null}
      <Parrafo tenue>{COPY_REGISTRO_DE_COMIDAS.fotoPrivada}</Parrafo>

      <Campo
        etiqueta={COPY_REGISTRO_DE_COMIDAS.queComiste}
        value={descripcion}
        onChangeText={(t) => {
          setDescripcion(t);
          if (t.trim()) setFaltaContenido(false);
        }}
        multiline
        maxLength={500}
        editable={!estaOcupado(estado)}
        error={faltaContenido ? COPY_REGISTRO_DE_COMIDAS.hacenFaltaDatos : null}
        // Un cuadro de varias líneas, con el texto arriba: el estilo del campo, más alto.
        style={[ui.entrada, estilos.textoLargo, faltaContenido ? ui.entradaConError : null]}
      />
      <Campo
        etiqueta={COPY_REGISTRO_DE_COMIDAS.cantidadAproximada}
        placeholder={COPY_REGISTRO_DE_COMIDAS.ejemploDeCantidad}
        value={cantidadAproximada}
        onChangeText={setCantidadAproximada}
        maxLength={200}
        editable={!estaOcupado(estado)}
        // De varias líneas: con letra grande, el ejemplo y lo escrito bajan de línea en vez de cortarse.
        multiline
        style={[ui.entrada, estilos.textoMedio]}
      />
      <CajaInformativa titulo={COPY_REGISTRO_DE_COMIDAS.macrosSinCalcular} texto={COPY_REGISTRO_DE_COMIDAS.macrosSinCalcularDetalle} />

      {estado.tipo === 'error-de-la-foto' ? <Aviso tipo="error" titulo={COPY_REGISTRO_DE_COMIDAS.fotoNoSubio} /> : null}
      {sinAceptarFotos && foto ? <Aviso tipo="info" titulo={COPY_EVIDENCIA_VISUAL.sinLaFoto} /> : null}
      {estado.tipo === 'error-al-guardar' ? <Aviso tipo="error" titulo={estado.mensaje} /> : null}
      <Boton texto={textoDelBotonDeGuardar(estado, comida)} onPress={() => void guardar(true)} ocupado={estaOcupado(estado)} deshabilitado={eligiendo} />
      {(estado.tipo === 'error-de-la-foto' || (sinAceptarFotos && foto)) && descripcion.trim() ? <Boton texto={COPY_REGISTRO_DE_COMIDAS.guardarSinLaFoto} tipo="secundario" onPress={() => void guardar(false)} /> : null}
      <Boton texto={COPY_REGISTRO_DE_COMIDAS.volverAlPlan} tipo="secundario" onPress={volverAlPlan} deshabilitado={estaOcupado(estado)} />
      {informacion}
    </View>
  );
}

/** «Cámara» o «Galería»: un botón con su ícono, de 48 dp, que baja de línea entero con letra grande. */
function BotonDeOrigen({ texto, icono, onPress, deshabilitado, anchoBase }: { texto: string; icono: ReactNode; onPress: () => void; deshabilitado: boolean; anchoBase: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={texto}
      {...estadoParaElLector({ disabled: deshabilitado })}
      disabled={deshabilitado}
      onPress={onPress}
      style={({ pressed }) => [estilos.origen, { flexBasis: anchoBase }, deshabilitado && estilos.deshabilitado, pressed && estilos.presionado]}
    >
      {icono}
      <Text style={estilos.textoDeOrigen}>{texto}</Text>
    </Pressable>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  contexto: { fontSize: 15, lineHeight: 21, fontWeight: '700', color: COLOR.acento, marginTop: -6, marginBottom: 4 },
  textoLargo: { minHeight: 96, paddingTop: 12, paddingBottom: 12, textAlignVertical: 'top' },
  textoMedio: { paddingTop: 12, paddingBottom: 12, textAlignVertical: 'top' },
  // La caja de la foto es una superficie de la receta (AV2-24); sin foto, el borde punteado del acento va encima: se toca.
  cajaDeFoto: { alignItems: 'center', gap: 8, borderWidth: 1, borderColor: COLOR.borde, borderRadius: 16, padding: 16, marginVertical: 8 },
  bordePunteado: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: COLOR.acento },
  cajaConFoto: { alignItems: 'stretch' },
  agregarFoto: { fontSize: 18, lineHeight: 24, fontWeight: '800', color: COLOR.acento },
  rotuloDeFoto: { fontSize: 15, fontWeight: '700', color: COLOR.texto, marginTop: 4 },
  vistaPrevia: { alignSelf: 'stretch', aspectRatio: 4 / 3, borderRadius: 12, backgroundColor: COLOR.superficieElevada },
  origenes: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, alignSelf: 'stretch' },
  accionDeFoto: { flexGrow: 1 },
  origen: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLOR.borde,
    backgroundColor: COLOR.superficieElevada,
  },
  textoDeOrigen: { fontSize: 16, fontWeight: '700', color: COLOR.texto },
  deshabilitado: { opacity: 0.6 },
  presionado: { opacity: 0.8 },
}));
