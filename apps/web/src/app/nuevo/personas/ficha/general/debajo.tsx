'use client';

/**
 * Lo que va debajo de las bandas: lo que está abierto, lo último que pasó y lo que contó; y, de esas mismas fechas, cómo se reparten las
 * calorías, qué músculos trabaja y qué medidas cambiaron más. Cada parte lee lo suyo cuando está por verse.
 */
import { composicionDeLosMacros, COPY_NOTAS_PROPIAS, fechaCivil, FORMULARIO_PARA_PEDIR, nombreDeZona, notasActivas, numero, ordenDeZona } from '@be/domain';
import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Enlace } from '../../../../../components/enlace';
import { Icono } from '../../../../../components/icono';
import { sumarMeses } from '../../../../../lib/fecha-en-palabras';
import { useALaVista } from '../../../../../lib/medios';
import { useNombresOcultos } from '../../../../../lib/nombres-ocultos';
import { useLoQueRespondio, useNotasPropias, useSusHabitos } from '../../../datos/contexto';
import type { EnElEstante } from '../../../datos/estante';
import { tramosDe, useLaLinea, useLoQueEscribio } from '../../../datos/seguimiento';
import { textoDelPorQue, type PorQueNo } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { conVariables } from '../../../piezas/variables';
import { AREA, elDiaCivil, elDiaDe, type Area } from '../../lectura';
import { IconoDelArea } from '../../pulso';
import { areaDeEntrada, diceLaFuente, paraTenerPresente } from '../contexto/respuestas';
import { hrefDeFicha, hrefDelDia } from '../rutas';
import { useFicha } from '../usar-ficha';
import { cambioEnPalabras, loQueMasSeMovio } from './antropometria';
import { useLoTrabajado } from './el-cuerpo';
import { loAbierto, loDeCadaArea, loUltimo } from './hechos';
import { indicadasPorSemana } from './leer';
import { MACROS, type Llevar, type Muestra, type Rango } from './mirada';
import { NOMBRE_DE_LA_MEDIDA, objetivoDe, resumenDe, valorDe } from './nutricion';
import { deSuBalanza, elPesoQueVale, loQueEscribio, renglonesDeLoCargado } from './registro';
import { PesosDeSuBalanza, Tira } from './tira';
import { useLoCargado, type LosDatos } from './usar-datos';

export function Caja({ titulo, bajada = null, pie = null, children }: { titulo: string; bajada?: ReactNode; pie?: ReactNode; children: ReactNode }) {
  return (
    <section className="be-general__caja">
      <h3>{titulo}</h3>
      {bajada ? <p className="be-nota">{bajada}</p> : null}
      {children}
      {pie ? <div className="be-general__pie">{pie}</div> : null}
    </section>
  );
}
/** Tres columnas, cada una a su alto: las partes se reparten en orden, y las que no hacen falta no dejan un hueco. */
export function EnTresColumnas({ partes }: { partes: readonly (readonly [string, ReactNode] | null)[] }) {
  const hay = partes.filter((p) => p !== null);
  return (
    <div className="be-general__debajo">
      {[0, 1, 2].map((n) => (
        <div key={n}>{hay.map(([clave, parte], i) => (i % 3 === n ? <Fragment key={clave}>{parte}</Fragment> : null))}</div>
      ))}
    </div>
  );
}
/** Espera a que se llegue a verla para leer lo suyo. */
export function CuandoSeVe({ children }: { children: ReactNode }) {
  const { ref, aLaVista } = useALaVista<HTMLDivElement>(true);
  return aLaVista ? children : <div ref={ref} className="be-general__caja be-general__caja--que-viene" />;
}
function Llega<V>({ lectura, que, releer, children }: { lectura: EnElEstante<V, PorQueNo>; que: string; releer: () => void; children: (v: V) => ReactNode }) {
  if (lectura.tipo === 'falla') return <Falla texto={lectura.motivo === 'NO_ESTA' ? 'Ahora no se puede ver: puede haber cambiado su permiso.' : textoDelPorQue(lectura.motivo, que)} reintentar={() => releer()} />;
  if (lectura.tipo !== 'lista') return <span className="be-espera be-general__espera" role="status" aria-label={`Leyendo ${que}`} />;
  return children(lectura.valor);
}

// ─── Lo que está abierto ──────────────────────────────────────────────────────────────────────

export function LoQueEstaAbierto() {
  const { id, hoy, zona, tablero, persona, areas, abrir, releer } = useFicha();
  const cosas = useMemo(() => {
    const lo = loDeCadaArea(tablero);
    const dia = (area: Area, instante: string | null | undefined) => (instante ? [{ area, dia: fechaCivil(instante, zona) }] : []);
    return loAbierto(id, hoy, (persona.pendientes ?? []).filter((p) => areas.includes(p.area)), [...dia('nutricion', lo.nutricion?.lastIntakeAt), ...dia('entrenamiento', lo.entrenamiento?.lastExecutionAt)], (d) => elDiaCivil(d, hoy));
  }, [id, hoy, zona, tablero, persona.pendientes, areas]);
  return (
    <Caja titulo="Lo que está abierto">
      {persona.pendientes === null ? <Falla texto="No se pudo leer lo que está pendiente: puede haber algo que acá no se ve." reintentar={releer} /> : null}
      {cosas.length === 0 && persona.pendientes !== null ? <p className="be-nota">{persona.pendienteEntero ? 'No queda nada pendiente con esta persona.' : 'En lo que se llegó a leer no queda nada pendiente.'}</p> : null}
      <ul className="be-por-hacer">
        {cosas.map(({ clave, area, que, como, boton, resolver }) => (
          <li key={clave}>
            <IconoDelArea area={area} />
            <p>
              <strong>{que}</strong>
              <small>{como}</small>
            </p>
            {!boton ? null : 'href' in resolver ? (
              <Enlace href={resolver.href} className="be-boton be-boton--secundario be-boton--compacto">
                {boton}
                <span className="visualmente-oculto">: {que}</span>
              </Enlace>
            ) : (
              <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => abrir(resolver.abre === 'whatsapp' ? { que: 'whatsapp' } : { que: 'contexto', ver: 'pedidos' })}>
                {boton}
                <span className="visualmente-oculto">: {que}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
    </Caja>
  );
}

// ─── Lo último ────────────────────────────────────────────────────────────────────────────────

const CUANTAS_COSAS = 7;
export function LoUltimo({ verTodo }: { verTodo: () => void }) {
  const ficha = useFicha();
  const { id, hoy, vuelta, areas } = ficha;
  const { lectura, releer } = useLaLinea(ficha, { desde: sumarMeses(hoy, -11), hasta: hoy }, null, vuelta);
  return (
    <Caja
      titulo="Lo último"
      pie={
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={verTodo}>
          La línea de tiempo
        </button>
      }
    >
      <Llega lectura={lectura} que="lo último que pasó" releer={releer}>
        {({ entradas }) => {
          const cosas = loUltimo(id, entradas, CUANTAS_COSAS).filter((c) => areas.includes(c.area));
          return cosas.length === 0 ? (
            <p className="be-nota">Todavía no pasó nada para contar.</p>
          ) : (
            <ol className="be-general__ultimo" data-con-anio={cosas.some((c) => c.dia.slice(0, 4) !== hoy.slice(0, 4)) || undefined}>
              {cosas.map((c) => {
                const dice = (
                  <>
                    <time dateTime={c.dia}>{elDiaCivil(c.dia, hoy)}</time>
                    <IconoDelArea area={c.area} tamano={15} />
                    <span>
                      {c.que}
                      <small>{c.detalle}</small>
                    </span>
                  </>
                );
                return (
                  <li key={c.clave}>
                    {c.href ? (
                      <Enlace href={c.href}>
                        {dice}
                        <Icono nombre="derecha" tamano={15} />
                      </Enlace>
                    ) : (
                      <div>{dice}</div>
                    )}
                  </li>
                );
              })}
            </ol>
          );
        }}
      </Llega>
    </Caja>
  );
}

// ─── Lo que contó, y las notas de quien mira ──────────────────────────────────────────────────

const CUANTAS_RESPUESTAS = 6;
/** Con más letras que esto, en media columna queda en cuatro renglones. */
const UNA_LARGA = 40;
export function LoQueConto() {
  const ficha = useFicha();
  const { areas, hoy, zona, abrir } = ficha;
  const { lectura, releer } = useLoQueRespondio(ficha);
  const habitos = useSusHabitos(ficha).lectura;
  const area = areaDeEntrada(null, areas);
  if (!area) return null;
  const dia = (iso: string) => elDiaDe(iso, hoy, zona);
  const respondio = lectura.tipo === 'lista' && lectura.valor.length > 0;
  return (
    <Caja
      titulo="Lo que contó"
      pie={
        !respondio ? null : (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => abrir({ que: 'contexto', ver: 'respuestas' })}>
          Todas sus respuestas
        </button>
        )
      }
    >
      <Llega lectura={lectura} que="lo que contó" releer={releer}>
        {(formularios) => {
          // De todas las áreas que se ven: lo que busca y lo que hay que cuidar primero, sin repetir la misma respuesta.
          const deCada = areas.map((a) => paraTenerPresente(a, { formularios, habitos: habitos.tipo === 'lista' ? habitos.valor.habitos : null, cuerpo: null }, { fecha: dia, hora: (iso) => iso.slice(11, 16) }));
          const cita = deCada.find((l) => l.enSusPalabras)?.enSusPalabras ?? null;
          const todos = [...new Map(deCada.flatMap((l) => l.grupos.filter((g) => !g.plegado).flatMap((g) => g.datos.filter((d) => !d.sensible))).map((d) => [`${d.pregunta}|${d.respuesta}`, d])).values()];
          // Un «No» también es una respuesta, pero primero va lo que sí hay que tener presente.
          const esUnNo = (d: { readonly respuesta: string }): boolean => /^(no|ninguna|ninguno)$/i.test(d.respuesta);
          const datos = [...todos.filter((d) => !esUnNo(d)), ...todos.filter(esUnNo)].slice(0, CUANTAS_RESPUESTAS);
          const fuente = cita?.fuente ?? datos[0]?.fuente ?? null;
          const pedir = FORMULARIO_PARA_PEDIR[AREA[area].alcance];
          if (!cita && datos.length === 0) {
            return (
              <>
                <p className="be-nota">{respondio ? 'Lo que contestó está en «Todas sus respuestas».' : pedir ? `Todavía no contestó «${pedir}». Con eso aparece acá lo que conviene tener presente.` : 'Todavía no contestó ningún formulario.'}</p>
                <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => abrir({ que: 'pedir', area })}>
                  Pedir información
                </button>
              </>
            );
          }
          return (
            <>
              {cita ? <blockquote className="be-general__cita">{cita.respuesta}</blockquote> : null}
              {fuente ? <p className="be-nota">{diceLaFuente(fuente, dia)}.</p> : null}
              <dl className="be-datos">
                {datos.map((d) => (
                  <div key={d.clave} data-larga={d.respuesta.length > UNA_LARGA ? '' : undefined}>
                    <dt>{d.pregunta}</dt>
                    <dd>{d.respuesta}</dd>
                  </div>
                ))}
              </dl>
            </>
          );
        }}
      </Llega>
      <LoQueEscribio />
    </Caja>
  );
}

const CUANTOS_ESCRITOS = 2;
/** Sus palabras, en las sesiones y en las notas del día, tal cual: BE no las interpreta. Sin nada escrito en los últimos tres meses, nada. */
function LoQueEscribio() {
  const ficha = useFicha();
  const { id, hoy, areas, vuelta } = ficha;
  const [todo, setTodo] = useState(false);
  const loDeAhora = useMemo(() => ({ desde: hoy, hasta: hoy }), [hoy]);
  const tramos = useMemo(() => (areas.includes('entrenamiento') ? tramosDe(loDeAhora, hoy) : null), [areas, loDeAhora, hoy]);
  const deLasSesiones = useLoQueEscribio(ficha, tramos, vuelta);
  const { dias, como } = useLoCargado(loDeAhora);
  const suyo = useMemo(
    () =>
      loQueEscribio(
        deLasSesiones.tramos.flatMap((t) => t.valor),
        dias,
      ),
    [deLasSesiones.tramos, dias],
  );
  const falla = deLasSesiones.falla ?? como.falla;
  if (!falla && suyo.length === 0) return null;
  return (
    <>
      <h4>Lo último que escribió</h4>
      {falla ? (
        <Falla
          texto={textoDelPorQue(falla.motivo, 'lo que escribió')}
          reintentar={() => {
            deLasSesiones.reintentar();
            como.reintentar();
          }}
        />
      ) : null}
      <ul className="be-general__notas">
        {suyo.slice(0, todo ? undefined : CUANTOS_ESCRITOS).map((e) => (
          <li key={e.clave}>
            <p>«{e.texto}»</p>
            <small>
              {e.donde === 'sesion' ? 'En la sesión' : 'En la nota'} del {elDiaCivil(e.dia, hoy)}
              {e.donde === 'sesion' ? (
                <Enlace href={hrefDelDia(id, 'entrenamiento', e.dia)} className="be-boton be-boton--quieto be-boton--compacto">
                  Verla
                  <span className="visualmente-oculto">, la del {elDiaCivil(e.dia, hoy)}</span>
                </Enlace>
              ) : null}
            </small>
          </li>
        ))}
      </ul>
      {suyo.length > CUANTOS_ESCRITOS ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-expanded={todo} onClick={() => setTodo(!todo)}>
          {todo ? 'Ver menos' : `Ver las ${numero(suyo.length)}`}
        </button>
      ) : null}
    </>
  );
}

// ─── Lo que carga cada día ────────────────────────────────────────────────────────────────────

/**
 * Lo que anota en su app: el sueño, los pasos y el peso de su balanza, en las mismas fechas que las bandas. Sin compartirlo no hay caja:
 * eso lo dice su contexto.
 */
export function LoQueCarga({ rango, dia, verElPeso }: { rango: Rango; dia: string | null; verElPeso: (() => void) | null }) {
  const { hoy } = useFicha();
  const { dias, desde, comparte, como } = useLoCargado(rango);
  const renglones = useMemo(() => renglonesDeLoCargado(dias, rango, hoy, dia), [dias, rango, hoy, dia]);
  const balanza = useMemo(() => deSuBalanza(dias, rango), [dias, rango]);
  if (como.falla) {
    return (
      <Caja titulo="Lo que carga cada día">
        <Falla texto={textoDelPorQue(como.falla.motivo, 'lo que carga cada día')} reintentar={como.reintentar} />
      </Caja>
    );
  }
  if (!comparte) return null;
  const nada = renglones.length === 0 && balanza.length === 0;
  return (
    <Caja
      titulo="Lo que carga cada día"
      bajada={
        <>
          Lo anota la persona en su app. Un día sin dato queda en blanco.
          {desde && desde > rango.desde ? ` Se ve desde el ${elDiaCivil(desde, hoy)}, cuando lo empezó a compartir.` : ''}
        </>
      }
      pie={
        verElPeso && balanza.length > 0 ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={verElPeso}>
            Su peso, con las tomas
          </button>
        ) : null
      }
    >
      {nada ? (
        como.leyendo ? <span className="be-espera be-general__espera" role="status" aria-label="Leyendo lo que carga cada día" /> : <p className="be-nota">En estas fechas no cargó nada.</p>
      ) : (
        <ul className="be-general__carga">
          {renglones.map((r) => (
            <li key={r.dato}>
              <Tira renglon={r} dia={dia} />
              <DeUnDato nombre={r.nombre} valor={r.valor} como={r.como} />
            </li>
          ))}
          {balanza.length > 0 ? (
            <li>
              <PesosDeSuBalanza balanza={balanza} rango={rango} dia={dia} />
              <DeUnDato nombre="Peso, en su balanza" {...elPesoQueVale(balanza, hoy, dia)} />
            </li>
          ) : null}
        </ul>
      )}
    </Caja>
  );
}
const DeUnDato = ({ nombre, valor, como }: { nombre: string; valor: string; como: string }) => (
  <p>
    <span>{nombre}</span>
    <b>{valor}</b>
    <small>{como}</small>
  </p>
);

const CUANTAS_NOTAS = 3;
export function TusNotas() {
  const ficha = useFicha();
  const { hoy, zona, abrir } = ficha;
  const { lectura, releer } = useNotasPropias(ficha);
  const ocultos = useNombresOcultos();
  return (
    <Caja
      titulo="Tus notas"
      pie={
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => abrir({ que: 'contexto', ver: 'notas' })}>
          <Icono nombre="mas" tamano={15} />
          Escribir una
        </button>
      }
    >
      <Llega lectura={lectura} que="tus notas" releer={releer}>
        {({ notas }) => {
          const activas = notasActivas(notas);
          if (activas.length === 0) return <p className="be-nota">Solo las ves vos. Todavía no hay ninguna.</p>;
          // Lo que se anota de alguien dice quién es: con los nombres ocultos, se lee en el contexto y a pedido.
          if (ocultos) return <p className="be-nota">{COPY_NOTAS_PROPIAS.ocultas}</p>;
          return (
            <ul className="be-general__notas">
              {activas.slice(0, CUANTAS_NOTAS).map((n) => (
                <li key={n.noteId}>
                  <p>{n.text}</p>
                  <small>{elDiaDe(n.recordedAt, hoy, zona)}</small>
                </li>
              ))}
            </ul>
          );
        }}
      </Llega>
    </Caja>
  );
}

// ─── De esas fechas ───────────────────────────────────────────────────────────────────────────

/** Los tres macros, en gramos y en cuánto de las calorías: lo que registró y lo que indica el objetivo. */
export function RepartoDeLasCalorias({ rango, datos }: { rango: Rango; datos: LosDatos }) {
  const { hoy } = useFicha();
  const { comido, comoComio, pedirMacros } = datos;
  useEffect(() => pedirMacros(), [pedirMacros]);
  const media = { proteinas: resumenDe(comido.proteinas, rango, hoy), carbohidratos: resumenDe(comido.carbohidratos, rango, hoy), grasas: resumenDe(comido.grasas, rango, hoy) };
  const registro = { proteinas: media.proteinas.media, carbohidratos: media.carbohidratos.media, grasas: media.grasas.media };
  const objetivo = { proteinas: objetivoDe(comido.proteinas, rango.hasta), carbohidratos: objetivoDe(comido.carbohidratos, rango.hasta), grasas: objetivoDe(comido.grasas, rango.hasta) };
  const filas = [
    { nombre: 'Registró', gramos: registro, reparto: composicionDeLosMacros(registro) },
    { nombre: 'Indica el objetivo', gramos: objetivo, reparto: composicionDeLosMacros(objetivo) },
  ].filter((f) => f.reparto !== null);
  const como = MACROS.map((m) => comoComio[m]);
  const falla = como.find((c) => c.falla);
  return (
    <Caja titulo="Cómo se reparten las calorías" bajada={filas.length > 0 ? `De cada 100 kcal, cuántas da cada macro. En promedio por día${media.proteinas.media === null ? '' : `, con ${numero(media.proteinas.enteros)} días completos`}.` : null}>
      {falla?.falla ? (
        <Falla texto={textoDelPorQue(falla.falla.motivo, 'sus macros')} reintentar={falla.reintentar} />
      ) : como.some((c) => c.vacio && c.leyendo) ? (
        <span className="be-espera be-general__espera" role="status" aria-label="Leyendo sus macros" />
      ) : filas.length === 0 ? (
        <p className="be-nota">Hacen falta 4 días con las cantidades de los tres macros.</p>
      ) : (
        <table className="be-general__reparto">
          <thead>
            <tr>
              <td />
              {MACROS.map((m) => (
                <th key={m} scope="col" data-tono={m}>
                  {NOMBRE_DE_LA_MEDIDA[m]}
                </th>
              ))}
            </tr>
          </thead>
          {filas.map((f) => (
            <tbody key={f.nombre}>
              <tr>
                <td colSpan={4}>
                  <span className="be-reparto" aria-hidden="true">
                    {MACROS.map((m) => (
                      <i key={m} data-tono={m} style={conVariables({ '--parte': f.reparto!.partes[m] })} />
                    ))}
                  </span>
                </td>
              </tr>
              <tr>
                <th scope="row">{f.nombre}</th>
                {MACROS.map((m) => (
                  <td key={m}>
                    <b>{numero(f.reparto!.partes[m], 0)} de 100</b>
                    <small>{valorDe(m, f.gramos[m] ?? 0)} g</small>
                  </td>
                ))}
              </tr>
            </tbody>
          ))}
        </table>
      )}
    </Caja>
  );
}

const CUANTOS_MUSCULOS = 7;
/** Las series de cada músculo en una semana, con las que indica el plan. Es, además, la forma de elegir un músculo sin el dibujo. */
export function QueTrabaja({ rango, datos, dia, bandas, llevar }: { rango: Rango; datos: LosDatos; dia: string | null; bandas: readonly Muestra[]; llevar: Llevar }) {
  const [todos, setTodos] = useState(false);
  const { series, esa, semanas } = useLoTrabajado(datos, rango, dia);
  const indicadas = useMemo(() => indicadasPorSemana(datos.agendas), [datos.agendas]);
  const filas = [...new Set([...series.keys()])].map((zona) => ({ zona, hechas: series.get(zona) ?? 0, plan: indicadas(dia ?? rango.hasta, zona) })).sort((a, b) => b.hechas - a.hechas || ordenDeZona(a.zona) - ordenDeZona(b.zona));
  const tope = Math.max(1, ...filas.flatMap((f) => [f.hechas, f.plan ?? 0]));
  const elegida = bandas.flatMap((b) => (b.que === 'musculo' ? [b.zona] : []));
  const conPlan = filas.some((f) => f.plan !== null);
  return (
    <Caja
      titulo="Qué trabaja por semana"
      bajada={filas.length > 0 ? `Series por músculo ${esa ? 'de esa semana' : `en promedio de ${semanas === 1 ? 'la semana' : `las ${semanas} semanas`} con sesiones`}${conPlan ? '; la raya, lo que indica el plan' : ''}.` : null}
      pie={
        filas.length > CUANTOS_MUSCULOS ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-expanded={todos} onClick={() => setTodos(!todos)}>
            {todos ? 'Ver menos' : `Ver los ${filas.length}`}
          </button>
        ) : null
      }
    >
      {datos.sinCatalogo ? (
        <p className="be-nota">No se pudo leer qué músculos trabaja cada ejercicio.</p>
      ) : filas.length === 0 ? (
        <p className="be-nota">{datos.comoEntreno.leyendo ? 'Leyendo sus sesiones…' : 'Sin sesiones hechas en estas fechas.'}</p>
      ) : (
        <ul className="be-general__barras" data-tono="entrenamiento">
          {filas.slice(0, todos ? undefined : CUANTOS_MUSCULOS).map(({ zona, hechas, plan }) => (
            <li key={zona}>
              <button type="button" aria-pressed={elegida.includes(zona)} onClick={() => (elegida.includes(zona) ? llevar({ area: 'entrenamiento', que: 'todos' }, { area: 'entrenamiento', que: 'musculo', zona }) : llevar({ area: 'entrenamiento', que: 'musculo', zona }))}>
                <span>{nombreDeZona(zona)}</span>
                <i aria-hidden="true" style={conVariables({ '--va': `${(hechas / tope) * 100}%`, ...(plan === null ? {} : { '--plan': `${(plan / tope) * 100}%` }) })} data-con-plan={plan === null ? undefined : ''} />
                <b>{numero(hechas, 1)}</b>
                <span className="visualmente-oculto">
                  {hechas === 1 ? 'serie' : 'series'}{plan === null ? '' : `; el plan indica ${numero(plan, 1)}`}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Caja>
  );
}

const CUANTAS_MEDIDAS = 6;
export function LoQueMasSeMovio({ rango, datos, bandas, llevar }: { rango: Rango; datos: LosDatos; bandas: readonly Muestra[]; llevar: Llevar }) {
  const { id, hoy } = useFicha();
  const filas = useMemo(() => loQueMasSeMovio(datos.tomas, rango, CUANTAS_MEDIDAS), [datos.tomas, rango]);
  const cuantas = datos.tomas.filter((t) => t.dia >= rango.desde && t.dia <= rango.hasta).length;
  const elegida = bandas.flatMap((b) => (b.que === 'medida' ? [b.medida] : []));
  return (
    <Caja
      titulo="Lo que más se movió"
      bajada={filas.length > 0 ? `De la toma del ${elDiaCivil(filas[0]!.desde.fecha, hoy)} a la del ${elDiaCivil(filas[0]!.hasta.fecha, hoy)}, en proporción a lo que medía.` : null}
      pie={
        datos.tomas.length > 0 ? (
          <Enlace href={hrefDeFicha(id, 'antropometria', 'tomas')} className="be-boton be-boton--secundario be-boton--compacto">
            Todas las medidas
          </Enlace>
        ) : null
      }
    >
      {filas.length === 0 ? (
        <p className="be-nota">{datos.comoMidio.leyendo ? 'Leyendo sus tomas…' : cuantas < 2 ? 'Hacen falta dos tomas en estas fechas para ver qué cambió.' : 'Entre las tomas de estas fechas, nada cambió.'}</p>
      ) : (
        <ul className="be-general__movio">
          {filas.map((f) => (
            <li key={f.codigo}>
              <button type="button" aria-pressed={elegida.includes(f.codigo)} onClick={() => (elegida.includes(f.codigo) ? llevar({ area: 'antropometria', que: 'kilos' }, { area: 'antropometria', que: 'medida', medida: f.codigo }) : llevar({ area: 'antropometria', que: 'medida', medida: f.codigo }))}>
                <span>{f.nombre}</span>
                <small>
                  {numero(f.desde.valor, 1)} a {numero(f.hasta.valor, 1)} {f.hasta.unidad}
                </small>
                <b>{cambioEnPalabras(f.cambio)}</b>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Caja>
  );
}
