'use client';

/** Un ejercicio en % del 1RM: cuánto pide, el 1RM del que sale y los kilos que da. Los kilos se ponen con un toque, nunca solos. */
import { baseDelPorcentaje, COPY_UNO_RM, numero, origenDelUnoRM, redondeoDelEjercicio } from '@be/domain';
import { useState } from 'react';
import { cargaQuePideElPorcentaje, useUnoRM, vigenteDeLosDatos } from '../../../../pro/advisees/training/uno-rm-del-ejercicio';
import { Campo } from '../../../piezas/campo';
import { Falla } from '../../../piezas/falla';
import type { PrescripcionE } from '../borrador';
import { useMesa } from '../contexto';
import { conEsaCarga } from '../kilos';
import { conElPorcentaje, elPorcentaje, llevanEsaCarga, PORCENTAJE } from '../porcentaje';
import { tieneCargas, unidadDe } from '../series';

export function ElPorcentaje({ p, n, poner }: { p: PrescripcionE; n: number; poner: (f: (x: PrescripcionE) => PrescripcionE, junta?: string) => void }) {
  const { persona } = useMesa();
  const porcentaje = elPorcentaje(p);
  const [escrito, setEscrito] = useState(porcentaje === null ? '' : numero(porcentaje));
  return (
    <section className="be-mesaent-aprox" aria-label="Porcentaje del 1RM">
      <Campo
        etiqueta="Porcentaje del 1RM"
        soloCifras
        maximo={5}
        valor={escrito}
        error={porcentaje === null ? `Va de ${PORCENTAJE.de} a ${PORCENTAJE.a}. Así el plan no se guarda.` : null}
        alCambiar={(t) => {
          setEscrito(t);
          poner((x) => conElPorcentaje(x, t), 'porcentaje');
        }}
      />
      {persona ? <SuUnoRM persona={persona.id} p={p} n={n} poner={poner} /> : <p className="be-nota">En el plan de cada persona, «Calcular los kilos» los pone desde su 1RM.</p>}
    </section>
  );
}

function SuUnoRM({ persona, p, n, poner }: { persona: string; p: PrescripcionE; n: number; poner: (f: (x: PrescripcionE) => PrescripcionE) => void }) {
  const { token, sesionPerdida, borrador, nombreDe, abrir } = useMesa();
  const { estado, datos, leer } = useUnoRM({ token, asesoradoId: persona, exerciseId: borrador.citados[p.exerciseVersionId]?.exerciseId ?? null, sesionPerdida });
  if (estado === 'falla' && !datos) return <Falla texto="No se pudo leer su 1RM." reintentar={() => void leer()} />;
  if (estado === 'leyendo' && !datos) return <p className="be-nota">Leyendo su 1RM…</p>;
  const vigente = vigenteDeLosDatos(datos);
  const otraUnidad = vigente !== null && vigente.valor.unit !== unidadDe(p) && tieneCargas(p);
  const carga = otraUnidad ? null : cargaQuePideElPorcentaje(p, vigente, nombreDe(p.exerciseVersionId), redondeoDelEjercicio(borrador.estado.planificacion, p.prescriptionId));
  const porcentaje = elPorcentaje(p);
  return (
    <>
      <div>
        <p>
          {vigente ? (
            <>
              <strong>
                1RM estimado: {numero(vigente.valor.value, 2)} {vigente.valor.unit}
              </strong>{' '}
              {origenDelUnoRM(vigente.origen, vigente.fecha, vigente.banda)}
            </>
          ) : (
            'Todavía no tiene un 1RM de referencia en este ejercicio.'
          )}
        </p>
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => abrir({ que: 'uno-rm', ejercicio: n })}>
          {vigente ? 'Cambiar el 1RM' : 'Ponerle uno'}
        </button>
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => abrir({ que: 'kilos' })}>
          Los de todo el plan
        </button>
      </div>
      {otraUnidad ? <p className="be-nota">{COPY_UNO_RM.otraUnidad}</p> : null}
      {vigente && carga && porcentaje !== null ? (
        <div>
          <p>{baseDelPorcentaje(porcentaje, vigente.valor, carga)}</p>
          {llevanEsaCarga(p, carga) ? (
            <p className="be-nota">Las series ya van con esa carga.</p>
          ) : (
            <button type="button" className="be-boton be-boton--compacto" onClick={() => poner((x) => conEsaCarga(x, carga, vigente))}>
              Ponerla en las series
            </button>
          )}
        </div>
      ) : null}
    </>
  );
}
