'use client';

/**
 * Cargar o cambiar los músculos de un ejercicio tuyo. Si mientras tanto cambiaron en otro lado, se dice cuáles tiene ahora: guardar de
 * nuevo parte de esos.
 */
import type { FichaVisualDeEjercicio } from '@be/domain';
import { useId, useMemo, useState, type FormEvent } from 'react';
import { useCambiarSusMusculos } from '../datos/ejercicios';
import type { SesionPerdida } from '../datos/usar-estante';
import { Falla } from '../piezas/falla';
import { Cancelar, Ventana } from '../piezas/ventana';
import { ElegirMusculos } from './elegir-musculos';
import { eleccionDe, loElegido, sonLosMismos, type Eleccion } from './lectura';

export function CambiarMusculos({ token, sesionPerdida, ficha: laQueSeVio, alGuardar, alCerrar }: { token: string; sesionPerdida: SesionPerdida; ficha: FichaVisualDeEjercicio; alGuardar: () => void; alCerrar: () => void }) {
  const id = useId();
  /** La que hay en BE, hasta donde se sabe. */
  const [ficha, setFicha] = useState(laQueSeVio);
  const tenia = useMemo(() => eleccionDe(ficha.muscleZones), [ficha]);
  const [eleccion, setEleccion] = useState<Eleccion>(tenia);
  const [error, setError] = useState<string | null>(null);
  /** Se mandó y no se sabe si quedó: sigue así hasta la próxima respuesta. */
  const [enDuda, setEnDuda] = useState(false);
  const { guardando, cambiar, alIrse } = useCambiarSusMusculos(token, sesionPerdida);
  const cambio = !sonLosMismos(tenia, eleccion);
  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    if (!cambio && !enDuda) return alCerrar();
    setError(null);
    const r = await cambiar(ficha, loElegido(eleccion));
    if (!r) return;
    if ('noSePudo' in r) {
      setFicha(r.ahora);
      setEnDuda(r.enDuda ?? false);
      return setError(r.noSePudo);
    }
    alGuardar();
  };
  const cerrar = () => {
    alIrse(ficha.exerciseId);
    alCerrar();
  };
  return (
    <Ventana
      titulo={`Los músculos de «${ficha.name}»`}
      bajada="Es lo que muestra su ficha y lo que cuenta las series por músculo de un plan."
      ancho="grande"
      enviando={guardando}
      sinGuardar={cambio || enDuda ? 'los músculos' : null}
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
      <form id={id} onSubmit={(e) => void guardar(e)} noValidate>
        {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
        <ElegirMusculos eleccion={eleccion} alCambiar={setEleccion} deshabilitado={guardando} />
      </form>
    </Ventana>
  );
}
