/**
 * «Ayuda y contacto»: dónde se hace cada cosa, lo que más se pregunta, a quién escribirle y el último problema de la app.
 *
 * El canal se lee de la API cada vez: ninguna dirección viaja dentro de la app. Cada una abre el correo del teléfono con un
 * asunto, y se ve escrita y se puede copiar, por si el teléfono no tiene un correo configurado. Sin un correo cargado, ni los casos
 * comunes ni el contacto mandan a escribir: dicen lo que sí se puede hacer.
 */
import { casosDeAyuda, COPY_AYUDA as A, enlaceDeCorreo, type CanalDeContactoResponse } from '@be/domain';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, Linking, Share, View } from 'react-native';
import { api } from '../../api';
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import type { Ir, Ruta } from '../../navegacion';
import { ultimoProblema } from '../../red-de-errores';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { horaDelProblema, textoParaCopiar, TEXTOS_DE_LA_RED as P, type UltimoProblema } from '../../ultimo-problema';
import { Boton } from '../boton';
import { Icono, type NombreDeIconoNuevo } from '../icono';
import { Verificando } from '../inicio/bloques';
import { Plegable } from '../plegable';
import { Aviso, Renglon, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';

/** Lo que más se busca, y la pantalla donde se hace. */
const COMO_SE_HACE: readonly { readonly titulo: string; readonly detalle: string; readonly icono: NombreDeIconoNuevo; readonly ruta: Ruta }[] = [
  { titulo: 'Elegir qué ve cada profesional', detalle: 'En «Quién ve qué», cosa por cosa.', icono: 'ver', ruta: { nombre: 'quien-ve-que' } },
  { titulo: 'Responder un formulario', detalle: 'En «Formularios», con lo que ya contestaste.', icono: 'informacion', ruta: { nombre: 'mis-solicitudes' } },
  { titulo: 'Sumar un profesional', detalle: 'Con el código o el enlace que te pasó.', icono: 'solicitar', ruta: { nombre: 'invitacion' } },
  { titulo: 'Cambiar tu foto, tu nombre o tu teléfono', detalle: 'En «Mis datos», tocando cada uno.', icono: 'persona', ruta: { nombre: 'cuenta', seccion: 'datos' } },
  { titulo: 'Cambiar los colores de la app', detalle: 'En Perfil, abajo: «Cómo se ve y responde».', icono: 'claro', ruta: { nombre: 'perfil' } },
];

export function PantallaDeAyudaYContactoNueva({ ir }: { ir?: Ir }) {
  useTituloFijo(A.titulo, true);
  useAyudaDeLaPantalla(null);
  const { estado, leer } = useElCanal();
  return (
    <View style={estilos.pantalla}>
      {ir ? (
        <Seccion titulo="Cómo se hace" primera style={estilos.deFilas}>
          <View>
            {COMO_SE_HACE.map((c) => (
              <Renglon key={c.titulo} titulo={c.titulo} detalle={c.detalle} antes={<Icono nombre={c.icono} tamano={22} color="tenue" />} alTocar={() => ir(c.ruta)} />
            ))}
          </View>
        </Seccion>
      ) : null}
      <Seccion titulo="Lo más común" style={estilos.deFilas}>
        <View>
          {casosDeAyuda(estado.tipo === 'listo' ? estado.canal : null).map((c) => (
            <Plegable key={c.titulo} titulo={c.titulo}>
              <Texto clase="nota" color="tenue">
                {c.texto}
              </Texto>
              {ir && c.titulo.includes('mis datos') ? <Boton texto="Ir a Tus datos" alto="chico" alTocar={() => ir({ nombre: 'tus-datos' })} style={estilos.segunElTexto} /> : null}
            </Plegable>
          ))}
        </View>
      </Seccion>
      <Contacto estado={estado} leer={leer} />
      <ElUltimoProblema />
    </View>
  );
}

type Canal = { readonly tipo: 'cargando' } | { readonly tipo: 'sin-respuesta' } | { readonly tipo: 'listo'; readonly canal: CanalDeContactoResponse['data'] };

function useElCanal(): { readonly estado: Canal; readonly leer: () => Promise<void> } {
  const [estado, setEstado] = useState<Canal>({ tipo: 'cargando' });
  const leer = useCallback(async () => {
    setEstado({ tipo: 'cargando' });
    const r = await api.consultarCanalDeContacto();
    setEstado(r.ok ? { tipo: 'listo', canal: r.datos.data } : { tipo: 'sin-respuesta' });
  }, []);
  useEffect(() => {
    void leer();
  }, [leer]);
  return { estado, leer };
}

function Contacto({ estado, leer }: { readonly estado: Canal; readonly leer: () => Promise<void> }) {
  const vias =
    estado.tipo === 'listo'
      ? [
          { textos: A.soporte, direccion: estado.canal.supportEmail },
          { textos: A.privacidad, direccion: estado.canal.privacyEmail },
        ].flatMap((v) => (v.direccion ? [{ textos: v.textos, direccion: v.direccion }] : []))
      : [];
  return (
    <Seccion titulo={vias.length > 0 ? 'Escribinos' : 'Contacto'}>
      {estado.tipo === 'cargando' ? <Verificando /> : null}
      {estado.tipo === 'sin-respuesta' ? (
        <Aviso titulo={A.sinRespuesta} icono="info">
          <Boton texto={A.reintentar} alTocar={() => void leer()} />
        </Aviso>
      ) : null}
      {estado.tipo === 'listo' && vias.length === 0 ? (
        <Texto clase="nota" color="tenue">
          {A.sinSoporte}
        </Texto>
      ) : null}
      {vias.length > 0 ? (
        <Texto clase="nota" color="tenue">
          Si es sobre tu cuenta, escribí desde el correo con que entrás a BE: así podemos verificar que sos vos.
        </Texto>
      ) : null}
      {vias.map((v) => (
        <View key={v.textos.titulo} style={estilos.via}>
          <Texto clase="nombre" accessibilityRole="header">
            {v.textos.titulo}
          </Texto>
          <Texto clase="nota" color="tenue">
            {v.textos.queEs}
          </Texto>
          <Texto clase="nota" selectable>
            {v.direccion}
          </Texto>
          <Boton texto={v.textos.escribir} etiqueta={`${v.textos.escribir}: ${v.direccion}`} icono="abrir" alto="chico" alTocar={() => void Linking.openURL(enlaceDeCorreo(v.direccion, v.textos.asunto)).catch(() => undefined)} style={estilos.segunElTexto} />
        </View>
      ))}
    </Seccion>
  );
}

/** DL-226: solo si hay uno guardado. No lleva datos de la persona. */
function ElUltimoProblema() {
  const [problema, setProblema] = useState<UltimoProblema | null>(null);
  useEffect(() => {
    let vigente = true;
    void ultimoProblema.leer().then((p) => {
      if (vigente) setProblema(p);
    });
    return () => {
      vigente = false;
    };
  }, []);
  if (!problema) return null;
  async function copiar(p: UltimoProblema) {
    try {
      await Share.share({ message: textoParaCopiar(p) });
    } catch {
      // Sin menú para compartir: el mensaje sigue a la vista y se puede seleccionar.
    }
  }
  async function borrar() {
    if (!(await ultimoProblema.borrar())) return;
    setProblema(null);
    AccessibilityInfo.announceForAccessibility(P.borrado);
  }
  return (
    <Seccion titulo={P.seccion}>
      <Texto clase="nota" color="tenue">
        {`${P.queEs} ${P.cuando(horaDelProblema(problema.momento))}`}
      </Texto>
      <Texto clase="dato" selectable>
        {problema.mensaje}
      </Texto>
      <View style={estilos.dos}>
        <Boton texto={P.copiar} etiqueta={P.copiarParaLeer} alto="chico" alTocar={() => void copiar(problema)} />
        <Boton texto={P.borrar} etiqueta="Borrar el detalle del problema" alto="chico" alTocar={() => void borrar()} />
      </View>
    </Seccion>
  );
}

const estilos = estilosPorTema((K) => ({
  pantalla: { gap: ESPACIO.grande },
  deFilas: { gap: ESPACIO.minimo },
  via: { gap: ESPACIO.chico, padding: ESPACIO.normal, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: K.linea, backgroundColor: K.superficie },
  segunElTexto: { alignSelf: 'flex-start' },
  dos: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
}));
