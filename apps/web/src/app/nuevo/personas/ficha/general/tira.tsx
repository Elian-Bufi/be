/** Un día al lado del otro, para lo que la persona carga en su app. Un hueco es un hueco; lo que dice va escrito debajo y para quien no ve. */
import { diasEntreFechas } from '@be/domain';
import { lecturaDeLaTira } from '../../../../pro/advisees/graficos/registro-diario/tiras-del-registro';
import type { PuntoDeUnDia } from './entrenamiento';
import type { Rango } from './mirada';
import type { RenglonDeLoCargado } from './registro';
import { ColumnaEnPunta } from '../../../piezas/columna-en-punta';

const ALTO = 40;

export function Tira({ renglon: { tira }, dia }: { renglon: RenglonDeLoCargado; dia: string | null }) {
  return (
    <svg viewBox={`0 0 ${tira.dias.length} ${ALTO}`} preserveAspectRatio="none" role="img" aria-label={lecturaDeLaTira(tira)}>
      {tira.dias.map(({ fecha, valor }, i) => {
        if (valor === null) return null;
        // Un cero cargado es una raya en la base: no es lo mismo que no haber cargado.
        const alto = Math.max(1, tira.maximo > 0 ? (valor / tira.maximo) * ALTO : 0);
        return <ColumnaEnPunta key={fecha} estirada x={i + 0.12} y={ALTO - alto} ancho={0.76} alto={alto} data-es-el-dia={fecha === dia ? '' : undefined} />;
      })}
    </svg>
  );
}

const DE_LA_RAYITA = 3;
/** El peso no arranca en cero: cada día es una rayita a su altura, entre el menor y el mayor de esas fechas. */
export function PesosDeSuBalanza({ balanza, rango, dia }: { balanza: readonly PuntoDeUnDia[]; rango: Rango; dia: string | null }) {
  const valores = balanza.map((b) => b.valor);
  const [min, max] = [Math.min(...valores), Math.max(...valores)];
  return (
    <svg viewBox={`0 0 ${diasEntreFechas(rango.desde, rango.hasta) + 1} ${ALTO}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {balanza.map((b) => (
        <rect key={b.dia} x={diasEntreFechas(rango.desde, b.dia) + 0.12} y={(max === min ? 0.5 : 1 - (b.valor - min) / (max - min)) * (ALTO - DE_LA_RAYITA * 2) + DE_LA_RAYITA / 2} width={0.76} height={DE_LA_RAYITA} data-es-el-dia={b.dia === dia ? '' : undefined} />
      ))}
    </svg>
  );
}
