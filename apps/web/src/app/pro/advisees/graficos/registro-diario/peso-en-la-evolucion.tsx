'use client';

/**
 * En «Evolución» de Antropometría, debajo del gráfico del peso: la balanza frente a la toma (propuesta de datos diarios
 * del 2026-12-02). El peso de las tomas sale de la lectura que ya hizo la vista (API-ANT-06); el de la balanza, de
 * API-DIA-03 en el mismo período, solo si la persona le comparte sus hábitos a este profesional. Si no, una línea neutra.
 */
import { grupoVigente, prepararSerie, SIN_HABITOS_COMPARTIDOS, type EvolucionResponse } from '@be/domain';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Resultado } from '../../../../../lib/api';
import type { PeriodoDelGrafico } from '../eje-de-fechas';
import { leerElRegistroDiario, type LecturaDelRegistroDiario } from '../lecturas';
import { pesoDeDosFuentes, type PesoDelDia } from './peso-de-dos-fuentes';
import { PesoDeDosFuentesEnPantalla } from './peso-de-dos-fuentes-en-pantalla';

type Datos = EvolucionResponse['data'];

/** El peso de cada toma del período, del grupo de la más reciente: el mismo que dibuja el gráfico de arriba. */
export function pesoDeLasTomas(datos: Datos): PesoDelDia[] {
  const m = datos.metrics.find((x) => x.metricCode === 'peso');
  if (!m) return [];
  const serie = prepararSerie(m, datos.period.timeZone);
  const grupo = grupoVigente(serie, null);
  return serie.observaciones.filter((o) => o.punto.comparabilityGroup === grupo && o.fecha >= datos.period.start && o.fecha <= datos.period.end).map((o) => ({ fecha: o.fecha, valor: o.punto.value }));
}

export function PesoEnLaEvolucion({ datos, hoy, token, asesoradoId, sesionPerdida }: { datos: Datos; hoy: string; token: string; asesoradoId: string; sesionPerdida: (r: Resultado<unknown>) => boolean }) {
  const periodo = useMemo((): PeriodoDelGrafico => ({ desde: datos.period.start, hasta: datos.period.end, hoy, desdeElVinculo: null }), [datos.period.start, datos.period.end, hoy]);
  const [lectura, setLectura] = useState<LecturaDelRegistroDiario | null>(null);
  const [vuelta, setVuelta] = useState(0);
  const reintentar = useCallback(() => setVuelta((v) => v + 1), []);
  useEffect(() => {
    let vigente = true;
    setLectura(null);
    void leerElRegistroDiario({ token, asesoradoId, periodo, sesionPerdida }).then((r) => {
      if (vigente && r !== null) setLectura(r);
    });
    return () => {
      vigente = false;
    };
  }, [token, asesoradoId, periodo, sesionPerdida, vuelta]);
  const tomas = useMemo(() => pesoDeLasTomas(datos), [datos]);
  const peso = useMemo(() => (lectura?.tipo === 'lista' ? pesoDeDosFuentes(lectura.dias, tomas, periodo) : null), [lectura, tomas, periodo]);

  if (lectura === null) {
    return (
      <p className="cargando" role="status">
        Leyendo el peso de su balanza…
      </p>
    );
  }
  if (lectura.tipo === 'sin-acceso') return <p className="nota peso-en-la-evolucion__sin-habitos">{SIN_HABITOS_COMPARTIDOS}</p>;
  if (lectura.tipo === 'error') {
    return (
      <p className="nota">
        No pudimos leer el peso de su balanza.{' '}
        <button type="button" className="boton boton--discreto" onClick={reintentar}>
          Reintentar
        </button>
      </p>
    );
  }
  if (!peso || peso.balanza.length === 0) return <p className="nota">La persona comparte sus hábitos, pero no cargó su peso en este período.</p>;
  return <PesoDeDosFuentesEnPantalla peso={peso} periodo={periodo} deQuien="la persona" />;
}
