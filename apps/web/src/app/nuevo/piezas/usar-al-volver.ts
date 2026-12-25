'use client';

/**
 * Al volver a la pestaña del navegador, si pasó un rato, se vuelve a leer lo que se mira: pudo cambiar en otra pestaña o en la app de
 * la persona. En silencio, con lo que había a la vista. Es un evento, no un sondeo.
 */
import { useEffect, useRef } from 'react';

const UN_RATO = 15_000;

export function useAlVolver(releer: () => void): void {
  const hacer = useRef(releer);
  useEffect(() => {
    hacer.current = releer;
  });
  useEffect(() => {
    let ultima = Date.now();
    const alVolver = () => {
      if (document.visibilityState !== 'visible' || Date.now() - ultima < UN_RATO) return;
      ultima = Date.now();
      hacer.current();
    };
    document.addEventListener('visibilitychange', alVolver);
    return () => document.removeEventListener('visibilitychange', alVolver);
  }, []);
}
