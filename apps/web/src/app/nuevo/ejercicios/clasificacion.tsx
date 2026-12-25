'use client';

/**
 * Clasificar un ejercicio tuyo: el movimiento, con qué se hace, cuántas articulaciones mueve y su grupo. Es lo que usan los
 * filtros, acá y al agregar ejercicios a un plan; no cambia ningún plan. Cada dato puede quedar sin indicar.
 */
import {
  ARTICULACIONES,
  CLASIFICACION_VACIA,
  EQUIPAMIENTOS,
  GRUPOS_MUSCULARES,
  NOMBRE_DE_LAS_ARTICULACIONES,
  NOMBRE_DEL_EQUIPAMIENTO,
  NOMBRE_DEL_GRUPO_MUSCULAR,
  NOMBRE_DEL_PATRON,
  PATRONES_DE_MOVIMIENTO,
  type ClasificacionDeEjercicio,
  type EjercicioPropio,
} from '@be/domain';
import { useId, useState, type FormEvent } from 'react';
import { useClasificarlo } from '../datos/ejercicios';
import type { SesionPerdida } from '../datos/usar-estante';
import { Falla } from '../piezas/falla';
import { Pastillas } from '../piezas/pastillas';
import { Cancelar, Ventana } from '../piezas/ventana';
import { alternar, alternarEquipo, mismaClasificacion } from './lectura';

/** «Otro» va al final en las dos listas: el orden es el del dominio. */
const opcionesDe = <V extends string>(valores: readonly V[], nombres: Readonly<Record<V, string>>, apagadas: boolean) => valores.map((v) => ({ valor: v, texto: nombres[v], apagada: apagadas }));

export function CamposDeClasificacion({ valor, alCambiar, deshabilitados = false }: { valor: ClasificacionDeEjercicio; alCambiar: (c: ClasificacionDeEjercicio) => void; deshabilitados?: boolean }) {
  return (
    <>
      <Pastillas
        etiqueta="Movimiento"
        aLaVista
        opciones={opcionesDe(PATRONES_DE_MOVIMIENTO, NOMBRE_DEL_PATRON, deshabilitados)}
        elegidas={valor.movementPattern ? [valor.movementPattern] : []}
        alTocar={(v) => alCambiar({ ...valor, movementPattern: alternar(valor.movementPattern, v) })}
      />
      <Pastillas
        etiqueta="Con qué se hace"
        aLaVista
        ayuda="Todo lo que se usa, también los apoyos: el banco, la colchoneta."
        opciones={opcionesDe(EQUIPAMIENTOS, NOMBRE_DEL_EQUIPAMIENTO, deshabilitados)}
        elegidas={valor.equipment}
        alTocar={(v) => alCambiar({ ...valor, equipment: alternarEquipo(valor.equipment, v) })}
      />
      <Pastillas
        etiqueta="Articulaciones que mueve"
        aLaVista
        opciones={ARTICULACIONES.map((a) => ({ valor: a, texto: a === 'SINGLE' ? 'Una' : 'Varias', dice: NOMBRE_DE_LAS_ARTICULACIONES[a].toLowerCase(), apagada: deshabilitados }))}
        elegidas={valor.joints ? [valor.joints] : []}
        alTocar={(v) => alCambiar({ ...valor, joints: alternar(valor.joints, v) })}
      />
      <Pastillas
        etiqueta="Grupo muscular"
        aLaVista
        opciones={opcionesDe(GRUPOS_MUSCULARES, NOMBRE_DEL_GRUPO_MUSCULAR, deshabilitados)}
        elegidas={valor.muscleGroup ? [valor.muscleGroup] : []}
        alTocar={(v) => alCambiar({ ...valor, muscleGroup: alternar(valor.muscleGroup, v) })}
      />
    </>
  );
}

export function Clasificar({ token, sesionPerdida, propio, alGuardar, alCerrar }: { token: string; sesionPerdida: SesionPerdida; propio: EjercicioPropio; alGuardar: () => void; alCerrar: () => void }) {
  const id = useId();
  const tenia = propio.classification ?? CLASIFICACION_VACIA;
  const [valor, setValor] = useState<ClasificacionDeEjercicio>(tenia);
  const [error, setError] = useState<string | null>(null);
  /** Se mandó y no se sabe si quedó: sigue así hasta la próxima respuesta. */
  const [enDuda, setEnDuda] = useState(false);
  const { guardando, clasificar, alIrse } = useClasificarlo(token, sesionPerdida);
  const cambio = !mismaClasificacion(tenia, valor);
  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    if (!cambio && !enDuda) return alCerrar();
    setError(null);
    const r = await clasificar(propio, valor);
    if (!r) return;
    if ('noSePudo' in r) {
      setEnDuda(r.enDuda ?? false);
      return setError(r.noSePudo);
    }
    alGuardar();
  };
  const cerrar = () => {
    alIrse(propio.exerciseId);
    alCerrar();
  };
  return (
    <Ventana
      titulo={`Clasificar «${propio.name}»`}
      bajada="La usan los filtros para encontrarlo. No cambia ningún plan."
      enviando={guardando}
      sinGuardar={cambio || enDuda ? 'la clasificación' : null}
      enDuda={enDuda}
      alCerrar={cerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={guardando || undefined}>
            {guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id={id} className="be-formulario" onSubmit={(e) => void guardar(e)} noValidate>
        {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
        <CamposDeClasificacion valor={valor} alCambiar={setValor} deshabilitados={guardando} />
      </form>
    </Ventana>
  );
}
