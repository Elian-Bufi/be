'use client';

/**
 * Una receta que un profesional ofreció para todos: se la mira entera y se decide.
 * - **Se decide una sola vez.** Antes de sumarla se dice qué pasa; si después no va, se la da de baja del Recetario.
 * - Quien la propuso conserva la suya igual. Si no se suma, ve el motivo.
 * - Al decidir se abre la que sigue.
 */
import { COPY, COPY_RECETARIO as P, COPY_RECETARIO_ADMINISTRADO as C, type PropuestaParaRevisar } from '@be/domain';
import { useState } from 'react';
import { apiAdministrativa } from '../../../../lib/api-administrativa';
import { dia } from '../../../../lib/formato';
import { algoCambio, type UnaLista } from '../../datos/administracion';
import { Falla } from '../../piezas/falla';
import { NoEsta } from '../../piezas/no-esta';
import { Dato, Parte } from '../../piezas/parte';
import { Ventana } from '../../piezas/ventana';
import { elQueSigue } from '../catalogo';
import { DarDeBaja } from '../disponibilidad';
import { useAvisar } from '../marco';
import { Confirmacion } from '../piezas';
import { RECETAS } from '../secciones';
import { porQueNoSeHizo, useElUltimo, useMandar } from '../usar-mandar';
import { UnaReceta } from './una-receta';

export function PropuestaAbierta({ id, lista, alSeguir, alCerrar }: { id: string; lista: UnaLista<PropuestaParaRevisar>; alSeguir: (id: string) => void; alCerrar: () => void }) {
  const { lectura } = lista;
  const filas = lectura.tipo === 'lista' ? lectura.valor.filas : [];
  const propuesta = useElUltimo(
    id,
    filas.find((p) => p.proposalId === id),
  );
  if (propuesta) {
    const sigue = elQueSigue(filas, (p) => p.proposalId === id, (p) => p.status === 'PENDING');
    return <Decidir key={id} propuesta={propuesta} alTerminar={() => (sigue ? alSeguir(sigue.proposalId) : alCerrar())} alCerrar={alCerrar} />;
  }
  if (lectura.tipo !== 'lista') return null;
  return <NoEsta que="esa propuesta" enFemenino puedeSer="que ya se haya decidido" todos={`${RECETAS}?estado=sumadas`} reintentar={lectura.valor.siguiente ? lista.verMas : null} alCerrar={alCerrar} />;
}

function Decidir({ propuesta: p, alTerminar, alCerrar }: { propuesta: PropuestaParaRevisar; alTerminar: () => void; alCerrar: () => void }) {
  const avisar = useAvisar();
  const { mandando, enDuda, mandar } = useMandar();
  const [encima, setEncima] = useState<'sumar' | 'no' | null>(null);
  const [falla, setFalla] = useState<string | null>(null);
  const quedo = (texto: string) => {
    avisar({ texto });
    alTerminar();
  };
  async function sumar() {
    setFalla(null);
    const r = await mandar([p.proposalId, 'ADD'], (token, clave) => apiAdministrativa.decidirPropuesta(token, p.proposalId, { decision: 'ADD' }, clave));
    if (!r) return;
    setEncima(null);
    if (r.ok) {
      quedo(P.sumada(p.name));
      return algoCambio();
    }
    const es = (codigo: string) => r.tipo === 'API' && r.issues.some((i) => i.code === codigo);
    if (r.tipo === 'API' && r.codigo === 'INVALID_STATE_TRANSITION') algoCambio();
    setFalla(r.tipo === 'API' && r.codigo === 'INVALID_STATE_TRANSITION' ? 'Esta propuesta ya se decidió, quizás en otra pestaña.' : es('OWN_FOOD_NOT_PROPOSABLE') ? P.conAlimentosAMano : es('NAME_ALREADY_IN_RECIPE_BOOK') ? C.nombreRepetido : r.tipo === 'API' && r.codigo === 'VALIDATION_FAILED' ? COPY.noDisponible : porQueNoSeHizo(r));
  }
  const espera = p.status === 'PENDING';
  const cerrar = () => {
    if (enDuda) algoCambio();
    alCerrar();
  };
  return (
    <>
      <Ventana
        titulo={p.recipe.name}
        bajada={`La propuso ${p.proposedBy.displayName} · ${dia(p.proposedAt)}`}
        ancho="grande"
        enviando={mandando}
        queMuestra={p.proposalId}
        enLaDireccion
        enDuda={enDuda}
        alCerrar={cerrar}
        pie={
          espera || enDuda ? (
            <>
              {enDuda ? null : (
                <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={() => setEncima('no')}>
                  {P.rechazar}
                </button>
              )}
              <button type="button" className="be-boton" aria-haspopup="dialog" onClick={() => setEncima('sumar')}>
                {P.sumar}
              </button>
            </>
          ) : null
        }
      >
        {falla ? <Falla texto={falla} alCerrar={() => setFalla(null)} /> : null}
        <UnaReceta
          receta={p.recipe}
          lado={
            <>
              <dl className="be-datos be-admin-de-a-uno">
                {espera ? null : <Dato nombre={p.status === 'ADDED' ? 'Se sumó' : 'No se sumó'} valor={p.decidedAt ? dia(p.decidedAt) : null} />}
                {p.status === 'REJECTED' ? <Dato nombre="Motivo" valor={p.reason} /> : null}
                <Dato nombre="La foto" valor={p.photoAssignment ? `Con la cesión aceptada el ${dia(p.photoAssignment.acceptedAt)}` : null} falta={P.sinFotoEnLaPropuesta} />
              </dl>
              <Parte titulo={P.parecidas}>
                {p.similar.length === 0 ? (
                  <p className="be-nota">{P.sinParecidas}</p>
                ) : (
                  <ul className="be-admin-cargas">
                    {p.similar.map((s) => (
                      <li key={s.proposalId ?? s.recipeId}>
                        <strong>{s.name}</strong>
                        <small>{s.kind === 'BE_RECIPE' ? P.parecidaDelRecetario : P.parecidaPropuesta}</small>
                      </li>
                    ))}
                  </ul>
                )}
              </Parte>
            </>
          }
        />
      </Ventana>
      {encima === 'sumar' ? (
        <Confirmacion titulo={`¿Sumar «${p.name}»?`} confirmar={P.sumar} mandandoDice="Sumándola…" mandando={mandando} alConfirmar={() => void sumar()} alCerrar={() => setEncima(null)}>
          <p>La van a ver todos los profesionales de Nutrición. La de {p.proposedBy.displayName} queda como está.</p>
          <p>No se decide dos veces: si después no va, la das de baja del Recetario.</p>
        </Confirmacion>
      ) : null}
      {encima === 'no' ? (
        <DarDeBaja
          pregunta={`¿No sumar «${p.name}»?`}
          confirmar={P.rechazar}
          mandandoDice="Guardando…"
          quienVeElMotivo={`Lo ve ${p.proposedBy.displayName}.`}
          quePasa={['No entra al Recetario de BE. Quien la propuso conserva la suya, y si la cambia la puede proponer de nuevo.']}
          mandar={(motivo, mandarla) => {
            const pedido = { decision: 'REJECT' as const, ...(motivo ? { reason: motivo } : {}) };
            return mandarla([p.proposalId, pedido], (token, clave) => apiAdministrativa.decidirPropuesta(token, p.proposalId, pedido, clave));
          }}
          alCerrar={() => setEncima(null)}
          alQuedar={() => {
            setEncima(null);
            quedo(`«${p.name}» no se sumó.`);
          }}
        />
      ) : null}
    </>
  );
}
