/**
 * Qué ejercicio es cada uno de los que se eligieron en lugar del planificado. El registro guarda la versión del ejercicio,
 * y la foto se pide por el ejercicio: mientras la app sigue abierta se sabe (se eligió acá), pero al reabrirla no. Se
 * busca una vez por su nombre y se acepta solo si la versión es la misma; si no aparece, queda el ícono, como siempre.
 */
import type { PrescripcionConObjetivos } from '@be/domain';
import { useEffect, useMemo, useState } from 'react';
import type { AccionesDeLaSesion } from '../../dibujo-de-la-sesion';
import type { SesionLocal } from '../../almacen-de-entrenamiento';
import { lineaDeLaSerie } from '../../sesion-en-curso';
import { ejercicioDeLaVersion, recordarEjercicioDeLaVersion, type EjercicioNombrado } from '../../sustitucion-de-ejercicio';

export interface EjercicioCambiado extends EjercicioNombrado {
  readonly exerciseId: string | null;
}

type Elegido = EjercicioNombrado & { readonly prescriptionId: string };

/**
 * La sesión del plan como se está haciendo: con el nombre y la foto de los que se cambiaron, para la pantalla de Hoy mientras
 * la sesión corre. La carga del plan no pasa al otro: se pidió para el planificado. Sin cambiados, la misma lista.
 */
export const comoSeEstaHaciendo = (prescripciones: readonly PrescripcionConObjetivos[], cambiados: ReadonlyMap<string, EjercicioCambiado>): readonly PrescripcionConObjetivos[] =>
  cambiados.size === 0
    ? prescripciones
    : prescripciones.map((p) => {
        const otro = cambiados.get(p.prescriptionId);
        return otro ? { ...p, exerciseVersionId: otro.versionId, exerciseName: otro.nombre, exerciseId: otro.exerciseId ?? '', image: null, suggestedLoad: null, sets: p.sets.map((s) => ({ ...s, target: { ...s.target, suggestedLoad: null } })) } : p;
      });

/** «Remo renegado · serie 2»: el ejercicio y la serie que corren en este teléfono, con el nombre del que se está haciendo. */
export function laSerieQueCorre(local: Pick<SesionLocal, 'foco' | 'sesion' | 'borrador'> | null | undefined): string | null {
  const otro = local?.borrador?.exercises.find((e) => e.substituted && e.prescriptionId === local.foco?.prescriptionId);
  if (!local?.sesion || !otro) return lineaDeLaSerie(local);
  return lineaDeLaSerie({ foco: local.foco, sesion: { ...local.sesion, prescriptions: local.sesion.prescriptions.map((p) => (p.prescriptionId === otro.prescriptionId ? { ...p, exerciseName: otro.performedExerciseName } : p)) } });
}

export function useEjerciciosCambiados(elegidos: readonly Elegido[], buscar: AccionesDeLaSesion['buscarEjercicios']): ReadonlyMap<string, EjercicioCambiado> {
  const [vuelta, setVuelta] = useState(0);
  // La lista llega nueva en cada dibujo: lo que importa es qué se eligió para cada uno.
  const clave = JSON.stringify(elegidos.map((e) => ({ prescriptionId: e.prescriptionId, versionId: e.versionId, nombre: e.nombre })));
  useEffect(() => {
    let vigente = true;
    const sinConocer = (JSON.parse(clave) as Elegido[]).filter((e) => ejercicioDeLaVersion(e.versionId) === null);
    if (sinConocer.length === 0) return;
    void Promise.all(
      sinConocer.map(async (e) => {
        const r = await buscar(e.nombre);
        const mismo = r.ok ? r.datos.data.find((x) => x.versionId === e.versionId) : undefined;
        if (mismo) recordarEjercicioDeLaVersion(e.versionId, mismo.exerciseId);
        return mismo !== undefined;
      }),
    ).then((hallados) => {
      if (vigente && hallados.includes(true)) setVuelta((v) => v + 1);
    });
    return () => {
      vigente = false;
    };
    // `buscar` es una función nueva en cada dibujo: se busca solo si cambió lo elegido.
  }, [clave]);
  return useMemo(() => new Map((JSON.parse(clave) as Elegido[]).map((e) => [e.prescriptionId, { versionId: e.versionId, nombre: e.nombre, exerciseId: ejercicioDeLaVersion(e.versionId) }])), [clave, vuelta]);
}
