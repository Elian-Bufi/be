'use client';

/**
 * Dónde está la máquina en el salón, si el gimnasio lo armó y la ubicó: dicho, en un plano liviano con el camino desde la entrada y, si se lo
 * pide, en 3D, donde «Llevame» hace ese mismo camino. Mientras el 3D se prepara, el plano sigue a la vista y un punto camina hasta la máquina.
 * El plano es público y no dice cuáles son las demás máquinas (API-MAQ-11).
 */
import type { MaquinaEnElSalon } from '@be/domain';
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { Gimnasio3D, type MandarAlGimnasio } from '../../../components/gimnasio-3d';
import { Icono } from '../../../components/icono';
import { api } from '../../../lib/api';
import { prenderLaCuenta, type Camino, type LaCuenta } from './camino';
import { cuantoSeCamina, dondeQueda, elPlano, laEntrada } from './donde';
import { elPlanoQueViene } from './ya';

/** El plano y el camino llegan juntos: las palabras salen de los dos, y no cambian mientras se las lee. */
type Lectura = { readonly tipo: 'cargando' } | { readonly tipo: 'lista'; readonly donde: MaquinaEnElSalon; readonly camino: Camino | null } | { readonly tipo: 'falla' } | { readonly tipo: 'no-esta' };

const menosMovimiento = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function DondeEsta({ codigo, nombre, ejercicio }: { codigo: string; nombre: string; ejercicio: string }) {
  const [vez, setVez] = useState(0);
  const [lectura, setLectura] = useState<Lectura>({ tipo: 'cargando' });
  const [en3D, setEn3D] = useState<'no' | 'mirar' | 'llevame'>('no');
  /** El 3D ya se puede mostrar. Hasta entonces se arma atrás del plano. */
  const [seVe, setSeVe] = useState(false);
  const [quieto, setQuieto] = useState(false);
  const mandar = useRef<MandarAlGimnasio | null>(null);
  const caja = useRef<HTMLDivElement>(null);
  const cuenta = useRef<LaCuenta | null>(null);
  useEffect(() => {
    setQuieto(menosMovimiento());
    const esta = prenderLaCuenta();
    cuenta.current = esta;
    return () => {
      cuenta.current = null;
      esta.apagar();
    };
  }, []);
  useEffect(() => {
    let vigente = true;
    void (async () => {
      let donde = vez === 0 ? await elPlanoQueViene(codigo) : null;
      if (!vigente) return;
      if (!donde) {
        const r = await api.consultarDondeEsta(codigo);
        if (!vigente) return;
        if (!r.ok) return setLectura({ tipo: r.tipo === 'API' && r.status === 404 ? 'no-esta' : 'falla' });
        donde = r.datos.data;
      }
      // Sin decir por dónde se entra no hay desde dónde llevar.
      const camino = (laEntrada(donde.plan) && (await cuenta.current?.pensar(donde.plan, donde.equipmentId))) ?? null;
      if (vigente) setLectura({ tipo: 'lista', donde, camino });
    })();
    return () => {
      vigente = false;
    };
  }, [codigo, vez]);
  // Otro ejercicio de la misma máquina: quien la usa en el salón hace ese.
  useEffect(() => mandar.current?.('ejercicio', { nombre: ejercicio }), [ejercicio]);
  // El salón es más alto que el plano: se lo lleva al medio, para que el recorrido no empiece afuera de la pantalla.
  useEffect(() => {
    if (en3D !== 'no') caja.current?.scrollIntoView({ block: 'center', behavior: menosMovimiento() ? 'auto' : 'smooth' });
  }, [en3D]);
  // La sacaron del salón mientras se la miraba: no hay nada que mostrar.
  if (lectura.tipo === 'no-esta') return null;
  const lista = lectura.tipo === 'lista' ? lectura : null;
  const metros = cuantoSeCamina(lista?.camino ?? null);
  const loLleva = lista?.camino && !quieto;
  return (
    <section className="maq-lugar" aria-labelledby="titulo-lugar" aria-busy={lectura.tipo === 'cargando' || undefined}>
      <h2 id="titulo-lugar">Dónde está</h2>
      {lectura.tipo === 'cargando' ? <span className="be-espera maq-espera-plano" aria-hidden="true" /> : null}
      {lectura.tipo === 'falla' ? (
        <div className="maq-lugar__falla" role="alert">
          <p>No pudimos traer el plano del salón.</p>
          <button
            type="button"
            className="be-boton be-boton--secundario"
            onClick={() => {
              setLectura({ tipo: 'cargando' });
              setVez((v) => v + 1);
            }}
          >
            Reintentar
          </button>
        </div>
      ) : null}
      {lista ? (
        <>
          <p className="maq-lugar__dicho">
            {dondeQueda(lista.donde.plan, lista.donde.equipmentId, lista.camino) ?? 'Está marcada en el plano.'}
            {metros ? <span>{metros}</span> : null}
          </p>
          <div ref={caja} className="maq-lugar__escena" data-va={en3D === 'no' ? undefined : seVe ? '3d' : 'viene'}>
            <Plano donde={lista.donde} camino={lista.camino} camina={en3D === 'llevame' && !seVe} tocable={en3D === 'no'} />
            {en3D === 'no' ? null : (
              <Gimnasio3D
                para="maquina"
                titulo={`«${nombre}» en el salón, en 3D`}
                mandar={mandar}
                className="maq-lugar__3d"
                alDecir={(d) => {
                  // «Reintentar» vuelve a pedir: otra vez el plano, hasta que esté.
                  setSeVe((ya) => (d.que === 'pide' ? false : ya || d.que === 'se-ve' || d.que === 'sin-3d' || d.que === 'falla'));
                  if (d.que === 'pide') mandar.current?.('abrir', { salon: lista.donde.plan, equipo: lista.donde.equipmentId, nombre, ejercicio, lleva: en3D === 'llevame', maquinas: [], noche: true });
                }}
              />
            )}
          </div>
          <button
            type="button"
            className={`be-boton ${loLleva && en3D === 'no' ? '' : 'be-boton--secundario'}`}
            onClick={() => {
              setSeVe(false);
              setEn3D(en3D !== 'no' ? 'no' : loLleva ? 'llevame' : 'mirar');
            }}
          >
            <Icono nombre={en3D !== 'no' ? 'volver' : loLleva ? 'empezar' : 'ver'} tamano={18} />
            {en3D !== 'no' ? 'Volver al plano' : loLleva ? 'Llevame' : 'Ver el salón en 3D'}
          </button>
          <p role="status" className="visualmente-oculto">
            {en3D !== 'no' && !seVe ? (en3D === 'llevame' ? 'Preparando el recorrido en 3D.' : 'Abriendo el salón en 3D.') : ''}
          </p>
        </>
      ) : null}
    </section>
  );
}

const puntos = (P: readonly (readonly [number, number])[]): string => P.map((p) => p.map((v) => Number(v.toFixed(3))).join()).join(' ');

export function Plano({ donde: { plan, equipmentId }, camino = null, camina = false, tocable = true }: { donde: MaquinaEnElSalon; camino?: Camino | null; camina?: boolean; tocable?: boolean }) {
  const v = elPlano(plan, equipmentId, camino);
  const trazo = puntos(v?.camino ?? []);
  const { linea, punto, seMueve, otraVez } = useElTrazo(trazo, camino?.m ?? 0, camina);
  const andante = useElQueCamina(linea, camina, camino?.m ?? 0);
  if (!v) return null;
  const { esta, entrada, marco: m } = v;
  const unidad = Math.max(m.ancho, m.alto);
  const punta = unidad * 0.028;
  const escaleras = new Set(v.pisos.flatMap((q) => q.escaleras.map((e) => e.id))).size;
  return (
    <figure className="maq-plano" data-camina={camina ? '' : undefined}>
      <svg viewBox={`${m.x} ${m.z} ${m.ancho} ${m.alto}`} aria-hidden="true">
        {v.pisos.map((q) => (
          <g key={q.p} data-piso={q.p} className={q.p < v.pisos.length - 1 ? 'maq-plano__de-paso' : undefined}>
            {q.abajo ? <polygon className="maq-plano__abajo" points={puntos(q.abajo)} strokeWidth={unidad * 0.004} strokeDasharray={unidad * 0.015} /> : null}
            <polygon className="maq-plano__piso" points={puntos(q.contorno)} strokeWidth={unidad * 0.008} />
            {q.zonas.map((z) => <polygon key={z.id} className="maq-plano__zona" points={puntos(z.puntas)} />)}
            {q.muros.map((w) => <polyline key={w.id} className="maq-plano__muro" points={puntos(w.puntas)} strokeWidth={Math.max(w.grosor, unidad * 0.005)} />)}
            {q.columnas.map((c) => <circle key={c.id} className="maq-plano__columna" cx={c.en[0]} cy={c.en[1]} r={c.radio} />)}
            {q.escaleras.map((e) => (
              <g key={e.id} className="maq-plano__escalera" strokeWidth={unidad * 0.004}>
                <polygon points={puntos(e.puntas)} />
                <path d={e.rayas.map(([a, b]) => `M${puntos([a])}L${puntos([b])}`).join('')} />
              </g>
            ))}
            {q.equipos.map((e) => <polygon key={e.id} className={e.sePisa ? 'maq-plano__equipo maq-plano__equipo--chato' : 'maq-plano__equipo'} points={puntos(e.puntas)} strokeWidth={unidad * 0.006} />)}
          </g>
        ))}
        <polygon className="maq-plano__esta" points={puntos(esta.puntas)} strokeWidth={unidad * 0.006} />
        <circle className="maq-plano__aro" cx={esta.centro[0]} cy={esta.centro[1]} r={Math.max(esta.radio + unidad * 0.012, unidad * 0.045)} strokeWidth={unidad * 0.006} />
        {trazo ? (
          <g className="maq-camino" data-se-mueve={seMueve ? '' : undefined}>
            <polyline ref={linea} className="maq-camino__linea" points={trazo} strokeWidth={unidad * 0.007} />
            <circle ref={punto} className="maq-camino__punto" r={unidad * 0.013} strokeWidth={unidad * 0.006} />
          </g>
        ) : null}
        {entrada ? <path className="maq-plano__entrada" d={`M${-punta} ${punta * 1.7}L0 0L${punta} ${punta * 1.7}Z`} transform={`translate(${entrada[0]} ${entrada[1] + unidad * 0.008})`} /> : null}
      </svg>
      {camina ? <span ref={andante} className="maq-plano__andante" aria-hidden="true" /> : null}
      <figcaption>
        <span data-que="esta">Esta máquina</span>
        {entrada ? <span data-que="entrada">{v.pisos.length > 1 ? 'Entrada, en la planta baja' : 'Entrada'}</span> : null}
        {escaleras > 0 ? <span data-que="escalera">{escaleras === 1 ? 'Escalera' : 'Escaleras'}</span> : null}
      </figcaption>
      {seMueve && tocable ? (
        <button type="button" aria-label="Ver el camino otra vez" onClick={otraVez}>
          <Icono nombre="actualizar" tamano={18} />
        </button>
      ) : null}
    </figure>
  );
}

/** El trazo se dibuja una vez, cuando el plano está a la vista, con un punto que va adelante; tocando el plano, otra. Con menos movimiento está entero. */
function useElTrazo(P: string, metros: number, entero: boolean) {
  const linea = useRef<SVGPolylineElement>(null);
  const punto = useRef<SVGCircleElement>(null);
  const [seMueve, setSeMueve] = useState(false);
  const empezar = useRef<() => void>(() => undefined);
  useLayoutEffect(() => {
    const [l, c] = [linea.current, punto.current];
    if (!l || !c || entero || menosMovimiento() || typeof IntersectionObserver === 'undefined') return;
    setSeMueve(true);
    const largo = l.getTotalLength();
    const dura = Math.min(3200, 1500 + metros * 50);
    let cuadro = 0;
    const poner = (k: number) => {
      const { x, y } = l.getPointAtLength(largo * k);
      l.style.strokeDasharray = k < 1 ? `${largo * k} ${largo}` : '';
      c.setAttribute('transform', `translate(${x} ${y})`);
    };
    // Al principio queda un punto en la puerta: sin largo, algunos navegadores dibujan la línea entera.
    const NADA = 0.0001;
    poner(NADA);
    empezar.current = () => {
      cancelAnimationFrame(cuadro);
      const desde = performance.now();
      const andar = (ahora: number) => {
        const k = Math.min(1, Math.max(0, (ahora - desde) / dura));
        poner(Math.max(NADA, k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2));
        if (k < 1) cuadro = requestAnimationFrame(andar);
      };
      cuadro = requestAnimationFrame(andar);
    };
    const mira = new IntersectionObserver(
      (vistos) => {
        if (!vistos.some((x) => x.isIntersecting)) return;
        mira.disconnect();
        empezar.current();
      },
      { threshold: 0.6 },
    );
    mira.observe(l.ownerSVGElement!);
    return () => {
      mira.disconnect();
      cancelAnimationFrame(cuadro);
      l.style.strokeDasharray = '';
    };
  }, [P, metros, entero]);
  return { linea, punto, seMueve, otraVez: () => empezar.current() };
}

/**
 * Mientras el 3D se prepara, un punto camina de la entrada a la máquina, una y otra vez. El 3D se arma en el mismo hilo que esta página y lo
 * deja trabado de a ratos: por eso el punto es un elemento suelto, que el navegador mueve sin pasar por acá (un `transform`), y no parte del dibujo.
 */
function useElQueCamina(linea: RefObject<SVGPolylineElement | null>, camina: boolean, metros: number) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const [l, n] = [linea.current, ref.current];
    if (!camina || !l || !n || menosMovimiento()) return;
    let va: Animation | null = null;
    const andar = () => {
      const [m, caja] = [l.getScreenCTM(), n.offsetParent?.getBoundingClientRect()];
      if (!m || !caja) return;
      const largo = l.getTotalLength();
      const pasos = 48;
      const en = (k: number) => {
        const p = l.getPointAtLength(largo * k).matrixTransform(m);
        return `translate(${(p.x - caja.left).toFixed(1)}px, ${(p.y - caja.top).toFixed(1)}px)`;
      };
      const donde = va?.currentTime ?? 0;
      va?.cancel();
      // Aparece en la puerta, camina parejo, se queda un momento en la máquina y vuelve a empezar.
      va = n.animate(
        [
          { transform: en(0), opacity: 0, offset: 0 },
          ...Array.from({ length: pasos + 1 }, (_, i) => ({ transform: en(i / pasos), opacity: 1, offset: 0.06 + (0.76 * i) / pasos })),
          { transform: en(1), opacity: 1, offset: 0.93 },
          { transform: en(1), opacity: 0, offset: 1 },
        ],
        { duration: Math.min(6000, 3200 + metros * 90), iterations: Infinity },
      );
      va.currentTime = donde;
    };
    // El plano cambia de tamaño al hacerle lugar al 3D.
    const mira = new ResizeObserver(andar);
    mira.observe(l.ownerSVGElement!);
    return () => {
      mira.disconnect();
      va?.cancel();
    };
  }, [linea, camina, metros]);
  return ref;
}
