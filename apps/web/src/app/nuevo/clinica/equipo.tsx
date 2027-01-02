'use client';

/**
 * Un dato, visto por todo el equipo. Lo que recibe cada uno sale de `queVe`, la función del dominio: esta pantalla no decide nada, y lo
 * que alguien no puede ver tampoco se le nombra. La dirección tiene otra puerta, que solo cuenta.
 */
import { queVe, tableroDeDireccion, type DatoDelEquipo } from '@be/domain/dist/clinica';
import { useMemo, useState } from 'react';
import { Segmento } from '../piezas/segmento';
import { DATOS, HOY, TABLERO } from './caso';
import { cuando } from './lectura';
import { aQuienNo, losDelEquipo, NIVEL, porQueNoLeLlega, type UnoDelEquipo } from './quienes';
import { Reparte } from './reparte';

const EQUIPO_ENTERO = losDelEquipo();
const MES = new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

export function Equipo() {
  const [cualDato, setDato] = useState(DATOS[0].id);
  const [cual, setCual] = useState('entrenador');
  const dato = DATOS.find((d) => d.id === cualDato) ?? DATOS[0];
  const uno = EQUIPO_ENTERO.find((u) => u.id === cual) ?? EQUIPO_ENTERO[0];
  const todos = useMemo(() => EQUIPO_ENTERO.map((u) => ({ uno: u, ve: queVe(u.quien, dato, HOY) })), [dato]);
  const sinEso = aQuienNo(todos, dato);
  return (
    <div className="be-clinica__dos be-clinica__dos--parejo">
      <div className="be-clinica__elige">
        <Segmento etiqueta="Qué dato" valor={dato.id} opciones={DATOS.map((d) => ({ valor: d.id, texto: NOMBRE_CORTO[d.id] ?? d.titulo, dicho: d.titulo }))} alElegir={setDato} />
      </div>
      <div className="be-clinica__queda">
        <Reparte dato={dato.id} todos={todos} elegido={uno.id} alElegir={setCual} />
      </div>
      <div className="be-clinica__lee">
        <section aria-labelledby="clinica-equipo" aria-live="polite">
          <h2 id="clinica-equipo">{dato.titulo}</h2>
          <p className="be-nota">Se carga una vez. Cada uno recibe lo suyo, y lo que no le toca no le aparece.</p>
          <LoQueRecibe uno={uno} dato={dato} />
          <h3>Por qué</h3>
          <PorQue uno={uno} dato={dato} />
        </section>
        {sinEso.length ? (
          <section aria-labelledby="clinica-no-le-llega">
            <h3 id="clinica-no-le-llega">A quién no le llega</h3>
            <ul className="be-reparte__no">
              {sinEso.map((s) => (
                <li key={s.quienes}>
                  <strong>{s.quienes}</strong>
                  {s.porQue}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}
/** Por qué recibe eso o, si no le llega, por qué no. */
export const PorQue = ({ uno, dato }: { uno: UnoDelEquipo; dato: DatoDelEquipo }) => <p>{queVe(uno.quien, dato, HOY).nivel === 'nada' ? porQueNoLeLlega(uno, dato) : uno.porQue}</p>;
/** Lo que le llega a uno de ese dato, y nada más. */
export function LoQueRecibe({ uno, dato }: { uno: UnoDelEquipo; dato: DatoDelEquipo }) {
  const ve = queVe(uno.quien, dato, HOY);
  return (
    <div className="be-clinica__recibe" data-nivel={ve.nivel}>
      <h3>
        {uno.nombre}
        <small>
          {uno.persona ? `${uno.persona}. ` : ''}
          {uno.quien.rol === 'direccion' ? 'Ve cuántos, nunca quién' : NIVEL[ve.nivel]}
        </small>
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
