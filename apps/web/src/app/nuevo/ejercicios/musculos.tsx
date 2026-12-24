'use client';

/** Cargar o cambiar los músculos de un ejercicio tuyo. Vale para la versión que se vio: si cambió en otra pestaña, se dice. */
import type { FichaVisualDeEjercicio } from '@be/domain';
import { useId, useState, type FormEvent } from 'react';
import { useCambiarSusMusculos } from '../datos/ejercicios';
import type { SesionPerdida } from '../datos/usar-estante';
import { Falla } from '../piezas/falla';
import { Cancelar, Ventana } from '../piezas/ventana';
import { ElegirMusculos } from './elegir-musculos';
import { eleccionDe, loElegido, sonLosMismos, type Eleccion } from './lectura';

export function CambiarMusculos({ token, sesionPerdida, ficha, alGuardar, alCerrar }: { token: string; sesionPerdida: SesionPerdida; ficha: FichaVisualDeEjercicio; alGuardar: () => void; alCerrar: () => void }) {
  const id = useId();
  const [tenia] = useState<Eleccion>(() => eleccionDe(ficha.muscleZones));
  const [eleccion, setEleccion] = useState<Eleccion>(tenia);
  const [error, setError] = useState<string | null>(null);
  const { guardando, cambiar } = useCambiarSusMusculos(token, sesionPerdida);
  const cambio = !sonLosMismos(tenia, eleccion);
  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    if (!cambio) return alCerrar();
    setError(null);
    const r = await cambiar(ficha, loElegido(eleccion));
    if (!r) return;
    if ('noSePudo' in r) return setError(r.noSePudo);
    alGuardar();
  };
  return (
    <Ventana
      titulo={`Los músculos de «${ficha.name}»`}
      bajada="Es lo que muestra su ficha y lo que cuenta las series por músculo de un plan."
      ancho="grande"
      enviando={guardando}
      sinGuardar={cambio ? 'los músculos' : null}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={guardando || undefined}>
            {guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id={id} onSubmit={(e) => void guardar(e)} noValidate>
        {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
        <ElegirMusculos eleccion={eleccion} alCambiar={setEleccion} deshabilitado={guardando} />
      </form>
    </Ventana>
  );
}
