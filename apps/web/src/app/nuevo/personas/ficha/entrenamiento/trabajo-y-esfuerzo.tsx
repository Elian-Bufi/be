'use client';

/**
 * Trabajo y esfuerzo: cuánto movió semana por semana, a qué músculos les llegó contra lo planificado, qué tan cerca del límite y cómo se
 * equilibra. Tocar una semana la elige para toda la página; tocar un ejercicio lo abre. Las cuentas están en `trabajo.ts`.
 */
import { numero } from '@be/domain';
import { useMemo, useState } from 'react';
import { Icono } from '../../../../../components/icono';
import { diaCivil, diaYMesCivil } from '../../../../../lib/formato';
import { useLosMovimientos } from '../../../datos/catalogo';
import { useLoIndicado, useLoPrevisto } from '../../../datos/entrenamiento';
import { useLosEjercicios, type LosEjercicios } from '../../../datos/plantillas';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { Segmento } from '../../../piezas/segmento';
import { conVariables } from '../../../piezas/variables';
import type { MovimientoDeCadaUno } from '../../../plantillas/comparacion';
import { useFicha } from '../usar-ficha';
import { ElEsfuerzo } from './el-esfuerzo';
import { enLetras } from './lectura';
import { LosMusculos } from './los-musculos';
import {
  columnasDelTrabajo,
  contar,
  elTrabajo,
  enSuNotacion,
  indicadoEnPalabras,
  LAS_ULTIMAS,
  loDeCadaEjercicio,
  losDatosDeArriba,
  losMovimientos,
  movimientoDe,
  QUE_SE_SUMA,
  semanasHastaHoy,
  sumar,
  unaCifra,
  type ElTrabajo,
  type LosDatosDeArriba,
  type QueSeSuma,
} from './trabajo';
import { Foto, type QueSemanas } from './trabajo-comun';
import type { LoHecho } from './usar-lo-hecho';

const cualesSon = (que: QueSemanas, cuantas: number): ReadonlySet<number> => new Set(typeof que === 'number' ? [que] : Array.from({ length: cuantas }, (_, i) => i).filter((i) => que === 'todas' || i >= cuantas - LAS_ULTIMAS));

const SIN_PLANES: ReadonlyMap<string, null> = new Map();
/** Cuántos ejercicios se ven de entrada, al lado de las columnas. */
const LOS_PRIMEROS = 7;

export function TrabajoYEsfuerzo({ lo, alAbrirElEjercicio }: { lo: LoHecho; alAbrirElEjercicio: (clave: string) => void }) {
  const ficha = useFicha();
  const { token, sesionPerdida, hoy } = ficha;
  const desde = semanasHastaHoy(hoy)[0]!.desde;
  const previsto = useLoPrevisto(ficha, desde, hoy);
  const deLoPrevisto = previsto.lectura.tipo === 'lista' ? previsto.lectura.valor : null;
  const ids = useMemo(() => (deLoPrevisto ? [...new Set(deLoPrevisto.planVersions.flatMap((v) => (v.domain === 'TRAINING' ? [v.planVersionId] : [])))].sort() : null), [deLoPrevisto]);
  const planes = useLoIndicado(ficha, ids);
  const leidos = planes.lectura.tipo === 'lista' ? planes.lectura.valor : null;
  const trabajo = useMemo(() => elTrabajo(lo.sesiones, leidos ? deLoPrevisto : null, leidos ?? SIN_PLANES, hoy), [lo, deLoPrevisto, leidos, hoy]);
  const susIds = useMemo(() => [...new Set(trabajo.casillas.flatMap((c) => c.ejercicios.flatMap((e) => [e.exerciseId, e.hizo?.exerciseId ?? null])).filter((x) => x !== null))].sort(), [trabajo]);
  const fichas = useLosEjercicios(token, susIds, sesionPerdida);
  const movimientos = useLosMovimientos(token, sesionPerdida, true);
  const [elegidas, setElegidas] = useState<QueSemanas>('todas');
  const cuales = typeof elegidas === 'number' && elegidas >= trabajo.semanas.length ? 'todas' : elegidas;
  const miradas = useMemo(() => cualesSon(cuales, trabajo.semanas.length), [cuales, trabajo.semanas.length]);
  const arriba = useMemo(() => losDatosDeArriba(trabajo), [trabajo]);

  const falla = previsto.lectura.tipo === 'falla' ? previsto.lectura.motivo : planes.lectura.tipo === 'falla' ? planes.lectura.motivo : null;
  const esperando = !falla && !leidos;
  const releer = () => (previsto.lectura.tipo === 'falla' ? previsto.releer() : planes.releer());
  const sinLeer = trabajo.versionesSinLeer;
  const versiones = sinLeer > 0 ? <Falla texto={`No se pudo leer ${sinLeer === 1 ? 'una versión' : `${numero(sinLeer)} versiones`} de su plan: de esas semanas se ve lo que registró, y falta lo que no.`} reintentar={() => planes.releer(true)} /> : null;
  if (versiones && trabajo.casillas.length === 0) return versiones;
  if (!esperando && trabajo.casillas.length === 0) return <p className="be-vacio">No hay sesiones registradas ni previstas en las últimas doce semanas.</p>;
  return (
    <div className="be-trabajo">
      <Arriba datos={arriba} trabajo={trabajo} lo={lo} />
      {falla ? <Falla texto={textoDelPorQue(falla, 'lo que tenía planificado')} reintentar={releer} /> : null}
      {versiones}
      {fichas.estado === 'falla' ? <Falla texto={textoDelPorQue(fichas.motivo ?? 'OTRO', 'las fotos y los músculos de sus ejercicios')} reintentar={fichas.releer} /> : null}
      {movimientos.motivo ? <Falla texto={textoDelPorQue(movimientos.motivo, 'qué movimiento es cada ejercicio')} reintentar={movimientos.releer} /> : null}
      <CuantoHizo trabajo={trabajo} movimientos={movimientos.deCada} cuales={cuales} miradas={miradas} alMirar={setElegidas} fichas={fichas} alAbrir={alAbrirElEjercicio} />
      {trabajo.sinLeer > 0 && !versiones ? <p className="be-nota">De {trabajo.sinLeer === 1 ? 'una sesión prevista' : `${numero(trabajo.sinLeer)} sesiones previstas`} no se pudo leer qué tenía: no {trabajo.sinLeer === 1 ? 'está' : 'están'} en lo planificado.</p> : null}
      {trabajo.sinSaberCual ? <p className="be-nota">{trabajo.sinSaberCual === 'el-de-hoy' ? 'Su plan cambia de una semana a otra y no tiene días puestos' : 'Una versión anterior de su plan cambiaba de una semana a otra y no tenía días puestos'}: no se sabe qué semana tocaba, y las sesiones que no registró no están en lo planificado.</p> : null}
      <LosMusculos trabajo={trabajo} cuales={cuales} miradas={miradas} alMirar={setElegidas} fichas={fichas} esperando={esperando || fichas.estado === 'cargando'} alAbrir={alAbrirElEjercicio} />
      <ElEsfuerzo trabajo={trabajo} movimientos={movimientos.deCada} miradas={miradas} notacion={lo.notacion} />
    </div>
  );
}

// ─── Los datos de arriba ──────────────────────────────────────────────────────────────────────

const UNIDAD: Readonly<Record<QueSeSuma, string>> = { kilos: 'kg', series: '', repeticiones: 'rep.' };

function Arriba({ datos: { porSemana, semanas, seriesDelPlan, sesiones, rir }, trabajo, lo }: { datos: LosDatosDeArriba; trabajo: ElTrabajo; lo: LoHecho }) {
  const indicado = indicadoEnPalabras(trabajo.rirIndicado.filter((x) => x.semana >= trabajo.semanas.length - semanas), lo.notacion);
  const ultimas = semanas === 1 ? 'Esta semana' : `Las últimas ${enLetras(semanas)} semanas`;
  return (
    <section className="be-trabajo__arriba" aria-labelledby="trabajo-ultimas">
      <h2 id="trabajo-ultimas">
        {ultimas}
        {porSemana.series.antes === null ? '' : `, contra las ${enLetras(LAS_ULTIMAS)} primeras de estas ${enLetras(trabajo.semanas.length)}`}
      </h2>
      <dl className="be-trabajo__datos">
        {QUE_SE_SUMA.map(({ valor, texto }) => {
          const { ahora, antes } = porSemana[valor];
          const [a, b] = [Math.round(ahora), antes === null ? null : Math.round(antes)];
          return (
            <div key={valor}>
              <dt>{texto} por semana</dt>
              <dd>
                {numero(a)}
                <small>{valor === 'series' ? (seriesDelPlan === null ? '' : ` indicadas ${numero(Math.round(seriesDelPlan))}`) : ` ${UNIDAD[valor]}`}</small>
              </dd>
              <dd className="be-nota">
                {b === null ? null : a === b ? (
                  'igual que en las primeras'
                ) : (
                  <>
                    <span className="be-trabajo__va" data-va={a > b ? 'mas' : 'menos'}>
                      <Icono nombre="abajo" tamano={15} />
                    </span>
                    {numero(b)} en las primeras
                  </>
                )}
              </dd>
            </div>
          );
        })}
        <div>
          <dt>Sesiones</dt>
          <dd>
            {numero(sesiones.hechas)}
            <small>{sesiones.previstas === null ? '' : ` de ${numero(sesiones.previstas)} previstas`}</small>
          </dd>
          {sesiones.deMas > 0 ? <dd className="be-nota">y {numero(sesiones.deMas)} de más</dd> : null}
        </div>
        <div>
          <dt>{lo.notacion}, en promedio</dt>
          <dd data-falta={rir ? undefined : ''}>
            {rir ? unaCifra(enSuNotacion(rir.promedio, lo.notacion)) : 'Sin anotar'}
            <small>{indicado ? ` indicado ${indicado}` : ''}</small>
          </dd>
          {rir ? <dd className="be-nota">de {rir.series === 1 ? 'una serie' : `${numero(rir.series)} series`}</dd> : null}
        </div>
      </dl>
    </section>
  );
}

// ─── Cuánto hizo, semana por semana ───────────────────────────────────────────────────────────

const PARTE_DE_QUE: Readonly<Record<QueSeSuma, string>> = {
  kilos: 'La carga como la anotó, por las repeticiones: si son dos mancuernas y anotó el peso de una, cuenta una. Lo que hace sin carga no suma.',
  series: 'Sin las aproximaciones. La raya es lo que pedía el plan esa semana.',
  repeticiones: 'Las que anotó en cada serie. Lo que hace por tiempo no suma.',
};

function CuantoHizo({ trabajo, movimientos, cuales, miradas, alMirar, fichas, alAbrir }: { trabajo: ElTrabajo; movimientos: MovimientoDeCadaUno | null; cuales: QueSemanas; miradas: ReadonlySet<number>; alMirar: (que: QueSemanas) => void; fichas: LosEjercicios; alAbrir: (clave: string) => void }) {
  const { semanas, series, casillas, aMedias } = trabajo;
  const [que, setQue] = useState<QueSeSuma>('kilos');
  /** El ejercicio de la lista por el que se pasa: se ve cuánto puso en cada columna. */
  const [pasando, setPasando] = useState<string | null>(null);
  const [todos, setTodos] = useState(false);
  const columnas = useMemo(() => columnasDelTrabajo(series, semanas.length, que, movimientos), [series, semanas.length, que, movimientos]);
  const nombres = losMovimientos(columnas);
  // De una semana a medias no se dibuja la raya: sería más baja que lo que pedía el plan.
  const pide = useMemo(() => semanas.map((_, i) => (aMedias.has(i) ? 0 : contar(casillas.filter((c) => c.semana === i && c.prevista)).pide)), [semanas, casillas, aMedias]);
  const suyas = pasando ? series.filter((s) => s.clave === pasando) : [];
  const suMovimiento = suyas[0] ? movimientoDe(suyas[0].exerciseId, movimientos) : null;
  const lista = useMemo(() => loDeCadaEjercicio(series, miradas, que), [series, miradas, que]);
  const maximo = Math.max(1, ...columnas.map((c) => c.total), ...(que === 'series' ? pide : []));
  const elMayor = columnas.reduce((m, c, i) => (c.total > columnas[m]!.total ? i : m), 0);
  const total = sumar(series.filter((s) => miradas.has(s.semana)), que) / miradas.size;
  const una = typeof cuales === 'number' ? semanas[cuales]! : null;
  const enPalabras = `${numero(Math.round(total))}${que === 'kilos' ? '\u00a0kg' : que === 'series' ? ' series' : ' repeticiones'}`;
  return (
    <section className="be-trabajo__cuanto" aria-labelledby="trabajo-cuanto">
      <div className="be-trabajo__dibujo">
        <header className="be-trabajo__cabeza">
          <h2 id="trabajo-cuanto">Cuánto trabajo hizo, semana por semana</h2>
          <Segmento etiqueta="Qué se suma" valor={que} opciones={QUE_SE_SUMA} alElegir={setQue} />
        </header>
        <p className="be-nota">{PARTE_DE_QUE[que]}</p>
        <ol className="be-trabajo__columnas" data-pasando={pasando ? '' : undefined}>
          {columnas.map((c, i) => {
            const suyo = pasando ? sumar(suyas.filter((s) => s.semana === i), que) : 0;
            const dice = numero(Math.round(pasando ? suyo : c.total));
            return (
              <li key={semanas[i]!.desde}>
                <button type="button" aria-pressed={cuales === i} data-otra={miradas.has(i) ? undefined : ''} data-dice={i === elMayor || i === columnas.length - 1 || cuales === i ? '' : undefined} onClick={() => alMirar(cuales === i ? 'todas' : i)}>
                  <span className="visualmente-oculto">Semana del {diaCivil(semanas[i]!.desde)}: </span>
                  <span className="be-trabajo__columna">
                    <b>{c.total === 0 ? <span className="visualmente-oculto">sin series registradas</span> : dice}</b>
                    <span className="be-trabajo__pila" style={conVariables({ '--alto': c.total / maximo })} aria-hidden="true">
                      {[...c.partes].reverse().map((p) => (p.valor > 0 ? <i key={p.clave} className="be-en-punta" data-movimiento={p.clave} style={conVariables({ '--parte': p.valor / c.total, '--suyo': pasando && p.clave === suMovimiento ? suyo / p.valor : 0 })} /> : null))}
                    </span>
                    {que === 'series' && pide[i]! > 0 ? <i className="be-trabajo__plan" style={conVariables({ '--alto': pide[i]! / maximo })} aria-hidden="true" /> : null}
                  </span>
                  {que === 'series' && pide[i]! > 0 ? <span className="visualmente-oculto"> de {unaCifra(pide[i]!)} planificadas</span> : null}
                  <time dateTime={semanas[i]!.desde} aria-hidden="true">
                    {diaYMesCivil(semanas[i]!.desde)}
                  </time>
                </button>
              </li>
            );
          })}
        </ol>
        {movimientos && nombres.length > 1 ? (
          <ul className="be-trabajo__clave" aria-label="Los colores, de abajo hacia arriba">
            {nombres.map((m) => (
              <li key={m.clave}>
                <i data-movimiento={m.clave} aria-hidden="true" />
                {m.nombre}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <aside className="be-trabajo__lista" aria-label="Lo que puso cada ejercicio">
        <header>
          <h3>{una ? `Semana del ${diaYMesCivil(una.desde)}` : cuales === 'ultimas' ? 'Por semana, en las últimas' : 'Una semana, en promedio'}</h3>
          <p className="be-nota" aria-live="polite">
            {enPalabras}
          </p>
          {una ? (
            <button type="button" className="be-redondo" aria-label="Volver a todas las semanas" onClick={() => alMirar('todas')}>
              <Icono nombre="cerrar" tamano={18} />
            </button>
          ) : null}
        </header>
        {lista.length === 0 ? <p className="be-nota">{una ? 'Esa semana no registró nada que se pueda sumar.' : 'Todavía no hay nada que sumar.'}</p> : null}
        <ul className="be-trabajo__ejercicios" onPointerLeave={() => setPasando(null)}>
          {(todos ? lista : lista.slice(0, LOS_PRIMEROS)).map((e) => (
            <li key={e.clave}>
              <button type="button" aria-haspopup="dialog" onClick={() => alAbrir(e.clave)} onPointerEnter={(x) => (x.pointerType === 'touch' ? undefined : setPasando(e.clave))} onFocus={(x) => (x.currentTarget.matches(':focus-visible') ? setPasando(e.clave) : undefined)} onBlur={() => setPasando(null)}>
                <Foto exerciseId={e.exerciseId} fichas={fichas} />
                <span>
                  {e.nombre}
                  <i data-movimiento={movimientoDe(e.exerciseId, movimientos)} style={conVariables({ '--parte': e.valor / lista[0]!.valor })} aria-hidden="true" />
                </span>
                <b>{que === 'kilos' ? numero(Math.round(e.valor)) : unaCifra(e.valor)}</b>
              </button>
            </li>
          ))}
        </ul>
        {lista.length > LOS_PRIMEROS ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-expanded={todos} onClick={() => setTodos(!todos)}>
            {todos ? 'Ver menos' : `Ver los ${numero(lista.length)}`}
          </button>
        ) : null}
      </aside>
    </section>
  );
}
