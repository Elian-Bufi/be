'use client';

/**
 * Registrar la primera sesión: primero la evaluación y después, con quien ya entrena, sus 1RM. Si la conexión se corta, reintentar no
 * deja dos (`datos/altas.ts`): lo que quedó en duda se confirma con su misma clave.
 */
import type { CrearEvaluacionDeEntrenamientoRequest, SumarUnoRMRequest } from '@be/domain';
import { useState } from 'react';
import { api, nuevaClaveDeIdempotencia } from '../../../../../../lib/api';
import { esIncierto, mensajeDeFallo } from '../../../../../../lib/intento';
import { altasDeCadaPersona, useAlta } from '../../../../datos/altas';
import { insistir } from '../../../../datos/guardar';
import { olvidarSusEvaluacionesDeEntrenamiento } from '../../../../datos/para-entrenar';
import { porQueNo } from '../../../../datos/usar-estante';
import { useFicha } from '../../usar-ficha';
import { laEvaluacion, losUnoRM } from './guardado';
import type { Sesion } from './sesion';

const altas = altasDeCadaPersona<CrearEvaluacionDeEntrenamientoRequest>();
interface Falta {
  readonly que: SumarUnoRMRequest;
  readonly clave: string;
}

/** `conLoDeAntes`: quedó la que se había mandado antes de un corte, y no lo que ahora está anotado. */
export function useRegistrar(alQuedar: (quedo: { readonly conLoDeAntes: boolean }) => void) {
  const { token, id, hoy, sesionPerdida, avisarSinAcceso } = useFicha();
  const registrar = useAlta(altas, id);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<{ readonly texto: string; readonly duda: boolean } | null>(null);
  /** La evaluación ya quedó; estos 1RM, todavía no. */
  const [faltan, setFaltan] = useState<readonly Falta[] | null>(null);

  const mandarLosUnoRM = async (van: readonly Falta[]): Promise<void> => {
    const quedan: Falta[] = [];
    for (const f of van) {
      const r = await insistir(() => api.sumarUnoRM(token, id, f.que, f.clave));
      if (sesionPerdida(r)) return;
      if (!r.ok) quedan.push(f);
    }
    setEnviando(false);
    if (quedan.length === 0) return alQuedar({ conLoDeAntes: false });
    setFaltan(quedan);
    setError({ texto: `La sesión quedó registrada, pero falta guardar ${quedan.length === 1 ? 'uno' : quedan.length} de sus 1RM. Reintentá.`, duda: false });
  };

  const mandar = async (sesion: Sesion): Promise<void> => {
    if (enviando) return;
    setError(null);
    if (faltan) {
      setEnviando(true);
      return mandarLosUnoRM(faltan);
    }
    const cuerpo = laEvaluacion(sesion, new Date().toISOString());
    if (!cuerpo) return;
    setEnviando(true);
    const { r, conLoDeAntes } = await registrar(JSON.stringify([cuerpo.assessment, cuerpo.professionalNotes, cuerpo.context]), cuerpo, (lo, clave) => api.crearEvaluacionDeEntrenamiento(token, id, lo, clave));
    if (sesionPerdida(r)) return;
    if (!r.ok) {
      setEnviando(false);
      if (porQueNo(r) === 'NO_ESTA') return avisarSinAcceso();
      return setError({ texto: mensajeDeFallo(r), duda: esIncierto(r) });
    }
    olvidarSusEvaluacionesDeEntrenamiento();
    if (conLoDeAntes) {
      setEnviando(false);
      return alQuedar({ conLoDeAntes });
    }
    await mandarLosUnoRM(losUnoRM(sesion, hoy).map((que) => ({ que, clave: nuevaClaveDeIdempotencia() })));
  };
  return { enviando, error, olvidarElError: () => setError(null), yaQuedo: faltan !== null, mandar };
}
