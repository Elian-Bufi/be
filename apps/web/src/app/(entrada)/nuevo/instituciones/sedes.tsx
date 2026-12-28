'use client';

/** La misma sesión en cada sede: lo que falta se cambia por lo más parecido. */
import { Fragment, useState } from 'react';
import { pesos } from './cuentas';
import { fotoDe, SEDES, SESION, type ClaveDeSede } from './muestra';

const CAMBIAN = ['Se hace entera.', 'Un ejercicio cambia', 'Dos ejercicios cambian', 'Tres ejercicios cambian', 'Cuatro ejercicios cambian', 'Los cinco cambian'];

export function Sedes() {
  const [elegida, setElegida] = useState<ClaveDeSede>('olivos');
  const sede = SEDES.find((s) => s.id === elegida) ?? SEDES[0];
  const n = sede.cambia.filter(Boolean).length;
  return (
    <section className="be-inst__banda" data-tema="azul-noche" aria-labelledby="sedes-titulo">
      <div className="be-inst__cabeza">
        <h2 id="sedes-titulo">¿Más de una sede? <em>La sesión se acomoda.</em></h2>
        <p className="be-inst__bajada">Cada persona va a tener su sede y, si querés, va a poder entrenar en todas. Elegí a cuál va hoy: si ahí falta una máquina, BE va a proponer el ejercicio más parecido.</p>
      </div>
      <fieldset className="be-inst-sedes">
        <legend className="visualmente-oculto">A qué sede va hoy</legend>
        {SEDES.map((s) => (
          <label key={s.id} className="be-inst-sede">
            <input type="radio" name="sede" value={s.id} checked={s.id === elegida} onChange={() => setElegida(s.id)} />
            <span className="be-inst-sede__nombre">
              <b>{s.nombre}</b>
              {s.ejercicios} ejercicios
            </span>
            <span className="be-inst-sede__gente" aria-hidden="true">
              {Array.from({ length: s.personas }, (_, i) => (
                <Fragment key={i}>
                  {i === s.alcanza ? <u /> : null}
                  <i data-pago={i < s.pagaron ? (i < s.alcanza ? 'alcanza' : 'deja') : undefined} />
                </Fragment>
              ))}
            </span>
            <span className="be-inst-sede__cuenta">
              <b>{s.deja < 0 ? 'Le faltan' : 'Deja'} {pesos(Math.abs(s.deja))}</b>
              Pagaron {s.pagaron} de {s.personas}. Con {s.alcanza} se paga sola.
            </span>
          </label>
        ))}
      </fieldset>
      <p className="be-inst__nota">Sedes de muestra. Lo del mes, ya descontados los gastos de cada una. Cada punto es una persona; los vacíos todavía no pagaron. La raya marca con cuántas la sede se paga sola.</p>
      <div className="be-inst-sesion">
        <div aria-live="polite">
          <h3>Su sesión de hoy, en {sede.nombre}</h3>
          <p>{n ? `${CAMBIAN[n]}; las series y los descansos quedan.` : CAMBIAN[0]}</p>
        </div>
        <ul>
          {SESION.map((e, i) => {
            const otro = sede.cambia[i] ?? null;
            return (
              <li key={e.nombre}>
                <span className="be-inst-sesion__foto">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={fotoDe((otro ?? e).foto)} width={384} height={384} alt="" loading="lazy" decoding="async" />
                  {otro ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="be-inst-sesion__de" src={fotoDe(e.foto)} width={384} height={384} alt="" loading="lazy" decoding="async" />
                  ) : null}
                </span>
                <span>
                  <b>{(otro ?? e).nombre}</b>
                  {otro ? `en lugar de ${e.nombre.charAt(0).toLowerCase()}${e.nombre.slice(1)}` : null}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="be-inst__ademas">
        <b>También va a estar</b>
        <p>Las sedes lado a lado: qué deja cada una, cuándo se llena y qué ejercicios se hacen solo ahí.</p>
        <p>Quién entrena también en otra, y en cuál se le cuenta la cuota.</p>
        <p>Qué máquina o qué turno conviene mover de una a otra, con la cuenta hecha.</p>
      </div>
    </section>
  );
}
