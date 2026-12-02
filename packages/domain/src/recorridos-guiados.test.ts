/**
 * DL-195 · Recorridos guiados (WP-RECORRIDOS-GUIADOS §6): TEST-GUI-001 a 010, la lógica de los pasos (qué paso existe,
 * moverse, «Paso n de m»), el estado visto u omitido (cuándo aparece solo, el respaldo del navegador), dónde va el cartel
 * y los textos (cortos, sin términos prohibidos, con los nombres de la pantalla).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { terminosProhibidosDeEntrenamientoEn } from './copy-entrenamiento';
import { terminosProhibidosDeFuerzaEn } from './estimacion-de-fuerza';
import {
  anclaDelPaso,
  apareceSolo,
  claveDelRespaldo,
  COPY_RECORRIDOS_GUIADOS,
  DEFINICIONES_DE_RECORRIDOS,
  desplazamientoDelPaso,
  huecoDe,
  leerRespaldo,
  MarcarRecorridoRequestSchema,
  moverse,
  pasosPresentes,
  pendientesDeMandar,
  RECORRIDO_DEL_EDITOR_DE_ENTRENAMIENTO as E,
  RECORRIDO_DEL_EDITOR_DE_NUTRICION as N,
  RECORRIDO_DEL_ESPACIO_PROFESIONAL as EP,
  RECORRIDO_DE_LA_FICHA as F,
  RECORRIDO_DEL_RESUMEN_DE_NUTRICION as RN,
  RECORRIDO_DEL_RESUMEN_DE_ENTRENAMIENTO as RE,
  RECORRIDO_DE_LAS_TOMAS as T,
  RECORRIDOS_GUIADOS,
  RecorridosVistosResponseSchema,
  seVeEntero,
  ubicarCartel,
  unirVistos,
  type RectEnPantalla,
} from './recorridos-guiados';

const todas = (lista: readonly string[]) => (a: string) => lista.includes(a);

test('TEST-GUI-001 · un paso sin ancla en la pantalla se saltea, y «Paso n de m» cuenta solo los que están', () => {
  const sinEjercicio = pasosPresentes(E.pasos, todas(['sesiones', 'agregar-bloque', 'esfuerzo', 'agregar-ejercicio', 'revisar-y-activar']));
  assert.deepEqual(
    sinEjercicio.map((p) => p.id),
    ['sesiones', 'bloques', 'esfuerzo', 'catalogo', 'revisar'],
  );
  assert.equal(COPY_RECORRIDOS_GUIADOS.pasoDe(2, sinEjercicio.length), 'Paso 2 de 5');
  assert.deepEqual(pasosPresentes(E.pasos, () => false), []);
});

test('TEST-GUI-002 · un paso ilumina su primera ancla presente: el bloque si hay, si no «Agregar bloque»', () => {
  const bloques = E.pasos.find((p) => p.id === 'bloques')!;
  assert.equal(anclaDelPaso(bloques, todas(['bloque', 'agregar-bloque'])), 'bloque');
  assert.equal(anclaDelPaso(bloques, todas(['agregar-bloque'])), 'agregar-bloque');
  assert.equal(anclaDelPaso(bloques, todas([])), null);
  const rangos = N.pasos.find((p) => p.id === 'rangos-y-totales')!;
  assert.equal(anclaDelPaso(rangos, todas(['panel-de-nutricion'])), 'panel-de-nutricion');
});

test('TEST-GUI-003 · moverse: «Siguiente» avanza y después del último termina; «Anterior» no baja del primero', () => {
  assert.deepEqual(moverse(0, 3, 'siguiente'), { tipo: 'paso', indice: 1 });
  assert.deepEqual(moverse(2, 3, 'siguiente'), { tipo: 'fin' });
  assert.deepEqual(moverse(2, 3, 'anterior'), { tipo: 'paso', indice: 1 });
  assert.deepEqual(moverse(0, 3, 'anterior'), { tipo: 'paso', indice: 0 });
  assert.deepEqual(moverse(0, 0, 'siguiente'), { tipo: 'fin' });
  // Un índice fuera de rango (los pasos cambiaron) se acota antes de moverse.
  assert.deepEqual(moverse(9, 3, 'anterior'), { tipo: 'paso', indice: 1 });
});

test('TEST-GUI-004 · aparece solo la primera vez: nunca mientras se lee, y nunca si se vio o se omitió', () => {
  assert.equal(apareceSolo({ estado: 'leyendo' }, 'training-plan-editor'), false);
  assert.equal(apareceSolo({ estado: 'listo', vistos: [], deLaApi: true }, 'training-plan-editor'), true);
  assert.equal(apareceSolo({ estado: 'listo', vistos: ['training-plan-editor'], deLaApi: true }, 'training-plan-editor'), false);
  // Cada interfaz tiene el suyo: haber visto el de Entrenamiento no apaga el de Nutrición.
  assert.equal(apareceSolo({ estado: 'listo', vistos: ['training-plan-editor'], deLaApi: false }, 'nutrition-plan-editor'), true);
});

test('TEST-GUI-005 · el respaldo del navegador: por usuario, se une con la API y lo que falta se le manda', () => {
  assert.equal(claveDelRespaldo('id-1'), 'be:recorridos-vistos:id-1');
  assert.notEqual(claveDelRespaldo('id-1'), claveDelRespaldo('id-2'));
  assert.deepEqual(leerRespaldo('["nutrition-plan-editor","otro",3]'), ['nutrition-plan-editor']);
  assert.deepEqual(leerRespaldo('no es json'), []);
  assert.deepEqual(leerRespaldo(null), []);
  assert.deepEqual(leerRespaldo('{"a":1}'), []);
  assert.deepEqual(unirVistos(['training-plan-editor'], ['nutrition-plan-editor', 'training-plan-editor']), ['training-plan-editor', 'nutrition-plan-editor']);
  assert.deepEqual(pendientesDeMandar(['training-plan-editor'], ['nutrition-plan-editor', 'training-plan-editor']), ['nutrition-plan-editor']);
});

test('TEST-GUI-006 · el contrato: solo los recorridos que existen y los dos estados, sin campos de más', () => {
  assert.deepEqual([...RECORRIDOS_GUIADOS], ['training-plan-editor', 'nutrition-plan-editor', 'pro-workspace', 'advisee-record', 'nutrition-summary', 'training-summary', 'anthropometry-summary']);
  // Los siete pasan por la ruta y por el CHECK de la base (`^[a-z][a-z0-9-]{0,62}$`, GUI-D05).
  for (const r of RECORRIDOS_GUIADOS) {
    assert.match(r, /^[a-z][a-z0-9-]{0,62}$/, r);
    assert.ok(RecorridosVistosResponseSchema.safeParse({ data: [{ tourId: r, state: 'SEEN', updatedAt: '2026-12-01T12:00:00.000Z' }] }).success, r);
  }
  assert.ok(MarcarRecorridoRequestSchema.safeParse({ state: 'SKIPPED' }).success);
  assert.ok(!MarcarRecorridoRequestSchema.safeParse({ state: 'DONE' }).success);
  assert.ok(!MarcarRecorridoRequestSchema.safeParse({ state: 'SEEN', identityId: 'x' }).success);
  assert.ok(RecorridosVistosResponseSchema.safeParse({ data: [{ tourId: 'training-plan-editor', state: 'SEEN', updatedAt: '2026-11-23T12:00:00.000Z' }] }).success);
  assert.ok(!RecorridosVistosResponseSchema.safeParse({ data: [{ tourId: 'otro', state: 'SEEN', updatedAt: '2026-11-23T12:00:00.000Z' }] }).success);
});

const VENTANA = { ancho: 1280, alto: 800 };
const CARTEL = { ancho: 360, alto: 200 };
const seTocan = (a: RectEnPantalla, b: RectEnPantalla) => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;

test('TEST-GUI-007 · el cartel va al lado del hueco, sin taparlo y adentro de la ventana', () => {
  const casos: [RectEnPantalla, string][] = [
    [{ top: 100, left: 100, width: 300, height: 80 }, 'abajo'],
    [{ top: 600, left: 100, width: 300, height: 120 }, 'arriba'],
    [{ top: 20, left: 20, width: 400, height: 760 }, 'derecha'],
    [{ top: 20, left: 860, width: 400, height: 760 }, 'izquierda'],
  ];
  for (const [hueco, lado] of casos) {
    const u = ubicarCartel(hueco, CARTEL, VENTANA);
    assert.equal(u.lado, lado);
    const cartel = { top: u.top, left: u.left, width: CARTEL.ancho, height: CARTEL.alto };
    assert.ok(!seTocan(cartel, hueco), `${lado}: el cartel tapa el hueco`);
    assert.ok(u.left >= 12 && u.left + CARTEL.ancho <= VENTANA.ancho - 12, `${lado}: se sale de costado`);
    assert.ok(u.top >= 12 && u.top + CARTEL.alto <= VENTANA.alto - 12, `${lado}: se sale de alto`);
  }
  // Un hueco que ocupa toda la ventana: el cartel va encima, abajo a la derecha, adentro de la ventana.
  const todo = ubicarCartel({ top: 0, left: 0, width: 1280, height: 800 }, CARTEL, VENTANA);
  assert.deepEqual(todo, { top: 800 - 200 - 12, left: 1280 - 360 - 12, lado: 'encima' });
});

test('TEST-GUI-008 · el hueco lleva un margen y no sale de la ventana; un elemento cortado se desplaza antes', () => {
  assert.deepEqual(huecoDe({ top: 100, left: 100, width: 50, height: 20 }, VENTANA), { top: 92, left: 92, width: 66, height: 36 });
  assert.deepEqual(huecoDe({ top: -40, left: 0, width: 50, height: 60 }, VENTANA), { top: 0, left: 0, width: 58, height: 28 });
  assert.equal(seVeEntero({ top: 10, left: 10, width: 100, height: 100 }, VENTANA), true);
  assert.equal(seVeEntero({ top: 760, left: 10, width: 100, height: 100 }, VENTANA), false);
});

test('TEST-GUI-028 · una sección más alta que la ventana: su borde de arriba queda debajo del cartel, que va arriba y no tapa su tabla', () => {
  // Lo que pasaba a 1280 × 800 en «Qué cambió esta semana»: la sección, desde arriba de todo, y el cartel encima.
  const seccion = { left: 40, width: 1200, height: 1400 };
  assert.equal(ubicarCartel(huecoDe({ ...seccion, top: 0 }, VENTANA), CARTEL, VENTANA).lado, 'encima');
  // Ahora: la sección se lleva hasta justo debajo del lugar del cartel.
  const destino = desplazamientoDelPaso(seccion.height, CARTEL, VENTANA);
  assert.deepEqual(destino, { tipo: 'en', top: 200 + 24 + 8 + 8 });
  const top = destino.tipo === 'en' ? destino.top : 0;
  const hueco = huecoDe({ ...seccion, top }, VENTANA);
  const u = ubicarCartel(hueco, CARTEL, VENTANA);
  assert.equal(u.lado, 'arriba');
  assert.ok(!seTocan({ top: u.top, left: u.left, width: CARTEL.ancho, height: CARTEL.alto }, hueco), 'el cartel no tapa la sección');
  assert.ok(u.top >= 12, 'el cartel entra en la ventana');
  // Con unos píxeles de menos en el desplazamiento (medio píxel, un renglón más en el cartel), sigue yendo arriba.
  assert.equal(ubicarCartel(huecoDe({ ...seccion, top: top - 5 }, VENTANA), CARTEL, VENTANA).lado, 'arriba');
  // Lo que entra al centro con lugar para el cartel va al centro, como siempre.
  assert.deepEqual(desplazamientoDelPaso(300, CARTEL, VENTANA), { tipo: 'centro' });
  // Un elemento que entra pero no deja lugar al cartel al centro: también debajo del cartel.
  assert.equal(desplazamientoDelPaso(500, CARTEL, VENTANA).tipo, 'en');
  // Con un cartel de más de media ventana, arriba de todo (el único caso en que el cartel va encima).
  assert.deepEqual(desplazamientoDelPaso(1400, { ancho: 360, alto: 420 }, VENTANA), { tipo: 'arriba' });
});

test('TEST-GUI-009 · los textos son cortos, sin términos prohibidos, y en Entrenamiento nunca «volumen»', () => {
  const prohibidos = ['cumplimiento', 'adherencia', 'racha', 'puntaje', 'asesorado', 'estación', 'volumen'];
  for (const d of Object.values(DEFINICIONES_DE_RECORRIDOS)) {
    // Los editores tienen seis; la presentación de la primera vez, de cuatro a seis por pantalla (Dirección, 1/12).
    assert.ok(d.pasos.length >= 4 && d.pasos.length <= 7, `${d.id}: cantidad de pasos`);
    for (const p of d.pasos) {
      const texto = `${p.titulo} ${p.texto}`.toLowerCase();
      for (const x of prohibidos) assert.ok(!texto.includes(x), `${d.id}/${p.id}: «${x}»`);
      assert.ok(!texto.includes('%'), `${d.id}/${p.id}: un % sin base`);
      assert.ok(p.texto.length <= 200, `${d.id}/${p.id}: el texto es largo (${p.texto.length})`);
      assert.ok(p.titulo.length <= 40, `${d.id}/${p.id}: el título es largo`);
      assert.ok(p.anclas.length > 0);
    }
  }
  for (const p of [...E.pasos, ...RE.pasos]) assert.deepEqual(terminosProhibidosDeEntrenamientoEn(`${p.titulo} ${p.texto}`), [], p.id);
});

test('TEST-GUI-010 · los pasos pedidos, en orden y con los nombres de la pantalla', () => {
  assert.deepEqual(
    E.pasos.map((p) => p.id),
    ['sesiones', 'bloques', 'ejercicio', 'esfuerzo', 'catalogo', 'revisar'],
  );
  assert.deepEqual(
    N.pasos.map((p) => p.id),
    ['dias-tipo', 'opciones', 'reparto', 'rangos-y-totales', 'recetas', 'revisar'],
  );
  const textoDe = (d: typeof E) => d.pasos.map((p) => `${p.titulo} ${p.texto}`).join(' ');
  for (const nombre of ['«Nueva sesión»', '«Días de la semana»', '«Seguido»', '«En vueltas»', 'La intensidad del plan', 'Agregar ejercicios', 'Revisar y activar…', '«Común»']) assert.ok(textoDe(E).includes(nombre), nombre);
  for (const nombre of ['Días tipo', 'Reparto por comida', 'Rangos y totales', '«Opción de receta»', 'Recetario de BE', 'Revisar y activar…']) assert.ok(textoDe(N).includes(nombre), nombre);
});

test('TEST-GUI-024 · una definición por recorrido, con su mismo identificador, y pasos y anclas sin repetir', () => {
  assert.deepEqual(Object.keys(DEFINICIONES_DE_RECORRIDOS).sort(), [...RECORRIDOS_GUIADOS].sort());
  const nombres = new Set<string>();
  for (const [id, d] of Object.entries(DEFINICIONES_DE_RECORRIDOS)) {
    assert.equal(d.id, id);
    assert.ok(d.nombre.startsWith('Recorrido de'), `${id}: el nombre para el lector de pantalla`);
    assert.ok(!nombres.has(d.nombre), `${id}: nombre repetido`);
    nombres.add(d.nombre);
    const ids = d.pasos.map((p) => p.id);
    assert.equal(new Set(ids).size, ids.length, `${id}: pasos repetidos`);
    for (const p of d.pasos) {
      assert.equal(new Set(p.anclas).size, p.anclas.length, `${id}/${p.id}: anclas repetidas`);
      for (const a of p.anclas) assert.match(a, /^[a-z][a-z0-9-]*$/, `${id}/${p.id}: ancla «${a}»`);
      assert.match(p.texto, /[.…]$/, `${id}/${p.id}: el texto termina en punto`);
      // La presentación de la primera vez: una o dos frases por paso (los lee también un tutor de tesis).
      if (!id.endsWith('-editor')) assert.ok((p.texto.match(/[.?!](\s|$)/g) ?? []).length <= 2, `${id}/${p.id}: más de dos frases`);
    }
  }
  // El último paso dice dónde se vuelve a ver, y eso vale para cualquier pantalla con su botón, no solo para un editor.
  assert.match(COPY_RECORRIDOS_GUIADOS.dondeVolver, /«Ver el recorrido»/);
  assert.doesNotMatch(COPY_RECORRIDOS_GUIADOS.dondeVolver, /editor/);
});

test('TEST-GUI-025 · la presentación de la primera vez: del Espacio profesional al Resumen de cada área, con los nombres de la pantalla', () => {
  const ids = (d: typeof EP) => d.pasos.map((p) => p.id);
  assert.deepEqual(ids(EP), ['te-toca', 'esperan', 'personas', 'invitar', 'novedades', 'herramientas']);
  assert.deepEqual(ids(F), ['persona', 'acceso', 'vistas', 'areas', 'indicadores']);
  assert.deepEqual(ids(RN), ['pendientes', 'estado', 'registros', 'que-cambio', 'objetivo', 'ultima-toma', 'semana']);
  assert.deepEqual(ids(RE), ['pendientes', 'estado', 'lo-que-conto', 'por-ejercicio', 'semanas', 'por-musculo', 'objetivo']);
  assert.deepEqual(ids(T), ['tomas', 'preparar', 'toma', 'silueta', 'secciones', 'contexto']);
  const textoDe = (d: typeof EP) => d.pasos.map((p) => `${p.titulo} ${p.texto}`).join(' ');
  const nombres: readonly [typeof EP, readonly string[]][] = [
    [EP, ['Te toca a vos', 'Esperan respuesta', 'Las personas que acompañás', '«Invitar a alguien nuevo»', 'Novedades', '«Plantillas y habituales»', '«Mis recetas»', '«Mis ejercicios»']],
    [F, ['Acceso actual', '«Resumen»', '«Patrones»', '«Línea de tiempo»', '«Analizar»', '«Pedir información»', '«Más»', 'Indicadores', '«Elegir indicadores»']],
    [RN, ['Pendientes', 'Estado del seguimiento', 'Registros, últimos 7 días', '«Ver en la ficha»', 'Qué cambió esta semana', 'Lo que contó', 'Objetivo', 'Última toma', 'Los últimos 7 días']],
    [RE, ['Pendientes', 'Estado del seguimiento', 'Lo que contó', 'Qué cambió esta semana, por ejercicio', '«Historial»', 'Las últimas 4 semanas', '«Ver registros»', 'Series efectivas por músculo', 'Objetivo vigente y evaluaciones']],
    [T, ['Tomas', 'Preparar una toma', 'En el cuerpo', '«Evolución»', '«Composición corporal»', '«Lámina»', 'Alt + C']],
  ];
  for (const [d, lista] of nombres) for (const n of lista) assert.ok(textoDe(d).includes(n), `${d.id}: ${n}`);
  // Lo indicado frente a lo registrado se ubica, no se resta ni se califica.
  for (const d of [RN, RE]) assert.doesNotMatch(textoDe(d), /\b(bien|mal|cumpli|logr|falt[óo]|mejor[óo]|empeor|volumen)/i, d.id);
  // El Resumen de Entrenamiento pasa la guardia de Entrenamiento y la de fuerza (el 1RM estimado).
  assert.deepEqual(terminosProhibidosDeEntrenamientoEn(textoDe(RE)), []);
  assert.deepEqual(terminosProhibidosDeFuerzaEn(textoDe(RE)), []);
});
