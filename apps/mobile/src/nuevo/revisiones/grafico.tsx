/**
 * Un gráfico de la revisión, con los valores que miró el profesional (`dibujo.ts` hace las cuentas).
 *
 * - **Se toca o se recorre con el dedo:** arriba sale el valor de ese día, con lo indicado. Al tocar una letra del profesional,
 *   lo de afuera de esa marca se apaga y arriba se lee entre qué valores estuvo.
 * - **Un día sin registro es un redondel hueco debajo de la línea,** que se corta: nunca es un cero.
 * - **Lo indicado va detrás:** una línea si es un objetivo, una franja si es un rango.
 * - El color dice el área; el ámbar, lo que marcó el profesional. Ninguno dice si estuvo bien o mal.
 */
import { useId, useMemo, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { fechaLarga } from '../../formato';
import { Boton } from '../boton';
import { Hoja } from '../hoja';
import { RELLENO_DEL_MACRO } from '../macros';
import { COLOR, ESPACIO, estilosPorTema, RADIO, TOQUE, type PaletaNueva } from '../tema';
import { Texto } from '../texto';
import { componerElGrafico, diaMasCercano, diaParaEmpezar, indicadoEl, leerLaSerie, loQueHubo, MEDIDAS_DEL_GRAFICO, type GraficoCompuesto, type MarcaDelProfesional, type Periodo } from './dibujo';
import { tramoEscrito, unidadALaVista, valorEscrito, type VistaDelGrafico } from './relato';

const LETRA_MAXIMA = 1.4;

/** El color de una serie: el de su macro o el de su área. */
export function colorDeLaSerie(metricId: string): keyof PaletaNueva {
  if (metricId.startsWith('nutricion.proteinas')) return RELLENO_DEL_MACRO.proteinG;
  if (metricId.startsWith('nutricion.carbohidratos')) return RELLENO_DEL_MACRO.carbohydrateG;
  if (metricId.startsWith('nutricion.grasas')) return RELLENO_DEL_MACRO.fatG;
  if (metricId.startsWith('nutricion.')) return 'nutricion2';
  if (metricId.startsWith('entrenamiento.')) return 'entrenamiento2';
  if (metricId.startsWith('antropometria.')) return 'antropometria2';
  return 'movimiento2';
}

const trazo = (puntos: readonly { readonly x: number; readonly y: number }[]): string => puntos.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');

export function GraficoDeLaRevision({
  vista,
  marcas,
  revision,
  datosAl,
  letra,
  alElegirLetra,
  alto = 250,
}: {
  readonly vista: VistaDelGrafico;
  readonly marcas: readonly MarcaDelProfesional[];
  readonly revision: Periodo;
  readonly datosAl: string;
  /** La letra del profesional que se está leyendo, o `null` si se lee un día. */
  readonly letra: string | null;
  readonly alElegirLetra: (letra: string | null) => void;
  readonly alto?: number;
}) {
  const { serie, periodo } = vista;
  const escala = Math.min(LETRA_MAXIMA, Math.max(1, useWindowDimensions().fontScale || 1));
  const [ancho, setAncho] = useState(0);
  const [fecha, setFecha] = useState<string | null>(null);
  const [enNumeros, setEnNumeros] = useState(false);
  const lectura = useMemo(() => leerLaSerie(serie, periodo, datosAl), [serie, periodo, datosAl]);
  const grafico = useMemo(
    () => (ancho > 0 ? componerElGrafico({ serie, periodo, datosAl, revision, marcas, ancho, alto: Math.round(alto + 40 * (escala - 1)), escalaDeLetra: escala }) : null),
    [serie, periodo, datosAl, revision, marcas, ancho, alto, escala],
  );
  const marca = marcas.find((m) => m.letra === letra) ?? null;
  const dia = marca ? null : (fecha ?? diaParaEmpezar(lectura));
  const altoDelDibujo = Math.round(alto + 40 * (escala - 1));
  const tocar = (x: number) => {
    const cerca = grafico ? diaMasCercano(grafico, x) : null;
    if (cerca === null) return;
    if (letra !== null) alElegirLetra(null);
    if (cerca !== fecha) setFecha(cerca);
  };
  const lado = MEDIDAS_DEL_GRAFICO.letraDeLaMarca * escala;
  return (
    <View style={estilos.bloque}>
      <Lectura vista={vista} marca={marca} dia={dia} lectura={lectura} />
      <View style={{ height: altoDelDibujo }} onLayout={(e) => setAncho(Math.round(e.nativeEvent.layout.width))}>
        {grafico ? (
          <>
            <View accessible accessibilityRole="image" accessibilityLabel={paraLeer(vista, lectura, marcas)} style={estilos.capa}>
              <Dibujo g={grafico} color={COLOR[colorDeLaSerie(serie.metricId)]} marca={marca?.letra ?? null} dia={dia} ancho={ancho} alto={altoDelDibujo} />
              {grafico.escala.map((m) => (
                <Texto key={m.texto} clase="datoChico" color="tenue" numberOfLines={1} maxFontSizeMultiplier={LETRA_MAXIMA} style={[estilos.valor, { top: m.y - 8 * escala, width: Math.max(0, grafico.izquierda - 8) }]}>
                  {m.texto}
                </Texto>
              ))}
              {grafico.eje.map((e) => (
                <View key={e.fecha} style={[estilos.fecha, { top: grafico.yDelEje, left: e.x - 36 }]}>
                  <Texto clase="datoChico" color="tenue" numberOfLines={1} maxFontSizeMultiplier={LETRA_MAXIMA}>
                    {e.texto}
                  </Texto>
                  {e.semana ? (
                    <Texto clase="datoChico" color="tenue" numberOfLines={1} maxFontSizeMultiplier={LETRA_MAXIMA}>
                      {e.semana}
                    </Texto>
                  ) : null}
                </View>
              ))}
            </View>
            <View
              style={estilos.capa}
              importantForAccessibility="no"
              onStartShouldSetResponder={() => true}
              onResponderGrant={(e) => tocar(e.nativeEvent.locationX)}
              onResponderMove={(e) => tocar(e.nativeEvent.locationX)}
              onResponderTerminationRequest={() => true}
            />
            {grafico.marcas.map((m) => (
              <Pressable
                key={m.letra}
                accessibilityRole="button"
                accessibilityLabel={`Marca ${m.letra}, ${tramoEscrito(m.desde, m.hasta).toLocaleLowerCase('es-AR')}`}
                onPress={() => alElegirLetra(m.letra === letra ? null : m.letra)}
                style={[estilos.toqueDeLaLetra, { left: m.xDeLaLetra - TOQUE / 2, top: grafico.yDeLasLetras - TOQUE / 2 }]}
              >
                <Letra letra={m.letra} lado={lado} apagada={marca !== null && m.letra !== letra} />
              </Pressable>
            ))}
          </>
        ) : null}
      </View>
      <View style={estilos.pie}>
        {grafico ? <Referencias g={grafico} color={COLOR[colorDeLaSerie(serie.metricId)]} nombre={serie.indicated?.kind === 'TARGET' ? 'Tu objetivo' : 'Lo indicado'} /> : null}
        <Boton texto="Números" etiqueta="Ver los valores en números" alto="chico" alTocar={() => setEnNumeros(true)} />
      </View>
      {enNumeros ? <EnNumeros vista={vista} lectura={lectura} alCerrar={() => setEnNumeros(false)} /> : null}
    </View>
  );
}

/** La letra de una marca del profesional: siempre en ámbar, igual en el aro, en el gráfico y en la lista. */
export function Letra({ letra, lado = MEDIDAS_DEL_GRAFICO.letraDeLaMarca, apagada = false }: { readonly letra: string; readonly lado?: number; readonly apagada?: boolean }) {
  return (
    <View style={[estilos.letra, { width: lado, height: lado, borderRadius: lado / 2 }, apagada && estilos.apagada]}>
      <Texto clase="botonChico" color="sobreSenal" maxFontSizeMultiplier={1} style={{ lineHeight: lado }}>
        {letra}
      </Texto>
    </View>
  );
}

// ─── Lo que se lee arriba ──────────────────────────────────────────────────────────────────

type Lectura = ReturnType<typeof leerLaSerie>;

function Lectura({ vista, marca, dia, lectura }: { vista: VistaDelGrafico; marca: MarcaDelProfesional | null; dia: string | null; lectura: Lectura }) {
  const { serie, nombre } = vista;
  const unidad = unidadALaVista(nombre, serie.unit);
  const conUnidad = (v: number): string => `${valorEscrito(serie, v)}${unidad ? ` ${unidad}` : ''}`;
  const unSoloDia = marca && marca.desde === marca.hasta ? marca.desde : null;
  const cual = unSoloDia ?? dia;
  if (marca && !unSoloDia) {
    const hubo = loQueHubo(lectura, marca.desde, marca.hasta);
    const faltan = hubo && lectura.porDia && hubo.sinRegistro > 0 ? ` · ${hubo.sinRegistro === 1 ? 'un día sin registro' : `${hubo.sinRegistro} días sin registro`}` : '';
    return (
      <View style={estilos.lectura} accessibilityLiveRegion="polite">
        <View style={estilos.conLetra}>
          <Letra letra={marca.letra} lado={26} />
          <Texto clase="cifra" style={estilos.crece}>
            {hubo ? (hubo.minimo === hubo.maximo ? conUnidad(hubo.minimo) : `${valorEscrito(serie, hubo.minimo)} a ${conUnidad(hubo.maximo)}`) : 'Sin registro'}
          </Texto>
        </View>
        <Texto clase="nota" color="tenue">
          {`${tramoEscrito(marca.desde, marca.hasta)}${faltan}`}
        </Texto>
      </View>
    );
  }
  if (cual === null) {
    return (
      <View style={estilos.lectura}>
        <Texto clase="cifra">Sin registro</Texto>
        <Texto clase="nota" color="tenue">
          En estos días no hay ningún valor.
        </Texto>
      </View>
    );
  }
  // Una serie por sesión puede traer dos valores del mismo día: se leen los dos.
  const valores = lectura.dias.filter((d) => d.fecha === cual).flatMap((d) => (d.valor === null ? [] : [d.valor]));
  const indicado = indicadoEl(serie, cual);
  return (
    <View style={estilos.lectura} accessibilityLiveRegion="polite">
      <View style={estilos.conLetra}>
        {marca ? <Letra letra={marca.letra} lado={26} /> : null}
        {valores.length > 0 ? (
          <Texto clase="cifraGrande" style={estilos.crece}>
            {valores.map((v) => valorEscrito(serie, v)).join(' y ')}
            {unidad ? <Texto clase="lectura" color="tenue">{` ${unidad}`}</Texto> : null}
          </Texto>
        ) : (
          <Texto clase="cifra" style={[estilos.crece, estilos.sinRegistro]}>
            Sin registro
          </Texto>
        )}
      </View>
      <Texto clase="nota" color="tenue">
        {`${fechaLarga(cual)}${indicado ? ` · ${indicado}` : ''}`}
      </Texto>
    </View>
  );
}

// ─── El dibujo ─────────────────────────────────────────────────────────────────────────────

function Dibujo({ g, color, marca, dia, ancho, alto }: { g: GraficoCompuesto; color: string; marca: string | null; dia: string | null; ancho: number; alto: number }) {
  // Los nombres de adentro de un dibujo son de toda la página en la web: uno por gráfico.
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const elegida = g.marcas.find((m) => m.letra === marca) ?? null;
  // Lo que se lee va entero; lo de antes de esta revisión o lo de afuera de la marca, más suave. Una marca de un solo día no
  // apaga el resto: se señala su punto.
  const unTramo = elegida !== null && elegida.desde !== elegida.hasta;
  const claro = elegida && unTramo ? { x: elegida.x0, ancho: Math.max(2, elegida.x1 - elegida.x0) } : { x: g.revisionDesde ?? 0, ancho: ancho - (g.revisionDesde ?? 0) };
  const enteroIgual = !unTramo && g.revisionDesde === null;
  const deLaMarca = elegida && !unTramo ? g.puntos.filter((p) => p.fecha === elegida.desde) : [];
  const laSerie = (
    <G>
      {g.conCero
        ? g.lineas.map((l, i) => (l.length > 1 ? <Path key={i} d={`${trazo(l)}L${l[l.length - 1]!.x.toFixed(1)} ${g.abajo}L${l[0]!.x.toFixed(1)} ${g.abajo}Z`} fill={`url(#relleno${id})`} /> : null))
        : null}
      {g.lineas.map((l, i) => (
        <Path key={i} d={trazo(l)} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      ))}
      {g.puntos.map((p, i) => (
        <Circle key={i} cx={p.x} cy={p.y} r={g.radio} fill={color} />
      ))}
      {g.huecos.map((h) => (
        <Circle key={h.fecha} cx={h.x} cy={g.yDeLosHuecos} r={Math.min(3, Math.max(1.6, g.porDia * 0.28))} fill="none" stroke={COLOR.tenue} strokeWidth={1.2} />
      ))}
    </G>
  );
  const delDia = dia === null ? [] : g.puntos.filter((p) => p.fecha === dia);
  const xDelDia = dia === null ? null : g.xDe(dia);
  return (
    <Svg width={ancho} height={alto}>
      <Defs>
        <LinearGradient id={`relleno${id}`} x1="0" y1={g.arriba} x2="0" y2={g.abajo} gradientUnits="userSpaceOnUse">
          <Stop offset={0} stopColor={color} stopOpacity={0.18} />
          <Stop offset={1} stopColor={color} stopOpacity={0} />
        </LinearGradient>
        <ClipPath id={`claro${id}`}>
          <Rect x={claro.x} y={0} width={Math.max(0, claro.ancho)} height={alto} />
        </ClipPath>
      </Defs>
      {g.escala.map((m, i) => (
        <Line key={m.texto} x1={g.izquierda} x2={g.derecha} y1={m.y} y2={m.y} stroke={i === 0 ? COLOR.linea : COLOR.suave} strokeWidth={1} />
      ))}
      {g.indicado?.tramos.map((t, i) =>
        g.indicado!.tipo === 'RANGE' ? (
          <Rect key={i} x={t.x0} y={t.yAlto} width={Math.max(1, t.x1 - t.x0)} height={Math.max(1, t.yBajo - t.yAlto)} rx={3} fill={color} opacity={0.16} />
        ) : (
          <Line key={i} x1={t.x0} x2={t.x1} y1={t.yAlto} y2={t.yAlto} stroke={COLOR.tinta} strokeWidth={1.4} strokeDasharray="5 5" opacity={0.62} />
        ),
      )}
      {g.marcas.map((m) => (
        <G key={m.letra} opacity={marca !== null && m.letra !== marca ? 0.35 : 1}>
          {m.desde === m.hasta ? (
            <Line x1={g.xDe(m.desde)} x2={g.xDe(m.desde)} y1={g.yDeLasLetras} y2={g.abajo} stroke={COLOR.senal} strokeWidth={1.4} opacity={0.75} />
          ) : (
            <>
              <Rect x={m.x0} y={g.yDeLasLetras} width={m.x1 - m.x0} height={Math.max(0, g.abajo - g.yDeLasLetras)} rx={4} fill={COLOR.senal} opacity={0.07} />
              <Line x1={m.x0} x2={m.x0} y1={g.yDeLasLetras} y2={g.abajo} stroke={COLOR.senal} strokeWidth={1} opacity={0.6} />
              <Line x1={m.x1} x2={m.x1} y1={g.yDeLasLetras} y2={g.abajo} stroke={COLOR.senal} strokeWidth={1} opacity={0.6} />
            </>
          )}
        </G>
      ))}
      {g.revisionDesde !== null ? <Line x1={g.revisionDesde} x2={g.revisionDesde} y1={g.arriba} y2={g.abajo} stroke={COLOR.lineaFuerte} strokeWidth={1.2} strokeDasharray="2 4" /> : null}
      {enteroIgual ? (
        laSerie
      ) : (
        <>
          <G opacity={0.34}>{laSerie}</G>
          <G clipPath={`url(#claro${id})`}>{laSerie}</G>
        </>
      )}
      {deLaMarca.map((p, i) => (
        <Circle key={i} cx={p.x} cy={p.y} r={6} fill={COLOR.fondo} stroke={COLOR.senal} strokeWidth={2.6} />
      ))}
      {xDelDia !== null ? <Line x1={xDelDia} x2={xDelDia} y1={g.arriba} y2={g.yDeLosHuecos} stroke={COLOR.accion} strokeWidth={1.2} opacity={0.7} /> : null}
      {delDia.map((p, i) => (
        <Circle key={i} cx={p.x} cy={p.y} r={5.6} fill={COLOR.fondo} stroke={COLOR.accion} strokeWidth={2.4} />
      ))}
      {xDelDia !== null && delDia.length === 0 ? <Circle cx={xDelDia} cy={g.yDeLosHuecos} r={5} fill={COLOR.fondo} stroke={COLOR.accion} strokeWidth={2} /> : null}
    </Svg>
  );
}

/** Qué es cada cosa del dibujo: solo lo que ese gráfico tiene. */
function Referencias({ g, color, nombre }: { g: GraficoCompuesto; color: string; nombre: string }) {
  const una = (clave: string, texto: string, dibujo: React.ReactNode) => (
    <View key={clave} style={estilos.referencia}>
      <Svg width={18} height={12}>
        {dibujo}
      </Svg>
      <Texto clase="nota" color="tenue">
        {texto}
      </Texto>
    </View>
  );
  return (
    <View style={estilos.referencias}>
      {g.indicado
        ? una('indicado', nombre, g.indicado.tipo === 'RANGE' ? <Rect x={0} y={1} width={18} height={10} rx={3} fill={color} opacity={0.3} /> : <Line x1={0} x2={18} y1={6} y2={6} stroke={COLOR.tinta} strokeWidth={1.4} strokeDasharray="4 3" opacity={0.75} />)
        : null}
      {g.huecos.length > 0 ? una('hueco', 'Sin registro', <Circle cx={9} cy={6} r={3} fill="none" stroke={COLOR.tenue} strokeWidth={1.2} />) : null}
      {g.revisionDesde !== null ? una('antes', 'Antes de esta revisión', <Line x1={9} x2={9} y1={0} y2={12} stroke={COLOR.lineaFuerte} strokeWidth={1.4} strokeDasharray="2 3" />) : null}
    </View>
  );
}

// ─── En números ────────────────────────────────────────────────────────────────────────────

function EnNumeros({ vista, lectura, alCerrar }: { vista: VistaDelGrafico; lectura: Lectura; alCerrar: () => void }) {
  const { serie, nombre, periodo } = vista;
  const unidad = unidadALaVista(nombre, serie.unit);
  return (
    <Hoja visible titulo={nombre} nota={`${tramoEscrito(periodo.start, periodo.end)}${unidad ? `, en ${unidad}` : ''}. Un día sin registro no cuenta como cero.`} alCerrar={alCerrar}>
      <View>
        {[...lectura.dias].reverse().map((d, i) => {
          const indicado = indicadoEl(serie, d.fecha);
          return (
            <View key={i} style={estilos.renglon} accessible>
              <View style={estilos.crece}>
                <Texto clase="lectura">{fechaLarga(d.fecha)}</Texto>
                {indicado ? (
                  <Texto clase="nota" color="tenue">
                    {indicado}
                  </Texto>
                ) : null}
              </View>
              {d.valor === null ? (
                <Texto clase="nota" color="tenue">
                  Sin registro
                </Texto>
              ) : (
                <Texto clase="nombre">{valorEscrito(serie, d.valor)}</Texto>
              )}
            </View>
          );
        })}
      </View>
    </Hoja>
  );
}

function paraLeer(vista: VistaDelGrafico, lectura: Lectura, marcas: readonly MarcaDelProfesional[]): string {
  const { serie, nombre, periodo } = vista;
  const hubo = loQueHubo(lectura, periodo.start, periodo.end);
  const unidad = unidadALaVista(nombre, serie.unit);
  const partes = [`${nombre}, ${tramoEscrito(periodo.start, periodo.end).toLocaleLowerCase('es-AR')}`];
  if (hubo) partes.push(`entre ${valorEscrito(serie, hubo.minimo)} y ${valorEscrito(serie, hubo.maximo)}${unidad ? ` ${unidad}` : ''}`);
  else partes.push('sin ningún valor');
  if (lectura.porDia && hubo && hubo.sinRegistro > 0) partes.push(`${hubo.sinRegistro} ${hubo.sinRegistro === 1 ? 'día' : 'días'} sin registro`);
  for (const m of marcas) partes.push(`marca ${m.letra}: ${tramoEscrito(m.desde, m.hasta).toLocaleLowerCase('es-AR')}${m.texto ? `, ${m.texto}` : ''}`);
  return `${partes.join('. ')}. Con «Números» se lee cada valor.`;
}


const estilos = estilosPorTema((C) => ({
  bloque: { gap: ESPACIO.chico },
  capa: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  valor: { position: 'absolute', left: 0, textAlign: 'right' },
  fecha: { position: 'absolute', width: 72, alignItems: 'center' },
  toqueDeLaLetra: { position: 'absolute', width: TOQUE, height: TOQUE, alignItems: 'center', justifyContent: 'center' },
  letra: { alignItems: 'center', justifyContent: 'center', backgroundColor: C.senal },
  apagada: { opacity: 0.45 },
  // Dos renglones siempre, para que el dibujo no salte al pasar de un día a una letra.
  lectura: { minHeight: 62, justifyContent: 'flex-end', gap: 2 },
  conLetra: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico },
  crece: { flexShrink: 1, flexGrow: 1 },
  sinRegistro: { color: C.tenue },
  pie: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: ESPACIO.chico },
  referencias: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: ESPACIO.normal, rowGap: 4, flexShrink: 1 },
  referencia: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  renglon: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: ESPACIO.medio, minHeight: 52, paddingVertical: ESPACIO.chico, borderBottomWidth: 1, borderBottomColor: C.suave, borderRadius: RADIO.control },
}));
