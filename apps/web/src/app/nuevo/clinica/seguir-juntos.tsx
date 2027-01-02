'use client';

/**
 * Todos los análisis en la misma línea de tiempo, uno debajo del otro: cada uno con su escala y con el rango de su propio informe. Una
 * sola marca los recorre a todos y dice qué se sabía ese día: si no hubo un resultado, el último de antes, con su fecha.
 */
import { COINCIDE_NO_ES_CAUSA, diasEntre, historiaDesde, losQueCruzan, serieDe, tandasDePresion, type PermisoDeCruce, type PuntoDeLaSerie } from '@be/domain/dist/clinica';
import { useEffect, useMemo, useState } from 'react';
import { Falla } from '../piezas/falla';
import { HECHOS, HOY, PERSONA, TOMA } from './caso';
import { PRESION_EN_CASA } from './caso-seguimiento';
import { comoEstaba, cuando, escrito, LOS_VALORES, NO_SE_SABE, VALORES } from './lectura';
import { permisosDeNora, usePermisosDeNora } from './permisos-de-nora';
import { Grafico, Punto, type Caja } from './seguir-grafico';

interface UnPunto {
  readonly fecha: string;
  readonly valor: number;
  readonly dice: string;
  readonly fuera: boolean;
  readonly rango: readonly [number, number] | null;
  readonly exacto: boolean;
}
export interface Renglon {
  readonly id: string;
  readonly nombre: string;
  readonly unidad: string;
  readonly puntos: readonly UnPunto[];
}
const delAnalisis = (p: PuntoDeLaSerie, dice: string): UnPunto => ({ fecha: p.fecha, valor: p.valor, dice, fuera: p.lugar === 'por-encima' || p.lugar === 'por-debajo', rango: p.rango && p.rango.desde !== null && p.rango.hasta !== null ? [p.rango.desde, p.rango.hasta] : null, exacto: !p.comparador });

/** Los valores de la historia y, al final, la presión de casa: una por semana medida. */
export function losRenglones(permisos: readonly PermisoDeCruce[] = permisosDeNora()): readonly Renglon[] | null {
  const h = historiaDesde(HECHOS, PERSONA.nacimiento);
  if (!h.ok) return null;
  const van = LOS_VALORES.map((v): Renglon => ({ id: v, nombre: VALORES[v].nombre, unidad: VALORES[v].unidad, puntos: serieDe(h.historia, v).map((p) => delAnalisis(p, escrito(v, p))) }));
  const presion = tandasDePresion(losQueCruzan(permisos, 'presion', PRESION_EN_CASA, HOY)).flatMap((t): readonly UnPunto[] => (t.cuenta.ok ? [{ fecha: t.hasta, valor: t.cuenta.promedio.alta, dice: `${t.cuenta.promedio.alta}/${t.cuenta.promedio.baja}`, fuera: t.cuenta.llegaAlCorte, rango: null, exacto: true }] : []));
  return [...van, { id: 'presion', nombre: 'Presión en casa', unidad: 'la alta', puntos: presion }].filter((r) => r.puntos.length);
}
/** Lo que se sabía de un valor ese día: el de ese día o el último de antes. */
export const loQueSeSabia = (r: Renglon, fecha: string): UnPunto | null => r.puntos.findLast((p) => p.fecha <= fecha) ?? null;

const [IZQ, DER, CIELO] = [8, 12, 6];

export function SeguirJuntos() {
  const permisos = usePermisosDeNora();
  const renglones = useMemo(() => losRenglones(permisos), [permisos]);
  const fechas = useMemo(() => [...new Set((renglones ?? []).flatMap((r) => r.puntos.map((p) => p.fecha)))].sort(), [renglones]);
  const [cual, setCual] = useState(fechas.length - 1);
  // El renglón de los años mide lo mismo que el hueco de la lista (1.5rem), también con la letra grande.
  const [pie, setPie] = useState(24);
  useEffect(() => setPie(1.5 * parseFloat(getComputedStyle(document.documentElement).fontSize)), []);
  if (!renglones || !fechas.length) return <Falla texto="No pudimos armar los análisis." />;
  const fecha = fechas[cual]!;
  const desde = `${fechas[0]!.slice(0, 7)}-01`;
  const total = diasEntre(desde, HOY)!;
  const X = (f: string, { w }: Caja) => IZQ + (Math.max(0, diasEntre(desde, f)!) / total) * (w - IZQ - DER);
  const anios = Array.from({ length: Number(HOY.slice(0, 4)) - Number(desde.slice(0, 4)) }, (_, i) => `${Number(desde.slice(0, 4)) + 1 + i}-01-01`);
  const esEseDia = renglones.filter((r) => r.puntos.some((p) => p.fecha === fecha));
  const dice = `${cuando(fecha)}: ${esEseDia.map((r) => `${r.nombre} ${loQueSeSabia(r, fecha)!.dice}`).join(', ')}`;
  const antes = fechas[0] === fecha ? null : fechas[cual - 1]!;
  return (
    <section className="be-seguir__juntos" aria-labelledby="seguir-juntos">
      <header>
        <h2 id="seguir-juntos">{cuando(fecha)}</h2>
        <p className="be-nota">Recorré el tiempo: los valores de al lado son los que se sabían ese día.</p>
      </header>
      <div className="be-seguir__mesa">
        <ul className="be-seguir__valores" aria-live="polite">
          {renglones.map((r) => {
            const p = loQueSeSabia(r, fecha);
            return (
              <li key={r.id} data-hoy={p?.fecha === fecha ? '' : undefined} data-fuera={p?.fuera ? '' : undefined}>
                <span>{r.nombre}</span>
                <strong>
                  {p ? p.dice : 'Sin dato'} {p && r.id !== 'presion' ? <small>{r.unidad}</small> : null}
                </strong>
                <em>{!p ? 'Todavía no se había medido' : p.fecha === fecha ? (p.fuera ? (r.id === 'presion' ? 'Llega al corte' : 'Fuera del rango') : r.id === 'peso' || r.id === 'presion' ? '' : 'Dentro del rango') : `Del ${cuando(p.fecha)}`}</em>
              </li>
            );
          })}
        </ul>
        <Grafico clase="be-seguir__grafico--juntos" etiqueta="Todos los análisis en el tiempo" cuantos={fechas.length} cual={cual} alMover={setCual} xDe={(i, c) => X(fechas[i]!, c)} dice={dice}>
          {(caja) => {
            const alto = (caja.h - pie) / renglones.length;
            return (
              <>
                {anios.map((a) => (
                  <g key={a}>
                    <line className="be-seguir__raya" x1={X(a, caja)} x2={X(a, caja)} y1="0" y2={caja.h - pie + 2} />
                    <text className="be-seguir__eje" x={X(a, caja)} y={caja.h - 6} textAnchor="middle">
                      {caja.w / anios.length < 55 ? `’${a.slice(2, 4)}` : a.slice(0, 4)}
                    </text>
                  </g>
                ))}
                <line className="be-seguir__cursor" x1={X(fecha, caja)} x2={X(fecha, caja)} y1="0" y2={caja.h - pie + 2} />
                {renglones.map((r, i) => {
                  const numeros = r.puntos.flatMap((p) => [p.valor, ...(p.rango ?? [])]);
                  const medio = (Math.min(...numeros) + Math.max(...numeros)) / 2;
                  // Sin un rango al lado, un cambio chico no puede parecer un derrumbe: la escala abarca por lo menos el 40 por ciento.
                  const medida = Math.max(Math.max(...numeros) - Math.min(...numeros), r.puntos.some((p) => p.rango) ? 0 : medio * 0.4) || 1;
                  const Y = (v: number) => alto * i + alto - CIELO - 4 - ((v - (medio - medida / 2)) / medida) * (alto - CIELO * 2 - 8);
                  const ahora = loQueSeSabia(r, fecha);
                  return (
                    <g key={r.id}>
                      {i ? <line className="be-seguir__entre" x1="0" x2={caja.w} y1={alto * i} y2={alto * i} /> : null}
                      {r.puntos.map((p, j) => {
                        if (!p.rango) return null;
                        const de = j ? (X(r.puntos[j - 1]!.fecha, caja) + X(p.fecha, caja)) / 2 : IZQ;
                        const a = j < r.puntos.length - 1 ? (X(p.fecha, caja) + X(r.puntos[j + 1]!.fecha, caja)) / 2 : caja.w - DER;
                        return <rect key={p.fecha} className="be-seguir__rango" x={de} width={a - de} y={Y(p.rango[1])} height={Y(p.rango[0]) - Y(p.rango[1])} />;
                      })}
                      {r.puntos.slice(1).map((p, j) => (p.exacto && r.puntos[j]!.exacto ? <line key={p.fecha} className="be-seguir__linea" x1={X(r.puntos[j]!.fecha, caja)} y1={Y(r.puntos[j]!.valor)} x2={X(p.fecha, caja)} y2={Y(p.valor)} /> : null))}
                      {r.puntos.map((p) => (
                        <circle key={p.fecha} className="be-seguir__vez" data-fuera={p.fuera ? '' : undefined} cx={X(p.fecha, caja)} cy={Y(p.valor)} r="4" />
                      ))}
                      {ahora?.fecha === fecha ? <Punto x={X(fecha, caja)} y={Y(ahora.valor)} hueco={ahora.fuera} /> : null}
                    </g>
                  );
                })}
              </>
            );
          }}
        </Grafico>
      </div>
      <div className="be-seguir__abajo">
        <div>
          <h3>Lo que tomaba ese día</h3>
          <ul className="be-seguir__tomaba">
            {TOMA.map((t) => {
              const ese = comoEstaba(t, fecha);
              const nuevo = ese.dosis !== null && antes !== null && comoEstaba(t, antes).dosis !== ese.dosis;
              return (
                <li key={t.nombre} data-va={ese.dosis ? '' : undefined}>
                  <strong>{t.nombre}</strong> {ese.dosis ?? (ese.estaba === 'todavia-no' ? 'todavía no' : NO_SE_SABE.toLowerCase())}
                  {nuevo ? <small>Cambió desde la fecha anterior</small> : null}
                </li>
              );
            })}
          </ul>
        </div>
        <div>
          <h3>Cómo se lee</h3>
          <p>La franja es el rango que trajo cada informe. Un punto vacío quedó afuera. Cada renglón tiene su propia escala: se compara cuándo cambió cada uno, no cuánto más alto está.</p>
          <p>{COINCIDE_NO_ES_CAUSA}</p>
        </div>
      </div>
    </section>
  );
}
