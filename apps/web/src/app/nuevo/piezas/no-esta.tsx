'use client';

/**
 * El que dice la dirección no está entre los que se ven: lo cargó otra cuenta o el enlace está incompleto. Si la lista no se leyó
 * entera no se puede decir eso: puede ser uno de los que faltan.
 */
import { Enlace } from '../../../components/enlace';
import { Ventana } from './ventana';

export function NoEsta({ que, todos, reintentar, alCerrar }: { /** «ese ejercicio». */ que: string; /** La dirección de la lista entera. */ todos: string; /** `null`: se leyó todo, y no está. */ reintentar: (() => void) | null; alCerrar: () => void }) {
  return (
    <Ventana titulo={`${reintentar ? 'No pudimos leer' : 'No encontramos'} ${que}`} ancho="chica" enLaDireccion alCerrar={alCerrar}>
      <p>{reintentar ? 'Puede ser uno de los que faltan leer.' : 'Puede ser uno que cargó otra cuenta, o que el enlace esté incompleto.'}</p>
      {reintentar ? (
        <button type="button" className="be-boton be-boton--secundario" onClick={reintentar}>
          Reintentar
        </button>
      ) : (
        <Enlace href={todos} className="be-boton be-boton--secundario">
          Ver todos
        </Enlace>
      )}
    </Ventana>
  );
}
