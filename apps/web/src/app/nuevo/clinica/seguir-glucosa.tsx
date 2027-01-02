'use client';

/**
 * La glucosa de Ernesto: catorce días de sensor puestos uno encima del otro, cada día con lo que comió y entrenó en BE, y las mediciones por dedo.
 * Las metas son las que eligió quien lo atiende. Lo que coincide se muestra; que una cosa venga de la otra no se dice.
 */
import { BAJA_EN_LA_GUIA, COINCIDE_NO_ES_CAUSA, compararDias, FRANJAS_DEL_SENSOR, glucosaDelDedo, METAS_DEL_DEDO, tiempoDelSensor, unDiaPromedio, type FranjaDelSensor, type MetaCumplida, type MomentoDelDia } from '@be/domain/dist/clinica';
import { useMemo, useState } from 'react';
import { Segmento } from '../piezas/segmento';
import { CADA_CUANTO, DEDO_DE_ERNESTO, DIAS_DE_ERNESTO, ERNESTO, SENSOR_DE_ERNESTO } from './caso-seguimiento';
import { Fuentes } from './comunes';
import { cuando, fuentesDe } from './lectura';
import { arco, diaDeLaSemana, enHoras, escala, franja, linea, reloj, sinAnio } from './seguir';
import { Grafico, Punto, type Caja } from './seguir-grafico';

const [MIN, MAX] = [40, 300];
const [IZQ, DER, ARRIBA, ABAJO] = [36, 10, 30, 30];
const X = (minuto: number, { w }: Caja) => escala(0, 1440, IZQ, w - DER)(minuto);
const Y = (v: number, { h }: Caja) => escala(MIN, MAX, h - ABAJO, ARRIBA)(Math.min(MAX, Math.max(MIN, v)));
const NOMBRE: Readonly<Record<FranjaDelSensor, string>> = { 'muy-baja': 'Menos de 54', baja: 'De 54 a 69', 'en-rango': 'De 70 a 180', alta: 'De 181 a 250', 'muy-alta': 'Más de 250' };
const QUE: Readonly<Record<MetaCumplida['que'], string>> = { 'en-rango': 'De 70 a 180', 'debajo-de-70': 'Menos de 70', 'debajo-de-54': 'Menos de 54', 'arriba-de-180': 'Más de 180', 'arriba-de-250': 'Más de 250' };

type Vista = 'juntos' | 'dia' | 'dedo';

export function SeguirGlucosa() {
  const [vista, setVista] = useState<Vista>('juntos');
  const elegir = (
    <Segmento
      etiqueta="Cómo se mira"
      valor={vista}
      opciones={[
        { valor: 'juntos', texto: '14 días juntos' },
        { valor: 'dia', texto: 'Un día' },
        { valor: 'dedo', texto: 'Por dedo' },
      ]}
      alElegir={setVista}
    />
  );
  return vista === 'juntos' ? <Juntos>{elegir}</Juntos> : vista === 'dia' ? <UnDia>{elegir}</UnDia> : <PorDedo>{elegir}</PorDedo>;
}

/** El fondo de los dos gráficos del sensor: la franja de 70 a 180 y las horas. */
function Fondo(caja: Caja) {
  const cada = caja.w < 460 ? 6 : 3;
  return (
    <>
      <rect className="be-seguir__rango" x={IZQ} width={caja.w - IZQ - DER} y={Y(180, caja)} height={Y(70, caja) - Y(180, caja)} />
      {[70, 180, 250].map((v) => (
        <g key={v}>
          <line className="be-seguir__raya" x1={IZQ} x2={caja.w - DER} y1={Y(v, caja)} y2={Y(v, caja)} />
          <text className="be-seguir__eje" x={IZQ - 6} y={Y(v, caja) + 4} textAnchor="end">
            {v}
          </text>
        </g>
      ))}
      {Array.from({ length: 24 / cada + 1 }, (_, i) => i * cada).map((h) => (
        <text key={h} className="be-seguir__eje" x={X(h * 60, caja)} y={caja.h - 10} textAnchor={h === 24 ? 'end' : h ? 'middle' : 'start'}>
          {h === 24 && caja.w < 460 ? '24' : h}
        </text>
      ))}
    </>
  );
}

function Juntos({ children }: { children: React.ReactNode }) {
  const [con, setCon] = useState<'todos' | 'entreno'>('todos');
  const [cual, setCual] = useState(28);
  const t = useMemo(() => tiempoDelSensor(SENSOR_DE_ERNESTO, CADA_CUANTO, ERNESTO.metaDelSensor), []);
  const dia = useMemo(() => unDiaPromedio(SENSOR_DE_ERNESTO), []);
  const comparado = useMemo(() => compararDias(SENSOR_DE_ERNESTO, DIAS_DE_ERNESTO.filter((d) => d.entreno).map((d) => d.fecha)), []);
  const m = dia[cual] ?? null;
  const dos = con === 'entreno' && comparado.ok ? comparado : null;
  const aLa = (l: readonly (MomentoDelDia | null)[]) => l[cual]?.p50;
  const hora = `De ${reloj(cual * 30)} a ${cual === 47 ? '24:00' : reloj(cual * 30 + 30)}`;
  const dice = dos ? `${hora}: ${aLa(dos.con) ?? 'sin datos'} los días que entrenó, ${aLa(dos.sin) ?? 'sin datos'} los demás` : m ? `${hora}: la mitad de los días, entre ${m.p25} y ${m.p75}` : `${hora}: sin datos`;
  return (
    <div className="be-seguir__dos">
      <div className="be-seguir__mira">
        <Grafico etiqueta="Un día, con los 14 encima" cuantos={48} cual={cual} alMover={setCual} xDe={(i, c) => X(i * 30 + 15, c)} dice={dice}>
          {(caja) => {
            const punto = (l: readonly (MomentoDelDia | null)[]) => l.map((p) => (p ? ([X(p.minuto + 15, caja), Y(p.p50, caja)] as const) : null));
            const x = X(cual * 30 + 15, caja);
            return (
              <>
                <Fondo {...caja} />
                {dos ? (
                  <>
                    <path className="be-seguir__linea be-seguir__linea--otra" d={linea(punto(dos.sin))} />
                    <path className="be-seguir__linea" d={linea(punto(dos.con))} />
                  </>
                ) : (
                  <>
                    <path className="be-seguir__banda" d={franja(dia.map((p) => (p ? [X(p.minuto + 15, caja), Y(p.p95, caja), Y(p.p5, caja)] : null)))} />
                    <path className="be-seguir__banda be-seguir__banda--medio" d={franja(dia.map((p) => (p ? [X(p.minuto + 15, caja), Y(p.p75, caja), Y(p.p25, caja)] : null)))} />
                    <path className="be-seguir__linea" d={linea(punto(dia))} />
                  </>
                )}
                <line className="be-seguir__cursor" x1={x} x2={x} y1={ARRIBA - 8} y2={caja.h - ABAJO} />
                {dos ? (
                  <>
                    {dos.sin[cual] ? <Punto x={x} y={Y(dos.sin[cual].p50, caja)} hueco /> : null}
                    {dos.con[cual] ? <Punto x={x} y={Y(dos.con[cual].p50, caja)} /> : null}
                  </>
                ) : m ? (
                  <Punto x={x} y={Y(m.p50, caja)} />
                ) : null}
              </>
            );
          }}
        </Grafico>
        <p className="be-seguir__dicho" aria-live="polite">
          {dice}
        </p>
        <Segmento
          etiqueta="Qué días"
          valor={con}
          opciones={[
            { valor: 'todos', texto: 'Todos los días' },
            { valor: 'entreno', texto: 'Con entrenamiento y sin' },
          ]}
          alElegir={setCon}
        />
      </div>
      <div className="be-seguir__lee">
        {children}
        {dos ? (
          <section aria-labelledby="seguir-entreno">
            <h2 id="seguir-entreno">Los días que entrenó</h2>
            <ul className="be-seguir__leyenda">
              <li data-de="esta">{dos.diasCon} días con entrenamiento</li>
              <li data-de="otra">{dos.diasSin} días sin</li>
            </ul>
            <p>Cada línea es el valor del medio a esa hora. Recorré el gráfico para leer los dos juntos.</p>
            <p>{dos.noDice}</p>
          </section>
        ) : t.ok ? (
          <section aria-labelledby="seguir-rango">
            <h2 id="seguir-rango">De las 24 horas, cuántas en cada lugar</h2>
            <ElDia partes={t.partes} />
            <dl className="be-seguir__metas">
              {t.metas?.map((x) => (
                <div key={x.que} data-llega={x.llega ? '' : undefined}>
                  <dt>{QUE[x.que]}</dt>
                  <dd>
                    {enHoras(x.dio)}
                    <small>
                      {x.llega ? 'Llega a la meta' : 'No llega a la meta'}: {x.pide === 'mas' ? 'más' : 'menos'} de {enHoras(x.de)}
                    </small>
                  </dd>
                </div>
              ))}
            </dl>
            <p>
              Promedio de {t.promedio} mg/dl. Se mueve {t.varia} de cada 100 alrededor de ese promedio; el consenso propone hasta 36.
            </p>
            <h3>Para contárselo a {ERNESTO.nombre}</h3>
            <p>La línea es el valor del medio a cada hora: la mitad de las veces estuvo por encima y la otra mitad, por debajo. La franja oscura es donde estuvo la mitad de los días; la clara, casi todos. Donde la franja es ancha, los días se parecen menos entre sí.</p>
            <p className="be-nota">
              Del {sinAnio(t.desde)} al {cuando(t.hasta)}, con datos del {t.datos} por ciento del tiempo. Las metas las eligió {ERNESTO.medica}. {t.noDice}
            </p>
            <Fuentes fuentes={fuentesDe(...t.fuentes)} />
          </section>
        ) : (
          <p>{t.motivo}</p>
        )}
      </div>
    </div>
  );
}

/** Veinticuatro horas en un aro: cada trazo es el tiempo que pasó en un lugar. */
export function ElDia({ partes }: { partes: Readonly<Record<FranjaDelSensor, number>> }) {
  let va = 0;
  const trazos = FRANJAS_DEL_SENSOR.flatMap((f) => {
    const de = va;
    va += partes[f] / 100;
    return partes[f] > 0 ? [{ f, de, a: va }] : [];
  });
  const separa = trazos.length > 1 ? 0.006 : 0;
  const enRango = trazos.find((t) => t.f === 'en-rango');
  const punta = enRango ? 2 * Math.PI * enRango.a : 0;
  return (
    <div className="be-seguir__dia">
      <svg viewBox="0 0 200 200" role="img" aria-label={FRANJAS_DEL_SENSOR.filter((f) => partes[f] > 0).map((f) => `${NOMBRE[f]}: ${enHoras(partes[f])}`).join('. ')}>
        <path className="be-seguir__marcas" d={Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * 2 * Math.PI; const r = i % 6 ? 92 : 89; return `M${100 + Math.sin(a) * 96} ${100 - Math.cos(a) * 96}L${100 + Math.sin(a) * r} ${100 - Math.cos(a) * r}`; }).join('')} />
        {trazos.map((t) => (
          <path key={t.f} className="be-seguir__trazo" data-franja={t.f} d={arco(100, 100, 80, t.de + separa / 2, Math.max(t.de + separa / 2 + 0.002, t.a - separa / 2))} />
        ))}
        {enRango ? <Punto x={100 + Math.sin(punta) * 80} y={100 - Math.cos(punta) * 80} /> : null}
      </svg>
      <p aria-hidden="true">
        <strong>{enHoras(partes['en-rango'])}</strong>
        de 70 a 180
      </p>
    </div>
  );
}

function UnDia({ children }: { children: React.ReactNode }) {
  const [fecha, setFecha] = useState(DIAS_DE_ERNESTO.at(-1)!.fecha);
  const [cual, setCual] = useState(56);
  const dia = DIAS_DE_ERNESTO.find((d) => d.fecha === fecha)!;
  const de = (f: string) => {
    const van = new Map(SENSOR_DE_ERNESTO.filter((l) => l.fecha === f).map((l) => [l.minuto, l.valor]));
    return Array.from({ length: 1440 / CADA_CUANTO }, (_, i) => van.get(i * CADA_CUANTO) ?? null);
  };
  const lecturas = de(fecha);
  const v = lecturas[cual] ?? null;
  const minuto = cual * CADA_CUANTO;
  const dice = `${reloj(minuto)}: ${v === null ? 'sin el sensor puesto' : `${v} mg/dl`}`;
  const cerca = [...dia.comidas].reverse().find((c) => c.minuto <= minuto && minuto - c.minuto <= 180);
  const entrenando = dia.entreno && minuto >= dia.entreno.desde && minuto <= dia.entreno.hasta ? dia.entreno : null;
  return (
    <div className="be-seguir__dos">
      <div className="be-seguir__mira">
        <Grafico etiqueta={`La glucosa del ${cuando(fecha)}`} cuantos={lecturas.length} cual={cual} alMover={setCual} xDe={(i, c) => X(i * CADA_CUANTO, c)} dice={dice}>
          {(caja) => (
            <>
              {dia.entreno ? <rect className="be-seguir__entreno" x={X(dia.entreno.desde, caja)} width={X(dia.entreno.hasta, caja) - X(dia.entreno.desde, caja)} y={ARRIBA - 8} height={caja.h - ABAJO - ARRIBA + 8} rx="4" /> : null}
              <Fondo {...caja} />
              {dia.comidas.map((c) => (
                <g key={c.momento} className="be-seguir__comio" data-va={c === cerca ? '' : undefined}>
                  <line x1={X(c.minuto, caja)} x2={X(c.minuto, caja)} y1={ARRIBA - 8} y2={caja.h - ABAJO} />
                  <circle cx={X(c.minuto, caja)} cy={ARRIBA - 12} r="4" />
                </g>
              ))}
              <path className="be-seguir__linea" d={linea(lecturas.map((n, i) => (n === null ? null : [X(i * CADA_CUANTO, caja), Y(n, caja)])))} />
              <line className="be-seguir__cursor" x1={X(minuto, caja)} x2={X(minuto, caja)} y1={ARRIBA - 8} y2={caja.h - ABAJO} />
              {v === null ? null : <Punto x={X(minuto, caja)} y={Y(v, caja)} />}
            </>
          )}
        </Grafico>
        <p className="be-seguir__dicho" aria-live="polite">
          {dice}
          {entrenando ? `. Entrenaba: ${entrenando.que}` : cerca ? `. ${cerca.momento} a las ${reloj(cerca.minuto)}` : ''}
        </p>
        <ul className="be-seguir__dias" aria-label="Los 14 días">
          {DIAS_DE_ERNESTO.map((d) => (
            <li key={d.fecha}>
              <button type="button" aria-pressed={d.fecha === fecha} aria-label={`${diaDeLaSemana(d.fecha)} ${sinAnio(d.fecha)}${d.entreno ? ', entrenó' : ''}`} onClick={() => setFecha(d.fecha)}>
                <svg viewBox="0 0 48 24" preserveAspectRatio="none" aria-hidden="true">
                  <path d={linea(de(d.fecha).filter((_, i) => i % 3 === 0).map((n, i) => (n === null ? null : [(i / 32) * 48, 23 - ((n - MIN) / (MAX - MIN)) * 22])))} />
                </svg>
                <span>{d.fecha.slice(8).replace(/^0/, '')}</span>
                <i data-entreno={d.entreno ? '' : undefined} />
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="be-seguir__lee">
        {children}
        <section aria-labelledby="seguir-dia">
          <h2 id="seguir-dia">
            {diaDeLaSemana(fecha).replace(/^./, (l) => l.toUpperCase())} {sinAnio(fecha)}, con lo que anotó en BE
          </h2>
          <ol className="be-seguir__renglones">
            {[...dia.comidas.map((c) => ({ desde: c.minuto, que: c.que, es: c.momento, entreno: false })), ...(dia.entreno ? [{ desde: dia.entreno.desde, que: dia.entreno.que, es: `Entrenó ${dia.entreno.hasta - dia.entreno.desde} minutos`, entreno: true }] : [])]
              .sort((a, b) => a.desde - b.desde)
              .map((r) => {
                const valor = lecturas[Math.round(r.desde / CADA_CUANTO)];
                const despues = lecturas[Math.round((r.desde + 120) / CADA_CUANTO)];
                return (
                  <li key={r.desde}>
                    <button type="button" data-entreno={r.entreno ? '' : undefined} onClick={() => setCual(Math.round(r.desde / CADA_CUANTO))}>
                      <span>{reloj(r.desde)}</span>
                      <strong>
                        {r.que}
                        <small>{r.es}</small>
                      </strong>
                      <em>
                        {valor ?? 'sin dato'} <i aria-hidden="true">→</i>
                        <span className="visualmente-oculto"> y dos horas después </span> {despues ?? 'sin dato'}
                      </em>
                    </button>
                  </li>
                );
              })}
          </ol>
          <p className="be-nota">Los dos números: al empezar y dos horas después, en mg/dl.</p>
          <p>{COINCIDE_NO_ES_CAUSA} La guía nacional pide mirar las mediciones junto con el registro de comidas: acá ya están juntas.</p>
          <Fuentes fuentes={fuentesDe('dmCotejar')} />
        </section>
      </div>
    </div>
  );
}

function PorDedo({ children }: { children: React.ReactNode }) {
  const [cual, setCual] = useState(DEDO_DE_ERNESTO.length - 1);
  const c = glucosaDelDedo(DEDO_DE_ERNESTO, ERNESTO.metaDelDedo);
  const meta = METAS_DEL_DEDO[ERNESTO.metaDelDedo];
  const fechas = [...new Set(DEDO_DE_ERNESTO.map((t) => t.fecha))];
  const esta = DEDO_DE_ERNESTO[cual]!;
  const ES = { 'antes-de-comer': 'antes de comer', 'dos-horas-despues': 'dos horas después de comer', otro: 'a otra hora' } as const;
  const dice = `${cuando(esta.fecha)}, ${esta.hora}: ${esta.valor} mg/dl, ${ES[esta.momento]}`;
  const xDe = (i: number, { w }: Caja) => {
    const t = DEDO_DE_ERNESTO[i]!;
    return escala(0, fechas.length, IZQ + 6, w - DER)(fechas.indexOf(t.fecha) + Number(t.hora.slice(0, 2)) / 24);
  };
  return (
    <div className="be-seguir__dos">
      <div className="be-seguir__mira">
        <Grafico etiqueta="Las mediciones por dedo" cuantos={DEDO_DE_ERNESTO.length} cual={cual} alMover={setCual} xDe={xDe} dice={dice}>
          {(caja) => (
            <>
              <rect className="be-seguir__rango" x={IZQ} width={caja.w - IZQ - DER} y={Y(meta.antes.hasta, caja)} height={Y(meta.antes.desde ?? BAJA_EN_LA_GUIA, caja) - Y(meta.antes.hasta, caja)} />
              {[BAJA_EN_LA_GUIA, meta.antes.desde, meta.antes.hasta, meta.despues].map((n) =>
                n === null ? null : (
                  <g key={n}>
                    <line className="be-seguir__raya" x1={IZQ} x2={caja.w - DER} y1={Y(n, caja)} y2={Y(n, caja)} />
                    <text className="be-seguir__eje" x={IZQ - 6} y={Y(n, caja) + 4} textAnchor="end">
                      {n}
                    </text>
                  </g>
                ),
              )}
              {fechas.map((f, i) =>
                i % (caja.w < 460 ? 4 : 2) ? null : (
                  <text key={f} className="be-seguir__eje" x={Math.min(escala(0, fechas.length, IZQ + 6, caja.w - DER)(i + 0.35), caja.w - 2 * Math.min(caja.rem * 0.75, 15))} y={caja.h - 10} textAnchor="middle">
                    {sinAnio(f)}
                  </text>
                ),
              )}
              {DEDO_DE_ERNESTO.map((t, i) => (
                <circle key={i} className="be-seguir__dedo" data-momento={t.momento} data-va={i === cual ? '' : undefined} cx={xDe(i, caja)} cy={Y(t.valor, caja)} r={i === cual ? 8 : 5.5} />
              ))}
            </>
          )}
        </Grafico>
        <p className="be-seguir__dicho" aria-live="polite">
          {dice}
        </p>
      </div>
      <div className="be-seguir__lee">
        {children}
        {c.ok ? (
          <section aria-labelledby="seguir-dedo">
            <h2 id="seguir-dedo">Antes de ponerse el sensor</h2>
            <ul className="be-seguir__leyenda be-seguir__leyenda--puntos">
              <li data-de="esta">
                Antes de comer: {c.antes.enMeta} de {c.antes.cuantas} en la meta, de {meta.antes.desde} a {meta.antes.hasta}
              </li>
              <li data-de="otra">
                Dos horas después: {c.despues.enMeta} de {c.despues.cuantas} en la meta, menos de {meta.despues}
              </li>
              <li data-de="otro">A otra hora: sin meta propia</li>
            </ul>
            <p>
              {c.bajas.length === 0 ? 'Ninguna de 70 o menos.' : `${c.bajas.length === 1 ? 'Una' : c.bajas.length} de 70 o menos: ${c.bajas.map((b) => `${b.valor} el ${sinAnio(b.fecha)} a las ${b.hora}`).join('; ')}.`} Para la guía nacional, 70 o menos ya es baja.
            </p>
            <h3>Para que el número salga bien</h3>
            <p>Manos lavadas y secas. Un resto de comida en el dedo hace que el número salga más alto de lo que es.</p>
            <p className="be-nota">
              Las metas las eligió {ERNESTO.medica}. {c.noDice}
            </p>
            <Fuentes fuentes={fuentesDe('dmDedo', 'dmBaja', 'dmDedoParaQuien', 'dmTecnica')} />
          </section>
        ) : (
          <p>{c.motivo}</p>
        )}
      </div>
    </div>
  );
}
