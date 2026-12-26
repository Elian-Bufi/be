/**
 * Los dos aros de una revisión: el del período que miró el profesional y el que espera la próxima. Es el aro de Inicio con
 * otro tiempo: acá cada pedazo es un día.
 *
 * - **Un día con algo registrado va en el color del área; uno sin registro, en una línea fina.** No es una cuenta de lo que
 *   faltó: es dónde hay datos y dónde no.
 * - **Las letras son las del profesional,** en las fechas que marcó. Tocar una lleva a lo que vio ahí.
 */
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Defs, Line, Path, RadialGradient, Stop } from 'react-native-svg';

import { punto, trazoDelArco, VUELTA } from '../aro/geometria';
import { COLOR, estilosPorTema, partido, TOQUE } from '../tema';
import { Texto } from '../texto';
import { adentroDelAro, diasDelAro, esperaEnElAro, fechasDelAro, marcaEnElAro, separarEnElAro } from './aro-geometria';
import type { MarcaDelProfesional, Periodo } from './dibujo';
import { Letra } from './grafico';
import { diasConRegistro, NOMBRE_DEL_AREA, tramoEscrito, type AreaDeLaRevision } from './relato';

const LETRA_MAXIMA = 1.3;
/** Dónde va cada cosa, desde la línea hacia afuera y hacia adentro. */
const FUERA = { marca: 9, letra: 25 } as const;
/** El lugar alrededor del aro: con letras, lo que ocupan; sin ellas, el aire. Arriba, si va, el período escrito. */
const CON_LETRAS = 38;
const SIN_LETRAS = 12;
const CON_EL_PERIODO = 36;

/** Lo que ocupa cada aro además de su vuelta, de arriba abajo: para saber de qué tamaño entra en la vista. */
export const altoAlrededorDelPeriodo = (conMarcas: boolean): number => 2 * (conMarcas ? CON_LETRAS : SIN_LETRAS);
export const ALTO_ALREDEDOR_DE_LA_ESPERA = CON_EL_PERIODO + SIN_LETRAS;

/** El radio que entra en un ancho, con lo que va alrededor. */
const radioDelAro = (ancho: number, tope: number): number => Math.round(Math.max(88, Math.min(tope, ancho / 2 - CON_LETRAS)));

function Escena({ ancho, R, arriba, abajo, nombre, children, sobreElAro, centro }: { ancho: number; R: number; arriba: number; abajo: number; nombre: string; children: ReactNode; sobreElAro?: ReactNode; centro: ReactNode }) {
  const alto = 2 * R + arriba + abajo;
  const cx = ancho / 2;
  const cy = arriba + R;
  const luz = [partido(COLOR.luz), partido(COLOR.luzMedia), partido(COLOR.luzFin)];
  const lado = 2 * (R - 42);
  // El dibujo es una sola imagen para el lector: lo dice quien lo usa.
  return (
    <View style={{ width: ancho, height: alto }}>
      <Svg width={ancho} height={alto} style={estilos.capa} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
        <Defs>
          <RadialGradient id={`luz-${nombre}`} cx={cx} cy={cy} r={R * 1.02} gradientUnits="userSpaceOnUse">
            <Stop offset={0} stopColor={luz[0]!.color} stopOpacity={luz[0]!.opacidad} />
            <Stop offset={0.46} stopColor={luz[1]!.color} stopOpacity={luz[1]!.opacidad} />
            <Stop offset={1} stopColor={luz[2]!.color} stopOpacity={luz[2]!.opacidad} />
          </RadialGradient>
        </Defs>
        <Circle cx={cx} cy={cy} r={R * 1.02} fill={`url(#luz-${nombre})`} />
        {children}
      </Svg>
      <View style={[estilos.centro, { left: cx - lado / 2, top: cy - lado / 2, width: lado, height: lado }]}>{centro}</View>
      {sobreElAro}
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
  const R = radioDelAro(ancho, tope);
  const alrededor = marcas.length > 0 ? CON_LETRAS : SIN_LETRAS;
  const cx = ancho / 2;
  const cy = alrededor + R;
  const enElAro = diasDelAro(periodo);
  const fechas = fechasDelAro(periodo, R);
  const grosor = enElAro.length > 62 ? 6 : 9;
  const color = area === 'NUTRICION' ? COLOR.nutricion2 : COLOR.entrenamiento2;
  const lugares = marcas.map((m) => marcaEnElAro(m, periodo));
  const medios = separarEnElAro(lugares.map((l) => l.medio), 27 / (VUELTA * (R + FUERA.letra)));
  return (
    <Escena
      ancho={ancho}
      R={R}
      arriba={alrededor}
      abajo={alrededor}
      nombre={`periodo-${area}-${ancho}`}
      centro={children}
      sobreElAro={
        <>
          {fechas.map((d) => {
            const q = punto(cx, cy, R - grosor / 2 - adentroDelAro(d.texto, d.medio), d.medio);
            return (
              <View key={d.fecha} pointerEvents="none" style={[estilos.fecha, { left: q.x - 24, top: q.y - 8 }]} accessible={false} importantForAccessibility="no-hide-descendants">
                <Texto clase="datoChico" color="tenue" numberOfLines={1} maxFontSizeMultiplier={1.1}>
                  {d.texto}
                </Texto>
              </View>
            );
          })}
          {marcas.map((m, i) => {
            const q = punto(cx, cy, R + FUERA.letra, medios[i]!);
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
          })}
        </>
      }
    >
      {enElAro.map((d) => {
        const lleno = dias?.has(d.fecha) ?? false;
        return <Path key={d.fecha} d={trazoDelArco(cx, cy, R, d)} fill="none" stroke={lleno ? color : COLOR.aroRaya} strokeWidth={lleno ? grosor : 1.6} strokeLinecap="butt" />;
      })}
      {fechas.map((d) => {
        if (d.corte === null) return null;
        const [a, b] = [punto(cx, cy, R - grosor / 2 - 9, d.corte), punto(cx, cy, R - grosor / 2 - 3, d.corte)];
        return <Line key={d.fecha} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={COLOR.lineaFuerte} strokeWidth={1.4} />;
      })}
      {lugares.map((l, i) => (
        <Path key={marcas[i]!.letra} d={trazoDelArco(cx, cy, R + FUERA.marca, l)} fill="none" stroke={COLOR.senal} strokeWidth={2.4} strokeLinecap="round" />
      ))}
    </Escena>
  );
}

/** El mismo período, chico: para la lista. Sin letras ni fechas, que no entrarían. */
export function AroChico({ lado, area, periodo, dias, children }: { readonly lado: number; readonly area: AreaDeLaRevision; readonly periodo: Periodo; readonly dias: ReadonlySet<string> | null; readonly children: ReactNode }) {
  const c = lado / 2;
  const R = c - 5;
  const color = area === 'NUTRICION' ? COLOR.nutricion2 : COLOR.entrenamiento2;
  return (
    <View style={[estilos.chico, { width: lado, height: lado }]}>
      <Svg width={lado} height={lado} style={estilos.capa} accessible={false} importantForAccessibility="no-hide-descendants">
        {diasDelAro(periodo).map((d) => {
          const lleno = dias?.has(d.fecha) ?? false;
          return <Path key={d.fecha} d={trazoDelArco(c, c, R, d)} fill="none" stroke={lleno ? color : COLOR.aroRaya} strokeWidth={lleno ? 6 : 1.6} strokeLinecap="butt" />;
        })}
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

/** De la última revisión a la que viene: lo que pasó, en línea entera; lo que falta, punteado; hoy, en celeste. */
export function AroDeLaEspera({ ancho, tope, desde, hasta, hoy, children }: { readonly ancho: number; readonly tope: number; readonly desde: string; readonly hasta: string; readonly hoy: string; readonly children: ReactNode }) {
  const R = radioDelAro(ancho, tope);
  const cx = ancho / 2;
  const cy = CON_EL_PERIODO + R;
  const { dias } = esperaEnElAro(desde, hasta, hoy);
  const deHoy = dias.find((d) => d.esHoy);
  const lugarDeHoy = deHoy ? punto(cx, cy, R, deHoy.medio) : null;
  const ultimo = dias[dias.length - 1]!;
  const fin = punto(cx, cy, R, ultimo.medio);
  return (
    <Escena
      ancho={ancho}
      R={R}
      arriba={CON_EL_PERIODO}
      abajo={SIN_LETRAS}
      nombre={`espera-${ancho}`}
      centro={children}
      sobreElAro={
        <View style={estilos.arriba} pointerEvents="none">
          <Texto clase="notaFuerte" color="tenue" numberOfLines={1} maxFontSizeMultiplier={LETRA_MAXIMA}>
            {tramoEscrito(desde < hasta ? desde : hasta, hasta)}
          </Texto>
        </View>
      }
    >
      {dias.map((d) => (d.esHoy ? null : <Path key={d.fecha} d={trazoDelArco(cx, cy, R, d)} fill="none" stroke={d.paso ? COLOR.aroRayaMayor : COLOR.aroRaya} strokeWidth={d.paso ? 5 : 1.8} strokeLinecap="butt" />))}
      <Circle cx={fin.x} cy={fin.y} r={8} fill={COLOR.fondo} stroke={COLOR.tinta} strokeWidth={2} />
      {lugarDeHoy ? <Circle cx={lugarDeHoy.x} cy={lugarDeHoy.y} r={5.4} fill={COLOR.accion} /> : null}
    </Escena>
  );
}

const estilos = estilosPorTema(() => ({
  capa: { position: 'absolute', left: 0, top: 0 },
  chico: { alignItems: 'center', justifyContent: 'center' },
  centro: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  arriba: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center' },
  fecha: { position: 'absolute', width: 48, alignItems: 'center' },
  toque: { position: 'absolute', width: TOQUE, height: TOQUE, alignItems: 'center', justifyContent: 'center' },
  apretada: { opacity: 0.6 },
}));
