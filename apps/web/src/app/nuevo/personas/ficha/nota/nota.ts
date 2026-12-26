/** Una nota de coordinación como la cuenta la línea de tiempo (API-DSH-04), sin React (`test/nuevo-ficha-contexto.test.mjs`). */
import type { EntradaDeLineaDeTiempo } from '@be/domain';
import { AREA, AREAS, type Area } from '../../lectura';

export interface UnaNota {
  /** «Pedido de coordinación». */
  readonly finalidad: string;
  readonly texto: string;
  readonly desde: string | null;
  /** Quiénes la reciben, por su nombre. */
  readonly para: string | null;
  readonly area: Area;
}

type Entrada = Pick<EntradaDeLineaDeTiempo, 'title' | 'details' | 'domain'>;
const detalle = (e: Entrada, rotulo: string): string | null => e.details.find((d) => d.label === rotulo)?.value ?? null;

export function deUnaNota(e: Entrada): UnaNota {
  const corte = e.title.indexOf(' · ');
  return {
    finalidad: corte < 0 ? e.title : e.title.slice(corte + 3),
    texto: detalle(e, 'Nota') ?? '',
    desde: detalle(e, 'Desde'),
    // «Todos los profesionales que la acompañan: Lic. Paz y Prof. Acosta»: alcanza con quiénes.
    para: detalle(e, 'Para')?.replace(/^Todos los profesionales que la acompañan: /, '') ?? null,
    area: AREAS.find((a) => AREA[a].dominio === e.domain.toLowerCase()) ?? 'nutricion',
  };
}
