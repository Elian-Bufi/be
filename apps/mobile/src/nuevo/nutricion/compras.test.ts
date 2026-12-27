import { describe, expect, test } from '@jest/globals';
import { cambiarLasPersonas, cambiarLasVeces, compraGuardada, compraNueva, cuantasFaltan, cuantoEnTexto, listaDeCompras, loDeSiempre, moverUnDia, partirEnDos, quitarMia, repartir, sumarMia, textoDeLaLista, tildar, type Compra, type IngredienteDelPlan, type PlanParaComprar, type RegistroParaComprar } from './compras';

const g = (name: string, value: number | null, preparationState: IngredienteDelPlan['preparationState'] = null, unit: 'g' | 'ml' | 'unit' = 'g'): IngredienteDelPlan => ({ name, quantity: value === null ? null : { value, unit }, preparationState });
const opcion = (optionId: string, items: readonly IngredienteDelPlan[], order = 1) => ({ optionId, label: `Plato ${optionId}`, order, items });
const plan = (...dayTypes: PlanParaComprar['dayTypes'][number][]): PlanParaComprar => ({ planId: 'p1', dayTypes });
const tipo = (dayTypeId: string, order: number, options: readonly ReturnType<typeof opcion>[]) => ({ dayTypeId, label: dayTypeId, order, meals: [{ mealId: `m-${dayTypeId}`, label: 'Almuerzo', order: 1, options }] });
const comio = (optionId: string, localDate: string, dayTypeId = 'comun', annulment: unknown = null): RegistroParaComprar => ({ localDate, dayTypeId, option: { optionId }, annulment });

/** Una sola opción, las veces que se diga. */
const conUna = (items: readonly IngredienteDelPlan[], veces = 1, personas = 1) => {
  const p = plan(tipo('comun', 1, [opcion('a', items)]));
  return listaDeCompras(p, { ...compraNueva(p, []), veces: { a: veces }, personas });
};
const cuanto = (items: readonly IngredienteDelPlan[], veces = 1, personas = 1) => conUna(items, veces, personas).lugares.flatMap((x) => x.cosas.map((c) => `${x.lugar} ${c.nombre}: ${cuantoEnTexto(c)}`));

describe('el reparto', () => {
  test('no pierde ni suma días', () => {
    expect(repartir(7, [1, 1])).toEqual([4, 3]);
    expect(repartir(14, [5, 1, 1]).reduce((a, x) => a + x, 0)).toBe(14);
    expect(repartir(3, [0, 0])).toEqual([2, 1]);
    expect(repartir(3, [])).toEqual([]);
  });

  test('arranca con lo que viene comiendo, y lo deshecho no cuenta', () => {
    const p = plan(tipo('comun', 1, [opcion('a', [], 1), opcion('b', [], 2)]));
    const dias = Array.from({ length: 10 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);
    const { veces } = loDeSiempre(p, [...dias.map((d) => comio('b', d)), ...dias.map((d) => comio('a', d, 'comun', { annulledAt: 'x' }))], 7);
    expect(veces).toEqual({ a: 0, b: 7 });
    expect(loDeSiempre(p, [], 7).veces).toEqual({ a: 4, b: 3 });
  });

  test('con dos tipos de día, cada comida se reparte en los días de su tipo', () => {
    const p = plan(tipo('entreno', 1, [opcion('a', [])]), tipo('descanso', 2, [opcion('b', [])]));
    const registros = ['01', '02', '03', '04'].map((d) => comio('a', `2026-12-${d}`, 'entreno')).concat(['05', '06', '07'].map((d) => comio('b', `2026-12-${d}`, 'descanso')));
    const c = compraNueva(p, registros);
    expect(c.porTipo).toEqual({ entreno: 4, descanso: 3 });
    const uno = moverUnDia(p, registros, c, 'descanso', 1);
    expect([uno.porTipo, uno.veces, uno.aMano]).toEqual([{ entreno: 3, descanso: 4 }, { a: 3, b: 4 }, true]);
    const alTope = [1, 2, 3, 4].reduce((x) => moverUnDia(p, registros, x, 'descanso', 1), c);
    expect(moverUnDia(p, registros, alTope, 'descanso', 1)).toBe(alTope);
  });
});

describe('las cantidades de compra', () => {
  test('lo que el plan pesa cocido pasa a crudo', () => {
    expect(cuanto([g('Arroz blanco de grano medio, cocido', 200, 'COOKED')], 7)).toEqual(['A Arroz blanco: 550 g']);
    expect(cuanto([g('Pechuga de pollo sin piel, a la parrilla', 150, 'COOKED')], 7)).toEqual(['C Pechuga de pollo sin piel: 1,5 kg']);
  });

  test('un nombre que no dice si está cocido pasa a crudo solo si lo dice el plan', () => {
    expect(cuanto([g('Arroz blanco', 200, 'COOKED')], 7)).toEqual(['A Arroz blanco: 550 g']);
    expect(cuanto([g('Arroz blanco', 70, 'RAW')], 7)).toEqual(['A Arroz blanco: 500 g']);
  });

  test('crudo y cocido de lo mismo se compran juntos', () => {
    expect(cuanto([g('Lentejas secas, crudas', 50), g('Lentejas hervidas sin sal', 100, 'COOKED')])).toEqual(['A Lentejas: 100 g']);
  });

  test('huevos por media docena, fruta por unidad, leche por litro', () => {
    expect(cuanto([g('Huevo de gallina entero, crudo', 100)], 3)).toEqual(['L Huevos: ½ docena']);
    expect(cuanto([g('Huevo de gallina entero, crudo', 2, null, 'unit')], 7)).toEqual(['L Huevos: 1½ docenas']);
    expect(cuanto([g('Banana cruda', 118)])).toEqual(['V Bananas: 1 banana']);
    expect(cuanto([g('Banana cruda', 118)], 5)).toEqual(['V Bananas: 5 bananas']);
    expect(cuanto([g('Leche descremada fluida', 200, null, 'ml')], 7)).toEqual(['L Leche descremada: 1,5 litros']);
    expect(cuanto([g('Ajo crudo', 5)], 7)).toEqual(['V Ajo: una cabeza']);
  });

  test('la verdura al peso lleva su margen; para dos, el doble', () => {
    expect(cuanto([g('Berenjena cruda', 200)], 1)).toEqual(['V Berenjenas: 250 g']);
    expect(cuanto([g('Lomo vacuno, magro, crudo', 150)], 3, 2)).toEqual(['C Lomo vacuno: 900 g']);
  });

  test('de lo que va de a poco, solo el nombre; el agua no se compra', () => {
    const l = conUna([g('Aceite de oliva', 10), g('Almidón de maíz', 5), g('Agua potable de red', 200)], 3);
    expect(l.lugares).toEqual([]);
    expect(l.enCasa).toEqual(['Aceite de oliva', 'Almidón de maíz']);
  });
});

describe('lo que no se sabe, se dice', () => {
  test('un alimento de tu profesional va con su nombre y su cantidad, aparte', () => {
    expect(cuanto([g('Barrita de la dietética', 40)], 5)).toEqual(['OTRO Barrita de la dietética: 200 g']);
    expect(cuanto([g('Barrita de la dietética', 1, null, 'unit')])).toEqual(['OTRO Barrita de la dietética: 1 unidad']);
  });

  test('sin cantidad en el plan, sin número', () => {
    expect(cuanto([g('Rúcula cruda', null)])).toEqual(['V Rúcula: ']);
  });

  test('un cocido sin su crudo queda con el peso del plan y lo dice', () => {
    const [cosa] = conUna([g('Entraña, magra, asada', 150, 'COOKED')], 2).lugares[0]!.cosas;
    expect([cosa!.yaCocido, cuantoEnTexto(cosa!)]).toEqual([true, '300 g']);
  });

  test('una opción sin ingredientes se nombra', () => {
    expect(conUna([]).sinIngredientes).toEqual(['Plato a']);
  });
});

test('en dos columnas, se parte donde quedan más parejas y sin cortar un lugar', () => {
  const de = (...cuantas: number[]) => cuantas.map((n) => ({ cosas: Array(n).fill(0) }));
  expect(partirEnDos(de(13, 3, 4, 8))).toBe(2);
  expect(partirEnDos(de(20, 3, 4))).toBe(1);
  expect(partirEnDos(de(4, 4, 8))).toBe(2);
  expect(partirEnDos(de(9))).toBe(1);
  expect(partirEnDos([])).toBe(0);
});

describe('lo que hace la persona', () => {
  const p = plan(tipo('comun', 1, [opcion('a', [g('Banana cruda', 118), g('Aceite de oliva', 10)]), opcion('b', [g('Espinaca cruda', 100)], 2)]));
  const c = sumarMia({ ...compraNueva(p, []), veces: { a: 2, b: 1 } }, ' Yerba ');

  test('lo tildado deja de contar y no va en el texto', () => {
    const l = listaDeCompras(p, c);
    expect(cuantasFaltan(l, c)).toBe(3);
    const sinBananas = tildar(c, 'V:Bananas');
    expect(cuantasFaltan(l, sinBananas)).toBe(2);
    expect(textoDeLaLista(l, sinBananas)).toBe('Compras para una semana\n\nVerdulería\n- Espinaca: 150 g\n\nAdemás\n- Yerba\n\nFijate si te queda: aceite de oliva.');
    expect(tildar(sinBananas, 'V:Bananas').tengo).toEqual([]);
  });

  test('lo suyo no se repite, y al quitarlo se va también su tilde', () => {
    expect(sumarMia(c, 'yerba')).toBe(c);
    expect(sumarMia(c, '  ')).toBe(c);
    const sin = quitarMia(tildar(c, 'mia:Yerba'), 'Yerba');
    expect([sin.mias, sin.tengo]).toEqual([[], []]);
  });

  test('las veces no bajan de cero y las personas van de 1 a 8', () => {
    expect(cambiarLasVeces({ ...c, veces: { a: 0 } }, 'a', -1).veces.a).toBe(0);
    expect(cambiarLasPersonas(c, -1).personas).toBe(1);
    expect(Array.from({ length: 12 }).reduce<Compra>((x) => cambiarLasPersonas(x, 1), c).personas).toBe(8);
  });

  test('lo guardado vuelve igual; con otro plan, quedan lo suyo y para cuántos', () => {
    const mia = cambiarLasPersonas(tildar(c, 'V:Bananas'), 1);
    expect(compraGuardada(JSON.stringify(mia), p, [])).toEqual(mia);
    const otro = compraGuardada(JSON.stringify(mia), { ...p, planId: 'p2' }, []);
    expect([otro.planId, otro.mias, otro.personas, otro.tengo, otro.veces]).toEqual(['p2', ['Yerba'], 2, [], { a: 4, b: 3 }]);
    for (const roto of [null, '', '{', '[]', '{"mias":[1]}']) expect(compraGuardada(roto, p, [])).toEqual(compraNueva(p, []));
  });
});
