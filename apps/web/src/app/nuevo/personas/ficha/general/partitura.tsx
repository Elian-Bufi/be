'use client';

/**
 * Las bandas, una debajo de la otra y sobre las mismas fechas, con las fechas arriba. El ancho del dibujo y el tiempo son los mismos
 * para todas: lo que pasó el mismo día queda en la misma vertical.
 */
import { useMemo } from 'react';
import { fechaCorta } from '../../../../../lib/fecha-en-palabras';
import { rangoCivil } from '../../../../../lib/formato';
import { useMedida } from '../../../piezas/usar-medida';
import { conVariables } from '../../../piezas/variables';
import { AREAS, type Area } from '../../lectura';
import { useFicha } from '../usar-ficha';
import type { Cursor } from './banda';
import { bordeDe, ejeDe, enX, marcasDelTiempo } from './escala';
import { marcasDe, type Marca } from './hechos';
import { BandaDeAntropometria, BandaDeEntrenamiento, BandaDeNutricion } from './las-bandas';
import type { Lienzo } from './marco-del-dibujo';
import type { Muestra, Rango } from './mirada';
import type { LosDatos } from './usar-datos';

/** El alto de cada dibujo, en rem: en una ventana baja entran las tres sin correr la página. */
const ALTO: Readonly<Record<Area, readonly [baja: number, alta: number]>> = { nutricion: [8, 11], entrenamiento: [10.125, 11], antropometria: [10.75, 12] };
const VENTANA_BAJA = 50;
/** Con una o dos, el lugar es de ellas: quedan a la altura de lo que tienen al lado. */
/** Una sola llega hasta donde llega lo de al lado: el cuerpo es más alto que el reparto de las calorías. */
const CON_UNA: Readonly<Record<Area, number>> = { nutricion: 15, entrenamiento: 20, antropometria: 20 };
const CON_DOS = 12.25;
/** Los tres macros al costado ocupan más que un número solo. */
const CON_MACROS = 10.25;
const altoDeCadaUna = (area: Area, cuantas: number, baja: boolean, conMacros: boolean): number => (cuantas === 1 ? CON_UNA[area] : cuantas === 2 ? CON_DOS : Math.max(ALTO[area][baja ? 0 : 1], conMacros && area === 'nutricion' ? CON_MACROS : 0));
/** La letra del dibujo, en rem. */
const LETRA = 0.75;
/** Con menos lugar que esto (rem) lo que viene después de hoy no se dibuja: se dice arriba de cada banda. */
const PARA_LO_QUE_VIENE = 29;

export function Partitura({ rango, bandas, datos, cursor, proximas, alElegir, verDesde }: { rango: Rango; bandas: readonly Muestra[]; datos: LosDatos; cursor: Cursor; /** Para cuándo quedó acordada la próxima revisión de cada área. */ proximas: Readonly<Partial<Record<Area, string>>>; alElegir: (lugar: number, m: Muestra) => void; verDesde: (dia: string) => void }) {
  const { hoy } = useFicha();
  const [ref, { ancho, rem, ventana }] = useMedida<HTMLDivElement>();
  const eje = useMemo(() => ejeDe(rango, hoy, Math.max(ancho, 1), ancho >= PARA_LO_QUE_VIENE * rem), [rango, hoy, ancho, rem]);
  const conMacros = bandas.some((b) => b.area === 'nutricion' && b.que !== 'kcal');
  const lienzos = useMemo((): Readonly<Record<Area, Lienzo>> => {
    const letra = LETRA * rem;
    const marcas = marcasDelTiempo(eje, hoy, letra);
    const de = (a: Area): Lienzo => ({ eje, hoy, letra, marcas, alto: Math.round(altoDeCadaUna(a, bandas.length, ventana < VENTANA_BAJA * rem, conMacros) * rem) });
    return { nutricion: de('nutricion'), entrenamiento: de('entrenamiento'), antropometria: de('antropometria') };
  }, [eje, hoy, rem, ventana, bandas.length, conMacros]);
  const { revisiones, planes } = datos;
  const rieles = useMemo(() => Object.fromEntries(AREAS.map((a) => [a, marcasDe(a, rango, hoy, revisiones, planes[a] ?? [], proximas[a] ?? null)])) as unknown as Readonly<Record<Area, readonly Marca[]>>, [rango, hoy, revisiones, planes, proximas]);
  const conHoy = hoy >= eje.desde && hoy <= eje.fin;
  /** El día del cursor va encima: la fecha que quedaría asomando por detrás no se escribe. */
  const tapa = (dia: string): boolean => cursor.dia !== null && enX(eje, dia) > enX(eje, cursor.dia) - 6 * rem && enX(eje, dia) < enX(eje, cursor.dia) + 3.5 * rem;
  return (
    <div className="be-general__partitura">
      <div className="be-general__eje">
        <p>{rangoCivil(rango.desde, rango.hasta)}</p>
        <div ref={ref} aria-hidden="true">
          {ancho > 0 ? (
            <>
              {lienzos.nutricion.marcas.filter((m) => !tapa(m.dia)).map((m) => (
                <span key={m.dia} style={conVariables({ '--x': `${bordeDe(eje, m.dia)}px` })}>
                  {m.texto}
                </span>
              ))}
              {conHoy ? (
                <b data-al-borde={eje.ancho - enX(eje, hoy) < LETRA * rem * 2 ? '' : undefined} style={conVariables({ '--x': `${enX(eje, hoy)}px` })}>
                  hoy
                </b>
              ) : null}
              {cursor.dia ? (
                <em data-al-borde={enX(eje, cursor.dia) > eje.ancho - 3 * rem ? 'derecha' : enX(eje, cursor.dia) < 3 * rem ? 'izquierda' : undefined} style={conVariables({ '--x': `${enX(eje, cursor.dia)}px` })}>
                  {fechaCorta(cursor.dia, hoy)}
                </em>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
      {ancho > 0
        ? bandas.map((m, i) => {
            const comun = { rango, lienzo: lienzos[m.area], marcas: rieles[m.area], datos, cursor, verDesde, alElegir: (otra: Muestra) => alElegir(i, otra) };
            // Con dos iguales, su lugar las distingue.
            const clave = `${m.area}-${bandas.slice(0, i).filter((b) => b.area === m.area).length}`;
            if (m.area === 'nutricion') return <BandaDeNutricion key={clave} muestra={m} {...comun} />;
            return m.area === 'entrenamiento' ? <BandaDeEntrenamiento key={clave} muestra={m} {...comun} /> : <BandaDeAntropometria key={clave} muestra={m} {...comun} />;
          })
        : null}
    </div>
  );
}
