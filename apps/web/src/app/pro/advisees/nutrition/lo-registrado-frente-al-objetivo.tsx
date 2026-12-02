'use client';

/**
 * RR-05 (WP-RESUMEN-Y-REVISIONES): en el objetivo del Resumen de Nutrición, lo registrado en los últimos 7 días al lado
 * del requerimiento indicado. Los dos números se muestran juntos y **no se restan** (DL-153).
 * - **Una sola cifra para la misma semana (GR-VC13):** la media es la semanal de los gráficos de Nutrición
 *   (`mediaDelTramo` de GR-12): los días sin faltantes, si son 4 o más; los subtotales no entran. Es la misma cifra, con las
 *   mismas palabras (`cifraDelTramo`) y el mismo método, que la fila «Energía» de «Qué cambió esta semana». Antes era la
 *   media de los días con valor, subtotales incluidos, y daba otro número para la misma semana.
 * - Con menos de 4 días sin faltantes no hay cifra: se dice cuántos hay y que hacen falta 4, sin un número suelto.
 * - Los días se dicen enteros: los que entran y los que quedan afuera, por motivo, suman los días cerrados; hoy, aparte.
 * - La lectura es la del gráfico de la semana del mismo Resumen (`leerMetricaNutricional`, que comparte la que está en
 *   vuelo): no se pide dos veces.
 * - Sin días con registros, se dice; una falla, también, con su «Reintentar». Nunca un cero.
 */
import type { SerieAnalitica } from '@be/domain';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { leerMetricaNutricional } from '../graficos/nutricion/lecturas-de-nutricion';
import { cifraDelTramo, mediaDelTramo, METODO_DE_LOS_ULTIMOS_7_DIAS } from '../graficos/nutricion/por-semana';
import { hoyEn, restarDias } from '../seguimiento/estado';
import { useNutricion } from './nutricion';
import { DIAS_DE_LA_SEMANA_DEL_RESUMEN } from './registros-de-la-semana';

type Estado = { readonly tipo: 'cargando' } | { readonly tipo: 'falla' } | { readonly tipo: 'sin-acceso' } | { readonly tipo: 'lista'; readonly serie: SerieAnalitica | null };

export function LoRegistradoFrenteAlObjetivo() {
  const { token, asesoradoId, sesionPerdida } = useNutricion();
  const lectura = useMemo(() => ({ token, asesoradoId, sesionPerdida }), [token, asesoradoId, sesionPerdida]);
  const rango = useMemo(() => {
    const hoy = hoyEn();
    return { desde: restarDias(hoy, DIAS_DE_LA_SEMANA_DEL_RESUMEN - 1), hasta: hoy, hoy };
  }, []);
  const [estado, setEstado] = useState<Estado>({ tipo: 'cargando' });
  const turno = useRef(0);
  const leer = useCallback(async () => {
    const este = ++turno.current;
    setEstado({ tipo: 'cargando' });
    const r = await leerMetricaNutricional(lectura, 'ENERGY', rango.desde, rango.hasta);
    if (este !== turno.current || r.tipo === 'SESION') return;
    if (r.tipo === 'LISTO') setEstado({ tipo: 'lista', serie: r.datos.resultado?.recorded ?? null });
    else setEstado(r.tipo === 'SIN_ACCESO' ? { tipo: 'sin-acceso' } : { tipo: 'falla' });
  }, [lectura, rango]);
  useEffect(() => {
    void leer();
  }, [leer]);

  if (estado.tipo === 'sin-acceso') return null;
  let contenido: React.ReactNode;
  if (estado.tipo === 'cargando') contenido = <span className="tenue">…</span>;
  else if (estado.tipo === 'falla')
    contenido = (
      <>
        <span className="tenue">No se pudo leer: no quiere decir que no haya.</span>{' '}
        <button type="button" className="boton boton--discreto" onClick={() => void leer()}>
          Reintentar<span className="visualmente-oculto"> lo registrado de los últimos 7 días</span>
        </button>
      </>
    );
  else {
    // La misma media y las mismas palabras que la fila «Energía» de «Qué cambió esta semana».
    const cifra = cifraDelTramo(mediaDelTramo(estado.serie?.points ?? [], 'ENERGY', rango.desde, rango.hasta, rango.hoy), 'ENERGY');
    contenido = (
      <>
        {cifra.media ? `${cifra.dato} por día, de media` : cifra.dato}
        <span className="nota datos__periodo">{cifra.conCuantos}</span>
        <span className="nota datos__periodo">{cifra.deCuantos}</span>
        <span className="nota datos__periodo" data-metodo-de-la-media>
          {METODO_DE_LOS_ULTIMOS_7_DIAS}
        </span>
      </>
    );
  }
  return (
    <div data-lo-registrado-frente-al-objetivo={estado.tipo}>
      <dt>Registrado, últimos 7 días</dt>
      <dd>{contenido}</dd>
    </div>
  );
}
