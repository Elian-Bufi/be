'use client';

/**
 * De qué está hecho el peso en cada toma: una columna por toma, en su lugar del tiempo, con la grasa arriba, el músculo en el medio y el
 * resto abajo. Lo mismo, en números, en una tabla.
 * - **Pasar por una columna** la lee entera en el renglón de abajo; tocarla la deja elegida, y todo lo que sigue en la página habla de
 *   esa toma. Con el teclado, las flechas van de una a otra; en el teléfono, los dos botones del renglón.
 * - **Lo que falta va rayado:** sin el músculo no se sabe cuánto es resto. Sin la grasa, la columna es solo el peso.
 */
import { numeroConPrecision } from '@be/domain';
import { useId, useState, type KeyboardEvent } from 'react';
import { Icono } from '../../../../../components/icono';
import { porcentajeEnPalabras } from '../../../../pro/advisees/seguimiento/composicion';
import { ColumnaEnPunta } from '../../../piezas/columna-en-punta';
import { Corre } from '../../../piezas/corre';
import { siNoEspera } from '../../../piezas/si-no-espera';
import { useMedida } from '../../../piezas/usar-medida';
import { useFicha } from '../usar-ficha';
import { enKilos, entreDos, kilos, lasColumnas, porQueNoEstan, type Cuanto, type Reparto } from './cuentas';
import { conFechaEscrita, cuandoFue, elEje, losMeses } from './lectura';

export type EnQueSeLee = 'kilos' | 'porcentaje';
const PARTES = [
  { clave: 'resto', nombre: 'resto' },
  { clave: 'musculo', nombre: 'músculo' },
  { clave: 'grasa', nombre: 'grasa' },
] as const;

/** Cada parte, de abajo para arriba, con lo que ocupa. */
function apiladas(r: Reparto, en: EnQueSeLee): { readonly clave: 'grasa' | 'musculo' | 'resto'; readonly de: number; readonly a: number; readonly cuanto: Cuanto; readonly sinSaber: boolean }[] {
  let de = 0;
  return PARTES.flatMap(({ clave }) => {
    const cuanto = r[clave];
    if (!cuanto) return [];
    const mide = en === 'kilos' ? cuanto.kg : cuanto.parte;
    de += mide;
    return [{ clave, de: de - mide, a: de, cuanto, sinSaber: clave === 'resto' && r.musculo === null }];
  });
}

/** «Sin músculo: no se midió el pliegue de la pantorrilla». */
export function queLeFalta(r: Reparto): string | null {
  const [que, porQue] = r.sinGrasa ? ['Sin repartir', r.sinGrasa] : ['Sin músculo', r.sinMusculo];
  return porQue ? `${que}: ${porQue.faltan.length > 0 ? porQueNoEstan(porQue.faltan, r.toma.anuladas) : minuscula(porQue.motivo ?? 'no se pudo calcular')}` : null;
}
const minuscula = (t: string): string => t.charAt(0).toLowerCase() + t.slice(1).replace(/\.$/, '');

const enPalabras = (r: Reparto): string =>
  [kilos(r.peso), ...[...PARTES].reverse().flatMap(({ clave, nombre }) => (r[clave] ? [`${clave === 'resto' && !r.musculo ? 'todo lo demás' : nombre} ${kilos(r[clave]!.kg)}, ${porcentajeEnPalabras(r[clave]!.parte)} del peso`] : [])), queLeFalta(r)].filter(Boolean).join('; ');

export function Columnas({ repartos, en, mirada, alElegir }: { repartos: readonly Reparto[]; en: EnQueSeLee; mirada: string; alElegir: (toma: string) => void }) {
  const { hoy } = useFicha();
  const rayado = useId();
  const [caja, { ancho, rem }] = useMedida<HTMLDivElement>();
  const [sobre, setSobre] = useState<string | null>(null);
  const eje = elEje(repartos.map((r) => r.toma));
  const conEscala = ancho >= 44 * rem;
  const margen = conEscala ? 3 * rem : 0;
  const { ancho: columna, en: lugares, parejas } = lasColumnas(repartos.map((r) => r.toma.dia), eje, ancho - margen, { maximo: 2.75 * rem, minimo: 1.75 * rem, aire: 0.375 * rem });
  const x = (i: number): number => margen + (lugares[i] ?? 0);
  const [techo, alto, abajo] = [1.375 * rem, 17 * rem, 15.5 * rem];
  const tope = en === 'kilos' ? Math.max(1, ...repartos.map((r) => r.peso)) : 100;
  const y = (v: number): number => abajo - (v / tope) * (abajo - techo);
  const cada = en === 'porcentaje' ? 25 : tope > 100 ? 40 : tope > 24 ? 20 : 5;
  const lineas = Array.from({ length: Math.floor(tope / cada) }, (_, i) => (i + 1) * cada).filter((v) => en === 'porcentaje' || v < tope);
  const paso = repartos.length > 1 ? Math.min(...lugares.slice(1).map((l, i) => l - lugares[i]!)) : ancho;
  const [conValores, conPeso, conUnidad] = [columna >= 1.75 * rem, paso >= 2.25 * rem, paso >= 3.25 * rem];
  const elegida = repartos.findIndex((r) => r.toma.id === mirada);
  const vista = repartos.find((r) => r.toma.id === sobre) ?? repartos[elegida]!;
  const suLugar = repartos.indexOf(vista);
  const escritas = conFechaEscrita(repartos, Math.max(2, Math.floor((ancho - margen) / (7 * rem))));
  const alTeclear = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const va = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: repartos.length - 1 }[e.key];
    if (va === undefined) return;
    e.preventDefault();
    e.currentTarget.parentElement?.querySelectorAll('button')[va]?.focus();
  };
  const pasarA = (i: number) => {
    const r = repartos[i];
    if (r) alElegir(r.toma.id);
  };
  return (
    <div>
      <div ref={caja} className="be-calculos-columnas__dibujo">
        {ancho > 0 ? (
          <svg width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`} aria-hidden="true">
            <defs>
              <pattern id={rayado} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-20)">
                <line x1="0" y1="3" x2="6" y2="3" className="be-calculos-columnas__raya" />
              </pattern>
            </defs>
            {lineas.map((v) => (
              <g key={v}>
                <line className="be-calculos-columnas__linea" x1={0} x2={ancho} y1={y(v)} y2={y(v)} />
                {conEscala ? (
                  <text className="be-calculos-columnas__eje" x={0} y={y(v) - 5}>
                    {v} {en === 'kilos' ? 'kg' : '%'}
                  </text>
                ) : null}
              </g>
            ))}
            {repartos.slice(1).map((r, i) => (
              <Uniones key={r.toma.id} de={apiladas(repartos[i]!, en)} a={apiladas(r, en)} desde={x(i) + columna / 2} hasta={x(i + 1) - columna / 2} y={y} />
            ))}
            {repartos.map((r, i) => {
              const total = en === 'kilos' ? r.peso : 100;
              const suya = r.toma.id === vista.toma.id;
              const partes = apiladas(r, en);
              return (
                <g key={r.toma.id} className="be-calculos-columna" data-elegida={i === elegida ? '' : undefined} data-vista={suya ? '' : undefined}>
                  {partes.length === 0 ? <rect className="be-calculos-columna__sola" x={x(i) - columna / 2} y={y(total)} width={columna} height={y(0) - y(total)} /> : null}
                  {partes.map((p) => (
                    <g key={p.clave} data-parte={p.clave}>
                      {p.sinSaber ? (
                        <>
                          <rect x={x(i) - columna / 2} y={y(p.a)} width={columna} height={Math.max(0, y(p.de) - y(p.a) - 1)} style={{ fill: `url(#${rayado})` }} />
                          <line className="be-calculos-columna__borde" x1={x(i) - columna / 2} x2={x(i) + columna / 2} y1={y(p.a) + 1} y2={y(p.a) + 1} />
                        </>
                      ) : (
                        <ColumnaEnPunta className="be-calculos-columna__parte" x={x(i) - columna / 2} y={y(p.a)} ancho={columna} alto={y(p.de) - y(p.a) - 1} />
                      )}
                      {conValores && !p.sinSaber && y(p.de) - y(p.a) > 1.125 * rem ? (
                        <text className="be-calculos-columna__valor" x={x(i)} y={(y(p.a) + y(p.de)) / 2 + 4} textAnchor="middle">
                          {numeroConPrecision(en === 'kilos' ? p.cuanto.kg : p.cuanto.parte, 1)}
                        </text>
                      ) : null}
                    </g>
                  ))}
                  {conPeso || suya ? (
                    <text className="be-calculos-columna__peso" x={x(i)} y={y(total) - 7} textAnchor={repartos.length > 1 && !conPeso ? (i === 0 ? 'start' : i === repartos.length - 1 ? 'end' : 'middle') : 'middle'}>
                      {numeroConPrecision(r.peso, 1)}
                      {conUnidad ? ' kg' : ''}
                    </text>
                  ) : null}
                </g>
              );
            })}
            <line className="be-calculos-columnas__piso" x1={0} x2={ancho} y1={y(0)} y2={y(0)} />
            {parejas
              ? escritas.map((r) => {
                  // La primera y la última, contra el borde de su columna: centradas se saldrían del dibujo.
                  const i = repartos.indexOf(r);
                  const borde = repartos.length === 1 ? 0 : i === 0 ? -1 : i === repartos.length - 1 ? 1 : 0;
                  return (
                    <text key={r.toma.id} className="be-calculos-columnas__eje" x={x(i) + (borde * columna) / 2} y={alto - 4} textAnchor={borde < 0 ? 'start' : borde > 0 ? 'end' : 'middle'}>
                      {cuandoFue(r.toma, hoy)}
                    </text>
                  );
                })
              : losMeses(eje, Math.floor((ancho - margen) / (3.25 * rem))).map((m) => {
                  // El mes empieza en su marca, y el nombre va a la derecha: centrado, parecía empezar antes. El que no entra no se escribe.
                  const en = margen + columna / 2 + m.en * (ancho - margen - columna);
                  return en + 2.25 * rem > ancho ? null : (
                    <g key={m.dia}>
                      <line className="be-calculos-columnas__piso" x1={en} x2={en} y1={y(0)} y2={alto - 4} />
                      <text className="be-calculos-columnas__eje" x={en + 5} y={alto - 4}>
                        {m.texto}
                      </text>
                    </g>
                  );
                })}
          </svg>
        ) : null}
        <div role="group" aria-label="Las tomas: con las flechas se pasa de una a otra" onPointerLeave={() => setSobre(null)}>
          {repartos.map((r, i) => (
            <button
              key={r.toma.id}
              type="button"
              aria-pressed={i === elegida}
              tabIndex={i === elegida ? 0 : -1}
              style={{ left: x(i) - Math.min(paso, columna + 0.75 * rem) / 2, width: Math.min(paso, columna + 0.75 * rem) }}
              onPointerEnter={(e) => (e.pointerType === 'mouse' ? setSobre(r.toma.id) : undefined)}
              onFocus={() => setSobre(r.toma.id)}
              onBlur={() => setSobre(null)}
              onKeyDown={(e) => alTeclear(e, i)}
              onClick={() => alElegir(r.toma.id)}
            >
              <span className="visualmente-oculto">
                Toma del {cuandoFue(r.toma, hoy)}: {enPalabras(r)}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="be-calculos-columnas__dice">
        {repartos.length > 1 ? (
          <button type="button" className="be-redondo" aria-label="La toma anterior" {...siNoEspera(elegida <= 0, () => pasarA(elegida - 1))}>
            <Icono nombre="izquierda" />
          </button>
        ) : null}
        <p>
          <strong>{cuandoFue(vista.toma, hoy)}</strong>
          <span>{kilos(vista.peso)}</span>
          {[...PARTES].reverse().map(({ clave, nombre }) =>
            vista[clave] ? (
              <span key={clave} data-parte={clave}>
                {clave === 'resto' && !vista.musculo ? 'todo lo demás' : nombre} {kilos(vista[clave]!.kg)} <small>{porcentajeEnPalabras(vista[clave]!.parte)}</small>
              </span>
            ) : null,
          )}
          {queLeFalta(vista) ? <small>{queLeFalta(vista)}</small> : suLugar > 0 ? <DesdeLaAnterior antes={repartos[suLugar - 1]!} ahora={vista} /> : null}
        </p>
        {repartos.length > 1 ? (
          <button type="button" className="be-redondo" aria-label="La toma que sigue" {...siNoEspera(elegida >= repartos.length - 1, () => pasarA(elegida + 1))}>
            <Icono nombre="derecha" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** Cuánto cambió el peso desde la toma de al lado. */
function DesdeLaAnterior({ antes, ahora }: { antes: Reparto; ahora: Reparto }) {
  const { hoy } = useFicha();
  const dos = entreDos(antes, ahora);
  if (!dos) return null;
  return (
    <small>
      {dos.peso === null ? `con otro protocolo que el ${cuandoFue(antes.toma, hoy)}` : Math.abs(dos.peso) < 0.05 ? `el mismo peso que el ${cuandoFue(antes.toma, hoy)}` : `${enKilos(dos.peso)} desde el ${cuandoFue(antes.toma, hoy)}`}
    </small>
  );
}

/** La sombra que une una parte con la misma de la toma que sigue: hace ver para dónde va. */
function Uniones({ de, a, desde, hasta, y }: { de: ReturnType<typeof apiladas>; a: ReturnType<typeof apiladas>; desde: number; hasta: number; y: (v: number) => number }) {
  return de.map((p) => {
    const suya = a.find((o) => o.clave === p.clave);
    if (!suya || p.sinSaber || suya.sinSaber || hasta <= desde) return null;
    return <path key={p.clave} data-parte={p.clave} className="be-calculos-columnas__union" d={`M${desde} ${y(p.a)}L${hasta} ${y(suya.a)}L${hasta} ${y(suya.de)}L${desde} ${y(p.de)}Z`} />;
  });
}

// ─── En números ───────────────────────────────────────────────────────────────────────────────

/** Toma por toma, de la más nueva a la más vieja: los kilos, qué parte del peso son y cuánto cambió cada una desde la toma de al lado. */
export function ColumnasEnNumeros({ repartos, mirada, alElegir }: { repartos: readonly Reparto[]; mirada: string; alElegir: (toma: string) => void }) {
  const { hoy } = useFicha();
  return (
    // Su propia caja: en pantalla angosta, según su ancho la tabla se achica o cada toma pasa a ser una ficha (calculos.css).
    <div className="be-calculos-corre">
      <Corre nombre="La tabla de la composición de cada toma" pista="Hay más columnas: corré la tabla de costado.">
        <table className="be-calculos-tabla">
          <caption className="visualmente-oculto">De qué está hecho el peso en cada toma, y cuánto cambió cada parte desde la toma anterior.</caption>
          <thead>
            <tr>
              <th scope="col">Toma</th>
              <th scope="col">Peso</th>
              <th scope="col">Grasa</th>
              <th scope="col">Músculo</th>
              <th scope="col">Resto</th>
            </tr>
          </thead>
          <tbody>
            {[...repartos.entries()].reverse().map(([i, r]) => {
              const antes = i > 0 ? repartos[i - 1]! : null;
              const resta = (a: number | undefined, b: number | undefined): number | null => (antes && antes.toma.protocolo === r.toma.protocolo && a !== undefined && b !== undefined ? Math.round((b - a) * 10) / 10 : null);
              return (
                <tr key={r.toma.id} data-elegida={r.toma.id === mirada ? '' : undefined}>
                  <th scope="row">
                    <button type="button" className="be-antropo-fecha" aria-pressed={r.toma.id === mirada} onClick={() => alElegir(r.toma.id)}>
                      {cuandoFue(r.toma, hoy)}
                    </button>
                  </th>
                  <td>
                    <EnLaFicha nombre="Peso" />
                    {kilos(r.peso)}
                    <Cambio cuanto={resta(antes?.peso, r.peso)} />
                  </td>
                  {(['grasa', 'musculo', 'resto'] as const).map((clave) => {
                    const suya = clave === 'resto' && !r.musculo ? null : r[clave];
                    return suya ? (
                      <td key={clave}>
                        <EnLaFicha nombre={NOMBRE_DE_LA_PARTE[clave]} />
                        {kilos(suya.kg)} <small className="be-calculos-tabla__parte">{porcentajeEnPalabras(suya.parte)}</small>
                        <Cambio cuanto={clave === 'resto' && !antes?.musculo ? null : resta(antes?.[clave]?.kg, suya.kg)} />
                      </td>
                    ) : (
                      <td key={clave} data-falta="">
                        <EnLaFicha nombre={NOMBRE_DE_LA_PARTE[clave]} />
                        <small>sin dato</small>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </Corre>
    </div>
  );
}
const NOMBRE_DE_LA_PARTE = { grasa: 'Grasa', musculo: 'Músculo', resto: 'Resto' } as const;
/** El nombre de la columna dentro de la celda: se ve solo cuando, en angosto, cada toma es una ficha y el encabezado ya no está arriba. */
const EnLaFicha = ({ nombre }: { nombre: string }) => (
  <small className="be-calculos-tabla__de" aria-hidden="true">
    {nombre}
  </small>
);
const Cambio = ({ cuanto }: { cuanto: number | null }) => (cuanto === null ? null : <small className="be-calculos-tabla__cambio">{enKilos(cuanto)}</small>);
