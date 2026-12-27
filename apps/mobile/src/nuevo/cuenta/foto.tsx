/**
 * Tu foto de perfil: se toca para cambiarla (Dirección, 2026-12-04), y una hoja ofrece la cámara, la galería o quitarla, y
 * dice quién la ve.
 *
 * Elegir, recortar, achicar y subir es lo de siempre (`../../foto-de-perfil.tsx`): acá solo cambia cómo se ve. Quitarla
 * pregunta en la misma hoja, sin abrir otra encima. Mientras se elige o se guarda, la hoja no se cierra: si algo falla, se lee
 * ahí mismo.
 */
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { TEXTOS_DE_LA_FOTO as T, TuFotoDePerfil, type FotoParaDibujar } from '../../foto-de-perfil';
import { Boton } from '../boton';
import { Hoja } from '../hoja';
import { Icono } from '../icono';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { useEsCompu } from '../usar-compu';
import { Avatar } from '../perfil/avatar';

export function FotoParaCambiar({ token, identidad, nombre, diametro, conBoton = false }: { readonly token: string; readonly identidad: string; readonly nombre: string | null; readonly diametro: number; /** Con un botón al lado, además de la foto. */ readonly conBoton?: boolean }) {
  const [abierta, setAbierta] = useState(false);
  const [ocupada, setOcupada] = useState(false);
  const [quitando, setQuitando] = useState(false);
  const abrir = () => {
    setQuitando(false);
    setAbierta(true);
  };
  const cerrar = () => {
    if (!ocupada) setAbierta(false);
  };
  const quien = nombre ?? T.tuFoto;
  const insignia = Math.round(diametro * 0.36);
  return (
    <View style={estilos.fila}>
      <Pressable accessibilityRole="button" accessibilityLabel={T.cambiarTuFoto} accessibilityHint={T.abreLasOpciones} onPress={abrir} hitSlop={8} style={({ pressed }) => [{ width: diametro, height: diametro }, pressed && estilos.apretada]}>
        <Avatar token={token} identidad={identidad} nombre={quien} diametro={diametro} />
        <View style={[estilos.insignia, { width: insignia, height: insignia, borderRadius: insignia / 2 }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Icono nombre="camara" tamano={Math.round(insignia * 0.6)} />
        </View>
      </Pressable>
      {conBoton ? (
        <View style={estilos.alLado}>
          <Boton texto="Cambiar la foto" alto="chico" alTocar={abrir} style={estilos.segunElTexto} />
          <Texto clase="nota" color="tenue">
            La ven tus profesionales.
          </Texto>
        </View>
      ) : null}
      <Hoja visible={abierta} titulo={quitando ? T.confirmarQuitar : T.tuFoto} nota={quitando ? 'Quedan tus iniciales en su lugar.' : T.quienLaVe} alCerrar={cerrar}>
        <TuFotoDePerfil
          token={token}
          identidad={identidad}
          nombre={nombre}
          alTerminar={() => {
            setOcupada(false);
            setAbierta(false);
          }}
          alCambiarOcupado={setOcupada}
          dibujo={(p) => <Adentro p={p} token={token} identidad={identidad} nombre={quien} quitando={quitando} setQuitando={setQuitando} />}
        />
      </Hoja>
    </View>
  );
}

function Adentro({ p, token, identidad, nombre, quitando, setQuitando }: { readonly p: FotoParaDibujar; readonly token: string; readonly identidad: string; readonly nombre: string; readonly quitando: boolean; readonly setQuitando: (si: boolean) => void }) {
  const compu = useEsCompu();
  const ocupado = p.haciendo !== 'quieto';
  return (
    <View style={estilos.adentro}>
      <View style={estilos.centro}>
        <Avatar token={token} identidad={identidad} nombre={nombre} diametro={132} />
      </View>
      {p.haciendo === 'guardando' ? (
        <Texto clase="nota" color="tenue" accessibilityLiveRegion="polite">
          {T.guardando}
        </Texto>
      ) : null}
      {p.aviso ? (
        <Texto clase="nota" color={p.aviso.tono === 'mal' ? 'error' : 'tenue'} accessibilityLiveRegion="polite">
          {p.aviso.texto}
        </Texto>
      ) : null}
      {quitando ? (
        <>
          <Boton texto={p.haciendo === 'quitando' ? 'Quitando…' : T.siQuitar} tipo="peligro" alto="grande" ocupado={p.haciendo === 'quitando'} alTocar={p.quitar} />
          <Boton texto="No, dejarla" alto="grande" deshabilitado={ocupado} alTocar={() => setQuitando(false)} />
        </>
      ) : (
        <>
          {/* En una computadora los dos abren la misma ventana para elegir un archivo: va uno solo. */}
          {compu ? null : <Boton texto="Sacar una foto" icono="camara" alto="grande" ocupado={p.haciendo === 'guardando'} deshabilitado={ocupado} alTocar={() => p.elegir('camara')} />}
          <Boton texto={compu ? 'Elegir una foto' : 'Elegir de tus fotos'} icono="imagen" alto="grande" ocupado={compu && p.haciendo === 'guardando'} deshabilitado={ocupado} alTocar={() => p.elegir('galeria')} />
          {p.conFoto ? <Boton texto="Quitarla" tipo="peligro" alto="grande" deshabilitado={ocupado} alTocar={() => setQuitando(true)} /> : null}
        </>
      )}
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  fila: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.normal },
  alLado: { flex: 1, gap: 6, alignItems: 'flex-start' },
  segunElTexto: { alignSelf: 'flex-start' },
  apretada: { opacity: 0.6 },
  insignia: { position: 'absolute', right: -2, bottom: -2, alignItems: 'center', justifyContent: 'center', backgroundColor: C.superficieAlta, borderWidth: 1.5, borderColor: C.bordeBoton },
  adentro: { gap: ESPACIO.chico },
  centro: { alignItems: 'center', paddingVertical: ESPACIO.chico },
}));
