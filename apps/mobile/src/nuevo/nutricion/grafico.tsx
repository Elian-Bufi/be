/**
 * El gráfico de «Registros»: un punto por día con cantidades, la media de cada semana en una franja y lo indicado en línea
 * cortada. Se toca o se recorre con el dedo para leer un día.
 *
 * - Punto lleno: todos los registros de ese día tienen cantidades. Punto hueco: falta alguna, y es un subtotal.
 * - Un día sin cantidades no tiene punto: no es un cero. Si tiene registros, lleva una rayita abajo.
 * - Lo indicado se dibuja desde el día en que se activó el plan de ahora: del anterior, la app no lo sabe.
 */
import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { numero } from '@be/domain';
import { fechaCorta } from '../../formato';
import { COLOR, estilosPorTema, type PaletaNueva } from '../tema';
import { Texto } from '../texto';
import { diaConDatosMasCerca, escalaDe, fechasDelEje, mediasPorSemana, type DiaDeLaSerie, type NutrienteDeLaSerie } from './serie';

export interface LineaDelGrafico {
  readonly nutriente: NutrienteDeLaSerie;
  readonly color: keyof PaletaNueva;
  /** Lo indicado por día, o `null` si no está en gramos o no se sabe. */
  readonly indicado: number | null;
}

const ALTO = 176;
const ARRIBA = 10;
const ABAJO = 26;
const IZQUIERDA = 42;
const DERECHA = 10;

export function GraficoDeRegistros({
  dias,
  lineas,
  hoy,
  indicadoDesde,
  ancho,
  elegido,
  alElegir,
  paraLeer,
}: {
  readonly dias: readonly DiaDeLaSerie[];
  readonly lineas: readonly LineaDelGrafico[];
  readonly hoy: string;
  readonly indicadoDesde: string | null;
  readonly ancho: number;
  readonly elegido: number | null;
  readonly alElegir: (indice: number) => void;
  readonly paraLeer: string;
}) {
  const plano = useMemo(() => {
    const valores = lineas.flatMap((l) => [...dias.map((d) => d.valores[l.nutriente]).filter((v): v is number => v !== null), ...(l.indicado !== null ? [l.indicado] : [])]);
    return { escala: escalaDe(valores), semanas: lineas.map((l) => ({ ...l, medias: mediasPorSemana(dias, l.nutriente, hoy) })) };
  }, [dias, lineas, hoy]);
  const { escala, semanas } = plano;
  if (escala === null || dias.length === 0) return null;

  const deAncho = ancho - IZQUIERDA - DERECHA;
  const deAlto = ALTO - ARRIBA - ABAJO;
  const paso = deAncho / dias.length;
  const x = (i: number): number => IZQUIERDA + paso * (i + 0.5);
  const y = (v: number): number => ARRIBA + deAlto * (1 - (v - escala.min) / (escala.max - escala.min));
  const indiceDe = (fecha: string): number => dias.findIndex((d) => d.fecha === fecha);
  const piso = ARRIBA + deAlto;
  const radio = Math.max(2, Math.min(4, paso * 0.36));
  const desde = indicadoDesde === null ? -1 : indicadoDesde <= dias[0]!.fecha ? 0 : indiceDe(indicadoDesde);
  const tocar = (locationX: number) => {
    const i = diaConDatosMasCerca(dias, Math.max(0, Math.min(dias.length - 1, Math.floor((locationX - IZQUIERDA) / paso))));
    if (i !== null) alElegir(i);
  };

  return (
    <View style={{ height: ALTO }}>
      <View accessible accessibilityRole="image" accessibilityLabel={paraLeer} style={estilos.capa}>
        <Svg width={ancho} height={ALTO}>
          {escala.marcas.map((m) => (
            <Line key={m} x1={IZQUIERDA} x2={ancho - DERECHA} y1={y(m)} y2={y(m)} stroke={COLOR.suave} strokeWidth={1} />
          ))}
          {elegido !== null && dias[elegido] ? <Line x1={x(elegido)} x2={x(elegido)} y1={ARRIBA} y2={piso} stroke={COLOR.lineaFuerte} strokeWidth={1} /> : null}
          {semanas.flatMap((l) =>
            l.medias.map((m) => {
              const a = IZQUIERDA + paso * indiceDe(m.desde);
              const b = IZQUIERDA + paso * (indiceDe(m.hasta) + 1);
              return <Rect key={`${l.nutriente}-${m.desde}`} x={a + 1} width={Math.max(2, b - a - 2)} y={y(m.media) - 4} height={8} rx={4} fill={COLOR[l.color]} opacity={0.28} />;
            }),
          )}
          {desde >= 0
            ? lineas.map((l) =>
                l.indicado === null ? null : (
                  <Line key={`indicado-${l.nutriente}`} x1={IZQUIERDA + paso * desde} x2={ancho - DERECHA} y1={y(l.indicado)} y2={y(l.indicado)} stroke={lineas.length > 1 ? COLOR[l.color] : COLOR.tinta} strokeWidth={1.5} strokeDasharray="5 4" />
                ),
              )
            : null}
          {lineas.flatMap((l) =>
            dias.map((d, i) => {
              const v = d.valores[l.nutriente];
              if (v === null) return null;
              return <Circle key={`${l.nutriente}-${d.fecha}`} cx={x(i)} cy={y(v)} r={i === elegido ? radio + 1.5 : radio} fill={d.entero ? COLOR[l.color] : COLOR.fondo} stroke={COLOR[l.color]} strokeWidth={1.75} />;
            }),
          )}
          {dias.map((d, i) => (d.registros > 0 && d.suman === 0 ? <Line key={`sin-${d.fecha}`} x1={x(i) - 3} x2={x(i) + 3} y1={piso - 3} y2={piso - 3} stroke={COLOR.tenue} strokeWidth={1.5} strokeDasharray="2 2" /> : null))}
        </Svg>
        {escala.marcas.map((m) => (
          <Texto key={m} clase="datoChico" color="tenue" style={[estilos.marca, { top: y(m) - 9, width: IZQUIERDA - 6 }]} maxFontSizeMultiplier={1.2} numberOfLines={1}>
            {numero(m, 0)}
          </Texto>
        ))}
        {fechasDelEje(
          dias.map((d) => d.fecha),
          ancho < 340 ? 3 : 4,
        ).map((i, k, todas) => (
          <Texto
            key={i}
            clase="datoChico"
            color="tenue"
            maxFontSizeMultiplier={1.2}
            numberOfLines={1}
            style={[estilos.fecha, { top: piso + 6, left: k === 0 ? IZQUIERDA : k === todas.length - 1 ? ancho - DERECHA - 72 : x(i) - 36, textAlign: k === 0 ? 'left' : k === todas.length - 1 ? 'right' : 'center' }]}
          >
            {fechaCorta(dias[i]!.fecha)}
          </Texto>
        ))}
      </View>
      {/* La capa que se toca va arriba de todo y ocupa el gráfico entero: el dedo no tiene que acertarle al punto. */}
      <View
        style={estilos.capa}
        importantForAccessibility="no"
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => tocar(e.nativeEvent.locationX)}
        onResponderMove={(e) => tocar(e.nativeEvent.locationX)}
        onResponderTerminationRequest={() => true}
      />
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  capa: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  marca: { position: 'absolute', left: 0, textAlign: 'right' },
  fecha: { position: 'absolute', width: 72 },
}));
