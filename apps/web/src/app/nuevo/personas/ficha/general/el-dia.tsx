'use client';

/**
 * Un día entero, al costado: lo que comió contra su objetivo, cada sesión con sus series al lado de lo indicado, lo demás que pasó y lo
 * que cargó en su app. «El anterior» y «El siguiente» son los días con algo anotado: los vacíos se saltean.
 */
import { cantidad, numero, opcionDeUnaComida, TIPOS_DE_EVENTO } from '@be/domain';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Enlace } from '../../../../../components/enlace';
import { Icono } from '../../../../../components/icono';
import { sumarDias } from '../../../../../lib/fecha-en-palabras';
import { useLosEjercicios } from '../../../datos/plantillas';
import { DIAS_DEL_TRAMO, tramosDe, useLaLinea, useLoQueComio, useLoQueEscribio, useSusSesiones, useSusTomas, type Tramo } from '../../../datos/seguimiento';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { FotoDelEjercicio } from '../../../piezas/foto';
import { conVariables } from '../../../piezas/variables';
import { Ventana } from '../../../piezas/ventana';
import { DibujoDelPlato } from '../../../plantillas/comidas/instrumentos';
import { AREA, type Area } from '../../lectura';
import { enUnaLista } from '../cabeza/lo-nuevo';
import { comoQuedo } from '../nutricion/registros';
import { useElPlan, useLoRegistrado } from '../nutricion/usar-lo-de-nutricion';
import { hrefDelDia } from '../rutas';
import { useFicha } from '../usar-ficha';
import { comidasDelDia, laSerie, loDemasDelDia, loIndicado, motivoDe, noQuiereDecir, sesionesSueltas, tituloDelDia, vecinosDe, type ComidaDelDia } from './dia';
import { tomasDe } from './antropometria';
import type { EjercicioHecho, Sesion } from './entrenamiento';
import { MACROS, type Muestra } from './mirada';
import { estadoDelDia, NOMBRE_DE_LA_MEDIDA, objetivoDe, valorDe } from './nutricion';
import { loQueEscribio, renglonesDeLoCargado } from './registro';
import './linea.css';
import { Rasgo, UnHecho } from './un-hecho';
import { useLoCargado, useLosDatos, type LosDatos } from './usar-datos';

export const LO_QUE_COMIO: readonly Muestra[] = [
  { area: 'nutricion', que: 'kcal' },
  { area: 'nutricion', que: 'macros' },
];
/** Hasta cuántos trimestres se busca otro día con algo anotado, para cada lado. */
const HASTA_DONDE = 4;
const CERCA = { atras: 0, adelante: 0 };
/** Lo que se ve en un día y no sale de sus comidas, sus sesiones ni sus tomas: una revisión, un plan, un formulario. */
const LO_DEMAS = TIPOS_DE_EVENTO.filter((t) => t !== 'MEAL_RECORDED' && t !== 'TRAINING_SESSION_RECORDED' && t !== 'ANTHROPOMETRIC_EVALUATION_RECORDED').join(',');
const COMO_FUE: Readonly<Record<Sesion['como'], string | null>> = { hecha: null, 'con-cambios': 'La hizo con cambios', 'no-realizada': 'Avisó que no la hizo' };

export function ElDia({ dia, alIr, alCerrar, alSalir }: { dia: string; alIr: (dia: string) => void; alCerrar: () => void; /** Antes de abrir otra ventana de la ficha: se cierra también lo que hay debajo. */ alSalir: () => void }) {
  const ficha = useFicha();
  const { hoy, vuelta, areas } = ficha;
  const rango = useMemo(() => ({ desde: dia, hasta: dia }), [dia]);
  const { lectura, releer } = useLaLinea(ficha, rango, null, vuelta);
  const datos = useLosDatos(rango, LO_QUE_COMIO);
  const vecinos = useLosVecinos(dia);
  const entradas = lectura.tipo === 'lista' ? lectura.valor.entradas : [];
  const comidas = comidasDelDia(entradas);
  const sesiones = datos.sesiones.filter((s) => s.dia === dia);
  const demas = loDemasDelDia(entradas);
  const come = areas.includes('nutricion');
  const entrena = areas.includes('entrenamiento');
  const leyendo = lectura.tipo === 'cargando' || (entrena && datos.comoEntreno.leyendo);
  // Mientras se leen las series no se sabe cuáles quedan sueltas.
  const sueltas = entrena && !datos.comoEntreno.leyendo ? sesionesSueltas(entradas, sesiones.map((s) => s.id)) : [];
  const nada = !leyendo && lectura.tipo === 'lista' && entradas.length === 0 && sesiones.length === 0 && !datos.comoEntreno.falla;
  const ir = (a: string) => {
    vecinos.deNuevo();
    alIr(a);
  };
  return (
    <div className="be-leer-cajon">
      <Ventana
        titulo={tituloDelDia(dia, hoy)}
        bajada={dia === hoy ? 'Hoy: el día sigue en curso.' : null}
        ancho="cajon"
        queMuestra={dia}
        alCerrar={alCerrar}
        pie={
          vecinos.reintentar ? (
            <Falla texto="No pudimos buscar los días de al lado." reintentar={vecinos.reintentar} />
          ) : (
            <>
              <Vecino texto="El anterior" icono="izquierda" dia={vecinos.antes} buscando={vecinos.buscandoAntes} ir={ir} />
              <Vecino texto="El siguiente" icono="derecha" dia={vecinos.despues} buscando={vecinos.buscandoDespues} ir={ir} />
            </>
          )
        }
      >
        <div className="be-el-dia">
          {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'lo de ese día')} reintentar={() => releer()} /> : null}
          {come && comidas.length > 0 ? (
            <Parte area="nutricion" href={hrefDelDia(ficha.id, 'nutricion', dia)}>
              <LoQueSumo dia={dia} datos={datos} />
              <SusComidas dia={dia} comidas={comidas} />
            </Parte>
          ) : null}
          {entrena && datos.comoEntreno.falla ? <Falla texto={textoDelPorQue(datos.comoEntreno.falla.motivo, 'sus sesiones')} reintentar={datos.comoEntreno.reintentar} /> : null}
          {sesiones.length + sueltas.length > 0 ? (
            <Parte area="entrenamiento" href={hrefDelDia(ficha.id, 'entrenamiento', dia)}>
              {sesiones.map((s) => (
                <UnaSesion key={s.id} sesion={s} motivo={motivoDe(entradas, s.id)} />
              ))}
              {sueltas.map((e) => (
                <UnHecho key={e.timelineEntryId} hecho={e} alSalir={alSalir} />
              ))}
            </Parte>
          ) : null}
          {demas.length > 0 ? (
            <section>
              <h3>Además</h3>
              {demas.map((e) => (
                <UnHecho key={e.timelineEntryId} hecho={e} alSalir={alSalir} />
              ))}
            </section>
          ) : null}
          {leyendo ? <span className="be-espera be-tiempo__espera" role="status" aria-label="Leyendo lo de ese día" /> : null}
          <LoQueCargo dia={dia} sinNadaMas={nada} />
        </div>
      </Ventana>
    </div>
  );
}

function Parte({ area, href, children }: { area: Area; href: string; children: ReactNode }) {
  return (
    <section data-tono={area}>
      <header>
        <h3>{AREA[area].nombre}</h3>
        <Enlace href={href} className="be-boton be-boton--secundario be-boton--compacto">
          Abrir en {AREA[area].nombre}
        </Enlace>
      </header>
      {children}
    </section>
  );
}

/** Cada comida con su plato, y las del plan de ese día que quedaron sin anotar. */
function SusComidas({ dia, comidas }: { dia: string; comidas: readonly ComidaDelDia[] }) {
  const { hoy } = useFicha();
  const plan = useElPlan();
  const { dias } = useLoRegistrado(useMemo(() => ({ desde: dia, hasta: dia }), [dia]));
  const sinAnotar = (dias[0]?.filas ?? []).filter((f) => f.comida !== null && ['sin-anotar', 'por-ahora'].includes(comoQuedo(f, hoy))).map((f) => f.comida!);
  return (
    <>
      <ul>
        {comidas.map((c) => {
          const elegida = opcionDeUnaComida(c.entrada);
          const opcion = elegida ? plan.laQueSeLlama(c.nombre, elegida) : null;
          return (
            <li key={c.entrada.timelineEntryId} data-anulada={c.entrada.state === 'ANNULLED' ? '' : undefined}>
              <DibujoDelPlato opcion={opcion ?? { grupos: [] }} foto={opcion ? plan.fotoDe(opcion) : null} grande />
              <span>
                {c.nombre}
                {c.que ? <small>{c.que}</small> : null}
                {c.rasgos.map((r) => (
                  <Rasgo key={r} rasgo={r} />
                ))}
              </span>
              <b>{c.kcal ?? <small>sin calcular</small>}</b>
            </li>
          );
        })}
      </ul>
      {sinAnotar.length > 0 ? <p className="be-nota">{`${dia === hoy ? 'Todavía sin anotar' : 'Sin anotar'}: ${enUnaLista(sinAnotar)}.`}</p> : null}
    </>
  );
}

/** Las calorías y los tres macros de ese día, contra el objetivo que regía. */
export function LoQueSumo({ dia, datos: { comido, comoComio } }: { dia: string; datos: LosDatos }) {
  const falla = [comoComio.kcal, ...MACROS.map((m) => comoComio[m])].find((c) => c.falla);
  if (falla?.falla) return <Falla texto={textoDelPorQue(falla.falla.motivo, 'las cantidades de ese día')} reintentar={falla.reintentar} />;
  const punto = comido.kcal.porDia.get(dia);
  if (!punto) return comoComio.kcal.leyendo ? <span className="be-espera be-tiempo__espera" role="status" aria-label="Leyendo las cantidades de ese día" /> : null;
  if (punto.value === null) return <p className="be-nota">Registró qué comió y no cuánto: no hay calorías para sumar.</p>;
  const objetivo = objetivoDe(comido.kcal, dia);
  return (
    <div className="be-el-dia__suma">
      <p>
        <strong>{valorDe('kcal', punto.value)}</strong> kcal{objetivo === null ? '' : ` de ${valorDe('kcal', objetivo)}`}
        {estadoDelDia(punto) === 'parte' ? <small>Es un subtotal: falta la cantidad de alguna comida.</small> : null}
      </p>
      <dl>
        {MACROS.map((m) => {
          const suyo = comido[m].porDia.get(dia)?.value ?? null;
          const meta = objetivoDe(comido[m], dia);
          return (
            <div key={m} data-tono={m}>
              <dt>{NOMBRE_DE_LA_MEDIDA[m]}</dt>
              <dd>
                {suyo !== null ? `${valorDe(m, suyo)} g` : comoComio[m].leyendo ? 'Leyendo…' : 'Sin dato'}
                {suyo !== null && meta !== null ? <small> de {valorDe(m, meta)}</small> : null}
              </dd>
              {suyo !== null && meta ? <i aria-hidden="true" style={conVariables({ '--parte': Math.min(1, suyo / meta) })} /> : null}
            </div>
          );
        })}
      </dl>
    </div>
  );
}

function UnaSesion({ sesion: s, motivo }: { sesion: Sesion; motivo: string | null }) {
  const { token, sesionPerdida } = useFicha();
  const fichas = useLosEjercicios(token, useMemo(() => s.ejercicios.map((e) => e.id), [s.ejercicios]), sesionPerdida);
  const como = COMO_FUE[s.como];
  return (
    <div className="be-el-dia__sesion">
      <h4>{s.nombre}</h4>
      {como || motivo ? <p className="be-nota">{[como, motivo ? `«${motivo}»` : null].filter(Boolean).join(': ')}</p> : null}
      {s.contado ? <p>«{s.contado}»</p> : null}
      <ul>
        {s.ejercicios.map((e, i) => (
          <li key={`${e.id}-${i}`}>
            <FotoDelEjercicio token={token} sesionPerdida={sesionPerdida} ficha={fichas.ficha(e.id)} />
            <div>
              <p>{e.nombre}</p>
              {e.enLugarDe ? <p className="be-nota">En lugar de {e.enLugarDe}</p> : null}
              {e.contado ? <p>«{e.contado}»</p> : null}
              {e.series.length === 0 ? (
                e.contado || s.como === 'no-realizada' ? null : (
                  <p className="be-nota">No anotó las series.</p>
                )
              ) : (
                <ol>
                  {e.series.map((x) => (
                    <li key={x.numero}>
                      {laSerie(x)}
                      {x.rir === null ? null : <small>RIR {numero(x.rir)}</small>}
                    </li>
                  ))}
                </ol>
              )}
              {s.como === 'no-realizada' ? null : <Indicado de={e} />}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** De uno que cambió por otro, lo indicado era para el que decía el plan. */
function Indicado({ de: { delPlan } }: { de: EjercicioHecho }) {
  const dice = delPlan ? loIndicado(delPlan) : 'No estaba en el plan de ese día.';
  return dice ? <p className="be-nota">{dice}</p> : null;
}

/** Lo que cargó en su app ese día y lo que escribió; y, si de ese día no hay nada de nada, eso. */
function LoQueCargo({ dia, sinNadaMas }: { dia: string; sinNadaMas: boolean }) {
  const ficha = useFicha();
  const { hoy, vuelta, areas } = ficha;
  const rango = useMemo(() => ({ desde: dia, hasta: dia }), [dia]);
  const { dias, como } = useLoCargado(rango);
  const notas = useLoQueEscribio(ficha, useMemo(() => (areas.includes('entrenamiento') ? tramosDe({ desde: dia, hasta: dia }, hoy) : null), [areas, dia, hoy]), vuelta);
  const elDia = dias.find((d) => d.date === dia);
  const renglones = elDia ? renglonesDeLoCargado([elDia], rango, hoy, dia).filter((r) => r.valor !== 'Sin dato') : [];
  const escrito = loQueEscribio(notas.tramos.flatMap((t) => t.valor), elDia ? [elDia] : []).filter((e) => e.dia === dia);
  const leyendo = como.leyendo || notas.leyendo;
  if (como.falla || notas.falla) {
    return (
      <Falla
        texto={textoDelPorQue((como.falla ?? notas.falla)!.motivo, 'lo que cargó y escribió ese día')}
        reintentar={() => {
          if (como.falla) como.reintentar();
          if (notas.falla) notas.reintentar();
        }}
      />
    );
  }
  const peso = elDia?.weightKg ?? null;
  if (renglones.length === 0 && peso === null && escrito.length === 0) return sinNadaMas && !leyendo ? <p className="be-nota">Este día no hay nada anotado.{noQuiereDecir(areas)}</p> : null;
  return (
    <section>
      <h3>En su app</h3>
      {renglones.length > 0 || peso !== null ? (
        <dl className="be-el-dia__cargado">
          {renglones.map((r) => (
            <div key={r.dato}>
              <dt>{r.nombre}</dt>
              <dd>{r.valor}</dd>
            </div>
          ))}
          {peso !== null ? (
            <div>
              <dt>Peso, en su balanza</dt>
              <dd>{cantidad(peso, 'kg', 1)}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}
      {escrito.map((e) => (
        <blockquote key={e.clave}>
          «{e.texto}»<small>{e.donde === 'sesion' ? 'En su sesión' : 'En su día'}</small>
        </blockquote>
      ))}
    </section>
  );
}

// ─── Los días de al lado ──────────────────────────────────────────────────────────────────────

/**
 * El día con algo anotado más cercano, para cada lado: cualquier cosa de las que muestra un día. Todo se busca en los mismos trimestres:
 * si una parte llegara más lejos que otra, el más cercano podría no serlo. Si en lo leído no hay, se busca un trimestre más allá.
 */
function useLosVecinos(dia: string) {
  const ficha = useFicha();
  const { hoy, vuelta, areas } = ficha;
  const [hasta, setHasta] = useState(CERCA);
  const fin = sumarDias(dia, DIAS_DEL_TRAMO * hasta.adelante);
  const tramos = useMemo(() => tramosDe({ desde: sumarDias(dia, -DIAS_DEL_TRAMO * hasta.atras), hasta: fin < hoy ? fin : hoy }, hoy), [dia, hasta.atras, fin, hoy]);
  const comio = useLoQueComio(ficha, 'ENERGY', areas.includes('nutricion') ? tramos : null, vuelta);
  const entreno = useSusSesiones(ficha, areas.includes('entrenamiento') ? tramos : null, vuelta);
  const midio = useSusTomas(ficha, areas.includes('antropometria') ? tramos : null, vuelta);
  // De cada lado, el trimestre de la punta: en los del medio ya se buscó. Así ninguna pasa del año que da la API.
  const [primero, ultimo] = [tramos[0] ?? null, tramos.at(-1) ?? null];
  const deAntes = useMemo((): Tramo | null => (primero && primero.desde < dia ? { desde: primero.desde, hasta: primero.hasta < dia ? primero.hasta : sumarDias(dia, -1) } : null), [primero, dia]);
  const deDespues = useMemo((): Tramo | null => (ultimo && ultimo.hasta > dia ? { desde: ultimo.desde > dia ? ultimo.desde : sumarDias(dia, 1), hasta: ultimo.hasta } : null), [ultimo, dia]);
  const paso = useLaLinea(ficha, deAntes, LO_DEMAS, vuelta);
  const pasa = useLaLinea(ficha, deDespues, LO_DEMAS, vuelta);
  const cargo = useLoCargado(useMemo(() => (primero && ultimo ? { desde: primero.desde, hasta: ultimo.hasta } : null), [primero, ultimo]));
  const { antes, despues } = useMemo(
    () => vecinosDe([...[paso, pasa].flatMap(({ lectura }) => (lectura.tipo === 'lista' ? lectura.valor.entradas.map((e) => e.occurredDate) : [])), ...cargo.dias.map((d) => d.date), ...tomasDe(midio.tramos.map((t) => t.valor)).map((t) => t.dia), ...comio.tramos.flatMap((t) => t.valor?.recorded.points.map((p) => p.date) ?? []), ...entreno.tramos.flatMap((t) => t.valor.registeredExecutions.map((x) => x.date))].filter((d) => d <= hoy), dia),
    [comio.tramos, entreno.tramos, midio.tramos, paso, pasa, cargo.dias, dia, hoy],
  );
  const lasLineas = [deAntes ? paso : null, deDespues ? pasa : null].filter((p) => p !== null);
  // Mientras no se sepa si comparte lo que carga, tampoco se sabe si ese día hay algo.
  const leyendo = comio.leyendo || entreno.leyendo || midio.leyendo || cargo.como.leyendo || (cargo.comparte === null && !cargo.como.falla) || lasLineas.some((p) => p.lectura.tipo === 'cargando');
  const fallo = [...[comio, entreno, midio, cargo.como].filter((p) => p.falla !== null), ...lasLineas.filter((p) => p.lectura.tipo === 'falla').map((p) => ({ reintentar: () => p.releer() }))];
  const masAtras = fallo.length === 0 && antes === null && hasta.atras < HASTA_DONDE;
  const masAdelante = fallo.length === 0 && despues === null && fin < hoy && hasta.adelante < HASTA_DONDE;
  useEffect(() => {
    if (leyendo || (!masAtras && !masAdelante)) return;
    setHasta((h) => ({ atras: h.atras + (masAtras ? 1 : 0), adelante: h.adelante + (masAdelante ? 1 : 0) }));
  }, [leyendo, masAtras, masAdelante]);
  return { antes, despues, buscandoAntes: antes === null && (leyendo || masAtras), buscandoDespues: despues === null && (leyendo || masAdelante), deNuevo: () => setHasta(CERCA), reintentar: fallo.length > 0 ? () => fallo.forEach((p) => p.reintentar()) : null };
}

function Vecino({ texto, icono, dia, buscando, ir }: { texto: string; icono: 'izquierda' | 'derecha'; dia: string | null; buscando: boolean; ir: (dia: string) => void }) {
  if (dia === null && !buscando) return <p className="be-nota">{icono === 'izquierda' ? 'Antes no hay nada anotado en un año.' : 'Después no hay nada anotado.'}</p>;
  return (
    <button type="button" className="be-boton be-boton--secundario" disabled={dia === null} onClick={() => dia && ir(dia)}>
      {icono === 'izquierda' ? <Icono nombre={icono} tamano={18} /> : null}
      {texto}
      {icono === 'derecha' ? <Icono nombre={icono} tamano={18} /> : null}
    </button>
  );
}
