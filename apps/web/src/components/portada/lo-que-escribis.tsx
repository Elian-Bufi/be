'use client';

/**
 * Lo que el profesional escribe en un renglón y, al lado, cómo le llega a la persona. Lee el renglón con la misma cuenta del
 * editor de planes (`leerPrescripcion`): lo que acá se entiende es lo que se entiende allá, y lo que no, se dice igual.
 */
import { COPY_PRESCRIPCION_RAPIDA, leerPrescripcion, vistaPreviaDePrescripcion, type PrescripcionLeida } from '@be/domain';
import { useId, useState } from 'react';
import { nn } from './cuentas';

const EJEMPLOS = [
  { texto: '4×8-12 RIR 2 · 60 kg · 90 s', ejercicio: 'Sentadilla trasera con barra', foto: 'e-sentadilla-trasera-con-barra.webp' },
  { texto: '5×5 @RIR1 · 72,5 kg · 3 min', ejercicio: 'Peso muerto rumano con barra', foto: 'e-peso-muerto-rumano-con-barra.webp' },
  { texto: '3×40 s · 1:00', ejercicio: 'Plancha sobre antebrazos', foto: 'e-plancha-sobre-antebrazos.webp' },
] as const;
const INICIAL = { ejemplo: 0, texto: EJEMPLOS[0].texto as string };
/** Lo que dura escrito en un renglón no pasa de esto. */
const LARGO = 48;

const reloj = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function repeticiones(p: PrescripcionLeida): readonly [string, string] {
  const r = p.repeticiones;
  if ('seconds' in r) return [r.seconds < 60 ? `${r.seconds} s` : reloj(r.seconds), 'por serie'];
  return ['value' in r ? `${r.value}` : `${r.min} a ${r.max}`, 'reps'];
}

export function LoQueEscribis() {
  const id = useId();
  const [{ ejemplo, texto }, setEstado] = useState(INICIAL);
  const lectura = leerPrescripcion(texto);
  // Mientras se escribe algo que todavía no se entiende, el teléfono queda con lo último que sí.
  const [ultima, setUltima] = useState(() => (lectura.ok ? lectura.leida : null));
  if (lectura.ok && JSON.stringify(lectura.leida) !== JSON.stringify(ultima)) setUltima(lectura.leida);
  const p = lectura.ok ? lectura.leida : ultima;
  const e = EJEMPLOS[ejemplo] ?? EJEMPLOS[0];
  const [reps, unidad] = p ? repeticiones(p) : ['', ''];
  return (
    <div className="po-escribe">
      <div className="po-escribe__texto">
        <h3>
          Lo escribís en un renglón, <em>y así le llega</em>
        </h3>
        <p className="po-bajada">Series, repeticiones, RIR, carga y descanso, como los anotás vos. Cambialo y mirá el teléfono.</p>
        <label className="po-escribe__campo" data-falta={lectura.ok ? undefined : ''}>
          <span>{e.ejercicio}</span>
          <input
            value={texto}
            maxLength={LARGO}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            aria-describedby={`${id}-se-lee`}
            aria-invalid={!lectura.ok}
            onChange={(x) => setEstado({ ejemplo, texto: x.target.value })}
          />
        </label>
        <p id={`${id}-se-lee`} className="po-escribe__dice" aria-live="polite">
          {lectura.ok ? COPY_PRESCRIPCION_RAPIDA.seLee(vistaPreviaDePrescripcion(lectura.leida)) : lectura.noSeEntiende.replace(' No se aplicó nada.', '')}
        </p>
        <div className="po-escribe__ejemplos" role="group" aria-label="Probá con otro">
          {EJEMPLOS.map((x, i) => (
            <button key={x.texto} type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-pressed={i === ejemplo && texto === x.texto} onClick={() => setEstado({ ejemplo: i, texto: x.texto })}>
              {x.texto}
            </button>
          ))}
        </div>
      </div>
      <div className="po-llega" data-tema="azul-noche" data-esperando={lectura.ok ? undefined : ''}>
        <div className="po-llega__foto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/portada/${e.foto}`} width={560} height={560} alt="" loading="lazy" decoding="async" />
        </div>
        <p className="po-llega__nombre">{e.ejercicio}</p>
        {p ? (
          <>
            <div className="po-llega__pide">
              <p>
                <b>Serie 1 de {p.series}</b>
                <span>Tu entrenador te pide</span>
              </p>
              <dl>
                {p.carga ? (
                  <div>
                    <dd>
                      {nn(p.carga.value, 2)} <small>{p.carga.unit}</small>
                    </dd>
                    <dt>Carga</dt>
                  </div>
                ) : null}
                <div>
                  <dd>{reps}</dd>
                  <dt>{unidad === 'reps' ? 'Reps' : 'Por serie'}</dt>
                </div>
                {p.rir === null ? null : (
                  <div>
                    <dd>{nn(p.rir)}</dd>
                    <dt>RIR</dt>
                  </div>
                )}
                {p.descanso === null ? null : (
                  <div>
                    <dd>{reloj(p.descanso)}</dd>
                    <dt>Descanso</dt>
                  </div>
                )}
              </dl>
            </div>
            <p className="po-llega__series" aria-hidden="true">
              {Array.from({ length: p.series }, (_, i) => (
                <i key={i} data-ahora={i === 0 ? '' : undefined} />
              ))}
            </p>
          </>
        ) : null}
      </div>
    </div>
  );
}
