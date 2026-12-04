/**
 * APK · Entrenamiento → Plan (WP-ENTRENAMIENTO-SERIES §7.1): las sesiones del plan vigente en su orden, con sus
 * ejercicios, sus imágenes y los objetivos de cada serie (API-SER-02), en solo lectura.
 *
 * No hay calendario ni días de descanso: BE no asigna sesiones a días (DL-077), y la referencia 03 vale solo para la
 * composición (excepción 3 de `REFERENCIAS_VISUALES.md`). Cada sesión se lee al abrirla, no todas de entrada. Si API-SER-02
 * no responde, se muestran los objetivos generales de cada ejercicio, y se dice.
 * Si la sesión tiene bloques (DL-181), los ejercicios van bajo el suyo, con su nombre y, en uno «En vueltas», la indicación.
 *
 * Rediseño (maqueta aprobada por Dirección el 2026-12-03), «con más cariño: menos texto y gráficos que expliquen»:
 * - cada sesión es una tarjeta con su silueta, cuántos ejercicios y series y su duración estimada; cerrada, muestra su
 *   carrusel de miniaturas; abierta, un ejercicio por renglón;
 * - si todas las series de un ejercicio piden lo mismo, van en un renglón («4 × 3 · 125 kg · RIR 2»); si cambian, un
 *   renglón por grupo (`esquema-de-la-sesion.ts`);
 * - debajo, una línea chica con la carga más alta **registrada** de cada una de las últimas 6 semanas (respuesta de
 *   Dirección), si hay registros; una semana sin registro corta la línea. Sin registros, nada;
 * - «Ver técnica» pasó a la miniatura: se toca la imagen.
 */
import {
  COPY_ENTRENAMIENTO,
  COPY_ENTRENAMIENTO_POR_SERIE,
  registroVigente,
  rotulosDeLasSeries,
  type FichaVisualDeEjercicio,
  type HoyDeEntrenamientoResponse,
  type Ocurrencia,
  type PrescripcionConObjetivos,
  type Resultado,
} from '@be/domain';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { api } from '../api';
import { ejerciciosConSusBloques } from '../bloques-en-pantalla';
import { accesibilidadDelDesplegable } from '../desplegable';
import { useDiaDeLaApi } from '../dia-de-la-api';
import { useDuracionEstimada } from '../duracion-estimada';
import { seriesEnRenglones } from '../esquema-de-la-sesion';
import { Cargando } from '../estados';
import { ejerciciosDeLaSesion, useFichasDeEjercicios, type EstadoDeLasFichas } from '../fichas-de-ejercicios';
import { ultimosDiasHasta } from '../formato';
import { Icono } from '../icono';
import { ImagenDeMedio } from '../imagen-de-medio';
import { useLecturaRecordada } from '../lecturas';
import { notacionDeLaLectura, type NotacionDelEsfuerzo } from '../esfuerzo-en-la-app';
import { rotuloDeLaSemana } from '../esfuerzo-de-la-sesion';
import { cargaMaximaPorSemana, SEMANAS_DE_LA_CARGA, type CargaPorSemana, type RegistroParaLaCarga } from '../semanas-de-entrenamiento';
import { AVISO_SIN_PLAN_POR_SERIE, basesDeLaPrescripcion, ejerciciosYSeries, sesionDesdeLaOcurrencia } from '../series-de-la-sesion';
import { Aviso, Boton, COLOR, Dato, estilosPorTema, Parrafo, Tarjeta } from '../ui';
import { zonasDeLaSesion } from '../zonas-de-la-sesion';
import { CarruselDeLaSesion, SiluetaDeLaSesion } from './miniaturas-de-la-sesion';
import { RESPALDO_DE_EJERCICIO, TecnicaDelEjercicio } from './sesion-enfocada';

type AlPerderLaSesion = (r: Resultado<unknown>) => boolean;

/** Los días que se leen para la línea de la carga: las 6 semanas, desde el lunes de la más vieja. */
const DIAS_DE_LA_CARGA = SEMANAS_DE_LA_CARGA * 7;

export function PlanPorSerie({ token, hoy, sesionPerdida }: { token: string; hoy: HoyDeEntrenamientoResponse['data']; sesionPerdida: AlPerderLaSesion }) {
  // Solo las sesiones de la versión vigente: «Hoy» puede traer también la de una versión anterior con un borrador de hoy.
  const vigente = hoy.activePlan?.planId ?? null;
  const sesiones = hoy.occurrences.filter((o) => vigente === null || o.planId === vigente);
  return (
    <View>
      <Parrafo tenue>{TEXTOS_DEL_PLAN.intro}</Parrafo>
      {sesiones.map((o) => (
        <SesionDelPlan key={o.occurrenceId} ocurrencia={o} token={token} sesionPerdida={sesionPerdida} />
      ))}
      {sesiones.length === 0 ? <Parrafo>{COPY_ENTRENAMIENTO.planSinSesiones}</Parrafo> : null}
    </View>
  );
}

/** Una sesión del plan: la cabeza se toca para abrirla; cerrada, el carrusel; abierta, sus ejercicios. */
function SesionDelPlan({ ocurrencia: o, token, sesionPerdida }: { ocurrencia: Ocurrencia; token: string; sesionPerdida: AlPerderLaSesion }) {
  const [abierta, setAbierta] = useState(false);
  const fichas = useFichasDeEjercicios(token, ejerciciosDeLaSesion(o.plannedSession), sesionPerdida);
  const zonas = fichas.tipo === 'listas' ? zonasDeLaSesion(o.plannedSession.prescriptions, fichas.fichas) : null;
  // Con los descansos de cada serie (API-SER-02): la de «Hoy» no los trae y la cuenta daba la mitad (crítica del 4/12).
  const estimada = useDuracionEstimada(token, o, sesionPerdida);
  // Como en «Hoy»: la duración en su renglón, en negrita, y debajo los ejercicios y las series (crítica del 4/12: colgada
  // al final de tres renglones, «· ≈ 22 min» quedaba sola).
  const detalle = ejerciciosYSeries(o.plannedSession.prescriptions);
  const paraLeer = [o.plannedSession.label, estimada, detalle, zonas?.paraLeer ?? null].filter((t): t is string => t !== null).join('. ');
  return (
    <Tarjeta>
      <Pressable {...accesibilidadDelDesplegable(abierta, paraLeer)} onPress={() => setAbierta((a) => !a)} style={({ pressed }) => [estilos.cabezaDeLaSesion, pressed && estilos.presionado]}>
        <SiluetaDeLaSesion zonas={zonas} cargando={fichas.tipo === 'cargando'} alto={52} />
        <View style={estilos.textosDeLaSesion} importantForAccessibility="no-hide-descendants">
          <Text style={estilos.nombreDeLaSesion}>{o.plannedSession.label}</Text>
          {estimada ? <Text style={estilos.duracion}>{estimada}</Text> : null}
          <Text style={estilos.detalle}>{detalle}</Text>
        </View>
        <Icono nombre={abierta ? 'arriba' : 'abajo'} tamano={24} tono="tenue" />
      </Pressable>
      {abierta ? (
        <DetalleDeLaSesion ocurrencia={o} fichas={fichas} token={token} sesionPerdida={sesionPerdida} />
      ) : (
        <CarruselDeLaSesion sesion={o.plannedSession} fichas={fichas} token={token} sesionPerdida={sesionPerdida} />
      )}
    </Tarjeta>
  );
}

function DetalleDeLaSesion({ ocurrencia, fichas, token, sesionPerdida }: { ocurrencia: Ocurrencia; fichas: EstadoDeLasFichas; token: string; sesionPerdida: AlPerderLaSesion }) {
  const pedir = useCallback(() => api.sesionParaRegistrar(token, ocurrencia.occurrenceId), [token, ocurrencia.occurrenceId]);
  const { r, cargar } = useLecturaRecordada(token, `entrenamiento-sesion:${ocurrencia.occurrenceId}`, pedir, sesionPerdida);
  // La carga registrada de las últimas semanas (API-TRN-19-LISTA, la lectura de «Tu historial»): una sola para todas las
  // sesiones abiertas, recordada. Si falla (sin el A3, sin red), no hay línea: nada se inventa.
  const hoyDeLaApi = useDiaDeLaApi();
  const periodo = useMemo(() => ultimosDiasHasta(hoyDeLaApi, DIAS_DE_LA_CARGA), [hoyDeLaApi]);
  const pedirHistorial = useCallback(() => api.misEjecucionesDeEntrenamiento(token, periodo), [token, periodo]);
  const historial = useLecturaRecordada(token, `entrenamiento-cargas:${periodo.periodStart}:${periodo.periodEnd}`, pedirHistorial, sesionPerdida);
  const registros: readonly RegistroParaLaCarga[] = useMemo(
    () => (historial.r?.ok ? historial.r.datos.data.executions.map((e) => ({ date: e.date, exercises: registroVigente(e).exercises })) : []),
    [historial.r],
  );
  const [tecnica, setTecnica] = useState<string | null>(null);
  if (!r) return <Cargando forma="plan" />;
  const sesion = r.ok ? r.datos.data.session : sesionDesdeLaOcurrencia(ocurrencia.plannedSession);
  // DL-192: el RIR de cada serie, en la notación del plan (API-SER-02); sin leerla, RIR.
  const notacion = notacionDeLaLectura(r.ok ? r.datos.data : null);
  // La imagen de API-SER-02 y, si no llegó (la sesión de respaldo), la de la ficha visual.
  const fichaDe = (p: PrescripcionConObjetivos): FichaVisualDeEjercicio | undefined => (fichas.tipo === 'listas' ? fichas.fichas.get(p.exerciseId) : undefined);
  const conImagen = (p: PrescripcionConObjetivos): PrescripcionConObjetivos => (p.image ? p : { ...p, image: fichaDe(p)?.image ?? null });
  const elegida = sesion.prescriptions.find((p) => p.prescriptionId === tecnica) ?? null;
  // DL-198: la semana de la fase en que cae esta sesión, si la fase tiene progresión. Las cargas ya son las de esa semana.
  const semana = rotuloDeLaSemana(r.ok ? r.datos.data : null);
  return (
    <View>
      {semana ? <Parrafo tenue>{semana}</Parrafo> : null}
      {r.ok ? null : (
        <Aviso tipo="info" titulo={AVISO_SIN_PLAN_POR_SERIE}>
          <Boton texto={COPY_ENTRENAMIENTO_POR_SERIE.reintentar} tipo="secundario" onPress={() => void cargar()} />
        </Aviso>
      )}
      {sesion.instructions ? <Dato etiqueta={COPY_ENTRENAMIENTO.indicacionesDeLaSesion} valor={sesion.instructions} apilado /> : null}
      {/* DL-181: los ejercicios, bajo su bloque si la sesión tiene; sin bloques, la lista de siempre. */}
      {ejerciciosConSusBloques(sesion, (p) => (
        <PrescripcionDelPlan
          key={p.prescriptionId}
          prescripcion={conImagen(p)}
          notacion={notacion}
          carga={cargaMaximaPorSemana({ hoy: hoyDeLaApi, ejercicio: p, registros })}
          token={token}
          sesionPerdida={sesionPerdida}
          onVerTecnica={() => setTecnica(p.prescriptionId)}
        />
      ))}
      {sesion.prescriptions.length === 0 ? <Parrafo tenue>{COPY_ENTRENAMIENTO.sinPrescripciones}</Parrafo> : null}
      <TecnicaDelEjercicio visible={elegida !== null} prescripcion={elegida ? conImagen(elegida) : null} token={token} sesionPerdida={sesionPerdida} onCerrar={() => setTecnica(null)} />
    </View>
  );
}

function PrescripcionDelPlan({
  prescripcion: p,
  notacion,
  carga,
  token,
  sesionPerdida,
  onVerTecnica,
}: {
  prescripcion: PrescripcionConObjetivos;
  notacion: NotacionDelEsfuerzo;
  carga: CargaPorSemana | null;
  token: string;
  sesionPerdida: AlPerderLaSesion;
  onVerTecnica: () => void;
}) {
  const bases = basesDeLaPrescripcion(p);
  const { renglones, descanso } = seriesEnRenglones(p.sets, notacion, p.repetitionBasis === 'PER_SIDE');
  // Las notas de cada serie, con su rótulo («Calentamiento», «Serie 2»), como en la tabla.
  const rotulos = rotulosDeLasSeries(p.sets);
  const notasDeLasSeries = p.sets.flatMap((s, i) => (s.note ? [`${rotulos[i]!.largo}: ${s.note}`] : []));
  return (
    <View style={estilos.prescripcion}>
      {/* «Ver técnica» es la miniatura: se toca la imagen (52 dp, más el margen que se toca). */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${COPY_ENTRENAMIENTO_POR_SERIE.verTecnica}: ${p.exerciseName}`}
        onPress={onVerTecnica}
        hitSlop={4}
        style={({ pressed }) => [estilos.miniatura, pressed && estilos.presionado]}
      >
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <ImagenDeMedio token={token} mediaId={p.image?.mediaId ?? null} sesionPerdida={sesionPerdida} rotulo={p.image?.altText || p.exerciseName} tamano={52} respaldo={RESPALDO_DE_EJERCICIO} respaldoCompacto rotuloVisible={false} ajuste="contener" />
        </View>
      </Pressable>
      <View style={estilos.datos}>
        <Text style={estilos.nombre} accessibilityRole="header">
          {p.exerciseName}
        </Text>
        {renglones.map((t) => (
          <Text key={t} style={estilos.serie}>
            {t}
          </Text>
        ))}
        {p.sets.length === 0 ? <Text style={estilos.detalle}>{TEXTOS_DEL_PLAN.sinSeries}</Text> : null}
        {descanso ? <Text style={estilos.detalle}>{descanso}</Text> : null}
        {bases.carga ? <Text style={estilos.detalle}>{`Carga: ${bases.carga}`}</Text> : null}
        {notasDeLasSeries.map((n) => (
          <Text key={n} style={estilos.detalle}>
            {n}
          </Text>
        ))}
        {p.note ? <Text style={estilos.detalle}>{`${COPY_ENTRENAMIENTO.notas}: ${p.note}`}</Text> : null}
        {carga ? <LineaDeLaCarga carga={carga} /> : null}
      </View>
    </View>
  );
}

/**
 * La línea chica de la carga más alta registrada por semana: 84 × 22 dp, con un punto por semana con registro (el de la
 * última más grande) y cortada donde no hay. Al lado, «6 semanas: 65 → 72,5 kg». TalkBack lee las semanas una por una.
 */
function LineaDeLaCarga({ carga }: { carga: CargaPorSemana }) {
  const ancho = 84;
  const alto = 22;
  const conDato = carga.valores.filter((v): v is number => v !== null);
  const minimo = Math.min(...conDato);
  const maximo = Math.max(...conDato);
  const n = carga.valores.length;
  const x = (i: number) => 3 + (i * (ancho - 6)) / Math.max(1, n - 1);
  const y = (v: number) => (maximo === minimo ? alto / 2 : 3 + (1 - (v - minimo) / (maximo - minimo)) * (alto - 6));
  let d = '';
  let abierto = false;
  carga.valores.forEach((v, i) => {
    if (v === null) {
      abierto = false;
      return;
    }
    d += `${abierto ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)} `;
    abierto = true;
  });
  const ultima = carga.valores.reduce<number>((u, v, i) => (v === null ? u : i), -1);
  return (
    <View style={estilos.lineaDeLaCarga} accessible accessibilityLabel={carga.paraLeer}>
      <Svg width={ancho} height={alto} accessible={false}>
        {d ? <Path d={d} stroke={COLOR.acento} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : null}
        {carga.valores.map((v, i) => (v === null ? null : <Circle key={i} cx={x(i)} cy={y(v)} r={i === ultima ? 3.4 : 2.2} fill={COLOR.acento} />))}
      </Svg>
      <Text style={estilos.textoDeLaCarga} importantForAccessibility="no">
        {carga.texto}
      </Text>
    </View>
  );
}

const TEXTOS_DEL_PLAN = {
  intro: 'Las sesiones de tu plan, en su orden. Tocá una imagen para ver la técnica.',
  sinSeries: 'Sin series planificadas.',
} as const;

const estilos = estilosPorTema((COLOR) => ({
  cabezaDeLaSesion: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  textosDeLaSesion: { flex: 1 },
  nombreDeLaSesion: { fontSize: 18, lineHeight: 24, fontWeight: '800', color: COLOR.texto },
  duracion: { fontSize: 15, lineHeight: 21, fontWeight: '700', color: COLOR.texto, marginTop: 2 },
  presionado: { opacity: 0.6 },
  prescripcion: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderTopWidth: 1, borderTopColor: COLOR.borde, paddingVertical: 12 },
  miniatura: { width: 52, minHeight: 52 },
  datos: { flex: 1, gap: 2 },
  nombre: { fontSize: 16, lineHeight: 22, fontWeight: '800', color: COLOR.texto },
  detalle: { fontSize: 13.5, lineHeight: 19, color: COLOR.tenue },
  serie: { fontSize: 15, lineHeight: 21, color: COLOR.texto, fontVariant: ['tabular-nums'] },
  lineaDeLaCarga: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  textoDeLaCarga: { flexShrink: 1, fontSize: 12.5, lineHeight: 17, color: COLOR.tenue, fontVariant: ['tabular-nums'] },
}));
