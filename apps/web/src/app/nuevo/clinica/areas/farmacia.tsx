'use client';

/**
 * La mesa de Farmacia.
 * Lo que se pregunta al abrir: ¿qué toma cada día de la semana, y qué de eso se cruza?
 * Lo contesta la semana: un renglón por remedio y una columna por día. El que va una sola vez por semana se ve vacío hasta que ella diga qué
 * día, y los cruces de la tabla van al costado, uniendo los dos renglones.
 * - **Nunca sugiere una dosis, empezar ni dejar.** Dice qué preguntarle, qué explicarle al dárselo y a quién avisarle.
 * - Lo que no tiene fila en la tabla se dice: no es «sin cruces».
 * - Del análisis y de la operación muestra solo la parte que `queVe` le da.
 */
import { crucesDeRemedios, DICHO_DEL_NIVEL, queVe, type CruceEncontrado, type IdFuenteDeLasAreas } from '@be/domain/dist/clinica';
import { useState } from 'react';
import { Icono } from '../../../../components/icono';
import { Segmento } from '../../piezas/segmento';
import { conVariables } from '../../piezas/variables';
import { DATOS, HOY } from '../caso';
import { cuando, fuentesDe } from '../lectura';
import { DIAS, LISTA, LO_INDICO, type IdDeRemedio } from './caso-areas';
import { enAniosYMeses } from './lectura-areas';
import { contestar, loDeHoy, useLoDeHoy, type LoQueContesto } from './memoria';
import { Bloque, DeDonde, Dejar, LoQueLeDejaronHoy, Mesa } from './mesa';
import { NOMBRE_DE_ELLA, profesional } from './sistemas';

const YO = profesional('farmacia');
const enLista = (l: readonly string[]): string => (l.length < 2 ? (l[0] ?? '') : `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`);
/** «los lunes», «los sábados». */
export const losDias = (d: number): string => `los ${DIAS[d]}${d > 4 ? 's' : ''}`;

/** Qué preguntarle y qué explicarle al dárselo. Cada renglón sale de una hoja leída. */
const AL_DARSELO: Readonly<Record<IdDeRemedio, { readonly pregunta: string; readonly explica: readonly string[]; readonly fuentes: readonly IdFuenteDeLasAreas[] }>> = {
  losartan: { pregunta: '¿Usás sal de reemplazo, de las que dicen «sin sodio»?', explica: ['La sal de reemplazo con potasio, no sin preguntarle antes a su médica.'], fuentes: ['losartanSal'] },
  ibuprofeno: { pregunta: 'En la última semana, ¿qué días lo tomaste?', explica: ['Mirar que otro de venta libre no tenga también ibuprofeno.'], fuentes: ['ibuprofenoDoble'] },
  metotrexato: { pregunta: '¿Qué día de la semana lo tomás?', explica: ['Una sola vez por semana, siempre el mismo día. Nunca todos los días.', 'Dárselo por escrito, con el día elegido.', 'Con fiebre, dolor de garganta o moretones nuevos, llamar enseguida a su médico.'], fuentes: ['metotrexatoPorError', 'metotrexatoElDia', 'metotrexatoAvisa'] },
  folico: { pregunta: '¿Qué día de la semana lo tomás?', explica: ['Como dice la receta. Si tiene dudas, las pregunta antes de cambiar algo.'], fuentes: ['folicoIndicado'] },
  levotiroxina: { pregunta: '¿Qué número dice la caja que estás usando?', explica: ['Con el estómago vacío, entre 30 minutos y una hora antes del desayuno.'], fuentes: ['levotiroxinaAyunas'] },
  prednisona: { pregunta: '¿La tomás con comida?', explica: ['Se toma con alimentos.', 'Llevar escrito que la toma, y decirlo antes de cualquier operación o en una urgencia.'], fuentes: ['prednisonaComida', 'prednisonaTarjeta'] },
};
const CRUCES = crucesDeRemedios(LISTA.map((r) => r.nombre));
export const LOS_CRUCES: readonly CruceEncontrado[] = CRUCES.ok ? CRUCES.cruces : [];
/** Con qué se cruza uno, según la tabla, en lo que la ficha pide mirar. */
const seCruzaCon = (nombre: string): readonly string[] => LOS_CRUCES.filter((c) => c.cruce.nivel !== 'lo-nombra' && [c.uno, c.otro].includes(nombre)).map((c) => `con ${(c.uno === nombre ? c.otro : c.uno).toLowerCase()}`);
const filaDe = (nombre: string): number => LISTA.findIndex((r) => r.nombre === nombre);
type Elegido = IdDeRemedio | `cruce-${number}`;

/** Lo que dice el dibujo, con lo que ella ya contestó. */
export function loQueDice({ metotrexato, folico, ibuprofeno }: LoQueContesto): string {
  if (metotrexato === null) return `Toma ${LISTA.length} remedios. ${folico === null ? 'Dos van' : 'El metotrexato va'} un solo día por semana, y ningún papel dice cuál.`;
  const mtx = `El metotrexato va ${losDias(metotrexato)}, y ningún otro día.`;
  return ibuprofeno?.length ? `${mtx} Esta semana tomó ibuprofeno ${ibuprofeno.length === 1 ? 'un día' : `${ibuprofeno.length} días`}.` : mtx;
}

export function Farmacia({ alVolver }: { alVolver: () => void }) {
  const { contesto } = useLoDeHoy();
  const [cual, setCual] = useState<Elegido>('metotrexato');
  const cruce = cual.startsWith('cruce-') ? LOS_CRUCES[Number(cual.slice(6))] : null;
  const remedio = LISTA.find((r) => r.id === cual);
  const partes = DATOS.filter((d) => d.clase === 'analisis' || d.clase === 'operacion' || d.clase === 'alergia').flatMap((d) => {
    const v = queVe(YO.quien, d, HOY);
    return v.nivel === 'todo' || v.nivel === 'su-parte' ? [{ id: d.id, ...v }] : [];
  });
  const ibuprofeno = LISTA.find((r) => r.id === 'ibuprofeno')!;
  const deCadaUno = new Set(LISTA.map((r) => LO_INDICO[r.nombre]));
  const contestadas: Readonly<Partial<Record<IdDeRemedio, string>>> = {
    ...(contesto.metotrexato === null ? {} : { metotrexato: `${losDias(contesto.metotrexato)}` }),
    ...(contesto.folico === null ? {} : { folico: `${losDias(contesto.folico)}` }),
    ...(contesto.ibuprofeno === null ? {} : { ibuprofeno: contesto.ibuprofeno.length ? enLista(contesto.ibuprofeno.map((d) => DIAS[d])) : 'ninguno' }),
    ...(contesto.caja === null ? {} : { levotiroxina: `${contesto.caja} µg` }),
  };
  return (
    <Mesa
      quien={YO}
      alVolver={alVolver}
      dice={loQueDice(contesto)}
      dibujo={<LaSemana contesto={contesto} cual={cual} alElegir={setCual} />}
      costado={
        <>
          {remedio ? (
            <section className="be-mesa__elegido" aria-live="polite">
              <h3>
                {remedio.nombre} <small>{remedio.dosis}</small>
              </h3>
              <p className="be-nota">
                Lo indicó {LO_INDICO[remedio.nombre]}, {remedio.desde.slice(0, 4) === HOY.slice(0, 4) ? `el ${cuando(remedio.desde)}` : `en ${remedio.desde.slice(0, 4)}`}.{remedio.ojo ? ` ${remedio.ojo}` : ''}
              </p>
              <p>
                <strong>Preguntarle:</strong> {AL_DARSELO[remedio.id].pregunta}
              </p>
              {remedio.id === 'levotiroxina' ? <Segmento etiqueta="Qué dice la caja" valor={contesto.caja === null ? null : String(contesto.caja)} opciones={['50', '75'].map((v) => ({ valor: v, texto: `${v} µg` }))} alElegir={(v) => contestar({ caja: Number(v) as 50 | 75 })} /> : null}
              {remedio.cada === 'dolor' ? (
                <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-pressed={contesto.ibuprofeno?.length === 0} onClick={() => contestar({ ibuprofeno: [] })}>
                  Ninguno
                </button>
              ) : null}
              {remedio.cada !== 'dia' ? <p className="be-nota">Se marca en la semana, tocando el día.</p> : null}
              <p>
                <strong>Al dárselo:</strong>
              </p>
              <ul className="be-mesa__alarmas be-hilos__preguntas">
                {AL_DARSELO[remedio.id].explica.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
              <DeDonde ids={AL_DARSELO[remedio.id].fuentes} />
            </section>
          ) : null}
          {cruce ? (
            <section className="be-mesa__elegido" aria-live="polite">
              <h3>
                {cruce.uno} con {cruce.otro.toLowerCase()}
              </h3>
              <p>
                <strong>{DICHO_DEL_NIVEL[cruce.cruce.nivel]}.</strong> {cruce.cruce.pasa}
              </p>
              <p className="be-nota">Que no caigan el mismo día no quiere decir que no se crucen.</p>
              <p>
                <strong>A quién preguntarle:</strong> {enLista([...new Set([LO_INDICO[cruce.uno], LO_INDICO[cruce.otro]])])}, {LO_INDICO[cruce.uno] === LO_INDICO[cruce.otro] ? 'que indicó los dos' : 'que los indicaron por separado'}.
              </p>
            </section>
          ) : null}
          <Bloque titulo="Para hoy">
            <ul className="be-mesa__lista">
              <LoQueLeDejaronHoy para="farmacia" />
              {partes.map((p) => (
                <li key={p.id}>
                  <strong>{p.titulo}.</strong> {p.detalle}
                </li>
              ))}
            </ul>
          </Bloque>
        </>
      }
    >
      <Bloque titulo="Para preguntarle a Nora">
        <ul className="be-preguntas">
          {LISTA.filter((r) => r.id !== 'losartan' && r.id !== 'prednisona').map((r) => (
            <li key={r.id} data-ya={contestadas[r.id] ? '' : undefined}>
              <button type="button" onClick={() => setCual(r.id)}>
                <strong>{r.nombre}.</strong> {AL_DARSELO[r.id].pregunta}
                {contestadas[r.id] ? <em> {contestadas[r.id]}</em> : null}
              </button>
            </li>
          ))}
          <li>¿Qué te pasó cuando tomaste dipirona?</li>
          <li>¿Tomás algo más, aunque sea sin receta?</li>
        </ul>
      </Bloque>
      <Bloque titulo="Lo que se cruza" cuidado={CRUCES.ok ? CRUCES.noDice : undefined} fuentes={CRUCES.ok ? fuentesDe(...CRUCES.fuentes) : undefined}>
        <ul className="be-mesa__lista">
          {LOS_CRUCES.map((c) => (
            <li key={c.cruce.id}>
              <strong>
                {c.uno} con {c.otro.toLowerCase()}.
              </strong>{' '}
              {c.cruce.pasa}
            </li>
          ))}
        </ul>
        {CRUCES.ok ? <p className="be-nota">{CRUCES.dicho}</p> : null}
      </Bloque>
      <Bloque titulo="Sus cuentas, ya cargadas">
        <dl className="be-datos">
          <div>
            <dt>Ibuprofeno</dt>
            <dd>
              {enAniosYMeses(ibuprofeno.desde)}
              <small>Se indicó por 7 días</small>
            </dd>
          </div>
          <div>
            <dt>Quiénes le indicaron algo</dt>
            <dd>
              {deCadaUno.size} áreas
              <small>{enLista([...deCadaUno])}</small>
            </dd>
          </div>
        </dl>
      </Bloque>
      <Bloque titulo="Lo que le pasa al siguiente">
        <Dejar aviso={{ id: 'farmacia-ibuprofeno', de: 'farmacia', para: 'clinica', dice: `${contesto.ibuprofeno === null ? 'El ibuprofeno sigue en la lista' : contesto.ibuprofeno.length ? `${NOMBRE_DE_ELLA} tomó ibuprofeno ${contesto.ibuprofeno.length === 1 ? 'un día' : `${contesto.ibuprofeno.length} días`} la última semana` : `${NOMBRE_DE_ELLA} no tomó ibuprofeno la última semana`}. Se cruza ${enLista(seCruzaCon('Ibuprofeno'))}: falta que alguien revise la lista entera.` }} texto="Dejárselo a Clínica médica" />
        {contesto.caja === null ? null : <Dejar aviso={{ id: 'farmacia-caja', de: 'farmacia', para: 'endocrinologia', dice: `La caja de levotiroxina que usa ${NOMBRE_DE_ELLA} dice ${contesto.caja} µg.` }} texto="Dejárselo a Endocrinología" />}
        <Dejar aviso={{ id: 'farmacia-lista', de: 'farmacia', para: 'anestesia', dice: `${LISTA.map((r) => `${r.nombre} ${r.dosis}`).join('. ')}. ${contesto.metotrexato === null ? 'Falta saber qué día toma el metotrexato.' : `El metotrexato, ${losDias(contesto.metotrexato)}.`}` }} texto="Dejárselo a Anestesia" />
      </Bloque>
    </Mesa>
  );
}

function LaSemana({ contesto, cual, alElegir }: { contesto: LoQueContesto; cual: Elegido; alElegir: (e: Elegido) => void }) {
  const marcados = (id: IdDeRemedio): readonly number[] | null => (id === 'metotrexato' || id === 'folico' ? (contesto[id] === null ? null : [contesto[id]]) : id === 'ibuprofeno' ? contesto.ibuprofeno : [0, 1, 2, 3, 4, 5, 6]);
  const tocar = (id: IdDeRemedio, d: number) => {
    alElegir(id);
    // Lo último que se guardó, no lo de este cuadro: dos toques seguidos no se pueden pisar.
    const ya = loDeHoy().contesto;
    if (id === 'metotrexato' || id === 'folico') return contestar({ [id]: ya[id] === d ? null : d });
    const van = ya.ibuprofeno ?? [];
    contestar({ ibuprofeno: van.includes(d) ? van.filter((x) => x !== d) : [...van, d].sort() });
  };
  /** Con qué renglón vecino se cruza ese día: se dibuja uniendo los dos puntos. */
  const cruza = (i: number, d: number): boolean => {
    const [a, b] = [LISTA[i], LISTA[i + 1]];
    return Boolean(b && LOS_CRUCES.some((c) => c.cruce.nivel !== 'lo-nombra' && [c.uno, c.otro].includes(a.nombre) && [c.uno, c.otro].includes(b.nombre)) && marcados(a.id)?.includes(d) && marcados(b.id)?.includes(d));
  };
  return (
    <>
      <div className="be-siete" style={conVariables({ '--filas': LISTA.length })}>
        <div className="be-siete__dias" aria-hidden="true">
          {DIAS.map((d) => (
            <span key={d}>{d.slice(0, 3)}</span>
          ))}
        </div>
        <div className="be-siete__filas">
          {LISTA.map((r, i) => {
            const van = marcados(r.id);
            return (
              <div key={r.id} className="be-siete__fila" role="group" aria-label={`${r.nombre}, ${r.dosis}`} data-va={cual === r.id ? '' : undefined}>
                <button type="button" aria-pressed={cual === r.id} onClick={() => alElegir(r.id)}>
                  <strong>{r.nombre}</strong>
                  <small>{r.dosis}</small>
                </button>
                {DIAS.map((d, j) =>
                  r.cada === 'dia' ? (
                    <i key={d} data-esta="" data-cruza={cruza(i, j) ? '' : undefined} />
                  ) : (
                    <button key={d} type="button" className="be-siete__dia" aria-pressed={van?.includes(j) ?? false} data-falta={van === null ? '' : undefined} data-cruza={cruza(i, j) ? '' : undefined} aria-label={`${r.cada === 'semana' ? 'Lo toma' : 'Lo tomó'} el ${d}`} onClick={() => tocar(r.id, j)} />
                  ),
                )}
              </div>
            );
          })}
        </div>
        <div className="be-siete__cruces">
          <svg viewBox={`0 0 100 ${LISTA.length * 100}`} preserveAspectRatio="none" aria-hidden="true">
            {LOS_CRUCES.map((c, i) => {
              const [a, b] = [filaDe(c.uno), filaDe(c.otro)].map((f) => f * 100 + 50).sort((x, y) => x - y);
              // Cada cruce entra y sale un poco corrido, para que dos en el mismo renglón no se pisen.
              // El que saltea un renglón pasa por afuera del otro.
              const afuera = b - a > 100 ? 124 : 60;
              return <path key={c.cruce.id} data-nivel={c.cruce.nivel} data-va={cual === `cruce-${i}` ? '' : undefined} d={`M0 ${a + 12}C${afuera} ${a + 12} ${afuera} ${b - 12} 0 ${b - 12}`} />;
            })}
          </svg>
          {LOS_CRUCES.map((c, i) => (
            <button key={c.cruce.id} type="button" data-nivel={c.cruce.nivel} data-largo={Math.abs(filaDe(c.uno) - filaDe(c.otro)) > 1 ? '' : undefined} aria-pressed={cual === `cruce-${i}`} aria-label={`El cruce de ${c.uno.toLowerCase()} con ${c.otro.toLowerCase()}`} style={conVariables({ '--en': (filaDe(c.uno) + filaDe(c.otro) + 1) / 2 / LISTA.length })} onClick={() => alElegir(`cruce-${i}`)}>
              <Icono nombre={c.cruce.nivel === 'lo-nombra' ? 'info' : 'aviso'} tamano={18} />
            </button>
          ))}
        </div>
      </div>
      <p className="be-mesa__leyenda">
        <span data-como="lleno">Lo toma ese día</span>
        <span data-como="preguntar">Falta preguntarle</span>
        <span data-como="cruce">{DICHO_DEL_NIVEL['con-control']}</span>
        <span data-como="nombra">{DICHO_DEL_NIVEL['lo-nombra']}</span>
      </p>
    </>
  );
}
