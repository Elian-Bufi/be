/**
 * Simulacro del 4/12 · los dos gráficos que faltaban en el camino de la demo:
 *  1. «Las últimas 4 semanas» en el Resumen de Entrenamiento: las sesiones registradas por semana, de la misma lectura
 *     que «Estado del seguimiento» (sin consultas nuevas: el límite por cuenta de la API protegida);
 *  2. «Ver el gráfico del período» en cada revisión registrada, de Nutrición y de Entrenamiento, montado a pedido.
 *
 * Mutaciones verificadas: contar una semana vacía como 0, empezar la primera semana de una revisión antes de su período,
 * pedir el contexto del Resumen sin período y montar el gráfico del período cerrado ponen en rojo su prueba.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const { sesionesPorSemana, textoDeSesiones, DIAS_DEL_RESUMEN, esIncompleta, textoDeDias } = await import('../src/app/pro/advisees/training/semanas-del-resumen.ts');

const RAIZ = fileURLToPath(new URL('../src/app/pro/advisees/', import.meta.url));
const leer = (r) => readFileSync(join(RAIZ, r), 'utf8');

const sesion = (date) => ({ date });

test('Las últimas 4 semanas: tramos de 7 días que terminan hoy, y una semana sin registros no es un cero', () => {
  const hoy = '2026-12-04';
  const semanas = sesionesPorSemana([sesion('2026-11-07'), sesion('2026-11-08'), sesion('2026-11-20'), sesion('2026-11-28'), sesion('2026-12-04'), sesion('2026-12-03')], hoy);
  assert.deepEqual(
    semanas.map((s) => [s.desde, s.hasta, s.sesiones]),
    [
      ['2026-11-07', '2026-11-13', 2],
      ['2026-11-14', '2026-11-20', 1],
      ['2026-11-21', '2026-11-27', null],
      ['2026-11-28', '2026-12-04', 3],
    ],
  );
  assert.equal(DIAS_DEL_RESUMEN, 28);
  // Lo de antes del período no entra.
  assert.equal(sesionesPorSemana([sesion('2026-11-06')], hoy)[0].sesiones, null);
  assert.equal(textoDeSesiones(null), 'sin registros');
  assert.equal(textoDeSesiones(1), '1 sesión');
  assert.equal(textoDeSesiones(3), '3 sesiones');
});

test('El período de una revisión: las semanas que lo cubren, y la primera empieza en el período', () => {
  const semanas = sesionesPorSemana([sesion('2026-11-20'), sesion('2026-11-24'), sesion('2026-11-30')], '2026-11-30', 4, '2026-11-20');
  assert.deepEqual(
    semanas.map((s) => [s.desde, s.hasta, s.sesiones]),
    [
      ['2026-11-20', '2026-11-23', 1],
      ['2026-11-24', '2026-11-30', 2],
    ],
  );
  // Un período de un día es una semana de un día.
  assert.deepEqual(sesionesPorSemana([], '2026-11-30', 4, '2026-11-30').map((s) => [s.desde, s.hasta, s.sesiones]), [['2026-11-30', '2026-11-30', null]]);
});

test('La semana incompleta del período (26/10 al 23/11: 29 días) se dice: sus días, en el rótulo, la lectura y el punto', () => {
  const semanas = sesionesPorSemana([sesion('2026-10-26'), sesion('2026-11-02')], '2026-11-23', 4, '2026-10-26');
  assert.deepEqual(semanas.map((s) => [s.desde, s.hasta, s.sesiones, s.dias]), [
    ['2026-10-26', '2026-10-26', 1, 1],
    ['2026-10-27', '2026-11-02', 1, 7],
    ['2026-11-03', '2026-11-09', null, 7],
    ['2026-11-10', '2026-11-16', null, 7],
    ['2026-11-17', '2026-11-23', null, 7],
  ]);
  assert.deepEqual(semanas.map(esIncompleta), [true, false, false, false, false]);
  assert.equal(textoDeDias(1), '1 día');
  assert.equal(textoDeDias(3), '3 días');
  // Las del Resumen siempre son enteras.
  assert.ok(sesionesPorSemana([], '2026-12-04').every((s) => s.dias === 7));
  const semanasDelGrafico = leer('training/las-ultimas-semanas.tsx');
  // El punto de la incompleta, distinto (tenue y punteado); el rótulo, con un segundo renglón «1 día»; la lectura, con sus días.
  assert.match(semanasDelGrafico, /valores: semanas\.map\(\(s\) => s\.sesiones\), corrimiento: previstas \? 0\.16 : 0, incompletas \}/);
  assert.match(semanasDelGrafico, /return s && esIncompleta\(s\) \? textoDeDias\(s\.dias\) : null;/);
  assert.match(semanasDelGrafico, /return s \? nombreDeLaSemana\(s, hoy\) : `Semana \$\{n\}`;/);
  const grafico = leer('training/grafico-de-semanas.tsx');
  assert.match(grafico, /grafico-de-semanas__punto--\$\{s\.incompletas\?\.\[k\] \? 'incompleta' : s\.forma\}/);
  assert.match(grafico, /\{conIncompletas \? \(\s*<li data-leyenda-incompleta>/);
});

test('El Resumen de Entrenamiento dibuja las 4 semanas con la lectura que ya hace', () => {
  const resumen = leer('training/resumen.tsx');
  const semanas = leer('training/las-ultimas-semanas.tsx');
  assert.match(resumen, /api\.contextoDeRevisionDeEntrenamiento\(token, asesoradoId, \{ periodStart: restarDias\(hoyEn\(\), DIAS_DEL_RESUMEN - 1\) \}\)/);
  // Dirección (1/12): las semanas van con las previstas, dentro de lo que mira quien entrena, con las mismas ejecuciones.
  assert.match(resumen, /<LoQueMiraElEntrenador contexto=\{lecturas\.contexto\.datos\}/);
  assert.match(resumen, /<LasUltimasSemanas ejecuciones=\{ejecuciones\} hoy=\{hoy\} previstas=\{previstas\}/);
  // La pieza de las semanas no lee nada: las previstas se las pasa el Resumen.
  assert.doesNotMatch(semanas, /api\./);
  // Una cuenta: eje en enteros (sin «0,5 sesiones») y sin la unidad pisando el eje.
  assert.match(semanas, /unidad="sesiones"\s+cuenta\s/);
  const grafico = leer('training/grafico-de-semanas.tsx');
  assert.match(grafico, /const paso = enteros \? Math\.max\(1, Math\.ceil\(redondo\)\) : redondo;/);
  assert.match(grafico, /\{cuenta \? null : \(/);
});

test('El fundamento del objetivo no vuelve a anotar el receptor de citas con cada letra (error #185)', () => {
  for (const [nombre, fuente] of [
    ['Nutrición', leer('nutrition/formularios.tsx')],
    ['Entrenamiento', leer('training/resumen.tsx')],
  ]) {
    const desde = fuente.indexOf("destino: 'objetivo'");
    const bloque = fuente.slice(desde, fuente.indexOf('useReceptorDeCitas(receptorDelObjetivo)', desde));
    assert.match(bloque, /fundamentoConCitas\(fundamentoActual\.current,/, `${nombre}: lee el fundamento al citar`);
    assert.match(bloque, /\n\s*\[\],\n\s*\);\s*$/, `${nombre}: el receptor no depende del texto`);
  }
});

test('Cada revisión registrada ofrece el gráfico de su período, montado recién al pedirlo', () => {
  const periodo = leer('grafico-del-periodo.tsx');
  assert.match(periodo, /\{abierto \? children\(\) : null\}/);
  assert.match(periodo, /useState\(false\)/);
  const nut = leer('nutrition/revisiones.tsx');
  assert.match(nut, /<GraficoDelPeriodo>/);
  assert.match(nut, /<IndicadoYRegistradoPorDia\s+lectura=\{lecturaDelGrafico\}\s+periodo=\{periodoDelGrafico\}/);
  assert.match(nut, /desde: revision\.period\.start, hasta: revision\.period\.end/);
  const ent = leer('training/revisiones.tsx');
  assert.match(ent, /<GraficoDelPeriodo>\{\(\) => <ElPeriodoRevisado desde=\{revision\.period\.start\} hasta=\{revision\.period\.end\} \/>\}<\/GraficoDelPeriodo>/);
});
