/**
 * DL-221 (el Resumen de Nutrición, aprobado por Elián el 2026-12-03: «Proteínas por comida») · API-PRJ-01
 * `NUTRITION_PRESCRIBED_VS_RECORDED` con `grain=MEAL`, con datos reales registrados por la API. Lo que fija:
 * - por comida del plan, lo registrado (media por día de los días con valor) y lo indicado de la opción registrada, a mano
 *   desde la instantánea, lado a lado y sin restar;
 * - una comida diferente sin cantidades deja ese día de esa comida sin valor (un faltante no es un cero), y no tiene
 *   indicado; hoy no entra; la serie sigue por día;
 * - sin `grain=MEAL`, la respuesta no cambia (el campo no aparece); con la cantidad de registros, `grain=MEAL` es un 400.
 */
import type { INestApplication } from '@nestjs/common';
import { ProyeccionResponseSchema, type ResultadoDeProyeccionNutricional } from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { appDePrueba, claveDeIdempotencia, conSesion } from './soporte-api';
import { circuitoConPlanActivo, clavesProhibidas } from './soporte-nutricion';
import type { Parte } from './soporte-vinculo';

const prisma = new PrismaClient();
let app: INestApplication;

beforeAll(async () => {
  app = await appDePrueba();
}, 120_000);
afterAll(async () => {
  await app?.close();
  await prisma.$disconnect();
});

const haceDias = (n: number) => new Date(Date.now() - n * 86_400_000);
const fechaCivil = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const HOY = () => fechaCivil(new Date());

type ItemGuardado = { quantity: { value: number; unit: string }; composition: Record<string, unknown> & { referenceAmount: string } };
type OpcionGuardada = { optionId: string; label: string; items: ItemGuardado[] };
type ComidaGuardada = { mealId: string; label: string; options: OpcionGuardada[] };

/** Las proteínas de una opción, a mano: gramos × valor cada 100 g / 100. */
const proteinasAMano = (o: OpcionGuardada): number => o.items.reduce((s, it) => s + (it.quantity.value * Number(it.composition.proteinG)) / 100, 0);

async function leer(pro: Parte, asesoradoId: string, query: string): Promise<ResultadoDeProyeccionNutricional> {
  const r = ProyeccionResponseSchema.parse((await conSesion(app, pro.token).get(`/api/v1/advisees/${asesoradoId}/projections/NUTRITION_PRESCRIBED_VS_RECORDED${query}`).expect(200)).body);
  expect(clavesProhibidas(r)).toEqual([]);
  if (r.data.result?.kind !== 'NUTRITION_PRESCRIBED_VS_RECORDED') throw new Error('otra clave');
  return r.data.result;
}

describe('API-PRJ-01 · lo registrado y lo indicado por comida (DL-221)', () => {
  it('por comida: la media de los días con valor y lo de la opción registrada, a mano; la comida diferente sin cantidades no es un cero; hoy no entra', async () => {
    const c = await circuitoConPlanActivo(app, `por-comida-${Date.now().toString(36)}`);
    const fila = await prisma.instantaneaDePlanNutricional.findUniqueOrThrow({ where: { versionDePlanId: c.planId } });
    const dia = (fila.contenido as unknown as { dayTypes: { dayTypeId: string; meals: ComidaGuardada[] }[] }).dayTypes[0]!;
    const [almuerzo, cena] = dia.meals as [ComidaGuardada, ComidaGuardada];
    const opcion = (comida: ComidaGuardada, ocurrio: Date) =>
      conSesion(app, c.ase.token)
        .post('/api/v1/me/nutrition/meal-records', claveDeIdempotencia())
        .send({ kind: 'PLAN_OPTION', activePlanId: c.planId, dayTypeId: dia.dayTypeId, mealId: comida.mealId, optionId: comida.options[0]!.optionId, occurredAt: ocurrio.toISOString(), consumption: { status: 'PLAN_PORTIONS' }, observation: null })
        .expect(201);
    await opcion(almuerzo, haceDias(1));
    // Hoy no entra en la media: todavía se puede registrar.
    await opcion(almuerzo, new Date());
    // Ayer, en la cena, una comida diferente con solo texto: ese día de la cena queda sin valor y sin indicado.
    await conSesion(app, c.ase.token)
      .post('/api/v1/me/nutrition/meal-records', claveDeIdempotencia())
      .send({ kind: 'DIFFERENT', activePlanId: c.planId, dayTypeId: dia.dayTypeId, mealId: cena.mealId, occurredAt: haceDias(1).toISOString(), description: 'Empanadas con amigos', approximateQuantity: null, mediaIds: [] })
      .expect(201);

    const periodo = `periodStart=${fechaCivil(haceDias(3))}&periodEnd=${HOY()}`;
    const r = await leer(c.pro, c.ase.id, `?metric=PROTEIN&grain=MEAL&${periodo}`);
    // La serie sigue por día.
    expect(r.recorded.grain).toBe('DAY');
    const porComida = r.recordedByMeal;
    if (!porComida) throw new Error('sin lo registrado por comida');
    expect(porComida.outsideMeals).toBe(0);
    expect(porComida.meals.map((m) => m.meal)).toEqual(expect.arrayContaining([almuerzo.label, cena.label]));
    const delAlmuerzo = porComida.meals.find((m) => m.meal === almuerzo.label)!;
    expect(delAlmuerzo.recorded.days).toBe(1);
    expect(delAlmuerzo.recorded.daysWithoutValue).toBe(0);
    expect(delAlmuerzo.recorded.value).toBeCloseTo(proteinasAMano(almuerzo.options[0]!), 1);
    expect(delAlmuerzo.planned.days).toBe(1);
    expect(delAlmuerzo.planned.value).toBeCloseTo(proteinasAMano(almuerzo.options[0]!), 1);
    const deLaCena = porComida.meals.find((m) => m.meal === cena.label)!;
    expect(deLaCena).toEqual({ meal: cena.label, recorded: { value: null, days: 0, daysWithoutValue: 1 }, planned: { value: null, days: 0 } });

    // Sin `grain=MEAL`, la respuesta de siempre: el campo no aparece.
    expect('recordedByMeal' in (await leer(c.pro, c.ase.id, `?metric=PROTEIN&${periodo}`))).toBe(false);
    // La cantidad de registros no se reparte por comida.
    await conSesion(app, c.pro.token).get(`/api/v1/advisees/${c.ase.id}/projections/NUTRITION_PRESCRIBED_VS_RECORDED?metric=RECORDS&grain=MEAL`).expect(400);
  });
});
