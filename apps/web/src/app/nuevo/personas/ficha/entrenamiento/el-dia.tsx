'use client';

/**
 * Un día de entrenamiento, al costado: cada ejercicio con lo que hizo al lado de lo indicado, lo que contó al terminar y cuánto duró.
 * - **«El anterior» y «El siguiente»** son los días con una sesión registrada: los vacíos se saltean.
 * - **Se compara diciendo dónde quedó,** no si está bien; y si lo indicado no se pudo leer, se dice.
 * - **Lo que hizo fuera del plan** va al final y aparte: no es una sesión.
 * - **Los descansos y el registro original** se abren aparte: son otra lectura de lo mismo.
 */
import { duracionParaMostrar, identidadDeVersiones, numero, numerosEfectivos, registroVigente, textoDeDescanso, textoDelEsfuerzo, textoDelEsfuerzoDeLaSesion, type Actividad, type EjecucionDeEntrenamiento, type RegistroDeEjecucion, type TiemposDeSesion } from '@be/domain';
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Enlace } from '../../../../../components/enlace';
import { Icono } from '../../../../../components/icono';
import { diaDelAnioEnCurso, fecha, horaEnZona } from '../../../../../lib/formato';
import { useLoIndicado, useLoQueAcompana, useLosTiempos, useOtrasActividades, type LoQueAcompana } from '../../../datos/entrenamiento';
import { useLosEjercicios, type LosEjercicios } from '../../../datos/plantillas';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { FotoDelEjercicio } from '../../../piezas/foto';
import { Parte } from '../../../piezas/parte';
import { Ventana } from '../../../piezas/ventana';
import { laSerie, tituloDelDia, vecinosDe } from '../general/dia';
import { hrefDeFicha } from '../rutas';
import { useFicha } from '../usar-ficha';
import { cuantoDuro, ejerciciosDelDia, enQueSeAparto, lasAclaraciones, type EjercicioDelDia } from './dia';
import { enPalabras } from './fuera-del-plan';
import { losCambios, type Cambio, type SesionHecha } from './lectura';
import { cuantasDeCuantas, enLaLista, type SesionEnLaLista } from './las-sesiones';
import { LasSeries, tieneSeries } from './series';
import type { LoHecho } from './usar-lo-hecho';

const NADA: ReadonlyMap<string, null> = new Map();
const NINGUNA: readonly Actividad[] = [];

export function ElDiaAbierto({ lo, dia, alIr, alAbrirElEjercicio, alCerrar }: { lo: LoHecho; dia: string; alIr: (dia: string) => void; alAbrirElEjercicio: (clave: string) => void; alCerrar: () => void }) {
  const { token, id, sesionPerdida, hoy } = useFicha();
  const quien = { token, id, sesionPerdida };
  const suyas = useMemo(() => [...(lo.porDia.get(dia) ?? [])].reverse(), [lo, dia]);
  const planes = useMemo(() => (suyas.length > 0 ? [...new Set(suyas.map((s) => s.planId))].sort() : null), [suyas]);
  const indicado = useLoIndicado(quien, planes);
  const acompana = useLoQueAcompana(quien, lo.desde, lo.hasta, suyas.length > 0);
  const fichas = useLosEjercicios(token, useMemo(() => suyas.flatMap((s) => s.ejercicios.flatMap((e) => (e.exerciseId ? [e.exerciseId] : []))), [suyas]), sesionPerdida);
  const deCadaVersion = indicado.lectura.tipo === 'lista' ? indicado.lectura.valor : NADA;
  const enOrden = useMemo(() => enLaLista({ ejecuciones: lo.ejecuciones.filter((x) => x.date === dia), sesiones: suyas }, deCadaVersion, lo.notacion), [lo, dia, suyas, deCadaVersion]);
  const cambios = useMemo(() => losCambios(lo.sesiones), [lo]);
  const fuera = useOtrasActividades(quien, lo.desde, lo.hasta);
  const actividades = fuera.lectura.tipo === 'lista' ? fuera.lectura.valor : NINGUNA;
  const deEseDia = actividades.filter((a) => a.date === dia);
  const vecinos = useMemo(() => vecinosDe(new Set([...lo.porDia.keys(), ...actividades.map((a) => a.date)]), dia), [lo, dia, actividades]);
  const sinLoIndicado = indicado.lectura.tipo === 'falla' || (indicado.lectura.tipo === 'lista' && [...deCadaVersion.values()].some((p) => p === null));
  return (
    <div className="be-leer-cajon">
      <Ventana
        titulo={tituloDelDia(dia, hoy)}
        bajada={dia === hoy ? 'Hoy: el día sigue en curso.' : null}
        ancho="cajon"
        queMuestra={dia}
        enLaDireccion
        alCerrar={alCerrar}
        pie={
          <>
            <button type="button" className="be-boton be-boton--secundario" disabled={vecinos.antes === null} onClick={() => vecinos.antes && alIr(vecinos.antes)}>
              <Icono nombre="izquierda" tamano={18} />
              El anterior
            </button>
            <button type="button" className="be-boton be-boton--secundario" disabled={vecinos.despues === null} onClick={() => vecinos.despues && alIr(vecinos.despues)}>
              El siguiente
              <Icono nombre="derecha" tamano={18} />
            </button>
          </>
        }
      >
        <div className="be-entreno-dia">
          {suyas.length === 0 && fuera.lectura.tipo === 'cargando' ? <span className="be-espera be-entreno-sesiones__espera" role="status" aria-label="Leyendo ese día" /> : null}
          {suyas.length === 0 && deEseDia.length === 0 && fuera.lectura.tipo === 'lista' ? <p className="be-vacio">Este día no registró ninguna sesión. No quiere decir que no haya entrenado.</p> : null}
          {sinLoIndicado ? <Falla texto="No se pudo leer todo lo que estaba indicado: faltan la carga y el esfuerzo, y no se compara." reintentar={() => indicado.releer()} /> : null}
          {fuera.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(fuera.lectura.motivo, 'lo que hizo fuera del plan')} reintentar={() => fuera.releer()} /> : null}
          {fichas.estado === 'falla' ? <Falla texto={textoDelPorQue(fichas.motivo ?? 'OTRO', 'las fotos de sus ejercicios')} reintentar={fichas.releer} /> : null}
          {enOrden.map((una) => (
            <UnaSesion key={una.sesion.id} lo={lo} una={una} acompana={acompana.lectura.tipo === 'lista' ? acompana.lectura.valor : null} sinLeerLoQueConto={acompana.lectura.tipo === 'falla' ? () => acompana.releer() : null} fichas={fichas} cambios={cambios} alAbrirElEjercicio={alAbrirElEjercicio} />
          ))}
          {deEseDia.length > 0 ? <FueraDelPlan suyas={deEseDia} /> : null}
          {suyas.some((s) => s.hecha) ? (
            <Enlace href={hrefDeFicha(id, 'entrenamiento', null, { cuerpo: dia })} className="be-boton be-boton--secundario be-entreno-dia__cuerpo">
              Verlo sobre el cuerpo
            </Enlace>
          ) : null}
        </div>
      </Ventana>
    </div>
  );
}

function FueraDelPlan({ suyas }: { suyas: readonly Actividad[] }) {
  return (
    <section className="be-entreno-dia__sesion">
      <header>
        <h3>Fuera del plan</h3>
        <p className="be-nota">No suma a sus sesiones ni a sus series.</p>
      </header>
      <ul className="be-entreno-fuera">
        {suyas.map(enPalabras).map((a) => (
          <li key={a.id}>
            <i className="be-entreno-fuera__icono">
              <Icono nombre="reloj" tamano={20} />
            </i>
            <div>
              <strong>{a.nombre}</strong>
              <small>{a.duro}</small>
              <small>Cuánto le costó: {a.costo ?? 'sin dato'}</small>
              {a.nota ? <p>«{a.nota}»</p> : null}
              {a.corregida ? <small>La corrigió después de anotarla.</small> : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function UnaSesion({ lo, una, acompana, sinLeerLoQueConto, fichas, cambios, alAbrirElEjercicio }: { lo: LoHecho; una: SesionEnLaLista; acompana: LoQueAcompana | null; sinLeerLoQueConto: (() => void) | null; fichas: LosEjercicios; cambios: ReadonlyMap<string, Cambio>; alAbrirElEjercicio: (clave: string) => void }) {
  const { sesion: s, fila } = una;
  const { token, id, sesionPerdida } = useFicha();
  const x = lo.ejecuciones.find((e) => e.executionId === s.id)!;
  const versiones = useMemo(() => identidadDeVersiones(lo.ejecuciones), [lo]);
  const ejercicios = useMemo(() => ejerciciosDelDia(x, s, fila, versiones), [x, s, fila, versiones]);
  const tiempos = useLosTiempos({ token, id, sesionPerdida }, s.hecha ? s.id : null);
  const deLosTiempos = tiempos.lectura.tipo === 'lista' ? tiempos.lectura.valor : null;
  const version = lo.numeroDe.get(s.planId);
  const cuantas = cuantasDeCuantas(una);
  return (
    <section className="be-entreno-dia__sesion">
      <header>
        <h3>{s.nombre}</h3>
        <p className="be-nota">{[cuantas, `a las ${horaEnZona(s.ocurrio, x.timeZone)}`, version ? `versión ${numero(version)} del plan` : null].filter(Boolean).join(', ')}</p>
      </header>
      <LoQueConto x={x} una={una} acompana={acompana} tiempos={deLosTiempos} />
      {sinLeerLoQueConto ? <Falla texto="No se pudo leer lo que contó al terminar." reintentar={sinLeerLoQueConto} /> : null}
      {tiempos.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(tiempos.lectura.motivo, 'cuánto duró')} reintentar={() => tiempos.releer()} /> : null}
      <ul className="be-entreno-dia__ejercicios">
        {ejercicios.map((e) => (
          <UnEjercicio key={e.hecho.prescriptionId} de={e} sesion={s} notacion={lo.notacion} fichas={fichas} cambio={cambios.get(`${s.id}|${e.hecho.prescriptionId}`) ?? null} alAbrir={alAbrirElEjercicio} />
        ))}
      </ul>
      {deLosTiempos && deLosTiempos.rests.length + deLosTiempos.exercises.length > 0 ? (
        <AlAbrir titulo="Descansos y tiempos">
          <LosTiempos x={x} tiempos={deLosTiempos} ejercicios={ejercicios} />
        </AlAbrir>
      ) : null}
      {x.corrections.length > 0 ? (
        <AlAbrir titulo="El registro original y sus correcciones">
          <LasCorrecciones x={x} lo={lo} />
        </AlAbrir>
      ) : null}
    </section>
  );
}

/** Lo que dijo de la sesión entera: si no la hizo o la cambió, lo que escribió, cuánto le costó y cuánto duró. */
function LoQueConto({ x, una: { sesion: s, fila }, acompana, tiempos }: { x: EjecucionDeEntrenamiento; una: SesionEnLaLista; acompana: LoQueAcompana | null; tiempos: TiemposDeSesion | null }) {
  const { hoy } = useFicha();
  const notas = acompana?.notas?.get(s.id) ?? [];
  const esfuerzo = acompana?.esfuerzos?.get(s.id) ?? null;
  const como = s.noPudo ? 'Avisó que no pudo' : !s.hecha ? 'Tiene correcciones que se contradicen: no se sabe cuál vale' : fila.conDesvioONoRealizada ? 'La hizo con cambios' : null;
  const duro = tiempos ? cuantoDuro(tiempos) : null;
  const datos = [
    ...(esfuerzo ? [{ nombre: 'Cuánto le costó', valor: `${numero(esfuerzo.rating)} de 10, ${textoDelEsfuerzoDeLaSesion(esfuerzo.rating).toLocaleLowerCase('es')}` }] : []),
    ...(duro ? [{ nombre: 'Según el reloj de la app', valor: duro }] : esfuerzo?.durationMinutes ? [{ nombre: 'Cuánto duró', valor: `${numero(esfuerzo.durationMinutes)} minutos` }] : []),
  ];
  return (
    <>
      {como ? <p>{s.motivo ? `${como}: «${s.motivo}»` : `${como}.`}</p> : null}
      {fila.resumenDeLaSesion ? <blockquote>«{fila.resumenDeLaSesion}»</blockquote> : null}
      {notas.map((n) => (
        <blockquote key={n.noteId}>
          «{n.text}»<small>Lo escribió al terminar{cuandoFue(n.recordedAt, x, hoy)}</small>
        </blockquote>
      ))}
      {acompana && acompana.notas === null ? <p className="be-nota">No se pudo leer si escribió algo.</p> : null}
      {acompana && acompana.esfuerzos === null ? <p className="be-nota">No se pudo leer cuánto le costó.</p> : null}
      {datos.length > 0 ? (
        <dl className="be-datos">
          {datos.map((d) => (
            <div key={d.nombre}>
              <dt>{d.nombre}</dt>
              <dd>{d.valor}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </>
  );
}
/** «, a las 19:40»; si fue otro día, cuál. */
function cuandoFue(instante: string, x: EjecucionDeEntrenamiento, hoy: string): string {
  const suDia = new Intl.DateTimeFormat('en-CA', { timeZone: x.timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(instante));
  return `${suDia === x.date ? '' : ` el ${diaDelAnioEnCurso(suDia, hoy)}`}, a las ${horaEnZona(instante, x.timeZone)}`;
}

function UnEjercicio({ de: del, sesion, notacion, fichas, cambio, alAbrir }: { de: EjercicioDelDia; sesion: SesionHecha; notacion: LoHecho['notacion']; fichas: LosEjercicios; cambio: Cambio | null; alAbrir: (clave: string) => void }) {
  const { token, sesionPerdida, hoy } = useFicha();
  const { hecho: e, comparado, indicado, nota } = del;
  return (
    <li data-hecha={sesion.hecha ? '' : undefined}>
      <button type="button" aria-haspopup="dialog" onClick={() => alAbrir(e.clave)}>
        <FotoDelEjercicio token={token} sesionPerdida={sesionPerdida} ficha={e.exerciseId ? fichas.ficha(e.exerciseId) : null} />
        <span>
          <strong>{e.nombre}</strong>
          {e.enLugarDe ? <small>En lugar de {e.enLugarDe}</small> : null}
          {cambio ? (
            <small>
              {cambio.texto} desde el {diaDelAnioEnCurso(cambio.desde, hoy)}
            </small>
          ) : null}
        </span>
        <Icono nombre="derecha" tamano={18} />
      </button>
      <div>
        {e.enUnaFrase ? <p>«{e.enUnaFrase}»</p> : null}
        {tieneSeries(del) ? (
          <LasSeries de={del} notacion={notacion} />
        ) : sesion.hecha && !e.enUnaFrase ? (
          <p className="be-nota">No registró nada de este ejercicio.</p>
        ) : null}
        {indicado ? <p className="be-nota">{indicado}</p> : null}
        {nota ? <p className="be-nota">Tu nota en el plan: «{nota}»</p> : null}
        {[...enQueSeAparto(comparado), ...lasAclaraciones(comparado)].map((t) => (
          <p key={t} className="be-nota">
            {t}
          </p>
        ))}
      </div>
    </li>
  );
}

function AlAbrir({ titulo, children }: { titulo: string; children: ReactNode }) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  // Se abre al pie del cajón: sin esto, lo que apareció queda fuera de la vista.
  useEffect(() => {
    if (abierto) caja.current?.scrollIntoView({ block: 'start' });
  }, [abierto]);
  return (
    <div className="be-entreno-dia__mas" ref={caja}>
      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-expanded={abierto} aria-controls={id} onClick={() => setAbierto(!abierto)}>
        <Icono nombre={abierto ? 'arriba' : 'abajo'} tamano={18} />
        {titulo}
      </button>
      <div id={id} hidden={!abierto}>
        {abierto ? children : null}
      </div>
    </div>
  );
}

/** Cuánto le llevó cada ejercicio y cada descanso. Son del reloj de la app: no es tiempo de esfuerzo. */
function LosTiempos({ x, tiempos, ejercicios }: { x: EjecucionDeEntrenamiento; tiempos: TiemposDeSesion; ejercicios: readonly EjercicioDelDia[] }) {
  const vigente = registroVigente(x);
  return (
    <>
      <p className="be-nota">Salen del reloj de la app. El de cada ejercicio cuenta también sus descansos.</p>
      {ejercicios.map(({ hecho: e }) => {
        const suTiempo = tiempos.exercises.find((t) => t.prescriptionId === e.prescriptionId)?.duration.ms ?? null;
        const descansos = tiempos.rests.filter((r) => r.prescriptionId === e.prescriptionId).sort((a, b) => a.setIndex - b.setIndex);
        const numeros = numerosEfectivos([...(x.plannedSession.prescriptions.find((p) => p.prescriptionId === e.prescriptionId)?.sets ?? []), ...(vigente.exercises.find((r) => r.prescriptionId === e.prescriptionId)?.sets ?? [])]);
        if (suTiempo === null && descansos.length === 0) return null;
        return (
          <Parte key={e.prescriptionId} titulo={e.nombre} bajada={suTiempo === null ? null : `${duracionParaMostrar(suTiempo)} en total`}>
            {descansos.length > 0 ? (
              <dl className="be-datos">
                {descansos.map((r) => {
                  const n = numeros.get(r.setIndex);
                  return (
                    <div key={r.restId}>
                      <dt>{n ? `Después de la serie ${numero(n)}` : 'Después de un calentamiento'}</dt>
                      <dd>{textoDeDescanso(r).replaceAll(' · ', ', ')}</dd>
                    </div>
                  );
                })}
              </dl>
            ) : null}
          </Parte>
        );
      })}
    </>
  );
}

function LasCorrecciones({ x, lo }: { x: EjecucionDeEntrenamiento; lo: LoHecho }) {
  const { persona } = useFicha();
  return (
    <>
      <ol className="be-entreno-dia__correcciones">
        {x.corrections.map((c) => (
          <li key={c.correctionId}>
            {c.authorRole === 'PROFESSIONAL' ? 'La corregiste vos' : `La corrigió ${persona?.nombre ?? 'la persona'}`} el {fecha(c.recordedAt)}: «{c.reason}»
            {x.effectiveView.kind === 'CORRECTED' && x.effectiveView.correctionId === c.correctionId ? <small>Es la que vale.</small> : null}
          </li>
        ))}
      </ol>
      <Parte titulo="Lo que había registrado primero" bajada={`El ${fecha(x.recordedAt)}`}>
        <ElOriginal registro={x.original} x={x} notacion={lo.notacion} />
      </Parte>
    </>
  );
}

function ElOriginal({ registro, x, notacion }: { registro: RegistroDeEjecucion; x: EjecucionDeEntrenamiento; notacion: LoHecho['notacion'] }) {
  if (registro.sessionCondition === 'NOT_COMPLETED') return <p>Que no pudo hacerla{registro.reason ? `: «${registro.reason}»` : '.'}</p>;
  return (
    <>
      {registro.sessionSummary ? <p>«{registro.sessionSummary.description}»</p> : null}
      <dl className="be-datos">
        {registro.exercises.map((e) => {
          const numeros = numerosEfectivos([...(x.plannedSession.prescriptions.find((p) => p.prescriptionId === e.prescriptionId)?.sets ?? []), ...(e.sets ?? [])]);
          return (
            <div key={e.prescriptionId}>
              <dt>{e.performedExerciseName}</dt>
              <dd>
                {e.executionSummary
                  ? `«${e.executionSummary.description}»`
                  : (e.sets ?? []).map((s) => [laSerie({ carga: s.load?.value ?? null, unidad: s.load?.unit ?? null, reps: s.completedRepetitions, segundos: s.durationSeconds ?? null }), textoDelEsfuerzo(s.rir, notacion), numeros.get(s.setIndex) ? null : 'calentamiento'].filter(Boolean).join(', ')).join('; ') || 'Sin series'}
              </dd>
            </div>
          );
        })}
      </dl>
    </>
  );
}
