/**
 * Cuenta › Mis datos: el perfil propio leído, uno solo para las dos secciones que lo guardan («Tu nombre» y «Datos para tus
 * profesionales»). Cada guardado es una versión nueva del perfil y la API pide la versión sobre la que se escribe
 * (`expectedVersion`): si cada sección tuviera su propia lectura, guardar el nombre y después el teléfono (o al revés)
 * mandaría una versión vieja y la API respondería 409 «Tus datos cambiaron en otro lugar», aunque nadie los haya cambiado.
 * Acá, lo que devuelve un guardado pasa a ser el perfil de las dos.
 * - Una lectura que vuelve después de un guardado más nuevo no lo pisa: gana lo último que pasó.
 * Lógica pura, sin React Native: la pantalla se suscribe con `useSyncExternalStore`. Se prueba en Node.
 */
import type { PerfilPropio, Resultado } from '@be/domain';

export type CargaDelPerfil = { readonly tipo: 'cargando' } | { readonly tipo: 'listo'; readonly datos: PerfilPropio } | { readonly tipo: 'error'; readonly sinConexion: boolean };

export interface PerfilCompartido {
  /** Lo que se ve ahora: el mismo objeto hasta que algo cambie (para `useSyncExternalStore`). */
  leer(): CargaDelPerfil;
  /** Vuelve a leer el perfil. Devuelve lo leído, o `null` si no se pudo o si mientras tanto llegó algo más nuevo. */
  cargar(): Promise<PerfilPropio | null>;
  /** El perfil que devolvió un guardado: la versión sobre la que escribe el próximo, desde cualquiera de las secciones. */
  adoptar(datos: PerfilPropio): void;
  suscribir(avisar: () => void): () => void;
}

export function crearPerfilCompartido(
  consultar: () => Promise<Resultado<{ readonly data: PerfilPropio }>>,
  sesionPerdida: (r: Resultado<unknown>) => boolean,
): PerfilCompartido {
  let carga: CargaDelPerfil = { tipo: 'cargando' };
  // Cada lectura o guardado adoptado suma uno: una lectura vieja que vuelve tarde no pisa lo más nuevo.
  let turno = 0;
  const oyentes = new Set<() => void>();
  const poner = (nueva: CargaDelPerfil) => {
    carga = nueva;
    for (const avisar of oyentes) avisar();
  };
  return {
    leer: () => carga,
    async cargar() {
      const mio = ++turno;
      poner({ tipo: 'cargando' });
      const r = await consultar();
      if (mio !== turno) return null;
      if (sesionPerdida(r)) return null;
      if (r.ok) {
        poner({ tipo: 'listo', datos: r.datos.data });
        return r.datos.data;
      }
      poner({ tipo: 'error', sinConexion: r.tipo === 'RED' });
      return null;
    },
    adoptar(datos) {
      turno++;
      poner({ tipo: 'listo', datos });
    },
    suscribir(avisar) {
      oyentes.add(avisar);
      return () => {
        oyentes.delete(avisar);
      };
    },
  };
}
