/** Lo que no se pudo leer, dicho en su lugar y sin tapar el resto: con la forma de volver a probar o de cerrarlo. */
import { Icono } from '../../../components/icono';

export function Falla({ texto, reintentar, alCerrar }: { texto: string; reintentar?: () => void; alCerrar?: () => void }) {
  return (
    <div className="be-falla" role="alert">
      <Icono nombre="aviso" />
      <p>{texto}</p>
      {reintentar ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => reintentar()}>
          Reintentar
        </button>
      ) : null}
      {alCerrar ? (
        <button type="button" className="be-redondo" onClick={alCerrar} aria-label="Cerrar">
          <Icono nombre="cerrar" />
        </button>
      ) : null}
    </div>
  );
}

/** La misma falla, en el lugar del dibujo de una tapa. Va por encima del enlace que la abre. */
export function FallaEnLaTapa({ reintentar }: { reintentar: () => void }) {
  return (
    <span className="be-tapa__falla">
      No se pudo leer.
      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={reintentar}>
        Reintentar
      </button>
    </span>
  );
}
