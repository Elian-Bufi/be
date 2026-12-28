'use client';

/**
 * Las notas sobre una persona: las propias, que solo ve quien las escribe (API-NPP-01 y 03), y las de coordinación, para quien la
 * acompaña en otra área (API-CRD-01 y 02).
 * - **Un corte no deja dos notas iguales.** La duda es de la persona y no de la ventana: se cierra, se vuelve y el reintento manda lo
 *   mismo con la misma clave (`una-vez.ts`). Si mientras tanto se cambió el texto, se dice qué quedó y lo nuevo sigue escrito.
 * - **Lo que se está escribiendo espera en la memoria de la pestaña,** nunca en el navegador: es sobre la salud de alguien. Cerrar el
 *   contexto o pasar a otra ficha no lo pierde; al salir de la sesión se borra.
 */
import { type Alcance, type CrearNotaDeCoordinacionRequest, type DestinatariosPosiblesResponse, type NotaPropia } from '@be/domain';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api, nuevaClaveDeIdempotencia } from '../../../lib/api';
import { ClavesPorPedido } from '../../../lib/clave-de-intento';
import { esIncierto, mensajeDeFallo } from '../../../lib/intento';
import { restarDias } from '../../pro/advisees/seguimiento/estado';
import { dejarLaNota, type DeQuien } from './contexto';
import { conLaDuda, esDeLaApi, insistir, mandarOAclarar, QUEDO, SIN_SABER_SI_QUEDO, useGuardar, type Quedo } from './guardar';
import type { NoSePudo } from './habituales';
import { altasSinRepetir } from './una-vez';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo } from './usar-estante';

/** Las de una persona no se mezclan con las de otra. */
function altasPorPersona<L>(seLlamanIgual: (a: L, b: L) => boolean) {
  const todas = new Map<string, { readonly altas: ReturnType<typeof altasSinRepetir<L>>; readonly ventana: object }>();
  return {
    de: (id: string) => {
      const hay = todas.get(id) ?? { altas: altasSinRepetir<L>(nuevaClaveDeIdempotencia, seLlamanIgual), ventana: {} };
      todas.set(id, hay);
      return hay;
    },
    olvidar: () => todas.clear(),
  };
}

const elMismoTexto = (a: string, b: string): boolean => a === b;
const laMismaNota = (a: CrearNotaDeCoordinacionRequest, b: CrearNotaDeCoordinacionRequest): boolean => JSON.stringify(a) === JSON.stringify(b);
const lasPropias = altasPorPersona<string>(elMismoTexto);
const lasDeCoordinacion = altasPorPersona<CrearNotaDeCoordinacionRequest>(laMismaNota);
const borradores = new Map<string, string>();
const losQueMiran = new Set<() => void>();
const miranElBorrador = (avisar: () => void) => {
  losQueMiran.add(avisar);
  return () => void losQueMiran.delete(avisar);
};
let archivos = new ClavesPorPedido(nuevaClaveDeIdempotencia);
const destinatarios = estanteDeLaApi<DestinatariosPosiblesResponse['data']>(1);
const citables = estanteDeLaApi<readonly LoQueSePuedeCitar[]>(1);
alSalirDeLaSesion(() => {
  lasPropias.olvidar();
  lasDeCoordinacion.olvidar();
  borradores.clear();
  archivos = new ClavesPorPedido(nuevaClaveDeIdempotencia);
  destinatarios.olvidar();
  citables.olvidar();
});

// ─── Las propias ──────────────────────────────────────────────────────────────────────────────

/** Lo que se está escribiendo sobre esa persona. Recargar o cerrar la pestaña con algo escrito pregunta. */
export function useBorradorDeNota(id: string) {
  // Se escribe en el contexto y también mientras se carga un formulario, encima: es el mismo.
  const texto = useSyncExternalStore(
    miranElBorrador,
    () => borradores.get(id) ?? '',
    () => '',
  );
  const escribir = useCallback(
    (nuevo: string) => {
      if (nuevo) borradores.set(id, nuevo);
      else borradores.delete(id);
      for (const avisar of losQueMiran) avisar();
    },
    [id],
  );
  const hay = texto.trim() !== '';
  useEffect(() => {
    if (!hay) return undefined;
    const alIrse = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', alIrse);
    return () => window.removeEventListener('beforeunload', alIrse);
  }, [hay]);
  return { texto, escribir };
}

export interface NotaGuardada {
  readonly nota: NotaPropia;
  /** Quedó como se había escrito antes de un corte: lo que se cambió después todavía no se guardó. */
  readonly conLoDeAntes: boolean;
}

export function useNotas({ token, id, sesionPerdida }: DeQuien) {
  const { guardando, guardar } = useGuardar();
  const agregar = useCallback(
    (texto: string) =>
      guardar(async (): Promise<NotaGuardada | NoSePudo | null> => {
        const { altas, ventana } = lasPropias.de(id);
        const { r, mando, enDuda } = await mandarOAclarar(altas, texto, ventana, elMismoTexto, (text, clave) => api.agregarNotaPropia(token, id, { text }, clave));
        if (sesionPerdida(r)) return null;
        if (!r.ok) return { noSePudo: enDuda ? SIN_SABER_SI_QUEDO : mensajeDeFallo(r), enDuda };
        dejarLaNota(id, r.datos.data);
        return { nota: r.datos.data, conLoDeAntes: mando !== texto };
      }),
    [token, id, sesionPerdida, guardar],
  );
  const archivar = useCallback(
    (noteId: string) =>
      guardar(async (): Promise<Quedo | NoSePudo | null> => {
        const clave = archivos.actual(noteId);
        const r = await insistir(() => api.archivarNotaPropia(token, noteId, clave));
        archivos.registrar(noteId, { ok: r.ok, incierto: esIncierto(r) });
        if (sesionPerdida(r)) return null;
        if (!r.ok) return conLaDuda(r, mensajeDeFallo(r));
        dejarLaNota(id, r.datos.data);
        return QUEDO;
      }),
    [token, id, sesionPerdida, guardar],
  );
  return { guardando, agregar, archivar };
}

// ─── Las de coordinación ──────────────────────────────────────────────────────────────────────

/** Desde qué áreas puede escribir quien mira y quién más la acompaña hoy. Se lee cada vez: el equipo puede cambiar. */
export function useDestinatarios({ token, id, sesionPerdida }: DeQuien) {
  const leer = useCallback(async () => {
    const r = await api.destinatariosDeNota(token, id);
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, id, sesionPerdida]);
  return useDelEstante<DestinatariosPosiblesResponse['data'], PorQueNo>(destinatarios, id, leer, 'de-cero');
}

type Cita = NonNullable<CrearNotaDeCoordinacionRequest['references']>[number];
/** Algo propio que una nota puede nombrar: un plan, una revisión o una toma, con su día. */
export interface LoQueSePuedeCitar extends Cita {
  readonly titulo: string;
  readonly dia: string;
}
const HITOS: Readonly<Record<Alcance, { readonly dominio: string; readonly tipos: string }>> = {
  NUTRICION: { dominio: 'NUTRITION', tipos: 'NUTRITION_PLAN_ACTIVATED,NUTRITION_REVIEW_RECORDED' },
  ENTRENAMIENTO: { dominio: 'TRAINING', tipos: 'TRAINING_PLAN_ACTIVATED,TRAINING_REVIEW_RECORDED' },
  ANTROPOMETRIA: { dominio: 'ANTHROPOMETRY', tipos: 'ANTHROPOMETRIC_EVALUATION_RECORDED' },
};
const UN_ANIO = 365;

/** Los del último año en esa área. */
export function useLoQueSePuedeCitar({ token, id, sesionPerdida }: DeQuien, area: Alcance | null, hoy: string, admitidos: readonly string[]) {
  const leer = useCallback(async () => {
    const { dominio, tipos } = HITOS[area ?? 'NUTRICION'];
    const r = await api.lineaDeTiempo(token, id, { periodStart: restarDias(hoy, UN_ANIO), periodEnd: hoy, domain: dominio, type: tipos, counts: 'matching', limit: '50' });
    if (sesionPerdida(r)) return null;
    if (!r.ok) return { tipo: 'falla', motivo: porQueNo(r) } as const;
    const valor = r.datos.data.entries.filter((e) => admitidos.includes(e.source.type)).map((e) => ({ type: e.source.type as Cita['type'], id: e.source.id, titulo: e.title, dia: e.occurredDate }));
    return { tipo: 'lista', valor } as const;
  }, [token, id, area, hoy, admitidos, sesionPerdida]);
  return useDelEstante<readonly LoQueSePuedeCitar[], PorQueNo>(citables, area ? `${id}|${area}` : null, leer);
}

/** Lo que no se pudo mandar, y si hay que volver a leer a quién se le puede escribir. */
export type NoSeMando = NoSePudo & { readonly cambioElEquipo?: boolean };

export function useMandarNota({ token, id, sesionPerdida }: DeQuien) {
  const { guardando, guardar } = useGuardar();
  /** Cuál es esta ventana: lo que otra dejó en duda es otra nota, salvo que diga lo mismo. */
  const [ventana] = useState<object>(() => ({}));
  const mandar = useCallback(
    (nota: CrearNotaDeCoordinacionRequest) =>
      guardar(async (): Promise<{ readonly conLoDeAntes: boolean } | NoSeMando | null> => {
        const { r, mando, enDuda } = await mandarOAclarar(lasDeCoordinacion.de(id).altas, nota, ventana, laMismaNota, (lo, clave) => api.crearNotaDeCoordinacion(token, id, lo, clave));
        if (sesionPerdida(r)) return null;
        if (r.ok) return { conLoDeAntes: !laMismaNota(mando, nota) };
        if (esDeLaApi(r, 'COORDINATION_RECIPIENT_NOT_AVAILABLE')) return { noSePudo: 'Esa persona ya no la acompaña, o cambió su permiso. Elegí de nuevo a quién le escribís.', cambioElEquipo: true };
        if (esDeLaApi(r, 'COORDINATION_REFERENCE_INVALID')) return { noSePudo: 'Algo de lo que citás ya no está disponible. Sacalo y mandala de nuevo.' };
        return { noSePudo: enDuda ? 'No pudimos confirmar si salió. Reintentá: si ya estaba, no se manda otra.' : mensajeDeFallo(r), enDuda };
      }),
    [token, id, sesionPerdida, guardar, ventana],
  );
  return { guardando, mandar };
}
