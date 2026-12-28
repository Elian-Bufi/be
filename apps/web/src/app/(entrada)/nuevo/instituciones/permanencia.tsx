'use client';

/** Cuánto se quedan: cada línea es una persona, desde que empezó hasta hoy o hasta que dejó. */
import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Segmento } from '../../../nuevo/piezas/segmento';
import { useMedida } from '../../../nuevo/piezas/usar-medida';
import { cuantosLlegan, pudoLlegar, siguio } from './cuentas';
import { HISTORIA, MESES, ULTIMO_MES } from './muestra';

const HASTA = [
  { valor: '1', texto: '2.º mes', dicho: 'Segundo mes' },
  { valor: '2', texto: '3.º', dicho: 'Tercer mes' },
  { valor: '3', texto: '4.º', dicho: 'Cuarto mes' },
  { valor: '4', texto: '5.º', dicho: 'Quinto mes' },
] as const;
type Hasta = (typeof HASTA)[number]['valor'];
const ORDINAL: Record<Hasta, string> = { 1: 'segundo', 2: 'tercer', 3: 'cuarto', 4: 'quinto' };
const EN_ORDEN = [...HISTORIA].sort((a, b) => a.desde - b.desde || (b.hasta ?? 9) - (a.hasta ?? 9));
const TECHO = 26;

export function Permanencia() {
  const [hasta, setHasta] = useState<Hasta>('2');
  const [mirada, setMirada] = useState<number | null>(null);
  const [caja, { ancho, rem }] = useMedida<HTMLDivElement>();
  const k = Number(hasta);
  const { llegaron, de, todavia, dejaron, enElPrimero } = cuantosLlegan(HISTORIA, k, ULTIMO_MES);

  const w = (ancho * 16) / rem;
  const paso = w < 560 ? 6.4 : 7.6;
  const h = TECHO + EN_ORDEN.length * paso + 6;
  const mes = (w - 8) / MESES.length;
  const x = (m: number) => 4 + m * mes;
  const mirar = (ev: PointerEvent<SVGSVGElement>) => {
    const r = ev.currentTarget.getBoundingClientRect();
    const i = Math.floor((((ev.clientY - r.top) / r.height) * h - TECHO) / paso);
    setMirada(i >= 0 && i < EN_ORDEN.length ? i : null);
  };
  const conTeclas = (ev: KeyboardEvent) => {
    const paraDonde = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[ev.key];
    if (paraDonde === undefined) return;
    ev.preventDefault();
    setMirada((antes) => (antes === null ? 0 : Math.max(0, Math.min(EN_ORDEN.length - 1, antes + paraDonde))));
  };
  const una = mirada === null ? null : EN_ORDEN[mirada];
  const quienEs = una ? `${una.nombre}, desde ${MESES[una.desde]}${una.hasta === null ? '' : `; dejó en ${MESES[una.hasta]}`}` : 'Ninguna elegida';

  return (
    <section className="be-inst__banda" data-tema="azul-noche" aria-labelledby="permanencia-titulo">
      <div className="be-inst__dos">
        <div className="be-inst__texto">
          <h2 id="permanencia-titulo">De las personas que empezaron, <em>¿cuántas siguen?</em></h2>
          <p className="be-inst__bajada">Cada línea es una persona: desde el mes en que empezó hasta hoy, o hasta que dejó. Va a salir de las cuotas, sin abrir nada de su salud.</p>
          <Segmento etiqueta="Hasta qué mes" valor={hasta} opciones={HASTA} alElegir={setHasta} />
          <p className="be-inst__cuantos" aria-live="polite">
            <b>{llegaron} de {de}</b>
            <span>llegaron al {ORDINAL[hasta]} mes</span>
          </p>
          <p className="be-inst__dice">
            Dejaron {dejaron} personas, y <b>{enElPrimero} fueron en su primer mes</b>. Es el mes para estar cerca.
          </p>
        </div>
        <div>
          <div
            ref={caja}
            className="be-inst-vidas"
            role="slider"
            tabIndex={0}
            aria-label="Quién es cada línea"
            aria-orientation="vertical"
            aria-valuemin={1}
            aria-valuemax={EN_ORDEN.length}
            aria-valuenow={(mirada ?? 0) + 1}
            aria-valuetext={quienEs}
            onKeyDown={conTeclas}
          >
            {w > 40 ? (
              <svg viewBox={`0 0 ${w.toFixed(1)} ${h.toFixed(1)}`} aria-hidden="true" onPointerMove={mirar} onPointerDown={mirar} onPointerLeave={(ev) => (ev.pointerType === 'mouse' ? setMirada(null) : undefined)}>
                {MESES.map((m, i) => (
                  <g key={m}>
                    <text x={x(i) + 3} y="13">{m === 'septiembre' ? 'sept' : m.slice(0, 3)}</text>
                    <path className="be-inst-vidas__mes" d={`M${x(i).toFixed(1)} 20V${h.toFixed(1)}`} />
                  </g>
                ))}
                {EN_ORDEN.map((t, i) => {
                  const y = (TECHO + (i + 0.5) * paso).toFixed(1);
                  const fin = x(t.hasta ?? ULTIMO_MES) + mes * (t.hasta === null ? 0.76 : 0.94);
                  const estado = !pudoLlegar(t, k, ULTIMO_MES) ? 'todavia' : siguio(t, ULTIMO_MES) >= k ? undefined : 'dejo';
                  return (
                    <g key={t.nombre} data-tono={t.area === 'N' ? 'nutricion' : 'entrenamiento'} data-estado={estado} data-mirada={i === mirada || undefined}>
                      <path d={`M${(x(t.desde) + 3).toFixed(1)} ${y}H${fin.toFixed(1)}`} />
                      {t.hasta === null ? null : <circle cx={fin.toFixed(1)} cy={y} r={w < 560 ? 2.2 : 2.7} />}
                    </g>
                  );
                })}
              </svg>
            ) : null}
          </div>
          <p className="be-inst__nota be-inst-vidas__dice">
            {una ? (
              <>
                <b>{una.nombre}</b>, desde {MESES[una.desde]}
                {una.hasta === null ? '' : `; dejó en ${MESES[una.hasta]}`}
              </>
            ) : (
              'Tocá una línea para ver quién es.'
            )}
          </p>
          <p className="be-inst__nota be-inst-vidas__clave">
            <span data-tono="entrenamiento"><i />Empezó por Entrenamiento</span>
            <span data-tono="nutricion"><i />por Nutrición</span>
            {todavia ? <span>Apagadas, las {todavia} que empezaron hace menos tiempo</span> : null}
          </p>
        </div>
        <div className="be-inst__ademas be-inst__entera">
          <b>También va a estar</b>
          <p>A quién le mandaste el enlace y en qué paso quedó: si creó su cuenta, si eligió con quién y si ya tiene su primer plan.</p>
          <p>La semana del salón, hora por hora: cuánta gente suele empezar y quién de tu equipo está.</p>
          <p>Los días que cierres, con aviso a tu equipo y a cada persona en su teléfono.</p>
        </div>
      </div>
    </section>
  );
}
