/**
 * Los dos aros de una revisión: el del período que miró el profesional y el que espera la próxima. Son el reloj del gesto de
 * la técnica con otro tiempo: acá cada marca es un día.
 *
 * - **La corona** tiene una marca por día, más larga los lunes, con la fecha por fuera. El centro queda limpio.
 * - **La pista** va partida en semanas y se enciende en los días con algo registrado. Un día sin registro queda tenue: no es
 *   una cuenta de lo que faltó, es dónde hay datos y dónde no.
 * - **El punto** recorre el período una vez, al abrir, y se queda en el último día. Con «reducir movimiento» ya está ahí.
 * - **Las letras son las del profesional,** en las fechas que marcó. Tocar una lleva a lo que vio ahí.
 */
import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, Path, RadialGradient, Stop } from 'react-native-svg';

import { useMovimientoReducido } from '../../movimiento-reducido';
import { frenado, punto, trazoDelArco, VUELTA } from '../aro/geometria';
import { COLOR, estilosPorTema, partido, TOQUE } from '../tema';
import { Texto } from '../texto';
import { ADENTRO_DE_LA_PISTA, BRILLO, MARCA, PISTA, PUNTO, TENUE, TRAZO } from './aro-del-gesto';
import { afueraDelAro, diasDelAro, encendidosDelAro, esperaEnElAro, fechasDelAro, marcaEnElAro, marcasDeLosDias, partesDelAro, radioQueEntra, separarEnElAro, tramoEncendido } from './aro-geometria';
import type { MarcaDelProfesional, Periodo } from './dibujo';
import { Letra } from './grafico';
import { diasConRegistro, NOMBRE_DEL_AREA, tramoEscrito, type AreaDeLaRevision } from './relato';

/** Lo que ocupan, arriba y abajo de la vuelta, las marcas y las fechas. */
const ALREDEDOR = 32;
/** El más chico en el que se lee lo que va adentro. */
const RADIO_MINIMO = 84;
/** Cuánto tarda el punto en recorrer el período. */
const RECORRIDO = 1400;

/** Lo que ocupa un aro además de su vuelta, de arriba abajo: para saber de qué tamaño entra en la vista. */
export const ALTO_ALREDEDOR_DEL_ARO = 2 * ALREDEDOR;

const colorDelArea = (area: AreaDeLaRevision): string => (area === 'NUTRICION' ? COLOR.nutricion2 : COLOR.entrenamiento2);

/** De 0 a 1, una sola vez desde que `arranca`. Con «reducir movimiento», 1 desde el principio. */
function useRecorrido(arranca: boolean): number {
  const reducido = useMovimientoReducido();
  const [va, setVa] = useState(0);
  const termino = useRef(false);
  useEffect(() => {
    if (!arranca || reducido || termino.current) return;
    let cuadro = 0;
    let desde: number | null = null;
    const paso = (ahora: number) => {
      desde ??= ahora;
      const t = Math.min(1, (ahora - desde) / RECORRIDO);
      setVa(t);
      if (t < 1) cuadro = requestAnimationFrame(paso);
      else termino.current = true;
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [arranca, reducido]);
  return reducido ? 1 : frenado(va);
}

/** Lo que no se mueve: la luz, la corona de días y la pista apagada. */
const Corona = memo(function Corona({ cx, cy, R, periodo, nombre }: { cx: number; cy: number; R: number; periodo: Periodo; nombre: string }) {
  const luz = [partido(COLOR.luz), partido(COLOR.luzMedia), partido(COLOR.luzFin)];
  return (
    <>
      <Defs>
        <RadialGradient id={`luz-${nombre}`} cx={cx} cy={cy} r={R * PISTA} gradientUnits="userSpaceOnUse">
          <Stop offset={0} stopColor={luz[0]!.color} stopOpacity={luz[0]!.opacidad} />
          <Stop offset={0.46} stopColor={luz[1]!.color} stopOpacity={luz[1]!.opacidad} />
          <Stop offset={1} stopColor={luz[2]!.color} stopOpacity={luz[2]!.opacidad} />
        </RadialGradient>
      </Defs>
      <Circle cx={cx} cy={cy} r={R * PISTA} fill={`url(#luz-${nombre})`} />
      <Circle cx={cx} cy={cy} r={R} fill="none" stroke={COLOR.aroRayaMayor} strokeWidth={TRAZO.corona} strokeOpacity={TENUE.corona} />
      {marcasDeLosDias(periodo).map((m) => {
        const [a, b] = [punto(cx, cy, R, m.vuelta), punto(cx, cy, R * (m.mayor ? MARCA.mayor : MARCA.dia), m.vuelta)];
        return <Line key={m.vuelta} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={COLOR.aroRayaMayor} strokeWidth={m.mayor ? TRAZO.marcaMayor : TRAZO.marca} strokeOpacity={m.mayor ? TENUE.marcaMayor : TENUE.marca} />;
      })}
      {partesDelAro(periodo).map((t) => (
        <Path key={t.desde} d={trazoDelArco(cx, cy, R * PISTA, t)} fill="none" stroke={COLOR.aroRayaMayor} strokeWidth={TRAZO.pista} strokeOpacity={TENUE.pista} />
      ))}
    </>
  );
});

/** Los tramos encendidos hasta donde va el punto. */
function Encendidos({ cx, cy, r, tramos, hasta, color, grosor }: { cx: number; cy: number; r: number; tramos: readonly { readonly desde: number; readonly hasta: number }[]; hasta: number; color: string; grosor: number }) {
  return (
    <>
      {tramos.map((t) => {
        const visto = tramoEncendido(t, hasta, grosor, r);
        if (!visto) return null;
        const d = trazoDelArco(cx, cy, r, visto);
        return (
          <G key={t.desde} fill="none" stroke={color} strokeLinecap="round">
            {BRILLO.map((b) => (
              <Path key={b.ancho} d={d} strokeWidth={grosor * b.ancho} strokeOpacity={b.opacidad} />
            ))}
            <Path d={d} strokeWidth={grosor} />
          </G>
        );
      })}
    </>
  );
}

/** El punto que avanza, con su brillo. */
function PuntoQueAvanza({ cx, cy, r, vuelta, color, nombre, escala = 1 }: { cx: number; cy: number; r: number; vuelta: number; color: string; nombre: string; escala?: number }) {
  const q = punto(cx, cy, r, vuelta);
  return (
    <>
      <Defs>
        <RadialGradient id={`brillo-${nombre}`} cx="50%" cy="50%" r="50%">
          <Stop offset={0} stopColor={color} stopOpacity={0.75} />
          <Stop offset={0.45} stopColor={color} stopOpacity={0.28} />
          <Stop offset={1} stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={q.x} cy={q.y} r={PUNTO.brillo * escala} fill={`url(#brillo-${nombre})`} />
      <Circle cx={q.x} cy={q.y} r={PUNTO.radio * escala} fill={COLOR.tinta} />
    </>
  );
}

function Escena({ ancho, tope, periodo, nombre, adentro, children, encima, centro }: { ancho: number; tope: number; periodo: Periodo; nombre: string; /** Lo que ocupa, hacia adentro, lo que va pegado a la pista. */ adentro: number; children: (m: { cx: number; cy: number; R: number; r: number }) => ReactNode; encima?: (m: { cx: number; cy: number; R: number; r: number }) => ReactNode; centro: ReactNode }) {
  const R = radioQueEntra(periodo, ancho, tope, RADIO_MINIMO);
  const alto = 2 * (R + ALREDEDOR);
  const m = { cx: ancho / 2, cy: ALREDEDOR + R, R, r: R * PISTA };
  const lado = 2 * (m.r - adentro);
  // El dibujo es una sola imagen para el lector: lo dice quien lo usa.
  return (
    <View style={{ width: ancho, height: alto }}>
      <Svg width={ancho} height={alto} style={estilos.capa} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
        <Corona cx={m.cx} cy={m.cy} R={R} periodo={periodo} nombre={nombre} />
        {children(m)}
      </Svg>
      <View style={[estilos.centro, { left: m.cx - lado / 2, top: m.cy - lado / 2, width: lado, height: lado }]}>{centro}</View>
      {fechasDelAro(periodo, R).map((d) => {
        const q = punto(m.cx, m.cy, R * MARCA.mayor + afueraDelAro(d.texto, d.medio), d.medio);
        return (
          <View key={d.fecha} pointerEvents="none" style={[estilos.fecha, { left: q.x - 28, top: q.y - 8 }]} accessible={false} importantForAccessibility="no-hide-descendants">
            <Texto clase="datoChico" color="tenue" numberOfLines={1} maxFontSizeMultiplier={1}>
              {d.texto}
            </Texto>
          </View>
        );
      })}
      {encima?.(m)}
    </View>
  );
}

export function AroDelPeriodo({
  ancho,
  tope,
  area,
  periodo,
  dias,
  marcas,
  alTocarLaLetra,
  children,
}: {
  readonly ancho: number;
  readonly tope: number;
  readonly area: AreaDeLaRevision;
  readonly periodo: Periodo;
  /** Los días con algo registrado, o `null` si no se pudieron leer: entonces no se dice nada de ninguno. */
  readonly dias: ReadonlySet<string> | null;
  readonly marcas: readonly MarcaDelProfesional[];
  readonly alTocarLaLetra?: (letra: string) => void;
  readonly children: ReactNode;
}) {
  const nombre = `periodo-${area}-${ancho}`;
  const va = useRecorrido(dias !== null);
  const color = colorDelArea(area);
  const enElAro = diasDelAro(periodo);
  const hasta = enElAro[0]!.desde + (enElAro[enElAro.length - 1]!.hasta - enElAro[0]!.desde) * va;
  const lugares = marcas.map((m) => marcaEnElAro(m, periodo));
  const conMarcas = marcas.length > 0;
  return (
    <Escena
      ancho={ancho}
      tope={tope}
      periodo={periodo}
      nombre={nombre}
      adentro={conMarcas ? ADENTRO_DE_LA_PISTA + 14 : 14}
      centro={children}
      encima={({ cx, cy, r }) => {
        const medios = separarEnElAro(lugares.map((l) => l.medio), 27 / (VUELTA * (r - ADENTRO_DE_LA_PISTA)));
        return marcas.map((m, i) => {
          const q = punto(cx, cy, r - ADENTRO_DE_LA_PISTA, medios[i]!);
          const caja = { left: q.x - TOQUE / 2, top: q.y - TOQUE / 2 };
          return alTocarLaLetra ? (
            <Pressable
              key={m.letra}
              accessibilityRole="button"
              accessibilityLabel={`Marca ${m.letra}, ${tramoEscrito(m.desde, m.hasta).toLocaleLowerCase('es-AR')}`}
              accessibilityHint="Abre lo que vio tu profesional"
              onPress={() => alTocarLaLetra(m.letra)}
              style={({ pressed }) => [estilos.toque, caja, pressed && estilos.apretada]}
            >
              <Letra letra={m.letra} />
            </Pressable>
          ) : (
            <View key={m.letra} style={[estilos.toque, caja]} pointerEvents="none">
              <Letra letra={m.letra} />
            </View>
          );
        });
      }}
    >
      {({ cx, cy, r }) => (
        <>
          {lugares.map((l, i) => (
            <Path key={marcas[i]!.letra} d={trazoDelArco(cx, cy, r - ADENTRO_DE_LA_PISTA, l)} fill="none" stroke={COLOR.senal} strokeWidth={TRAZO.senal} strokeLinecap="round" />
          ))}
          {dias ? (
            <>
              <Encendidos cx={cx} cy={cy} r={r} tramos={encendidosDelAro(periodo, dias)} hasta={hasta} color={color} grosor={TRAZO.encendida} />
              <PuntoQueAvanza cx={cx} cy={cy} r={r} vuelta={hasta} color={color} nombre={nombre} />
            </>
          ) : null}
        </>
      )}
    </Escena>
  );
}

/** El mismo período, chico: para la lista. Sin letras ni fechas, que no entrarían, y quieto. */
export function AroChico({ lado, area, periodo, dias, children }: { readonly lado: number; readonly area: AreaDeLaRevision; readonly periodo: Periodo; readonly dias: ReadonlySet<string> | null; readonly children: ReactNode }) {
  const c = lado / 2;
  const R = c - 4;
  const r = R - 5;
  const enElAro = diasDelAro(periodo);
  return (
    <View style={[estilos.chico, { width: lado, height: lado }]}>
      <Svg width={lado} height={lado} style={estilos.capa} accessible={false} importantForAccessibility="no-hide-descendants">
        {marcasDeLosDias(periodo).map((m) => {
          const [a, b] = [punto(c, c, R, m.vuelta), punto(c, c, R + (m.mayor ? 3 : 1.4), m.vuelta)];
          return <Line key={m.vuelta} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={COLOR.aroRayaMayor} strokeWidth={1} strokeOpacity={m.mayor ? TENUE.marcaMayor : TENUE.marca} />;
        })}
        {partesDelAro(periodo).map((t) => (
          <Path key={t.desde} d={trazoDelArco(c, c, r, t)} fill="none" stroke={COLOR.aroRayaMayor} strokeWidth={1.2} strokeOpacity={TENUE.pista} />
        ))}
        {dias ? (
          <>
            <Encendidos cx={c} cy={c} r={r} tramos={encendidosDelAro(periodo, dias)} hasta={1} color={colorDelArea(area)} grosor={2.4} />
            <PuntoQueAvanza cx={c} cy={c} r={r} vuelta={enElAro[enElAro.length - 1]!.hasta} color={colorDelArea(area)} nombre={`chico-${area}`} escala={0.68} />
          </>
        ) : null}
      </Svg>
      {children}
    </View>
  );
}

/** Lo que dice el lector de pantalla del aro del período. */
export function periodoParaLeer(area: AreaDeLaRevision, periodo: Periodo, dias: ReadonlySet<string> | null, marcas: readonly MarcaDelProfesional[]): string {
  const r = dias ? diasConRegistro(area, periodo, dias) : null;
  const registro = r === null ? '' : ` ${r.cuenta === null ? '' : `${r.cuenta} `}${r.texto}.`;
  const letras = marcas.length > 0 ? ` Tu profesional marcó ${marcas.length === 1 ? 'un lugar' : `${marcas.length} lugares`}: ${marcas.map((m) => `${m.letra}, ${tramoEscrito(m.desde, m.hasta).toLocaleLowerCase('es-AR')}`).join('; ')}.` : '';
  return `Revisión de ${NOMBRE_DEL_AREA[area]}, ${tramoEscrito(periodo.start, periodo.end).toLocaleLowerCase('es-AR')}.${registro}${letras}`;
}

/** De la última revisión a la que viene: lo que pasó, encendido; hoy, el punto; el día de la próxima, la marca de color. */
export function AroDeLaEspera({ ancho, tope, desde, hasta, hoy, children }: { readonly ancho: number; readonly tope: number; readonly desde: string; readonly hasta: string; readonly hoy: string; readonly children: ReactNode }) {
  const nombre = `espera-${ancho}`;
  const va = useRecorrido(true);
  const { dias } = esperaEnElAro(desde, hasta, hoy);
  const periodo = { start: dias[0]!.fecha, end: dias[dias.length - 1]!.fecha };
  const deHoy = dias.find((d) => d.esHoy);
  // Con la fecha ya pasada, el punto queda al final.
  const llega = deHoy ? deHoy.medio : hoy > periodo.end ? dias[dias.length - 1]!.hasta : dias[0]!.desde;
  const ahora = dias[0]!.desde + (llega - dias[0]!.desde) * va;
  const pasados = encendidosDelAro(periodo, new Set(dias.filter((d) => d.paso || d.esHoy).map((d) => d.fecha)));
  const proxima = dias[dias.length - 1]!;
  return (
    <Escena ancho={ancho} tope={tope} periodo={periodo} nombre={nombre} adentro={14} centro={children}>
      {({ cx, cy, R, r }) => {
        const [a, b] = [punto(cx, cy, r - 5, proxima.medio), punto(cx, cy, R * 1.082, proxima.medio)];
        return (
          <>
            <Encendidos cx={cx} cy={cy} r={r} tramos={pasados} hasta={ahora} color={COLOR.accion} grosor={TRAZO.encendida} />
            <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={COLOR.accion} strokeWidth={3} strokeLinecap="round" />
            <PuntoQueAvanza cx={cx} cy={cy} r={r} vuelta={ahora} color={COLOR.accion} nombre={nombre} />
          </>
        );
      }}
    </Escena>
  );
}

const estilos = estilosPorTema(() => ({
  capa: { position: 'absolute', left: 0, top: 0 },
  chico: { alignItems: 'center', justifyContent: 'center' },
  centro: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  fecha: { position: 'absolute', width: 56, alignItems: 'center' },
  toque: { position: 'absolute', width: TOQUE, height: TOQUE, alignItems: 'center', justifyContent: 'center' },
  apretada: { opacity: 0.6 },
}));
