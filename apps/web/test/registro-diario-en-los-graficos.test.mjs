/**
 * DL-209, lo del profesional: pasos, peso declarado y horas de sueño como métricas de «Analizar» y de «Patrones» («Armá
 * tu gráfico»). TEST-DIA-W01 a W05; cada una dice la mutación que la pone en rojo.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { MAXIMO_DE_METRICAS, PROCEDENCIA_DEL_REGISTRO_DIARIO, SIN_HABITOS_COMPARTIDOS, serieDelRegistroDiario, serieDisponible, terminosProhibidosEnUnGrafico } from '@be/domain';

// Los módulos de los gráficos importan sin extensión (como pide el website): el gancho prueba con `.ts`.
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
const ADVISEES = join(WEB, 'src/app/pro/advisees');
const leer = (ruta) => readFileSync(join(ADVISEES, ruta), 'utf8');
const A = await import('../src/app/pro/advisees/graficos/arma-tu-grafico/compositor.ts');

const SIN_PROPIOS = { NUTRICION: false, ENTRENAMIENTO: false, ANTROPOMETRIA: false };
const DEL_REGISTRO = ['registro-diario.pasos', 'registro-diario.peso-declarado', 'registro-diario.sueno'];

test('TEST-DIA-W01 · el grupo «Registro diario» del selector: con los hábitos, sus tres series; sin ellos, una línea y nada más (mutación: ofrecerlas sin leer API-DIA-03)', () => {
  assert.deepEqual(A.AREAS_DEL_SELECTOR.at(-1), 'REGISTRO_DIARIO');
  assert.equal(A.NOMBRE_DEL_AREA.REGISTRO_DIARIO, 'Registro diario');
  const con = A.seriesParaElegir({ alcances: ['NUTRICION'], propios: SIN_PROPIOS, habitosCompartidos: true });
  assert.deepEqual(con.REGISTRO_DIARIO.map((s) => s.id), DEL_REGISTRO);
  assert.ok(con.NUTRICION.length > 0, 'lo de las áreas sigue igual');
  assert.deepEqual(A.seriesParaElegir({ alcances: ['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA'], propios: SIN_PROPIOS }).REGISTRO_DIARIO, []);
  assert.deepEqual(A.seriesParaElegir({ alcances: [], propios: SIN_PROPIOS, habitosCompartidos: false }).REGISTRO_DIARIO, []);
  assert.equal(A.grupoDelRegistroDiario({ habitosCompartidos: true }), 'CON_SERIES');
  assert.equal(A.grupoDelRegistroDiario({ habitosCompartidos: false }), 'SIN_HABITOS');
  assert.equal(A.grupoDelRegistroDiario({}), null);
  // Un enfoque guardado con una serie del registro diario no se pide si hoy no los comparte.
  const pasos = serieDisponible('registro-diario.pasos');
  assert.equal(A.serieConAcceso(pasos, { alcances: ['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA'], propios: SIN_PROPIOS, habitosCompartidos: false }), false);
  assert.equal(A.serieConAcceso(pasos, { alcances: [], propios: SIN_PROPIOS, habitosCompartidos: true }), true);
  // La línea neutra: dice de qué depende, sin acusar ni calificar.
  assert.equal(SIN_HABITOS_COMPARTIDOS, 'El registro diario (pasos, peso declarado y sueño) se ve cuando la persona te comparte sus hábitos.');
  assert.deepEqual(terminosProhibidosEnUnGrafico(SIN_HABITOS_COMPARTIDOS, ['REGISTRO_DIARIO']), []);
});

test('TEST-DIA-W02 · Analizar: el grupo va en el selector, con el mismo tope y la línea neutra sin botón (mutación: el botón «Agregar» sin los hábitos)', () => {
  const selector = leer('seguimiento/selector.tsx');
  assert.equal(MAXIMO_DE_METRICAS, 4, 'el tope (4 desde el 2/12) no cambia: el registro diario entra en el mismo');
  assert.match(selector, /\.\.\.\(registroDiario !== null \? \(\['REGISTRO_DIARIO'\] as const\) : \[\]\)/);
  assert.match(selector, /registroDiario\?\.estado === 'NO_COMPARTIDO' \? <p className="nota">\{SIN_HABITOS_COMPARTIDOS\}<\/p> : null/);
  assert.match(selector, /area !== 'REGISTRO_DIARIO' \|\| registroDiario\?\.estado === 'COMPARTIDO' \? \(\s*<button type="button" className="boton boton--secundario" onClick=\{agregar\}>/);
  assert.match(selector, /if \(elegidas\.length >= MAXIMO_DE_METRICAS\) return setPendiente\(c\);/);
  // Patrones: el compositor hace lo mismo, con su tope de series.
  const compositor = leer('graficos/arma-tu-grafico/compositor-en-pantalla.tsx');
  assert.match(compositor, /delRegistroDiario === 'SIN_HABITOS' \? <p className="nota">\{SIN_HABITOS_COMPARTIDOS\}<\/p> : null/);
  assert.match(compositor, /metricId\.startsWith\('registro-diario\.'\) \? 'DAY'/);
});

test('TEST-DIA-W03 · las lecturas: API-DIA-03 en lo disponible y en cada serie; un 404 es «no compartido» y no avisa al encabezado (mutación: avisar «sin acceso» del área)', () => {
  const lecturas = leer('graficos/lecturas.ts');
  assert.match(lecturas, /leerEnTramos\(p\.periodo, DIAS_POR_LECTURA_DEL_REGISTRO_DIARIO, \(d, h\) => api\.registroDiarioDeLaPersona\(p\.token, p\.asesoradoId, \{ periodStart: d, periodEnd: h \}\)\)/);
  assert.match(lecturas, /export const DIAS_POR_LECTURA_DEL_REGISTRO_DIARIO = 366;/);
  assert.match(lecturas, /if \(serie\.fuente\.tipo === 'REGISTRO_DIARIO'\) return leerSerieDelRegistroDiario\(p, serie\);/);
  assert.match(lecturas, /rd\.tipo === 'sin-acceso' \? \{ estado: 'NO_COMPARTIDO' \}/);
  // El 404 del registro diario no es un área sin acceso: `sinAcceso` sigue con las tres lecturas de API-PRJ-01.
  assert.match(lecturas, /\[n, 'NUTRITION'\],\s*\[t, 'TRAINING'\],\s*\[a, 'ANTHROPOMETRY'\],\s*\] as const\)/);
  const series = leer('seguimiento/series.ts');
  assert.match(series, /REGISTRO_DIARIO: null/);
  assert.match(series, /if \(estado\.tipo === 'sin-acceso' && dominio !== null\) avisarSinAcceso\(dominio\);/);
});

test('TEST-DIA-W04 · el dibujo: un día sin dato no se pinta ni gris ni en cero, y la lectura dice «declarado por la persona» (mutación: «reportado»)', () => {
  const sueno = serieDisponible('registro-diario.sueno');
  const s = serieDelRegistroDiario(sueno, [{ date: '2026-11-30', steps: null, weightKg: null, sleepHours: 7.25 }], { desde: '2026-11-29', hasta: '2026-12-01' });
  assert.equal(s.points.length, 1);
  assert.equal(A.lecturaDelPunto(s.points[0], sueno.definicion, 'h'), '7,25 h · declarado por la persona');
  const peso = serieDisponible('antropometria.peso', 'kg');
  assert.match(A.lecturaDelPunto({ ...s.points[0], value: 72 }, peso.definicion, 'kg'), /reportado por la persona/, 'lo reportado en una toma sigue igual');
  const analizar = leer('seguimiento/analizar.tsx');
  assert.match(analizar, /sinRegistros: s\.estado\.serie\.grain === 'DAY' && s\.definicion\.area === 'NUTRICION' \? diasSinRegistros/);
  assert.match(analizar, /const sinPlanPropio = \(s: Lista\): boolean => s\.definicion\.area === 'ANTROPOMETRIA' \|\| s\.definicion\.area === 'REGISTRO_DIARIO';/);
  assert.match(analizar, /area === 'REGISTRO_DIARIO'\s*\? \{ icono: 'info', titulo: null, texto: `\$\{nombre\}: \$\{SIN_HABITOS_COMPARTIDOS/);
  assert.equal(PROCEDENCIA_DEL_REGISTRO_DIARIO, 'Declarado por la persona');
});

test('TEST-DIA-W06 · lo anterior a compartir no es un faltante: la serie empieza en `visibleFrom` y la pantalla dice «desde el …» (mutación: dibujar el período entero como sin dato)', () => {
  // Sin la fecha de compartir, la serie del período entero dice «sin dato» desde el primer día: eso es lo que no va.
  const pasos = serieDisponible('registro-diario.pasos');
  const dias = [{ date: '2026-11-28', steps: 8000, weightKg: null, sleepHours: null }];
  assert.deepEqual(serieDelRegistroDiario(pasos, dias, { desde: '2026-11-20', hasta: '2026-11-30' }).gaps[0], { from: '2026-11-20', to: '2026-11-27', days: 8, state: 'NO_DATA' });
  assert.deepEqual(serieDelRegistroDiario(pasos, dias, { desde: '2026-11-27', hasta: '2026-11-30' }).gaps[0], { from: '2026-11-27', to: '2026-11-27', days: 1, state: 'NO_DATA' });
  const lecturas = leer('graficos/lecturas.ts');
  assert.match(lecturas, /const visibleDesde = desdeQueSeVeElRegistro\(r\.visibleDesde, inicioDelEje\(p\.periodo\)\);/);
  assert.match(lecturas, /serieDelRegistroDiario\(serie, r\.dias, \{ desde: visibleDesde \?\? inicioDelEje\(p\.periodo\),/);
  assert.match(lecturas, /if \(visibleDesde !== null && visibleDesde > p\.periodo\.hasta\) return \{ tipo: 'sin-datos', \.\.\.conDesde \};/);
  assert.match(lecturas, /desde: desdeQueSeVeElRegistro\(rd\.visibleDesde, base\.periodStart\)/);
  // Lo dicen el selector, Analizar (la cobertura y el bloque sin puntos) y el indicador de la ficha.
  assert.match(leer('seguimiento/selector.tsx'), /registroDiario\.desde \? <p className="nota">\{desdeQueLosComparte\(diaCivil\(registroDiario\.desde\)\)\}<\/p> : null/);
  const analizar = leer('seguimiento/analizar.tsx');
  assert.match(analizar, /resumirPeriodo\(s\.estado\.observaciones, s\.definicion, s\.estado\.visibleDesde \?\? desde, hasta, hoy\)/);
  assert.match(analizar, /s\.estado\.visibleDesde \? \[`se ve desde el \$\{diaCivil\(s\.estado\.visibleDesde\)\}`\] : \[\]/);
  assert.match(analizar, /function textoSinPuntos\(/);
  const ficha = leer('seguimiento/resumen-indicadores.tsx');
  assert.match(ficha, /desdeElVinculo=\{definicion\.area === 'REGISTRO_DIARIO' \? visibleDesde :/);
  assert.match(ficha, /const desde = visibleDesde \?\? inicioDelPeriodo;/);
  // El texto no califica ni acusa: dice desde cuándo.
  const texto = 'Se ve desde el 27 de noviembre: desde ahí te comparte sus hábitos.';
  assert.match(lecturas, /`Se ve desde el \$\{dia\}: desde ahí te comparte sus hábitos\.`/);
  assert.deepEqual(terminosProhibidosEnUnGrafico(texto, ['REGISTRO_DIARIO']), []);
});

test('TEST-DIA-W05 · una vista y la dirección guardan los identificadores del registro diario (mutación: la expresión vieja)', async () => {
  const { decodificarReferencia, codificarReferencia } = await import('../src/app/pro/advisees/seguimiento/estado.ts');
  for (const id of DEL_REGISTRO) {
    const ref = { metricId: id, exerciseKey: null, setIndex: null, unit: null };
    assert.deepEqual(decodificarReferencia(codificarReferencia(ref)), ref, id);
  }
  assert.equal(decodificarReferencia('registro-diario.Pasos'), null);
  // Los textos de las tres series y los de la lectura pasan la guardia del área.
  for (const id of DEL_REGISTRO) {
    const d = serieDisponible(id).definicion;
    for (const t of [d.nombre, d.explicacion, d.comoSeCalcula, d.ausencias, ...d.limites, A.NOMBRE_DEL_AREA.REGISTRO_DIARIO]) assert.deepEqual(terminosProhibidosEnUnGrafico(t, ['REGISTRO_DIARIO']), [], `${id}: «${t}»`);
  }
});
