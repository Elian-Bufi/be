/**
 * La propuesta de datos diarios del 2026-12-02 (aprobada en su dirección), en la web del profesional:
 *  2. El peso de la balanza frente al de la toma: dos carriles con la misma escala, nunca unidos (`peso-de-dos-fuentes.ts`).
 *  3. El registro diario en el Resumen de la ficha: pasos, sueño y peso sobre el mismo tiempo, con API-DIA-03, y sus dos
 *     estados vacíos (`tiras-del-registro.ts`, `registro-diario-en-la-ficha.tsx`).
 * (La 1, «Todas las medidas» de la Evolución, está en `evolucion-todas-las-medidas.test.mjs`.) Cada prueba dice la
 * mutación que la tiene que hacer fallar.
 *
 * Uso: node --test test/registro-diario-en-la-ficha.test.mjs (después de construir @be/domain).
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

const P = await import('../src/app/pro/advisees/graficos/registro-diario/peso-de-dos-fuentes.ts');
const R = await import('../src/app/pro/advisees/graficos/registro-diario/tiras-del-registro.ts');

// ─── 2. La balanza frente a la toma ─────────────────────────────────────────────────────────────────────────────

const DIAS = [
  { date: '2026-11-01', steps: 8000, weightKg: 65.2, sleepHours: 7.25 },
  { date: '2026-11-02', steps: 0, weightKg: null, sleepHours: 6.5 },
  { date: '2026-11-04', steps: 9100, weightKg: 65.4, sleepHours: null },
  { date: '2026-11-28', steps: 7000, weightKg: 64.9, sleepHours: 8 },
  { date: '2026-11-29', steps: 1200, weightKg: null, sleepHours: 7 },
  { date: '2026-12-15', steps: 1, weightKg: 90, sleepHours: 1 },
];
const TOMAS = [
  { fecha: '2026-11-01', valor: 64.6 },
  { fecha: '2026-11-28', valor: 64.2 },
];

test('TEST-DIA-W10 · dos carriles con una sola escala para los dos, y los días con las dos fuentes, sin restarlas (mutación: una escala por carril)', () => {
  const p = P.pesoDeDosFuentes(DIAS, TOMAS, { desde: '2026-11-01', hasta: '2026-11-29' });
  assert.deepEqual(p.balanza.map((x) => x.valor), [65.2, 65.4, 64.9], 'lo de fuera del período no entra');
  assert.deepEqual(p.toma.map((x) => x.valor), [64.6, 64.2]);
  assert.ok(p.escala.abajo <= 64.2 && p.escala.arriba >= 65.4, `una escala que contiene a las dos fuentes (${p.escala.abajo} a ${p.escala.arriba})`);
  assert.deepEqual(p.mismosDias.map((d) => d.fecha), ['2026-11-28', '2026-11-01'], 'del más nuevo al más viejo');
  const mismos = P.losMismosDias(p, (f) => f.slice(8));
  assert.equal(mismos[0], 'El 28: 64,9 kg en su balanza y 64,2 kg en la toma.');
  const lectura = P.lecturaDelPeso(p, (f) => f.slice(8));
  assert.match(lectura, /^Peso de la toma, rombo lleno: 2 días, de 64,2 kg a 64,6 kg\. Peso de su balanza, círculo hueco: 3 días, de 64,9 kg a 65,4 kg\. Los dos carriles usan la misma escala\./);
  assert.doesNotMatch(lectura, /diferencia|promedio|más que|menos que/i);
  assert.equal(P.pesoDeDosFuentes([], [], { desde: '2026-11-01', hasta: '2026-11-29' }), null);
});

test('TEST-DIA-W11 · el dibujo: rombo lleno para la toma, círculo hueco para la balanza, una línea punteada por toma y ningún punto unido (mutación: unir los puntos de la balanza)', () => {
  const dibujo = sinComentarios(leer('src/app/pro/advisees/graficos/registro-diario/peso-de-dos-fuentes-en-pantalla.tsx'));
  assert.match(dibujo, /<path d=\{`M \$\{cx\} \$\{cy - lado\}[^`]*`\} fill="var\(--metrica-1\)"/, 'el rombo de la toma, lleno');
  assert.match(dibujo, /data-marca="balanza"[^>]*fill="var\(--superficie\)" stroke="var\(--metrica-3\)"/, 'el círculo de la balanza, hueco');
  assert.match(dibujo, /strokeDasharray="2 3"/, 'cada toma cruza los dos carriles con una línea punteada');
  assert.doesNotMatch(dibujo, /<polyline|<path d=\{`M \$\{[^}]+\} L \$\{[^}]+\}`\}/, 'ningún trazo une puntos');
  assert.match(dibujo, /aria-describedby=\{`\$\{id\}-resumen`\}/);
  assert.match(dibujo, /<summary>Ver los valores en una tabla<\/summary>/);
  assert.match(dibujo, /No se unen, no se promedian y no se corrigen entre sí\./);
});

// ─── 3. El registro diario en la ficha ──────────────────────────────────────────────────────────────────────────

test('TEST-DIA-W12 · la tira: cada día del período, un faltante es un hueco (no un cero), el cero cargado se cuenta y el promedio es de los días con dato, sin los pasos de hoy (mutación: contar el hueco como cero)', () => {
  const periodo = { desde: '2026-11-01', hasta: '2026-11-29', hoy: '2026-11-29' };
  const pasos = R.tiraDelRegistro('pasos', DIAS, periodo);
  assert.equal(pasos.dias.length, 29);
  assert.equal(pasos.dias.find((d) => d.fecha === '2026-11-03').valor, null, 'un día sin carga es un hueco');
  assert.equal(pasos.dias.find((d) => d.fecha === '2026-11-02').valor, 0, 'un cero cargado es un cero');
  assert.equal(pasos.conDato, 5);
  assert.equal(pasos.sinHoyEnElPromedio, true);
  assert.equal(pasos.promedio, (8000 + 0 + 9100 + 7000) / 4, 'los pasos de hoy no entran');
  const sueno = R.tiraDelRegistro('sueno', DIAS, periodo);
  assert.equal(sueno.conDato, 4);
  assert.equal(sueno.promedio, (7.25 + 6.5 + 8 + 7) / 4, 'el sueño de hoy sí entra: ya es de la noche entera');
  assert.equal(R.horasYMinutos(7.1875), '7 h 11');
  assert.equal(R.horasYMinutos(8), '8 h');
  assert.equal(R.valorDeLaTira('pasos', 6025), D.numero(6025));
  assert.equal(R.textoDeLosDiasConDato(sueno), '4 noches con dato');
  assert.equal(
    R.lecturaDeLaTira(pasos),
    `Pasos: 5 días con dato de 29. Promedio de esos días, sin hoy, que puede estar a medio cargar: ${D.numero(6025)}. Los otros 24 quedan en blanco: no son cero.`,
  );
  assert.equal(R.lecturaDeLaTira(R.tiraDelRegistro('pasos', [], periodo)), 'Pasos: ningún día con dato en el período.');
  for (const t of [pasos, sueno]) assert.doesNotMatch(R.lecturaDeLaTira(t), /meta|objetivo|bien|mal|racha|cumpl/i);
});

test('TEST-DIA-W13 · la banda en la ficha: debajo de las áreas, con las etapas del plan, las tomas marcadas y los dos estados vacíos sin pedirle nada a la persona (mutación: «Pedile que comparta»)', () => {
  const resumen = leer('src/app/pro/advisees/seguimiento/resumen.tsx');
  assert.match(resumen, /const registroDiario = <RegistroDiarioEnLaFicha disponibles=\{disponibles\} \/>;/);
  assert.equal((resumen.match(/\{registroDiario\}/g) ?? []).length, 3, 'con una, dos o tres áreas');
  const banda = sinComentarios(leer('src/app/pro/advisees/graficos/registro-diario/registro-diario-en-la-ficha.tsx'));
  assert.match(banda, /leerElRegistroDiario\(p\)/, 'lee API-DIA-03');
  assert.match(banda, /metricId: 'antropometria\.peso'/, 'el peso de las tomas, para marcarlas');
  assert.match(banda, /bandasDeVersion\(disponibles\.vigencias\.nutricion, 'NUTRICION'\)/, 'las etapas del plan arriba');
  assert.match(banda, /registro\.estado === 'NO_COMPARTIDO'/);
  assert.match(banda, /no comparte sus hábitos con vos\. Lo que carga cada día queda en su app\./);
  assert.match(banda, /No hace falta pedírselo desde BE\./);
  assert.match(banda, /comparte sus hábitos con vos\{desde \? ` desde el \$\{desde\}` : ''\}, pero no cargó ningún día en este período\./);
  assert.match(banda, /Los días sin dato quedan en blanco: no son cero\./);
  assert.match(banda, /if \(d\.valor === 0\) return <rect[^>]*data-cero=""/, 'un cero cargado es una raya');
  assert.match(banda, /role="img" aria-label=\{lecturaDeLaTira\(tira\)\}/, 'cada tira se lee en texto');
  assert.doesNotMatch(banda, /pedile|pedirle que|meta|racha|cumplimiento|causa|porque (subió|bajó)/i);
  const lecturas = leer('src/app/pro/advisees/graficos/lecturas.ts');
  assert.match(lecturas, /readonly visibleDesde: string \| null;/);
});

test('TEST-DIA-W15 · DL-225 · «Notas del día»: una por día con su fecha, del más nuevo al más viejo, solo del período y tal cual (mutación: listar una nota vacía o fuera del período)', () => {
  const dias = [
    { date: '2026-11-02', steps: 1, weightKg: null, sleepHours: null, note: 'Arranqué a caminar.' },
    { date: '2026-11-10', steps: null, weightKg: null, sleepHours: null, note: 'Viajo el finde:\ncomo afuera.' },
    { date: '2026-11-11', steps: 5, weightKg: null, sleepHours: null, note: null },
    { date: '2026-11-12', steps: 5, weightKg: null, sleepHours: null },
    { date: '2026-11-13', steps: 5, weightKg: null, sleepHours: null, note: '   ' },
    { date: '2026-12-15', steps: 5, weightKg: null, sleepHours: null, note: 'Fuera del período.' },
  ];
  assert.deepEqual(R.notasDelPeriodo(dias, { desde: '2026-11-01', hasta: '2026-11-29' }), [
    { fecha: '2026-11-10', texto: 'Viajo el finde:\ncomo afuera.' },
    { fecha: '2026-11-02', texto: 'Arranqué a caminar.' },
  ]);
  assert.deepEqual(R.notasDelPeriodo([], { desde: '2026-11-01', hasta: '2026-11-29' }), []);
  const banda = sinComentarios(leer('src/app/pro/advisees/graficos/registro-diario/registro-diario-en-la-ficha.tsx'));
  assert.match(banda, /notasDelPeriodo\(dias, \{ desde: escala\.desde, hasta: escala\.hasta \}\)/, 'las del período de la ficha');
  assert.match(banda, /<time dateTime=\{n\.fecha\}/, 'cada nota con su fecha');
  assert.match(banda, /<p className="registro-en-la-ficha__texto-de-la-nota">\{n\.texto\}<\/p>/, 'el texto tal cual, sin HTML');
  assert.doesNotMatch(banda, /dangerouslySetInnerHTML/);
  assert.equal((banda.match(/<NotasDelDia notas=\{notas\} id=\{id\} \/>/g) ?? []).length, 2, 'con las tiras y en un período con solo notas');
  const hoja = readFileSync(join(GRAFICOS, 'estilos/evolucion-y-registro-diario.css'), 'utf8');
  assert.match(hoja, /\.registro-en-la-ficha__texto-de-la-nota \{[^}]*white-space: pre-line;/, 'respeta sus renglones');
  assert.equal(D.COPY_REGISTRO_DIARIO.notasDelDia, 'Notas del día');
});

test('TEST-DIA-W14 · los dos temas: la hoja nueva usa solo tokens y está en el layout (mutación: un color escrito)', () => {
  const hoja = readFileSync(join(GRAFICOS, 'estilos/evolucion-y-registro-diario.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(hoja, /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
  assert.match(leer('src/app/layout.tsx'), /import '\.\/pro\/advisees\/graficos\/estilos\/evolucion-y-registro-diario\.css';/);
  for (const ruta of ['registro-diario/peso-de-dos-fuentes-en-pantalla.tsx', 'registro-diario/registro-diario-en-la-ficha.tsx']) {
    assert.doesNotMatch(sinComentarios(readFileSync(join(GRAFICOS, ruta), 'utf8')), /#[0-9a-fA-F]{3,8}\b|rgba?\(/, ruta);
  }
});
