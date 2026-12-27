/**
 * El retorno después del login del website (`apps/web/src/lib/copy.ts`, 10-B01:1146-1189): solo rutas propias conocidas,
 * con el identificador de la ruta con forma de UUID. «Mis recetas» (DL-119) vuelve a la receta abierta con `?receta=`.
 * Desde DL-147, cuando la sesión vence, también vuelve a la misma vista y al mismo período, y nada más.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

const { destinoSeguro, inicioPropio, retornoDeLaPagina } = await import('../apps/web/src/lib/copy.ts');

test('DL-147: el retorno de la página conserva la ruta, el id, la vista y el período, y descarta lo demás', () => {
  const id = '0b6a7f52-3c1d-4e8f-9a2b-5c6d7e8f9a01';
  // Con la barra final del export estático y con parámetros que no se conservan (una métrica, la fecha elegida).
  assert.equal(retornoDeLaPagina('/pro/advisees/', `?id=${id}&vista=analizar&p=30&m=peso&f=2026-10-01`, '/pro'), `/pro/advisees?id=${id}&vista=analizar&p=30`);
  // Una vista que no se retoma (un pedido a medio armar) cae en el retorno que pidió la página.
  assert.equal(retornoDeLaPagina('/pro/advisees/forms/', `?id=${id}&vista=pedir`, `/pro/advisees/forms?id=${id}`), `/pro/advisees/forms?id=${id}`);
  // Una ruta sin forma conocida, también.
  assert.equal(retornoDeLaPagina('/pro/guia/', '', '/pro'), '/pro');
  assert.equal(retornoDeLaPagina('/account/', '', '/account'), '/account');
  // DL-211: el Inicio de la persona vuelve a sí mismo, y Cuenta sigue volviendo a Cuenta.
  assert.equal(retornoDeLaPagina('/account/home/', '', '/account'), '/account/home');
});

const UUID = '0b6a7f52-3c1d-4e8f-9a2b-5c6d7e8f9a01';

test('las rutas propias conocidas vuelven tal cual, también Plantillas y Mis recetas', () => {
  for (const ruta of ['/account/home', '/account', '/account/relationships', '/account/privacy', '/pro', '/pro/templates', '/pro/recipes', '/pro/exercises']) assert.equal(destinoSeguro(ruta), ruta);
  assert.equal(destinoSeguro(null), '/account/home');
});

test('una receta abierta vuelve con su identificador, y un asesorado con el suyo', () => {
  assert.equal(destinoSeguro(`/pro/recipes?receta=${UUID}`), `/pro/recipes?receta=${UUID}`);
  // DL-191: el Recetario de BE, la lista y una receta abierta.
  assert.equal(destinoSeguro('/pro/recipes?vista=recetario'), '/pro/recipes?vista=recetario');
  assert.equal(destinoSeguro(`/pro/recipes?vista=recetario&receta=${UUID}`), `/pro/recipes?receta=${UUID}&vista=recetario`);
  assert.equal(destinoSeguro(`/pro/recipes?receta=${UUID}&vista=otra`), '/account/home');
  // La pestaña Entrenamiento de un asesorado (WP-ENTRENAMIENTO-SERIES): faltaba, y el login volvía a Cuenta.
  assert.equal(destinoSeguro(`/pro/advisees/training?id=${UUID}`), `/pro/advisees/training?id=${UUID}`);
  assert.equal(destinoSeguro(`/pro/advisees/nutrition?id=${UUID}`), `/pro/advisees/nutrition?id=${UUID}`);
  // Las otras dos pestañas de área. Información faltaba (WP-ESCRITORIO-AREAS, parte 4): quien iniciaba sesión desde ahí
  // volvía a Cuenta.
  assert.equal(destinoSeguro(`/pro/advisees/anthropometry?id=${UUID}`), `/pro/advisees/anthropometry?id=${UUID}`);
  assert.equal(destinoSeguro(`/pro/advisees/forms?id=${UUID}`), `/pro/advisees/forms?id=${UUID}`);
});

test('DL-147: vuelve a la misma vista y al mismo período, con valores de forma conocida', () => {
  assert.equal(destinoSeguro(`/pro/advisees/nutrition?id=${UUID}&vista=plan`), `/pro/advisees/nutrition?id=${UUID}&vista=plan`);
  assert.equal(destinoSeguro(`/pro/advisees?id=${UUID}&vista=analizar&p=90`), `/pro/advisees?id=${UUID}&vista=analizar&p=90`);
  assert.equal(destinoSeguro(`/pro/advisees?id=${UUID}&desde=2026-07-01&hasta=2026-10-19&vista=linea`), `/pro/advisees?id=${UUID}&vista=linea&desde=2026-07-01&hasta=2026-10-19`);
  assert.equal(destinoSeguro(`/pro/advisees/training?vista=ejecuciones&id=${UUID}`), `/pro/advisees/training?id=${UUID}&vista=ejecuciones`);
});

test('DL-211: cualquier otra cosa vuelve al Inicio de la persona, no a Cuenta', () => {
  for (const valor of [
    `/pro/recipes?id=${UUID}`,
    `/pro/recipes?receta=${UUID}&nueva=1`,
    '/pro/recipes?receta=no-es-un-uuid',
    '/pro/recipes?nueva=1',
    `/pro/advisees/nutrition?receta=${UUID}`,
    `/pro/advisees/nutrition?id=${UUID}&vista=lamina`,
    `/pro/advisees?id=${UUID}&vista=analizar&q=dolor`,
    `/pro/advisees?id=${UUID}&p=14`,
    `/pro/advisees?id=${UUID}&desde=2026-10-01`,
    `/pro/advisees?id=${UUID}&desde=1-10-2026&hasta=2026-10-19`,
    `/pro/advisees?id=${UUID}&id=${UUID}`,
    // Un pedido de información a medio armar no se retoma después de iniciar sesión: se vuelve a las solicitudes.
    `/pro/advisees/forms?id=${UUID}&vista=pedir`,
    `//otro.example/pro?id=${UUID}`,
    'https://otro.example/account',
    `/pro/recipes/../account?receta=${UUID}`,
    '/desconocida',
  ]) {
    assert.equal(destinoSeguro(valor), '/account/home', valor);
  }
});

test('la versión nueva: vuelve a la plantilla abierta, tuya o de BE, y del editor a la versión de la que se salió', () => {
  assert.equal(destinoSeguro(`/nuevo/plantillas?plantilla=${UUID}`), `/nuevo/plantillas?plantilla=${UUID}`);
  assert.equal(destinoSeguro('/nuevo/plantillas?be=BE-TORSO-PIERNA'), '/nuevo/plantillas?be=BE-TORSO-PIERNA');
  // La fase y la sesión que se miraban no se conservan: se vuelve a la misma plantilla.
  assert.equal(retornoDeLaPagina('/nuevo/plantillas/', '?be=BE-TORSO-PIERNA&fase=f0&sesion=2', '/nuevo/plantillas'), '/nuevo/plantillas?be=BE-TORSO-PIERNA');
  assert.equal(retornoDeLaPagina('/nuevo/plantillas/', `?plantilla=${UUID}&sesion=2`, '/nuevo/plantillas'), `/nuevo/plantillas?plantilla=${UUID}`);
  const editor = `/pro/templates/training?preparacion=${UUID}`;
  assert.equal(destinoSeguro(editor), editor);
  assert.equal(destinoSeguro(`${editor}&volver=nuevo`), `${editor}&volver=nuevo`);
  assert.equal(retornoDeLaPagina('/pro/templates/training/', `?preparacion=${UUID}&volver=nuevo&fase=f0`, `${editor}&volver=nuevo`), `${editor}&volver=nuevo`);
  for (const valor of ['/nuevo/plantillas?be=be-torso', '/nuevo/plantillas?be=BE-', '/nuevo/plantillas?be=BE-TORSO&otro=1', '/nuevo/plantillas/comidas?be=BE-TORSO', '/pro/templates?be=BE-TORSO', `${editor}&volver=otra`, `/pro/advisees?id=${UUID}&volver=nuevo`]) assert.equal(destinoSeguro(valor), '/account/home', valor);
});

test('la versión nueva: vuelve al ejercicio abierto, sin los filtros con los que se lo miraba', () => {
  assert.equal(destinoSeguro('/nuevo/ejercicios'), '/nuevo/ejercicios');
  assert.equal(destinoSeguro(`/nuevo/ejercicios?ejercicio=${UUID}`), `/nuevo/ejercicios?ejercicio=${UUID}`);
  assert.equal(retornoDeLaPagina('/nuevo/ejercicios/', `?de=tuyos&musculos=dorsal&ejercicio=${UUID}`, '/nuevo/ejercicios'), `/nuevo/ejercicios?ejercicio=${UUID}`);
  assert.equal(retornoDeLaPagina('/nuevo/ejercicios/', '?musculos=dorsal', '/nuevo/ejercicios'), '/nuevo/ejercicios');
  for (const valor of ['/nuevo/ejercicios?ejercicio=inventado', `/nuevo/ejercicios?plantilla=${UUID}`, `/nuevo/plantillas?ejercicio=${UUID}`, `/pro/exercises?ejercicio=${UUID}`]) assert.equal(destinoSeguro(valor), '/account/home', valor);
});

test('la versión nueva: vuelve al alimento abierto, sin la zona ni los grupos con los que se lo miraba', () => {
  assert.equal(destinoSeguro('/nuevo/alimentos'), '/nuevo/alimentos');
  assert.equal(destinoSeguro(`/nuevo/alimentos?alimento=${UUID}`), `/nuevo/alimentos?alimento=${UUID}`);
  assert.equal(retornoDeLaPagina('/nuevo/alimentos/', `?ver=grasas&kcal=100-200&grupo=legumbres&alimento=${UUID}`, '/nuevo/alimentos'), `/nuevo/alimentos?alimento=${UUID}`);
  assert.equal(retornoDeLaPagina('/nuevo/alimentos/', '?ver=grasas&kcal=100-200', '/nuevo/alimentos'), '/nuevo/alimentos');
  for (const valor of ['/nuevo/alimentos?alimento=inventado', `/nuevo/alimentos?ejercicio=${UUID}`, `/nuevo/ejercicios?alimento=${UUID}`, `/pro/foods?alimento=${UUID}`]) assert.equal(destinoSeguro(valor), '/account/home', valor);
});

test('la versión nueva: vuelve a la receta abierta, sin la zona ni los ingredientes con los que se la miraba', () => {
  assert.equal(destinoSeguro('/nuevo/recetas'), '/nuevo/recetas');
  assert.equal(destinoSeguro(`/nuevo/recetas?receta=${UUID}`), `/nuevo/recetas?receta=${UUID}`);
  assert.equal(retornoDeLaPagina('/nuevo/recetas/', `?ver=grasas&kcal=300-500&con=${UUID}&receta=${UUID}`, '/nuevo/recetas'), `/nuevo/recetas?receta=${UUID}`);
  assert.equal(retornoDeLaPagina('/nuevo/recetas/', '?ver=grasas&kcal=300-500', '/nuevo/recetas'), '/nuevo/recetas');
  for (const valor of ['/nuevo/recetas?receta=inventada', `/nuevo/recetas?alimento=${UUID}`, `/nuevo/alimentos?receta=${UUID}`, `/nuevo/recetas?receta=${UUID}&nueva=1`]) assert.equal(destinoSeguro(valor), '/account/home', valor);
});

test('la versión nueva: vuelve a la persona abierta, sin lo que se filtraba', () => {
  assert.equal(destinoSeguro('/nuevo/semana'), '/nuevo/semana');
  assert.equal(destinoSeguro(`/nuevo/semana?persona=${UUID}`), `/nuevo/semana?persona=${UUID}`);
  assert.equal(retornoDeLaPagina('/nuevo/semana/', `?ver=lista&area=nutricion&persona=${UUID}`, '/nuevo/semana'), `/nuevo/semana?persona=${UUID}`);
  assert.equal(retornoDeLaPagina('/nuevo/semana/', '?ver=lista&area=nutricion', '/nuevo/semana'), '/nuevo/semana');
  for (const valor of ['/nuevo/novedades', '/nuevo/cuenta', '/nuevo/ayuda']) assert.equal(destinoSeguro(valor), valor);
  for (const valor of ['/nuevo/semana?persona=ana', `/nuevo/semana?id=${UUID}`, `/nuevo/novedades?persona=${UUID}`]) assert.equal(destinoSeguro(valor), '/account/home', valor);
  assert.equal(destinoSeguro('/nuevo/personas'), '/nuevo/personas');
  assert.equal(destinoSeguro(`/nuevo/personas?persona=${UUID}`), `/nuevo/personas?persona=${UUID}`);
  assert.equal(retornoDeLaPagina('/nuevo/personas/', `?area=nutricion&que=vencida&persona=${UUID}`, '/nuevo/personas'), `/nuevo/personas?persona=${UUID}`);
  assert.equal(retornoDeLaPagina('/nuevo/personas/', '?area=nutricion&que=vencida', '/nuevo/personas'), '/nuevo/personas');
  assert.equal(retornoDeLaPagina('/pro/advisees/', `?id=${UUID}&persona=${UUID}`, '/pro'), `/pro/advisees?id=${UUID}`, 'en otra ruta ese nombre no dice nada');
  for (const valor of ['/nuevo/personas?persona=ana', `/nuevo/personas?receta=${UUID}`, `/nuevo/personas?persona=${UUID}&area=nutricion`]) assert.equal(destinoSeguro(valor), '/account/home', valor);
});

test('la versión nueva: vuelve a la ficha, a la misma pestaña y a la misma vista', () => {
  const ficha = '/nuevo/personas/ficha';
  for (const valor of [`${ficha}?id=${UUID}`, `${ficha}/nutricion?id=${UUID}&vista=plan`, `${ficha}/entrenamiento?id=${UUID}&vista=trabajo`, `${ficha}/antropometria?id=${UUID}&vista=fotos`, `${ficha}/revisiones?id=${UUID}&vista=bitacora`, `${ficha}?id=${UUID}&desde=2026-10-01&hasta=2026-12-20`]) assert.equal(destinoSeguro(valor), valor);
  assert.equal(retornoDeLaPagina(`${ficha}/nutricion/`, `?id=${UUID}&vista=registros&dia=2026-12-20`, ficha), `${ficha}/nutricion?id=${UUID}&vista=registros`);
  assert.equal(retornoDeLaPagina('/nuevo/mesa/comidas/', `?id=${UUID}&plan=${UUID}`, '/nuevo/personas'), `/nuevo/mesa/comidas?id=${UUID}`, 'la mesa sigue el borrador de esa persona');
  for (const valor of [ficha, `${ficha}?id=carolina`, `${ficha}?persona=${UUID}`, `${ficha}/nutricion?id=${UUID}&vista=inventada`, `${ficha}/recetas?id=${UUID}`]) assert.equal(destinoSeguro(valor), '/account/home', valor);
});

test('sin un retorno pedido, el profesional entra a su espacio y el resto a su Inicio (DL-025, 2026-10-17; DL-211, 2026-12-02)', () => {
  assert.equal(inicioPropio(['PROFESSIONAL_WORKSPACE']), '/pro');
  assert.equal(inicioPropio(['OTRA', 'PROFESSIONAL_WORKSPACE']), '/pro');
  assert.equal(inicioPropio([]), '/account/home');
  // Si la API no respondió, el Inicio: ahí se reintenta, y el enlace al espacio aparece cuando la API lo informa.
  assert.equal(inicioPropio(null), '/account/home');
});
