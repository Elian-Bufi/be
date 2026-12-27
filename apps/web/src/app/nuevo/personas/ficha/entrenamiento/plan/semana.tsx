'use client';

/**
 * Lo que se lee del plan que rige: sus fases en el tiempo, la semana sobre el cuerpo, cada sesión serie por serie con lo último que
 * registró de cada ejercicio, lo que viene si tiene días puestos, y lo que se indicó aparte.
 */
import type { PlanConObjetivos } from '@be/domain';
import { useEffect, useId, useMemo, useRef } from 'react';
import { Icono } from '../../../../../../components/icono';
import { diaDelAnioEnCurso } from '../../../../../../lib/formato';
import type { ObjetivoDeHoy } from '../../../../datos/personas';
import { useLosEjercicios } from '../../../../datos/plantillas';
import { textoDelPorQue } from '../../../../datos/usar-estante';
import { Desplegable } from '../../../../piezas/desplegable';
import { Falla } from '../../../../piezas/falla';
import { EscalaDeBarras } from '../../../../piezas/matriz';
import { Segmento } from '../../../../piezas/segmento';
import { conVariables } from '../../../../piezas/variables';
import { HuellaDeLaSemana, SesionesEnSuTiempo } from '../../../../plantillas/instrumentos';
import { Lamina } from '../../../../plantillas/lamina';
import { ejerciciosDe, enSemanas, matrizDeLaSemana, type EjercicioLeido, type PlantillaLeida, type SemanaLeida } from '../../../../plantillas/lectura';
import { Planilla } from '../../../../plantillas/planilla';
import { useFicha } from '../../usar-ficha';
import type { LoHecho } from '../usar-lo-hecho';
import { laUltimaVez, lasFases, loIndicadoAparte, lugarDeLaFase, tusAnotaciones, type LoQueViene as LoQueVieneDeLaAgenda } from './plan';

// ─── Las fases ────────────────────────────────────────────────────────────────────────────────

const CUANDO = { paso: 'Ya pasó', ahora: 'Ahora', viene: 'Después' } as const;

/** Cada una con el ancho de sus semanas, una rayita por cada una, y la de hoy marcada. Con una sola y sin fechas no hay qué elegir ni qué ubicar. */
export function LasFases({ version, leido, elegida, alElegir }: { version: PlanConObjetivos; leido: PlantillaLeida; elegida: number; alElegir: (clave: string) => void }) {
  const { hoy } = useFicha();
  const fases = useMemo(() => lasFases(version, hoy), [version, hoy]);
  if (fases.length < 2 && !fases[0]?.fechas) return null;
  const deCada = (posicion: number): SemanaLeida | undefined => leido.semanas.find((s) => lugarDeLaFase(s.clave) === posicion);
  return (
    <ol className="be-elplan__fases" aria-label="Las fases del plan">
      {fases.map((f) => {
        const semana = deCada(f.posicion);
        return (
          <li key={f.posicion} data-cuando={f.cuando ?? undefined} style={conVariables({ '--semanas': Math.max(1, f.semanas ?? 1) })}>
            <button type="button" aria-pressed={f.posicion === elegida} disabled={!semana} onClick={() => semana && alElegir(semana.clave)}>
              {f.semanas ? (
                <span className="be-elplan__semanas" aria-hidden="true">
                  {Array.from({ length: f.semanas }, (_, i) => (
                    <i key={i} data-va={i >= f.empezadas ? undefined : f.cuando === 'ahora' && i === f.empezadas - 1 ? 'esta' : 'paso'} />
                  ))}
                </span>
              ) : null}
              <span className="be-elplan__fase">
                <strong>{f.nombre}</strong>
                {f.cuando ? <small className="be-elplan__cuando">{CUANDO[f.cuando]}</small> : null}
              </span>
              <small>{[f.va ?? (f.semanas ? enSemanas(f.semanas) : 'Sin semanas'), f.fechas].filter(Boolean).join(' · ')}</small>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

// ─── Lo que viene ─────────────────────────────────────────────────────────────────────────────

export function LoQueViene({ de: { pendientes, viene } }: { de: LoQueVieneDeLaAgenda }) {
  return (
    <section aria-label="Lo que viene">
      {viene.length > 0 ? (
        <ol className="be-elplan__viene">
          {viene.map((x) => (
            <li key={x.clave} data-hoy={x.cuando === 'Hoy' ? '' : undefined}>
              <small>{x.cuando}</small>
              <strong>{x.nombre}</strong>
              {x.como ? <small>{x.como}</small> : null}
            </li>
          ))}
        </ol>
      ) : (
        <p className="be-nota">En los próximos días no tiene ninguna sesión puesta.</p>
      )}
      {pendientes.length > 0 ? <p className="be-nota">Sin registro todavía: {pendientes.map((x) => `${x.nombre}, ${x.cuando.toLowerCase()}`).join('; ')}.</p> : null}
    </section>
  );
}

// ─── La semana ────────────────────────────────────────────────────────────────────────────────

export function LaSemana({ leido, semana, indice, lo, alMirar, alAbrirElEjercicio }: { leido: PlantillaLeida; semana: SemanaLeida; indice: number | null; lo: LoHecho | null; alMirar: (fase: string, sesion: number | null) => void; alAbrirElEjercicio: (clave: string) => void }) {
  const { token, sesionPerdida, hoy } = useFicha();
  const id = useId();
  const sesion = indice === null ? null : semana.sesiones[indice]!;
  const ejercicios = useLosEjercicios(token, useMemo(() => ejerciciosDe([leido]), [leido]), sesionPerdida);
  const filas = useMemo(() => matrizDeLaSemana(semana, ejercicios.zonas), [semana, ejercicios.zonas]);
  const comunes = { token, sesionPerdida, ejercicios };
  // Una fase con microciclos se lee de a uno.
  const deLaFase = leido.semanas.filter((s) => lugarDeLaFase(s.clave) === lugarDeLaFase(semana.clave));
  // «Serie por serie», al lado de una sesión, lleva a su tabla.
  const tabla = useRef<HTMLHeadingElement>(null);
  const irALaTabla = useRef(false);
  useEffect(() => {
    if (!irALaTabla.current) return;
    irALaTabla.current = false;
    tabla.current?.focus({ preventScroll: true });
    // La lámina de esa sesión toma su medida en el primer cuadro: hasta entonces, la tabla no está en su lugar.
    let cuadro = requestAnimationFrame(() => {
      cuadro = requestAnimationFrame(() => tabla.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
    });
    return () => cancelAnimationFrame(cuadro);
  }, [indice]);
  const loUltimo = (e: EjercicioLeido) => {
    const vez = e.exerciseId && lo ? laUltimaVez(lo.sesiones, `e:${e.exerciseId}`) : null;
    if (!vez) return null;
    return (
      <button type="button" className="be-elplan__ultimo" aria-haspopup="dialog" onClick={() => alAbrirElEjercicio(`e:${e.exerciseId}`)}>
        <span>
          <span className="visualmente-oculto">{e.nombre}. </span>
          Último: {vez.que}
          <small>el {diaDelAnioEnCurso(vez.fecha, hoy)}</small>
        </span>
        <Icono nombre="abrir" tamano={15} />
      </button>
    );
  };
  return (
    <>
      <div className="be-abierta__que-se-mira">
        <Segmento
          etiqueta="Qué se mira"
          valor={indice === null ? 'semana' : String(indice)}
          opciones={[{ valor: 'semana', texto: 'La semana' }, ...semana.sesiones.map((s, i) => ({ valor: String(i), texto: s.nombre }))]}
          alElegir={(v) => alMirar(semana.clave, v === 'semana' ? null : Number(v) + 1)}
        />
        {deLaFase.length > 1 ? <Desplegable etiqueta="Qué microciclo" valor={semana.clave} opciones={deLaFase.map((s) => ({ valor: s.clave, texto: s.nombre }))} alElegir={(v) => alMirar(v, null)} /> : null}
      </div>
      {semana.proposito ? <p className="be-indicaciones">{semana.proposito}</p> : null}
      {ejercicios.estado === 'falla' ? <Falla texto={textoDelPorQue(ejercicios.motivo ?? 'OTRO', 'los músculos de los ejercicios')} reintentar={ejercicios.releer} /> : null}
      <section aria-label={sesion ? `Qué trabaja ${sesion.nombre}` : 'Qué trabaja en la semana'} aria-busy={ejercicios.estado === 'cargando' || undefined}>
        <Lamina key={`${semana.clave}|${indice}`} semana={semana} indice={indice} {...comunes} />
      </section>
      {sesion ? (
        <section className="be-seccion" aria-labelledby={`${id}-series`}>
          <h2 ref={tabla} id={`${id}-series`} tabIndex={-1}>
            Serie por serie
          </h2>
          {sesion.indicaciones ? <p className="be-indicaciones">{sesion.indicaciones}</p> : null}
          {sesion.ejercicios.length > 0 ? <Planilla sesion={sesion} deCadaUno={loUltimo} {...comunes} /> : <p className="be-nota">Sin ejercicios todavía.</p>}
        </section>
      ) : null}
      <SesionesEnSuTiempo
        semana={semana}
        elegida={indice}
        alElegir={(i) => {
          irALaTabla.current = true;
          alMirar(semana.clave, i + 1);
        }}
        {...comunes}
      />
      {ejercicios.estado === 'lista' ? (
        <section className="be-seccion" aria-labelledby={`${id}-huella`}>
          <h2 id={`${id}-huella`}>La huella de la semana</h2>
          <EscalaDeBarras />
          <HuellaDeLaSemana semana={semana} filas={filas} />
        </section>
      ) : null}
    </>
  );
}

// ─── Lo que se indicó aparte ──────────────────────────────────────────────────────────────────

export function ComoEstaPlanificado({ version, fase, objetivo }: { version: PlanConObjetivos; fase: number; objetivo: ObjetivoDeHoy | null }) {
  const { hoy, nombre } = useFicha();
  const id = useId();
  const datos = useMemo(() => loIndicadoAparte(version, fase, hoy), [version, fase, hoy]);
  const notas = useMemo(() => tusAnotaciones(version, fase), [version, fase]);
  if (datos.length === 0 && notas.length === 0 && !objetivo) return null;
  return (
    <section className="be-seccion" aria-labelledby={id}>
      <h2 id={id}>Cómo está planificado</h2>
      <dl className="be-datos be-elplan__datos">
        {objetivo ? (
          <div>
            <dt>Su objetivo</dt>
            <dd>
              {objetivo.enunciado}
              {objetivo.versionId === version.objectiveVersionId ? null : <small>Lo cambiaste después de activar este plan.</small>}
            </dd>
          </div>
        ) : null}
        {datos.map((d) => (
          <div key={d.nombre}>
            <dt>{d.nombre}</dt>
            {d.valores.map((v) => (
              <dd key={v}>{v}</dd>
            ))}
          </div>
        ))}
      </dl>
      {notas.length > 0 ? (
        <div className="be-elplan__notas">
          <h3>
            <Icono nombre="oculto" tamano={18} /> Tus anotaciones
          </h3>
          <p className="be-nota">{nombre} no las ve.</p>
          {notas.map((n) => (
            <p key={n.de}>
              <strong>{n.de}.</strong> {n.texto}
            </p>
          ))}
        </div>
      ) : null}
    </section>
  );
}
