/**
 * «Novedades»: qué pasó, quién y cuándo, por día. Nunca el contenido: el plan o el formulario se ven en su pantalla, que
 * vuelve a pedir el acceso.
 *
 * - **Tocar una la marca vista y lleva a su pantalla.** Si no tiene adónde llevar, no lleva flecha.
 * - **El ícono dice de qué es.** «Sin leer» e «Importante» van con palabras; el ámbar es solo de lo que pide otra persona.
 * - **Marcar una sin abrirla** es el botón de al lado, que no va adentro de la fila (el lector no lo alcanzaría); la fila
 *   ofrece lo mismo en su menú de acciones. «Marcar todas» llega hasta la más nueva que se ve.
 * - Las reglas son las de siempre (`../../novedades-en-el-telefono.ts`).
 */
import { COPY_NOVEDADES as N, type Novedad, type Resultado } from '@be/domain';
import { useCallback, useState } from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';
import { api } from '../../api';
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import { useDiaDeLaApi } from '../../dia-de-la-api';
import { fecha } from '../../formato';
import { eventoDeLaLista } from '../../hora-de-lo-que-ves';
import { useMarcaDeLectura } from '../../lecturas';
import { useListaPaginada } from '../../lista';
import { useSesionPerdida, type Ir, type Salida } from '../../navegacion';
import { cuerpoDeNovedad, etiquetaDeNovedad, hastaDeLaLista, marcarVistasEnLaLista } from '../../novedades-en-el-telefono';
import { estadoParaElLector } from '../../para-el-lector';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { Boton, BotonRedondo } from '../boton';
import { Icono } from '../icono';
import { MientrasLlega, VerMas } from '../lista-larga';
import { Aviso, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema, RADIO, TOQUE } from '../tema';
import { Texto } from '../texto';
import { cuandoFue, iconoDeNovedad, novedadesPorDia, pideAlgo, rutaDeLaNovedad } from './cuenta';

type Cuales = { readonly ids: readonly string[] } | { readonly hasta: string };

export function PantallaDeNovedadesNueva({ token, salir, ir, alCambiarSinLeer }: { token: string; salir: (motivo: Salida) => void; ir: Ir; /** Avisa a la cabecera cuántas quedan sin leer. */ alCambiarSinLeer: (n: number) => void }) {
  const sesionPerdida = useSesionPerdida(salir);
  useTituloFijo(N.titulo, true);
  useAyudaDeLaPantalla(null);
  const hoy = useDiaDeLaApi();
  const [leidas, setLeidas] = useState<ReadonlyMap<string, Novedad>>(new Map());
  // Lo marcado acá, sobre la lista que llegó: la próxima lectura ya lo trae.
  const [marcas, setMarcas] = useState<readonly { readonly cuales: Cuales; readonly momento: string }[]>([]);
  const [abriendo, setAbriendo] = useState<string | null>(null);
  const [marcando, setMarcando] = useState<string | null>(null);
  const [problema, setProblema] = useState<string | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);

  const pedir = useCallback(
    async (cursor?: string) => {
      const r = await api.consultarNovedades(token, { cursor, limit: '30' });
      if (r.ok && !cursor) {
        alCambiarSinLeer(r.datos.unreadCount);
        setMarcas([]);
      }
      return r;
    },
    [token, alCambiarSinLeer],
  );
  const lista = useListaPaginada(pedir, sesionPerdida);
  useMarcaDeLectura(eventoDeLaLista(lista.estado.tipo), lista.recargar);

  const llegadas = lista.estado.tipo === 'listo' ? lista.estado.items.map((n) => leidas.get(n.newsId) ?? n) : [];
  const items = marcas.reduce<Novedad[]>((acc, m) => marcarVistasEnLaLista(acc, m.cuales, m.momento), llegadas);
  const sinLeer = items.filter((n) => !n.readAt).length;
  const hasta = hastaDeLaLista(items);

  async function abrir(n: Novedad) {
    if (abriendo || marcando) return;
    setAbriendo(n.newsId);
    setProblema(null);
    setHecho(null);
    const r: Resultado<{ data: Novedad }> = await api.abrirNovedad(token, n.newsId);
    setAbriendo(null);
    if (sesionPerdida(r)) return;
    if (!r.ok) return setProblema(r.tipo === 'RED' ? 'No hay conexión: no pudimos abrirla. Probá de nuevo.' : 'No pudimos abrirla. Probá de nuevo.');
    if (!n.readAt) alCambiarSinLeer(Math.max(0, sinLeer - 1));
    setLeidas((m) => new Map(m).set(n.newsId, r.datos.data));
    const destino = rutaDeLaNovedad(r.datos.data);
    if (destino) ir(destino);
  }

  async function marcar(cuales: Cuales) {
    if (abriendo || marcando) return;
    setMarcando('ids' in cuales ? (cuales.ids[0] ?? 'todas') : 'todas');
    setProblema(null);
    setHecho(null);
    const r = 'ids' in cuales ? await api.marcarNovedadesVistas(token, cuales.ids) : await api.marcarTodasLasNovedadesVistas(token, cuales.hasta);
    setMarcando(null);
    if (sesionPerdida(r)) return;
    if (!r.ok) {
      setProblema(N.noSePudoMarcar);
      AccessibilityInfo.announceForAccessibility(N.noSePudoMarcar);
      return;
    }
    setMarcas((m) => [...m, { cuales, momento: new Date().toISOString() }]);
    alCambiarSinLeer(r.datos.data.unreadCount);
    const texto = N.marcadas(Math.max(1, r.datos.data.marked));
    // Una sola: se ve en su fila. Todas: además, una línea.
    if ('hasta' in cuales) setHecho(texto);
    AccessibilityInfo.announceForAccessibility(texto);
  }

  return (
    <View style={estilos.pantalla}>
      {hasta ? <Boton texto={N.marcarTodas} icono="tilde" alto="chico" ocupado={marcando === 'todas'} deshabilitado={abriendo !== null || marcando !== null} alTocar={() => void marcar({ hasta })} style={estilos.segunElTexto} /> : null}
      {hecho ? (
        <Texto clase="nota" color="tenue">
          {hecho}
        </Texto>
      ) : null}
      {problema ? <Aviso titulo={problema} icono="aviso" /> : null}
      <MientrasLlega estado={lista.estado} recargar={lista.recargar} />
      {lista.estado.tipo === 'listo' && items.length === 0 ? (
        <Texto clase="lectura" color="tenue">
          {N.vacio}
        </Texto>
      ) : null}
      {novedadesPorDia(items, hoy).map((d, i) => (
        <Seccion key={d.dia} titulo={d.titulo} primera={i === 0} style={estilos.deFilas}>
          <View>
            {d.items.map((n) => (
              <UnaNovedad key={n.newsId} n={n} abriendo={abriendo === n.newsId} marcando={marcando === n.newsId} quieta={abriendo !== null || marcando !== null} alAbrir={() => void abrir(n)} alMarcar={() => void marcar({ ids: [n.newsId] })} />
            ))}
          </View>
        </Seccion>
      ))}
      <VerMas estado={lista.estado} verMas={lista.verMas} />
    </View>
  );
}

function UnaNovedad({ n, abriendo, marcando, quieta, alAbrir, alMarcar }: { readonly n: Novedad; readonly abriendo: boolean; readonly marcando: boolean; readonly quieta: boolean; readonly alAbrir: () => void; readonly alMarcar: () => void }) {
  const nueva = !n.readAt;
  const pide = pideAlgo(n);
  const lleva = rutaDeLaNovedad(n) !== null;
  return (
    <View style={[estilos.fila, nueva && estilos.nueva, nueva && pide && estilos.pide]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={etiquetaDeNovedad(n, fecha(n.occurredAt ?? n.recordedAt))}
        {...estadoParaElLector({ busy: abriendo || marcando }, 'button')}
        accessibilityActions={nueva ? [{ name: 'marcar', label: N.marcarComoVista }] : undefined}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'marcar') alMarcar();
        }}
        onPress={alAbrir}
        style={({ pressed }) => [estilos.novedad, pressed && estilos.apretada]}
      >
        <Icono nombre={iconoDeNovedad(n)} tamano={22} color={nueva && pide ? 'senal' : 'tenue'} />
        <View style={estilos.textos}>
          {nueva || pide ? (
            <Texto clase="notaFuerte" color={nueva ? 'tinta' : 'tenue'}>
              {[nueva ? N.noLeida : null, pide ? N.importante : null].filter(Boolean).join(' · ')}
            </Texto>
          ) : null}
          <Texto clase="nombre">{n.title}</Texto>
          <Texto clase="nota" color="tenue">
            {cuerpoDeNovedad(n)}
          </Texto>
          <Texto clase="dato" color="tenue">
            {abriendo ? 'Abriendo…' : cuandoFue(n)}
          </Texto>
        </View>
        {lleva && !nueva ? <Icono nombre="derecha" tamano={18} color="tenue" /> : null}
      </Pressable>
      {nueva ? <BotonRedondo icono="tilde" etiqueta={N.marcarComoVistaDe(n.title)} deshabilitado={quieta} alTocar={alMarcar} /> : null}
    </View>
  );
}

const estilos = estilosPorTema((K) => ({
  pantalla: { gap: ESPACIO.normal },
  segunElTexto: { alignSelf: 'flex-start' },
  deFilas: { gap: ESPACIO.chico },
  fila: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico, borderTopWidth: 1, borderTopColor: K.suave },
  // La que falta leer, en su caja; la leída, una fila más.
  nueva: { marginTop: ESPACIO.chico, paddingHorizontal: ESPACIO.medio, borderRadius: RADIO.tarjeta, borderWidth: 1, borderTopColor: K.lineaFuerte, borderColor: K.lineaFuerte, backgroundColor: K.superficie },
  pide: { borderColor: K.senalBorde, borderTopColor: K.senalBorde, backgroundColor: K.senalVelo },
  novedad: { flex: 1, minHeight: Math.max(TOQUE, 64), flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, paddingVertical: ESPACIO.medio },
  textos: { flex: 1, gap: 2 },
  apretada: { opacity: 0.6 },
}));
