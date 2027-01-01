'use client';

/** «Grabar etiqueta NFC»: se toca, se apoya el teléfono en la etiqueta y queda con la dirección de la máquina. Solo donde el navegador puede. */
import { useEffect, useRef, useState } from 'react';
import { grabarEtiqueta, sePuedeGrabar, type ComoSalioLaEtiqueta } from './grabar';

export function GrabarEtiqueta({ enlace }: { enlace: string }) {
  const [puede, setPuede] = useState(false);
  const [como, setComo] = useState<ComoSalioLaEtiqueta | 'esperando' | null>(null);
  const corte = useRef<AbortController | null>(null);
  useEffect(() => {
    setPuede(sePuedeGrabar(window));
    // Al cerrar la ventana no queda grabando lo que se le acerque.
    return () => corte.current?.abort();
  }, []);
  if (!puede) return null;

  const esperando = como === 'esperando';
  const tocar = async () => {
    if (esperando) return corte.current?.abort();
    const este = new AbortController();
    corte.current = este;
    setComo('esperando');
    const salio = await grabarEtiqueta(window, enlace, este.signal);
    if (corte.current === este) setComo(salio);
  };
  const dice = como === 'esperando' ? 'Apoyá el teléfono en la etiqueta.' : como === 'grabada' ? 'Grabada. Apoyá el teléfono otra vez para probarla.' : como && typeof como === 'object' ? como.falla : '';
  return (
    <>
      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => void tocar()}>
        {esperando ? 'Dejar de grabar' : como === 'grabada' ? 'Grabar otra' : 'Grabar etiqueta NFC'}
      </button>
      <p className="be-nota" role="status">
        {dice}
      </p>
    </>
  );
}
