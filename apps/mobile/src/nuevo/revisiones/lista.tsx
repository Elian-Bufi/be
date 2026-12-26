/**
 * Tus revisiones: la última, lo que viene y las anteriores, de las dos áreas juntas. La pestaña de Evolución y las entradas de
 * Nutrición y de Entrenamiento muestran lo mismo; desde un área se abre con esa elegida.
 *
 * - **La línea** muestra qué períodos se miraron y dónde cae la próxima: es la historia de la persona, no una cuenta.
 * - **Una fecha que pasó sin revisión no es algo de la persona,** y se dice.
 * - Si una de las dos áreas no se pudo leer, se ve la otra y se dice cuál falta.
 */
import { COPY_REVISIONES_PROPIAS, type Resultado } from '@be/domain';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import { useDiaDeLaApi } from '../../dia-de-la-api';
import { fechaCivilDeUnInstante, fechaCorta } from '../../formato';
import { eventoDeLaLista } from '../../hora-de-lo-que-ves';
import { useMarcaDeLectura } from '../../lecturas';
import { useListaPaginada } from '../../lista';
import { useSesionPerdida, type Ir, type Salida } from '../../navegacion';
import { cambiaElPlan, tarjetaDeRevision } from '../../revision-en-tarjeta';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { Boton } from '../boton';
import { Columnas } from '../columnas';
import { Icono, type NombreDeIconoNuevo } from '../icono';
import { faltaElA3, SinA3, Verificando } from '../inicio/bloques';
import { NoLlego, VerMas } from '../lista-larga';
import { Avatar } from '../perfil/avatar';
import { Aviso, Seccion } from '../tarjeta';
import { COLOR, ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';
import { useEsCompu } from '../usar-compu';
import { AroChico } from './aro';
import { pedirRevisiones, useDiasConRegistro, type AlPerderLaSesion, type PaginaDeRevisiones } from './lecturas';
import { componerLaLinea, lasQueYaTienenOrden } from './linea';
import { cuandoEs, LO_QUE_DECIDIO, loQueViene, NOMBRE_DEL_AREA, type AreaDeLaRevision, type EnLaLista, type LoQueViene } from './relato';

const AREAS = ['NUTRICION', 'ENTRENAMIENTO'] as const;
type Filtro = AreaDeLaRevision | 'TODAS';

const colorDelArea = (area: AreaDeLaRevision): string => (area === 'NUTRICION' ? COLOR.nutricion2 : COLOR.entrenamiento2);

export const AYUDA_DE_LAS_REVISIONES = {
  titulo: 'Tus revisiones',
  pasos: [
    { titulo: 'Qué son', texto: 'Cada tanto tu profesional mira tus registros de un período, decide cómo sigue tu plan y te cuenta por qué.' },
    { titulo: 'La línea', texto: 'Cada tramo es un período que miró, y el círculo, la revisión que hizo. Lleno, cambió tu plan; vacío, lo dejó igual; punteado, la próxima fecha. La raya celeste es hoy.' },
    { titulo: 'Por área', texto: 'Las de Nutrición van en verde y las de Entrenamiento, en azul: cada profesional registra las suyas.' },
  ],
} as const;

/** La pantalla suelta, a la que se llega desde Nutrición, Entrenamiento o al volver de una revisión. */
export function PantallaDeRevisionesNueva({ token, area, salir, ir }: { token: string; area: AreaDeLaRevision; salir: (m: Salida) => void; ir: Ir }) {
  const sesionPerdida = useSesionPerdida(salir);
  useTituloFijo(COPY_REVISIONES_PROPIAS.titulo, true);
  useAyudaDeLaPantalla(AYUDA_DE_LAS_REVISIONES);
  return <ListaDeRevisiones token={token} area={area} sesionPerdida={sesionPerdida} ir={ir} />;
}

function useLasDeUnArea(token: string, area: AreaDeLaRevision, sesionPerdida: AlPerderLaSesion) {
  const [sinA3, setSinA3] = useState(false);
  const pedir = useCallback(
    async (cursor?: string): Promise<Resultado<PaginaDeRevisiones>> => {
      const r = await pedirRevisiones(token, area, cursor);
      setSinA3(faltaElA3(r));
      return r;
    },
    [token, area],
  );
  return { area, sinA3, ...useListaPaginada(pedir, sesionPerdida) };
}

export function ListaDeRevisiones({ token, area, sesionPerdida, ir }: { readonly token: string; readonly area?: AreaDeLaRevision; readonly sesionPerdida: AlPerderLaSesion; readonly ir: Ir }) {
  const hoy = useDiaDeLaApi();
  const [filtro, setFiltro] = useState<Filtro>(area ?? 'TODAS');
  const nutricion = useLasDeUnArea(token, 'NUTRICION', sesionPerdida);
  const entrenamiento = useLasDeUnArea(token, 'ENTRENAMIENTO', sesionPerdida);
  const listas = [nutricion, entrenamiento];
  const cargando = listas.some((l) => l.estado.tipo === 'cargando');
  const recargar = async () => void (await Promise.all(listas.map((l) => l.recargar())));
  useMarcaDeLectura(eventoDeLaLista(cargando ? 'cargando' : listas.some((l) => l.estado.tipo === 'listo') ? 'listo' : 'error'), recargar);
  if (cargando) return <Verificando />;
  if (listas.some((l) => l.sinA3)) return <SinA3 texto={COPY_REVISIONES_PROPIAS.sinA3} ir={ir} />;
  const conError = listas.filter((l) => l.estado.tipo === 'error');
  if (conError.length === listas.length) return <NoLlego sinConexion={conError.some((l) => l.estado.tipo === 'error' && l.estado.sinConexion)} reintentar={() => void recargar()} />;

  const leidas = listas.map((l) => ({
    items: l.estado.tipo === 'listo' ? l.estado.items.map((r): EnLaLista => ({ area: l.area, r })) : [],
    faltan: l.estado.tipo === 'listo' && l.estado.siguiente !== null,
    lista: l,
  }));
  const conAlgo = leidas.filter((l) => l.items.length > 0).map((l) => l.lista.area);
  // Con revisiones de una sola área no hay nada que elegir, y la elegida siempre tiene alguna.
  const elegido: Filtro = filtro !== 'TODAS' && conAlgo.length > 1 ? filtro : 'TODAS';
  const queSeVen = leidas.filter((l) => elegido === 'TODAS' || l.lista.area === elegido);
  const visibles = lasQueYaTienenOrden(queSeVen);
  const [ultima, ...anteriores] = visibles;
  const viene = loQueViene(visibles, hoy);
  const quedan = queSeVen.filter((l) => l.faltan).map((l) => l.lista);
  const pideMas = quedan.find((l) => l.estado.tipo === 'listo' && l.estado.mas !== 'libre') ?? quedan[0];
  const abrir = (x: EnLaLista) => ir({ nombre: 'revision', area: x.area, id: x.r.reviewId });

  const avisos = conError.map((l) => (
    <Aviso key={l.area} titulo={`No pudimos traer las de ${NOMBRE_DEL_AREA[l.area]}`} icono="info">
      <Boton texto="Reintentar" alto="chico" alTocar={() => void l.recargar()} />
    </Aviso>
  ));
  if (!ultima) {
    return (
      <View style={estilos.columna}>
        {avisos}
        {conError.length === 0 ? <Aviso titulo={COPY_REVISIONES_PROPIAS.vacio} texto="Cuando tu profesional mire un período de tus registros y decida cómo sigue tu plan, lo vas a ver acá, con sus gráficos." icono="revision" /> : null}
      </View>
    );
  }
  return (
    <View style={estilos.columna}>
      {conAlgo.length > 1 ? (
        <View style={estilos.botones} accessibilityRole="radiogroup" accessibilityLabel="De qué área">
          <Boton texto="Todas" alto="chico" elegido={elegido === 'TODAS'} alTocar={() => setFiltro('TODAS')} />
          {AREAS.map((a) => (
            <Boton key={a} texto={NOMBRE_DEL_AREA[a]} alto="chico" elegido={elegido === a} alTocar={() => setFiltro(a)} />
          ))}
        </View>
      ) : null}
      {avisos}
      <Columnas
        parte="52%"
        separacion={ESPACIO.normal}
        primera={
          <>
            <LaUltima token={token} x={ultima} sesionPerdida={sesionPerdida} alAbrir={() => abrir(ultima)} />
            <LoQueSigue viene={viene} />
          </>
        }
        segunda={
          <>
            <LaLinea lista={visibles} viene={viene} hoy={hoy} />
            {anteriores.length > 0 ? (
              <Seccion titulo="Las anteriores">
                {anteriores.map((x) => (
                  <UnaDeAntes key={x.r.reviewId} x={x} alAbrir={() => abrir(x)} />
                ))}
              </Seccion>
            ) : null}
            {pideMas ? <VerMas estado={pideMas.estado} verMas={async () => void (await Promise.all(quedan.map((l) => l.verMas())))} /> : null}
          </>
        }
      />
    </View>
  );
}

/** De qué área es y cuándo se registró. */
function DeQueArea({ x }: { x: EnLaLista }) {
  return (
    <View style={estilos.area}>
      <View style={[estilos.cuadrado, { backgroundColor: colorDelArea(x.area) }]} />
      <Texto clase="nota" color="tenue">{`${NOMBRE_DEL_AREA[x.area]} · ${fechaCorta(fechaCivilDeUnInstante(x.r.recordedAt))}`}</Texto>
    </View>
  );
}

const fraseDe = (x: EnLaLista): string => `${LO_QUE_DECIDIO[x.r.result].antes} ${LO_QUE_DECIDIO[x.r.result].realce}`;

/** La última: su período en un aro, qué se decidió y lo primero que dice. */
function LaUltima({ token, x, sesionPerdida, alAbrir }: { token: string; x: EnLaLista; sesionPerdida: AlPerderLaSesion; alAbrir: () => void }) {
  const dias = useDiasConRegistro(token, x.area, x.r.period, sesionPerdida);
  const t = tarjetaDeRevision(x.r);
  return (
    <View style={estilos.ultima}>
      <View style={estilos.cabeza}>
        <AroChico lado={108} area={x.area} periodo={x.r.period} dias={dias}>
          <Avatar token={token} identidad={x.r.author.identityId} nombre={x.r.author.displayName} diametro={72} />
        </AroChico>
        <View style={estilos.textos}>
          <DeQueArea x={x} />
          <Texto clase="pantalla" accessibilityRole="header">
            {fraseDe(x)}
          </Texto>
          <Texto clase="nota" color="tenue">
            {x.r.author.displayName}
          </Texto>
        </View>
      </View>
      {t.observo ? (
        <Texto clase="lectura" numberOfLines={3}>
          {t.observo}
        </Texto>
      ) : null}
      {t.aplicacion ? (
        <Texto clase="nota" color="tenue">
          {t.aplicacion}
        </Texto>
      ) : null}
      <Boton texto="Ver la revisión" tipo="principal" icono="derecha" iconoAlFinal etiqueta={t.paraLeer} alTocar={alAbrir} />
    </View>
  );
}

/** Cuándo es la próxima, por área. */
function LoQueSigue({ viene }: { viene: readonly LoQueViene[] }) {
  if (viene.length === 0) return null;
  return (
    <Seccion titulo="Lo que viene">
      {viene.map((v) => (
        <View key={v.area} style={estilos.fila} accessible accessibilityLabel={`${NOMBRE_DEL_AREA[v.area]}, con ${v.profesional}: ${fechaCorta(v.fecha)}, ${cuandoEs(v.faltan)}`}>
          <View style={[estilos.cuadrado, { backgroundColor: colorDelArea(v.area) }]} />
          <View style={estilos.textos}>
            <Texto clase="nombre">{NOMBRE_DEL_AREA[v.area]}</Texto>
            <Texto clase="nota" color="tenue" numberOfLines={1}>
              {v.profesional}
            </Texto>
          </View>
          <View style={estilos.fecha}>
            <Texto clase="nombre">{fechaCorta(v.fecha)}</Texto>
            <Texto clase="nota" color="tenue">
              {cuandoEs(v.faltan)}
            </Texto>
          </View>
        </View>
      ))}
      {viene.some((v) => v.faltan < 0) ? (
        <Texto clase="nota" color="tenue">
          Si una fecha pasó, no es algo que tengas que resolver vos: la revisión la hace tu profesional.
        </Texto>
      ) : null}
    </Seccion>
  );
}

/** Cada área: su nombre arriba y su línea abajo. */
const CARRIL = 50;
const NOMBRE = 20;
const BARRA = 6;
const RADIO_DEL_CIRCULO = 6;

/** Los períodos que se miraron y la próxima fecha, un renglón por área. */
function LaLinea({ lista, viene, hoy }: { lista: readonly EnLaLista[]; viene: readonly LoQueViene[]; hoy: string }) {
  const compu = useEsCompu();
  const [ancho, setAncho] = useState(0);
  const l = componerLaLinea({ lista, viene, hoy, ancho });
  const alto = (l?.carriles.length ?? new Set(lista.map((x) => x.area)).size) * CARRIL + 8;
  const tramos = l?.carriles.flatMap((c) => c.tramos) ?? [];
  const signos: { clave: string; texto: string; lleno: boolean; punteado: boolean }[] = [
    ...(tramos.some((t) => t.cambio) ? [{ clave: 'cambio', texto: 'Cambió tu plan', lleno: true, punteado: false }] : []),
    ...(tramos.some((t) => !t.cambio) ? [{ clave: 'igual', texto: 'Siguió igual', lleno: false, punteado: false }] : []),
    ...(l?.carriles.some((c) => c.proxima) ? [{ clave: 'proxima', texto: 'La próxima', lleno: false, punteado: true }] : []),
  ];
  const deCada = AREAS.flatMap((a) => {
    const suyas = lista.filter((x) => x.area === a);
    return suyas.length > 0 ? [`${NOMBRE_DEL_AREA[a]}: ${suyas.length === 1 ? 'una revisión' : `${suyas.length} revisiones`}`] : [];
  });
  return (
    <Seccion titulo="En el tiempo" primera={compu}>
      <View onLayout={(e) => setAncho(Math.round(e.nativeEvent.layout.width))} style={{ height: alto + 20 }} accessible accessibilityRole="image" accessibilityLabel={`${deCada.join('. ')}.`}>
        {l ? (
          <>
            <Svg width={ancho} height={alto}>
              {l.meses.map((m) => (
                <Line key={m.fecha} x1={m.x} x2={m.x} y1={0} y2={alto} stroke={COLOR.suave} strokeWidth={1} />
              ))}
              {l.carriles.map((c, i) => {
                const y = i * CARRIL + NOMBRE + (CARRIL - NOMBRE) / 2;
                const color = colorDelArea(c.area);
                return [
                  ...c.tramos.map((t) => <Rect key={t.id} x={t.x0} y={y - BARRA / 2} width={t.x1 - t.x0} height={BARRA} rx={3} fill={color} opacity={t.ultima ? 0.9 : 0.5} />),
                  ...c.tramos.map((t) => <Circle key={`${t.id}-hecha`} cx={t.fin} cy={y} r={RADIO_DEL_CIRCULO} fill={t.cambio ? color : COLOR.fondo} stroke={color} strokeWidth={2} />),
                  c.proxima ? <Circle key={`${c.area}-proxima`} cx={c.proxima.x} cy={y} r={RADIO_DEL_CIRCULO} fill={COLOR.fondo} stroke={c.proxima.paso ? COLOR.tenue : COLOR.tinta} strokeWidth={2} strokeDasharray="3.4 2.9" /> : null,
                ];
              })}
              {/* Hoy corta entre los nombres y las líneas, sin tapar el círculo de una revisión de hoy. */}
              {l.carriles.map((c, i) => (
                <Line key={c.area} x1={l.hoy} x2={l.hoy} y1={i * CARRIL + (i === 0 ? 0 : NOMBRE / 2 - 4)} y2={i * CARRIL + NOMBRE + (CARRIL - NOMBRE) / 2 - RADIO_DEL_CIRCULO - 3} stroke={COLOR.accion} strokeWidth={2} />
              ))}
              <Line x1={l.hoy} x2={l.hoy} y1={alto - 10} y2={alto} stroke={COLOR.accion} strokeWidth={2} />
            </Svg>
            {l.carriles.map((c, i) => (
              <View key={c.area} pointerEvents="none" style={[estilos.nombreDelCarril, { top: i * CARRIL }]}>
                <Texto clase="nota" maxFontSizeMultiplier={1.2}>
                  {NOMBRE_DEL_AREA[c.area]}
                </Texto>
              </View>
            ))}
            {nombresQueEntran(l.meses, ancho).map((m) => (
              <View key={m.fecha} style={[estilos.mes, { left: m.x + 4 }]}>
                <Texto clase="datoChico" color="tenue" maxFontSizeMultiplier={1.2}>
                  {fechaCorta(m.fecha).split(' ')[1]}
                </Texto>
              </View>
            ))}
          </>
        ) : null}
      </View>
      <View style={estilos.signos}>
        {signos.map((s) => (
          <View key={s.clave} style={estilos.signo}>
            <Svg width={14} height={14} accessible={false} importantForAccessibility="no-hide-descendants">
              <Circle cx={7} cy={7} r={5} fill={s.lleno ? COLOR.tenue : COLOR.fondo} stroke={COLOR.tenue} strokeWidth={1.8} strokeDasharray={s.punteado ? '2.8 2.4' : undefined} />
            </Svg>
            <Texto clase="nota" color="tenue">
              {s.texto}
            </Texto>
          </View>
        ))}
      </View>
    </Seccion>
  );
}

/** Un mes se nombra si su nombre entra antes del que sigue. */
const nombresQueEntran = (meses: readonly { readonly fecha: string; readonly x: number }[], ancho: number) => meses.filter((m, i) => (meses[i + 1]?.x ?? ancho) - m.x >= 30);

const ICONO_DE_LO_DECIDIDO: Readonly<Record<EnLaLista['r']['result'], NombreDeIconoNuevo>> = {
  MAINTAIN: 'plan',
  ADJUST: 'corregido',
  REPLACE: 'repetir',
  RESCHEDULE_REVIEW: 'calendario',
  CHANGE_OBJECTIVE: 'objetivo',
  FINALIZE: 'hito',
};

/**
 * Una revisión anterior: su título es lo que se observó, que es lo que la distingue de las otras. Lo que se decidió va debajo,
 * y se destaca solo si cambió algo: «Tu plan sigue igual» seis veces seguidas no dice nada.
 */
function UnaDeAntes({ x, alAbrir }: { x: EnLaLista; alAbrir: () => void }) {
  const t = tarjetaDeRevision(x.r);
  const cambia = cambiaElPlan(x.r.result) || x.r.result === 'FINALIZE';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${NOMBRE_DEL_AREA[x.area]}. ${t.paraLeer}`} onPress={alAbrir} style={({ pressed }) => [estilos.deAntes, pressed && estilos.apretada]}>
      <View style={estilos.textos}>
        <DeQueArea x={x} />
        <Texto clase="nombre" numberOfLines={2}>
          {t.observo ?? fraseDe(x)}
        </Texto>
        <View style={estilos.decidido}>
          <Icono nombre={ICONO_DE_LO_DECIDIDO[x.r.result]} tamano={16} color={cambia ? 'tinta' : 'tenue'} />
          <Texto clase={cambia ? 'notaFuerte' : 'nota'} color={cambia ? 'tinta' : 'tenue'} style={estilos.textoDeLoDecidido}>
            {[t.observo ? fraseDe(x) : null, t.aplicacion].filter((s) => s !== null).join(' · ') || t.resultado}
          </Texto>
        </View>
      </View>
      <Icono nombre="derecha" tamano={18} color="tenue" />
    </Pressable>
  );
}

const estilos = estilosPorTema((C) => ({
  columna: { gap: ESPACIO.normal },
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  ultima: { gap: ESPACIO.medio, padding: ESPACIO.normal, borderWidth: 1, borderColor: C.linea, borderRadius: RADIO.tarjeta, backgroundColor: C.superficie },
  cabeza: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.normal },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  area: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico },
  cuadrado: { width: 10, height: 10, borderRadius: 3 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, minHeight: 60, borderBottomWidth: 1, borderBottomColor: C.suave },
  fecha: { alignItems: 'flex-end' },
  mes: { position: 'absolute', bottom: 0 },
  // Sobre el fondo, para que una raya de los meses no cruce la palabra.
  nombreDelCarril: { position: 'absolute', left: 0, paddingRight: 6, backgroundColor: C.fondo },
  signos: { flexDirection: 'row', flexWrap: 'wrap', columnGap: ESPACIO.normal, rowGap: 4, paddingTop: ESPACIO.chico },
  signo: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  decidido: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, paddingTop: 2 },
  textoDeLoDecidido: { flexShrink: 1 },
  deAntes: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, paddingVertical: ESPACIO.medio, borderBottomWidth: 1, borderBottomColor: C.suave },
  apretada: { opacity: 0.6 },
}));
