'use client';

/**
 * El electrocardiograma, explicado: el corazón y el trazo a la vez, en cámara lenta. El trazo se arma con las medidas del informe; **no es
 * el trazado original**, y las alturas son siempre las mismas. Al lado, un ritmo irregular para comparar: se dice que no es de ella.
 */
import { alturaDelLatido, electro, qtCorregido, type LugarEnElElectro, type ParteDelLatido } from '@be/domain/dist/clinica';
import { useEffect, useId, useMemo, useState } from 'react';
import { Icono } from '../../../components/icono';
import { Segmento } from '../piezas/segmento';
import { useMedida } from '../piezas/usar-medida';
import { PERSONA } from './caso';
import { ELECTRO } from './caso-seguimiento';
import { Fecha, Fuentes } from './comunes';
import { fuentesDe } from './lectura';
import { dondeVa, latidosIrregulares, latidosParejos, PARTES_DEL_LATIDO, type UnLatido } from './seguir';
import { Punto } from './seguir-grafico';

/** Cuántas veces más lento que de verdad. */
const LENTO = 7;
const DICE: Readonly<Record<LugarEnElElectro, string>> = { dentro: 'Dentro de lo habitual', 'segun-la-fuente': 'En el borde: las fuentes no cortan en el mismo lugar', 'por-debajo': 'Por debajo de lo habitual', 'por-encima': 'Por encima de lo habitual' };
const SE_ELIGEN: readonly ParteDelLatido[] = ['p', 'pausa', 'qrs', 't'];

export function SeguirElectro() {
  const e = useMemo(() => electro(ELECTRO), []);
  const qt = qtCorregido({ qt: ELECTRO.qt, latidos: ELECTRO.latidos, sexo: PERSONA.sexo });
  const [ritmo, setRitmo] = useState<'suyo' | 'irregular'>('suyo');
  const [ms, setMs] = useState(0);
  const [corre, setCorre] = useState(false);
  const latidos = useMemo(() => (e.ok ? (ritmo === 'suyo' ? latidosParejos(3, e.duraUnLatido, e.tramos) : latidosIrregulares(e.tramos)) : []), [e, ritmo]);
  const total = latidos.reduce((s, l) => s + l.dura, 0);
  useEffect(() => {
    if (!corre || !total) return;
    let antes: number | null = null;
    let id = requestAnimationFrame(function va(t) {
      if (antes !== null) {
        const paso = (t - antes) / LENTO;
        setMs((m) => (m + paso) % total);
      }
      antes = t;
      id = requestAnimationFrame(va);
    });
    return () => cancelAnimationFrame(id);
  }, [corre, total]);
  // Arranca solo, salvo que la persona haya pedido menos movimiento.
  useEffect(() => setCorre(!window.matchMedia('(prefers-reduced-motion: reduce)').matches), []);
  if (!e.ok) return <p>{e.motivo}</p>;
  const ahora = dondeVa(latidos, ms);
  const irregular = ritmo === 'irregular';
  // Con la fibrilación, arriba nunca hay una orden pareja ni un descanso: solo cambia lo que pasa abajo.
  const sinOrden = irregular && (ahora.parte === 'p' || ahora.parte === 'pausa' || ahora.parte === 'descanso');
  const parte = irregular && ahora.parte === 'p' ? 'pausa' : ahora.parte;
  const dicho = PARTES_DEL_LATIDO[parte];
  const irA = (p: ParteDelLatido) => {
    const t = latidos[0]!.tramos.find((x) => x.parte === p)!;
    setCorre(false);
    setMs(latidos[0]!.desde + (t.desde + t.hasta) / 2);
  };
  const cambiar = (r: 'suyo' | 'irregular') => {
    setRitmo(r);
    setMs(0);
  };
  return (
    <div className="be-seguir__dos">
      <div className="be-seguir__mira">
        <div className="be-seguir__latido" data-irregular={irregular ? '' : undefined}>
          <Corazon parte={parte} va={ahora.va} irregular={irregular} enElLatido={ahora.enElLatido} />
          <div className="be-seguir__que-pasa">
            {irregular ? null : (
              <p className="be-seguir__letra" aria-hidden="true">
                {dicho.letra}
              </p>
            )}
            <h2>{sinOrden ? 'Arriba no hay orden' : dicho.nombre}</h2>
            <p>{sinOrden ? 'Las cámaras de arriba tiemblan en vez de empujar. Las órdenes llegan abajo cuando pueden, a destiempo.' : dicho.pasa}</p>
            {irregular ? null : <p className="be-clinica__encasa">{dicho.esComo}</p>}
          </div>
        </div>
        <Tira latidos={latidos} total={total} ms={ms} alMover={(m) => (setCorre(false), setMs(m))} dice={sinOrden ? 'Arriba no hay orden' : dicho.nombre} />
        {irregular ? null : (
          <ul className="be-seguir__partes" aria-label="Partes del latido">
            {SE_ELIGEN.map((p) => (
              <li key={p}>
                <button type="button" aria-pressed={!corre && parte === p} onClick={() => irA(p)}>
                  {PARTES_DEL_LATIDO[p].nombre}
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="be-seguir__mandos">
          <button type="button" className="be-redondo" aria-label={corre ? 'Parar' : 'Que corra'} onClick={() => setCorre((c) => !c)}>
            <Icono nombre={corre ? 'pausa' : 'empezar'} />
          </button>
          <Segmento
            etiqueta="Qué ritmo"
            valor={ritmo}
            opciones={[
              { valor: 'suyo', texto: `El de ${PERSONA.nombre}` },
              { valor: 'irregular', texto: 'Uno irregular' },
            ]}
            alElegir={cambiar}
          />
        </div>
      </div>
      <div className="be-seguir__lee">
        {irregular ? (
          <section aria-labelledby="seguir-irregular">
            <h2 id="seguir-irregular">Así se ve una fibrilación auricular</h2>
            <p>
              <strong>{PERSONA.nombre} no tiene esto:</strong> su informe dice ritmo sinusal. Se muestra para entender qué se busca en un electrocardiograma.
            </p>
            <ol className="be-clinica__pasos">
              <li>Falta la primera loma, la P: arriba no salió una orden pareja.</li>
              <li>La distancia entre una punta y la otra cambia todo el tiempo.</li>
              <li>Las puntas altas siguen: las cámaras de abajo laten igual, pero sin ritmo.</li>
            </ol>
            <p className="be-nota">Las distancias de este dibujo no son de nadie. Un pulso irregular se confirma con un electrocardiograma y lo lee un médico.</p>
            <Fuentes fuentes={fuentesDe('ecgSinP', 'fibrilacion')} />
          </section>
        ) : (
          <section aria-labelledby="seguir-electro">
            <h2 id="seguir-electro">
              Las medidas de su informe <Fecha fecha={ELECTRO.fecha} />
            </h2>
            <Regla nombre="Latidos por minuto" es="Cada cuánto late" valor={ELECTRO.latidos} unidad="" min={40} max={130} dentro={[60, 90]} borde={[60, 100]} dice={DICE[e.lugares.latidos]} />
            <Regla nombre="PR" es="Lo que tarda la orden en llegar abajo" valor={ELECTRO.pr} unidad="ms" min={60} max={260} dentro={[120, 200]} borde={[100, 200]} dice={DICE[e.lugares.pr]} />
            <Regla nombre="QRS" es="Lo que dura el latido fuerte" valor={ELECTRO.qrs} unidad="ms" min={40} max={160} dentro={[70, 100]} borde={[60, 119]} dice={DICE[e.lugares.qrs]} />
            <Regla nombre="QT" es="De apretar a recargarse" valor={ELECTRO.qt} unidad="ms" min={320} max={540} dice="Cambia con los latidos: para compararlo se usa el corregido" />
            <p>El trazo está dibujado con estas cuatro medidas. No es el papel original, y la altura de las ondas es una ayuda.</p>
            {qt.ok ? (
              <>
                <h3>Esto no está en el informe: lo calculó BE</h3>
                <Regla nombre="QT corregido" es="El mismo QT, sin que pese el ritmo" valor={qt.fridericia} unidad="ms" min={320} max={540} dentro={[320, PERSONA.sexo === 'mujer' ? 460 : 450]} borde={[320, 500]} dice={qt.lugar === 'dentro' ? DICE.dentro : qt.lugar === 'largo' ? 'Más largo que el corte' : 'Muy largo'} />
                <p className="be-nota">
                  Sale del QT de {ELECTRO.qt} y los {ELECTRO.latidos} latidos por minuto del informe, con la fórmula de Fridericia.
                </p>
              </>
            ) : null}
            <p className="be-nota">
              Un milisegundo es la milésima parte de un segundo. {e.noDice}
            </p>
            <Fuentes fuentes={fuentesDe(...e.fuentes, 'qt1')} />
          </section>
        )}
      </div>
    </div>
  );
}

/** Una medida en su recta: la parte llena es donde coinciden las fuentes; la clara, donde no. Sin un corte propio, va sin ninguna. */
function Regla({ nombre, es, valor, unidad, min, max, dentro, borde, dice }: { nombre: string; es: string; valor: number; unidad: string; min: number; max: number; dentro?: readonly [number, number]; borde?: readonly [number, number]; dice: string }) {
  const p = (n: number) => (((n - min) / (max - min)) * 100).toFixed(1);
  const ancho = ([a, b]: readonly [number, number]) => (((b - a) / (max - min)) * 100).toFixed(1);
  return (
    <div className="be-seguir__regla">
      <p>
        <strong>{nombre}</strong> <span>{es}</span>
      </p>
      <p>
        <strong>{valor}</strong> {unidad}
      </p>
      <div aria-hidden="true">
        {borde ? <i style={{ insetInlineStart: `${p(borde[0])}%`, width: `${ancho(borde)}%` }} /> : null}
        {dentro ? <b style={{ insetInlineStart: `${p(dentro[0])}%`, width: `${ancho(dentro)}%` }} /> : null}
        <em style={{ insetInlineStart: `${p(valor)}%` }} />
      </div>
      <small>{dice}</small>
    </div>
  );
}

/** La tira de papel: un cuadradito son 40 milisegundos. Se puede arrastrar. */
function Tira({ latidos, total, ms, alMover, dice }: { latidos: readonly UnLatido[]; total: number; ms: number; alMover: (ms: number) => void; dice: string }) {
  const [ref, { ancho: w, alto: h }] = useMedida<HTMLDivElement>(true);
  const id = useId();
  const k = w / total;
  const cuadro = 40 * k;
  const y = (a: number) => h * 0.74 - a * h * 0.56;
  const altura = (m: number): number => {
    const d = dondeVa(latidos, m);
    const l = latidos[d.cual]!;
    // Sin la onda P, la línea de abajo tiembla: así se ve cuando arriba no hay una orden pareja.
    return l.sinP ? alturaDelLatido(l.tramos, d.enElLatido) - (d.parte === 'p' ? alturaDelLatido(l.tramos, d.enElLatido) : 0) + 0.022 * Math.sin(m / 9.5) + 0.014 * Math.sin(m / 5.3) : alturaDelLatido(l.tramos, d.enElLatido);
  };
  const trazo = useMemo(() => {
    if (!w || !h) return '';
    const n = Math.ceil(w / 1.25);
    return Array.from({ length: n + 1 }, (_, i) => `${i ? 'L' : 'M'}${((i / n) * w).toFixed(1)} ${y(altura(Math.min(total - 0.1, (i / n) * total))).toFixed(1)}`).join('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, h, latidos, total]);
  const mover = (e: React.PointerEvent<HTMLDivElement>) => alMover(Math.min(total - 1, Math.max(0, (e.clientX - e.currentTarget.getBoundingClientRect().left) / k)));
  return (
    <div
      ref={ref}
      className="be-seguir__tira"
      role="slider"
      tabIndex={0}
      aria-label="Por dónde va el latido"
      aria-valuemin={0}
      aria-valuemax={Math.round(total)}
      aria-valuenow={Math.round(ms)}
      aria-valuetext={dice}
      onPointerDown={mover}
      onPointerMove={(e) => (e.buttons ? mover(e) : undefined)}
      onKeyDown={(e) => {
        const salto = e.key === 'ArrowRight' ? 20 : e.key === 'ArrowLeft' ? -20 : 0;
        if (!salto) return;
        e.preventDefault();
        alMover((ms + salto + total) % total);
      }}
    >
      {w && h ? (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          <defs>
            <pattern id={`${id}c`} width={cuadro} height={cuadro} patternUnits="userSpaceOnUse">
              <path className="be-seguir__papel" d={`M${cuadro} 0H0V${cuadro}`} />
            </pattern>
            <pattern id={`${id}g`} width={cuadro * 5} height={cuadro * 5} patternUnits="userSpaceOnUse">
              <path className="be-seguir__papel be-seguir__papel--grande" d={`M${cuadro * 5} 0H0V${cuadro * 5}`} />
            </pattern>
            <clipPath id={`${id}v`}>
              <rect x="0" y="0" width={ms * k} height={h} />
            </clipPath>
          </defs>
          <rect width={w} height={h} fill={`url(#${id}c)`} />
          <rect width={w} height={h} fill={`url(#${id}g)`} />
          <path className="be-seguir__onda" d={trazo} />
          <path className="be-seguir__onda be-seguir__onda--va" d={trazo} clipPath={`url(#${id}v)`} />
          {latidos[0]!.sinP
            ? null
            : (['p', 'qrs', 't'] as const).map((p) => {
                const t = latidos[0]!.tramos.find((x) => x.parte === p)!;
                const m = (t.desde + t.hasta) / 2;
                return (
                  <text key={p} className="be-seguir__eje" x={m * k} y={p === 'qrs' ? y(1) - 8 : y(p === 'p' ? 0.13 : 0.28) - 10} textAnchor="middle">
                    {PARTES_DEL_LATIDO[p].letra}
                  </text>
                );
              })}
          <Punto x={ms * k} y={y(altura(ms))} />
        </svg>
      ) : null}
    </div>
  );
}

const AURICULA_D = 'M116 120C92 140 84 196 102 234C120 254 158 250 188 230C192 204 190 164 178 138C160 120 134 112 116 120Z';
const AURICULA_I = 'M206 138C232 112 290 114 310 144C320 170 308 198 284 210C256 222 226 222 202 228C199 198 199 162 206 138Z';
const VENTRICULO_D = 'M108 250C138 262 170 252 194 240C208 282 234 330 264 366C222 366 166 344 136 310C118 290 106 268 108 250Z';
const VENTRICULO_I = 'M210 238C242 232 284 226 312 212C338 250 336 322 292 378C284 386 274 380 268 370C242 332 222 286 210 238Z';
const AFUERA = 'M104 108C74 132 64 200 88 246C90 300 136 354 206 378C244 392 276 406 300 392C352 346 360 264 330 206C340 168 326 124 292 108';
const HAZ = 'M194 226C200 246 206 258 214 274M214 274C226 306 244 338 262 358M214 274C232 312 258 344 280 364';
const RAMAS = 'M262 358C226 356 176 336 146 304C132 288 122 272 118 262M280 364C312 330 326 280 312 232';

/** El corazón de frente: la derecha de la persona queda a la izquierda. Lo encendido es por donde va la orden. */
function Corazon({ parte, va, irregular, enElLatido }: { parte: ParteDelLatido; va: number; irregular: boolean; enElLatido: number }) {
  const id = useId();
  const arriba = irregular ? 0 : parte === 'p' ? 1 : parte === 'pausa' ? 1 - va * 0.55 : parte === 'qrs' ? 0.45 * (1 - va) : 0;
  const ola = parte === 'p' ? 30 + va * 210 : 260;
  const baja = parte === 'qrs' ? Math.min(1, va * 2.2) : parte === 'meseta' ? 1 : 0;
  const sube = parte === 'qrs' ? Math.max(0, (va - 0.3) / 0.7) : parte === 'meseta' || parte === 't' ? 1 : 0;
  const abajo = parte === 'qrs' || parte === 'meseta' ? 1 : parte === 't' ? 1 - va : 0;
  // Aprieta un poco y vuelve: se ve latir.
  const chico = parte === 'qrs' ? 1 - 0.03 * va : parte === 'meseta' ? 0.97 : parte === 't' ? 0.97 + 0.03 * va : 1;
  return (
    <svg className="be-seguir__corazon" viewBox="40 22 330 390" role="img" aria-label={`El corazón de frente. ${irregular ? 'Las cámaras de arriba tiemblan.' : PARTES_DEL_LATIDO[parte].nombre}`}>
      <defs>
        <clipPath id={`${id}a`}>
          <path d={AURICULA_D} />
          <path d={AURICULA_I} />
        </clipPath>
        <clipPath id={`${id}v`}>
          <path d={VENTRICULO_D} />
          <path d={VENTRICULO_I} />
        </clipPath>
      </defs>
      <g className="be-seguir__vasos">
        <path d="M108 110V40M138 114V40M92 246C88 270 86 300 88 330M112 268C108 290 108 310 110 340" />
        <path d="M196 132C188 92 192 44 244 42C292 42 302 78 296 110M224 124C220 100 222 76 244 74C264 74 268 92 266 112" />
        <path d="M214 42V22M238 42V22M262 46V26" />
      </g>
      <g style={{ transform: `scale(${chico})`, transformOrigin: '210px 240px' }}>
        <path className="be-seguir__pared" d={AFUERA} />
        <g clipPath={`url(#${id}a)`}>
          <circle className="be-seguir__ola" cx="124" cy="142" r={ola} style={{ opacity: arriba * 0.55 }} />
          {irregular
            ? Array.from({ length: 26 }, (_, i) => <circle key={i} className="be-seguir__ola" cx={100 + ((i * 0.7549) % 1) * 210} cy={122 + ((i * 0.5698) % 1) * 118} r={8 + (i % 3) * 3} style={{ opacity: 0.16 + 0.3 * Math.abs(Math.sin(enElLatido / (22 + i * 3) + i * 1.7)) }} />)
            : null}
        </g>
        <g clipPath={`url(#${id}v)`}>
          <circle className="be-seguir__ola" cx="270" cy="366" r={40 + sube * 230} style={{ opacity: abajo * 0.55 }} />
        </g>
        {[AURICULA_D, AURICULA_I].map((d) => (
          <path key={d} className="be-seguir__camara" data-va={arriba > 0.5 ? '' : undefined} d={d} />
        ))}
        {[VENTRICULO_D, VENTRICULO_I].map((d) => (
          <path key={d} className="be-seguir__camara" data-va={abajo > 0.5 ? '' : undefined} d={d} />
        ))}
        <path className="be-seguir__cable" d={`${HAZ}${RAMAS}`} />
        <path className="be-seguir__cable be-seguir__cable--va" pathLength={1} d={HAZ} style={{ strokeDasharray: 1, strokeDashoffset: 1 - baja, opacity: baja ? 1 : 0 }} />
        <path className="be-seguir__cable be-seguir__cable--va" pathLength={1} d={RAMAS} style={{ strokeDasharray: 1, strokeDashoffset: 1 - sube, opacity: abajo && sube ? abajo : 0 }} />
        <circle className="be-seguir__nodo" data-va={parte === 'p' && !irregular ? '' : undefined} cx="124" cy="142" r="6" />
        <circle className="be-seguir__nodo" data-va={parte === 'pausa' && !irregular ? '' : undefined} cx="194" cy="226" r="6" />
      </g>
    </svg>
  );
}
