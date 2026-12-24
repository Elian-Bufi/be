/**
 * Dos cosas cara a cara: el nombre de cada una arriba, lo que se compara en el medio y su número de cada lado.
 * - **La flecha** dice quién tiene más (`flecha.tsx`), y nunca cuál conviene.
 * - **La tilde** dice cuál queda más cerca de un objetivo que ya está escrito: el de la persona. Sin objetivo no hay tilde.
 * Las dos van con palabras para el lector de pantalla y con su clave a la vista.
 */
import type { ReactNode } from 'react';
import { Icono } from '../../../components/icono';
import { Flecha } from './flecha';

interface DeUnLado {
  readonly lado: 'a' | 'b';
  readonly cuanto: 'bastante' | 'un-poco';
}
export interface FilaDelVs {
  readonly clave: string;
  readonly que: string;
  /** Un renglón más chico debajo de lo que se compara: «objetivo 1.950 kcal». */
  readonly detalle?: string | null;
  readonly a: string;
  readonly b: string;
  readonly mas?: DeUnLado | null;
  readonly masCerca?: DeUnLado | null;
}

const DICE_LA_TILDE = { bastante: 'más cerca de su objetivo, por mucho', 'un-poco': 'más cerca de su objetivo, por poco' } as const;

export function Tilde({ cuanto }: { cuanto: keyof typeof DICE_LA_TILDE }) {
  return (
    <span className="be-flecha be-flecha--tilde" data-cuanto={cuanto}>
      <Icono nombre="tilde" tamano={18} />
      <span className="visualmente-oculto">, {DICE_LA_TILDE[cuanto]}</span>
    </span>
  );
}

/** Lo que va al lado de un número: su flecha, su tilde o nada. */
export function Senal({ fila, lado }: { fila: Pick<FilaDelVs, 'mas' | 'masCerca'>; lado: 'a' | 'b' }) {
  if (fila.masCerca?.lado === lado) return <Tilde cuanto={fila.masCerca.cuanto} />;
  return fila.mas?.lado === lado ? <Flecha cuanto={fila.mas.cuanto} /> : null;
}

/** Qué quiere decir cada señal de las que hay: las que no aparecen no se explican. */
export function ClaveDelVs({ filas }: { filas: readonly Pick<FilaDelVs, 'mas' | 'masCerca'>[] }) {
  const hay = (cual: 'mas' | 'masCerca', cuanto: DeUnLado['cuanto']) => filas.some((f) => f[cual]?.cuanto === cuanto);
  const [mucho, poco, bastante, unPoco] = [hay('masCerca', 'bastante'), hay('masCerca', 'un-poco'), hay('mas', 'bastante'), hay('mas', 'un-poco')];
  if (!mucho && !poco && !bastante && !unPoco) return null;
  return (
    <p className="be-nota be-vs__clave" aria-hidden="true">
      {mucho ? (
        <span>
          <Tilde cuanto="bastante" /> más cerca de su objetivo, por mucho
        </span>
      ) : null}
      {poco ? (
        <span>
          <Tilde cuanto="un-poco" /> {mucho ? 'por poco' : 'más cerca de su objetivo, por poco'}
        </span>
      ) : null}
      {bastante ? (
        <span>
          <Flecha cuanto="bastante" /> tiene bastante más
        </span>
      ) : null}
      {unPoco ? (
        <span>
          <Flecha cuanto="un-poco" /> {bastante ? 'un poco más' : 'tiene un poco más'}
        </span>
      ) : null}
    </p>
  );
}

/** «Vegetariana · descenso gradual»: si el nombre se parte, el punto queda con lo de antes y no abre el renglón. */
const sinAbrirConElPunto = (cabeza: ReactNode): ReactNode => (typeof cabeza === 'string' ? cabeza.replaceAll(' · ', '\u00a0· ') : cabeza);

export function CaraACara({
  que,
  cabezas,
  filas,
}: {
  /** Qué se compara, para el lector de pantalla: «Torso y pierna al lado de Full body». */
  que: string;
  /** El nombre de cada una, y lo que haya que elegir de ella. */
  cabezas: readonly [ReactNode, ReactNode];
  filas: readonly FilaDelVs[];
}) {
  return (
    <div className="be-vs__tabla">
      <table>
        <caption className="visualmente-oculto">{que}</caption>
        {/* Los nombres llegan casi hasta el medio; lo que se compara va en una columna ancha: por eso son cinco. */}
        <colgroup>
          <col style={{ width: '31%' }} />
          <col style={{ width: '14.5%' }} />
          <col style={{ width: '9%' }} />
          <col style={{ width: '14.5%' }} />
          <col style={{ width: '31%' }} />
        </colgroup>
        <thead>
          <tr>
            <th scope="col" colSpan={2}>
              {sinAbrirConElPunto(cabezas[0])}
            </th>
            <td aria-hidden="true">vs</td>
            <th scope="col" colSpan={2}>
              {sinAbrirConElPunto(cabezas[1])}
            </th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.clave}>
              <td>
                <Senal fila={f} lado="a" />
                {f.a}
              </td>
              <th scope="row" colSpan={3}>
                {f.que}
                {f.detalle ? <small>{f.detalle}</small> : null}
              </th>
              <td>
                {f.b}
                <Senal fila={f} lado="b" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <ClaveDelVs filas={filas} />
    </div>
  );
}
