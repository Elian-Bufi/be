'use client';

/**
 * Lo que se abre desde cualquier pantalla: buscar, invitar a alguien, pedir un vínculo y lo que espera una respuesta. Las ventanas son
 * del marco (`ventanas.tsx`): así están a mano en todos lados, también con Ctrl K, y ninguna pantalla las arma por su cuenta.
 * - **Una puede abrirse arriba de otra:** al cerrarla se vuelve a la de abajo, que sigue donde estaba.
 * - Al ir a otra página se cierran todas.
 */
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { UnaInvitacion } from '../invitar/lectura';

export type Abierta =
  | { readonly que: 'buscar' }
  /** `como`: una ya mandada, para hacer otra igual. Si todavía estaba en pie, la reemplaza. */
  | { readonly que: 'invitar'; readonly como?: UnaInvitacion }
  | { readonly que: 'pedir' }
  /** A quién le falta la primera sesión. */
  | { readonly que: 'primera' }
  /** `enLoAnterior`: en lo que ya se contestó. */
  | { readonly que: 'esperan'; readonly enLoAnterior?: boolean };

interface Abrir {
  /** Con otra abierta, va arriba. */
  readonly abrir: (cual: Abierta) => void;
  /** En lugar de la que se está mirando. */
  readonly cambiarPor: (cual: Abierta) => void;
  readonly cerrar: () => void;
  readonly cerrarTodas: () => void;
}
const NADA = () => {};
const Contexto = createContext<Abrir>({ abrir: NADA, cambiarPor: NADA, cerrar: NADA, cerrarTodas: NADA });
type UnaDeLaPila = { readonly n: number; readonly cual: Abierta };
const LaPila = createContext<readonly UnaDeLaPila[]>([]);

export const useAbrir = (): Abrir => useContext(Contexto);
export const useLasAbiertas = (): readonly UnaDeLaPila[] => useContext(LaPila);

export function ProveedorDeLoQueSeAbre({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const [pila, setPila] = useState<readonly UnaDeLaPila[]>([]);
  useEffect(() => setPila((p) => (p.length > 0 ? [] : p)), [ruta]);
  const abrir = useMemo<Abrir>(() => {
    const arriba = (p: readonly UnaDeLaPila[], cual: Abierta): readonly UnaDeLaPila[] => [...p, { n: (p.at(-1)?.n ?? 0) + 1, cual }];
    return {
      // Un doble clic, o Ctrl K con el buscador abierto, vale por uno.
      abrir: (cual) => setPila((p) => (p.at(-1)?.cual.que === cual.que ? p : arriba(p, cual))),
      cambiarPor: (cual) => setPila((p) => [...p.slice(0, -1), { n: (p.at(-1)?.n ?? 0) + 1, cual }]),
      cerrar: () => setPila((p) => p.slice(0, -1)),
      cerrarTodas: () => setPila([]),
    };
  }, []);
  return (
    <Contexto value={abrir}>
      <LaPila value={pila}>{children}</LaPila>
    </Contexto>
  );
}
