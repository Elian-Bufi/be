'use client';

/**
 * GR-03 en pantalla · Carga, repeticiones y RIR de la misma serie, en tres paneles alineados (WP-GRAFICOS fase 2, rama B;
 * DL-174). Un panel por magnitud, con el mismo eje de fechas y la regla del cursor común: sin doble eje. Lo indicado va
 * de fondo como franja en los tres paneles, también el RIR (DL-244), y la leyenda nombra cada franja con su versión, como
 * en las salidas del informe. Un RIR sin escribir no es 0, y lo tildado sin escribir va hueco y gris.
 *
 * Con la pasada visual (DISENO-VISUAL §2 «B · Entrenamiento»): la tira de abajo de cada panel va en la leyenda («Cada
 * sesión»), junto a las marcas que se ven; lo que aclara cada marca (el RIR sin escribir, lo tildado, lo indicado) va en
 * «Cómo leerlo»; a la vista queda solo lo que falta, si el comparador no se pudo leer.
 *
 * Lee la carga, las repeticiones y el RIR del número de serie elegido (API-PRJ-01, por `leerSerieDelCatalogo`) y el
 * comparador (lo indicado y lo cargado después): en el historial, el que lee una vez `ProveedorDelComparador` para todos.
 */
import type { SentidoDeLaMarca } from '@be/domain';
import { useId, useMemo, useState, type ReactNode } from 'react';
import type { EstadoDeSerie } from '../../seguimiento/series';
import { puntosDeLoIndicado } from '../adaptadores';
import { COPY_DE_LOS_GRAFICOS as G } from '../copy';
import { useCursorDeFechas } from '../cursor-de-fechas';
import { diaYMes, inicioDelEje } from '../eje-de-fechas';
import { EstadoDelGraficoEnPantalla } from '../estado-del-grafico';
import { sentidosQueSeVen } from '../carriles';
import { PanelesAlineados } from '../paneles-alineados';
import type { PropsDelGrafico } from '../registro-de-graficos';
import {
  carrilesDeCargaRepeticionesYRir,
  conLoIndicadoDeFondo,
  conLoIndicadoDeLaUltima,
  indicadoDeLaUltima,
  indicadoDeLasSesionesHechas,
  numerosRegistrados,
  seriesDeLaUltima,
  seriesDelDia,
  sesionesConTodasLasSeries,
  type SerieQueSeMira,
} from './carga-repeticiones-y-rir';
import { TodasLasSeries } from './todas-las-series-en-pantalla';
import { cargadasDespues, ejecucionesConElEjercicio, fechasCargadasDespues, fechasConElEjercicio, observacionesDelPeriodo } from './comparador';
import { COPY_CARGA_REPETICIONES_Y_RIR as C, FICHA_DE_LA_TIRA, FICHAS_DE_ENTRENAMIENTO } from './copy';
import { indicaPorcentajeRm } from './franja-de-lo-indicado';
import { useComparador, useLecturaDeLaSerie } from './lecturas-del-ejercicio';

/** Lo registrado no lleva ficha (cada panel es una sola serie); con carga rápida, las dos, para distinguirlas. */
const LEYENDA_CON_CARGA_RAPIDA: readonly SentidoDeLaMarca[] = ['REGISTRADO', 'CARGA_RAPIDA'];

const serieDe = (e: EstadoDeSerie) => (e.tipo === 'lista' ? e.serie : null);

/**
 * C16 (pedido de entrenador, 2/12): las opciones rápidas de qué serie de cada sesión se mira, finas y con teclado: «Primera
 * serie», «Última serie» y cada serie puntual registrada. Solo cuando el gráfico no viene con una serie fija (en «Patrones»;
 * el historial del ejercicio y un enfoque que la fija ya la eligieron).
 */
function ElegirLaSerie({ valor, numeros, onElegir }: { valor: SerieQueSeMira; numeros: readonly number[]; onElegir: (v: SerieQueSeMira) => void }) {
  const id = useId();
  const opciones: { readonly valor: SerieQueSeMira; readonly texto: string }[] = [
    { valor: 1, texto: C.primeraSerie },
    { valor: 'ULTIMA', texto: C.ultimaSerie },
    { valor: 'TODAS', texto: C.todasLasSeries },
    ...numeros.filter((n) => n > 1).map((n) => ({ valor: n, texto: C.serieN(n) })),
  ];
  return (
    <div className="grafico-de-entrenamiento__series" role="group" aria-labelledby={`${id}-rotulo`} aria-describedby={`${id}-nota`} data-serie-de-cada-sesion>
      <span id={`${id}-rotulo`} className="grafico-de-entrenamiento__series-rotulo">
        {C.queSerie}
      </span>
      {opciones.map((o) => (
        <button key={String(o.valor)} type="button" className="chip" aria-pressed={o.valor === valor} onClick={() => onElegir(o.valor)} data-serie={String(o.valor).toLowerCase()}>
          {o.texto}
        </button>
      ))}
      <span id={`${id}-nota`} className="nota">
        {C.queSerieNota}
      </span>
    </div>
  );
}

export function CargaRepeticionesYRir({ lectura, periodo, densidad, ejercicio, bandas, vigencias = [], serieQueSeMira }: PropsDelGrafico) {
  const exerciseKey = ejercicio?.exerciseKey ?? null;
  // C16: sin una serie fija, se elige acá; por omisión, la última de cada sesión (la que más dice). Si la tarjeta la guarda
  // (`serieQueSeMira`, en «Patrones»), «Abrir en Analizar» abre con la misma.
  const conEleccion = ejercicio !== null && ejercicio.serie === null && densidad === 'COMPLETA';
  const [miradaPropia, setMiradaPropia] = useState<SerieQueSeMira>('ULTIMA');
  const mirada = serieQueSeMira?.valor ?? miradaPropia;
  const setMirada = serieQueSeMira?.elegir ?? setMiradaPropia;
  const queSerie: SerieQueSeMira = conEleccion ? mirada : (ejercicio?.serie ?? 1);
  const todas = queSerie === 'TODAS';
  const ultima = queSerie === 'ULTIMA';
  // «Última» y «Todas» salen del comparador (ya trae todas las series): la serie del catálogo no se pide.
  const delComparador = ultima || todas;
  const numero = typeof queSerie === 'number' ? queSerie : 1;
  const { serie: leidaDelCatalogo, recargar } = useLecturaDeLaSerie(lectura, periodo, delComparador ? null : exerciseKey, numero, ejercicio?.unidad ?? null);
  const { comparador, recargar: recargarElComparador } = useComparador(lectura, periodo, exerciseKey !== null);
  const cursor = useCursorDeFechas();
  const observacionesDelEjercicio = useMemo(
    () => (comparador.tipo === 'lista' && exerciseKey ? observacionesDelPeriodo(comparador.ejecuciones, exerciseKey, comparador.objetivosPorVersion, inicioDelEje(periodo), periodo.hasta) : []),
    [comparador, exerciseKey, periodo],
  );
  const ultimas = useMemo(() => (ultima ? seriesDeLaUltima(observacionesDelEjercicio, ejercicio?.unidad ?? null) : null), [ultima, observacionesDelEjercicio, ejercicio?.unidad]);
  const numeros = useMemo(() => numerosRegistrados(observacionesDelEjercicio), [observacionesDelEjercicio]);
  const sesionesConSusSeries = useMemo(() => (todas ? sesionesConTodasLasSeries(observacionesDelEjercicio, ejercicio?.unidad ?? null) : []), [todas, observacionesDelEjercicio, ejercicio?.unidad]);
  const leida = delComparador ? null : leidaDelCatalogo;

  const carriles = useMemo(() => {
    if (!exerciseKey) return [];
    const desde = inicioDelEje(periodo);
    const lista = comparador.tipo === 'lista' ? comparador : null;
    const observaciones = lista ? observacionesDelPeriodo(lista.ejecuciones, exerciseKey, lista.objetivosPorVersion, desde, periodo.hasta) : [];
    if (ultimas) {
      if (!lista) return [];
      // «Última serie»: lo indicado de cada sesión es el de su última serie, aunque cambie de número entre sesiones; con la
      // franja de fondo de esas series (DL-244: el rango que planteó el profesional también se ve acá).
      const indicadoDeLaSerie = (n: number) => puntosDeLoIndicado(lista.ejecuciones, lista.objetivosPorVersion, { exerciseKey, serie: n, medida: { variable: 'rir' }, desde, hasta: periodo.hasta });
      const deLaUltima = carrilesDeCargaRepeticionesYRir(ultimas.series, {
        serie: 'ULTIMA',
        indicado: indicadoDeLaUltima(indicadoDeLaSerie, ultimas.numeros),
        cargadoTarde: fechasCargadasDespues(observaciones, cargadasDespues(lista.ejecuciones)),
        sesiones: fechasConElEjercicio(observaciones),
      });
      return conLoIndicadoDeLaUltima(deLaUltima, observaciones, ultimas.numeros, { unidad: ejercicio?.unidad ?? null, vigencias, desde, hasta: periodo.hasta });
    }
    if (!leida) return [];
    // Lo indicado de cada sesión para esta serie, de la versión que la rigió: hueco, en el panel del RIR. Solo de las
    // sesiones en las que se hizo el ejercicio: una «no realizada» no es una sesión sin RIR escrito (revisión del 15/11).
    const todoLoIndicado = lista ? puntosDeLoIndicado(lista.ejecuciones, lista.objetivosPorVersion, { exerciseKey, serie: numero, medida: { variable: 'rir' }, desde, hasta: periodo.hasta }) : [];
    const indicado = indicadoDeLasSesionesHechas(todoLoIndicado, ejecucionesConElEjercicio(observaciones));
    const tardias = lista ? cargadasDespues(lista.ejecuciones) : new Set<string>();
    const base = carrilesDeCargaRepeticionesYRir(
      { carga: serieDe(leida.carga), repeticiones: serieDe(leida.repeticiones), rir: serieDe(leida.rir) },
      // Las tres tiras marcan las mismas sesiones: cada una, con su raya baja donde a su panel le falta el dato.
      { serie: numero, indicado, cargadoTarde: fechasCargadasDespues(observaciones, tardias), sesiones: fechasConElEjercicio(observaciones) },
    );
    // GPF-05: la franja de lo indicado de fondo (repeticiones y carga), y cada punto ubicado respecto de ella.
    return conLoIndicadoDeFondo(base, observaciones, { serie: numero, unidad: ejercicio?.unidad ?? null, vigencias, desde, hasta: periodo.hasta });
  }, [leida, ultimas, exerciseKey, comparador, periodo, numero, ejercicio?.unidad, vigencias]);
  const conPorcentajeRm = useMemo(() => {
    if (delComparador || comparador.tipo !== 'lista' || !exerciseKey || !ejercicio?.unidad) return false;
    const observaciones = observacionesDelPeriodo(comparador.ejecuciones, exerciseKey, comparador.objetivosPorVersion, inicioDelEje(periodo), periodo.hasta);
    return indicaPorcentajeRm(observaciones, numero, { variable: 'carga', unidad: ejercicio.unidad });
  }, [delComparador, comparador, exerciseKey, ejercicio?.unidad, periodo, numero]);

  if (!exerciseKey) return null;
  const eleccion = conEleccion ? <ElegirLaSerie valor={queSerie} numeros={numeros} onElegir={setMirada} /> : null;
  const enSuLugar = (estado: ReactNode) => (
    <section className="grafico-de-entrenamiento" aria-label={C.titulo(queSerie)} data-grafico="GR-03">
      {eleccion}
      {estado}
    </section>
  );
  if (delComparador) {
    // «Última serie» y «Todas las series» dependen solo del comparador: sin él no hay de dónde sacarlas (una falla se dice,
    // no es un vacío).
    if (comparador.tipo === 'sin-acceso') return enSuLugar(<EstadoDelGraficoEnPantalla estado={{ tipo: 'SIN_ACCESO' }} />);
    if (comparador.tipo === 'error') return enSuLugar(<EstadoDelGraficoEnPantalla estado={{ tipo: 'ERROR', motivo: comparador.motivo }} onReintentar={recargarElComparador} />);
    if (comparador.tipo === 'cargando') return enSuLugar(<EstadoDelGraficoEnPantalla estado={{ tipo: 'CARGANDO' }} />);
  } else {
    if (!leida) return enSuLugar(<EstadoDelGraficoEnPantalla estado={{ tipo: 'CARGANDO' }} />);
    const estados = [leida.carga, leida.repeticiones, leida.rir];
    // Las tres pasan por el mismo PDP: sin acceso, el gráfico no está.
    if (estados.some((e) => e.tipo === 'sin-acceso')) return <EstadoDelGraficoEnPantalla estado={{ tipo: 'SIN_ACCESO' }} />;
    const falla = estados.find((e): e is Extract<EstadoDeSerie, { tipo: 'error' }> => e.tipo === 'error');
    if (falla) return enSuLugar(<EstadoDelGraficoEnPantalla estado={{ tipo: 'ERROR', motivo: falla.motivo }} onReintentar={recargar} />);
    if (estados.some((e) => e.tipo === 'cargando')) return enSuLugar(<EstadoDelGraficoEnPantalla estado={{ tipo: 'CARGANDO' }} />);
  }
  if (todas) {
    // C16 · «Todas las series»: una columna por sesión, con sus series en orden; nada se promedia.
    if (sesionesConSusSeries.length === 0) return enSuLugar(<EstadoDelGraficoEnPantalla estado={{ tipo: 'SIN_DATOS', texto: C.sinDatos('TODAS') }} />);
    const enElPeriodo = G.periodo(diaYMes(inicioDelEje(periodo), periodo.hoy), periodo.hasta >= periodo.hoy ? null : diaYMes(periodo.hasta, periodo.hoy));
    return enSuLugar(
      <div className="grafico-de-entrenamiento__todas" data-grafico-todas>
        <p className="grafico-de-entrenamiento__subtitulo">
          {C.titulo('TODAS')} <span className="nota">· {C.todasDetalle(enElPeriodo)}</span>
        </p>
        <TodasLasSeries sesiones={sesionesConSusSeries} unidad={ejercicio?.unidad ?? null} hoy={periodo.hoy} />
        <p className="nota">{C.todasComoSeLee}</p>
        {comparador.tipo === 'lista' && comparador.enTramos ? <p className="nota">{G.leidoEnTramos}</p> : null}
      </div>,
    );
  }
  if (carriles.every((c) => c.puntos.every((p) => p.valor === null))) return enSuLugar(<EstadoDelGraficoEnPantalla estado={{ tipo: 'SIN_DATOS', texto: C.sinDatos(queSerie) }} />);
  // A la vista, solo lo que falta (el RIR indicado, si el comparador no se leyó); lo que aclara cada marca, en «Cómo leerlo».
  const notas = [...(comparador.tipo === 'error' ? [C.sinIndicado] : []), ...(conPorcentajeRm ? [C.porcentajeRmSinFranja] : [])];
  // DL-244: una ficha por franja, con su rótulo («Indicado 10 a 12 rep · v5»), como en las salidas; la versión ya va ahí.
  const rotulosDeLasFranjas = [...new Set(carriles.flatMap((c) => (c.franjas ?? []).map((f) => f.rotulo)))];
  const conFranja = rotulosDeLasFranjas.length > 0;
  const fichasDeLasFranjas = rotulosDeLasFranjas.map((r) => ({ ...FICHAS_DE_ENTRENAMIENTO.franja, corto: r }));
  const conCargaRapida = sentidosQueSeVen(['CARGA_RAPIDA'], carriles).length > 0;
  const aclaraciones = [C.sinRirEscrito, C.rirDelPlan, ...(comparador.tipo === 'lista' && comparador.enTramos ? [G.leidoEnTramos] : [])];
  const conTira = carriles.some((c) => c.cobertura.length > 0);
  const periodoEnPalabras = G.periodo(diaYMes(inicioDelEje(periodo), periodo.hoy), periodo.hasta >= periodo.hoy ? null : diaYMes(periodo.hasta, periodo.hoy));
  // C16: con un día elegido, todas las series de esa sesión en orden, sin promediar («S1 50 kg × 7 · RIR 2 · S2 …»).
  const delDia = cursor.fecha !== null && conEleccion ? seriesDelDia(observacionesDelEjercicio, cursor.fecha, ejercicio?.unidad ?? null) : [];
  const seriesDeLaSesion =
    cursor.fecha !== null && conEleccion && comparador.tipo === 'lista' ? (
      <div className="grafico-de-entrenamiento__series-del-dia" data-series-del-dia>
        <p className="grafico-de-entrenamiento__subtitulo">{C.seriesDelDia(diaYMes(cursor.fecha, periodo.hoy))}</p>
        {delDia.length > 0 ? (
          <ul className="grafico-de-entrenamiento__lo-que-se-ve">
            {delDia.map((linea) => (
              <li key={linea}>{linea}</li>
            ))}
          </ul>
        ) : (
          <p className="nota">{C.sinSeriesDelDia}</p>
        )}
      </div>
    ) : null;
  return (
    <section className="grafico-de-entrenamiento" aria-label={C.titulo(queSerie)} data-grafico="GR-03">
      {eleccion}
      <PanelesAlineados
        titulo={C.titulo(queSerie)}
        periodo={periodo}
        carriles={carriles}
        // Las versiones llegan con el cambio de lo indicado de la serie 1: con otra elegida acá (la última o una puntual), la
        // línea de cada versión no dice el cambio de una serie que no es la dibujada.
        bandas={conEleccion && queSerie !== 1 ? bandas.map((b) => ({ ...b, cambio: null })) : bandas}
        densidad={densidad}
        leyenda={conCargaRapida ? LEYENDA_CON_CARGA_RAPIDA : []}
        fichas={[...fichasDeLasFranjas, ...(conTira ? [FICHA_DE_LA_TIRA.serie] : [])]}
        sinRotulosDeVersion={conFranja}
        detalle={ultima ? C.detalleDeLaUltima(periodoEnPalabras) : C.detalle(periodoEnPalabras)}
        notas={notas}
        aclaraciones={aclaraciones}
        aLaVista={seriesDeLaSesion}
      />
    </section>
  );
}
