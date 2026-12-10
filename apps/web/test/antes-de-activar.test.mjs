/**
 * ED-07 · «Antes de activar»: una sola entrada fija (WP-EDITORES-PROFESIONAL; DJ-6; TEST-EDP-008 y TEST-EDP-009).
 *
 * - «Revisar y activar…» abre el cuadro siempre; el principal («Activar la versión 9 de Entrenamiento») nunca se enciende
 *   con algo por corregir, con cambios sin guardar, sin la revisión de la API ni sin una elección de fecha, y dice por qué.
 * - «Sin fecha por ahora» sigue (REG-06-145 y TB-15). La validación final y la activación las decide la API.
 * - Lo que cambia frente a la vigente sale de la diferencia entre las dos estructuras, nunca de un texto, y nada califica.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const d = await import('@be/domain');
const A = await import('../src/app/pro/advisees/antes-de-activar.ts');
const C = await import('../src/app/pro/advisees/comparar-versiones.ts');

const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const EDITORES = ['app/pro/advisees/training/editor.tsx', 'app/pro/advisees/nutrition/editor.tsx'];
const listo = { impiden: 0, revisando: false, sinRevisar: false, sinGuardar: false, eligioCuando: true };

test('TEST-EDP-008 · el principal: apagado con su motivo mientras falte algo, y encendido solo con todo listo', () => {
  assert.equal(A.motivoDelPrincipal(listo), null);
  assert.equal(A.motivoDelPrincipal({ ...listo, impiden: 1, eligioCuando: false }), 'Falta corregir 1 cosa y elegir cuándo la revisás');
  assert.equal(A.motivoDelPrincipal({ ...listo, impiden: 2 }), 'Falta corregir 2 cosas');
  // 2026-12-10: los cambios sin guardar no faltan: activar los guarda.
  assert.equal(A.motivoDelPrincipal({ ...listo, sinGuardar: true, impiden: 1, eligioCuando: false }), 'Falta corregir 1 cosa y elegir cuándo la revisás');
  assert.equal(A.motivoDelPrincipal({ ...listo, sinGuardar: true }), null);
  assert.equal(A.motivoDelPrincipal({ ...listo, revisando: true }), 'Revisando el plan…');
  assert.equal(A.motivoDelPrincipal({ ...listo, sinRevisar: true }), 'Falta volver a revisar el plan');
  // Nunca queda listo con algo por corregir, sin revisar lo guardado o sin una elección de fecha (todas las combinaciones);
  // el principal solo se apaga mientras la API revisa: si falta algo, lleva ahí.
  for (const impiden of [0, 1, 3])
    for (const revisando of [false, true])
      for (const sinRevisar of [false, true])
        for (const sinGuardar of [false, true])
          for (const eligioCuando of [false, true]) {
            const e = { impiden, revisando, sinRevisar, sinGuardar, eligioCuando };
            const listoParaActivar = A.motivoDelPrincipal(e) === null;
            assert.equal(listoParaActivar, impiden === 0 && !revisando && (!sinRevisar || sinGuardar) && eligioCuando, JSON.stringify(e));
            assert.equal(listoParaActivar, !revisando && A.loQueFaltaParaActivar(e).length === 0, JSON.stringify(e));
            assert.equal(A.principalApagado(e), revisando, JSON.stringify(e));
          }
  assert.equal(A.COPY_ANTES_DE_ACTIVAR.activar(9, 'Entrenamiento'), 'Activar la versión 9 de Entrenamiento');
  assert.equal(A.COPY_ANTES_DE_ACTIVAR.titulo(9, 'Nutrición'), 'Antes de activar la versión 9 de Nutrición');
  assert.equal(A.COPY_ANTES_DE_ACTIVAR.revisarYActivar, 'Revisar y activar…');
});

test('TEST-EDP-008 · los editores: una sola entrada fija, la revisión de la API y «Sin fecha por ahora»', () => {
  for (const ruta of EDITORES) {
    const fuente = leer(ruta);
    // La barra: un solo botón lleno, «Revisar y activar…», que abre el cuadro siempre (sin apagarse).
    const barra = fuente.slice(fuente.indexOf('<div className="editor-del-plan__acciones">'), fuente.indexOf('<MenuDeAcciones\n              id="mas-de-la-version"'));
    assert.ok(barra.length > 100, ruta);
    assert.equal((barra.match(/boton--primario/g) ?? []).length, 1, `${ruta}: un solo botón lleno en la barra`);
    assert.match(barra, /<button type="button" className="boton boton--primario" data-revisar-y-activar onClick=\{abrirAntesDeActivar\}>/, ruta);
    assert.match(barra, /\{COPY_ANTES_DE_ACTIVAR\.revisarYActivar\}/, ruta);
    // «Revisar el plan» y «Activar plan» como acciones sueltas ya no están.
    assert.doesNotMatch(fuente, /async function validar\(|abrirLaActivacion|COPY_(ENTRENAMIENTO|NUTRICION)\.(validarPlan|activarPlan)/, ruta);
    // Con todo guardado, el cuadro pide la revisión a la API; la activación la decide la API.
    // ENP-D13 (Entrenamiento): la pide también si la revisión que hay es de otra versión guardada.
    assert.match(fuente, /if \(confirmar && version && !sucio && !guardando && (?:revision === null|\(revision === null \|\| revision\.version !== version\.version\))\) void revisar\(version\);/, ruta);
    assert.match(fuente, /const r = await api\.validarPlan(DeEntrenamiento)?\(token, planId, v\.version\);/, ruta);
    assert.match(fuente, /await api\.activarPlan(DeEntrenamiento)?\(token, planId, v\.version, intentoDeActivar\.actual\(/, ruta);
    // «¿Cuándo la revisás?» con «Sin fecha por ahora», y el principal espera una elección.
    assert.match(fuente, /cuando=\{\n\s*<CuandoLaRevisas\n[\s\S]*?conSinFecha\n/, ruta);
    assert.match(fuente, /eligioCuando=\{fechaQueResulta\(cuando, hoyEn\(\)\) !== undefined\}/, ruta);
    // 2026-12-10: activar guarda los últimos cambios (sin «Guardar ahora»); si guardar falla, el cuadro dice la causa.
    assert.match(fuente, /sinGuardar=\{sucio\}\n\s*conflicto=\{conflicto\}\n/, ruta);
    // (La plantilla de Entrenamiento tiene su propio cuadro, «Antes de guardar la plantilla», que sigue igual.)
    const delCuadro = fuente.slice(fuente.indexOf('<AntesDeActivar'), fuente.indexOf('/>', fuente.indexOf('<AntesDeActivar')));
    assert.doesNotMatch(delCuadro, /onGuardarAhora/, ruta);
    assert.match(fuente, /if \(sucio \|\| proximaRevision !== \(version\.nextReviewAt \?\? ''\)\) \{\n\s*causaDelGuardado\.current = null;/, ruta);
    assert.match(fuente, /setFalloDeActivacion\(COPY_ANTES_DE_ACTIVAR\.noSeGuardoAlActivar\(causaDelGuardado\.current \?\? COPY_DE_ACTIVAR_EL_PLAN\.noSePudoGuardarAntes\)\)/, ruta);
    // Cada camino en que guardar falla deja su causa: lo que no deja guardar, el 409 y el rechazo de la API.
    assert.equal((fuente.match(/causaDelGuardado\.current = /g) ?? []).length, 4, ruta);
  }
  const cuadro = leer('app/pro/advisees/cuadro-antes-de-activar.tsx');
  assert.match(cuadro, /const estado = \{ impiden: impiden\.length, revisando, sinRevisar, sinGuardar, eligioCuando, conflicto \};\n\s*const motivo = motivoDelPrincipal\(estado\);/);
  assert.match(cuadro, /confirmarDeshabilitado=\{principalApagado\(estado\)\}\n\s*motivo=\{motivo\}\n\s*motivoAviso=\{faltan\.length > 0\}/);
  // Con algo pendiente, el principal lleva a lo que falta.
  assert.match(cuadro, /onConfirmar=\{\(\) => \(faltan\.length > 0 \? irA\(faltan\[0\]\) : onActivar\(\)\)\}/);
  // Al abrirse, el foco va a «Volver al plan»; lo que pasa mientras se revisa se anuncia.
  assert.match(cuadro, /\n\s*focoEnVolver\n/);
  assert.match(cuadro, /role="status" aria-live="polite"/);
  // El diálogo dice el motivo al lado del botón apagado, y al lector.
  const dialogo = leer('components/dialogo.tsx');
  assert.match(dialogo, /aria-describedby=\{motivo \? `\$\{id\}-motivo` : undefined\}/);
});

// ── TEST-EDP-009 · lo que cambia frente a la vigente ───────────────────────────────────────────────────────────

const sentadilla = (reps, id = 'p1') => ({ prescriptionId: id, exerciseVersionId: 'ev-sentadilla', sets: Array.from({ length: 4 }, () => ({ repetitions: reps })), intensity: null });
const vigente = [
  {
    blockId: 'b1',
    label: 'Fuerza 4 · acumulación',
    purpose: null,
    sessions: [
      { sessionId: 's1', label: 'Piernas A', instructions: null, prescriptions: [sentadilla('3')] },
      { sessionId: 's2', label: 'Torso A', instructions: null, prescriptions: [] },
    ],
  },
];
const borrador = [
  {
    blockId: 'b1',
    label: 'Fuerza 4 · acumulación',
    purpose: null,
    sessions: [
      { sessionId: 's1', label: 'Piernas A', instructions: null, prescriptions: [sentadilla('6-8')] },
      { sessionId: 's2', label: 'Torso A', instructions: null, prescriptions: [] },
      { label: 'Tren superior liviano', instructions: null, prescriptions: [] },
    ],
  },
];
const como = {
  nombreDelEjercicio: (id) => ({ 'ev-sentadilla': 'Sentadilla trasera con barra', 'ev-press': 'Press de banca plano con barra' })[id] ?? 'Ejercicio',
  renglon: (p) => `${p.sets.length} × ${p.sets[0]?.repetitions}`,
};

test('TEST-EDP-009 · los contadores salen de la diferencia, con su lista', async () => {
  const c = C.compararEntrenamiento(vigente, borrador, como);
  assert.deepEqual({ modificados: c.modificados, agregados: c.agregados, quitados: c.quitados }, { modificados: 1, agregados: 1, quitados: 0 });
  assert.deepEqual(c.lista, ['+ Tren superior liviano', 'Sentadilla trasera con barra: 4 × 3 → 4 × 6-8']);
  assert.equal(C.textoDeLosContadores(c), '1 modificado · 1 agregado · 0 quitados');
  // Quitar una sesión y un ejercicio, y agregar otro, se cuenta así.
  const otro = structuredClone(borrador);
  otro[0].sessions.splice(1, 1);
  otro[0].sessions[0].prescriptions.push({ exerciseVersionId: 'ev-press', sets: [{ repetitions: '8' }], intensity: null });
  const c2 = C.compararEntrenamiento(vigente, otro, como);
  assert.equal(C.textoDeLosContadores(c2), '1 modificado · 2 agregados · 1 quitado');
  assert.ok(c2.lista.includes('− Torso A'));
  assert.ok(c2.lista.includes('+ Press de banca plano con barra en Piernas A'));
  // Sin vigente (la primera versión), todo es «agregado».
  const primera = C.compararEntrenamiento([], borrador, como);
  assert.equal(primera.modificados + primera.quitados, 0);
  assert.equal(primera.agregados, primera.lista.length);
  // Sin cambios, ningún renglón; un cambio de orden y los días de entrenamiento también cuentan.
  assert.equal(C.compararEntrenamiento(vigente, vigente, como).lista.length, 0);
  // Los identificadores de las partes son los mismos que reconoce ED-61.
  const { IDENTIFICADORES_DEL_SERVIDOR } = await import('../src/app/pro/advisees/es-lo-que-mande.ts');
  assert.deepEqual(C.IDENTIFICADORES_DE_LAS_PARTES, IDENTIFICADORES_DEL_SERVIDOR);
  const agendas = { vigente: { startDate: '2026-11-16', sessions: [], moves: [] }, borrador: { startDate: '2026-11-16', sessions: [{ sessionId: 's1', weekdays: ['MONDAY'] }], moves: [] } };
  assert.deepEqual(C.compararEntrenamiento(vigente, vigente, { ...como, agendas }).lista, ['Días de entrenamiento: cambiaron']);
});

test('TEST-EDP-009 · Nutrición: días tipo, comidas y opciones, contados de la diferencia', () => {
  const opcion = (id, cantidad) => ({ optionId: id, label: 'Opción 1', items: [{ itemId: 'i1', catalogItemId: 'yogur', quantity: { value: cantidad, unit: 'g' } }] });
  const antes = [{ dayTypeId: 'd1', label: 'Día habitual', meals: [{ mealId: 'm1', label: 'Merienda', prescriptionMode: 'COMPOSED_PLATE', options: [opcion('o1', 200)] }] }];
  const ahora = [
    { dayTypeId: 'd1', label: 'Día habitual', meals: [{ mealId: 'm1', label: 'Merienda', prescriptionMode: 'COMPOSED_PLATE', options: [opcion('o1', 250)] }] },
    { label: 'Día de descanso', meals: [{ label: 'Almuerzo', options: [] }] },
  ];
  const c = C.compararNutricion(antes, ahora);
  assert.equal(C.textoDeLosContadores(c), '1 modificado · 1 agregado · 0 quitados');
  assert.deepEqual(c.lista, ['+ Día de descanso', 'Merienda · Opción 1 (Día habitual): cambió lo que lleva']);
});

test('TEST-EDP-009 · nada del resumen califica, y los textos pasan las guardias', () => {
  const c = C.compararEntrenamiento(vigente, borrador, como);
  const T = A.COPY_ANTES_DE_ACTIVAR;
  const textos = [
    ...c.lista,
    C.textoDeLosContadores(c),
    ...Object.entries(T)
      .filter(([clave]) => clave !== 'falta')
      .map(([, t]) => (typeof t === 'function' ? t(9, 'Entrenamiento') : t)),
    T.falta([T.corregir(1), T.elegirCuando]),
  ];
  for (const t of textos) {
    assert.deepEqual(d.terminosProhibidosEn(t), [], t);
    assert.deepEqual(d.terminosProhibidosDeEntrenamientoEn(t), [], t);
    assert.doesNotMatch(t, /óptim|mejor|peor|cumplimiento|adherencia|racha|asesorad|DL-|TB-/i, t);
  }
  // Sin color de estado: el cuadro no usa las clases de bien o mal para el resumen.
  const cuadro = leer('app/pro/advisees/cuadro-antes-de-activar.tsx');
  assert.doesNotMatch(cuadro, /aviso--exito|aviso--error|--exito|insignia--si/);
});

test('TEST-EDP-008 · «Ir a corregir» deja el foco en su lugar: el cuadro se cierra antes de que el campo tome el foco', () => {
  // Revisión adversaria de la etapa 1: el cuadro se abría y se cerraba en un efecto común, que corre después del efecto
  // del campo del nombre (está antes en el árbol). Cerrar un diálogo modal devuelve el foco a quien lo abrió («Revisar y
  // activar…»), así que el campo lo perdía, y al perderlo se cerraba. Con el efecto de diseño, el cuadro se cierra antes.
  const dialogo = leer('components/dialogo.tsx');
  assert.match(dialogo, /useLayoutEffect\(\(\) => \{\n\s*const dialogo = ref\.current;\n\s*if \(!dialogo\) return;\n\s*if \(abierto && !dialogo\.open\) \{/);
  assert.doesNotMatch(dialogo, /\buseEffect\(/);
  // Los dos editores cierran el cuadro y después van al problema: el foco lo toma el campo (o lo que diga `paraEnfocar`).
  for (const ruta of ['app/pro/advisees/training/editor.tsx', 'app/pro/advisees/nutrition/editor.tsx']) {
    assert.match(leer(ruta), /const irDesdeElCuadro = \(p: ValidationIssue\) => \(\) => \{\n\s*cerrarAntesDeActivar\(\);\n\s*irAlProblema\(p\);/, ruta);
  }
});

test('TEST-EDP-008 · con el borrador cambiado en otra pestaña, el principal queda apagado: falta cargar la versión guardada', () => {
  // Revisión adversaria de la etapa 1: después de un 409 con la versión cambiada en otra pestaña, el editor marcaba el
  // conflicto, pero el principal seguía encendido, y tocarlo repetía el mismo 409.
  assert.equal(A.motivoDelPrincipal({ ...listo, conflicto: true }), 'Falta cargar la versión guardada');
  // Con el conflicto, guardar no es posible: el motivo no pide guardar, pide cargar lo guardado.
  assert.equal(A.motivoDelPrincipal({ ...listo, conflicto: true, sinGuardar: true, impiden: 1 }), 'Falta cargar la versión guardada');
  assert.equal(A.motivoDelPrincipal({ ...listo, conflicto: false }), null);
  const cuadro = leer('app/pro/advisees/cuadro-antes-de-activar.tsx');
  assert.match(cuadro, /const estado = \{ impiden: impiden\.length, revisando, sinRevisar, sinGuardar, eligioCuando, conflicto \};/);
  // Con el conflicto, el principal queda apagado y no hay «Ir ahí»: lo que falta es cargar lo guardado.
  assert.equal(A.principalApagado({ revisando: false, conflicto: true }), true);
  assert.deepEqual(A.loQueFaltaParaActivar({ ...listo, conflicto: true, impiden: 2, eligioCuando: false }), [{ clave: 'cargar', texto: 'cargar la versión guardada' }]);
  assert.match(cuadro, /faltan\[0\]!\.clave !== 'cargar' \? \(/);
  for (const ruta of EDITORES) assert.match(leer(ruta), /<AntesDeActivar\n[^<]*?\n\s+conflicto=\{conflicto\}\n/, ruta);
});

test('TEST-EDP-008 · el motivo del principal apagado va pegado a él, entre «Volver al plan» y el principal (maqueta 10)', () => {
  // Revisión adversaria de la etapa 1: el motivo iba primero y quedaba a la izquierda de «Volver al plan», leído como
  // causa de ese botón.
  const dialogo = leer('components/dialogo.tsx');
  const acciones = dialogo.slice(dialogo.indexOf('<div className="acciones">'), dialogo.indexOf('</dialog>'));
  const volver = acciones.indexOf('<button ref={volver}');
  const motivo = acciones.indexOf('id={`${id}-motivo`}');
  const principal = acciones.indexOf('aria-describedby={motivo ?');
  assert.ok(volver > 0 && motivo > volver && principal > motivo, 'el orden: «Volver», el motivo y el principal');
  // El motivo y el principal van juntos, a la derecha.
  const estilos = readFileSync(new URL('../src/app/globals.css', import.meta.url), 'utf8');
  assert.match(estilos, /\.dialogo__motivo \{\n\s*margin: 0 0 0 auto;/);
});

test('TEST-EDP-008 · los cuadros dicen el nombre de la persona (DL-169), como las maquetas 10 y 11', () => {
  // Revisión adversaria de la etapa 1: «Lo que va a ver la persona» y «la persona no ve nada distinto», donde la maqueta
  // pone el nombre.
  assert.equal(A.COPY_ANTES_DE_ACTIVAR.loQueVe('Diego'), 'Lo que va a ver Diego');
  assert.equal(A.COPY_ANTES_DE_ACTIVAR.loQueVe(null), 'Lo que va a ver la persona');
  assert.match(leer('app/pro/advisees/cuadro-antes-de-activar.tsx'), /\{A\.loQueVe\(persona\)\}/);
  for (const ruta of EDITORES) {
    const fuente = leer(ruta);
    assert.match(fuente, /<AntesDeActivar\n[^<]*?\n\s+persona=\{persona\}\n/, ruta);
    assert.match(fuente, /<CuadroDelDescarte\n[^<]*?\n\s+persona=\{persona\}\n/, ruta);
  }
});

test('DL-214 (E02) · una rutina sin días pregunta al activar, sin obligar; Nutrición no cambia', () => {
  const C = A.COPY_ANTES_DE_ACTIVAR;
  assert.equal(C.sinDiasTitulo, '¿Querés asignarle días?');
  assert.equal(C.asignarDias, 'Asignar días');
  assert.equal(C.sinDiasNota, 'Podés activarla sin días: no es obligatorio.');
  assert.match(C.sinDiasTexto('Diego'), /le muestra a Diego todas las sesiones/);
  assert.match(C.sinDiasTexto(null), /le muestra a la persona todas las sesiones/);
  // El principal no se apaga por esto: el motivo no depende de los días.
  assert.equal(A.motivoDelPrincipal(listo), null);
  const cuadro = leer('app/pro/advisees/cuadro-antes-de-activar.tsx');
  assert.match(cuadro, /sinDias = null/);
  assert.match(cuadro, /nombre="calendario"/);
  const entrenamiento = leer('app/pro/advisees/training/editor.tsx');
  assert.match(entrenamiento, /sinDias=\{!plantilla && !agendaVisible\?\.sessions\.some\(\(s\) => s\.weekdays\.length > 0\)/);
  assert.match(entrenamiento, /data-chips-de-dias/);
  assert.doesNotMatch(leer('app/pro/advisees/nutrition/editor.tsx'), /sinDias=/);
});

test('DL-213 (E11) · el centro de novedades marca como vistas y la campana escucha', async () => {
  const centro = leer('components/centro-de-novedades.tsx');
  assert.match(centro, /COPY_NOVEDADES\.marcarTodas/);
  assert.match(centro, /aria-label=\{COPY_NOVEDADES\.marcarComoVistaDe\(n\.title\)\}/);
  assert.match(centro, /COPY_NOVEDADES\.noSePudoMarcar/);
  assert.match(centro, /api\.marcarNovedadesVistas\(token, cuales\.ids\)/);
  assert.match(centro, /api\.marcarTodasLasNovedadesVistas\(token, cuales\.hasta\)/);
  assert.match(centro, /EVENTO_NOVEDADES_SIN_LEER = 'be:novedades-sin-leer'/);
  assert.doesNotMatch(centro, /Marcar leída/);
  const campana = leer('components/campana-de-novedades.tsx');
  assert.match(campana, /addEventListener\(EVENTO_NOVEDADES_SIN_LEER/);
  assert.match(campana, /removeEventListener\(EVENTO_NOVEDADES_SIN_LEER/);
});

test('Antes de activar (10/12) · lo que falta, en orden y con su lugar: corregir, volver a revisar y elegir la fecha', () => {
  // Mutación: contar los cambios sin guardar como algo que falta, o perder el orden del cuadro, la pone en rojo.
  assert.deepEqual(A.loQueFaltaParaActivar(listo), []);
  assert.deepEqual(A.loQueFaltaParaActivar({ ...listo, sinGuardar: true }), []);
  assert.deepEqual(
    A.loQueFaltaParaActivar({ ...listo, impiden: 2, sinRevisar: true, eligioCuando: false }).map((f) => f.clave),
    ['corregir', 'revisar', 'cuando'],
  );
  // Con cambios sin guardar, la revisión que no se pudo hacer era de lo guardado: activar guarda y la API decide.
  assert.deepEqual(A.loQueFaltaParaActivar({ ...listo, sinRevisar: true, sinGuardar: true }), []);
  assert.deepEqual(A.loQueFaltaParaActivar({ ...listo, eligioCuando: false }), [{ clave: 'cuando', texto: 'elegir cuándo la revisás' }]);
  const T = A.COPY_ANTES_DE_ACTIVAR;
  assert.equal(T.faltaParaActivar(1), 'Falta 1 cosa para activar:');
  assert.equal(T.faltaParaActivar(2), 'Falta 2 cosas para activar:');
  assert.equal(T.seGuardaAlActivar, 'Tus últimos cambios se guardan al activar: no hace falta guardar antes.');
  assert.equal(T.noSeGuardoAlActivar('Revisá tu conexión.'), 'No se activó: no se pudieron guardar tus últimos cambios. Revisá tu conexión.');
});

test('Antes de activar (10/12) · la maqueta «Activar»: el aviso ámbar con «Ir ahí», el bloque que falta con su píldora y el resaltado', () => {
  const cuadro = leer('app/pro/advisees/cuadro-antes-de-activar.tsx');
  // Arriba, el aviso: cuántas cosas, cuáles, y «Ir ahí» a la primera.
  assert.match(cuadro, /<div className="antes-de-activar__falta" role="status" data-falta-para-activar>/);
  assert.match(cuadro, /\{A\.faltaParaActivar\(faltan\.length\)\}/);
  assert.match(cuadro, /onClick=\{\(\) => irA\(faltan\[0\]\)\} data-ir-ahi>/);
  // El bloque de la fecha y el de lo que impide, con borde ámbar, su píldora y el resaltado al llegar.
  assert.match(cuadro, /falta\('cuando'\) \? 'antes-de-activar__parte antes-de-activar__parte--falta'/);
  assert.match(cuadro, /\{A\.faltaElegir\}/);
  assert.match(cuadro, /data-resaltado=\{resaltado === 'cuando' \? 'si' : undefined\}/);
  // Llegar a lo que falta: el scroll, el foco en su primer control y el resaltado.
  assert.match(cuadro, /lugar\.scrollIntoView\(\{ block: 'center', behavior: 'smooth' \}\);/);
  assert.match(cuadro, /\(control \?\? lugar\)\.focus\(\{ preventScroll: true \}\);/);
  // Ya no hay «Guardar ahora» en el cuadro: la bajada dice que activar guarda.
  assert.doesNotMatch(cuadro, /onGuardarAhora|data-guardar-ahora|COPY_GUARDADO/);
  assert.match(cuadro, /\{A\.bajada\(vigente, primera\)\} \{A\.seGuardaAlActivar\}/);
  // Junto al botón, el texto en ámbar.
  const dialogo = leer('components/dialogo.tsx');
  assert.match(dialogo, /motivoAviso \? 'nota dialogo__motivo dialogo__motivo--aviso'/);
  // Los colores salen de los tokens de aviso, con su par en Azul noche (contraste.test los mide).
  const estilos = readFileSync(new URL('../src/app/globals.css', import.meta.url), 'utf8');
  const ambar = estilos.slice(estilos.indexOf('.antes-de-activar__falta {'), estilos.indexOf('@media (prefers-reduced-motion: reduce) {\n  .antes-de-activar__parte--falta'));
  assert.ok(ambar.length > 200);
  assert.doesNotMatch(ambar, /#[0-9a-f]{3,6}\b/i, 'sin colores sueltos');
  for (const t of ['--aviso-fondo)', '--aviso-fondo-suave)', '--aviso-borde)', '--aviso-texto)', '--aviso-pildora)']) assert.ok(ambar.includes(t), t);
  const tokens = readFileSync(new URL('../src/app/tokens.css', import.meta.url), 'utf8');
  for (const t of ['--aviso-fondo:', '--aviso-fondo-suave:', '--aviso-borde:', '--aviso-texto:', '--aviso-pildora:']) assert.equal(tokens.split(t).length - 1, 2, `${t} en Claro y en Azul noche`);
});
