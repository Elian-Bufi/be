'use client';

/**
 * Lo que la persona contestó en su chequeo semanal, arriba de la mesa donde se arma su próximo plan. La misma franja en las dos mesas. Se
 * lee: el chequeo se enciende y se cambia en su ficha. Si no lo tiene, o todavía no contestó, no ocupa lugar.
 */
import { fechaCivil } from '@be/domain';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useElChequeo } from '../datos/contexto';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { elDiaCivil } from '../personas/lectura';
import { Falla } from '../piezas/falla';
import { comoViene, queSeCuenta } from './su-semana';
import './como-viene.css';

const ZONA = 'America/Argentina/Buenos_Aires';

/** Lo que escribió, en un renglón; si no entra, se lee entero tocando. */
function LoQueEscribio({ mensaje }: { mensaje: string }) {
  const renglon = useRef<HTMLSpanElement>(null);
  const [entero, setEntero] = useState(false);
  const [noEntra, setNoEntra] = useState(false);
  useEffect(() => {
    const e = renglon.current;
    if (!e || entero) return undefined;
    const mira = new ResizeObserver(() => setNoEntra(e.scrollHeight > e.clientHeight + 1));
    mira.observe(e);
    return () => mira.disconnect();
  }, [entero]);
  return (
    <blockquote data-entero={entero ? '' : undefined}>
      <span ref={renglon}>{mensaje}</span>
      {noEntra && !entero ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => setEntero(true)}>
          Leerlo entero
        </button>
      ) : null}
    </blockquote>
  );
}

export function ComoVino({ token, sesionPerdida, personaId, hoy, desde }: { token: string; sesionPerdida: SesionPerdida; personaId: string; hoy: string; /** Cuándo se activó el plan que hoy usa. */ desde: string | null }) {
  const { lectura, releer } = useElChequeo({ token, id: personaId, sesionPerdida });
  const semana = useMemo(() => (lectura.tipo === 'lista' ? comoViene(lectura.valor, desde ? fechaCivil(desde, ZONA) : null) : null), [lectura, desde]);
  if (lectura.tipo === 'falla') return lectura.motivo === 'NO_ESTA' ? null : <Falla texto={textoDelPorQue(lectura.motivo, 'su chequeo semanal')} reintentar={() => releer()} />;
  if (!semana) return null;
  const dia = (d: string) => elDiaCivil(d, hoy);
  const cuentan = queSeCuenta(semana);
  return (
    <section className="be-comoviene" aria-label="Lo que contó de su semana">
      <h2>
        Su semana{' '}
        <small>
          del {dia(semana.dias.desde)} al {dia(semana.dias.hasta)}
        </small>
      </h2>
      <dl>
        {semana.respuestas.map((r) => (
          <div key={r.clave} data-resalta={r.resalta ? '' : undefined}>
            <dt>{r.pregunta}</dt>
            <dd>
              {r.respuesta}
              {r.veces ? (
                <small>
                  {r.veces} de {semana.semanas}
                  <span className="visualmente-oculto"> semanas</span>
                </small>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
      {cuentan ? <p>{cuentan}</p> : null}
      {semana.mensaje ? <LoQueEscribio key={semana.dias.hasta} mensaje={semana.mensaje} /> : null}
    </section>
  );
}
