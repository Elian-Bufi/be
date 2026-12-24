'use client';

/**
 * El resultado de lo que se acaba de hacer, abajo de la pantalla y sin mover nada (`components/ayuda.tsx`). Puede traer la
 * forma de deshacerlo: entonces no se va solo, para que alcance el tiempo de leerlo y tocarlo.
 */
import { useCallback, useEffect, useState } from 'react';
import { AvisoFlotante } from '../../../components/ayuda';
import { tomarAvisoPara } from '../../../lib/aviso-al-llegar';

export interface AvisoDeLaPagina {
  readonly texto: string;
  readonly accion?: { readonly texto: string; readonly alTocar: () => void };
}

/** El aviso de una página: el que dejó quien la abrió (`lib/aviso-al-llegar.ts`) y los que va dando ella. */
export function useAviso(ruta: string) {
  const [aviso, avisar] = useState<AvisoDeLaPagina | null>(null);
  useEffect(() => {
    const llegada = tomarAvisoPara(ruta);
    if (llegada) avisar({ texto: llegada });
  }, [ruta]);
  return { aviso, avisar, cerrar: useCallback(() => avisar(null), []) };
}

export function Aviso({ aviso, alCerrar }: { aviso: AvisoDeLaPagina | null; alCerrar: () => void }) {
  if (!aviso) return null;
  const { accion } = aviso;
  return (
    <AvisoFlotante key={aviso.texto} onCerrar={alCerrar} seQueda={!!accion}>
      <p>{aviso.texto}</p>
      {accion ? (
        <button
          type="button"
          className="be-boton be-boton--secundario be-boton--compacto"
          onClick={() => {
            alCerrar();
            accion.alTocar();
          }}
        >
          {accion.texto}
        </button>
      ) : null}
    </AvisoFlotante>
  );
}
