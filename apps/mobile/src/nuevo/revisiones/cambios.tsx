/**
 * De antes a ahora, un renglón por medida: el nombre, los dos valores y el cambio, con una línea que va de uno al otro.
 *
 * Todas las líneas usan la misma escala, la del cambio más grande en proporción: así se ve cuál se movió más, y una que casi
 * no se movió queda casi plana. Subir y bajar van del mismo color: el dibujo no dice si estuvo bien o mal.
 */
import { numero } from '@be/domain';
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { fechaCorta } from '../../formato';
import { COLOR, ESPACIO, estilosPorTema, type PaletaNueva } from '../tema';
import { Texto } from '../texto';
import { Letra } from './grafico';

export interface FilaDelCambio {
  readonly clave: string;
  /** La marca del profesional en esa medida, con lo que escribió. */
  readonly letra?: string | null;
  readonly nota?: string | null;
  readonly decimales?: number;
  readonly nombre: string;
  readonly antes: number | null;
  readonly ahora: number | null;
  readonly unidad: string;
  /** «−1,2 kg», o `null` si no se pueden restar. */
  readonly cambio: string | null;
  readonly color: keyof PaletaNueva;
}

const ALTO_DEL_AVANCE = 92;

/**
 * Lo que avanzó, a lo grande: cada uno con su línea de punta a punta, de lo que había a lo que hay. La raya punteada es de
 * dónde partió. Todas usan la misma escala, como los renglones de abajo.
 */
export function LosAvances({ filas }: { readonly filas: readonly (FilaDelCambio & { readonly desde: string | null; readonly hasta: string | null })[] }) {
  const [ancho, setAncho] = useState(0);
  const mayor = Math.max(0.01, ...filas.map((f) => Math.abs(proporcion(f))));
  return (
    <View style={estilos.avances} onLayout={(e) => setAncho(Math.round(e.nativeEvent.layout.width))}>
      {filas.map((f) => {
        const escrito = (v: number | null): string => (v === null ? 'sin dato' : `${numero(v, f.decimales ?? 1)}${f.unidad ? ` ${f.unidad}` : ''}`);
        const y = (proporcion(f) / mayor) * (ALTO_DEL_AVANCE / 2 - 14);
        const [y0, y1] = [ALTO_DEL_AVANCE / 2 + y, ALTO_DEL_AVANCE / 2 - y];
        const [x0, x1] = [10, Math.max(20, ancho - 12)];
        const punta = (v: number | null, fecha: string | null, alFinal: boolean) => (
          <View style={alFinal ? estilos.alFinal : null}>
            <Texto clase={alFinal ? 'nombre' : 'lectura'} color={alFinal ? 'tinta' : 'tenue'}>
              {escrito(v)}
            </Texto>
            {fecha ? (
              <Texto clase="nota" color="tenue">
                {fechaCorta(fecha)}
              </Texto>
            ) : null}
          </View>
        );
        return (
          <View key={f.clave} style={estilos.avance} accessible accessibilityLabel={`${f.nombre}: de ${escrito(f.antes)}${f.desde ? `, el ${fechaCorta(f.desde)}` : ''}, a ${escrito(f.ahora)}${f.hasta ? `, el ${fechaCorta(f.hasta)}` : ''}${f.cambio ? `. Cambio: ${f.cambio}` : ''}`}>
            <View style={estilos.cabeza}>
              <Texto clase="nombre" style={estilos.textos}>
                {f.nombre}
              </Texto>
              <Texto clase="cifra">{f.cambio ?? '—'}</Texto>
            </View>
            {ancho > 0 ? (
              <Svg width={ancho} height={ALTO_DEL_AVANCE} accessible={false} importantForAccessibility="no-hide-descendants">
                <Path d={`M${x0} ${y0}L${x1} ${y1}L${x1} ${y0}Z`} fill={COLOR[f.color]} opacity={0.14} />
                <Line x1={x0} x2={x1} y1={y0} y2={y0} stroke={COLOR.tenue} strokeWidth={1.2} strokeDasharray="3 5" opacity={0.7} />
                <Line x1={x0} x2={x1} y1={y0} y2={y1} stroke={COLOR[f.color]} strokeWidth={2.6} strokeLinecap="round" />
                <Circle cx={x0} cy={y0} r={6} fill={COLOR.fondo} stroke={COLOR[f.color]} strokeWidth={2.4} />
                <Circle cx={x1} cy={y1} r={7.5} fill={COLOR[f.color]} />
              </Svg>
            ) : (
              <View style={{ height: ALTO_DEL_AVANCE }} />
            )}
            <View style={estilos.puntas}>
              {punta(f.antes, f.desde, false)}
              {punta(f.ahora, f.hasta, true)}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const ANCHO = 84;
const ALTO = 40;

const proporcion = (f: FilaDelCambio): number => (f.antes === null || f.ahora === null || f.antes === 0 ? 0 : (f.ahora - f.antes) / Math.abs(f.antes));

export function LosCambios({ filas, desde, hasta }: { readonly filas: readonly FilaDelCambio[]; readonly desde: string | null; readonly hasta: string | null }) {
  const mayor = Math.max(0.01, ...filas.map((f) => Math.abs(proporcion(f))));
  return (
    <View>
      {desde && hasta ? (
        <View style={estilos.fechas}>
          <Texto clase="nota" color="tenue">{`Del ${fechaCorta(desde)} al ${fechaCorta(hasta)}`}</Texto>
        </View>
      ) : null}
      {filas.map((f) => {
        const y = (proporcion(f) / mayor) * (ALTO / 2 - 7);
        const escrito = (v: number | null): string => (v === null ? 'sin dato' : numero(v, f.decimales ?? 1));
        const unidad = f.unidad ? ` ${f.unidad}` : '';
        return (
          <View key={f.clave} style={estilos.fila} accessible accessibilityLabel={`${f.letra ? `Marca ${f.letra}. ` : ''}${f.nombre}: de ${escrito(f.antes)} a ${escrito(f.ahora)}${unidad}${f.cambio ? `. Cambio: ${f.cambio}` : ''}${f.nota ? `. ${f.nota}` : ''}`}>
            {f.letra ? <Letra letra={f.letra} lado={26} /> : null}
            <View style={estilos.textos}>
              <Texto clase="lectura">{f.nombre}</Texto>
              <Texto clase="nota" color="tenue">
                {`${escrito(f.antes)} → `}
                <Texto clase="notaFuerte">{`${escrito(f.ahora)}${unidad}`}</Texto>
              </Texto>
              {f.nota ? <Texto clase="nota">{f.nota}</Texto> : null}
            </View>
            {f.antes !== null && f.ahora !== null ? (
              <Svg width={ANCHO} height={ALTO} accessible={false}>
                <Line x1={8} y1={ALTO / 2 + y} x2={ANCHO - 8} y2={ALTO / 2 - y} stroke={COLOR[f.color]} strokeWidth={2} strokeLinecap="round" />
                <Circle cx={8} cy={ALTO / 2 + y} r={4} fill={COLOR.fondo} stroke={COLOR[f.color]} strokeWidth={2} />
                <Circle cx={ANCHO - 8} cy={ALTO / 2 - y} r={5} fill={COLOR[f.color]} />
              </Svg>
            ) : null}
            <View style={estilos.cambio}>
              <Texto clase="nombre" style={estilos.aLaDerecha}>
                {f.cambio ?? '—'}
              </Texto>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  avances: { gap: ESPACIO.grande },
  avance: { gap: ESPACIO.minimo, paddingBottom: ESPACIO.normal, borderBottomWidth: 1, borderBottomColor: C.suave },
  cabeza: { flexDirection: 'row', alignItems: 'baseline', gap: ESPACIO.medio },
  puntas: { flexDirection: 'row', justifyContent: 'space-between', gap: ESPACIO.medio },
  alFinal: { alignItems: 'flex-end' },
  fechas: { paddingBottom: ESPACIO.minimo },
  fila: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, minHeight: 64, paddingVertical: ESPACIO.chico, borderBottomWidth: 1, borderBottomColor: C.suave },
  textos: { flex: 1, minWidth: 0 },
  cambio: { minWidth: 72 },
  aLaDerecha: { textAlign: 'right' },
}));
