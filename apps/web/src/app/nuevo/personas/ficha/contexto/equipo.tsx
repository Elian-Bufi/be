'use client';

/**
 * Quién más acompaña a la persona, qué comparte de esa área y las notas que se dejan entre los dos.
 * - **Lo de otra área se ve solo si la persona lo comparte,** en solo lectura: su plan en una línea y lo avanzado, en cifras.
 * - **Pedirle que lo comparta le llega como novedad a su app:** antes de mandarlo se dice qué recibe.
 * - **Una nota no se edita ni se borra:** se corrige con otra. La persona también las lee.
 */
import { type AreaConPlan, type OtraArea, type PlanCompartido } from '@be/domain';
import { useRef, useState } from 'react';
import { diaDelAnioEnCurso } from '../../../../../lib/formato';
import { useNombres } from '../../../../../lib/nombres-ocultos';
import { Retrato } from '../../../../../components/retrato';
import { areaDelPedido, areasDelPanel, COPY_OTRAS_AREAS as T, encabezadoDelPlan, lineaDelAvance, lineaDelPlan, tarjetaDeOtraArea, tienePlan } from '../../../../pro/advisees/seguimiento/otras-areas';
import { repartoDelObjetivo } from '../../../../pro/advisees/nutrition/macros-del-objetivo';
import { useNotasDelEquipo, useOtrasAreas, usePlanCompartido } from '../../../datos/contexto';
import { usePedirSuPlan } from '../../../datos/pedidos';
import { Falla } from '../../../piezas/falla';
import { siNoEspera } from '../../../piezas/si-no-espera';
import { AREA, AREAS, elDiaDe, type Area } from '../../lectura';
import { IconoDelArea } from '../../pulso';
import { deUnaNota } from '../nota/nota';
import { useFicha } from '../usar-ficha';
import { MientrasLlega } from './piezas';

const areaDe = (alcance: string): Area => AREAS.find((a) => AREA[a].alcance === alcance) ?? 'nutricion';

export function Equipo({ mirando }: { mirando: Area | null }) {
  return (
    <>
      <QuienesMas mirando={mirando} />
      <LasNotas />
    </>
  );
}

function QuienesMas({ mirando }: { mirando: Area | null }) {
  const ficha = useFicha();
  const { hoy, zona, areas, abrir, avisar } = ficha;
  const { delProfesional } = useNombres();
  const { lectura, releer } = useOtrasAreas(ficha);
  const { guardando, pedir } = usePedirSuPlan(ficha);
  const [preguntando, setPreguntando] = useState<string | null>(null);
  const [falla, setFalla] = useState<string | null>(null);
  /** Al arrepentirse, el foco vuelve al botón que abrió la pregunta. */
  const volvioDe = useRef<string | null>(null);
  const dia = (iso: string) => elDiaDe(iso, hoy, zona);
  // Quien lleva las áreas que hay, o quien hoy no ve ninguna, no tiene otras para mirar: la lectura responde que no está.
  if (lectura.tipo === 'falla' && lectura.motivo === 'NO_ESTA') return null;
  return (
    <MientrasLlega lectura={lectura} que="quién más la acompaña" releer={releer}>
      {(datos) => {
        const otras = areasDelPanel(datos);
        if (otras.length === 0) return areas.length === AREAS.length ? null : <p className="be-nota">Hoy no la acompaña nadie más en BE.</p>;
        const desde = areaDelPedido(datos.scopes, mirando ? AREA[mirando].alcance : (datos.scopes[0] ?? 'NUTRICION'));
        const mandar = async (area: AreaConPlan) => {
          setFalla(null);
          const r = await pedir(desde.scope, area);
          if (!r) return;
          if ('noSePudo' in r) return setFalla(r.noSePudo);
          setPreguntando(null);
          releer(true);
          avisar({ texto: 'yaSeHabiaPedido' in r ? 'Ya se lo habías pedido, o cambió lo que comparte. Lo volvimos a leer.' : 'Listo: se lo pediste. Lo decide en su app.' });
        };
        return (
          <ul className="be-contexto__lista">
            {otras.map((a) => {
              const t = tarjetaDeOtraArea(a, delProfesional, dia);
              return (
                <li key={t.area}>
                  <p className="be-contexto__que">
                    <IconoDelArea area={areaDe(t.area)} />
                    <strong>{t.etiqueta}</strong>
                    <small>{t.quien}</small>
                  </p>
                  {t.lineas.length > 1 ? <p className="be-nota">{t.lineas.slice(1).join(' ')}</p> : <p className="be-nota">Por ahora no comparte con vos lo de esta área.</p>}
                  {t.estado === 'PLAN' ? <SuPlan area={a.area} /> : null}
                  {preguntando === t.area ? (
                    <div key="pregunta" ref={(caja) => caja?.focus()} tabIndex={-1} className="be-contexto__pregunta" role="group" aria-label={T.tituloDelPedido(t.etiqueta)}>
                      <p>
                        {T.queLeLlega} {desde.aviso}
                      </p>
                      {falla ? <Falla texto={falla} /> : null}
                      <button type="button" className="be-boton be-boton--compacto" {...siNoEspera(guardando, () => void mandar(a.area as AreaConPlan))}>
                        {guardando ? T.pidiendo : falla ? 'Reintentar' : 'Pedírselo'}
                      </button>
                      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" {...siNoEspera(guardando, () => {
                          volvioDe.current = t.area;
                          setPreguntando(null);
                        })}>
                        {T.volver}
                      </button>
                    </div>
                  ) : (
                    <div key="acciones">
                      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => abrir({ que: 'nota', para: t.profesionalId, ...(mirando ? { area: mirando } : {}) })}>
                        Dejarle una nota
                        <span className="visualmente-oculto"> a {t.quien}</span>
                      </button>
                      {t.pedir ? (
                        <button
                          type="button"
                          className="be-boton be-boton--secundario be-boton--compacto"
                          ref={(boton) => {
                            if (!boton || volvioDe.current !== t.area) return;
                            volvioDe.current = null;
                            boton.focus();
                          }}
                          onClick={() => {
                            setFalla(null);
                            setPreguntando(t.area);
                          }}
                        >
                          {t.pedir}
                        </button>
                      ) : null}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        );
      }}
    </MientrasLlega>
  );
}

/** En Entrenamiento, lo que se busca; en Nutrición, sus kcal y los gramos de cada macro (en proporción, si se escribió así). */
function elObjetivo(plan: PlanCompartido): string | null {
  if (!plan.objective) return null;
  if (plan.area === 'ENTRENAMIENTO') return plan.objective.objective.statement;
  const { kcal, partes } = repartoDelObjetivo(plan.objective);
  return [`${kcal} kcal por día`, ...partes.map((p) => `${p.nombre}, ${p.gramos ?? p.porcentaje}`)].join(' · ');
}

/** El plan de la otra área, si lo comparte: quién lo armó, desde cuándo rige y qué se registró. */
function SuPlan({ area }: { area: OtraArea['area'] }) {
  const ficha = useFicha();
  const { hoy, zona } = ficha;
  const { delProfesional } = useNombres();
  const { lectura, releer } = usePlanCompartido(ficha, tienePlan(area) ? area : null);
  const dia = (iso: string) => elDiaDe(iso, hoy, zona);
  const civil = (d: string) => diaDelAnioEnCurso(d, hoy);
  return (
    <MientrasLlega lectura={lectura} que="su plan" releer={releer}>
      {(plan) =>
        plan ? (
          <dl className="be-contexto__datos">
            <div>
              <dt>El plan</dt>
              <dd>
                {lineaDelPlan(plan, dia)}
                <small>
                  {encabezadoDelPlan(plan, delProfesional, dia, civil)
                    .filter((_, i) => i !== 1)
                    .join(' · ')}
                </small>
              </dd>
            </div>
            {plan.objective ? (
              <div>
                <dt>{T.objetivo}</dt>
                <dd>{elObjetivo(plan)}</dd>
              </div>
            ) : null}
            <div>
              <dt>Lo registrado</dt>
              <dd>{lineaDelAvance(plan.progress, civil)}</dd>
            </div>
          </dl>
        ) : (
          <p className="be-nota">{T.sinPlanVigente}</p>
        )
      }
    </MientrasLlega>
  );
}

function LasNotas() {
  const ficha = useFicha();
  const { hoy, identidadId, id, abrir } = ficha;
  const { deQuien } = useNombres();
  const { lectura, releer } = useNotasDelEquipo(ficha, hoy);
  return (
    <section className="be-contexto__grupo">
      <div className="be-contexto__arriba">
        <h3>Notas del equipo</h3>
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => abrir({ que: 'nota' })}>
          Escribir una nota
        </button>
      </div>
      <MientrasLlega lectura={lectura} que="las notas del equipo" releer={releer}>
        {({ notas, total }) =>
          notas.length === 0 ? (
            <p className="be-nota">En el último año no hubo ninguna.</p>
          ) : (
            <>
              <ul className="be-contexto__lista">
                {notas.map((e) => {
                  const n = deUnaNota(e);
                  const propia = e.author?.identityId === identidadId;
                  const quien = e.author ? (propia ? 'Vos' : deQuien(e.author, id)) : 'Un profesional';
                  return (
                    <li key={e.timelineEntryId}>
                      <p className="be-contexto__que">
                        <Retrato nombre={e.author ? deQuien(e.author, id) : null} />
                        <strong>{quien}</strong>
                        <small>{n.finalidad}</small>
                      </p>
                      <p>{n.texto}</p>
                      <div>
                        <small>{[diaDelAnioEnCurso(e.occurredDate, hoy), n.desde ? `desde ${n.desde}` : null, n.para ? `para ${n.para}` : null].filter(Boolean).join(' · ')}</small>
                        {propia ? (
                          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => abrir({ que: 'nota', area: n.area, corrige: { notaId: e.source.id, area: n.area, texto: n.texto, dia: diaDelAnioEnCurso(e.occurredDate, hoy) } })}>
                            Corregirla
                          </button>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
              {total > notas.length ? (
                <p className="be-nota">
                  Se ven las {notas.length} más nuevas, de {total} en el último año.
                </p>
              ) : null}
            </>
          )
        }
      </MientrasLlega>
    </section>
  );
}
