'use client';

/**
 * Las plantillas de entrenamiento propias (API-TPL-02), las que quedaron en preparación (API-TPL-08) y cómo se abre el
 * editor con cada una (API-TPL-06 y 07). El editor es el del plan, que todavía está en la versión anterior: se abre allá y,
 * al guardar o descartar, vuelve acá (`hrefDelEditor`, `DESDE_LA_NUEVA`).
 * También, lo que cambia una plantilla sin tocar lo que tiene adentro: su nombre, su descripción y si está en uso.
 */
import {
  COPY_GUARDADO,
  COPY_PLANTILLAS,
  falloDeGuardado,
  todasLasPaginas,
  type CrearPlantillaDeEntrenamientoRequest,
  type EditarPlantillaRequest,
  type PlantillaDeEntrenamiento,
  type ResumenDePreparacionDePlantilla,
} from '@be/domain';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAntesDeSalir } from '../../../components/salida-segura';
import { api, type Resultado } from '../../../lib/api';
import { dejarAvisoPara } from '../../../lib/aviso-al-llegar';
import { cambiarLaDireccion } from '../../../lib/direccion';
import { mensajeDeFallo, useClaveDeIntento } from '../../../lib/intento';
import { useListaCompleta } from '../../../lib/lista-completa';
import { DESDE_LA_NUEVA, hrefDelEditor } from '../../pro/templates/training/vuelta';
import { hrefDeUnaPropia, RUTA_DE_PLANTILLAS } from '../plantillas/rutas';
import { paraDejarElDetalle, type SesionPerdida } from './plantillas';
import { useSigueAca } from './usar-estante';

/** De a cuántas las da la API, y cuántas tandas se leen de una vez: cien plantillas antes de tener que pedir más. */
const LEER = { limite: 20, paginas: 5 } as const;

/** Con `haceFalta` en falso (todavía no se van a ver), no pide nada. */
export function useLasTuyas(token: string, sesionPerdida: SesionPerdida, haceFalta = true) {
  const [sinArea, setSinArea] = useState(false);
  const pedir = useMemo(
    () => (filtro: { cursor?: string }) =>
      api.listarPlantillasDeEntrenamiento(token, filtro.cursor ? { cursor: filtro.cursor } : {}).then((r) => {
        // Un profesional sin Entrenamiento: esta parte no es para él. No es una falla.
        if (!r.ok && r.tipo === 'API' && r.codigo === 'ACTION_FORBIDDEN') setSinArea(true);
        return r;
      }),
    [token],
  );
  const lista = useListaCompleta(haceFalta ? pedir : null, sesionPerdida, LEER);
  return { ...lista, sinArea };
}

export type LecturaDePreparaciones = { readonly tipo: 'cargando' } | { readonly tipo: 'falla' } | { readonly tipo: 'lista'; readonly lista: readonly ResumenDePreparacionDePlantilla[] };

/** Lo que está en preparación, todo: es poco, y la lista lo necesita entero para saber qué plantilla tiene cambios. */
export function usePreparaciones(token: string, sesionPerdida: SesionPerdida): LecturaDePreparaciones {
  const [lectura, setLectura] = useState<LecturaDePreparaciones>({ tipo: 'cargando' });
  useEffect(() => {
    let vigente = true;
    void todasLasPaginas((f) => api.listarPreparacionesDePlantilla(token, f)).then((r) => {
      if (!vigente || sesionPerdida(r)) return;
      setLectura(r.ok ? { tipo: 'lista', lista: r.datos.data } : { tipo: 'falla' });
    });
    return () => {
      vigente = false;
    };
  }, [token, sesionPerdida]);
  return lectura;
}

export const cambiosDe = (l: LecturaDePreparaciones, templateId: string): ResumenDePreparacionDePlantilla | null => (l.tipo === 'lista' ? (l.lista.find((x) => x.templateId === templateId) ?? null) : null);

/** Lo que se dice cuando no se pudo guardar o cambiar una plantilla. */
function porQueNoSeGuardo(r: Resultado<unknown>): string {
  if (!r.ok && r.tipo === 'API') {
    if (r.codigo === 'TEMPLATE_NAME_TAKEN') return COPY_PLANTILLAS.nombreTomado;
    if (r.codigo === 'TEMPLATE_ARCHIVED') return 'La retiraste: volvé a ponerla en uso para cambiarla.';
    if (r.issues.some((i) => i.code === 'TEMPLATE_ORIGIN_NOT_OWN')) return 'Ese plan lo armó otra persona: solo se guardan como plantilla los tuyos.';
    if (r.codigo === 'EXERCISE_REFERENCE_INVALID') return 'Tiene un ejercicio que ya no está en tu catálogo: así no se puede guardar.';
    if (falloDeGuardado(r) === 'DEMASIADO_GRANDE') return COPY_GUARDADO.demasiadoGrande;
  }
  return mensajeDeFallo(r);
}

/**
 * Cambiar el nombre, la descripción o si está en uso (API-TPL-05): no crea una versión ni toca los planes que salieron de
 * ella. Devuelve cómo quedó o por qué no se pudo; `null`, si se perdió la sesión.
 */
export function useCambiarla(token: string, sesionPerdida: SesionPerdida) {
  const [cambiando, setCambiando] = useState(false);
  const cambiar = useCallback(
    async (p: Pick<PlantillaDeEntrenamiento, 'templateId' | 'version'>, que: Omit<EditarPlantillaRequest, 'expectedVersion'>): Promise<{ readonly quedo: PlantillaDeEntrenamiento } | { readonly noSePudo: string } | null> => {
      setCambiando(true);
      const dejarElDetalle = paraDejarElDetalle();
      const r = await api.editarPlantillaDeEntrenamiento(token, p.templateId, { expectedVersion: p.version, ...que });
      setCambiando(false);
      if (sesionPerdida(r)) return null;
      if (!r.ok) return { noSePudo: porQueNoSeGuardo(r) };
      dejarElDetalle(r.datos.data);
      return { quedo: r.datos.data };
    },
    [token, sesionPerdida],
  );
  return { cambiando, cambiar };
}

/** Guardar una plantilla nueva (API-TPL-01) y abrirla, con el aviso de lo que se guardó. Con `alQuedar`, no se va de la página: lo que sigue lo decide quien la pidió. */
export function useGuardarUnaNueva(token: string, sesionPerdida: SesionPerdida, alQuedar?: (p: Pick<PlantillaDeEntrenamiento, 'templateId' | 'name'>) => void) {
  const sigueAca = useSigueAca();
  const intento = useClaveDeIntento();
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const guardar = async (cuerpo: CrearPlantillaDeEntrenamientoRequest, aviso: string) => {
    if (guardando) return;
    setGuardando(true);
    setError(null);
    const dejarElDetalle = paraDejarElDetalle();
    // Lo mismo, mandado de nuevo después de un corte, es el mismo intento: no quedan dos.
    const r = await api.crearPlantillaDeEntrenamiento(token, cuerpo, intento.actual(JSON.stringify(cuerpo)));
    intento.registrar(r);
    if (sesionPerdida(r)) return;
    setGuardando(false);
    if (!r.ok) return setError(porQueNoSeGuardo(r));
    dejarElDetalle(r.datos.data);
    if (alQuedar) return alQuedar(r.datos.data);
    dejarAvisoPara(RUTA_DE_PLANTILLAS, aviso);
    // Si mientras se guardaba se fue a otra página, no se la mueve: el aviso la espera cuando vuelva.
    if (!sigueAca()) return;
    cambiarLaDireccion(hrefDeUnaPropia(r.datos.data.templateId), { agregarAlHistorial: true });
  };
  return { guardando, error, guardar };
}

/** Dónde se dice que no se pudo abrir: en la ventana que lo pidió, o en la página. */
type AlFallar = (texto: string) => void;

/**
 * Abrir el editor: con una nueva (en blanco o como copia de una versión) o con los cambios de una que ya existe.
 *
 * Va en la página, y las ventanas lo reciben: si se corta la red, cerrar la ventana y volver a tocar es el mismo intento, y no
 * deja otra plantilla sin terminar.
 */
export function useAbrirElEditor(token: string, sesionPerdida: SesionPerdida) {
  const router = useRouter();
  const antesDeSalir = useAntesDeSalir();
  const sigueAca = useSigueAca();
  const intento = useClaveDeIntento();
  const [abriendo, setAbriendo] = useState(false);
  const ir = (r: Resultado<{ data: { draftId: string } }>, alFallar: AlFallar) => {
    if (sesionPerdida(r)) return;
    if (!r.ok) {
      setAbriendo(false);
      return alFallar(porQueNoSeGuardo(r));
    }
    // Si mientras se abría se fue a otra página, no se la mueve: lo que se preparó queda en la lista, sin terminar.
    if (!sigueAca()) return;
    // Sigue «abriendo» hasta que la página cambia: un segundo toque en el medio no crea otra.
    antesDeSalir(() => router.push(hrefDelEditor(r.datos.data.draftId, DESDE_LA_NUEVA)));
  };
  return {
    abriendo,
    nueva: async (fromTemplateVersionId: string | undefined, alFallar: AlFallar) => {
      if (abriendo) return;
      setAbriendo(true);
      const r = await api.crearPreparacionDePlantilla(token, fromTemplateVersionId ? { fromTemplateVersionId } : {}, intento.actual(fromTemplateVersionId ?? 'en-blanco'));
      intento.registrar(r);
      ir(r, alFallar);
    },
    editar: async (templateId: string, alFallar: AlFallar) => {
      if (abriendo) return;
      setAbriendo(true);
      ir(await api.abrirPreparacionDePlantilla(token, templateId), alFallar);
    },
  };
}
export type AbrirElEditor = ReturnType<typeof useAbrirElEditor>;
