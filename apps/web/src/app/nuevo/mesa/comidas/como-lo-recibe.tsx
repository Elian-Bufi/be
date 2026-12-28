'use client';

/** El plan que se arma, como lo va a leer la persona: cada comida en su teléfono, con una opción por vez y todo lo que lleva. */
import { useMemo, useState } from 'react';
import { Icono } from '../../../../components/icono';
import { Desplegable } from '../../piezas/desplegable';
import type { FotoDelPlato } from '../../piezas/foto';
import { Listo, Ventana } from '../../piezas/ventana';
import { DibujoDelPlato } from '../../plantillas/comidas/instrumentos';
import { enEnteros, MACROS } from '../../plantillas/comidas/lectura';
import { ConSuTelefono, SuTelefono } from '../telefono';
import type { LoCitado } from './borrador';
import { nombreDelDia, type Dia, type Estructura, type Opcion } from './estructura';
import type { DiaDeLaMesa, OpcionDeLaMesa } from './lectura';
import { loQueLee } from './lo-que-lee';

export function VentanaDeComoLoRecibe({
  estructura,
  desde,
  leer,
  itemsDe,
  nombres,
  fotoDe,
  alCerrar,
}: {
  estructura: Estructura;
  /** El día que se estaba mirando. */
  desde: number;
  leer: (d: Dia, n: number) => DiaDeLaMesa;
  itemsDe: (o: Opcion) => Opcion['items'] | null;
  nombres: LoCitado['nombres'];
  fotoDe: (o: OpcionDeLaMesa) => FotoDelPlato | null;
  alCerrar: () => void;
}) {
  const [i, setI] = useState(desde);
  const [j, setJ] = useState(0);
  const [k, setK] = useState(0);
  const d = estructura[i];
  const dia = useMemo(() => (d ? leer(d, i) : null), [d, i, leer]);
  const comida = dia?.comidas[j] ?? null;
  const cuantas = comida?.opciones.length ?? 0;
  const mirarComida = (n: number) => {
    setJ(n);
    setK(0);
  };
  return (
    <Ventana titulo="Cómo lo recibe" bajada="Cada comida en su teléfono. Las notas de cada alimento también las lee." ancho="grande" alCerrar={alCerrar} pie={<Listo />}>
      <ConSuTelefono
        telefono={
          <SuTelefono
            dice={comida ? `${comida.nombre}, como la ve en su teléfono` : 'Su teléfono'}
            arriba={estructura.length > 1 && dia ? dia.nombre : 'Hoy'}
            titulo={comida?.nombre ?? 'Sin comidas todavía'}
            bajada={!comida ? null : cuantas === 0 ? 'Todavía no tiene platos: no va a tener qué elegir.' : cuantas === 1 ? null : `Elige una de ${cuantas}`}
          >
            {comida && d && cuantas > 0 ? <ElPlato o={d.meals[j]!.options[k]!} leida={comida.opciones[k]!} k={k} cuantas={cuantas} alPasar={setK} itemsDe={itemsDe} nombres={nombres} fotoDe={fotoDe} /> : null}
          </SuTelefono>
        }
      >
        {estructura.length > 1 ? (
          <Desplegable
            etiqueta="Qué día"
            valor={String(i)}
            opciones={estructura.map((x, n) => ({ valor: String(n), texto: nombreDelDia(x, n) }))}
            alElegir={(v) => {
              setI(Number(v));
              mirarComida(0);
            }}
          />
        ) : null}
        {dia ? (
          <ul className="be-mesacom-recibe" aria-label="Qué comida">
            {dia.comidas.map((c, n) => (
              <li key={c.clave}>
                <button type="button" aria-pressed={n === j} onClick={() => mirarComida(n)}>
                  <strong>{c.nombre}</strong>
                  <small>{c.opciones.length === 0 ? 'Sin platos' : c.opciones.length === 1 ? '1 opción' : `${c.opciones.length} opciones`}</small>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </ConSuTelefono>
    </Ventana>
  );
}

function ElPlato({
  o,
  leida,
  k,
  cuantas,
  alPasar,
  itemsDe,
  nombres,
  fotoDe,
}: {
  o: Opcion;
  leida: OpcionDeLaMesa;
  k: number;
  cuantas: number;
  alPasar: (k: number) => void;
  itemsDe: (o: Opcion) => Opcion['items'] | null;
  nombres: LoCitado['nombres'];
  fotoDe: (o: OpcionDeLaMesa) => FotoDelPlato | null;
}) {
  const items = itemsDe(o);
  const kcal = enEnteros(leida.total.energyKcal.exacto);
  const sinCantidad = items?.filter((it) => loQueLee(it).cuanto === null).length ?? 0;
  return (
    <div className="be-mesacom-recibe__plato">
      <div>
        {cuantas > 1 ? (
          <button type="button" className="be-redondo" aria-label="La opción anterior" onClick={() => alPasar((k + cuantas - 1) % cuantas)}>
            <Icono nombre="izquierda" tamano={18} />
          </button>
        ) : null}
        <DibujoDelPlato opcion={leida} foto={fotoDe(leida)} grande />
        {cuantas > 1 ? (
          <button type="button" className="be-redondo" aria-label="La opción siguiente" onClick={() => alPasar((k + 1) % cuantas)}>
            <Icono nombre="derecha" tamano={18} />
          </button>
        ) : null}
      </div>
      <p role="status">
        <strong>{leida.nombre}</strong>
        {cuantas > 1 ? <span className="visualmente-oculto">{`, opción ${k + 1} de ${cuantas}`}</span> : null}
      </p>
      {kcal !== null ? (
        <p>
          <span>
            <strong>{kcal}</strong> kcal
          </span>
          {MACROS.map((m) => (
            <span key={m.clave} data-tono={m.clave}>
              {enEnteros(leida.total[m.nutriente].exacto) ?? '—'} <span aria-hidden="true">{m.letra}</span>
              <span className="visualmente-oculto">gramos de {m.nombre.toLowerCase()}</span>
            </span>
          ))}
        </p>
      ) : null}
      {items === null ? (
        <p className="be-nota">Sus alimentos aparecen cuando se guarde la receta.</p>
      ) : items.length === 0 ? (
        <p className="be-nota">Todavía no lleva alimentos.</p>
      ) : (
        <ul>
          {items.map((it, n) => {
            const { cuanto, detalle } = loQueLee(it);
            return (
              <li key={`${n}|${it.catalogItemId}`}>
                <span>
                  {nombres[it.catalogItemId] ?? 'Alimento'}
                  {detalle ? <small>{detalle}</small> : null}
                </span>
                {cuanto !== null ? <span>{cuanto}</span> : null}
              </li>
            );
          })}
        </ul>
      )}
      {sinCantidad > 0 ? <p className="be-nota">{sinCantidad === 1 ? 'Uno no tiene cantidad: le llega solo el nombre.' : `${sinCantidad} no tienen cantidad: le llega solo el nombre.`}</p> : null}
    </div>
  );
}
