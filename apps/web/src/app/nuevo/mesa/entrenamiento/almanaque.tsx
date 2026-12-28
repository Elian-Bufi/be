'use client';

/**
 * El almanaque del plan: cada día del color de su fase, con el número de la sesión que toca. Al costado van dos meses; entero, todos.
 * - **Tocar un día** muestra esa sesión en la mesa y dice abajo cuál es. Desde ahí se pasa esa sola fecha a otro día, o se la devuelve
 *   al suyo.
 * - **Con el teclado** se entra una vez y se recorre con las flechas, de un día con sesión al siguiente; ↑ y ↓ van de a una semana.
 * - **Sin fecha de inicio o sin días** no hay nada que ubicar: se dice, con el camino para resolverlo.
 */
import { fechasDeLasFases, finDelPlan, mesDelAlmanaque, mesParaAbrir, otroMes, sumarDias, ventanasDeLasSesiones } from '@be/domain';
import { useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { Icono } from '../../../../components/icono';
import { DIAS_CORTOS, DIAS_DE_LA_GRILLA, fechaCompleta, MESES_LARGOS } from '../../../../lib/fecha-en-palabras';
import { sesionesDelPlan } from '../../../pro/advisees/training/copiar-a';
import { elDia } from '../../piezas/fecha';
import { agendaALaVista, nombreDeFase, nombreDeSesion, sesionEn } from './cambios';
import { useMesa } from './contexto';
import type { Lugar } from './historia';
import { mesesDelPlan, vecinoDe } from './almanaque-del-plan';

interface DondeEsta {
  readonly lugar: Lugar;
  readonly nombre: string;
  readonly fase: string;
  readonly numero: number;
}

const mesEnPalabras = (mes: string, conAnio: boolean): string => `${MESES_LARGOS[Number(mes.slice(5, 7)) - 1]}${conAnio ? ` ${mes.slice(0, 4)}` : ''}`;

export function Almanaque({ cuantosMeses = null, cabeza = null }: { /** `null`: todos los del plan. */ cuantosMeses?: number | null; cabeza?: ReactNode }) {
  const { borrador, hoy, franja, lugar, mirar, abrir, persona } = useMesa();
  const { estado } = borrador;
  const { bloques, planificacion: plan } = estado;
  const caja = useRef<HTMLDivElement>(null);
  const [desde, setDesde] = useState<string | null>(null);
  const [dia, setDia] = useState<string | null>(null);

  const agenda = useMemo(() => agendaALaVista(estado), [estado]);
  const donde = useMemo(
    () =>
      new Map(
        sesionesDelPlan(bloques).flatMap((s): (readonly [string, DondeEsta])[] => {
          const l = { fase: s.i, micro: s.j, sesion: s.k };
          const una = sesionEn(bloques, l);
          return una?.sessionId ? [[una.sessionId, { lugar: l, nombre: nombreDeSesion(una, s.k), fase: nombreDeFase(bloques[s.i]!, s.i), numero: s.k + 1 }]] : [];
        }),
      ),
    [bloques],
  );
  const todos = useMemo(() => mesesDelPlan(plan, bloques, hoy), [plan, bloques, hoy]);
  // Si el plan cambió de fechas, el mes que se miraba puede no ser del plan: se vuelve al que conviene.
  const primero = cuantosMeses === null ? 0 : Math.min(Math.max(0, todos.indexOf(desde && todos.includes(desde) ? desde : mesParaAbrir(plan, hoy))), Math.max(0, todos.length - cuantosMeses));
  const aLaVista = cuantosMeses === null ? todos : todos.slice(primero, primero + cuantosMeses);
  const meses = useMemo(() => {
    const fechas = fechasDeLasFases(plan, bloques);
    const ventanas = ventanasDeLasSesiones(plan, bloques);
    return aLaVista.map((mes) => ({ mes, semanas: mesDelAlmanaque(mes, fechas, agenda, ventanas, hoy) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- los meses a la vista se comparan por lo que dicen
  }, [aLaVista.join('|'), plan, bloques, agenda, hoy]);

  if (!plan.startDate) {
    return (
      <div className="be-mesaent__almanaque">
        <h2>El almanaque</h2>
        <p className="be-nota">{persona ? 'Con una fecha de inicio, acá se ve qué toca cada día.' : 'Una plantilla no tiene fechas: las toma el plan de cada persona.'}</p>
        {persona ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => abrir({ que: 'configurar' })}>
            Elegir cuándo empieza
          </button>
        ) : null}
      </div>
    );
  }

  const descargas = franja.flatMap((f) => f.semanas.filter((s) => s.descarga && s.desde).map((s) => s.desde!));
  const esDescarga = (fecha: string): boolean => descargas.some((d) => fecha >= d && fecha < sumarDias(d, 7));
  const conSesion = meses.flatMap(({ semanas }) => semanas.flatMap((s) => s.dias.filter((d) => d.delMes && d.sesiones.length > 0).map((d) => d.fecha)));
  const esteId = sesionEn(bloques, lugar)?.sessionId ?? null;
  const alcanzable = dia && conSesion.includes(dia) ? dia : (conSesion.find((f) => f >= hoy) ?? conSesion[0] ?? null);
  const anios = new Set(todos.map((m) => m.slice(0, 4)));
  const elegir = (fecha: string, sesiones: readonly string[]) => {
    setDia(fecha);
    const una = donde.get(sesiones[0] ?? '');
    if (una) mirar(una.lugar);
  };
  const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
    const actual = (e.target as HTMLElement).dataset.dia;
    const a = actual ? vecinoDe(conSesion, actual, e.key) : null;
    if (!a) return;
    e.preventDefault();
    caja.current?.querySelector<HTMLElement>(`[data-dia="${a}"]`)?.focus();
  };
  const elegido = dia ? meses.flatMap(({ semanas }) => semanas.flatMap((s) => s.dias)).find((d) => d.fecha === dia && d.delMes) : undefined;

  return (
    <div ref={caja} className="be-mesaent__almanaque" data-entero={cuantosMeses === null ? '' : undefined} onKeyDown={alTeclear}>
      {cabeza ? (
        <div className="be-mesaent__almanaque-cabeza">
          <h2>El almanaque</h2>
          {cuantosMeses !== null && todos.length > cuantosMeses ? (
            <>
              <button type="button" className="be-redondo" aria-label="Meses anteriores" disabled={primero === 0} onClick={() => setDesde(otroMes(todos[primero]!, -1))}>
                <Icono nombre="izquierda" tamano={18} />
              </button>
              <button type="button" className="be-redondo" aria-label="Meses siguientes" disabled={primero + cuantosMeses >= todos.length} onClick={() => setDesde(otroMes(todos[primero]!, 1))}>
                <Icono nombre="derecha" tamano={18} />
              </button>
            </>
          ) : null}
          {cabeza}
        </div>
      ) : null}
      {!agenda || agenda.sessions.every((s) => s.weekdays.length === 0) ? (
        <p className="be-nota be-mesaent__sin-dias">
          Las sesiones todavía no tienen días: elige la persona cuándo hace cada una.{' '}
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => abrir({ que: 'dias' })}>
            Elegir los días
          </button>
        </p>
      ) : null}
      <div className="be-mesaent__meses">
        {meses.map(({ mes, semanas }) => (
          <table key={mes} className="be-mesaent__mes">
            <caption>{mesEnPalabras(mes, anios.size > 1)}</caption>
            <thead>
              <tr>
                {DIAS_DE_LA_GRILLA.map((d, n) => (
                  <th key={d} scope="col">
                    <span aria-hidden="true">{d}</span>
                    <span className="visualmente-oculto">{DIAS_CORTOS[n]}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {semanas.map((s) => (
                <tr key={s.dias[0]!.fecha}>
                  {s.dias.map((d) => {
                    if (!d.delMes) return <td key={d.fecha} />;
                    const suyas = d.sesiones.flatMap((id) => donde.get(id) ?? []);
                    const n = Number(d.fecha.slice(8));
                    const color = d.fase === null ? null : franja[d.fase]?.color;
                    return (
                      <td
                        key={d.fecha}
                        style={color ? ({ '--fase': `var(--fase-${color})` } as CSSProperties) : undefined}
                        data-fase={color ? '' : undefined}
                        data-descarga={esDescarga(d.fecha) ? '' : undefined}
                        data-hoy={d.hoy ? '' : undefined}
                        data-esta={esteId && d.sesiones.includes(esteId) ? '' : undefined}
                        data-elegido={d.fecha === dia ? '' : undefined}
                      >
                        {suyas.length > 0 ? (
                          <button
                            type="button"
                            data-dia={d.fecha}
                            tabIndex={d.fecha === alcanzable ? 0 : -1}
                            aria-label={`${fechaCompleta(d.fecha)}: ${suyas.map((x) => x.nombre).join(' y ')}${d.hoy ? '. Es hoy' : ''}`}
                            aria-pressed={d.fecha === dia}
                            onClick={() => elegir(d.fecha, d.sesiones)}
                          >
                            {n}
                            <b aria-hidden="true">{suyas.map((x) => x.numero).join('·')}</b>
                          </button>
                        ) : (
                          <span>
                            {n}
                            {d.hoy ? <span className="visualmente-oculto"> (hoy)</span> : null}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
      <div aria-live="polite">{elegido && elegido.sesiones.length > 0 ? <DelDia fecha={elegido.fecha} sesiones={elegido.sesiones} donde={donde} /> : null}</div>
      <p className="be-nota be-mesaent__leyenda">{conSesion.length > 0 ? 'El número es el de la sesión. ' : ''}{descargas.length > 0 ? 'Lo rayado es descarga. ' : ''}{plan.weeks ? `Termina el ${elDia(finDelPlan(plan.startDate, plan.weeks))}.` : ''}</p>
    </div>
  );
}

/** Qué toca el día elegido, y pasarlo a otro. */
function DelDia({ fecha, sesiones, donde }: { fecha: string; sesiones: readonly string[]; donde: ReadonlyMap<string, DondeEsta> }) {
  const { borrador, lugar, mirar, abrir, cambiar } = useMesa();
  const agenda = agendaALaVista(borrador.estado);
  const varias = sesiones.length > 1;
  return (
    <div className="be-mesaent__del-dia">
      <h3>{fechaCompleta(fecha)}</h3>
      {sesiones.map((id) => {
        const s = donde.get(id);
        if (!s) return null;
        const movida = agenda?.moves.find((m) => m.sessionId === id && m.to === fecha) ?? null;
        const esEsta = s.lugar.fase === lugar.fase && s.lugar.micro === lugar.micro && s.lugar.sesion === lugar.sesion;
        return (
          <div key={id}>
            <p>
              <strong>{s.nombre}</strong> <span className="be-nota">{movida ? `en lugar del ${fechaCompleta(movida.from)}` : s.fase}</span>
            </p>
            {varias && !esEsta ? (
              <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => mirar(s.lugar)}>
                Abrirla
              </button>
            ) : null}
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => abrir({ que: 'fecha', sesion: id, fecha })}>
              Pasarla a otro día
            </button>
            {movida ? (
              <button
                type="button"
                className="be-boton be-boton--quieto be-boton--compacto"
                onClick={() => cambiar((e) => ({ ...e, agenda: agenda && { ...agenda, moves: agenda.moves.filter((m) => m !== movida && !(m.sessionId === id && m.to === fecha)) } }), { que: `«${s.nombre}» vuelve al ${elDia(movida.from)}.` })}
              >
                Volver a su día
              </button>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
