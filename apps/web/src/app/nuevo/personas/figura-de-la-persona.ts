'use client';

/**
 * La figura de una persona. Manda la que elige el profesional en Antropometría, que vale para toda su ficha mientras dure la sesión en
 * esta pestaña y no se guarda en ningún lado; después, la que la persona dijo en su perfil; y si no contestó, la de las ecuaciones con que
 * se calculó su última toma, lo mismo que hace Antropometría (`useFigura`). «Prefiero no decirlo» se respeta: ahí no se deduce nada.
 */
import { fechaCivil, tramosDeLasTomas, type SexoDeLaLamina } from '@be/domain';
import { useCallback, useSyncExternalStore } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api } from '../../../lib/api';
import { figuraDelSexo } from '../../pro/advisees/anthropometry/figura-del-sexo';
import type { TableroDeUnaPersona } from '../datos/personas';
import { estanteDeLaApi, porQueNo, useDelEstante, type SesionPerdida } from '../datos/usar-estante';
import { figuraDeLosMetodos } from './ficha/antropometria/lectura';

const elegidas = new Map<string, SexoDeLaLamina>();
/** La que dicen las ecuaciones de cada toma: con saberla una vez alcanza. */
const deLasTomas = estanteDeLaApi<SexoDeLaLamina | null>(1);
const atentos = new Set<() => void>();
const avisar = () => atentos.forEach((a) => a());
alSalirDeLaSesion(() => {
  elegidas.clear();
  deLasTomas.olvidar();
  avisar();
});

export function elegirSuFigura(id: string, sexo: SexoDeLaLamina): void {
  elegidas.set(id, sexo);
  avisar();
}

const atender = (a: () => void) => {
  atentos.add(a);
  return () => void atentos.delete(a);
};
const ninguna = () => null;

export function useFiguraElegida(id: string): SexoDeLaLamina | null {
  return useSyncExternalStore(
    atender,
    useCallback(() => elegidas.get(id) ?? null, [id]),
    ninguna,
  );
}

/** `leyendo`: todavía no se sabe, y en un momento sí. `null`: nada lo dice. */
export function useFiguraDeLaPersona({ token, id, zona, sesionPerdida }: { token: string; id: string; zona: string; sesionPerdida: SesionPerdida }, tablero: TableroDeUnaPersona | null): SexoDeLaLamina | 'leyendo' | null {
  const elegida = useFiguraElegida(id);
  const declaro = tablero?.adviseeProfile?.sex ?? null;
  const toma = tablero?.domains.anthropometry.available ? (tablero.domains.anthropometry.summary?.lastEvaluation ?? null) : null;
  const dia = toma ? fechaCivil(toma.occurredAt, zona) : null;
  const leer = useCallback(async () => {
    const [tramo] = dia ? tramosDeLasTomas([dia], dia, 1).tramos : [];
    if (!tramo) return { tipo: 'lista', valor: null } as const;
    const r = await api.evolucionAntropometrica(token, id, { periodStart: tramo.desde, periodEnd: tramo.hasta });
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: figuraDeLosMetodos([r.datos.data]) } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, id, dia, sesionPerdida]);
  const haceFalta = tablero !== null && elegida === null && declaro === null && toma !== null;
  const { lectura } = useDelEstante(deLasTomas, haceFalta ? toma.evaluationId : null, leer);
  if (elegida) return elegida;
  if (!tablero) return 'leyendo';
  if (!haceFalta) return figuraDelSexo(declaro);
  return lectura.tipo === 'cargando' ? 'leyendo' : lectura.tipo === 'lista' ? lectura.valor : null;
}
