/**
 * DL-219 (pedido de Dirección del 2026-12-03) · las fotos de perfil en la APK, sin React: lo que se pide, lo que se
 * recuerda y cuándo. Lo prueba `fotos-de-perfil.test.ts` sin teléfono.
 * - **Una lectura para varias.** Los avatares que se dibujan juntos (Perfil con tus profesionales, la cabecera) piden su
 *   foto; los pedidos del mismo momento van en una sola lectura de API-FPF-01.
 * - **Lo que no viene es «sin foto».** La API no distingue una persona sin foto de una cuya foto no te corresponde ver.
 * - **Se recuerda en el proceso, nunca en disco**, hasta un minuto antes de que venza su ruta firmada (15 minutos); «sin
 *   foto», cinco minutos; una lectura que falló, medio minuto.
 * - **Lo recién leído vale medio minuto, diga lo que diga la hora.** Con el reloj adelantado, la ruta parece vencida apenas
 *   llega: sin ese piso, cada lectura pedía otra enseguida, sin parar.
 * - La imagen se muestra con la ruta firmada de API-MED-04 directo (la APK no tiene la CSP del website).
 */
import type { FotoDePerfil, FotosDePerfilResponse } from '@be/domain';

export type EstadoDeLaFoto = { readonly tipo: 'sin-foto' } | { readonly tipo: 'cargando' } | { readonly tipo: 'lista'; readonly url: string; readonly urlGrande: string; readonly mediaId: string };

export interface DependenciasDeLasFotos {
  readonly pedir: (token: string, ids: readonly string[]) => Promise<{ readonly ok: true; readonly datos: FotosDePerfilResponse } | { readonly ok: false }>;
  readonly urlDe: (ruta: string) => string;
  readonly ahoraMs: () => number;
  /** Cuánto se espera para juntar los pedidos del mismo momento. */
  readonly esperar?: (listo: () => void) => void;
}

const POR_LECTURA = 100;
const SIN_FOTO_VALE_MS = 5 * 60_000;
const SI_FALLA_VALE_MS = 30_000;
const LO_RECIEN_LEIDO_VALE_MS = 30_000;
const MARGEN_DE_LA_RUTA_MS = 60_000;

export function crearFotosDePerfil(deps: DependenciasDeLasFotos) {
  const esperar = deps.esperar ?? ((listo: () => void) => setTimeout(listo, 20));
  const recordadas = new Map<string, { readonly foto: FotoDePerfil | null; readonly hasta: number }>();
  const pidiendo = new Set<string>();
  const pendientes = new Map<string, Set<string>>();
  const oyentes = new Set<() => void>();
  let version = 0;

  const clave = (token: string, id: string) => `${token}|${id.toLowerCase()}`;
  const avisar = () => {
    version++;
    for (const o of oyentes) o();
  };

  function vigente(token: string, id: string) {
    const e = recordadas.get(clave(token, id));
    return e && e.hasta > deps.ahoraMs() ? e : null;
  }

  async function leerLote(token: string, ids: readonly string[]) {
    const r = await deps.pedir(token, ids).catch(() => ({ ok: false }) as const);
    const ahora = deps.ahoraMs();
    const vinieron = new Map<string, FotoDePerfil>();
    if (r.ok) for (const f of r.datos.data) vinieron.set(f.identityId.toLowerCase(), f);
    for (const id of ids) {
      const foto = vinieron.get(id) ?? null;
      const venceMs = foto ? Date.parse(foto.expiresAt) : NaN;
      const hasta = foto ? Math.max(Number.isFinite(venceMs) ? venceMs - MARGEN_DE_LA_RUTA_MS : ahora, ahora + LO_RECIEN_LEIDO_VALE_MS) : ahora + (r.ok ? SIN_FOTO_VALE_MS : SI_FALLA_VALE_MS);
      recordadas.set(clave(token, id), { foto, hasta });
      pidiendo.delete(clave(token, id));
    }
    avisar();
  }

  return {
    /** Pide la foto de `id` si no está recordada ni pedida: se junta con las demás de este momento. */
    pedir(token: string, id: string): void {
      const c = clave(token, id);
      if (vigente(token, id) || pidiendo.has(c)) return;
      pidiendo.add(c);
      let lote = pendientes.get(token);
      if (lote) {
        lote.add(id.toLowerCase());
        return;
      }
      lote = new Set([id.toLowerCase()]);
      pendientes.set(token, lote);
      esperar(() => {
        pendientes.delete(token);
        const ids = [...(lote ?? [])];
        for (let i = 0; i < ids.length; i += POR_LECTURA) void leerLote(token, ids.slice(i, i + POR_LECTURA));
      });
    },
    /** Lo que hay de la foto de `id`, sin pedir nada. */
    estado(token: string, id: string): EstadoDeLaFoto {
      const e = vigente(token, id);
      if (!e) return { tipo: 'cargando' };
      if (!e.foto) return { tipo: 'sin-foto' };
      return { tipo: 'lista', url: deps.urlDe(e.foto.thumbnail), urlGrande: deps.urlDe(e.foto.medium), mediaId: e.foto.mediaId };
    },
    /** La foto de `id` cambió (la propia, al subir otra o quitarla): se vuelve a pedir. */
    olvidar(id: string): void {
      const sufijo = `|${id.toLowerCase()}`;
      for (const c of [...recordadas.keys()]) if (c.endsWith(sufijo)) recordadas.delete(c);
      avisar();
    },
    suscribir(o: () => void): () => void {
      oyentes.add(o);
      return () => {
        oyentes.delete(o);
      };
    },
    version: () => version,
  };
}

export type FotosDePerfil = ReturnType<typeof crearFotosDePerfil>;

/**
 * El recorte cuadrado del centro de una foto de `ancho` × `alto`, para cuando el selector no la recortó (un teléfono que
 * no ofrece recortar): el cuadrado del lado menor, centrado.
 */
export function cuadradoDelCentro(ancho: number, alto: number): { readonly originX: number; readonly originY: number; readonly width: number; readonly height: number } {
  const lado = Math.max(1, Math.floor(Math.min(ancho, alto)));
  return { originX: Math.floor((ancho - lado) / 2), originY: Math.floor((alto - lado) / 2), width: lado, height: lado };
}
