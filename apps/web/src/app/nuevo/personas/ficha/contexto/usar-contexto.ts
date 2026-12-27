'use client';

/**
 * Si el contexto está abierto y en qué parte. Lo tiene el marco, así que sigue abierto al pasar de una pestaña a otra.
 * - **Alt + C** lo abre y lo cierra, también mientras se escribe (`pro/advisees/contexto/panel-de-contexto.ts`); con una ventana encima, no.
 * - **Recargar no lo cierra,** y al abrir la ficha de otra persona empieza cerrado: abrirlo lee datos de salud, y eso lo decide quien mira.
 *   Lo que se guarda en la pestaña del navegador es de quién era y la parte: ningún dato.
 * - **La dirección puede traerlo abierto** (`?contexto=pedidos`), para llegar desde afuera. Vale una vez.
 */
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { alSalirDeLaSesion } from '../../../../../lib/al-salir-de-la-sesion';
import { esAtajoDelPanel } from '../../../../pro/advisees/contexto/panel-de-contexto';
import { EN_LA_DIRECCION, esVistaDelContexto, type VistaDelContexto } from '../cabeza/que-abrir';

const CLAVE = 'be-contexto-de-la-ficha';
alSalirDeLaSesion(() => {
  try {
    window.sessionStorage.removeItem(CLAVE);
  } catch {
    // Sin almacenamiento no había nada guardado.
  }
});

interface Guardado {
  readonly id: string;
  readonly ver: VistaDelContexto;
  readonly abierto: boolean;
}

function leerLoGuardado(): Guardado | null {
  try {
    const g = JSON.parse(window.sessionStorage.getItem(CLAVE) ?? 'null') as Partial<Guardado> | null;
    return g && typeof g.id === 'string' && esVistaDelContexto(g.ver ?? null) ? { id: g.id, ver: g.ver!, abierto: g.abierto === true } : null;
  } catch {
    return null;
  }
}

export interface ElContexto {
  /** `null`, cerrado. */
  readonly ver: VistaDelContexto | null;
  readonly abrir: (ver?: VistaDelContexto) => void;
  /** Cuántas veces se lo abrió a mano: en cero quedó abierto de antes, y el foco no se mueve. */
  readonly pedido: number;
  readonly cerrar: () => void;
}

export function useContexto(id: string): ElContexto {
  const pedida = useSearchParams().get(EN_LA_DIRECCION);
  const [abierto, setAbierto] = useState(false);
  const [ver, setVer] = useState<VistaDelContexto>('respuestas');
  const [pedido, setPedido] = useState(0);

  useEffect(() => {
    const g = leerLoGuardado();
    if (g) setVer(g.ver);
    if (g?.id === id && g.abierto) setAbierto(true);
  }, [id]);
  useEffect(() => {
    if (!esVistaDelContexto(pedida)) return;
    setVer(pedida);
    setAbierto(true);
  }, [pedida]);
  const guardar = useCallback(
    (queda: Omit<Guardado, 'id'>) => {
      setAbierto(queda.abierto);
      setVer(queda.ver);
      try {
        window.sessionStorage.setItem(CLAVE, JSON.stringify({ id, ...queda }));
      } catch {
        // Sin almacenamiento, al recargar empieza cerrado.
      }
    },
    [id],
  );
  const abrir = useCallback(
    (otra?: VistaDelContexto) => {
      guardar({ ver: otra ?? ver, abierto: true });
      setPedido((n) => n + 1);
    },
    [guardar, ver],
  );
  const cerrar = useCallback(() => guardar({ ver, abierto: false }), [guardar, ver]);

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.repeat || !esAtajoDelPanel(e) || document.querySelector('dialog[open]')) return;
      e.preventDefault();
      if (abierto) cerrar();
      else abrir();
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [abierto, abrir, cerrar]);

  return useMemo(() => ({ ver: abierto ? ver : null, abrir, cerrar, pedido }), [abierto, ver, abrir, cerrar, pedido]);
}
