import { VERSION_VIGENTE, type LoQueSeComparte } from '@be/domain';
import { textosApi, type TextoDeEvidencia } from './lectura';

/**
 * DL-239 · revisión del PR 396 (3): el texto de las fotos de tus comidas que ofrece la pantalla es el que se leyó de la
 * base (la cabeza de su cadena, el mismo que compara API-CMP-02 al escribir), no el del catálogo. Si una versión nueva
 * entra en la base, la pantalla ofrece esa: no queda un 409 en bucle. Mutación: volver a `VERSION_VIGENTE.EVIDENCIA_VISUAL`
 * en `textosApi` pone en rojo esta prueba.
 */
describe('DL-239 · el texto de las fotos de tus comidas sale de la base', () => {
  const COMPONENTE = 'aaaaaaaa-0000-4000-8000-000000000001';
  const PROFESIONAL = '11111111-1111-4111-8111-111111111111';
  const deLaBase: TextoDeEvidencia = { id: 'evidencia-visual-sucesora', titulo: 'Fotos de tus comidas', texto: 'Una versión nueva, en la base.', hash: 'c'.repeat(64), vigenteDesde: new Date('2026-12-20T00:00:00.000Z') };
  const item = (textoId: string): LoQueSeComparte => ({ tipo: 'VISUAL_EVIDENCE', clave: `VISUAL_EVIDENCE:${COMPONENTE}`, componenteId: COMPONENTE, profesionalId: PROFESIONAL, area: 'NUTRICION', dado: false, desde: null, ofrecido: true, preseleccionado: false, textoId });

  it('ofrece la versión de la base, con su texto y su hash, aunque el catálogo tenga otra', () => {
    expect(deLaBase.id).not.toBe(VERSION_VIGENTE.EVIDENCIA_VISUAL.id);
    const [t] = textosApi([item(deLaBase.id)], new Map(), deLaBase);
    expect(t).toEqual({ id: deLaBase.id, kind: 'VISUAL_EVIDENCE', title: deLaBase.titulo, text: deLaBase.texto, textHash: deLaBase.hash, effectiveFrom: '2026-12-20T00:00:00.000Z', approval: 'APPROVED' });
  });

  it('sin el texto de la base (o con otro id), no inventa uno del catálogo', () => {
    expect(textosApi([item(VERSION_VIGENTE.EVIDENCIA_VISUAL.id)], new Map(), null)).toEqual([]);
    expect(textosApi([item(VERSION_VIGENTE.EVIDENCIA_VISUAL.id)], new Map(), deLaBase)).toEqual([]);
  });
});
