'use client';

/**
 * Los ejercicios que cargaste vos, y traer uno de wger. Todo sale de operaciones que ya existían (API-EJE-01 a 06; API-INT-TRN-01
 * a 03): el catálogo entero lo lee `catalogo.ts`; las fichas con la foto y los músculos, `plantillas.ts`; los favoritos,
 * `habituales.ts`.
 * - Nada se adelanta: la pantalla cambia recién cuando la API contesta que quedó.
 * - **Lo que se crea o se cambia queda en tu lista y en su ficha** con lo que devolvió la API, y el catálogo se vuelve a leer: el
 *   guardado (`catalogo-en-la-sesion.ts`) ya no vale, tampoco para la versión anterior.
 */
import {
  COPY_EJERCICIOS_PROPIOS,
  COPY_INTEGRACIONES,
  type CandidatoDeEjercicio,
  type ClasificacionDeEjercicio,
  type EjercicioEncontrado,
  type EjercicioPropio,
  type FichaVisualDeEjercicio,
  type LicenciaDeImagen,
  type ProcedenciaDeMedio,
  type ResolverCandidatoDeEjercicioRequest,
  type RevisionTecnica,
} from '@be/domain';
import { useCallback, useRef, useState } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api, type Resultado } from '../../../lib/api';
import { esIncierto, mensajeDeFallo, useClaveDeIntento } from '../../../lib/intento';
import { subirImagen, type ImagenElegida } from '../../../lib/medios';
import { invalidarElCatalogo } from '../../pro/advisees/training/catalogo-en-la-sesion';
import { COPY_CLASIFICACION_DEL_PROPIO } from '../../pro/exercises/clasificacion-del-propio';
import { COPY_ZONAS_PROPIAS } from '../../pro/exercises/zonas-propias';
import type { ZonaDelEjercicio } from '../plantillas/lectura';
import { volverALeerElCatalogo } from './catalogo';
import type { NoSePudo } from './habituales';
import { paraDejarLaFicha } from './plantillas';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

const TODOS = 'todos';
const tuyos = estanteDeLaApi<readonly EjercicioPropio[]>(1);
const conOtroNombre = estanteDeLaApi<readonly EjercicioEncontrado[]>(1);
alSalirDeLaSesion(() => {
  tuyos.olvidar();
  conOtroNombre.olvidar();
});

const esDeLaApi = (r: Resultado<unknown>, ...codigos: readonly string[]): boolean => !r.ok && r.tipo === 'API' && codigos.includes(r.codigo);

// ─── Leer ─────────────────────────────────────────────────────────────────────────────────────

/** Los que cargaste a mano, también los retirados, con su imagen y su clasificación. */
export function useTusEjercicios(token: string, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const r = await api.ejerciciosPropios(token);
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, sesionPerdida]);
  return useDelEstante<readonly EjercicioPropio[], PorQueNo>(tuyos, TODOS, leer, 'de-nuevo');
}

/**
 * Los que en BE se llaman de otra manera («squat») o se le parecen: esos nombres no vienen con el catálogo, los sabe la API. Con
 * `texto` en `null` (algo se encontró por su nombre, o todavía se está escribiendo), no pide nada.
 */
export function useConOtroNombre(token: string, texto: string | null, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const r = await api.buscarEjercicios(token, texto ?? '', null);
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, texto, sesionPerdida]);
  return useDelEstante<readonly EjercicioEncontrado[], PorQueNo>(conOtroNombre, texto, leer);
}

// ─── Crear uno ────────────────────────────────────────────────────────────────────────────────

export interface LoQueSeCrea {
  readonly nombre: string;
  /** `null`: sin indicar nada. */
  readonly clasificacion: ClasificacionDeEjercicio | null;
  readonly zonas: readonly ZonaDelEjercicio[];
}
/** Uno que ya está en BE. `seVe`: la lista que se tiene ya lo trae; si no, no hay cómo abrirlo todavía. */
export interface ElNuevo {
  readonly exerciseId: string;
  readonly seVe: boolean;
}
/** `faltaron`: quedó creado, pero sus músculos no se guardaron, y por qué. */
export interface Creado extends ElNuevo {
  readonly faltaron: string | null;
}

/** Son dos pedidos: el ejercicio y, si tiene, sus músculos. Si falla el segundo, volver a intentar no crea otro. */
export function useCrearUnEjercicio(token: string, sesionPerdida: SesionPerdida) {
  const [creando, setCreando] = useState(false);
  const elEjercicio = useClaveDeIntento();
  const susMusculos = useClaveDeIntento();
  const creado = useRef<{ readonly exerciseId: string; readonly versionId: string } | null>(null);
  const crear = useCallback(
    async ({ nombre, clasificacion, zonas }: LoQueSeCrea): Promise<Creado | NoSePudo | null> => {
      setCreando(true);
      try {
        if (!creado.current) {
          const r = await api.crearEjercicio(token, nombre, elEjercicio.actual(JSON.stringify([nombre, clasificacion])), clasificacion ?? undefined);
          elEjercicio.registrar(r);
          if (sesionPerdida(r)) return null;
          if (!r.ok) return { noSePudo: esDeLaApi(r, 'ACTION_FORBIDDEN') ? COPY_EJERCICIOS_PROPIOS.soloEntrenamiento : mensajeDeFallo(r) };
          creado.current = { exerciseId: r.datos.data.exerciseId, versionId: r.datos.data.versionId };
          invalidarElCatalogo();
        }
        const { exerciseId, versionId } = creado.current;
        let faltaron: string | null = null;
        if (zonas.length > 0) {
          const dejarLaFicha = paraDejarLaFicha();
          const r = await api.cambiarZonasDeEjercicio(token, exerciseId, { exerciseVersionId: versionId, expectedZonesVersion: 0, muscleZones: [...zonas] }, susMusculos.actual(JSON.stringify(zonas)));
          susMusculos.registrar(r);
          if (sesionPerdida(r)) return null;
          if (r.ok) dejarLaFicha(exerciseId, r.datos.data);
          else faltaron = mensajeDeFallo(r);
        }
        // Con la lista al día antes de abrirlo, el nuevo se ve entero.
        const dejar = tuyos.paraDejar();
        const lista = await api.ejerciciosPropios(token);
        if (sesionPerdida(lista)) return null;
        if (lista.ok) dejar(TODOS, lista.datos.data);
        return { exerciseId, faltaron, seVe: lista.ok };
      } finally {
        setCreando(false);
      }
    },
    [token, sesionPerdida, elEjercicio, susMusculos],
  );
  return { creando, crear };
}

// ─── Cambiar uno tuyo ─────────────────────────────────────────────────────────────────────────

const loQueHay = (): readonly EjercicioPropio[] => {
  const hay = tuyos.ver(TODOS);
  return hay?.tipo === 'lista' ? hay.valor : [];
};
const conCambios = (exerciseId: string, cambios: Partial<EjercicioPropio>): readonly EjercicioPropio[] => loQueHay().map((x) => (x.exerciseId === exerciseId ? { ...x, ...cambios } : x));

/** Un cambio por vez: mientras se guarda, su botón espera. */
function useGuardar() {
  const [guardando, setGuardando] = useState(false);
  const guardar = useCallback(async <R>(hacer: () => Promise<R>): Promise<R> => {
    setGuardando(true);
    try {
      return await hacer();
    } finally {
      setGuardando(false);
    }
  }, []);
  return { guardando, guardar };
}
export type Quedo = { readonly quedo: true };
const QUEDO: Quedo = { quedo: true };

export function useCambiarSusMusculos(token: string, sesionPerdida: SesionPerdida) {
  const { guardando, guardar } = useGuardar();
  const intento = useClaveDeIntento();
  const cambiar = useCallback(
    (ficha: FichaVisualDeEjercicio, zonas: readonly ZonaDelEjercicio[]) =>
      guardar(async (): Promise<Quedo | NoSePudo | null> => {
        const pedido = { exerciseVersionId: ficha.versionId, expectedZonesVersion: ficha.zonesVersion, muscleZones: [...zonas] };
        const dejar = paraDejarLaFicha();
        const r = await api.cambiarZonasDeEjercicio(token, ficha.exerciseId, pedido, intento.actual(JSON.stringify(pedido)));
        intento.registrar(r);
        if (sesionPerdida(r)) return null;
        if (!r.ok) return { noSePudo: esDeLaApi(r, 'VERSION_CONFLICT') ? COPY_ZONAS_PROPIAS.conflicto : mensajeDeFallo(r) };
        dejar(ficha.exerciseId, r.datos.data);
        invalidarElCatalogo();
        return QUEDO;
      }),
    [token, sesionPerdida, guardar, intento],
  );
  return { guardando, cambiar };
}

export function useClasificarlo(token: string, sesionPerdida: SesionPerdida) {
  const { guardando, guardar } = useGuardar();
  const intento = useClaveDeIntento();
  const clasificar = useCallback(
    (propio: EjercicioPropio, classification: ClasificacionDeEjercicio) =>
      guardar(async (): Promise<Quedo | NoSePudo | null> => {
        const pedido = { expectedClassificationVersion: propio.classificationVersion ?? 0, classification };
        const dejar = tuyos.paraDejar();
        const r = await api.cambiarClasificacionDeEjercicio(token, propio.exerciseId, pedido, intento.actual(JSON.stringify(pedido)));
        intento.registrar(r);
        if (sesionPerdida(r)) return null;
        if (!r.ok) return { noSePudo: esDeLaApi(r, 'VERSION_CONFLICT') ? COPY_CLASIFICACION_DEL_PROPIO.cambio : mensajeDeFallo(r) };
        dejar(TODOS, conCambios(propio.exerciseId, { classification: r.datos.data.classification, classificationVersion: r.datos.data.classificationVersion }));
        invalidarElCatalogo();
        return QUEDO;
      }),
    [token, sesionPerdida, guardar, intento],
  );
  return { guardando, clasificar };
}

/** Lo que se declara de la imagen al guardarla. Nada viene completo: lo dice quien la sube. */
export interface LoQueSeDeclara {
  readonly procedencia: ProcedenciaDeMedio;
  readonly autoria: string;
  readonly alternativo: string;
  readonly licencia: LicenciaDeImagen;
  readonly revision: RevisionTecnica;
}

export function useSuImagen(token: string, sesionPerdida: SesionPerdida) {
  const { guardando, guardar } = useGuardar();
  const deSubir = useClaveDeIntento();
  const deAsociar = useClaveDeIntento();
  const deRetirar = useClaveDeIntento();
  /** La que ya se subió: si después no se pudo asociar, el reintento no la sube otra vez. */
  const subida = useRef<{ readonly imagen: ImagenElegida; readonly de: string; readonly mediaId: string } | null>(null);

  const dejarla = useCallback((dejarTuyos: (clave: string, valor: readonly EjercicioPropio[]) => void, dejarFicha: (clave: string, valor: FichaVisualDeEjercicio) => void, ficha: FichaVisualDeEjercicio | null, quedo: EjercicioPropio) => {
    dejarTuyos(TODOS, conCambios(quedo.exerciseId, { image: quedo.image, imageVersion: quedo.imageVersion }));
    if (ficha) dejarFicha(ficha.exerciseId, { ...ficha, image: quedo.image, imageVersion: quedo.imageVersion });
  }, []);

  const poner = useCallback(
    (propio: EjercicioPropio, ficha: FichaVisualDeEjercicio | null, imagen: ImagenElegida, lo: LoQueSeDeclara) =>
      guardar(async (): Promise<Quedo | NoSePudo | null> => {
        const de = JSON.stringify([lo.procedencia, lo.autoria]);
        if (subida.current?.imagen !== imagen || subida.current.de !== de) {
          subida.current = null;
          const r = await subirImagen(token, imagen, { finalidad: 'EXERCISE_REFERENCE', procedencia: lo.procedencia, autoria: lo.autoria }, deSubir.actual(`${imagen.archivo.name}|${imagen.archivo.size}|${imagen.archivo.lastModified}|${de}`));
          deSubir.registrar(r);
          if (sesionPerdida(r)) return null;
          if (!r.ok) return { noSePudo: esDeLaApi(r, 'FILE_TYPE_NOT_ALLOWED', 'FILE_SIZE_NOT_ALLOWED', 'FILE_CONTENT_INVALID') ? COPY_EJERCICIOS_PROPIOS.imagenInvalida : COPY_EJERCICIOS_PROPIOS.imagenNoGuardada };
          subida.current = { imagen, de, mediaId: r.datos.data.mediaId };
        }
        const pedido = { exerciseVersionId: propio.versionId, mediaId: subida.current.mediaId, expectedImageVersion: propio.imageVersion, altText: lo.alternativo, license: lo.licencia, technicalReview: lo.revision };
        const [dejarTuyos, dejarFicha] = [tuyos.paraDejar(), paraDejarLaFicha()];
        const r = await api.asociarImagenDeEjercicio(token, propio.exerciseId, pedido, deAsociar.actual(JSON.stringify(pedido)));
        deAsociar.registrar(r);
        if (sesionPerdida(r)) return null;
        if (!r.ok) return { noSePudo: esDeLaApi(r, 'VERSION_CONFLICT') ? COPY_EJERCICIOS_PROPIOS.cambioEnOtraPestana : COPY_EJERCICIOS_PROPIOS.imagenNoGuardada };
        dejarla(dejarTuyos, dejarFicha, ficha, r.datos.data);
        return QUEDO;
      }),
    [token, sesionPerdida, guardar, dejarla, deSubir, deAsociar],
  );
  const retirar = useCallback(
    (propio: EjercicioPropio, ficha: FichaVisualDeEjercicio | null) =>
      guardar(async (): Promise<Quedo | NoSePudo | null> => {
        const [dejarTuyos, dejarFicha] = [tuyos.paraDejar(), paraDejarLaFicha()];
        const r = await api.retirarImagenDeEjercicio(token, propio.exerciseId, propio.imageVersion, deRetirar.actual(`${propio.exerciseId}|${propio.imageVersion}`));
        deRetirar.registrar(r);
        if (sesionPerdida(r)) return null;
        if (!r.ok) return { noSePudo: esDeLaApi(r, 'VERSION_CONFLICT') ? COPY_EJERCICIOS_PROPIOS.cambioEnOtraPestana : mensajeDeFallo(r) };
        dejarla(dejarTuyos, dejarFicha, ficha, r.datos.data);
        return QUEDO;
      }),
    [token, sesionPerdida, guardar, dejarla, deRetirar],
  );
  return { guardando, poner, retirar };
}

// ─── Traer uno de wger ────────────────────────────────────────────────────────────────────────

/** Lo que se decide de un candidato: `IMPORT` con el nombre ya revisado, o `REJECT`. */
export type Decision = ResolverCandidatoDeEjercicioRequest;
export type NoSeTrajo =
  /** wger no contesta: se puede cargar a mano. */
  | { readonly por: 'CAIDO' | 'NO_EXISTE' | 'OTRO' | 'NOMBRE' | 'CERRADO'; readonly noSePudo: string }
  /** No se sabe si quedó: solo se puede reintentar la misma decisión, con la misma clave (09:253-262). */
  | { readonly por: 'INCIERTO'; readonly noSePudo: string };

export function useTraerDeWger(token: string, sesionPerdida: SesionPerdida) {
  const { guardando: esperando, guardar: esperar } = useGuardar();
  const deConsultar = useClaveDeIntento();
  const deDecidir = useClaveDeIntento();
  const consultar = useCallback(
    (numero: string) =>
      esperar(async (): Promise<{ readonly candidato: CandidatoDeEjercicio } | NoSeTrajo | null> => {
        const r = await api.crearCandidatoDeEjercicio(token, numero, deConsultar.actual(numero));
        deConsultar.registrar(r);
        if (sesionPerdida(r)) return null;
        if (r.ok) return { candidato: r.datos.data };
        if (esDeLaApi(r, 'DEPENDENCY_UNAVAILABLE')) return { por: 'CAIDO', noSePudo: COPY_INTEGRACIONES.proveedorCaidoEjercicio };
        if (esDeLaApi(r, 'IMPORT_SOURCE_NOT_FOUND')) return { por: 'NO_EXISTE', noSePudo: COPY_INTEGRACIONES.noEncontradoEjercicio };
        return { por: 'OTRO', noSePudo: mensajeDeFallo(r) };
      }),
    [token, sesionPerdida, esperar, deConsultar],
  );
  /** Con `nuevo` en `null`: se rechazó, y no quedó nada en el catálogo. */
  const decidir = useCallback(
    (candidateId: string, decision: Decision) =>
      esperar(async (): Promise<{ readonly nuevo: ElNuevo | null } | NoSeTrajo | null> => {
        const r = await api.resolverCandidatoDeEjercicio(token, candidateId, decision, deDecidir.actual(JSON.stringify([candidateId, decision])));
        deDecidir.registrar(r);
        if (sesionPerdida(r)) return null;
        if (r.ok) {
          const { exercise, existingExercise } = r.datos.data;
          if (decision.decision === 'REJECT' || !exercise) return { nuevo: null };
          return { nuevo: { exerciseId: existingExercise?.exerciseId ?? exercise.exerciseId, seVe: await volverALeerElCatalogo(token, sesionPerdida) } };
        }
        if (esIncierto(r)) return { por: 'INCIERTO', noSePudo: COPY_INTEGRACIONES.resultadoIncierto };
        if (esDeLaApi(r, 'IMPORT_CANDIDATE_NOT_RESOLVABLE')) return { por: 'CERRADO', noSePudo: COPY_INTEGRACIONES.noResoluble };
        const delNombre = r.tipo === 'API' && esDeLaApi(r, 'REVIEWED_CONTENT_INVALID', 'VALIDATION_FAILED') ? r.issues.filter((i) => i.path === 'reviewedContent.name') : [];
        if (delNombre.length > 0) return { por: 'NOMBRE', noSePudo: delNombre.some((i) => i.code === 'TOO_BIG') ? COPY_INTEGRACIONES.nombreLargo : 'Falta el nombre del ejercicio.' };
        return { por: 'OTRO', noSePudo: mensajeDeFallo(r) };
      }),
    [token, sesionPerdida, esperar, deDecidir],
  );
  return { esperando, consultar, decidir };
}
