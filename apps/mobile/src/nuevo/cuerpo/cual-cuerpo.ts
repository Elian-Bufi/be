/**
 * Qué cuerpo hace los ejercicios: el mismo que Evolución dibuja para esa persona (DL-208). Manda el sexo del perfil; si no
 * contestó, el de las fórmulas de sus mediciones, y recién ahí se leen, una sola vez por sesión. Si contestó «Prefiero no
 * decirlo», la figura que haya elegido, y si no, ninguna (`movimiento.ts`). `null` mientras se averigua:
 * mejor la foto un instante más que un cuerpo que después cambia.
 */
import { tomasDelPeriodo, type Resultado, type SexoDeLaLamina } from '@be/domain';
import { useEffect, useState } from 'react';
import { api } from '../../api';
import { sexoDeLasFormulas } from '../../figura-de-la-persona';
import { useFiguraElegida } from '../../figura-elegida-en-el-telefono';
import { resumenDe } from '../../serie-de-la-medida';
import { leerMiAnio } from '../evolucion/anio';
import { useSexoDelPerfil } from '../evolucion/sexo-del-perfil';
import { cuerpoDe, type CualCuerpo } from './movimiento';

let leido: { readonly token: string; readonly sexo: Promise<SexoDeLaLamina | null> } | null = null;

function deLasMediciones(token: string): Promise<SexoDeLaLamina | null> {
  if (leido?.token === token) return leido.sexo;
  const sexo = leerMiAnio(api, token)
    .then((r) => (r.ok ? sexoDeLasFormulas([...tomasDelPeriodo(r.datos)].reverse().flatMap((t) => resumenDe(r.datos, t.evaluacionId) ?? [])) : null))
    .catch(() => null);
  leido = { token, sexo };
  return sexo;
}

export function useCualCuerpo(token: string, sesionPerdida: (r: Resultado<unknown>) => boolean): CualCuerpo | null {
  const { sexoDelPerfil } = useSexoDelPerfil(token, sesionPerdida);
  const [deLaToma, setDeLaToma] = useState<SexoDeLaLamina | null | undefined>(undefined);
  const elegida = useFiguraElegida();
  const hayQueLeer = sexoDelPerfil === null;
  useEffect(() => {
    if (!hayQueLeer) return;
    let vigente = true;
    void deLasMediciones(token).then((s) => {
      if (vigente) setDeLaToma(s);
    });
    return () => {
      vigente = false;
    };
  }, [hayQueLeer, token]);
  return cuerpoDe(sexoDelPerfil, hayQueLeer ? deLaToma : null, elegida);
}

/** Si se dibuja sin cuerpo: la foto del ejercicio y los nombres de los músculos. */
export const useSinCuerpo = (token: string, sesionPerdida: (r: Resultado<unknown>) => boolean): boolean => useCualCuerpo(token, sesionPerdida) === 'ninguno';
