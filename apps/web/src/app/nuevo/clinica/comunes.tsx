/** Lo que usan todas las pantallas de Clínica: una fecha con su aviso y una lista de fuentes. */
import { cuando, pasoMasDeUnAnio } from './lectura';

/** Un dato con más de un año lo dice siempre al lado de la fecha. */
export const Fecha = ({ fecha }: { fecha: string }) => (
  <span className="be-clinica__fecha">
    {cuando(fecha)}
    {pasoMasDeUnAnio(fecha) ? <small>Más de un año</small> : null}
  </span>
);

export interface FuenteALaVista {
  readonly texto: string;
  readonly url: string;
}
export const Fuentes = ({ fuentes }: { fuentes: readonly FuenteALaVista[] }) => (
  <ul className="be-clinica__fuentes">
    {[...new Map(fuentes.map((f) => [f.texto, f])).values()].map((f) => (
      <li key={f.texto}>
        <a href={f.url} target="_blank" rel="noreferrer">
          {f.texto}
          <span className="visualmente-oculto"> (se abre en otra pestaña)</span>
        </a>
      </li>
    ))}
  </ul>
);
