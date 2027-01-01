'use client';

/**
 * El tiempo que se mira, con una fila por área: cada revisión en su día, con el período que miró por detrás, la versión del plan que
 * regía debajo y, punteada, la próxima que está acordada.
 * - **Dos revisiones del mismo día son dos marcas:** se corren lo justo para poder tocar las dos.
 * - **Pasar por una marca enciende su renglón en la lista,** y al revés. Tocarla la abre.
 */
import type { ReactNode } from 'react';
import { useMedida } from '../../../piezas/usar-medida';
import { conVariables } from '../../../piezas/variables';
import { AREA } from '../../lectura';
import { marcaEnPalabras, type AreaConRevision, type RevisionHecha, type VersionDelPlan } from './lectura';
import { bandaDe, elDiaCorto, lugarDe, separados, type Eje } from './tiempo';
import { useIrYVenir } from './usar-ir-y-venir';

/** Lo que ocupa el nombre de un mes con su aire, y lo que ocupa una marca, en rem. */
const UN_MES = 2.6;
const UNA_MARCA = 1.375;

/** Los meses que entran, y hoy. Las líneas están todas: la que no tiene nombre también marca su mes. */
export function MesesDelEje({ eje, hoy, ancho, rem }: { eje: Eje; hoy: string; ancho: number; rem: number }) {
  const cadaCuantos = Math.max(1, Math.ceil((UN_MES * rem) / Math.max(1, (ancho * 30.4) / eje.dias)));
  const [laHoy, estaHoy] = [lugarDe(eje, hoy), hoy >= eje.desde && hoy <= eje.hasta];
  // El que cae debajo de «hoy» no se escribe: hoy manda.
  const choca = (en: number): boolean => estaHoy && Math.abs(en - laHoy) * ancho < 3.4 * rem * 100;
  return (
    <span className="be-rev-meses" aria-hidden="true">
      {eje.meses.map((m, i) => (i % cadaCuantos === 0 && !choca(m.en) ? <span key={m.dia} style={conVariables({ '--en': m.en })}>{m.texto}</span> : null))}
      {estaHoy ? <b style={conVariables({ '--en': laHoy })}>hoy {Number(hoy.slice(8))}</b> : null}
    </span>
  );
}
export function LineasDelEje({ eje, hoy }: { eje: Eje; hoy: string }) {
  return (
    <span className="be-rev-lineas" aria-hidden="true">
      {eje.meses.map((m) => (
        <i key={m.dia} style={conVariables({ '--en': m.en })} />
      ))}
      {hoy >= eje.desde && hoy <= eje.hasta ? <i className="be-rev-lineas__hoy" style={conVariables({ '--en': lugarDe(eje, hoy) })} /> : null}
    </span>
  );
}

export interface FilaDelAnio {
  readonly area: AreaConRevision;
  /** De la más vieja a la más nueva. */
  readonly revisiones: readonly RevisionHecha[];
  readonly planes: readonly VersionDelPlan[];
  readonly proxima: string | null;
}

export function ElAnio({ filas, eje, hoy, mirada, alMirar, alAbrir }: { filas: readonly FilaDelAnio[]; eje: Eje; hoy: string; mirada: string | null; alMirar: (id: string | null) => void; alAbrir: (id: string) => void }) {
  const [ref, { ancho, rem }] = useMedida<HTMLDivElement>();
  return (
    <div className="be-rev-anio">
      <div className="be-rev-anio__medida" ref={ref}>
        <LineasDelEje eje={eje} hoy={hoy} />
        <MesesDelEje eje={eje} hoy={hoy} ancho={ancho} rem={rem} />
      </div>
      {filas.map((f) => (
        <Fila key={f.area} fila={f} eje={eje} hoy={hoy} ancho={ancho} rem={rem} mirada={mirada} alMirar={alMirar} alAbrir={alAbrir} />
      ))}
    </div>
  );
}

function Fila({ fila: { area, revisiones, planes, proxima }, eje, hoy, ancho, rem, mirada, alMirar, alAbrir }: { fila: FilaDelAnio; eje: Eje; hoy: string; ancho: number; rem: number; mirada: string | null; alMirar: (id: string | null) => void; alAbrir: (id: string) => void }) {
  const { alTeclear, suyo } = useIrYVenir(revisiones.map((r) => r.id));
  const { nombre } = AREA[area];
  const enPixeles = (dia: string): number => (lugarDe(eje, dia) * ancho) / 100;
  // La próxima entra en la cuenta: también ocupa su lugar.
  const dias = [...revisiones.map((r) => r.dia), ...(proxima && proxima <= eje.hasta ? [proxima] : [])];
  // En un teléfono chico, un año de revisiones no entra con el lugar entero: se achica el de todas y ninguna se sale.
  const marca = Math.min(UNA_MARCA * rem, ancho / Math.max(1, dias.length));
  const lugares = separados(dias.map(enPixeles), marca, marca / 2, ancho - marca / 2);
  return (
    <div className="be-rev-fila" data-tono={area} role="group" aria-label={`Las revisiones de ${nombre} en el tiempo`} onKeyDown={alTeclear}>
      <span className="be-rev-fila__nombre" aria-hidden="true">
        {nombre}
      </span>
      <span className="be-rev-fila__dibujo">
        <i className="be-rev-fila__linea" aria-hidden="true" />
        <Versiones planes={planes} eje={eje} ancho={ancho} rem={rem} />
        {revisiones.map((r) => {
          const banda = bandaDe(eje, r.periodo.desde, r.periodo.hasta);
          return banda ? <i key={r.id} className="be-rev-fila__periodo" data-mirada={mirada === r.id ? '' : undefined} aria-hidden="true" style={conVariables({ '--de': banda.de, '--a': banda.a })} /> : null;
        })}
        {ancho > 0
          ? revisiones.map((r, i) => (
              <button
                key={r.id}
                type="button"
                className="be-rev-marca"
                data-como={r.aplicada ? 'aplicada' : 'sin-aplicar'}
                data-cambio={r.aplicada && (r.aplicada.planId || r.aplicada.objetivoId || r.aplicada.cerro) ? '' : undefined}
                data-mirada={mirada === r.id ? '' : undefined}
                aria-label={marcaEnPalabras(r, hoy)}
                style={conVariables({ '--x': `${(lugares[i] ?? 0).toFixed(1)}px`, '--de-ancho': `${Math.min(2.75 * rem, Math.max(marca, alrededor(lugares, i))).toFixed(1)}px` })}
                {...suyo(r.id)}
                onClick={() => alAbrir(r.id)}
                onPointerEnter={() => alMirar(r.id)}
                onPointerLeave={() => alMirar(null)}
              />
            ))
          : null}
        {ancho > 0 && lugares.length > revisiones.length ? <i className="be-rev-marca be-rev-marca--proxima" aria-hidden="true" style={conVariables({ '--x': `${(lugares.at(-1) ?? 0).toFixed(1)}px` })} /> : null}
      </span>
      {proxima ? <span className="visualmente-oculto">La próxima está acordada para el {elDiaCorto(proxima, hoy)}.</span> : null}
    </div>
  );
}
/** Cuánto lugar tiene una marca para tocarla: hasta la mitad del camino a la de al lado. */
const alrededor = (lugares: readonly number[], i: number): number => 2 * Math.min(...[i - 1, i + 1].map((j) => (lugares[j] === undefined ? Infinity : Math.abs((lugares[j] as number) - (lugares[i] as number)) / 2)));

/** Qué versión del plan regía: cada una desde que se activó hasta la que siguió. */
function Versiones({ planes, eje, ancho, rem }: { planes: readonly VersionDelPlan[]; eje: Eje; ancho: number; rem: number }): ReactNode {
  const activadas = planes.filter((p) => p.dia !== null).sort((a, b) => (a.numero ?? 0) - (b.numero ?? 0));
  return activadas.map((p, i) => {
    const banda = bandaDe(eje, p.dia as string, activadas[i + 1]?.dia ?? eje.hasta);
    if (!banda) return null;
    const entra = ((banda.a - banda.de) / 100) * ancho > 3.75 * rem;
    return (
      <small key={p.planId} className="be-rev-fila__version" aria-hidden="true" style={conVariables({ '--de': banda.de, '--a': banda.a })}>
        {entra ? `plan v${p.numero}` : null}
      </small>
    );
  });
}
