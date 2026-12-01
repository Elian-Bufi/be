'use client';

/**
 * RR-05 (WP-RESUMEN-Y-REVISIONES): en el objetivo del Resumen de Nutrición, lo registrado en los últimos 7 días al lado
 * del requerimiento indicado. Los dos números se muestran juntos y **no se restan** (DL-153).
 * - La media es la de la ficha y de Analizar: `resumirPeriodo` con la definición de `nutricion.energia` (media de los días
 *   con valor; el día en curso y los subtotales no entran en la media) y su cobertura en palabras (`coberturaBreve`).
 * - La lectura es la del gráfico de la semana del mismo Resumen (`leerMetricaNutricional`, que comparte la que está en
 *   vuelo): no se pide dos veces.
 * - Sin días con valor, se dice; una falla, también, con su «Reintentar». Nunca un cero.
 */
import { coberturaBreve, definicionDeMetrica, resumirPeriodo, type ResumenDeUnPeriodo, type SerieAnalitica } from '@be/domain';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { leerMetricaNutricional } from '../graficos/nutricion/lecturas-de-nutricion';
import { hoyEn, restarDias } from '../seguimiento/estado';
import { valorParaMostrar } from '../seguimiento/valores';
import { useNutricion } from './nutricion';
import { DIAS_DE_LA_SEMANA_DEL_RESUMEN } from './registros-de-la-semana';

const DEFINICION = definicionDeMetrica('nutricion.energia');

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

  if (!DEFINICION || estado.tipo === 'sin-acceso') return null;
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
    const r: ResumenDeUnPeriodo | null = estado.serie ? resumirPeriodo(estado.serie, DEFINICION, rango.desde, rango.hasta, rango.hoy) : null;
    contenido =
      r && r.valor !== null && estado.serie ? (
        <>
          {valorParaMostrar(r.valor, DEFINICION, estado.serie.unit)} por día, de media
          <span className="nota datos__periodo">{coberturaBreve(r).principal.join(' · ')}. Al lado del requerimiento, sin restarse.</span>
        </>
      ) : (
        <span className="tenue">Sin días con calorías registradas en los últimos 7 días (sin contar hoy, que sigue en curso): no es un cero.</span>
      );
  }
  return (
    <div data-lo-registrado-frente-al-objetivo={estado.tipo}>
      <dt>Registrado, últimos 7 días</dt>
      <dd>{contenido}</dd>
    </div>
  );
}
