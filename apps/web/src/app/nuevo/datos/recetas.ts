'use client';

/**
 * Las recetas: el Recetario de BE entero y las tuyas, una tuya con la historia de sus versiones, copiar una del Recetario, escribir
 * una, su foto y proponerla. Todo sale de operaciones que ya existían (API-RCT-01 a 03, API-REC-01 a 07); las favoritas las lleva `favoritas.ts`.
 * - **Se leen enteras,** de a páginas: el mapa las muestra todas, y se busca y se elige en el navegador. Son pocas (150 de BE): no
 *   hace falta preguntarle a la API por cada filtro.
 * - **Se vuelven a leer cada vez que se entra.** Lo de la vez anterior se ve en el acto y lo nuevo lo reemplaza: las fotos vienen
 *   con sus rutas firmadas, que duran un rato, y una lectura nueva las renueva.
 * - **Lo que se cortó a mitad se dice:** hay más de las que se ven.
 * - Nada se adelanta: la copia aparece recién cuando la API contesta que quedó.
 * - **Copiar o crear no se repite** (`una-vez.ts`). Si se corta la conexión, se vuelve a mandar lo mismo con la misma clave: BE no hace
 *   dos y contesta cuál es. Si tampoco llega, se dice que no se sabe, y al cerrar se vuelven a leer las tuyas.
 */
import { COPY_RECETARIO, COPY_RECETAS, enumerarNombres, todasLasPaginas, type CrearRecetaRequest, type DetalleDeRecetaResponse, type ListaDeRecetasResponse, type ProcedenciaDeMedio, type Receta, type RecetaDeLaLista } from '@be/domain';
import { useCallback, useRef } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api, nuevaClaveDeIdempotencia, type Resultado } from '../../../lib/api';
import { esIncierto, mensajeDeFallo, useClaveDeIntento } from '../../../lib/intento';
import { subirImagen, type ImagenElegida } from '../../../lib/medios';
import { anotarLaImagenSinCargar, cargarLaImagen, textoDeLaFalla, type ClavesDeLaImagen, type ImagenPendiente } from '../../pro/recipes/cargar-la-imagen';
import { yaEstaAsi } from '../recetas/borrador';
import type { Terminada } from './estante';
import { conLaDuda, esDeLaApi, insistir, noAclara, SIN_SABER_SI_QUEDO, useGuardar } from './guardar';
import type { NoSePudo } from './habituales';
import { altasSinRepetir, enviosSinRepetir, mandarElAlta } from './una-vez';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

export interface LasRecetas {
  readonly recetas: readonly RecetaDeLaLista[];
  /** Falso si la lectura se cortó a mitad: hay más de las que se ven. */
  readonly completas: boolean;
}
/** Una tuya, con sus versiones, de la más vieja a la más nueva. */
export type RecetaEntera = DetalleDeRecetaResponse['data'];

const TODAS = 'todas';
const recetario = estanteDeLaApi<LasRecetas>(1);
const tuyas = estanteDeLaApi<LasRecetas>(1);
const enteras = estanteDeLaApi<RecetaEntera>(2);
/** Las que se mandaron a crear y no se sabe si quedaron. `habia`: cuántas tuyas eran iguales antes. */
const nuevas = altasSinRepetir<{ readonly cuerpo: CrearRecetaRequest; readonly habia: number }>(nuevaClaveDeIdempotencia, (a, b) => a.cuerpo.name === b.cuerpo.name);
const copias = enviosSinRepetir<Resultado<unknown>>(nuevaClaveDeIdempotencia, { esIncierto, noAclara });
alSalirDeLaSesion(() => {
  nuevas.olvidar();
  copias.olvidar();
  recetario.olvidar();
  tuyas.olvidar();
  enteras.olvidar();
});

// ─── Leer ─────────────────────────────────────────────────────────────────────────────────────

type UnaPagina = (filtro: { cursor?: string; limit: string }) => Promise<Resultado<ListaDeRecetasResponse>>;

async function leerTodas(pedir: UnaPagina, sesionPerdida: SesionPerdida): Promise<Terminada<LasRecetas, PorQueNo> | null> {
  const r = await todasLasPaginas(pedir);
  if (sesionPerdida(r)) return null;
  return r.ok ? { tipo: 'lista', valor: { recetas: r.datos.data, completas: r.datos.completa } } : { tipo: 'falla', motivo: porQueNo(r) };
}

/** Las del Recetario de BE: las ven todos los profesionales de Nutrición y no se editan. */
export function useElRecetario(token: string, sesionPerdida: SesionPerdida, haceFalta = true) {
  const leer = useCallback(() => leerTodas((f) => api.recetarioDeBe(token, f), sesionPerdida), [token, sesionPerdida]);
  return useDelEstante<LasRecetas, PorQueNo>(recetario, haceFalta ? TODAS : null, leer, 'de-nuevo');
}

/** Las que creaste o copiaste. */
export function useTusRecetas(token: string, sesionPerdida: SesionPerdida, haceFalta = true) {
  const leer = useCallback(() => leerTodas((f) => api.listarRecetas(token, f), sesionPerdida), [token, sesionPerdida]);
  return useDelEstante<LasRecetas, PorQueNo>(tuyas, haceFalta ? TODAS : null, leer, 'de-nuevo');
}

/** Una tuya con la historia de sus versiones. Con `recipeId` en `null` (no hay una tuya abierta), no pide nada. */
export function useLaRecetaEntera(token: string, recipeId: string | null, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    if (recipeId === null) return null;
    const r = await api.consultarReceta(token, recipeId);
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, recipeId, sesionPerdida]);
  return useDelEstante<RecetaEntera, PorQueNo>(enteras, recipeId, leer, 'de-nuevo');
}

// ─── Copiar una del Recetario ─────────────────────────────────────────────────────────────────

/** Las tuyas como están ahora en BE, y quedan a la vista. Si no se puede, queda la lista que había. */
async function volverALeerLasTuyas(token: string): Promise<void> {
  const dejar = tuyas.paraDejar();
  const r = await todasLasPaginas((f) => api.listarRecetas(token, f));
  if (r.ok) dejar(TODAS, { recetas: r.datos.data, completas: r.datos.completa });
}

/** La deja a la vista entre las tuyas, sin esperar otra lectura. Si no se habían leído, queda ella sola, se dice que hay más y se leen. */
function dejarEntreLasTuyas(token: string, dejar: ReturnType<typeof tuyas.paraDejar>, receta: RecetaDeLaLista): void {
  const hay = tuyas.ver(TODAS);
  if (hay?.tipo === 'lista') dejar(TODAS, { ...hay.valor, recetas: [receta, ...hay.valor.recetas.filter((x) => x.recipeId !== receta.recipeId)] });
  else {
    dejar(TODAS, { recetas: [receta], completas: false });
    void volverALeerLasTuyas(token);
  }
}

export function useCopiarDelRecetario(token: string, sesionPerdida: SesionPerdida) {
  const { guardando, guardar } = useGuardar();
  const ultima = useRef<string | null>(null);
  /** Devuelve la copia, que ya está entre las tuyas. */
  const copiar = useCallback(
    (recipeId: string) =>
      guardar(async (): Promise<{ readonly copia: RecetaDeLaLista } | NoSePudo | null> => {
        ultima.current = recipeId;
        const dejar = tuyas.paraDejar();
        const { r, enDuda } = await copias.mandar(recipeId, (clave) => api.copiarRecetaDelRecetario(token, recipeId, clave));
        if (sesionPerdida(r)) return null;
        if (!r.ok) return { noSePudo: enDuda ? SIN_SABER_SI_QUEDO : esDeLaApi(r, 'ACTION_FORBIDDEN') ? COPY_RECETAS.soloNutricion : mensajeDeFallo(r) };
        // Recién hecha no está en ningún plan.
        const copia: RecetaDeLaLista = { ...r.datos.data, usedInPlans: 0 };
        dejarEntreLasTuyas(token, dejar, copia);
        return { copia };
      }),
    [token, sesionPerdida, guardar],
  );
  /** Al cerrar sin saber si quedó: si está, aparece entre las tuyas. */
  const alIrse = useCallback(() => (ultima.current && copias.hayDuda(ultima.current) ? void volverALeerLasTuyas(token) : undefined), [token]);
  return { guardando, copiar, alIrse };
}

// ─── Crear una ────────────────────────────────────────────────────────────────────────────────

const cuantasAsi = (cuerpo: CrearRecetaRequest): number => {
  const hay = tuyas.ver(TODAS);
  return hay?.tipo === 'lista' ? hay.valor.recetas.filter((r) => yaEstaAsi(r, cuerpo)).length : 0;
};
const sonIguales = (a: CrearRecetaRequest, b: CrearRecetaRequest): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * Crea una tuya una sola vez (API-REC-01). `mando` puede ser lo de un intento anterior que había quedado sin saberse: entonces lo que
 * se cambió mientras tanto todavía no está guardado.
 */
async function crearUna(token: string, cuerpo: CrearRecetaRequest, ventana: object) {
  const dejar = tuyas.paraDejar();
  const { r, mando, enDuda } = await mandarElAlta(nuevas, { cuerpo, habia: cuantasAsi(cuerpo) }, ventana, {
    mandar: (alta) => api.crearReceta(token, alta.lo.cuerpo, alta.clave),
    yaSeVe: (d) => cuantasAsi(d.cuerpo) > d.habia,
    esElMismo: (a, b) => sonIguales(a.cuerpo, b.cuerpo),
    salio: (x) => x.ok,
    esIncierto,
    noAclara,
  });
  if (!r.ok) return { r, receta: null, enDuda, falta: false } as const;
  const receta: RecetaDeLaLista = { ...r.datos.data, usedInPlans: 0 };
  dejarEntreLasTuyas(token, dejar, receta);
  return { r, receta, enDuda, falta: !sonIguales(mando.cuerpo, cuerpo) } as const;
}

/**
 * Guarda una tuya como versión nueva (API-REC-03). Si no se sabe si quedó, o cambió en otro lado, se mira cómo está: no se la pisa.
 */
async function corregirUna(token: string, sesionPerdida: SesionPerdida, clave: string, registrar: (r: Resultado<unknown>) => void, receta: RecetaDeLaLista, cuerpo: CrearRecetaRequest, ingredientes: readonly string[]): Promise<{ readonly receta: RecetaDeLaLista } | (NoSePudo & { readonly ahora: RecetaDeLaLista }) | null> {
  const dejar = tuyas.paraDejar();
  const r = await insistir(() => api.editarReceta(token, receta.recipeId, { ...cuerpo, expectedVersion: receta.version }, clave));
  registrar(r);
  if (sesionPerdida(r)) return null;
  if (r.ok) {
    const nueva: RecetaDeLaLista = { ...receta, ...r.datos.data };
    dejarEntreLasTuyas(token, dejar, nueva);
    // En cuántos planes está la versión nueva lo dice la lista.
    void volverALeerLasTuyas(token);
    return { receta: nueva };
  }
  if (!esIncierto(r) && !esDeLaApi(r, 'VERSION_CONFLICT')) return { ...conLaDuda(r, loQueNoSeAcepto(r, ingredientes) ?? mensajeDeFallo(r)), ahora: receta };
  const hay = await api.consultarReceta(token, receta.recipeId);
  if (sesionPerdida(hay)) return null;
  if (!hay.ok) return { ...conLaDuda(r, mensajeDeFallo(r)), ahora: receta };
  const { versions: _versiones, ...como } = hay.datos.data;
  const ahora: RecetaDeLaLista = { ...receta, ...como };
  dejarEntreLasTuyas(token, tuyas.paraDejar(), ahora);
  if (ahora.version !== receta.version && yaEstaAsi(ahora, cuerpo)) return { receta: ahora };
  if (ahora.version === receta.version) return { noSePudo: 'No quedó guardada: se cortó la conexión. Lo que escribiste sigue acá: probá de nuevo.', ahora };
  return {
    noSePudo:
      ahora.versionNumber === receta.versionNumber
        ? 'Mientras tanto cambió la foto de esta receta. Guardá de nuevo: la foto queda como está ahora.'
        : `Mientras tanto se guardó la versión ${ahora.versionNumber} en otro lado. Lo que escribiste sigue acá: si guardás de nuevo, queda como la versión ${ahora.versionNumber + 1}.`,
    ahora,
  };
}

// ─── Una nueva, de un plato del plan ─────────────────────────────────────────────────────────

/** Los alimentos que BE no aceptó, por su lugar en la receta: `ingredients[2].catalogItemVersionId`. */
const losQueNoVan = (r: Resultado<unknown>): readonly number[] => (!r.ok && r.tipo === 'API' ? [...new Set(r.issues.flatMap((x) => (/^ingredients\[(\d+)\]/.exec(x.path ?? '') ? [Number(/\d+/.exec(x.path!)![0])] : [])))] : []);

/**
 * Crea una tuya con los alimentos de un plato (API-REC-01). Una receta cita la versión de cada alimento: se leen en el momento.
 * `armar` recibe esas versiones y devuelve el cuerpo, o por qué no se puede.
 */
export function useGuardarComoReceta(token: string, sesionPerdida: SesionPerdida) {
  const { guardando, guardar } = useGuardar();
  const ventana = useRef({});
  const crear = useCallback(
    (ids: readonly string[], armar: (versiones: ReadonlyMap<string, string>) => CrearRecetaRequest | NoSePudo, nombrar: (lugares: readonly number[]) => string) =>
      guardar(async (): Promise<{ readonly receta: RecetaDeLaLista } | NoSePudo | null> => {
        const leidos = await api.consultarAlimentos(token, [...new Set(ids)]);
        if (sesionPerdida(leidos)) return null;
        if (!leidos.ok) return { noSePudo: mensajeDeFallo(leidos) };
        const cuerpo = armar(new Map(leidos.datos.data.map((a) => [a.catalogItemId, a.versionId])));
        if ('noSePudo' in cuerpo) return cuerpo;
        const { r, receta, enDuda, falta } = await crearUna(token, cuerpo, ventana.current);
        if (sesionPerdida(r)) return null;
        if (receta === null) {
          const lugares = losQueNoVan(r);
          return { noSePudo: enDuda ? SIN_SABER_SI_QUEDO : lugares.length > 0 ? nombrar(lugares) : mensajeDeFallo(r), enDuda };
        }
        if (!falta) return { receta };
        const corregida = await corregirUna(token, sesionPerdida, nuevaClaveDeIdempotencia(), () => undefined, receta, cuerpo, []);
        return corregida && 'noSePudo' in corregida ? { noSePudo: `La receta quedó, pero no lo último que cambiaste. ${corregida.noSePudo}`, enDuda: false } : corregida;
      }),
    [token, sesionPerdida, guardar],
  );
  /** Al cerrar sin saber si quedó: si está, aparece entre las tuyas. */
  const alIrse = useCallback(() => (nuevas.enDuda() ? void volverALeerLasTuyas(token) : undefined), [token]);
  return { guardando, crear, alIrse };
}

// ─── Escribir una: nueva o una tuya ───────────────────────────────────────────────────────────

/** Los que BE no aceptó, por su nombre: ya no están en el catálogo, o cambiaron. */
export const loQueNoSeAcepto = (r: Resultado<unknown>, ingredientes: readonly string[]): string | null => {
  const nombres = losQueNoVan(r).flatMap((i) => (ingredientes[i] ? [`«${ingredientes[i]}»`] : []));
  if (nombres.length > 0) return `BE no aceptó ${enumerarNombres(nombres)}. Quitalo y volvé a elegirlo en el buscador.`;
  return esDeLaApi(r, 'CATALOG_REFERENCE_INVALID') ? COPY_RECETAS.ingredienteNoDisponible : esDeLaApi(r, 'ACTION_FORBIDDEN') ? COPY_RECETAS.soloNutricion : null;
};

/**
 * Guardar una receta. Una nueva se crea una sola vez, aunque se corte la conexión. Una tuya se guarda como versión nueva: los planes
 * activados siguen con la que tenían. Si mientras tanto cambió en otro lado, no se la pisa: se dice, y `ahora` es la que hay.
 */
export function useEscribirReceta(token: string, sesionPerdida: SesionPerdida) {
  const { guardando, guardar } = useGuardar();
  const intento = useClaveDeIntento();
  const ventana = useRef({});
  const corregirla = useCallback(
    (receta: RecetaDeLaLista, cuerpo: CrearRecetaRequest, ingredientes: readonly string[]) => corregirUna(token, sesionPerdida, intento.actual(JSON.stringify([receta.recipeId, receta.version, cuerpo])), (r) => intento.registrar(r), receta, cuerpo, ingredientes),
    [token, sesionPerdida, intento],
  );
  /** Con `ahora`, la receta ya quedó y lo último que se cambió no: de ahí en más se la corrige. */
  const crear = useCallback(
    (cuerpo: CrearRecetaRequest, ingredientes: readonly string[]) =>
      guardar(async (): Promise<{ readonly receta: RecetaDeLaLista } | (NoSePudo & { readonly ahora?: RecetaDeLaLista }) | null> => {
        const { r, receta, enDuda, falta } = await crearUna(token, cuerpo, ventana.current);
        if (sesionPerdida(r)) return null;
        if (receta === null) return { noSePudo: enDuda ? SIN_SABER_SI_QUEDO : (loQueNoSeAcepto(r, ingredientes) ?? mensajeDeFallo(r)), enDuda };
        return falta ? corregirla(receta, cuerpo, ingredientes) : { receta };
      }),
    [token, sesionPerdida, guardar, corregirla],
  );
  const corregir = useCallback((receta: RecetaDeLaLista, cuerpo: CrearRecetaRequest, ingredientes: readonly string[]) => guardar(() => corregirla(receta, cuerpo, ingredientes)), [guardar, corregirla]);
  /** Al cerrar sin saber si quedó: si está, aparece entre las tuyas. */
  const alIrse = useCallback(() => (nuevas.enDuda() || intento.quedoIncierto() ? void volverALeerLasTuyas(token) : undefined), [token, intento]);
  return { guardando, crear, corregir, alIrse };
}

// ─── Su foto ──────────────────────────────────────────────────────────────────────────────────

/** La foto elegida, con lo que se declara de ella. */
export interface FotoElegida {
  readonly elegida: ImagenElegida;
  readonly procedencia: ProcedenciaDeMedio;
  readonly autoria: string;
}
/** Un archivo con lo que se declaró de él: si cambia algo, es otra subida. */
const queEs = ({ elegida: { archivo }, procedencia, autoria }: FotoElegida): string => `${archivo.name}|${archivo.size}|${archivo.lastModified}|${procedencia}|${autoria.trim()}`;

/**
 * Poner, cambiar o retirar la foto de una tuya: es de la receta y no de una versión. Si se subió y no se pudo asociar, el reintento no
 * la sube otra vez (`cargar-la-imagen.ts`). Si la sesión venció en el medio, queda anotada y se ofrece al volver.
 */
export function useSuFoto(token: string, sesionPerdida: SesionPerdida, pendiente: ImagenPendiente | null = null) {
  return useLaFotoDe(
    {
      sesionPerdida,
      subir: (foto, clave) => subirImagen(token, foto.elegida, { finalidad: 'RECIPE_REFERENCE', procedencia: foto.procedencia, autoria: foto.autoria.trim() || null }, clave),
      asociar: (receta, mediaId, expectedVersion, clave) => api.asociarImagenDeReceta(token, receta.recipeId, { mediaId, expectedVersion }, clave),
      sacar: (receta, clave) => api.retirarImagenDeReceta(token, receta.recipeId, receta.version, clave),
      paraDejar: () => {
        const dejar = tuyas.paraDejar();
        return (receta) => dejarEntreLasTuyas(token, dejar, receta);
      },
      volverALeer: () => volverALeerLasTuyas(token),
      alPerderLaSesion: anotarLaImagenSinCargar,
    },
    pendiente,
  );
}

/** De quién es la receta a la que se le pone la foto: una tuya, o una del Recetario de BE en Administración. */
export interface DeQuienEsLaFoto {
  readonly sesionPerdida: SesionPerdida;
  readonly subir: (foto: FotoElegida, clave: string) => Promise<Resultado<{ data: { mediaId: string } }>>;
  readonly asociar: (receta: RecetaDeLaLista, mediaId: string, expectedVersion: string, clave: string) => Promise<Resultado<{ data: Receta }>>;
  readonly sacar: (receta: RecetaDeLaLista, clave: string) => Promise<Resultado<{ data: Receta }>>;
  /** Se pide antes de mandar, y se usa con lo que quedó. */
  readonly paraDejar: () => (receta: RecetaDeLaLista) => void;
  readonly volverALeer: () => Promise<void>;
  readonly alPerderLaSesion?: (nombre: string, pendiente: ImagenPendiente) => void;
}

export function useLaFotoDe(de: DeQuienEsLaFoto, pendiente: ImagenPendiente | null) {
  const { sesionPerdida } = de;
  const { guardando, guardar } = useGuardar();
  const deSubir = useClaveDeIntento();
  const deAsociar = useClaveDeIntento();
  const deRetirar = useClaveDeIntento();
  /** Si la foto venía de un intento anterior, sigue con sus claves. */
  const claves: ClavesDeLaImagen = pendiente?.claves ?? { subida: deSubir, asociacion: deAsociar };
  /** La que ya está en BE sin asociar, y con qué se declaró. */
  const subida = useRef<{ readonly de: string; readonly mediaId: string } | null>(pendiente?.subido ? { de: queEs(pendiente), mediaId: pendiente.subido } : null);

  const poner = (receta: RecetaDeLaLista, foto: FotoElegida, trasGuardar = false) =>
    guardar(async (): Promise<{ readonly receta: RecetaDeLaLista } | (NoSePudo & { readonly pendiente: ImagenPendiente }) | null> => {
      const cual = queEs(foto);
      const dejar = de.paraDejar();
      const r = await cargarLaImagen(
        {
          subir: (clave) => insistir(() => de.subir(foto, clave)),
          asociar: (mediaId, expectedVersion, clave) => insistir(() => de.asociar(receta, mediaId, expectedVersion, clave)),
        },
        { version: receta.version, subido: subida.current?.de === cual ? subida.current.mediaId : null, claves, queSeSube: cual, sesionPerdida },
      );
      if (r.tipo === 'asociada') {
        const nueva: RecetaDeLaLista = { ...receta, ...r.receta };
        dejar(nueva);
        return { receta: nueva };
      }
      subida.current = r.subido ? { de: cual, mediaId: r.subido } : null;
      const queda: ImagenPendiente = { recetaId: receta.recipeId, elegida: foto.elegida, procedencia: foto.procedencia, autoria: foto.autoria, subido: r.subido, motivo: r.tipo === 'fallo' ? r.motivo : 'NO_CARGADA', claves };
      if (r.tipo === 'sesion-perdida') {
        de.alPerderLaSesion?.(receta.name, queda);
        return null;
      }
      // Con lo que hay ahora en BE, el próximo intento sale sobre la versión que corresponde.
      if (r.motivo !== 'INVALIDA') await de.volverALeer();
      return { noSePudo: textoDeLaFalla(r.motivo, trasGuardar), pendiente: queda };
    });

  const retirar = (receta: RecetaDeLaLista) =>
    guardar(async (): Promise<{ readonly receta: RecetaDeLaLista } | NoSePudo | null> => {
      const clave = deRetirar.actual(`${receta.recipeId}|${receta.version}`);
      const dejar = de.paraDejar();
      const r = await insistir(() => de.sacar(receta, clave));
      deRetirar.registrar(r);
      if (sesionPerdida(r)) return null;
      if (!r.ok) {
        await de.volverALeer();
        return conLaDuda(r, mensajeDeFallo(r));
      }
      const nueva: RecetaDeLaLista = { ...receta, ...r.datos.data };
      dejar(nueva);
      return { receta: nueva };
    });
  return { guardando, poner, retirar };
}

// ─── Proponerla al Recetario de BE ────────────────────────────────────────────────────────────

export function useProponerla(token: string, sesionPerdida: SesionPerdida) {
  const { guardando, guardar } = useGuardar();
  const intento = useClaveDeIntento();
  /** `acepto`: la versión del texto de la cesión que se leyó y se aceptó. Solo si la receta tiene foto. */
  const proponer = useCallback(
    (receta: RecetaDeLaLista, acepto: string | null) =>
      guardar(async (): Promise<{ readonly receta: RecetaDeLaLista } | NoSePudo | null> => {
        const cuerpo = { expectedVersion: receta.version, photoAssignment: acepto === null ? null : { textVersion: acepto, accepted: true as const } };
        const clave = intento.actual(JSON.stringify(cuerpo));
        const dejar = tuyas.paraDejar();
        const r = await insistir(() => api.proponerAlRecetario(token, receta.recipeId, cuerpo, clave));
        intento.registrar(r);
        if (sesionPerdida(r)) return null;
        if (!r.ok) {
          if (esDeLaApi(r, 'VERSION_CONFLICT')) await volverALeerLasTuyas(token);
          const conUnoPropio = r.tipo === 'API' && r.issues.some((i) => i.code === 'OWN_FOOD_NOT_PROPOSABLE');
          return conLaDuda(r, conUnoPropio ? COPY_RECETARIO.conAlimentoPropio : mensajeDeFallo(r));
        }
        const { proposalId, status, versionNumber, proposedAt, decidedAt, reason } = r.datos.data;
        const nueva: RecetaDeLaLista = { ...receta, proposal: { proposalId, status, versionNumber, proposedAt, decidedAt, reason } };
        dejarEntreLasTuyas(token, dejar, nueva);
        return { receta: nueva };
      }),
    [token, sesionPerdida, guardar, intento],
  );
  /** Al cerrar sin saber si quedó: se vuelve a leer y ahí se ve. */
  const alIrse = useCallback(() => (intento.quedoIncierto() ? void volverALeerLasTuyas(token) : undefined), [token, intento]);
  return { guardando, proponer, alIrse };
}
