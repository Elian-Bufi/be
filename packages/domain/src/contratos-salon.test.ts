/** DL-273: la forma del salón. Viene de afuera y el motor arma HTML con él: acá se prueba que no pase nada suelto. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { elSalonGuardado, EQUIPOS_DEL_SALON, esMuebleDelSalon, GuardarSalonRequestSchema, loQueVeQuienEscanea, MaquinaEnElSalonSchema, SalonGuardadoSchema, SalonPublicoSchema, SalonSchema, SIN_SALON, TOPES_DEL_SALON, type Salon } from './contratos-salon';

const ID = (n: number): string => `${String(n).padStart(8, '0')}-7a01-4c01-9e01-6a6d2b6a0e01`;
const SALON: Salon = {
  modelo: null,
  nombre: 'Gimnasio Mitre',
  ancho: 18,
  fondo: 13,
  alto: 3.7,
  acento: '#27d5f9',
  marco: 'grafito',
  color: '#e6dccb',
  P: [[-9, -6.5], [9, -6.5], [9, 6.5], [-9, 6.5]],
  T: [{ t: 'listones', c: 1 }, { t: 'ventanal' }, { t: 'liso', e: 0.5, v: [{ id: 1, q: 'ventana', k: 4, w: 2.6, h: 1.5, y: 1, p: 0 }] }, { t: 'espejo', col: '#1d2023' }],
  pisos: [{ mat: 'roble' }, { P: [[-9, -6.5], [0, -6.5], [0, 0], [-9, 0]] }],
  escaleras: [{ id: 1, t: 'recta', x: 2, z: -3, r: 90, p: 0 }],
  columnas: [{ id: 1, f: 'redonda', g: 0.4, x: 1, z: 1, p: 0 }],
  zonas: [{ id: 1, p: 0, x: 3, z: 3, w: 2, d: 2, h: 0.3, m: 'pasto', acc: 'rampa', l: 0 }, { id: 2, p: 0, x: 0, z: -4, w: 18, d: 3, h: 0.32, acc: 'escalon', l: 2, dn: 1, f: 3, n: 2, k: 'esquina', Q: [[-9, -6.5], [0, -6.5], [0, -3]] }],
  muros: [{ id: 1, p: 0, a: [0, 0], b: [3, 0], g: 0.1, m: 'durlock', pa: 1, v: [{ id: 1, q: 'paso', k: 1.5, w: 0.9, h: 2.05, y: 0 }] }],
  eq: [{ id: 1, k: 'prensa', x: -3, z: 1, r: 180, p: 0, maq: ID(1) }, { id: 2, k: 'planta', x: 5, z: 5, r: 0, p: 0 }],
};
const con = (mas: Record<string, unknown>): boolean => SalonSchema.safeParse({ ...SALON, ...mas }).success;
const uno = <T extends object>(lista: readonly T[], mas: Record<string, unknown>): unknown[] => [{ ...lista[0], ...mas }, ...lista.slice(1)];

test('un salón con todo lo que se puede armar entra, y vuelve igual', () => {
  assert.deepEqual(SalonSchema.parse(SALON), SALON);
  assert.equal(SalonSchema.parse({ ...SALON, nombre: '  Mitre ' }).nombre, 'Mitre');
});

test('ningún texto pasa suelto: con código en cualquiera de ellos, el salón no se acepta', () => {
  const codigo = '"><img src=x onerror=alert(1)>';
  for (const mal of [
    { acento: codigo }, { acento: 'red' }, { acento: '#27d5f9;background:url(//x)' }, { color: codigo }, { marco: codigo }, { modelo: codigo },
    { T: uno(SALON.T, { t: codigo }) }, { T: uno(SALON.T, { col: codigo }) }, { T: uno(SALON.T, { v: [{ id: 1, q: codigo, k: 1, w: 1, h: 1, y: 1, p: 0 }] }) },
    { pisos: [{ mat: codigo }, SALON.pisos[1]] }, { escaleras: uno(SALON.escaleras, { t: codigo }) }, { columnas: uno(SALON.columnas, { f: codigo }) }, { columnas: uno(SALON.columnas, { id: codigo }) },
    { zonas: uno(SALON.zonas, { m: codigo }) }, { zonas: uno(SALON.zonas, { acc: codigo }) }, { muros: uno(SALON.muros, { m: codigo }) }, { muros: uno(SALON.muros, { col: codigo }) },
    { eq: uno(SALON.eq, { k: codigo }) }, { eq: uno(SALON.eq, { k: 'constructor' }) }, { eq: uno(SALON.eq, { id: codigo }) }, { eq: uno(SALON.eq, { maq: codigo }) }, { eq: uno(SALON.eq, { x: codigo }) },
  ]) assert.equal(con(mal), false, JSON.stringify(mal).slice(0, 90));
  // El cartel sí es texto libre, y se dibuja: lo escapa el motor (`apps/web/test/salon.test.mjs`).
  assert.equal(con({ nombre: '<b>Mitre</b>' }), true);
  for (const nombre of ['', '   ', '\u200b', 'Mi\u0000tre', 'Mitre\u202e', 'x'.repeat(TOPES_DEL_SALON.cartel + 1)]) assert.equal(con({ nombre }), false, JSON.stringify(nombre));
});

test('nada de más, en ningún nivel', () => {
  assert.equal(con({ noche: 1 }), false, 'de día o de noche es una forma de mirar: no se guarda');
  for (const mal of [{ __proto__x: 1 }, { eq: uno(SALON.eq, { quien: 'x' }) }, { T: uno(SALON.T, { html: 'x' }) }, { zonas: uno(SALON.zonas, { i: 1 }) }]) assert.equal(con(mal), false, JSON.stringify(mal).slice(0, 60));
});

/** El salón con `valor` en `ruta` («T.2.v.0.w»). */
const puesto = (ruta: string, valor: unknown): unknown => {
  const s: unknown = JSON.parse(JSON.stringify(SALON));
  const claves = ruta.split('.');
  let en = s as Record<string, unknown>;
  for (const k of claves.slice(0, -1)) en = en[k] as Record<string, unknown>;
  en[claves.at(-1)!] = valor;
  return s;
};
const entra = (ruta: string, valor: unknown): boolean => SalonSchema.safeParse(puesto(ruta, valor)).success;

/** Las cuarenta zonas con todas sus puntas y `n` muros con todas sus aberturas: cada lista entra en su tope, y junto puede no entrar. */
const lleno = (n: number) => ({
  zonas: Array.from({ length: 40 }, (_, i) => ({ ...SALON.zonas[1]!, id: i + 1, Q: Array.from({ length: 48 }, () => [-29.1234, 11.1234] as [number, number]) })),
  muros: Array.from({ length: n }, (_, i) => ({ ...SALON.muros[0]!, id: i + 1, v: Array.from({ length: 12 }, (_, j) => ({ id: j + 1, q: 'ventana' as const, k: 10.1234, w: 10.1234, h: 1.1234, y: 1.1234 })) })),
});

test('cada número llega justo hasta su tope, y ni un paso más', () => {
  // Escritos a mano, y no leídos del contrato: si uno cambia, tiene que ser a propósito. Lo que ya está guardado depende de ellos.
  const RANGOS: readonly (readonly [string, number, number])[] = [
    ['ancho', 3, 50], ['fondo', 3, 40], ['alto', 2.4, 6],
    ['P.0.0', -30, 30], ['P.0.1', -30, 30], ['pisos.1.P.0.0', -30, 30],
    ['T.2.e', 0, 1], ['T.2.v.0.k', -1, 60], ['T.2.v.0.w', 0.3, 48], ['T.2.v.0.h', 0.2, 6], ['T.2.v.0.y', 0, 6], ['T.2.v.0.p', 0, 1],
    ['escaleras.0.x', -30, 30], ['escaleras.0.z', -30, 30], ['escaleras.0.p', 0, 1],
    ['columnas.0.g', 0.1, 1.2], ['columnas.0.x', -30, 30], ['columnas.0.z', -30, 30], ['columnas.0.p', 0, 1],
    ['zonas.1.x', -30, 30], ['zonas.1.z', -30, 30], ['zonas.1.w', 0.1, 48], ['zonas.1.d', 0.1, 48], ['zonas.1.h', 0, 2], ['zonas.1.f', 0.1, 48], ['zonas.1.n', 1, 8], ['zonas.1.l', 0, 3], ['zonas.1.p', 0, 1], ['zonas.1.Q.0.0', -30, 30],
    ['muros.0.a.0', -30, 30], ['muros.0.b.1', -30, 30], ['muros.0.g', 0.03, 0.5], ['muros.0.h', 0.2, 6], ['muros.0.p', 0, 1], ['muros.0.v.0.k', 0, 60], ['muros.0.v.0.w', 0.3, 48], ['muros.0.v.0.h', 0.2, 6], ['muros.0.v.0.y', 0, 6],
    ['eq.0.id', 1, 1_000_000], ['eq.0.x', -30, 30], ['eq.0.z', -30, 30], ['eq.0.p', 0, 1],
  ];
  for (const [ruta, min, max] of RANGOS) {
    const paso = /\.(id|p|l|n)$/.test(ruta) ? 1 : 0.0001;
    const lejos = (n: number) => Math.round(n * 1e4) / 1e4;
    assert.deepEqual([entra(ruta, min), entra(ruta, max), entra(ruta, lejos(min - paso)), entra(ruta, lejos(max + paso))], [true, true, false, false], `${ruta}: de ${min} a ${max}`);
    if (paso === 1) assert.equal(entra(ruta, min + 0.5), false, `${ruta}: entero`);
  }
  // La vuelta entera es cero: 360 no va.
  for (const ruta of ['eq.0.r', 'escaleras.0.r']) assert.deepEqual([0, 359.9999, -0.0001, 360].map((n) => entra(ruta, n)), [true, true, false, false], ruta);
});

test('cada lista llega justo hasta su tope, y ni uno más', () => {
  const varios = <T extends object>(n: number, q: T): unknown[] => Array.from({ length: n }, (_, i) => ({ ...q, id: i + 1 }));
  const vueltas = (n: number): number[][] => Array.from({ length: n }, (_, i) => [i / 10, (i % 2) / 10]);
  const LISTAS: Readonly<Record<Exclude<keyof typeof TOPES_DEL_SALON, 'largo'>, readonly [number, (n: number) => boolean]>> = {
    cartel: [28, (n) => entra('nombre', 'x'.repeat(n))],
    equipos: [300, (n) => entra('eq', varios(n, { k: 'banco', x: 0, z: 0, r: 0, p: 0 }))],
    pisos: [3, (n) => entra('pisos', [{}, ...Array.from({ length: n - 1 }, () => SALON.pisos[1])])],
    paredes: [48, (n) => con({ P: vueltas(n), T: Array.from({ length: n }, () => ({ t: 'liso' })) })],
    puntasDeZona: [48, (n) => entra('zonas.1.Q', vueltas(n))],
    escaleras: [12, (n) => entra('escaleras', varios(n, SALON.escaleras[0]!))],
    columnas: [60, (n) => entra('columnas', varios(n, SALON.columnas[0]!))],
    zonas: [40, (n) => entra('zonas', varios(n, SALON.zonas[0]!))],
    muros: [80, (n) => entra('muros', varios(n, SALON.muros[0]!))],
    porPared: [24, (n) => entra('T.2.v', varios(n, SALON.T[2]!.v![0]!))],
    porMuro: [12, (n) => entra('muros.0.v', varios(n, SALON.muros[0]!.v![0]!))],
  };
  assert.deepEqual(Object.keys({ ...LISTAS, largo: 0 }).sort(), Object.keys(TOPES_DEL_SALON).sort(), 'un tope nuevo se prueba acá');
  for (const [que, [tope, cabe]] of Object.entries(LISTAS)) assert.deepEqual([cabe(tope), cabe(tope + 1)], [true, false], `${que}: hasta ${tope}`);
  // Un contorno de arriba también, y ninguno con menos de tres puntas.
  assert.deepEqual([48, 49, 2].map((n) => entra('pisos.1.P', vueltas(n))), [true, false, false]);
  assert.equal(entra('zonas.1.Q', vueltas(2)), false);
  // Lo mínimo: un triángulo de un piso y un cartel de una letra sirven; una lista vacía de ventanas no, va sin ella.
  const triangulo = { P: vueltas(3), T: Array.from({ length: 3 }, () => ({ t: 'liso' })), pisos: [{}], escaleras: [], columnas: [], zonas: [], muros: [], eq: [], nombre: 'A' };
  assert.equal(con(triangulo), true);
  for (const mal of [{ nombre: '' }, { nombre: ' ' }, { pisos: [] }, { P: vueltas(2), T: triangulo.T.slice(1) }]) assert.equal(con({ ...triangulo, ...mal }), false, JSON.stringify(mal).slice(0, 60));
  for (const ruta of ['T.2.v', 'muros.0.v']) assert.equal(entra(ruta, []), false, ruta);
});

test('entero, pesa hasta 64.000 letras escrito como JSON', () => {
  const de = (n: number, sobra: number) => ({ ...SALON, ...lleno(n), zonas: lleno(0).zonas.map((z, i) => ({ ...z, Q: z.Q.map(([x], j) => [x, i * 48 + j < sobra ? 11.123 : 11.1234]) })) });
  const pesa = (s: unknown) => JSON.stringify(s).length;
  const n = Array.from({ length: 81 }, (_, i) => i).find((i) => pesa(de(i, 0)) > 64_000)!;
  const justo = pesa(de(n, 0)) - 64_000;
  assert.ok(justo > 0 && justo <= 40 * 48, `sobran ${justo}`);
  assert.deepEqual([pesa(de(n, justo)), SalonSchema.safeParse(de(n, justo)).success], [64_000, true]);
  assert.deepEqual([pesa(de(n, justo - 1)), SalonSchema.safeParse(de(n, justo - 1)).success], [64_001, false]);
});

test('un número va con hasta cuatro decimales, como los redondea el motor', () => {
  // «1e-300» son seis letras acá y trescientas en la base: con trescientos equipos pasaba el tope de la tabla y era un error del servidor.
  for (const ruta of ['eq.0.x', 'eq.0.r', 'P.0.0', 'T.2.e', 'zonas.0.h', 'muros.0.v.0.y', 'escaleras.0.r']) assert.deepEqual([0.1234, 1e-300, 0.12345, 5e-324].map((n) => entra(ruta, n)), [true, false, false, false], ruta);
  for (const n of [0.1, 0.2, 0.3, 1.1, 2.675, 9.9999, 29.9999, 14.2857]) assert.equal(entra('eq.0.x', n), true, String(n));
});

test('lo que ya se guardó se sigue pudiendo leer: las listas se agrandan y no se achican', () => {
  // Cada palabra que alguna versión dejó guardar. Si una falta en el contrato, los salones que la usan dejan de abrir: para cambiarle el nombre o
  // sacarla hace falta una migración que los convierta. Al sumar una, se agrega acá.
  const GUARDADAS: Readonly<Record<string, readonly string[]>> = {
    'eq.0.k': 'rack press-banca plataforma banco banco-reg banco-dec mancuernero kettlebells barras scott poleas poleas-dobles jalon remo-bajo prensa prensa-placas cinturon hack pendulo cuadriceps femoral-acostado femoral-sentado femoral-pie aductores gemelos-sentado gemelos-pie patada hip ghd hiper-inversa smith pecho pecho-inclinado contractora hombros laterales remo-maquina remo-alto pullover remo-t biceps triceps asistidas torre abdominales rotacion hiper cinta cinta-curva bici bici-reclinada bici-aire eliptico escaladora remo-erg esqui piso cajon anillas trineo cuerdas balones recepcion recepcion-chica molinete sillon mesita heladera agua planta tabique tabique-corto tabique-puerta lockers banca cabina cabina-amplia lavatorio ducha'.split(' '),
    modelo: ['club', 'barrio', 'recepcion', 'fuerza', 'box', 'grande', 'casa', 'vacio'],
    marco: ['grafito', 'negro', 'blanco', 'champana'],
    'T.0.t': ['listones', 'espejo', 'ventanal', 'liso', 'vidrio'],
    'T.2.v.0.q': ['ventana', 'espejo'],
    'pisos.0.mat': ['caucho', 'negro', 'gris', 'roble', 'nogal', 'cemento', 'porcelanato', 'pasto', 'pastoazul', 'pista'],
    'escaleras.0.t': ['recta', 'vuelta', 'caracol'],
    'columnas.0.f': ['redonda', 'cuadrada'],
    'zonas.0.m': ['caucho', 'negro', 'gris', 'roble', 'nogal', 'cemento', 'porcelanato', 'pasto', 'pastoazul', 'pista'],
    'zonas.0.acc': ['escalon', 'rampa'],
    'zonas.1.k': ['recta', 'esquina', 'curva', 'ele'],
    'muros.0.m': ['durlock', 'vidrio'],
    'muros.0.v.0.q': ['paso', 'ventana'],
  };
  for (const [ruta, palabras] of Object.entries(GUARDADAS)) for (const k of palabras) assert.ok(elSalonGuardado(puesto(ruta, k)), `${ruta}: «${k}» se dejó guardar y ya no se lee`);
  assert.deepEqual(GUARDADAS['eq.0.k'], Object.keys(EQUIPOS_DEL_SALON), 'una clase nueva se agrega a esta lista: desde que se publica, hay salones que la tienen');
  assert.equal(elSalonGuardado(puesto('eq.0.k', 'una-que-no-esta')), null);
  assert.equal(elSalonGuardado({}), null);
});

test('los números tienen su rango, y son números', () => {
  for (const mal of [{ ancho: 1e9 }, { alto: -1 }, { ancho: Number.NaN }, { fondo: Number.POSITIVE_INFINITY }, { ancho: '18' }, { eq: uno(SALON.eq, { x: 99 }) }, { eq: uno(SALON.eq, { r: 360 }) }, { eq: uno(SALON.eq, { p: 1.5 }) }, { P: [[0, 0], [1, 1]], T: [{ t: 'liso' }, { t: 'liso' }] }]) assert.equal(con(mal), false, JSON.stringify(mal).slice(0, 60));
});

test('no se guarda un salón sin superficie ni con el contorno cruzado; uno que ya estaba guardado se sigue abriendo', () => {
  const plan = (P: readonly (readonly number[])[], mas: Record<string, unknown> = {}) => ({ ...SALON, P, T: P.map(() => ({ t: 'liso' })), ...mas });
  const seGuarda = (s: unknown): boolean => GuardarSalonRequestSchema.safeParse({ expectedVersion: 'v1', plan: s }).success;
  const SIRVEN: Readonly<Record<string, readonly (readonly number[])[]>> = {
    rectángulo: SALON.P,
    triángulo: [[-3, -3], [3, -3], [0, 3]],
    ele: [[-6, -5], [6, -5], [6, 0], [0, 0], [0, 5], [-6, 5]],
    'ochavada, con una pared corta': [[-6, -5], [5.7, -5], [6, -4.7], [6, 5], [-6, 5]],
    'un pasillo angosto': [[-6, -5], [6, -5], [6, -4.5], [0, -4.5], [0, 5], [-6, 5]],
  };
  const NO: Readonly<Record<string, readonly (readonly number[])[]>> = {
    'todo en un punto': [[1, 1], [1, 1], [1, 1], [1, 1]],
    'en una línea': [[-5, 0], [0, 0], [5, 0]],
    'ida y vuelta': [[-5, 0], [5, 0], [5, 0.02], [-5, 0.02]],
    moño: [[-5, -5], [5, 5], [5, -5], [-5, 5]],
    'cruzado, con superficie de sobra': [[-9, -6], [9, -6], [9, 6], [-9, 6], [-9, 2], [-12, 2], [-12, 0], [0, 0], [0, -9], [-9, -9]],
    'recorrido al revés': [...SALON.P].reverse(),
    'dos paredes pegadas': [[-6, -5], [0, -5], [0, 4], [0.005, 4], [0.005, -5], [6, -5], [6, 5], [-6, 5]],
  };
  for (const [que, P] of Object.entries(SIRVEN)) assert.equal(seGuarda(plan(P)), true, que);
  for (const [que, P] of Object.entries(NO)) {
    assert.equal(seGuarda(plan(P)), false, que);
    assert.ok(elSalonGuardado(plan(P)), `${que}: lo que ya está se lee`);
  }
  // Un piso de arriba, también.
  for (const [que, P, va] of [['bien', SALON.pisos[1]!.P, true], ['en un punto', NO['todo en un punto'], false], ['moño', NO['moño'], false]] as const) assert.equal(seGuarda({ ...SALON, pisos: [{}, { P }] }), va, `piso ${que}`);
});

test('un equipo afuera o encima de otro se guarda: el editor lo deja así mientras se cambia la planta', () => {
  const eq = [{ id: 1, k: 'prensa', x: 20, z: 20, r: 0, p: 0 }, { id: 2, k: 'hack', x: 0, z: 0, r: 0, p: 0 }, { id: 3, k: 'hack', x: 0, z: 0, r: 0, p: 0 }];
  assert.equal(GuardarSalonRequestSchema.safeParse({ expectedVersion: 'v1', plan: { ...SALON, eq } }).success, true);
});

test('las partes se corresponden: paredes, pisos, números y máquinas', () => {
  assert.equal(con({ T: SALON.T.slice(0, 3) }), false, 'una pared sin terminación');
  assert.equal(con({ pisos: [{}, {}] }), false, 'un piso de arriba sin contorno');
  assert.equal(con({ pisos: [SALON.pisos[1]] }), false, 'la planta baja con otro contorno');
  assert.equal(con({ eq: uno(SALON.eq, { p: 2 }) }), false, 'un equipo en un piso que no hay');
  assert.equal(con({ eq: uno(SALON.eq, { id: 2 }) }), false, 'dos equipos con el mismo número');
  assert.equal(con({ eq: [SALON.eq[0], { ...SALON.eq[1], k: 'hack', maq: ID(1).toUpperCase() }] }), false, 'la misma máquina en dos equipos');
});

test('tiene tope: de cantidad y de tamaño', () => {
  const eq = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i + 1, k: 'banco', x: 0, z: 0, r: 0, p: 0, maq: ID(i + 1) }));
  assert.equal(con({ eq: eq(TOPES_DEL_SALON.equipos) }), true, 'trescientos equipos, todos unidos');
  assert.equal(con({ eq: eq(TOPES_DEL_SALON.equipos + 1) }), false);
  assert.equal(con(lleno(5)), true);
  assert.equal(con(lleno(80)), false, 'cada lista entra en su tope, pero entero pesa demasiado');
});

test('se guarda contra una versión: la primera vez, «v0»', () => {
  for (const v of [SIN_SALON, 'v1', 'v27']) assert.ok(GuardarSalonRequestSchema.safeParse({ expectedVersion: v, plan: SALON }).success, v);
  for (const v of [undefined, 'v00', '1', 'v-1', null]) assert.ok(!GuardarSalonRequestSchema.safeParse({ expectedVersion: v, plan: SALON }).success, String(v));
  assert.ok(SalonGuardadoSchema.safeParse({ version: SIN_SALON, savedAt: null, plan: null }).success);
});

test('quien escanea ve cuál es la suya y dónde están los demás equipos, sin saber qué máquinas son', () => {
  const r = loQueVeQuienEscanea(SALON, ID(1).toUpperCase());
  assert.ok(r);
  assert.equal(r.equipmentId, 1);
  assert.ok(MaquinaEnElSalonSchema.safeParse({ code: 'K7QM2XWP', ...r }).success);
  assert.ok(!JSON.stringify(r).includes(ID(1)), 'no sale ningún identificador de máquina');
  assert.equal(SalonPublicoSchema.safeParse(SALON).success, false, 'un salón con uniones no es uno público');
  assert.equal(loQueVeQuienEscanea(SALON, ID(9)), null);
});

test('los muebles se distinguen de los equipos', () => {
  assert.equal(Object.keys(EQUIPOS_DEL_SALON).length, 79);
  assert.equal(esMuebleDelSalon('planta'), true);
  assert.equal(esMuebleDelSalon('prensa'), false);
});
