'use client';

/**
 * Los alimentos: el catálogo entero, los que cargaste vos, y traer uno por su código de barras. Todo sale de operaciones que ya
 * existían (API-NUT-13-BUSQUEDA, API-ALI-01 a 04, API-INT-NUT-01 a 03); los favoritos los lleva `habituales.ts`.
 * - **El catálogo se lee entero una vez por sesión,** de a páginas, con lo mismo que lee el de ejercicios
 *   (`catalogo-en-la-sesion.ts`): el mapa los muestra todos y se filtra en el navegador.
 * - Nada se adelanta: la pantalla cambia recién cuando la API contesta que quedó.
 * - **De los tuyos manda tu lista,** que se vuelve a leer cada vez que se entra. Lo que se carga, se corrige o se retira queda ahí
 *   con lo que devolvió la API: no hace falta volver a pedir todo el catálogo.
 */
import {
  COPY_INTEGRACIONES,
  COPY_MIS_ALIMENTOS,
  enOrdenAlfabetico,
  todasLasPaginas,
  type AlimentoPropio,
  type CandidatoDeAlimento,
  type Composicion,
  type ElementoEncontrado,
  type GrupoDeAlimento,
  type MedidaCasera,
  type ResolverCandidatoDeAlimentoRequest,
} from '@be/domain';
import { useCallback } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api } from '../../../lib/api';
import { esIncierto, mensajeDeFallo, useClaveDeIntento } from '../../../lib/intento';
import { catalogoDeLaSesion, invalidarElCatalogo } from '../../pro/advisees/training/catalogo-en-la-sesion';
import type { Terminada } from './estante';
import { esDeLaApi, QUEDO, useGuardar, type Quedo } from './guardar';
import type { NoSePudo } from './habituales';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

export interface ElCatalogo {
  /** Por orden alfabético. */
  readonly alimentos: readonly ElementoEncontrado[];
  /** Falso si la lectura se cortó a mitad: hay más de los que se ven. */
  readonly completo: boolean;
}

const TODOS = 'todos';
const catalogo = estanteDeLaApi<ElCatalogo>(1);
const tuyos = estanteDeLaApi<readonly AlimentoPropio[]>(1);
const conOtroNombre = estanteDeLaApi<readonly ElementoEncontrado[]>(1);
alSalirDeLaSesion(() => {
  catalogo.olvidar();
  tuyos.olvidar();
  conOtroNombre.olvidar();
});

// ─── Leer ─────────────────────────────────────────────────────────────────────────────────────

/** Va al lado del de ejercicios en la memoria de la pestaña, con otra clave. */
const claveDelCatalogo = (token: string): string => `alimentos|${token}`;

async function leerElCatalogo(token: string, sesionPerdida: SesionPerdida): Promise<Terminada<ElCatalogo, PorQueNo> | null> {
  let motivo: PorQueNo = 'OTRO';
  const r = await catalogoDeLaSesion<ElementoEncontrado>(
    claveDelCatalogo(token),
    async (cursor) => {
      const p = await api.paginaDelCatalogoDeAlimentos(token, cursor);
      if (sesionPerdida(p)) return { ok: false, motivo: '', sesionPerdida: true };
      if (!p.ok) {
        motivo = porQueNo(p);
        return { ok: false, motivo };
      }
      return { ok: true, data: p.datos.data, hasMore: p.datos.page.hasMore, nextCursor: p.datos.page.nextCursor ?? null };
    },
    enOrdenAlfabetico,
  );
  if (r.tipo === 'sesion-perdida') return null;
  return r.tipo === 'lista' ? { tipo: 'lista', valor: { alimentos: r.ejercicios, completo: r.completo } } : { tipo: 'falla', motivo };
}

export function useElCatalogoDeAlimentos(token: string, sesionPerdida: SesionPerdida) {
  const leer = useCallback(() => leerElCatalogo(token, sesionPerdida), [token, sesionPerdida]);
  return useDelEstante<ElCatalogo, PorQueNo>(catalogo, TODOS, leer, 'de-nuevo');
}

/** Los que cargaste a mano, también los retirados. */
export function useTusAlimentos(token: string, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const r = await todasLasPaginas((f) => api.alimentosPropios(token, f.cursor));
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, sesionPerdida]);
  return useDelEstante<readonly AlimentoPropio[], PorQueNo>(tuyos, TODOS, leer, 'de-nuevo');
}

/**
 * Los que en BE se llaman de otra manera («aguacate») o se le parecen: esos nombres no vienen con el catálogo, los sabe la API. Con
 * `texto` en `null` (algo se encontró por su nombre, o todavía se está escribiendo), no pide nada.
 */
export function useAlimentosConOtroNombre(token: string, texto: string | null, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const r = await api.buscarEnCatalogo(token, texto ?? '');
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, texto, sesionPerdida]);
  return useDelEstante<readonly ElementoEncontrado[], PorQueNo>(conOtroNombre, texto, leer);
}

// ─── Los tuyos: cargar, corregir, retirar ─────────────────────────────────────────────────────

const loQueHay = (): readonly AlimentoPropio[] => {
  const hay = tuyos.ver(TODOS);
  return hay?.tipo === 'lista' ? hay.valor : [];
};
const conEste = (este: AlimentoPropio): readonly AlimentoPropio[] => loQueHay().map((x) => (x.catalogItemId === este.catalogItemId ? este : x));
/** La lista entera otra vez, después de algo que cambió. Si no se puede, queda la que había. */
async function volverALeerLosTuyos(token: string) {
  const dejar = tuyos.paraDejar();
  const r = await todasLasPaginas((f) => api.alimentosPropios(token, f.cursor));
  if (r.ok) dejar(TODOS, r.datos.data);
  return r;
}

/** Lo que se escribe de un alimento, ya leído. */
export interface LoQueSeCarga {
  readonly nombre: string;
  readonly composicion: Composicion;
  readonly grupo: GrupoDeAlimento | null;
  readonly medidas: readonly MedidaCasera[];
}
/** Uno que ya está en BE. `seVe`: la lista que se tiene ya lo trae; si no, no hay cómo abrirlo todavía. */
export interface ElNuevo {
  readonly catalogItemId: string;
  readonly seVe: boolean;
}

export function useCargarUno(token: string, sesionPerdida: SesionPerdida) {
  const { guardando, guardar } = useGuardar();
  const intento = useClaveDeIntento();
  const cargar = useCallback(
    (lo: LoQueSeCarga) =>
      guardar(async (): Promise<ElNuevo | NoSePudo | null> => {
        const pedido = { name: lo.nombre, itemType: 'FOOD' as const, composition: lo.composicion, ...(lo.grupo ? { group: lo.grupo } : {}), ...(lo.medidas.length > 0 ? { householdMeasures: [...lo.medidas] } : {}) };
        const r = await api.crearElementoDeCatalogo(token, pedido, intento.actual(JSON.stringify(pedido)));
        intento.registrar(r);
        if (sesionPerdida(r)) return null;
        if (!r.ok) return { noSePudo: esDeLaApi(r, 'ACTION_FORBIDDEN') ? COPY_MIS_ALIMENTOS.soloNutricion : mensajeDeFallo(r) };
        // Con la lista al día antes de abrirlo, el nuevo se ve entero, con su versión.
        const lista = await volverALeerLosTuyos(token);
        if (sesionPerdida(lista)) return null;
        return { catalogItemId: r.datos.data.catalogItemId, seVe: lista.ok };
      }),
    [token, sesionPerdida, guardar, intento],
  );
  return { guardando, cargar };
}

export function useCorregirUno(token: string, sesionPerdida: SesionPerdida) {
  const { guardando, guardar } = useGuardar();
  const intento = useClaveDeIntento();
  /** Las medidas van siempre: una lista vacía las quita. Devuelve cómo quedó, con su versión. */
  const corregir = useCallback(
    (propio: AlimentoPropio, lo: LoQueSeCarga) =>
      guardar(async (): Promise<{ readonly como: AlimentoPropio } | NoSePudo | null> => {
        const pedido = { expectedVersion: propio.version, name: lo.nombre, composition: lo.composicion, ...(lo.grupo ? { group: lo.grupo } : {}), householdMeasures: [...lo.medidas] };
        const dejar = tuyos.paraDejar();
        const r = await api.corregirAlimento(token, propio.catalogItemId, pedido, intento.actual(JSON.stringify(pedido)));
        intento.registrar(r);
        if (sesionPerdida(r)) return null;
        if (esDeLaApi(r, 'VERSION_CONFLICT', 'INVALID_STATE_TRANSITION')) {
          void volverALeerLosTuyos(token);
          return { noSePudo: COPY_MIS_ALIMENTOS.cambioMientras };
        }
        if (!r.ok) return { noSePudo: mensajeDeFallo(r) };
        dejar(TODOS, conEste(r.datos.data));
        return { como: r.datos.data };
      }),
    [token, sesionPerdida, guardar, intento],
  );
  return { guardando, corregir };
}

export function useRetirarUno(token: string, sesionPerdida: SesionPerdida) {
  const { guardando, guardar } = useGuardar();
  const intento = useClaveDeIntento();
  const retirar = useCallback(
    (propio: AlimentoPropio) =>
      guardar(async (): Promise<Quedo | NoSePudo | null> => {
        const dejar = tuyos.paraDejar();
        const r = await api.retirarAlimento(token, propio.catalogItemId, { expectedVersion: propio.version }, intento.actual(`${propio.catalogItemId}|${propio.version}`));
        intento.registrar(r);
        if (sesionPerdida(r)) return null;
        if (esDeLaApi(r, 'VERSION_CONFLICT')) {
          void volverALeerLosTuyos(token);
          return { noSePudo: COPY_MIS_ALIMENTOS.cambioMientras };
        }
        if (!r.ok) return { noSePudo: mensajeDeFallo(r) };
        dejar(TODOS, conEste(r.datos.data));
        return QUEDO;
      }),
    [token, sesionPerdida, guardar, intento],
  );
  return { guardando, retirar };
}

// ─── Traer uno por su código de barras ────────────────────────────────────────────────────────

/** Lo que se decide de un candidato: `IMPORT` con los valores ya revisados, o `REJECT`. */
export type Decision = ResolverCandidatoDeAlimentoRequest;
/** Dónde está lo que no se aceptó: el nombre, la base o un valor. */
export type Donde = 'nombre' | 'base' | 'energyKcal' | 'proteinG' | 'carbohydrateG' | 'fatG';
export type NoSeTrajo =
  /** Open Food Facts no contesta: se puede cargar a mano. */
  | { readonly por: 'CAIDO' | 'NO_EXISTE' | 'OTRO' | 'CERRADO'; readonly noSePudo: string }
  | { readonly por: 'VALORES'; readonly noSePudo: string; readonly donde: Readonly<Partial<Record<Donde, string>>> }
  /** No se sabe si quedó: solo se puede reintentar la misma decisión, con la misma clave (09:253-262). */
  | { readonly por: 'INCIERTO'; readonly noSePudo: string };

const NOMBRE_DEL_VALOR = { energyKcal: 'las calorías', proteinG: 'las proteínas', carbohydrateG: 'los carbohidratos', fatG: 'las grasas' } as const;
/** Lo que la API no aceptó de lo revisado, en el campo donde está. */
function dondeFalta(issues: readonly { readonly code: string; readonly path: string }[]): Partial<Record<Donde, string>> {
  const donde: Partial<Record<Donde, string>> = {};
  for (const { code, path } of issues) {
    const campo = path.replace('reviewedContent.', '').replace('composition.', '');
    if (campo === 'name') donde.nombre = code === 'TOO_BIG' ? COPY_INTEGRACIONES.nombreLargo : 'Falta el nombre del alimento.';
    else if (campo === 'referenceAmount') donde.base = COPY_INTEGRACIONES.faltaLaBase;
    else if (campo in NOMBRE_DEL_VALOR) donde[campo as keyof typeof NOMBRE_DEL_VALOR] = `Faltan ${NOMBRE_DEL_VALOR[campo as keyof typeof NOMBRE_DEL_VALOR]}: completalos o rechazá el alimento.`;
  }
  return donde;
}

export function useTraerPorCodigo(token: string, sesionPerdida: SesionPerdida) {
  const { guardando: esperando, guardar: esperar } = useGuardar();
  const deConsultar = useClaveDeIntento();
  const deDecidir = useClaveDeIntento();
  const consultar = useCallback(
    (codigo: string) =>
      esperar(async (): Promise<{ readonly candidato: CandidatoDeAlimento } | NoSeTrajo | null> => {
        const r = await api.crearCandidatoDeAlimento(token, codigo, deConsultar.actual(codigo));
        deConsultar.registrar(r);
        if (sesionPerdida(r)) return null;
        if (r.ok) return { candidato: r.datos.data };
        if (esDeLaApi(r, 'DEPENDENCY_UNAVAILABLE')) return { por: 'CAIDO', noSePudo: COPY_INTEGRACIONES.proveedorCaidoAlimento };
        if (esDeLaApi(r, 'IMPORT_SOURCE_NOT_FOUND')) return { por: 'NO_EXISTE', noSePudo: COPY_INTEGRACIONES.noEncontradoAlimento };
        return { por: 'OTRO', noSePudo: mensajeDeFallo(r) };
      }),
    [token, sesionPerdida, esperar, deConsultar],
  );
  /** Uno recién traído es de todos y no está entre los tuyos: se suma al catálogo que se tiene, con un solo pedido. */
  const sumarlo = useCallback(
    async (catalogItemId: string): Promise<boolean> => {
      invalidarElCatalogo(claveDelCatalogo(token));
      const dejar = catalogo.paraDejar();
      const r = await api.consultarAlimentos(token, [catalogItemId]);
      const hay = catalogo.ver(TODOS);
      if (sesionPerdida(r) || !r.ok || hay?.tipo !== 'lista') return false;
      const [este] = r.datos.data;
      if (!este) return false;
      const { retired: _, ...nuevo } = este;
      dejar(TODOS, { ...hay.valor, alimentos: enOrdenAlfabetico([...hay.valor.alimentos.filter((a) => a.catalogItemId !== catalogItemId), nuevo]) });
      return true;
    },
    [token, sesionPerdida],
  );
  /** Con `nuevo` en `null`: se rechazó, y no quedó nada en el catálogo. */
  const decidir = useCallback(
    (candidateId: string, decision: Decision) =>
      esperar(async (): Promise<{ readonly nuevo: ElNuevo | null } | NoSeTrajo | null> => {
        const r = await api.resolverCandidatoDeAlimento(token, candidateId, decision, deDecidir.actual(JSON.stringify([candidateId, decision])));
        deDecidir.registrar(r);
        if (sesionPerdida(r)) return null;
        if (r.ok) {
          const { catalogItem, existingCatalogItem } = r.datos.data;
          const id = existingCatalogItem?.catalogItemId ?? catalogItem?.catalogItemId;
          if (decision.decision === 'REJECT' || !id) return { nuevo: null };
          return { nuevo: { catalogItemId: id, seVe: await sumarlo(id) } };
        }
        if (esIncierto(r)) return { por: 'INCIERTO', noSePudo: COPY_INTEGRACIONES.resultadoIncierto };
        if (esDeLaApi(r, 'IMPORT_CANDIDATE_NOT_RESOLVABLE')) return { por: 'CERRADO', noSePudo: COPY_INTEGRACIONES.noResoluble };
        const donde = r.tipo === 'API' && esDeLaApi(r, 'REVIEWED_CONTENT_INVALID', 'VALIDATION_FAILED') ? dondeFalta(r.issues) : {};
        if (Object.keys(donde).length > 0) return { por: 'VALORES', noSePudo: COPY_INTEGRACIONES.faltaCompletar, donde };
        return { por: 'OTRO', noSePudo: mensajeDeFallo(r) };
      }),
    [token, sesionPerdida, esperar, deDecidir, sumarlo],
  );
  return { esperando, consultar, decidir };
}
