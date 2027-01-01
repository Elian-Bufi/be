import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AREAS_MEDICAS, FRASES, GRUPO_MINIMO, loQueVeDeTodo, queVe, tableroDeDireccion, type ClaseDeDato, type DatoDelEquipo, type Indicacion, type LoQueVe, type Rol } from './quien-ve';

const HOY = '2026-12-31';
const CLASES: readonly ClaseDeDato[] = ['analisis', 'medida', 'remedio', 'alergia', 'operacion', 'imagen', 'consulta', 'vida'];
const SECRETO = 'artritis reumatoidea, creatinina 1,24, metotrexato';
const TODAS = Object.keys(FRASES) as (keyof typeof FRASES)[];
const INDICACION: Indicacion = { frases: TODAS, firma: { nombre: 'Pablo Rey', area: 'traumatologia' }, desde: '2026-12-01', hasta: '2027-02-10' };
const dato = (clase: ClaseDeDato, mas: Partial<DatoDelEquipo> = {}): DatoDelEquipo => ({ id: 'x', clase, titulo: SECRETO, detalle: SECRETO, parte: { farmacia: 'parte', enfermeria: 'parte', kinesiologia: 'parte' }, indicacion: INDICACION, ...mas });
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
});

test('una indicación vencida, sin empezar, sin fecha o sin firma de un médico no sale', () => {
  const con = (i: object, hoy = HOY) => ve('entrenador', dato('operacion', { indicacion: { ...INDICACION, ...i } }), hoy).nivel;
  assert.equal(con({}, '2027-02-10'), 'indicaciones', 'el último día vale');
  assert.equal(con({}, '2027-02-11'), 'nada');
  assert.equal(con({}, '2026-11-30'), 'nada');
  assert.equal(con({ hasta: '' }), 'nada');
  assert.equal(con({ firma: { nombre: 'X', area: 'entrenador' } }), 'nada');
  assert.equal(con({ frases: ['no-existe', 'toString'] }), 'nada');
});

test('quien no la atiende no ve nada, sea quien sea', () => {
  for (const rol of [...AREAS_MEDICAS, 'farmacia', 'laboratorio', 'enfermeria', 'kinesiologia', 'nutricion', 'entrenador', 'direccion'] as const)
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
  for (const rol of ['farmacia', 'laboratorio', 'enfermeria', 'kinesiologia', 'nutricion', 'entrenador'] as const) assert.deepEqual(ve(rol, dato('vida')), { nivel: 'nada' });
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
  assert.equal(loQueVeDeTodo({ rol: 'entrenador', laAtiende: true }, [dato('analisis', { indicacion: null }), dato('operacion')], HOY).length, 1);
});

const mes = { mes: '2026-11', hoy: HOY };
const g = (nombre: string, personas: number, casos: number) => ({ nombre, personas, casos });

test('dirección: ni pocos, ni casi todos, ni todos', () => {
  const f = (personas: number, casos: number) => tableroDeDireccion({ ...mes, grupos: [g('A', personas, casos)] })!.filas[0];
  assert.equal(f(40, 5).casos, 5);
  assert.equal(f(40, 0).casos, 0);
  assert.equal(f(40, 4).casos, null);
  assert.equal(f(40, 1).casos, null);
  assert.equal(f(40, 36).casos, null, 'que falten cuatro también los señala');
  assert.equal(f(40, 35).casos, 35);
  assert.equal(f(40, 40).casos, null, 'si lo tienen todos, se sabe de cada uno');
  assert.deepEqual(f(4, 0), { nombre: 'A', casos: null, personas: null });
});

test('dirección: con una fila tapada no hay total', () => {
  assert.equal(tableroDeDireccion({ ...mes, grupos: [g('A', 40, 12), g('B', 30, 3)] })!.total, null);
  assert.deepEqual(tableroDeDireccion({ ...mes, grupos: [g('A', 40, 12), g('B', 30, 6)] })!.total, { casos: 18, personas: 70 });
});

test('dirección: solo meses enteros que ya terminaron, y cuentas que cierran', () => {
  const grupos = [g('A', 40, 12)];
  for (const m of ['2026-12', '2027-01', '2026-13', '2026', '2026-11-05']) assert.equal(tableroDeDireccion({ mes: m, hoy: HOY, grupos }), null, m);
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
    const filas = (JSON.parse(v) as { filas: { casos: number | null }[] }).filas;
    filas.forEach((f, i) => assert.ok(f.casos !== null || posibles[i].size >= 2, v));
    for (const f of filas) assert.ok(f.casos === null || f.casos === 0 || f.casos >= GRUPO_MINIMO);
  }
});