'use client';

/**
 * Un dato, visto por todo el equipo. Lo que recibe cada uno sale de `queVe`, la función del dominio: esta pantalla no decide nada, y lo
 * que alguien no puede ver tampoco se le nombra. La dirección tiene otra puerta, que solo cuenta.
 */
import { queVe, tableroDeDireccion, type DatoDelEquipo } from '@be/domain/dist/clinica';
import { useState } from 'react';
import { useMedida } from '../piezas/usar-medida';
import { Segmento } from '../piezas/segmento';
import { DATOS, HOY, TABLERO } from './caso';
import { losDelEquipo, NIVEL, type UnoDelEquipo } from './quienes';
import { cuando } from './lectura';

const EQUIPO_ENTERO = losDelEquipo();
const MES = new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

export function Equipo() {
  const [cualDato, setDato] = useState(DATOS[0].id);
  const [cual, setCual] = useState('entrenador');
  const dato = DATOS.find((d) => d.id === cualDato) ?? DATOS[0];
  const uno = EQUIPO_ENTERO.find((u) => u.id === cual) ?? EQUIPO_ENTERO[0];
  const todos = EQUIPO_ENTERO.map((u) => ({ uno: u, ve: queVe(u.quien, dato, HOY) }));
  return (
    <div className="be-clinica__dos">
      <div className="be-clinica__elige">
        <Segmento etiqueta="Qué dato" valor={dato.id} opciones={DATOS.map((d) => ({ valor: d.id, texto: NOMBRE_CORTO[d.id] ?? d.titulo, dicho: d.titulo }))} alElegir={setDato} />
      </div>
      <div className="be-clinica__queda">
        <Rueda todos={todos.map((t) => ({ uno: t.uno, nivel: t.ve.nivel }))} elegido={uno.id} alElegir={setCual} titulo={dato.titulo} />
      </div>
      <div className="be-clinica__lee">
        <section aria-labelledby="clinica-equipo" aria-live="polite">
          <h2 id="clinica-equipo">{dato.titulo}</h2>
          <p className="be-nota">Se carga una vez. Cada uno recibe lo suyo, y lo que no le toca no le aparece.</p>
          <LoQueRecibe uno={uno} dato={dato} />
          <h3>Por qué</h3>
          <p>{uno.porQue}</p>
        </section>
      </div>
    </div>
  );
}
/** Lo que le llega a uno de ese dato, y nada más. */
export function LoQueRecibe({ uno, dato }: { uno: UnoDelEquipo; dato: DatoDelEquipo }) {
  const ve = queVe(uno.quien, dato, HOY);
  return (
    <div className="be-clinica__recibe" data-nivel={ve.nivel}>
      <h3>
        {uno.nombre}
        <small>{uno.quien.rol === 'direccion' ? 'Ve cuántos, nunca quién' : NIVEL[ve.nivel]}</small>
      </h3>
      {ve.nivel === 'todo' || ve.nivel === 'su-parte' ? (
        <p>
          <strong>{ve.titulo}.</strong> {ve.detalle}
        </p>
      ) : ve.nivel === 'indicaciones' ? (
        <>
          <Frases titulo="Puede" frases={ve.puede} />
          <Frases titulo="Todavía no" frases={ve.todaviaNo} />
          <Frases titulo="Cuándo avisar" frases={ve.avisar} />
          <p className="be-nota">
            Lo firmó {ve.firma}. Vale hasta el {cuando(ve.hasta)}.
          </p>
        </>
      ) : uno.quien.rol === 'direccion' ? (
        <Tablero />
      ) : (
        <p>No le aparece nada, y no se entera de que existe.</p>
      )}
    </div>
  );
}
const NOMBRE_CORTO: Readonly<Record<string, string>> = { hombro: 'La operación', creatinina: 'Un análisis', ibuprofeno: 'Un remedio', alergia: 'Una alergia', animo: 'Su ánimo' };

const Frases = ({ titulo, frases }: { titulo: string; frases: readonly string[] }) =>
  frases.length ? (
    <div>
      <h4>{titulo}</h4>
      <ul>
        {frases.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
    </div>
  ) : null;

function Tablero() {
  const t = tableroDeDireccion({ mes: TABLERO.mes, hoy: HOY, grupos: TABLERO.grupos, distintas: TABLERO.distintas });
  if (!t) return <p>Todavía no hay un mes cerrado para contar.</p>;
  return (
    <>
      <p>
        {TABLERO.que}, en {MES.format(new Date(`${TABLERO.mes}-15T12:00:00Z`))}. No depende de este dato: la dirección no llega a ninguna persona.
      </p>
      <table className="be-clinica__tablero">
        <thead>
          <tr>
            <th scope="col">Área</th>
            <th scope="col">Cuántas</th>
            <th scope="col">De</th>
          </tr>
        </thead>
        <tbody>
          {t.filas.map((f) => (
            <tr key={f.nombre}>
              <th scope="row">{f.nombre}</th>
              <td>{f.casos ?? 'No se muestra'}</td>
              <td>{f.personas ?? 'No se muestra'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="be-nota">Los números van de cinco en cinco, para que restando dos meses cueste saber lo de quien entró. {t.total ? `En total, unas ${t.total.casos} de ${t.total.personas} personas, cada una contada una vez.` : '«No se muestra» puede ser que no haya ninguna, que sean pocas, casi todas o todas: cualquiera de las cuatro diría algo de alguien. Con un área así tampoco va el total, porque se sacaría restando.'}</p>
    </>
  );
}

/** El aro con cada uno alrededor. En una pantalla angosta, los mismos botones van en renglones y el aro no se dibuja. */
function Rueda({ todos, elegido, alElegir, titulo }: { todos: readonly { readonly uno: UnoDelEquipo; readonly nivel: keyof typeof NIVEL }[]; elegido: string; alElegir: (id: string) => void; titulo: string }) {
  const [ref, { ancho: w, alto: h, rem }] = useMedida<HTMLDivElement>(true);
  const enRueda = w >= rem * 27;
  const r = Math.min(w * 0.17, h * 0.22);
  const lugar = (i: number) => {
    // Nadie queda justo arriba ni justo abajo: cada nombre va para su lado y no pisa a otro.
    const a = ((i + 0.5) / todos.length) * 2 * Math.PI;
    const [s, c] = [Math.sin(a), -Math.cos(a)];
    return { s, c, x: w / 2 + s * Math.min(w / 2 - rem * 8.25, h * 0.48), y: h / 2 + c * (h * 0.43) };
  };
  return (
    <div ref={ref} className="be-clinica__lamina be-clinica__rueda" data-enrueda={enRueda ? '' : undefined} role="group" aria-label="El equipo">
      {enRueda ? (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          <circle className="be-clinica__trazo" cx={w / 2} cy={h / 2} r={r} />
          <path
            className="be-clinica__trazo"
            d={Array.from({ length: 60 }, (_, i) => {
              const a = (i / 60) * 2 * Math.PI;
              const d = i % 5 ? 5 : 9;
              return `M${w / 2 + Math.sin(a) * r} ${h / 2 - Math.cos(a) * r}L${w / 2 + Math.sin(a) * (r - d)} ${h / 2 - Math.cos(a) * (r - d)}`;
            }).join('')}
          />
          {todos.map(({ uno, nivel }, i) => {
            if (nivel === 'nada') return null;
            const { x, y } = lugar(i);
            const largo = Math.hypot(x - w / 2, y - h / 2);
            const [x1, y1] = [w / 2 + ((x - w / 2) / largo) * r, h / 2 + ((y - h / 2) / largo) * r];
            return (
              <g key={uno.id} data-elegido={uno.id === elegido ? '' : undefined}>
                <line className="be-clinica__rayo" x1={x1} y1={y1} x2={x} y2={y} />
                {uno.id === elegido ? <line className="be-clinica__fluye" x1={x1} y1={y1} x2={x} y2={y} style={{ strokeDasharray: '0 14', ['--paso' as string]: '-14px' }} /> : null}
              </g>
            );
          })}
        </svg>
      ) : null}
      {enRueda ? (
        <p className="be-clinica__centro" style={{ width: r * 1.5 }} aria-hidden="true">
          {titulo}
        </p>
      ) : null}
      {todos.map(({ uno, nivel }, i) => {
        const { s, x, y } = lugar(i);
        return (
          <button
            key={uno.id}
            type="button"
            className="be-clinica__quien"
            data-nivel={nivel}
            data-lado={s > 0 ? 'derecha' : 'izquierda'}
            aria-pressed={uno.id === elegido}
            style={enRueda ? { left: x, top: y } : undefined}
            onClick={() => alElegir(uno.id)}
          >
            <i aria-hidden="true" />
            <span>
              {uno.nombre}
              <span className="visualmente-oculto">. {uno.quien.rol === 'direccion' ? 'Ve cuántos, nunca quién' : NIVEL[nivel]}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
