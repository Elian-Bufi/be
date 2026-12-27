'use client';

/**
 * Sus sesiones, sobre el almanaque: una columna por semana, de lunes a domingo. El día que entrenó va lleno; el que avisó que no pudo,
 * punteado; los demás quedan vacíos, sin decir nada de ellos: el plan no obliga a un día.
 * - Entran las semanas que se puedan leer y tocar: un año en la compu, un par de meses en el teléfono. Con las flechas se va para atrás.
 * - Al pasar por un día dice qué hizo; al tocarlo, se abre. Con el teclado se entra una vez y se va de sesión en sesión.
 */
import { numero } from '@be/domain';
import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Icono } from '../../../../../components/icono';
import { useMedida } from '../../../piezas/usar-medida';
import { useMirar } from '../../../piezas/usar-mirar';
import { conVariables } from '../../../piezas/variables';
import { conSuDia, cuantasSeries, cuantasSesiones, semanasEntre, semanasHasta, type SesionHecha } from './lectura';
import type { LoHecho } from './usar-lo-hecho';

/** El lado de una casilla con su aire, en rem: en el teléfono, lo que pide un dedo. */
const CASILLA = { compu: 1.25, telefono: 2.625 } as const;
const PARA_LOS_DIAS = 1.75;
const ES_ANGOSTO = 44;
const INICIALES = ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as const;
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'] as const;

/** «Día 2, 11 series», «Día 3, no pudo: un compromiso». */
export function enPocasPalabras(s: SesionHecha): string {
  if (s.noPudo) return `${s.nombre}, no pudo${s.motivo ? `: ${s.motivo.replace(/\.$/, '').toLowerCase()}` : ''}`;
  const series = s.ejercicios.reduce((n, e) => n + e.series.length, 0);
  return `${s.nombre}${series > 0 ? `, ${cuantasSeries(series)}` : ''}`;
}

export function Almanaque({ lo, alAbrir }: { lo: LoHecho; alAbrir: (dia: string) => void }) {
  const [ref, { ancho, rem }] = useMedida<HTMLDivElement>();
  const [antes, setAntes] = useState(0);
  const { mirado, tocar } = useMirar();
  const grilla = useRef<HTMLDivElement>(null);
  const { sesiones, porDia, hasta } = lo;
  const primera = sesiones.at(-1)?.fecha ?? hasta;
  const enTotal = semanasEntre(primera, hasta);
  const lado = ancho < ES_ANGOSTO * rem ? CASILLA.telefono : CASILLA.compu;
  const entran = Math.max(4, Math.floor((ancho / rem - PARA_LOS_DIAS) / lado));
  const cuantas = Math.min(entran, Math.max(enTotal, 12));
  const masAtras = Math.max(0, enTotal - cuantas);
  const corridas = Math.min(antes, masAtras);
  const semanas = useMemo(() => semanasHasta(hasta, cuantas + corridas).slice(0, cuantas), [hasta, cuantas, corridas]);
  const conSesion = useMemo(() => semanas.flatMap((s) => s.dias).filter((d) => porDia.has(d)), [semanas, porDia]);
  const enfocable = mirado && conSesion.includes(mirado) ? mirado : conSesion.at(-1);
  const hechas = sesiones.filter((s) => s.hecha).length;
  const noPudo = sesiones.filter((s) => s.noPudo).length;

  const conFlechas = (e: KeyboardEvent) => {
    const ahora = conSesion.indexOf((e.target as HTMLElement).dataset.dia ?? '');
    const a = { ArrowRight: ahora + 1, ArrowDown: ahora + 1, ArrowLeft: ahora - 1, ArrowUp: ahora - 1, Home: 0, End: conSesion.length - 1 }[e.key];
    if (ahora < 0 || a === undefined) return;
    e.preventDefault();
    grilla.current?.querySelector<HTMLElement>(`[data-dia="${conSesion[a] ?? ''}"]`)?.focus();
  };

  return (
    <section className="be-entreno-parte" aria-labelledby="sus-sesiones">
      <header>
        <h2 id="sus-sesiones">Sus sesiones</h2>
        {masAtras > 0 ? (
          <span className="be-entreno-almanaque__mover">
            <button type="button" className="be-redondo" aria-label="Semanas anteriores" disabled={corridas >= masAtras} onClick={() => setAntes(Math.min(masAtras, corridas + cuantas))}>
              <Icono nombre="izquierda" />
            </button>
            <button type="button" className="be-redondo" aria-label="Semanas siguientes" disabled={corridas === 0} onClick={() => setAntes(Math.max(0, corridas - cuantas))}>
              <Icono nombre="derecha" />
            </button>
          </span>
        ) : null}
      </header>
      <div ref={ref} className="be-entreno-almanaque" style={conVariables({ '--semanas': cuantas, '--casilla': `${lado}rem` })}>
        {ancho > 0 ? (
          <div ref={grilla} className="be-entreno-almanaque__grilla" role="group" aria-label="Sus sesiones, día por día" onKeyDown={conFlechas}>
            {INICIALES.map((d, i) => (
              <span key={i} className="be-entreno-almanaque__dia" style={conVariables({ '--fila': i + 2 })} aria-hidden="true">
                {i % 2 === 0 ? d : ''}
              </span>
            ))}
            {semanas.map((s, i) => (
              <Semana key={s.lunes} dias={s.dias} columna={i + 2} mes={empiezaUnMes(s.dias, i, semanas.length)} hoy={hasta} porDia={porDia} enfocable={enfocable} tocar={tocar} alAbrir={alAbrir} />
            ))}
          </div>
        ) : null}
      </div>
      <p className="be-entreno-almanaque__pie">
        <span>{mirado ? <LoDeEseDia dia={mirado} sesiones={porDia.get(mirado) ?? []} hoy={hasta} /> : `${cuantasSesiones(hechas)}${noPudo > 0 ? `, y ${noPudo === 1 ? 'una vez' : `${numero(noPudo)} veces`} avisó que no pudo` : ''}. Tocá un día para abrirlo.`}</span>
        <span className="be-entreno-almanaque__leyenda" aria-hidden="true">
          <i /> entrenó <i data-que="no-pudo" /> no pudo
        </span>
      </p>
    </section>
  );
}

/** El nombre del mes va en la semana que tiene su primer día; en la última no entra. */
function empiezaUnMes(dias: readonly string[], i: number, cuantas: number): string | null {
  const primero = dias.find((d) => d.endsWith('-01'));
  if (!primero || i > cuantas - 2) return null;
  return MESES[Number(primero.slice(5, 7)) - 1] ?? null;
}

function Semana({
  dias,
  columna,
  mes,
  hoy,
  porDia,
  enfocable,
  tocar,
  alAbrir,
}: {
  dias: readonly string[];
  columna: number;
  mes: string | null;
  hoy: string;
  porDia: ReadonlyMap<string, readonly SesionHecha[]>;
  enfocable: string | undefined;
  tocar: ReturnType<typeof useMirar>['tocar'];
  alAbrir: (dia: string) => void;
}) {
  return (
    <>
      {mes ? (
        <span className="be-entreno-almanaque__mes" style={conVariables({ '--columna': columna })} aria-hidden="true">
          {mes}
        </span>
      ) : null}
      {dias.map((dia, fila) => {
        if (dia > hoy) return null;
        const suyas = porDia.get(dia) ?? [];
        const lugar = conVariables({ '--columna': columna, '--fila': fila + 2 });
        if (suyas.length === 0) return <i key={dia} style={lugar} data-hoy={dia === hoy ? '' : undefined} />;
        return (
          <button
            key={dia}
            style={lugar}
            data-dia={dia}
            data-que={suyas.some((s) => s.hecha) ? 'hecha' : suyas.some((s) => s.noPudo) ? 'no-pudo' : 'no-se-sabe'}
            data-hoy={dia === hoy ? '' : undefined}
            aria-label={`${conSuDia(dia, hoy)}: ${suyas.map(enPocasPalabras).join('; ')}`}
            tabIndex={dia === enfocable ? 0 : -1}
            {...tocar(dia)}
            aria-pressed={undefined}
            aria-haspopup="dialog"
            onClick={() => alAbrir(dia)}
          >
            {suyas.length > 1 ? suyas.length : null}
          </button>
        );
      })}
    </>
  );
}

function LoDeEseDia({ dia, sesiones, hoy }: { dia: string; sesiones: readonly SesionHecha[]; hoy: string }) {
  return (
    <>
      <b>{conSuDia(dia, hoy)}.</b> {sesiones.map(enPocasPalabras).join('; ')}.
    </>
  );
}
