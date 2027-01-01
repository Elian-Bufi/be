'use client';

/**
 * Al volver a la pestaña del navegador, si pasó un rato, se vuelve a leer lo que se mira: pudo cambiar en otra pestaña o en la app de
 * la persona. En silencio, con lo que había a la vista. Es un evento, no un sondeo.
 *
 * `alRetomar`: también al retomar la computadora sin haber cambiado de pestaña. Con la persona al lado, registrando en su teléfono, la
 * ficha sigue a la vista y la pestaña no se fue nunca: se lee al mover el mouse o tocar una tecla después de una pausa, o al volver a la
 * ventana. Va solo donde lo nuevo se dice y no se cambia solo.
 */
import { useEffect, useRef } from 'react';
import { hayQueReleer, seRetoma } from './al-volver';

const SENALES = ['pointermove', 'pointerdown', 'keydown'] as const;

export function useAlVolver(releer: () => void, { alRetomar = false }: { readonly alRetomar?: boolean } = {}): void {
  const hacer = useRef(releer);
  useEffect(() => {
    hacer.current = releer;
  });
  useEffect(() => {
    let leido = Date.now();
    let activo = leido;
    const leerDeNuevo = () => {
      const ahora = Date.now();
      if (document.visibilityState !== 'visible' || !hayQueReleer(ahora, leido)) return;
      leido = ahora;
      hacer.current();
    };
    const alMoverse = () => {
      const ahora = Date.now();
      const retoma = seRetoma(ahora, activo);
      activo = ahora;
      if (retoma) leerDeNuevo();
    };
    document.addEventListener('visibilitychange', leerDeNuevo);
    if (alRetomar) {
      window.addEventListener('focus', leerDeNuevo);
      for (const s of SENALES) document.addEventListener(s, alMoverse, { passive: true });
    }
    return () => {
      document.removeEventListener('visibilitychange', leerDeNuevo);
      window.removeEventListener('focus', leerDeNuevo);
      for (const s of SENALES) document.removeEventListener(s, alMoverse);
    };
  }, [alRetomar]);
}
