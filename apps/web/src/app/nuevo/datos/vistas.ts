'use client';

/**
 * Las vistas de General que guardás, y con cuál se abre cada persona (API-GRF-01 a 07). En BE se llaman enfoques: los mismos que se
 * arman y se eligen en la versión anterior.
 * - **Una vista guarda qué se mira y nunca un dato.** Abrirla vuelve a pedir cada lectura, con el permiso de ese momento.
 * - **Es una sola aunque se use con varias personas:** cambiarla la cambia para todas.
 * - **Un corte no deja dos iguales** (`una-vez.ts`): el reintento manda lo mismo con la misma clave.
 */
import type { ContenidoDelEnfoque, EleccionDeEnfoque, Enfoque } from '@be/domain';
import { useCallback, useMemo } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api, nuevaClaveDeIdempotencia, type Resultado } from '../../../lib/api';
import { ClavesPorPedido } from '../../../lib/clave-de-intento';
import { esIncierto, mensajeDeFallo } from '../../../lib/intento';
import type { DeQuien } from './contexto';
import type { EnElEstante } from './estante';
import { conLaDuda, esDeLaApi, insistir, mandarOAclarar, QUEDO, SIN_SABER_SI_QUEDO, useGuardar, type Quedo } from './guardar';
import type { NoSePudo } from './habituales';
import { altasSinRepetir } from './una-vez';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo } from './usar-estante';

const TODAS = 'todas';
const vistas = estanteDeLaApi<readonly Enfoque[]>(1);
/** La de cada persona; `null`, si se abre con la de siempre. */
const elecciones = estanteDeLaApi<EleccionDeEnfoque | null>(1);

interface Nueva {
  readonly name: string;
  readonly content: ContenidoDelEnfoque;
}
const laMisma = (a: Nueva, b: Nueva): boolean => JSON.stringify(a) === JSON.stringify(b);
const altas = altasSinRepetir<Nueva>(nuevaClaveDeIdempotencia, laMisma);
let bajas = new ClavesPorPedido(nuevaClaveDeIdempotencia);
alSalirDeLaSesion(() => {
  vistas.olvidar();
  elecciones.olvidar();
  altas.olvidar();
  bajas = new ClavesPorPedido(nuevaClaveDeIdempotencia);
});

const CAMBIO = 'Cambió en otra pestaña. Fijate cómo quedó y probá de nuevo.';
const YA_NO_ESTA = 'Esa vista ya no está: se borró en otra pestaña.';
function porQueNoQuedo(r: Resultado<unknown>): string {
  if (esDeLaApi(r, 'TOO_MANY_SETS')) return 'Llegaste a las 50 vistas guardadas. Borrá alguna para guardar otra.';
  if (esDeLaApi(r, 'VERSION_CONFLICT', 'RESOURCE_CONFLICT')) return CAMBIO;
  if (esDeLaApi(r, 'RESOURCE_NOT_FOUND')) return YA_NO_ESTA;
  return mensajeDeFallo(r);
}

export interface LasVistas {
  readonly guardadas: EnElEstante<readonly Enfoque[], PorQueNo>;
  /** Con cuál se abre esta persona: `undefined`, todavía no se sabe; `null`, con la de siempre. */
  readonly eleccion: EleccionDeEnfoque | null | undefined;
  /** Por qué no se sabe qué vistas hay, o con cuál se abre. */
  readonly falla: PorQueNo | null;
  readonly releer: () => void;
  readonly guardando: boolean;
  /** `ventana`: desde cuál se guarda. `conLoDeAntes`: quedó la que se había mandado antes de un corte, y no la de ahora. */
  readonly crear: (name: string, content: ContenidoDelEnfoque, ventana: object) => Promise<{ readonly quedo: Enfoque; readonly conLoDeAntes: boolean } | NoSePudo | null>;
  readonly reemplazar: (v: Pick<Enfoque, 'setId' | 'version'>, name: string, content: ContenidoDelEnfoque) => Promise<{ readonly quedo: Enfoque } | NoSePudo | null>;
  readonly borrar: (setId: string) => Promise<Quedo | NoSePudo | null>;
  /** Que esta persona se abra con esa. */
  readonly abrirCon: (setId: string) => Promise<Quedo | NoSePudo | null>;
  /** Que se abra con la de siempre. */
  readonly abrirConLaDeSiempre: () => Promise<Quedo | NoSePudo | null>;
}

export function useVistas({ token, id, sesionPerdida }: DeQuien): LasVistas {
  const { guardando, guardar } = useGuardar();
  const leer = useCallback(async () => {
    const r = await api.listarEnfoques(token);
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, sesionPerdida]);
  const leerLaSuya = useCallback(async () => {
    const r = await api.leerEleccionesDeEnfoque(token, id);
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data.find((e) => e.scope === 'PERSON') ?? null } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, id, sesionPerdida]);
  const { lectura: guardadas, releer: releerTodas } = useDelEstante<readonly Enfoque[], PorQueNo>(vistas, TODAS, leer, 'de-nuevo');
  const { lectura: laSuya, releer: releerLaSuya } = useDelEstante<EleccionDeEnfoque | null, PorQueNo>(elecciones, id, leerLaSuya, 'de-nuevo');
  // Sin saber con cuál se abre, se abre con la de siempre: no se deja a nadie esperando por esto.
  const eleccion = laSuya.tipo === 'cargando' ? undefined : laSuya.tipo === 'lista' ? laSuya.valor : null;
  const falla = guardadas.tipo === 'falla' ? guardadas.motivo : laSuya.tipo === 'falla' ? laSuya.motivo : null;
  const releer = useCallback(() => {
    releerTodas(true);
    releerLaSuya(true);
  }, [releerTodas, releerLaSuya]);

  /** Lo que se hace después de cada cambio: si no quedó, se vuelve a leer, así lo que dice el aviso es lo que se ve. */
  const noQuedo = useCallback(
    (r: Resultado<unknown>, texto = porQueNoQuedo(r)): NoSePudo | null => {
      if (sesionPerdida(r)) return null;
      releer();
      return conLaDuda(r, texto);
    },
    [sesionPerdida, releer],
  );
  /** Con cuál se abre, para cambiarla: si no se había podido leer se lee ahora. Mandar el cambio sin saberlo chocaría siempre. */
  const laDeAhora = useCallback(async (): Promise<{ readonly es: EleccionDeEnfoque | null } | { readonly no: NoSePudo | null }> => {
    const hay = elecciones.ver(id);
    if (hay?.tipo === 'lista') return { es: hay.valor };
    const r = await api.leerEleccionesDeEnfoque(token, id);
    return r.ok ? { es: r.datos.data.find((e) => e.scope === 'PERSON') ?? null } : { no: noQuedo(r, mensajeDeFallo(r)) };
  }, [token, id, noQuedo]);
  const crear = useCallback<LasVistas['crear']>(
    (name, content, ventana) =>
      guardar(async () => {
        const nueva: Nueva = { name, content };
        const yaSeVe = (otra: Nueva): boolean => {
          const hay = vistas.ver(TODAS);
          return hay?.tipo === 'lista' && hay.valor.some((v) => v.name === otra.name);
        };
        const { r, mando, enDuda } = await mandarOAclarar(altas, nueva, ventana, laMisma, (lo, clave) => api.crearEnfoque(token, lo, clave), yaSeVe);
        if (!r.ok) {
          const no = noQuedo(r, enDuda ? SIN_SABER_SI_QUEDO : undefined);
          return no && { ...no, enDuda };
        }
        const quedo = r.datos.data;
        vistas.retocar(TODAS, (hay) => [quedo, ...hay.filter((v) => v.setId !== quedo.setId)]);
        return { quedo, conLoDeAntes: !laMisma(mando, nueva) };
      }),
    [token, guardar, noQuedo],
  );
  const reemplazar = useCallback<LasVistas['reemplazar']>(
    (v, name, content) =>
      guardar(async () => {
        const r = await api.reemplazarEnfoque(token, v.setId, { expectedVersion: v.version, name, content });
        if (!r.ok) return noQuedo(r);
        const quedo = r.datos.data;
        vistas.retocar(TODAS, (hay) => hay.map((x) => (x.setId === quedo.setId ? quedo : x)));
        return { quedo };
      }),
    [token, guardar, noQuedo],
  );
  const borrar = useCallback<LasVistas['borrar']>(
    (setId) =>
      guardar(async () => {
        const clave = bajas.actual(setId);
        const r = await insistir(() => api.borrarEnfoque(token, setId, clave));
        bajas.registrar(setId, { ok: r.ok, incierto: esIncierto(r) });
        // Si ya no estaba, quedó como se quería.
        if (!r.ok && !esDeLaApi(r, 'RESOURCE_NOT_FOUND')) return noQuedo(r);
        vistas.retocar(TODAS, (hay) => hay.filter((v) => v.setId !== setId));
        // Con ella se van las elecciones: también las de otras personas que ya se hayan abierto.
        elecciones.retocar(id, (e) => (e?.set.setId === setId ? null : e));
        releer();
        return QUEDO;
      }),
    [token, id, guardar, noQuedo, releer],
  );
  const abrirCon = useCallback<LasVistas['abrirCon']>(
    (setId) =>
      guardar(async () => {
        const ahora = await laDeAhora();
        if ('no' in ahora) return ahora.no;
        const dejar = elecciones.paraDejar();
        const r = await api.elegirEnfoque(token, id, { scope: 'PERSON', setId, expectedVersion: ahora.es?.version ?? null });
        if (!r.ok) return noQuedo(r);
        dejar(id, r.datos.data);
        releerTodas(true);
        return QUEDO;
      }),
    [token, id, guardar, noQuedo, laDeAhora, releerTodas],
  );
  const abrirConLaDeSiempre = useCallback<LasVistas['abrirConLaDeSiempre']>(
    () =>
      guardar(async () => {
        const ahora = await laDeAhora();
        if ('no' in ahora) return ahora.no;
        const actual = ahora.es;
        if (!actual) return QUEDO;
        const dejar = elecciones.paraDejar();
        const clave = bajas.actual(actual.choiceId);
        const r = await insistir(() => api.quitarEleccionDeEnfoque(token, id, actual.choiceId, clave));
        bajas.registrar(actual.choiceId, { ok: r.ok, incierto: esIncierto(r) });
        if (!r.ok && !esDeLaApi(r, 'RESOURCE_NOT_FOUND')) return noQuedo(r);
        dejar(id, null);
        releerTodas(true);
        return QUEDO;
      }),
    [token, id, guardar, noQuedo, laDeAhora, releerTodas],
  );
  return useMemo(() => ({ guardadas, eleccion, falla, releer, guardando, crear, reemplazar, borrar, abrirCon, abrirConLaDeSiempre }), [guardadas, eleccion, falla, releer, guardando, crear, reemplazar, borrar, abrirCon, abrirConLaDeSiempre]);
}
