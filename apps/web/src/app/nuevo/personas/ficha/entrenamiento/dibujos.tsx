/** Los dibujos chicos de Entrenamiento: van al lado de un número que ya lo dice, así que para el lector de pantalla no existen. */
import { diasEntreFechas } from '@be/domain';
import type { Punto } from './lectura';

const ANCHO = 72;
const ALTO = 14;
/** Lo que entra el punto, para que no se corte en los bordes. */
const AIRE = 3;

/**
 * La carga en el año, en escalones: queda donde está hasta la sesión en que cambia. Todos van entre las mismas dos fechas, así se
 * comparan entre sí. Lo que va después de la fecha que se mira, tenue.
 */
export function Escalones({ puntos, desde, hasta, al }: { puntos: readonly Punto[]; desde: string; hasta: string; al: string }) {
  if (puntos.length === 0) return null;
  const dias = Math.max(1, diasEntreFechas(desde, hasta));
  const valores = puntos.map((p) => p.valor);
  const [min, max] = [Math.min(...valores), Math.max(...valores)];
  const x = (fecha: string) => AIRE + (Math.min(Math.max(diasEntreFechas(desde, fecha), 0), dias) / dias) * (ANCHO - AIRE * 2);
  const y = (valor: number) => (max === min ? ALTO / 2 : ALTO - AIRE - ((valor - min) / (max - min)) * (ALTO - AIRE * 2));
  const camino = (l: readonly Punto[], fin: number) => `M${x(l[0]!.fecha).toFixed(1)} ${y(l[0]!.valor).toFixed(1)}${l.slice(1).map((p) => `H${x(p.fecha).toFixed(1)}V${y(p.valor).toFixed(1)}`).join('')}H${fin.toFixed(1)}`;
  const hastaAca = puntos.filter((p) => p.fecha <= al);
  const ultimo = hastaAca.at(-1);
  return (
    <svg className="be-entreno-escalones" viewBox={`0 0 ${ANCHO} ${ALTO}`} aria-hidden="true" focusable="false">
      <path className="be-entreno-escalones__todo" d={camino(puntos, x(puntos.at(-1)!.fecha))} />
      {ultimo ? (
        <>
          <path d={camino(hastaAca, x(ultimo.fecha))} />
          <circle cx={x(ultimo.fecha)} cy={y(ultimo.valor)} r={2.5} />
        </>
      ) : null}
    </svg>
  );
}
