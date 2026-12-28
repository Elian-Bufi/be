'use client';

/**
 * Un dibujo del motor adentro de React. El motor es dueño de lo que hay en su lugar: React solo le da la caja, le avisa si cambia cuánto se
 * quiere saber y lo saca al irse. Cada uno se arma recién cuando se acerca a la pantalla.
 */
import { useEffect, useRef, useState } from 'react';
import { HONDURAS, type Hondura } from './lectura';
import { traerElTema, type DatosDelDibujo, type Ejemplo, type Leccion, type Motor } from './motor';

const nivel = (h: Hondura): number => HONDURAS.indexOf(h) + 1;

/** Si ya se acercó a la pantalla. Una vez que sí, queda. */
function useSeAcerca() {
  const caja = useRef<HTMLDivElement>(null);
  const [cerca, setCerca] = useState(false);
  useEffect(() => {
    if (cerca || !caja.current) return;
    const mira = new IntersectionObserver((v) => v.some((x) => x.isIntersecting) && setCerca(true), { rootMargin: '500px 0px' });
    mira.observe(caja.current);
    return () => mira.disconnect();
  }, [cerca]);
  return { caja, cerca };
}

export function Lamina({ motor, datos, hondura, paso }: { motor: Motor; datos: DatosDelDibujo; hondura: Hondura; paso?: { readonly k: number; readonly n: string; readonly abre: string } }) {
  const { caja, cerca } = useSeAcerca();
  const lugar = useRef<HTMLDivElement>(null);
  const viva = useRef<ReturnType<Motor['monta']>>(null);
  const elNivel = useRef(nivel(hondura));
  const { k, n, abre } = paso ?? {};
  useEffect(() => {
    if (!cerca || !lugar.current) return;
    viva.current = motor.monta(lugar.current, datos, { hondo: elNivel.current, paso: k && n && abre ? { k, n, abre } : undefined });
    return () => {
      viva.current?.fuera();
      viva.current = null;
    };
  }, [cerca, motor, datos, k, n, abre]);
  useEffect(() => {
    elNivel.current = nivel(hondura);
    viva.current?.hondo(elNivel.current);
  }, [hondura]);
  return (
    <div ref={caja} className={cerca ? undefined : 'ap-hueco'}>
      <div ref={lugar} />
    </div>
  );
}

/** Una parte de una lección: su dibujo es propio, o el de un tema, que se trae. */
export function LaminaDeLaLeccion({ motor, parte, numero, hondura }: { motor: Motor; parte: Leccion['partes'][number]; numero: number; hondura: Hondura }) {
  const propio = 'delTemario' in parte.dato ? null : parte.dato;
  const [deUnTema, setDeUnTema] = useState<DatosDelDibujo | null | 'falla'>(null);
  const [tema, cual] = 'delTemario' in parte.dato ? parte.dato.delTemario : [null, 0];
  useEffect(() => {
    if (!tema) return;
    let sigue = true;
    traerElTema(tema).then(
      (t) => sigue && setDeUnTema(t.partes[cual]?.datos ?? 'falla'),
      () => sigue && setDeUnTema('falla'),
    );
    return () => {
      sigue = false;
    };
  }, [tema, cual]);
  const datos = propio ?? deUnTema;
  if (datos === 'falla') return <p className="be-nota">El dibujo de «{parte.n}» no llegó. Recargá la página para verlo.</p>;
  if (!datos) return <div className="ap-hueco" />;
  return <Lamina motor={motor} datos={datos} hondura={hondura} paso={{ k: numero, n: parte.n, abre: parte.abre }} />;
}

export function UnEjemplo({ motor, ejemplo }: { motor: Motor; ejemplo: Ejemplo }) {
  const { caja, cerca } = useSeAcerca();
  const lugar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const aca = lugar.current;
    if (!cerca || !aca) return;
    motor.ejemplo(aca, ejemplo);
    return () => aca.replaceChildren();
  }, [cerca, motor, ejemplo]);
  return (
    <div ref={caja}>
      <div ref={lugar} />
    </div>
  );
}

/** El dibujo que abre una lección. Chico y quieto es solo una seña: lo que dice está al lado. */
export function Portada({ motor, cual, chica = false }: { motor: Motor; cual: string; chica?: boolean }) {
  const lugar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const aca = lugar.current;
    if (!aca) return;
    const cortar = motor.PORTADAS[cual]?.(aca, chica);
    return () => {
      cortar?.();
      aca.replaceChildren();
    };
  }, [motor, cual, chica]);
  return <div ref={lugar} className={`ap-portada ${chica ? 'ap-portada--chica' : ''}`} aria-hidden={chica || undefined} />;
}

export function Glifo({ motor, cual }: { motor: Motor; cual: string }) {
  const lugar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (lugar.current) lugar.current.innerHTML = motor.glifo(cual, { t: 56 });
  }, [motor, cual]);
  return <span ref={lugar} aria-hidden="true" />;
}
