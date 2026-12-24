import type { INestApplication } from '@nestjs/common';
import { conteosDelPeriodo, conteosDesde, DominioDeAnalisisSchema, LineaDeTiempoResponseSchema, TIPOS_DE_EVENTO, type LineaDeTiempoResponse } from '@be/domain';
import { conSesion } from './soporte-api';
import type { Parte } from './soporte-vinculo';

/**
 * API-DSH-04 con `counts=matching` (DL-249): la API lee menos y responde lo mismo. Es la prueba que hay que correr al sumar
 * una fuente o un tipo de evento a la línea de tiempo: si la lectura filtrada se olvida de una fuente, acá falta una entrada.
 */

const linea = async (app: INestApplication, pro: Parte, asesoradoId: string, filtro: string): Promise<LineaDeTiempoResponse> =>
  LineaDeTiempoResponseSchema.parse((await conSesion(app, pro.token).get(`/api/v1/advisees/${asesoradoId}/timeline?limit=50${filtro}`).expect(200)).body);

/** Lo que las dos respuestas tienen que compartir: todo menos los conteos y el instante en que se generaron. */
const loComun = (r: LineaDeTiempoResponse) => {
  const { generatedAt: _generado, periodCounts: _delPeriodo, sinceCounts: _desde, ...datos } = r.data;
  return { datos, pagina: r.page };
};

/** Cada tipo, cada área y dos combinaciones: una que no puede traer nada y otra con dos áreas. */
const FILTROS: readonly string[] = [
  ...TIPOS_DE_EVENTO.map((t) => `&type=${t}`),
  ...DominioDeAnalisisSchema.options.map((d) => `&domain=${d}`),
  '&domain=TRAINING&type=MEAL_RECORDED',
  '&domain=NUTRITION,TRAINING&type=MEAL_RECORDED,TRAINING_SESSION_RECORDED,FOLLOW_UP_OPENED',
  '&late=true',
  '&state=ANNULLED,RECTIFIED,CORRECTED',
];

/**
 * Compara la línea de tiempo de una persona con y sin `counts=matching`, para todos los filtros y con un corte en cada
 * instante en que se registró o cambió algo (el instante exacto y un milisegundo antes: el corte se excluye). Devuelve
 * cuántas entradas tiene el período, para que quien la llama sepa que comparó algo.
 */
export async function leerSoloLoFiltradoDaLoMismo(app: INestApplication, pro: Parte, asesoradoId: string): Promise<number> {
  const todo = await linea(app, pro, asesoradoId, '');
  expect(todo.page.hasMore).toBe(false);
  const instantes = new Set(todo.data.entries.flatMap((e) => [e.recordedAt, ...e.relations.map((r) => r.at)]).filter((i): i is string => i !== null));
  const areas = [...new Set(todo.data.entries.map((e) => e.domain))];
  const cortes = [...instantes].flatMap((i) => [i, new Date(Date.parse(i) - 1).toISOString()]);
  for (const filtro of [...FILTROS, ...cortes.flatMap((c) => areas.map((d) => `&domain=${d}&since=${encodeURIComponent(c)}`))]) {
    const entera = await linea(app, pro, asesoradoId, filtro);
    const filtrada = await linea(app, pro, asesoradoId, `${filtro}&counts=matching`);
    expect({ filtro, ...loComun(filtrada) }).toEqual({ filtro, ...loComun(entera) });
    // Los conteos dicen lo de esas entradas, que son todas las que coinciden (entran en una página).
    expect(filtrada.data.periodCounts).toEqual(conteosDelPeriodo(entera.data.entries));
    const desde = filtrada.data.sinceCounts?.since ?? null;
    expect(desde === null).toBe(!filtro.includes('since='));
    if (desde !== null) expect(filtrada.data.sinceCounts).toEqual(conteosDesde(entera.data.entries, desde));
  }
  return todo.data.entries.length;
}
