'use client';

/**
 * Lo que rodea las piezas del Resumen de cada área:
 * - **El período de la ficha** (decisión 1 de la maqueta): doce semanas cerradas y la actual, con el mismo selector de 4,
 *   8 y 12 semanas que la Vista general. Vive en la dirección (`p=s4|s8|s12`): «Actualizar» y volver atrás lo conservan.
 * - **La raíz:** el contexto del Resumen y, adentro, el de la ficha con ese período (`ProveedorDeUnGrafico`), para
 *   reutilizar las lecturas de la Vista general.
 * - **La bandeja «Para la revisión»** (DL-220 y DL-221): al pie, lo elegido con su nota y «Usar en la revisión».
 */
import { ejeDeLasSemanas, LARGO_DE_LA_NOTA_DEL_GRAFICO, MAXIMO_DE_GRAFICOS_ADJUNTOS, NOMBRE_DEL_AREA, NOMBRE_DEL_GRAFICO_DE_LA_REVISION, type EjeDeLasSemanas } from '@be/domain';
import { useMemo, type ReactNode } from 'react';
import { Icono } from '../../../../components/icono';
import type { Resultado } from '../../../../lib/api';
import { rangoCivil } from '../../../../lib/formato';
import { useAvisarSinAcceso } from '../marco-del-area';
import { ProveedorDeUnGrafico } from '../seguimiento/contexto';
import { hoyEn, periodoEnSemanasDeLaFicha, SEMANAS_DE_LA_VISTA_GENERAL, SEMANAS_POR_OMISION, type SemanasDeLaVistaGeneral } from '../seguimiento/estado';
import { ProveedorDelResumenDelArea, useResumenDelArea, type AreaDelResumenDelArea } from './base';
import { notaEnLaBandeja, sacarDeLaBandeja, useBandeja, type AreaDeLaBandeja } from './bandeja';

export interface PeriodoDelResumen {
  readonly semanas: SemanasDeLaVistaGeneral;
  readonly desde: string;
  readonly hasta: string;
  readonly hoy: string;
  readonly eje: EjeDeLasSemanas;
}

/** El período del Resumen del área: el de la dirección (`p=s4|s8|s12`) o, sin nada, doce semanas y la actual. */
export function usePeriodoDelResumen(parametros: { get(clave: string): string | null }): PeriodoDelResumen {
  const hoy = hoyEn();
  const pedido = parametros.get('p');
  const semanas = SEMANAS_DE_LA_VISTA_GENERAL.find((n) => pedido === `s${n}`) ?? SEMANAS_POR_OMISION;
  return useMemo(() => {
    const p = periodoEnSemanasDeLaFicha(semanas, hoy);
    return { semanas, desde: p.desde, hasta: p.hasta, hoy, eje: ejeDeLasSemanas(p.desde, p.hasta, hoy) };
  }, [semanas, hoy]);
}

/** El selector del período, a la derecha de las secciones: «4 sem. · 8 sem. · 12 sem.» y el rango escrito. */
export function SelectorDelPeriodoDelResumen({ periodo, onElegir }: { periodo: PeriodoDelResumen; onElegir: (semanas: SemanasDeLaVistaGeneral) => void }) {
  return (
    <div className="ra-periodo" data-selector-de-periodo>
      <p className="ra-periodo__rango">
        <b>{rangoCivil(periodo.desde, periodo.hasta)}</b> <span className="tenue">· {periodo.semanas} semanas y la actual</span>
      </p>
      <div className="ra-segmentos" role="group" aria-label="Período en semanas cerradas y la actual">
        {SEMANAS_DE_LA_VISTA_GENERAL.map((n) => (
          <button key={n} type="button" aria-pressed={periodo.semanas === n} onClick={() => onElegir(n)}>
            {n} sem.
          </button>
        ))}
      </div>
    </div>
  );
}

/** La raíz del Resumen de un área: su contexto y el de la ficha, con el período elegido. */
export function RaizDelResumenDelArea({
  area,
  token,
  asesoradoId,
  sesionPerdida,
  periodo,
  destino,
  pedir,
  adjunto = false,
  children,
}: {
  area: AreaDelResumenDelArea;
  token: string;
  asesoradoId: string;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
  periodo: Pick<PeriodoDelResumen, 'desde' | 'hasta' | 'hoy' | 'eje'>;
  destino: (vista: string, extra?: Readonly<Record<string, string>>) => string;
  pedir: (clave: string) => void;
  adjunto?: boolean;
  children: ReactNode;
}) {
  const avisar = useAvisarSinAcceso();
  const valor = useMemo(() => ({ area, asesoradoId, eje: periodo.eje, hoy: periodo.hoy, destino, pedir, adjunto }), [area, asesoradoId, periodo.eje, periodo.hoy, destino, pedir, adjunto]);
  return (
    <ProveedorDeUnGrafico token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} desde={periodo.desde} hasta={periodo.hasta} avisarSinAcceso={avisar}>
      <ProveedorDelResumenDelArea value={valor}>{children}</ProveedorDelResumenDelArea>
    </ProveedorDeUnGrafico>
  );
}

/**
 * La bandeja del pie: lo elegido para la revisión (hasta tres), cada uno con su nota y su «Sacar», y «Usar en la
 * revisión», que abre el formulario con todo eso. Sin nada elegido, dice cómo se elige.
 */
export function BandejaDeLaRevision({ area, asesoradoId, onUsar }: { area: AreaDeLaBandeja; asesoradoId: string; onUsar: () => void }) {
  const bandeja = useBandeja(asesoradoId, area);
  const { eje } = useResumenDelArea();
  const periodoActual = { start: eje.desde, end: eje.hasta };
  const n = bandeja.elegidos.length;
  return (
    <aside className="ra-bandeja" aria-labelledby="titulo-de-la-bandeja" data-bandeja={n} data-recorrido="bandeja-de-la-revision">
      <div className="ra-bandeja__titulo">
        <Icono nombre="revision" tamano={20} />
        <p>
          <b id="titulo-de-la-bandeja">Para la revisión de {NOMBRE_DEL_AREA[area]}</b>
          <span className="tenue">
            {n === 0 ? `Tocá «Para la revisión» en un gráfico: hasta ${MAXIMO_DE_GRAFICOS_ADJUNTOS}, cada uno con su nota.` : `${n} de ${MAXIMO_DE_GRAFICOS_ADJUNTOS} gráficos · quedan hasta que registres la revisión`}
          </span>
        </p>
      </div>
      {n > 0 ? (
        <ul className="ra-bandeja__lista">
          {bandeja.elegidos.map((e) => {
            const nombre = NOMBRE_DEL_GRAFICO_DE_LA_REVISION[e.chart].titulo;
            const id = `bandeja-${e.chart}`;
            return (
              <li key={e.chart} className="ra-bandeja__elegido">
                <span className="ra-bandeja__nombre">
                  {nombre}
                  {/* Cada gráfico viaja con el período con que se eligió: si no es el que se mira ahora, se dice. */}
                  {e.period.start !== periodoActual.start || e.period.end !== periodoActual.end ? <span className="tenue"> · {rangoCivil(e.period.start, e.period.end)}</span> : null}
                  <button type="button" className="ra-bandeja__sacar" onClick={() => sacarDeLaBandeja(asesoradoId, area, e.chart)}>
                    <Icono nombre="cerrar" tamano={15} />
                    <span className="visualmente-oculto">Sacar «{nombre}» de la revisión</span>
                  </button>
                </span>
                <label className="visualmente-oculto" htmlFor={id}>
                  Nota de «{nombre}»
                </label>
                <input id={id} className="ra-bandeja__nota" type="text" maxLength={LARGO_DE_LA_NOTA_DEL_GRAFICO} placeholder="Qué se ve acá" value={e.note} onChange={(ev) => notaEnLaBandeja(asesoradoId, area, e.chart, ev.target.value)} />
              </li>
            );
          })}
        </ul>
      ) : null}
      <button type="button" className="boton boton--secundario ra-bandeja__usar" disabled={n === 0} onClick={onUsar}>
        Usar en la revisión
      </button>
    </aside>
  );
}
