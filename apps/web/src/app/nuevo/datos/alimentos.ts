'use client';

/**
 * Los alimentos: el catálogo entero, los que cargaste vos, y traer uno por su código de barras. Todo sale de operaciones que ya
 * existían (API-NUT-13-BUSQUEDA, API-ALI-01 a 04, API-INT-NUT-01 a 03); los favoritos los lleva `habituales.ts`.
 * - **El catálogo se lee entero una vez por sesión,** de a páginas, con lo mismo que lee el de ejercicios
 *   (`catalogo-en-la-sesion.ts`): el mapa los muestra todos y se filtra en el navegador.
 * - Nada se adelanta: la pantalla cambia recién cuando la API contesta que quedó.
 * - **De los tuyos manda tu lista,** que se vuelve a leer cada vez que se entra. Lo que se carga, se corrige o se retira queda ahí
 *   con lo que devolvió la API: no hace falta volver a pedir todo el catálogo.
 * - **Si se corta la conexión, se vuelve a mandar lo mismo** y, si tampoco llega, se mira qué hay en BE. Recién ahí se dice que no se
 *   sabe. Al cerrar con esa duda se vuelve a mirar.
 * - **Si mientras tanto cambió en otro lado,** se lee lo de ahora y se dice qué es: guardar de nuevo parte de eso.
 */
import {
  claveDeNombreParecido,
  COPY_INTEGRACIONES,
  COPY_MIS_ALIMENTOS,
  enOrdenAlfabetico,
  todasLasPaginas,
  type AlimentoPropio,
  type CandidatoDeAlimento,
  type ElementoEncontrado,
  type ResolverCandidatoDeAlimentoRequest,
} from '@be/domain';
import { useCallback, useState } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api, nuevaClaveDeIdempotencia, type Resultado } from '../../../lib/api';
import { esIncierto, mensajeDeFallo, useClaveDeIntento } from '../../../lib/intento';
import { catalogoDeLaSesion, invalidarElCatalogo } from '../../pro/advisees/training/catalogo-en-la-sesion';
import { cadaCuanto, enUnaFrase, loQueSeCorrige, yaEstaAsi, type LoQueSeCarga, type LoQueSeCorrige } from '../alimentos/lectura';
import type { Terminada } from './estante';
import { conLaDuda, esDeLaApi, insistir, insistirElAlta, QUEDO, SIN_SABER_SI_QUEDO, useGuardar, type Quedo } from './guardar';
import type { NoSePudo } from './habituales';
import { altasSinRepetir } from './una-vez';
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
const buscados = estanteDeLaApi<readonly ElementoEncontrado[]>(1);
/** Los que se mandaron a cargar y no se sabe si quedaron (`una-vez.ts`). `habia`: cuántos tuyos se llamaban así antes. */
const altas = altasSinRepetir<LoQueSeCarga & { readonly habia: number }>(nuevaClaveDeIdempotencia, (a, b) => a.nombre === b.nombre);
alSalirDeLaSesion(() => {
  catalogo.olvidar();
  tuyos.olvidar();
  buscados.olvidar();
  altas.olvidar();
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

/** El catálogo como está ahora en BE, aunque lo guardado siga vigente, y queda a la vista. */
async function volverALeerElCatalogo(token: string, sesionPerdida: SesionPerdida): Promise<void> {
  invalidarElCatalogo(claveDelCatalogo(token));
  const dejar = catalogo.paraDejar();
  const r = await leerElCatalogo(token, sesionPerdida);
  if (r?.tipo === 'lista') dejar(TODOS, r.valor);
}

/** Los que una búsqueda trajo y acá no estaban se suman: si BE lo encontró, la pantalla no puede decir que no está. */
function sumarAlCatalogo(filas: readonly ElementoEncontrado[]): void {
  catalogo.retocar(TODOS, (hay) => {
    const estan = new Set(hay.alimentos.map((a) => a.catalogItemId));
    const nuevos = filas.filter((a) => !estan.has(a.catalogItemId));
    return nuevos.length === 0 ? hay : { ...hay, alimentos: enOrdenAlfabetico([...hay.alimentos, ...nuevos.map((a) => ({ ...a, matchedAlternativeName: null }))]) };
  });
}

export function useElCatalogoDeAlimentos(token: string, sesionPerdida: SesionPerdida, haceFalta = true) {
  const leer = useCallback(() => leerElCatalogo(token, sesionPerdida), [token, sesionPerdida]);
  return useDelEstante<ElCatalogo, PorQueNo>(catalogo, haceFalta ? TODOS : null, leer, 'de-nuevo');
}

/** Los que cargaste a mano, también los retirados. */
export function useTusAlimentos(token: string, sesionPerdida: SesionPerdida, haceFalta = true) {
  const leer = useCallback(async () => {
    const r = await todasLasPaginas((f) => api.alimentosPropios(token, f.cursor));
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, sesionPerdida]);
  return useDelEstante<readonly AlimentoPropio[], PorQueNo>(tuyos, haceFalta ? TODOS : null, leer, 'de-nuevo');
}

/**
 * Los que encuentra BE: además del nombre que se ve sabe los otros («aguacate»), y si no hay ninguno trae lo que más se le parece. Con
 * `texto` en `null` (no hay nada escrito, o todavía se está escribiendo), no pide nada.
 */
export function useLosQueEncuentraBe(token: string, texto: string | null, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const r = await todasLasPaginas((f) => api.paginaDelCatalogoDeAlimentos(token, f.cursor ?? null, texto ?? ''));
    if (sesionPerdida(r)) return null;
    if (!r.ok) return { tipo: 'falla', motivo: porQueNo(r) } as const;
    sumarAlCatalogo(r.datos.data);
    return { tipo: 'lista', valor: r.datos.data } as const;
  }, [token, texto, sesionPerdida]);
  return useDelEstante<readonly ElementoEncontrado[], PorQueNo>(buscados, texto, leer);
}

// ─── Los tuyos: cargar, corregir, retirar ─────────────────────────────────────────────────────

const loQueHay = (): readonly AlimentoPropio[] => {
  const hay = tuyos.ver(TODOS);
  return hay?.tipo === 'lista' ? hay.valor : [];
};
const conEste = (este: AlimentoPropio): readonly AlimentoPropio[] => loQueHay().map((x) => (x.catalogItemId === este.catalogItemId ? este : x));
const cuantosSeLlaman = (nombre: string): number => loQueHay().filter((a) => claveDeNombreParecido(a.name) === claveDeNombreParecido(nombre)).length;

/** Los tuyos como están ahora en BE, y quedan a la vista. Si no se puede, queda la lista que había. */
async function volverALeerLosTuyos(token: string) {
  const dejar = tuyos.paraDejar();
  const r = await todasLasPaginas((f) => api.alimentosPropios(token, f.cursor));
  if (r.ok) dejar(TODOS, r.datos.data);
  return r;
}
/** Uno tuyo como está ahora, con la lista entera al día. */
async function volverALeerlo(token: string, catalogItemId: string) {
  const r = await volverALeerLosTuyos(token);
  return { r, ahora: r.ok ? (r.datos.data.find((a) => a.catalogItemId === catalogItemId) ?? null) : null };
}

const hayQueMirar = (r: Resultado<unknown>): boolean => esIncierto(r) || esDeLaApi(r, 'VERSION_CONFLICT', 'INVALID_STATE_TRANSITION');
/** El grupo y las medidas van solo si cambian. Una lista vacía quita las medidas; si no va ninguna, quedan las que tiene en BE. */
const comoSeCorrige = (lo: LoQueSeCorrige) => ({ name: lo.nombre, composition: lo.composicion, ...(lo.grupo ? { group: lo.grupo } : {}), ...(lo.medidas ? { householdMeasures: [...lo.medidas] } : {}) });

/** Uno que ya está en BE. `seVe`: la lista que se tiene ya lo trae; si no, no hay cómo abrirlo todavía. */
export interface ElNuevo {
  readonly catalogItemId: string;
  readonly seVe: boolean;
}
export interface Cargado extends ElNuevo {
  /** Quedó como se había escrito antes de un corte: lo que se cambió después no se pudo guardar. */
  readonly conLoDeAntes: boolean;
}

/** Volver a intentar no carga otro: después de un corte se manda lo mismo que la primera vez, y lo que se cambió mientras tanto se corrige. */
export function useCargarUno(token: string, sesionPerdida: SesionPerdida) {
  const { guardando, guardar } = useGuardar();
  /** Cuál es esta ventana, para saber si lo que quedó en duda es suyo. */
  const [ventana] = useState<object>(() => ({}));
  const cargar = useCallback(
    (lo: LoQueSeCarga) =>
      guardar(async (): Promise<Cargado | NoSePudo | null> => {
        const alta = altas.paraMandar({ ...lo, habia: cuantosSeLlaman(lo.nombre) }, ventana, (d) => cuantosSeLlaman(d.nombre) > d.habia);
        const { habia: _, ...mandado } = alta.lo;
        const pedido = {
          name: mandado.nombre,
          itemType: 'FOOD' as const,
          composition: mandado.composicion,
          ...(mandado.grupo ? { group: mandado.grupo } : {}),
          ...(mandado.medidas.length > 0 ? { householdMeasures: [...mandado.medidas] } : {}),
        };
        const { r, enDuda } = await insistirElAlta(altas, alta, (_lo, clave) => api.crearElementoDeCatalogo(token, pedido, clave));
        if (sesionPerdida(r)) return null;
        if (!r.ok) return { noSePudo: enDuda ? SIN_SABER_SI_QUEDO : esDeLaApi(r, 'ACTION_FORBIDDEN') ? COPY_MIS_ALIMENTOS.soloNutricion : mensajeDeFallo(r), enDuda };
        const { catalogItemId } = r.datos.data;
        // Con la lista al día antes de abrirlo, el nuevo se ve entero, con su versión.
        const { r: lista, ahora } = await volverALeerlo(token, catalogItemId);
        if (sesionPerdida(lista)) return null;
        if (JSON.stringify(mandado) === JSON.stringify(lo)) return { catalogItemId, seVe: ahora !== null, conLoDeAntes: false };
        if (!ahora) return { catalogItemId, seVe: false, conLoDeAntes: true };
        const correccion = { expectedVersion: ahora.version, ...comoSeCorrige(loQueSeCorrige(lo, ahora)) };
        const clave = nuevaClaveDeIdempotencia();
        const dejar = tuyos.paraDejar();
        const c = await insistir(() => api.corregirAlimento(token, catalogItemId, correccion, clave));
        if (sesionPerdida(c)) return null;
        if (c.ok) dejar(TODOS, conEste(c.datos.data));
        return { catalogItemId, seVe: true, conLoDeAntes: !c.ok };
      }),
    [token, sesionPerdida, guardar, ventana],
  );
  /** Al cerrar sin saber si quedó: si está, aparece en los tuyos. */
  const alIrse = useCallback(() => {
    if (altas.enDuda()?.ventana === ventana) void volverALeerLosTuyos(token);
  }, [token, ventana]);
  return { guardando, cargar, alIrse };
}

/** Por qué una corrección no quedó, según lo que hay ahora en BE. */
const porQueNoQuedo = (antes: AlimentoPropio, ahora: AlimentoPropio): string =>
  !ahora.available
    ? 'Mientras lo corregías se retiró en otro lado, y ya no se puede corregir. Si lo necesitás, hacé una copia.'
    : ahora.version === antes.version
      ? 'No quedó guardado: se cortó la conexión. Reintentá.'
      : `Mientras lo corregías cambió en otro lado: ahora es «${ahora.name}», versión ${ahora.versionNumber}, con ${enUnaFrase(ahora.composition)} ${cadaCuanto(ahora.composition)}. Si guardás de nuevo, queda lo que escribiste acá.`;

export function useCorregirUno(token: string, sesionPerdida: SesionPerdida) {
  const { guardando, guardar } = useGuardar();
  const intento = useClaveDeIntento();
  /**
   * Devuelve cómo quedó, con su versión; si no se pudo, cómo está ahora: guardar de nuevo parte de ahí. `abierto`: como estaba cuando
   * se empezó a corregir, para saber si el grupo y las medidas se tocaron.
   */
  const corregir = useCallback(
    (propio: AlimentoPropio, lo: LoQueSeCarga, abierto: AlimentoPropio = propio) =>
      guardar(async (): Promise<{ readonly como: AlimentoPropio } | (NoSePudo & { readonly ahora: AlimentoPropio }) | null> => {
        const cambio = loQueSeCorrige(lo, abierto);
        const pedido = { expectedVersion: propio.version, ...comoSeCorrige(cambio) };
        const clave = intento.actual(JSON.stringify([propio.catalogItemId, pedido]));
        const dejar = tuyos.paraDejar();
        const r = await insistir(() => api.corregirAlimento(token, propio.catalogItemId, pedido, clave));
        intento.registrar(r);
        if (sesionPerdida(r)) return null;
        if (r.ok) {
          dejar(TODOS, conEste(r.datos.data));
          return { como: r.datos.data };
        }
        if (!hayQueMirar(r)) return { noSePudo: mensajeDeFallo(r), ahora: propio };
        const { r: lista, ahora } = await volverALeerlo(token, propio.catalogItemId);
        if (sesionPerdida(lista)) return null;
        if (!ahora) return { ...conLaDuda(r, esIncierto(r) ? mensajeDeFallo(r) : 'Mientras lo corregías cambió en otro lado, y no pudimos leer cómo quedó. Reintentá.'), ahora: propio };
        if (!ahora.available || !yaEstaAsi(ahora, cambio)) return { noSePudo: porQueNoQuedo(propio, ahora), ahora };
        intento.descartar();
        return { como: ahora };
      }),
    [token, sesionPerdida, guardar, intento],
  );
  /** Al cerrar sin saber si quedó: lo que se ve es lo que hay. */
  const alIrse = useCallback(() => (intento.quedoIncierto() ? void volverALeerLosTuyos(token) : undefined), [token, intento]);
  return { guardando, corregir, alIrse };
}

export function useRetirarUno(token: string, sesionPerdida: SesionPerdida) {
  const { guardando, guardar } = useGuardar();
  const intento = useClaveDeIntento();
  const retirar = useCallback(
    (propio: AlimentoPropio) =>
      guardar(async (): Promise<Quedo | NoSePudo | null> => {
        const clave = intento.actual(`${propio.catalogItemId}|${propio.version}`);
        const dejar = tuyos.paraDejar();
        const r = await insistir(() => api.retirarAlimento(token, propio.catalogItemId, { expectedVersion: propio.version }, clave));
        intento.registrar(r);
        if (sesionPerdida(r)) return null;
        if (r.ok) {
          dejar(TODOS, conEste(r.datos.data));
          return QUEDO;
        }
        if (!hayQueMirar(r)) return { noSePudo: mensajeDeFallo(r) };
        const { r: lista, ahora } = await volverALeerlo(token, propio.catalogItemId);
        if (sesionPerdida(lista)) return null;
        if (!ahora) return { noSePudo: esIncierto(r) ? mensajeDeFallo(r) : 'Mientras tanto cambió en otro lado, y no pudimos leer cómo quedó. Reintentá.' };
        if (!ahora.available) {
          intento.descartar();
          return QUEDO;
        }
        return { noSePudo: ahora.version === propio.version ? 'No quedó retirado: se cortó la conexión. Reintentá.' : `Mientras tanto cambió en otro lado: ahora es «${ahora.name}», versión ${ahora.versionNumber}. Si seguís, se retira así.` };
      }),
    [token, sesionPerdida, guardar, intento],
  );
  const alIrse = useCallback(() => (intento.quedoIncierto() ? void volverALeerLosTuyos(token) : undefined), [token, intento]);
  return { guardando, retirar, alIrse };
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
        const clave = deConsultar.actual(codigo);
        const r = await insistir(() => api.crearCandidatoDeAlimento(token, codigo, clave));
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
        const clave = deDecidir.actual(JSON.stringify([candidateId, decision]));
        const r = await insistir(() => api.resolverCandidatoDeAlimento(token, candidateId, decision, clave));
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
        const donde = r.tipo === 'API' && esDeLaApi(r, 'INVALID_REQUEST', 'REVIEWED_CONTENT_INVALID', 'VALIDATION_FAILED') ? dondeFalta(r.issues) : {};
        if (Object.keys(donde).length > 0) return { por: 'VALORES', noSePudo: COPY_INTEGRACIONES.faltaCompletar, donde };
        return { por: 'OTRO', noSePudo: mensajeDeFallo(r) };
      }),
    [token, sesionPerdida, esperar, deDecidir, sumarlo],
  );
  /** Al cerrar sin saber si se importó: si está, aparece en la lista. */
  const alIrse = useCallback(() => (deDecidir.quedoIncierto() ? void volverALeerElCatalogo(token, sesionPerdida) : undefined), [token, sesionPerdida, deDecidir]);
  return { esperando, consultar, decidir, alIrse };
}
