/**
 * APK · Ayuda y contacto (UF-07 de WP-USO-FINAL, DL-169): Perfil → «Ayuda y contacto». El canal de ayuda se lee de la API
 * (API-SOP-01) cada vez que se abre: ninguna dirección viaja dentro de la APK, así que si Dirección la cambia, la app
 * instalada muestra la nueva sin reconstruirse. Cada dirección abre la app de correo del teléfono con un asunto.
 * Sin configuración, dice que el canal todavía no está publicado; sin respuesta, lo dice y ofrece reintentar.
 * `CanalDeContacto` también lo usa Recuperar el acceso, que no tiene sesión, para la recuperación asistida.
 * DL-226: si la app tuvo un problema (se cerró o mostró «Algo salió mal»), «El último problema de la app» lo muestra,
 * sin datos de la persona, con «Copiar» y «Borrar» (src/red-de-errores.tsx).
 */
import { COPY_AYUDA, enlaceDeCorreo, type CanalDeContactoResponse } from '@be/domain';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, Linking, Share, Text } from 'react-native';
import { api } from '../api';
import type { Ir } from '../navegacion';
import { ultimoProblema } from '../red-de-errores';
import { horaDelProblema, textoParaCopiar, TEXTOS_DE_LA_RED, type UltimoProblema } from '../ultimo-problema';
import { usePiezasDelAcceso } from '../piezas-del-acceso';
import { Boton, estilosPorTema, Parrafo, Seccion, Titulo } from '../ui';

type Estado = { readonly tipo: 'cargando' } | { readonly tipo: 'sin-respuesta' } | { readonly tipo: 'listo'; readonly canal: CanalDeContactoResponse['data'] };
const A = COPY_AYUDA;
type TextosDeLaVia = { readonly titulo: string; readonly queEs: string; readonly escribir: string; readonly asunto: string };

export function CanalDeContacto({ soloSoporte = false }: { soloSoporte?: boolean }) {
  // También se ve en Recuperar el acceso, que se dibuja con las piezas de la versión a la vista.
  const { Boton, Parrafo } = usePiezasDelAcceso();
  const [estado, setEstado] = useState<Estado>({ tipo: 'cargando' });
  const leer = useCallback(async () => {
    setEstado({ tipo: 'cargando' });
    const r = await api.consultarCanalDeContacto();
    setEstado(r.ok ? { tipo: 'listo', canal: r.datos.data } : { tipo: 'sin-respuesta' });
  }, []);
  useEffect(() => {
    void leer();
  }, [leer]);

  if (estado.tipo === 'cargando') return <Parrafo tenue>{A.cargando}</Parrafo>;
  if (estado.tipo === 'sin-respuesta') {
    return (
      <>
        <Parrafo tenue icono="info">
          {A.sinRespuesta}
        </Parrafo>
        <Boton texto={A.reintentar} tipo="secundario" onPress={() => void leer()} />
      </>
    );
  }
  const posibles: readonly { readonly textos: TextosDeLaVia; readonly direccion: string | null }[] = [
    { textos: A.soporte, direccion: estado.canal.supportEmail },
    ...(soloSoporte ? [] : [{ textos: A.privacidad, direccion: estado.canal.privacyEmail }]),
  ];
  const vias = posibles.flatMap((v) => (v.direccion ? [{ textos: v.textos, direccion: v.direccion }] : []));
  if (vias.length === 0) return <Parrafo tenue>{A.sinCanal}</Parrafo>;
  return (
    <>
      {vias.map((v) => (
        <ViaDeContacto key={v.textos.titulo} titulo={v.textos.titulo} queEs={v.textos.queEs} direccion={v.direccion} escribir={v.textos.escribir} asunto={v.textos.asunto} />
      ))}
    </>
  );
}

/** Cada vía va en su sección: con el vidrio de la etapa B (DL-170), lo que se toca va sobre una superficie, no suelto sobre el fondo. */
function ViaDeContacto({ titulo, queEs, direccion, escribir, asunto }: { titulo: string; queEs: string; direccion: string; escribir: string; asunto: string }) {
  const { Boton, Parrafo, Seccion } = usePiezasDelAcceso();
  return (
    <Seccion titulo={titulo}>
      <Parrafo>{queEs}</Parrafo>
      <Parrafo tenue>{direccion}</Parrafo>
      <Boton texto={escribir} tipo="secundario" icono="abrir" etiqueta={`${escribir}: ${direccion}`} onPress={() => void Linking.openURL(enlaceDeCorreo(direccion, asunto))} />
    </Seccion>
  );
}

/**
 * DL-226 · «El último problema de la app»: solo si hay uno guardado. El mensaje se puede seleccionar; «Copiar» abre el
 * menú del teléfono para copiarlo o mandarlo (la app no tiene un módulo de portapapeles propio), y «Borrar» lo saca.
 */
function UltimoProblemaDeLaApp() {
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
  const T = TEXTOS_DE_LA_RED;
  async function copiar(p: UltimoProblema) {
    try {
      await Share.share({ message: textoParaCopiar(p) });
    } catch {
      // Sin menú de compartir: el mensaje sigue a la vista y se puede seleccionar y copiar.
    }
  }
  async function borrar() {
    if (!(await ultimoProblema.borrar())) return;
    setProblema(null);
    AccessibilityInfo.announceForAccessibility(T.borrado);
  }
  return (
    <Seccion titulo={T.seccion}>
      <Parrafo>{T.queEs}</Parrafo>
      <Parrafo tenue>{T.cuando(horaDelProblema(problema.momento))}</Parrafo>
      <Text selectable style={estilos.mensaje}>
        {problema.mensaje}
      </Text>
      <Boton texto={T.copiar} tipo="secundario" etiqueta={T.copiarParaLeer} onPress={() => void copiar(problema)} />
      <Boton texto={T.borrar} tipo="secundario" onPress={() => void borrar()} />
    </Seccion>
  );
}

/** `ir` lo usa la versión nueva, que desde la ayuda lleva a donde se hace cada cosa. */
export function PantallaDeAyudaYContacto(_props: { ir?: Ir }) {
  return (
    <>
      <Titulo>{A.titulo}</Titulo>
      <Parrafo>{A.queEs}</Parrafo>
      <CanalDeContacto />
      <UltimoProblemaDeLaApp />
      <Seccion titulo="Lo más común">
        {A.casos.map((c) => (
          <Parrafo key={c.titulo}>
            {c.titulo}: {c.texto}
          </Parrafo>
        ))}
      </Seccion>
    </>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  // El mensaje tal cual se guardó, con letra de ancho fijo: es para quien busca la causa.
  mensaje: { fontSize: 14, lineHeight: 20, color: COLOR.texto, fontFamily: 'monospace', marginVertical: 6 },
}));
