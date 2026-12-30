'use client';

/** Antropometría en la portada: de qué está hecho el peso en cada toma, en qué parte cambió y cómo es el cuerpo
 * de ese día. Los cuerpos salen de «Su cuerpo en 3D», armados con esas mismas medidas (`cuerpo-por-toma.json`). */
import { useState, type KeyboardEvent } from 'react';
import { Segmento } from '../../app/nuevo/piezas/segmento';
import CUERPOS from './cuerpo-por-toma.json';
import { fecha, fechaConAnio, nn, queCambio, redondo, respuestaDe, type Toma } from './cuentas';
import { CAROLINA } from './muestra';

const TOMAS = CAROLINA.tomas;
const [PRIMERA, ULTIMA] = [TOMAS[0]?.d ?? 0, TOMAS.at(-1)?.d ?? 1];
/** El ancho de cada columna y el alto del campo que ocupa el peso más alto, en porcentaje. */
const ANCHO = 4;
const TOPE = Math.max(...TOMAS.map((t) => t.peso)) * 1.13;
const lugar = (d: number): number => ANCHO / 2 + ((d - PRIMERA) / (ULTIMA - PRIMERA)) * (100 - ANCHO);
const alto = (kg: number): number => (kg / TOPE) * 100;

type Parte = 'grasa' | 'musculo' | 'resto' | 'junto';
const partesDe = (t: Toma): readonly (readonly [Parte, number])[] =>
  t.musculo === null || t.resto === null
    ? [
        ['junto', t.peso - t.grasa],
        ['grasa', t.grasa],
      ]
    : [
        ['resto', t.resto],
        ['musculo', t.musculo],
        ['grasa', t.grasa],
      ];

/** Cada medida, y a qué altura va su cartel, en porcentaje. Su anillo sale de cada cuerpo: el centro, la altura y el ancho. */
const MEDIDAS = [
  { clave: 'brazo', nombre: 'Brazo', cartel: 22 },
  { clave: 'cintura', nombre: 'Cintura', cartel: 35 },
  { clave: 'cadera', nombre: 'Cadera', cartel: 48 },
  { clave: 'muslo', nombre: 'Muslo', cartel: 61 },
  { clave: 'pantorrilla', nombre: 'Pantorrilla', cartel: 75.5 },
] as const;
const CARTEL_DEL_CONTORNO = 90;
/** La figura ocupa la derecha del cuadro; los carteles, la izquierda. En unidades de un cuadro de 100 de ancho. */
const [FIGURA_X, FIGURA_ANCHO] = [46, 54];
const FIGURA_ALTO = FIGURA_ANCHO * (CUERPOS.alto / CUERPOS.ancho);
const signo = (v: number): string => (v === 0 ? 'igual' : `${v > 0 ? '+' : '−'}${nn(Math.abs(v))}`);

export function DeQueEstaHecho() {
  const [elegida, setElegida] = useState(5);
  const [contra, setContra] = useState<'anterior' | 'primera'>('anterior');
  /** Los cuerpos se piden de a poco: el elegido, sus vecinos y el primero; los demás, cuando alguien se acerca a las tomas. */
  const [todos, setTodos] = useState(false);
  const otra = contra === 'anterior' ? elegida - 1 : 0;
  const [a, b] = [TOMAS[elegida], TOMAS[otra]];
  const [cuerpo, antes] = [CUERPOS.tomas[elegida], CUERPOS.tomas[otra]];
  if (!a || !b || !cuerpo || !antes) return null;
  const { peso } = queCambio(a, b);
  const elegir = (i: number) => setElegida(Math.min(TOMAS.length - 1, Math.max(1, i)));
  const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
    const paso = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (paso === undefined) return;
    e.preventDefault();
    const sigue = Math.min(TOMAS.length - 1, Math.max(1, elegida + paso));
    elegir(sigue);
    e.currentTarget.querySelectorAll<HTMLButtonElement>('button')[sigue]?.focus();
  };
  return (
    <>
      <div className="po-figura" role="group" aria-label="Las medidas de la toma, sobre la figura">
        {CUERPOS.tomas.map((t, i) =>
          todos || i === 0 || Math.abs(i - elegida) < 2 ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={t.foto} src={`/portada/${t.foto}`} width={447} height={1200} data-va={i === elegida ? '' : undefined} alt={i === elegida ? `El cuerpo de Carolina el ${fechaConAnio(CAROLINA, a.d)}, armado con sus medidas: de frente y con ropa deportiva.` : ''} loading="lazy" decoding="async" />
          ) : null,
        )}
        <svg viewBox={`0 0 100 ${FIGURA_ALTO.toFixed(2)}`} aria-hidden="true">
          <path className="po-figura__contorno" d={antes.contorno} transform={`translate(${FIGURA_X} 0) scale(${(FIGURA_ANCHO / CUERPOS.ancho).toFixed(5)})`} />
          <path className="po-figura__guia" d={`M36 ${((CARTEL_DEL_CONTORNO / 100) * FIGURA_ALTO).toFixed(1)}H${(FIGURA_X + (antes.borde / 100) * FIGURA_ANCHO).toFixed(1)}`} />
          {MEDIDAS.map((m) => {
            const [x = 0, alturaDelAnillo = 0, radio = 0] = cuerpo.anillos[m.clave];
            const [cx, cy, rx] = [FIGURA_X + (x / 100) * FIGURA_ANCHO, (alturaDelAnillo / 100) * FIGURA_ALTO, (radio / 100) * FIGURA_ANCHO];
            const y = (m.cartel / 100) * FIGURA_ALTO;
            return (
              <g key={m.clave}>
                <path className="po-figura__guia" d={`M36 ${y.toFixed(1)}H39L${(cx - rx - 3).toFixed(1)} ${cy.toFixed(1)}H${(cx - rx).toFixed(1)}`} />
                <ellipse className="po-figura__anillo" cx={cx.toFixed(1)} cy={cy.toFixed(1)} rx={rx.toFixed(1)} ry={Math.max(1.2, rx * 0.15).toFixed(1)} />
              </g>
            );
          })}
        </svg>
        <dl>
          {MEDIDAS.map((m) => (
            <div key={m.clave} style={{ top: `${m.cartel}%` }}>
              <dt>{m.nombre}</dt>
              <dd>
                <b>{nn(a.medidas[m.clave])} cm</b>
                <span>{signo(redondo(a.medidas[m.clave] - b.medidas[m.clave]))}</span>
              </dd>
            </div>
          ))}
          <div className="po-figura__de-cual" style={{ top: `${CARTEL_DEL_CONTORNO}%` }}>
            <dt>Contorno</dt>
            <dd>
              <b>{fechaConAnio(CAROLINA, b.d)}</b>
            </dd>
          </div>
        </dl>
        <p className="po-figura__nota">El cuerpo se arma con las medidas de cada toma. Es una aproximación.</p>
      </div>
      <div className="po-cinco__texto">
        <p className="po-area po-de-antropometria">Antropometría</p>
        <h2 id="titulo-antropometria" aria-live="polite">
          {peso === 0 ? (
            <>
              El peso no cambió. ¿Y <em>por dentro?</em>
            </>
          ) : (
            <>
              El peso {peso > 0 ? 'subió' : 'bajó'} {nn(Math.abs(peso))}&nbsp;kg. ¿En qué <em>parte?</em>
            </>
          )}
        </h2>
        <p className="po-respuesta" aria-live="polite">
          {respuestaDe(a, b)}
        </p>
        <div className="po-cinco__mando">
          <Segmento
            etiqueta="Contra qué toma se compara"
            valor={contra}
            opciones={[
              { valor: 'anterior', texto: 'Con la anterior' },
              { valor: 'primera', texto: 'Con la primera' },
            ]}
            alElegir={setContra}
          />
          <p className="po-clave">
            <span>
              <i data-parte="grasa" />
              Grasa
            </span>
            <span>
              <i data-parte="musculo" />
              Músculo
            </span>
            <span>
              <i data-parte="resto" />
              Resto
            </span>
          </p>
        </div>
        <div className="po-tomas" role="group" aria-label={`Las ${TOMAS.length} tomas de un año, partidas en grasa, músculo y resto`} onKeyDown={alTeclear} onPointerEnter={() => setTodos(true)} onFocus={() => setTodos(true)}>
          <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
            {/* Los puentes entre dos tomas: se ve cómo se mueve cada parte, y dónde no se pudo separar. */}
            {TOMAS.slice(1).map((t, i) => {
              const antes = TOMAS[i];
              if (!antes) return null;
              const [uno, dos] = [partesDe(antes), partesDe(t)];
              if (uno.length !== dos.length) return null;
              const [x1, x2] = [(lugar(antes.d) + ANCHO / 2) * 10, (lugar(t.d) - ANCHO / 2) * 10];
              let [pisoUno, pisoDos] = [0, 0];
              return uno.map(([parte, kg], j) => {
                const kgDos = dos[j]?.[1] ?? 0;
                const d = `M${x1} ${100 - alto(pisoUno)}L${x2} ${100 - alto(pisoDos)}V${100 - alto(pisoDos + kgDos)}L${x1} ${100 - alto(pisoUno + kg)}Z`;
                pisoUno += kg;
                pisoDos += kgDos;
                return <path key={`${t.d}-${parte}`} data-parte={parte} d={d} />;
              });
            })}
          </svg>
          {TOMAS.map((t, i) => (
            <button
              key={t.d}
              type="button"
              aria-pressed={i === elegida}
              tabIndex={i === elegida ? 0 : -1}
              data-otra={i === otra ? '' : undefined}
              aria-label={`Toma del ${fechaConAnio(CAROLINA, t.d)}, ${nn(t.peso)} kg`}
              style={{ left: `${lugar(t.d)}%`, width: `${ANCHO}%` }}
              onClick={() => elegir(i)}
            >
              <span className="po-tomas__peso">{nn(t.peso)}</span>
              <span className="po-tomas__columna" style={{ height: `${alto(t.peso)}%` }}>
                {[...partesDe(t)].reverse().map(([parte, kg]) => (
                  <i key={parte} data-parte={parte} style={{ flexGrow: kg }} />
                ))}
              </span>
              {/* Con el año solo si no choca con la fecha de al lado. */}
              <span className="po-tomas__fecha">{(i === otra && elegida - otra > 2 ? fechaConAnio : fecha)(CAROLINA, t.d)}</span>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
