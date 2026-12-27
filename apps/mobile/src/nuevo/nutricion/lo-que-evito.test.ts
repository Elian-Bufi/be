/** DL-259 en la app: qué formularios se leen, qué vale después de una corrección y qué se dice cuando no se pudo leer. */
import { describe, expect, test } from '@jest/globals';
import { leerLoQueEvita, type DetalleDeSolicitudV2, type Resultado, type SolicitudPropiaV2, type ValorDeRespuestaV2 } from '@be/domain';
import { avisosDe, enPocasPalabras, leerLoQueEvito, loQueEvitoDe, TEXTOS_DE_LO_QUE_EVITO, type ApiDeLoQueEvito } from './lo-que-evito';

type Respuestas = Record<string, ValorDeRespuestaV2>;
const si: ValorDeRespuestaV2 = { type: 'BOOLEAN', yes: true };
const no: ValorDeRespuestaV2 = { type: 'BOOLEAN', yes: false };
const texto = (text: string): ValorDeRespuestaV2 => ({ type: 'TEXT', text });
const lista = (r: Respuestas) => Object.entries(r).map(([fieldCode, answer]) => ({ fieldCode, answer }));
interface Pedido { readonly id: string; readonly alcance?: string; readonly pide?: readonly string[]; readonly original: Respuestas; readonly corregida?: Respuestas }

const FALLA: Resultado<never> = { ok: false, tipo: 'API', status: 503, codigo: 'X', issues: [] };
function apiCon(pedidos: readonly Pedido[], { porPagina = 50, noAnda = '' } = {}) {
  const leidos: string[] = [];
  const api: ApiDeLoQueEvito = {
    miBandejaDeFormularios: async (_t, filtro) => {
      expect(filtro?.status).toBe('RESPONDED');
      const desde = Number(filtro?.cursor ?? 0);
      const data = pedidos.slice(desde, desde + porPagina).map((p) => ({ formRequestId: p.id, scope: p.alcance ?? 'NUTRICION', status: 'RESPONDED', requestedFieldCodes: p.pide ?? Object.keys(p.original) }) as unknown as SolicitudPropiaV2);
      const hasMore = desde + porPagina < pedidos.length;
      return { ok: true, datos: { data, page: { hasMore, nextCursor: hasMore ? String(desde + porPagina) : null } } } as unknown as Awaited<ReturnType<ApiDeLoQueEvito['miBandejaDeFormularios']>>;
    },
    consultarVistaDeSolicitud: async (_t, id) => {
      leidos.push(id);
      if (id === noAnda) return FALLA;
      const i = pedidos.findIndex((p) => p.id === id);
      const p = pedidos[i]!;
      const dia = (n: number) => `2026-12-${String(n).padStart(2, '0')}T12:00:00.000Z`;
      const response = {
        submittedAt: dia(20 - i),
        original: { answers: lista(p.original) },
        rectifications: p.corregida ? [{ rectificationId: 'c1', recordedAt: dia(25), answers: lista(p.corregida) }] : [],
        effectiveView: p.corregida ? { kind: 'RECTIFIED', rectificationId: 'c1' } : { kind: 'ORIGINAL' },
      };
      return { ok: true, datos: { data: { request: { scope: p.alcance ?? 'NUTRICION' }, response } as unknown as DetalleDeSolicitudV2 } };
    },
  };
  return { api, leidos };
}
const leer = async (pedidos: readonly Pedido[], opciones?: Parameters<typeof apiCon>[1]) => {
  const { api, leidos } = apiCon(pedidos, opciones);
  return { r: await leerLoQueEvito(api, 't'), leidos };
};

describe('leer lo que tiene que evitar', () => {
  test('abre solo los de Nutrición que preguntan por eso, también en la página siguiente', async () => {
    const { r, leidos } = await leer(
      [
        { id: 'entreno', alcance: 'ENTRENAMIENTO', original: { nut_alergias: si } },
        { id: 'afinar', original: { nut_estilo: texto('x') } },
        { id: 'empezar', original: { nut_alergias: si, nut_alergias_cuales: texto('Al maní') } },
      ],
      { porPagina: 1 },
    );
    expect(leidos).toEqual(['empezar']);
    expect(r.ok && r.datos?.map((e) => e.familias)).toEqual([['MANI']]);
  });

  test('una corrección vale desde que se hizo, aunque el formulario sea más viejo', async () => {
    const { r } = await leer([
      { id: 'nuevo', original: { nut_alergias: si, nut_alergias_cuales: texto('huevo') } },
      { id: 'viejo', original: { nut_alergias: no }, corregida: { nut_alergias: si, nut_alergias_cuales: texto('pescado') } },
    ]);
    expect(r.ok && r.datos?.map((e) => e.familias)).toEqual([['PESCADO']]);
  });

  test('sin responder no es «nada», y una falla no se calla', async () => {
    const sinNada = await leer([]);
    expect(sinNada.r).toEqual({ ok: true, datos: null });
    const falla = await leer([{ id: 'a', original: { nut_alergias: no } }, { id: 'b', original: { nut_alergias: no } }], { noAnda: 'b' });
    expect(loQueEvitoDe(falla.r)).toEqual({ tipo: 'falla' });
    expect(loQueEvitoDe(null)).toEqual({ tipo: 'leyendo' });
  });
});

describe('lo que se dice', () => {
  const evito = loQueEvitoDe({ ok: true, datos: [leerLoQueEvita('leche y huevo', 'ALERGIA')] });
  test('de una opción entera, cada cosa una vez y lo más serio primero', () => {
    const avisos = avisosDe(['Pan blanco', 'Manteca', 'Queso cheddar', 'Banana cruda'], evito);
    expect(enPocasPalabras(avisos)).toBe('Tiene leche · puede tener huevo');
    // La alergia va antes que la intolerancia, esté donde esté en la receta.
    const dos = loQueEvitoDe({ ok: true, datos: [leerLoQueEvita('lactosa', 'CONDICION'), leerLoQueEvita('maní', 'ALERGIA')] });
    expect(enPocasPalabras(avisosDe(['Yogur natural', 'Maní tostado'], dos))).toBe('Tiene maní y lactosa');
    expect(avisosDe(['Banana cruda'], evito)).toEqual([]);
    expect(avisosDe(['Queso cheddar'], { tipo: 'falla' })).toEqual([]);
  });
  test('con sus palabras, y sin aprobar nunca', () => {
    const T = TEXTOS_DE_LO_QUE_EVITO;
    expect(T.dijiste([leerLoQueEvita('Al maní', 'ALERGIA'), { motivo: 'CONDICION', familias: ['GLUTEN', 'LACTOSA'], enSusPalabras: null, palabras: [], sinGrupo: false }])).toBe('En tu formulario pusiste alergia: «Al maní»; intolerancia o condición: gluten (TACC) y lactosa.');
    expect(T.dijiste([{ motivo: 'ALERGIA', familias: [], enSusPalabras: null, palabras: [], sinGrupo: true }])).toBe('En tu formulario pusiste alergia, sin decir a qué.');
    for (const t of [T.alcance, T.sinCoincidencias, T.alComprar, T.sinGrupo, T.noSeLeyo]) expect(t).not.toMatch(/\bapto|segur[oa]|sin riesgo|pod[eé]s comer/i);
  });
});
