/**
 * WP-DASHBOARD-PROFESIONAL · API-DSH-04 (línea de tiempo; DL-127), API-PRJ-01 (proyecciones; DL-126) y API-VAN-01 a 04
 * (vistas guardadas; DL-128), con datos reales registrados por la API.
 *
 * Lo que fijan, que es lo que sería fácil romper sin darse cuenta:
 * - ocurrió y registrado son independientes, y una carga tardía se dice (TEST-TIM-001);
 * - una rectificación cuenta una sola vez y una anulación queda en el historial, fuera de los agregados;
 * - el número de «Analizar» es el mismo que el del registro (encargo §11): la suma exacta de lo conocido;
 * - un alcance denegado no aporta ni una entrada, ni un conteo, ni una coincidencia de búsqueda (TEST-DSH-002);
 * - el texto buscado viaja en el cuerpo de API-DSH-04-BUSQUEDA: nunca en una URL ni en el registro de requests (DL-127);
 * - un tercero recibe el mismo 404 que un asesorado inexistente;
 * - ocho claves, ninguna extra, y las cinco sin especificación no inventan nada (TEST-PRJ-001);
 * - una vista guardada es solo configuración y no concede acceso;
 * - DL-153: una comida del plan sin ningún registro hace del día un subtotal y se dice cuál, con el mismo criterio que la
 *   pestaña Registros (API-NUT-17); una comida diferente en una comida del plan tiene registro, aunque no sea la opción;
 * - DL-249: con `counts=matching` la línea de tiempo lee solo lo que los filtros admiten y trae las mismas entradas.
 */
import type { INestApplication } from '@nestjs/common';
import {
  CLAVES_DE_PROYECCION,
  ContextoDeRevisionResponseSchema,
  LineaDeTiempoResponseSchema,
  ListaDeVistasResponseSchema,
  ProyeccionResponseSchema,
  sumaExacta,
  VistaDeAnalisisResponseSchema,
  type ConfiguracionDeAnalisis,
  type EntradaDeLineaDeTiempo,
} from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { borradorSembrado, circuitoAntropometrico, medicionSembrada, registrarBorrador } from './soporte-antropometria';
import { appDePrueba, claveDeIdempotencia, conSesion } from './soporte-api';
import { circuitoListoParaPlanificarEntrenamiento } from './soporte-entrenamiento';
import { leerSoloLoFiltradoDaLoMismo } from './soporte-linea-de-tiempo';
import { circuitoConPlanActivo, clavesProhibidas } from './soporte-nutricion';
import { abrirBorrador, activar as activarDemo, borradorDeLaDemo, ocurrenciaDeHoy, registrarYConfirmar } from './soporte-por-serie';
import { prepararAsesorado, prepararProfesional, revocarB2, vinculoCompleto, type Parte } from './soporte-vinculo';
import { EjecucionesDeEntrenamientoService } from '../../apps/api/src/entrenamiento/ejecuciones.service';
import * as lecturaDeRegistros from '../../apps/api/src/nutricion/lectura-registro';

const prisma = new PrismaClient();
let app: INestApplication;
let contador = 0;

beforeAll(async () => {
  app = await appDePrueba();
}, 120_000);
afterAll(async () => {
  await app?.close();
  await prisma.$disconnect();
});

const ZONA = 'America/Argentina/Buenos_Aires';
const haceDias = (n: number) => new Date(Date.now() - n * 86_400_000);
const fechaCivil = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

const lineaDeTiempo = (pro: Parte, asesoradoId: string, query = '') => conSesion(app, pro.token).get(`/api/v1/advisees/${asesoradoId}/timeline${query}`);
const proyeccion = (pro: Parte, asesoradoId: string, clave: string, query = '') => conSesion(app, pro.token).get(`/api/v1/advisees/${asesoradoId}/projections/${clave}${query}`);
const entradas = async (pro: Parte, asesoradoId: string, query = '') => LineaDeTiempoResponseSchema.parse((await lineaDeTiempo(pro, asesoradoId, query).expect(200)).body);
/** API-DSH-04-BUSQUEDA: la búsqueda con el texto en el cuerpo (DL-127). */
const busqueda = (pro: Parte, asesoradoId: string, cuerpo: Record<string, unknown>) => conSesion(app, pro.token).post(`/api/v1/advisees/${asesoradoId}/timeline/search`).send(cuerpo);
const buscadas = async (pro: Parte, asesoradoId: string, cuerpo: Record<string, unknown>) => LineaDeTiempoResponseSchema.parse((await busqueda(pro, asesoradoId, cuerpo).expect(200)).body);

// ─── Nutrición: comidas con y sin cantidades, rectificada, anulada y cargada tarde ───────────────

interface EscenarioNutricional {
  c: Awaited<ReturnType<typeof circuitoConPlanActivo>>;
  /** Almuerzo de hace 3 días, sin confirmar y rectificado después a las porciones del plan (cargado tarde). */
  rectificado: { recordId: string; energia: string };
  /** Cena de hace 3 días, con las porciones del plan. */
  completo: { recordId: string; energia: string };
  /** Almuerzo de hoy, anulado. */
  anulado: { recordId: string };
  /** Cena de hoy, sin confirmar: un registro sin cantidades. */
  sinCantidades: { recordId: string };
}

async function escenarioNutricional(etiqueta: string): Promise<EscenarioNutricional> {
  const c = await circuitoConPlanActivo(app, etiqueta);
  const hoy = (await conSesion(app, c.ase.token).get('/api/v1/me/nutrition/today/options').expect(200)).body.data;
  const [almuerzo, cena] = hoy.meals as { mealId: string; options: { optionId: string }[] }[];
  const registrar = (comida: { mealId: string; options: { optionId: string }[] }, ocurrio: Date, status: string) =>
    conSesion(app, c.ase.token)
      .post('/api/v1/me/nutrition/meal-records', claveDeIdempotencia())
      .send({ kind: 'PLAN_OPTION', activePlanId: c.planId, dayTypeId: hoy.dayTypes[0].dayTypeId, mealId: comida.mealId, optionId: comida.options[0]!.optionId, occurredAt: ocurrio.toISOString(), consumption: { status }, observation: null })
      .expect(201);
  const a = (await registrar(almuerzo!, haceDias(3), 'UNCONFIRMED')).body.data;
  const rect = await conSesion(app, c.ase.token).post(`/api/v1/nutrition/meal-records/${a.recordId}/consumed-quantities`).send({ consumption: { status: 'PLAN_PORTIONS' }, expectedVersion: a.version }).expect(201);
  const b = (await registrar(cena!, haceDias(3), 'PLAN_PORTIONS')).body.data;
  const anular = (await registrar(almuerzo!, new Date(), 'PLAN_PORTIONS')).body.data;
  await conSesion(app, c.ase.token).post(`/api/v1/nutrition/meal-records/${anular.recordId}/annulment`).send({ reason: 'Me equivoqué de opción', expectedVersion: anular.version }).expect(201);
  const d = (await registrar(cena!, new Date(), 'UNCONFIRMED')).body.data;
  return {
    c,
    rectificado: { recordId: a.recordId, energia: rect.body.data.consumed.energyKcal.value },
    completo: { recordId: b.recordId, energia: b.consumed.energyKcal.value },
    anulado: { recordId: anular.recordId },
    sinCantidades: { recordId: d.recordId },
  };
}

describe('API-DSH-04 · línea de tiempo de nutrición', () => {
  let e: EscenarioNutricional;
  beforeAll(async () => {
    e = await escenarioNutricional(`ana-tl-${++contador}`);
  }, 120_000);

  it('una entrada por hecho, con ocurrió y registrado independientes, y la carga tardía dicha', async () => {
    const r = await entradas(e.c.pro, e.c.ase.id);
    // El profesional solo trabaja Nutrición con este asesorado: los otros alcances quedan denegados y el aviso de vista
    // parcial es el mismo de API-DSH-03, uno solo y sin nombrar nada.
    expect(r.data.partialView).toBe(true);
    expect(r.data.sourceDomains).toEqual(['NUTRITION']);
    expect(r.data.searchScope).toBe('WHOLE_PERIOD');
    const tipos = r.data.entries.map((x) => x.eventType);
    expect(tipos).toEqual(expect.arrayContaining(['NUTRITION_PLAN_ACTIVATED', 'NUTRITION_OBJECTIVE_SET', 'MEAL_RECORDED']));
    // Una entrada por registro (no por ítem), con los anulados marcados y no borrados.
    expect(r.data.entries.filter((x) => x.eventType === 'MEAL_RECORDED')).toHaveLength(4);
    // Los conteos del período salen de la misma lectura: por tipo, por rasgo y cargas tardías.
    expect(r.data.periodCounts.byEventType).toContainEqual({ eventType: 'MEAL_RECORDED', count: 4 });
    expect(r.data.periodCounts.byEventType.some((x) => x.eventType.startsWith('TRAINING_') || x.eventType.startsWith('ANTHROPOMETRIC_'))).toBe(false);
    expect(r.data.periodCounts.recordedLate).toBe(r.data.entries.filter((x) => x.recordedLate).length);
    expect(r.data.periodCounts.byQuality.find((x) => x.quality === 'QUANTITIES_UNCONFIRMED')?.count).toBe(r.data.entries.filter((x) => x.quality.includes('QUANTITIES_UNCONFIRMED')).length);

    const tardio = r.data.entries.find((x) => x.timelineEntryId === `meal:${e.rectificado.recordId}`)!;
    expect(tardio.occurredDate).toBe(fechaCivil(haceDias(3)));
    expect(tardio.occurredAt).not.toBe(tardio.recordedAt);
    expect(tardio.recordedLate).toBe(true);
    expect(tardio.state).toBe('RECTIFIED');
    expect(tardio.relations.map((x) => x.kind)).toEqual(expect.arrayContaining(['RECTIFIED', 'EXECUTES_PLAN_VERSION']));
    expect(tardio.author).toMatchObject({ identityId: e.c.ase.id, role: 'ADVISEE' });

    const anulado = r.data.entries.find((x) => x.timelineEntryId === `meal:${e.anulado.recordId}`)!;
    expect(anulado.state).toBe('ANNULLED');
    expect(anulado.relations.find((x) => x.kind === 'ANNULLED')).toBeTruthy();
    const sinCantidades = r.data.entries.find((x) => x.timelineEntryId === `meal:${e.sinCantidades.recordId}`)!;
    expect(sinCantidades.quality).toContain('QUANTITIES_UNCONFIRMED');
    // La etiqueta existe en un registro con cantidades: así la ausencia de abajo no pasa por un nombre que cambió.
    const completo = r.data.entries.find((x) => x.timelineEntryId === `meal:${e.completo.recordId}`)!;
    expect(completo.details.find((d) => d.label === 'Calorías registradas')?.value).toMatch(/ kcal$/);
    expect(sinCantidades.details.find((d) => d.label === 'Calorías registradas')).toBeUndefined();

    // Sin puntajes, cumplimiento ni adherencia en ninguna parte de la respuesta.
    expect(clavesProhibidas(r)).toEqual([]);
  });

  it('el orden es estable: fecha del hecho descendente, y la paginación por cursor no repite ni pierde entradas', async () => {
    const todo = await entradas(e.c.pro, e.c.ase.id, '?limit=50');
    const fechas = todo.data.entries.map((x) => x.occurredDate);
    expect([...fechas].sort().reverse()).toEqual(fechas);
    const vistos: EntradaDeLineaDeTiempo[] = [];
    let cursor: string | null = null;
    do {
      const pagina = await entradas(e.c.pro, e.c.ase.id, `?limit=2${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
      expect(pagina.data.totalMatching).toBe(todo.data.totalMatching);
      vistos.push(...pagina.data.entries);
      cursor = pagina.page.nextCursor;
      expect(pagina.page.hasMore).toBe(cursor !== null);
    } while (cursor);
    expect(vistos.map((x) => x.timelineEntryId)).toEqual(todo.data.entries.map((x) => x.timelineEntryId));
  });

  it('los filtros y la búsqueda recorren todo el período, y totalMatching cuenta solo lo que coincide', async () => {
    const anulados = await entradas(e.c.pro, e.c.ase.id, '?state=ANNULLED');
    expect(anulados.data.entries.map((x) => x.timelineEntryId)).toEqual([`meal:${e.anulado.recordId}`]);
    expect(anulados.data.totalMatching).toBe(1);
    // Los conteos del período son anteriores a los filtros: no cambian con ellos.
    expect(anulados.data.periodCounts).toEqual((await entradas(e.c.pro, e.c.ase.id)).data.periodCounts);
    const tardias = await entradas(e.c.pro, e.c.ase.id, '?late=true');
    expect(tardias.data.entries.map((x) => x.timelineEntryId).sort()).toEqual([`meal:${e.completo.recordId}`, `meal:${e.rectificado.recordId}`].sort());
    // La búsqueda no distingue acentos ni mayúsculas, y encuentra más allá de la primera página: la página siguiente se
    // pide con el mismo texto y el cursor, sin repetir ni perder entradas.
    const cenas = await buscadas(e.c.pro, e.c.ase.id, { q: 'CENA', limit: 1 });
    expect(cenas.data.totalMatching).toBe(2);
    expect(cenas.page.hasMore).toBe(true);
    const segunda = await buscadas(e.c.pro, e.c.ase.id, { q: 'CENA', limit: 1, cursor: cenas.page.nextCursor! });
    expect(segunda.page.hasMore).toBe(false);
    expect([...cenas.data.entries, ...segunda.data.entries].map((x) => x.timelineEntryId).sort()).toEqual([`meal:${e.completo.recordId}`, `meal:${e.sinCantidades.recordId}`].sort());
    // Con filtros: el cuerpo los acepta con los mismos valores que la consulta.
    const cenasTardias = await buscadas(e.c.pro, e.c.ase.id, { q: 'cena', late: true, domain: 'NUTRITION' });
    expect(cenasTardias.data.entries.map((x) => x.timelineEntryId)).toEqual([`meal:${e.completo.recordId}`]);
    const comidas = await entradas(e.c.pro, e.c.ase.id, '?type=MEAL_RECORDED&quality=QUANTITIES_UNCONFIRMED');
    expect(comidas.data.entries.map((x) => x.timelineEntryId)).toEqual([`meal:${e.sinCantidades.recordId}`]);
  });

  it('una consulta inválida es 400 antes del PDP: parámetro desconocido, cursor alterado, período largo o invertido', async () => {
    expect((await lineaDeTiempo(e.c.pro, e.c.ase.id, '?orden=asc').expect(400)).body.error.details.issues[0]).toMatchObject({ code: 'UNKNOWN_QUERY_PARAMETER', path: 'orden' });
    expect((await lineaDeTiempo(e.c.pro, e.c.ase.id, '?cursor=no-es-un-cursor').expect(400)).body.error.code).toBe('INVALID_CURSOR');
    expect((await lineaDeTiempo(e.c.pro, e.c.ase.id, '?periodStart=2025-01-01&periodEnd=2026-01-03').expect(400)).body.error.details.issues[0].code).toBe('PERIOD_TOO_LONG');
    expect((await lineaDeTiempo(e.c.pro, e.c.ase.id, '?periodStart=2026-02-02&periodEnd=2026-02-01').expect(400)).body.error.details.issues[0].code).toBe('INVALID_PERIOD');
    expect((await lineaDeTiempo(e.c.pro, e.c.ase.id, '?domain=FINANZAS').expect(400)).body.error.details.issues[0]).toMatchObject({ code: 'INVALID_FILTER', path: 'domain' });
    expect((await lineaDeTiempo(e.c.pro, e.c.ase.id, '?counts=period').expect(400)).body.error.details.issues[0]).toMatchObject({ code: 'INVALID_FILTER', path: 'counts' });
  });

  it('DL-249 · contar solo lo filtrado trae las mismas entradas, con cada filtro y con el corte en cada instante en que cambió algo', async () => {
    // Cuatro comidas (rectificada, completa, anulada y sin cantidades), el plan, el objetivo y el seguimiento abierto.
    expect(await leerSoloLoFiltradoDaLoMismo(app, e.c.pro, e.c.ase.id)).toBeGreaterThanOrEqual(7);
  });

  it('DL-249 · lo que los filtros descartan no se lee: por las notas, ni una comida; desde un corte, solo las que cambiaron', async () => {
    const lectura = jest.spyOn(lecturaDeRegistros, 'registrosApi');
    const comidasLeidas = async (query: string): Promise<number[]> => {
      lectura.mockClear();
      await entradas(e.c.pro, e.c.ase.id, query);
      return lectura.mock.calls.map(([, filas]) => filas.length);
    };
    try {
      expect(await comidasLeidas('?type=COORDINATION_NOTE_RECORDED&counts=matching')).toEqual([]);
      // Sin el parámetro, los conteos son los del período: se lee entero, como siempre.
      expect(await comidasLeidas('?type=COORDINATION_NOTE_RECORDED')).toEqual([4]);
      const { entries } = (await entradas(e.c.pro, e.c.ase.id, '?type=MEAL_RECORDED&limit=50')).data;
      const registrada = (recordId: string) => encodeURIComponent(entries.find((x) => x.timelineEntryId === `meal:${recordId}`)!.recordedAt!);
      // Desde la primera, las cuatro: ella misma cambió después, porque se rectificó.
      expect(await comidasLeidas(`?since=${registrada(e.rectificado.recordId)}&counts=matching`)).toEqual([4]);
      // Desde la segunda, dos: las que se registraron después. La primera se había rectificado antes.
      expect(await comidasLeidas(`?since=${registrada(e.completo.recordId)}&counts=matching`)).toEqual([2]);
      // Desde la anulada, dos: ella, que se anuló después de registrarse, y la última.
      expect(await comidasLeidas(`?since=${registrada(e.anulado.recordId)}&counts=matching`)).toEqual([2]);
      expect(await comidasLeidas(`?since=${registrada(e.sinCantidades.recordId)}&counts=matching`)).toEqual([0]);
    } finally {
      lectura.mockRestore();
    }
  });

  it('el texto buscado viaja en el cuerpo: nunca en una URL ni en el registro de requests (DL-127)', async () => {
    // En la URL de la consulta, `q` ya no es un parámetro: 400, sin eco del valor.
    const conQ = await lineaDeTiempo(e.c.pro, e.c.ase.id, `?q=${encodeURIComponent('cena')}`).expect(400);
    expect(conQ.body.error.details.issues[0]).toEqual({ code: 'UNKNOWN_QUERY_PARAMETER', path: 'q' });
    expect(JSON.stringify(conQ.body)).not.toMatch(/cena/i);
    // La búsqueda no acepta nada en la URL (ni filtros ni el texto), ni campos de más, ni un texto vacío.
    expect((await conSesion(app, e.c.pro.token).post(`/api/v1/advisees/${e.c.ase.id}/timeline/search?q=cena`).send({ q: 'cena' }).expect(400)).body.error.details.issues[0]).toEqual({ code: 'UNKNOWN_QUERY_PARAMETER', path: 'q' });
    expect((await busqueda(e.c.pro, e.c.ase.id, { q: 'cena', orden: 'asc' }).expect(400)).body.error.code).toBe('UNKNOWN_FIELD');
    const vacia = await busqueda(e.c.pro, e.c.ase.id, { q: '   ' }).expect(400);
    expect(vacia.body.error.details.issues[0].path).toBe('q');
    expect((await busqueda(e.c.pro, e.c.ase.id, { q: 'cena', cursor: 'no-es-un-cursor' }).expect(400)).body.error.code).toBe('INVALID_CURSOR');
    expect((await busqueda(e.c.pro, e.c.ase.id, { q: 'cena', periodStart: '2025-01-01', periodEnd: '2026-01-03' }).expect(400)).body.error.details.issues[0].code).toBe('PERIOD_TOO_LONG');

    // El registro de requests y el log técnico de una búsqueda (salida estándar y de errores): la ruta parametrizada y
    // nada del texto, ni del cuerpo, ni en el éxito ni en el 400.
    const TEXTO = 'Cena con nombre propio';
    const lineas: string[] = [];
    const capturar = (flujo: NodeJS.WriteStream) => {
      const escribir = flujo.write.bind(flujo);
      return jest.spyOn(flujo, 'write').mockImplementation((trozo: string | Uint8Array, ...resto: unknown[]) => {
        lineas.push(String(trozo));
        return escribir(trozo as string, ...(resto as []));
      });
    };
    const espias = [capturar(process.stdout), capturar(process.stderr)];
    try {
      await buscadas(e.c.pro, e.c.ase.id, { q: TEXTO });
      await busqueda(e.c.pro, e.c.ase.id, { q: TEXTO, campoDeMas: 1 }).expect(400);
    } finally {
      for (const espia of espias) espia.mockRestore();
    }
    const registro = lineas.join('');
    expect(registro).toContain('/timeline/search"');
    expect(registro).not.toMatch(/nombre propio/i);
    expect(registro).not.toContain('campoDeMas');
  });
});

describe('API-PRJ-01 · nutrición prescripta y registrada', () => {
  let e: EscenarioNutricional;
  beforeAll(async () => {
    e = await escenarioNutricional(`ana-nut-${++contador}`);
  }, 120_000);

  it('el día es la suma exacta de lo conocido —el mismo número del registro—, y la rectificación cuenta una vez', async () => {
    const r = ProyeccionResponseSchema.parse((await proyeccion(e.c.pro, e.c.ase.id, 'NUTRITION_PRESCRIBED_VS_RECORDED').expect(200)).body);
    expect(r.data).toMatchObject({ projectionKey: 'NUTRITION_PRESCRIBED_VS_RECORDED', dataState: 'AVAILABLE', partialView: false, derivation: { method: 'SUM_SOURCE_PER_100G_V1' } });
    const resultado = r.data.result!;
    if (resultado.kind !== 'NUTRITION_PRESCRIBED_VS_RECORDED') throw new Error('otra clave');
    const hace3 = resultado.recorded.points.find((p) => p.date === fechaCivil(haceDias(3)))!;
    expect(hace3.value).toBe(Number(sumaExacta([e.rectificado.energia, e.completo.energia])));
    expect(hace3).toMatchObject({ quality: 'COMPLETE', n: 2, corrected: true });
    // DL-153: las dos comidas del plan de ese día tienen su opción registrada; por eso, y solo por eso, no es un subtotal.
    expect(hace3.coverage?.planMeals).toEqual({ daysKnown: 1, daysUndetermined: [], expected: 2, withPlanOption: 2, withDifferentMeal: 0, withoutRecord: 0 });
    // Hoy: el anulado no cuenta y el único efectivo no tiene cantidades → desconocido, no cero. Deshacer el almuerzo lo
    // liberó: esa comida del plan queda sin registro (DL-153), y se dice aparte de la falta de cantidades.
    const hoy = resultado.recorded.points.find((p) => p.date === fechaCivil(new Date()))!;
    expect(hoy).toMatchObject({
      value: null,
      quality: 'UNKNOWN',
      missing: [
        { reason: 'SIN_CANTIDADES', count: 1 },
        { reason: 'COMIDA_DEL_PLAN_SIN_REGISTRO', count: 1 },
      ],
    });
    expect(resultado.coverage).toMatchObject({ records: 3, recordsWithQuantities: 2, recordsWithoutQuantities: 1, annulledExcluded: 1, rectifiedCountedOnce: 1, daysWithRecords: 2 });
    // Las comidas del plan del período no cuentan hoy, que sigue en curso.
    expect(resultado.coverage.planMeals).toEqual({ daysKnown: 1, daysUndetermined: [], expected: 2, withPlanOption: 2, withDifferentMeal: 0, withoutRecord: 0 });
    // El requerimiento del objetivo es un escalón con su vigencia; lo previsto no se suma como objetivo del día.
    expect(resultado.prescribed.energyRequirement).toEqual([expect.objectContaining({ value: 2200, unit: 'kcal/day', to: null })]);
    expect(resultado.prescribed.note).toMatch(/alternativas/);
    expect(resultado.planVersions).toHaveLength(1);
    expect(clavesProhibidas(r)).toEqual([]);
  });

  it('la semana es la media de los días con valor, con su denominador; nunca la suma dividida por siete', async () => {
    const r = ProyeccionResponseSchema.parse((await proyeccion(e.c.pro, e.c.ase.id, 'NUTRITION_PRESCRIBED_VS_RECORDED', '?grain=WEEK').expect(200)).body);
    const resultado = r.data.result!;
    if (resultado.kind !== 'NUTRITION_PRESCRIBED_VS_RECORDED') throw new Error('otra clave');
    const conValor = resultado.recorded.points.filter((p) => p.value !== null);
    expect(conValor).toHaveLength(1);
    expect(conValor[0]!.value).toBe(Number(sumaExacta([e.rectificado.energia, e.completo.energia])));
    expect(conValor[0]!.coverage).toMatchObject({ daysWithData: 1 });
  });

  it('ocho claves y ninguna extra; las cinco sin especificación no inventan datos; filtros no aplicables son 400', async () => {
    for (const clave of CLAVES_DE_PROYECCION) {
      const r = ProyeccionResponseSchema.parse((await proyeccion(e.c.pro, e.c.ase.id, clave).expect(200)).body);
      if (['NUTRITION_PRESCRIBED_VS_RECORDED', 'TRAINING_PROGRESSION_BY_EXERCISE', 'ANTHROPOMETRY_LONGITUDINAL'].includes(clave)) continue;
      // El profesional solo tiene Nutrición: las de Entrenamiento no se ven, sin revelar nada.
      expect(r.data).toMatchObject({ dataState: 'NOT_AVAILABLE_TO_VIEW', result: null, reason: null });
    }
    expect((await proyeccion(e.c.pro, e.c.ase.id, 'TRAINING_ONE_REP_MAX').expect(400)).body.error.details.issues[0].code).toBe('UNKNOWN_PROJECTION_KEY');
    expect((await proyeccion(e.c.pro, e.c.ase.id, 'NUTRITION_PRESCRIBED_VS_RECORDED', `?exerciseId=e:${randomUUID()}`).expect(400)).body.error.details.issues[0]).toMatchObject({ code: 'NOT_APPLICABLE_QUERY_PARAMETER', path: 'exerciseId' });
    expect((await proyeccion(e.c.pro, e.c.ase.id, 'NUTRITION_PRESCRIBED_VS_RECORDED', '?metric=ADHERENCE').expect(400)).body.error.details.issues[0]).toMatchObject({ code: 'INVALID_FILTER', path: 'metric' });
  });

  it('un objetivo reemplazado rige hasta que empieza su sucesor: dos escalones contiguos, sin superponerse', async () => {
    // Las versiones del objetivo son de solo agregar: la anterior conserva su «vigente hasta» vacío.
    const v1 = await prisma.versionDeObjetivoNutricional.findUniqueOrThrow({ where: { id: e.c.objectiveVersionId } });
    const v2 = randomUUID();
    await prisma.$executeRawUnsafe(
      `INSERT INTO "version_de_objetivo_nutricional" ("id","objetivo_id","predecesora_id","evaluacion_id","vigente_desde","requerimiento_energetico","distribucion_de_macronutrientes","fundamento","autor_id","procedencia")
       VALUES ('${v2}','${v1.objetivoId}','${v1.id}','${v1.evaluacionId}', now(),'{"value":1950,"unit":"kcal/day"}','{}','Fundamento sintético del ajuste.','${e.c.pro.id}','{"prueba":"dashboard"}')`,
    );
    const r = ProyeccionResponseSchema.parse((await proyeccion(e.c.pro, e.c.ase.id, 'NUTRITION_PRESCRIBED_VS_RECORDED').expect(200)).body).data.result!;
    if (r.kind !== 'NUTRITION_PRESCRIBED_VS_RECORDED') throw new Error('otra clave');
    const hoy = fechaCivil(new Date());
    expect(r.prescribed.energyRequirement).toEqual([
      expect.objectContaining({ objectiveVersionId: v1.id, value: 2200, to: hoy }),
      expect.objectContaining({ objectiveVersionId: v2, value: 1950, from: hoy, to: null }),
    ]);
  });

  it('sin registros en el período: NO_DATA con su motivo, nunca una serie de ceros', async () => {
    const r = ProyeccionResponseSchema.parse((await proyeccion(e.c.pro, e.c.ase.id, 'NUTRITION_PRESCRIBED_VS_RECORDED', '?periodStart=2026-01-01&periodEnd=2026-01-31').expect(200)).body);
    expect(r.data).toMatchObject({ dataState: 'NO_DATA', reason: 'NO_RECORDS_IN_PERIOD' });
    const resultado = r.data.result!;
    if (resultado.kind !== 'NUTRITION_PRESCRIBED_VS_RECORDED') throw new Error('otra clave');
    expect(resultado.recorded.points).toEqual([]);
    expect(resultado.recorded.gaps).toEqual([{ from: '2026-01-01', to: '2026-01-31', days: 31, state: 'NO_DATA' }]);
  });
});

describe('API-PRJ-01 · las comidas del plan sin registro (DL-153)', () => {
  it('una comida del plan sin registro hace del día un subtotal y dice cuál; algo diferente en la cena es un registro; igual que Registros', async () => {
    const c = await circuitoConPlanActivo(app, `ana-comidas-${++contador}`);
    const hoy = (await conSesion(app, c.ase.token).get('/api/v1/me/nutrition/today/options').expect(200)).body.data;
    const [almuerzo, cena] = hoy.meals as { mealId: string; label: string; options: { optionId: string }[] }[];
    const dayTypeId = hoy.dayTypes[0].dayTypeId as string;
    const opcion = (comida: { mealId: string; options: { optionId: string }[] }, ocurrio: Date) =>
      conSesion(app, c.ase.token)
        .post('/api/v1/me/nutrition/meal-records', claveDeIdempotencia())
        .send({ kind: 'PLAN_OPTION', activePlanId: c.planId, dayTypeId, mealId: comida.mealId, optionId: comida.options[0]!.optionId, occurredAt: ocurrio.toISOString(), consumption: { status: 'PLAN_PORTIONS' }, observation: null })
        .expect(201);
    // Anteayer, solo el almuerzo; ayer, el almuerzo y algo diferente en la cena (texto, sin cantidades).
    await opcion(almuerzo!, haceDias(2));
    await opcion(almuerzo!, haceDias(1));
    await conSesion(app, c.ase.token)
      .post('/api/v1/me/nutrition/meal-records', claveDeIdempotencia())
      .send({ kind: 'DIFFERENT', activePlanId: c.planId, dayTypeId, mealId: cena!.mealId, occurredAt: haceDias(1).toISOString(), description: 'Una pizza con amigos', approximateQuantity: null, mediaIds: [] })
      .expect(201);

    const r = ProyeccionResponseSchema.parse((await proyeccion(c.pro, c.ase.id, 'NUTRITION_PRESCRIBED_VS_RECORDED').expect(200)).body).data.result!;
    if (r.kind !== 'NUTRITION_PRESCRIBED_VS_RECORDED') throw new Error('otra clave');
    const anteayer = r.recorded.points.find((p) => p.date === fechaCivil(haceDias(2)))!;
    // Antes de DL-153 salía COMPLETE («sin faltantes»): el almuerzo tenía cantidades y nadie miraba la cena.
    expect(anteayer).toMatchObject({ quality: 'PARTIAL', missing: [{ reason: 'COMIDA_DEL_PLAN_SIN_REGISTRO', count: 1 }] });
    expect(anteayer.coverage?.planMeals).toEqual({ daysKnown: 1, daysUndetermined: [], expected: 2, withPlanOption: 1, withDifferentMeal: 0, withoutRecord: 1 });
    expect(anteayer.detail).toEqual(
      expect.arrayContaining([
        { label: 'Comidas del plan', value: '1 de 2 con registro · 1 sin registro' },
        { label: 'Sin registro', value: cena!.label },
      ]),
    );
    const ayer = r.recorded.points.find((p) => p.date === fechaCivil(haceDias(1)))!;
    expect(ayer).toMatchObject({ quality: 'PARTIAL', missing: [{ reason: 'COMIDA_DIFERENTE_SIN_CANTIDADES', count: 1 }] });
    expect(ayer.coverage?.planMeals).toEqual({ daysKnown: 1, daysUndetermined: [], expected: 2, withPlanOption: 1, withDifferentMeal: 1, withoutRecord: 0 });
    // D-2 (criterios del 2026-10-24): la cena con algo diferente tiene registro, sin ser la opción del plan; su cantidad sigue desconocida.
    expect(ayer.detail).toEqual(expect.arrayContaining([{ label: 'Comidas del plan', value: '2 de 2 con registro · 1 con opción del plan · 1 con comida diferente' }]));
    expect(r.coverage.planMeals).toEqual({ daysKnown: 2, daysUndetermined: [], expected: 4, withPlanOption: 2, withDifferentMeal: 1, withoutRecord: 1 });

    // El mismo criterio que la pestaña Registros (API-NUT-17, el período por defecto, que termina hoy).
    const contexto = ContextoDeRevisionResponseSchema.parse((await conSesion(app, c.pro.token).get(`/api/v1/advisees/${c.ase.id}/nutrition/review-context`).expect(200)).body).data;
    const laCenaDel = (fecha: string) => contexto.descriptiveContrast.days.find((d) => d.date === fecha)!.meals.find((m) => m.mealId === cena!.mealId)!;
    expect(laCenaDel(fechaCivil(haceDias(2)))).toMatchObject({ state: 'NO_DATA', differentMealExecutionIds: [] });
    expect(laCenaDel(fechaCivil(haceDias(1)))).toMatchObject({ state: 'NO_DATA' });
    expect(laCenaDel(fechaCivil(haceDias(1))).differentMealExecutionIds).toHaveLength(1);
  });
});

// ─── Entrenamiento: la sesión «Piernas A» registrada por la API ──────────────────────────────────

describe('API-PRJ-01 y API-DSH-04 · entrenamiento por número de serie', () => {
  let plan: Awaited<ReturnType<typeof borradorDeLaDemo>>;
  let executionId: string;
  let sentadilla: string;
  beforeAll(async () => {
    plan = await borradorDeLaDemo(app, `ana-trn-${++contador}`);
    await activarDemo(app, plan).expect(200);
    const ocurrencia = await ocurrenciaDeHoy(app, plan.ase);
    executionId = (await registrarYConfirmar(app, plan, await abrirBorrador(app, plan.ase, ocurrencia))).executionId;
    sentadilla = `e:${plan.ejercicios.get('sentadilla_goblet')!.exerciseId}`;
  }, 180_000);

  it('los ejercicios del período, y la carga de la serie 2 sesión por sesión, con el objetivo de esa serie', async () => {
    const lista = ProyeccionResponseSchema.parse((await proyeccion(plan.pro, plan.ase.id, 'TRAINING_PROGRESSION_BY_EXERCISE').expect(200)).body).data.result!;
    if (lista.kind !== 'TRAINING_PROGRESSION_BY_EXERCISE') throw new Error('otra clave');
    expect(lista.progression).toBeNull();
    expect(lista.exercises.find((x) => x.exerciseKey === sentadilla)).toMatchObject({ sessions: 1, setNumbers: [1, 2, 3], loadUnits: ['kg'] });

    const carga = ProyeccionResponseSchema.parse((await proyeccion(plan.pro, plan.ase.id, 'TRAINING_PROGRESSION_BY_EXERCISE', `?exerciseId=${sentadilla}&metric=LOAD&setIndex=2`).expect(200)).body).data.result!;
    if (carga.kind !== 'TRAINING_PROGRESSION_BY_EXERCISE') throw new Error('otra clave');
    expect(carga.progression).toMatchObject({ exerciseKey: sentadilla, metric: 'LOAD', setIndex: 2, unit: 'kg' });
    expect(carga.progression!.series.points.map((p) => p.value)).toEqual([18]);
    expect(carga.progression!.series.points[0]!.sources).toEqual([{ type: 'TRAINING_EXECUTION', id: executionId }]);
  });

  it('RIR nulo es «sin informar»: no es un punto ni un cero; las series registradas se cuentan y la semana suma', async () => {
    const rir = ProyeccionResponseSchema.parse((await proyeccion(plan.pro, plan.ase.id, 'TRAINING_PROGRESSION_BY_EXERCISE', `?exerciseId=${sentadilla}&metric=RIR&setIndex=3`).expect(200)).body).data.result!;
    if (rir.kind !== 'TRAINING_PROGRESSION_BY_EXERCISE') throw new Error('otra clave');
    expect(rir.progression!.series.points).toEqual([]);
    expect(rir.progression!.series.notes.join(' ')).toMatch(/no tiene dato de esta serie/);
    const series = ProyeccionResponseSchema.parse((await proyeccion(plan.pro, plan.ase.id, 'TRAINING_PROGRESSION_BY_EXERCISE', `?exerciseId=${sentadilla}&metric=SETS_RECORDED&grain=WEEK`).expect(200)).body).data.result!;
    if (series.kind !== 'TRAINING_PROGRESSION_BY_EXERCISE') throw new Error('otra clave');
    expect(series.progression!.series.points.map((p) => p.value)).toEqual([3]);
    // La semana solo agrega conteos: la carga de una serie no se suma ni se promedia.
    expect((await proyeccion(plan.pro, plan.ase.id, 'TRAINING_PROGRESSION_BY_EXERCISE', `?exerciseId=${sentadilla}&metric=LOAD&grain=WEEK`).expect(400)).body.error.details.issues[0].code).toBe('GRAIN_NOT_ALLOWED');
  });

  it('la sesión aparece en la línea de tiempo con su relación al plan, y el filtro por ejercicio la encuentra', async () => {
    const r = await entradas(plan.pro, plan.ase.id, `?exerciseId=${sentadilla}`);
    expect(r.data.entries.map((x) => x.timelineEntryId)).toEqual([`tses:${executionId}`]);
    const sesion = r.data.entries[0]!;
    expect(sesion).toMatchObject({ domain: 'TRAINING', eventType: 'TRAINING_SESSION_RECORDED', state: 'EFFECTIVE', planVersionId: plan.planId });
    expect(sesion.relations).toEqual([expect.objectContaining({ kind: 'EXECUTES_PLAN_VERSION', target: { type: 'TRAINING_PLAN_VERSION', id: plan.planId } })]);
    expect(sesion.details.find((d) => d.label === 'Condición')?.value).toBe('Realizada');
  });

  it('DL-249 · contar solo lo filtrado trae las mismas entradas, y pedir lo de otra área no lee las sesiones', async () => {
    // La sesión, el plan, el objetivo y el seguimiento abierto.
    expect(await leerSoloLoFiltradoDaLoMismo(app, plan.pro, plan.ase.id)).toBeGreaterThanOrEqual(4);
    const enLote = jest.spyOn(app.get(EjecucionesDeEntrenamientoService), 'ejecucionesApi');
    try {
      await entradas(plan.pro, plan.ase.id, '?type=TRAINING_PLAN_ACTIVATED,TRAINING_REVIEW_RECORDED&counts=matching');
      await entradas(plan.pro, plan.ase.id, '?domain=NUTRITION&counts=matching');
      expect(enLote).not.toHaveBeenCalled();
      await entradas(plan.pro, plan.ase.id, '?domain=TRAINING&counts=matching');
      expect(enLote).toHaveBeenCalledTimes(1);
    } finally {
      enLote.mockRestore();
    }
  });
});

// ─── Antropometría: dos tomas a más de 92 días ───────────────────────────────────────────────────

describe('API-PRJ-01 · antropometría longitudinal', () => {
  it('lee más de 92 días (ANT-06 conserva su límite), cada toma es un punto —dos el mismo día, dos puntos— y del mismo grupo comparable', async () => {
    const c = await circuitoAntropometrico(app, prisma, `ana-ant-${++contador}`);
    const reciente = await borradorSembrado(prisma, c);
    await medicionSembrada(prisma, c, reciente, { valor: 71.4 });
    await registrarBorrador(prisma, reciente);
    // Dos tomas de hace 100 días, el mismo día civil (09:00 y 19:00 en Buenos Aires), con su fecha del hecho explícita.
    const local = (hora: number) => `((date_trunc('day', now() AT TIME ZONE '${ZONA}') - interval '100 days' + interval '${hora} hours') AT TIME ZONE '${ZONA}')`;
    for (const [hora, valor] of [[9, 73.9], [19, 74.4]] as const) {
      const vieja = randomUUID();
      await prisma.$executeRawUnsafe(
        `INSERT INTO "evaluacion_antropometrica" ("id","profesional_id","asesorado_id","procedencia","momento_de_ocurrencia") VALUES ('${vieja}','${c.pro.id}','${c.ase.id}','{"prueba":"dashboard"}', ${local(hora)})`,
      );
      await prisma.$executeRawUnsafe(
        `INSERT INTO "medicion_antropometrica" ("id","evaluacion_id","metrica","valor","unidad_de_origen","protocolo_version_id","origen","clase","procedencia","momento_de_ocurrencia")
         VALUES ('${randomUUID()}','${vieja}','peso',${valor},'kg','${c.protocoloVersionId}','CAPTURA_DIRECTA','MEDIDO','{"prueba":"dashboard"}', ${local(hora)})`,
      );
      await registrarBorrador(prisma, vieja);
    }

    // Una toma de otro profesional con el mismo asesorado: existe, no se muestra y la proyección lo avisa.
    const otro = await prepararProfesional(app, `ana-ant-otro-${contador}`, ['ANTROPOMETRIA']);
    const ajena = randomUUID();
    await prisma.$executeRawUnsafe(
      `INSERT INTO "evaluacion_antropometrica" ("id","profesional_id","asesorado_id","procedencia","momento_de_ocurrencia") VALUES ('${ajena}','${otro.id}','${c.ase.id}','{"prueba":"dashboard"}', now() - interval '10 days')`,
    );
    await prisma.$executeRawUnsafe(
      `INSERT INTO "medicion_antropometrica" ("id","evaluacion_id","metrica","valor","unidad_de_origen","protocolo_version_id","origen","clase","procedencia","momento_de_ocurrencia")
       VALUES ('${randomUUID()}','${ajena}','peso',99.9,'kg','${c.protocoloVersionId}','CAPTURA_DIRECTA','MEDIDO','{"prueba":"dashboard"}', now() - interval '10 days')`,
    );
    await registrarBorrador(prisma, ajena);

    const desde = fechaCivil(haceDias(120));
    await conSesion(app, c.pro.token).get(`/api/v1/advisees/${c.ase.id}/anthropometry/progress?periodStart=${desde}`).expect(400);
    const r = ProyeccionResponseSchema.parse((await proyeccion(c.pro, c.ase.id, 'ANTHROPOMETRY_LONGITUDINAL', `?periodStart=${desde}&metric=peso`).expect(200)).body);
    const resultado = r.data.result!;
    if (resultado.kind !== 'ANTHROPOMETRY_LONGITUDINAL') throw new Error('otra clave');
    expect(resultado.available).toEqual([expect.objectContaining({ metricCode: 'peso', observations: 3, units: ['kg'] })]);
    const peso = resultado.series[0]!;
    // Dos tomas del mismo día siguen siendo dos (encargo §12): ni un promedio ni la primera sola, como el punto por día de ANT-06.
    expect(peso.points.map((p) => p.value)).toEqual([73.9, 74.4, 71.4]);
    expect(peso.points[0]!.date).toBe(peso.points[1]!.date);
    expect(peso.points[1]!.detail).toEqual(expect.arrayContaining([expect.objectContaining({ value: expect.stringMatching(/2 de 2/) })]));
    expect(new Set(peso.points.map((p) => p.segment)).size).toBe(1);
    expect(resultado.honesty).toEqual({ interpolated: false, imputed: false, carriedForward: false });
    expect(r.data.partialView).toBe(true);
    expect(JSON.stringify(r)).not.toContain('99.9');
    // Sin pedir métricas, solo la lista disponible: no se arma ninguna serie.
    const lista = ProyeccionResponseSchema.parse((await proyeccion(c.pro, c.ase.id, 'ANTHROPOMETRY_LONGITUDINAL').expect(200)).body).data.result!;
    if (lista.kind !== 'ANTHROPOMETRY_LONGITUDINAL') throw new Error('otra clave');
    expect(lista.series).toEqual([]);
    // Una medida pedida sin tomas en el período: `NO_DATA` y ninguna serie. Antes llegaba una serie sin unidad, que no
    // cumple el contrato (este `parse` fallaba), y el website la mostraba como una falla en lugar de una ausencia.
    const sinTomas = ProyeccionResponseSchema.parse((await proyeccion(c.pro, c.ase.id, 'ANTHROPOMETRY_LONGITUDINAL', '?periodStart=2026-01-01&periodEnd=2026-01-31&metric=peso').expect(200)).body);
    expect(sinTomas.data).toMatchObject({ dataState: 'NO_DATA', reason: 'NO_RECORDS_IN_PERIOD' });
    const vacio = sinTomas.data.result!;
    if (vacio.kind !== 'ANTHROPOMETRY_LONGITUDINAL') throw new Error('otra clave');
    expect(vacio.available).toEqual([]);
    expect(vacio.series).toEqual([]);
    // DL-249: con las tomas, contar solo lo filtrado también trae las mismas entradas (la de los últimos 30 días y el seguimiento).
    expect(await leerSoloLoFiltradoDaLoMismo(app, c.pro, c.ase.id)).toBeGreaterThanOrEqual(1);
  });
});

// ─── Permisos: alcance revocado, tercero y anti-enumeración ──────────────────────────────────────

describe('Permisos del entorno profesional', () => {
  it('un alcance revocado no aporta entradas, conteos ni coincidencias de búsqueda, y su proyección no revela nada', async () => {
    const etiqueta = `ana-parcial-${++contador}`;
    const pro = await prepararProfesional(app, etiqueta, ['ENTRENAMIENTO', 'NUTRICION']);
    const c = await circuitoListoParaPlanificarEntrenamiento(app, etiqueta, pro);
    await vinculoCompleto(app, pro, c.ase, 'NUTRICION');
    // Antes de revocar, el objetivo de entrenamiento («Mejorar la fuerza…») está y se encuentra.
    const antes = await buscadas(pro, c.ase.id, { q: 'fuerza' });
    expect(antes.data.totalMatching).toBe(1);
    expect(antes.data.entries[0]!.eventType).toBe('TRAINING_OBJECTIVE_SET');

    await revocarB2(app, c.ase, c.consentId).expect(200);
    const despues = await buscadas(pro, c.ase.id, { q: 'fuerza' });
    expect(despues.data).toMatchObject({ partialView: true, totalMatching: 0, entries: [], sourceDomains: ['NUTRITION'] });
    const todo = await entradas(pro, c.ase.id);
    expect(todo.data.entries.some((x) => x.domain === 'TRAINING')).toBe(false);
    expect(todo.data.periodCounts.byEventType.some((x) => x.eventType.startsWith('TRAINING_'))).toBe(false);
    expect(antes.data.periodCounts.byEventType.some((x) => x.eventType === 'TRAINING_OBJECTIVE_SET')).toBe(true);

    const p = ProyeccionResponseSchema.parse((await proyeccion(pro, c.ase.id, 'TRAINING_PROGRESSION_BY_EXERCISE').expect(200)).body);
    expect(p.data).toMatchObject({ dataState: 'NOT_AVAILABLE_TO_VIEW', partialView: true, result: null, sourceDomains: [] });
    expect(JSON.stringify(p)).not.toContain('fuerza');
  });

  it('un tercero recibe el mismo 404 que un asesorado inexistente, en la línea de tiempo y en las proyecciones', async () => {
    const etiqueta = `ana-tercero-${++contador}`;
    const pro = await prepararProfesional(app, etiqueta, ['NUTRICION']);
    const otro = await prepararProfesional(app, `${etiqueta}-otro`, ['NUTRICION']);
    const ase = await prepararAsesorado(app, etiqueta, { a3: true });
    await vinculoCompleto(app, pro, ase, 'NUTRICION');
    const ajeno = await lineaDeTiempo(otro, ase.id).expect(404);
    const inexistente = await lineaDeTiempo(otro, randomUUID()).expect(404);
    expect(ajeno.body.error.code).toBe(inexistente.body.error.code);
    // La búsqueda decide igual: el mismo 404, y un cuerpo inválido es 400 antes del PDP (no depende del titular).
    expect((await busqueda(otro, ase.id, { q: 'cena' }).expect(404)).body).toEqual((await busqueda(otro, randomUUID(), { q: 'cena' }).expect(404)).body);
    expect((await busqueda(otro, ase.id, { q: '' }).expect(400)).body.error.code).toBe((await busqueda(otro, randomUUID(), { q: '' }).expect(400)).body.error.code);
    expect((await proyeccion(otro, ase.id, 'NUTRITION_PRESCRIBED_VS_RECORDED').expect(404)).body.error.code).toBe(inexistente.body.error.code);
    // Con el vínculo, el profesional sí lee (vacío): la diferencia es el vínculo, no la existencia.
    expect((await entradas(pro, ase.id)).data.sourceDomains).toEqual(['NUTRITION']);
  });
});

// ─── API-VAN · vistas guardadas ──────────────────────────────────────────────────────────────────

const configuracion = (cambios: Partial<ConfiguracionDeAnalisis> = {}): ConfiguracionDeAnalisis => ({
  schemaVersion: 1,
  metrics: [
    { metricId: 'nutricion.energia', exerciseKey: null, setIndex: null, unit: null },
    { metricId: 'antropometria.peso', exerciseKey: null, setIndex: null, unit: null },
  ],
  mode: 'PANELS',
  grain: 'DAY',
  period: { kind: 'LAST_DAYS', days: 90 },
  layers: { planBands: true, events: true },
  reference: { kind: 'FIRST_DAYS', days: 7 },
  comparison: null,
  ...cambios,
});

describe('API-VAN-01 a 04 · vistas de análisis guardadas', () => {
  it('crear, listar, reemplazar con versión y borrar con la misma clave; lo ajeno es 404 y lo concurrente 409', async () => {
    const etiqueta = `ana-van-${++contador}`;
    const pro = await prepararProfesional(app, etiqueta, ['NUTRICION']);
    const otro = await prepararProfesional(app, `${etiqueta}-otro`, ['ANTROPOMETRIA']);
    const s = conSesion(app, pro.token);
    const creada = VistaDeAnalisisResponseSchema.parse((await s.post('/api/v1/me/analysis-views', claveDeIdempotencia()).send({ usage: 'ANALYSIS', name: 'Peso y alimentación', configuration: configuracion() }).expect(201)).body).data;
    expect(creada).toMatchObject({ usage: 'ANALYSIS', name: 'Peso y alimentación', version: 'v1' });
    expect(ListaDeVistasResponseSchema.parse((await s.get('/api/v1/me/analysis-views').expect(200)).body).data.map((v) => v.viewId)).toEqual([creada.viewId]);

    const cambiada = (await s.put(`/api/v1/me/analysis-views/${creada.viewId}`).send({ expectedVersion: 'v1', name: 'Peso y alimentación (semanal)', configuration: configuracion({ grain: 'WEEK' }) }).expect(200)).body.data;
    expect(cambiada).toMatchObject({ version: 'v2', configuration: { grain: 'WEEK' } });
    expect((await s.put(`/api/v1/me/analysis-views/${creada.viewId}`).send({ expectedVersion: 'v1', name: 'Vieja', configuration: configuracion() }).expect(409)).body.error.code).toBe('VERSION_CONFLICT');
    // Una configuración de indicadores no entra en una vista de «Analizar».
    const indicadores = { schemaVersion: 1, metrics: [{ metricId: 'antropometria.peso', exerciseKey: null, setIndex: null, unit: null }] };
    expect((await s.put(`/api/v1/me/analysis-views/${creada.viewId}`).send({ expectedVersion: 'v2', name: 'Otra', configuration: indicadores }).expect(422)).body.error.details.issues[0].code).toBe('CONFIGURATION_USAGE_MISMATCH');

    // La vista de otro profesional: el mismo 404 que una inexistente, también al borrar.
    const ajena = conSesion(app, otro.token);
    expect((await ajena.put(`/api/v1/me/analysis-views/${creada.viewId}`).send({ expectedVersion: 'v2', name: 'Robada', configuration: configuracion() }).expect(404)).body.error.code).toBe('RESOURCE_NOT_FOUND');
    expect((await ajena.delete(`/api/v1/me/analysis-views/${creada.viewId}`).set('Idempotency-Key', claveDeIdempotencia()).expect(404)).body.error.code).toBe('RESOURCE_NOT_FOUND');

    const clave = claveDeIdempotencia();
    await s.delete(`/api/v1/me/analysis-views/${creada.viewId}`).set('Idempotency-Key', clave).expect(204);
    await s.delete(`/api/v1/me/analysis-views/${creada.viewId}`).set('Idempotency-Key', clave).expect(204);
    await s.delete(`/api/v1/me/analysis-views/${creada.viewId}`).set('Idempotency-Key', claveDeIdempotencia()).expect(404);
    expect((await s.get('/api/v1/me/analysis-views').expect(200)).body.data).toEqual([]);
    // Cada escritura quedó en la auditoría.
    const auditadas = await prisma.registroDeAuditoria.findMany({ where: { actorId: pro.id, operacion: { in: ['API-VAN-02', 'API-VAN-03', 'API-VAN-04'] }, resultado: 'EXITO' } });
    expect(auditadas.map((a) => a.operacion).sort()).toEqual(['API-VAN-02', 'API-VAN-03', 'API-VAN-04']);
  });

  it('solo configuración: un campo de más es 400, y a lo sumo una configuración de indicadores por profesional', async () => {
    const pro = await prepararProfesional(app, `ana-van-${++contador}`, ['ANTROPOMETRIA']);
    const s = conSesion(app, pro.token);
    // No hay dónde guardar un valor ni un asesorado: el esquema estricto lo rechaza.
    expect((await s.post('/api/v1/me/analysis-views', claveDeIdempotencia()).send({ usage: 'ANALYSIS', name: 'Con datos', configuration: { ...configuracion(), adviseeId: randomUUID() } }).expect(400)).body.error.code).toBe('UNKNOWN_FIELD');
    // Hasta cuatro métricas, las mismas que «Analizar» deja elegir (`MAXIMO_DE_METRICAS`): cuatro entran, cinco no.
    const referencias = (ids: readonly string[]) => ids.map((metricId) => ({ metricId, exerciseKey: null, setIndex: null, unit: null }));
    const cuatroIds = ['nutricion.energia', 'nutricion.proteinas', 'nutricion.grasas', 'antropometria.peso'];
    const conCuatro = VistaDeAnalisisResponseSchema.parse((await s.post('/api/v1/me/analysis-views', claveDeIdempotencia()).send({ usage: 'ANALYSIS', name: 'Cuatro', configuration: configuracion({ metrics: referencias(cuatroIds) }) }).expect(201)).body).data;
    expect(conCuatro.configuration.metrics.map((m) => m.metricId)).toEqual(cuatroIds);
    const cinco = configuracion({ metrics: referencias([...cuatroIds, 'nutricion.carbohidratos']) });
    await s.post('/api/v1/me/analysis-views', claveDeIdempotencia()).send({ usage: 'ANALYSIS', name: 'Cinco', configuration: cinco }).expect(400);
    // La referencia del cambio relativo es explícita y se guarda tal cual: los primeros días del período o un rango de
    // fechas. No depende del zoom, que no se guarda. La forma anterior (`referenceDays`) ya no entra.
    const rango = { kind: 'RANGE', start: '2026-09-01', end: '2026-09-07' } as const;
    const conRango = VistaDeAnalisisResponseSchema.parse((await s.post('/api/v1/me/analysis-views', claveDeIdempotencia()).send({ usage: 'ANALYSIS', name: 'Con referencia', configuration: configuracion({ reference: rango }) }).expect(201)).body).data;
    expect(conRango.configuration).toMatchObject({ reference: rango });
    const { reference: _referencia, ...sinReferencia } = configuracion();
    expect((await s.post('/api/v1/me/analysis-views', claveDeIdempotencia()).send({ usage: 'ANALYSIS', name: 'Vieja', configuration: { ...sinReferencia, referenceDays: 7 } }).expect(400)).body.error.code).toBe('UNKNOWN_FIELD');
    await s.post('/api/v1/me/analysis-views', claveDeIdempotencia()).send({ usage: 'ANALYSIS', name: 'Sin días', configuration: configuracion({ reference: { kind: 'FIRST_DAYS', days: 0 } }) }).expect(400);
    const indicadores = { schemaVersion: 1, metrics: [{ metricId: 'antropometria.peso', exerciseKey: null, setIndex: null, unit: null }] };
    await s.post('/api/v1/me/analysis-views', claveDeIdempotencia()).send({ usage: 'SUMMARY_INDICATORS', name: 'Indicadores', configuration: indicadores }).expect(201);
    expect((await s.post('/api/v1/me/analysis-views', claveDeIdempotencia()).send({ usage: 'SUMMARY_INDICATORS', name: 'Otros', configuration: indicadores }).expect(409)).body.error.code).toBe('RESOURCE_CONFLICT');
  });

  it('el período relativo de los gráficos se guarda relativo: 4 y 12 semanas, 6 meses y desde el vínculo (pulido de WP-GRAFICOS-POR-FASE)', async () => {
    const pro = await prepararProfesional(app, `ana-van-${++contador}`, ['NUTRICION']);
    const s = conSesion(app, pro.token);
    const periodos = [{ kind: 'LAST_DAYS', days: 28 }, { kind: 'LAST_DAYS', days: 84 }, { kind: 'LAST_DAYS', days: 182 }, { kind: 'SINCE_RELATIONSHIP' }] as const;
    for (const [i, period] of periodos.entries()) {
      const creada = VistaDeAnalisisResponseSchema.parse((await s.post('/api/v1/me/analysis-views', claveDeIdempotencia()).send({ usage: 'ANALYSIS', name: `Relativa ${i}`, configuration: configuracion({ period }) }).expect(201)).body).data;
      expect(creada.configuration).toMatchObject({ period });
    }
    const guardadas = ListaDeVistasResponseSchema.parse((await s.get('/api/v1/me/analysis-views').expect(200)).body).data;
    expect(guardadas.flatMap((v) => (v.usage === 'ANALYSIS' ? [v.configuration.period] : [])).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))).toEqual([...periodos].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))));
    // Lo que no es un atajo sigue sin entrar, y «desde el vínculo» no lleva días.
    for (const period of [{ kind: 'LAST_DAYS', days: 45 }, { kind: 'SINCE_RELATIONSHIP', days: 30 }]) {
      await s.post('/api/v1/me/analysis-views', claveDeIdempotencia()).send({ usage: 'ANALYSIS', name: 'Inválida', configuration: { ...configuracion(), period } }).expect(400);
    }
  });

  it('un asesorado no guarda vistas: 403', async () => {
    const ase = await prepararAsesorado(app, `ana-van-ase-${++contador}`, { a3: true });
    await conSesion(app, ase.token).get('/api/v1/me/analysis-views').expect(403);
    await conSesion(app, ase.token).post('/api/v1/me/analysis-views', claveDeIdempotencia()).send({ usage: 'ANALYSIS', name: 'Mía', configuration: configuracion() }).expect(403);
  });
});
