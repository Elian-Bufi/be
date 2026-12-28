'use client';

/**
 * Un paso del acceso: se escribe algo, se manda y la API dice si vale. Lo que se hace con cada respuesta es lo mismo en todos
 * (`app/admin/acceso.tsx`, con las mismas reglas):
 * - **Un código que no vale** va en el campo, con cuántos intentos quedan. Si era el último, la sesión se cierra y la entrada lo dice.
 * - **Sin respuesta,** el código puede haberse aceptado: antes de pedir otro, se pregunta.
 * - **Un paso que ya no corresponde** (la configuración venció, otra pestaña lo hizo) vuelve a leer en qué está la sesión.
 */
import { COPY, COPY_ADMINISTRACION, type ResultadoAdministrativo } from '@be/domain';
import { useRef, useState, type FormEvent } from 'react';
import { apiAdministrativa } from '../../../../lib/api-administrativa';
import { useAdministracion } from '../../../../lib/sesion-administrativa';

const A = COPY_ADMINISTRACION;

export interface NoValio {
  /** Lo que se escribió no vale. */
  readonly campo?: string;
  readonly falla?: string;
  /** El autenticador quedó bloqueado: entra un código de recuperación. */
  readonly bloqueado?: boolean;
}

function useQueHacerConLaRespuesta() {
  const { sesion, olvidar, revisar, segundoFactor } = useAdministracion();
  /** El último «te quedan N intentos»: si quedaba uno, la sesión se cerró por eso. */
  const quedaban = useRef<number | null>(null);
  const token = sesion?.token ?? null;

  /** Si al preguntar resulta que el paso ya estaba dado. */
  async function yaEstaba(): Promise<boolean> {
    if (!token) return false;
    const r = await apiAdministrativa.estadoDeLaSesion(token);
    if (!r.ok) {
      revisar(r);
      return false;
    }
    segundoFactor(r.datos.data.secondFactor);
    return r.datos.data.secondFactor.state === 'VERIFIED';
  }

  return async (r: Extract<ResultadoAdministrativo<unknown>, { ok: false }>, siYaNoCorresponde: string): Promise<NoValio | null> => {
    if (r.tipo === 'RED') return (await yaEstaba()) ? null : { falla: COPY.resultadoIncierto };
    switch (r.codigo) {
      case 'SECOND_FACTOR_INVALID':
      case 'INCORPORATION_CODE_INVALID': {
        const quedan = r.intentosRestantes ?? 0;
        quedaban.current = r.intentosRestantes ?? null;
        return { campo: r.codigo === 'SECOND_FACTOR_INVALID' ? A.segundoFactor.invalido(quedan) : [A.configuracion.incorporacionInvalida, quedan > 0 ? A.segundoFactor.intentosRestantes(quedan) : ''].join(' ').trim() };
      }
      case 'SECOND_FACTOR_LOCKED':
        return { falla: A.segundoFactor.bloqueado, bloqueado: true };
      case 'SESSION_REVOKED':
        olvidar(quedaban.current === 1 ? 'intentos' : null);
        return null;
    }
    if (revisar(r)) return null;
    switch (r.codigo) {
      case 'INVALID_CREDENTIALS':
        return { campo: A.seguridad.contrasenaIncorrecta };
      case 'RATE_LIMITED':
        return { falla: A.segundoFactor.demasiadosIntentos };
      case 'ADMINISTRATION_NOT_AVAILABLE':
        return { falla: A.entrada.noConfigurada };
      case 'INVALID_STATE_TRANSITION':
        await yaEstaba();
        return { falla: siYaNoCorresponde };
      default:
        return { falla: COPY.noDisponible };
    }
  };
}

/**
 * `forma`: por qué lo escrito no se puede mandar, o `null` si se puede. `alValer` recibe lo que contestó la API; `alFallar`, si hace
 * falta algo más que decirlo.
 */
export function useUnPaso<T>({
  forma,
  mandar,
  alValer,
  alFallar,
  siYaNoCorresponde = COPY.noDisponible,
}: {
  forma: (escrito: string) => string | null;
  mandar: (token: string, escrito: string) => Promise<ResultadoAdministrativo<T>>;
  alValer: (datos: T) => void;
  alFallar?: (n: NoValio) => void;
  siYaNoCorresponde?: string;
}) {
  const { sesion } = useAdministracion();
  const queHacer = useQueHacerConLaRespuesta();
  const campo = useRef<HTMLInputElement>(null);
  const [escrito, setEscrito] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [falla, setFalla] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const noValio = (texto: string) => {
    setError(texto);
    campo.current?.focus();
  };
  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando || !sesion) return;
    setFalla(null);
    const mal = forma(escrito);
    if (mal) return noValio(mal);
    setError(null);
    setEnviando(true);
    const r = await mandar(sesion.token, escrito);
    const n = r.ok ? null : await queHacer(r, siYaNoCorresponde);
    setEnviando(false);
    if (r.ok) {
      setEscrito('');
      return alValer(r.datos);
    }
    if (!n) return;
    alFallar?.(n);
    if (n.falla) setFalla(n.falla);
    if (n.campo) {
      setEscrito('');
      noValio(n.campo);
    }
  }
  /** Lo que se pide es otra cosa: se empieza de cero. */
  const deNuevo = () => {
    setEscrito('');
    setError(null);
    setFalla(null);
  };
  return { campo, escrito, escribir: setEscrito, error, falla, enviando, enviar, deNuevo };
}
