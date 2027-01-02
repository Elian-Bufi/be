'use client';

/**
 * La mesa de Entrenamiento.
 * Lo que se pregunta al abrir: ¿con qué puede trabajar hoy, y con qué todavía no?
 * Lo contestan las fotos de los ejercicios, en dos tableros: lo que puede y lo que todavía no.
 * - **No recibe qué tiene, ni un análisis, ni un remedio, ni que la operan, ni de qué área es quien firma.** Recibe frases firmadas, que
 *   salen de `queVe`, y lo que ya es suyo en BE: lo que ella hizo, con su fecha.
 * - Un ejercicio que todavía no va no se puede sumar a la sesión: su ficha dice la frase que lo frena, y no tiene ese botón.
 * - Lo que hay que avisar le llega a quien firmó esa frase, y acá se dice con su nombre, sin su área.
 */
import { FRASES, sumarDias, type IdDeFrase } from '@be/domain/dist/clinica';
import { useMemo, useState } from 'react';
import { Icono } from '../../../../components/icono';
import { HOY } from '../caso';
import { EJERCICIOS, EN_EL_GIMNASIO } from './caso-areas';
import { diaYMes, enLista, lasFrasesDe, type LasFrases, type UnaFrase } from './lectura-areas';
import { useLoDeBe, type LoDeBe } from './lo-de-be';
import { anotarEnLaSesion, avisarAQuienFirmo, retirarElAviso, useLoDeHoy, type LoDeHoy } from './memoria';
import { Bloque, Firmas, Mesa } from './mesa';
import { NOMBRE_DE_ELLA, profesional } from './sistemas';

const YO = profesional('entrenador');

export interface Ejercicio {
  readonly nombre: string;
  readonly foto: string;
  /** Cómo se cuenta cuánto trabajó. */
  readonly en: 'series' | 'minutos';
  /** La frase que lo habilita o lo frena. */
  readonly frase: UnaFrase;
  readonly puede: boolean;
}
/** Los ejercicios que caen en las frases que le llegan hoy. Si uno cae en las dos, todavía no va. */
export function losEjercicios(f: LasFrases): readonly Ejercicio[] {
  const de = (frases: readonly UnaFrase[], puede: boolean) =>
    frases.flatMap((frase) => {
      const id = (Object.keys(EN_EL_GIMNASIO) as readonly IdDeFrase[]).find((k) => FRASES[k].dice === frase.dice);
      return (id ? EN_EL_GIMNASIO[id]! : []).map((nombre): Ejercicio => ({ nombre, ...EJERCICIOS[nombre], frase, puede }));
    });
  const no = de(f.todaviaNo, false);
  return [...de(f.puede, true).filter((e) => !no.some((x) => x.nombre === e.nombre)), ...no];
}
/** «3 series», «20 min». */
export const cuanto = (n: number, en: Ejercicio['en']): string => (en === 'minutos' ? `${n} min` : n === 1 ? 'una serie' : `${n} series`);
const PASO = { series: 1, minutos: 5 } as const;
const AL_SUMAR = { series: 3, minutos: 20 } as const;
const MAXIMO = { series: 10, minutos: 120 } as const;
/** Lo que trabajó hoy, sumado: las series por un lado y los minutos por el otro. */
export function loQueTrabajo(sesion: LoDeHoy['sesion']): string {
  const suma = (en: Ejercicio['en']) => Object.entries(sesion).reduce((s, [nombre, n]) => s + (EJERCICIOS[nombre].en === en ? n : 0), 0);
  return enLista((['series', 'minutos'] as const).filter(suma).map((en) => cuanto(suma(en), en)));
}
/** «3 series de prensa de piernas y 20 min de bicicleta fija». */
export const loQueHizoHoy = (sesion: LoDeHoy['sesion']): string => enLista(Object.entries(sesion).map(([nombre, n]) => `${cuanto(n, EJERCICIOS[nombre].en)} de ${nombre.charAt(0).toLowerCase()}${nombre.slice(1)}`));

export function Entrenamiento({ alVolver }: { alVolver: () => void }) {
  const hoy = useLoDeHoy();
  const { hizo } = useLoDeBe();
  const frases = useMemo(() => lasFrasesDe(YO.quien, hoy), [hoy]);
  const ejercicios = useMemo(() => losEjercicios(frases), [frases]);
  const [cual, setCual] = useState(ejercicios[0]?.nombre);
  const elegido = ejercicios.find((e) => e.nombre === cual) ?? ejercicios[0];
  const [si, no] = [ejercicios.filter((e) => e.puede), ejercicios.filter((e) => !e.puede)];
  const firman = [...frases.puede, ...frases.todaviaNo];
  const sueltas = firman.filter((f) => !ejercicios.some((e) => e.frase === f));
  const van = Object.entries(hoy.sesion);
  const tablero = (titulo: string, lista: readonly Ejercicio[], puede: boolean) => (
    <section data-puede={puede ? '' : undefined}>
      <h4>{titulo}</h4>
      <div>
        {lista.map((e) => (
          <button key={e.nombre} type="button" aria-pressed={e === elegido} onClick={() => setCual(e.nombre)}>
            <img src={`/clinica-3d/ejercicios/${e.foto}.webp`} alt="" width={288} height={288} />
            <span>{e.nombre}</span>
            {hoy.sesion[e.nombre] ? <em>{cuanto(hoy.sesion[e.nombre], e.en)}</em> : null}
          </button>
        ))}
      </div>
    </section>
  );
  return (
    <Mesa
      quien={YO}
      alVolver={alVolver}
      dice={ejercicios.length ? `Hoy puede con ${si.length} de estos ejercicios. Con ${no.length}, todavía no.` : 'Hoy no hay ninguna indicación firmada que valga.'}
      dibujo={
        <>
          <div className="be-tablero">
            {tablero('Puede', si, true)}
            {sueltas.map((f) => (
              <p key={f.dice}>{f.dice}</p>
            ))}
            {tablero('Todavía no', no, false)}
          </div>
          <Firmas frases={firman} />
        </>
      }
      costado={
        <>
          {elegido ? <UnEjercicio e={elegido} lleva={hoy.sesion[elegido.nombre] ?? 0} /> : null}
          <Bloque titulo="La sesión de hoy">
            {van.length ? (
              <>
                <ul className="be-sesiondehoy">
                  {van.map(([nombre, n]) => (
                    <li key={nombre}>
                      <img src={`/clinica-3d/ejercicios/${EJERCICIOS[nombre].foto}.webp`} alt="" width={40} height={40} />
                      <strong>{nombre}</strong>
                      <span>{cuanto(n, EJERCICIOS[nombre].en)}</span>
                    </li>
                  ))}
                </ul>
                <p>
                  <strong>Cuánto trabajó:</strong> {loQueTrabajo(hoy.sesion)}.
                </p>
                {frases.puede[0] ? <Contarle id="sesion" frase={frases.puede[0]} dice={`Lo que hizo hoy: ${loQueHizoHoy(hoy.sesion)}.`} texto="Contárselo a quien firmó" /> : null}
              </>
            ) : (
              <p>Está vacía. Tocá un ejercicio de los que puede y sumalo.</p>
            )}
          </Bloque>
        </>
      }
    >
      {hizo.length ? (
        <Bloque titulo="Lo que hizo, estas cuatro semanas">
          <LoQueHizo hizo={hizo} />
        </Bloque>
      ) : null}
      <Bloque titulo="Cuándo avisar">
        <ul className="be-mesa__lista be-avisar">
          {frases.avisar.map((f) => (
            <li key={f.dice}>
              <p>{f.dice}</p>
              <Contarle id={f.dice} frase={f} dice={`Hoy, entrenando, pasó lo que pediste que te avisaran: «${f.dice.charAt(0).toLowerCase()}${f.dice.slice(1)}».`} texto="Pasó hoy: avisar" />
            </li>
          ))}
        </ul>
      </Bloque>
      <Bloque titulo="Lo que no te llega">
        <p>Qué tiene, qué toma y qué dicen sus estudios. Si una frase no alcanza para armar la sesión, preguntale a quien la firmó.</p>
      </Bloque>
    </Mesa>
  );
}

/** Le llega a quien firmó esa frase. Se dice su nombre, nunca de qué área es. */
function Contarle({ id, frase, dice, texto }: { id: string; frase: UnaFrase; dice: string; texto: string }) {
  const suyo = `entrenador-${id}`;
  const ya = useLoDeHoy().avisos.some((a) => a.id === suyo);
  return (
    <div className="be-mesa__dejar">
      {ya ? (
        <>
          <p role="status">
            <Icono nombre="tilde" tamano={18} /> Ya le llegó a {frase.firma}.
          </p>
          <button type="button" className="be-boton be-boton--quieto be-boton--compacto" onClick={() => retirarElAviso(suyo)}>
            Deshacer
          </button>
        </>
      ) : (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => avisarAQuienFirmo(frase.dice, { id: suyo, de: 'entrenador', dice })}>
          {texto}
          <span className="visualmente-oculto">: {frase.firma}</span>
        </button>
      )}
    </div>
  );
}

export function UnEjercicio({ e, lleva }: { e: Ejercicio; lleva: number }) {
  const mas = (n: number) => anotarEnLaSesion(e.nombre, Math.min(MAXIMO[e.en], Math.max(0, n)));
  return (
    <section className="be-mesa__elegido be-elejercicio" aria-live="polite">
      <img src={`/clinica-3d/ejercicios/${e.foto}.webp`} alt="" width={120} height={120} />
      <h3>
        {e.nombre} <small>{e.puede ? 'Puede' : 'Todavía no'}</small>
      </h3>
      <p>«{e.frase.dice}»</p>
      {e.puede ? (
        lleva ? (
          <div className="be-elejercicio__cuanto" role="group" aria-label={`Cuánto hizo de ${e.nombre}`}>
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-label={lleva > PASO[e.en] ? `Menos ${e.en}` : 'Sacarlo de la sesión'} onClick={() => mas(lleva - PASO[e.en])}>
              −
            </button>
            <strong>{cuanto(lleva, e.en)}</strong>
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-label={`Más ${e.en}`} disabled={lleva >= MAXIMO[e.en]} onClick={() => mas(lleva + PASO[e.en])}>
              +
            </button>
          </div>
        ) : (
          <button type="button" className="be-boton be-boton--compacto" onClick={() => mas(AL_SUMAR[e.en])}>
            Sumarlo a hoy
          </button>
        )
      ) : null}
    </section>
  );
}

const SEMANAS = 4;
const sumarAlDia = (fecha: string, dias: number): string => sumarDias(fecha, dias)!;
/** El lunes de la semana de una fecha. */
const elLunes = (fecha: string): string => sumarAlDia(fecha, -((new Date(`${fecha}T12:00:00Z`).getUTCDay() + 6) % 7));
/** Las últimas semanas, día por día, con la foto de lo que hizo. Un día vacío no dice por qué. */
function LoQueHizo({ hizo }: { hizo: LoDeBe['hizo'] }) {
  const desde = sumarAlDia(elLunes(HOY), -7 * (SEMANAS - 1));
  const semanas = Array.from({ length: SEMANAS }, (_, s) => Array.from({ length: 7 }, (_, d) => sumarAlDia(desde, s * 7 + d)));
  return (
    <>
      <div className="be-hizo">
        <p aria-hidden="true">
          <span />
          {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => (
            <span key={i}>{d}</span>
          ))}
          <span>min</span>
        </p>
        <ul>
          {semanas.map((dias) => {
            const suyos = hizo.filter((x) => dias.includes(x.fecha));
            return (
              <li key={dias[0]}>
                <span aria-hidden="true">{diaYMes(dias[0])}</span>
                {dias.map((d) => {
                  const x = suyos.find((y) => y.fecha === d);
                  return <span key={d} data-falta={d > HOY ? '' : undefined}>{x ? <img src={`/clinica-3d/ejercicios/${EJERCICIOS[x.que].foto}.webp`} alt={`${diaYMes(d)}: ${x.que}, ${x.minutos} minutos.`} width={40} height={40} /> : null}</span>;
                })}
                <strong>
                  {suyos.reduce((s, x) => s + x.minutos, 0)}
                  <span className="visualmente-oculto"> minutos en la semana del {diaYMes(dias[0])}</span>
                </strong>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="be-nota">Lo que {NOMBRE_DE_ELLA} anotó en BE. La última vez fue el {diaYMes(hizo.at(-1)!.fecha)}.</p>
    </>
  );
}
