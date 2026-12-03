'use client';

/**
 * «Evolución» (B10-07; API-ANT-06; RF-049): el período, la métrica y, por métrica, el gráfico de puntos con su detalle y
 * su tabla (`grafico-de-evolucion.tsx`). Es la pantalla donde el legajo es más exigente:
 * - un tramo sin medición vigente llega como **hueco**, con su rango y su cantidad de días, y no se completa con cero
 *   ni se une con el punto anterior (REG-06-165/166; INV-06-176/177);
 * - un tramo no comparable se señala con su motivo —otro protocolo, otro método u otra unidad— en vez de convertirse en
 *   silencio (REG-06-162/163/164), y cada grupo tiene su propio eje;
 * - cada punto conserva su clase —medido, reportado o calculado— y dice si su valor vigente viene de una corrección
 *   (INV-06-178; REG-06-16).
 *
 * Si el asesorado tiene evaluaciones de otro profesional en el período, la respuesta llega con `partialView` y la
 * pantalla lo dice: la serie está bien construida con lo que este profesional puede ver, y no es toda la historia
 * (09v11:786-796).
 *
 * La métrica elegida vive fuera del estado de lectura: al cambiar el período, si sigue en la respuesta se conserva; si
 * no, se pasa a la de omisión (el peso o la cintura) y se dice. Desde RR-32 vive en la dirección (`metrica=`), validada
 * contra las métricas de la respuesta: la silueta de los resúmenes abre así la de un sitio. Los gráficos se cargan recién
 * cuando hay una métrica.
 *
 * Pasada de estética del 2026-10-15 (crítica de diseño): el período se elige con el control de las otras secciones (el de
 * Registros: atajos de 7, 30 y 90 días o un rango propio, hasta 92, lo mismo que admite la API) y vive en la dirección;
 * antes era un formulario con dos fechas vacías aunque ya hubiera un período aplicado. El encabezado es el de las demás
 * secciones: el título, una frase y el período a la derecha. Si la lectura falla, el control sigue ahí para cambiarlo
 * (B10-10:376).
 *
 * Propuesta de Antropometría del 2026-12-02: la vista principal es «Todas las medidas» (`todas-las-medidas-en-pantalla.tsx`),
 * una tabla con cada medida en cada toma del período, contra la anterior y contra la primera. La fila elegida vive en
 * `metrica=` y abre su gráfico (el de «Por medida»); la del peso suma la balanza frente a la toma (`peso-en-la-evolucion.tsx`).
 * Sin «se mantiene»: decirlo necesita el error de medición, que es una decisión abierta de Dirección.
 */
import { COPY_ANTROPOMETRIA, COPY_EVOLUCION, compararPorCatalogo, metricaVigente, nombreDeMetrica, type EvolucionResponse } from '@be/domain';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Cargando } from '../../../../components/estados';
import { Aviso } from '../../../../components/formulario';
import { api, type Resultado } from '../../../../lib/api';
import { ControlDePeriodo } from '../control-de-periodo';
import { ATAJOS_DE_UN_AREA, cambiosDePeriodo, MAXIMO_DE_DIAS_DE_UN_AREA, periodoALaVista, periodoPedidoEnUnArea, type PeriodoDeUnArea } from '../periodo-de-un-area';
import { hoyEn } from '../seguimiento/estado';
import { EstadoDeLectura, useAntropometria } from './antropometria';

type Datos = EvolucionResponse['data'];

// Recharts se carga solo cuando hay algo que graficar: la pestaña no paga su peso de entrada.
const EvolucionDeMetrica = dynamic(() => import('./grafico-de-evolucion').then((m) => m.EvolucionDeMetrica), { ssr: false, loading: () => <Cargando /> });
// WP-GRAFICOS (DL-174), GR-18 y GR-20: «Por sitio» y «Por método», con la misma lectura; su código se carga al elegirlas.
const PorSitio = dynamic(() => import('../graficos/antropometria/vistas-de-evolucion').then((m) => m.PorSitioEnEvolucion), { ssr: false, loading: () => <Cargando /> });
const PorMetodo = dynamic(() => import('../graficos/antropometria/vistas-de-evolucion').then((m) => m.PorMetodoEnEvolucion), { ssr: false, loading: () => <Cargando /> });
// Propuesta del 2026-12-02: «Todas las medidas», la vista principal, y la balanza frente a la toma debajo del peso.
const TodasLasMedidas = dynamic(() => import('../graficos/antropometria/todas-las-medidas-en-pantalla').then((m) => m.TodasLasMedidas), { ssr: false, loading: () => <Cargando /> });
const PesoEnLaEvolucion = dynamic(() => import('../graficos/registro-diario/peso-en-la-evolucion').then((m) => m.PesoEnLaEvolucion), { ssr: false, loading: () => <Cargando /> });

/**
 * Cómo se mira la evolución (`como=` en la dirección). Desde la propuesta del 2026-12-02, la vista principal es «Todas las
 * medidas» (sin `como=`): la tabla con cada medida en cada toma, y el gráfico de la fila elegida. Siguen de a una medida,
 * por sitio y por método.
 */
const MANERAS = [
  { clave: 'tabla', texto: 'Todas las medidas', bajada: 'Cada medida en cada toma del período, contra la anterior y contra la primera. Elegí una fila para ver su gráfico.' },
  { clave: 'medida', texto: 'Por medida', bajada: 'Cada medición en el tiempo, de a una métrica.' },
  { clave: 'sitio', texto: 'Por sitio', bajada: 'Cada sitio en dos tomas, con la diferencia escrita.' },
  { clave: 'metodo', texto: 'Por método', bajada: 'Las masas según cada método, con un eje común por masa.' },
] as const;
type Manera = (typeof MANERAS)[number]['clave'];
const maneraPedida = (valor: string | null): Manera => (valor === 'medida' || valor === 'sitio' || valor === 'metodo' ? valor : 'tabla');

/** Con qué métrica abre «Por medida» si no se eligió ninguna: la primera de estas que tenga la persona. */
const METRICAS_PARA_EMPEZAR = ['peso', 'perimetro-cintura'] as const;

/** Sin un período pedido ni una respuesta, el control dice el de siempre: los últimos 90 días, como la API. */
const DIAS_POR_OMISION = 90;
const restarDias = (dia: string, n: number): string => new Date(Date.parse(`${dia}T12:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);

export function VistaDeEvolucion() {
  const { token, asesoradoId, sesionPerdida, irA, parametros, ir } = useAntropometria();
  const hoy = hoyEn();
  const claveDelPeriodo = `${parametros.get('p') ?? ''}|${parametros.get('desde') ?? ''}|${parametros.get('hasta') ?? ''}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pedido = useMemo(() => periodoPedidoEnUnArea(parametros, hoy), [claveDelPeriodo, hoy]);
  const [r, setR] = useState<Resultado<{ data: Datos }> | null>(null);
  // RR-32: la métrica elegida vive en la dirección (`metrica=`): la silueta de los resúmenes abre la de un sitio, y
  // «Actualizar» o volver atrás la conservan. Se valida contra las métricas de la respuesta (`Evolucion`).
  const metricaPedida = parametros.get('metrica');

  const cargar = useCallback(async () => {
    setR(null);
    const res = await api.evolucionAntropometrica(token, asesoradoId, pedido ? { periodStart: pedido.desde, periodEnd: pedido.hasta } : {});
    if (sesionPerdida(res)) return;
    setR(res);
  }, [token, asesoradoId, sesionPerdida, pedido]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const datos = r?.ok ? r.datos.data : null;
  // El control dice el período que se está viendo: el pedido, el que respondió la API o, si todavía no hay respuesta,
  // el de siempre. Así nunca desaparece (si la lectura falla, sigue ahí para cambiarlo).
  const periodo =
    periodoALaVista(pedido, datos ? { start: datos.period.start, end: datos.period.end } : null, hoy) ??
    ({ preset: DIAS_POR_OMISION, desde: restarDias(hoy, DIAS_POR_OMISION - 1), hasta: hoy } as PeriodoDeUnArea);
  const elegirPeriodo = (p: PeriodoDeUnArea) => ir(cambiosDePeriodo(p));
  const manera = maneraPedida(parametros.get('como'));

  return (
    <section className="evolucion" aria-labelledby="titulo-evolucion">
      <div className="evolucion__encabezado">
        <h2 id="titulo-evolucion">{COPY_ANTROPOMETRIA.evolucion}</h2>
        <p className="nota evolucion__bajada">{MANERAS.find((m) => m.clave === manera)?.bajada}</p>
        <ControlDePeriodo periodo={periodo} atajos={ATAJOS_DE_UN_AREA} maximoDeDias={MAXIMO_DE_DIAS_DE_UN_AREA} onElegir={elegirPeriodo} />
      </div>
      <div className="vistas-de-evolucion" role="group" aria-label="Cómo mirar la evolución">
        {MANERAS.map((m) => (
          <button key={m.clave} type="button" className="chip" aria-pressed={manera === m.clave} onClick={() => ir({ como: m.clave === 'tabla' ? null : m.clave })}>
            {m.texto}
          </button>
        ))}
      </div>
      <EstadoDeLectura r={r} onReintentar={cargar}>
        {datos ? (
          manera === 'tabla' ? (
            <>
              {datos.partialView ? (
                <Aviso tipo="info">
                  <p>{COPY_ANTROPOMETRIA.vistaParcial}</p>
                </Aviso>
              ) : null}
              <TodasLasMedidas
                datos={datos}
                hoy={hoy}
                abierta={metricaPedida !== null && datos.metrics.some((m) => m.metricCode === metricaPedida) ? metricaPedida : null}
                onAbrir={(m) => ir({ metrica: m })}
                grafico={(metrica) => {
                  const serie = datos.metrics.find((m) => m.metricCode === metrica);
                  return serie ? <EvolucionDeMetrica key={`${metrica}|${datos.period.start}|${datos.period.end}`} serie={serie} zonaHoraria={datos.period.timeZone} periodo={datos.period} onAbrirEvaluacion={(evaluationId) => irA('evaluaciones', evaluationId)} /> : null;
                }}
                extra={(metrica) => (metrica === 'peso' ? <PesoEnLaEvolucion datos={datos} hoy={hoy} token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} /> : null)}
              />
            </>
          ) : (
            <Evolucion datos={datos} manera={manera} hoy={hoy} metricaPedida={metricaPedida} onMetrica={(m) => ir({ metrica: m })} onAbrirEvaluacion={(evaluationId) => irA('evaluaciones', evaluationId)} />
          )
        ) : null}
      </EstadoDeLectura>
    </section>
  );
}

function Evolucion({
  datos,
  manera,
  hoy,
  metricaPedida,
  onMetrica,
  onAbrirEvaluacion,
}: {
  datos: Datos;
  manera: Manera;
  hoy: string;
  metricaPedida: string | null;
  onMetrica: (m: string) => void;
  onAbrirEvaluacion: (evaluationId: string) => void;
}) {
  // Sin una métrica elegida, el peso (o la cintura): abría con la primera del catálogo, un diámetro de rodilla, que es una
  // línea plana (recorrido del tutor, 30/11). La que se elige sigue mandando.
  const porOmision = METRICAS_PARA_EMPEZAR.find((c) => datos.metrics.some((m) => m.metricCode === c)) ?? null;
  // RR-32: una métrica pedida que no está en el período (o que no existe) no rompe nada: se dice, y queda la de omisión.
  const pedidaEsta = metricaPedida !== null && datos.metrics.some((m) => m.metricCode === metricaPedida);
  const metrica = metricaVigente(datos.metrics, pedidaEsta ? metricaPedida : porOmision);
  const serie = datos.metrics.find((m) => m.metricCode === metrica) ?? null;
  const cambio = metricaPedida !== null && !pedidaEsta;
  return (
    <div className="evolucion__cuerpo">
      {datos.partialView ? (
        <Aviso tipo="info">
          <p>{COPY_ANTROPOMETRIA.vistaParcial}</p>
        </Aviso>
      ) : null}
      {manera === 'sitio' ? <PorSitio datos={datos} /> : null}
      {manera === 'metodo' ? <PorMetodo datos={datos} hoy={hoy} /> : null}
      {manera !== 'medida' ? null : datos.metrics.length === 0 ? (
        <p>{COPY_ANTROPOMETRIA.sinMediciones}</p>
      ) : (
        <div className="campo grafico__controles">
          <label htmlFor="ant-evolucion-metrica">{COPY_EVOLUCION.metrica}</label>
          <select id="ant-evolucion-metrica" value={metrica ?? ''} onChange={(e) => onMetrica(e.target.value)}>
            {[...datos.metrics]
              .sort((a, b) => compararPorCatalogo(a.metricCode, b.metricCode))
              .map((m) => (
                <option key={m.metricCode} value={m.metricCode}>
                  {nombreDeMetrica(m.metricCode)} ({m.series.length})
                </option>
              ))}
          </select>
        </div>
      )}
      {manera === 'medida' && cambio ? (
        <p className="nota" role="status" data-metrica-pedida={metricaPedida}>
          {metrica ? `«${nombreDeMetrica(metricaPedida!)}» no tiene observaciones en este período: se muestra «${nombreDeMetrica(metrica)}».` : COPY_EVOLUCION.metricaCambio}
        </p>
      ) : null}
      {manera === 'medida' && serie ? <EvolucionDeMetrica key={`${serie.metricCode}|${datos.period.start}|${datos.period.end}`} serie={serie} zonaHoraria={datos.period.timeZone} periodo={datos.period} onAbrirEvaluacion={onAbrirEvaluacion} /> : null}
    </div>
  );
}
