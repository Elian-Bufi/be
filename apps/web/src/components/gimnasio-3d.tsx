'use client';

/**
 * El gimnasio en 3D adentro de una página de BE (`public/gimnasio-3d`, que se abre en un marco). La página le dice para qué lo abre y con
 * qué (`js/g-be.js`), y él avisa lo que pasa. Los dos escuchan solo al otro: los mensajes de cualquier otra ventana no cuentan.
 * La página para instituciones abre el mismo gimnasio sin nada de esto (`(entrada)/nuevo/instituciones/gimnasio`).
 */
import './gimnasio-3d.css';
import { useEffect, useRef, useState, type RefObject } from 'react';

const EL_GIMNASIO = '/gimnasio-3d/marco.html';

/** Le manda algo al gimnasio. Hasta que pide con qué abrir, no hay a quién. */
export type MandarAlGimnasio = (que: string, datos?: Readonly<Record<string, unknown>>) => void;
export interface LoQueDice {
  readonly que: string;
  readonly [dato: string]: unknown;
}

export function Gimnasio3D({ para, titulo, mandar, alDecir, className = '' }: { para: 'salon' | 'maquina'; titulo: string; mandar: RefObject<MandarAlGimnasio | null>; alDecir: (d: LoQueDice) => void; className?: string }) {
  const marco = useRef<HTMLIFrameElement>(null);
  const [intento, setIntento] = useState(0);
  const [noLlego, setNoLlego] = useState(false);
  const oye = useRef(alDecir);
  oye.current = alDecir;
  const falla = () => {
    setNoLlego(true);
    oye.current({ que: 'falla' });
  };
  const fallo = useRef(falla);
  fallo.current = falla;
  useEffect(() => {
    let sigue = true;
    fetch(EL_GIMNASIO)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((pagina) => {
        if (sigue && marco.current) marco.current.srcdoc = pagina.replace('<html ', `<html data-be="${para}" `);
      })
      .catch(() => (sigue ? fallo.current() : undefined));
    return () => {
      sigue = false;
    };
  }, [intento, para]);
  useEffect(() => {
    const alLlegar = (e: MessageEvent) => {
      if (!marco.current || e.source !== marco.current.contentWindow || e.origin !== window.location.origin) return;
      if (e.data === 'be-gimnasio-falla') return fallo.current();
      if (e.data?.be === 'salon' && typeof e.data.que === 'string') oye.current(e.data as LoQueDice);
    };
    mandar.current = (que, datos = {}) => marco.current?.contentWindow?.postMessage({ be: 'pagina', que, ...datos }, window.location.origin);
    window.addEventListener('message', alLlegar);
    return () => {
      mandar.current = null;
      window.removeEventListener('message', alLlegar);
    };
  }, [mandar]);
  if (noLlego)
    return (
      <div className={`be-gimnasio-3d be-gimnasio-3d--falla ${className}`} role="alert">
        <p>No se pudo mostrar el salón en 3D. Fijate la conexión y probá otra vez.</p>
        <button
          type="button"
          className="be-boton be-boton--secundario"
          onClick={() => {
            setNoLlego(false);
            setIntento((n) => n + 1);
          }}
        >
          Reintentar
        </button>
      </div>
    );
  return <iframe ref={marco} className={`be-gimnasio-3d ${className}`} title={titulo} allow="fullscreen" />;
}
