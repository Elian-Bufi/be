'use client';

/**
 * Registrar la primera sesión: primero la evaluación y después, con quien ya entrena, sus 1RM.
 *
 * Desde que se manda hasta que se sabe que quedó todo, lo que se mandó no cambia: queda guardado con su clave, fuera de la ventana, y la
 * sesión no se edita. Así, después de un corte o de cerrar, reintentar confirma eso mismo: ni quedan dos, ni se pierde un 1RM.
 */
import { COPY, type CrearEvaluacionDeEntrenamientoRequest, type SumarUnoRMRequest } from '@be/domain';
import { useState } from 'react';
import { alSalirDeLaSesion } from '../../../../../../lib/al-salir-de-la-sesion';
import { api, nuevaClaveDeIdempotencia, type Resultado } from '../../../../../../lib/api';
import { esIncierto, mensajeDeFallo } from '../../../../../../lib/intento';
import { noAclara } from '../../../../datos/guardar';
import { olvidarSusEvaluacionesDeEntrenamiento } from '../../../../datos/para-entrenar';
import { enviosSinRepetir } from '../../../../datos/una-vez';
import { porQueNo } from '../../../../datos/usar-estante';
import { useFicha } from '../../usar-ficha';
import { laEvaluacion, losUnoRM } from './guardado';
import type { Sesion } from './sesion';

/** Lo que se mandó y todavía no quedó entero. */
interface Mandada {
  readonly cuerpo: CrearEvaluacionDeEntrenamientoRequest;
  /** La evaluación ya quedó; faltan estos 1RM. */
  readonly quedo: boolean;
  readonly unoRM: readonly SumarUnoRMRequest[];
}
const mandadas = new Map<string, Mandada>();
const envios = enviosSinRepetir<Resultado<unknown>>(nuevaClaveDeIdempotencia, { esIncierto, noAclara });
alSalirDeLaSesion(() => {
  mandadas.clear();
  envios.olvidar();
});
const loQueFalta = ({ quedo, unoRM }: Mandada): string => (quedo ? `La sesión quedó registrada, pero falta guardar ${unoRM.length === 1 ? 'uno' : unoRM.length} de sus 1RM.` : `${COPY.resultadoIncierto} Hasta saberlo, la sesión no se cambia.`);

export function useRegistrar(alQuedar: () => void) {
  const { token, id, hoy, sesionPerdida, avisarSinAcceso } = useFicha();
  const [mandada, setMandada] = useState<Mandada | null>(() => mandadas.get(id) ?? null);
  const [enviando, setEnviando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);
  const dejar = (m: Mandada | null): void => {
    if (m) mandadas.set(id, m);
    else mandadas.delete(id);
    setMandada(m);
  };

  const mandar = async (sesion: Sesion): Promise<void> => {
    if (enviando) return;
    const cuerpo = mandada?.cuerpo ?? laEvaluacion(sesion, new Date().toISOString());
    if (!cuerpo) return;
    let va: Mandada = mandada ?? { cuerpo, quedo: false, unoRM: losUnoRM(sesion, hoy) };
    setFallo(null);
    setEnviando(true);
    if (!va.quedo) {
      const { r, enDuda } = await envios.mandar(`${id} evaluacion`, (clave) => api.crearEvaluacionDeEntrenamiento(token, id, cuerpo, clave));
      if (sesionPerdida(r)) return;
      if (!r.ok) {
        setEnviando(false);
        dejar(enDuda ? va : null);
        if (porQueNo(r) === 'NO_ESTA') return avisarSinAcceso();
        return enDuda ? undefined : setFallo(mensajeDeFallo(r));
      }
      olvidarSusEvaluacionesDeEntrenamiento();
      va = { ...va, quedo: true };
      dejar(va);
    }
    const quedan: SumarUnoRMRequest[] = [];
    for (const que of va.unoRM) {
      const { r } = await envios.mandar(`${id} ${que.exerciseId}`, (clave) => api.sumarUnoRM(token, id, que, clave));
      if (sesionPerdida(r)) return;
      if (!r.ok) quedan.push(que);
    }
    setEnviando(false);
    if (quedan.length > 0) return dejar({ ...va, unoRM: quedan });
    dejar(null);
    alQuedar();
  };
  return {
    enviando,
    /** Lo que falta saber o guardar, o por qué no se pudo. */
    error: mandada && !enviando ? loQueFalta(mandada) : fallo,
    olvidarElError: mandada ? undefined : () => setFallo(null),
    /** Se mandó y falta algo: la sesión no se cambia. */
    aMedias: mandada !== null,
    /** Solo faltan 1RM: se puede terminar sin ellos. */
    terminarSinLosUnoRM: mandada?.quedo
      ? () => {
          dejar(null);
          alQuedar();
        }
      : null,
    mandar,
  };
}
