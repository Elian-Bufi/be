'use client';

/**
 * La mesa de Clínica médica.
 * Lo que se pregunta al abrir: entre tantas áreas, ¿qué quedó suelto, en qué no coinciden, y a quién le toca?
 * Lo contestan los hilos: un carril por área, un punto por papel, y un hilo que une los papeles de cada cosa abierta y termina, hoy, en
 * el carril de quien la tiene que seguir. Vacío si nadie avisó; lleno cuando se le dejó a alguien. Avisar no la cierra: la cierra mirarla.
 * - Qué quedó abierto sale de `loAbierto`, la misma lista de la historia: acá no se agrega ni se saca nada.
 * - Los papeles van en orden y no a escala: en el medio pasaron años.
 */
import { cambioDePeso, conComa, crucesDeRemedios, DICHO_DEL_NIVEL, serieDe, vigentes, type Hecho } from '@be/domain/dist/clinica';
import { useMemo, useState } from 'react';
import { Icono } from '../../../../components/icono';
import { useMedida } from '../../piezas/usar-medida';
import { Ventana } from '../../piezas/ventana';
import { EQUIPO, TOMA, VIENE } from '../caso';
import { Papel } from '../historia';
import { cuando, escrito, filtradoDe, fuentesDe, loAbierto, NOMBRE_DEL_AREA, type LoAbierto } from '../lectura';
import { conSigno, fuentesDeAreas, lasCosas, loQueVePorSistema } from './lectura-areas';
import { avisar, historiaDeHoy, mirarUnResultado, retirarElAviso, useLoDeHoy, type LoDeHoy, type ValorQueSeMiraHoy } from './memoria';
import { Bloque, Dejar, LoQueLeDejaronHoy, Mesa } from './mesa';
import { profesional } from './sistemas';

const YO = profesional('clinica');
/** De arriba abajo: primero lo que trajo ella, después las consultas. */
const CARRILES = ['persona', 'guardia', 'clinica', 'reumatologia', 'endocrinologia', 'cardiologia', 'traumatologia', 'kinesiologia', 'cirugia'] as const;
type Carril = (typeof CARRILES)[number];
const nombreDelCarril = (c: Carril): string => (c === 'kinesiologia' ? 'Kinesiología' : NOMBRE_DEL_AREA[c]);
const carrilDe = (h: Hecho): Carril => (h.clase === 'kinesiologia' ? 'kinesiologia' : (h.autor.area as Carril));
/** En estos dos papeles se dice una cosa distinta de lo mismo. */
export const NO_COINCIDEN: readonly string[] = ['alergia', 'levotiroxina'];
const SE_MIRA: Readonly<Record<string, ValorQueSeMiraHoy>> = { creatinina: 'creatinina', hemoglobina: 'hemoglobina' };
/** Lo que es de Clínica y conviene que lo sepa otra área, con lo que se le dice. Lo demás se le deja a quien le toca, como está en la historia. */
const SE_LE_DICE_A: Readonly<Record<string, { readonly para: string; readonly dice: string }>> = {
  alergia: { para: 'anestesia', dice: 'Puede tener alergia a la dipirona: Reumatología anotó una erupción en 2018 y la hoja de la guardia dice «niega alergias». Falta confirmarla.' },
  peso: { para: 'endocrinologia', dice: 'Pesaba 68,4 kg en agosto de 2023 y 62,1 en diciembre de 2026. Cada consulta anotó solo el suyo, y ninguna dice si lo buscó.' },
};
export const avisoDe = (a: LoAbierto) => ({ id: `clinica-${a.id}`, de: 'clinica', para: SE_LE_DICE_A[a.id]?.para ?? a.toca, dice: SE_LE_DICE_A[a.id]?.dice ?? `${a.titulo}. ${a.dice}` });
/** Avisar no cierra nada: la cosa sigue abierta, y de quien era. */
const estaAvisado = (a: LoAbierto, hoy: LoDeHoy): boolean => hoy.avisos.some((x) => x.id === avisoDe(a).id);
/** Qué preguntarle a Nora: con la respuesta, se cierra. Ninguna supone qué contestaría. */
const PREGUNTAS: readonly (readonly [string, string])[] = [
  ['alergia', '¿Qué te pasó cuando tomaste dipirona, y cuándo fue?'],
  ['levotiroxina', '¿Cuántos microgramos dice la caja de levotiroxina que usás ahora?'],
  ['ibuprofeno', 'En la última semana, ¿cuántos días tomaste ibuprofeno?'],
  ['peso', '¿Quisiste bajar de peso?'],
  ['papel-del-94', '¿En qué lugar te operaron en 1994?'],
];

export function ClinicaMedica({ alVolver }: { alVolver: () => void }) {
  const hoy = useLoDeHoy();
  const historia = useMemo(() => historiaDeHoy(hoy.mirados), [hoy.mirados]);
  const abiertas = useMemo(() => loAbierto(historia), [historia]);
  const [cual, setCual] = useState<string | null>('creatinina');
  const [papel, setPapel] = useState<Hecho | null>(null);
  const elegida = cual === null ? null : (abiertas.find((a) => a.id === cual) ?? null);
  const avisadas = abiertas.filter((a) => estaAvisado(a, hoy)).length;
  const mirados = hoy.mirados.filter((m) => m.area === 'clinica');
  const animo = loQueVePorSistema(YO.quien, lasCosas(historia, hoy)).nervios;
  return (
    <>
      <Mesa
        quien={YO}
        alVolver={alVolver}
        dice={abiertas.length ? `${abiertas.length === 1 ? 'Una cosa sigue abierta' : `${abiertas.length} cosas siguen abiertas`} entre ${new Set(abiertas.flatMap((a) => a.de.map((id) => historia.find((h) => h.id === id)!)).map(carrilDe).filter((x) => x !== 'persona')).size} áreas.${avisadas ? ` De ${avisadas} ya avisaste.` : ''}` : 'No queda nada abierto.'}
        dibujo={<Hilos historia={historia} abiertas={abiertas} elegida={elegida} hoy={hoy} />}
        costado={
          <section className="be-mesa__bloque">
            <h3>Qué es y a quién le toca</h3>
            <ol className="be-hilos__lista">
              {abiertas.map((a) => (
                <UnHilo key={a.id} a={a} abierto={a === elegida} avisado={estaAvisado(a, hoy)} historia={historia} alTocar={() => setCual(a === elegida ? null : a.id)} alAbrir={setPapel} />
              ))}
            </ol>
            {mirados.map((m) => (
              <p key={m.valor} className="be-hilos__mirado">
                <span>Miraste {m.valor === 'creatinina' ? 'la creatinina' : 'la hemoglobina'} hoy. Ya figura en la historia.</span>
                <button type="button" className="be-boton be-boton--quieto be-boton--compacto" onClick={() => mirarUnResultado(m.valor, false, 'clinica')}>
                  Deshacer
                </button>
              </p>
            ))}
          </section>
        }
      >
        <Bloque titulo="Para hoy">
          <ul className="be-mesa__lista">
            <LoQueLeDejaronHoy para="clinica" />
            {animo.map((c) => (
              <li key={c.id}>
                <strong>{c.titulo}.</strong> {c.detalle}
              </li>
            ))}
            <li>
              <strong>Se opera el {cuando(VIENE[1].fecha)}.</strong> Antes la ve Anestesia, el {cuando(VIENE[0].fecha)}.
            </li>
          </ul>
        </Bloque>
        <Bloque titulo="Para preguntarle a Nora">
          <ul className="be-mesa__alarmas be-hilos__preguntas">
            {PREGUNTAS.filter(([id]) => abiertas.some((a) => a.id === id)).map(([id, p]) => (
              <li key={id}>{p}</li>
            ))}
          </ul>
        </Bloque>
        <LaLista />
        <Cuentas historia={historia} />
        <Bloque titulo="Cuándo avisar, sin esperar" cuidado="Con metotrexato, la hoja para pacientes pide llamar enseguida al médico ante cualquier señal de infección." fuentes={fuentesDeAreas('metotrexatoAvisa', 'htaPecho')}>
          <ul className="be-mesa__alarmas">
            <li>A su médica: fiebre, escalofríos o dolor de garganta</li>
            <li>A su médica: moretones o sangrado que antes no tenía, o mucho cansancio</li>
            <li>A la guardia: dolor en el pecho o falta de aire</li>
          </ul>
        </Bloque>
        <Bloque titulo="Lo que le pasa al siguiente">
          <Dejar
            aviso={{
              id: 'clinica-hoja-corta',
              de: 'clinica',
              para: 'anestesia',
              dice: `Toma ${TOMA.map((t) => t.nombre.toLowerCase()).join(', ')} y ácido fólico. La creatinina, ${escrito('creatinina', serieDe(historia, 'creatinina').at(-1)!)}, y la hemoglobina, ${escrito('hemoglobina', serieDe(historia, 'hemoglobina').at(-1)!)}, son del 24 de noviembre.`,
            }}
            texto="Dejárselo a Anestesia"
          />
          <p className="be-nota">Cada cosa de la lista también se le deja a quien le toca, desde arriba.</p>
        </Bloque>
      </Mesa>
      {papel ? (
        <Ventana ancho="cajon" titulo={papel.titulo} bajada="De dónde sale" queMuestra={papel.titulo} alCerrar={() => setPapel(null)}>
          <Papel historia={historia} id={papel.id} />
        </Ventana>
      ) : null}
    </>
  );
}

function UnHilo({ a, abierto, avisado, historia, alTocar, alAbrir }: { a: LoAbierto; abierto: boolean; avisado: boolean; historia: readonly Hecho[]; alTocar: () => void; alAbrir: (h: Hecho) => void }) {
  const aviso = avisoDe(a);
  const valor = SE_MIRA[a.id];
  return (
    <li data-avisada={avisado ? '' : undefined}>
      <h4>
        <button type="button" aria-expanded={abierto} onClick={alTocar}>
          <i aria-hidden="true" />
          <span>
            {a.titulo}
            <small>
              <i>Le toca a </i>
              {NOMBRE_DEL_AREA[a.toca]}
              <i>, {EQUIPO[a.toca]}</i>
              {avisado ? <b> Avisaste hoy{aviso.para === a.toca ? '' : ` a ${profesional(aviso.para).nombre}`}</b> : null}
            </small>
          </span>
        </button>
      </h4>
      {abierto ? (
        <div data-titulo={`Le toca a ${NOMBRE_DEL_AREA[a.toca]}, ${EQUIPO[a.toca]}`}>
          <p>{a.dice}</p>
          <div className="be-hilos__papeles">
            {a.de.flatMap((id) => {
              const h = historia.find((x) => x.id === id);
              return h
                ? [
                    <button key={id} type="button" aria-haspopup="dialog" onClick={() => alAbrir(h)}>
                      {nombreDelCarril(carrilDe(h))}, {cuando(h.fecha)}
                    </button>,
                  ]
                : [];
            })}
          </div>
          <div className="be-mesa__acciones">
            {valor ? (
              <button type="button" className="be-boton be-boton--compacto" onClick={() => mirarUnResultado(valor, true, 'clinica')}>
                <Icono nombre="tilde" tamano={18} />
                Lo miré
              </button>
            ) : (
              <button type="button" className={`be-boton be-boton--compacto ${avisado ? 'be-boton--quieto' : ''}`} onClick={() => (avisado ? retirarElAviso(aviso.id) : avisar(aviso))}>
                {avisado ? 'Deshacer' : `Dejárselo a ${profesional(aviso.para).nombre}`}
              </button>
            )}
          </div>
        </div>
      ) : null}
    </li>
  );
}

interface Punto {
  readonly x: number;
  readonly y: number;
}
/** De un papel al siguiente, sale y llega derecho. */
const hilo = (p: readonly Punto[]): string => p.map((b, i) => (i ? `C${((p[i - 1].x + b.x) / 2).toFixed(1)} ${p[i - 1].y.toFixed(1)} ${((p[i - 1].x + b.x) / 2).toFixed(1)} ${b.y.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}` : `M${b.x.toFixed(1)} ${b.y.toFixed(1)}`)).join('');

function Hilos({ historia, abiertas, elegida, hoy }: { historia: readonly Hecho[]; abiertas: readonly LoAbierto[]; elegida: LoAbierto | null; hoy: LoDeHoy }) {
  const [caja, { ancho: w, alto: h, rem }] = useMedida<HTMLDivElement>(true);
  const papeles = useMemo(() => [...vigentes(historia)].filter((x) => x.clase !== 'anotacion').sort((a, b) => a.fecha.localeCompare(b.fecha)), [historia]);
  const alCostado = w > rem * 34;
  const izquierda = alCostado ? rem * 8.25 : 8;
  const arriba = rem * 1.75;
  const carril = (h - arriba - 4) / CARRILES.length;
  const xHoy = w - rem * 4;
  const y = (c: Carril) => arriba + carril * (CARRILES.indexOf(c) + (alCostado ? 0.5 : 0.72));
  const x = (i: number) => izquierda + ((i + 0.5) / papeles.length) * (xHoy - izquierda - rem);
  const donde = new Map(papeles.map((p, i) => [p.id, { x: x(i), y: y(carrilDe(p)) }]));
  const fin = (a: LoAbierto): Punto => ({ x: xHoy + 6 + abiertas.filter((b) => b.toca === a.toca).indexOf(a) * 14, y: y(a.toca as Carril) });
  // El año se escribe una vez, y solo si entra.
  let ultimo = -99;
  const anios = papeles.flatMap((p, i) => {
    const a = p.fecha.slice(0, 4);
    if ((i && papeles[i - 1].fecha.slice(0, 4) === a) || x(i) - ultimo < rem * 2.5 || x(i) > xHoy - rem * 2.5) return [];
    ultimo = x(i);
    return [{ a, x: x(i) }];
  });
  const puntosDe = (a: LoAbierto): readonly Punto[] => [...a.de.flatMap((id) => donde.get(id) ?? [])].sort((p, q) => p.x - q.x);
  const orden = [...abiertas].sort((a, b) => Number(a === elegida) - Number(b === elegida));
  return (
    <div className="be-hilos">
      <div ref={caja}>
        {w && h ? (
          <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Los papeles de Nora por área, y ${abiertas.length} hilos que siguen abiertos hoy.${elegida ? ` Señalado: ${elegida.titulo}.` : ''}`}>
            {anios.map((a) => (
              <text key={a.a} className="be-hilos__eje" x={Math.max(a.x, 18)} y={rem} textAnchor="middle">
                {a.a}
              </text>
            ))}
            <text className="be-hilos__eje" x={xHoy} y={rem} textAnchor="start">
              Hoy
            </text>
            <path className="be-aro__fino" d={`M${xHoy - 7} ${arriba}V${h - 4}`} />
            {CARRILES.map((c) => (
              <g key={c}>
                <path className="be-hilos__carril" d={`M${izquierda} ${y(c)}H${w - 2}`} />
                {alCostado ? (
                  <text x={izquierda - 12} y={y(c)} textAnchor="end" dominantBaseline="middle">
                    {nombreDelCarril(c)}
                  </text>
                ) : null}
              </g>
            ))}
            {orden.map((a) => {
              const p = puntosDe(a);
              return <path key={a.id} className="be-hilos__hilo" data-va={a === elegida ? '' : undefined} data-avisada={estaAvisado(a, hoy) ? '' : undefined} d={hilo([...p, fin(a)])} />;
            })}
            {papeles.map((p) => {
              const d = donde.get(p.id)!;
              return <circle key={p.id} className="be-hilos__papel" data-va={elegida?.de.includes(p.id) ? '' : undefined} cx={d.x} cy={d.y} r={elegida?.de.includes(p.id) ? 6 : 3.5} />;
            })}
            {abiertas.map((a) => (
              <circle key={a.id} className="be-hilos__fin" data-va={a === elegida ? '' : undefined} data-avisada={estaAvisado(a, hoy) ? '' : undefined} cx={fin(a).x} cy={fin(a).y} r={a === elegida ? 7 : 4.5} />
            ))}
            {elegida && NO_COINCIDEN.includes(elegida.id)
              ? (() => {
                  const [p, q] = puntosDe(elegida);
                  // En el teléfono, los nombres van sobre los carriles: la marca se corre para no quedar detrás.
                  const en = alCostado ? 0.5 : 0.78;
                  const [lejos, cerca] = [(1 - en) ** 3, en ** 3];
                  const pasa = lejos + 3 * (1 - en) ** 2 * en;
                  return (
                    <text className="be-hilos__no" x={lejos * p.x + (1 - lejos - cerca) * ((p.x + q.x) / 2) + cerca * q.x} y={pasa * p.y + (1 - pasa) * q.y} textAnchor="middle" dominantBaseline="central">
                      ≠
                    </text>
                  );
                })()
              : null}
          </svg>
        ) : null}
        {/* Sin lugar al costado, cada nombre va sobre su carril y con el fondo de la tarjeta: los hilos pasan por detrás. */}
        {h && !alCostado
          ? CARRILES.map((c) => (
              <span key={c} className="be-hilos__nombre" aria-hidden="true" style={{ top: y(c) - 4 }}>
                {nombreDelCarril(c)}
              </span>
            ))
          : null}
      </div>
      <p className="be-mesa__leyenda">
        <span data-como="vacio">Abierta, sin avisar</span>
        <span data-como="lleno">Abierta, ya avisada</span>
      </p>
    </div>
  );
}

/** Una sola lista de lo que toma, con quién lo indicó. */
const LO_INDICO: Readonly<Record<string, string>> = { Metotrexato: 'Reumatología', Losartán: 'Cardiología', Levotiroxina: 'Endocrinología', Prednisona: 'Reumatología', Ibuprofeno: 'La guardia' };
function LaLista() {
  const c = crucesDeRemedios([...TOMA.map((t) => t.nombre), 'Ácido fólico']);
  return (
    <Bloque titulo="Lo que toma, en una sola lista" cuidado={c.ok ? `${c.dicho} ${c.noDice}` : undefined} fuentes={c.ok ? fuentesDe(...c.fuentes) : undefined}>
      <dl className="be-datos">
        {TOMA.map((t) => (
          <div key={t.nombre}>
            <dt>{t.nombre}</dt>
            <dd>
              {t.cambia?.dosis ?? t.dosis}
              <small>{LO_INDICO[t.nombre]}</small>
            </dd>
          </div>
        ))}
        <div>
          <dt>Ácido fólico</dt>
          <dd>
            5 mg por semana
            <small>Reumatología</small>
          </dd>
        </div>
      </dl>
      {c.ok
        ? c.cruces.map((x) => (
            <p key={x.uno}>
              <strong>
                {x.uno} con {x.otro.toLowerCase()}.
              </strong>{' '}
              {DICHO_DEL_NIVEL[x.cruce.nivel]}.
            </p>
          ))
        : null}
    </Bloque>
  );
}

function Cuentas({ historia }: { historia: ReturnType<typeof historiaDeHoy> }) {
  const pesos = serieDe(historia, 'peso').map((p) => ({ fecha: p.fecha, kg: p.valor }));
  const todo = cambioDePeso(pesos);
  const ultimo = cambioDePeso(pesos.filter((p) => p.fecha >= '2025-11-01'));
  const creatininas = serieDe(historia, 'creatinina');
  const [antes, ahora] = [filtradoDe(creatininas[0]), filtradoDe(creatininas.at(-1)!)];
  return (
    <Bloque
      titulo="Sus cuentas, ya cargadas"
      cuidado={[todo.ok ? `Peso: ${todo.noDice} La enciclopedia llama «pérdida involuntaria» a bajar el 5 por ciento o más en 6 a 12 meses sin conocer la razón.` : '', ahora ? `Filtrado: ${ahora.noDice}` : ''].join(' ')}
      fuentes={[...fuentesDeAreas('pesoInvoluntario'), ...(ahora?.fuentes ?? [])]}
    >
      <dl className="be-datos">
        {[
          ['Peso, desde agosto de 2023', todo],
          ['Peso, desde noviembre de 2025', ultimo],
        ].map(([t, c]) =>
          typeof c === 'object' && c.ok ? (
            <div key={t as string}>
              <dt>{t as string}</dt>
              <dd>
                {conSigno(c.kg, 1)} kg
                <small>{conComa(Math.abs(c.porcentaje), 1)} por ciento {c.porcentaje < 0 ? 'menos' : 'más'}</small>
              </dd>
            </div>
          ) : null,
        )}
        {antes && ahora ? (
          <div>
            <dt>Filtrado estimado</dt>
            <dd>
              {ahora.texto}
              <small>
                En {creatininas[0].fecha.slice(0, 4)}, {antes.texto}
              </small>
            </dd>
          </div>
        ) : null}
      </dl>
    </Bloque>
  );
}
