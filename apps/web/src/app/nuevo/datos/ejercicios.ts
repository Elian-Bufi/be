'use client';

/**
 * Los ejercicios que cargaste vos, y traer uno de wger. Todo sale de operaciones que ya existían (API-EJE-01 a 06; API-INT-TRN-01
 * a 03): el catálogo entero lo lee `catalogo.ts`; las fichas con la foto y los músculos, `plantillas.ts`; los favoritos,
 * `habituales.ts`.
 * - Nada se adelanta: la pantalla cambia recién cuando la API contesta que quedó.
 * - **Lo que se crea o se cambia queda en tu lista y en su ficha** con lo que devolvió la API. El catálogo guardado
 *   (`catalogo-en-la-sesion.ts`) ya no vale, tampoco para la versión anterior: se lee de nuevo la próxima vez que haga falta.
 * - **Si se corta la conexión, se vuelve a mandar lo mismo** y, si tampoco llega, se mira qué hay en BE. Recién ahí se dice que no se
 *   sabe. Al cerrar con esa duda se vuelve a mirar.
 * - **Si mientras tanto cambió en otro lado,** se lee lo de ahora y se dice qué es: guardar de nuevo parte de eso.
 */
import {
  claveDeNombreParecido,
  CLASIFICACION_VACIA,
  COPY_EJERCICIOS_PROPIOS,
  COPY_INTEGRACIONES,
  todasLasPaginas,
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
import { api, nuevaClaveDeIdempotencia, type Resultado } from '../../../lib/api';
import { esIncierto, mensajeDeFallo, useClaveDeIntento } from '../../../lib/intento';
import { subirImagen, type ImagenElegida } from '../../../lib/medios';
import { invalidarElCatalogo } from '../../pro/advisees/training/catalogo-en-la-sesion';
import { eleccionDe, mismaClasificacion, musculosEnFrase, sonLosMismos } from '../ejercicios/lectura';
import type { ZonaDelEjercicio } from '../plantillas/lectura';
import { sumarAlCatalogo, volverALeerElCatalogo } from './catalogo';
import { conLaDuda, esDeLaApi, insistir, QUEDO, SIN_SABER_SI_QUEDO, useGuardar, type Quedo } from './guardar';
import type { NoSePudo } from './habituales';
import { paraDejarLaFicha } from './plantillas';
import { altasSinRepetir } from './una-vez';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

const TODOS = 'todos';
const tuyos = estanteDeLaApi<readonly EjercicioPropio[]>(1);
const buscados = estanteDeLaApi<readonly EjercicioEncontrado[]>(1);
/** Los que se mandaron a crear y no se sabe si quedaron (`una-vez.ts`). `habia`: cuántos tuyos se llamaban así antes. */
const altas = altasSinRepetir<{ readonly nombre: string; readonly clasificacion: ClasificacionDeEjercicio | null; readonly habia: number }>(nuevaClaveDeIdempotencia, (a, b) => a.nombre === b.nombre);
alSalirDeLaSesion(() => {
  tuyos.olvidar();
  buscados.olvidar();
  altas.olvidar();
});

// ─── Leer ─────────────────────────────────────────────────────────────────────────────────────

/** Los que cargaste a mano, también los retirados, con su imagen y su clasificación. */
export function useTusEjercicios(token: string, sesionPerdida: SesionPerdida, haceFalta = true) {
  const leer = useCallback(async () => {
    const r = await api.ejerciciosPropios(token);
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, sesionPerdida]);
  return useDelEstante<readonly EjercicioPropio[], PorQueNo>(tuyos, haceFalta ? TODOS : null, leer, 'de-nuevo');
}

/**
 * Los que encuentra BE: además del nombre que se ve sabe los otros («squat»), y si no hay ninguno trae lo que más se le parece. Con
 * `texto` en `null` (no hay nada escrito, o todavía se está escribiendo), no pide nada.
 */
export function useLosQueEncuentraBe(token: string, texto: string | null, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const r = await todasLasPaginas((f) => api.paginaDelCatalogoDeEjercicios(token, f.cursor ?? null, texto ?? ''));
    if (sesionPerdida(r)) return null;
    if (!r.ok) return { tipo: 'falla', motivo: porQueNo(r) } as const;
    sumarAlCatalogo(r.datos.data);
    return { tipo: 'lista', valor: r.datos.data } as const;
  }, [token, texto, sesionPerdida]);
  return useDelEstante<readonly EjercicioEncontrado[], PorQueNo>(buscados, texto, leer);
}

const loQueHay = (): readonly EjercicioPropio[] => {
  const hay = tuyos.ver(TODOS);
  return hay?.tipo === 'lista' ? hay.valor : [];
};
const conCambios = (exerciseId: string, cambios: Partial<EjercicioPropio>): readonly EjercicioPropio[] => loQueHay().map((x) => (x.exerciseId === exerciseId ? { ...x, ...cambios } : x));
const cuantosSeLlaman = (nombre: string, estos: readonly EjercicioPropio[] = loQueHay()): number => estos.filter((e) => claveDeNombreParecido(e.name) === claveDeNombreParecido(nombre)).length;

/** Los tuyos como están ahora en BE, y quedan a la vista. */
async function volverALeerLosTuyos(token: string) {
  const dejar = tuyos.paraDejar();
  const r = await api.ejerciciosPropios(token);
  if (r.ok) dejar(TODOS, r.datos.data);
  return r;
}
/** La ficha de uno, con los músculos y la imagen que tiene ahora, y queda a la vista. */
async function volverALeerSuFicha(token: string, exerciseId: string) {
  const dejar = paraDejarLaFicha();
  const r = await api.fichasVisualesDeEjercicios(token, [exerciseId]);
  const ficha = r.ok ? (r.datos.data.find((f) => f.exerciseId === exerciseId) ?? null) : null;
  if (ficha) dejar(exerciseId, ficha);
  return { r, ficha };
}
/** Al cerrar sin saber si un cambio quedó: se vuelve a leer, y lo que se ve es lo que hay. */
const volverAMirarlo = (token: string, exerciseId: string): void => void Promise.all([volverALeerLosTuyos(token), volverALeerSuFicha(token, exerciseId)]);

const hayQueMirar = (r: Resultado<unknown>): boolean => esIncierto(r) || esDeLaApi(r, 'VERSION_CONFLICT');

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
/** `faltaron`: quedó creado, pero no todo lo suyo. Va después de «quedó creado, pero». */
export interface Creado extends ElNuevo {
  readonly faltaron: string | null;
}

/**
 * Le pone los músculos a uno recién creado. Si ya tenía otros —los de un intento anterior que se había dado por perdido—, manda lo que
 * se eligió ahora. Devuelve lo que falta; `null` si quedaron.
 */
async function ponerleSusMusculos(token: string, { exerciseId, versionId }: { readonly exerciseId: string; readonly versionId: string }, zonas: readonly ZonaDelEjercicio[], intento: ReturnType<typeof useClaveDeIntento>, sesionPerdida: SesionPerdida): Promise<{ readonly falta: string | null } | null> {
  const buscada = eleccionDe(zonas);
  let expectedZonesVersion = 0;
  for (let vez = 0; ; vez += 1) {
    const pedido = { exerciseVersionId: versionId, expectedZonesVersion, muscleZones: [...zonas] };
    const clave = intento.actual(JSON.stringify(pedido));
    const dejar = paraDejarLaFicha();
    const r = await insistir(() => api.cambiarZonasDeEjercicio(token, exerciseId, pedido, clave));
    intento.registrar(r);
    if (sesionPerdida(r)) return null;
    if (r.ok) {
      dejar(exerciseId, r.datos.data);
      return { falta: null };
    }
    if (!hayQueMirar(r)) return { falta: 'no pudimos guardar sus músculos' };
    const ahora = await volverALeerSuFicha(token, exerciseId);
    if (sesionPerdida(ahora.r)) return null;
    if (!ahora.ficha) return { falta: 'no pudimos confirmar si quedaron sus músculos' };
    if (sonLosMismos(eleccionDe(ahora.ficha.muscleZones), buscada)) return { falta: null };
    if (vez > 0) return { falta: 'no pudimos guardar sus músculos' };
    expectedZonesVersion = ahora.ficha.zonesVersion;
  }
}

/** Son hasta tres pedidos: el ejercicio, sus músculos y lo que se haya corregido después de un corte. Volver a intentar no crea otro. */
export function useCrearUnEjercicio(token: string, sesionPerdida: SesionPerdida) {
  const { guardando: creando, guardar } = useGuardar();
  /** Cuál es esta ventana, para saber si lo que quedó en duda es suyo. */
  const [ventana] = useState<object>(() => ({}));
  const susMusculos = useClaveDeIntento();
  const suClase = useClaveDeIntento();
  const creado = useRef<{ readonly exerciseId: string; readonly versionId: string; readonly clasificacion: ClasificacionDeEjercicio | null } | null>(null);
  const crear = useCallback(
    ({ nombre, clasificacion, zonas }: LoQueSeCrea) =>
      guardar(async (): Promise<Creado | NoSePudo | null> => {
        if (!creado.current) {
          // Con otro nombre ya no es el mismo, y a uno tuyo no se le cambia el nombre: primero, si el de antes había quedado.
          const duda = altas.enDuda();
          if (duda && duda.ventana === ventana && duda.lo.nombre !== nombre) {
            const lista = await volverALeerLosTuyos(token);
            if (sesionPerdida(lista)) return null;
            if (!lista.ok) return { noSePudo: mensajeDeFallo(lista), enDuda: true };
            altas.olvidar();
            if (cuantosSeLlaman(duda.lo.nombre, lista.datos.data) > duda.lo.habia) return { noSePudo: `«${duda.lo.nombre}» había quedado creado, y está en los tuyos. Si además querés este, guardalo de nuevo.` };
          }
          const alta = altas.paraMandar({ nombre, clasificacion, habia: cuantosSeLlaman(nombre) }, ventana, (d) => cuantosSeLlaman(d.nombre) > d.habia);
          const r = await insistir(() => api.crearEjercicio(token, alta.lo.nombre, alta.clave, alta.lo.clasificacion ?? undefined));
          altas.registrar(alta, !esIncierto(r));
          if (sesionPerdida(r)) return null;
          if (!r.ok) return conLaDuda(r, esIncierto(r) ? SIN_SABER_SI_QUEDO : esDeLaApi(r, 'ACTION_FORBIDDEN') ? COPY_EJERCICIOS_PROPIOS.soloEntrenamiento : mensajeDeFallo(r));
          creado.current = { exerciseId: r.datos.data.exerciseId, versionId: r.datos.data.versionId, clasificacion: alta.lo.clasificacion };
          invalidarElCatalogo();
        }
        const este = creado.current;
        const faltan: string[] = [];
        if (zonas.length > 0) {
          const r = await ponerleSusMusculos(token, este, zonas, susMusculos, sesionPerdida);
          if (!r) return null;
          if (r.falta) faltan.push(r.falta);
        }
        // Con la lista al día antes de abrirlo, el nuevo se ve entero.
        const lista = await volverALeerLosTuyos(token);
        if (sesionPerdida(lista)) return null;
        const enLaLista = lista.ok ? lista.datos.data.find((e) => e.exerciseId === este.exerciseId) : undefined;
        // Si se había dado por perdido, quedó con la clasificación de aquel intento.
        if (!mismaClasificacion(este.clasificacion, clasificacion)) {
          const pedido = { expectedClassificationVersion: enLaLista?.classificationVersion ?? 0, classification: clasificacion ?? CLASIFICACION_VACIA };
          const clave = suClase.actual(JSON.stringify(pedido));
          const dejar = tuyos.paraDejar();
          const r = await insistir(() => api.cambiarClasificacionDeEjercicio(token, este.exerciseId, pedido, clave));
          suClase.registrar(r);
          if (sesionPerdida(r)) return null;
          if (r.ok) {
            creado.current = { ...este, clasificacion };
            dejar(TODOS, conCambios(este.exerciseId, { classification: r.datos.data.classification, classificationVersion: r.datos.data.classificationVersion }));
          } else faltan.push('no pudimos guardar cómo se clasifica');
        }
        return { exerciseId: este.exerciseId, faltaron: faltan.length > 0 ? faltan.join(' y ') : null, seVe: enLaLista !== undefined };
      }),
    [token, sesionPerdida, guardar, ventana, susMusculos, suClase],
  );
  /** Al cerrar sin saber si quedó: si está, aparece en los tuyos. */
  const alIrse = useCallback(() => {
    if (altas.enDuda()?.ventana === ventana) void volverALeerLosTuyos(token);
  }, [token, ventana]);
  return { creando, crear, alIrse };
}

// ─── Cambiar uno tuyo ─────────────────────────────────────────────────────────────────────────

const PARTE_DE_LO_DE_AHORA = 'Si guardás de nuevo, queda lo que elegiste acá.';

export function useCambiarSusMusculos(token: string, sesionPerdida: SesionPerdida) {
  const { guardando, guardar } = useGuardar();
  const intento = useClaveDeIntento();
  /** Con `ahora`, la ficha de este momento: guardar de nuevo parte de ella. */
  const cambiar = useCallback(
    (ficha: FichaVisualDeEjercicio, zonas: readonly ZonaDelEjercicio[]) =>
      guardar(async (): Promise<Quedo | (NoSePudo & { readonly ahora: FichaVisualDeEjercicio }) | null> => {
        const pedido = { exerciseVersionId: ficha.versionId, expectedZonesVersion: ficha.zonesVersion, muscleZones: [...zonas] };
        const clave = intento.actual(JSON.stringify(pedido));
        const dejar = paraDejarLaFicha();
        const r = await insistir(() => api.cambiarZonasDeEjercicio(token, ficha.exerciseId, pedido, clave));
        intento.registrar(r);
        if (sesionPerdida(r)) return null;
        if (r.ok) dejar(ficha.exerciseId, r.datos.data);
        else {
          if (!hayQueMirar(r)) return { noSePudo: mensajeDeFallo(r), ahora: ficha };
          const { r: leida, ficha: ahora } = await volverALeerSuFicha(token, ficha.exerciseId);
          if (sesionPerdida(leida)) return null;
          if (!ahora) return { ...conLaDuda(r, esIncierto(r) ? mensajeDeFallo(r) : 'Mientras los elegías cambiaron en otro lado, y no pudimos leer cuáles tiene. Reintentá.'), ahora: ficha };
          if (!sonLosMismos(eleccionDe(ahora.muscleZones), eleccionDe(zonas))) {
            if (ahora.zonesVersion === ficha.zonesVersion) return { noSePudo: 'No quedaron guardados: se cortó la conexión. Reintentá.', ahora };
            const tiene = ahora.muscleZones.length > 0 ? `ahora tiene ${musculosEnFrase(ahora.muscleZones.map((z) => z.zoneId))}` : 'ahora no tiene ninguno';
            return { noSePudo: `Mientras los elegías cambiaron en otro lado: ${tiene}. ${PARTE_DE_LO_DE_AHORA}`, ahora };
          }
          intento.descartar();
        }
        invalidarElCatalogo();
        return QUEDO;
      }),
    [token, sesionPerdida, guardar, intento],
  );
  const alIrse = useCallback((exerciseId: string) => (intento.quedoIncierto() ? volverAMirarlo(token, exerciseId) : undefined), [token, intento]);
  return { guardando, cambiar, alIrse };
}

export function useClasificarlo(token: string, sesionPerdida: SesionPerdida) {
  const { guardando, guardar } = useGuardar();
  const intento = useClaveDeIntento();
  const clasificar = useCallback(
    (propio: EjercicioPropio, classification: ClasificacionDeEjercicio) =>
      guardar(async (): Promise<Quedo | NoSePudo | null> => {
        const pedido = { expectedClassificationVersion: propio.classificationVersion ?? 0, classification };
        const clave = intento.actual(JSON.stringify(pedido));
        const dejar = tuyos.paraDejar();
        const r = await insistir(() => api.cambiarClasificacionDeEjercicio(token, propio.exerciseId, pedido, clave));
        intento.registrar(r);
        if (sesionPerdida(r)) return null;
        if (r.ok) dejar(TODOS, conCambios(propio.exerciseId, { classification: r.datos.data.classification, classificationVersion: r.datos.data.classificationVersion }));
        else {
          if (!hayQueMirar(r)) return { noSePudo: mensajeDeFallo(r) };
          const lista = await volverALeerLosTuyos(token);
          if (sesionPerdida(lista)) return null;
          const ahora = lista.ok ? lista.datos.data.find((e) => e.exerciseId === propio.exerciseId) : undefined;
          if (!ahora) return conLaDuda(r, esIncierto(r) ? mensajeDeFallo(r) : 'Mientras tanto cambió en otro lado, y no pudimos leer cómo quedó. Reintentá.');
          if (!mismaClasificacion(ahora.classification ?? null, classification)) {
            const noQuedo = (ahora.classificationVersion ?? 0) === (propio.classificationVersion ?? 0);
            return { noSePudo: noQuedo ? 'No quedó guardado: se cortó la conexión. Reintentá.' : `Mientras tanto cambió en otro lado. ${PARTE_DE_LO_DE_AHORA}` };
          }
          intento.descartar();
        }
        invalidarElCatalogo();
        return QUEDO;
      }),
    [token, sesionPerdida, guardar, intento],
  );
  const alIrse = useCallback((exerciseId: string) => (intento.quedoIncierto() ? volverAMirarlo(token, exerciseId) : undefined), [token, intento]);
  return { guardando, clasificar, alIrse };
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

  /** Lo que se mandó a hacer con la imagen de uno, y qué se dice si no quedó. `quedo` mira si ya está como se pidió. */
  const hacer = useCallback(
    async (
      propio: EjercicioPropio,
      ficha: FichaVisualDeEjercicio | null,
      intento: ReturnType<typeof useClaveDeIntento>,
      mandar: () => Promise<Resultado<{ readonly data: EjercicioPropio }>>,
      quedo: (ahora: EjercicioPropio) => boolean,
      dice: { readonly noQuedo: (r: Resultado<unknown>) => string; readonly cambio: string },
    ): Promise<Quedo | NoSePudo | null> => {
      const [dejarTuyos, dejarFicha] = [tuyos.paraDejar(), paraDejarLaFicha()];
      const dejarla = ({ exerciseId, image, imageVersion }: EjercicioPropio) => {
        dejarTuyos(TODOS, conCambios(exerciseId, { image, imageVersion }));
        if (ficha) dejarFicha(exerciseId, { ...ficha, image, imageVersion });
      };
      const r = await insistir(mandar);
      intento.registrar(r);
      if (sesionPerdida(r)) return null;
      if (r.ok) {
        dejarla(r.datos.data);
        return QUEDO;
      }
      if (!hayQueMirar(r)) return { noSePudo: dice.noQuedo(r) };
      const lista = await volverALeerLosTuyos(token);
      if (sesionPerdida(lista)) return null;
      const ahora = lista.ok ? lista.datos.data.find((e) => e.exerciseId === propio.exerciseId) : undefined;
      if (!ahora) return conLaDuda(r, mensajeDeFallo(r));
      dejarla(ahora);
      if (quedo(ahora)) {
        intento.descartar();
        return QUEDO;
      }
      return { noSePudo: ahora.imageVersion === propio.imageVersion ? dice.noQuedo(r) : dice.cambio };
    },
    [token, sesionPerdida],
  );

  const poner = useCallback(
    (propio: EjercicioPropio, ficha: FichaVisualDeEjercicio | null, imagen: ImagenElegida, lo: LoQueSeDeclara) =>
      guardar(async (): Promise<Quedo | NoSePudo | null> => {
        const de = JSON.stringify([lo.procedencia, lo.autoria]);
        if (subida.current?.imagen !== imagen || subida.current.de !== de) {
          subida.current = null;
          const clave = deSubir.actual(`${imagen.archivo.name}|${imagen.archivo.size}|${imagen.archivo.lastModified}|${de}`);
          const r = await insistir(() => subirImagen(token, imagen, { finalidad: 'EXERCISE_REFERENCE', procedencia: lo.procedencia, autoria: lo.autoria }, clave));
          deSubir.registrar(r);
          if (sesionPerdida(r)) return null;
          if (!r.ok) return { noSePudo: esDeLaApi(r, 'FILE_TYPE_NOT_ALLOWED', 'FILE_SIZE_NOT_ALLOWED', 'FILE_CONTENT_INVALID') ? COPY_EJERCICIOS_PROPIOS.imagenInvalida : COPY_EJERCICIOS_PROPIOS.imagenNoGuardada };
          subida.current = { imagen, de, mediaId: r.datos.data.mediaId };
        }
        const { mediaId } = subida.current;
        const pedido = { exerciseVersionId: propio.versionId, mediaId, expectedImageVersion: propio.imageVersion, altText: lo.alternativo, license: lo.licencia, technicalReview: lo.revision };
        const clave = deAsociar.actual(JSON.stringify(pedido));
        return hacer(propio, ficha, deAsociar, () => api.asociarImagenDeEjercicio(token, propio.exerciseId, pedido, clave), (ahora) => ahora.image?.mediaId === mediaId, {
          noQuedo: () => COPY_EJERCICIOS_PROPIOS.imagenNoGuardada,
          cambio: 'Mientras tanto, la imagen de este ejercicio cambió en otro lado. Si guardás de nuevo, queda la tuya.',
        });
      }),
    [token, sesionPerdida, guardar, hacer, deSubir, deAsociar],
  );
  const retirar = useCallback(
    (propio: EjercicioPropio, ficha: FichaVisualDeEjercicio | null) =>
      guardar(async (): Promise<Quedo | NoSePudo | null> => {
        const clave = deRetirar.actual(`${propio.exerciseId}|${propio.imageVersion}`);
        return hacer(propio, ficha, deRetirar, () => api.retirarImagenDeEjercicio(token, propio.exerciseId, propio.imageVersion, clave), (ahora) => ahora.image === null, {
          noQuedo: (r) => (esIncierto(r) ? 'No quedó retirada: se cortó la conexión. Reintentá.' : mensajeDeFallo(r)),
          cambio: 'Mientras tanto le pusieron otra imagen en otro lado. Si seguís, se retira esa.',
        });
      }),
    [token, guardar, hacer, deRetirar],
  );
  const alIrse = useCallback((exerciseId: string) => (deAsociar.quedoIncierto() || deRetirar.quedoIncierto() ? volverAMirarlo(token, exerciseId) : undefined), [token, deAsociar, deRetirar]);
  return { guardando, poner, retirar, alIrse };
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
        const clave = deConsultar.actual(numero);
        const r = await insistir(() => api.crearCandidatoDeEjercicio(token, numero, clave));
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
        const clave = deDecidir.actual(JSON.stringify([candidateId, decision]));
        const r = await insistir(() => api.resolverCandidatoDeEjercicio(token, candidateId, decision, clave));
        deDecidir.registrar(r);
        if (sesionPerdida(r)) return null;
        if (r.ok) {
          const { exercise, existingExercise } = r.datos.data;
          if (decision.decision === 'REJECT' || !exercise) return { nuevo: null };
          const exerciseId = existingExercise?.exerciseId ?? exercise.exerciseId;
          const ahora = await volverALeerElCatalogo(token, sesionPerdida);
          return { nuevo: { exerciseId, seVe: ahora?.ejercicios.some((e) => e.exerciseId === exerciseId) ?? false } };
        }
        if (esIncierto(r)) return { por: 'INCIERTO', noSePudo: COPY_INTEGRACIONES.resultadoIncierto };
        if (esDeLaApi(r, 'IMPORT_CANDIDATE_NOT_RESOLVABLE')) return { por: 'CERRADO', noSePudo: COPY_INTEGRACIONES.noResoluble };
        const delNombre = r.tipo === 'API' && esDeLaApi(r, 'INVALID_REQUEST', 'REVIEWED_CONTENT_INVALID', 'VALIDATION_FAILED') ? r.issues.filter((i) => i.path === 'reviewedContent.name') : [];
        if (delNombre.length > 0) return { por: 'NOMBRE', noSePudo: delNombre.some((i) => i.code === 'TOO_BIG') ? COPY_INTEGRACIONES.nombreLargo : 'Falta el nombre del ejercicio.' };
        return { por: 'OTRO', noSePudo: mensajeDeFallo(r) };
      }),
    [token, sesionPerdida, esperar, deDecidir],
  );
  /** Al cerrar sin saber si se importó: si está, aparece en la lista. */
  const alIrse = useCallback(() => {
    if (deDecidir.quedoIncierto()) void volverALeerElCatalogo(token, sesionPerdida);
  }, [token, sesionPerdida, deDecidir]);
  return { esperando, consultar, decidir, alIrse };
}
