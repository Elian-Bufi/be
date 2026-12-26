'use client';

/**
 * Una medida en el tiempo, dibujada: la línea, su chispa chica y la flecha de cuánto cambió.
 * - Los puntos son las tomas; la línea une dos seguidas que se tomaron igual. Donde en el medio hubo una toma sin esa medida, el tramo
 *   va punteado: ahí no hay un valor.
 * - Lo que se tomó de otra manera (otro protocolo, otro método) va hueco y suelto: se ve que está, y no se une con nada.
 * - Cada medida va en su escala. El dibujo no existe para el lector de pantalla: los números están escritos al lado.
 */
import { memo, useCallback, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { FlechaLlena } from '../../../piezas/dibujos';
import { enElDibujo, elValor, faltaEnElMedio, laEscala, laRestaDicha, laResta, lugarDelDia, type Cambio, type Eje, type Medida, type Punto, type Toma } from './lectura';

/** Lo que queda libre a cada lado, para que entre el valor escrito arriba del primer punto. */
const AL_BORDE = 18;
/** Dónde cae un lugar del tiempo en un dibujo de `ancho` píxeles. Lo usan la línea, las fechas de arriba y el mouse. */
export const enPixeles = (en: number, ancho: number): number => AL_BORDE + en * Math.max(0, ancho - 2 * AL_BORDE);

const px = (n: number): number => Math.round(n * 10) / 10;

export const Linea = memo(function Linea({
  medida: m,
  tomas,
  eje,
  ancho,
  alto,
  mirada = null,
  conValores = 'primero',
  conFotos,
}: {
  medida: Medida;
  tomas: readonly Toma[];
  eje: Eje;
  ancho: number;
  alto: number;
  /** La toma que se mira: su punto se agranda. */
  mirada?: string | null;
  /** Qué valores van escritos arriba de su punto. */
  conValores?: 'primero' | 'los-dos' | 'ninguno';
  /** Las tomas que tienen fotos de esos días: su punto va adentro de un cuadradito. */
  conFotos?: ReadonlySet<string>;
}) {
  const { puntos, deOtraManera } = enElDibujo(m, eje);
  if (ancho <= 0 || (puntos.length === 0 && deOtraManera.length === 0)) return <svg className="be-antropo-linea" width={ancho} height={alto} aria-hidden="true" />;
  const { abajo, arriba } = laEscala([...puntos, ...deOtraManera].map((p) => p.valor));
  const [techo, piso] = [conValores === 'ninguno' ? 7 : 22, alto - (conFotos ? 11 : 8)];
  const x = (p: Punto): number => px(enPixeles(lugarDelDia(eje, p.dia), ancho));
  const y = (p: Punto): number => px(piso - ((p.valor - abajo) / (arriba - abajo || 1)) * (piso - techo));
  const [primero, ultimo] = [puntos[0], puntos[puntos.length - 1]];
  const tramos = puntos.slice(1).map((p, i) => ({ de: puntos[i]!, a: p, falta: faltaEnElMedio(tomas, puntos[i]!, p) }));
  const escritos = conValores === 'ninguno' || !primero || !ultimo ? [] : conValores === 'primero' || primero === ultimo ? [primero] : [primero, ultimo];
  return (
    <svg className="be-antropo-linea" width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`} aria-hidden="true">
      {puntos.length > 1 ? <path className="be-antropo-linea__fondo" d={`M${x(primero!)} ${alto}${puntos.map((p) => `L${x(p)} ${y(p)}`).join('')}L${x(ultimo!)} ${alto}Z`} /> : null}
      {tramos.map((t) => (
        <line key={t.a.toma} className="be-antropo-linea__tramo" data-falta={t.falta ? '' : undefined} x1={x(t.de)} y1={y(t.de)} x2={x(t.a)} y2={y(t.a)} />
      ))}
      {deOtraManera.map((p) => (
        <circle key={p.toma} className="be-antropo-linea__otra" data-mirada={p.toma === mirada ? '' : undefined} cx={x(p)} cy={y(p)} r={3} />
      ))}
      {puntos.map((p) => (
        <g key={p.toma}>
          {conFotos?.has(p.toma) ? <rect className="be-antropo-linea__fotos" x={x(p) - 7.5} y={y(p) - 8.5} width={15} height={17} rx={4} /> : null}
          <circle className="be-antropo-linea__punto" data-mirada={p.toma === mirada ? '' : undefined} cx={x(p)} cy={y(p)} r={p.toma === mirada ? 4.5 : 2.5} />
        </g>
      ))}
      {escritos.map((p) => (
        <text key={p.toma} className="be-antropo-linea__valor" x={x(p)} y={y(p) - (conFotos?.has(p.toma) ? 13 : 8)} textAnchor="middle">
          {elValor(m, p.valor)}
        </text>
      ))}
    </svg>
  );
});

/** La misma línea, chica y sin números: al lado de un valor. La última —o la de la toma que se mira— lleva su punto. */
export function Chispa({ medida: m, tomas, eje, mirada = null }: { medida: Medida; tomas: readonly Toma[]; eje: Eje; mirada?: string | null }) {
  const { puntos } = enElDibujo(m, eje);
  if (puntos.length < 2) return <span className="be-antropo-chispa" />;
  const { abajo, arriba } = laEscala(puntos.map((p) => p.valor));
  const [x, y] = [(p: Punto) => px(3 + lugarDelDia(eje, p.dia) * 74), (p: Punto) => px(19 - ((p.valor - abajo) / (arriba - abajo || 1)) * 16)];
  const marcado = puntos.find((p) => p.toma === mirada) ?? puntos[puntos.length - 1]!;
  return (
    <svg className="be-antropo-chispa" viewBox="0 0 80 22" aria-hidden="true">
      {puntos.slice(1).map((p, i) => (
        <line key={p.toma} className="be-antropo-linea__tramo" data-falta={faltaEnElMedio(tomas, puntos[i]!, p) ? '' : undefined} x1={x(puntos[i]!)} y1={y(puntos[i]!)} x2={x(p)} y2={y(p)} />
      ))}
      <circle className="be-antropo-linea__punto" cx={x(marcado)} cy={y(marcado)} r={2.5} />
    </svg>
  );
}

/** Cuánto cambió, con para dónde: verde si fue la décima parte o más, amarilla si fue menos. Nunca dice si está bien. */
export function ElCambio({ medida: m, cambio: c }: { medida: Medida; cambio: Cambio | null }) {
  if (!c) return <span className="be-antropo-cambio" data-cuanto="sin-otra" />;
  return (
    <span className="be-antropo-cambio" data-cuanto={c.cuanto} data-hacia={c.delta < 0 ? 'abajo' : 'arriba'}>
      {c.cuanto === 'igual' ? null : <FlechaLlena />}
      <span aria-hidden="true">{laResta(m, c.delta)}</span>
      <span className="visualmente-oculto">{laRestaDicha(m, c.delta)}</span>
    </span>
  );
}

/** Qué dicen los colores de las flechas: dónde haya flechas, escrito al pie. */
export function LaClaveDelCambio() {
  return (
    <>
      <span className="be-antropo-cambio" data-cuanto="bastante" data-hacia="abajo">
        <FlechaLlena />
      </span>{' '}
      la décima parte o más,{' '}
      <span className="be-antropo-cambio" data-cuanto="poco" data-hacia="abajo">
        <FlechaLlena />
      </span>{' '}
      menos.
    </>
  );
}

// ─── Pasar por una fecha ──────────────────────────────────────────────────────────────────────

/**
 * Qué toma se está mirando, al pasar por el dibujo: la más cercana de costado. Con el teclado, las flechas van de una a otra. Dos tomas
 * muy juntas se pueden elegir las dos: la que queda debajo, con las flechas.
 */
export function useMirarUnaToma(tomas: readonly Toma[], eje: Eje, caja: RefObject<HTMLElement | null>, alAbrir: (tomaId: string) => void) {
  const [mirada, setMirada] = useState<string | null>(null);
  const conElDedo = useRef(false);
  const cual = useCallback(
    (clientX: number): string | null => {
      const r = caja.current?.getBoundingClientRect();
      if (!r || clientX < r.left - 4 || clientX > r.right + 4) return null;
      const lejos = (t: Toma): number => Math.abs(enPixeles(lugarDelDia(eje, t.dia), r.width) - (clientX - r.left));
      return tomas.reduce<Toma | null>((m, t) => (m === null || lejos(t) < lejos(m) ? t : m), null)?.id ?? null;
    },
    [tomas, eje, caja],
  );
  const alMover = useCallback((e: PointerEvent) => (e.pointerType === 'mouse' ? setMirada(cual(e.clientX)) : undefined), [cual]);
  const alApoyar = useCallback(
    (e: PointerEvent) => {
      conElDedo.current = e.pointerType !== 'mouse';
      if (conElDedo.current) setMirada((antes) => cual(e.clientX) ?? antes);
    },
    [cual],
  );
  const alSalir = useCallback((e: PointerEvent) => (e.pointerType === 'mouse' ? setMirada(null) : undefined), []);
  const alTeclear = (e: KeyboardEvent, tomaId: string) => {
    const i = tomas.findIndex((t) => t.id === tomaId);
    const va = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tomas.length - 1 }[e.key];
    const otra = va === undefined ? undefined : tomas[va];
    if (va === undefined) return;
    e.preventDefault();
    if (otra) (e.currentTarget.parentElement?.querySelector(`[data-toma="${otra.id}"]`) as HTMLElement | null)?.focus();
  };
  const ultima = tomas[tomas.length - 1]?.id ?? null;
  /** Para el botón de cada toma: uno solo entra en el recorrido del Tab. */
  const boton = (t: Toma) => ({
    type: 'button' as const,
    'data-toma': t.id,
    tabIndex: (mirada ?? ultima) === t.id ? 0 : -1,
    onFocus: () => setMirada(t.id),
    onBlur: () => setMirada(null),
    onKeyDown: (e: KeyboardEvent) => alTeclear(e, t.id),
    onClick: () => alAbrir(t.id),
  });
  return { mirada, setMirada, boton, conElDedo, sobreElDibujo: { onPointerMove: alMover, onPointerDown: alApoyar, onPointerLeave: alSalir } };
}
