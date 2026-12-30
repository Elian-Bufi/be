'use client';

/**
 * El gimnasio en 3D: armar el salón, recorrerlo y ver qué se hace en cada máquina. Es una página entera (`public/gimnasio-3d`), que se
 * abre en un marco como «Su cuerpo en 3D». No lee ni manda datos: el salón que se arma queda en ese navegador.
 */
import { useEffect, useRef, useState } from 'react';

const EL_GIMNASIO = '/gimnasio-3d/marco.html';

export function ElGimnasio() {
  const marco = useRef<HTMLIFrameElement>(null);
  const [intento, setIntento] = useState(0);
  const [noLlego, setNoLlego] = useState(false);
  useEffect(() => {
    let sigue = true;
    fetch(EL_GIMNASIO)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((pagina) => {
        if (sigue && marco.current) marco.current.srcdoc = pagina;
      })
      .catch(() => (sigue ? setNoLlego(true) : undefined));
    return () => {
      sigue = false;
    };
  }, [intento]);
  // El gimnasio avisa cuando un archivo suyo no llegó o cuando la placa de video se cayó.
  useEffect(() => {
    const oye = (e: MessageEvent) => {
      if (e.data === 'be-gimnasio-falla' && marco.current && e.source === marco.current.contentWindow) setNoLlego(true);
    };
    window.addEventListener('message', oye);
    return () => window.removeEventListener('message', oye);
  }, []);
  if (noLlego)
    return (
      <div className="be-inst-3d__falla" role="alert">
        <p>No se pudo mostrar el gimnasio. Lo que armaste sigue guardado.</p>
        <button type="button" className="be-boton be-boton--secundario" onClick={() => { setNoLlego(false); setIntento((n) => n + 1); }}>Reintentar</button>
      </div>
    );
  return <iframe ref={marco} className="be-inst-3d__marco" title="El gimnasio en 3D" allow="fullscreen" />;
}
