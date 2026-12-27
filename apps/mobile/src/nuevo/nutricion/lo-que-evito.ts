/**
 * Lo que la persona dijo que tiene que evitar (DL-259), leído de sus propios formularios, contra los ingredientes de su plan.
 *
 * - La comparación es del dominio (`lo-que-la-persona-evita.ts`), la misma que ve su profesional: acá, de dónde sale y qué se
 *   le dice a ella.
 * - **Avisa, nunca aprueba.** Que no haya aviso no quiere decir que lo pueda comer, y eso se dice. Tampoco bloquea nada.
 * - **No calla:** si no se pudo leer, o si lo que escribió no es de un grupo que BE reconozca, lo dice.
 * - Sin haber respondido esas preguntas no hay con qué comparar: no se muestra nada.
 *
 * Lógica pura (`lo-que-evito.test.ts`).
 */
import { avisosDelAlimento, COPY_LO_QUE_EVITA, loQueEvitaSegunElFormulario, nombreDeLaFamilia, type AvisoDelAlimento, type DetalleDeSolicitudV2, type ListaDeSolicitudesPropiasV2Response, type LoQueEvita, type Resultado } from '@be/domain';
import { respuestasVigentes } from '../../formulario-v2';

export interface ApiDeLoQueEvito {
  miBandejaDeFormularios(token: string, filtro?: { status?: string; cursor?: string; limit?: string }): Promise<Resultado<ListaDeSolicitudesPropiasV2Response>>;
  consultarVistaDeSolicitud(token: string, solicitudId: string): Promise<Resultado<{ data: DetalleDeSolicitudV2 }>>;
}

const PREGUNTAS: ReadonlySet<string> = new Set(['nut_alergias', 'nut_intolerancias']);
const PAGINAS_MAXIMAS = 10;
/** Leer una parte y callar el resto sería decir que no hay nada: vale como no haber podido leer. */
const INCOMPLETA: Resultado<never> = { ok: false, tipo: 'API', status: 0, codigo: 'NO_CONFIRMADO', issues: [] };

/** `null`: no respondió esas preguntas. */
export async function leerLoQueEvito(api: ApiDeLoQueEvito, token: string): Promise<Resultado<readonly LoQueEvita[] | null>> {
  const ids: string[] = [];
  let cursor: string | undefined;
  for (let n = 0; ; n++) {
    if (n === PAGINAS_MAXIMAS) return INCOMPLETA;
    const r = await api.miBandejaDeFormularios(token, { status: 'RESPONDED', ...(cursor ? { cursor } : {}) });
    if (!r.ok) return r;
    for (const s of r.datos.data) if (s.scope === 'NUTRICION' && s.requestedFieldCodes.some((c) => PREGUNTAS.has(c))) ids.push(s.formRequestId);
    if (!r.datos.page.hasMore) break;
    if (!r.datos.page.nextCursor) return INCOMPLETA;
    cursor = r.datos.page.nextCursor;
  }
  const detalles = await Promise.all(ids.map((id) => api.consultarVistaDeSolicitud(token, id)));
  const falla = detalles.find((d) => !d.ok);
  if (falla && !falla.ok) return falla;
  const formularios = detalles.flatMap((d) => {
    const respuesta = d.ok ? d.datos.data.response : null;
    if (!d.ok || !respuesta) return [];
    // Lo que corrigió vale desde que lo corrigió.
    const vista = respuesta.effectiveView;
    const correccion = vista.kind === 'RECTIFIED' ? respuesta.rectifications.find((c) => c.rectificationId === vista.rectificationId) : undefined;
    return [{ scope: d.datos.data.request.scope, answeredAt: correccion?.recordedAt ?? respuesta.submittedAt, sections: [{ answers: respuestasVigentes(respuesta) }] }];
  });
  return { ok: true, datos: loQueEvitaSegunElFormulario(formularios) };
}

/** Lo que las pantallas saben: todavía nada, que no se pudo leer, o la lista (vacía si no hay nada para comparar). */
export type LoQueEvito = { readonly tipo: 'leyendo' } | { readonly tipo: 'falla' } | { readonly tipo: 'lista'; readonly evita: readonly LoQueEvita[] };

export const loQueEvitoDe = (r: Resultado<readonly LoQueEvita[] | null> | null): LoQueEvito => (r === null ? { tipo: 'leyendo' } : r.ok ? { tipo: 'lista', evita: r.datos ?? [] } : { tipo: 'falla' });

/** Los avisos de un ingrediente, o de una cosa de la compra que junta varios. */
export function avisosDe(nombres: readonly string[], evito: LoQueEvito): readonly AvisoDelAlimento[] {
  if (evito.tipo !== 'lista' || evito.evita.length === 0) return [];
  const porCosa = new Map<string, AvisoDelAlimento>();
  for (const a of nombres.flatMap((name) => avisosDelAlimento({ name }, evito.evita))) {
    const ya = porCosa.get(a.que);
    if (!ya || (ya.grado === 'PUEDE_TENER' && a.grado === 'TIENE')) porCosa.set(a.que, a);
  }
  // Primero lo que lo tiene y, dentro de eso, la alergia antes que la intolerancia.
  return [...porCosa.values()].sort((a, b) => (a.grado === b.grado ? a.motivo.localeCompare(b.motivo) : a.grado === 'TIENE' ? -1 : 1));
}

/** «Tiene leche · puede tener huevo»: de una opción entera, con todos sus ingredientes. */
export const enPocasPalabras = COPY_LO_QUE_EVITA.enLaFila;

const lista = (xs: readonly string[]): string => (xs.length < 2 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);

export const TEXTOS_DE_LO_QUE_EVITO = {
  /** Con sus palabras: por qué aparece el aviso. */
  dijiste: (evita: readonly LoQueEvita[]): string => {
    const partes = evita.map((e) => {
      const que = e.enSusPalabras ? `«${e.enSusPalabras}»` : lista(e.familias.map(nombreDeLaFamilia));
      const motivo = e.motivo === 'ALERGIA' ? 'alergia' : 'intolerancia o condición';
      return que ? `${motivo}: ${que}` : `${motivo}, sin decir a qué`;
    });
    return `En tu formulario pusiste ${partes.join('; ')}.`;
  },
  alcance: 'BE mira el nombre de cada ingrediente, no la etiqueta. Ante la duda, no lo comas y preguntale a tu profesional.',
  sinCoincidencias: 'Ningún ingrediente coincide por su nombre con lo que dijiste que evitás. BE no mira la etiqueta: fijate igual.',
  sinGrupo: 'BE no reconoce todo lo que escribiste: avisa solo si el nombre del ingrediente lo dice.',
  alComprar: 'Lo que tenés que evitar se marca por el nombre. BE no mira la etiqueta: leela antes de comprar.',
  noSeLeyo: 'No se pudo leer lo que dijiste que tenés que evitar: por ahora BE no te está avisando.',
} as const;
