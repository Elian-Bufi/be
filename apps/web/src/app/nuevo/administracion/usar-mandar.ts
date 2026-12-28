'use client';

/**
 * Mandar un cambio en Administración. Lo comparten todas sus ventanas:
 * - **Uno por vez,** y el mismo pedido va siempre con la misma clave: si la respuesta no llegó, se manda otra vez igual y BE no lo
 *   hace dos veces. Con algo distinto escrito, es otro pedido.
 * - **Si no se sabe si quedó,** se dice eso y no «no se pudo».
 * - Devuelve `null` si se perdió la sesión: la página ya está yendo a la entrada (`usar-pedir.tsx`).
 */
import { COPY, type ResultadoAdministrativo } from '@be/domain';
import { useCallback, useEffect, useRef, useState } from 'react';
import { esIncierto, useClaveDeIntento } from '../../../lib/intento';
import { useGuardar } from '../datos/guardar';
import { insistirSi } from '../datos/una-vez';
import { usePedir } from './usar-pedir';

type NoSeHizo = Extract<ResultadoAdministrativo<unknown>, { ok: false }>;

export function useMandar() {
  const pedir = usePedir();
  const clave = useClaveDeIntento();
  const { guardando: mandando, guardar } = useGuardar();
  /** `que`: todo lo que se manda. De ahí sale si es el mismo pedido u otro. */
  const mandar = useCallback(
    <T>(que: unknown, hacer: (token: string, clave: string) => Promise<ResultadoAdministrativo<T>>) =>
      guardar(async () => {
        const conEsta = clave.actual(JSON.stringify(que));
        const r = await insistirSi(
          () => pedir((token) => hacer(token, conEsta)),
          (x) => x !== null && esIncierto(x),
        );
        if (r) clave.registrar(r);
        return r;
      }),
    [pedir, clave, guardar],
  );
  return { mandando, mandar };
}

export const SIN_SABER = 'No pudimos confirmar si quedó. Reintentá: si ya estaba, no se hace dos veces.';

/** Lo que se dice cuando no se hizo y no hay nada mejor que decir. */
export function porQueNoSeHizo(r: NoSeHizo): string {
  if (esIncierto(r)) return SIN_SABER;
  return r.tipo === 'API' && r.codigo === 'RATE_LIMITED' ? COPY.demasiadosIntentos : COPY.noDisponible;
}

/** Los errores de un formulario, cada uno en su campo. Al marcarlos, el foco va al primero. */
export function useErrores<K extends string>() {
  const formulario = useRef<HTMLFormElement>(null);
  const [errores, setErrores] = useState<Partial<Record<K, string>>>({});
  const [vez, setVez] = useState(0);
  useEffect(() => {
    if (vez > 0) formulario.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [vez]);
  /** Devuelve si había alguno. */
  const marcar = useCallback((nuevos: Partial<Record<K, string>>): boolean => {
    setErrores(nuevos);
    const hay = Object.values(nuevos).some(Boolean);
    if (hay) setVez((v) => v + 1);
    return hay;
  }, []);
  return { formulario, errores, marcar };
}

/**
 * Lo que está abierto, aunque ya no esté en la lista: otra persona lo pudo resolver mientras tanto, y la ventana no se puede ir con lo
 * que se estaba escribiendo. Al mandarlo, BE dice cómo quedó.
 */
export function useElUltimo<T>(id: string, ahora: T | undefined): T | undefined {
  const [ultimo, setUltimo] = useState<{ readonly id: string; readonly valor: T } | null>(null);
  if (ahora !== undefined && (ultimo?.id !== id || ultimo.valor !== ahora)) setUltimo({ id, valor: ahora });
  return ahora ?? (ultimo?.id === id ? ultimo.valor : undefined);
}
