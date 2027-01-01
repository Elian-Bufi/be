'use client';

/** Las aproximaciones, adentro de la ventana de un ejercicio: cuántas, y si las calcula BE desde los kilos de trabajo o van a mano. */
import { MAXIMO_DE_APROXIMACIONES, numero, porcentajesPara, type PasoDeRedondeo } from '@be/domain';
import { useState } from 'react';
import { ajusteDeLasAproximaciones, cargaDeTrabajo, cuantasAproximaciones, PASOS_DE_REDONDEO } from '../../../../pro/advisees/training/aproximaciones';
import { elegirTodo } from '../../../piezas/campo';
import { Desplegable } from '../../../piezas/desplegable';
import { Segmento } from '../../../piezas/segmento';
import { comoSeArman, conAproximaciones, cuantasEntran, estanAlDia, kilosAMano, type ComoSeArman } from '../aproximaciones';
import type { PrescripcionE } from '../borrador';
import { useMesa } from '../contexto';
import { unidadDe } from '../series';

const nuevoId = () => crypto.randomUUID();
const FORMAS = [
  { valor: 'FROM_WORKING_LOAD', texto: 'Las calcula BE' },
  { valor: 'MANUAL', texto: 'A mano' },
] as const;

export function Aproximaciones({ p, n }: { p: PrescripcionE; n: number }) {
  const { borrador, lugar, cambiar, nombreDe, persona } = useMesa();
  const como = comoSeArman(borrador.estado.planificacion, p, nombreDe(p.exerciseVersionId));
  const cuantas = cuantasAproximaciones(p);
  const trabajo = cargaDeTrabajo(p);
  const unidad = unidadDe(p);
  const poner = (c: ComoSeArman, q = cuantas) => cambiar((e) => conAproximaciones(e, lugar, n, c, q, nuevoId));
  const calculadas = cuantas > 0 && como.mode === 'FROM_WORKING_LOAD';
  // Si no entran todas, se van las más livianas: los porcentajes que se ven son los de las que quedaron.
  const primera = Math.max(0, como.workingLoadShares.length - cuantas);
  const ajuste = calculadas ? ajusteDeLasAproximaciones(p, { ...como, prescriptionId: '' }) : null;
  const reparo = kilosAMano(p, como);
  return (
    <section className="be-mesaent-aprox" aria-label="Aproximaciones">
      <div>
        <h3>Aproximaciones</h3>
        <Desplegable
          etiqueta="Cuántas aproximaciones"
          valor={String(cuantas)}
          opciones={Array.from({ length: Math.max(cuantas, cuantasEntran(p, MAXIMO_DE_APROXIMACIONES)) + 1 }, (_, q) => ({ valor: String(q), texto: q === 0 ? 'Ninguna' : String(q) }))}
          alElegir={(v) => poner({ ...como, workingLoadShares: Number(v) === 0 ? como.workingLoadShares : [...porcentajesPara(Number(v))] }, Number(v))}
        />
        {cuantas > 0 ? <Segmento etiqueta="Cómo se arman" valor={como.mode} opciones={FORMAS} alElegir={(mode) => poner({ ...como, mode })} /> : null}
        {calculadas ? (
          <Desplegable etiqueta="De a cuánto se redondean" valor={String(como.step)} opciones={PASOS_DE_REDONDEO.map((x) => ({ valor: String(x), texto: `De a ${numero(x)} ${unidad}` }))} alElegir={(x) => poner({ ...como, step: Number(x) as PasoDeRedondeo })} />
        ) : null}
      </div>
      {calculadas && trabajo === null ? <p className="be-nota">Escribí los kilos de las series y BE las calcula.</p> : null}
      {calculadas && trabajo !== null ? (
        <div role="group" aria-label="Cuánto lleva cada aproximación">
          <p className="be-nota" aria-hidden="true">
            {`En % de la carga de trabajo, ${numero(trabajo)} ${unidad}:`}
          </p>
          {como.workingLoadShares.slice(primera).map((parte, m) => (
            <Parte key={m} cual={m + 1} valor={parte} alCambiar={(v) => poner({ ...como, workingLoadShares: como.workingLoadShares.map((x, k) => (k === primera + m ? v : x)) })} />
          ))}
        </div>
      ) : null}
      {ajuste ? <p className="be-nota">{ajuste}</p> : null}
      {reparo ? (
        <div role="status">
          <p>{reparo === 'los-de-las-series' ? 'Alguna va con los kilos de las series, o casi.' : persona ? 'Van sin kilos: en la app no dice cuánto cargar.' : 'Van sin kilos.'}</p>
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => poner({ ...como, mode: 'FROM_WORKING_LOAD' })}>
            Que las calcule BE
          </button>
        </div>
      ) : null}
      {trabajo !== null && !estanAlDia(p, como) ? (
        <div role="status">
          <p>Los kilos de la tabla no son los que calcula BE.</p>
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => poner(como)}>
            Calcularlas de nuevo
          </button>
        </div>
      ) : null}
    </section>
  );
}

/** De 5 a 95. Mientras se escribe, lo que todavía no vale no cambia nada; al salir se ve la que rige. */
function Parte({ cual, valor, alCambiar }: { cual: number; valor: number; alCambiar: (v: number) => void }) {
  const [escrito, setEscrito] = useState<string | null>(null);
  const leer = (t: string): number | null => (/^\d{1,2}$/.test(t.trim()) && Number(t) >= 5 && Number(t) <= 95 ? Number(t) : null);
  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      maxLength={2}
      aria-label={`Aproximación ${cual}, en % de la carga de trabajo, de 5 a 95`}
      aria-invalid={escrito !== null && leer(escrito) === null ? true : undefined}
      value={escrito ?? String(valor)}
      onFocus={elegirTodo}
      onChange={(e) => {
        setEscrito(e.target.value);
        const v = leer(e.target.value);
        if (v !== null) alCambiar(v);
      }}
      onBlur={() => setEscrito(null)}
    />
  );
}
