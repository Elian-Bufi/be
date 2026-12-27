'use client';

/**
 * Cómo viene: lo que puede dar un día con su plan, contra su objetivo; lo que registró, día por día y con el peso al lado si se lo ve;
 * y, abajo, de dónde salen esas calorías, qué elige y a qué hora come.
 * - **Los días posibles son del plan de hoy.** Lo registrado es de las fechas que se eligen, con el objetivo que regía cada día.
 */
import { horaEnTexto, numero, type HorasDeUnaComida } from '@be/domain';
import { useCallback, useMemo, useState } from 'react';
import { Icono } from '../../../../../components/icono';
import { fechaCorta } from '../../../../../lib/fecha-en-palabras';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { Segmento } from '../../../piezas/segmento';
import { conVariables } from '../../../piezas/variables';
import { DibujoDelDia, DibujoDelPlato, OpcionesDelDia } from '../../../plantillas/comidas/instrumentos';
import { conSuUnidad, diaDeLaTapa, diaEnPalabras, enEnteros, loElegido, nutrientesDe, porQueNoSuma, queFaltaParaSumar, QUE_SE_MIRA, rangoCortito, UNIDAD_DEL_NUTRIENTE, type ComidaLeida, type ComidasLeidas, type DiaLeido, type Elegidas } from '../../../plantillas/comidas/lectura';
import { SIN_TRAMO, type Cursor } from '../general/banda';
import { Caja, CuandoSeVe, EnTresColumnas, RepartoDeLasCalorias } from '../general/debajo';
import { etapasDe, loDeCadaArea } from '../general/hechos';
import { LasFechas } from '../general/mando';
import { elPrimerDia, elQueSeVe, rangoDe, type Muestra } from '../general/mirada';
import { resumenDe } from '../general/nutricion';
import { Partitura } from '../general/partitura';
import { useLosDatos } from '../general/usar-datos';
import { useFicha } from '../usar-ficha';
import { Frase } from './frase';
import { aQueHora, entreQueHoras, fraseDeComoViene, loQueElige, vecesQueEligio, type LoElegido } from './registros';
import { CERCA, cuantosCerca, elMasCercano, frenteAlObjetivo, loQueMasElige, sonLasMismas } from './un-dia';
import { useLoRegistrado, type ElPlan, type QueSeMiraAca } from './usar-lo-de-nutricion';

/** Las horas se juntan de a tantos minutos. */
const PASO = 15;
const CON_EL_PESO = ['nutricion', 'antropometria'] as const;
const EL_PESO: Muestra = { area: 'antropometria', que: 'medida', medida: 'peso' };

export function ComoViene({ mira, plan }: { mira: QueSeMiraAca; plan: ElPlan }) {
  const { hoy, areas, tablero, zona } = useFicha();
  const { filtros, filtrar, abrir } = mira;
  const periodo = useMemo(() => elQueSeVe(filtros.periodo, hoy), [filtros.periodo, hoy]);
  const rango = useMemo(() => rangoDe(periodo, hoy), [periodo, hoy]);
  const mide = areas.includes('antropometria');
  /** Qué se mira de sus medidas, al lado de lo que come. */
  const [medida, setMedida] = useState<Muestra>(EL_PESO);
  const bandas = useMemo((): Muestra[] => [{ area: 'nutricion', que: filtros.banda }, ...(mide ? [medida] : [])], [filtros.banda, mide, medida]);
  const datos = useLosDatos(rango, bandas, CON_EL_PESO);
  const registrado = useLoRegistrado(rango);
  const [pasando, setPasando] = useState<string | null>(null);
  const [elegido, fijar] = useState<string | null>(null);
  const fijo = elegido && elegido >= rango.desde && elegido <= rango.hasta ? elegido : null;
  const cursor = useMemo((): Cursor => ({ ...SIN_TRAMO, dia: pasando ?? fijo, lee: pasando ?? fijo, fijo, pasar: setPasando, fijar }), [pasando, fijo]);
  const etapas = useMemo(() => etapasDe(hoy, elPrimerDia(hoy), datos.planes, datos.revisiones), [hoy, datos.planes, datos.revisiones]);
  const proxima = loDeCadaArea(tablero).nutricion?.activePlan?.nextReviewAt ?? null;
  const proximas = useMemo(() => (proxima && proxima >= hoy ? { nutricion: proxima } : {}), [proxima, hoy]);
  const verDesde = useCallback((dia: string) => filtrar((f) => ({ ...f, periodo: { tipo: 'fechas', desde: dia < elPrimerDia(hoy) ? elPrimerDia(hoy) : dia, hasta: hoy } })), [filtrar, hoy]);
  const elegidas = useMemo(() => loQueElige(registrado.dias), [registrado.dias]);
  const horas = useMemo(() => aQueHora(registrado.dias, registrado.contextos, zona, PASO), [registrado.dias, registrado.contextos, zona]);
  const elDia = plan.leido ? diaDeLaTapa(plan.leido) : null;
  const kcal = elDia?.rango.energyKcal;
  const deHoy = kcal?.tipo === 'rango' && elDia!.combinaciones > 0 ? { menos: enEnteros(kcal.min)!, mas: conSuUnidad(kcal.max, 'energyKcal') } : null;
  const comoComio = datos.comoComio.kcal;
  const sinSaber = plan.tipo === 'cargando' || (comoComio.vacio && comoComio.leyendo);
  return (
    <>
      <Frase trozos={sinSaber ? null : fraseDeComoViene(comoComio.vacio ? { media: null, enteros: 0, conRegistro: 0, dias: 0 } : resumenDe(datos.comido.kcal, rango, hoy), deHoy)} />
      {plan.tipo === 'falla' ? <Falla texto={textoDelPorQue(plan.motivo!, 'su plan de comidas')} reintentar={plan.releer} /> : null}
      {plan.tipo === 'cargando' ? <span className="be-espera be-nutri__espera" role="status" aria-label="Leyendo su plan de comidas" /> : null}
      {plan.tipo === 'lista' && !plan.leido ? (
        <div className="be-vacio">
          <p>Todavía no tiene un plan de comidas activo. Cuando lo tenga, acá se ve todo lo que puede dar un día.</p>
        </div>
      ) : null}
      {plan.leido && elDia ? <LoQuePuedeDar leido={plan.leido} plan={plan} mira={mira} elegidas={registrado.conLoQueFue ? elegidas : null} /> : null}
      <section className="be-nutri__registro" aria-labelledby="nutri-registro">
        <header className="be-nutri__cabeza">
          <h2 id="nutri-registro">Lo que registró</h2>
          {fijo ? (
            <div className="be-general__del-dia" role="group" aria-label={`Lo del ${fechaCorta(fijo, hoy)}`}>
              <strong>{fechaCorta(fijo, hoy)}</strong>
              <button type="button" className="be-redondo" aria-label="Soltar el día" onClick={() => fijar(null)}>
                <Icono nombre="cerrar" tamano={18} />
              </button>
              <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => abrir(fijo)}>
                Ver el día
              </button>
            </div>
          ) : null}
          <LasFechas periodo={periodo} rango={rango} etapas={etapas} alElegir={(p) => filtrar((f) => ({ ...f, periodo: p }))} />
        </header>
        <Partitura rango={rango} bandas={bandas} datos={datos} cursor={cursor} proximas={proximas} alElegir={(_, m) => (m.area === 'nutricion' ? filtrar((f) => ({ ...f, banda: m.que })) : setMedida(m))} verDesde={verDesde} />
      </section>
      <EnTresColumnas
        partes={[
          ['elige', <LoQueMasElige key="elige" elegidas={elegidas} registrado={registrado} plan={plan} />],
          ['horas', <AQueHoraCome key="horas" horas={horas} registrado={registrado} />],
          ['reparto', <CuandoSeVe key="reparto"><RepartoDeLasCalorias rango={rango} datos={datos} /></CuandoSeVe>],
          elDia ? ['proteina', <LaProteina key="proteina" dia={elDia} />] : null,
        ]}
      />
    </>
  );
}

// ─── Lo que puede dar un día ──────────────────────────────────────────────────────────────────

function LoQuePuedeDar({ leido, plan, mira, elegidas: suyas }: { leido: ComidasLeidas; plan: ElPlan; mira: QueSeMiraAca; /** `null`: no se sabe qué eligió. */ elegidas: readonly LoElegido[] | null }) {
  const dias = leido.dias.filter((d) => d.comidas.length > 0);
  const [cual, setCual] = useState<string | null>(null);
  const dia = dias.find((d) => d.clave === cual) ?? dias[0];
  const [tocadas, setTocadas] = useState<Readonly<Record<string, Elegidas>>>({});
  if (!dia) return <p className="be-nota">Su plan todavía no tiene comidas.</p>;
  const elegidas = tocadas[dia.clave] ?? {};
  const armar = (otras: Elegidas) => setTocadas((t) => ({ ...t, [dia.clave]: otras }));
  const { mira: que } = mira.filtros;
  const falta = porQueNoSuma(dia, nutrientesDe(que)[0]);
  const { total } = loElegido(dia, elegidas);
  const { objetivo } = plan;
  const cercano = objetivo && !falta ? elMasCercano(dia, que, objetivo) : null;
  const deSiempre = suyas && suyas.length > 0 ? loQueMasElige(dia, vecesQueEligio(suyas)) : null;
  return (
    <section className="be-nutri__puede" aria-labelledby="nutri-puede">
      <header className="be-nutri__cabeza">
        <h2 id="nutri-puede">Lo que puede dar un día</h2>
        {dias.length > 1 ? <Segmento etiqueta="Qué día del plan" valor={dia.clave} opciones={dias.map((d) => ({ valor: d.clave, texto: d.nombre }))} alElegir={setCual} /> : null}
        <Segmento etiqueta="Qué se mira del día" valor={que} opciones={QUE_SE_MIRA} alElegir={(q) => mira.filtrar((f) => ({ ...f, mira: q }))} className="be-nutri__a-la-derecha" />
      </header>
      <p className="be-nota">{loQueQuedaCerca(dia, plan, mira)}</p>
      {falta ? (
        <p className="be-aparte">{falta.tipo === 'falta' ? queFaltaParaSumar(falta.rango.faltan) : 'Sus opciones no tienen cantidades: no hay qué sumar.'}</p>
      ) : (
        <>
          <DibujoDelDia dia={dia} mira={que} elegidas={elegidas} objetivo={objetivo} />
          <p className="visualmente-oculto">{diaEnPalabras(dia)}</p>
        </>
      )}
      {plan.sinObjetivo ? <Falla texto={textoDelPorQue(plan.sinObjetivo, 'su objetivo')} reintentar={plan.releerElObjetivo} /> : null}
      <div className="be-nutri__armado">
        <dl className="be-nutri__suma" role="status" aria-label="Con lo elegido">
          {frenteAlObjetivo(total, objetivo).map((x) => (
            <div key={x.n} data-tono={x.tono}>
              <dt>{x.nombre}</dt>
              <dd>
                {x.suma === null ? 'Sin dato' : numero(Math.round(x.suma))}
                <small>
                  {x.objetivo === null ? '' : ` de ${numero(Math.round(x.objetivo))}`}
                  {x.suma === null ? '' : ` ${UNIDAD_DEL_NUTRIENTE[x.n]}`}
                </small>
              </dd>
              {x.suma !== null && x.objetivo ? <i aria-hidden="true" style={conVariables({ '--parte': Math.min(1, x.suma / x.objetivo) })} /> : null}
            </div>
          ))}
        </dl>
        {cercano || deSiempre ? (
          <div className="be-nutri__atajos" role="group" aria-label="Armar el día">
            {cercano ? (
              <button type="button" className="be-boton be-boton--secundario be-boton--compacto" disabled={sonLasMismas(dia, elegidas, cercano)} onClick={() => armar(cercano)}>
                El más cercano a su objetivo
              </button>
            ) : null}
            {deSiempre ? (
              <button type="button" className="be-boton be-boton--secundario be-boton--compacto" disabled={sonLasMismas(dia, elegidas, deSiempre)} onClick={() => armar(deSiempre)}>
                Con lo que más elige
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      <OpcionesDelDia dia={dia} mira={que} elegidas={elegidas} alElegir={(comida, opcion) => armar({ ...elegidas, [comida]: opcion })} fotoDe={plan.fotoDe} />
    </section>
  );
}

/** «23 de los 81 días posibles quedan a menos de 100 kcal de su objetivo. Tocá las opciones para armar uno.» */
function loQueQuedaCerca(dia: DiaLeido, { objetivo }: ElPlan, { filtros }: QueSeMiraAca): string {
  const tocar = 'Tocá las opciones para armar uno.';
  const [n, otro] = nutrientesDe(filtros.mira);
  const va = n && !otro ? (objetivo?.[n] ?? null) : null;
  const cerca = n && va !== null ? cuantosCerca(dia, n, va) : null;
  if (cerca === null || !n) return `Cada línea es un día posible: una opción de cada comida. ${tocar}`;
  const cuanto = `${numero(CERCA[n])}\u00a0${UNIDAD_DEL_NUTRIENTE[n]}`;
  if (dia.combinaciones === 1) return cerca === 1 ? `Con una sola opción por comida, el día queda a menos de ${cuanto} de su objetivo.` : `Con una sola opción por comida, el día queda a ${cuanto} o más de su objetivo.`;
  return `${cerca === 0 ? 'Ninguno' : numero(cerca)} de los ${numero(dia.combinaciones)} días posibles ${cerca > 1 ? 'quedan' : 'queda'} a menos de ${cuanto} de su objetivo. ${tocar}`;
}

// ─── Lo de abajo ──────────────────────────────────────────────────────────────────────────────

const CUANTAS = 6;
function LoQueMasElige({ elegidas, registrado, plan }: { elegidas: readonly LoElegido[]; registrado: ReturnType<typeof useLoRegistrado>; plan: ElPlan }) {
  const { como, comoFue } = registrado;
  const seVen = elegidas.slice(0, CUANTAS);
  const mas = Math.max(1, seVen[0]?.veces ?? 1);
  const falla = como.falla ? como : comoFue.falla ? comoFue : null;
  return (
    <Caja titulo="Lo que más elige" bajada={seVen.length > 0 ? 'Cuántas veces registró cada opción del plan en estas fechas.' : null}>
      {falla?.falla ? <Falla texto={textoDelPorQue(falla.falla.motivo, 'qué eligió en cada comida')} reintentar={falla.reintentar} /> : null}
      {seVen.length > 0 ? (
        <ol className="be-nutri__elige">
          {seVen.map((e) => {
            const opcion = plan.laQueSeLlama(e.comida, e.nombre);
            return (
              <li key={`${e.comida}|${e.nombre}`}>
                <DibujoDelPlato opcion={opcion ?? { grupos: [] }} foto={opcion ? plan.fotoDe(opcion) : null} grande />
                <span>
                  {e.nombre}
                  <small>{e.comida}</small>
                  <i aria-hidden="true" style={conVariables({ '--parte': e.veces / mas })} />
                </span>
                <b>
                  {numero(e.veces)}
                  <small> {e.veces === 1 ? 'vez' : 'veces'}</small>
                </b>
              </li>
            );
          })}
        </ol>
      ) : falla ? null : como.leyendo || comoFue.leyendo ? (
        <span className="be-espera be-general__espera" role="status" aria-label="Leyendo qué eligió" />
      ) : (
        <p className="be-nota">En estas fechas no registró opciones del plan.</p>
      )}
    </Caja>
  );
}

function AQueHoraCome({ horas, registrado }: { horas: readonly HorasDeUnaComida[]; registrado: ReturnType<typeof useLoRegistrado> }) {
  const { de, a } = entreQueHoras(horas);
  const en = (minutos: number): number => ((minutos - de) / (a - de)) * 100;
  /** Cuánto sube cada punto de una pila: la más alta de todas entra justa. */
  const alto = Math.min(18, 84 / Math.max(1, ...horas.flatMap((h) => h.puntos.map((p) => p.pila))));
  const marcas = Array.from({ length: Math.floor((a - de) / 180) + 1 }, (_, i) => de + i * 180);
  return (
    <Caja titulo="A qué hora come" bajada={horas.length > 0 ? 'La hora del medio de cada comida. Cada punto es una vez: donde se apilan, come más seguido a esa hora.' : null}>
      {horas.length > 0 ? (
        <div className="be-nutri__horas">
          <ul>
            {horas.map((h) => (
              <li key={h.comida}>
                <span>{h.comida}</span>
                <b>{horaEnTexto(h.mediana)}</b>
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                  {/* Un punto redondo aunque el dibujo se estire: un trazo sin largo con la punta redonda. */}
                  <path d={h.puntos.map((p) => `M${en(p.columna + PASO / 2).toFixed(2)},${(92 - p.pila * alto).toFixed(1)}h0`).join('')} />
                  <line x1={en(h.mediana)} x2={en(h.mediana)} y1={0} y2={100} />
                </svg>
              </li>
            ))}
          </ul>
          <p aria-hidden="true">
            {marcas.map((m) => (
              <span key={m} style={conVariables({ '--x': `${en(m)}%` })}>
                {m / 60}
              </span>
            ))}
          </p>
        </div>
      ) : registrado.como.falla ? (
        <Falla texto={textoDelPorQue(registrado.como.falla.motivo, 'a qué hora come')} reintentar={registrado.como.reintentar} />
      ) : registrado.como.leyendo ? (
        <span className="be-espera be-general__espera" role="status" aria-label="Leyendo a qué hora come" />
      ) : (
        <p className="be-nota">En estas fechas no registró comidas del plan.</p>
      )}
    </Caja>
  );
}

/** De cuánto a cuánto da cada comida del plan de hoy, según la opción. */
function LaProteina({ dia }: { dia: DiaLeido }) {
  const filas = dia.comidas.flatMap((c): { readonly c: ComidaLeida; readonly min: number | null; readonly max: number | null }[] => {
    const valores = c.opciones.map((o) => o.total.proteinG.exacto);
    if (valores.length === 0 || valores.some((v) => v === null)) return [{ c, min: null, max: null }];
    const n = valores.map(Number);
    return [{ c, min: Math.min(...n), max: Math.max(...n) }];
  });
  const tope = Math.max(1, ...filas.map((f) => f.max ?? 0));
  const total = rangoCortito(dia.rango.proteinG);
  return (
    <Caja titulo="La proteína, comida por comida" bajada={`Lo que da cada una en el plan de hoy, según la opción que elija.${total ? ` En el día, ${total}\u00a0g.` : ''}`}>
      <ul className="be-nutri__proteina">
        {filas.map(({ c, min, max }) => (
          <li key={c.clave}>
            <span>{c.nombre}</span>
            <i aria-hidden="true">{min === null || max === null ? null : <b style={conVariables({ '--de': min / tope, '--ancho': (max - min) / tope })} />}</i>
            <span>{min === null || max === null ? 'Sin dato' : Math.round(min) === Math.round(max) ? `${numero(Math.round(min))} g` : `${numero(Math.round(min))} a ${numero(Math.round(max))} g`}</span>
          </li>
        ))}
      </ul>
    </Caja>
  );
}
