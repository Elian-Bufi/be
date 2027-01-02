'use client';

/**
 * Los gimnasios que administrás y sus máquinas (API-MAQ-01 a 06, DL-272). La pantalla cambia recién cuando BE contesta que quedó, y
 * lo que se crea no se repite si se corta la conexión (`una-vez.ts`).
 */
import type { CambiarGimnasioRequest, CambiarMaquinaRequest, Gimnasio, Maquina, MaquinaNueva, MaquinasDelGimnasio } from '@be/domain';
import { useCallback, useState } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api, nuevaClaveDeIdempotencia, type Resultado } from '../../../lib/api';
import { esIncierto, mensajeDeFallo } from '../../../lib/intento';
import { esDeLaApi, insistir, mandarOAclarar, SIN_SABER_SI_QUEDO, useGuardar } from './guardar';
import type { NoSePudo } from './habituales';
import type { Estante } from './estante';
import { altasSinRepetir } from './una-vez';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

const TODOS = 'todos';
const gimnasios = estanteDeLaApi<readonly Gimnasio[]>(1);
const maquinas = estanteDeLaApi<MaquinasDelGimnasio>(2);
interface Sumadas {
  readonly gymId: string;
  readonly machines: readonly MaquinaNueva[];
}
const esLaMismaTanda = (a: Sumadas, b: Sumadas): boolean => JSON.stringify(a) === JSON.stringify(b);
const altasDeGimnasio = altasSinRepetir<string>(nuevaClaveDeIdempotencia, (a, b) => a === b);
const altasDeMaquinas = altasSinRepetir<Sumadas>(nuevaClaveDeIdempotencia, esLaMismaTanda);
alSalirDeLaSesion(() => {
  gimnasios.olvidar();
  maquinas.olvidar();
  altasDeGimnasio.olvidar();
  altasDeMaquinas.olvidar();
});

/** Suma a lo que hay lo que devolvió un cambio. Se toma antes de mandarlo: una lectura que venía en camino no lo pisa. */
function paraCambiar<V>(estante: Estante<V, PorQueNo>, clave: string): (como: (hay: V) => V) => void {
  const dejar = estante.paraDejar();
  return (como) => {
    const hay = estante.ver(clave);
    if (hay?.tipo === 'lista') dejar(clave, como(hay.valor));
  };
}

export function useTusGimnasios(token: string, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const r = await api.listarGimnasios(token);
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, sesionPerdida]);
  return useDelEstante<readonly Gimnasio[], PorQueNo>(gimnasios, TODOS, leer, 'de-nuevo');
}

export function useSusMaquinas(token: string, gymId: string | null, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const r = await api.consultarGimnasio(token, gymId ?? '');
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, gymId, sesionPerdida]);
  return useDelEstante<MaquinasDelGimnasio, PorQueNo>(maquinas, gymId, leer, 'de-nuevo');
}

/** Para un cambio: repetirlo da lo mismo, así que alcanza con mandarlo otra vez. */
const SIN_SABER_SI_CAMBIO = 'No pudimos confirmar si quedó. Reintentá.';
const noSePudo = (r: Resultado<unknown>, enDuda: boolean, sinSaber = SIN_SABER_SI_QUEDO): NoSePudo => ({
  noSePudo: enDuda ? sinSaber : esDeLaApi(r, 'EXERCISE_REFERENCE_INVALID') ? 'Uno de los ejercicios ya no está en el catálogo. Sacalo y probá de nuevo.' : mensajeDeFallo(r),
  enDuda,
});

/** Todo lo que se cambia, de a uno. Cada una devuelve lo que quedó, por qué no se pudo, o `null`: la sesión se perdió, o ya había un cambio viajando. */
export function useCambiarGimnasios(token: string, sesionPerdida: SesionPerdida) {
  const { guardando, deAUno: guardar } = useGuardar();
  const [ventana] = useState<object>(() => ({}));

  const crear = useCallback(
    (nombre: string) =>
      guardar(async (): Promise<Gimnasio | NoSePudo | null> => {
        const enLaLista = paraCambiar(gimnasios, TODOS);
        const { r, enDuda } = await mandarOAclarar(altasDeGimnasio, nombre, ventana, (a, b) => a === b, (n, clave) => api.crearGimnasio(token, n, clave));
        if (sesionPerdida(r)) return null;
        if (!r.ok) return noSePudo(r, enDuda);
        const nuevo = r.datos.data;
        enLaLista((hay) => (hay.some((g) => g.gymId === nuevo.gymId) ? hay : [...hay, nuevo]));
        return nuevo;
      }),
    [token, sesionPerdida, guardar, ventana],
  );

  /** El nombre, o si quien escanea ve el plano: va solo lo que cambia. */
  const cambiarGimnasio = useCallback(
    (gymId: string, como: CambiarGimnasioRequest) =>
      guardar(async (): Promise<Gimnasio | NoSePudo | null> => {
        const enLaLista = paraCambiar(gimnasios, TODOS);
        const enEl = paraCambiar(maquinas, gymId);
        const r = await insistir(() => api.cambiarGimnasio(token, gymId, como));
        if (sesionPerdida(r)) return null;
        if (!r.ok) return noSePudo(r, esIncierto(r), SIN_SABER_SI_CAMBIO);
        const { name, floorPlanForScanners } = r.datos.data;
        enLaLista((hay) => hay.map((g) => (g.gymId === gymId ? { ...g, name, floorPlanForScanners } : g)));
        enEl((g) => ({ ...g, name, floorPlanForScanners }));
        return r.datos.data;
      }),
    [token, sesionPerdida, guardar],
  );

  const sumar = useCallback(
    (gymId: string, nuevas: readonly MaquinaNueva[]) =>
      guardar(async (): Promise<readonly Maquina[] | NoSePudo | null> => {
        const enEl = paraCambiar(maquinas, gymId);
        const { r, enDuda } = await mandarOAclarar(altasDeMaquinas, { gymId, machines: nuevas }, ventana, esLaMismaTanda, (lo, clave) => api.sumarMaquinas(token, lo.gymId, { machines: [...lo.machines] }, clave));
        if (sesionPerdida(r)) return null;
        if (!r.ok) return noSePudo(r, enDuda);
        const sumadas = r.datos.data;
        const son = new Set(sumadas.map((m) => m.machineId));
        enEl((g) => {
          const items = [...g.items.filter((m) => !son.has(m.machineId)), ...sumadas];
          return { ...g, items, machines: items.filter((m) => m.state === 'ACTIVE').length };
        });
        return sumadas;
      }),
    [token, sesionPerdida, guardar, ventana],
  );

  const cambiar = useCallback(
    (gymId: string, machineId: string, como: CambiarMaquinaRequest) =>
      guardar(async (): Promise<Maquina | NoSePudo | null> => {
        const enEl = paraCambiar(maquinas, gymId);
        const r = await insistir(() => api.cambiarMaquina(token, gymId, machineId, como));
        if (sesionPerdida(r)) return null;
        if (!r.ok) return noSePudo(r, esIncierto(r), SIN_SABER_SI_CAMBIO);
        const quedo = r.datos.data;
        enEl((g) => {
          const items = g.items.map((m) => (m.machineId === machineId ? quedo : m));
          return { ...g, items, machines: items.filter((m) => m.state === 'ACTIVE').length };
        });
        return quedo;
      }),
    [token, sesionPerdida, guardar],
  );
  return { guardando, crear, cambiarGimnasio, sumar, cambiar };
}
