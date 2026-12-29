'use client';

/**
 * Lo que el profesional escribe en un renglón, cómo avanza semana a semana y, al lado, cómo le llega a la persona, con el cuerpo
 * haciendo el ejercicio con los discos de esa semana. Son las cuentas de la mesa de Entrenamiento (`leerPrescripcion`,
 * `semanasDelEjercicio`): lo que acá se entiende es lo que se entiende allá, y lo que no, se dice igual.
 */
import { COPY_PRESCRIPCION_RAPIDA, COPY_PROGRESIONES, leerPrescripcion, progresionEnPalabras, vistaPreviaDePrescripcion, type PrescripcionLeida } from '@be/domain';
import { useId, useState } from 'react';
import { Segmento } from '../../app/nuevo/piezas/segmento';
import { conVariables } from '../../app/nuevo/piezas/variables';
import { nn } from './cuentas';
import { CREDITO_DEL_CUERPO, CuerpoEnMovimiento, type Cual } from './cuerpo-en-movimiento';
import { MUSCULOS } from './muestra';
import { loQueCarga, porSerie, puedeAvanzar, reglaDelRenglon, semanasDelRenglon, type Avance } from './renglon-en-semanas';

const EJEMPLOS: readonly { readonly texto: string; readonly corto: string; readonly ejercicio: string; readonly foto: string; readonly avance: Avance }[] = [
  { texto: '4×8-12 RIR 2 · 60 kg · 90 s', corto: 'Sentadilla', ejercicio: 'Sentadilla trasera con barra', foto: 'e-sentadilla-trasera-con-barra.webp', avance: 'LINEAR' },
  { texto: '5×5 @RIR1 · 72,5 kg · 3 min', corto: 'Peso muerto', ejercicio: 'Peso muerto rumano con barra', foto: 'e-peso-muerto-rumano-con-barra.webp', avance: 'UNDULATING' },
  { texto: '3×8-10 RIR 1 · 12,5 kg · 60 s', corto: 'Press de hombros', ejercicio: 'Press de hombros con mancuernas', foto: 'e-press-de-hombros-con-mancuernas.webp', avance: 'DOUBLE' },
  { texto: '3×40 s · 1:00', corto: 'Plancha', ejercicio: 'Plancha sobre antebrazos', foto: 'e-plancha-sobre-antebrazos.webp', avance: 'NO' },
];
const INICIAL = { ejemplo: 0, texto: EJEMPLOS[0]!.texto };
const AVANCES: readonly { readonly valor: Avance; readonly texto: string }[] = [
  { valor: 'NO', texto: 'Igual todas' },
  { valor: 'LINEAR', texto: COPY_PROGRESIONES.modelos.LINEAR },
  { valor: 'DOUBLE', texto: 'Doble' },
  { valor: 'UNDULATING', texto: COPY_PROGRESIONES.modelos.UNDULATING },
];
const CUERPOS: readonly { readonly valor: Cual; readonly texto: string }[] = [
  { valor: 'mujer', texto: 'Ella' },
  { valor: 'hombre', texto: 'Él' },
];
/** Lo que trabaja cada ejercicio: entero el principal, a media luz el que acompaña. */
const LO_QUE_TRABAJA = new Map(EJEMPLOS.map((x) => [x.ejercicio, Object.fromEntries(MUSCULOS.flatMap((m) => m.ejercicios.filter((y) => y.nombre === x.ejercicio).map((y) => [m.zona, y.acompana ? 0.5 : 1])))]));
/** Lo que dura escrito en un renglón no pasa de esto. */
const LARGO = 48;

const reloj = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function LoQueEscribis() {
  const id = useId();
  const [{ ejemplo, texto }, setEstado] = useState(INICIAL);
  const [avance, setAvance] = useState<Avance>(EJEMPLOS[0]!.avance);
  const [descarga, setDescarga] = useState(true);
  const [semana, setSemana] = useState(1);
  const [quien, setQuien] = useState<Cual>('mujer');
  const lectura = leerPrescripcion(texto);
  // Mientras se escribe algo que todavía no se entiende, el teléfono queda con lo último que sí.
  const [ultima, setUltima] = useState<PrescripcionLeida | null>(() => (lectura.ok ? lectura.leida : null));
  if (lectura.ok && JSON.stringify(lectura.leida) !== JSON.stringify(ultima)) setUltima(lectura.leida);
  const p = lectura.ok ? lectura.leida : ultima;
  const e = EJEMPLOS[ejemplo] ?? EJEMPLOS[0]!;
  const regla = p ? reglaDelRenglon(p, e.ejercicio, avance, descarga) : null;
  const semanas = p && regla ? semanasDelRenglon(p, e.ejercicio, regla) : [];
  const tope = Math.max(1, ...semanas.map((s) => s.total));
  const s = semanas[semana - 1] ?? semanas[0];
  const avanza = p !== null && puedeAvanzar(p);
  const unidad = p?.carga?.unit ?? 'kg';
  return (
    <div className="po-escribe">
      <div className="po-escribe__texto">
        <h3>
          Lo escribís en un renglón, <em>y así le llega</em>
        </h3>
        <p className="po-bajada">Series, repeticiones, RIR, carga y descanso, como los anotás vos. Después decís cómo avanza, y cada semana llega con su carga.</p>
        <label className="po-escribe__campo" data-falta={lectura.ok ? undefined : ''}>
          <span>{e.ejercicio}</span>
          <input
            value={texto}
            maxLength={LARGO}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            aria-describedby={`${id}-se-lee`}
            aria-invalid={!lectura.ok}
            onChange={(x) => setEstado({ ejemplo, texto: x.target.value })}
          />
        </label>
        <p id={`${id}-se-lee`} className="po-escribe__dice" aria-live="polite">
          {lectura.ok ? COPY_PRESCRIPCION_RAPIDA.seLee(vistaPreviaDePrescripcion(lectura.leida)) : lectura.noSeEntiende.replace(' No se aplicó nada.', '')}
        </p>
        <div className="po-escribe__ejemplos" role="group" aria-label="Probá con otro">
          {EJEMPLOS.map((x, i) => (
            <button
              key={x.texto}
              type="button"
              aria-pressed={i === ejemplo}
              onClick={() => {
                setEstado({ ejemplo: i, texto: x.texto });
                setAvance(x.avance);
                setSemana(1);
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/portada/${x.foto}`} width={560} height={560} alt="" loading="lazy" decoding="async" />
              {x.corto}
            </button>
          ))}
        </div>
      </div>
      <div className="po-llega" data-tema="azul-noche" data-esperando={lectura.ok ? undefined : ''}>
        <div className="po-llega__arriba">
          <p>
            Semana {s?.semana ?? 1}
            {s?.descarga ? <small>descarga</small> : null}
          </p>
          <Segmento className="po-llega__quien" etiqueta="Qué cuerpo lo hace" valor={quien} opciones={CUERPOS} alElegir={setQuien} />
        </div>
        <CuerpoEnMovimiento ejercicio={e.ejercicio} quien={quien} musculos={LO_QUE_TRABAJA.get(e.ejercicio) ?? {}} lleva={loQueCarga(e.ejercicio, s?.carga ?? null, unidad)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/portada/${e.foto}`} width={560} height={560} alt="" loading="lazy" decoding="async" />
        </CuerpoEnMovimiento>
        <p className="po-llega__nombre">{e.ejercicio}</p>
        {p && s ? (
          <>
            <div className="po-llega__pide">
              <p>
                <b>Serie 1 de {s.series}</b>
                <span>Tu entrenador te pide</span>
              </p>
              <dl>
                {s.carga !== null ? (
                  <div>
                    <dd>
                      {nn(s.carga, 2)} <small>{unidad}</small>
                    </dd>
                    <dt>Carga</dt>
                  </div>
                ) : null}
                <div>
                  <dd>{porSerie(p, s, avance).replace('-', ' a ')}</dd>
                  <dt>{'seconds' in p.repeticiones ? 'Por serie' : 'Reps'}</dt>
                </div>
                {p.rir === null ? null : (
                  <div>
                    <dd>{nn(p.rir)}</dd>
                    <dt>RIR</dt>
                  </div>
                )}
                {p.descanso === null ? null : (
                  <div>
                    <dd>{reloj(p.descanso)}</dd>
                    <dt>Descanso</dt>
                  </div>
                )}
              </dl>
            </div>
            <p className="po-llega__series" aria-hidden="true">
              {Array.from({ length: s.series }, (_, i) => (
                <i key={i} data-ahora={i === 0 ? '' : undefined} />
              ))}
            </p>
          </>
        ) : null}
      </div>
      <section className="po-avanza" aria-label="Cómo avanza, semana a semana">
        <div className="po-avanza__cabeza">
          <h4>Y avanza semana a semana</h4>
          <button type="button" role="switch" aria-checked={descarga} className="po-avanza__descarga" onClick={() => setDescarga(!descarga)}>
            <i aria-hidden="true" />
            {COPY_PROGRESIONES.descarga}
          </button>
        </div>
        {avanza ? <Segmento etiqueta="Cómo avanza" valor={avance} opciones={AVANCES} alElegir={setAvance} /> : null}
        <p className="po-avanza__dice" aria-live="polite">
          {avanza ? (avance === 'NO' ? 'La misma carga y las mismas repeticiones todas las semanas.' : COPY_PROGRESIONES.queHace[avance]) : 'Por tiempo va igual todas las semanas; en la de descarga, menos series.'}
        </p>
        <div className="po-avanza__semanas" role="group" aria-label="Elegí una semana">
          {semanas.map((x) => (
            <button
              key={x.semana}
              type="button"
              aria-pressed={x.semana === s?.semana}
              data-descarga={x.descarga ? '' : undefined}
              aria-label={`Semana ${x.semana}${x.descarga ? ', de descarga' : ''}: ${x.series} por ${p ? porSerie(p, x, avance) : ''}${x.carga === null ? '' : ` con ${nn(x.carga, 2)} ${unidad}`}`}
              onClick={() => setSemana(x.semana)}
            >
              <span className="po-avanza__barra" style={conVariables({ '--alto': `${(x.total / tope) * 100}%` })}>
                <i className="be-en-punta" />
              </span>
              <b>{x.carga === null ? `${x.series}×` : nn(x.carga, 2)}</b>
              <span>{x.carga === null ? (p ? porSerie(p, x, avance) : '') : `${x.series}×${p ? porSerie(p, x, avance) : ''}`}</span>
              <small>
                <span>{x.descarga ? 'Descarga' : `Sem. ${x.semana}`}</span>
                <span>S{x.semana}</span>
              </small>
            </button>
          ))}
        </div>
        <p className="po-avanza__regla">
          {regla && (regla.model || regla.deload) ? `${progresionEnPalabras(regla, unidad).replace(/^./, (x) => x.toUpperCase())}. ` : ''}
          {p?.carga ? 'El alto de la barra es la carga de trabajo de esa semana: series por repeticiones por kilos.' : ''}
        </p>
      </section>
      <p className="po-escribe__credito">{CREDITO_DEL_CUERPO}</p>
    </div>
  );
}
