/**
 * A dónde se va desde una revisión: el borrador que dejó, sus gráficos adjuntos y su informe. Van todos acá, y en ningún otro lado: mientras
 * esas pantallas no se pasen a la versión nueva, abren la anterior, y se dice. Al pasarlas alcanza con cambiar su camino acá.
 */
import { hrefDeLaMesa } from '../../../mesa/rutas';
import { DESDE_LA_VERSION_NUEVA } from '../../../../pro/advisees/informe/aviso-de-la-salida-reglas';
import { hrefDeLaSalida } from '../../../../pro/advisees/informe/salidas-reglas';
import type { EtapasDeLaRevision } from '@be/domain';
import { AREA } from '../../lectura';
import { DOMINIO, type AreaConRevision, type RevisionHecha } from './lectura';

export interface Camino {
  readonly href: string;
  /** Se abre en la versión anterior: el enlace lo dice a quien no ve la pantalla. */
  readonly enLaAnterior: boolean;
}

/** La revisión en la versión anterior: ahí se dibujan los gráficos que se le adjuntaron. */
export const paraVerSusGraficos = (personaId: string, { area, id }: Pick<RevisionHecha, 'area' | 'id'>): Camino => ({ href: `/pro/advisees/${AREA[area].dominio}?${new URLSearchParams({ id: personaId, vista: 'revisiones', revision: id })}`, enLaAnterior: true });
/** «¿Qué cambió entre dos etapas?», con la de antes y la de después ya elegidas: la cuenta y su criterio son de Analizar. */
export const paraCompararLasEtapas = (personaId: string, area: AreaConRevision, { antes, despues }: EtapasDeLaRevision): Camino => ({
  href: `/pro/advisees?${new URLSearchParams({ id: personaId, vista: 'analizar', pregunta: 'comparar-etapas', area: area === 'nutricion' ? 'NUTRICION' : 'ENTRENAMIENTO', etapaA: antes.planId, etapaB: despues.planId })}`,
  enLaAnterior: true,
});
/** El borrador del plan que dejó una revisión, donde se lo sigue escribiendo. Sin decir cuál, el que haya. */
export const paraSeguirElBorrador = (personaId: string, area: AreaConRevision, planId: string | null): string => hrefDeLaMesa(area === 'nutricion' ? 'comidas' : 'entrenamiento', personaId, planId);

/** Lo que sale del informe de una revisión. Cada uno abre en su pestaña: se lo comparte o se lo imprime desde ahí. */
export const SALIDAS_DEL_INFORME = [
  { cual: 'presentacion', texto: 'Presentar', icono: 'empezar', deQue: 'los hallazgos, de a uno por pantalla' },
  { cual: 'pdf', texto: 'PDF', icono: 'descargar', deQue: 'el informe para guardar o mandar' },
  { cual: 'recap', texto: 'Resumen en imágenes', icono: 'abrir', deQue: 'las láminas para mandar' },
] as const;
/** Con `de=nuevo`: al salir, o si no se puede abrir, se vuelve a esta revisión acá y no a la versión anterior. */
export const hrefDelInforme = (personaId: string, { id, area }: Pick<RevisionHecha, 'id' | 'area'>, cual: (typeof SALIDAS_DEL_INFORME)[number]['cual']): string =>
  `${hrefDeLaSalida(cual, personaId, id, DOMINIO[area] === 'NUTRITION' ? 'nutrition' : 'training')}&de=${DESDE_LA_VERSION_NUEVA}`;
