'use client';

/**
 * El que dice la dirección no está entre los que se ven: lo cargó otra cuenta o el enlace está incompleto. Si la lista no se leyó
 * entera no se puede decir eso: puede ser uno de los que faltan.
 */
import { Enlace } from '../../../components/enlace';
import { Ventana } from './ventana';

export function NoEsta({
  que,
  puedeSer,
  todos,
  enFemenino = false,
  reintentar,
  alCerrar,
}: {
  /** «ese ejercicio». */
  que: string;
  /** Por qué puede no estar, si no es por haberlo cargado otra cuenta: «que ya no tengan un vínculo». */
  puedeSer?: string;
  /** La dirección de la lista entera. */
  todos: string;
  /** Lo que falta es «una receta», y no «un ejercicio». */
  enFemenino?: boolean;
  /** `null`: se leyó todo, y no está. */
  reintentar: (() => void) | null;
  alCerrar: () => void;
}) {
  const [uno, deLos] = enFemenino ? ['una', 'de las'] : ['uno', 'de los'];
  return (
    <Ventana titulo={`${reintentar ? 'No pudimos leer' : 'No encontramos'} ${que}`} ancho="chica" enLaDireccion alCerrar={alCerrar}>
      <p>{reintentar ? `Puede ser ${uno} ${deLos} que faltan leer.` : `Puede ser ${puedeSer ?? `${uno} que cargó otra cuenta`}, o que el enlace esté incompleto.`}</p>
      {reintentar ? (
        <button type="button" className="be-boton be-boton--secundario" onClick={reintentar}>
          Reintentar
        </button>
      ) : (
        <Enlace href={todos} className="be-boton be-boton--secundario">
          Ver {enFemenino ? 'todas' : 'todos'}
        </Enlace>
      )}
    </Ventana>
  );
}
