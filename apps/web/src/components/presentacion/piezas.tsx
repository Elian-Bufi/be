/**
 * Piezas de las páginas de presentación del website: la portada para profesionales (app/page.tsx) y la del servicio
 * de seguimiento (app/seguimiento/page.tsx). Mismo dibujo en las dos (presentacion.css).
 */
import type { ReactNode } from 'react';
import { DatosDeLaLamina } from './datos-de-la-lamina';
import { LaminaDeMuestra } from './lamina-de-muestra';

/** El encabezado de una sección: la regla con su número, el título y, si hay, la bajada. `partida`: la bajada al costado. */
export function Cabeza({ numero, antetitulo, id, titulo, partida = false, children }: { numero: string; antetitulo: string; id: string; titulo: ReactNode; partida?: boolean; children?: ReactNode }) {
  return (
    <div className={`pt-cabeza${partida ? ' pt-cabeza--partida' : ''}`}>
      <p className="pt-regla">
        <b>{numero}</b>
        {antetitulo}
      </p>
      <h2 id={id}>{titulo}</h2>
      {children ? <p className="pt-bajada">{children}</p> : null}
    </div>
  );
}

/**
 * Una lámina: un gráfico propio con datos de muestra, numerado como en una revista, con su leyenda y, si tiene, su pie y
 * sus datos en una tabla. En una banda Azul noche (`noche`), va en una caja; en el blanco, con un filete arriba.
 */
export function Lamina({
  numero,
  titulo,
  detalle,
  leyenda,
  grafico,
  resumen,
  pie,
  datos = false,
  noche = false,
}: {
  numero: string;
  titulo: string;
  detalle: string;
  leyenda?: ReactNode;
  grafico: 'nutricion' | 'series' | 'composicion' | 'medidas' | 'diario';
  resumen: string;
  pie?: ReactNode;
  datos?: boolean;
  noche?: boolean;
}) {
  const lamina = (
    <div className={`pt-lamina${noche ? ' pt-lamina--noche' : ''}`}>
      <div className="pt-lamina__cabeza">
        <p className="pt-lamina__titulo">
          <span className="pt-lamina__n">Lámina {numero}</span>
          {titulo}
          <span>{detalle}</span>
        </p>
        <span className="pt-chip">Datos de muestra</span>
      </div>
      {leyenda ? (
        <div className="pt-leyenda" aria-hidden="true">
          {leyenda}
        </div>
      ) : null}
      <LaminaDeMuestra grafico={grafico} titulo={`Lámina ${numero}: ${titulo}, con datos de muestra`} resumen={resumen} />
      {pie || datos ? (
        <div className="pt-lamina__pie">
          {pie ? <span>{pie}</span> : null}
          {datos && grafico !== 'medidas' && grafico !== 'diario' ? <DatosDeLaLamina grafico={grafico} /> : null}
        </div>
      ) : null}
    </div>
  );
  return noche ? lamina : <figure className="pt-figura">{lamina}</figure>;
}

/** Un paso de «Cómo funciona», con su número; en la página del servicio, el número es la semana («3–4»). */
export function Paso({ numero, titulo, children }: { numero: number | string; titulo: string; children: ReactNode }) {
  return (
    <li className="pt-paso">
      <span className="pt-paso__n" aria-hidden="true">
        {numero}
      </span>
      <h3>{titulo}</h3>
      <p>{children}</p>
    </li>
  );
}

/** Una pregunta frecuente que se abre y se cierra sin JavaScript. */
export function Pregunta({ titulo, abierta = false, children }: { titulo: string; abierta?: boolean; children: ReactNode }) {
  return (
    <details className="pt-pregunta" open={abierta}>
      <summary className="pt-pregunta__titulo">{titulo}</summary>
      <p>{children}</p>
    </details>
  );
}
