'use client';

/**
 * Cómo viene: lo que puede dar un día con su plan, contra su objetivo; lo que registró, día por día y con el peso al lado si se lo ve;
 * y, abajo, de dónde salen esas calorías, qué elige y a qué hora come.
 * - **Los días posibles son del plan de hoy.** Lo registrado es de las fechas que se eligen, con el objetivo que regía cada día.
 */
import { horaEnTexto, numero } from '@be/domain';
import { useCallback, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Icono } from '../../../../../components/icono';
import { DIAS_LARGOS, fechaCorta } from '../../../../../lib/fecha-en-palabras';
import { tramosDe, useLoDeCadaComida, useSusSesiones } from '../../../datos/seguimiento';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { Segmento } from '../../../piezas/segmento';
import { conVariables } from '../../../piezas/variables';
import { DibujoDelDia, DibujoDelPlato, OpcionesDelDia } from '../../../plantillas/comidas/instrumentos';
import { conSuUnidad, diaEnPalabras, enEnteros, loElegido, nutrientesDe, porQueNoSuma, queFaltaParaSumar, QUE_SE_MIRA, rangoCortito, UNIDAD_DEL_NUTRIENTE, type ComidaLeida, type DiaLeido, type Elegidas, type QueSeMira } from '../../../plantillas/comidas/lectura';
import { SIN_TRAMO, type Cursor } from '../general/banda';
import { Caja, CuandoSeVe, EnTresColumnas, RepartoDeLasCalorias } from '../general/debajo';
import { etapasDe, loDeCadaArea } from '../general/hechos';
import { LasFechas } from '../general/mando';
import { realizada, sesionesDe } from '../general/entrenamiento';
import { elPrimerDia, elQueSeVe, rangoDe, type Muestra, type Rango } from '../general/mirada';
import { mediaDeCadaDia, resumenDe } from '../general/nutricion';
import { Partitura } from '../general/partitura';
import { useLosDatos, type LosDatos } from '../general/usar-datos';
import { enUnaLista } from '../cabeza/lo-nuevo';
import { useFicha } from '../usar-ficha';
import { Frase } from './frase';
import { SuEvaluacion } from './evaluacion/su-evaluacion';
import { SuObjetivo } from './objetivo/su-objetivo';
import { aQueHora, entreQueHoras, fraseDeComoViene, loQueElige, vecesQueEligio, type LoElegido } from './registros';
import { CERCA, cuantosCerca, elMasCercano, entreCuanto, frenteAlObjetivo, loQueMasElige, sonLasMismas, type PorDia } from './un-dia';
import { useLoRegistrado, type ElPlan, type QueSeMiraAca } from './usar-lo-de-nutricion';

/** Las horas se juntan de a tantos minutos. */
const PASO = 15;
/** Con menos veces, la hora del medio es la de un par de días. */
const POCAS = 4;
const CON_EL_PESO = ['nutricion', 'antropometria'] as const;
const EL_PESO: Muestra = { area: 'antropometria', que: 'medida', medida: 'peso' };

/** El día que se fue armando, uno por cada día del plan. Lo guarda la pestaña: ir a Registros y volver no lo borra. */
export type LoArmado = Readonly<Record<string, Elegidas>>;
type Armado = readonly [LoArmado, Dispatch<SetStateAction<LoArmado>>];
const FALTA_LEER = ' Se está leyendo el resto.';

export function ComoViene({ mira, plan, armado }: { mira: QueSeMiraAca; plan: ElPlan; armado: Armado }) {
  const { hoy, areas, tablero } = useFicha();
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
  /** Una vez que se supo, su caja no se va: al volver a leerlo se espera ahí mismo. */
  const huboObjetivo = useRef(false);
  if (plan.suObjetivo !== undefined) huboObjetivo.current = true;
  const proxima = loDeCadaArea(tablero).nutricion?.activePlan?.nextReviewAt ?? null;
  const proximas = useMemo(() => (proxima && proxima >= hoy ? { nutricion: proxima } : {}), [proxima, hoy]);
  const verDesde = useCallback((dia: string) => filtrar((f) => ({ ...f, periodo: { tipo: 'fechas', desde: dia < elPrimerDia(hoy) ? elPrimerDia(hoy) : dia, hasta: hoy } })), [filtrar, hoy]);
  const elegidas = useMemo(() => loQueElige(registrado.dias), [registrado.dias]);
  const diasDelPlan = useMemo(() => plan.leido?.dias.filter((d) => d.comidas.length > 0) ?? [], [plan.leido]);
  /** Con más de un día en el plan, el que se eligió: lo siguen el dibujo y la proteína. */
  const [cual, setCual] = useState<string | null>(null);
  const elDia = diasDelPlan.find((d) => d.clave === cual) ?? diasDelPlan[0] ?? null;
  const kcal = useMemo(() => entreCuanto(diasDelPlan, 'energyKcal'), [diasDelPlan]);
  const deHoy = kcal && { menos: enEnteros(kcal.min)!, mas: conSuUnidad(kcal.max, 'energyKcal') };
  const comoComio = datos.comoComio.kcal;
  // Con una parte sin leer no se dice cuántos días registró: podría no ser cierto.
  const faltaLeer = comoComio.sinLeer.length > 0;
  const sinSaber = plan.tipo === 'cargando' || (faltaLeer && comoComio.leyendo);
  const seSabeQueEligio = registrado.conLoQueFue && registrado.como.sinLeer.length === 0;
  return (
    <>
      <Frase trozos={sinSaber ? null : fraseDeComoViene(comoComio.vacio || faltaLeer ? { media: null, enteros: 0, conRegistro: 0, dias: 0 } : resumenDe(datos.comido.kcal, rango, hoy), deHoy)} />
      {plan.tipo === 'falla' ? <Falla texto={textoDelPorQue(plan.motivo!, 'su plan de comidas')} reintentar={plan.releer} /> : null}
      {plan.tipo === 'cargando' ? <span className="be-espera be-nutri__espera" role="status" aria-label="Leyendo su plan de comidas" /> : null}
      {plan.tipo === 'lista' && !plan.leido ? (
        <div className="be-vacio">
          <p>Todavía no tiene un plan de comidas activo. Cuando lo tenga, acá se ve todo lo que puede dar un día.</p>
        </div>
      ) : null}
      {plan.leido && !elDia ? <p className="be-nota">Su plan todavía no tiene comidas.</p> : null}
      {elDia ? <LoQuePuedeDar dia={elDia} dias={diasDelPlan} alElegirDia={setCual} plan={plan} mira={mira} armado={armado} elegidas={seSabeQueEligio ? elegidas : null} /> : null}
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
          ['reparto', <CuandoSeVe key="reparto"><RepartoDeLasCalorias rango={rango} datos={datos} /></CuandoSeVe>],
          ['elige', <LoQueMasElige key="elige" elegidas={elegidas} registrado={registrado} plan={plan} />],
          ['horas', <CuandoSeVe key="horas"><AQueHoraCome rango={rango} registrado={registrado} /></CuandoSeVe>],
          elDia ? ['proteina', <CuandoSeVe key="proteina"><LaProteina rango={rango} dia={elDia} suNombre={diasDelPlan.length > 1 ? elDia.nombre : null} /></CuandoSeVe>] : null,
          ['semana', <PorDiaDeLaSemana key="semana" rango={rango} datos={datos} />],
          !huboObjetivo.current ? null : ['objetivo', <SuObjetivo key="objetivo" plan={plan} />],
          ['evaluacion', <CuandoSeVe key="evaluacion"><SuEvaluacion /></CuandoSeVe>],
        ]}
      />
    </>
  );
}

// ─── Lo que puede dar un día ──────────────────────────────────────────────────────────────────

function LoQuePuedeDar({ dia, dias, alElegirDia, plan, mira, armado: [tocadas, setTocadas], elegidas: suyas }: { armado: Armado; dia: DiaLeido; dias: readonly DiaLeido[]; alElegirDia: (clave: string) => void; plan: ElPlan; mira: QueSeMiraAca; /** `null`: no se sabe qué eligió. */ elegidas: readonly LoElegido[] | null }) {
  const elegidas = tocadas[dia.clave] ?? {};
  const armar = (otras: Elegidas) => setTocadas((t) => ({ ...t, [dia.clave]: otras }));
  const { mira: que } = mira.filtros;
  const falta = porQueNoSuma(dia, nutrientesDe(que)[0]);
  const { total } = loElegido(dia, elegidas);
  const { objetivo } = plan;
  // Se recorren todos los días posibles, que pueden ser muchos: solo cuando cambia el día, lo que se mira o el objetivo.
  const cercano = useMemo(() => (objetivo ? elMasCercano(dia, que, objetivo) : null), [dia, que, objetivo]);
  const cuantos = useMemo(() => loQueQuedaCerca(dia, objetivo, que), [dia, objetivo, que]);
  const deSiempre = useMemo(() => (suyas ? loQueMasElige(dia, vecesQueEligio(suyas)) : null), [dia, suyas]);
  const estaLoDeSiempre = deSiempre !== null && sonLasMismas(dia, elegidas, deSiempre.elegidas);
  return (
    <section className="be-nutri__puede" aria-labelledby="nutri-puede">
      <header className="be-nutri__cabeza">
        <h2 id="nutri-puede">Lo que puede dar un día</h2>
        {dias.length > 1 ? <Segmento etiqueta="Qué día del plan" valor={dia.clave} opciones={dias.map((d) => ({ valor: d.clave, texto: d.nombre }))} alElegir={alElegirDia} /> : null}
        <Segmento etiqueta="Qué se mira del día" valor={que} opciones={QUE_SE_MIRA} alElegir={(q) => mira.filtrar((f) => ({ ...f, mira: q }))} className="be-nutri__a-la-derecha" />
      </header>
      <p className="be-nota">{cuantos}</p>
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
              <button type="button" className="be-boton be-boton--secundario be-boton--compacto" disabled={estaLoDeSiempre} onClick={() => armar(deSiempre.elegidas)}>
                Con lo que más elige
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      {estaLoDeSiempre && deSiempre.sinRegistrar.length > 0 ? <p className="be-nota">{`En ${enUnaLista(deSiempre.sinRegistrar)} va la primera opción: en estas fechas no registró ninguna.`}</p> : null}
      <OpcionesDelDia dia={dia} mira={que} elegidas={elegidas} alElegir={(comida, opcion) => armar({ ...elegidas, [comida]: opcion })} foto={plan.fotoDe} grandes />
    </section>
  );
}

/** «23 de los 81 días posibles quedan a menos de 100 kcal de su objetivo. Tocá las opciones para armar uno.» */
function loQueQuedaCerca(dia: DiaLeido, objetivo: PorDia | null, mira: QueSeMira): string {
  const tocar = 'Tocá las opciones para armar uno.';
  const [n, otro] = nutrientesDe(mira);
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
  const sigue = como.leyendo || comoFue.leyendo ? FALTA_LEER : '';
  return (
    <Caja titulo="Lo que más elige" bajada={seVen.length === 0 ? null : `${falla ? 'Cuántas veces registró cada opción del plan, de lo que se pudo leer.' : sigue ? 'Cuántas veces registró cada opción del plan, hasta donde se leyó.' : 'Cuántas veces registró cada opción del plan en estas fechas.'}${sigue}`}>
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

function AQueHoraCome({ rango: { desde, hasta }, registrado }: { rango: Rango; registrado: ReturnType<typeof useLoRegistrado> }) {
  const ficha = useFicha();
  const { zona, hoy, areas, vuelta } = ficha;
  // Con sus sesiones a la vista, a qué hora come los días que entrena. Con una parte sin leer no se dice: faltarían días.
  const { tramos, faltan } = useSusSesiones(ficha, useMemo(() => (areas.includes('entrenamiento') ? tramosDe({ desde, hasta }, hoy) : null), [areas, desde, hasta, hoy]), vuelta);
  const entreno = useMemo(() => (tramos.length === 0 || faltan.length > 0 ? null : new Set(sesionesDe(tramos.flatMap((t) => t.valor.registeredExecutions)).filter(realizada).map((s) => s.dia))), [tramos, faltan]);
  const horas = useMemo(() => aQueHora(registrado.dias, registrado.contextos, zona, PASO, entreno), [registrado.dias, registrado.contextos, zona, entreno]);
  const { de, a } = entreQueHoras(horas);
  const en = (minutos: number): number => ((minutos - de) / (a - de)) * 100;
  /** Cuánto sube cada punto de una pila: la más alta de todas entra justa. */
  const alto = Math.min(18, 84 / Math.max(1, ...horas.flatMap((h) => h.puntos.map((p) => p.pila))));
  const marcas = Array.from({ length: Math.floor((a - de) / 180) + 1 }, (_, i) => de + i * 180);
  return (
    <Caja titulo="A qué hora come" bajada={horas.length > 0 ? `La hora del medio de cada comida. Cada punto es una vez: donde se apilan, come más seguido a esa hora.${registrado.como.leyendo ? FALTA_LEER : ''}` : null}>
      {registrado.como.falla ? <Falla texto={horas.length > 0 ? 'Falta una parte de estas fechas: no se pudo leer.' : textoDelPorQue(registrado.como.falla.motivo, 'a qué hora come')} reintentar={registrado.como.reintentar} /> : null}
      {horas.length > 0 ? (
        <div className="be-nutri__horas">
          <ul>
            {horas.map((h) => (
              <li key={h.comida}>
                <span>{h.comida}</span>
                <b>{horaEnTexto(h.mediana).padStart(5, '0')}</b>
                {h.conSesion?.mediana != null && h.conSesion.registros >= POCAS && h.conSesion.registros < h.registros ? <small>{`${horaEnTexto(h.conSesion.mediana).padStart(5, '0')} los días que entrena`}</small> : null}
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
      ) : registrado.como.falla ? null : registrado.como.leyendo ? (
        <span className="be-espera be-general__espera" role="status" aria-label="Leyendo a qué hora come" />
      ) : (
        <p className="be-nota">En estas fechas no registró comidas del plan.</p>
      )}
    </Caja>
  );
}

/** ¿Los fines de semana come distinto? El dato, con cuántos días lo sostienen; no se explica. */
function PorDiaDeLaSemana({ rango, datos: { comido, comoComio } }: { rango: Rango; datos: LosDatos }) {
  const { hoy } = useFicha();
  const dias = useMemo(() => mediaDeCadaDia(comido.kcal, rango, hoy), [comido.kcal, rango, hoy]);
  const tope = Math.max(1, ...dias.map((d) => d.media ?? 0));
  const hay = dias.some((d) => d.media !== null);
  const { kcal: como } = comoComio;
  return (
    <Caja titulo="Las calorías, por día de la semana" bajada={hay ? `La media de los días con todas las cantidades.${como.leyendo ? FALTA_LEER : ''}` : null}>
      {como.falla ? <Falla texto={hay ? 'Falta una parte de estas fechas: no se pudo leer.' : textoDelPorQue(como.falla.motivo, 'sus calorías')} reintentar={como.reintentar} /> : null}
      {hay ? (
        <ul className="be-nutri__filas">
          {dias.map((d, i) => (
            <li key={DIAS_LARGOS[i]}>
              <span>
                {DIAS_LARGOS[i][0].toUpperCase() + DIAS_LARGOS[i].slice(1)}
                <small>{d.dias === 0 ? 'ningún día' : d.dias === 1 ? '1 día' : `${numero(d.dias)} días`}</small>
              </span>
              <i aria-hidden="true">{d.media === null ? null : <b style={conVariables({ '--de': 0, '--ancho': d.media / tope })} />}</i>
              <span>{d.media === null ? 'Sin dato' : `${numero(Math.round(d.media))}\u00a0kcal`}</span>
            </li>
          ))}
        </ul>
      ) : como.falla ? null : como.leyendo ? (
        <span className="be-espera be-general__espera" role="status" aria-label="Leyendo sus calorías" />
      ) : (
        <p className="be-nota">En estas fechas no hay días con todas las cantidades.</p>
      )}
    </Caja>
  );
}

const llano = (t: string): string => t.trim().toLocaleLowerCase('es');
/** De cuánto a cuánto da cada comida del plan de hoy, según la opción, y cuánto registró en promedio en esas fechas. */
function LaProteina({ rango, dia, suNombre }: { rango: Rango; dia: DiaLeido; /** Con un solo día en el plan no hace falta nombrarlo. */ suNombre: string | null }) {
  const filas = dia.comidas.flatMap((c): { readonly c: ComidaLeida; readonly min: number | null; readonly max: number | null }[] => {
    const valores = c.opciones.map((o) => o.total.proteinG.exacto);
    if (valores.length === 0 || valores.some((v) => v === null)) return [{ c, min: null, max: null }];
    const n = valores.map(Number);
    return [{ c, min: Math.min(...n), max: Math.max(...n) }];
  });
  const { lectura, releer } = useLoDeCadaComida(useFicha(), 'PROTEIN', rango);
  const suyas = lectura.tipo === 'lista' ? lectura.valor : [];
  const deEsa = (nombre: string) => suyas.find((x) => llano(x.meal) === llano(nombre))?.recorded ?? null;
  const hayRegistro = filas.some((f) => deEsa(f.c.nombre)?.value != null);
  const tope = Math.max(1, ...filas.flatMap((f) => [f.max ?? 0, deEsa(f.c.nombre)?.value ?? 0]));
  const total = rangoCortito(dia.rango.proteinG);
  return (
    <Caja titulo="La proteína, comida por comida" bajada={`Lo que da cada una en ${suNombre ? `«${suNombre}»` : 'el plan de hoy'}, según la opción que elija.${total ? ` En el día, ${total}\u00a0g.` : ''}${hayRegistro ? ' La marca es lo que registró en promedio.' : ''}`}>
      {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'lo que registró en cada comida')} reintentar={() => releer(true)} /> : null}
      <ul className="be-nutri__filas">
        {filas.map(({ c, min, max }) => {
          const registro = deEsa(c.nombre);
          return (
          <li key={c.clave}>
            <span>
              {c.nombre}
              {registro?.value != null ? <small>{`registró ${numero(Math.round(registro.value))}\u00a0g en ${registro.days === 1 ? '1 día' : `${numero(registro.days)} días`}`}</small> : null}
            </span>
            <i aria-hidden="true">
              {min === null || max === null ? null : <b style={conVariables({ '--de': min / tope, '--ancho': (max - min) / tope })} />}
              {registro?.value != null ? <small style={conVariables({ '--x': `${(registro.value / tope) * 100}%` })} /> : null}
            </i>
            <span>{min === null || max === null ? 'Sin dato' : Math.round(min) === Math.round(max) ? `${numero(Math.round(min))} g` : `${numero(Math.round(min))} a ${numero(Math.round(max))} g`}</span>
          </li>
          );
        })}
      </ul>
    </Caja>
  );
}
