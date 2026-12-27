/**
 * Las fotos de chequeo: primero, la misma pose en dos fechas; después, quién las ve y cada chequeo con sus fotos.
 *
 * - **Se comparan de dos formas:** al lado, o una sobre la otra con una cortina que se corre con el dedo.
 * - **No se retoca nada:** ni la luz, ni el tamaño, ni la forma. BE no saca ninguna cuenta de una foto.
 * - **Son de la persona.** Se comparten de a un profesional y se borran de a una o el chequeo entero, con confirmación.
 * - Sacar un chequeo es la captura de siempre (`../../pantallas/fotos-de-chequeo.tsx`), dibujada por `nuevo-chequeo.tsx`.
 */
import { COPY_FOTOS_DE_CHEQUEO as C, NOMBRE_DE_LA_POSE, type ChequeoPropio, type MisFotosDeChequeoResponse, type PoseDeChequeo, type SexoParaLosCalculos } from '@be/domain';
import { useState } from 'react';
import { AccessibilityInfo, Image, Pressable, useWindowDimensions, View } from 'react-native';
import { api } from '../../api';

import { useAccionConfirmada } from '../../dialogo';
import { fechaCivil, fechaCorta } from '../../formato';
import { etiquetaDeLaFoto, quienesLasVen, sexoDeLaGuia } from '../../fotos-de-chequeo-en-el-telefono';
import type { Ir } from '../../navegacion';
import { NuevoChequeo } from '../../pantallas/fotos-de-chequeo';
import { Boton, BotonRedondo } from '../boton';
import { Columnas } from '../columnas';
import { HojaDeConfirmacion } from '../confirmar';
import { Hoja } from '../hoja';
import { Icono } from '../icono';
import type { AlPerderLaSesion } from '../inicio/sesion';
import { Aviso, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';
import { dosFotos, fotosDeLaPose, posesConFotos, type FotoConFecha } from './comparar-fotos';
import { dibujarElChequeo } from './nuevo-chequeo';
import { QuienVeLasFotos } from './quien-ve-las-fotos';

/** Una foto del teléfono parada: tres de ancho por cuatro de alto. */
const PROPORCION = 4 / 3;

export function FotosDeChequeo({
  token,
  datos,
  sexoDelPerfil,
  sesionPerdida,
  recargar,
  ir,
  sacando,
  alSacar,
}: {
  readonly token: string;
  readonly datos: MisFotosDeChequeoResponse['data'];
  /** `undefined` mientras se lee el perfil. */
  readonly sexoDelPerfil: SexoParaLosCalculos | null | undefined;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly recargar: () => void;
  readonly ir: Ir;
  /** Con un chequeo a medio sacar, la pantalla es solo eso: sin pestañas y con su título. Lo lleva quien la contiene. */
  readonly sacando: boolean;
  readonly alSacar: (sacando: boolean) => void;
}) {
  const [aviso, setAviso] = useState<string | null>(null);
  if (sacando) {
    return (
      <NuevoChequeo
        token={token}
        hoy={datos.today}
        sexo={sexoDeLaGuia(sexoDelPerfil)}
        perfilCargando={sexoDelPerfil === undefined}
        sesionPerdida={sesionPerdida}
        dibujo={dibujarElChequeo}
        alTerminar={(guardado) => {
          alSacar(false);
          if (!guardado) return;
          setAviso(C.guardado);
          recargar();
        }}
      />
    );
  }
  const alBorrar = () => {
    setAviso(C.borrado);
    AccessibilityInfo.announceForAccessibility(C.borrado);
    recargar();
  };
  const lasDos = (
    <>
      {aviso ? <Aviso titulo={aviso} icono="tilde" /> : null}
      {datos.checkIns.length > 0 ? <AntesYAhora chequeos={datos.checkIns} /> : null}
      {datos.checkIns.length === 0 ? <Aviso titulo="Tu primer chequeo" texto={C.sinChequeos} icono="camara" /> : null}
    </>
  );
  const elResto = (
    <>
      <Boton texto={C.nuevoChequeo} icono="camara" tipo="principal" alto="grande" alTocar={() => alSacar(true)} />
      <Seccion titulo="Quién las ve">
        <Texto clase="nota" color="tenue">
          {C.privadas}
        </Texto>
        <QuienVeLasFotos token={token} sesionPerdida={sesionPerdida} alCambiar={recargar} mientras={quienesLasVen(datos.sharedWith)} ir={ir} />
      </Seccion>
      {datos.checkIns.length > 0 ? (
        <Seccion titulo="Tus chequeos">
          {datos.checkIns.map((c) => (
            <Chequeo key={c.checkInId} token={token} chequeo={c} sesionPerdida={sesionPerdida} alBorrar={alBorrar} recargar={recargar} />
          ))}
        </Seccion>
      ) : null}
    </>
  );
  return <Columnas primera={lasDos} segunda={elResto} parte="56%" separacion={ESPACIO.normal} />;
}

/** Sin el consentimiento, o con la función apagada: qué pasa y, si se puede, qué hacer. */
export function SinLasFotos({ sinA3, ir }: { readonly sinA3: boolean; readonly ir: Ir }) {
  return <Aviso titulo={sinA3 ? C.necesitaA3 : C.noDisponible} icono="camara">{sinA3 ? <Boton texto="Ir a Privacidad" alTocar={() => ir({ nombre: 'privacidad' })} /> : null}</Aviso>;
}

// ─── Antes y ahora ──────────────────────────────────────────────────────────────────────────────────────────────────

function AntesYAhora({ chequeos }: { chequeos: readonly ChequeoPropio[] }) {
  const poses = posesConFotos(chequeos);
  const [elegida, setElegida] = useState<PoseDeChequeo | null>(null);
  const [cortina, setCortina] = useState(false);
  const [antes, setAntes] = useState<string | null>(null);
  const [ahora, setAhora] = useState<string | null>(null);
  const [ancho, setAncho] = useState(0);
  const pose = elegida !== null && poses.includes(elegida) ? elegida : poses[0]!;
  const fotos = fotosDeLaPose(chequeos, pose);
  const dos = dosFotos(fotos, antes, ahora);
  // La cortina entra entera en la pantalla: para comparar no hay que desplazarse.
  const alto = Math.round(Math.min(ancho * PROPORCION, 440, useWindowDimensions().height / 2));
  return (
    <Seccion titulo="Antes y ahora" primera>
      {poses.length > 1 ? (
        <View style={estilos.botones} accessibilityRole="radiogroup" accessibilityLabel="Qué pose comparar">
          {poses.map((p) => (
            <Boton key={p} texto={NOMBRE_DE_LA_POSE[p]} alto="chico" elegido={p === pose} alTocar={() => setElegida(p)} style={estilos.parejo} />
          ))}
        </View>
      ) : null}
      {dos ? (
        <>
          <View onLayout={(e) => setAncho(Math.round(e.nativeEvent.layout.width))}>
            {cortina && ancho > 0 ? (
              <Cortina ancho={Math.round(alto / PROPORCION)} alto={alto} antes={fotos[dos.antes]!} ahora={fotos[dos.ahora]!} pose={pose} />
            ) : (
              <View style={estilos.dos}>
                <Foto foto={fotos[dos.antes]!} pose={pose} />
                <Foto foto={fotos[dos.ahora]!} pose={pose} />
              </View>
            )}
          </View>
          <View style={estilos.dos}>
            <QueFecha rotulo="Antes" foto={fotos[dos.antes]!} atras={dos.antes > 0 ? () => setAntes(fotos[dos.antes - 1]!.photoId) : null} adelante={dos.antes + 1 < dos.ahora ? () => setAntes(fotos[dos.antes + 1]!.photoId) : null} />
            <QueFecha rotulo="Ahora" foto={fotos[dos.ahora]!} atras={dos.ahora - 1 > dos.antes ? () => setAhora(fotos[dos.ahora - 1]!.photoId) : null} adelante={dos.ahora < fotos.length - 1 ? () => setAhora(fotos[dos.ahora + 1]!.photoId) : null} />
          </View>
          <View style={estilos.botones} accessibilityRole="radiogroup" accessibilityLabel="Cómo compararlas">
            <Boton texto="Al lado" alto="chico" elegido={!cortina} alTocar={() => setCortina(false)} style={estilos.parejo} />
            <Boton texto="Una sobre otra" alto="chico" elegido={cortina} alTocar={() => setCortina(true)} style={estilos.parejo} />
          </View>
        </>
      ) : (
        <>
          <View style={estilos.sola}>
            <Foto foto={fotos[0]!} pose={pose} />
          </View>
          <Texto clase="nota" color="tenue">
            {`Una sola foto en esta pose, del ${fechaCivil(fotos[0]!.fecha)}. Con el próximo chequeo se ven las dos juntas.`}
          </Texto>
        </>
      )}
      <Texto clase="nota" color="tenue">
        {C.consejo}
      </Texto>
    </Seccion>
  );
}

export const Foto = ({ foto, pose }: { foto: FotoConFecha; pose: PoseDeChequeo }) => (
  <Image source={{ uri: api.urlDe(foto.image) }} style={estilos.foto} resizeMode="contain" accessible accessibilityLabel={etiquetaDeLaFoto(pose, fechaCivil(foto.fecha))} accessibilityIgnoresInvertColors />
);

/** Una foto y las flechas para cambiar su fecha, sin pasar de la otra. */
function QueFecha({ rotulo, foto, atras, adelante }: { rotulo: 'Antes' | 'Ahora'; foto: FotoConFecha; atras: (() => void) | null; adelante: (() => void) | null }) {
  const nada = () => undefined;
  return (
    <View style={estilos.fecha}>
      <BotonRedondo icono="izquierda" borde={false} etiqueta={`${rotulo}: una foto más vieja`} alTocar={atras ?? nada} deshabilitado={!atras} />
      <View style={estilos.textoDeLaFecha} accessible accessibilityLiveRegion="polite">
        <Texto clase="nota" color="tenue" maxFontSizeMultiplier={1.5}>
          {rotulo}
        </Texto>
        <Texto clase="notaFuerte" numberOfLines={1} maxFontSizeMultiplier={1.5}>
          {fechaCorta(foto.fecha)}
        </Texto>
      </View>
      <BotonRedondo icono="derecha" borde={false} etiqueta={`${rotulo}: una foto más nueva`} alTocar={adelante ?? nada} deshabilitado={!adelante} />
    </View>
  );
}

/** Las dos fotos en el mismo lugar: a la izquierda de la línea, la de antes; a la derecha, la de ahora. */
export function Cortina({ ancho, alto, antes, ahora, pose }: { ancho: number; alto: number; antes: FotoConFecha; ahora: FotoConFecha; pose: PoseDeChequeo }) {
  const [x, setX] = useState(ancho / 2);
  const correr = (donde: number) => setX(Math.max(0, Math.min(ancho, donde)));
  const entera = { width: ancho, height: alto };
  return (
    <View style={[estilos.cortina, entera]}>
      <Image source={{ uri: api.urlDe(ahora.image) }} style={entera} resizeMode="contain" accessible accessibilityLabel={etiquetaDeLaFoto(pose, fechaCivil(ahora.fecha))} accessibilityIgnoresInvertColors />
      <View style={[estilos.recorte, { width: x, height: alto }]}>
        <Image source={{ uri: api.urlDe(antes.image) }} style={entera} resizeMode="contain" accessible accessibilityLabel={etiquetaDeLaFoto(pose, fechaCivil(antes.fecha))} accessibilityIgnoresInvertColors />
      </View>
      <View pointerEvents="none" style={[estilos.linea, { left: x - 1, height: alto }]} />
      <View pointerEvents="none" style={[estilos.manija, { left: x - 22, top: alto - 42 }]}>
        <Icono nombre="izquierda" tamano={16} color="accion" />
        <Icono nombre="derecha" tamano={16} color="accion" />
      </View>
      <View
        style={estilos.capa}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Correr la línea entre las dos fotos"
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => correr(x + (e.nativeEvent.actionName === 'increment' ? 1 : -1) * ancho * 0.1)}
        onStartShouldSetResponder={() => true}
        // El gesto es de la línea mientras el dedo está sobre la foto: la pantalla no se desplaza a la vez.
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => correr(e.nativeEvent.locationX)}
        onResponderMove={(e) => correr(e.nativeEvent.locationX)}
      />
    </View>
  );
}

// ─── Un chequeo ─────────────────────────────────────────────────────────────────────────────────────────────────────

type FotoDelChequeo = ChequeoPropio['photos'][number];

function Chequeo({ token, chequeo, sesionPerdida, alBorrar, recargar }: { token: string; chequeo: ChequeoPropio; sesionPerdida: AlPerderLaSesion; alBorrar: () => void; recargar: () => void }) {
  const [abierta, setAbierta] = useState<FotoDelChequeo | null>(null);
  // Lo que se va a borrar: una foto o, con `null`, el chequeo entero.
  const [deUna, setDeUna] = useState<FotoDelChequeo | null>(null);
  const accion = useAccionConfirmada({ sesionPerdida, alTerminar: alBorrar, alRecargar: recargar });
  const fecha = fechaCivil(chequeo.takenOn);
  const pedir = (foto: FotoDelChequeo | null) => {
    setAbierta(null);
    setDeUna(foto);
    accion.abrir();
  };
  return (
    <View style={estilos.chequeo}>
      <View style={estilos.cabeza}>
        <View style={estilos.crece}>
          <Texto clase="nombre" accessibilityRole="header">
            {fecha}
          </Texto>
          <Texto clase="nota" color="tenue">
            {C.fotosDelChequeo(chequeo.photos.length)}
          </Texto>
        </View>
        <Boton texto="Borrar" etiqueta={`${C.borrarChequeo} del ${fecha}`} tipo="peligro" alto="chico" alTocar={() => pedir(null)} />
      </View>
      <View style={estilos.miniaturas}>
        {chequeo.photos.map((f) => (
          <Pressable key={f.photoId} accessibilityRole="imagebutton" accessibilityLabel={etiquetaDeLaFoto(f.pose, fecha)} accessibilityHint="Abre la foto grande" onPress={() => setAbierta(f)} style={({ pressed }) => [estilos.miniatura, pressed && estilos.apretada]}>
            <Image source={{ uri: api.urlDe(f.thumbnail) }} style={estilos.imagenChica} resizeMode="cover" accessibilityIgnoresInvertColors />
            <Texto clase="nota" color="tenue" numberOfLines={1}>
              {NOMBRE_DE_LA_POSE[f.pose]}
            </Texto>
          </Pressable>
        ))}
      </View>
      {abierta ? (
        <Hoja visible titulo={etiquetaDeLaFoto(abierta.pose, fecha)} alCerrar={() => setAbierta(null)}>
          <Image source={{ uri: api.urlDe(abierta.image) }} style={estilos.grande} resizeMode="contain" accessible accessibilityLabel={etiquetaDeLaFoto(abierta.pose, fecha)} accessibilityIgnoresInvertColors />
          <Boton texto={C.borrarFoto} tipo="peligro" alTocar={() => pedir(abierta)} />
        </Hoja>
      ) : null}
      <HojaDeConfirmacion
        visible={accion.visible}
        titulo={deUna ? C.confirmarBorrarFoto : C.confirmarBorrarChequeo}
        texto={C.explicarBorrar}
        textoDeConfirmar={C.siBorrar}
        textoMientras="Borrando…"
        enviando={accion.enviando}
        fallo={accion.fallo}
        alVolver={accion.volver}
        alActualizar={accion.actualizar}
        alConfirmar={() => void accion.ejecutar((clave) => (deUna ? api.borrarFotoDeChequeo(token, chequeo.checkInId, deUna.photoId, clave) : api.borrarChequeo(token, chequeo.checkInId, clave)))}
      />
    </View>
  );
}

const estilos = estilosPorTema((C2) => ({
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  parejo: { flexGrow: 1 },
  dos: { flexDirection: 'row', gap: ESPACIO.chico },
  sola: { alignSelf: 'center', flexDirection: 'row', width: '62%' },
  foto: { flex: 1, aspectRatio: 1 / PROPORCION, borderRadius: RADIO.control, backgroundColor: C2.superficie },
  fecha: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  textoDeLaFecha: { alignItems: 'center', flexShrink: 1 },
  cortina: { alignSelf: 'center', borderRadius: RADIO.control, overflow: 'hidden', backgroundColor: C2.superficie },
  recorte: { position: 'absolute', left: 0, top: 0, overflow: 'hidden', backgroundColor: C2.superficie },
  linea: { position: 'absolute', top: 0, width: 2, backgroundColor: C2.accion },
  manija: { position: 'absolute', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', width: 44, height: 32, borderRadius: 16, borderWidth: 2, borderColor: C2.accion, backgroundColor: C2.fondo },
  capa: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  chequeo: { gap: ESPACIO.chico, paddingBottom: ESPACIO.medio },
  cabeza: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio },
  crece: { flex: 1 },
  miniaturas: { flexDirection: 'row', gap: ESPACIO.chico },
  miniatura: { width: 92, gap: 4 },
  imagenChica: { width: 92, height: Math.round(92 * PROPORCION), borderRadius: RADIO.control, backgroundColor: C2.superficie },
  grande: { width: '100%', aspectRatio: 1 / PROPORCION, borderRadius: RADIO.control, backgroundColor: C2.superficie },
  apretada: { opacity: 0.7 },
}));
