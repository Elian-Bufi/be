/**
 * Lo que se mira de la mesa vive en su dirección: la fase, la sesión y qué hay al costado. Recargar o mandar el enlace abre lo mismo.
 * Las posiciones van desde uno, como se leen; lo que la dirección pide y no está cae en lo más cercano.
 */
import type { Bloques } from './borrador';
import { lugarQueHay } from './cambios';
import type { Lugar } from './historia';

/** Lo del costado. Cada parte suma el suyo. */
export const LADOS = ['almanaque', 'musculos'] as const;
export type Lado = (typeof LADOS)[number];

type Parametros = { readonly get: (nombre: string) => string | null };

const posicion = (v: string | null): number => (v && /^\d{1,3}$/.test(v) ? Math.max(0, Number(v) - 1) : 0);

export const lugarPedido = (p: Parametros, bloques: Bloques): Lugar => lugarQueHay(bloques, { fase: posicion(p.get('fase')), micro: posicion(p.get('semana')), sesion: posicion(p.get('sesion')) });

export const ladoPedido = (p: Parametros): Lado => LADOS.find((l) => l === p.get('lado')) ?? LADOS[0];

/** La misma dirección con otro lugar. Lo primero no se escribe: es como se entra. */
export function conElLugar(ahora: URLSearchParams, l: Lugar): string {
  const p = new URLSearchParams(ahora);
  const poner = (nombre: string, n: number | null) => (n ? p.set(nombre, String(n + 1)) : p.delete(nombre));
  poner('fase', l.fase);
  poner('semana', l.micro);
  poner('sesion', l.sesion);
  return `?${p.toString()}`;
}

/** La misma dirección, con el borrador que se abrió: recargar lo vuelve a abrir. Lo que se miraba del anterior no vale. */
export function conElPlan(ahora: URLSearchParams, planId: string | null): string {
  const p = new URLSearchParams(ahora);
  for (const x of ['fase', 'semana', 'sesion', 'plan']) p.delete(x);
  if (planId) p.set('plan', planId);
  return `?${p.toString()}`;
}
