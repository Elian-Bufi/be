'use client';

/**
 * La mesa de Endocrinología.
 * Lo que se pregunta al abrir: cambié la dosis, ¿cómo le quedó?
 * Lo contesta el ida y vuelta: a la izquierda, la orden que baja de la hipófisis a la tiroides; a la derecha, esa orden en el tiempo,
 * con la dosis debajo como un escalón. Después del escalón hay un lugar vacío, con su fecha: el del análisis que se pidió.
 * - El tiempo no es parejo: 2026 ocupa dos tercios, y el corte se ve.
 * - No dice si la dosis es la correcta ni cuál toma: dice la que se indicó, lo que anotó otro papel y que no hay un análisis posterior.
 */
import { cambioReal, conComa, controlDespuesDeLaDosis, densitometriaConCorticoides, DICHO_DEL_CAMBIO_REAL, diasEntre, serieDe, type PuntoDeLaSerie } from '@be/domain/dist/clinica';
import { useCallback, useMemo, useState } from 'react';
import { Icono } from '../../../../components/icono';
import { cambiarLaDireccion } from '../../../../lib/direccion';
import { useMedida } from '../../piezas/usar-medida';
import { Ventana } from '../../piezas/ventana';
import { HECHOS, HOY, TOMA, VIENE } from '../caso';
import type { CuerpoVivo } from '../cuerpo';
import { Papel } from '../historia';
import { cuando, ERROR_SUPUESTO, escrito, fuentesDe } from '../lectura';
import { conSigno, diasDesde, enAniosYMeses, fuentesDeAreas } from './lectura-areas';
import { dondeSeVe, Lienzo, type LoQueSeVe } from './lienzo';
import { avisar, historiaDeHoy, retirarElAviso, useLoDeHoy } from './memoria';
import { Bloque, Dejar, LoQueLeDejaronHoy, Mesa } from './mesa';
import { profesional } from './sistemas';

const LEVO = TOMA.find((t) => t.nombre === 'Levotiroxina')!;
const CAMBIO = LEVO.cambia!;
const INDICADA = CAMBIO.dosis.replace(' por día', '');
export const EL_PEDIDO = HECHOS.find((h) => h.id === 'tiroides-26')!.pide!.find((p) => p.id === 'repetir-tsh')!;
const EL_NODULO = HECHOS.find((h) => h.id === 'eco-tiroides')!;
const CORTICOIDE = TOMA.find((t) => t.nombre === 'Prednisona')!;
const DENSITOMETRIA = HECHOS.find((h) => h.id === 'dmo')!;
/** Los dos valores T del informe de 2021: la prueba los compara con el texto del papel. */
export const VALORES_T = [
  { donde: 'Columna', t: -1.8 },
  { donde: 'Cuello del fémur', t: -1.5 },
] as const;
export const DEL_LABORATORIO = { id: 'endocrinologia-tsh', de: 'endocrinologia', para: 'laboratorio', dice: 'Falta la TSH que se pidió el 29 de junio, para antes del 24 de agosto. Avisar a Endocrinología cuando esté.' } as const;
const FALTA = 'falta';
const CUELLO: LoQueSeVe = { luz: ['tiroides', 'hipofisis'], foco: ['tiroides', 'hipofisis'], esqueleto: true, alto: 0.42, giro: 0.55, dicho: 'la hipófisis, debajo del cerebro, y la tiroides, en el cuello' };

export function Endocrinologia({ alVolver }: { alVolver: () => void }) {
  const hoy = useLoDeHoy();
  const historia = useMemo(() => historiaDeHoy(hoy.mirados), [hoy.mirados]);
  const serie = useMemo(() => serieDe(historia, 'tsh'), [historia]);
  const [cual, setCual] = useState<string>(FALTA);
  const [papel, setPapel] = useState<readonly string[] | null>(null);
  const control = controlDespuesDeLaDosis({ cambio: CAMBIO.fecha, antesDe: EL_PEDIDO.antesDe!, medidas: serie.map((p) => p.fecha), hoy: HOY });
  const elegido = serie.find((p) => p.hecho.id === cual) ?? null;
  const yaEsta = hoy.avisos.some((a) => a.id === DEL_LABORATORIO.id);
  const atraso = control.ok && control.falta ? control.semanasDeAtraso : 0;
  return (
    <>
      <Mesa
        quien={profesional('endocrinologia')}
        alVolver={alVolver}
        dice={`El ${cuando(CAMBIO.fecha)} se le indicó otra dosis. ${control.ok && !control.falta ? 'Hay una TSH posterior.' : 'No hay ninguna TSH posterior.'}`}
        dibujo={<IdaYVuelta serie={serie} cual={cual} alElegir={setCual} atraso={atraso} />}
        costado={
          <>
            <section className="be-mesa__elegido" aria-live="polite">
              {elegido ? (
                <UnaMedida p={elegido} />
              ) : (
                <>
                  <p className="be-mesa__numero">
                    <span>TSH con la dosis nueva</span>
                    <strong>Sin resultado</strong>
                    <small>
                      Hace {control.ok ? control.semanas : 0} semanas que se le indicaron {INDICADA}
                    </small>
                  </p>
                  <p>
                    Se pidió para antes del {cuando(EL_PEDIDO.antesDe!)}: van {atraso} semanas de atraso.
                  </p>
                </>
              )}
              <div className="be-mesa__acciones">
                {elegido ? null : (
                  <button type="button" className={`be-boton be-boton--compacto ${yaEsta ? 'be-boton--quieto' : ''}`} aria-pressed={yaEsta} onClick={() => (yaEsta ? retirarElAviso(DEL_LABORATORIO.id) : avisar(DEL_LABORATORIO))}>
                    {yaEsta ? <Icono nombre="tilde" tamano={18} /> : null}
                    {yaEsta ? 'Ya la tiene Laboratorio' : 'Dejársela a Laboratorio'}
                  </button>
                )}
                <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => setPapel([elegido ? elegido.hecho.id : 'tiroides-26'])}>
                  Ver el papel
                </button>
              </div>
            </section>
            <Bloque titulo="Para hoy">
              <ul className="be-mesa__lista">
                <LoQueLeDejaronHoy para="endocrinologia" />
                <li>
                  <strong>Dos dosis anotadas.</strong> Indicaste {INDICADA}. Cardiología, en diciembre, anotó 50. {hoy.contesto.caja === null ? 'Cuál toma, ningún papel lo dice.' : `La caja que usa dice ${hoy.contesto.caja}: lo vio Farmacia hoy.`}
                </li>
                <li>
                  <strong>Se opera el {cuando(VIENE[1].fecha)}.</strong> Faltan {-diasDesde(VIENE[1].fecha)} días.
                </li>
                <li>
                  <strong>El nódulo de 8 mm</strong> tenía que volver a mirarse en octubre de 2023.
                </li>
              </ul>
            </Bloque>
          </>
        }
      >
        <LosHuesos />
        <Bloque titulo="El nódulo de la tiroides">
          <dl className="be-datos">
            <div>
              <dt>En el lóbulo derecho</dt>
              <dd>
                8 mm
                <small>Ecografía del {cuando(EL_NODULO.fecha)}</small>
              </dd>
            </div>
            <div>
              <dt>Control a los 12 meses</dt>
              <dd>
                No está
                <small>Hace {enAniosYMeses(EL_NODULO.pide![0].antesDe!)} que pasó la fecha</small>
              </dd>
            </div>
          </dl>
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => setPapel(['eco-tiroides'])}>
            Ver el informe
          </button>
        </Bloque>
        <Cuentas serie={serie} semanas={control.ok ? control.semanas : null} />
        <Bloque titulo="La glucosa, de cerca">
          <p>El azúcar día por día y el sensor, con Ernesto Funes, que también se atiende en esta mesa.</p>
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => cambiarLaDireccion('/nuevo/clinica?ver=seguimiento', { agregarAlHistorial: true })}>
            Abrir el seguimiento
            <Icono nombre="derecha" tamano={18} />
          </button>
        </Bloque>
        <Bloque titulo="Cuándo avisar" fuentes={fuentesDeAreas('tiroidesAvisa', 'noduloAvisa')}>
          <ul className="be-mesa__alarmas">
            <li>Dolor en el pecho o el corazón acelerado mientras toma la pastilla</li>
            <li>Un síntoma nuevo, o uno que empeora con el tratamiento</li>
            <li>Un bulto en el cuello que se ve o se toca</li>
          </ul>
        </Bloque>
        <Bloque titulo="Lo que le pasa al siguiente">
          <Dejar aviso={{ id: 'endocrinologia-dosis', de: 'endocrinologia', para: 'cardiologia', dice: 'El 29 de junio se indicaron 75 µg de levotiroxina por día. En tu consulta de diciembre figura 50.' }} texto="Dejárselo a Cardiología" />
          <Dejar aviso={{ id: 'endocrinologia-prednisona', de: 'endocrinologia', para: 'anestesia', dice: 'Tiene indicada prednisona, 5 mg por día, desde noviembre de 2025. En junio se cambió la dosis de levotiroxina y no hay una TSH posterior.' }} texto="Dejárselo a Anestesia" />
          <Dejar aviso={{ id: 'endocrinologia-densitometria', de: 'endocrinologia', para: 'reumatologia', dice: 'Falta el resultado de la densitometría que pediste el 24 de noviembre de 2025. La última es de 2021.' }} texto="Dejárselo a Reumatología" />
        </Bloque>
      </Mesa>
      {papel ? (
        <Ventana ancho="cajon" titulo="Tiroides" bajada="De dónde sale" queMuestra="El papel" alCerrar={() => setPapel(null)}>
          {papel.map((id) => (
            <Papel key={id} historia={historia} id={id} />
          ))}
        </Ventana>
      ) : null}
    </>
  );
}

const dosisDel = (fecha: string): string => (fecha >= CAMBIO.fecha ? CAMBIO.dosis : LEVO.dosis);
function UnaMedida({ p }: { p: PuntoDeLaSerie }) {
  return (
    <>
      <p className="be-mesa__numero">
        <span>TSH</span>
        <strong>{escrito('tsh', p)} mUI/l</strong>
        <small>Del {cuando(p.fecha)}</small>
      </p>
      <p>
        {p.lugar === 'por-encima' ? 'Por encima' : p.lugar === 'por-debajo' ? 'Por debajo' : 'Dentro'} del rango de ese informe, de {conComa(p.rango!.desde!, 1)} a {conComa(p.rango!.hasta!, 1)}. Tenía indicados {dosisDel(p.fecha)}.
      </p>
    </>
  );
}

/** El dibujo del tiempo: hasta el corte, comprimido; 2026, abierto. */
const DESDE = '2023-06-01';
const CORTE = '2026-01-01';
const HASTA_EL_CORTE = 0.34;
export const enElTiempo = (f: string): number => (f < CORTE ? (Math.max(0, diasEntre(DESDE, f)!) / diasEntre(DESDE, CORTE)!) * HASTA_EL_CORTE : HASTA_EL_CORTE + Math.min(1, diasEntre(CORTE, f)! / 365) * (1 - HASTA_EL_CORTE));
const TOPE = 8;

function IdaYVuelta({ serie, cual, alElegir, atraso }: { serie: readonly PuntoDeLaSerie[]; cual: string; alElegir: (id: string) => void; atraso: number }) {
  const [caja, { ancho: w, alto: h, rem }] = useMedida<HTMLDivElement>(true);
  const ahora = serie.find((p) => p.hecho.id === cual) ?? null;
  const izquierda = rem * 2;
  const x = (f: string) => izquierda + enElTiempo(f) * (w - izquierda - 10);
  const piso = h - rem * 6.25;
  const y = (v: number) => piso - (v / TOPE) * (piso - rem);
  const rango = serie.at(-1)!.rango!;
  const alto = (dosis: string) => (Number.parseFloat(dosis) / 75) * rem * 2;
  const suelo = h - rem * 1.5;
  const enElHueco = Math.min(w - rem * 2, (x(EL_PEDIDO.antesDe!) + x(HOY)) / 2);
  const puntos = serie.map((p) => ({ id: p.hecho.id, x: x(p.fecha), y: y(p.valor), dice: escrito('tsh', p), cuando: cuando(p.fecha) }));
  // Lo que falta va afuera de la escala: a cualquier altura de adentro parecería un pronóstico.
  const falta = { x: x(EL_PEDIDO.antesDe!), y: h - rem * 4.9 };
  return (
    <div className="be-tsh">
      <LaOrden tsh={ahora?.valor ?? null} />
      <div ref={caja} className="be-tsh__tiempo">
        {w && h ? (
          <>
            <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
              <rect className="be-tsh__rango" x={izquierda} width={w - izquierda - 10} y={y(rango.hasta!)} height={y(rango.desde!) - y(rango.hasta!)} />
              {[rango.desde!, rango.hasta!].map((v) => (
                <text key={v} className="be-hilos__eje" x={izquierda - 6} y={y(v)} textAnchor="end" dominantBaseline="middle">
                  {conComa(v, 1)}
                </text>
              ))}
              <rect className="be-tsh__sin" x={falta.x} width={x(HOY) - falta.x} y={rem} height={piso - rem} />
              <text className="be-tsh__atraso" x={enElHueco} y={rem * 2} textAnchor="middle">
                {atraso}
                <tspan x={enElHueco} dy="1.25em">
                  semanas
                </tspan>
                <tspan x={enElHueco} dy="1.25em">
                  sin resultado
                </tspan>
              </text>
              <path className="be-tsh__linea" d={`M${puntos.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`} />
              <path className="be-tsh__linea" data-falta="" d={`M${falta.x} ${falta.y - rem}V${rem * 5}`} />
              <path className="be-tsh__escalon" d={`M${izquierda} ${suelo}V${suelo - alto(LEVO.dosis)}H${x(CAMBIO.fecha)}V${suelo - alto(CAMBIO.dosis)}H${x(HOY)}V${suelo}Z`} />
              <path className="be-tsh__cambio" d={`M${x(CAMBIO.fecha)} ${rem}V${suelo}`} />
              <text className="be-tsh__dosis" x={izquierda + 8} y={suelo - 7}>
                50 µg
              </text>
              <text className="be-tsh__dosis" x={x(CAMBIO.fecha) + 8} y={suelo - 7}>
                75 µg
              </text>
              {/* El corte: a la izquierda, dos años y medio; a la derecha, uno. */}
              <path className="be-tsh__corte" d={`M${x(CORTE) - 5} ${suelo + 5}l4 -10M${x(CORTE) + 1} ${suelo + 5}l4 -10`} />
              {[
                ['2024-01-01', '2024'],
                ['2025-01-01', '2025'],
                [CORTE, '2026'],
                ['2026-06-29', '29 jun'],
                ['2026-12-10', 'Hoy'],
              ]
                .filter(([f]) => f !== '2025-01-01' || x(CORTE) - x(f) > rem * 2.25)
                .map(([f, t]) => (
                <text key={t} className="be-hilos__eje" x={x(f)} y={h - 4} textAnchor="middle">
                  {t}
                </text>
              ))}
            </svg>
            {puntos.map((p) => (
              <button key={p.id} type="button" className="be-tsh__punto" aria-pressed={cual === p.id} style={{ left: p.x, top: p.y }} onClick={() => alElegir(p.id)}>
                <span>
                  <span className="visualmente-oculto">TSH </span>
                  {p.dice}
                  <span className="visualmente-oculto">, del {p.cuando}</span>
                </span>
              </button>
            ))}
            <button type="button" className="be-tsh__punto" data-falta="" aria-pressed={cual === FALTA} style={{ left: falta.x, top: falta.y }} onClick={() => alElegir(FALTA)}>
              <span>
                ?<span className="visualmente-oculto"> El análisis que falta, para antes del {cuando(EL_PEDIDO.antesDe!)}</span>
              </span>
            </button>
          </>
        ) : null}
      </div>
      <p className="be-mesa__leyenda">
        <span data-como="nombrada">TSH</span>
        <span data-como="franja">Rango del informe</span>
        <span data-como="falta">Falta</span>
        <span data-como="escalon">Levotiroxina indicada, por día</span>
      </p>
    </div>
  );
}

/** La orden que baja por la sangre: con más puntos cuanto más alta. Sin el análisis, no hay nada que dibujar. */
function LaOrden({ tsh }: { tsh: number | null }) {
  const [caja, { ancho, alto }] = useMedida<HTMLDivElement>(true);
  const [en, setEn] = useState<readonly [number, number, number, number] | null>(null);
  const seguir = useCallback((c: CuerpoVivo) => {
    const [a, b] = [dondeSeVe(c, 'hipofisis'), dondeSeVe(c, 'tiroides')];
    const n = [a.x, a.y, b.x, b.y] as const;
    if (n.every(Number.isFinite)) setEn((v) => (v && v.every((q, i) => Math.abs(q - n[i]) < 0.5) ? v : n));
  }, []);
  const camino = en ? `M${en[0] + 8} ${en[1]}C${en[0] + (en[3] - en[1]) * 0.75} ${en[1]} ${en[2] + (en[3] - en[1]) * 0.75} ${en[3]} ${en[2] + 16} ${en[3]}` : '';
  return (
    <div ref={caja} className="be-tsh__cuello">
      <Lienzo mira={CUELLO} fijo alDibujar={seguir} dicho={`${CUELLO.dicho}. ${tsh === null ? 'No se sabe cómo está la orden ahora.' : `La orden, ${conComa(tsh, 1)}.`}`} />
      {en && ancho ? (
        <svg width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`} aria-hidden="true">
          <path className="be-tsh__camino" data-falta={tsh === null ? '' : undefined} d={camino} />
          {tsh === null ? null : <path className="be-tsh__fluye" d={camino} style={{ strokeDasharray: `0 ${(64 / Math.max(1, tsh)).toFixed(1)}` }} />}
          <text x={en[0]} y={en[1] - 16} textAnchor="middle">
            Hipófisis
          </text>
          <text x={en[2]} y={en[3] + 34} textAnchor="middle">
            Tiroides
          </text>
        </svg>
      ) : null}
    </div>
  );
}

function LosHuesos() {
  const d = densitometriaConCorticoides({ ultima: DENSITOMETRIA.fecha, corticoideDesde: CORTICOIDE.desde, hoy: HOY });
  return (
    <Bloque titulo="Los huesos" cuidado={`El valor T compara con la media de adultos jóvenes del mismo sexo. ${d.ok ? d.noDice : ''}`} fuentes={fuentesDeAreas('valorT', 'densidadConCorticoides')}>
      <div className="be-huesos" role="img" aria-label={`Valor T en ${DENSITOMETRIA.fecha.slice(0, 4)}: ${VALORES_T.map((v) => `${v.donde.toLowerCase()}, menos ${conComa(-v.t, 1)}`).join('; ')}`}>
        {VALORES_T.map((v, i) => (
          <span key={v.donde} style={{ ['--en' as string]: (v.t + 3) / 3 }} data-abajo={i ? '' : undefined}>
            {v.donde} <b>{conComa(v.t, 1).replace('-', '−')}</b>
          </span>
        ))}
        <small>−3</small>
        <small>0</small>
      </div>
      <p>
        {d.ok ? `La densitometría es de hace ${enAniosYMeses(DENSITOMETRIA.fecha)}. Después se le indicó prednisona, hace ${d.mesesConCorticoide} meses: con corticoides, la guía argentina propone repetirla cada ${d.cadaMeses[0]} a ${d.cadaMeses[1]}.` : d.motivo}
      </p>
      <p>Reumatología la pidió en noviembre de 2025 y falta el resultado.</p>
    </Bloque>
  );
}

function Cuentas({ serie, semanas }: { serie: readonly PuntoDeLaSerie[]; semanas: number | null }) {
  const [antes, ahora] = serie.slice(-2);
  const c = cambioReal({ analisis: 'tsh', antes, ahora });
  return (
    <Bloque titulo="Sus cuentas, ya cargadas" cuidado={c.ok ? `${DICHO_DEL_CAMBIO_REAL}${c.errorSupuesto ? ` ${ERROR_SUPUESTO}` : ''} ${c.noDice}` : c.motivo} fuentes={[...fuentesDeAreas('tshSemanas'), ...(c.ok ? fuentesDe(...c.fuentes) : [])]}>
      <dl className="be-datos">
        {c.ok ? (
          <div>
            <dt>
              TSH, de {escrito('tsh', antes)} a {escrito('tsh', ahora)}
            </dt>
            <dd>
              {conSigno(c.cambio, 0)} por ciento
              <small>{c.esMasDeLoQueVariaSolo ? 'Más de' : 'Dentro de'} lo que se mueve sola</small>
            </dd>
          </div>
        ) : null}
        {semanas === null ? null : (
          <div>
            <dt>Desde el cambio de dosis</dt>
            <dd>
              {semanas} semanas
              <small>El prospecto pide control cada 6 a 8</small>
            </dd>
          </div>
        )}
      </dl>
    </Bloque>
  );
}
