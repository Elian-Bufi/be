'use client';

/** Las últimas veces que hizo este ejercicio, debajo de lo que se le está por pedir. Es lo que anotó: no se compara ni se completa. */
import type { VezPasada } from '@be/domain';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import type { PrescripcionE } from '../borrador';
import { useMesa } from '../contexto';
import { cuandoFue, deAUna, enUnRenglon, loQueAclara } from '../la-ultima-vez';

export function LoQueHizo({ p }: { p: PrescripcionE }) {
  const { borrador, loQueHizo, hoy } = useMesa();
  const veces = loQueHizo.veces.get(borrador.citados[p.exerciseVersionId]?.exerciseId ?? '') ?? [];
  if (loQueHizo.falla) return <Falla texto={textoDelPorQue(loQueHizo.falla, 'lo que hizo las últimas veces')} reintentar={loQueHizo.releer} />;
  if (!loQueHizo.listo) return null;
  return (
    <section className="be-mesaent-hizo" aria-label="Lo que hizo las últimas veces">
      <h3>Lo que hizo las últimas veces</h3>
      {veces.length === 0 ? (
        <p className="be-nota">En los últimos tres meses no lo registró en tus planes.</p>
      ) : (
        <ol>
          {veces.map((v) => (
            <li key={`${v.executionId}|${v.prescriptionId}`}>
              <span>
                {cuandoFue(v, hoy)}
                <small>{v.sesion}</small>
              </span>
              <UnaSola v={v} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function UnaSola({ v }: { v: VezPasada }) {
  const { notacion } = useMesa().borrador.estado;
  const detalles = loQueAclara(v);
  return (
    <span>
      {v.como.tipo === 'series' && sonDistintas(v) ? deAUna(v.como.series, notacion) : enUnRenglon(v, notacion)}
      {detalles.length > 0 ? <small>{detalles.join(' · ')}</small> : null}
    </span>
  );
}

/** Con más de una cosa distinta entre series, leerlas de a una es más claro que tres listas. */
function sonDistintas(v: VezPasada): boolean {
  if (v.como.tipo !== 'series') return false;
  const { series } = v.como;
  const cambian = [series.map((s) => s.repeticiones), series.map((s) => s.carga?.value ?? null), series.map((s) => s.rir)].filter((x) => new Set(x).size > 1);
  return cambian.length > 1;
}
