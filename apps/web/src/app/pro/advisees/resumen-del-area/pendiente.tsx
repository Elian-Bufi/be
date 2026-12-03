'use client';

/**
 * «Lo pendiente, en un renglón» (la maqueta, pieza 1): la próxima revisión con su fecha, la última con su resultado y las
 * dos acciones del área. En Entrenamiento suma que la versión termina sin una siguiente. Lo demás pendiente (una revisión
 * sin aplicar, un borrador sin activar), con la regla de la ficha (`pendientesDelArea`), debajo, con su acción. Sin rojo y
 * sin alarma: la fecha la fijó el profesional y BE no decide qué es urgente.
 *
 * Sale de lo que el marco del área ya leyó (API-DSH-03): no hay una lectura nueva.
 */
import { fechaCivil, pendientesDelArea, textoDeObservacion, type FormatoDeLaSintesis, type ObservacionDelResumen } from '@be/domain';
import { useMemo, type ReactNode } from 'react';
import { Enlace } from '../../../../components/enlace';
import { Icono } from '../../../../components/icono';
import { diaDelAnioEnCurso } from '../../../../lib/formato';
import { tramoDelCiclo } from '../../../../lib/reloj';
import { useResumenDelMarco } from '../marco-del-area';
import { diaConSemana, dias } from './base';

const ZONA = 'America/Argentina/Buenos_Aires';

const TEXTO_DE_LA_ACCION: Readonly<Partial<Record<ObservacionDelResumen['regla'], string>>> = {
  REVISION_SIN_APLICAR: 'Ver la revisión',
  BORRADOR_SIN_ACTIVAR: 'Abrir el borrador',
};

export interface UltimaRevisionDelRenglon {
  readonly fecha: string;
  readonly resultado: string;
  readonly aplicada: boolean;
}

export function LoPendiente({
  area,
  hoy,
  ultima,
  extra = null,
  sinLeerLaUltima = false,
  pedirInformacion,
  onPreparar,
  onVerRevision,
  onAbrirPlan,
}: {
  area: 'NUTRICION' | 'ENTRENAMIENTO';
  hoy: string;
  /** La última revisión, con su resultado (del contexto de revisión), o `null`. */
  ultima: UltimaRevisionDelRenglon | null;
  /** Lo que el área suma al renglón: en Entrenamiento, el fin de la versión. */
  extra?: string | null;
  /** El contexto de revisión falló: no se sabe cuál fue la última revisión (el aviso de arriba lo reintenta). */
  sinLeerLaUltima?: boolean;
  pedirInformacion: string;
  onPreparar: () => void;
  onVerRevision: (reviewId: string) => void;
  onAbrirPlan: () => void;
}) {
  const marco = useResumenDelMarco();
  const formato: FormatoDeLaSintesis = useMemo(() => ({ fecha: (f) => diaDelAnioEnCurso(f, hoy), dia: (i) => diaDelAnioEnCurso(fechaCivil(i, ZONA), hoy) }), [hoy]);
  const dominio = marco === null || marco === 'nada' ? null : area === 'NUTRICION' ? marco.nutrition : marco.training;
  const resumen = dominio?.available ? dominio.summary : null;
  const tramo = tramoDelCiclo(resumen, hoy);
  let principal: ReactNode = 'Sin una revisión acordada';
  let detalle: string | null = null;
  if (tramo?.tipo === 'RELOJ') {
    const cuando = diaConSemana(tramo.acordada, hoy);
    if (tramo.avance.tipo === 'EN_CURSO') {
      principal = `Revisión acordada para el ${cuando}`;
      detalle = tramo.acordada === hoy ? 'hoy' : `en ${dias(tramo.avance.total - tramo.avance.transcurridos)}`;
    } else {
      principal = `Revisión acordada para el ${cuando}, sin registrar`;
      detalle = `hace ${dias(tramo.avance.vencidoHace)}`;
    }
  } else if (tramo?.tipo === 'REVISADA') {
    principal = 'La revisión acordada ya se registró';
  }
  // Si el contexto de revisión no se pudo leer, no se sabe si hubo revisiones: se dice eso, nunca «todavía sin revisiones».
  const deLaUltima = sinLeerLaUltima
    ? 'no se pudo leer la última revisión'
    : ultima
      ? `la última fue el ${diaConSemana(ultima.fecha, hoy)}: ${ultima.resultado}${ultima.aplicada ? ', aplicada' : ', sin aplicar'}`
      : 'todavía sin revisiones registradas';
  const partes = [detalle, extra, deLaUltima].filter(Boolean);
  const otros = resumen ? pendientesDelArea(area, resumen, hoy).filter((o) => o.regla !== 'PROXIMA_REVISION') : [];
  const hacer = (o: ObservacionDelResumen) => {
    const accion = o.accion;
    if (o.regla === 'REVISION_SIN_APLICAR' && accion?.tipo === 'REVISIONES' && 'reviewId' in accion && typeof accion.reviewId === 'string') return onVerRevision(accion.reviewId);
    return onAbrirPlan();
  };
  return (
    <section className="ra-pendiente" aria-labelledby={`titulo-pendiente-${area}`} data-recorrido="pendiente-del-area" data-pendientes-del-area={area}>
      <h2 id={`titulo-pendiente-${area}`} className="visualmente-oculto">
        Lo pendiente
      </h2>
      <div className="ra-pendiente__renglon">
        <Icono nombre="reloj" tamano={20} />
        <p className="ra-pendiente__texto">
          <b>{principal}</b> <span className="tenue">{detalle ? partes.join(' · ') : `· ${partes.join(' · ')}`}</span>
        </p>
        <div className="ra-pendiente__acciones">
          <Enlace className="boton boton--secundario" href={pedirInformacion}>
            Pedir información
          </Enlace>
          {resumen?.activePlan ? (
            <button type="button" className="boton boton--primario" onClick={onPreparar}>
              Preparar la revisión
            </button>
          ) : null}
        </div>
      </div>
      {otros.length > 0 ? (
        <ul className="ra-pendiente__otros">
          {otros.map((o) => (
            <li key={o.regla} data-pendiente={o.regla}>
              <span>{textoDeObservacion(o, formato)}</span>{' '}
              <button type="button" className="boton boton--discreto boton--con-flecha" data-navega onClick={() => hacer(o)}>
                {TEXTO_DE_LA_ACCION[o.regla] ?? 'Ver'}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
