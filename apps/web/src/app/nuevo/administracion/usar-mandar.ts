'use client';

/**
 * Mandar un cambio en Administración. Lo comparten todas sus ventanas:
 * - **Uno por vez.** Si la respuesta no llegó, se manda otra vez igual y BE no lo hace dos veces (`envio.ts`).
 * - **Si no se sabe si quedó,** se dice eso y no «no se pudo», y lo escrito espera quieto (`quieto`): reintentar manda lo mismo.
 * - Devuelve `null` si se perdió la sesión: la página ya está yendo a la entrada (`usar-pedir.tsx`).
 */
import { COPY, type ResultadoAdministrativo } from '@be/domain';
import { useCallback, useEffect, useRef, useState } from 'react';
import { nuevaClaveDeIdempotencia } from '../../../lib/api';
import { esIncierto } from '../../../lib/intento';
import { noAclara, useGuardar } from '../datos/guardar';
import { unEnvioPorVez } from './envio';
import { usePedir } from './usar-pedir';

type NoSeHizo = Extract<ResultadoAdministrativo<unknown>, { ok: false }>;

type Respuesta = ResultadoAdministrativo<unknown> | null;
/** La conexión se cortó, y lo que contestó después el servicio no dice si aquello quedó. */
const SIN_RESPUESTA = { ok: false, tipo: 'RED' } as const;

export function useMandar({ puedeCambiar = false }: { /** Lo que se manda puede cambiar aunque lo anterior haya quedado en duda. */ puedeCambiar?: boolean } = {}) {
  const pedir = usePedir();
  const conSesion = useRef(pedir);
  useEffect(() => {
    conSesion.current = pedir;
  }, [pedir]);
  const { guardando: mandando, guardar } = useGuardar();
  const [enDuda, setEnDuda] = useState(false);
  const [envio] = useState(() =>
    unEnvioPorVez<Respuesta>({
      nuevaClave: nuevaClaveDeIdempotencia,
      pedir: (hacer) => conSesion.current(hacer as (token: string) => Promise<ResultadoAdministrativo<unknown>>),
      esIncierto: (r) => r !== null && esIncierto(r),
      noAclara: (r) => r !== null && noAclara(r),
      puedeCambiar,
    }),
  );
  /** `que`: todo lo que se manda. De ahí sale si es el mismo pedido u otro. */
  const mandar = useCallback(
    <T>(que: unknown, hacer: (token: string, clave: string) => Promise<ResultadoAdministrativo<T>>): Promise<ResultadoAdministrativo<T> | null> =>
      guardar(async () => {
        const quedo = await envio.mandar(que, hacer);
        setEnDuda(quedo.enDuda);
        return (quedo.enDuda ? SIN_RESPUESTA : quedo.r) as ResultadoAdministrativo<T> | null;
      }),
    [envio, guardar],
  );
  /** `quieto`: lo escrito no se toca, porque se está mandando o porque no se sabe si quedó. */
  return { mandando, enDuda, quieto: mandando || enDuda, mandar };
}

export const SIN_SABER = 'No pudimos confirmar si quedó. Volvé a mandarlo como está: si ya había quedado, no se hace dos veces.';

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
