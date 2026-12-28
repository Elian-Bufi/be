'use client';

/** Con quién es, con qué cuenta y qué va a hacer: cinco movimientos propuestos, que se cambian, se saltean o se suman. */
import type { LosEjercicios } from '../../../../datos/plantillas';
import { Desplegable } from '../../../../piezas/desplegable';
import { Segmento } from '../../../../piezas/segmento';
import { Foto } from '../trabajo-comun';
import { DE_MAS, losQueVan, NOMBRE_DEL_EQUIPO, NOMBRE_DEL_PATRON, type Camino, type Ejercicio, type Equipo } from './movimientos';
import { conOtro, porOtro, quitar, saltear, sumar, type Sesion } from './sesion';

const COMO_VA: Readonly<Record<Camino, string>> = {
  empieza: 'Arranca con lo más pesado que hace bien y cómodo, y sus registros lo ajustan. No se estima un 1RM.',
  entrena: 'Una serie de cada básico que le deje 2 en reserva o menos, sin llegar al límite. De ahí salen su 1RM estimado y las cargas.',
};

export function Preparar({ sesion, catalogo, fichas, enSuPlan, quieto, alCambiar }: { sesion: Sesion; catalogo: ReadonlyMap<string, Ejercicio>; fichas: LosEjercicios; enSuPlan: ReadonlySet<string>; quieto: boolean; alCambiar: (s: Sesion) => void }) {
  const estan = new Set(sesion.movimientos.map((m) => m.ejercicio.exerciseId));
  const deMas = DE_MAS.flatMap((n) => catalogo.get(n) ?? []).filter((e) => !estan.has(e.exerciseId));
  const otro = (cambio: Partial<Pick<Sesion, 'camino' | 'equipo'>>) => (quieto ? undefined : alCambiar(conOtro(sesion, cambio, catalogo, enSuPlan)));
  return (
    <div className="be-primera__preparar">
      <div className="be-primera__quien">
        <Segmento<Camino>
          etiqueta="Cuánto entrenó"
          valor={sesion.camino}
          opciones={[
            { valor: 'empieza', texto: 'Recién empieza' },
            { valor: 'entrena', texto: 'Ya entrena' },
          ]}
          alElegir={(camino) => otro({ camino })}
        />
        <Segmento<Equipo> etiqueta="Con qué cuenta" valor={sesion.equipo} opciones={(Object.keys(NOMBRE_DEL_EQUIPO) as Equipo[]).map((valor) => ({ valor, texto: NOMBRE_DEL_EQUIPO[valor] }))} alElegir={(equipo) => otro({ equipo })} />
        <p>
          {COMO_VA[sesion.camino]} <span className="be-nota">Al decir cuántas repeticiones le quedaban, lo común es errarle por unas tres (Steele y otros, 2017, con 141 personas).</span>
        </p>
      </div>
      <ul className="be-primera__movimientos">
        {sesion.movimientos.map((m, i) => {
          const e = m.ejercicio;
          const van = losQueVan(e.patron, sesion.equipo, catalogo).filter((v) => v.ejercicio.exerciseId === e.exerciseId || !estan.has(v.ejercicio.exerciseId));
          const sumado = sesion.movimientos.findIndex((x) => x.ejercicio.patron === e.patron) !== i || e.patron === 'otro';
          return (
            <li key={e.exerciseId} data-salteado={m.salteado ? '' : undefined}>
              <Foto exerciseId={e.exerciseId} fichas={fichas} />
              <span className="be-nota">
                {NOMBRE_DEL_PATRON[e.patron]}
                {enSuPlan.has(e.exerciseId) ? ' · está en su plan' : ''}
              </span>
              {m.series.length > 0 || van.length < 2 || sumado ? (
                <strong>{e.nombre}</strong>
              ) : (
                <Desplegable
                  etiqueta={`Ejercicio de ${NOMBRE_DEL_PATRON[e.patron].toLowerCase()}`}
                  valor={e.exerciseId}
                  opciones={(van.some((v) => v.ejercicio.exerciseId === e.exerciseId) ? van : [{ ejercicio: e, para: sesion.camino }, ...van]).map((v) => ({ valor: v.ejercicio.exerciseId, texto: v.ejercicio.nombre, ...(v.para === 'entrena' ? { detalle: 'Con experiencia' } : {}) }))}
                  deshabilitado={quieto}
                  alElegir={(cual) => {
                    const nuevo = van.find((v) => v.ejercicio.exerciseId === cual);
                    if (nuevo) alCambiar(porOtro(sesion, i, nuevo.ejercicio));
                  }}
                />
              )}
              <button type="button" className="be-boton be-boton--quieto be-boton--compacto" disabled={quieto} aria-label={`${sumado && m.series.length === 0 ? 'Quitar' : m.salteado ? 'Hacer' : 'Saltear'} ${e.nombre}`} onClick={() => alCambiar(sumado && m.series.length === 0 ? quitar(sesion, i) : saltear(sesion, i))}>
                {sumado && m.series.length === 0 ? 'Quitar' : m.salteado ? 'Hacerlo igual' : 'Saltear'}
              </button>
            </li>
          );
        })}
      </ul>
      {deMas.length > 0 ? (
        <Desplegable
          className="be-primera__sumar"
          etiqueta="Sumar otro ejercicio"
          valor={null}
          sinElegir="Sumar otro ejercicio"
          opciones={deMas.map((e) => ({ valor: e.exerciseId, texto: e.nombre, detalle: NOMBRE_DEL_PATRON[e.patron] }))}
          deshabilitado={quieto}
          alElegir={(cual) => {
            const e = deMas.find((x) => x.exerciseId === cual);
            if (e) alCambiar(sumar(sesion, e));
          }}
        />
      ) : null}
    </div>
  );
}
