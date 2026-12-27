/** Las series que hizo de un ejercicio en una sesión, una al lado de la otra: las de calentamiento van primero y no se cuentan. */
import { numero, textoDelEsfuerzo, type NotacionDelEsfuerzo } from '@be/domain';
import { laSerie } from '../general/dia';
import type { EjercicioDelDia } from './dia';
import type { SerieHecha } from './lectura';

export const tieneSeries = ({ hecho, aproximaciones }: EjercicioDelDia): boolean => hecho.series.length + aproximaciones.length > 0;
/** Si alguna se apartó de lo indicado: esas llevan un borde. */
export const algunaDistinta = ({ comparado }: EjercicioDelDia): boolean => comparado?.series.some((s) => s.conDiferencia) ?? false;

export function LasSeries({ de: { hecho, comparado, aproximaciones }, notacion }: { de: EjercicioDelDia; notacion: NotacionDelEsfuerzo }) {
  const distintas = new Set(comparado?.series.filter((s) => s.conDiferencia).map((s) => s.numero));
  return (
    <ol className="be-entreno-series">
      {aproximaciones.map((s) => (
        <li key={`a${s.setIndex}`} data-aproximacion="">
          {laSerie({ carga: s.load?.value ?? null, unidad: s.load?.unit ?? null, reps: s.completedRepetitions, segundos: s.durationSeconds ?? null })}
          <small>calentamiento</small>
        </li>
      ))}
      {hecho.series.map((s) => (
        <UnaSerie key={s.numero} serie={s} notacion={notacion} distinta={distintas.has(s.numero)} />
      ))}
    </ol>
  );
}

function UnaSerie({ serie: s, notacion, distinta }: { serie: SerieHecha; notacion: NotacionDelEsfuerzo; distinta: boolean }) {
  const esfuerzo = textoDelEsfuerzo(s.rir, notacion);
  return (
    <li data-distinta={distinta ? '' : undefined}>
      <span className="visualmente-oculto">Serie {numero(s.numero)}: </span>
      {laSerie({ carga: s.carga?.value ?? null, unidad: s.carga?.unit ?? null, reps: s.repeticiones, segundos: s.segundos })}
      {esfuerzo ? <small>{esfuerzo}</small> : null}
    </li>
  );
}
