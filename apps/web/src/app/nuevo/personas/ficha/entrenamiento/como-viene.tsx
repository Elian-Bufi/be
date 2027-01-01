'use client';

/**
 * Cómo viene: qué trabajó y cómo cambió cada ejercicio, sobre el cuerpo; sus sesiones, sobre el almanaque; y cada ejercicio del año, con
 * su carga de punta a punta. Lo primero entra en la ventana de una compu chica sin bajar.
 */
import { enumerarZonas } from '@be/domain';
import { useMemo } from 'react';
import { diaCivil, diaDelAnioEnCurso } from '../../../../../lib/formato';
import { useLosEjercicios, type LosEjercicios } from '../../../datos/plantillas';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { FotoDelEjercicio } from '../../../piezas/foto';
import { Segmento } from '../../../piezas/segmento';
import { useFicha } from '../usar-ficha';
import { Almanaque } from './almanaque';
import { Escalones } from './dibujos';
import { ElCuerpoEnUnAnio, ElCuerpoEnUnDia, QueDia, RecorrerElAnio, useElRecorrido } from './el-cuerpo';
import { conSuUnidad, cuantasSesiones, enLetras, enUnaFrase, type ComoCambio } from './lectura';
import type { LoHecho } from './usar-lo-hecho';

const QUE_SE_MIRA = [
  { valor: 'anio', texto: 'Un año' },
  { valor: 'dia', texto: 'Un día' },
] as const;

export function ComoViene({ lo, dia, alMirarUnDia, alAbrirElDia, alAbrirElEjercicio }: { lo: LoHecho; /** El cuerpo muestra ese día; `null`, el año. */ dia: string | null; alMirarUnDia: (dia: string | null) => void; alAbrirElDia: (dia: string) => void; alAbrirElEjercicio: (clave: string) => void }) {
  const { token, sesionPerdida, hoy } = useFicha();
  const fichas = useLosEjercicios(token, useMemo(() => lo.ejercicios.flatMap((e) => (e.exerciseId ? [e.exerciseId] : [])), [lo]), sesionPerdida);
  const recorrido = useElRecorrido(lo);
  const dias = useMemo(() => [...lo.porDia].flatMap(([fecha, suyas]) => (suyas.some((s) => s.hecha) ? [{ fecha, sesiones: suyas.filter((s) => s.hecha) }] : [])), [lo]);
  const elegido = dia ? (dias.find((d) => d.fecha === dia) ?? dias[0] ?? null) : null;

  if (lo.sesiones.length === 0) return <p className="be-vacio">Todavía no registró ninguna sesión en el último año.</p>;
  return (
    <>
      <Frase lo={lo} />
      <div className="be-entreno-que">
        <Segmento etiqueta="Qué muestra el cuerpo" valor={elegido ? 'dia' : 'anio'} opciones={QUE_SE_MIRA} alElegir={(v) => alMirarUnDia(v === 'dia' ? (dias[0]?.fecha ?? null) : null)} />
        {elegido ? <QueDia dias={dias} elegido={elegido.fecha} hoy={hoy} alElegir={alMirarUnDia} /> : <RecorrerElAnio lo={lo} en={recorrido} />}
      </div>
      {fichas.estado === 'falla' ? <Falla texto={textoDelPorQue(fichas.motivo ?? 'OTRO', 'las fotos y los músculos de sus ejercicios')} reintentar={fichas.releer} /> : null}
      {elegido ? <ElCuerpoEnUnDia sesiones={elegido.sesiones} fichas={fichas} alAbrir={alAbrirElEjercicio} /> : <ElCuerpoEnUnAnio lo={lo} fecha={recorrido.fecha} fichas={fichas} alAbrir={alAbrirElEjercicio} />}
      <Almanaque lo={lo} alAbrir={alAbrirElDia} />
      <CadaEjercicio lo={lo} fichas={fichas} alAbrir={alAbrirElEjercicio} />
    </>
  );
}

function Frase({ lo }: { lo: LoHecho }) {
  const { hoy } = useFicha();
  const f = useMemo(() => enUnaFrase(lo.sesiones, lo.cambios, hoy), [lo, hoy]);
  return (
    <p className="be-frase be-entreno-frase">
      {f.hechas > 0 ? (
        <>
          Hizo <strong>{cuantasSesiones(f.hechas)}</strong>
          {f.desde === null ? ` en ${enLetras(f.semanas)} semanas` : f.desde === hoy ? ', hoy' : `${f.hechas === 1 && f.desde === f.ultima ? ', el' : ' desde el'} ${diaDelAnioEnCurso(f.desde, hoy)}`}.
        </>
      ) : f.ultima ? (
        <>
          La última sesión que registró es del <strong>{diaDelAnioEnCurso(f.ultima, hoy)}</strong>.
        </>
      ) : (
        'Todavía no registró ninguna sesión hecha.'
      )}
      {f.cambios.length > 0 ? ' En el año, ' : null}
      {f.cambios.map((c, i) => (
        <span key={c.nombre}>
          {i > 0 ? '; ' : ''}
          {c.nombre} de{' '}
          <strong>
            {conSuUnidad(c.de, c.medida).split('\u00a0')[0]} a {conSuUnidad(c.a, c.medida)}
          </strong>
        </span>
      ))}
      {f.cambios.length > 0 ? '.' : null}
    </p>
  );
}

/** Todos los del año, también los que ya no hace: el cuerpo muestra solo los de cuatro semanas. */
function CadaEjercicio({ lo, fichas, alAbrir }: { lo: LoHecho; fichas: LosEjercicios; alAbrir: (clave: string) => void }) {
  const { token, sesionPerdida, hoy } = useFicha();
  const ordenados = useMemo(() => [...lo.cambios].sort((a, b) => b.sesiones - a.sesiones || a.nombre.localeCompare(b.nombre, 'es')), [lo]);
  const repetidos = useMemo(() => new Set(ordenados.map((c) => c.nombre).filter((n, i, l) => l.indexOf(n) !== i)), [ordenados]);
  if (ordenados.length === 0) return null;
  return (
    <section className="be-entreno-parte" aria-labelledby="cada-ejercicio">
      <header>
        <h2 id="cada-ejercicio">Cada ejercicio</h2>
        <p className="be-nota">Su serie más pesada: la primera y la última que registró desde el {diaCivil(lo.desde)}.</p>
      </header>
      {repetidos.size > 0 ? <p className="be-nota">Hay ejercicios distintos con el mismo nombre ({enumerarZonas([...repetidos])}): van por separado.</p> : null}
      <ul className="be-entreno-ejercicios">
        {ordenados.map((c) => (
          <li key={c.clave}>
            <button type="button" aria-haspopup="dialog" onClick={() => alAbrir(c.clave)}>
              <FotoDelEjercicio token={token} sesionPerdida={sesionPerdida} ficha={c.exerciseId ? fichas.ficha(c.exerciseId) : null} />
              <strong>{c.nombre}</strong>
              <PuntaAPunta cambio={c} />
              <Escalones puntos={c.puntos} desde={lo.recorrido.dias[0]!} hasta={lo.hasta} al={lo.hasta} />
              <small>
                {cuantasSesiones(c.sesiones)}, la última el {diaDelAnioEnCurso(c.ultima, hoy)}
              </small>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PuntaAPunta({ cambio: { medida, puntos, enUnaFrase: loQueEscribio } }: { cambio: ComoCambio }) {
  const [primero, ultimo] = [puntos[0], puntos.at(-1)];
  if (!medida || !primero || !ultimo) return <span className="be-lo-que-se-hace be-entreno-ejercicios__frase">{loQueEscribio ? `«${loQueEscribio}»` : 'sin un número anotado'}</span>;
  return (
    <span className="be-lo-que-se-hace">
      {primero.valor === ultimo.valor ? null : `${conSuUnidad(primero.valor, medida).split('\u00a0')[0]} a `}
      <b>{conSuUnidad(ultimo.valor, medida)}</b>
    </span>
  );
}
