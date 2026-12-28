/**
 * La clave de una escritura, sin React ni red. Mientras no se sepa si llegó, el reintento sale con la misma: el servidor devuelve lo
 * que ya guardó en vez de hacerlo dos veces. Después de un corte, un «no se pudo» del servicio o un límite de pedidos tampoco
 * aclaran nada (lo primero puede haber quedado), así que la clave se conserva.
 */
import type { Resultado } from '@be/domain';

/** Sin respuesta, o con una que la UI no reconoce: no se sabe si la acción ocurrió. */
export function esIncierto(r: Resultado<unknown>): boolean {
  return !r.ok && (r.tipo === 'RED' || r.codigo === 'RESPUESTA_NO_RECONOCIDA');
}

/** El servicio contestó, pero nada de lo que se mandó: caído, o demasiados pedidos. */
export function noAclara(r: Resultado<unknown>): boolean {
  return !r.ok && r.tipo === 'API' && (r.status >= 500 || r.codigo === 'RATE_LIMITED');
}

export interface ClaveDeIntento {
  /** La clave del intento en curso; se crea al primer uso. */
  actual(): string;
  /** Después de cada respuesta: solo una que habla de lo que se mandó cierra el intento. */
  registrar(r: Resultado<unknown>): void;
  /** Quien usa la pantalla abandona el intento (cambia de decisión o cierra la confirmación). */
  descartar(): void;
}

export function crearClaveDeIntento(nuevaClave: () => string): ClaveDeIntento {
  let clave: string | null = null;
  let huboCorte = false;
  const descartar = () => {
    clave = null;
    huboCorte = false;
  };
  return {
    actual: () => (clave ??= nuevaClave()),
    registrar(r) {
      if (esIncierto(r)) huboCorte = true;
      else if (!(huboCorte && noAclara(r))) descartar();
    },
    descartar,
  };
}

interface Duda<C> {
  readonly ventana: object;
  readonly cuerpo: C;
  readonly clave: string;
}

/**
 * Anotar algo que puede repetirse el mismo día (otra actividad): el servidor no puede saber que el segundo es el primero. Si uno
 * quedó en duda, antes que nada se manda ese mismo, con su clave; ya con respuesta, lo que se cambió mientras tanto se corrige. La
 * duda vale para la ventana que lo mandó, o para otra que anota lo mismo; en otra ventana, algo distinto es otro.
 */
export function crearAltaSinRepetir<C, D>(nuevaClave: () => string, esLoMismo: (a: C, b: C) => boolean) {
  let duda: Duda<C> | null = null;
  const mandar = async (nueva: Duda<C>, crear: (cuerpo: C, clave: string) => Promise<Resultado<D>>, venia: boolean): Promise<Resultado<D>> => {
    // Desde que sale: si la ventana se cierra con el pedido en viaje, la duda queda igual.
    duda = nueva;
    const r = await crear(nueva.cuerpo, nueva.clave);
    if (!esIncierto(r) && !(venia && noAclara(r)) && duda === nueva) duda = null;
    return r;
  };
  return async (ventana: object, cuerpo: C, pedir: { readonly crear: (cuerpo: C, clave: string) => Promise<Resultado<D>>; readonly corregir: (creado: D, cuerpo: C) => Promise<Resultado<D>> }): Promise<Resultado<D>> => {
    const previa = duda;
    if (previa && (previa.ventana === ventana || esLoMismo(previa.cuerpo, cuerpo))) {
      const r = await mandar({ ...previa, ventana }, pedir.crear, true);
      const igual = JSON.stringify(previa.cuerpo) === JSON.stringify(cuerpo);
      if (duda !== null || igual) return r;
      if (r.ok) return pedir.corregir(r.datos, cuerpo);
      // Aquello no había quedado: sale lo de ahora.
    }
    return mandar({ ventana, cuerpo, clave: nuevaClave() }, pedir.crear, false);
  };
}
