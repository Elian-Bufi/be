/**
 * APK · «Mi evolución» (RF-049, RF-065; API-ANT-06 del lado del asesorado; B10-07; DL-111; DL-117; DL-118).
 *
 * La persona ve su evolución antropométrica en tres vistas, todas sobre la misma lectura de la API (DL-118, Dirección
 * 2026-10-05):
 * 1. **Mapa corporal**: «¿cuáles son mis medidas más recientes?». La figura de la lámina de Dirección con los valores de
 *    una toma y su fecha (`figura-de-la-toma.tsx`);
 * 2. **Progreso**: «¿qué cambió en esta parte del cuerpo?». Por Torso y Piernas, con la figura de cada tren, el cambio
 *    respecto de la anterior comparable y los puntos sobre fechas reales (`progreso.tsx`);
 * 3. **Indicadores**: «¿qué datos y resultados tengo disponibles?». Lo que no tiene sitio en la figura (`indicadores.tsx`).
 *
 * Comparar salió como apartado: su lectura, cada medida frente a la anterior comparable, está en cada tarjeta de
 * Progreso. La vieja vista Evolución es el detalle de cada tarjeta (`progreso-de-una-medida.tsx`).
 *
 * **Sin vistas ni tomas vacías.** El mapa y Progreso aparecen si alguna toma tiene perímetros o pliegues; Indicadores, si
 * alguna tiene indicadores. Cada vista lista solo las tomas que tienen datos para ella. Si la toma elegida no los tiene,
 * la vista muestra la anterior más cercana que sí, y lo dice con las dos fechas (`disposicion-de-la-toma.ts`).
 *
 * Con las mismas honestidades que el website:
 * - un tramo sin medición vigente llega como **hueco**, con su rango y su cantidad de días, y no se completa con cero
 *   ni arrastra el valor anterior (REG-06-165/166; INV-06-176/177);
 * - cada punto conserva su clase —medido, reportado o calculado— y dice si su valor vigente viene de una corrección
 *   (04:1090; INV-06-178; REG-06-16);
 * - un tramo no comparable se señala con su motivo, en vez de convertirse en silencio (REG-06-162/163/164);
 * - nada se califica (TEST-PRJ-009): una diferencia es un número con signo, sin color de «mejor» o «peor».
 *
 * Por eso tampoco hay gráfico de línea: una línea tendría que inventar el tramo que falta.
 *
 * La pantalla es de solo lectura: el asesorado no corrige ni anula mediciones (eso es del profesional, REG-06-219).
 * Cada valor se escribe con `cantidad`/`numero` de `@be/domain`, con la coma decimal del país.
 */
import { AyudaEnLaCabecera } from '../ayuda-en-la-cabecera';
import {
  COPY_ANTROPOMETRIA,
  CUANDO_EN_LA_APP,
  ETIQUETA_DE_FAMILIA,
  evolucionDeEjemplo,
  FAMILIA_DE_METRICA,
  numero,
  tomasDelPeriodo,
  type EvolucionResponse,
  type FamiliaDeMedicion,
  type MedidaDeLaToma,
  type SexoDeLaLamina,
  type SexoParaLosCalculos,
  type TomaDelPeriodo,
  type UltimaToma,
} from '@be/domain';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { api } from '../api';
import {
  contenidoDeLaToma,
  eleccionesDelPedido,
  familiaDelSitio,
  otrasTomasDelDia,
  seVeElSelectorDeTomas,
  tieneDatosPara,
  tomaDeLaVista,
  vistaQueSeVe,
  vistasDisponibles,
  type ContenidoDeLaToma,
  type VistaVisible,
} from '../disposicion-de-la-toma';
import { useDiaDeLaApi } from '../dia-de-la-api';
import { Ejemplo, useEjemplosVisibles } from '../ejemplo';
import { medidaDeEjemplo, seMuestraElEjemplo, vacioDeLosDatosDeLaEvolucion } from '../ejemplos-en-el-telefono';
import { Cargando, ErrorConReintento, SinActualizar } from '../estados';
import { dia, fechaCivil, fechaCorta, medidaConUnDecimal } from '../formato';
import { conNombresPorFecha } from '../nombres-de-las-tomas';
import { sexoDeLasFormulas } from '../figura-de-la-persona';
import { memoria, useLecturaRecordada, useSeleccionRecordada } from '../lecturas';
import { leerMiEvolucion } from '../lecturas-de-las-zonas';
import { useSesionPerdida, type Ruta, type Salida, type VistaDeEvolucion } from '../navegacion';
import { AYUDA_DE_MI_EVOLUCION, VISTAS_DE_MI_EVOLUCION } from '../pasos-de-las-ayudas';
import { resumenDe, serieDeLaMedida } from '../serie-de-la-medida';
import { enumerar } from '../textos-por-toma';
import { Aviso, Ayuda, Boton, Cifra, estilosPorTema, Parrafo, Pestanas, Tarjeta, TituloSoloEnLaCabecera } from '../ui';
import type { PrimeraToma } from '../mapa-en-carrusel';
import { GuiaDeLaPrimeraVez } from '../guia-en-la-pantalla';
import { GUIAS_DE_MI_EVOLUCION } from '../guias-de-mi-evolucion';
import { MapaEnCarrusel } from './mapa-en-carrusel';
import { Indicadores } from './indicadores';
import { Progreso } from './progreso';
import { GraficoCompacto } from './progreso-de-una-medida';
import { CLAVE_DE_LAS_FOTOS } from '../fotos-de-chequeo-en-el-telefono';
import { EntradaDeFotosDeChequeo } from './fotos-de-chequeo';
import { estadoParaElLector } from '../para-el-lector';

type Datos = EvolucionResponse['data'];

const sinMediciones = (d: Datos): boolean => d.metrics.every((m) => m.series.length === 0);

/**
 * Lo que una toma puede no mostrar, por cómo proyecta la API (D-3 en docs/ux/INICIO-Y-NAVEGACION.md). Va en «Cómo se
 * lee», para que una toma reconstruida no se lea como completa sin serlo.
 */
const QUE_PUEDE_FALTAR =
  'Qué puede no verse de una toma: BE muestra una medición por día y por medida. Si ese día hubo dos evaluaciones, o el mismo resultado se calculó con dos métodos, se ve una sola. Una medición anulada, o con correcciones que no se pueden ordenar, no aparece.';

/** El nombre de cada vista en sus pestañas: los mismos que nombra su ayuda por pasos. */
const NOMBRE_DE_LA_VISTA: Readonly<Record<VistaVisible, string>> = { MAPA: VISTAS_DE_MI_EVOLUCION.mapa, PROGRESO: VISTAS_DE_MI_EVOLUCION.progreso, INDICADORES: VISTAS_DE_MI_EVOLUCION.indicadores };

export function PantallaDeMiEvolucion({
  token,
  salir,
  ir,
  vista,
  metrica,
}: {
  token: string;
  salir: (m: Salida) => void;
  ir: (r: Ruta) => void;
  /** Desde Inicio se puede abrir una vista y una medida (DL-117): es un pedido de una sola vez. */
  vista?: VistaDeEvolucion;
  metrica?: string;
  /** La usa la versión nueva, que vuelve arriba al cambiar de pestaña. Acá cada vista queda donde estaba. */
  subir?: () => void;
}) {
  // El pedido se fija como elección antes del primer dibujo; después manda lo que elija la persona.
  useState(() => {
    for (const [clave, valor] of eleccionesDelPedido({ vista, metrica })) memoria.recordarSeleccion<string | null>(token, clave, valor);
    return null;
  });
  const sesionPerdida = useSesionPerdida(salir);
  const pedir = useCallback(() => leerMiEvolucion(api, token), [token]);
  // Al entrar se verifica antes de mostrar (src/ciclo-de-lectura.ts). La clave nombra el período que se pide: los últimos 90 días, o el anterior con mediciones (`leerMiEvolucion`).
  const { r, cargar, sinActualizar } = useLecturaRecordada(token, 'mi-evolucion:ultimos-90', pedir, sesionPerdida);
  // DL-208: la figura sigue el sexo del perfil (`figura-de-la-persona.ts`). La misma lectura que Mis datos; mientras se
  // lee es `undefined`, y si no se pudo leer la figura sigue su regla sin él.
  const pedirElPerfil = useCallback(() => api.consultarPerfilPropio(token), [token]);
  const perfil = useLecturaRecordada(token, 'perfil-propio', pedirElPerfil, sesionPerdida);
  const sexoDelPerfil = perfil.r === null ? undefined : perfil.r.ok ? (perfil.r.datos.data.sex ?? null) : null;
  // DL-115 · con el A3 revocado o nunca otorgado, lo propio no se lee (08:406). No es un error ni «sin mediciones»: los
  // datos siguen guardados. Cada visita vuelve a preguntar a la API; si niega el acceso, lo recordado se borra.
  const sinA3 = r !== null && !r.ok && r.tipo === 'API' && r.codigo === 'ACTION_FORBIDDEN';
  // DL-235 (ratificada por Dirección el 2026-12-10): las fotos de chequeo, con la misma lectura que su pantalla. Con la función apagada (404), sin
  // el A3 o mientras se lee, no se ve nada nuevo.
  const pedirLasFotos = useCallback(() => api.misFotosDeChequeo(token), [token]);
  const fotos = useLecturaRecordada(token, CLAVE_DE_LAS_FOTOS, pedirLasFotos, sesionPerdida);

  return (
    <View>
      {/* Crítica de Dirección del 2026-12-03: el título va directo en la cabecera, como en Nutrición y Entrenamiento. */}
      <TituloSoloEnLaCabecera>{COPY_ANTROPOMETRIA.miEvolucion}</TituloSoloEnLaCabecera>
      <SinActualizar visible={sinActualizar} onReintentar={cargar} />
      {r === null ? <Cargando forma="figura" /> : null}
      {r && !r.ok && !sinA3 ? <ErrorConReintento sinConexion={r.tipo === 'RED'} onReintentar={cargar} /> : null}
      {sinA3 ? (
        <Aviso tipo="info" titulo={COPY_ANTROPOMETRIA.evolucionNecesitaA3}>
          <Boton texto={COPY_ANTROPOMETRIA.irAPrivacidad} tipo="secundario" onPress={() => ir({ nombre: 'privacidad' })} />
        </Aviso>
      ) : null}
      {r?.ok ? <Evolucion datos={r.datos} token={token} sexoDelPerfil={sexoDelPerfil} /> : null}
      {!sinA3 ? <EntradaDeFotosDeChequeo r={fotos.r} ir={ir} /> : null}
    </View>
  );
}

/**
 * DL-211 · el ejemplo de «Mi evolución», sin ninguna medición: el peso de la última toma, el cambio desde la anterior y
 * el gráfico chico de las tres tomas, con la misma lógica que una tarjeta de Progreso.
 */
function EjemploDeEvolucion() {
  const hoy = useDiaDeLaApi();
  const { data } = useMemo(() => evolucionDeEjemplo(hoy), [hoy]);
  const serie = useMemo(() => serieDeLaMedida(data, 'peso', null), [data]);
  const m = medidaDeEjemplo(hoy);
  return (
    <Ejemplo cuando={CUANDO_EN_LA_APP.mediciones}>
      <Tarjeta>
        <Text style={estilos.tituloDelEjemplo}>{m.titulo}</Text>
        <Cifra valor={m.valor} unidad={m.unidad} tamano={28} />
        <Text style={estilos.otraToma}>{m.cambio}</Text>
        <GraficoCompacto observaciones={serie.observaciones} tomas={serie.tomas} tramos={serie.tramos} periodo={data.period} zonaHoraria={data.period.timeZone} elegida={serie.observaciones.length - 1} />
      </Tarjeta>
    </Ejemplo>
  );
}

/**
 * «Mi evolución» por tareas. Arriba, las vistas; debajo, la fecha de la toma que muestra la vista y cuál es. La fecha
 * con la que se compara cada medida va en su tarjeta, porque cada una puede tener otra anterior comparable (ajuste de
 * Dirección del 2026-10-05). La vista, la toma y la medida elegidas se recuerdan mientras dure la sesión, y la medida
 * es la misma en el mapa, en Progreso y en los indicadores. Todo sale de la misma lectura: cambiar de vista no hace pedidos.
 */
const Evolucion = memo(function Evolucion({ datos, token, sexoDelPerfil }: { datos: Datos; token: string; sexoDelPerfil: SexoParaLosCalculos | null | undefined }) {
  const [vista, setVista] = useSeleccionRecordada<string>(token, 'mi-evolucion:vista', 'TOMA');
  // DL-117 · el selector de tomas, una por evaluación; desde AV2-20, nombradas por su fecha. Sin elección, la última.
  const [pedida, setPedida] = useSeleccionRecordada<string | null>(token, 'mi-evolucion:toma', null);
  const [medida, setMedida] = useSeleccionRecordada<string | null>(token, 'mi-evolucion:medida', null);
  const visibles = useEjemplosVisibles();
  // Las tomas por su fecha, nunca «T1» (AV2-20).
  const tomas = useMemo(() => conNombresPorFecha(tomasDelPeriodo(datos)), [datos]);
  const contenidos = useMemo(() => {
    const vacio = { medidas: [], derivadas: [] };
    return new Map<string, ContenidoDeLaToma>(tomas.map((t) => [t.evaluacionId, contenidoDeLaToma(resumenDe(datos, t.evaluacionId) ?? vacio)]));
  }, [datos, tomas]);
  const disponibles = vistasDisponibles([...contenidos.values()]);
  const ultima = tomas[tomas.length - 1] ?? null;
  const visible = vistaQueSeVe(vista, disponibles, ultima ? (contenidos.get(ultima.evaluacionId)?.conSitios ?? false) : false);
  // El pedido de Inicio («Ver la toma»), la primera visita y las vistas de la versión anterior se resuelven una sola vez,
  // con los datos: después, cambiar de toma no cambia de vista por su cuenta.
  useEffect(() => {
    if (visible && (vista === 'TOMA' || vista === 'COMPARAR' || vista === 'EVOLUCION')) setVista(visible);
  }, [vista, visible, setVista]);
  const periodo = `${COPY_ANTROPOMETRIA.periodo}: ${dia(`${datos.period.start}T12:00:00Z`)} — ${dia(`${datos.period.end}T12:00:00Z`)}`;
  if (sinMediciones(datos) || !visible || !ultima) {
    return (
      <>
        <Aviso tipo="info" titulo={COPY_ANTROPOMETRIA.sinMediciones}>
          <Parrafo tenue>Las mediciones las registra el profesional con el que tenés un vínculo activo en Antropometría.</Parrafo>
          <Parrafo tenue>{periodo}</Parrafo>
        </Aviso>
        {/* DL-211: sin ninguna medición, debajo, cómo se va a ver el peso en el tiempo. */}
        {seMuestraElEjemplo(vacioDeLosDatosDeLaEvolucion(datos), visibles) ? <EjemploDeEvolucion /> : null}
      </>
    );
  }
  const tieneDatos = (t: TomaDelPeriodo) => tieneDatosPara(visible, contenidos.get(t.evaluacionId)!);
  const elegida = tomas.find((t) => t.evaluacionId === pedida) ?? ultima;
  const deLaVista = tomas.filter(tieneDatos);
  const mostrada = tomaDeLaVista(tomas, elegida.evaluacionId, tieneDatos) ?? deLaVista[deLaVista.length - 1]!;
  const toma = resumenDe(datos, mostrada.evaluacionId);
  if (!toma) return null;
  const otras = otrasTomasDelDia(tomas, mostrada.evaluacionId);
  // Maqueta del 2026-12-03: el cambio del mapa y de Progreso es contra la primera toma del período, siempre.
  const primera = resumenDe(datos, tomas[0]!.evaluacionId) ?? toma;
  const elegirMedida = (m: string | null) => setMedida(m);
  // «Ver su progreso» (desde el mapa): la misma medida, en Progreso, con su familia y el panel que la tiene.
  const verSuProgreso = (m: MedidaDeLaToma) => {
    setMedida(m.metrica);
    memoria.recordarSeleccion<string | null>(token, 'mi-evolucion:familia', familiaDelSitio(m.metrica));
    memoria.recordarSeleccion<string | null>(token, 'mi-evolucion:panel', null);
    setVista('PROGRESO');
  };
  const nombreDeLaToma = mostrada === ultima ? 'Última toma' : 'Toma anterior';
  // 2026-12-03: la figura, por el sexo del perfil y, si no lo dice, por el de las fórmulas: primero la toma que se ve,
  // después las demás, de la más nueva a la más vieja.
  const sexoDeLaToma = sexoDeLasFormulas([toma, ...[...tomas].reverse().flatMap((t) => resumenDe(datos, t.evaluacionId) ?? [])]);
  return (
    <>
      {/* Cómo se recorre, en pasos (Dirección, 2026-12-01): desde el 2026-12-03 (0.36 · A), en el (?) de la cabecera. */}
      <AyudaEnLaCabecera titulo={AYUDA_DE_MI_EVOLUCION.titulo} pasos={AYUDA_DE_MI_EVOLUCION.pasos} />
      {/* Las vistas, en pestañas: son la navegación de la pantalla. Con una sola vista, no hay pestañas. */}
      {disponibles.length > 1 ? (
        <Pestanas etiqueta={COPY_ANTROPOMETRIA.queVer} opciones={disponibles.map((v) => ({ valor: v, texto: NOMBRE_DE_LA_VISTA[v] }))} valor={visible} alElegir={setVista} />
      ) : null}
      {/* La guía de la primera vez de cada vista (maqueta del 2026-12-03): un ejemplo y sus pasos, una sola vez. */}
      <GuiaDeLaPrimeraVez key={visible} guia={GUIAS_DE_MI_EVOLUCION[visible]} />
      {/* La toma: su fecha y cuál es, y las tomas que tienen datos para esta vista. Con qué fecha se compara lo dice cada
          tarjeta: cada medida puede tener otra anterior comparable (ajuste de Dirección del 2026-10-05). */}
      {/* «Última toma · 9 nov» (AV2-20): cuál es y su fecha, en una línea. Desde el 2026-12-03, texto chico y tenue, no un título. */}
      <View style={estilos.encabezadoDeLaToma}>
        <View accessible accessibilityLabel={`${nombreDeLaToma}, ${fechaCivil(toma.fecha)}`} style={estilos.textoDeLaToma}>
          <Text style={estilos.fechaDeLaToma}>{`${nombreDeLaToma} · ${fechaCivil(toma.fecha)}`}</Text>
        </View>
      </View>
      {mostrada !== elegida ? <Text style={estilos.otraToma}>{otraTomaQueLaElegida(visible, elegida, mostrada)}</Text> : null}
      {seVeElSelectorDeTomas(deLaVista.length) ? <SelectorDeToma tomas={deLaVista} elegida={mostrada.evaluacionId} alElegir={setPedida} periodo={periodo} /> : null}
      {otras.length > 0 ? <TomaQuePuedeEstarIncompleta toma={toma} otras={otras} /> : null}
      {visible === 'MAPA' ? <MapaCorporal token={token} sexoDelPerfil={sexoDelPerfil} sexoDeLaToma={sexoDeLaToma} toma={toma} primera={primera} medida={medida} alElegir={elegirMedida} verSuProgreso={verSuProgreso} /> : null}
      {visible === 'PROGRESO' ? (
        <>
          <Progreso datos={datos} token={token} sexoDelPerfil={sexoDelPerfil} sexoDeLaToma={sexoDeLaToma} toma={toma} primera={primera} medida={medida} alElegir={elegirMedida} />
          <Ayuda>
            <Parrafo tenue>Arriba, un recuadro con un selector: el peso, la cintura, los pliegues o el porcentaje de grasa de la masa corporal. El gráfico muestra cada toma sobre su fecha, con la última escrita, y su cambio desde la primera toma del período.</Parrafo>
            <Parrafo tenue>Debajo, cada sitio de una zona en un renglón, con su valor en la toma elegida y su cambio contra la primera toma. El número de cada renglón es el de su sitio en la figura.</Parrafo>
            <Parrafo tenue>Los puntos están sobre las fechas reales del período: dos mediciones cercanas en el tiempo quedan cerca. Tocá un renglón para ver su gráfico y, en «Ver cada medición», el detalle de cada una.</Parrafo>
            <Parrafo tenue>{COPY_ANTROPOMETRIA.explicacionDelGrafico}</Parrafo>
            <Parrafo tenue>Si el torso tiene muchas medidas, se reparte en dos partes. Es la misma toma: cambiar de parte no cambia la fecha ni los valores.</Parrafo>
            <Parrafo tenue>{COPY_ANTROPOMETRIA.explicacionDeComparabilidad}</Parrafo>
            <Parrafo tenue>{periodoDeLasTomas(periodo)}</Parrafo>
            <Parrafo tenue>{QUE_PUEDE_FALTAR}</Parrafo>
          </Ayuda>
        </>
      ) : null}
      {visible === 'INDICADORES' ? (
        <>
          <Indicadores datos={datos} toma={toma} primera={primera} elegida={medida} alElegir={elegirMedida} sexoDelPerfil={sexoDelPerfil} />
          <Ayuda>
            <Parrafo tenue>La composición suma las cinco masas de Kerr de la toma (adiposa, muscular, ósea, residual y piel): es una estimación, y su total no es el peso medido. Debajo, la adiposa y la muscular en el tiempo, cada una con su escala.</Parrafo>
            <Parrafo tenue>Cada tarjeta dice su cambio desde la primera toma del período, con su fecha. Si esa toma no tiene la medida, lo dice: un dato que falta no es un cero. Un porcentaje cambia en puntos.</Parrafo>
            <Parrafo tenue>{COPY_ANTROPOMETRIA.explicacionDeResultados}</Parrafo>
            <Parrafo tenue>Los puntos de cada tarjeta están sobre las fechas reales del período. Con una sola medición comparable, la tarjeta muestra solo el valor.</Parrafo>
            <Parrafo tenue>{COPY_ANTROPOMETRIA.explicacionDelGrafico}</Parrafo>
            <Parrafo tenue>{periodoDeLasTomas(periodo)}</Parrafo>
            <Parrafo tenue>{QUE_PUEDE_FALTAR}</Parrafo>
          </Ayuda>
        </>
      ) : null}
    </>
  );
});

/** Por qué la vista muestra otra toma que la elegida, con las dos fechas. */
function otraTomaQueLaElegida(vista: VistaVisible, elegida: TomaDelPeriodo, mostrada: TomaDelPeriodo): string {
  const falta = vista === 'INDICADORES' ? 'no tiene indicadores' : 'no tiene perímetros ni pliegues';
  return `La toma del ${elegida.etiqueta} ${falta}: se ve la del ${mostrada.etiqueta}.`;
}

/**
 * Las tomas de la vista, de la más vieja a la más nueva, con sus fechas reales. Elegir una cambia a la vez el mapa,
 * Progreso y los indicadores: todo dice de la misma toma.
 */
function SelectorDeToma({ tomas, elegida, alElegir, periodo }: { tomas: readonly TomaDelPeriodo[]; elegida: string; alElegir: (id: string) => void; periodo: string }) {
  const desplazamiento = useRef<ScrollView>(null);
  const { width } = useWindowDimensions();
  return (
    <ScrollView
      ref={desplazamiento}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={estilos.tomas}
      contentContainerStyle={estilos.filaDeTomas}
      accessibilityRole="radiogroup"
      accessibilityLabel={`Qué toma ver. ${periodo}`}
    >
      {tomas.map((t) => {
        const esLaElegida = t.evaluacionId === elegida;
        return (
          <Pressable
            key={t.evaluacionId}
            accessibilityRole="radio"
            {...estadoParaElLector({ checked: esLaElegida })}
            accessibilityLabel={`Toma del ${fechaCivil(t.fecha)}`}
            hitSlop={{ top: 4, bottom: 4 }}
            onPress={() => alElegir(t.evaluacionId)}
            // La elegida queda a la vista: si no entra de entrada (con doce tomas, la última), la fila se desliza hasta ella.
            onLayout={
              esLaElegida
                ? (e) => {
                    const { x, width: anchoDeLaFicha } = e.nativeEvent.layout;
                    if (x + anchoDeLaFicha > width - 16) desplazamiento.current?.scrollTo({ x: Math.max(0, x - 24), animated: false });
                  }
                : undefined
            }
            style={({ pressed }) => [estilos.toma, esLaElegida && estilos.tomaElegida, pressed && estilos.presionado]}
          >
            <Text style={[estilos.textoDeToma, esLaElegida && estilos.textoDeTomaElegida]}>{t.etiqueta}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** El período de las tomas, para «Cómo se lee»: cada toma se nombra por su fecha (AV2-20), dentro del período que se ve. */
function periodoDeLasTomas(periodo: string): string {
  return `Cada toma es una evaluación del período, nombrada por su fecha, de la más vieja a la más nueva. ${periodo}.`;
}

/**
 * D-3 · si ese día hubo otra evaluación, esta toma puede estar incompleta: la API muestra una medición por día y por
 * medida, y lo que las dos tomaron se ve de una sola. La pantalla no la presenta como completa.
 */
function TomaQuePuedeEstarIncompleta({ toma, otras }: { toma: UltimaToma; otras: readonly TomaDelPeriodo[] }) {
  const [abierto, setAbierto] = useState(false);
  const cuales = enumerar(otras.map((t) => t.etiqueta));
  // Lo que se ve de esta toma: las medidas y, aparte, los resultados de fórmulas, que no son medidas.
  const medidas = toma.medidas.length;
  const resultados = toma.derivadas.length;
  const seVen = `${numero(medidas)} ${medidas === 1 ? 'medida' : 'medidas'}${resultados > 0 ? ` y ${numero(resultados)} ${resultados === 1 ? 'resultado de fórmula' : 'resultados de fórmulas'}` : ''}`;
  return (
    <Aviso tipo="info" titulo="Esta toma puede estar incompleta">
      <Text style={estilos.textoDeAviso}>{`El ${fechaCorta(toma.fecha)} también hubo ${otras.length === 1 ? 'otra evaluación' : 'otras evaluaciones'} (${cuales}).`}</Text>
      {abierto ? (
        <Text style={estilos.textoDeAviso}>
          {`BE muestra una sola medición por día y por medida: si dos evaluaciones de ese día tomaron la misma medida, se ve una. De esta toma se ${medidas + resultados === 1 ? 've' : 'ven'} ${seVen}; lo que no se ve sigue registrado en su evaluación.`}
        </Text>
      ) : null}
      <Boton texto={abierto ? 'Menos detalle' : 'Por qué'} tipo="enlace" onPress={() => setAbierto((a) => !a)} />
    </Aviso>
  );
}

/**
 * El mapa corporal, en carrusel (maqueta aprobada el 2026-12-03): la figura grande, con las páginas Miembros y Tronco, y
 * cada medida con su cambio contra la primera toma (`mapa-en-carrusel.tsx`). «La figura, en lista» ya no se ve: la
 * figura dice dónde sale cada medida y cuánto mide. La lista queda para el lector de pantalla, que no recorre la figura.
 */
function MapaCorporal({
  token,
  sexoDelPerfil,
  sexoDeLaToma,
  toma,
  primera,
  medida,
  alElegir,
  verSuProgreso,
}: {
  token: string;
  sexoDelPerfil: SexoParaLosCalculos | null | undefined;
  sexoDeLaToma: SexoDeLaLamina | null;
  toma: UltimaToma;
  primera: PrimeraToma;
  medida: string | null;
  alElegir: (metrica: string | null) => void;
  verSuProgreso: (m: MedidaDeLaToma) => void;
}) {
  return (
    <View>
      <MapaEnCarrusel token={token} sexoDelPerfil={sexoDelPerfil} sexoDeLaToma={sexoDeLaToma} toma={toma} primera={primera} elegida={medida} alElegir={alElegir} verSuProgreso={verSuProgreso} />
      <Ayuda>
        <Parrafo tenue>El mapa muestra los valores de una toma, con su fecha. Deslizá la figura o tocá «Miembros» y «Tronco» para pasar de un lado al otro. Tocá una medida para ver su progreso.</Parrafo>
        <Parrafo tenue>{COPY_ANTROPOMETRIA.explicacionDeFigura}</Parrafo>
        <Parrafo tenue>Cada medida dice su cambio contra la primera toma del período. Si esa toma no tiene la medida, lo dice con su fecha: un dato que falta no es un cero.</Parrafo>
        <Parrafo tenue>{QUE_PUEDE_FALTAR}</Parrafo>
      </Ayuda>
    </View>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  encabezadoDeLaToma: { marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  textoDeLaToma: { flex: 1 },
  fechaDeLaToma: { fontSize: 13, lineHeight: 18, color: COLOR.tenue },
  tituloDelEjemplo: { fontSize: 20, lineHeight: 26, fontWeight: '800', color: COLOR.texto },
  otraToma: { fontSize: 13, lineHeight: 18, color: COLOR.texto, marginTop: 4 },
  tomas: { marginTop: 8, marginHorizontal: -20, flexGrow: 0 },
  filaDeTomas: { gap: 6, paddingHorizontal: 20, paddingVertical: 4 },
  toma: { minHeight: 40, paddingHorizontal: 12, borderRadius: 20, justifyContent: 'center', backgroundColor: COLOR.superficieElevada },
  tomaElegida: { backgroundColor: COLOR.botonFondo },
  textoDeToma: { fontSize: 14, fontWeight: '600', color: COLOR.texto },
  textoDeTomaElegida: { fontWeight: '800', color: COLOR.botonTexto },
  presionado: { opacity: 0.8 },
  textoDeAviso: { fontSize: 15, lineHeight: 21, color: COLOR.texto, marginBottom: 4 },
  fila: { borderTopWidth: 1, borderTopColor: COLOR.borde, paddingVertical: 9 },
  cabezaDeFila: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 },
  nombre: { fontSize: 16, fontWeight: '700', color: COLOR.texto, flexShrink: 1 },
  valor: { fontSize: 18, fontWeight: '700', color: COLOR.texto },
  detalle: { fontSize: 14, color: COLOR.tenue, marginTop: 2 },
}));
