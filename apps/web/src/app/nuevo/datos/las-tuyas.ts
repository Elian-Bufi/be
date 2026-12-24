'use client';

/**
 * Las plantillas de entrenamiento propias (API-TPL-02), las que quedaron en preparación (API-TPL-08) y cómo se abre el
 * editor con cada una (API-TPL-06 y 07). El editor es el del plan, que todavía está en la versión anterior: se abre allá y,
 * al guardar o descartar, vuelve acá (`hrefDelEditor`, `DESDE_LA_NUEVA`).
 */
import { COPY_PREPARACION_DE_PLANTILLA as PLT, todasLasPaginas, type ResumenDePreparacionDePlantilla } from '@be/domain';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAntesDeSalir } from '../../../components/salida-segura';
import { api, type Resultado } from '../../../lib/api';
import { mensajeDeFallo, useClaveDeIntento } from '../../../lib/intento';
import { useListaCompleta } from '../../../lib/lista-completa';
import { DESDE_LA_NUEVA, hrefDelEditor } from '../../pro/templates/training/vuelta';
import type { SesionPerdida } from './plantillas';

/** De a cuántas las da la API, y cuántas tandas se leen de una vez: cien plantillas antes de tener que pedir más. */
const LEER = { limite: 20, paginas: 5 } as const;

export function useLasTuyas(token: string, sesionPerdida: SesionPerdida) {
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
  const lista = useListaCompleta(pedir, sesionPerdida, LEER);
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

/** Abrir el editor: con una nueva (en blanco o como copia de una versión) o con los cambios de una que ya existe. */
export function useAbrirElEditor(token: string, sesionPerdida: SesionPerdida, alFallar: (texto: string) => void) {
  const router = useRouter();
  const antesDeSalir = useAntesDeSalir();
  const intento = useClaveDeIntento();
  const [abriendo, setAbriendo] = useState(false);
  const ir = useCallback(
    (r: Resultado<{ data: { draftId: string } }>) => {
      intento.registrar(r);
      if (sesionPerdida(r)) return;
      if (!r.ok) {
        setAbriendo(false);
        return alFallar(r.tipo === 'API' && r.codigo === 'TEMPLATE_ARCHIVED' ? PLT.archivada : mensajeDeFallo(r));
      }
      // Sigue «abriendo» hasta que la página cambia: un segundo toque en el medio no crea otra.
      antesDeSalir(() => router.push(hrefDelEditor(r.datos.data.draftId, DESDE_LA_NUEVA)));
    },
    [intento, sesionPerdida, alFallar, antesDeSalir, router],
  );
  return {
    abriendo,
    nueva: async (fromTemplateVersionId?: string) => {
      if (abriendo) return;
      setAbriendo(true);
      ir(await api.crearPreparacionDePlantilla(token, fromTemplateVersionId ? { fromTemplateVersionId } : {}, intento.actual(fromTemplateVersionId ?? 'en-blanco')));
    },
    editar: async (templateId: string) => {
      if (abriendo) return;
      setAbriendo(true);
      ir(await api.abrirPreparacionDePlantilla(token, templateId));
    },
  };
}
export type AbrirElEditor = ReturnType<typeof useAbrirElEditor>;
