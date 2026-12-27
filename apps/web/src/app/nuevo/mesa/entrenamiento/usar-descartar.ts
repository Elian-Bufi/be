'use client';

/** Descartar el borrador abierto, sobre la versión que se ve. Reintentar después de un corte manda la misma clave. */
import { useState } from 'react';
import { api } from '../../../../lib/api';
import { useClaveDeIntento } from '../../../../lib/intento';
import { resultadoDelDescarte, textoDelDescarteQueNoSeHizo } from '../../../pro/advisees/descartar-el-borrador';
import { useSigueAca } from '../../datos/usar-estante';
import { useMesa } from './contexto';

export function useDescartar() {
  const { token, sesionPerdida, borrador } = useMesa();
  const intento = useClaveDeIntento();
  const sigueAca = useSigueAca();
  const [descartando, setDescartando] = useState(false);
  /** `null`: ya no está en la pantalla. Si quedó descartado (o ya no estaba), sigue «descartando» hasta que cambie la página. */
  const descartar = async (): Promise<{ readonly listo: true } | { readonly noSePudo: string } | null> => {
    const { plan, version } = borrador.guardado;
    if (!plan) return null;
    setDescartando(true);
    const r = await api.descartarBorradorDePlanDeEntrenamiento(token, plan.planId, version, intento.actual(`${plan.planId}|${version}`));
    intento.registrar(r);
    if (!sigueAca() || sesionPerdida(r)) return null;
    const noSePudo = textoDelDescarteQueNoSeHizo(resultadoDelDescarte(r));
    if (noSePudo === null) return { listo: true };
    setDescartando(false);
    return { noSePudo };
  };
  return { descartando, descartar };
}
