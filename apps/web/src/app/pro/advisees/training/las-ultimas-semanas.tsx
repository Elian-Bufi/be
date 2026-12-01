'use client';

/**
 * Las sesiones registradas por semana, con el gráfico de semanas del editor (`GraficoDeSemanas`: lectura con el teclado,
 * renglón reservado y «Ver la tabla»). Simulacro del 4/12:
 * - **«Las últimas 4 semanas»** en el Resumen de Entrenamiento. No hace lecturas propias: dibuja las ejecuciones que el
 *   Resumen ya leyó para «Estado del seguimiento», con el período de 28 días. El Resumen no suma consultas (el límite
 *   por cuenta de la API protegida).
 * - **El gráfico del período de una revisión** (`SesionesDelPeriodo`): lo registrado en las semanas que el profesional
 *   revisó, con una lectura de API-TRN-21 por ese período. Se monta a pedido, al tocar «Ver el gráfico del período».
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../../../../lib/api';
import { mensajeDeFallo } from '../../../../lib/intento';
import { diaYMes } from '../graficos/eje-de-fechas';
import { useEntrenamiento } from './entrenamiento';
import { GraficoDeSemanas } from './grafico-de-semanas';
import { SEMANAS_DEL_RESUMEN, sesionesPorSemana, textoDeSesiones, type SemanaDelResumen } from './semanas-del-resumen';

export const COPY_LAS_ULTIMAS_SEMANAS = {
  titulo: `Las últimas ${SEMANAS_DEL_RESUMEN} semanas`,
  grafico: 'Sesiones registradas por semana',
  nota: 'Cada semana termina el día del rótulo; la última termina hoy. Una semana sin registros no es una semana sin entrenar: es una semana sin datos.',
  queEs: 'Cada punto es la cantidad de sesiones que la persona registró en esos siete días. Lo indicado y lo registrado de cada sesión, serie por serie, está en «Registros».',
  verRegistros: 'Ver registros',
  delPeriodo: 'Sesiones registradas en el período revisado',
  cargando: 'Leyendo las sesiones del período…',
  reintentar: 'Reintentar',
} as const;

/** El gráfico, con las semanas ya contadas. */
export function GraficoDeSesionesPorSemana({ semanas, hoy, titulo }: { semanas: readonly SemanaDelResumen[]; hoy: string; titulo: string }) {
  return (
    <GraficoDeSemanas
      titulo={titulo}
      semanas={semanas.length}
      series={[{ clave: 'sesiones', nombre: 'Sesiones registradas', forma: 'hecho', valores: semanas.map((s) => s.sesiones) }]}
      unidad="sesiones"
      cuenta
      formatoDelValor={textoDeSesiones}
      explicacion={<p>{COPY_LAS_ULTIMAS_SEMANAS.queEs}</p>}
      rotuloDeSemana={(n) => diaYMes(semanas[n - 1]?.hasta ?? hoy, hoy)}
      nombreDeColumna={(n) => {
        const s = semanas[n - 1];
        return s ? `Semana del ${diaYMes(s.desde, hoy)} al ${diaYMes(s.hasta, hoy)}` : `Semana ${n}`;
      }}
    />
  );
}

export function LasUltimasSemanas({ ejecuciones, hoy, onVerRegistros }: { ejecuciones: readonly { readonly date: string }[]; hoy: string; onVerRegistros: () => void }) {
  const semanas = useMemo(() => sesionesPorSemana(ejecuciones, hoy), [ejecuciones, hoy]);
  return (
    <section className="seccion seccion--media las-ultimas-semanas" aria-labelledby="titulo-las-ultimas-semanas" data-las-ultimas-semanas data-recorrido="las-ultimas-semanas">
      <h2 id="titulo-las-ultimas-semanas">{COPY_LAS_ULTIMAS_SEMANAS.titulo}</h2>
      <p className="nota">{COPY_LAS_ULTIMAS_SEMANAS.nota}</p>
      <GraficoDeSesionesPorSemana semanas={semanas} hoy={hoy} titulo={COPY_LAS_ULTIMAS_SEMANAS.grafico} />
      <div className="acciones">
        <button type="button" className="boton boton--discreto boton--con-flecha" data-navega onClick={onVerRegistros}>
          {COPY_LAS_ULTIMAS_SEMANAS.verRegistros}
        </button>
      </div>
    </section>
  );
}

type EstadoDelPeriodo = { readonly tipo: 'cargando' } | { readonly tipo: 'sin-acceso' } | { readonly tipo: 'falla'; readonly motivo: string } | { readonly tipo: 'lista'; readonly ejecuciones: readonly { readonly date: string }[] };

/** Las sesiones del período de una revisión, por semana. Una lectura que falla lo dice y se reintenta; sin acceso, nada. */
export function SesionesDelPeriodo({ desde, hasta }: { desde: string; hasta: string }) {
  const { token, asesoradoId, sesionPerdida } = useEntrenamiento();
  const [estado, setEstado] = useState<EstadoDelPeriodo>({ tipo: 'cargando' });
  const turno = useRef(0);
  const leer = useCallback(async () => {
    const este = ++turno.current;
    setEstado({ tipo: 'cargando' });
    const r = await api.contextoDeRevisionDeEntrenamiento(token, asesoradoId, { periodStart: desde, periodEnd: hasta });
    if (sesionPerdida(r) || este !== turno.current) return;
    if (!r.ok) return setEstado(r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND' ? { tipo: 'sin-acceso' } : { tipo: 'falla', motivo: mensajeDeFallo(r) });
    setEstado({ tipo: 'lista', ejecuciones: r.datos.data.registeredExecutions });
  }, [token, asesoradoId, sesionPerdida, desde, hasta]);
  useEffect(() => {
    void leer();
  }, [leer]);
  const semanas = useMemo(() => (estado.tipo === 'lista' ? sesionesPorSemana(estado.ejecuciones, hasta, SEMANAS_DEL_RESUMEN, desde) : []), [estado, desde, hasta]);
  if (estado.tipo === 'sin-acceso') return null;
  if (estado.tipo === 'cargando') return <p className="nota">{COPY_LAS_ULTIMAS_SEMANAS.cargando}</p>;
  if (estado.tipo === 'falla')
    return (
      <p className="nota">
        {estado.motivo}{' '}
        <button type="button" className="boton boton--discreto" onClick={() => void leer()}>
          {COPY_LAS_ULTIMAS_SEMANAS.reintentar}
        </button>
      </p>
    );
  return <GraficoDeSesionesPorSemana semanas={semanas} hoy={hasta} titulo={COPY_LAS_ULTIMAS_SEMANAS.delPeriodo} />;
}
