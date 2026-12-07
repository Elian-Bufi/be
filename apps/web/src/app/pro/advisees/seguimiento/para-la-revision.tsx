'use client';

/**
 * «Para la revisión» desde Analizar (crítica de Elián del 2026-12-04: «teniendo tantos gráficos… es una lástima»; a
 * ratificar, cambia DL-220 y DL-221). El mismo botón que el clip del Resumen de cada área, en:
 * - cada tarjeta de «Patrones»: los 25 gráficos del registro (GR), los de un enfoque (GR-27) y los armados con «Armá tu
 *   gráfico» (GR-26);
 * - cada gráfico de las preguntas de Analizar que responden con gráficos del registro (GR-12, GR-13, SP-01, SP-02);
 * - lo que se está mirando en Analizar con métricas elegidas (un gráfico armado: las mismas series y el modo).
 *
 * Lo elegido va a la bandeja de la revisión del área (la misma del Resumen, en la memoria de la pestaña), con el período
 * de la ficha y el título con que se lo vio. Un gráfico de una sola área va a la bandeja de esa área; uno que sirve en las
 * dos (Antropometría, un cruce, series de las dos áreas) ofrece las dos, cada una con su nombre. Solo se ofrecen las áreas
 * que el resumen de la ficha deja leer: sin eso, no hay revisión de esa área que preparar.
 *
 * Un gráfico se guarda como lo guarda un enfoque (`GraficoDelEnfoqueSchema`): configuración, nunca datos. Si el ejercicio
 * que se ve es uno fijo, viaja fijo (la revisión vuelve a dibujar ese mismo ejercicio); si su forma no se puede guardar,
 * viaja la referencia del enfoque tal cual.
 */
import { claveDelGraficoAdjunto, MAXIMO_DE_GRAFICOS_ADJUNTOS, NOMBRE_DEL_AREA, sinLasCapas, type CapaQueNoSeDibuja, type GraficoDelEnfoque } from '@be/domain';
import { Enlace } from '../../../../components/enlace';
import { useId } from 'react';
import { Icono } from '../../../../components/icono';
import { alternarEnLaBandeja, estaEnLaBandeja, useBandeja, type AreaDeLaBandeja } from '../resumen-del-area/bandeja';
import { useSeguimiento } from './contexto';
import { areasParaLaRevision, RUTA_DEL_AREA } from './para-la-revision-reglas';

// Las reglas, sin React, en su archivo; quien dibuja un gráfico las toma de acá.
export { capasQueNoSeAdjuntan, graficoDeLaTarjeta, motivoParaNoAdjuntar, sugeridoParaLaRevision, tituloDelArmado, type EjercicioQueSeVe } from './para-la-revision-reglas';

/**
 * `sinAdjuntar`: por qué esta vista no se puede adjuntar tal cual (`motivoParaNoAdjuntar`). El botón sigue a la vista y
 * enfocable, con el motivo escrito al lado: así se entiende también con el teclado y con el lector de pantalla.
 */
export function ParaLaRevisionDesdeAnalizar({
  graph,
  titulo,
  sinAdjuntar = null,
  capasSinDibujar = [],
}: {
  graph: GraficoDelEnfoque | null;
  titulo: string;
  sinAdjuntar?: string | null;
  /** Las capas que se ven y la revisión no dibuja: se suma sin ellas, y se dice debajo del botón. */
  capasSinDibujar?: readonly CapaQueNoSeDibuja[];
}) {
  const { asesoradoId, periodo, panel } = useSeguimiento();
  // Fuera de la ficha (el dibujo de un gráfico adjunto) no hay resumen leído: no se ofrece nada.
  if (!graph || panel.tipo !== 'listo') return null;
  const dominios = panel.datos.domains;
  const areas = areasParaLaRevision(graph, (a) => (a === 'NUTRICION' ? dominios.nutrition.available : dominios.training.available));
  if (areas.length === 0) return null;
  return (
    <span className="para-la-revision" data-para-la-revision>
      {areas.map((a) => (
        <BotonDeLaBandeja key={a} area={a} conElArea={areas.length > 1} graph={graph} titulo={titulo} asesoradoId={asesoradoId} periodo={{ start: periodo.desde, end: periodo.hasta }} sinAdjuntar={sinAdjuntar} capasSinDibujar={capasSinDibujar} />
      ))}
    </span>
  );
}

function BotonDeLaBandeja({
  area,
  conElArea,
  graph,
  titulo,
  asesoradoId,
  periodo,
  sinAdjuntar,
  capasSinDibujar,
}: {
  area: AreaDeLaBandeja;
  conElArea: boolean;
  graph: GraficoDelEnfoque;
  titulo: string;
  asesoradoId: string;
  periodo: { readonly start: string; readonly end: string };
  sinAdjuntar: string | null;
  capasSinDibujar: readonly CapaQueNoSeDibuja[];
}) {
  const bandeja = useBandeja(asesoradoId, area);
  const elegido = estaEnLaBandeja(bandeja, claveDelGraficoAdjunto({ chart: 'ANALYSIS', graph }));
  const lleno = !elegido && bandeja.elegidos.length >= MAXIMO_DE_GRAFICOS_ADJUNTOS;
  const deArea = conElArea ? ` de ${NOMBRE_DEL_AREA[area]}` : '';
  const idDelMotivo = useId();
  // Revisión del PR 376: con la bandeja llena o una vista que no se adjunta, el botón no se apaga (`disabled` lo saca del
  // orden del teclado y el motivo quedaba solo en `title`): queda enfocable con `aria-disabled` y el motivo, escrito al
  // lado, es su descripción. Uno ya elegido siempre se puede sacar.
  // Las capas encima de los datos (bandas, eventos, objetivo e indicado) no bloquean: se dice que se suma sin ellas.
  const aviso = capasSinDibujar.length > 0 ? `Se suma ${sinLasCapas(capasSinDibujar)}: la revisión dibuja solo las series.` : null;
  const motivo = elegido ? null : lleno ? `Ya elegiste ${MAXIMO_DE_GRAFICOS_ADJUNTOS} para la revisión de ${NOMBRE_DEL_AREA[area]}: para sumar otro, sacá uno de la bandeja.` : sinAdjuntar;
  return (
    <span className="para-la-revision__area">
      <button
        type="button"
        className="ra-clip"
        aria-pressed={elegido}
        aria-disabled={motivo ? true : undefined}
        aria-describedby={motivo || aviso ? idDelMotivo : undefined}
        onClick={() => {
          if (!motivo) alternarEnLaBandeja(asesoradoId, area, { chart: 'ANALYSIS', graph, titulo, ...(capasSinDibujar.length > 0 ? { omittedLayers: [...capasSinDibujar] } : {}) }, periodo);
        }}
        data-para-la-revision-de={area}
      >
        <Icono nombre={elegido ? 'tilde' : 'revision'} tamano={15} />
        {elegido ? `En la revisión${deArea}` : `Para la revisión${deArea}`}
        <span className="visualmente-oculto"> · {titulo}</span>
      </button>
      {motivo ? (
        <span id={idDelMotivo} className="nota para-la-revision__motivo" data-motivo-sin-adjuntar>
          {motivo}
        </span>
      ) : aviso ? (
        <span id={idDelMotivo} className="nota para-la-revision__motivo" data-sin-las-capas>
          {aviso}
        </span>
      ) : null}
      {/* Elegido, dice dónde quedó: la bandeja está al pie del Resumen del área, y de ahí sale la revisión. */}
      {elegido ? (
        <Enlace className="boton boton--enlace para-la-revision__bandeja" href={`/pro/advisees/${RUTA_DEL_AREA[area]}?id=${encodeURIComponent(asesoradoId)}&vista=resumen`}>
          Ver la bandeja<span className="visualmente-oculto"> de la revisión de {NOMBRE_DEL_AREA[area]}</span>
        </Enlace>
      ) : null}
    </span>
  );
}
