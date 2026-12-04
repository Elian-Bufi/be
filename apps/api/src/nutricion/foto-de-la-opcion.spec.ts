import type { Prisma } from '@prisma/client';
import { imagenDeLaOpcion, imagenesDeLasOpciones, type ImagenesDeLasOpciones, type OpcionDeInstantanea } from './lectura-registro';
import { fotosDelRecetarioPorRotulo, rotuloComparable } from './piezas-del-recetario';

type Tx = Prisma.TransactionClient;

/** Una opción de la instantánea, sin ítems: lo único que mira la foto es la receta congelada y el rótulo. */
function opcion(label: string, recipeId?: string): OpcionDeInstantanea {
  const base = { optionId: `op-${label}`, label, items: [] };
  return (recipeId ? { ...base, recipe: { recipeId, recipeVersionId: `${recipeId}-v1`, versionNumber: 1, name: label, servings: 1, description: null, steps: [] } } : base) as unknown as OpcionDeInstantanea;
}

/** Una transacción que solo responde `$queryRaw` con lo que se le pide, y anota cada consulta con sus valores. */
function txQueResponde(respuestas: unknown[][]): { tx: Tx; consultas: { texto: string; valores: unknown[] }[] } {
  const consultas: { texto: string; valores: unknown[] }[] = [];
  const tx = {
    $queryRaw: (partes: TemplateStringsArray, ...valores: unknown[]) => {
      consultas.push({ texto: partes.join('?'), valores });
      return Promise.resolve(respuestas.shift() ?? []);
    },
  } as unknown as Tx;
  return { tx, consultas };
}

describe('DL-224 · la foto de referencia de una opción sin receta, por su nombre en el Recetario de BE', () => {
  it('TEST-FOP-001 · el rótulo se compara sin mayúsculas, tildes ni espacios de más', () => {
    expect(rotuloComparable('  Avena   con LECHE y banana ')).toBe('avena con leche y banana');
    expect(rotuloComparable('Lentejas guisadas con arroz')).toBe(rotuloComparable('LENTEJAS  GUISADAS CON ARROZ'));
    expect(rotuloComparable('Tofu con batata y espinacas')).toBe(rotuloComparable('Tofu con batáta y espinácas'));
    expect(rotuloComparable('Ñoquis de calabaza')).toBe('noquis de calabaza');
    expect(rotuloComparable('Pan\tcon\nqueso')).toBe('pan con queso');
    // Otras palabras no coinciden: la comparación no es por parecido.
    expect(rotuloComparable('Tostadas con queso')).not.toBe(rotuloComparable('Tostadas con queso y tomate'));
  });

  it('TEST-FOP-002 · la opción con receta lleva la de su receta (aunque no tenga); la que no, la del recetario por su nombre; sin coincidencia, null', () => {
    const imagenes: ImagenesDeLasOpciones = {
      porReceta: new Map([
        ['receta-con-foto', { mediaId: 'medio-propio' }],
        ['receta-sin-foto', null],
      ]),
      porRotulo: new Map([
        ['avena con leche y banana', { mediaId: 'medio-avena' }],
        ['tostadas con queso', { mediaId: 'medio-tostadas' }],
      ]),
    };
    expect(imagenDeLaOpcion(opcion('Avena con leche y banana', 'receta-con-foto'), imagenes)).toEqual({ mediaId: 'medio-propio' });
    // Nació de una receta sin foto: no se completa con la del recetario aunque se llame igual.
    expect(imagenDeLaOpcion(opcion('Tostadas con queso', 'receta-sin-foto'), imagenes)).toBeNull();
    expect(imagenDeLaOpcion(opcion('  AVENA con leche y bánana'), imagenes)).toEqual({ mediaId: 'medio-avena' });
    expect(imagenDeLaOpcion(opcion('Tostadas con queso'), imagenes)).toEqual({ mediaId: 'medio-tostadas' });
    expect(imagenDeLaOpcion(opcion('Lentejas guisadas con arroz'), imagenes)).toBeNull();
  });

  it('TEST-FOP-003 · una sola consulta para todos los rótulos de la lectura, comparables y sin repetir; sin opciones sin receta, ninguna', async () => {
    const sinRotulos = txQueResponde([]);
    expect(await fotosDelRecetarioPorRotulo(sinRotulos.tx, ['', '   '])).toEqual(new Map());
    expect(sinRotulos.consultas).toHaveLength(0);

    const filas = [{ rotulo: 'avena con leche y banana', recetaId: 'r-avena', medioId: 'medio-avena' }];
    const una = txQueResponde([filas]);
    const encontradas = await fotosDelRecetarioPorRotulo(una.tx, ['Avena con leche y banana', 'AVENA con leche y banana', 'Tostadas con queso']);
    expect(una.consultas).toHaveLength(1);
    expect(una.consultas[0]!.valores).toContainEqual(['avena con leche y banana', 'tostadas con queso']);
    expect(encontradas).toEqual(new Map([['avena con leche y banana', { recetaId: 'r-avena', mediaId: 'medio-avena' }]]));

    // La lectura entera: una consulta para las recetas y otra para los rótulos de las opciones sin receta.
    const instantanea = {
      dayTypes: [
        { dayTypeId: 'd1', label: 'Día', meals: [{ mealId: 'm1', label: 'Desayuno', options: [opcion('Avena con leche y banana'), opcion('Con receta', 'r-propia')] }] },
        { dayTypeId: 'd2', label: 'Otro día', meals: [{ mealId: 'm2', label: 'Merienda', options: [opcion('Tostadas con queso')] }] },
      ],
    };
    const lectura = txQueResponde([[], filas]);
    const imagenes = await imagenesDeLasOpciones(lectura.tx, [instantanea as never]);
    expect(lectura.consultas).toHaveLength(2);
    expect(lectura.consultas[1]!.valores).toContainEqual(['avena con leche y banana', 'tostadas con queso']);
    expect(imagenes.porReceta).toEqual(new Map([['r-propia', null]]));
    expect(imagenes.porRotulo).toEqual(new Map([['avena con leche y banana', { mediaId: 'medio-avena' }]]));
  });
});
