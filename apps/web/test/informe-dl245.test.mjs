/**
 * DL-245 · la pasada del 14/12 sobre la revisión del profesional (pedido de Elián: «en la revisión y en los gráficos,
 * todo ultra bien, estético y profesional»):
 * - D245-01: la revisión registrada con informe muestra cada hallazgo con su título aparte de su explicación, y no dice
 *   «no guardó evidencia seleccionada» (el informe es la evidencia);
 * - D245-02: en la figura del armado, el selector de medidas ofrece solo lo medido (sin la edad) y distingue las que se
 *   llaman igual («Pantorrilla · pliegue» y «Pantorrilla · perímetro»);
 * - D245-03: la figura del cuerpo sale con el sexo declarado o, si no, con el de las ecuaciones de la toma (en «Tomas» y
 *   en las salidas del informe), no de hombre para una mujer.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

const R = await import('../src/app/pro/advisees/informe/armado-reglas.ts');
const d = await import('@be/domain');
const FIGURA = await import('../src/app/pro/advisees/anthropometry/figura-del-sexo.ts');
const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const sinComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

test('D245-01 · la revisión registrada con informe: un hallazgo por renglón, y sin «no guardó evidencia»', () => {
  // La interpretación de una revisión con informe, como la guarda la API (`informeComoTexto`).
  const texto = '1. El fin de semana se fue por encima del objetivo\nEn A, el sábado registraste 2.313 kcal.\n\n2. El abdominal bajó un poco; el resto, igual\nEn B, el pliegue abdominal bajó 0,2 mm.';
  const h = d.hallazgosDeLaInterpretacion(texto, 2);
  assert.deepEqual(h, [
    { numero: 1, titulo: 'El fin de semana se fue por encima del objetivo', explicacion: 'En A, el sábado registraste 2.313 kcal.' },
    { numero: 2, titulo: 'El abdominal bajó un poco; el resto, igual', explicacion: 'En B, el pliegue abdominal bajó 0,2 mm.' },
  ]);
  const componente = sinComentarios(leer('app/pro/advisees/interpretacion-de-la-revision.tsx'));
  assert.match(componente, /<span className="revision-registrada__titulo-del-hallazgo">\{x\.titulo\}<\/span>/);
  assert.match(componente, /<span className="revision-registrada__explicacion">\{x\.explicacion\}<\/span>/);
  // Sin informe, el texto tal cual.
  assert.match(componente, /if \(!h\) return <p>\{revision\.interpretation\}<\/p>;/);
  for (const area of ['nutrition', 'training']) {
    const lista = sinComentarios(leer(`app/pro/advisees/${area}/revisiones.tsx`));
    assert.match(lista, /<span className="revision-registrada__linea">\{lineaDeLaInterpretacion\(revision\)\}<\/span>/, area);
    assert.match(lista, /<InterpretacionDeLaRevision revision=\{revision\} \/>/, area);
    assert.doesNotMatch(lista, /<p>\{revision\.interpretation\}<\/p>/, area);
    assert.match(lista, /<EvidenciaRegistrada\s+conInforme=\{Boolean\(revision\.report\)\}/, area);
  }
  // Con informe y sin referencias, nada; sin informe, el aviso de siempre.
  const evidencia = sinComentarios(leer('app/pro/advisees/evidencia-registrada.tsx'));
  assert.match(evidencia, /if \(revision\.evidenceReferences\.length === 0\) return conInforme \? null : <p className="nota evidencia-registrada__vacia">\{COPY_EVIDENCIA_REGISTRADA\.sinEvidencia\}<\/p>;/);
  // El estilo: el título en su renglón, la explicación debajo, con sus párrafos.
  const css = leer('app/globals.css');
  assert.match(css, /\.revision-registrada__titulo-del-hallazgo \{\s*display: block;/);
  assert.match(css, /\.revision-registrada__explicacion \{[^}]*white-space: pre-line;/);
});

test('D245-02 · las medidas de la figura: sin la edad, y las que se llaman igual se distinguen', () => {
  // Lo que mide una toma de Carolina, en el orden de la toma.
  const toma = ['peso', 'talla', 'edad', 'pliegue-triceps', 'pliegue-pantorrilla', 'perimetro-cintura', 'perimetro-pantorrilla', 'diametro-humero'];
  const m = R.medidasDeLaFigura(toma);
  assert.deepEqual(
    m.map((x) => [x.clave, x.nombre]),
    [
      ['peso', 'Peso'],
      ['talla', 'Talla'],
      ['pliegue-triceps', 'Tricipital'],
      ['pliegue-pantorrilla', 'Pantorrilla · pliegue'],
      ['perimetro-cintura', 'Cintura'],
      ['perimetro-pantorrilla', 'Pantorrilla · perímetro'],
      ['diametro-humero', d.nombreCortoDeMetrica('diametro-humero')],
    ],
  );
  assert.ok(!m.some((x) => x.clave === 'edad'), 'la edad al momento de la toma no es una medida');
  // Con una sola pantorrilla, el nombre corto alcanza.
  assert.deepEqual(R.medidasDeLaFigura(['pliegue-pantorrilla', 'perimetro-cintura']).map((x) => x.nombre), ['Pantorrilla', 'Cintura']);
  // Una guardada que la toma ya no mide, con su nombre corto.
  assert.equal(R.nombreDeLaMedida('perimetro-cadera', m), 'Cadera');
  const armado = sinComentarios(leer('app/pro/advisees/informe/armado-del-informe.tsx'));
  assert.match(armado, /const deLaActual = medidasDeLaFigura\(tomas\.find\(\(t\) => t\.id === actual\)\?\.metricas \?\? \[\]\);/);
  assert.match(armado, /<span>\{m\.nombre\}<\/span>/);
  assert.match(armado, /<th scope="row">\{nombreDeLaMedida\(m, deLaActual\)\}<\/th>/);
  // Las cuatro de entrada salen de la lista ya filtrada: la edad no entra nunca sola.
  assert.equal((armado.match(/deLaActual\.slice\(0, 4\)\.map\(\(m\) => m\.clave\)/g) ?? []).length, 2);
});

test('D245-03 · la figura del cuerpo: la del sexo declarado; sin contestar, la de las ecuaciones de la toma («Prefiero no decirlo» se respeta), en «Tomas» y en las salidas', () => {
  const { figuraDeLaTomaAbierta } = FIGURA;
  // En «Tomas»: lo elegido en «Ecuaciones de» y, si no, lo de sus cálculos guardados (Carolina: ecuaciones de mujeres).
  assert.equal(figuraDeLaTomaAbierta(null, ['MET-GRASA-DW-M', 'MET-IMC']), 'MUJER');
  assert.equal(figuraDeLaTomaAbierta('hombre', ['MET-GRASA-DW-M']), 'HOMBRE', 'lo elegido arriba manda');
  assert.equal(figuraDeLaTomaAbierta('mujer', []), 'MUJER');
  assert.equal(figuraDeLaTomaAbierta(null, ['MET-IMC']), null, 'sin ecuaciones por sexo, ninguna: la regla de siempre');
  const silueta = sinComentarios(leer('app/pro/advisees/anthropometry/silueta-de-las-tomas-en-pantalla.tsx'));
  assert.match(silueta, /const sexo: SexoDeLaLamina = elegida \?\? figuraDelSexo\(perfilDeLaPersona\?\.sex\) \?\? deLaToma \?\? antes \?\? FIGURA_POR_OMISION;/);
  // «Prefiero no decirlo» se respeta: con NO_INDICA, la de la toma no se usa (la elige el profesional, como antes).
  assert.match(silueta, /const deLaToma = perfilDeLaPersona\?\.sex === 'NO_INDICA' \? null : figuraDeLaToma;/);
  const tomas = sinComentarios(leer('app/pro/advisees/anthropometry/evaluaciones.tsx'));
  assert.match(tomas, /figuraDeLaToma=\{figuraDeLaTomaAbierta\(parametros\.get\('ecuaciones'\), clavesDeLosCalculos\)\}/);
  assert.match(tomas, /<SiluetaDeLaToma toma=\{toma\} anterior=\{anterior\} calculos=\{calculos\} \/>/);
  assert.match(tomas, /calculos\.corridas\.filter\(\(c\) => c\.evaluationId === toma\.evaluationId && corridaVigente\(c\)\)/, 'solo los cálculos vigentes de esa toma');
  // En las salidas no está el perfil de la persona: la figura la trae el informe (API-INF-06).
  const salidas = sinComentarios(leer('app/pro/advisees/informe/salidas.tsx'));
  assert.match(salidas, /<SiluetaDeLasTomas ultima=\{ultima\} anterior=\{anterior\} href=\{href\} conLaLamina=\{false\} figuraDeLaToma=\{lectura\.informe\.figure \?\? null\} \/>/);
  // La API la manda solo al profesional, y solo con una figura que se puede ver; la app de la persona no la recibe.
  const api = readFileSync(new URL('../../api/src/informe/lectura-del-informe.ts', import.meta.url), 'utf8');
  assert.match(api, /\.\.\.\(d\.lector\.tipo === 'PROFESIONAL' && tomasDeLasFiguras\.length > 0 \? \{ figure: await figuraDeLasTomas\(tx, r, tomasDeLasFiguras\) \} : \{\}\),/);
  assert.match(api, /const \{ sex \} = await perfilDelAsesoradoPara\(tx, r\.autorId, r\.personaId\);/);
  assert.match(sinComentarios(api), /if \(sex !== null\) return figuraDeLaPersona\(sex, \[\]\);/, 'lo que contestó, aun «Prefiero no decirlo», decide sin mirar las ecuaciones');
  assert.equal(d.figuraDeLaPersona('NO_INDICA', ['MET-GRASA-DW-M']), null);
  assert.match(api, /reemplazadaPor: \{ is: null \}, entradas: \{ none: \{ medicion: \{ anulacion: \{ isNot: null \} \} \} \}/);
  // El contrato: opcional, para que la APK que valida estricto no cambie.
  assert.equal(d.InformeParaLasSalidasSchema.shape.figure.safeParse(undefined).success, true);
  assert.equal(d.InformeParaLasSalidasSchema.shape.figure.safeParse('MUJER').success, true);
  assert.equal(d.InformeParaLasSalidasSchema.shape.figure.safeParse('FEMENINO').success, false);
});

test('DL-245 · los textos nuevos no califican: sin «cumplimiento», «adherencia» ni «volumen»', () => {
  for (const ruta of ['app/pro/advisees/interpretacion-de-la-revision.tsx', 'app/pro/advisees/informe/armado-reglas.ts']) {
    assert.doesNotMatch(leer(ruta), /cumplimiento|adherencia|volumen/i, ruta);
  }
});
