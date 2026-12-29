'use client';

/** Nutrición en la portada: entre cuánto y cuánto puede quedar el día, según lo que la persona elija en cada comida. */
import { useState } from 'react';
import { Segmento } from '../../app/nuevo/piezas/segmento';
import { conVariables } from '../../app/nuevo/piezas/variables';
import { comoSuma, nn, type Nutriente } from './cuentas';
import { COMIDAS, OBJETIVO } from './muestra';

const MACROS = [
  { clave: 'proteinas', nombre: 'Proteínas', letra: 'P', kcal: 4 },
  { clave: 'carbohidratos', nombre: 'Carbohidratos', letra: 'C', kcal: 4 },
  { clave: 'grasas', nombre: 'Grasas', letra: 'G', kcal: 9 },
] as const satisfies readonly { readonly clave: Nutriente; readonly nombre: string; readonly letra: string; readonly kcal: number }[];
const COMBINACIONES = COMIDAS.reduce((n, c) => n * c.opciones.length, 1);

function Abanico({ elegidas, nutriente, nombre }: { elegidas: readonly number[]; nutriente: Nutriente; nombre: string }) {
  const { menos, mas, linea } = comoSuma(COMIDAS, elegidas, nutriente);
  const objetivo = OBJETIVO[nutriente];
  const tope = Math.max(mas.at(-1) ?? 0, objetivo) * 1.06;
  const x = (i: number) => (i / COMIDAS.length) * 1000;
  const y = (v: number) => 100 - (v / tope) * 100;
  const punto = (v: number, i: number) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`;
  const enKcal = nutriente === 'kcal';
  const [lo, hi, va] = [menos.at(-1) ?? 0, mas.at(-1) ?? 0, linea.at(-1) ?? 0];
  return (
    <div className="po-abanico" data-nutriente={nutriente}>
      {enKcal ? null : (
        <p>
          <b>{nombre}</b> {nn(va, 0)} g
        </p>
      )}
      <div className="po-abanico__campo" role="img" aria-label={`${nombre}: con lo elegido, ${nn(va, 0)}${enKcal ? ' kcal' : ' g'}; según lo que elija, entre ${nn(lo, 0)} y ${nn(hi, 0)}. Objetivo, ${nn(objetivo, 0)}.`}>
        <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
          <path className="po-abanico__zona" d={`M${mas.map(punto).join('L')}L${menos.map((v, i) => punto(v, i)).reverse().join('L')}Z`} />
          <path className="po-objetivo" d={`M0 ${y(objetivo).toFixed(1)}H1000`} />
          <path className="po-abanico__linea" d={`M${linea.map(punto).join('L')}`} />
        </svg>
        {linea.slice(1).map((v, i) => (
          <i key={COMIDAS[i]?.nombre} className="po-punto" style={{ left: `${x(i + 1) / 10}%`, top: `${y(v)}%` }} />
        ))}
        {/* El rótulo del objetivo va donde el abanico todavía no llega. */}
        <span className="po-abanico__objetivo" style={{ top: `${y(objetivo)}%` }}>
          objetivo, {nn(objetivo, 0)}
        </span>
        {enKcal ? (
          <>
            <span className="po-abanico__borde" style={{ top: `${y(hi)}%` }}>
              {nn(hi, 0)}
            </span>
            <span className="po-abanico__borde" style={{ top: `${y(lo)}%` }}>
              {nn(lo, 0)}
            </span>
          </>
        ) : null}
      </div>
    </div>
  );
}

export function ElDiaDeComidas({ children }: { children: React.ReactNode }) {
  const [elegidas, setElegidas] = useState<readonly number[]>(COMIDAS.map(() => 0));
  const [que, setQue] = useState<'kcal' | 'macros'>('kcal');
  const total = (n: Nutriente) => comoSuma(COMIDAS, elegidas, n).linea.at(-1) ?? 0;
  const kcal = comoSuma(COMIDAS, elegidas, 'kcal');
  return (
    <>
      <div className="po-cuatro__alto">
        <div>
          {children}
          <Segmento
            etiqueta="Qué se mira"
            valor={que}
            opciones={[
              { valor: 'kcal', texto: 'Calorías' },
              { valor: 'macros', texto: 'Los tres macros' },
            ]}
            alElegir={setQue}
          />
        </div>
        <div className="po-total" aria-live="polite">
          <p className="po-total__kcal">
            <b>{nn(total('kcal'), 0)}</b>
            <span>
              kcal en el día
              <br />
              objetivo, {nn(OBJETIVO.kcal)}
            </span>
          </p>
          <div className="po-total__barra" aria-hidden="true">
            {MACROS.map((m) => (
              <i key={m.clave} data-nutriente={m.clave} style={conVariables({ '--parte': total(m.clave) * m.kcal })} />
            ))}
          </div>
          <ul>
            {MACROS.map((m) => (
              <li key={m.clave} data-nutriente={m.clave}>
                <span>
                  <b>{nn(total(m.clave), 0)} g</b> {m.nombre.toLowerCase()}, de {nn(OBJETIVO[m.clave], 0)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="po-abanicos" data-que={que}>
        {que === 'kcal' ? <Abanico elegidas={elegidas} nutriente="kcal" nombre="Calorías" /> : MACROS.map((m) => <Abanico key={m.clave} elegidas={elegidas} nutriente={m.clave} nombre={m.nombre} />)}
      </div>
      <div className="po-platos">
        {COMIDAS.map((c, i) => (
          <fieldset key={c.nombre} style={conVariables({ '--opciones': c.opciones.length })}>
            <legend>{c.nombre}</legend>
            {c.opciones.map((o, j) => (
              <button key={o.nombre} type="button" aria-pressed={elegidas[i] === j} onClick={() => setElegidas(elegidas.map((v, k) => (k === i ? j : v)))}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/portada/${o.foto}`} width={360} height={250} alt="" loading="lazy" decoding="async" />
                <span className="po-platos__nombre">{o.nombre}</span>
                <b>{nn(o.kcal, 0)} kcal</b>
                <span className="po-platos__macros">
                  {MACROS.map((m) => (
                    <span key={m.clave} data-nutriente={m.clave}>
                      <span className="visualmente-oculto">{m.nombre}, </span>
                      {nn(o[m.clave], 0)} <span aria-hidden="true">{m.letra}</span>
                    </span>
                  ))}
                </span>
              </button>
            ))}
          </fieldset>
        ))}
      </div>
      <p className="po-pie-de-grafico">
        <span>
          Con estas opciones, el día da entre {nn(kcal.menos.at(-1) ?? 0, 0)} y {nn(kcal.mas.at(-1) ?? 0, 0)} kcal: {COMBINACIONES} combinaciones posibles.
        </span>
        <span>Gráfico y plan de muestra.</span>
      </p>
    </>
  );
}
