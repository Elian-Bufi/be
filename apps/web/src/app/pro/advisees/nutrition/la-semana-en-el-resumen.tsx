'use client';

/**
 * RR-05 y RR-06 (WP-RESUMEN-Y-REVISIONES): en el Resumen de Nutrición, los últimos 7 días día por día. Es el gráfico GR-14
 * («Lo indicado y lo registrado», `IndicadoYRegistradoPorDia`), el mismo de «Patrones» y del panel de gráficos:
 * - lo indicado por el plan y lo registrado van lado a lado, sin restarse (DL-153);
 * - debajo, la tira por comida de cada día (la «comida × día»), con sus formas y no con un ✓ de «según plan»;
 * - un día sin registro no es un cero, y una lectura que falla lo dice y se reintenta (`GraficoOEstado`).
 * El período es el de «Registros, últimos 7 días» de este mismo Resumen: de hoy menos 6 a hoy, en la zona de BE.
 */
import { useMemo } from 'react';
import type { PeriodoDelGrafico } from '../graficos/eje-de-fechas';
import { IndicadoYRegistradoPorDia } from '../graficos/nutricion/indicado-y-registrado-por-dia-en-pantalla';
import { hoyEn, restarDias } from '../seguimiento/estado';
import { useNutricion } from './nutricion';
import { DIAS_DE_LA_SEMANA_DEL_RESUMEN } from './registros-de-la-semana';

export function LaSemanaEnElResumen() {
  const { token, asesoradoId, sesionPerdida } = useNutricion();
  const periodo = useMemo((): PeriodoDelGrafico => {
    const hoy = hoyEn();
    return { desde: restarDias(hoy, DIAS_DE_LA_SEMANA_DEL_RESUMEN - 1), hasta: hoy, hoy, desdeElVinculo: null };
  }, []);
  const lectura = useMemo(() => ({ token, asesoradoId, sesionPerdida }), [token, asesoradoId, sesionPerdida]);
  return (
    <section className="seccion la-semana-en-el-resumen" aria-labelledby="titulo-la-semana" data-la-semana-en-el-resumen data-recorrido="los-ultimos-7-dias">
      <h2 id="titulo-la-semana">Los últimos 7 días</h2>
      <p className="nota">Lo indicado por el plan y lo registrado, lado a lado y sin restarse; debajo, cada comida de cada día.</p>
      <IndicadoYRegistradoPorDia lectura={lectura} periodo={periodo} densidad="COMPLETA" ejercicio={null} medida={null} bandas={[]} />
    </section>
  );
}
