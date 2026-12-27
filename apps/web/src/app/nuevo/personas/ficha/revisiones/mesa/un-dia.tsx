'use client';

/**
 * Un día del período, abierto: en Nutrición, lo que registró al lado de su objetivo y cada comida con lo que comió; en Entrenamiento, cada
 * ejercicio con lo indicado y lo hecho, serie por serie. Cada comida y cada sesión lleva su casilla.
 */
import { useMemo } from 'react';
import { estadoDelGrupo } from '../../../../../pro/advisees/evidencia';
import { useLosEjercicios } from '../../../../datos/plantillas';
import { useLosPlanesDeComidas, useSusSeries, type ContextoDelPeriodo } from '../../../../datos/revisiones';
import { textoDelPorQue } from '../../../../datos/usar-estante';
import { Casilla } from '../../../../piezas/campo';
import { Falla } from '../../../../piezas/falla';
import { FotoDelEjercicio } from '../../../../piezas/foto';
import { siNoEspera } from '../../../../piezas/si-no-espera';
import { NOMBRE_DE_LA_METRICA, TONO_DE_LA_METRICA } from '../series';
import { conMayuscula, elDiaDeLaSemana, elDiaLargo } from '../tiempo';
import type { LoLeido } from '../usar-lo-leido';
import { lasComidasDe, lasSesionesDe, losNumerosDelDia, type EjercicioDelDia, type EnUnaSerie } from './registros';
import type { useLasMetricas } from './usar-las-metricas';

interface DeUnDia {
  readonly leido: LoLeido;
  readonly dia: string;
  readonly marcados: ReadonlySet<string>;
  readonly quieto: boolean;
  readonly alMarcar: (ids: readonly string[], si: boolean) => void;
}

export function UnDia({ contexto, metricas, ...de }: DeUnDia & { contexto: ContextoDelPeriodo; metricas: ReturnType<typeof useLasMetricas> }) {
  return contexto.area === 'nutricion' ? <SusComidas {...de} contexto={contexto.es} metricas={metricas} /> : <SusSesiones {...de} contexto={contexto.es} />;
}

type EsDe<A extends ContextoDelPeriodo['area']> = Extract<ContextoDelPeriodo, { area: A }>['es'];

function SusComidas({ leido, dia, contexto, metricas, marcados, quieto, alMarcar }: DeUnDia & { contexto: EsDe<'nutricion'>; metricas: ReturnType<typeof useLasMetricas> }) {
  const { quien, hoy } = leido;
  const planes = useLosPlanesDeComidas(
    quien,
    useMemo(() => [...new Set(contexto.registeredIntakes.map((i) => i.planId))], [contexto.registeredIntakes]),
  );
  const comidas = lasComidasDe(dia, contexto.registeredIntakes, planes.lectura.tipo === 'lista' ? planes.lectura.valor : new Map());
  const ids = comidas.map((c) => c.id);
  const { todas } = estadoDelGrupo(ids, marcados);
  return (
    <div className="be-revisar-undia">
      <div className="be-revisar__titulo">
        <ElNombre dia={dia} hoy={hoy} />
        {ids.length > 1 ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" {...siNoEspera(quieto, () => alMarcar(ids, !todas))}>
            {todas ? 'Sacar las del día' : 'Marcar las del día'}
          </button>
        ) : null}
      </div>
      {comidas.length === 0 ? (
        <p className="be-nota">No hay comidas registradas ese día.</p>
      ) : (
        <>
          <dl className="be-revisar-undia__numeros">
            {losNumerosDelDia(dia, hoy, metricas.series).map((n) => (
              <div key={n.metrica} data-tono={TONO_DE_LA_METRICA[n.metrica]}>
                <dt>{NOMBRE_DE_LA_METRICA[n.metrica]}</dt>
                <dd>
                  {n.valor === null ? 'Sin cantidades' : `${n.entero ? '' : 'al menos '}${n.valor}`}
                  {n.de ? <small>objetivo {n.de}</small> : null}
                </dd>
              </div>
            ))}
          </dl>
          {planes.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(planes.lectura.motivo, 'cómo se llama cada comida')} reintentar={planes.releer} /> : null}
          <ul className="be-revisar-undia__comidas">
            {comidas.map((c) => (
              <li key={c.id}>
                <Casilla marcada={marcados.has(c.id)} deshabilitada={quieto} alCambiar={(si) => alMarcar([c.id], si)} detalle={[c.que, c.aparte].filter(Boolean).join('. ') || null}>
                  {c.nombre}
                </Casilla>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function SusSesiones({ leido, dia, contexto, marcados, quieto, alMarcar }: DeUnDia & { contexto: EsDe<'entrenamiento'> }) {
  const { quien, hoy, tramos } = leido;
  const series = useSusSeries(quien, tramos[0] ?? null, 'si-falta');
  const objetivos = series.lectura.tipo === 'lista' ? series.lectura.valor.objetivosPorVersion : null;
  const sesiones = useMemo(() => lasSesionesDe(dia, contexto.registeredExecutions, objetivos ?? new Map(), hoy), [dia, contexto.registeredExecutions, objetivos, hoy]);
  const fotos = useLosEjercicios(quien.token, useMemo(() => [...new Set(sesiones.flatMap((s) => s.ejercicios.map((e) => e.exerciseId)))], [sesiones]), quien.sesionPerdida);
  return (
    <div className="be-revisar-undia">
      <ElNombre dia={dia} hoy={hoy} />
      {sesiones.length === 0 ? <p className="be-nota">No hay sesiones registradas ese día.</p> : null}
      {sesiones.map((s) => (
        <div key={s.id} className="be-revisar-sesion">
          <Casilla marcada={marcados.has(s.id)} deshabilitada={quieto} alCambiar={(si) => alMarcar([s.id], si)} detalle={s.aparte}>
            {s.nombre} · {s.condicion}
          </Casilla>
          <ul>
            {s.ejercicios.map((e) => (
              <li key={e.clave}>
                <FotoDelEjercicio token={quien.token} sesionPerdida={quien.sesionPerdida} ficha={fotos.ficha(e.exerciseId)} />
                <UnEjercicio ejercicio={e} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

const ElNombre = ({ dia, hoy }: { dia: string; hoy: string }) => (
  <h4 aria-live="polite">
    {conMayuscula(elDiaDeLaSemana(dia))} {elDiaLargo(dia, hoy)}
  </h4>
);

/** Lo indicado arriba y lo hecho abajo, una columna por serie: se leen de a pares. */
function UnEjercicio({ ejercicio: e }: { ejercicio: EjercicioDelDia }) {
  return (
    <div className="be-revisar-ejercicio">
      <strong>{e.nombre}</strong>
      {e.enLugarDe ? <small>En lugar de {e.enLugarDe.charAt(0).toLowerCase() + e.enLugarDe.slice(1)}</small> : null}
      {e.series.length > 0 ? (
        <div className="be-revisar-ejercicio__series">
          <table>
            <caption className="visualmente-oculto">{e.nombre}, serie por serie</caption>
            <thead>
              <tr>
                <th scope="col">Serie</th>
                {e.series.map((s) => (
                  <th key={s.numero} scope="col">
                    {s.numero}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Indicado</th>
                {e.series.map((s) => (
                  <UnaCelda key={s.numero} de={s.indicado} falta="No estaba" />
                ))}
              </tr>
              <tr data-hecho="">
                <th scope="row">Hecho</th>
                {e.series.map((s) => (
                  <UnaCelda key={s.numero} de={s.hecho} falta="Sin registro" />
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      ) : (
        <dl>
          {e.indicado ? (
            <div>
              <dt>Indicado</dt>
              <dd>{e.indicado}</dd>
            </div>
          ) : null}
          <div data-hecho="">
            <dt>Hecho</dt>
            <dd>{e.hecho}</dd>
          </div>
        </dl>
      )}
      {e.nota ? <small>{e.nota}</small> : null}
    </div>
  );
}
const UnaCelda = ({ de, falta }: { de: EnUnaSerie | null; falta: string }) => (
  <td data-falta={de ? undefined : ''}>
    {de?.arriba ?? falta}
    {de?.abajo ? <small>{de.abajo}</small> : null}
  </td>
);
