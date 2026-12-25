// Leer el código de barras con la cámara, en la versión nueva: cuándo se da por leído, dónde se ofrece y que la cámara se apague.
// Lo que se ve en un teléfono de verdad no se prueba acá.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const E = await import('../src/app/nuevo/alimentos/codigo-de-barras.ts');
const leer = (ruta) => readFileSync(new URL(`../src/app/nuevo/alimentos/${ruta}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
const visto = (...codigos) => codigos.map((rawValue) => ({ rawValue }));

test('un código vale si su última cifra da bien: los de 8, 12, 13 y 14 números', () => {
  for (const bueno of ['7790895000997', '4006381333931', '96385074', '036000291452', '10012345678902']) assert.equal(E.cierra(bueno), true, bueno);
  // Una cifra cambiada, dos vecinas dadas vuelta, uno cortado, uno con letras y nada.
  for (const malo of ['7790895000998', '7790985000997', '779089500099', '77908950009A7', '']) assert.equal(E.cierra(malo), false, malo);
});

test('cambiar cualquier cifra de un código deja de cerrar: uno mal leído nunca pasa por bueno', () => {
  const bueno = '7790895000997';
  for (let i = 0; i < bueno.length; i += 1) for (let c = 0; c < 10; c += 1) {
    const otro = bueno.slice(0, i) + c + bueno.slice(i + 1);
    assert.equal(E.cierra(otro), otro === bueno, otro);
  }
});

test('se da por leído recién con dos lecturas iguales; un cuadro vacío en el medio no lo borra, y otro código sí', () => {
  const mirar = E.esperarDosIguales();
  assert.equal(mirar(visto('7790895000997')), null, 'una sola lectura no alcanza');
  assert.equal(mirar([]), null);
  assert.deepEqual(mirar(visto('7790895000997')), { codigo: '7790895000997' });

  const otro = E.esperarDosIguales();
  otro(visto('7790895000997'));
  assert.equal(otro(visto('4006381333931')), null, 'cambió: vuelve a empezar');
  assert.deepEqual(otro(visto('4006381333931')), { codigo: '4006381333931' });

  const malo = E.esperarDosIguales();
  malo(visto('7790895000998'));
  assert.equal(malo(visto('7790895000998')), null, 'mal leído dos veces igual, tampoco');
});

test('con dos productos a la vista no elige: lo dice, y vuelve a empezar', () => {
  const mirar = E.esperarDosIguales();
  mirar(visto('7790895000997'));
  assert.equal(mirar(visto('7790895000997', '4006381333931')), 'dos');
  assert.equal(mirar(visto('7790895000997')), null);
  // El mismo código visto dos veces en un cuadro es uno solo.
  assert.deepEqual(mirar(visto('7790895000997', '7790895000997')), { codigo: '7790895000997' });
});

test('se ofrece solo donde se puede: con lector, con cámara y si el sitio la deja usar', async () => {
  const antes = { BarcodeDetector: globalThis.BarcodeDetector, navigator: Object.getOwnPropertyDescriptor(globalThis, 'navigator'), document: globalThis.document };
  const poner = ({ lector = ['ean_13', 'ean_8', 'qr_code'], camara = true, deja = true } = {}) => {
    globalThis.BarcodeDetector = lector === null ? undefined : class { static getSupportedFormats = async () => { if (lector === 'falla') throw new Error('no'); return lector; }; };
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: camara ? { mediaDevices: { getUserMedia: async () => null } } : {} });
    globalThis.document = deja === null ? {} : { featurePolicy: { allowsFeature: (que) => que !== 'camera' || deja } };
  };
  const da = async (como) => { poner(como); return E.sePuedeEscanear(); };
  try {
    assert.equal(await da(), true);
    assert.equal(await da({ deja: null }), true, 'un navegador que no dice qué deja el sitio');
    assert.equal(await da({ lector: null }), false, 'Safari de iPhone y Firefox');
    assert.equal(await da({ lector: [] }), false, 'un Android sin los servicios que leen');
    assert.equal(await da({ lector: ['qr_code'] }), false);
    assert.equal(await da({ lector: 'falla' }), false);
    assert.equal(await da({ camara: false }), false, 'sin https no hay cámara');
    assert.equal(await da({ deja: false }), false, 'el sitio la tiene cerrada');
  } finally {
    globalThis.BarcodeDetector = antes.BarcodeDetector;
    if (antes.navigator) Object.defineProperty(globalThis, 'navigator', antes.navigator);
    globalThis.document = antes.document;
  }
});

test('si la cámara no se abre, dice por qué y que se puede escribir el número', () => {
  const dice = (name) => E.porQueNoSeAbrio({ name });
  assert.match(dice('NotAllowedError'), /no tiene permiso/);
  assert.match(dice('NotFoundError'), /No encontramos una cámara/);
  assert.match(dice('NotReadableError'), /otra aplicación/);
  for (const t of [dice('NotAllowedError'), dice('NotFoundError'), dice('NotReadableError'), dice('Otro'), E.porQueNoSeAbrio(null), E.SE_CORTO, E.NO_LEE]) assert.match(t, /el número que está debajo de las barras/);
});

test('la cámara se apaga al leer, al cerrar, al fallar y al irse a otra aplicación; y la que llega tarde también', () => {
  const codigo = leer('escaner.tsx');
  assert.match(codigo, /camara\?\.getTracks\(\)\.forEach\(\(p\) => p\.stop\(\)\)/);
  assert.match(codigo, /if \(!sigue \|\| !donde\) return apagar\(\);/, 'el permiso que se dio después de cerrar');
  assert.match(codigo, /removeEventListener\('visibilitychange', alTapar\);\s*apagar\(\);/);
  assert.match(codigo, /if \(!document\.hidden \|\| !sigue\) return;\s*apagar\(\);/);
  assert.match(codigo, /apagar\(\);\s*navigator\.vibrate\?\.\(40\);\s*return avisar\.current\.alLeer/);
  assert.match(codigo, /audio: false/);
  assert.doesNotMatch(codigo, /toDataURL|toBlob|fetch\(|drawImage|MediaRecorder/, 'lo que se ve no se guarda ni se manda');
});

test('lo leído sigue el mismo camino que lo escrito, y con algo corregido sin importar no se abre la cámara', () => {
  const codigo = leer('barras.tsx');
  assert.match(codigo, /setCodigo\(leido\);\s*void traerEste\(leido\);/);
  assert.match(codigo, /await traerEste\(limpio\);/);
  assert.match(codigo, /if \(escaneando\) return setEscaneando\(false\);\s*if \(tocado\) return setFalla\(SIN_IMPORTAR\);/);
  assert.match(leer('alimentos.tsx'), /const conCamara = useSePuedeEscanear\(\);/);
});
