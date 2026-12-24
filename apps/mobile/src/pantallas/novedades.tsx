/**
 * APK · Novedades (WP-NOVEDADES-Y-AVISOS, DL-133; RF-061, UC-P30): el centro de novedades de la persona. Se abre desde la
 * campana de la cabecera o al tocar un aviso.
 * - De la más nueva a la más vieja, con «Ver más». Cada una dice qué pasó, quién y cuándo, nunca el contenido: el plan, la
 *   revisión o el vínculo se ven en su pantalla, que vuelve a pedir el acceso.
 * - Tocar una la marca leída (la API registra la primera lectura) y lleva a su pantalla: Nutrición, Entrenamiento o
 *   Vínculos. Una que no tiene pantalla queda leída acá, como la de una revisión cuando la persona no ve sus revisiones en
 *   la app (`revisiones-en-la-app.ts`): su texto suma que la profesional se la comparte por fuera.
 * - DL-213: también se pueden marcar como vistas sin abrirlas. «Marcar todas como vistas», bajo el título, va hasta la
 *   más nueva que se ve (API-NOV-08); la X de cada una sin leer marca solo esa (API-NOV-07). La X es hermana de la
 *   tarjeta, no hija (una hija de un elemento accesible no la alcanza TalkBack), y la tarjeta ofrece la misma acción en
 *   su menú de acciones. Marcada, queda en la lista sin «Sin leer» ni la X, y el punto de la campana baja.
 * - «Sin leer» se dice con palabras, no solo con el color (B10-10 §43).
 * - DL-165, ronda 2.1: una novedad importante (hoy, un profesional que pide ver los hábitos) se destaca con «Importante»,
 *   en palabras y con su ícono, y TalkBack lo lee antes del título. Abre «Mis hábitos», donde se responde.
 * - Si la API no responde, se dice y se puede reintentar: las novedades no se pierden (UC-P30 E03).
 */
import { COPY_NOVEDADES, type Novedad, type Resultado } from '@be/domain';
import { useCallback, useState } from 'react';
import { AccessibilityInfo, Text, View } from 'react-native';
import { api } from '../api';
import { EstadoDeCarga, VerMas } from '../estados';
import { fecha } from '../formato';
import { HoraDeLoQueVes } from '../hora-en-pantalla';
import { eventoDeLaLista } from '../hora-de-lo-que-ves';
import { BotonDeIcono } from '../icono';
import { useMarcaDeLectura } from '../lecturas';
import { useListaPaginada } from '../lista';
import { useSesionPerdida, type Ruta, type Salida } from '../navegacion';
import { cuerpoDeNovedad, etiquetaDeNovedad, hastaDeLaLista, insigniaDeImportancia, marcarVistasEnLaLista, rutaDeNovedad } from '../novedades-en-el-telefono';
import { Aviso, Boton, Insignia, Parrafo, SuperficieTocable, Titulo, estilosPorTema } from '../ui';
import { estadoParaElLector } from '../para-el-lector';

/** A qué pantalla lleva cada novedad, y cuál se destaca: lógica pura, probada en `novedades-en-el-telefono.test.ts`. */
export { rutaDeNovedad } from '../novedades-en-el-telefono';

export function PantallaDeNovedades({
  token,
  salir,
  ir,
  alCambiarSinLeer,
}: {
  token: string;
  salir: (motivo: Salida) => void;
  ir: (r: Ruta) => void;
  /** Avisa a la cabecera cuántas quedan sin leer. */
  alCambiarSinLeer: (n: number) => void;
}) {
  const sesionPerdida = useSesionPerdida(salir);
  const [leidas, setLeidas] = useState<ReadonlyMap<string, Novedad>>(new Map());
  // DL-213: lo marcado como visto en esta pantalla, sobre la lista que llegó (la lectura de BE llega al volver a pedirla).
  const [marcas, setMarcas] = useState<ReadonlyArray<{ readonly cuales: { readonly ids: readonly string[] } | { readonly hasta: string }; readonly momento: string }>>([]);
  const [abriendo, setAbriendo] = useState<string | null>(null);
  const [marcando, setMarcando] = useState<string | null>(null);
  const [problema, setProblema] = useState<string | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);

  const pedir = useCallback(
    async (cursor?: string) => {
      const r = await api.consultarNovedades(token, { cursor, limit: '30' });
      if (r.ok && !cursor) {
        alCambiarSinLeer(r.datos.unreadCount);
        // La lista nueva ya trae las lecturas de BE.
        setMarcas([]);
      }
      return r;
    },
    [token, alCambiarSinLeer],
  );
  const lista = useListaPaginada(pedir, sesionPerdida);
  // PG-09: la lista deja su marca (de cuándo es lo que se ve) y se vuelve a pedir al tirar hacia abajo.
  useMarcaDeLectura(eventoDeLaLista(lista.estado.tipo), lista.recargar);

  async function abrir(n: Novedad) {
    if (abriendo || marcando) return;
    setAbriendo(n.newsId);
    setProblema(null);
    setHecho(null);
    const r: Resultado<{ data: Novedad }> = await api.abrirNovedad(token, n.newsId);
    setAbriendo(null);
    if (sesionPerdida(r)) return;
    if (!r.ok) {
      setProblema(COPY_NOVEDADES.errorAlCargar);
      return;
    }
    if (!n.readAt) alCambiarSinLeer(Math.max(0, sinLeer - 1));
    setLeidas((m) => new Map(m).set(n.newsId, r.datos.data));
    const destino = rutaDeNovedad(r.datos.data);
    if (destino) ir(destino);
  }

  /** DL-213: marcar como vista una (la X) o todas hasta la más nueva que se ve. Un fallo se dice y no cambia nada. */
  async function marcar(cuales: { readonly ids: readonly string[] } | { readonly hasta: string }) {
    if (abriendo || marcando) return;
    setMarcando('ids' in cuales ? (cuales.ids[0] ?? 'todas') : 'todas');
    setProblema(null);
    setHecho(null);
    const r = 'ids' in cuales ? await api.marcarNovedadesVistas(token, cuales.ids) : await api.marcarTodasLasNovedadesVistas(token, cuales.hasta);
    setMarcando(null);
    if (sesionPerdida(r)) return;
    if (!r.ok) {
      setProblema(COPY_NOVEDADES.noSePudoMarcar);
      AccessibilityInfo.announceForAccessibility(COPY_NOVEDADES.noSePudoMarcar);
      return;
    }
    setMarcas((m) => [...m, { cuales, momento: new Date().toISOString() }]);
    alCambiarSinLeer(r.datos.data.unreadCount);
    const texto = COPY_NOVEDADES.marcadas(Math.max(1, r.datos.data.marked));
    // Una sola: la tarjeta lo dice al perder «Sin leer»; todas, con una línea que TalkBack también lee.
    if ('hasta' in cuales) setHecho(texto);
    AccessibilityInfo.announceForAccessibility(texto);
  }

  const llegadas = lista.estado.tipo === 'listo' ? lista.estado.items.map((n) => leidas.get(n.newsId) ?? n) : [];
  const items = marcas.reduce<Novedad[]>((acc, m) => marcarVistasEnLaLista(acc, m.cuales, m.momento), llegadas);
  const sinLeer = items.filter((n) => !n.readAt).length;
  const hasta = hastaDeLaLista(items);

  return (
    <>
      <Titulo>{COPY_NOVEDADES.titulo}</Titulo>
      <HoraDeLoQueVes />
      {hasta ? (
        <View style={estilos.marcarTodas}>
          <Boton tipo="secundario" texto={COPY_NOVEDADES.marcarTodas} icono="tilde" ocupado={marcando === 'todas'} onPress={() => void marcar({ hasta })} />
        </View>
      ) : null}
      {hecho ? <Parrafo tenue>{hecho}</Parrafo> : null}
      <EstadoDeCarga estado={lista.estado} onReintentar={lista.recargar} />
      {lista.estado.tipo === 'listo' && items.length === 0 ? <Parrafo>{COPY_NOVEDADES.vacio}</Parrafo> : null}
      {problema ? <Aviso tipo="error" titulo={problema} /> : null}
      {items.map((n) => {
        const conX = !n.readAt;
        return (
          <View key={n.newsId} style={estilos.envoltorio}>
            <SuperficieTocable
              accessibilityRole="button"
              accessibilityLabel={etiquetaDeNovedad(n, fecha(n.occurredAt ?? n.recordedAt))}
              {...estadoParaElLector({ busy: abriendo === n.newsId || marcando === n.newsId })}
              accessibilityActions={conX ? [{ name: 'marcar', label: COPY_NOVEDADES.marcarComoVista }] : undefined}
              onAccessibilityAction={(e) => {
                if (e.nativeEvent.actionName === 'marcar') void marcar({ ids: [n.newsId] });
              }}
              onPress={() => void abrir(n)}
              style={[estilos.novedad, conX && estilos.conX]}
              encima={(presionada) => [!n.readAt && estilos.sinLeer, insigniaDeImportancia(n) !== null && estilos.importante, presionada && estilos.presionada]}
            >
              <View style={estilos.encabezado}>
                <Text style={estilos.titulo}>{n.title}</Text>
                {insigniaDeImportancia(n) ? <Insignia texto={insigniaDeImportancia(n)!} icono="aviso" /> : null}
                {n.readAt ? null : <Insignia texto={COPY_NOVEDADES.noLeida} />}
              </View>
              <Text style={estilos.cuerpo}>{cuerpoDeNovedad(n)}</Text>
              <Text style={estilos.fecha}>{abriendo === n.newsId ? 'Abriendo…' : fecha(n.occurredAt ?? n.recordedAt)}</Text>
            </SuperficieTocable>
            {conX ? (
              <View style={estilos.x}>
                <BotonDeIcono
                  nombre="cerrar"
                  tono="tenue"
                  etiqueta={COPY_NOVEDADES.marcarComoVistaDe(n.title)}
                  deshabilitado={marcando !== null || abriendo !== null}
                  onPress={() => void marcar({ ids: [n.newsId] })}
                />
              </View>
            ) : null}
          </View>
        );
      })}
      <VerMas estado={lista.estado} onVerMas={lista.verMas} />
    </>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  marcarTodas: { alignItems: 'flex-start', marginBottom: 4 },
  envoltorio: { position: 'relative', marginBottom: 10 },
  novedad: { borderWidth: 1, borderColor: COLOR.borde, borderRadius: 12, padding: 14, minHeight: 48 },
  // Lugar para la X (48 dp) arriba a la derecha, sin que el título pase por debajo.
  conX: { paddingRight: 52 },
  x: { position: 'absolute', top: 2, right: 2 },
  sinLeer: { borderColor: COLOR.acento },
  // Importante: el borde más grueso acompaña a la palabra «Importante»; no la reemplaza.
  importante: { borderWidth: 2, borderColor: COLOR.acento },
  presionada: { opacity: 0.7 },
  encabezado: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  titulo: { fontSize: 16, fontWeight: '700', color: COLOR.texto, flexShrink: 1 },
  cuerpo: { fontSize: 15, lineHeight: 21, color: COLOR.texto },
  fecha: { fontSize: 13, color: COLOR.tenue, marginTop: 6 },
}));
