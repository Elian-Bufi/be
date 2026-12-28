'use client';

/** Los ejercicios que van juntos: cómo se llaman, si se alternan por vueltas, cuántas y cuánto se descansa entre una y otra. */
import { posicionesDelBloque } from '@be/domain';
import { useState } from 'react';
import { Icono } from '../../../../../components/icono';
import { Campo } from '../../../piezas/campo';
import { Desplegable } from '../../../piezas/desplegable';
import { Segmento } from '../../../piezas/segmento';
import { Listo, Ventana } from '../../../piezas/ventana';
import { conSuSesion } from '../cambios';
import { useMesa } from '../contexto';
import { conElGrupo, conElTipo, conVueltas, grupoDe, sacarDelGrupo, separarlos, seriesQueSeFueron, tieneCardio } from '../juntar';
import { descansoEscrito, relojDe, renglonDe } from '../series';
import type { SesionE } from '../borrador';
import type { PropsDeUnaVentana } from './index';

const TIPOS = [
  { valor: 'ROUNDS', texto: 'En vueltas' },
  { valor: 'SEQUENTIAL', texto: 'Uno después del otro' },
] as const;
const VUELTAS = Array.from({ length: 20 }, (_, n) => ({ valor: String(n + 1), texto: n === 0 ? '1 vuelta' : `${n + 1} vueltas` }));

export function VentanaDelGrupo({ grupo: id, alCerrar }: PropsDeUnaVentana & { grupo: string }) {
  const { sesion, lugar, cambiar, nombreDe, borrador } = useMesa();
  const g = sesion ? grupoDe(sesion, id) : null;
  const [descanso, setDescanso] = useState(typeof g?.restAfterRoundSeconds === 'number' ? relojDe(g.restAfterRoundSeconds) : '');
  /** Las series de cada uno al abrir: cambiar las vueltas parte de ellas, y volver atrás no pierde ninguna. */
  const [alAbrir] = useState(sesion);
  if (!sesion || !g) return null;
  const poner = (f: (s: SesionE) => SesionE, junta?: string) => cambiar((e) => conSuSesion(e, lugar, f), junta ? { junta: `${id}|${junta}` } : undefined);
  const segundos = descanso.trim() === '' ? null : descansoEscrito(descanso);
  const conCardio = tieneCardio(sesion, id);
  const enVueltas = g.kind === 'ROUNDS';
  const seFueron = alAbrir ? seriesQueSeFueron(alAbrir, sesion) : 0;
  const conOtroTipo = (t: 'ROUNDS' | 'SEQUENTIAL') => {
    // Uno después del otro no lleva descanso entre vueltas: lo escrito se va también del campo.
    if (t === 'SEQUENTIAL') setDescanso('');
    poner((s) => conElTipo(s, id, t));
  };
  return (
    <Ventana titulo="Ejercicios que van juntos" bajada="En vueltas, se hace una serie de cada uno y se vuelve a empezar." alCerrar={alCerrar} pie={<Listo />}>
      <div className="be-formulario be-mesaent-cortos">
        <Campo etiqueta="Cómo se llama" maximo={120} valor={g.label} error={g.label.trim() ? null : 'Necesita un nombre para guardarse.'} alCambiar={(label) => poner((s) => conElGrupo(s, id, { label }), 'nombre')} />
        {conCardio ? (
          <div className="be-mesaent-acciones">
            <p className="be-nota">{enVueltas ? 'Tiene cardio, que va por duración y no en vueltas.' : 'Tiene cardio, que va por duración: se hacen uno después del otro.'}</p>
            {enVueltas ? (
              <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => conOtroTipo('SEQUENTIAL')}>
                Pasarlos a uno después del otro
              </button>
            ) : null}
          </div>
        ) : (
          <Segmento etiqueta="Cómo se hacen" valor={g.kind} opciones={TIPOS} alElegir={conOtroTipo} />
        )}
        {enVueltas && !conCardio ? (
          <>
            <Desplegable etiqueta="Cuántas vueltas" valor={String(g.rounds ?? 3)} opciones={VUELTAS} alElegir={(v) => poner((s) => conVueltas(s, id, Number(v), alAbrir ?? s))} />
            <p className="be-nota" role="status">
              Cada ejercicio queda con una serie por vuelta.
              {seFueron > 0 ? ` Con estas ${seFueron === 1 ? 'se va 1 serie' : `se van ${seFueron} series`} que ya estaba${seFueron === 1 ? '' : 'n'}; si las subís antes de cerrar, vuelve${seFueron === 1 ? '' : 'n'}.` : null}
            </p>
            <Campo
              etiqueta="Descanso entre vueltas"
              opcional
              maximo={12}
              valor={descanso}
              ayuda="En segundos o en minutos: 90 o 1:30."
              error={segundos !== null && Number.isNaN(segundos) ? 'No se entiende. Va como 90 o 1:30, hasta una hora. Mientras tanto queda lo de antes.' : null}
              alCambiar={(t) => {
                setDescanso(t);
                const s = t.trim() === '' ? null : descansoEscrito(t);
                if (s === null || !Number.isNaN(s)) poner((x) => conElGrupo(x, id, { restAfterRoundSeconds: s }), 'descanso');
              }}
            />
          </>
        ) : null}
        <ul className="be-mesaent-juntos" aria-label="Los ejercicios">
          {posicionesDelBloque(sesion, id).map((n) => {
            const p = sesion.prescriptions[n]!;
            const nombre = nombreDe(p.exerciseVersionId);
            return (
              <li key={p.prescriptionId ?? n}>
                <span>
                  <strong>{nombre}</strong>
                  <small>{renglonDe(p, borrador.estado.notacion)}</small>
                </span>
                <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-label={`Sacar «${nombre}» del grupo`} onClick={() => poner((s) => sacarDelGrupo(s, n))}>
                  Sacarlo
                </button>
              </li>
            );
          })}
        </ul>
        <div className="be-mesaent-acciones">
          <button
            type="button"
            className="be-boton be-boton--secundario be-boton--compacto"
            onClick={() => {
              cambiar((e) => conSuSesion(e, lugar, (s) => separarlos(s, id)), { que: `Separaste los de «${g.label.trim() || 'ese grupo'}».` });
              alCerrar();
            }}
          >
            <Icono nombre="cerrar" tamano={18} />
            Separarlos
          </button>
        </div>
      </div>
    </Ventana>
  );
}
