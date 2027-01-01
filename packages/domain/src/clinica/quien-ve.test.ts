import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AREAS_MEDICAS, DE_A_CUANTOS, firmaParaAfuera, FRASES, GRUPO_MINIMO, loQueVeDeTodo, queVe, tableroDeDireccion, type ClaseDeDato, type DatoDelEquipo, type Indicacion, type LoQueVe, type Rol } from './quien-ve';

const HOY = '2026-12-31';
const CLASES: readonly ClaseDeDato[] = ['analisis', 'medida', 'remedio', 'alergia', 'operacion', 'imagen', 'consulta', 'vida', 'movimiento'];
const SECRETO = 'artritis reumatoidea, creatinina 1,24, metotrexato';
const TODAS = Object.keys(FRASES) as (keyof typeof FRASES)[];
const INDICACION: Indicacion = { frases: TODAS, firma: { nombre: 'Pablo Rey', area: 'traumatologia' }, desde: '2026-12-01', hasta: '2027-02-10' };
const PARTE = { titulo: 'neutro', detalle: 'parte' };
const dato = (clase: ClaseDeDato, mas: Partial<DatoDelEquipo> = {}): DatoDelEquipo => ({ id: 'x', clase, titulo: SECRETO, detalle: SECRETO, parte: { farmacia: PARTE, enfermeria: PARTE, kinesiologia: PARTE }, indicacion: INDICACION, ...mas });
const ve = (rol: Rol, d: DatoDelEquipo, hoy = HOY): LoQueVe => queVe({ rol, laAtiende: true }, d, hoy);

test('el entrenador y la nutricionista nunca reciben el dato: ni el título, ni el detalle, ni la parte de otro', () => {
  for (const rol of ['entrenador', 'nutricion'] as const)
    for (const clase of CLASES)
      for (const indicacion of [INDICACION, null]) {
        const v = ve(rol, dato(clase, { indicacion, soloPara: null }));
        assert.ok(v.nivel === 'indicaciones' || v.nivel === 'nada', `${rol} ${clase}`);
        assert.doesNotMatch(JSON.stringify(v), /artritis|creatinina|metotrexato|parte/);
        assert.equal(v.nivel, indicacion && clase !== 'vida' ? 'indicaciones' : 'nada');
      }
});

test('farmacia, enfermería, kinesiología, laboratorio e imágenes: la tabla entera, celda por celda', () => {
  const T = 'todo', P = 'su-parte', I = 'indicaciones', N = 'nada';
  const tabla: Record<'farmacia' | 'laboratorio' | 'imagenes' | 'enfermeria' | 'kinesiologia', readonly string[]> = {
    //             analisis medida remedio alergia operacion imagen consulta vida movimiento
    farmacia: [P, N, T, T, P, N, N, N, N],
    laboratorio: [T, N, N, N, N, N, N, N, N],
    imagenes: [N, N, N, N, N, T, N, N, N],
    enfermeria: [P, T, T, T, T, N, P, N, N],
    kinesiologia: [N, I, I, P, T, P, N, N, T],
  };
  for (const [rol, fila] of Object.entries(tabla)) assert.deepEqual(CLASES.map((c) => ve(rol as Rol, dato(c)).nivel), fila, rol);
});

test('quien recibe su parte no recibe el título del dato: puede ser el diagnóstico', () => {
  for (const [rol, clase] of [['farmacia', 'analisis'], ['farmacia', 'operacion'], ['enfermeria', 'analisis'], ['enfermeria', 'consulta'], ['kinesiologia', 'imagen'], ['kinesiologia', 'alergia']] as const) {
    assert.deepEqual(ve(rol, dato(clase, { titulo: 'Metástasis en el hombro' })), { nivel: 'su-parte', titulo: 'neutro', detalle: 'parte' });
    for (const falta of [{ titulo: '', detalle: 'x' }, { titulo: 'x', detalle: '' }]) assert.deepEqual(ve(rol, dato(clase, { parte: { [rol]: falta } })), { nivel: 'nada' }, 'sin un título escrito para ese rol no va nada');
  }
});

test('la firma que llega al gimnasio y a la mesa no dice la especialidad', () => {
  const NEUTRA = 'su equipo médico';
  assert.equal(firmaParaAfuera('Pablo  Rey'), 'Pablo Rey, de su equipo médico');
  assert.equal(firmaParaAfuera("Dra. Ana María D'Angelo-Paz"), "Dra. Ana María D'Angelo-Paz, de su equipo médico");
  for (const mala of ['Dra. Gil, Oncología', 'Gil Oncología', 'Gil oncóloga', 'Ana Psiquiatra', 'Ana Gil (VIH)', 'Ana Gil 1545', 'Servicio de Clínica', '', 'Ana Gil la controla por su enfermedad hace mucho']) assert.equal(firmaParaAfuera(mala), NEUTRA, mala);
  for (const rol of ['entrenador', 'nutricion'] as const) {
    const v = ve(rol, dato('operacion', { indicacion: { ...INDICACION, firma: { nombre: 'Gil, Oncología', area: 'clinica' } } }));
    assert.ok(v.nivel === 'indicaciones');
    assert.doesNotMatch(JSON.stringify(v), /onco|clinica/i);
  }
});

test('las frases no cuentan lo que ya pasó', () => {
  for (const f of Object.values(FRASES)) assert.doesNotMatch(f.dice, /vuelve|otra vez|de nuevo|sigue sin|todavía no puede|mastica|traga/i, f.dice);
});

test('las frases que salen hacia ellos no nombran enfermedades, remedios ni análisis', () => {
  for (const f of Object.values(FRASES)) assert.doesNotMatch(f.dice, /\d[.,]\d|\d{3,}|artr|hipert|tiroid|anemi|diabet|riñ|renal|creatin|hemoglob|potasio|colesterol|ibuprof|metotrex|losart|rotura|tend[oó]n|supraesp|c[aá]ncer|insuficien|diagn|enfermedad|mg\b/i, f.dice);
});

test('cada uno recibe lo suyo, no lo del otro', () => {
  const e = ve('entrenador', dato('operacion'));
  const n = ve('nutricion', dato('operacion'));
  assert.ok(e.nivel === 'indicaciones' && n.nivel === 'indicaciones');
  const textos = (v: typeof e) => (v.nivel === 'indicaciones' ? [...v.puede, ...v.todaviaNo, ...v.avisar] : []);
  assert.equal(textos(e).filter((t) => textos(n).includes(t)).length, 0);
  assert.equal(textos(e).length + textos(n).length, TODAS.length);
  assert.ok(e.nivel === 'indicaciones' && e.puede.length && e.todaviaNo.length && e.avisar.length);
  // Y no al revés: el ejercicio va al gimnasio y la comida a la mesa. Kinesiología trabaja el movimiento.
  assert.ok(textos(e).includes(FRASES.empujar.dice) && !textos(e).includes(FRASES.comidasRepartidas.dice));
  assert.ok(textos(n).includes(FRASES.comidasRepartidas.dice) && !textos(n).includes(FRASES.empujar.dice));
  const k = ve('kinesiologia', dato('remedio'));
  assert.ok(k.nivel === 'indicaciones');
  assert.deepEqual(textos(k), textos(e));
});

test('una indicación vencida, sin empezar, sin fecha o sin firma de un médico no sale', () => {
  const con = (i: object, hoy = HOY) => ve('entrenador', dato('operacion', { indicacion: { ...INDICACION, ...i } }), hoy).nivel;
  assert.equal(con({}, '2027-02-10'), 'indicaciones', 'el último día vale');
  assert.equal(con({}, '2027-02-11'), 'nada');
  assert.equal(con({}, '2026-11-30'), 'nada');
  assert.equal(con({ hasta: '' }), 'nada');
  assert.equal(con({ desde: '' }), 'nada');
  assert.equal(con({}, 'hoy'), 'nada');
  assert.equal(con({}, '2026-12-01'), 'indicaciones', 'el primer día vale');
  assert.equal(con({ desde: '2026-12-01', hasta: '2099-01-01' }), 'nada', 'un «hasta 2099» no vence nunca');
  assert.equal(con({ desde: '2026-12-01', hasta: '2027-06-02' }), 'indicaciones', '183 días');
  assert.equal(con({ desde: '2026-12-01', hasta: '2027-06-03' }), 'nada', '184');
  assert.equal(con({ firma: { nombre: 'X', area: 'entrenador' } }), 'nada');
  assert.equal(con({ frases: ['no-existe', 'toString'] }), 'nada');
});

test('quien no la atiende no ve nada, sea quien sea', () => {
  for (const rol of [...AREAS_MEDICAS, 'farmacia', 'laboratorio', 'imagenes', 'enfermeria', 'kinesiologia', 'nutricion', 'entrenador', 'direccion'] as const)
    for (const clase of CLASES) assert.deepEqual(queVe({ rol, laAtiende: false }, dato(clase), HOY), { nivel: 'nada' });
});

test('la dirección no ve a ninguna persona', () => {
  for (const clase of CLASES) assert.deepEqual(ve('direccion', dato(clase)), { nivel: 'nada' });
});

test('lo que no está previsto, no se ve', () => {
  assert.deepEqual(ve('gerente' as Rol, dato('analisis')), { nivel: 'nada' });
  assert.deepEqual(ve('constructor' as Rol, dato('analisis')), { nivel: 'nada' });
  assert.deepEqual(ve('clinica', dato('genetica' as ClaseDeDato)), { nivel: 'nada' });
  assert.deepEqual(ve('farmacia', dato('toString' as ClaseDeDato)), { nivel: 'nada' });
  assert.deepEqual(ve('farmacia', dato('analisis', { parte: {} })), { nivel: 'nada' }, 'sin su parte escrita no se le da el resto');
  assert.deepEqual(ve('laboratorio', dato('consulta')), { nivel: 'nada' });
  for (const rol of ['farmacia', 'laboratorio', 'imagenes', 'enfermeria', 'kinesiologia', 'nutricion', 'entrenador'] as const) assert.deepEqual(ve(rol, dato('vida')), { nivel: 'nada' });
});

test('lo que la persona reservó para un área lo ve esa área y ella', () => {
  const d = dato('vida', { soloPara: ['clinica'] });
  assert.equal(ve('clinica', d).nivel, 'todo');
  assert.equal(ve('cardiologia', d).nivel, 'nada');
  assert.equal(ve('persona', d).nivel, 'todo');
  const permiso = { firmado: true, retirado: false, vence: '2027-12-31', partes: [...CLASES] };
  assert.equal(queVe({ rol: 'cuidador', laAtiende: false, permiso }, d, HOY).nivel, 'nada');
  assert.equal(queVe({ rol: 'cuidador', laAtiende: false, permiso }, dato('analisis'), HOY).nivel, 'todo');
  assert.equal(queVe({ rol: 'cuidador', laAtiende: false }, dato('analisis'), HOY).nivel, 'nada');
});

test('la lista no delata que hay algo tapado', () => {
  const van = (datos: readonly DatoDelEquipo[]) => loQueVeDeTodo({ rol: 'entrenador', laAtiende: true }, datos, HOY).map((v) => v.nivel);
  assert.deepEqual(van([dato('analisis', { indicacion: null }), dato('operacion')]), ['indicaciones']);
  assert.deepEqual(van([dato('analisis', { indicacion: null })]), []);
});

const mes = { mes: '2026-11', hoy: HOY };
const g = (nombre: string, personas: number, casos: number) => ({ nombre, personas, casos });

const filas = (...grupos: ReturnType<typeof g>[]) => tableroDeDireccion({ ...mes, grupos })!.filas;
test('dirección: ni ninguno, ni pocos, ni casi todos, ni todos', () => {
  const f = (personas: number, casos: number) => filas(g('A', personas, casos))[0];
  assert.equal(f(40, 5).casos, 5);
  for (const casos of [0, 1, 4, 36, 40]) assert.equal(f(40, casos).casos, null, `${casos} de 40`);
  assert.equal(f(40, 35).casos, 35);
  assert.deepEqual(f(6, 0), f(6, 6), '«0 de 6» y «6 de 6» se ven igual');
  assert.deepEqual(f(4, 0), { nombre: 'A', casos: null, personas: null });
  assert.deepEqual(f(5, 0), { nombre: 'A', casos: null, personas: 5 });
});

test('dirección: todo va de cinco en cinco', () => {
  assert.equal(DE_A_CUANTOS, 5);
  assert.deepEqual([[41, 12], [42, 13], [43, 17], [48, 18]].map(([p, c]) => { const f = filas(g('A', p, c))[0]; return [f.personas, f.casos]; }), [[40, 10], [40, 15], [45, 15], [50, 20]]);
});

test('dirección: restar dos meses tiene siempre más de una explicación', () => {
  // El caso del auditor: 10 de 41 y, al mes siguiente, 11 de 42.
  assert.deepEqual(filas(g('A', 41, 10)), filas(g('A', 42, 11)));
  // Por fuerza bruta: entre un mes y el otro entra una persona, con el dato o sin él. Lo que se ve tiene que poder explicarse de las dos maneras.
  const ve2 = (p: number, c: number) => JSON.stringify(filas(g('A', p, c)));
  const par = new Map<string, Set<string>>();
  for (let p = 5; p <= 80; p++) for (let c = 0; c <= p; c++) for (let dp = -6; dp <= 6; dp++) for (let dc = -6; dc <= 6; dc++) {
    if (p + dp < 0 || c + dc < 0 || c + dc > p + dp) continue;
    const k = ve2(p, c) + ve2(p + dp, c + dc);
    par.set(k, (par.get(k) ?? new Set<string>()).add(`${dp}/${dc}`));
  }
  // Solo los pares a los que se llega con una persona de más o de menos: los demás piden cambios más grandes que los que se probaron.
  const deUna = [...par].filter(([, cambios]) => [...cambios].some((x) => x.split('/').every((n) => Math.abs(Number(n)) <= 1)));
  assert.ok(deUna.length > 300);
  for (const [k, cambios] of deUna) {
    assert.ok(cambios.size > 1, k);
    if (cambios.has('1/1')) assert.ok(cambios.has('1/0') || cambios.has('2/1') || cambios.has('0/0'), k);
    assert.ok(new Set([...cambios].map((x) => x.split('/')[1])).size > 1, `cuántos casos cambiaron se sabría: ${k}`);
  }
});

test('dirección: el límite del redondeo, si se sabe que entró una sola persona y nada más cambió', () => {
  let pares = 0;
  let seDeduce = 0;
  for (let p = 20; p < 80; p++)
    for (let c = 5; c <= p - 6; c++) {
      pares++;
      if (filas(g('A', p + 1, c + 1))[0].casos !== filas(g('A', p + 1, c))[0].casos) seDeduce++;
    }
  // Uno de cada cinco. Si alguien cambia la regla, esto dice si mejoró o empeoró.
  assert.ok(Math.abs(seDeduce / pares - 1 / 5) < 0.01, `${seDeduce} de ${pares}`);
});

test('dirección: una persona en dos áreas se cuenta una vez, o no hay total', () => {
  const grupos = [g('A', 100, 20), g('B', 100, 20)];
  const t = (distintas?: { personas: number; casos: number } | null, x = grupos) => tableroDeDireccion({ ...mes, grupos: x, distintas });
  assert.equal(t()!.total, null, 'sumar las filas contaría dos veces a la misma');
  assert.deepEqual(t({ personas: 163, casos: 31 })!.total, { casos: 30, personas: 165 });
  assert.deepEqual(t({ personas: 100, casos: 20 })!.total, { casos: 20, personas: 100 }, 'las mismas personas en las dos áreas');
  assert.deepEqual(t({ personas: 200, casos: 40 })!.total, { casos: 40, personas: 200 }, 'nadie repetido');
  assert.equal(t({ personas: 120, casos: 30 }, [g('A', 100, 27), g('B', 30, 3)])!.total, null, 'con una fila tapada no hay total');
  for (const mal of [{ personas: 201, casos: 31 }, { personas: 99, casos: 31 }, { personas: 163, casos: 41 }, { personas: 163, casos: 19 }, { personas: 150.5, casos: 31 }]) assert.equal(t(mal), null, JSON.stringify(mal));
  assert.equal(t({ personas: 24, casos: 21 }, [g('A', 20, 15), g('B', 18, 12)])!.total, null, 'faltan tres: también se nota');
});

test('dirección: solo meses enteros que ya terminaron, y cuentas que cierran', () => {
  const grupos = [g('A', 40, 12)];
  for (const m of ['2026-12', '2027-01', '2026-13', '2026', '2026-11-05']) assert.equal(tableroDeDireccion({ mes: m, hoy: HOY, grupos }), null, m);
  assert.ok(tableroDeDireccion({ ...mes, grupos }));
  assert.equal(tableroDeDireccion({ mes: '2026-11', hoy: '31/12/2026', grupos }), null);
  assert.equal(tableroDeDireccion({ ...mes, grupos: [g('A', 10, -1)] }), null);
  assert.equal(tableroDeDireccion({ ...mes, grupos: [] }), null);
  assert.equal(tableroDeDireccion({ ...mes, grupos: [g('A', 5, 6)] }), null);
  assert.equal(tableroDeDireccion({ ...mes, grupos: [g('A', 10, 5), g('A', 10, 5)] }), null);
  assert.equal(tableroDeDireccion({ ...mes, grupos: [g('A', 10.5, 5)] }), null);
});

test('dirección: nadie puede sacar por resta lo que está tapado', () => {
  // Por fuerza bruta: se arman todos los casos posibles de dos grupos y se juntan los que se ven igual. Detrás de cada
  // celda tapada tiene que haber al menos dos números distintos.
  const vistos = new Map<string, [Set<number>, Set<number>]>();
  for (const pa of [3, 5, 6, 9, 10, 12]) for (const pb of [3, 5, 6, 9, 10, 12]) for (let a = 0; a <= pa; a++) for (let b = 0; b <= pb; b++) {
    const v = JSON.stringify(tableroDeDireccion({ ...mes, grupos: [g('A', pa, a), g('B', pb, b)] }));
    const s = vistos.get(v) ?? [new Set<number>(), new Set<number>()];
    s[0].add(a);
    s[1].add(b);
    vistos.set(v, s);
  }
  for (const [v, posibles] of vistos) {
    const van = (JSON.parse(v) as { filas: { casos: number | null }[] }).filas;
    van.forEach((_, i) => assert.ok(posibles[i].size >= 2, v));
    for (const f of van) assert.ok(f.casos === null || f.casos >= GRUPO_MINIMO);
  }
});