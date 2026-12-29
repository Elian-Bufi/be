'use client';

/**
 * Las dos primeras partes de la portada, que comparten lo marcado: un año de una persona de muestra, con las tres áreas sobre las
 * mismas fechas, y la revisión que sale de esas semanas, escrita una vez y vista en sus tres formas.
 *
 * - Las semanas se marcan arrastrando, con las flechas del teclado o con una de las tres frases. Con el dedo, la página se puede
 *   seguir bajando: solo el arrastre de costado marca.
 * - Nada de lo que se escribe se guarda ni se manda.
 */
import { ETIQUETA_DE_ALCANCE, FRASE_DE_LA_COINCIDENCIA } from '@be/domain';
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { Segmento } from '../../app/nuevo/piezas/segmento';
import { alrededor, aSemanas, correr, deCuandoACuando, enLista, kilosDel, meses, nn, objetivoDel, sentadillaDel, tomasDel, type Movimiento, type Tramo } from './cuentas';
import { BANDAS, datoDelArea, DibujoDelArea, enSuLugar, lugar, type Banda } from './dibujos';
import { CAROLINA, MOMENTOS, PROFESIONAL, TODO_EL_ANIO } from './muestra';

type Decision = 'mantener' | 'ajustar';
type Hoja = 'portada' | 'viste' | 'sigue';
const S = CAROLINA;
const TONO: Readonly<Record<Banda, string>> = { NUTRICION: 'nutricion', ENTRENAMIENTO: 'entrenamiento', ANTROPOMETRIA: 'antropometria' };
const VENTANA = TODO_EL_ANIO;
const MESES_DEL_ANIO = meses(S, VENTANA);
const LARGO_DE_LA_FRASE = 90;

/** Lo que sigue, con su porqué: sale de las semanas marcadas, como lo demás. */
function loQueSigue(decision: Decision, tramo: Tramo): { readonly titulo: string; readonly que: string; readonly porQue: string } {
  if (decision === 'mantener') return { titulo: 'Mantener el plan', que: 'El plan sigue igual', porQue: 'Seguimos con lo mismo hasta la próxima revisión.' };
  const l = sentadillaDel(S, tramo);
  const ultima = l.at(-1);
  const semanas = Math.round((tramo[1] - tramo[0] + 1) / 7);
  const cuando = semanas === 1 ? 'En esta semana' : `En estas ${semanas} semanas`;
  if (!ultima) return { titulo: 'Ajustar el plan', que: 'La sentadilla vuelve al Día\u00a01', porQue: `${cuando} no la registró.` };
  return { titulo: 'Ajustar el plan', que: 'La sentadilla suma una serie el Día\u00a01', porQue: `${cuando} la registró ${l.length === 1 ? 'una vez' : `${l.length} veces`}; la última, ${nn(ultima[1])}\u00a0kg × ${ultima[2]}.` };
}

/** Lo que se lee en cada momento ofrecido, con los números de la muestra. */
function fraseDelMomento(i: number): string {
  const momento = MOMENTOS[i];
  if (!momento) return '';
  const tomas = tomasDel(S, momento.tramo);
  const [a, b] = [tomas[0], tomas.at(-1)];
  if (i === 0) {
    const l = kilosDel(S, momento.tramo);
    return `Pasó de mover ${nn(l[0]?.[1] ?? 0)} a ${nn(l.at(-1)?.[1] ?? 0)} kg por semana`;
  }
  if (i === 1) return `La sentadilla pasó a ${nn(sentadillaDel(S, momento.tramo).at(-1)?.[1] ?? 0)} kg y el peso corporal siguió en ${nn(b?.peso ?? 0)}`;
  return `Con un objetivo de ${nn(objetivoDel(S, a?.d ?? momento.tramo[0]) ?? 0)} kcal, el peso fue de ${nn(a?.peso ?? 0)} a ${nn(b?.peso ?? 0)} kg`;
}
const FRASES = MOMENTOS.map((_, i) => fraseDelMomento(i));

export function TiempoYRevisiones({ children }: { /** El título, la bajada y lo primero que se puede hacer: sale del servidor. */ children: ReactNode }) {
  const [tramo, setTramo] = useState<Tramo>(MOMENTOS[0].tramo);
  const [movimiento, setMovimiento] = useState<Movimiento>('todo');
  const [momento, setMomento] = useState<number | null>(0);
  const [frase, setFrase] = useState(FRASES[0] ?? '');
  const [decision, setDecision] = useState<Decision>('ajustar');
  const [hoja, setHoja] = useState<Hoja>('viste');
  const elegirMomento = (i: number) => {
    const m = MOMENTOS[i];
    if (!m) return;
    setTramo(m.tramo);
    setMovimiento(m.movimiento);
    setMomento(i);
    // Lo que escribió la persona queda: solo se cambia lo que había puesto la muestra.
    setFrase((antes) => (antes.trim() === '' || FRASES.includes(antes) ? (FRASES[i] ?? '') : antes));
    setHoja('viste');
  };
  const marcar = (t: Tramo) => {
    if (t[0] === tramo[0] && t[1] === tramo[1]) return;
    setTramo(t);
    setMomento(null);
    // La frase era de otras semanas: si la había escrito la muestra, se vacía; si la escribió la persona, queda.
    setFrase((antes) => (FRASES.includes(antes) ? '' : antes));
    setHoja('viste');
  };
  const cambiarMovimiento = (m: Movimiento) => {
    if (m === movimiento) return;
    setMovimiento(m);
    setMomento(null);
    setFrase((antes) => (FRASES.includes(antes) ? '' : antes));
  };
  return (
    <>
      <section className="po-banda po-uno" id="tiempo" data-tema="azul-noche" aria-labelledby="titulo-portada">
        <div className="po-envase">
          {children}
          <Linea tramo={tramo} movimiento={movimiento} alMarcar={marcar} alCambiarMovimiento={cambiarMovimiento} />
          <div className="po-momentos" role="group" aria-label="Tres momentos para mirar">
            {MOMENTOS.map((m, i) => (
              <button key={m.tramo[0]} type="button" aria-pressed={momento === i} onClick={() => elegirMomento(i)}>
                <small>{deCuandoACuando(S, m.tramo)}</small>
                <span>{FRASES[i]}</span>
              </button>
            ))}
          </div>
          <p className="po-pie-de-grafico">
            <span>Un año de seguimiento, con las tres áreas sobre las mismas fechas.</span>
            <span>{FRASE_DE_LA_COINCIDENCIA}</span>
          </p>
        </div>
      </section>

      <section className="po-banda po-dos" id="revisiones" data-tema="azul-noche" aria-labelledby="titulo-revisiones">
        <div className="po-envase">
          <div className="po-cabeza">
            <h2 id="titulo-revisiones">
              Tu trabajo, como lo ve <em>la persona</em>
            </h2>
            <p className="po-bajada">
              Que la persona vea tu análisis, no solo el plan nuevo. Escribí qué viste en esas semanas y qué decidís: al registrar la revisión, sale en una presentación, un PDF y las imágenes para su teléfono.
            </p>
          </div>
          <div className="po-compone">
            <div className="po-compone__marca">
              <i className="po-letra" aria-hidden="true">
                A
              </i>
              <Mini tramo={tramo} movimiento={movimiento} />
              <p>
                <small>Lo que marcaste arriba</small>
                <b>{deCuandoACuando(S, tramo)}</b>
              </p>
            </div>
            <LoQueViste
              valor={frase}
              alEscribir={(v) => {
                setFrase(v);
                setHoja('viste');
              }}
            />
            <div className="po-compone__decide">
              <small aria-hidden="true">¿Qué decidís?</small>
              <Segmento
                etiqueta="¿Qué decidís?"
                valor={decision}
                opciones={[
                  { valor: 'mantener', texto: 'Mantener' },
                  { valor: 'ajustar', texto: 'Ajustar' },
                ]}
                alElegir={(v) => {
                  setDecision(v);
                  setHoja('sigue');
                }}
              />
            </div>
          </div>
          <Salidas tramo={tramo} movimiento={movimiento} frase={frase} decision={decision} hoja={hoja} alPasar={setHoja} />
          <p className="po-pie-de-grafico">
            <span>Vos elegís qué va: cada gráfico y cada medida los sumás vos. El informe no se manda solo, lo compartís vos.</span>
            <span>Lo que escribas acá no se guarda ni se manda.</span>
          </p>
        </div>
      </section>
    </>
  );
}

function Linea({ tramo, movimiento, alMarcar, alCambiarMovimiento }: { tramo: Tramo; movimiento: Movimiento; alMarcar: (t: Tramo) => void; alCambiarMovimiento: (m: Movimiento) => void }) {
  const campo = useRef<HTMLDivElement>(null);
  const desde = useRef<number | null>(null);
  /** Con el dedo, dónde empezó: hasta que no se va de costado, no marca. */
  const espera = useRef<number | null>(null);
  /** Si se agarró lo marcado, lo que había: arrastrar lo corre en vez de marcar de nuevo. */
  const agarrado = useRef<Tramo | null>(null);
  const diaEn = (e: PointerEvent) => {
    const c = campo.current?.getBoundingClientRect();
    if (!c || c.width === 0) return VENTANA[0];
    const parte = Math.min(1, Math.max(0, (e.clientX - c.left) / c.width));
    return Math.min(VENTANA[1], VENTANA[0] + Math.floor(parte * (VENTANA[1] - VENTANA[0] + 1)));
  };
  const alBajar = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    desde.current = diaEn(e);
    // Con el mouse, tocar ya marca esa semana; con el dedo se espera al arrastre, que puede ser para bajar la página.
    espera.current = e.pointerType === 'touch' ? e.clientX : null;
    agarrado.current = (e.target as HTMLElement).closest('.po-marca') ? tramo : null;
    if (e.pointerType !== 'touch') {
      e.currentTarget.setPointerCapture(e.pointerId);
      if (!agarrado.current) alMarcar(aSemanas(S, desde.current, desde.current));
    }
  };
  const alMover = (e: PointerEvent<HTMLDivElement>) => {
    if (desde.current === null || (espera.current !== null && Math.abs(e.clientX - espera.current) < 10)) return;
    espera.current = null;
    const dia = diaEn(e);
    alMarcar(agarrado.current ? correr(S, agarrado.current, Math.round((dia - desde.current) / 7), false) : aSemanas(S, desde.current, dia));
  };
  const soltar = () => {
    desde.current = null;
  };
  const alTeclear = (e: KeyboardEvent) => {
    const semanas = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -4, PageUp: 4 }[e.key];
    if (semanas === undefined) return;
    e.preventDefault();
    alMarcar(correr(S, tramo, semanas, e.shiftKey));
  };
  return (
    <div className="po-linea">
      <div className="po-linea__datos">
        {BANDAS.map((b) => {
          const d = datoDelArea(S, b, tramo, movimiento);
          return (
            <div key={b} className={`po-dato po-de-${TONO[b]}`}>
              <p className="po-dato__area">{ETIQUETA_DE_ALCANCE[b]}</p>
              <p className="po-dato__cifra">
                <b>{d.cifra}</b> {d.unidad}
              </p>
              <p className="po-dato__nota">{d.nota}</p>
              {b === 'ENTRENAMIENTO' ? (
                <Segmento
                  className="po-chico"
                  etiqueta="Qué se mira de Entrenamiento"
                  valor={movimiento}
                  opciones={[
                    { valor: 'todo', texto: 'Todo' },
                    { valor: 'sentadilla', texto: 'Sentadilla' },
                  ]}
                  alElegir={alCambiarMovimiento}
                />
              ) : null}
            </div>
          );
        })}
      </div>
      <div className="po-linea__campo" ref={campo} onPointerDown={alBajar} onPointerMove={alMover} onPointerUp={soltar} onPointerCancel={soltar}>
        <div
          className="po-marca"
          role="slider"
          tabIndex={0}
          aria-label="Las semanas marcadas"
          aria-valuemin={VENTANA[0]}
          aria-valuemax={VENTANA[1]}
          aria-valuenow={tramo[0]}
          aria-valuetext={`${deCuandoACuando(S, tramo)}. Con las flechas se corre; con mayúsculas y las flechas, se estira.`}
          style={enSuLugar(VENTANA, tramo)}
          onKeyDown={alTeclear}
        >
          <i className="po-letra" aria-hidden="true">
            A
          </i>
        </div>
        {BANDAS.map((b) => (
          <div key={b} className={`po-pista po-de-${TONO[b]}`} aria-hidden="true">
            <DibujoDelArea s={S} banda={b} ventana={VENTANA} sel={tramo} movimiento={movimiento} />
          </div>
        ))}
        <div className="po-linea__eje" aria-hidden="true">
          {MESES_DEL_ANIO.map((m) => (
            <span key={m.d} style={{ left: `${lugar(VENTANA, m.d).toFixed(2)}%` }}>
              {m.nombre}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function Mini({ tramo, movimiento }: { tramo: Tramo; movimiento: Movimiento }) {
  const v = alrededor(S, tramo);
  return (
    <span className="po-mini" aria-hidden="true">
      <span className="po-mini__marca" style={enSuLugar(v, tramo)} />
      {BANDAS.map((b) => (
        <span key={b} className={`po-pista po-de-${TONO[b]}`}>
          <DibujoDelArea s={S} banda={b} ventana={v} sel={tramo} movimiento={movimiento} />
        </span>
      ))}
    </span>
  );
}

/** El renglón donde se escribe: crece con lo escrito, y Enter lo cierra en vez de partirlo. */
function LoQueViste({ valor, alEscribir }: { valor: string; alEscribir: (v: string) => void }) {
  const campo = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const crecer = () => {
      const n = campo.current;
      if (!n) return;
      n.style.height = 'auto';
      n.style.height = `${n.scrollHeight + 2}px`;
    };
    crecer();
    window.addEventListener('resize', crecer);
    void document.fonts?.ready.then(crecer);
    return () => window.removeEventListener('resize', crecer);
  }, [valor]);
  return (
    <label className="po-compone__frase">
      <small>¿Qué viste acá?</small>
      <textarea
        ref={campo}
        rows={1}
        maxLength={LARGO_DE_LA_FRASE}
        autoComplete="off"
        spellCheck={false}
        placeholder="Escribilo como se lo dirías"
        value={valor}
        onChange={(e) => alEscribir(e.target.value.replace(/\s*\n\s*/g, ' '))}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          e.currentTarget.blur();
        }}
      />
    </label>
  );
}

/** Lo marcado, un área por renglón: el dibujo y, afuera, su número. */
function Tiras({ tramo, movimiento, apiladas }: { tramo: Tramo; movimiento: Movimiento; apiladas?: 'renglon' | 'dos' }) {
  const v = alrededor(S, tramo);
  return (
    <div className="po-tiras" data-apiladas={apiladas}>
      {BANDAS.map((b) => {
        const d = datoDelArea(S, b, tramo, movimiento);
        return (
          <div key={b} className={`po-tira po-de-${TONO[b]}`}>
            <p>
              <small>{ETIQUETA_DE_ALCANCE[b]}</small>
              <span>
                <b>{d.cifra}</b> {d.unidad}
              </span>
            </p>
            <span className="po-tira__dibujo" aria-hidden="true">
              <span className="po-mini__marca" style={enSuLugar(v, tramo)} />
              <span className="po-pista">
                <DibujoDelArea s={S} banda={b} ventana={v} sel={tramo} movimiento={movimiento} />
              </span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

function Salidas({ tramo, movimiento, frase, decision, hoja, alPasar }: { tramo: Tramo; movimiento: Movimiento; frase: string; decision: Decision; hoja: Hoja; alPasar: (h: Hoja) => void }) {
  const d = loQueSigue(decision, tramo);
  const cuando = deCuandoACuando(S, tramo);
  const dicho = frase.trim() === '' ? <span className="po-sin-escribir">Lo que escribas va acá</span> : frase;
  const orden: readonly Hoja[] = ['portada', 'viste', 'sigue'];
  const pie = (
    <p className="po-lamina__pie">
      <span>Carolina R.</span>
      <span>{PROFESIONAL}</span>
    </p>
  );
  const lamina = (cual: Hoja, adentro: ReactNode) => (
    <div className="po-lamina__hoja" inert={cual !== hoja} data-antes={orden.indexOf(cual) < orden.indexOf(hoja) ? '' : undefined}>
      {adentro}
      {pie}
    </div>
  );
  return (
    <div className="po-salidas">
      <figure className="po-salida po-salida--lamina">
        <div className="po-lamina">
          {lamina(
            'portada',
            <>
              <p className="po-lamina__alto">Revisión de Entrenamiento</p>
              <h3>Carolina, así vinieron estas semanas</h3>
              <p className="po-lamina__fechas">{cuando}</p>
            </>,
          )}
          {lamina(
            'viste',
            <>
              <p className="po-lamina__alto">
                <i className="po-letra" aria-hidden="true">
                  A
                </i>
                {cuando}
              </p>
              <h3>{dicho}</h3>
              <Tiras tramo={tramo} movimiento={movimiento} />
            </>,
          )}
          {lamina(
            'sigue',
            <>
              <p className="po-lamina__alto">Lo que sigue</p>
              <h3>{d.titulo}</h3>
              <div className="po-lamina__sigue">
                <p>
                  <small>Qué cambia</small>
                  <b>{d.que}</b>
                </p>
                <p>
                  <small>Por qué</small>
                  {d.porQue}
                  <br />
                  Nos vemos en 4 semanas.
                </p>
              </div>
            </>,
          )}
        </div>
        <figcaption>
          <span>
            <b>La presentación.</b> Para la consulta.
          </span>
          <Segmento
            className="po-chico"
            etiqueta="Qué lámina se ve"
            valor={hoja}
            opciones={[
              { valor: 'portada', texto: 'Portada' },
              { valor: 'viste', texto: 'Lo que viste' },
              { valor: 'sigue', texto: 'Lo que sigue' },
            ]}
            alElegir={alPasar}
          />
        </figcaption>
      </figure>
      <figure className="po-salida po-salida--pdf">
        <div className="po-hoja-pdf" data-tema="claro">
          <p className="po-hoja-pdf__alto">
            <b>Revisión de Entrenamiento</b>
            <span>
              Carolina R. · {cuando}
            </span>
          </p>
          <h3>{dicho}</h3>
          <Tiras tramo={tramo} movimiento={movimiento} apiladas="renglon" />
          <p className="po-hoja-pdf__sigue">
            <b>{d.titulo}</b>
            {d.que}. <span>{d.porQue}</span>
          </p>
          <p className="po-hoja-pdf__pie">
            <span>{PROFESIONAL}</span>
            <span>1 de 1</span>
          </p>
        </div>
        <figcaption>
          <span>
            <b>El PDF.</b> Para mandar y guardar.
          </span>
        </figcaption>
      </figure>
      <figure className="po-salida po-salida--imagen">
        <div className="po-hoja-tel">
          {hoja === 'sigue' ? (
            <>
              <p className="po-hoja-tel__alto">Lo que sigue</p>
              <h3>{d.que}</h3>
              <p className="po-hoja-tel__que">
                {d.porQue}
                <br />
                Nos vemos en 4 semanas.
              </p>
            </>
          ) : (
            <>
              <p className="po-hoja-tel__alto">{cuando}</p>
              <h3>{dicho}</h3>
              <Tiras tramo={tramo} movimiento={movimiento} apiladas="dos" />
            </>
          )}
          <p className="po-hoja-tel__pie">
            <b>{hoja === 'sigue' ? PROFESIONAL : 'Carolina'}</b>
            hecho con BE
          </p>
        </div>
        <figcaption>
          <span>
            <b>Las imágenes.</b> Para su teléfono.
          </span>
        </figcaption>
      </figure>
      <p className="visualmente-oculto" aria-live="polite">
        {`${enLista(BANDAS.map((b) => { const x = datoDelArea(S, b, tramo, movimiento); return `${ETIQUETA_DE_ALCANCE[b]}: ${x.cifra} ${x.unidad}`; }))}. Del ${cuando}.`}
      </p>
    </div>
  );
}
