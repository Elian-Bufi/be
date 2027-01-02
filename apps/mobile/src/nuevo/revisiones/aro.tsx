/**
 * Los dos aros de una revisión: el del período que miró el profesional y el que espera la próxima. Son el reloj del gesto de
 * la técnica con otro tiempo: acá cada marca es un día.
 *
 * - **La corona** tiene una marca por día, más larga donde empieza una semana (o un mes, si el período es largo; en uno
 *   de más de cuatro meses, una por semana). Las fechas van por fuera y el centro queda limpio.
 * - **La pista** va partida en semanas y se enciende en los días con algo registrado. Un día sin registro queda tenue: no es
 *   una cuenta de lo que faltó, es dónde hay datos y dónde no.
 * - **El punto** recorre el período una vez, cada vez que se abre esa parte, y se queda en el último día. Con «reducir movimiento» ya está ahí.
 * - **Las letras son las del profesional,** con su raya en las fechas exactas que marcó. Tocar una lleva a lo que vio ahí.
 */
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, Path, RadialGradient, Stop } from 'react-native-svg';

import { useMovimientoReducido } from '../../movimiento-reducido';
import { frenado, punto, trazoDelArco, VUELTA, type Arco } from '../aro/geometria';
import { COLOR, estilosPorTema, partido, TOQUE } from '../tema';
import { Texto } from '../texto';
import { BRILLO, HUECO, MARCA, MARCA_DEL_PROFESIONAL, PISTA, PUNTO, TENUE, TRAZO } from './aro-del-gesto';
import { ABERTURA, afueraDelAro, diasDelAro, encendidosDelAro, esperaEnElAro, fechasDelAro, marcaEnElAro, marcasDeLosDias, partesDelAro, radioQueEntra, separarEnElAro, tramoEncendido } from './aro-geometria';
import type { MarcaDelProfesional, Periodo } from './dibujo';
import { Letra } from './grafico';
import { diasConRegistro, NOMBRE_DEL_AREA, tramoEscrito, type AreaDeLaRevision } from './relato';

/** Lo que ocupan, arriba y abajo de la vuelta, las marcas y las fechas: en el aro más grande que se usa, 36. */
const ALREDEDOR = 36;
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

const mismoPeriodo = (a: Periodo, b: Periodo): boolean => a.start === b.start && a.end === b.end;
/** Cuánto es, en vueltas, el hueco entre dos partes de la pista. */
const huecoEn = (r: number): number => HUECO / (VUELTA * r);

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
      {partesDelAro(periodo, huecoEn(R * PISTA)).map((t) => (
        <Path key={t.desde} d={trazoDelArco(cx, cy, R * PISTA, t)} fill="none" stroke={COLOR.aroRayaMayor} strokeWidth={TRAZO.pista} strokeOpacity={TENUE.pista} />
      ))}
    </>
  );
}, (a, b) => a.cx === b.cx && a.cy === b.cy && a.R === b.R && a.nombre === b.nombre && mismoPeriodo(a.periodo, b.periodo));

/**
 * Los tramos encendidos hasta donde va el punto, en un solo trazo por capa: con un año de días sueltos son los mismos pocos dibujos que
 * con una semana. Cuando un día mide casi lo que el trazo va con la punta recta: redonda se comería el lugar del día de al lado, y la
 * mitad de los días se vería como todos. Ahí va también sin brillo: cada día tiraría su propio rayo y la línea se vería dentada.
 */
function Encendidos({ cx, cy, r, dias, tramos, hasta, color, grosor }: { cx: number; cy: number; r: number; /** Cuántos días da la vuelta. */ dias: number; tramos: readonly Arco[]; hasta: number; color: string; grosor: number }) {
  const redondo = ((1 - ABERTURA) / dias) * VUELTA * r >= 2 * grosor;
  const punta = redondo ? grosor : 0;
  const enteros = useMemo(() => tramos.map((t) => trazoDelArco(cx, cy, r, tramoEncendido(t, 1, punta, r) ?? t)), [tramos, cx, cy, r, punta]);
  const d = tramos
    .map((t, i) => {
      if (t.hasta <= hasta) return enteros[i]!;
      const visto = tramoEncendido(t, hasta, punta, r);
      return visto ? trazoDelArco(cx, cy, r, visto) : '';
    })
    .join('');
  if (!d) return null;
  return (
    <G fill="none" stroke={color} strokeLinecap={redondo ? 'round' : 'butt'}>
      {redondo ? BRILLO.map((b) => <Path key={b.ancho} d={d} strokeWidth={grosor * b.ancho} strokeOpacity={b.opacidad} />) : null}
      <Path d={d} strokeWidth={grosor} />
    </G>
  );
}

/** El punto que avanza, con su brillo. */
function PuntoQueAvanza({ cx, cy, r, vuelta, color, nombre, escala = 1, brilla = true }: { cx: number; cy: number; r: number; vuelta: number; color: string; nombre: string; escala?: number; brilla?: boolean }) {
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
      {brilla ? <Circle cx={q.x} cy={q.y} r={PUNTO.brillo * escala} fill={`url(#brillo-${nombre})`} /> : null}
      <Circle cx={q.x} cy={q.y} r={PUNTO.radio * escala} fill={COLOR.tinta} />
    </>
  );
}

/** Lo único que se vuelve a dibujar en cada cuadro: lo encendido y el punto. */
function Avance({ arranca, llega, alFinalBrilla = true, ...p }: { cx: number; cy: number; r: number; dias: number; tramos: readonly Arco[]; color: string; nombre: string; arranca: boolean; /** Hasta qué vuelta va el punto. */ llega: number; /** Si el día donde se queda tiene registro: sin él, el punto queda sin su brillo. */ alFinalBrilla?: boolean }) {
  const va = useRecorrido(arranca);
  const hasta = ABERTURA / 2 + (llega - ABERTURA / 2) * va;
  return (
    <>
      <Encendidos cx={p.cx} cy={p.cy} r={p.r} dias={p.dias} tramos={p.tramos} hasta={hasta} color={p.color} grosor={TRAZO.encendida} />
      <PuntoQueAvanza cx={p.cx} cy={p.cy} r={p.r} vuelta={hasta} color={p.color} nombre={p.nombre} brilla={alFinalBrilla || va < 1} />
    </>
  );
}

/** Lo que ocupan hacia adentro, desde la pista, las letras del profesional; sin ellas, el aire. */
const haciaAdentro = (conMarcas: boolean): number => (conMarcas ? MARCA_DEL_PROFESIONAL.letra + 13 : 14);

/** El diámetro que le queda a lo del centro en el aro de un período. */
export const lugarDelCentro = (periodo: Periodo, ancho: number, tope: number, conMarcas: boolean): number => 2 * (radioQueEntra(periodo, ancho, tope, RADIO_MINIMO) * PISTA - haciaAdentro(conMarcas));

function Escena({ ancho, tope, periodo, nombre, adentro, children, encima, centro }: { ancho: number; tope: number; periodo: Periodo; nombre: string; /** Lo que ocupa, hacia adentro, lo que va pegado a la pista. */ adentro: number; children: (m: { cx: number; cy: number; R: number; r: number }) => ReactNode; encima?: (m: { cx: number; cy: number; R: number; r: number }) => ReactNode; centro: ReactNode }) {
  const { start, end } = periodo;
  const R = useMemo(() => radioQueEntra({ start, end }, ancho, tope, RADIO_MINIMO), [start, end, ancho, tope]);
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

/** Dónde va cada letra, en vueltas: en el medio de su raya o, si se encima con otra, apenas corrida. */
const dondeVanLasLetras = (lugares: readonly { readonly medio: number }[], r: number): number[] => separarEnElAro(lugares.map((l) => l.medio), 26 / (VUELTA * (r - MARCA_DEL_PROFESIONAL.letra)));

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
  const enElAro = diasDelAro(periodo);
  const ultimo = enElAro[enElAro.length - 1]!;
  const lugares = marcas.map((m) => marcaEnElAro(m, periodo));
  return (
    <Escena
      ancho={ancho}
      tope={tope}
      periodo={periodo}
      nombre={nombre}
      adentro={haciaAdentro(marcas.length > 0)}
      centro={children}
      encima={({ cx, cy, r }) => {
        const medios = dondeVanLasLetras(lugares, r);
        return marcas.map((m, i) => {
          const q = punto(cx, cy, r - MARCA_DEL_PROFESIONAL.letra, medios[i]!);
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
      {({ cx, cy, r }) => {
        const medios = dondeVanLasLetras(lugares, r);
        return (
          <>
            {lugares.map((l, i) => {
              const [a, b] = [punto(cx, cy, r - MARCA_DEL_PROFESIONAL.raya, l.medio), punto(cx, cy, r - MARCA_DEL_PROFESIONAL.letra, medios[i]!)];
              return (
                <G key={marcas[i]!.letra} fill="none" stroke={COLOR.senal} strokeLinecap="round">
                  <Path d={trazoDelArco(cx, cy, r - MARCA_DEL_PROFESIONAL.raya, l)} strokeWidth={TRAZO.senal} />
                  <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={TRAZO.union} />
                </G>
              );
            })}
            {dias ? <Avance cx={cx} cy={cy} r={r} dias={enElAro.length} tramos={encendidosDelAro(periodo, dias, huecoEn(r))} color={colorDelArea(area)} nombre={nombre} arranca llega={ultimo.hasta} alFinalBrilla={dias.has(ultimo.fecha)} /> : null}
          </>
        );
      }}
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
        {partesDelAro(periodo, huecoEn(r) * 0.6).map((t) => (
          <Path key={t.desde} d={trazoDelArco(c, c, r, t)} fill="none" stroke={COLOR.aroRayaMayor} strokeWidth={1.2} strokeOpacity={TENUE.pista} />
        ))}
        {dias ? (
          <>
            <Encendidos cx={c} cy={c} r={r} dias={enElAro.length} tramos={encendidosDelAro(periodo, dias, huecoEn(r) * 0.6)} hasta={1} color={colorDelArea(area)} grosor={2.4} />
            <PuntoQueAvanza cx={c} cy={c} r={r} vuelta={enElAro[enElAro.length - 1]!.hasta} color={colorDelArea(area)} nombre={`chico-${area}`} escala={0.68} brilla={dias.has(enElAro[enElAro.length - 1]!.fecha)} />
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
  const { dias } = esperaEnElAro(desde, hasta, hoy);
  const periodo = { start: dias[0]!.fecha, end: dias[dias.length - 1]!.fecha };
  const deHoy = dias.find((d) => d.esHoy);
  // Con la fecha ya pasada, el punto queda al final.
  const llega = deHoy ? deHoy.medio : hoy > periodo.end ? dias[dias.length - 1]!.hasta : dias[0]!.desde;
  const pasados = encendidosDelAro(periodo, new Set(dias.filter((d) => d.paso || d.esHoy).map((d) => d.fecha)));
  const proxima = dias[dias.length - 1]!;
  return (
    <Escena ancho={ancho} tope={tope} periodo={periodo} nombre={nombre} adentro={14} centro={children}>
      {({ cx, cy, R, r }) => {
        const [a, b] = [punto(cx, cy, r - 5, proxima.medio), punto(cx, cy, R * 1.082, proxima.medio)];
        return (
          <>
            <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={COLOR.accion} strokeWidth={3} strokeLinecap="round" />
            <Avance cx={cx} cy={cy} r={r} dias={dias.length} tramos={pasados} color={COLOR.accion} nombre={nombre} arranca llega={llega} />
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
