/**
 * Antropometría, en la versión nueva: las cuentas que salen de cada toma (`ficha/antropometria/cuentas.ts`). Con qué ecuaciones se
 * mira, de qué está hecho el peso, qué cambió entre dos tomas, la forma y todo lo que da lo que se midió.
 */
import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

const gancho = `export async function resolve(especificador, contexto, siguiente) {
  if (especificador === '@be/domain') return siguiente(new URL('../../../packages/domain/dist/index.js', ${JSON.stringify(import.meta.url)}).href, contexto);
  try {
    return await siguiente(especificador, contexto);
  } catch (error) {
    if (/^\\.\\.?\\//.test(especificador) && !/\\.[cm]?[jt]sx?$/.test(especificador)) return siguiente(especificador + '.ts', contexto);
    throw error;
  }
}`;
register('data:text/javascript,' + encodeURIComponent(gancho), import.meta.url);

const C = await import('../src/app/nuevo/personas/ficha/antropometria/cuentas.ts');
const suelto = (s) => s.replaceAll('\u00a0', ' ');

/** Lo que mide el protocolo de la muestra, sin los pliegues del pecho ni la axila. */
const TODO = {
  peso: 63.5, talla: 166.1, edad: 31,
  'pliegue-triceps': 18, 'pliegue-subescapular': 14, 'pliegue-biceps': 8, 'pliegue-cresta-iliaca': 16, 'pliegue-supraespinal': 12, 'pliegue-abdominal': 19, 'pliegue-muslo-frontal': 22, 'pliegue-pantorrilla': 15,
  'perimetro-cintura': 74.7, 'perimetro-cadera': 98, 'perimetro-brazo-relajado': 28, 'perimetro-brazo-flexionado': 29, 'perimetro-muslo': 54, 'perimetro-pantorrilla': 36,
  'diametro-humero': 6.2, 'diametro-femur': 9,
};
const sin = (valores, ...claves) => Object.fromEntries(Object.entries(valores).filter(([c]) => !claves.includes(c)));
const toma = (id, dia, valores = TODO, protocolo = 'p1') => ({ id, dia, en: `${dia}T15:00:00.000Z`, valores, protocolo });
const ELLA = { grasa: 'durnin-womersley', musculo: 'lee-perimetros', conversion: 'SIRI', sexo: 'MUJER' };

test('de la evolución sale lo medido de cada toma, sin lo que ya se había calculado', () => {
  const serie = (metricCode, valor, unidad, dataClass = 'MEASURED') => ({
    metricCode,
    comparability: { groups: [{ comparabilityGroup: 'cmp-1', protocolVersionId: 'p1', methodVersionId: dataClass === 'DERIVED' ? 'm1' : null, unit: unidad }] },
    series: [{ sourceId: `${metricCode}-1`, sourceEvaluationId: 't1', occurredAt: '2026-12-11T15:00:00Z', recordedAt: '2026-12-11T15:00:00Z', value: valor, unit: unidad, dataClass, comparabilityGroup: 'cmp-1', correctionState: 'ORIGINAL' }],
  });
  const evolucion = [{ period: { timeZone: 'America/Argentina/Buenos_Aires' }, partialView: false, metrics: [serie('peso', 63.5, 'kg'), serie('edad', 31, 'años'), serie('talla', 1.66, 'm'), serie('imc', 23, 'kg/m²', 'DERIVED')] }];
  const [una] = C.lasTomasMedidas(evolucion, [{ id: 't1', dia: '2026-12-11', en: '2026-12-11T15:00:00Z', autor: '', metricas: new Set() }, { id: 't2', dia: '2026-12-12', en: '', autor: '', metricas: new Set() }]);
  assert.deepEqual(una.valores, { peso: 63.5, edad: 31 }, 'la talla en metros no se convierte en silencio');
  assert.equal(una.protocolo, 'p1');
});

test('el peso se reparte entre la grasa, el músculo y el resto, y da el peso', () => {
  const [r] = C.losRepartos([toma('a', '2026-12-11')], ELLA);
  assert.equal(Math.round((r.grasa.kg + r.musculo.kg + r.resto.kg) * 10) / 10, 63.5);
  assert.equal(Math.round((r.grasa.parte + r.musculo.parte + r.resto.parte) * 10) / 10, 100);
  assert.equal(r.sinGrasa, null);
  assert.equal(r.sinMusculo, null);
  assert.equal(C.losRepartos([toma('b', '2026-12-11', sin(TODO, 'peso'))], ELLA).length, 0, 'sin peso no hay qué repartir');
});

test('lo que falta no se completa: se dice qué medida es, y las tomas que no tienen lo mismo van juntas', () => {
  const incompleta = sin(TODO, 'pliegue-pantorrilla');
  const repartos = C.losRepartos([toma('a', '2026-05-30'), toma('b', '2026-06-27', incompleta), toma('c', '2026-07-25', incompleta), toma('d', '2026-08-25', { peso: 64 })], ELLA);
  assert.equal(repartos[1].musculo, null);
  assert.equal(repartos[1].resto.kg, Math.round((63.5 - repartos[1].grasa.kg) * 10) / 10, 'sin músculo, el resto es todo lo que no es grasa');
  const falta = C.loQueFaltaEnCada(repartos);
  assert.deepEqual(falta.map((f) => [f.de, f.tomas.map((t) => t.dia)]), [['musculo', ['2026-06-27', '2026-07-25']], ['grasa', ['2026-08-25']]]);
  assert.match(C.enumerar(falta[0].porQue.faltan), /^el pliegue de (la )?pantorrilla/);
  assert.doesNotMatch(C.enumerar(['pliegue-triceps', 'diametro-femur']), /\(/);
});

test('lo que se anuló no es lo que no se midió, y va aparte', () => {
  const incompleta = sin(TODO, 'pliegue-pantorrilla');
  const anulada = { ...toma('b', '2026-07-25', incompleta), anuladas: ['pliegue-pantorrilla'] };
  const falta = C.loQueFaltaEnCada(C.losRepartos([toma('a', '2026-06-27', incompleta), anulada], ELLA));
  assert.deepEqual(falta.map((f) => [f.tomas.map((t) => t.dia), f.anuladas]), [[['2026-06-27'], []], [['2026-07-25'], ['pliegue-pantorrilla']]]);
  assert.match(C.porQueNoEstan(falta[0].porQue.faltan, falta[0].anuladas), /^no se midió el pliegue de (la )?pantorrilla$/);
  assert.match(C.porQueNoEstan(falta[1].porQue.faltan, falta[1].anuladas), /^se anuló el pliegue de (la )?pantorrilla$/);
  assert.match(C.porQueNoEstan(['peso', 'talla', 'edad'], ['edad']), /^no se midieron .+ y .+, y se anuló /);
});

test('con qué se calcula no lo decide una toma que fue solo de peso', () => {
  const entera = toma('a', '2026-11-14');
  assert.deepEqual(C.porOmision([entera, toma('b', '2026-12-11', { peso: 64 })], [], 'MUJER'), C.porOmision([entera], [], 'MUJER'));
});

test('entre dos tomas se resta lo que se tomó igual; con otro protocolo, no', () => {
  const antes = toma('a', '2025-12-14', { ...TODO, peso: 71.5, 'pliegue-triceps': 26, 'pliegue-cresta-iliaca': 25 });
  const [a, b, otra, sinMusculo, soloPeso] = C.losRepartos([antes, toma('b', '2026-12-11'), toma('c', '2026-12-11', TODO, 'p2'), toma('d', '2026-12-11', sin(TODO, 'pliegue-pantorrilla')), toma('e', '2026-12-11', { peso: 70 })], ELLA);
  const dos = C.entreDos(a, b);
  assert.equal(dos.peso, -8);
  assert.deepEqual(dos.partes.map((p) => p.clave), ['grasa', 'musculo', 'resto']);
  assert.equal(Math.round(dos.partes.reduce((t, p) => t + p.cambio, 0) * 10) / 10, -8, 'lo que cambiaron las partes es lo que cambió el peso');
  assert.equal(C.entreDos(a, otra).peso, null);
  assert.ok(C.entreDos(a, otra).partes.every((p) => p.cambio === null));
  assert.deepEqual(C.entreDos(a, sinMusculo).partes.map((p) => p.nombre), ['Grasa', 'Todo lo demás']);
  assert.equal(C.entreDos(a, soloPeso), null);
  assert.equal(suelto(C.enKilos(-5.9)), '−5,9 kg');
  assert.equal(suelto(C.enKilos(0.9)), '+0,9 kg');
  assert.equal(C.enKilos(0), 'igual');
});

test('se empieza con las ecuaciones que ya se siguen y, sin ninguna, con la que más usa de lo medido', () => {
  const tomas = [toma('a', '2026-12-11')];
  assert.deepEqual(C.porOmision(tomas, [], 'MUJER'), { grasa: 'yuhasz-carter', musculo: 'lee-perimetros' });
  assert.deepEqual(C.porOmision(tomas, ['grasa-durnin-womersley', 'masa-muscular-esqueletica-lee-peso'], 'MUJER'), { grasa: 'durnin-womersley', musculo: 'lee-peso' });
  assert.equal(C.porOmision(tomas, ['masa-muscular-cuatro-componentes'], 'HOMBRE').musculo, 'cuatro-componentes');
  assert.equal(C.porOmision([toma('a', '2026-12-11', { peso: 60 })], [], 'HOMBRE').musculo, 'lee-perimetros', 'sin nada que dé, la de siempre, que dice qué falta');
  assert.ok(C.porOmision([], [], 'HOMBRE').grasa);
});

test('cada ecuación de grasa da lo suyo con las mismas tomas, y la que no da dice por qué', () => {
  const { dan, noDan } = C.segunCadaUna([toma('a', '2026-11-11', TODO, 'viejo'), toma('b', '2026-12-01'), toma('c', '2026-12-11')], { sexo: 'MUJER', conversion: 'SIRI' });
  assert.ok(dan.some((d) => d.clave === 'bai') && dan.some((d) => d.clave === 'durnin-womersley'));
  assert.equal(dan[0].puntos.length, 3);
  assert.equal(dan[0].primera.toma, 'b', 'el cambio se cuenta desde la primera que se tomó igual que la última');
  assert.match(noDan.find((n) => n.clave === 'faulkner').porQue.motivo, /mujeres/);
  assert.deepEqual(noDan.find((n) => n.clave === 'jackson-pollock-7').porQue.faltan, ['pliegue-pectoral', 'pliegue-axilar-media']);
  const [siri, brozek] = ['SIRI', 'BROZEK'].map((conversion) => C.segunCadaUna([toma('c', '2026-12-11')], { sexo: 'MUJER', conversion }).dan);
  assert.notEqual(siri.find((d) => d.clave === 'durnin-womersley').ultima.valor, brozek.find((d) => d.clave === 'durnin-womersley').ultima.valor);
  assert.equal(siri.find((d) => d.clave === 'bai').ultima.valor, brozek.find((d) => d.clave === 'bai').ultima.valor, 'BAI no pasa por la densidad');
  assert.equal(C.quienDaLaGrasa({ grasa: 'durnin-womersley', conversion: 'BROZEK' }), 'Durnin y Womersley (Brožek)');
  assert.equal(C.quienDaLaGrasa({ grasa: 'bai', conversion: 'BROZEK' }), 'BAI');
  assert.deepEqual(C.ejeDeLaGrasa([19.2, 31.5]), { abajo: 16, arriba: 36, marcas: [16, 20, 24, 28, 32, 36] });
});

test('la forma cae donde dice la somatocarta, y de cerca siempre hay un cuadrado que mirar', () => {
  const [f] = C.lasFormas([toma('a', '2026-12-11'), toma('b', '2026-12-12', sin(TODO, 'diametro-femur'))], 'MUJER');
  assert.ok(Math.abs(f.x - (f.ecto - f.endo)) < 0.2);
  assert.ok(Math.abs(f.y - (2 * f.meso - f.endo - f.ecto)) < 0.3);
  assert.equal(C.lasFormas([toma('b', '2026-12-12', sin(TODO, 'diametro-femur'))], 'MUJER').length, 0);
  assert.match(C.losTres(f), /^\d,\d – \d,\d – \d,\d$/);
  const cerca = C.deCerca([f]);
  assert.ok(cerca.lado >= 4 && cerca.x < C.enLaCarta(f).x && cerca.x + cerca.lado > C.enLaCarta(f).x);
});

test('todo lo que sale de una toma, por grupos; y lo que no, con lo que le falta', () => {
  const { grupos, noSalen } = C.todoLoQueSale(toma('a', '2026-12-11'), { sexo: 'MUJER', conversion: 'SIRI' });
  assert.deepEqual(grupos.map((g) => g.titulo), ['Sumas', 'Grasa', 'Masas', 'Índices y forma']);
  const de = (clave) => grupos.flatMap((g) => g.salen).find((s) => s.clave === clave);
  assert.equal(suelto(de('isak-6').valor), '100,0 mm');
  assert.match(suelto(de('durnin-womersley').valor), /^\d\d,\d %$/);
  assert.match(de('somatotipo').valor, / – /);
  assert.ok(!de('faulkner') && noSalen.some((n) => n.clave === 'faulkner' && n.porQue.motivo));
  assert.ok(noSalen.some((n) => n.clave === 'kerr-5c' && n.porQue.faltan.length > 0));
  const queGuarda = (clave) => C.loSuyo(de(clave).resultado).etapas.flatMap((e) => e.pasos.flatMap((p) => p.metodoDelCatalogo ?? []));
  assert.deepEqual(queGuarda('yuhasz-carter'), ['MET-GRASA-YUHASZ-CARTER-M'], 'seguir a Yuhasz no sigue la suma de seis pliegues');
  assert.deepEqual(queGuarda('durnin-womersley'), ['MET-GRASA-DW-M', 'MET-MASA-GRASA-DW-M', 'MET-MASA-LIBRE-DW-M']);
  assert.deepEqual(queGuarda('isak-6'), ['MET-SUMA-6-ISAK']);
  assert.equal(C.todoLoQueSale(toma('b', '2026-12-11', { peso: 60 }), { sexo: 'MUJER', conversion: 'SIRI' }).grupos.map((g) => g.titulo).join(), 'Masas', 'con el peso solo sale la masa residual');
});

test('las columnas van en su lugar del tiempo y, si se taparían, parejas', () => {
  const dias = ['2026-01-01', '2026-02-01', '2026-03-01'];
  const eje = { desde: dias[0], hasta: dias[2] };
  const medidas = { maximo: 44, minimo: 24, aire: 6 };
  const bien = C.lasColumnas(dias, eje, 600, medidas);
  assert.equal(bien.parejas, false);
  assert.equal(bien.en[0], bien.ancho / 2);
  assert.ok(Math.abs(bien.en[2] - (600 - bien.ancho / 2)) < 1e-6);
  const juntas = C.lasColumnas(['2026-01-01', '2026-01-03', '2026-03-01'], { desde: '2026-01-01', hasta: '2026-03-01' }, 300, medidas);
  assert.equal(juntas.parejas, true);
  assert.ok(Math.abs(juntas.en[1] - 150) < 1e-6);
  assert.deepEqual(C.lasColumnas([], eje, 600, medidas).en, []);
  assert.deepEqual(C.lasColumnas(['2026-01-01'], eje, 600, medidas).en, [300]);
});
