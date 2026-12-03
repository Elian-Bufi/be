import type { PrismaClient } from '@prisma/client';
import { AHORRO_ESTIMADO, convertirMediosAWebp, deshacerConversionAWebp, estimarConversionAWebp } from './conversion-a-webp';

/**
 * Una base de mentira que solo contesta consultas de agregados: cualquier otra cosa (leer `contenido_de_medio`, abrir una
 * transacción, un modelo de Prisma) queda anotada y falla. Así se prueba que el seco no descarga ninguna foto.
 */
function baseSoloMetadatos(filas: unknown[]) {
  const consultas: string[] = [];
  const otros: string[] = [];
  const prisma = new Proxy(
    {},
    {
      get(_destino, propiedad) {
        if (propiedad === '$queryRaw') {
          return (partes: TemplateStringsArray) => {
            consultas.push(partes.join('?'));
            return Promise.resolve(filas);
          };
        }
        otros.push(String(propiedad));
        throw new Error(`el seco no debería usar ${String(propiedad)}`);
      },
    },
  ) as unknown as PrismaClient;
  return { prisma, consultas, otros };
}

const FILAS = [
  { finalidad: 'EVIDENCIA_DE_INGESTA', jpeg: 3, bytes: 300_000, webp: 2, deshechos: 1 },
  { finalidad: 'REFERENCIA_DE_EJERCICIO', jpeg: 5, bytes: 1_000_000, webp: 0, deshechos: 0 },
  { finalidad: 'RECETA_REFERENCIA', jpeg: 7, bytes: 2_000_000, webp: 4, deshechos: 0 },
  // Una finalidad que hoy no existe en el enum: cae en «otras».
  { finalidad: 'OTRA_FUTURA', jpeg: 1, bytes: 50_000, webp: 0, deshechos: 0 },
];

describe('Imágenes en WebP · el seco no descarga ninguna foto', () => {
  it('una sola consulta de metadatos (sin contenido_de_medio ni transacciones), separada por finalidad, con el factor declarado', async () => {
    const { prisma, consultas, otros } = baseSoloMetadatos(FILAS);
    const e = await estimarConversionAWebp(prisma, { finalidades: null });
    expect(otros).toEqual([]);
    expect(consultas).toHaveLength(1);
    expect(consultas[0]).not.toMatch(/contenido_de_medio|original_de_medio|"bytes"\s*FROM|variante_de_medio/);
    expect(consultas[0]).toMatch(/FROM "medio" m LEFT JOIN "recodificacion_de_medio"/);
    expect(e.factorDeAhorro).toBe(AHORRO_ESTIMADO);
    expect(AHORRO_ESTIMADO).toBe(0.42);
    expect(e.grupos.map((g) => [g.grupo, g.medios, g.bytesHoy, g.bytesEstimados, g.yaEnWebp, g.deshechos])).toEqual([
      ['comida', 3, 300_000, 174_000, 2, 1],
      ['ejercicio', 5, 1_000_000, 580_000, 0, 0],
      ['otras', 1, 50_000, 29_000, 0, 0],
    ]);
    expect([e.medios, e.bytesHoy, e.bytesEstimados, e.recetasSinTocar]).toEqual([9, 1_350_000, 783_000, 7]);
  });

  it('sin datos, informa igual los tres grupos en cero; con --finalidad, solo lo elegido', async () => {
    const vacia = await estimarConversionAWebp(baseSoloMetadatos([]).prisma, { finalidades: null });
    expect(vacia.grupos.map((g) => [g.grupo, g.medios])).toEqual([
      ['comida', 0],
      ['ejercicio', 0],
      ['otras', 0],
    ]);
    const { prisma, otros } = baseSoloMetadatos(FILAS);
    const soloEjercicio = await estimarConversionAWebp(prisma, { finalidades: ['REFERENCIA_DE_EJERCICIO'] });
    expect(otros).toEqual([]);
    expect(soloEjercicio.grupos.map((g) => [g.grupo, g.finalidades, g.medios])).toEqual([['ejercicio', ['REFERENCIA_DE_EJERCICIO'], 5]]);
    expect(soloEjercicio.recetasSinTocar).toBe(7);
  });

  it('convertir pide finalidades y operador antes de tocar la base; deshacer con escritura pide qué deshacer', async () => {
    const { prisma, consultas, otros } = baseSoloMetadatos([]);
    const corrida = { operador: 'X', comando: 'prueba', appEnv: 'test', momento: '2026-12-03T00:00:00Z' };
    await expect(convertirMediosAWebp(prisma, { finalidades: [], lote: 10, corrida })).rejects.toThrow(/al menos una finalidad/);
    await expect(convertirMediosAWebp(prisma, { finalidades: ['RECETA_REFERENCIA' as never], lote: 10, corrida })).rejects.toThrow(/no convertible/);
    await expect(convertirMediosAWebp(prisma, { finalidades: ['EVIDENCIA_DE_INGESTA'], lote: 10, corrida: { ...corrida, operador: ' ' } })).rejects.toThrow(/operador/);
    await expect(deshacerConversionAWebp(prisma, { escribir: true, finalidades: null, medios: null, lote: 10, corrida })).rejects.toThrow(/finalidades o medios/);
    expect([consultas, otros]).toEqual([[], []]);
  });
});
