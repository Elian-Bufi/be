/**
 * Las medidas del marco de la versión nueva: cuánto mide la pantalla entera, la cabecera y la barra de abajo. La primera
 * vista de Inicio llena justo el lugar que queda entre la cabecera y la barra, con el aro del tamaño que entre: por eso
 * necesita saberlo.
 *
 * Cada pieza del marco avisa su alto cuando se dibuja (`onLayout`), y quien lo necesita lo lee con `useAltoDeLaVista`. Así
 * App.tsx no cambia: el armado es el mismo para las dos versiones (`marco.ts`).
 */
import { useSyncExternalStore } from 'react';

export interface MedidasDelMarco {
  /** El alto de la raíz de la app: la pantalla entera, con las barras del sistema adentro. */
  readonly raiz: number;
  /** El alto de la cabecera, con la barra del sistema de arriba adentro. */
  readonly cabecera: number;
  /** El alto de la barra de abajo, con el área segura adentro. */
  readonly barra: number;
}

/** Lo que queda para la pantalla entre la cabecera y la barra, o `null` si todavía no se midió. */
export function altoDeLaVista(m: MedidasDelMarco): number | null {
  if (m.raiz <= 0 || m.cabecera <= 0) return null;
  return Math.max(0, m.raiz - m.cabecera - m.barra);
}

/** Un almacén de medidas, sin React: el de la app es uno solo; las pruebas arman el suyo. */
export function crearMedidasDelMarco() {
  let medidas: MedidasDelMarco = { raiz: 0, cabecera: 0, barra: 0 };
  const oyentes = new Set<() => void>();
  const fijar = (cual: keyof MedidasDelMarco, alto: number): void => {
    const valor = Math.max(0, Math.round(alto));
    if (!Number.isFinite(valor) || medidas[cual] === valor) return;
    medidas = { ...medidas, [cual]: valor };
    for (const oyente of oyentes) oyente();
  };
  return {
    medirLaRaiz: (alto: number) => fijar('raiz', alto),
    medirLaCabecera: (alto: number) => fijar('cabecera', alto),
    /**
     * La barra avisa 0 cuando se esconde con el teclado. Ese 0 no se guarda: la vista no cambia de alto porque alguien
     * abrió el teclado, y al cerrarlo la barra vuelve con la misma medida.
     */
    medirLaBarra: (alto: number) => {
      if (alto > 0) fijar('barra', alto);
    },
    /** Los destinos están al costado (una computadora): abajo no hay barra, y su lugar es del contenido. */
    sinLaBarra: () => fijar('barra', 0),
    leer: (): MedidasDelMarco => medidas,
    suscribir: (oyente: () => void) => {
      oyentes.add(oyente);
      return () => {
        oyentes.delete(oyente);
      };
    },
  };
}

export const medidasDelMarco = crearMedidasDelMarco();

/** El alto que queda para la pantalla entre la cabecera y la barra, en puntos; `null` antes de la primera medida. */
export function useAltoDeLaVista(): number | null {
  const m = useSyncExternalStore(medidasDelMarco.suscribir, medidasDelMarco.leer, medidasDelMarco.leer);
  return altoDeLaVista(m);
}
