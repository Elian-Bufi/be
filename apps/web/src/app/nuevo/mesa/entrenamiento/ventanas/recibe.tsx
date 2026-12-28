'use client';

/** La sesión que se arma, como la va a leer la persona: en su teléfono y en la semana que se elija, con la carga que le toca en esa. */
import { bloqueDe, duracionEstimadaDeLaSesion, indicacionDeVueltas, nombreDelBloqueDeLaSesion } from '@be/domain';
import { useMemo, useState } from 'react';
import { Desplegable } from '../../../piezas/desplegable';
import { FotoDelEjercicio } from '../../../piezas/foto';
import { Listo, Ventana } from '../../../piezas/ventana';
import { ConSuTelefono, SuTelefono } from '../../telefono';
import type { PrescripcionE, SesionE } from '../borrador';
import { agendaALaVista, nombreDeSesion } from '../cambios';
import { enLaSemana, loQueLeePide } from '../como-lo-recibe';
import { useMesa } from '../contexto';
import { diasDe, diasEnPalabras } from '../dias';
import { sesionesDeLaSemana } from '../franja';
import type { PropsDeUnaVentana } from './index';

const NINGUNA: readonly SesionE[] = [];

export function VentanaDeComoLoRecibe({ alCerrar }: PropsDeUnaVentana) {
  const { borrador, lugar, franja, nombreDe } = useMesa();
  const { bloques, planificacion, notacion } = borrador.estado;
  const [f, setF] = useState(lugar.fase);
  const [s, setS] = useState(lugar.sesion);
  const [w, setW] = useState(() => (lugar.micro !== null ? lugar.micro + 1 : (franja[lugar.fase]?.semanas.find((x) => x.esHoy)?.numero ?? 1)));
  const fase = bloques[f];
  const semanas = franja[f]?.semanas.length ?? 1;
  const deLaSemana = fase ? sesionesDeLaSemana(fase, w) : NINGUNA;
  const n = Math.min(s, Math.max(0, deLaSemana.length - 1));
  const guardada = deLaSemana[n] ?? null;
  const sesion = useMemo(() => (fase && guardada ? enLaSemana(guardada, fase, planificacion, w, semanas, nombreDe) : null), [fase, guardada, planificacion, w, semanas, nombreDe]);
  const leidos = useMemo(() => sesion?.prescriptions.map((p) => loQueLeePide(p, notacion)) ?? [], [sesion, notacion]);
  const sinKilos = [...new Set(leidos.flatMap((l, k) => (l.sinKilos ? [nombreDe(sesion!.prescriptions[k]!.exerciseVersionId)] : [])))];
  const dias = guardada ? diasEnPalabras(diasDe(agendaALaVista(borrador.estado), guardada.sessionId)) : '';
  const minutos = sesion ? duracionEstimadaDeLaSesion(sesion)?.totalMinutos : null;
  const cuantos = sesion?.prescriptions.length ?? 0;
  return (
    <Ventana titulo="Cómo lo recibe" bajada="La sesión en su teléfono. Las notas de cada ejercicio también las lee." ancho="grande" alCerrar={alCerrar} pie={<Listo />}>
      <ConSuTelefono
        telefono={
          <SuTelefono
            dice={guardada ? `${nombreDeSesion(guardada, n)}, como la ve en su teléfono` : 'Su teléfono'}
            arriba={[dias || 'Cuando quiera', semanas > 1 ? `semana ${w} de ${semanas}` : null].filter(Boolean).join(' · ')}
            titulo={guardada ? nombreDeSesion(guardada, n) : 'Sin sesiones todavía'}
            bajada={cuantos === 0 ? 'Todavía no tiene ejercicios.' : [cuantos === 1 ? '1 ejercicio' : `${cuantos} ejercicios`, minutos ? `unos ${Math.round(minutos)} minutos` : null].filter(Boolean).join(' · ')}
          >
            {sesion?.instructions?.trim() ? <p className="be-mesaent-recibe__indicacion">{sesion.instructions}</p> : null}
            {sesion ? (
              <ul className="be-mesaent-recibe">
                {sesion.prescriptions.map((p, k) => (
                  <UnEjercicio key={p.prescriptionId ?? k} p={p} k={k} sesion={sesion} lee={leidos[k]!} />
                ))}
              </ul>
            ) : null}
          </SuTelefono>
        }
      >
        {bloques.length > 1 ? (
          <Desplegable
            etiqueta="Fase"
            valor={String(f)}
            opciones={bloques.map((_, k) => ({ valor: String(k), texto: franja[k]?.nombre ?? `Fase ${k + 1}` }))}
            alElegir={(v) => {
              setF(Number(v));
              setS(0);
              setW(1);
            }}
          />
        ) : null}
        {deLaSemana.length > 1 ? <Desplegable etiqueta="Sesión" valor={String(n)} opciones={deLaSemana.map((x, k) => ({ valor: String(k), texto: nombreDeSesion(x, k) }))} alElegir={(v) => setS(Number(v))} /> : null}
        {semanas > 1 ? (
          <Desplegable
            etiqueta="Semana"
            valor={String(w)}
            opciones={franja[f]!.semanas.map((x) => ({ valor: String(x.numero), texto: `Semana ${x.numero}${x.descarga ? ', de descarga' : ''}${x.esHoy ? ' (esta)' : ''}` }))}
            alElegir={(v) => setW(Number(v))}
          />
        ) : null}
        {semanas > 1 ? <p className="be-nota">Con una progresión puesta, la carga y las repeticiones cambian solas de una semana a otra.</p> : null}
        {sinKilos.length > 0 ? (
          <div className="be-mesaent-recibe__sin-kilos">
            <p>{sinKilos.length === 1 ? 'Uno le llega sin kilos:' : `${sinKilos.length} le llegan sin kilos:`}</p>
            <ul>
              {sinKilos.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </ConSuTelefono>
    </Ventana>
  );
}

function UnEjercicio({ p, k, sesion, lee }: { p: PrescripcionE; k: number; sesion: SesionE; lee: ReturnType<typeof loQueLeePide> }) {
  const { token, sesionPerdida, ejercicios, borrador, nombreDe } = useMesa();
  const grupos = sesion.exerciseGroups ?? [];
  const g = grupos.findIndex((x) => x.groupId === bloqueDe(p));
  const empieza = g >= 0 && bloqueDe(sesion.prescriptions[k - 1] ?? {}) !== bloqueDe(p);
  const juntos = sesion.prescriptions.filter((x) => bloqueDe(x) === bloqueDe(p)).length;
  return (
    <li>
      {empieza ? (
        <p>
          <strong>{nombreDelBloqueDeLaSesion(grupos[g]!, g)}</strong>
          {grupos[g]!.kind === 'ROUNDS' ? <small>{indicacionDeVueltas(grupos[g]!, juntos)}</small> : null}
        </p>
      ) : null}
      <FotoDelEjercicio token={token} sesionPerdida={sesionPerdida} ficha={ejercicios.ficha(borrador.citados[p.exerciseVersionId]?.exerciseId ?? null)} />
      <div>
        <strong>{nombreDe(p.exerciseVersionId)}</strong>
        {lee.series.map((x, i) => (
          <span key={i}>
            {x.rotulo ? <small>{x.rotulo}</small> : null}
            {x.pide}
          </span>
        ))}
        {lee.descanso ? <small>Descanso, {lee.descanso}</small> : null}
        {lee.aclaraciones.map((a) => (
          <small key={a}>{a}</small>
        ))}
      </div>
    </li>
  );
}
