'use client';

/**
 * «Chequeo semanal» en el Resumen de la persona (DL-261; Dirección, 2026-12-26). El profesional lo enciende con un día, y ve
 * semana por semana lo que la persona contó al lado de sus sesiones y de los días en que registró comidas.
 *
 * - **Una semana sin responder va punteada**, nunca en cero, y la línea se corta ahí.
 * - **No explica:** cuando hay de los dos lados, escribe las sesiones de cada semana y dice que coincidir no es causar.
 * - **Las lecturas:** API-CHS-01 y, solo con alguna semana, API-PRJ-01 de esas fechas (las sesiones y los días con comidas),
 *   cada una con el acceso de su área. Sin acceso al chequeo (el 404 de lo inexistente) no hay tarjeta.
 */
import {
  COPY_CHEQUEO,
  DIA_SUGERIDO,
  DIAS_DEL_CHEQUEO,
  diasDelChequeo,
  hechosPorChequeo,
  loQueCoincide,
  NIVELES_DEL_CHEQUEO,
  PREGUNTAS_DEL_CHEQUEO,
  type ChequeoDeLaPersona,
  type DiaDelChequeo,
  type PreguntaDelChequeo,
  type SemanaDelChequeo,
} from '@be/domain';
import { useId, useState } from 'react';
import { BloqueDeEstado } from '../../../../components/estados';
import { Aviso } from '../../../../components/formulario';
import { Icono } from '../../../../components/icono';
import { api } from '../../../../lib/api';
import { diaDelAnioEnCurso } from '../../../../lib/formato';
import { mensajeDeFallo, useClaveDeIntento } from '../../../../lib/intento';
import { useLeido } from '../graficos/entrenamiento/lecturas-del-ejercicio';
import { leerProyeccionCompartida } from '../graficos/lecturas';
import { razonDeFalla, useLectura, useSeguimiento } from './contexto';
import { hoyEn } from './estado';
import { enumerar } from './etapas-en-pantalla';
import { ICONO_DE_FALLA } from './iconos-de-metrica';

const T = COPY_CHEQUEO;
const DIA_CORTO: Readonly<Record<DiaDelChequeo, string>> = { 1: 'Lun', 2: 'Mar', 3: 'Mié', 4: 'Jue', 5: 'Vie', 6: 'Sáb', 7: 'Dom' };
/** «los domingos», «los lunes». */
const losDias = (d: DiaDelChequeo): string => `los ${T.dia[d]}${d >= 6 ? 's' : ''}`;
const ALTURA = { LOW: 82, MEDIUM: 50, HIGH: 18 } as const;

export function ChequeoSemanalEnLaFicha() {
  const { token, asesoradoId, versionDeAcceso } = useSeguimiento();
  const id = useId();
  /** Lo que devolvió el último cambio: es la misma lectura, sin volver a pedirla. */
  const [cambiado, setCambiado] = useState<{ readonly de: string; readonly datos: ChequeoDeLaPersona } | null>(null);
  const { lectura, recargar } = useLectura(`chequeo|${asesoradoId}|${versionDeAcceso}`, () => api.chequeoSemanalDeLaPersona(token, asesoradoId));
  if (lectura.tipo === 'cargando' || lectura.tipo === 'no-disponible') return null;
  if (lectura.tipo === 'error') {
    return (
      <section className="chequeo-semanal" aria-labelledby={`${id}-titulo`}>
        <h2 id={`${id}-titulo`}>Chequeo semanal</h2>
        <BloqueDeEstado tipo="error" icono={ICONO_DE_FALLA[lectura.motivo]} titulo="No pudimos leer el chequeo semanal" onReintentar={recargar} deQue="del chequeo semanal">
          {razonDeFalla(lectura.motivo)}
        </BloqueDeEstado>
      </section>
    );
  }
  const datos = cambiado?.de === asesoradoId ? cambiado.datos : lectura.datos.data;
  return (
    <section className="chequeo-semanal" aria-labelledby={`${id}-titulo`} data-chequeo-semanal={datos.status}>
      <Encabezado id={`${id}-titulo`} datos={datos} alCambiar={(nuevos) => setCambiado({ de: asesoradoId, datos: nuevos })} />
      {datos.weeks.length > 0 ? <LasSemanas key={datos.weeks.map((w) => w.date).join('|')} semanas={datos.weeks} abierto={datos.status === 'ON'} /> : null}
    </section>
  );
}

// ─── Encenderlo, cambiar el día o apagarlo ─────────────────────────────────

function Encabezado({ id, datos, alCambiar }: { id: string; datos: ChequeoDeLaPersona; alCambiar: (d: ChequeoDeLaPersona) => void }) {
  const { token, asesoradoId, sesionPerdida } = useSeguimiento();
  const intento = useClaveDeIntento();
  const encendido = datos.status === 'ON';
  const [eligiendo, setEligiendo] = useState(false);
  const [dia, setDia] = useState<DiaDelChequeo>(datos.weekday ?? DIA_SUGERIDO);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<{ readonly tipo: 'exito' | 'error'; readonly texto: string } | null>(null);
  const hoy = hoyEn();

  async function mandar(pedido: { status: 'ON'; weekday: DiaDelChequeo } | { status: 'OFF' }) {
    if (enviando) return;
    setEnviando(true);
    setAviso(null);
    const r = await api.configurarChequeoSemanal(token, asesoradoId, pedido, intento.actual(JSON.stringify(pedido)));
    intento.registrar(r);
    setEnviando(false);
    if (sesionPerdida(r)) return;
    if (!r.ok) return setAviso({ tipo: 'error', texto: mensajeDeFallo(r) });
    alCambiar(r.datos.data);
    setEligiendo(false);
    setAviso({ tipo: 'exito', texto: pedido.status === 'OFF' ? (datos.weeks.some((w) => w.answer) ? 'Lo apagaste. Lo que respondió queda.' : 'Lo apagaste.') : encendido ? 'Cambiaste el día.' : 'Lo encendiste.' });
  }

  return (
    <div className="chequeo-semanal__encabezado">
      <div className="chequeo-semanal__que">
        <h2 id={id}>
          <Icono nombre="calendario" tamano={20} />
          Chequeo semanal
        </h2>
        <p className="nota">
          {encendido && datos.weekday
            ? `Se lo pregunta ${losDias(datos.weekday)}. ${datos.nextDate === hoy ? 'Hoy le toca.' : `La próxima vez, el ${diaDelAnioEnCurso(datos.nextDate ?? hoy, hoy)}.`}`
            : 'Una vez por semana, cuatro toques: hambre, energía, descanso y lo que más le costó.'}
        </p>
      </div>
      {eligiendo ? null : (
        <div className="chequeo-semanal__acciones">
          <button type="button" className="boton boton--secundario" onClick={() => { setAviso(null); setEligiendo(true); }} data-chequeo-elegir>
            {encendido ? 'Cambiar el día' : 'Encender'}
          </button>
          {encendido ? (
            <button type="button" className="boton boton--secundario" onClick={() => void mandar({ status: 'OFF' })} disabled={enviando} aria-busy={enviando} data-chequeo-apagar>
              Apagar
            </button>
          ) : null}
        </div>
      )}
      {eligiendo ? (
        <form
          className="chequeo-semanal__dia"
          onSubmit={(e) => {
            e.preventDefault();
            void mandar({ status: 'ON', weekday: dia });
          }}
        >
          <fieldset className="segmentos segmentos--que-bajan">
            <legend>Qué día se lo pregunta</legend>
            <div className="segmentos__fila">
              {DIAS_DEL_CHEQUEO.map((d) => (
                <label key={d} className="segmento">
                  <input type="radio" name={`${id}-dia`} value={d} checked={dia === d} onChange={() => setDia(d)} />
                  <span aria-hidden="true">{DIA_CORTO[d]}</span>
                  <span className="visualmente-oculto">{T.dia[d]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="chequeo-semanal__acciones">
            <button type="submit" className="boton boton--primario" disabled={enviando} aria-busy={enviando} data-chequeo-guardar>
              {encendido ? 'Guardar' : 'Encender'}
            </button>
            <button type="button" className="boton boton--secundario" onClick={() => setEligiendo(false)} disabled={enviando}>
              Volver
            </button>
          </div>
        </form>
      ) : null}
      {aviso ? <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso> : null}
    </div>
  );
}

// ─── Las semanas ──────────────────────────────────────────────────────────

type Hechos = { readonly sesiones: readonly string[] | null; readonly comidas: readonly string[] | null };

/** Las sesiones hechas y los días con comidas de esas semanas. Un área sin acceso, o que no se pudo leer, no tiene renglón. */
function useHechosDeLasSemanas(semanas: readonly SemanaDelChequeo[]): Hechos | null {
  const { token, asesoradoId, panel, sesionPerdida, versionDeAcceso } = useSeguimiento();
  const areas = panel.tipo === 'listo' ? panel.datos.domains : null;
  const hoy = hoyEn();
  const primera = semanas[0]?.date ?? hoy;
  const ultima = semanas[semanas.length - 1]?.date ?? hoy;
  const periodo = { periodStart: diasDelChequeo(primera).desde, periodEnd: ultima < hoy ? ultima : hoy };
  const conEntrenamiento = !!areas?.training.available;
  const conNutricion = !!areas?.nutrition.available;
  const { leido } = useLeido(areas ? `chequeo-hechos|${asesoradoId}|${periodo.periodStart}|${periodo.periodEnd}|${conEntrenamiento}|${conNutricion}|${versionDeAcceso}` : null, async (): Promise<Hechos> => {
    const [e, n] = await Promise.all([
      conEntrenamiento ? leerProyeccionCompartida(token, asesoradoId, 'TRAINING_PRESCRIBED_VS_RECORDED', periodo) : null,
      conNutricion ? leerProyeccionCompartida(token, asesoradoId, 'NUTRITION_PRESCRIBED_VS_RECORDED', { ...periodo, metric: 'ENERGY', grain: 'DAY' }) : null,
    ]);
    if ((e && sesionPerdida(e)) || (n && sesionPerdida(n))) return { sesiones: null, comidas: null };
    const entrenamiento = e?.ok ? e.datos.data.result : null;
    const nutricion = n?.ok ? n.datos.data.result : null;
    return {
      sesiones: entrenamiento?.kind === 'TRAINING_PRESCRIBED_VS_RECORDED' ? entrenamiento.sessions.filter((s) => s.sessionCondition !== 'NOT_COMPLETED').map((s) => s.date) : null,
      comidas: nutricion?.kind === 'NUTRITION_PRESCRIBED_VS_RECORDED' ? nutricion.recorded.points.filter((p) => p.n > 0).map((p) => p.date) : null,
    };
  });
  return leido;
}

function LasSemanas({ semanas, abierto }: { semanas: readonly SemanaDelChequeo[]; abierto: boolean }) {
  const id = useId();
  const hoy = hoyEn();
  const hechos = useHechosDeLasSemanas(semanas);
  const [elegida, setElegida] = useState(() => {
    const ultima = semanas.findLastIndex((s) => s.answer !== null);
    return ultima < 0 ? semanas.length - 1 : ultima;
  });
  const fechas = semanas.map((s) => s.date);
  const enPocas = (f: string) => diaDelAnioEnCurso(f, hoy);
  const sesiones = hechos?.sesiones ? hechosPorChequeo(fechas, hechos.sesiones, hoy) : null;
  const comidas = hechos?.comidas ? hechosPorChequeo(fechas, hechos.comidas, hoy) : null;
  const coincide = sesiones ? loQueCoincide(semanas.map((s, i) => ({ date: s.date, rest: s.answer?.rest ?? null, energy: s.answer?.energy ?? null, sessions: sesiones[i] ?? null }))) : null;
  const conSusSesiones = (de: readonly { readonly date: string; readonly sessions: number }[]) => enumerar(de.map((s) => `${enPocas(s.date)} (${enSesiones(s.sessions)})`));
  const sinRespuesta = (i: number) => (abierto && i === semanas.length - 1 ? 'Todavía no respondió' : T.sinResponder);
  const actual = semanas[elegida];

  return (
    <>
      <div className="chequeo-semanal__cuerpo">
        <div className="chequeo-semanal__grafico" style={{ ['--semanas' as string]: semanas.length }}>
          {/* El dibujo es para la vista: quien usa lector lee la tabla de abajo, que dice lo mismo con palabras. */}
          <div aria-hidden="true">
            {PREGUNTAS_DEL_CHEQUEO.map((p) => (
              <Renglon key={p} pregunta={p} semanas={semanas} elegida={elegida} />
            ))}
            {sesiones ? <Barras rotulo="Sesiones" valores={sesiones} tope={Math.max(1, ...sesiones.map((v) => v ?? 0))} elegida={elegida} color="entrenamiento" /> : null}
            {comidas ? <Barras rotulo="Días con comidas" valores={comidas} tope={7} elegida={elegida} color="nutricion" /> : null}
          </div>
          <div className="chequeo-semanal__fechas" role="group" aria-label="Elegir una semana">
            <span />
            <div className="chequeo-semanal__columnas">
              {semanas.map((s, i) => (
                <button key={s.date} type="button" className="chequeo-semanal__fecha" aria-pressed={i === elegida} onClick={() => setElegida(i)}>
                  {enPocas(s.date)}
                </button>
              ))}
            </div>
            <span />
          </div>
        </div>
        {actual ? (
          <div className="chequeo-semanal__detalle">
            <div aria-live="polite">
            <h3>Semana del {enPocas(diasDelChequeo(actual.date).desde)} al {enPocas(actual.date)}</h3>
            {actual.answer ? (
              <dl>
                {PREGUNTAS_DEL_CHEQUEO.map((p) => (
                  <div key={p}>
                    <dt>{T.pregunta[p]}</dt>
                    <dd>{T.nivel[p][actual.answer![p]]}</dd>
                  </div>
                ))}
                <div>
                  <dt>Lo que más le costó</dt>
                  <dd>{T.costo[actual.answer.hardest]}</dd>
                </div>
                {actual.answer.message ? (
                  <div className="chequeo-semanal__palabras">
                    <dt>Con sus palabras</dt>
                    <dd>{actual.answer.message}</dd>
                  </div>
                ) : null}
              </dl>
            ) : (
              <p className="nota">{sinRespuesta(elegida)}.</p>
            )}
            </div>
            {coincide ? (
              <div className="chequeo-semanal__coincide">
                <h3>Para mirar en la revisión</h3>
                <p>
                  {/* Con sus palabras, entre comillas: es lo que tocó la persona, no una calificación de BE. */}
                  En las semanas del {conSusSesiones(coincide.bajas)} respondió descanso «{T.nivel.rest.LOW}» o energía «{T.nivel.energy.LOW}». Las otras que respondió son las del {conSusSesiones(coincide.otras)}. Que
                  coincidan no quiere decir que una cosa cause la otra.
                </p>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
      {/* En una caja: una tabla no respeta el ancho de «visualmente-oculto» y ensancha la página. */}
      <div className="visualmente-oculto">
        <table aria-labelledby={`${id}-tabla`}>
          <caption id={`${id}-tabla`}>Lo que respondió cada semana</caption>
          <thead>
            <tr>
              <th scope="col">Semana que termina el</th>
              {PREGUNTAS_DEL_CHEQUEO.map((p) => (
                <th key={p} scope="col">{T.pregunta[p]}</th>
              ))}
              <th scope="col">Lo que más le costó</th>
              {sesiones ? <th scope="col">Sesiones</th> : null}
              {comidas ? <th scope="col">Días con comidas</th> : null}
            </tr>
          </thead>
          <tbody>
            {semanas.map((s, i) => (
              <tr key={s.date}>
                <th scope="row">{enPocas(s.date)}</th>
                {PREGUNTAS_DEL_CHEQUEO.map((p) => (
                  <td key={p}>{s.answer ? T.nivel[p][s.answer[p]] : sinRespuesta(i)}</td>
                ))}
                <td>{s.answer ? T.costo[s.answer.hardest] : sinRespuesta(i)}</td>
                {sesiones ? <td>{sesiones[i] ?? 'Todavía no empezó'}</td> : null}
                {comidas ? <td>{comidas[i] ?? 'Todavía no empezó'}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

const enSesiones = (n: number): string => (n === 0 ? 'sin sesiones' : n === 1 ? '1 sesión' : `${n} sesiones`);

/** Un renglón: tres alturas con su palabra, un punto por semana y la línea, que se corta donde no respondió. */
function Renglon({ pregunta, semanas, elegida }: { pregunta: PreguntaDelChequeo; semanas: readonly SemanaDelChequeo[]; elegida: number }) {
  const x = (i: number) => ((i + 0.5) * 100) / semanas.length;
  const niveles = semanas.map((s) => s.answer?.[pregunta] ?? null);
  return (
    <div className="chequeo-semanal__renglon">
      <span className="chequeo-semanal__rotulo">{T.pregunta[pregunta]}</span>
      <div className="chequeo-semanal__trazo">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          {NIVELES_DEL_CHEQUEO.map((n) => (
            <line key={n} className="chequeo-semanal__guia" x1={0} x2={100} y1={ALTURA[n]} y2={ALTURA[n]} />
          ))}
          {niveles.slice(1).map((n, i) => {
            const antes = niveles[i];
            return n && antes ? <line key={i} className="chequeo-semanal__linea" x1={x(i)} y1={ALTURA[antes]} x2={x(i + 1)} y2={ALTURA[n]} /> : null;
          })}
        </svg>
        {niveles.map((n, i) => (
          <span key={i} className="chequeo-semanal__punto" data-sin={n === null || undefined} data-elegida={i === elegida || undefined} style={{ left: `${x(i)}%`, top: `${ALTURA[n ?? 'MEDIUM']}%` }} />
        ))}
      </div>
      <span className="chequeo-semanal__eje">
        {[...NIVELES_DEL_CHEQUEO].reverse().map((n) => (
          <span key={n}>{T.nivel[pregunta][n]}</span>
        ))}
      </span>
    </div>
  );
}

function Barras({ rotulo, valores, tope, elegida, color }: { rotulo: string; valores: readonly (number | null)[]; tope: number; elegida: number; color: 'entrenamiento' | 'nutricion' }) {
  return (
    <div className="chequeo-semanal__renglon chequeo-semanal__renglon--barras">
      <span className="chequeo-semanal__rotulo">{rotulo}</span>
      <div className="chequeo-semanal__columnas">
        {valores.map((v, i) => (
          <span key={i} className="chequeo-semanal__barra" data-area={color} data-elegida={i === elegida || undefined}>
            {v === null ? null : (
              <>
                <b>{v}</b>
                <i style={{ height: `${(v / tope) * 2.4}rem` }} />
              </>
            )}
          </span>
        ))}
      </div>
      <span />
    </div>
  );
}
