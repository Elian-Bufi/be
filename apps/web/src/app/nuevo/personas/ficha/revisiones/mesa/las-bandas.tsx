'use client';

/**
 * Lo que se mira al preparar una revisión: una banda por medida, todas con el mismo tiempo, y en cada una el tramo que se marca.
 * - **Arrastrar sobre un tramo es contar algo que se vio ahí:** se suma con ese gráfico y ese tramo ya puestos. Un clic no suma nada:
 *   dice qué hay ese día y ofrece contarlo. Un clic de más no puede dejar algo escrito.
 * - **Con las flechas es lo mismo:** recorren los días con datos, con Mayúsculas toman varios y Enter lo cuenta.
 * - **Lo que se marca en una se ve en todas mientras se arrastra:** qué pasaba en lo demás, en esos días.
 */
import { useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { textoDelPorQue } from '../../../../datos/usar-estante';
import { conVariables } from '../../../../piezas/variables';
import { useMedida } from '../../../../piezas/usar-medida';
import { AREA } from '../../../lectura';
import { LineasDelEje } from '../carril';
import { Dibujo } from '../dibujo';
import { marcaEnPalabras } from '../lectura';
import { altoDe, type EjercicioQueSeMira } from '../series';
import { bandaDe, elDiaCorto, lugarDe, type Eje, type Tramo } from '../tiempo';
import type { LoLeido } from '../usar-lo-leido';
import { bandasDelGrafico, NOMBRE_DE_LA_BANDA, TONO_DE_LA_BANDA, ladoDeLosRotulos, type Banda, versionesPorDia } from './bandas';
import { conLaTecla, diaEn, dibujoDe, elDiaTocado, enNumeros, entreDos, loQueHayEn, losDiasConAlgo, valoresEscritos } from './dibujos';
import type { Marcado } from './reglas';
import { useLaBanda } from './usar-la-banda';

/** Lo que se está señalando. `pasando`, con el mouse encima; `elegido`, ofrece contarlo. */
export interface Senalado {
  readonly banda: Banda;
  readonly dias: Tramo;
  readonly como: 'pasando' | 'arrastrando' | 'elegido';
  readonly dice: string;
}
/** Desde cuántos píxeles un clic ya es arrastrar. */
const YA_ARRASTRA = 5;
/** Lo que ocupa una fecha con su aire, en rem. */
const UNA_FECHA = 4.25;

interface DeLasBandas {
  readonly leido: LoLeido;
  readonly bandas: readonly Banda[];
  readonly ejercicio: EjercicioQueSeMira | null;
  readonly eje: Eje;
  /** Lo que se revisa. */
  readonly periodo: Tramo;
  readonly marcado: readonly Marcado[];
  /** Lo que se está escribiendo, a la derecha. */
  readonly activo: string | null;
  readonly senalado: Senalado | null;
  readonly alSenalar: (s: Senalado | null) => void;
  readonly alMarcar: (banda: Banda, dias: Tramo) => void;
  readonly alActivar: (visto: string) => void;
}

export function LasBandas(props: DeLasBandas) {
  return (
    <div>
      <LasFechas {...props} />
      {props.bandas.map((b) => (
        <UnaBanda key={b} banda={b} {...props} />
      ))}
    </div>
  );
}

/** Las fechas, lo que se revisa y, abajo, cada revisión hecha y cada versión del plan en su día. */
function LasFechas({ leido: { todas, rigio, areas, hoy }, eje, periodo }: DeLasBandas) {
  const [ref, { ancho, rem }] = useMedida<HTMLDivElement>();
  const cadaCuantas = Math.max(1, Math.ceil((UNA_FECHA * rem) / Math.max(1, ancho / Math.max(1, eje.meses.length))));
  const [laHoy, nuevo] = [lugarDe(eje, hoy), bandaDe(eje, periodo.desde, periodo.hasta)];
  const hechas = todas.filter((r) => r.dia >= eje.desde && r.dia <= eje.hasta);
  const versiones = areas.flatMap((area) => (rigio[area]?.planes ?? []).flatMap((p) => (p.dia !== null && p.dia >= eje.desde && p.dia <= eje.hasta ? [{ area, dia: p.dia, numero: p.numero, id: p.planId }] : [])));
  const rotulos = versionesPorDia(versiones).map((v) => ({ ...v, en: lugarDe(eje, v.dia) }));
  const lados = ladoDeLosRotulos(rotulos, hechas.map((r) => lugarDe(eje, r.dia)), { ancho, rem });
  return (
    <div className="be-revisar-banda be-revisar-banda--fechas">
      <span className="be-revisar-banda__nombre" aria-hidden="true">
        <span className="be-nota">Lo que se revisa va iluminado</span>
      </span>
      <div ref={ref} className="be-revisar-banda__dibujo">
        {nuevo ? <i className="be-revisar-banda__nuevo" aria-hidden="true" style={conVariables({ '--de': nuevo.de, '--a': nuevo.a })} /> : null}
        <span className="be-rev-meses" aria-hidden="true">
          {/* Se cuentan desde hoy para atrás: la más cercana a hoy siempre tiene su fecha. */}
          {eje.meses.map((m, i) => ((eje.meses.length - 1 - i) % cadaCuantas === 0 && (laHoy - m.en) * ancho > 3.6 * rem * 100 ? <span key={m.dia} style={conVariables({ '--en': m.en })}>{m.texto}</span> : null))}
          <b style={conVariables({ '--en': laHoy })}>hoy {Number(hoy.slice(8))}</b>
        </span>
        {rotulos.map((v, n) => (
          <small key={v.dia} className="be-revisar-banda__version" data-tono={v.area ?? undefined} data-hacia={lados[n] === 'adentro' ? 'adentro' : undefined} aria-hidden="true" style={conVariables({ '--en': v.en })}>
            {lados[n] === null ? null : v.texto}
          </small>
        ))}
        {hechas.map((r) => (
          <i key={r.id} className="be-revisar-banda__hecha" data-tono={r.area} aria-hidden="true" style={conVariables({ '--en': lugarDe(eje, r.dia) })} />
        ))}
        {hechas.length + versiones.length > 0 ? (
          <ul className="visualmente-oculto">
            {hechas.map((r) => (
              <li key={r.id}>Revisión de {marcaEnPalabras(r, hoy)}</li>
            ))}
            {versiones.map((v) => (
              <li key={v.id}>
                Plan de {AREA[v.area].nombre}{v.numero === null ? '' : `, versión ${v.numero}`}, desde el {elDiaCorto(v.dia, hoy)}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}

function UnaBanda({ banda, leido, ejercicio, eje, periodo, marcado, activo, senalado, alSenalar, alMarcar, alActivar }: DeLasBandas & { banda: Banda }) {
  const { hoy } = leido;
  const lectura = useLaBanda(leido, banda, ejercicio);
  const empezo = useRef<{ readonly x: number; readonly dia: string } | null>(null);
  /** Desde dónde se extiende con Mayúsculas. */
  const ancla = useRef<string | null>(null);
  const cabeza = (numeros: ReactNode) => (
    <div className="be-revisar-banda__nombre">
      <strong>{NOMBRE_DE_LA_BANDA[banda]}</strong>
      {numeros}
    </div>
  );
  if (lectura.tipo !== 'lista') {
    return (
      <div className="be-revisar-banda" data-tono={TONO_DE_LA_BANDA[banda]}>
        {cabeza(lectura.tipo === 'falla' ? <span className="be-nota">{textoDelPorQue(lectura.motivo, 'esos datos')}</span> : lectura.tipo === 'no-se-ve' ? <span className="be-nota">Es de un área que no ves.</span> : null)}
        <div className="be-revisar-banda__dibujo">
          {lectura.tipo === 'falla' ? (
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto be-revisar-banda__reintentar" onClick={lectura.reintentar}>
              Reintentar<span className="visualmente-oculto"> {NOMBRE_DE_LA_BANDA[banda]}</span>
            </button>
          ) : lectura.tipo === 'espera' ? (
            <span className="be-espera be-revisar-banda__espera" aria-hidden="true" />
          ) : null}
        </div>
      </div>
    );
  }
  const { datos } = lectura;
  const numeros = enNumeros(datos, periodo, hoy);
  const dibujo = dibujoDe(datos, eje, hoy);
  const suyos = marcado.filter((m) => m.graficos.some((g) => esDeEsta(g, banda, ejercicio?.clave ?? null)));
  const [nuevo, elegidos] = [bandaDe(eje, periodo.desde, periodo.hasta), senalado ? bandaDe(eje, senalado.dias.desde, senalado.dias.hasta) : null];
  const senalar = (dias: Tramo, como: Senalado['como']) => alSenalar({ banda, dias, como, dice: loQueHayEn(datos, dias, hoy) });

  const donde = (e: PointerEvent<HTMLElement>): number => {
    const caja = e.currentTarget.getBoundingClientRect();
    return (e.clientX - caja.left) / caja.width;
  };
  const alBajar = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
    empezo.current = { x: e.clientX, dia: diaEn(eje, donde(e), hoy) };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const alMover = (e: PointerEvent<HTMLElement>) => {
    const { current: desde } = empezo;
    if (desde && (senalado?.como === 'arrastrando' || Math.abs(e.clientX - desde.x) > YA_ARRASTRA)) return senalar(entreDos(desde.dia, diaEn(eje, donde(e), hoy)), 'arrastrando');
    // Lo que quedó elegido no se pierde por pasar el mouse por encima.
    if (senalado?.como === 'elegido' || e.pointerType === 'touch') return;
    const dia = elDiaTocado(datos, eje, donde(e), hoy);
    if (senalado?.banda !== banda || senalado.dias.desde !== dia || senalado.dias.hasta !== dia) senalar({ desde: dia, hasta: dia }, 'pasando');
  };
  const alSoltar = (e: PointerEvent<HTMLElement>) => {
    const { current: desde } = empezo;
    if (!desde) return;
    empezo.current = null;
    // Vale donde se soltó: en un arrastre rápido, lo último dibujado quedó unos días antes.
    if (senalado?.como === 'arrastrando' || Math.abs(e.clientX - desde.x) > YA_ARRASTRA) {
      alSenalar(null);
      return alMarcar(banda, entreDos(desde.dia, diaEn(eje, donde(e), hoy)));
    }
    const dia = elDiaTocado(datos, eje, donde(e), hoy);
    ancla.current = dia;
    senalar({ desde: dia, hasta: dia }, 'elegido');
  };
  const alTeclear = (e: KeyboardEvent<HTMLElement>) => {
    if (e.target !== e.currentTarget) return;
    const esMio = senalado?.banda === banda && senalado.como === 'elegido';
    if (e.key === 'Escape' && esMio) {
      e.preventDefault();
      e.stopPropagation();
      return alSenalar(null);
    }
    if (e.key === 'Enter' && esMio) {
      e.preventDefault();
      alSenalar(null);
      return alMarcar(banda, senalado.dias);
    }
    const ahora = !esMio ? null : ancla.current === senalado.dias.desde ? senalado.dias.hasta : senalado.dias.desde;
    const dia = conLaTecla(losDiasConAlgo(datos, eje, hoy), ahora, e.key);
    if (dia === null) return;
    e.preventDefault();
    if (!e.shiftKey || !esMio || ancla.current === null) ancla.current = dia;
    senalar(entreDos(ancla.current, dia), 'elegido');
  };

  return (
    <div className="be-revisar-banda" data-tono={TONO_DE_LA_BANDA[banda]}>
      {cabeza(
        <>
          {numeros.numero !== null ? (
            <span className="be-revisar-banda__numero">
              {numeros.numero} <small>{numeros.unidad}</small>
            </span>
          ) : null}
          <span className="be-nota">{numeros.nota}</span>
        </>,
      )}
      <div
        className="be-revisar-banda__dibujo be-revisar-banda__dibujo--se-marca"
        role="group"
        aria-label={`${NOMBRE_DE_LA_BANDA[banda]}. Con las flechas se recorren los días; con Mayúsculas y las flechas se toman varios, y con Enter contás lo que viste ahí.`}
        tabIndex={0}
        onPointerDown={alBajar}
        onPointerMove={alMover}
        onPointerUp={alSoltar}
        onPointerCancel={() => {
          empezo.current = null;
          alSenalar(null);
        }}
        onPointerLeave={() => (senalado?.como === 'pasando' ? alSenalar(null) : undefined)}
        onKeyDown={alTeclear}
      >
        {nuevo ? <i className="be-revisar-banda__nuevo" aria-hidden="true" style={conVariables({ '--de': nuevo.de, '--a': nuevo.a })} /> : null}
        <LineasDelEje eje={eje} hoy={hoy} />
        <span className="be-revisar-banda__medidas">
          {(datos.tipo === 'linea' ? datos.indicado : []).map((f) => {
            const lugar = bandaDe(eje, f.desde, f.hasta);
            return lugar ? <i key={f.desde} className="be-revisar-banda__indicado" aria-hidden="true" style={conVariables({ '--de': lugar.de, '--a': lugar.a, '--alto': altoDe(dibujo.escala, f.min), '--hasta': altoDe(dibujo.escala, f.max) })} /> : null;
          })}
          <Dibujo {...dibujo} tono={TONO_DE_LA_BANDA[banda]} conPuntos={datos.tipo === 'linea'} className="be-revisar-banda__trazo" />
          {valoresEscritos(datos, eje, dibujo.escala, hoy).map((v) => (
            <small key={`${v.en}|${v.texto}`} className="be-revisar-banda__valor" data-lado={v.lado} aria-hidden="true" style={conVariables({ '--en': v.en, '--alto': v.alto })}>
              {v.texto}
            </small>
          ))}
        </span>
        {marcado.map((m) => {
          const lugar = bandaDe(eje, m.dias.desde, m.dias.hasta);
          const suyo = suyos.includes(m);
          if (!lugar || (!suyo && m.visto !== activo)) return null;
          return (
            <span key={`${m.visto}|${m.letra}`} className="be-revisar-banda__marcado" data-activo={m.visto === activo ? '' : undefined} data-ajeno={suyo ? undefined : ''} style={conVariables({ '--de': lugar.de, '--a': lugar.a })}>
              {suyo && m.graficos.some((g) => bandasDelGrafico(g)?.bandas[0] === banda) ? (
                <button type="button" className="be-revisar-letra" aria-label={`${m.letra}: lo que viste, ${elDiaCorto(m.dias.desde, hoy)}${m.dias.hasta === m.dias.desde ? '' : ` al ${elDiaCorto(m.dias.hasta, hoy)}`}`} onClick={() => alActivar(m.visto)}>
                  {m.letra}
                </button>
              ) : null}
            </span>
          );
        })}
        {senalado && elegidos ? <i className="be-revisar-banda__senalado" data-como={senalado.como} data-ajeno={senalado.banda === banda ? undefined : ''} aria-hidden="true" style={conVariables({ '--de': elegidos.de, '--a': elegidos.a })} /> : null}
      </div>
    </div>
  );
}
function esDeEsta(g: Marcado['graficos'][number], banda: Banda, ejercicio: string | null): boolean {
  const suyas = bandasDelGrafico(g);
  return suyas !== null && suyas.bandas.includes(banda) && (suyas.ejercicio === null || suyas.ejercicio.clave === ejercicio);
}
