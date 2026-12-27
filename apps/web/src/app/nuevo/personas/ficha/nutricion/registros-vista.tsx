'use client';

/**
 * Lo que registró: el calendario de cada comida de cada día, qué días anota y, abajo, la lista de lo que se eligió ver.
 * - **Cada día es un botón** que lo abre entero. Con el teclado se recorren con las flechas: hay uno solo en el orden del Tab.
 * - **La forma dice cómo quedó, no solo el color:** redondo, una opción del plan; cuadrado, otra cosa; un aro punteado, sin anotar.
 */
import { diasSinComidasDelPlan, contarLasVistas, diferenciaEnUnRenglon, numero, resumenDeUnDia, type ClaveDeVistaDeRegistros, type FilaDeRegistro } from '@be/domain';
import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Icono } from '../../../../../components/icono';
import { fechaCompleta, fechaCorta } from '../../../../../lib/fecha-en-palabras';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { Segmento } from '../../../piezas/segmento';
import { conVariables } from '../../../piezas/variables';
import { DibujoDelPlato } from '../../../plantillas/comidas/instrumentos';
import type { Etapa } from '../general/hechos';
import { LasFechas } from '../general/mando';
import { elQueSeVe, rangoDe } from '../general/mirada';
import { useFicha } from '../usar-ficha';
import { Frase } from './frase';
import { cuentasDe, elCalendario, fraseDeLosRegistros, lasDe, porDiaDeLaSemana, queFue, type Calendario, type ComoQuedo, type DiaDelCalendario } from './registros';
import { useLoRegistrado, type ElPlan, type LoRegistrado, type QueSeMiraAca } from './usar-lo-de-nutricion';

const SIN_ETAPAS: readonly Etapa[] = [];
const VISTAS: readonly { readonly valor: ClaveDeVistaDeRegistros; readonly texto: string; readonly titulo: string; readonly nada: string }[] = [
  { valor: 'TODAS', texto: 'Todas', titulo: 'Las que fueron otra cosa', nada: 'En estas fechas no registró comidas distintas de las del plan.' },
  { valor: 'COMIDA_DIFERENTE', texto: 'Otra cosa', titulo: 'Las que fueron otra cosa', nada: 'En estas fechas no registró comidas distintas de las del plan.' },
  { valor: 'DISTINTAS', texto: 'Otras cantidades', titulo: 'Del plan, con otras cantidades', nada: 'En estas fechas no informó cantidades distintas de las indicadas.' },
  { valor: 'SIN_CONFIRMAR', texto: 'Sin confirmar', titulo: 'Con las cantidades sin confirmar', nada: 'En estas fechas no quedaron cantidades sin confirmar.' },
  { valor: 'SIN_REGISTRO', texto: 'Sin anotar', titulo: 'Las que quedaron sin anotar', nada: 'En estas fechas anotó todas las comidas del plan.' },
];
const DE_LA_LINEA: readonly ClaveDeVistaDeRegistros[] = ['DISTINTAS', 'SIN_CONFIRMAR'];

export function Registros({ mira, plan }: { mira: QueSeMiraAca; plan: ElPlan }) {
  const { hoy } = useFicha();
  const { filtros, filtrar, abrir } = mira;
  const { ver } = filtros;
  const periodo = useMemo(() => elQueSeVe(filtros.periodo, hoy), [filtros.periodo, hoy]);
  const rango = useMemo(() => rangoDe(periodo, hoy), [periodo, hoy]);
  const lo = useLoRegistrado(rango);
  const { dias, como, comoFue, conLoQueFue } = lo;
  const calendario = useMemo(() => elCalendario(dias, ver, hoy), [dias, ver, hoy]);
  const cuantas = useMemo(() => ({ ...contarLasVistas(dias, conLoQueFue), SIN_REGISTRO: lasDe(dias, 'SIN_REGISTRO', hoy).length }), [dias, conLoQueFue, hoy]);
  const cuentas = useMemo(() => cuentasDe(dias, hoy), [dias, hoy]);
  const esperando = como.vacio && como.leyendo;
  // Con una parte sin leer no se cuenta ni se dice que no haya: lo que se ve es lo que se pudo leer.
  const faltaLeer = como.sinLeer.length > 0;
  const deLaLinea = DE_LA_LINEA.includes(ver);
  const sinPlan = useMemo(() => diasSinComidasDelPlan(dias.filter((d) => d.fecha !== hoy)), [dias, hoy]);
  const vista = VISTAS.find((v) => v.valor === ver)!;
  const lista = useMemo(() => lasDe(dias, ver === 'TODAS' ? 'COMIDA_DIFERENTE' : ver, hoy), [dias, ver, hoy]);
  return (
    <>
      <Frase trozos={faltaLeer && como.leyendo ? null : como.vacio || faltaLeer ? [] : fraseDeLosRegistros(cuentas)} />
      <div className="be-nutri__cabeza">
        <Segmento etiqueta="Qué comidas se ven" valor={ver} opciones={VISTAS.map((v) => ({ valor: v.valor, texto: v.texto, cuantas: v.valor === 'TODAS' || faltaLeer ? null : cuantas[v.valor] }))} alElegir={(v) => filtrar((f) => ({ ...f, ver: v }))} />
        <LasFechas periodo={periodo} rango={rango} etapas={SIN_ETAPAS} alElegir={(p) => filtrar((f) => ({ ...f, periodo: p }))} />
      </div>
      {como.falla ? <Falla texto={como.vacio ? textoDelPorQue(como.falla.motivo, 'lo que registró') : 'Falta una parte de estas fechas: no se pudo leer.'} reintentar={como.reintentar} /> : null}
      {!como.falla && (como.sinActualizar || comoFue.sinActualizar) ? (
        <Falla
          texto="No se pudo actualizar: esto es de la última vez que se leyó."
          reintentar={() => {
            como.reintentar();
            comoFue.reintentar();
          }}
        />
      ) : null}
      {esperando ? <span className="be-espera be-nutri__espera" role="status" aria-label="Leyendo lo que registró" /> : null}
      {calendario.dias.length > 0 ? <ElCalendario key={`${rango.desde}-${rango.hasta}`} calendario={calendario} ver={ver} conLoQueFue={conLoQueFue} hoy={hoy} abrir={abrir} /> : null}
      {!faltaLeer && sinPlan.sinPlan + sinPlan.sinDiaTipo > 0 ? <p className="be-nota">{losQueNoSeCuentan(sinPlan)}</p> : null}
      {como.vacio ? null : (
        <div className="be-nutri__dos">
          <QueDiasAnota lo={lo} hoy={hoy} />
          <section className="be-general__caja">
            <h3>{vista.titulo}</h3>
            {deLaLinea && comoFue.falla ? <Falla texto={textoDelPorQue(comoFue.falla.motivo, 'las cantidades que informó')} reintentar={comoFue.reintentar} /> : null}
            {(deLaLinea && comoFue.leyendo) || (lista.length === 0 && como.leyendo) ? (
              <span className="be-espera be-general__espera" role="status" aria-label={deLaLinea ? 'Leyendo las cantidades' : 'Leyendo el resto de estas fechas'} />
            ) : lista.length > 0 ? (
              <LaLista key={ver} filas={lista} plan={plan} abrir={abrir} />
            ) : faltaLeer || (deLaLinea && comoFue.sinLeer.length > 0) ? (
              deLaLinea && comoFue.falla ? null : <p className="be-nota">En lo que se pudo leer no hay ninguna.</p>
            ) : (
              <p className="be-nota">{vista.nada}</p>
            )}
          </section>
        </div>
      )}
    </>
  );
}

function losQueNoSeCuentan({ sinPlan, sinDiaTipo }: ReturnType<typeof diasSinComidasDelPlan>): string {
  const dias = (n: number): string => `${numero(n)} ${n === 1 ? 'día' : 'días'}`;
  return [sinPlan > 0 ? `En ${dias(sinPlan)} no había un plan vigente.` : '', sinDiaTipo > 0 ? `En ${dias(sinDiaTipo)} no se sabe cuál de los días del plan le tocaba, porque no anotó ninguna comida.` : ''].filter(Boolean).join(' ');
}

// ─── El calendario ────────────────────────────────────────────────────────────────────────────

const QUE_ES: readonly { readonly como: ComoQuedo; readonly dice: string }[] = [
  { como: 'opcion', dice: 'Una opción del plan' },
  { como: 'otra-cosa', dice: 'Otra cosa' },
  { como: 'sin-anotar', dice: 'Sin anotar' },
];
/** Lo que mueve cada tecla, en días. */
const MUEVE: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1, PageUp: -7, PageDown: 7, Home: -Infinity, End: Infinity };

function ElCalendario({ calendario: { comidas, conAparte, dias }, ver, conLoQueFue, hoy, abrir }: { calendario: Calendario; ver: ClaveDeVistaDeRegistros; conLoQueFue: boolean; hoy: string; abrir: (dia: string) => void }) {
  const corre = useRef<HTMLOListElement>(null);
  /** Lo que falta correr para ver lo último: al llegar un trimestre más viejo, lo que se mira queda donde estaba. */
  const hastaElFinal = useRef(0);
  const [conFoco, setConFoco] = useState<string | null>(null);
  const elegido = dias.findIndex((d) => d.dia.fecha === conFoco);
  const foco = elegido === -1 ? dias.length - 1 : elegido;
  /** El día por el que se pasa, con el puntero o con el teclado: se lee abajo. */
  const [pasando, setPasando] = useState<string | null>(null);
  // Se abre en lo último: si no entran todos los días, los más viejos quedan a la izquierda.
  useLayoutEffect(() => {
    const c = corre.current;
    if (c) c.scrollLeft = c.scrollWidth - c.clientWidth - hastaElFinal.current;
  }, [dias.length]);
  const conTeclas = (e: KeyboardEvent) => {
    const cuanto = MUEVE[e.key];
    if (cuanto === undefined || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    const a = Math.max(0, Math.min(dias.length - 1, foco + cuanto));
    setConFoco(dias[a]?.dia.fecha ?? null);
    corre.current?.querySelectorAll<HTMLElement>('button')[a]?.focus();
  };
  const filas = comidas.length + (conAparte ? 1 : 0);
  return (
    <div className="be-calendario" style={conVariables({ '--filas': filas })}>
      <ul aria-hidden="true">
        {comidas.map((c) => (
          <li key={c}>{c}</li>
        ))}
        {conAparte ? <li>Aparte</li> : null}
      </ul>
      <ol ref={corre} aria-label="Día por día. Cada uno se abre entero." onKeyDown={conTeclas} onScroll={({ currentTarget: c }) => { hastaElFinal.current = c.scrollWidth - c.clientWidth - c.scrollLeft; }} onPointerLeave={() => setPasando(null)} onBlur={() => setPasando(null)}>
        {dias.map((d, i) => (
          <UnDia key={d.dia.fecha} dia={d} conAparte={conAparte} conFecha={d.lunes && dias.length - 1 - i > 6} esHoy={d.dia.fecha === hoy} hoy={hoy} dice={loDeEseDia(d, conLoQueFue, ver)} enElTab={i === foco} alPasar={setPasando} alTocar={() => { setConFoco(d.dia.fecha); abrir(d.dia.fecha); }} />
        ))}
      </ol>
      <p className="be-calendario__que-es">
        {QUE_ES.map((q) => (
          <span key={q.como}>
            <i data-como={q.como} aria-hidden="true" />
            {q.dice}
          </span>
        ))}
        <span className="be-calendario__lee">{pasando ?? 'Tocá un día para verlo entero.'}</span>
      </p>
    </div>
  );
}

function loDeEseDia({ dia }: DiaDelCalendario, conLoQueFue: boolean, ver: ClaveDeVistaDeRegistros): string {
  const { principal, notas } = resumenDeUnDia(dia, conLoQueFue);
  const deLaVista = ver === 'TODAS' ? [] : dia.filas.filter((f) => lasDe([dia], ver, '').includes(f)).map((f) => f.comida ?? 'una comida aparte');
  return [principal, ...notas.map((n) => n.texto), ...(deLaVista.length > 0 ? [`De lo que se mira: ${deLaVista.join(', ')}`] : [])].map((t) => t.replace(/\.$/, '')).join('. ');
}

function UnDia({ dia: { dia, celdas, aparte, aparteSeVe, lunes }, conAparte, conFecha, esHoy, hoy, dice, enElTab, alPasar, alTocar }: { dia: DiaDelCalendario; conAparte: boolean; conFecha: boolean; esHoy: boolean; hoy: string; dice: string; enElTab: boolean; alPasar: (que: string) => void; alTocar: () => void }) {
  const entero = `${fechaCompleta(dia.fecha)}: ${dice}`;
  return (
    <li data-lunes={lunes ? '' : undefined} data-hoy={esHoy ? '' : undefined}>
      {conFecha ? <time dateTime={dia.fecha} aria-hidden="true">{fechaCorta(dia.fecha, dia.fecha)}</time> : esHoy ? <time dateTime={dia.fecha} aria-hidden="true">hoy</time> : null}
      <button type="button" tabIndex={enElTab ? 0 : -1} aria-haspopup="dialog" aria-label={entero} onPointerEnter={() => alPasar(entero)} onFocus={() => alPasar(entero)} onClick={alTocar}>
        {celdas.map((c, i) => (
          <i key={i} data-como={c.como} data-afuera={c.seVe ? undefined : ''} />
        ))}
        {conAparte ? <i data-como={aparte > 0 ? 'otra-cosa' : 'no-va'} data-afuera={aparteSeVe ? undefined : ''} /> : null}
      </button>
    </li>
  );
}

// ─── Qué días anota ───────────────────────────────────────────────────────────────────────────

const DIAS = [
  ['lun', 'Lunes'],
  ['mar', 'Martes'],
  ['mié', 'Miércoles'],
  ['jue', 'Jueves'],
  ['vie', 'Viernes'],
  ['sáb', 'Sábado'],
  ['dom', 'Domingo'],
] as const;

function QueDiasAnota({ lo: { dias, como }, hoy }: { lo: LoRegistrado; hoy: string }) {
  const filas = useMemo(() => porDiaDeLaSemana(dias, hoy), [dias, hoy]);
  return (
    <section className="be-general__caja">
      <h3>Qué días anota</h3>
      {filas.length === 0 ? (
        <p className="be-nota">{como.sinLeer.length > 0 ? 'En lo que se pudo leer' : 'En estas fechas'} no hay comidas del plan para contar.</p>
      ) : (
        <>
          <p className="be-nota">Cuántas veces anotó cada comida, de las que le tocaban ese día{como.sinLeer.length > 0 ? ' y se pudieron leer' : ''}. Lo más claro fue otra cosa.</p>
          <table className="be-anota">
            <thead>
              <tr>
                <td />
                {DIAS.map(([corto, entero]) => (
                  <th key={corto} scope="col">
                    <span aria-hidden="true">{corto}</span>
                    <span className="visualmente-oculto">{entero}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.comida}>
                  <th scope="row">{f.comida}</th>
                  {f.dias.map((d, i) => (
                    <td key={i}>
                      {d.veces === 0 ? (
                        <span className="visualmente-oculto">No le tocó</span>
                      ) : (
                        <>
                          <span className="be-anota__barra" aria-hidden="true" style={conVariables({ '--opcion': d.opcion / d.veces, '--otra': d.otraCosa / d.veces })}>
                            <i />
                            <i />
                          </span>
                          <b>{numero(d.opcion + d.otraCosa)}</b>
                          <small> de {numero(d.veces)}</small>
                        </>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}

// ─── La lista ─────────────────────────────────────────────────────────────────────────────────

const DE_A = 8;
function LaLista({ filas, plan, abrir }: { filas: readonly FilaDeRegistro[]; plan: ElPlan; abrir: (dia: string) => void }) {
  const { hoy } = useFicha();
  const [cuantas, setCuantas] = useState(DE_A);
  const quedan = filas.length - cuantas;
  return (
    <>
      <ul className="be-nutri__lista">
        {filas.slice(0, cuantas).map((f) => {
          const que = queFue(f);
          const opcion = f.estado === 'REGISTRADA' && que ? plan.laQueSeLlama(f.comida, que) : null;
          return (
            <li key={f.clave}>
              <DibujoDelPlato opcion={opcion ?? { grupos: [] }} foto={opcion ? plan.fotoDe(opcion) : null} />
              <span>
                <small>
                  {fechaCorta(f.fecha, hoy)} · {f.comida ?? 'Aparte del plan'}
                </small>
                {f.estado === 'SIN_REGISTRO' ? 'Sin anotar' : (que ?? 'Sin descripción')}
                {f.diferencias.length > 0 ? <small>{f.diferencias.map(diferenciaEnUnRenglon).join(' · ')}</small> : null}
              </span>
              <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => abrir(f.fecha)}>
                Ver
                <span className="visualmente-oculto"> el {fechaCompleta(f.fecha)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {quedan > 0 ? (
        <div className="be-general__pie">
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => setCuantas((n) => n + DE_A * 3)}>
            <Icono nombre="abajo" tamano={18} />
            Ver más, quedan {numero(quedan)}
          </button>
        </div>
      ) : null}
    </>
  );
}
