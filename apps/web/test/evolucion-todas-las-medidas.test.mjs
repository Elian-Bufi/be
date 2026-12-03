/**
 * La propuesta de Antropometría del 2026-12-02 (aprobada en su dirección), en la web del profesional: «Evolución» con
 * «Todas las medidas», una tabla con cada medida en cada toma del período, contra la anterior y contra la primera, y el
 * gráfico de la fila elegida (`todas-las-medidas.ts`). Sin «se mantiene»: eso necesita el error de medición, que es una
 * decisión abierta de Dirección. Cada prueba dice la mutación que la tiene que hacer fallar.
 *
 * Uso: node --test test/evolucion-todas-las-medidas.test.mjs (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import * as D from '@be/domain';

const gancho = `export async function resolve(especificador, contexto, siguiente) {
  try {
    return await siguiente(especificador, contexto);
  } catch (error) {
    if (/^\\.\\.?\\//.test(especificador) && !/\\.[cm]?[jt]sx?$/.test(especificador)) return siguiente(especificador + '.ts', contexto);
    throw error;
  }
}`;
register('data:text/javascript,' + encodeURIComponent(gancho), import.meta.url);

const WEB = join(dirname(fileURLToPath(import.meta.url)), '..');
const GRAFICOS = join(WEB, 'src/app/pro/advisees/graficos');
const leer = (ruta) => readFileSync(join(WEB, ruta), 'utf8');
const sinComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');

const T = await import('../src/app/pro/advisees/graficos/antropometria/todas-las-medidas.ts');
const { diferenciaEnPuntos } = await import('../src/app/pro/advisees/anthropometry/diferencia-en-puntos.ts');

// ─── Datos de prueba, validados contra el esquema estricto de API-ANT-06 ────────────────────────────────────────

const ZONA = 'America/Argentina/Buenos_Aires';
const grupo = (comparabilityGroup, unit, extra = {}) => ({ comparabilityGroup, protocolVersionId: 'isak', protocolName: 'ISAK restringido', methodVersionId: null, unit, ...extra });
const G_PESO = grupo('cmp-1', 'kg');
const G_CINTURA = grupo('cmp-2', 'cm');
const G_CINTURA_OTRO = grupo('cmp-9', 'cm', { protocolVersionId: 'otro', protocolName: 'Otro protocolo' });
const G_GRASA = grupo('cmp-4', '%', { methodVersionId: 'dw' });
const G_EDAD = grupo('cmp-5', 'años');
let n = 0;
const punto = (evaluacion, dia, value, g, dataClass = 'MEASURED') => ({
  occurredAt: `${dia}T13:00:00.000Z`,
  recordedAt: `${dia}T13:05:00.000Z`,
  value,
  unit: g.unit,
  sourceEvaluationId: evaluacion,
  sourceId: `o-${++n}`,
  dataClass,
  comparabilityGroup: g.comparabilityGroup,
  correctionState: 'EFFECTIVE',
  incomparableWithPrevious: [],
});
const serie = (metricCode, series, groups) => ({ metricCode, series, gaps: [], comparability: { groups } });
const FECHAS = ['2026-09-06', '2026-10-04', '2026-11-01', '2026-11-28'];
const tomas = (valores, g, dataClass) => valores.flatMap((v, i) => (v === null ? [] : [punto(`ev-${i + 1}`, FECHAS[i], v, g, dataClass)]));
const DATOS = D.EvolucionResponseSchema.parse({
  data: {
    adviseeId: 'a',
    period: { start: '2026-09-01', end: '2026-11-29', timeZone: ZONA },
    metrics: [
      serie('peso', tomas([65.9, 65, 64.6, 64.2], G_PESO), [G_PESO]),
      // La cintura no se midió el 4 oct y el 1 nov se midió con otro protocolo.
      serie('perimetro-cintura', [...tomas([80.4, null, null, 78.4], G_CINTURA), punto('ev-3', FECHAS[2], 79, G_CINTURA_OTRO)], [G_CINTURA, G_CINTURA_OTRO]),
      serie('grasa-durnin-womersley', tomas([28.3, null, 26.9, 26.5], G_GRASA, 'DERIVED'), [G_GRASA]),
      serie('edad', tomas([34, 34, 34, 34], G_EDAD), [G_EDAD]),
    ],
    partialView: false,
    honesty: { interpolated: false, imputed: false, carriedForward: false },
  },
}).data;

// ─── 1. «Todas las medidas» ─────────────────────────────────────────────────────────────────────────────────────

test('TEST-EVO-W01 · una fila por medida y una celda por toma: el hueco queda vacío y otro protocolo se ve marcado (mutación: completar el hueco con el anterior)', () => {
  const t = T.todasLasMedidas(DATOS);
  assert.deepEqual(t.tomas.map((x) => x.fecha), FECHAS);
  assert.deepEqual(t.medidas.map((f) => f.metrica), ['peso', 'perimetro-cintura'], 'la edad no es una medida para restar');
  assert.deepEqual(t.resultados.map((f) => f.metrica), ['grasa-durnin-womersley']);
  const cintura = t.medidas[1];
  assert.deepEqual(cintura.celdas, [{ tipo: 'valor', valor: 80.4 }, { tipo: 'sin' }, { tipo: 'otro-grupo', valor: 79, unidad: 'cm' }, { tipo: 'valor', valor: 78.4 }]);
  assert.equal(cintura.conOtroGrupo, true);
  assert.equal(t.resultados[0].celdas[1].tipo, 'sin');
});

test('TEST-EVO-W02 · contra la anterior y contra la primera: restas del mismo grupo, con su signo; un % en puntos (mutación: restar contra el valor de otro protocolo)', () => {
  const t = T.todasLasMedidas(DATOS);
  const [peso, cintura] = t.medidas;
  assert.equal(diferenciaEnPuntos(peso.contraLaAnterior), '−0,4 kg');
  assert.equal(diferenciaEnPuntos(peso.contraLaPrimera), '−1,7 kg');
  assert.equal(peso.contraLaAnterior.desde, '2026-11-01');
  // La anterior comparable de la cintura es la del 6 sept: la del 1 nov es de otro protocolo.
  assert.equal(diferenciaEnPuntos(cintura.contraLaAnterior), '−2 cm');
  assert.equal(cintura.contraLaAnterior.desde, '2026-09-06');
  assert.equal(diferenciaEnPuntos(t.resultados[0].contraLaPrimera), '−1,8 puntos');
});

test('TEST-EVO-W03 · la lectura del botón de cada fila: los valores con su fecha, los huecos, lo que no se resta y las dos restas (mutación: omitir el hueco)', () => {
  const t = T.todasLasMedidas(DATOS);
  const formato = { numero: (v) => D.numero(v), fecha: (f) => f.slice(5), diferencia: diferenciaEnPuntos };
  const lectura = T.lecturaDeLaFila(t.medidas[1], t.tomas, formato);
  assert.match(lectura, /en cm: 80,4 el 09-06, 78,4 el 11-28\./);
  assert.match(lectura, /Sin medir el 10-04\./);
  assert.match(lectura, /Con otro protocolo o método el 11-01: no se resta\./);
  assert.match(lectura, /Contra la anterior, −2 cm; contra la primera, −2 cm\./);
});

test('TEST-EVO-W04 · la pantalla: «Todas las medidas» es la vista principal, cada fila es un botón con aria-expanded y el foco va al resumen; sin «se mantiene» ni colores de juicio (mutación: «≈ se mantiene» con un umbral)', () => {
  const evolucion = leer('src/app/pro/advisees/anthropometry/evolucion.tsx');
  assert.match(evolucion, /\{ clave: 'tabla', texto: 'Todas las medidas'/);
  assert.match(evolucion, /: 'tabla'\);/, 'sin `como=`, la tabla');
  assert.match(evolucion, /import\('\.\.\/graficos\/antropometria\/todas-las-medidas-en-pantalla'\)/);
  assert.match(evolucion, /metrica === 'peso' \? <PesoEnLaEvolucion /);
  const pantalla = leer('src/app/pro/advisees/graficos/antropometria/todas-las-medidas-en-pantalla.tsx');
  assert.match(pantalla, /aria-expanded=\{abiertaEsta\}/);
  assert.match(pantalla, /aria-controls=\{idDelGrafico\}/);
  assert.match(pantalla, /resumen\.current\?\.focus\(\)/);
  assert.match(pantalla, /<caption className="visualmente-oculto">/);
  for (const fuente of [pantalla, sinComentarios(leer('src/app/pro/advisees/graficos/antropometria/todas-las-medidas.ts'))]) {
    assert.doesNotMatch(sinComentarios(fuente), /se mantiene|≈|▲|▼|--exito|--error|verde|rojo/i);
  }
});
