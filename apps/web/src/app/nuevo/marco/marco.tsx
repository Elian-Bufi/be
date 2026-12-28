'use client';

/**
 * El marco de la versión nueva: la barra lateral y, al lado, la página. Va por afuera de las compuertas (`layout.tsx`), así
 * la barra está siempre y no se vuelve a montar al pasar de una página a otra.
 * - **Las secciones salen recién cuando se sabe que la cuenta tiene el espacio profesional** y no hay un paso que resolver
 *   antes (`marco-de-la-espera.tsx`). Hasta entonces, la marca sola: ninguna otra barra le corresponde todavía.
 * - **La barra se achica** con su botón o con Ctrl B, y queda como se la dejó en este navegador. Sin elegir, arranca chica en
 *   una ventana angosta, donde le sacaría lugar a lo que se vino a mirar (`nuevo.css`, `data-lado`).
 * - **Lo que se abre desde cualquier pantalla** —buscar con Ctrl K, invitar, pedir un vínculo— vive acá (`abrir.tsx`, `ventanas.tsx`).
 * - **El foco no se pierde** cuando algo de la página se va con él (`usar-no-perder-el-foco.ts`).
 * - **Lo que es dibujo y manejo** va en `BarraYHoja`: lo usa también Administración, con su propia barra (`administracion/marco.tsx`).
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ProveedorDelMarco } from '../../../components/marco-de-la-espera';
import { useRoles } from '../../../lib/roles';
import { ProveedorDeLoQueSeAbre, useAbrir } from './abrir';
import { BarraLateralDelMarco } from './barra';
import { useNoPerderElFoco } from './usar-no-perder-el-foco';
import { VentanasDelMarco } from './ventanas';

const CLAVE_DE_LA_BARRA = 'be-barra';
/** Por debajo de este ancho, sin elegir, la barra arranca chica. El mismo corte está en `nuevo.css`. */
const VENTANA_ANGOSTA = '(max-width: 1239px)';
type Lado = 'grande' | 'chica';

function useLado() {
  const [elegido, setElegido] = useState<Lado | null>(null);
  const [angosta, setAngosta] = useState(false);
  useEffect(() => {
    try {
      const guardado = window.localStorage.getItem(CLAVE_DE_LA_BARRA);
      if (guardado === 'grande' || guardado === 'chica') setElegido(guardado);
    } catch {
      // Sin almacenamiento, la decide el ancho de la ventana.
    }
    const ventana = window.matchMedia(VENTANA_ANGOSTA);
    const mirar = () => setAngosta(ventana.matches);
    mirar();
    ventana.addEventListener('change', mirar);
    return () => ventana.removeEventListener('change', mirar);
  }, []);
  const chica = (elegido ?? (angosta ? 'chica' : 'grande')) === 'chica';
  const alternar = useCallback(() => {
    const nuevo: Lado = chica ? 'grande' : 'chica';
    setElegido(nuevo);
    try {
      window.localStorage.setItem(CLAVE_DE_LA_BARRA, nuevo);
    } catch {
      // Vale por la visita.
    }
  }, [chica]);
  return { elegido, chica, alternar };
}

export function Marco({ children }: { children: ReactNode }) {
  return (
    <ProveedorDeLoQueSeAbre>
      <ElMarco>{children}</ElMarco>
    </ProveedorDeLoQueSeAbre>
  );
}

function ElMarco({ children }: { children: ReactNode }) {
  const { lectura } = useRoles();
  const [hayUnPaso, setHayUnPaso] = useState(false);
  const marco = useMemo(() => ({ avisarDelPaso: setHayUnPaso }), []);
  const { abrir } = useAbrir();
  const conSecciones = lectura.tipo === 'listo' && lectura.roles.esProfesional && !hayUnPaso;

  // Ctrl K busca, desde cualquier lado. Con otra ventana abierta, no: taparía lo que se está haciendo.
  useEffect(() => {
    if (!conSecciones) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'k') return;
      e.preventDefault();
      if (!e.repeat && !document.querySelector('dialog[open]')) abrir({ que: 'buscar' });
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [conSecciones, abrir]);

  return (
    <ProveedorDelMarco value={marco}>
      <BarraYHoja conSecciones={conSecciones} barra={(lado) => <BarraLateralDelMarco conSecciones={conSecciones} {...lado} />}>
        {children}
      </BarraYHoja>
      {conSecciones ? <VentanasDelMarco /> : null}
    </ProveedorDelMarco>
  );
}

export interface ComoEstaLaBarra {
  readonly chica: boolean;
  readonly alAlternar: () => void;
}

export function BarraYHoja({ conSecciones, barra, children }: { conSecciones: boolean; barra: (lado: ComoEstaLaBarra) => ReactNode; children: ReactNode }) {
  const { elegido, chica, alternar } = useLado();
  const hoja = useRef<HTMLElement>(null);
  useNoPerderElFoco(hoja);

  // Ctrl B, como en un editor de texto: solo si no se está escribiendo en algo que lo use para la negrita.
  useEffect(() => {
    if (!conSecciones) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'b') return;
      if (e.target instanceof HTMLElement && e.target.isContentEditable) return;
      e.preventDefault();
      alternar();
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [conSecciones, alternar]);

  return (
    <>
      <a className="saltar" href="#contenido">
        Saltar al contenido
      </a>
      <div className="be-app" data-lado={elegido ?? 'sin-elegir'}>
        {barra({ chica, alAlternar: alternar })}
        <main ref={hoja} id="contenido" className="be-hoja" tabIndex={-1}>
          {children}
        </main>
      </div>
    </>
  );
}
