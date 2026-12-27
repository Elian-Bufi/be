'use client';

/**
 * Una medida de la toma abierta: cuánto dio, cuánto cambió, su línea entera, qué se calculó con ella y su historia. Si es algo que se
 * calcula, con qué método y con qué datos se hizo.
 * - **Nada se borra.** Una medida corregida muestra el valor que rige y, debajo, el que se tomó; una anulada dice por qué. Los cálculos
 *   que dependían de ella se rehacen o quedan sin efecto, y también se dice.
 * - Corregir y anular se hacen en una ventana encima (`cambiar-medida.tsx`), que abre quien muestra la toma.
 */
import { COPY_ANTROPOMETRIA, COPY_DESDE_EL_INICIO, loQueCambio, type EvaluacionAntropometricaApi, type Medicion } from '@be/domain';
import { useEffect, useRef } from 'react';
import { useLosCalculos } from '../../../datos/antropometria';
import { Parte } from '../../../piezas/parte';
import { useMedida } from '../../../piezas/usar-medida';
import { elDiaCivil } from '../../lectura';
import { useFicha } from '../usar-ficha';
import { SuBalanza } from './balanza';
import { SusValores } from './en-numeros';
import type { PorCambiar } from './cambiar-medida';
import { cambio, comoSeLlama, elAnterior, elEje, elValor, enEseTiempo, enLaToma, entre, type Medida, type Toma } from './lectura';
import { conLaDel, conQueSeCalculo, losQueLaUsan, suHistoria, type Renglon } from './lectura-de-la-toma';
import { Linea } from './linea';
import type { LoLeido } from './usar-lo-leido';

export function LaMedida({
  clave,
  medida,
  renglones,
  toma,
  detalle,
  cargando,
  leido,
  alAbrir,
  alCambiar,
}: {
  clave: string;
  /** Su serie. `null` si no se sigue en el tiempo: la edad, o lo que ya no vale en ninguna toma. */
  medida: Medida | null;
  /** Sus mediciones en esta toma: más de una si se midió dos veces. Ninguna si es algo calculado. */
  renglones: readonly Renglon[];
  toma: Toma;
  detalle: EvaluacionAntropometricaApi | null;
  cargando: boolean;
  leido: LoLeido;
  alAbrir: (toma: string, medida: string | null) => void;
  /** Corregir o anular una de sus mediciones. */
  alCambiar: (loQue: PorCambiar) => void;
}) {
  const cabeza = useRef<HTMLDivElement>(null);
  // En una sola columna queda arriba de la lista: que se vea. Con dos columnas ya está a la vista y no se corre nada.
  // Entre llaves: en los navegadores nuevos correr la página devuelve una promesa, y un efecto que la devuelve rompe la pantalla al irse.
  useEffect(() => {
    void cabeza.current?.scrollIntoView({ block: 'nearest' });
  }, []);
  const volver = () => {
    const cuadro = cabeza.current?.closest('dialog');
    (cuadro?.querySelector<HTMLElement>('.be-toma-renglon[aria-pressed="true"]') ?? cuadro?.querySelector<HTMLElement>('h2'))?.focus({ preventScroll: true });
    alAbrir(toma.id, null);
  };
  const mediciones = (detalle?.measurements ?? []).filter((m) => m.metric === clave);
  const calculada = conQueSeCalculo(detalle, clave);
  const antes = medida ? elAnterior(medida, toma.id) : null;
  return (
    <>
      <div ref={cabeza} className="be-toma-medida__cabeza">
        <h3>{medida?.completo.replace(/ \(.+\)$/, '') ?? comoSeLlama(clave).completo}</h3>
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={volver}>
          Ver toda la toma
        </button>
      </div>
      {medida ? <CuantoDio medida={medida} toma={toma} leido={leido} /> : renglones.map((r) => <p key={r.id} className="be-toma-medida__valor">{r.valor === null ? <small>{COPY_ANTROPOMETRIA.sinValorVigente}</small> : <><strong>{r.valor}</strong> <span className="be-antropo__unidad">{r.unidad}</span></>}</p>)}
      {calculada ? (
        <Parte titulo="Con qué se calculó" bajada={calculada.metodo ?? undefined}>
          <dl className="be-datos">
            {calculada.datos.map((d) => (
              <div key={d.clave}>
                <dt>{d.nombre}</dt>
                <dd>{d.valor}</dd>
              </div>
            ))}
          </dl>
        </Parte>
      ) : null}
      {mediciones.map((m, i) => (
        <SuHistoria
          key={m.measurementId}
          medicion={m}
          detalle={detalle!}
          cual={mediciones.length > 1 ? i + 1 : null}
          alCambiar={(que, laUsan) => alCambiar({ que, medicion: m, antes: antes?.valor ?? null, laUsan })}
        />
      ))}
      {mediciones.length === 0 && cargando ? (
        <span className="be-espera be-toma__espera" role="status">
          <span className="visualmente-oculto">Leyendo su historia…</span>
        </span>
      ) : null}
      {clave === 'peso' && medida ? <SuBalanza medida={medida} tomas={leido.tomas} /> : null}
      {medida && leido.tomas.length > 1 ? (
        <Parte titulo="En cada toma" bajada="Con la diferencia desde la anterior.">
          <SusValores medida={medida} tomas={leido.tomas} actual={toma.id} alAbrir={(t) => alAbrir(t, clave)} />
          {medida.deOtraManera.length > 0 ? (
            <p className="be-nota">
              «De otra manera» es con {[...new Set(medida.deOtraManera.map((p) => p.manera))].join(' o con ')}. Esta toma y las que se comparan con ella, con {medida.manera}.
            </p>
          ) : null}
        </Parte>
      ) : null}
    </>
  );
}

/** El valor, grande; cuánto cambió desde la anterior y desde la primera; y su línea, con esta toma marcada. */
function CuantoDio({ medida: m, toma, leido }: { medida: Medida; toma: Toma; leido: LoLeido }) {
  const { hoy } = useFicha();
  const [ref, { ancho, rem }] = useMedida<HTMLDivElement>();
  const hay = enLaToma(m, toma.id);
  const antes = elAnterior(m, toma.id);
  const deLaAnterior = hay.tipo === 'valor' && antes ? entre(antes, hay.punto) : null;
  const deLaPrimera = hay.tipo === 'valor' ? cambio(m, null, hay.punto.en) : null;
  return (
    <div className="be-toma-medida__cuanto">
      <div>
        <p className="be-toma-medida__valor" data-falta={hay.tipo === 'falta' ? '' : undefined}>
          {hay.tipo === 'falta' ? (
            <small>{COPY_ANTROPOMETRIA.sinValorVigente}</small>
          ) : (
            <>
              <strong>{elValor(m, hay.punto.valor)}</strong> <span className="be-antropo__unidad">{m.unidad}</span>
            </>
          )}
        </p>
        <p className="be-nota">
          {deLaAnterior
            ? `${conLaDel(m, deLaAnterior, hoy)}.`
            : hay.tipo === 'valor' && toma.id !== leido.tomas[0]!.id
              ? `${m.deOtraManera.some((p) => p.en < hay.punto.en) ? COPY_DESDE_EL_INICIO.otroGrupo : COPY_DESDE_EL_INICIO.sinPrevia}.`
              : null}
        </p>
        {deLaPrimera && deLaPrimera.de.toma !== antes?.toma ? (
          <p className="be-nota">
            {conLaDel(m, deLaPrimera, hoy)}, {enEseTiempo(deLaPrimera.dias)}.
          </p>
        ) : null}
      </div>
      <div ref={ref}>
        {m.puntos.length + m.deOtraManera.length > 1 ? <Linea medida={m} tomas={leido.tomas} eje={elEje(leido.tomas)} ancho={ancho} alto={6 * rem} mirada={toma.id} conValores="los-dos" /> : null}
      </div>
    </div>
  );
}

// ─── Su historia ──────────────────────────────────────────────────────────────────────────────

function SuHistoria({ medicion: m, detalle, cual, alCambiar }: { medicion: Medicion; detalle: EvaluacionAntropometricaApi; cual: number | null; alCambiar: (que: 'corregir' | 'anular', laUsan: readonly string[]) => void }) {
  const { identidadId, hoy, zona } = useFicha();
  const laUsan = losQueLaUsan(detalle, m.measurementId);
  const cambiada = m.corrections.length > 0 || m.annulment !== null;
  const cambiar = (que: 'corregir' | 'anular') => alCambiar(que, [...new Set(laUsan.map((r) => r.nombre))]);
  const deCual = cual === null ? null : <span className="visualmente-oculto"> el valor {cual}</span>;
  return (
    <>
      {laUsan.length > 0 ? (
        <Parte titulo="Se usó para calcular">
          <ul className="be-toma-medida__usan">
            {laUsan.map((r) => (
              <li key={r.clave}>
                {r.nombre} {r.metodo ? <small>{r.metodo}</small> : null}
              </li>
            ))}
          </ul>
        </Parte>
      ) : null}
      <Parte titulo={cual === null ? 'Su historia' : `Su historia: el valor ${cual}`}>
        <ol className="be-toma-historia">
          {suHistoria(m, identidadId, hoy, zona).map((s) => (
            <li key={s.id} data-rige={s.rige ? '' : undefined}>
              <p>
                <strong>{s.dia}</strong>
                {s.valor ? <span>{s.valor}</span> : null}
                {s.rige && cambiada ? <small>Es el que vale</small> : null}
              </p>
              <p className="be-nota">
                {s.que}
                {s.motivo ? `${/[.!?]$/.test(s.que) ? '' : ':'} «${s.motivo}»` : ''}
              </p>
            </li>
          ))}
        </ol>
        {/* Con otra corrección, los cálculos son otros: se vuelven a leer. */}
        {cambiada ? <LoQueCambio key={`${m.corrections.length}-${m.condition}`} medicion={m} /> : null}
        {m.annulment === null ? (
          <div className="be-toma-medida__acciones">
            <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={() => cambiar('corregir')}>
              Corregir{deCual}
            </button>
            <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={() => cambiar('anular')}>
              Anular{deCual}
            </button>
          </div>
        ) : null}
      </Parte>
    </>
  );
}

/** Los cálculos que se rehicieron o quedaron sin efecto por esta corrección. Se leen recién acá: casi ninguna medida se corrige. */
function LoQueCambio({ medicion: m }: { medicion: Medicion }) {
  const { token, sesionPerdida, id } = useFicha();
  const { lectura, releer } = useLosCalculos(token, id, sesionPerdida, true);
  if (lectura.tipo === 'cargando') return <p className="be-nota">Leyendo qué cambió en sus cálculos…</p>;
  if (lectura.tipo === 'falla') {
    return (
      <p className="be-nota be-toma-historia__falla">
        No se pudo leer qué cambió en sus cálculos.
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => releer()}>
          Reintentar
        </button>
      </p>
    );
  }
  const { recalculados, sinRecalcular, sinAtribuir } = loQueCambio(m, lectura.valor);
  if (recalculados.length + sinRecalcular.length + sinAtribuir === 0) return <p className="be-nota">Ningún cálculo guardado cambió.</p>;
  return (
    <div className="be-toma-medida__cambiaron">
      <h4>Qué cambió en sus cálculos</h4>
      <ul>
        {recalculados.map((r) => (
          <li key={r.corridaId}>
            {r.metodo}
            {/* Con sus decimales puede dar igual: tachar un número para escribir el mismo no dice nada. */}
            {r.antes === r.ahora ? (
              <span>
                <strong>{r.ahora}</strong> <small>da lo mismo</small>
              </span>
            ) : (
              <span>
                <s>
                  <span className="visualmente-oculto">antes </span>
                  {r.antes}
                </s>{' '}
                <strong>
                  <span className="visualmente-oculto">ahora </span>
                  {r.ahora}
                </strong>
              </span>
            )}
          </li>
        ))}
        {sinRecalcular.map((r) => (
          <li key={r.corridaId}>
            {r.metodo}
            <span>
              <s>{r.antes}</s> <small>quedó sin efecto</small>
            </span>
          </li>
        ))}
      </ul>
      {sinAtribuir > 0 ? <p className="be-nota">{sinAtribuir === 1 ? 'Otro cálculo se volvió a hacer' : `Otros ${sinAtribuir} cálculos se volvieron a hacer`} y no se sabe si fue por esta medida.</p> : null}
    </div>
  );
}
