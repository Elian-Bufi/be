'use client';

/**
 * Qué sesiones se ven, en un cajón: entre qué fechas, con qué ejercicio, qué tienen y con qué versión del plan. Se elige y recién se
 * aplica con el botón de abajo, que dice lo que queda, también lo de fuera del plan: cambiar la fecha puede pedir otra lectura.
 */
import { numero, sumarDias } from '@be/domain';
import { useId, useMemo, useState } from 'react';
import { CampoDeFecha } from '../../../../../components/campo-de-fecha';
import { diaDelAnioEnCurso } from '../../../../../lib/formato';
import { Desplegable } from '../../../piezas/desplegable';
import { Pastillas } from '../../../piezas/pastillas';
import { Ventana } from '../../../piezas/ventana';
import { useFicha } from '../usar-ficha';
import { cuantosFiltros, SIN_FILTROS, type LosFiltros } from './direccion';
import { cuantasSesiones } from './lectura';
import { fechasAlReves, nombreDeLaVersion, QUE_TIENE } from './las-sesiones';
import type { LoHecho } from './usar-lo-hecho';
import { delAl } from '../revisiones/tiempo';

const CUANTO = [
  { valor: '27', texto: '4 semanas' },
  { valor: '83', texto: '12 semanas' },
  { valor: '181', texto: '26 semanas' },
] as const;

export function ElegirFiltros({ lo, puestos, queQueda, alAplicar, alCerrar }: { lo: LoHecho; puestos: LosFiltros; /** Lo que queda, en palabras; vacío, nada; `null`, no se sabe hasta leer más. */ queQueda: (f: LosFiltros) => string | null; alAplicar: (f: LosFiltros) => void; alCerrar: () => void }) {
  const { hoy } = useFicha();
  const id = useId();
  const [f, setF] = useState<LosFiltros>({ desde: puestos.desde, hasta: puestos.hasta, version: puestos.version, con: puestos.con, que: puestos.que });
  const pone = (algo: Partial<LosFiltros>) => setF((a) => ({ ...a, ...algo }));
  const alReves = fechasAlReves(f);
  const quedan = alReves ? '' : queQueda(f);
  const ejercicios = useMemo(() => [...lo.ejercicios].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')), [lo]);
  const iguales = useMemo(() => new Set(ejercicios.map((e) => e.nombre).filter((n, i, l) => l.indexOf(n) !== i)), [ejercicios]);
  const enCuantas = useMemo(() => new Map(lo.cambios.map((c) => [c.clave, c.sesiones])), [lo]);
  const versiones = useMemo(() => {
    const deCada = new Map<string, { desde: string; hasta: string; sesiones: number }>();
    for (const s of lo.sesiones) deCada.set(s.planId, { desde: s.fecha, hasta: deCada.get(s.planId)?.hasta ?? s.fecha, sesiones: (deCada.get(s.planId)?.sesiones ?? 0) + 1 });
    return [...deCada];
  }, [lo]);
  const elPlazo = f.hasta === null ? CUANTO.find((c) => f.desde === sumarDias(hoy, -Number(c.valor)))?.valor : undefined;

  return (
    <Ventana
      titulo="Qué sesiones se ven"
      ancho="cajon"
      alCerrar={alCerrar}
      pie={
        <>
          {cuantosFiltros(f) > 0 ? (
            <button type="button" className="be-boton be-boton--secundario" onClick={() => setF(SIN_FILTROS)}>
              Quitar los filtros
            </button>
          ) : null}
          <button type="button" className="be-boton" disabled={quedan === ''} onClick={() => alAplicar(f)}>
            {quedan === null ? 'Ver lo que haya' : quedan === '' ? 'Ninguna sesión' : `Ver ${quedan}`}
          </button>
        </>
      }
    >
      <div className="be-entreno-filtros">
        <section>
          <h3>Entre qué fechas</h3>
          <Pastillas etiqueta="Las últimas" opciones={CUANTO} elegidas={elPlazo ? [elPlazo] : []} alTocar={(v) => pone(v === elPlazo ? { desde: null } : { desde: sumarDias(hoy, -Number(v)), hasta: null })} />
          <div className="be-entreno-filtros__fechas">
            <CampoDeFecha id={`${id}-desde`} etiqueta="Desde" value={f.desde ?? ''} hoy={hoy} max={hoy} vaciable onChange={(v) => pone({ desde: v || null })} />
            <CampoDeFecha id={`${id}-hasta`} etiqueta="Hasta" value={f.hasta ?? ''} hoy={hoy} max={hoy} vaciable onChange={(v) => pone({ hasta: v || null })} error={alReves ? 'Es anterior a «Desde».' : null} />
          </div>
          {f.desde ? null : <p className="be-nota">Sin fecha, se ve el último año: desde el {diaDelAnioEnCurso(lo.desde, hoy)}.</p>}
        </section>
        {ejercicios.length > 0 ? (
          <section>
            <h3>Con qué ejercicio</h3>
            <Desplegable
              etiqueta="Con qué ejercicio"
              valor={f.con ?? ''}
              opciones={[
                { valor: '', texto: 'Con cualquiera' },
                ...ejercicios.map((e, i) => ({
                  valor: e.clave,
                  texto: iguales.has(e.nombre) ? `${e.nombre} (${ejercicios.slice(0, i + 1).filter((o) => o.nombre === e.nombre).length} con este nombre)` : e.nombre,
                  cuantos: { dice: numero(enCuantas.get(e.clave) ?? 0), seOye: cuantasSesiones(enCuantas.get(e.clave) ?? 0) },
                })),
              ]}
              alElegir={(v) => pone({ con: v || null })}
            />
          </section>
        ) : null}
        <section>
          <h3>Qué tienen</h3>
          <Desplegable etiqueta="Qué tienen" valor={f.que ?? ''} opciones={[{ valor: '' as const, texto: 'Cualquier cosa' }, ...QUE_TIENE]} alElegir={(v) => pone({ que: v || null })} />
          {f.que ? <p className="be-nota">{QUE_TIENE.find((q) => q.valor === f.que)!.detalle}</p> : null}
        </section>
        {versiones.length > 1 ? (
          <section>
            <h3>Con qué versión del plan</h3>
            <Desplegable
              etiqueta="Con qué versión del plan"
              valor={f.version ?? ''}
              opciones={[
                { valor: '', texto: 'Con cualquiera' },
                ...versiones.map(([planId, v]) => ({ valor: planId, texto: nombreDeLaVersion(lo.numeroDe, planId), detalle: `Sesiones ${delAl(v.desde, v.hasta, hoy)}`, cuantos: { dice: numero(v.sesiones), seOye: cuantasSesiones(v.sesiones) } })),
              ]}
              alElegir={(v) => pone({ version: v || null })}
            />
          </section>
        ) : null}
      </div>
    </Ventana>
  );
}
