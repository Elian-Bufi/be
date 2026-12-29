/**
 * Lo que el profesional miró en cada hallazgo, vivo: sus gráficos con los valores que él vio, el cuerpo con las dos tomas o
 * las dos fotos. Nada se completa: lo que no se puede ver, se dice.
 */
import { nombreCortoDeMetrica, tomasDelPeriodo, type HallazgoLeido, type InformeParaLasSalidas } from '@be/domain';
import { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { api } from '../../api';
import { familiaDelSitio } from '../../disposicion-de-la-toma';
import { sexoDeLasFormulas } from '../../figura-de-la-persona';
import { fechaCorta } from '../../formato';
import { diferencia } from '../../informe-en-la-app';
import { useFichasDeEjercicios } from '../../fichas-de-ejercicios';
import { useLecturaRecordada } from '../../lecturas';
import { conNombresPorFecha } from '../../nombres-de-las-tomas';
import { ElegirLaFigura, useFiguraDeLasMedidas } from '../evolucion/elegir-figura';
import { resumenDe } from '../../serie-de-la-medida';
import { Boton } from '../boton';
import { leerMiAnio } from '../evolucion/anio';
import { Cortina, Foto } from '../evolucion/fotos';
import { LAMINA } from '../evolucion/lamina';
import { LaminaDeLaToma } from '../evolucion/medidas';
import { useSexoDelPerfil } from '../evolucion/sexo-del-perfil';
import { Icono } from '../icono';
import { useAltoDeLaVista } from '../medidas-del-marco';
import { COLOR, ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';
import { useEsCompu } from '../usar-compu';
import { LosCambios } from './cambios';
import { diasDelPeriodo, fechasDelPeriodo, marcasDelPeriodo, separarLasLetras, type MarcaDelProfesional, type Periodo } from './dibujo';
import { GraficoDeLaRevision, Letra } from './grafico';
import type { AlPerderLaSesion } from './lecturas';
import { tramoEscrito, vistasDelHallazgo, type AreaDeLaRevision, type VistaDelGrafico } from './relato';

/** En la computadora, lo que hay alrededor de la evidencia: la tira de partes y el aire. Las pestañas van en la cabecera. */
const FUERA_DE_LA_EVIDENCIA = 72;
const RENGLON_DE_BOTONES = 52;
/** La fecha debajo de cada foto, cuando van al lado. */
const RENGLON_DE_LA_FECHA = 28;

/** Lo que va con un gráfico además del dibujo: lo que se lee arriba y las referencias de abajo. */
const FUERA_DEL_DIBUJO = 146;
/** En el teléfono, y hasta cuánto crece en una ventana con lugar. */
const ALTO_DEL_DIBUJO = { siempre: 250, grande: 420 } as const;
const ALTO_DEL_CUERPO = { siempre: LAMINA.altoDelCuerpo, grande: 540 } as const;
const ALTO_DE_LA_FOTO = { siempre: 440, grande: 640 } as const;

/** Lo más alto que puede ser una figura o una foto para verse entera; en el teléfono la pantalla se recorre. */
function useTopeDeLaVista(renglonesDeBotones: number, { siempre, grande }: { readonly siempre: number; readonly grande: number }, { ademas = 0, minimo = 250 }: { readonly ademas?: number; readonly minimo?: number } = {}): number {
  const compu = useEsCompu();
  const vista = useAltoDeLaVista();
  return compu && vista !== null ? Math.round(Math.max(minimo, Math.min(grande, vista - FUERA_DE_LA_EVIDENCIA - ademas - renglonesDeBotones * RENGLON_DE_BOTONES))) : siempre;
}

export interface LoDelHallazgo {
  readonly token: string;
  readonly area: AreaDeLaRevision;
  readonly informe: InformeParaLasSalidas;
  readonly hallazgo: HallazgoLeido;
  readonly dias: ReadonlySet<string> | null;
  readonly letra: string | null;
  readonly alElegirLetra: (letra: string | null) => void;
  readonly sesionPerdida: AlPerderLaSesion;
}

export function EvidenciaDelHallazgo(p: LoDelHallazgo) {
  if (p.hallazgo.evidence.kind === 'FIGURE') return <ElCuerpo {...p} evidencia={p.hallazgo.evidence} />;
  if (p.hallazgo.evidence.kind === 'PHOTOS') return <LasDosFotos evidencia={p.hallazgo.evidence} />;
  return <LosGraficos {...p} />;
}

// ─── Los gráficos ──────────────────────────────────────────────────────────────────────────

function LosGraficos({ token, informe, hallazgo, area, dias, letra, alElegirLetra, sesionPerdida }: LoDelHallazgo) {
  const { vistas, sinValores } = useMemo(() => vistasDelHallazgo(informe, hallazgo), [informe, hallazgo]);
  // Un título guardado sin el ejercicio se completa con su nombre del catálogo; si no se pudo leer, el gráfico se ve igual.
  const sinNombrar = useMemo(() => [...new Set(vistas.flatMap((v) => (v.ejercicioId ? [v.ejercicioId] : [])))], [vistas]);
  const leidas = useFichasDeEjercicios(token, sinNombrar, sesionPerdida, sinNombrar.length > 0);
  const fichas = leidas.tipo === 'listas' ? leidas.fichas : null;
  const graficos = useMemo(() => {
    const porClave = new Map<string, VistaDelGrafico[]>();
    for (const v of vistas) porClave.set(v.grafico, [...(porClave.get(v.grafico) ?? []), v]);
    return [...porClave.values()].map((suyas) => {
      const [primera] = suyas;
      const de = primera!.de ?? (primera!.ejercicioId ? (fichas?.get(primera!.ejercicioId)?.name ?? null) : null);
      return { clave: primera!.grafico, nombre: de ?? suyas.map((v) => v.corto).join(' y '), de, vistas: suyas };
    });
  }, [vistas, fichas]);
  // Al pasar a otro gráfico queda la misma medida, si la tiene: de la carga de un ejercicio a la carga del otro.
  const [elegido, setElegido] = useState<{ grafico: string | null; corto: string | null }>({ grafico: null, corto: null });
  const grafico = graficos.find((g) => g.clave === elegido.grafico) ?? graficos[0];
  const vista = grafico?.vistas.find((v) => v.corto === elegido.corto) ?? grafico?.vistas[0];
  const revision: Periodo = { start: informe.period.start, end: informe.period.end };
  const marcas = useMemo(() => (vista ? marcasDelPeriodo(hallazgo.signals, vista.periodo) : []), [vista, hallazgo]);
  // Cada nombre va una sola vez: lo que dice un botón no se repite en un título.
  const variosGraficos = graficos.length > 1;
  const variasSeries = (grafico?.vistas.length ?? 0) > 1;
  const titulo = !vista || !grafico || variosGraficos ? null : (grafico.de ?? (variasSeries ? null : vista.corto));
  const alto = useTopeDeLaVista((variosGraficos ? 1 : 0) + (variasSeries ? 1 : 0), ALTO_DEL_DIBUJO, { ademas: FUERA_DEL_DIBUJO + (titulo ? 48 : 0), minimo: 190 });
  if (!vista || !grafico) {
    const periodo = hallazgo.evidence.kind === 'CHARTS' ? hallazgo.evidence.period : revision;
    return (
      <View style={estilos.bloque}>
        <CintaDeLosDias area={area} periodo={periodo} dias={dias} marcas={marcasDelPeriodo(hallazgo.signals, periodo)} letra={letra} />
        <Texto clase="nota" color="tenue">
          {`Este gráfico no tiene valores para mostrarte acá${dias ? ': se ven los días con registro y lo que marcó tu profesional' : ''}. Si tenés dudas, preguntale.`}
        </Texto>
      </View>
    );
  }
  const aclara = [variasSeries || titulo === vista.corto || (variosGraficos && grafico.de === null) ? null : vista.corto, vista.aclara].filter((t) => t !== null).join(' · ');
  return (
    <View style={estilos.bloque}>
      {titulo || aclara ? (
        <View>
          {titulo ? <Texto clase="seccion">{titulo}</Texto> : null}
          {aclara ? (
            <Texto clase="nota" color="tenue">
              {aclara}
            </Texto>
          ) : null}
        </View>
      ) : null}
      {variosGraficos ? (
        <View style={estilos.botones} accessibilityRole="radiogroup" accessibilityLabel="Qué gráfico ver">
          {graficos.map((g) => (
            <Boton key={g.clave} texto={g.nombre} alto="chico" elegido={g === grafico} alTocar={() => setElegido({ grafico: g.clave, corto: vista.corto })} />
          ))}
        </View>
      ) : null}
      {variasSeries ? (
        <View style={estilos.botones} accessibilityRole="radiogroup" accessibilityLabel="Qué medida ver">
          {grafico.vistas.map((v) => (
            <Boton key={v.clave} texto={v.corto} alto="chico" elegido={v === vista} alTocar={() => setElegido({ grafico: grafico.clave, corto: v.corto })} />
          ))}
        </View>
      ) : null}
      <GraficoDeLaRevision key={vista.clave} vista={vista} marcas={marcas} revision={revision} datosAl={informe.chartData?.dataAsOf ?? informe.period.end} letra={letra} alElegirLetra={alElegirLetra} alto={alto} />
      {sinValores > 0 ? (
        <Texto clase="nota" color="tenue">
          {sinValores === 1 ? 'Tu profesional miró un gráfico más, que no tiene valores para mostrarte acá.' : `Tu profesional miró ${sinValores} gráficos más, que no tienen valores para mostrarte acá.`}
        </Texto>
      ) : null}
    </View>
  );
}

/** Sin los valores guardados: qué días tienen algo registrado y dónde marcó el profesional. Ni una altura, porque no se sabe. */
export function CintaDeLosDias({ area, periodo, dias, marcas, letra }: { readonly area: AreaDeLaRevision; readonly periodo: Periodo; readonly dias: ReadonlySet<string> | null; readonly marcas: readonly MarcaDelProfesional[]; readonly letra: string | null }) {
  const [ancho, setAncho] = useState(0);
  // Sin marcas no hay letras arriba: queda solo la cinta.
  const alto = marcas.length > 0 ? 92 : 42;
  const n = diasDelPeriodo(periodo);
  const porDia = (ancho - 4) / n;
  const fechas = fechasDelPeriodo(periodo);
  const x = (f: string): number => 2 + fechas.indexOf(f) * porDia;
  const lados = marcas.map((m) => ({ x0: x(m.desde), x1: x(m.hasta) + porDia }));
  const letras = separarLasLetras(lados.map((l) => (l.x0 + l.x1) / 2), 26, 11, Math.max(11, ancho - 11));
  const color = area === 'NUTRICION' ? COLOR.nutricion2 : COLOR.entrenamiento2;
  const cuantos = dias ? fechas.filter((f) => dias.has(f)).length : null;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${tramoEscrito(periodo.start, periodo.end)}.${cuantos === null ? '' : ` ${cuantos} ${cuantos === 1 ? 'día' : 'días'} con registro.`}${marcas.map((m) => ` Marca ${m.letra}, ${tramoEscrito(m.desde, m.hasta).toLocaleLowerCase('es-AR')}.`).join('')}`}
      onLayout={(e) => setAncho(Math.round(e.nativeEvent.layout.width))}
      style={{ height: alto + 20 }}
    >
      {ancho > 0 ? (
        <>
          <Svg width={ancho} height={alto}>
            {lados.map((l, i) => (
              <Rect key={marcas[i]!.letra} x={l.x0} y={12} width={Math.max(4, l.x1 - l.x0)} height={alto - 12} rx={6} fill={COLOR.senal} opacity={letra !== null && letra !== marcas[i]!.letra ? 0.05 : 0.12} />
            ))}
            <Line x1={0} x2={ancho} y1={alto - 24} y2={alto - 24} stroke={COLOR.linea} strokeWidth={1} />
            {dias
              ? fechas.map((f) =>
                  dias.has(f) ? (
                    <Circle key={f} cx={x(f) + porDia / 2} cy={alto - 24} r={Math.min(5, porDia * 0.36)} fill={color} />
                  ) : (
                    <Circle key={f} cx={x(f) + porDia / 2} cy={alto - 24} r={Math.min(3, porDia * 0.28)} fill={COLOR.fondo} stroke={COLOR.aroRaya} strokeWidth={1.2} />
                  ),
                )
              : null}
          </Svg>
          {marcas.map((m, i) => (
            <View key={m.letra} style={[estilos.letraDeLaCinta, { left: letras[i]! - 11 }]}>
              <Letra letra={m.letra} apagada={letra !== null && letra !== m.letra} />
            </View>
          ))}
          <View style={estilos.puntas}>
            <Texto clase="datoChico" color="tenue">
              {fechaCorta(periodo.start)}
            </Texto>
            <Texto clase="datoChico" color="tenue">
              {fechaCorta(periodo.end)}
            </Texto>
          </View>
        </>
      ) : null}
    </View>
  );
}

// ─── El cuerpo ─────────────────────────────────────────────────────────────────────────────

type DeLaFigura = Extract<HallazgoLeido['evidence'], { kind: 'FIGURE' }>;

/** La marca del profesional en una medida del cuerpo. */
const marcaDeLaMedida = (senales: HallazgoLeido['signals'], clave: string) => senales.find((s) => s.kind === 'POINT' && s.siteKey === clave) ?? null;

/** Las marcas que ya van en el renglón de su medida: no se repiten en la lista. */
export function marcasEnLosRenglones(hallazgo: HallazgoLeido): ReadonlySet<string> {
  if (hallazgo.evidence.kind !== 'FIGURE') return new Set();
  return new Set(hallazgo.evidence.measures.flatMap((m) => marcaDeLaMedida(hallazgo.signals, m.key)?.letter ?? []));
}

function ElCuerpo({ token, hallazgo, evidencia, sesionPerdida }: LoDelHallazgo & { evidencia: DeLaFigura }) {
  const { currentTake, comparedTake, measures } = evidencia;
  const { r } = useLecturaRecordada(token, 'mi-evolucion:ultimo-anio', useCallback(() => leerMiAnio(api, token), [token]), sesionPerdida);
  const { sexoDelPerfil } = useSexoDelPerfil(token, sesionPerdida);
  const datos = r?.ok ? r.datos : null;
  const tomas = useMemo(() => (datos ? conNombresPorFecha(tomasDelPeriodo(datos)) : []), [datos]);
  const ahora = useMemo(() => (datos ? resumenDe(datos, currentTake.takeId) : null), [datos, currentTake.takeId]);
  const antes = useMemo(() => (datos ? resumenDe(datos, comparedTake.takeId) : null), [datos, comparedTake.takeId]);
  const figura = useFiguraDeLasMedidas(sexoDelPerfil, useMemo(() => sexoDeLasFormulas([ahora, antes].flatMap((t) => t ?? [])), [ahora, antes]));
  const deLaFigura = measures.filter((m) => m.current !== null && familiaDelSitio(m.key) !== null);
  // Abre en la medida que marcó el profesional.
  const [elegida, setElegida] = useState<string | null>((deLaFigura.find((m) => marcaDeLaMedida(hallazgo.signals, m.key)) ?? deLaFigura[0])?.key ?? null);
  const familia = elegida ? familiaDelSitio(elegida) : null;
  const familias = [...new Set(deLaFigura.map((m) => familiaDelSitio(m.key)!))];
  const indice = tomas.findIndex((t) => t.evaluacionId === currentTake.takeId);
  const conMedidas = datos !== null && ahora && antes && familia && indice >= 0;
  const tope = useTopeDeLaVista(familias.length > 1 ? 1 : 0, ALTO_DEL_CUERPO);
  return (
    <View style={estilos.bloque}>
      {familias.length > 1 ? (
        <View style={estilos.botones} accessibilityRole="radiogroup" accessibilityLabel="Qué medidas ver en el cuerpo">
          {familias.map((f) => (
            <Boton key={f} texto={f === 'PERIMETROS' ? 'Circunferencias' : 'Pliegues'} alto="chico" elegido={f === familia} alTocar={() => setElegida(deLaFigura.find((m) => familiaDelSitio(m.key) === f)!.key)} />
          ))}
        </View>
      ) : null}
      {conMedidas && figura.falta ? <ElegirLaFigura /> : null}
      {conMedidas && figura.sexo ? (
        <LaminaDeLaToma
          datos={datos}
          toma={ahora}
          tomas={tomas}
          indice={indice}
          primera={antes}
          contra="PRIMERA"
          anterior={null}
          familia={familia}
          sexo={figura.sexo}
          elegida={elegida}
          alElegir={setElegida}
          solo={deLaFigura.map((m) => m.key)}
          tope={tope}
        />
      ) : null}
    </View>
  );
}

/** Las medidas que comparó el profesional, de una toma a la otra, con su letra en la que marcó. */
export function LosCambiosDelCuerpo({ hallazgo }: { readonly hallazgo: HallazgoLeido }) {
  if (hallazgo.evidence.kind !== 'FIGURE') return null;
  const { currentTake, comparedTake, measures } = hallazgo.evidence;
  return (
    <>
      {measures.length > 0 ? (
        <LosCambios
          desde={comparedTake.date}
          hasta={currentTake.date}
          filas={measures.map((m) => {
            const marca = marcaDeLaMedida(hallazgo.signals, m.key);
            return {
              clave: m.key,
              letra: marca?.letter ?? null,
              nota: marca?.label?.trim() || null,
              nombre: nombreCortoDeMetrica(m.key),
              antes: m.compared?.value ?? null,
              ahora: m.current?.value ?? null,
              unidad: m.current?.unit ?? m.compared?.unit ?? '',
              cambio: diferencia(m.current, m.compared),
              color: 'antropometria2',
            };
          })}
        />
      ) : null}
      {currentTake.availability === 'UNAVAILABLE' || comparedTake.availability === 'UNAVAILABLE' ? (
        <Texto clase="nota" color="tenue">
          Una de las dos tomas ya no se puede ver.
        </Texto>
      ) : null}
    </>
  );
}

// ─── Las fotos ─────────────────────────────────────────────────────────────────────────────

type DeLasFotos = Extract<HallazgoLeido['evidence'], { kind: 'PHOTOS' }>;
type FotoLeida = DeLasFotos['checkA'];

const comoFoto = (f: FotoLeida) => (f.state === 'AVAILABLE' && f.imagePath && f.date ? { chequeo: f.checkId, fecha: f.date, photoId: f.checkId, image: f.imagePath } : null);

function LasDosFotos({ evidencia }: { evidencia: DeLasFotos }) {
  const [cortina, setCortina] = useState(evidencia.mode === 'CURTAIN');
  const [ancho, setAncho] = useState(0);
  // La de fecha más vieja va a la izquierda, como en Evolución.
  const [a, b] = [evidencia.checkA, evidencia.checkB].sort((x, y) => ((x.date ?? '') < (y.date ?? '') ? -1 : 1)) as [FotoLeida, FotoLeida];
  const antes = comoFoto(a);
  const ahora = comoFoto(b);
  const compu = useEsCompu();
  const tope = useTopeDeLaVista(1, ALTO_DE_LA_FOTO);
  const alto = Math.round(Math.min((ancho * 4) / 3, tope));
  const anchoDeLaCortina = Math.round((alto * 3) / 4);
  const una = (f: FotoLeida) => {
    const foto = comoFoto(f);
    return (
      <View style={estilos.unaFoto}>
        {foto ? (
          <View style={estilos.fila}>
            <Foto foto={foto} pose={evidencia.pose} />
          </View>
        ) : (
          <View style={estilos.sinFoto}>
            <Icono nombre="camara" tamano={24} color="tenue" />
            <Texto clase="nota" color="tenue" style={estilos.alMedio}>
              {f.state === 'WITHDRAWN' ? 'Borraste esta foto o la dejaste de compartir.' : 'Esta foto no está disponible.'}
            </Texto>
          </View>
        )}
        <Texto clase="notaFuerte" style={estilos.alMedio}>
          {f.date ? fechaCorta(f.date) : 'Sin fecha'}
        </Texto>
      </View>
    );
  };
  return (
    <View style={estilos.bloque}>
      <View onLayout={(e) => setAncho(Math.round(e.nativeEvent.layout.width))}>
        {cortina && antes && ahora && ancho > 0 ? (
          <View style={[estilos.cortina, { width: anchoDeLaCortina }]}>
            <Cortina ancho={anchoDeLaCortina} alto={alto} antes={antes} ahora={ahora} pose={evidencia.pose} />
            {/* La fecha de cada lado: sin ellas no se sabe cuál es cuál. */}
            {[antes, ahora].map((f, i) => (
              <View key={i} pointerEvents="none" style={[estilos.fechaDelLado, i === 0 ? { left: ESPACIO.chico } : { right: ESPACIO.chico }]}>
                <Texto clase="notaFuerte" maxFontSizeMultiplier={1.3}>
                  {fechaCorta(f.fecha)}
                </Texto>
              </View>
            ))}
          </View>
        ) : (
          <View style={[estilos.dos, { maxWidth: Math.round(((tope - RENGLON_DE_LA_FECHA) * 3) / 2) + ESPACIO.chico }]}>
            {una(a)}
            {una(b)}
          </View>
        )}
      </View>
      {antes && ahora ? (
        <View style={[estilos.botones, compu && estilos.enElMedio]} accessibilityRole="radiogroup" accessibilityLabel="Cómo compararlas">
          <Boton texto="Al lado" alto="chico" elegido={!cortina} alTocar={() => setCortina(false)} />
          <Boton texto="Una sobre otra" alto="chico" elegido={cortina} alTocar={() => setCortina(true)} />
        </View>
      ) : null}
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  bloque: { gap: ESPACIO.medio },
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  enElMedio: { justifyContent: 'center' },
  letraDeLaCinta: { position: 'absolute', top: 0 },
  puntas: { flexDirection: 'row', justifyContent: 'space-between' },
  dos: { flexDirection: 'row', gap: ESPACIO.chico, width: '100%', alignSelf: 'center' },
  cortina: { alignSelf: 'center' },
  fechaDelLado: { position: 'absolute', top: ESPACIO.chico, paddingHorizontal: 10, paddingVertical: 3, borderRadius: RADIO.pildora, backgroundColor: C.fondo },
  // La foto trae su proporción y toma el ancho de su fila.
  fila: { flexDirection: 'row' },
  unaFoto: { flex: 1, gap: ESPACIO.chico },
  sinFoto: { aspectRatio: 3 / 4, alignItems: 'center', justifyContent: 'center', gap: ESPACIO.chico, padding: ESPACIO.medio, borderRadius: RADIO.control, borderWidth: 1, borderStyle: 'dashed', borderColor: C.lineaFuerte },
  alMedio: { textAlign: 'center' },
}));
