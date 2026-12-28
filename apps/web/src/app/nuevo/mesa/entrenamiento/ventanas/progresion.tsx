'use client';

/**
 * Cómo avanza semana a semana una fase o un ejercicio: el modelo, sus números, la semana de descarga y, abajo, cómo queda cada semana.
 * Cambia mientras se elige, como lo demás de la mesa, y se deshace igual.
 */
import { cambiaAlgo, cardioDe, COPY_PROGRESIONES, leerNumero, numero, progresionEnPalabras, semanasDeLaFase, type ModeloDeProgresion, type ProgresionDeLaFase } from '@be/domain';
import { useState } from 'react';
import { aproximacionesDe } from '../../../../pro/advisees/training/fases-del-plan';
import { baseDelEjercicio, celdaDeLaSemana, rangoDeTrabajo, unidadDeLaFase } from '../../../../pro/advisees/training/progresion-del-editor';
import { Campo, Casilla } from '../../../piezas/campo';
import { Desplegable } from '../../../piezas/desplegable';
import { Segmento } from '../../../piezas/segmento';
import { Listo, Ventana } from '../../../piezas/ventana';
import type { PrescripcionE } from '../borrador';
import { nombreDeFase } from '../cambios';
import { useMesa } from '../contexto';
import { comoLaFase, comoQueda, conDescarga, conElModelo, conLaRegla, laQueRige, losQueSiguen, TOPE_DEL_RANGO, type DeQuien } from '../progresion';
import type { PropsDeUnaVentana } from './index';

const nuevoId = () => crypto.randomUUID();
type Modelo = ModeloDeProgresion | 'NO';
const MODELOS: readonly { readonly valor: Modelo; readonly texto: string }[] = [
  { valor: 'NO', texto: 'Igual todas' },
  { valor: 'LINEAR', texto: COPY_PROGRESIONES.modelos.LINEAR },
  { valor: 'DOUBLE', texto: 'Doble' },
  { valor: 'UNDULATING', texto: COPY_PROGRESIONES.modelos.UNDULATING },
];
const DE_QUIEN = [
  { valor: 'FASE', texto: 'La de la fase' },
  { valor: 'PROPIA', texto: 'Una propia' },
] as const;
const DESCARGAS = [
  { valor: 'LOAD', texto: 'Menos carga' },
  { valor: 'SETS', texto: 'Menos series' },
] as const;
const OLAS = ['Pesada', 'Liviana', 'Media'] as const;

export function VentanaDeLaProgresion({ fase, ejercicio, alCerrar }: PropsDeUnaVentana & { fase: number; ejercicio: number | null }) {
  const { borrador, lugar, cambiar, nombreDe, abrir, sesion } = useMesa();
  const { estado } = borrador;
  const b = estado.bloques[fase];
  const p = ejercicio === null ? null : sesion?.prescriptions[ejercicio];
  if (!b || p === undefined) return null;
  const q: DeQuien = { lugar: ejercicio === null ? { fase, micro: null, sesion: 0 } : lugar, ejercicio };
  const { regla, origen } = laQueRige(estado, q);
  const semanas = semanasDeLaFase(estado.planificacion, b.blockId);
  const siguen = losQueSiguen(estado, q, nombreDe);
  const unidad = unidadDeLaFase(siguen);
  const rango = siguen.map((x) => rangoDeTrabajo(x.prescripcion)).find((r) => r !== null) ?? null;
  const paso = p ? baseDelEjercicio(p, nombreDe(p.exerciseVersionId), aproximacionesDe(estado.planificacion, p.prescriptionId)).paso : 2.5;
  const clave = `${b.blockId ?? fase}|${p?.prescriptionId ?? ejercicio ?? 'fase'}`;
  const poner = (f: (r: ProgresionDeLaFase) => ProgresionDeLaFase, junta?: string) => cambiar((e) => conLaRegla(e, q, f, nuevoId), junta ? { junta: `${clave}|${junta}` } : undefined);
  const deLaFase = p !== null && origen !== 'PROPIA';
  const filas = semanas === null ? [] : comoQueda(estado, q, semanas, nombreDe);
  return (
    <Ventana
      titulo={p ? `Progresión de «${nombreDe(p.exerciseVersionId)}»` : `Progresión de «${nombreDeFase(b, fase)}»`}
      bajada={COPY_PROGRESIONES.comoSeVe}
      ancho="grande"
      alCerrar={alCerrar}
      pie={
        <>
          {p ? (
            <button type="button" className="be-boton be-boton--secundario" onClick={() => abrir({ que: 'ejercicio', ejercicio: ejercicio! })}>
              Volver al ejercicio
            </button>
          ) : null}
          <Listo />
        </>
      }
    >
      <div className="be-formulario be-mesaent-cortos">
        {p ? <Segmento etiqueta="Qué progresión sigue" valor={deLaFase ? 'FASE' : 'PROPIA'} opciones={DE_QUIEN} alElegir={(v) => (v === 'FASE' ? cambiar((e) => comoLaFase(e, q)) : poner((r) => r))} /> : null}
        {deLaFase ? (
          <p className="be-nota">{cambiaAlgo(regla) ? progresionEnPalabras(regla, unidad) : 'La fase no tiene: este ejercicio va igual todas las semanas.'}</p>
        ) : (
          <LaRegla key={clave} regla={regla} unidad={unidad} semanas={semanas} alModelo={(m) => poner((r) => conElModelo(r, m, paso, rango))} poner={poner} />
        )}
        {semanas === null ? (
          <div className="be-mesaent-acciones">
            <p className="be-nota">{COPY_PROGRESIONES.sinSemanas}</p>
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => abrir({ que: 'fase', fase })}>
              Decir cuántas
            </button>
          </div>
        ) : filas.length > 0 ? (
          <div className="be-mesaent-avance" role="region" aria-label="Cómo queda cada semana" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th scope="col">Ejercicio</th>
                  {Array.from({ length: semanas }, (_, n) => (
                    <th key={n} scope="col">
                      Sem. {n + 1}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filas.map((f, n) => (
                  <tr key={f.prescriptionId ?? n}>
                    <th scope="row">{f.nombre}</th>
                    {f.semanas.map((s) => (
                      <td key={s.semana} data-descarga={s.descarga ? '' : undefined}>
                        {celdaDeLaSemana(s, f.unidad, Math.max(...f.semanas.map((x) => x.series)))}
                        {s.descarga ? <small>descarga</small> : null}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    </Ventana>
  );
}

function LaRegla({ regla, unidad, semanas, alModelo, poner }: { regla: ProgresionDeLaFase | null; unidad: 'kg' | 'lb'; semanas: number | null; alModelo: (m: ModeloDeProgresion | null) => void; poner: (f: (r: ProgresionDeLaFase) => ProgresionDeLaFase, junta?: string) => void }) {
  const modelo = regla?.model ?? null;
  const d = regla?.deload ?? null;
  const ultima = Math.max(semanas ?? 12, d?.week ?? 1);
  return (
    <>
      <div>
        <Segmento etiqueta="Cómo avanza" valor={modelo ?? 'NO'} opciones={MODELOS} alElegir={(m) => alModelo(m === 'NO' ? null : m)} />
        <p className="be-nota">{modelo ? COPY_PROGRESIONES.queHace[modelo] : 'La misma carga y las mismas repeticiones todas las semanas.'}</p>
      </div>
      {modelo === 'LINEAR' ? (
        <div className="be-mesaent-cuantos">
          <Cuanto etiqueta="Carga que suma por semana" unidad={unidad} valor={regla?.loadStep ?? 0} de={0} a={50} alCambiar={(loadStep) => poner((r) => ({ ...r, loadStep }), 'paso')} />
          <Cuanto etiqueta="Repeticiones que suma" entero valor={regla?.repStep ?? 0} de={0} a={5} alCambiar={(repStep) => poner((r) => ({ ...r, repStep }), 'reps')} />
        </div>
      ) : null}
      {modelo === 'DOUBLE' && regla?.repRange ? (
        <div className="be-mesaent-cuantos">
          <Cuanto etiqueta="Desde, en repeticiones" entero valor={regla.repRange.min} de={1} a={regla.repRange.max - 1} alCambiar={(min) => poner((r) => ({ ...r, repRange: { min, max: r.repRange!.max } }), 'desde')} />
          <Cuanto etiqueta="Hasta" entero valor={regla.repRange.max} de={regla.repRange.min + 1} a={TOPE_DEL_RANGO} alCambiar={(max) => poner((r) => ({ ...r, repRange: { min: r.repRange!.min, max } }), 'hasta')} />
          <Cuanto etiqueta="Carga que suma al llegar" unidad={unidad} valor={regla.loadStep ?? 0} de={0} a={50} alCambiar={(loadStep) => poner((r) => ({ ...r, loadStep }), 'paso')} />
        </div>
      ) : null}
      {modelo === 'UNDULATING' && regla?.waves ? (
        <div role="group" aria-label="En % de la carga de trabajo">
          <p className="be-nota">En % de la carga de trabajo, de 40 a 100:</p>
          <div className="be-mesaent-cuantos">
            {OLAS.map((ola, n) => (
              <Cuanto key={ola} etiqueta={ola} entero valor={regla.waves![n]!} de={40} a={100} alCambiar={(v) => poner((r) => ({ ...r, waves: r.waves!.map((x, k) => (k === n ? v : x)) }), ola)} />
            ))}
          </div>
        </div>
      ) : null}
      <div className="be-mesaent-carga">
        <Casilla marcada={d !== null} alCambiar={(si) => poner((r) => conDescarga(r, si, semanas))}>
          Con una semana de descarga
        </Casilla>
        {d ? (
          <>
            <Desplegable
              etiqueta="En qué semana"
              valor={String(d.week)}
              opciones={Array.from({ length: ultima }, (_, n) => ({ valor: String(n + 1), texto: `Semana ${n + 1}` }))}
              alElegir={(w) => poner((r) => ({ ...r, deload: { ...d, week: Number(w) } }))}
            />
            <Segmento etiqueta="Cómo descarga" valor={d.mode} opciones={DESCARGAS} alElegir={(mode) => poner((r) => ({ ...r, deload: { ...d, mode } }))} />
          </>
        ) : null}
      </div>
      {d ? (
        <div className="be-mesaent-cuantos">
          {d.mode === 'LOAD' ? (
            <Cuanto key="LOAD" etiqueta="Porcentaje de la carga de la semana anterior" entero valor={d.workingLoadShare} de={40} a={95} alCambiar={(workingLoadShare) => poner((r) => ({ ...r, deload: { ...r.deload!, workingLoadShare } }), 'parte')} />
          ) : (
            <Cuanto key="SETS" etiqueta="Series menos en cada ejercicio" entero valor={d.setsRemoved} de={1} a={10} alCambiar={(setsRemoved) => poner((r) => ({ ...r, deload: { ...r.deload!, setsRemoved } }), 'menos')} />
          )}
        </div>
      ) : null}
      {d && semanas !== null && d.week > semanas ? (
        <p className="be-mesaent-rotas" role="alert">
          {COPY_PROGRESIONES.fueraDeLaFase(d.week, semanas)}
        </p>
      ) : null}
    </>
  );
}

/** Un número con sus topes. Mientras lo escrito no vale, queda el de antes y se dice entre cuánto va. */
function Cuanto({ etiqueta, unidad = null, entero = false, valor, de, a, alCambiar }: { etiqueta: string; unidad?: 'kg' | 'lb' | null; entero?: boolean; valor: number; de: number; a: number; alCambiar: (v: number) => void }) {
  const [escrito, setEscrito] = useState(numero(valor));
  const leer = (t: string): number | null => {
    const n = leerNumero(t);
    return n !== null && n >= de && n <= a && (!entero || Number.isInteger(n)) ? n : null;
  };
  return (
    <Campo
      etiqueta={etiqueta}
      {...(unidad ? { unidad } : { soloCifras: true })}
      maximo={5}
      valor={escrito}
      error={leer(escrito) === null ? `Va de ${numero(de)} a ${numero(a)}. Mientras tanto queda ${numero(valor)}.` : null}
      alCambiar={(t) => {
        setEscrito(t);
        const v = leer(t);
        if (v !== null) alCambiar(v);
      }}
    />
  );
}

/** Lo que rige para un ejercicio, en su ventana. */
export function SuProgresion({ p, n }: { p: PrescripcionE; n: number }) {
  const { borrador, lugar, abrir } = useMesa();
  const { regla, origen } = laQueRige(borrador.estado, { lugar, ejercicio: n });
  if (cardioDe(p)) return null;
  return (
    <section className="be-mesaent-aprox" aria-label="Progresión">
      <div>
        <h3>Progresión</h3>
        <p>
          {cambiaAlgo(regla) ? progresionEnPalabras(regla, unidadDeLaFase([{ prescriptionId: null, nombre: '', sesion: '', prescripcion: p }])) : 'Igual todas las semanas'}
          {origen === 'FASE' ? ' (la de la fase)' : ''}
        </p>
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => abrir({ que: 'progresion', fase: lugar.fase, ejercicio: n })}>
          {cambiaAlgo(regla) ? 'Cambiarla' : 'Ponerle una'}
        </button>
      </div>
    </section>
  );
}
