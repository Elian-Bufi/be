'use client';

/**
 * DL-220 (pedido de Elián del 2026-12-03) · los gráficos de la Vista general en la revisión:
 * - **Al prepararla** (`EleccionDeGraficos`): hasta tres gráficos de la tarjeta del área, cada uno con una nota corta
 *   («acá vemos tal patrón»), para apoyar la decisión de mantener, ajustar o sustituir. El período es el de la tarjeta de
 *   la que se vino (`graficos-desde` y `graficos-hasta` en la dirección) o, si no, el de la revisión. Cada elegido se ve
 *   antes de registrar.
 * - **Después** (`GraficosAdjuntos`): cada gráfico con su nota y su período, dibujado otra vez con las lecturas de la
 *   tarjeta y el acceso de hoy (una vista guardada es configuración, nunca datos de salud: DL-128).
 * Ningún porcentaje, puntaje ni juicio nuevo: son los gráficos de la tarjeta, con sus pies.
 */
import {
  esDelResumenDelArea,
  GRAFICOS_DE_LA_VISTA_GENERAL_DE_ENTRENAMIENTO,
  GRAFICOS_DE_LA_VISTA_GENERAL_DE_NUTRICION,
  LARGO_DE_LA_NOTA_DEL_GRAFICO,
  MAXIMO_DE_GRAFICOS_ADJUNTOS,
  NOMBRE_DEL_GRAFICO_DE_LA_REVISION,
  type GraficoAdjunto,
  type GraficoDeLaRevision,
} from '@be/domain';
import { useId, useState } from 'react';
import type { Resultado } from '../../../../lib/api';
import { rangoCivil } from '../../../../lib/formato';
import { AreaDeTexto } from '../revision-en-preparacion';
import { ProveedorDeUnGrafico } from './contexto';
import { GraficoDeLaTarjetaEnPantalla } from './resumen-area';
import { GraficoDelResumenDelArea } from '../resumen-del-area/adjunto';

type Area = 'NUTRICION' | 'ENTRENAMIENTO';

const DE_LA_TARJETA: Readonly<Record<Area, readonly GraficoDeLaRevision[]>> = { NUTRICION: GRAFICOS_DE_LA_VISTA_GENERAL_DE_NUTRICION, ENTRENAMIENTO: GRAFICOS_DE_LA_VISTA_GENERAL_DE_ENTRENAMIENTO };

interface Lectura {
  readonly token: string;
  readonly asesoradoId: string;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
}

const esDia = (x: string | null): x is string => x !== null && /^\d{4}-\d{2}-\d{2}$/.test(x);

/** El período de los gráficos: el de la tarjeta de la que se vino, si vino en la dirección; si no, el de la revisión. */
export function periodoDeLosGraficos(parametros: URLSearchParams, revision: { readonly start: string; readonly end: string }): { readonly start: string; readonly end: string } {
  const desde = parametros.get('graficos-desde');
  const hasta = parametros.get('graficos-hasta');
  return esDia(desde) && esDia(hasta) && desde <= hasta ? { start: desde, end: hasta } : { start: revision.start, end: revision.end };
}

/** Lo que falta en los gráficos elegidos para registrar: la nota de cada uno. */
export function loQueFaltaEnLosGraficos(graficos: readonly GraficoAdjunto[], id: string): { id: string; texto: string }[] {
  return graficos.filter((g) => g.note.trim() === '').map((g) => ({ id: `${id}-${g.chart}`, texto: `Falta la nota del gráfico «${NOMBRE_DEL_GRAFICO_DE_LA_REVISION[g.chart].titulo}».` }));
}

/** Un gráfico de la tarjeta, dibujado en su marco con el período con que se adjuntó. */
function ElGrafico({ chart, periodo, lectura, area }: { chart: GraficoDeLaRevision; periodo: { readonly start: string; readonly end: string }; lectura: Lectura; area: Area }) {
  return (
    <ProveedorDeUnGrafico token={lectura.token} asesoradoId={lectura.asesoradoId} sesionPerdida={lectura.sesionPerdida} desde={periodo.start} hasta={periodo.end}>
      <div className="vista-general vg-adjunto">
        <div className="area" data-area={area}>
          {/* DL-221: los del Resumen del área se dibujan con su pieza; los de la Vista general, con la tarjeta. */}
          {esDelResumenDelArea(chart) ? <GraficoDelResumenDelArea chart={chart} /> : <GraficoDeLaTarjetaEnPantalla chart={chart} />}
        </div>
      </div>
    </ProveedorDeUnGrafico>
  );
}

/** Al preparar la revisión: hasta tres gráficos de la tarjeta, cada uno con su nota, y cómo se ven. */
export function EleccionDeGraficos({
  id,
  area,
  periodo,
  valor,
  onCambiar,
  lectura,
  errores,
}: {
  id: string;
  area: Area;
  periodo: { readonly start: string; readonly end: string };
  valor: readonly GraficoAdjunto[];
  onCambiar: (siguiente: GraficoAdjunto[]) => void;
  lectura: Lectura;
  errores: Readonly<Record<string, string | undefined>>;
}) {
  const ayuda = useId();
  const lleno = valor.length >= MAXIMO_DE_GRAFICOS_ADJUNTOS;
  // DL-221: los que llegaron de la bandeja del Resumen del área se ofrecen también, después de los de la Vista general.
  const [delResumen] = useState<readonly GraficoDeLaRevision[]>(() => valor.map((g) => g.chart).filter(esDelResumenDelArea));
  const cambiar = (chart: GraficoDeLaRevision, cambio: ((g: GraficoAdjunto) => GraficoAdjunto) | 'quitar' | 'poner') => {
    if (cambio === 'poner') return onCambiar([...valor, { chart, period: { start: periodo.start, end: periodo.end }, note: '' }]);
    if (cambio === 'quitar') return onCambiar(valor.filter((g) => g.chart !== chart));
    onCambiar(valor.map((g) => (g.chart === chart ? cambio(g) : g)));
  };
  return (
    <fieldset className="graficos-de-la-revision" id={id} aria-describedby={ayuda}>
      <legend>
        Gráficos que lo muestran <small>opcional · hasta {MAXIMO_DE_GRAFICOS_ADJUNTOS}</small>
      </legend>
      <p className="nota" id={ayuda}>
        {delResumen.length > 0 ? 'De la Vista general y del Resumen del área' : 'De la Vista general'}, {rangoCivil(periodo.start, periodo.end)}. Cada uno con una nota corta: qué se ve ahí. Quedan con la revisión y se vuelven a dibujar al abrirla, con el acceso de ese momento.
      </p>
      <ul className="graficos-de-la-revision__lista">
        {[...DE_LA_TARJETA[area], ...delResumen].map((chart) => {
          const elegido = valor.find((g) => g.chart === chart) ?? null;
          const nombre = NOMBRE_DEL_GRAFICO_DE_LA_REVISION[chart];
          const idNota = `${id}-${chart}`;
          return (
            <li key={chart} className="graficos-de-la-revision__item" data-elegido={elegido ? 'si' : 'no'}>
              <label className="casilla">
                <input type="checkbox" checked={elegido !== null} disabled={!elegido && lleno} onChange={(e) => cambiar(chart, e.target.checked ? 'poner' : 'quitar')} />
                <span>
                  <b>{nombre.titulo}</b> <span className="tenue">· {nombre.detalle}</span>
                </span>
              </label>
              {elegido ? (
                <div className="graficos-de-la-revision__elegido">
                  {/* Uno que llegó de la bandeja viaja con el período con que se eligió: si no es el de arriba, se dice. */}
                  {elegido.period.start !== periodo.start || elegido.period.end !== periodo.end ? <p className="nota">Con el período con que lo elegiste: {rangoCivil(elegido.period.start, elegido.period.end)}.</p> : null}
                  <AreaDeTexto id={idNota} etiqueta="Nota" ayuda="Qué se ve en este gráfico: acá vemos tal patrón." valor={elegido.note} onCambiar={(nota) => cambiar(chart, (g) => ({ ...g, note: nota }))} filas={2} maximo={LARGO_DE_LA_NOTA_DEL_GRAFICO} porCampo={errores} />
                  <ElGrafico chart={chart} periodo={elegido.period} lectura={lectura} area={area} />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {lleno ? <p className="nota">Ya elegiste {MAXIMO_DE_GRAFICOS_ADJUNTOS}: para sumar otro, sacá uno.</p> : null}
    </fieldset>
  );
}

/** En la revisión registrada: cada gráfico con su nota y su período. */
export function GraficosAdjuntos({ area, graficos, lectura }: { area: Area; graficos: readonly GraficoAdjunto[] | undefined; lectura: Lectura }) {
  if (!graficos || graficos.length === 0) return null;
  return (
    <section className="graficos-adjuntos" aria-label="Gráficos adjuntos a la revisión">
      <h4 className="graficos-adjuntos__titulo">Gráficos que lo muestran</h4>
      <ul className="graficos-adjuntos__lista">
        {graficos.map((g) => {
          const nombre = NOMBRE_DEL_GRAFICO_DE_LA_REVISION[g.chart];
          return (
            <li key={g.chart} className="graficos-adjuntos__item">
              <figure>
                <figcaption>
                  <span className="graficos-adjuntos__nota">«{g.note}»</span>
                  <span className="nota">
                    {nombre.titulo} · {rangoCivil(g.period.start, g.period.end)}
                  </span>
                </figcaption>
                <ElGrafico chart={g.chart} periodo={g.period} lectura={lectura} area={area} />
              </figure>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
