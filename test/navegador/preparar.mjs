// Las cuentas y los datos de CADA recorrido, propios y nuevos en cada corrida (bloque 6): ningún recorrido usa lo que
// prepara o deja otro, así que se pueden correr solos, en cualquier orden, y una falla no arrastra a los demás.
// - `cuentas`: registra un profesional y una persona por recorrido y devuelve BE_DEMO_PROFESIONALES. La habilitación
//   profesional de los ambientes de prueba se declara al arrancar la API (DL-036): por eso la API se arranca una segunda
//   vez, ANTES de cualquier recorrido. No es un reinicio para esconder una falla ni para vaciar un límite.
// - `datos`: con la API ya habilitando a esos profesionales, los vínculos con su consentimiento y lo que cada recorrido
//   necesita encontrar hecho (un borrador, un plan con revisión acordada, tres tomas de peso).
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import * as OTPAuth from 'otpauth';
import { CREDENCIAL, dominio, pedir, ponerNombre, registrar, sesion, verificarSegundoFactor, vincular } from './api.mjs';
import { API, baseDeclarada, REPO } from './entorno.mjs';

const ZONA = 'America/Argentina/Buenos_Aires';
export const hoyCivil = () => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export function diaMas(fecha, dias) {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}
const instante = (fecha, hora) => new Date(`${fecha}T${hora}:00-03:00`);

/**
 * Qué necesita cada recorrido: las áreas en que el profesional está habilitado, las de sus vínculos con la persona (por
 * omisión, las mismas) y lo que tiene que encontrar hecho.
 */
export const RECORRIDOS = {
  sesion: { habilitado: ['NUTRICION'], datos: [] },
  pistas: { habilitado: ['NUTRICION'], datos: [] },
  primerPlan: { habilitado: ['NUTRICION'], datos: [] },
  // DL-193 (WP-SIN-ASISTENTE-DE-NUTRICION): el plan de Nutrición de punta a punta sin el asistente, con el objetivo ya
  // escrito (reemplaza a `asistenteDeNutricion`).
  planDeNutricionSinAsistente: { habilitado: ['NUTRICION'], datos: ['objetivo'] },
  borrador: { habilitado: ['NUTRICION'], datos: ['borrador'] },
  conflicto: { habilitado: ['NUTRICION'], datos: ['borrador'] },
  // ED-01 (WP-EDITORES-PROFESIONAL): descartar la versión en preparación.
  descartar: { habilitado: ['NUTRICION'], datos: ['borrador'] },
  // ED-02 (WP-EDITORES-PROFESIONAL): salir con cambios sin guardar.
  salidaSegura: { habilitado: ['NUTRICION'], datos: ['borrador'] },
  // ED-07 (WP-EDITORES-PROFESIONAL): «Ir a corregir» deja el foco en su lugar.
  irACorregir: { habilitado: ['NUTRICION'], datos: ['borrador'] },
  // ED-61, ED-03 y ED-02 (WP-EDITORES-PROFESIONAL): la respuesta perdida, «Reintentar» después de un 503 y la salida
  // cuando el guardado falla (sin red y con un 409).
  respuestaPerdida: { habilitado: ['NUTRICION'], datos: ['borrador'] },
  reintentar: { habilitado: ['NUTRICION'], datos: ['borrador'] },
  salidaConFallas: { habilitado: ['NUTRICION'], datos: ['borrador'] },
  retorno: { habilitado: ['NUTRICION'], datos: ['plan-con-revision'] },
  grafico: { habilitado: ['ANTROPOMETRIA'], datos: ['tomas'] },
  // DL-200 (WP-ANTROPOMETRIA-RESULTADOS): dos tomas con los 7 pliegues de Jackson y Pollock, la edad, el peso, la talla y
  // los dos diámetros de Rocha, para ver el resultado completo del método sin tildar nada.
  resultadosAntropometricos: { habilitado: ['ANTROPOMETRIA'], datos: ['tomas-jp7'] },
  // El área sugerida al invitar (bloque 5): sin vínculos, ninguna; con vínculos en una sola de dos áreas, esa.
  primeraInvitacion: { habilitado: ['NUTRICION', 'ENTRENAMIENTO'], vinculos: [], datos: [] },
  areaSugerida: { habilitado: ['NUTRICION', 'ENTRENAMIENTO'], vinculos: ['NUTRICION'], datos: [] },
  // Bloque 3: el servidor sigue decidiendo; recargar recupera la sesión, no un permiso ni una sesión revocados.
  sesionRevocada: { habilitado: ['NUTRICION'], datos: [] },
  accesoRevocado: { habilitado: ['NUTRICION'], datos: [] },
  // Bloque 5: una lectura que falla no borra el resto de la vista.
  faltaUnaParte: { habilitado: ['NUTRICION'], datos: ['plan-con-revision'] },
  // DL-153 (encargo del 2026-10-23): el número de Nutrición dice qué representa y qué falta registrar del plan.
  completitud: { habilitado: ['NUTRICION'], datos: ['comidas-del-plan'] },
  // DL-154: una revisión registrada dice en qué evidencia se apoyó, y lo que cambió después.
  evidencia: { habilitado: ['NUTRICION'], datos: ['comidas-del-plan', 'revision-con-evidencia'] },
  // WP-ADMINISTRACION (DL-155): la consola de Administración. El profesional del recorrido opera Nutrición y Entrenamiento
  // con la persona; además hay un profesional con las dos áreas pendientes de revisión y dos cuentas administrativas: una
  // entra por el navegador y la otra decide por la API (para el conflicto).
  administracion: { habilitado: ['NUTRICION', 'ENTRENAMIENTO'], datos: ['administracion'] },
  // DL-158: el objetivo del profesional, lo indicado en el plan y lo registrado en el mismo gráfico; con un plan de una
  // opción por comida (el día tiene indicado) y con uno que deja elegir el almuerzo (el día no tiene).
  comparacion: { habilitado: ['NUTRICION'], datos: ['comparacion'] },
  // DL-192 (WP-RPE-Y-MAXIMO-ESTIMADO): un borrador de Entrenamiento con un ejercicio a RIR 2, para elegir la notación RPE.
  notacionDelEsfuerzo: { habilitado: ['ENTRENAMIENTO'], datos: ['borrador-de-entrenamiento'] },
  comparacionConOpciones: { habilitado: ['NUTRICION'], datos: ['comparacion-con-opciones'] },
  // RP-19 (WP-RECORRIDO-PLAN-PULIDO, DL-188): con un error nada cambia de lugar, en el reparto, el objetivo y el calculador.
  // RP-22: también en el editor de Entrenamiento, con un borrador de una sesión con un ejercicio.
  sinSaltos: { habilitado: ['NUTRICION', 'ENTRENAMIENTO'], datos: ['borrador', 'borrador-de-entrenamiento-sin-saltos'] },
  // DL-196 (WP-EDITOR-ENTRENAMIENTO, parte A): el editor rediseñado (el plan, las fases, el almanaque, «Antes de activar» y
  // copiar la fase) y las aproximaciones por porcentaje, con el mismo borrador de una sesión con un ejercicio.
  editorDeEntrenamiento: { habilitado: ['ENTRENAMIENTO'], datos: ['borrador-de-entrenamiento-sin-saltos'] },
  aproximacionesPorPorcentaje: { habilitado: ['ENTRENAMIENTO'], datos: ['borrador-de-entrenamiento-sin-saltos'] },
  progresionYDistribucion: { habilitado: ['ENTRENAMIENTO'], datos: ['borrador-de-entrenamiento-sin-saltos'] },
  // DL-197 (WP-EDITOR-ENTRENAMIENTO-TANDA-1): «Agregar ejercicios» con todo el catálogo y sus filtros.
  agregarEjerciciosConFiltros: { habilitado: ['ENTRENAMIENTO'], datos: ['borrador-de-entrenamiento-sin-saltos'] },
  // DL-198 (WP-EDITOR-ENTRENAMIENTO-TANDA-2): el 1RM de referencia, «Ver como la persona» y el esfuerzo de la sesión.
  editorTanda2: { habilitado: ['ENTRENAMIENTO'], datos: ['borrador-de-entrenamiento-sin-saltos'] },
  // DL-199 (WP-EDITOR-ENTRENAMIENTO-TANDA-3): reordenar arrastrando o con el teclado, y «Deshacer».
  editorTanda3Reordenar: { habilitado: ['ENTRENAMIENTO'], datos: ['borrador-de-entrenamiento-sin-saltos'] },
  // DL-199: el cardio y la sugerencia de progresión, con una sesión ya registrada por la persona (3 × 8 con 60 kg).
  editorTanda3Cardio: { habilitado: ['ENTRENAMIENTO'], datos: ['entrenamiento-registrado'] },
  // DL-199: una Plantilla de BE aplicada a una persona con el 1RM de la sentadilla declarado (100 kg), sin plan todavía.
  plantillaDeBe: { habilitado: ['ENTRENAMIENTO'], datos: ['objetivo-de-entrenamiento-con-1rm'] },
  // RP-20 y RP-21 (DL-188): un borrador con el almuerzo en dos opciones y su rango indicado, para las franjas por comida.
  franjasPorComida: { habilitado: ['NUTRICION'], datos: ['franjas'] },
  // RP-24 (DL-188): el mismo borrador, para el «?» en la esquina, «Rangos indicados» y las acciones sin subrayado.
  cierreDeNutricion: { habilitado: ['NUTRICION'], datos: ['franjas'] },
  // RP-25 (DL-188): el mismo borrador; «Avena», una opción de alimentos, se guarda como receta y se le carga la foto.
  opcionComoReceta: { habilitado: ['NUTRICION'], datos: ['franjas'] },
  // DL-191 (WP-RECETARIO-E-IMAGENES): el recetario, copiar y cargar la imagen desde el cajón del plan; la semilla del
  // recetario la carga correr.mjs en la base local.
  recetario: { habilitado: ['NUTRICION'], datos: ['borrador'] },
  // DL-195 (WP-RECORRIDOS-GUIADOS): el recorrido guiado del editor de Entrenamiento, con una cuenta que no lo vio. Es el
  // único que lo ve: a los demás profesionales la preparación les marca los recorridos como omitidos (ver `datos`).
  recorridosGuiados: { habilitado: ['ENTRENAMIENTO'], datos: ['borrador-de-entrenamiento'], recorridosSinVer: true },
  // WP-UX-AUDITORIA-01 (auditoría UX 01): el dashboard, la ficha con las tres áreas y Nutrición con datos de verdad
  // (sintéticos), para medir que «Esperan respuesta» no se encime (UX-D01), que abrir lo plegado de una tarjeta no estire a
  // las otras (UX-F04), que la tabla de Registros no ensanche la página (UX-N01) y que «Cuerpo» se lea entero (UX-N02).
  auditoriaUx: { habilitado: ['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA'], datos: ['comparacion', 'tomas-jp7', 'formulario-sin-responder'] },
  // DL-236 (WP-INFORME-REVISION): las tres salidas del informe (la presentación, el PDF y el recap) de una revisión de
  // Nutrición registrada con informe: un hallazgo de gráficos alineados con un tramo y otro de la figura con las dos tomas.
  // `informe`: el interruptor BE_INFORME_DE_REVISION se prende solo para este profesional (ver `cuentas`).
  // DL-238: los filtros al elegir recetas en el cajón del editor del plan, con dos recetas propias con tipo y el Recetario.
  filtrosDeRecetas: { habilitado: ['NUTRICION'], datos: ['borrador', 'recetas-con-tipo'] },
  panelDeRecetas: { habilitado: ['NUTRICION'], datos: ['franjas', 'recetas-con-tipo'] },
  // DL-238: los mismos filtros en «Mis recetas» y en el Recetario de BE (/pro/recipes), guardados en la dirección.
  filtrosEnRecetas: { habilitado: ['NUTRICION'], datos: ['recetas-con-tipo'] },
  salidasDelInforme: { habilitado: ['NUTRICION', 'ANTROPOMETRIA'], datos: ['comidas-del-plan', 'tomas-jp7', 'informe-registrado'], informe: true },
  // DL-176 (pedido de Elián del 2026-12-10): los permisos del vínculo juntos en la web, después de aceptar. El profesional ya
  // acompaña a la persona en Entrenamiento; el recorrido le pide Nutrición y la persona la acepta.
  permisosJuntos: { habilitado: ['NUTRICION', 'ENTRENAMIENTO'], vinculos: ['ENTRENAMIENTO'], datos: [] },
};
const vinculosDe = (r) => r.vinculos ?? r.habilitado;

/**
 * Los recorridos que NO son de la CI: no están en `RECORRIDOS` (ni en `TODOS`), así que la corrida de siempre no los
 * prepara ni los corre. Se preparan y se corren solo si se los nombra con `--solo` (ver correr.mjs).
 * - `simulacro` (demo del 4/12): el camino de la demo en vivo, con un profesional en Nutrición y Entrenamiento, una
 *   persona NUEVA sin vínculo (se la invita en vivo) y una persona CON HISTORIA (cuatro semanas de comidas, plan activo y
 *   una revisión aplicada), todo sintético. Los nombres son inventados, para que las capturas se lean como en la demo.
 */
export const EXTRAS = {
  // Pedido de Dirección del 2026-12-10: las fotos de chequeo reales en el informe (ver informe-con-fotos.mjs). Con el
  // interruptor del informe prendido para este profesional y las fotos de chequeo prendidas en la API.
  informeConFotos: {
    habilitado: ['NUTRICION'],
    profesional: 'Lic. Sofía Paz',
    nueva: 'Persona sin uso',
    historia: 'Carolina Vega',
    informe: true,
  },
  simulacro: {
    habilitado: ['NUTRICION', 'ENTRENAMIENTO'],
    profesional: 'Lic. Laura Méndez',
    nueva: 'Camila Ríos',
    historia: 'Julián Herrera',
  },
};
export const esExtra = (nombre) => Object.hasOwn(EXTRAS, nombre);

export const nombreDeLaPersona = (recorrido) => `Persona ${recorrido}`;
export const nombreDelProfesional = (recorrido) => `Lic. Recorrido ${recorrido}`;
export const NOMBRE_DEL_PENDIENTE = 'Lic. Pendiente Recorrido';
export const NOMBRE_DEL_ADMINISTRADOR = 'Admin Recorrido';
export const NOMBRE_DEL_OTRO_ADMINISTRADOR = 'Otra Admin Recorrido';

/**
 * Lo que da acceso a Administración en esta corrida: el código de incorporación de la cuenta que entra por el navegador y
 * la clave del autenticador de la otra. Vive solo en memoria: no va a `estado.json` ni a ningún registro.
 */
export const SECRETOS = new Map();

/**
 * `solo` (opcional): los recorridos nombrados con `--solo`. Sin él, o si nombra alguno de `RECORRIDOS`, se preparan todos
 * los de siempre, como hasta ahora. Los extras nombrados se suman aparte; si solo se nombran extras, solo esos.
 */
export async function cuentas(corrida, solo = null) {
  const extras = (solo ?? []).filter(esExtra);
  const soloExtras = solo !== null && solo.length > 0 && extras.length === solo.length;
  const estado = soloExtras ? {} : await cuentasDeSiempre(corrida);
  const demo = soloExtras ? [] : [estado.demo];
  delete estado.demo;
  for (const nombre of extras) {
    const x = EXTRAS[nombre];
    const e = { pro: { correo: `rec-${corrida}-${nombre}-pro@example.invalid` } };
    e.pro.id = await registrar(e.pro.correo);
    for (const clave of ['nueva', 'historia']) {
      e[clave] = { correo: `rec-${corrida}-${nombre}-${clave}@example.invalid` };
      e[clave].id = await registrar(e[clave].correo);
    }
    estado[nombre] = e;
    demo.push(x.habilitado.map((alcance) => `${e.pro.id}|${alcance}|SANITARIO|${x.profesional}`).join(';'));
  }
  // DL-236: el interruptor del informe, prendido solo para los profesionales de los recorridos que lo prueban.
  const informe = Object.entries({ ...RECORRIDOS, ...EXTRAS })
    .filter(([nombre, r]) => r.informe && estado[nombre])
    .map(([nombre]) => estado[nombre].pro.id)
    .join(',');
  return { estado, demo: demo.filter(Boolean).join(';'), informe };
}

async function cuentasDeSiempre(corrida) {
  const estado = {};
  for (const recorrido of Object.keys(RECORRIDOS)) {
    const pro = { correo: `rec-${corrida}-${recorrido}-pro@example.invalid` };
    const ase = { correo: `rec-${corrida}-${recorrido}-persona@example.invalid` };
    pro.id = await registrar(pro.correo);
    ase.id = await registrar(ase.correo);
    estado[recorrido] = { pro, ase };
  }
  // Administración: las dos cuentas administrativas se registran por el alta común y las incorpora el comando del operador
  // (en `datos`); el profesional pendiente lo declara BE_DEMO_PROFESIONALES con el quinto campo PENDIENTE.
  const a = estado.administracion;
  for (const clave of ['admin', 'otroAdmin', 'pendiente']) {
    a[clave] = { correo: `rec-${corrida}-administracion-${clave.toLowerCase()}@example.invalid` };
    a[clave].id = await registrar(a[clave].correo);
  }
  const demo = [
    ...Object.entries(RECORRIDOS).flatMap(([recorrido, r]) => r.habilitado.map((alcance) => `${estado[recorrido].pro.id}|${alcance}|SANITARIO|${nombreDelProfesional(recorrido)}`)),
    ...['NUTRICION', 'ENTRENAMIENTO'].map((alcance) => `${a.pendiente.id}|${alcance}|SANITARIO|${NOMBRE_DEL_PENDIENTE}|PENDIENTE`),
  ].join(';');
  return { ...estado, demo };
}

/** El comando interno del operador (D-3): incorpora una cuenta como administradora. El código vuelve en memoria. */
function incorporar(correo, nombre) {
  const salida = execFileSync(
    process.execPath,
    [join(REPO, 'apps/api/dist/administracion/comando.js'), 'incorporar', '--correo', correo, '--nombre', nombre, '--fundamento', 'Recorrido de navegador sintético', '--operador', 'Recorridos de la CI', '--salida', 'json'],
    { cwd: REPO, env: { ...process.env, DATABASE_URL: baseDeclarada(), APP_ENV: 'test' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
  return JSON.parse(salida).codigoDeIncorporacion;
}

/** El código del autenticador para un momento (por omisión, ahora). */
export const codigoTotp = (secreto, desfaseMs = 0) =>
  new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(secreto), algorithm: 'SHA1', digits: 6, period: 30 }).generate({ timestamp: Date.now() + desfaseMs });

/**
 * Una sesión administrativa con el segundo factor vigente, por la API: la contraseña y un código del autenticador. Si el
 * código de este paso ya se usó (no se acepta dos veces), el del paso siguiente.
 */
export async function sesionAdministrativa(correo, secreto) {
  const token = (await pedir('POST', '/admin/auth/sessions', { cuerpo: { identifier: correo, credential: CREDENCIAL }, clave: false })).data.session.accessToken;
  for (const desfase of [0, 30_000]) {
    const r = await pedir('POST', '/admin/auth/sessions/current/second-factor', { token, cuerpo: { code: codigoTotp(secreto, desfase) }, clave: false, esperado: [200, 422] });
    if (r?.data) return token;
  }
  throw new Error('no se pudo completar el segundo factor de la cuenta administrativa por la API');
}

const evaluacionNutricional = (ocurrio) => ({
  occurredAt: ocurrio.toISOString(),
  context: 'Primera consulta del recorrido.',
  assessment: { entries: [{ concept: 'Comidas por día', value: 4, unit: 'comidas', source: 'REPORTED' }] },
  evidenceReferences: [],
  professionalNotes: 'Datos sintéticos del recorrido de navegador.',
});
const objetivoNutricional = (evaluationId, desde) => ({
  evaluationId,
  effectiveFrom: desde.toISOString(),
  effectiveUntil: null,
  estimatedEnergyRequirement: { value: 2100, unit: 'kcal/day' },
  macronutrientDistribution: { protein: { value: 130, unit: 'g/day' }, carbohydrate: { value: 220, unit: 'g/day' }, fat: { value: 65, unit: 'g/day' } },
  mealDistribution: 'Cuatro comidas.',
  rationale: 'Objetivo sintético del recorrido de navegador.',
  methodStatement: null,
});

async function alimento(pro, texto) {
  const r = await pedir('POST', '/nutrition/catalog-items/search', { token: pro, cuerpo: { q: texto, limit: 5 }, clave: false });
  const primero = r.data[0];
  if (!primero) throw new Error(`el catálogo base no tiene «${texto}» (¿se aplicaron las migraciones?)`);
  return primero.catalogItemId;
}

/** El plan de los recorridos: un día tipo con dos comidas, cada una con una opción con un alimento del catálogo base. */
async function estructura(pro) {
  const avena = await alimento(pro, 'avena');
  const arroz = await alimento(pro, 'arroz');
  return {
    dayTypes: [
      {
        label: 'Día habitual',
        meals: [
          { label: 'Desayuno', prescriptionMode: 'DISH_OPTIONS', options: [{ label: 'Avena', items: [{ catalogItemId: avena, quantity: { value: 50, unit: 'g' }, preparationState: 'RAW' }] }] },
          { label: 'Almuerzo', prescriptionMode: 'DISH_OPTIONS', options: [{ label: 'Arroz', items: [{ catalogItemId: arroz, quantity: { value: 150, unit: 'g' }, preparationState: 'COOKED' }] }] },
        ],
      },
    ],
  };
}

/**
 * El plan de la comparación (DL-158): las dos comidas de siempre, con porciones de un día de verdad (avena 80 g y arroz
 * 300 g), para que lo indicado y el objetivo tengan magnitudes parecidas y el gráfico no quede aplastado contra el eje.
 * Con alternativas, el almuerzo tiene además una opción con pollo.
 */
async function estructuraDeLaComparacion(pro, conOpciones) {
  const avena = await alimento(pro, 'avena');
  const arroz = await alimento(pro, 'arroz');
  const item = (catalogItemId, gramos, preparationState) => ({ catalogItemId, quantity: { value: gramos, unit: 'g' }, preparationState });
  const opcionesDelAlmuerzo = [{ label: 'Arroz', items: [item(arroz, 300, 'COOKED')] }, ...(conOpciones ? [{ label: 'Pollo', items: [item(await alimento(pro, 'pollo'), 200, 'COOKED')] }] : [])];
  return {
    dayTypes: [
      {
        label: 'Día habitual',
        meals: [
          { label: 'Desayuno', prescriptionMode: 'DISH_OPTIONS', options: [{ label: 'Avena', items: [item(avena, 80, 'RAW')] }] },
          { label: 'Almuerzo', prescriptionMode: 'DISH_OPTIONS', options: opcionesDelAlmuerzo },
        ],
      },
    ],
  };
}

/**
 * RP-20 (DL-188): el plan de las franjas. El almuerzo tiene dos opciones (arroz y pollo, 150 g cada una) y su rango
 * indicado sale de lo que aportan: el promedio de las dos, de 15 % menos a 15 % más, en gramos enteros. Así las marcas
 * caen cerca de la banda con cualquier composición del catálogo base, y bajar la cantidad del arroz las mueve.
 */
async function estructuraDeLasFranjas(pro) {
  const buscar = async (texto) => {
    const r = await pedir('POST', '/nutrition/catalog-items/search', { token: pro, cuerpo: { q: texto, limit: 5 }, clave: false });
    if (!r.data[0]) throw new Error(`el catálogo base no tiene «${texto}» (¿se aplicaron las migraciones?)`);
    return r.data[0];
  };
  const [avena, arroz, pollo] = [await buscar('avena'), await buscar('arroz'), await buscar('pollo')];
  const item = (a, gramos, preparationState) => ({ catalogItemId: a.catalogItemId, quantity: { value: gramos, unit: 'g' }, preparationState });
  const macro = (clave) => {
    const promedio = ((arroz.composition[clave] + pollo.composition[clave]) / 2) * 1.5;
    const max = Math.max(1, Math.ceil(promedio * 1.15));
    return { unit: 'g', min: Math.min(max, Math.floor(promedio * 0.85)), max };
  };
  return {
    estructura: {
      dayTypes: [
        {
          label: 'Día habitual',
          meals: [
            { label: 'Desayuno', prescriptionMode: 'DISH_OPTIONS', options: [{ label: 'Avena', items: [item(avena, 50, 'RAW')] }] },
            { label: 'Almuerzo', prescriptionMode: 'DISH_OPTIONS', options: [{ label: 'Arroz', items: [item(arroz, 150, 'COOKED')] }, { label: 'Pollo', items: [item(pollo, 150, 'COOKED')] }] },
          ],
        },
      ],
    },
    almuerzo: { protein: macro('proteinG'), carbohydrate: macro('carbohydrateG'), fat: macro('fatG') },
  };
}

async function evaluacionYObjetivo(pro, aseId) {
  const evaluacion = (await pedir('POST', `/advisees/${aseId}/nutrition/evaluations`, { token: pro, cuerpo: evaluacionNutricional(new Date(Date.now() - 2 * 3600_000)) })).data.evaluationId;
  const objetivo = (await pedir('POST', `/advisees/${aseId}/nutrition/objectives`, { token: pro, cuerpo: objetivoNutricional(evaluacion, new Date(Date.now() - 3600_000)) })).data;
  return { evaluacion, objetivo: objetivo.versionId };
}

/**
 * DL-192: la evaluación y el objetivo de Entrenamiento, y un borrador de plan con un ejercicio del catálogo de todos a RIR
 * 2 (tres series de 8). Sin notación: el profesional nunca eligió, así que nace en RIR.
 */
async function borradorDeEntrenamiento(pro, aseId) {
  const evaluacion = (
    await pedir('POST', `/advisees/${aseId}/training/evaluations`, {
      token: pro,
      cuerpo: {
        occurredAt: new Date(Date.now() - 2 * 3600_000).toISOString(),
        assessment: { entries: [{ concept: 'Experiencia en entrenamiento de fuerza', value: 'Dos años', source: 'REPORTED' }] },
        evidenceReferences: [],
        professionalNotes: null,
      },
    })
  ).data.evaluationId;
  const objetivo = (
    await pedir('POST', `/advisees/${aseId}/training/objectives`, {
      token: pro,
      cuerpo: { evaluationId: evaluacion, effectiveFrom: new Date(Date.now() - 3600_000).toISOString(), effectiveUntil: null, objective: { statement: 'Fuerza en los básicos.' }, rationale: 'Recorrido sintético.' },
    })
  ).data.versionId;
  const ejercicio = (await pedir('GET', '/training/exercises', { token: pro })).data.find((x) => x.available);
  const estructura = {
    blocks: [
      {
        label: 'Fase 1',
        sessions: [
          {
            label: 'Sesión A',
            prescriptions: [{ exerciseVersionId: ejercicio.versionId, sets: [1, 2, 3].map(() => ({ repetitions: { value: 8 } })), intensity: { criterion: 'RIR', target: { value: 2 } } }],
          },
        ],
      },
    ],
  };
  const plan = (await pedir('POST', `/advisees/${aseId}/training/plans`, { token: pro, cuerpo: { objectiveVersionId: objetivo, initialStructure: estructura } })).data;
  return { planId: plan.planId, ejercicio: ejercicio.name };
}

/** Una toma de peso por el flujo de la web (borrador y registro, API-ANT-07 y 11). */
async function toma(pro, aseId, fecha, peso) {
  const creada = (
    await pedir('POST', `/advisees/${aseId}/anthropometry/evaluation-drafts`, {
      token: pro,
      cuerpo: {
        occurredAt: instante(fecha, '08:30').toISOString(),
        // El «Perfil antropométrico completo» del catálogo que siembran las migraciones.
        specificationVersionId: '3e0b1b56-6e0a-4d1a-8f1a-6a6d2b6a2f10',
        source: { type: 'DIRECT_CAPTURE' },
        directMeasurements: [{ metricCode: 'peso', value: peso, unit: 'kg' }],
      },
    })
  ).data;
  return (await pedir('POST', `/anthropometry/evaluation-drafts/${creada.evaluationId}/register`, { token: pro, cuerpo: { expectedVersion: creada.version } })).data.evaluationId;
}

/** DL-200 · una toma con varias mediciones, por el flujo de la web (borrador y registro, API-ANT-07 y 11). */
async function tomaConMediciones(pro, aseId, fecha, mediciones) {
  const creada = (
    await pedir('POST', `/advisees/${aseId}/anthropometry/evaluation-drafts`, {
      token: pro,
      cuerpo: {
        occurredAt: instante(fecha, '08:30').toISOString(),
        specificationVersionId: '3e0b1b56-6e0a-4d1a-8f1a-6a6d2b6a2f10',
        source: { type: 'DIRECT_CAPTURE' },
        directMeasurements: Object.entries(mediciones).map(([metricCode, [value, unit]]) => ({ metricCode, value, unit })),
      },
    })
  ).data;
  return (await pedir('POST', `/anthropometry/evaluation-drafts/${creada.evaluationId}/register`, { token: pro, cuerpo: { expectedVersion: creada.version } })).data.evaluationId;
}

/** Las dos tomas de DL-200: la de hoy suma 82 mm de pliegues; la anterior, 89 mm y un kilo más. */
export const TOMA_JP7 = {
  edad: [30, 'años'], peso: [77, 'kg'], talla: [178, 'cm'],
  'pliegue-pectoral': [10, 'mm'], 'pliegue-axilar-media': [12, 'mm'], 'pliegue-triceps': [10, 'mm'], 'pliegue-subescapular': [14, 'mm'],
  'pliegue-abdominal': [16, 'mm'], 'pliegue-cresta-iliaca': [12, 'mm'], 'pliegue-muslo-frontal': [8, 'mm'],
  'diametro-biestiloideo': [5.8, 'cm'], 'diametro-femur': [9.8, 'cm'],
};
const TOMA_JP7_ANTERIOR = Object.fromEntries(Object.entries(TOMA_JP7).map(([k, [v, u]]) => [k, [k.startsWith('pliegue') ? v + 1 : k === 'peso' ? 78 : v, u]]));

export async function datos(estado) {
  const hoy = hoyCivil();
  for (const [recorrido, r] of Object.entries(RECORRIDOS)) {
    const e = estado[recorrido];
    // Con `--solo` de un extra, los de siempre no tienen cuentas en esta corrida.
    if (!e) continue;
    const pro = await sesion(e.pro.correo);
    // UF-11 (DL-169): la primera sesión del profesional configuraba su segundo factor; desde DL-177 no hace nada.
    await verificarSegundoFactor(e.pro.correo, pro);
    // DL-195: el recorrido guiado aparece solo la primera vez que se abre un editor, y es modal. Los recorridos que no lo
    // prueban empiezan con los dos omitidos, por la API, como si el profesional los hubiera cerrado antes.
    if (!r.recorridosSinVer) for (const t of dominio.RECORRIDOS_GUIADOS) await pedir('PUT', `/me/guided-tours/${t}`, { token: pro, cuerpo: { state: 'SKIPPED' }, clave: false });
    const ase = await sesion(e.ase.correo, 'APK');
    e.ase.nombre = nombreDeLaPersona(recorrido);
    await ponerNombre(ase, e.ase.nombre);
    await pedir('POST', '/me/health-data-consents', { token: ase, superficie: 'APK', cuerpo: { consentVersionId: dominio.VERSION_VIGENTE.DATOS_SALUD_BE.id } });
    e.vinculos = {};
    e.consentimientos = {};
    for (const alcance of vinculosDe(r)) {
      const { vinculoId, consentId } = await vincular(pro, ase, e.ase.id, alcance);
      e.vinculos[alcance] = vinculoId;
      e.consentimientos[alcance] = consentId;
    }

    if (r.datos.includes('objetivo')) await evaluacionYObjetivo(pro, e.ase.id);
    if (r.datos.includes('borrador-de-entrenamiento')) e.entrenamiento = await borradorDeEntrenamiento(pro, e.ase.id);
    if (r.datos.includes('borrador')) {
      const { objetivo } = await evaluacionYObjetivo(pro, e.ase.id);
      const plan = (await pedir('POST', `/advisees/${e.ase.id}/nutrition/plans`, { token: pro, cuerpo: { objectiveVersionId: objetivo, initialStructure: await estructura(pro) } })).data;
      e.borrador = { planId: plan.planId };
    }
    if (r.datos.includes('franjas')) {
      // RP-20: el borrador y el rango indicado del almuerzo (API-PLN-03, sin clave de idempotencia: va por su revisión).
      const { objetivo } = await evaluacionYObjetivo(pro, e.ase.id);
      const { estructura: inicial, almuerzo } = await estructuraDeLasFranjas(pro);
      const plan = (await pedir('POST', `/advisees/${e.ase.id}/nutrition/plans`, { token: pro, cuerpo: { objectiveVersionId: objetivo, initialStructure: inicial } })).data;
      const dia = plan.dayTypes[0];
      const leidos = (await pedir('GET', `/nutrition/plans/${plan.planId}/ranges`, { token: pro })).data;
      await pedir('PUT', `/nutrition/plans/${plan.planId}/ranges`, {
        token: pro,
        clave: false,
        cuerpo: { expectedRevision: leidos.revision, bodyWeight: null, dayTypes: [{ dayTypeId: dia.dayTypeId, day: null, meals: [{ mealId: dia.meals[1].mealId, range: almuerzo }] }] },
      });
      e.borrador = { planId: plan.planId };
    }
    if (r.datos.includes('borrador-de-entrenamiento-sin-saltos')) {
      // RP-22: la evaluación, el objetivo y un borrador con una sesión y un ejercicio creado a mano (no depende del catálogo
      // sembrado): tres series de 8, 60 kg y 90 s comunes. Todo sintético. Tiene su propia clave: «borrador-de-entrenamiento»
      // es el de `notacionDelEsfuerzo` (DL-192, arriba). Con la misma, cada uno de los dos escenarios armaba los dos
      // borradores para su persona y el segundo recibía 409 «Ya hay un borrador de este plan».
      const evaluacion = (
        await pedir('POST', `/advisees/${e.ase.id}/training/evaluations`, {
          token: pro,
          cuerpo: { occurredAt: new Date(Date.now() - 2 * 3600_000).toISOString(), assessment: { entries: [{ concept: 'Días por semana', value: 3, unit: 'días', source: 'REPORTED' }] }, evidenceReferences: [], professionalNotes: 'Datos sintéticos del recorrido de navegador.' },
        })
      ).data.evaluationId;
      const objetivo = (
        await pedir('POST', `/advisees/${e.ase.id}/training/objectives`, {
          token: pro,
          cuerpo: { evaluationId: evaluacion, effectiveFrom: new Date(Date.now() - 3600_000).toISOString(), effectiveUntil: null, objective: { statement: 'Objetivo sintético del recorrido de navegador.' }, rationale: 'Datos sintéticos del recorrido de navegador.' },
        })
      ).data.versionId;
      const ejercicio = (await pedir('POST', '/training/exercises', { token: pro, cuerpo: { name: 'Sentadilla del recorrido', muscleZones: [], didacticResources: [], provenance: { type: 'MANUAL_ENTRY' } } })).data.versionId;
      const serie = { repetitions: { value: 8 } };
      const estructura = { blocks: [{ label: 'Fase 1', sessions: [{ label: 'Piernas A', prescriptions: [{ exerciseVersionId: ejercicio, sets: [serie, serie, serie], intensity: null, suggestedLoad: { value: 60, unit: 'kg' }, restSeconds: 90 }] }] }] };
      e.borradorDeEntrenamiento = (await pedir('POST', `/advisees/${e.ase.id}/training/plans`, { token: pro, cuerpo: { objectiveVersionId: objetivo, initialStructure: estructura } })).data.planId;
    }
    if (r.datos.includes('objetivo-de-entrenamiento-con-1rm')) {
      // DL-199 (plantillaDeBe): la evaluación y el objetivo de Entrenamiento, sin plan, y el 1RM de la sentadilla trasera del
      // catálogo base declarado en 100 kg. Así la Plantilla de BE «Cuerpo completo» resuelve esa carga y deja las otras para
      // completar. Todo sintético.
      const evaluacion = (
        await pedir('POST', `/advisees/${e.ase.id}/training/evaluations`, {
          token: pro,
          cuerpo: { occurredAt: new Date(Date.now() - 2 * 3600_000).toISOString(), assessment: { entries: [{ concept: 'Días por semana', value: 3, unit: 'días', source: 'REPORTED' }] }, evidenceReferences: [], professionalNotes: 'Datos sintéticos del recorrido de navegador.' },
        })
      ).data.evaluationId;
      await pedir('POST', `/advisees/${e.ase.id}/training/objectives`, {
        token: pro,
        cuerpo: { evaluationId: evaluacion, effectiveFrom: new Date(Date.now() - 3600_000).toISOString(), effectiveUntil: null, objective: { statement: 'Fuerza general, tres días.' }, rationale: 'Recorrido sintético.' },
      });
      const plantillas = (await pedir('GET', '/training/be-templates', { token: pro })).data;
      const sentadilla = plantillas.find((x) => x.key === 'BE-CUERPO-COMPLETO').phases[0].sessions[0].exercises[0];
      await pedir('POST', `/advisees/${e.ase.id}/training/one-rep-max`, { token: pro, cuerpo: { origin: 'DECLARED', exerciseId: sentadilla.exerciseId, localDate: hoy, value: { value: 100, unit: 'kg' }, note: null } });
    }
    if (r.datos.includes('entrenamiento-registrado')) {
      // DL-199 (editorTanda3Cardio): un plan activo con «Sentadilla del recorrido» 3 × 8 con 60 kg y un ciclismo propio; la
      // persona registra hoy las tres series (8, 8 y 8 con 60 kg, RIR 2) desde la APK; y el borrador sucesor, que es el que
      // abre el editor. Así «La vez pasada» tiene una vez y BE sugiere +2,5 kg. Todo sintético.
      const evaluacion = (
        await pedir('POST', `/advisees/${e.ase.id}/training/evaluations`, {
          token: pro,
          cuerpo: { occurredAt: new Date(Date.now() - 2 * 3600_000).toISOString(), assessment: { entries: [{ concept: 'Días por semana', value: 3, unit: 'días', source: 'REPORTED' }] }, evidenceReferences: [], professionalNotes: 'Datos sintéticos del recorrido de navegador.' },
        })
      ).data.evaluationId;
      const objetivo = (
        await pedir('POST', `/advisees/${e.ase.id}/training/objectives`, {
          token: pro,
          cuerpo: { evaluationId: evaluacion, effectiveFrom: new Date(Date.now() - 3600_000).toISOString(), effectiveUntil: null, objective: { statement: 'Objetivo sintético del recorrido de navegador.' }, rationale: 'Datos sintéticos del recorrido de navegador.' },
        })
      ).data.versionId;
      const crear = async (name) => (await pedir('POST', '/training/exercises', { token: pro, cuerpo: { name, muscleZones: [], didacticResources: [], provenance: { type: 'MANUAL_ENTRY' } } })).data.versionId;
      const sentadilla = await crear('Sentadilla del recorrido');
      const ciclismo = await crear('Ciclismo del recorrido');
      const serie = { repetitions: { value: 8 } };
      const estructura = {
        blocks: [
          {
            label: 'Fase 1',
            sessions: [
              {
                label: 'Piernas A',
                prescriptions: [
                  { prescriptionId: 'rx-sentadilla', exerciseVersionId: sentadilla, sets: [serie, serie, serie], intensity: null, suggestedLoad: { value: 60, unit: 'kg' }, restSeconds: 90 },
                  { prescriptionId: 'rx-ciclismo', exerciseVersionId: ciclismo, sets: [serie], intensity: null },
                ],
              },
            ],
          },
        ],
      };
      const activo = (await pedir('POST', `/advisees/${e.ase.id}/training/plans`, { token: pro, cuerpo: { objectiveVersionId: objetivo, initialStructure: estructura } })).data;
      await pedir('POST', `/training/plans/${activo.planId}/activate`, { token: pro, cuerpo: { expectedVersion: activo.version } });
      const [ocurrencia] = (await pedir('GET', '/me/training/today', { token: ase, superficie: 'APK' })).data.occurrences;
      const borrador = (await pedir('PUT', `/training/occurrences/${ocurrencia.occurrenceId}/execution-draft`, { token: ase, superficie: 'APK', cuerpo: {}, clave: false })).data;
      const hecha = (n) => ({ setIndex: n, load: { value: 60, unit: 'kg' }, completedRepetitions: 8, rir: 2, perceivedExertion: null });
      const guardado = (
        await pedir('PATCH', `/training/execution-drafts/${borrador.draftId}`, {
          token: ase,
          superficie: 'APK',
          cuerpo: { expectedVersion: borrador.version, changes: { granularity: 'SET', sessionCondition: 'COMPLETED', exercises: [{ prescriptionId: 'rx-sentadilla', performedExerciseVersionId: sentadilla, sets: [1, 2, 3].map(hecha) }] } },
        })
      ).data;
      await pedir('POST', `/training/execution-drafts/${borrador.draftId}/confirm`, { token: ase, superficie: 'APK', cuerpo: { expectedVersion: guardado.version } });
      e.borradorDeEntrenamiento = (await pedir('POST', `/advisees/${e.ase.id}/training/plans`, { token: pro, cuerpo: { objectiveVersionId: objetivo, basedOnPlanId: activo.planId } })).data.planId;
    }
    if (r.datos.includes('plan-con-revision')) {
      const { objetivo } = await evaluacionYObjetivo(pro, e.ase.id);
      const proxima = diaMas(hoy, 3);
      const plan = (await pedir('POST', `/advisees/${e.ase.id}/nutrition/plans`, { token: pro, cuerpo: { objectiveVersionId: objetivo, initialStructure: await estructura(pro), nextReviewAt: proxima } })).data;
      await pedir('POST', `/nutrition/plans/${plan.planId}/activate`, { token: pro, cuerpo: { expectedVersion: plan.version } });
      e.plan = { planId: plan.planId, proximaRevision: proxima };
    }
    if (r.datos.includes('comidas-del-plan')) {
      // Un plan activo de dos comidas (desayuno y almuerzo). La persona registra desde la APK: anteayer las dos, con las
      // porciones del plan; ayer, solo el desayuno. Hoy, nada todavía.
      const { objetivo } = await evaluacionYObjetivo(pro, e.ase.id);
      const plan = (await pedir('POST', `/advisees/${e.ase.id}/nutrition/plans`, { token: pro, cuerpo: { objectiveVersionId: objetivo, initialStructure: await estructura(pro) } })).data;
      await pedir('POST', `/nutrition/plans/${plan.planId}/activate`, { token: pro, cuerpo: { expectedVersion: plan.version } });
      const opciones = (await pedir('GET', '/me/nutrition/today/options', { token: ase, superficie: 'APK' })).data;
      const [desayuno, almuerzo] = opciones.meals;
      const registrarComida = (comida, fecha, hora) =>
        pedir('POST', '/me/nutrition/meal-records', {
          token: ase,
          superficie: 'APK',
          cuerpo: { kind: 'PLAN_OPTION', activePlanId: opciones.plan.planId, dayTypeId: opciones.selectedDayTypeId, mealId: comida.mealId, optionId: comida.options[0].optionId, occurredAt: instante(fecha, hora).toISOString(), consumption: { status: 'PLAN_PORTIONS' }, observation: null },
        });
      const anteayer = diaMas(hoy, -2);
      const ayer = diaMas(hoy, -1);
      const desayunoAnteayer = (await registrarComida(desayuno, anteayer, '08:30')).data;
      const almuerzoAnteayer = (await registrarComida(almuerzo, anteayer, '13:00')).data;
      await registrarComida(desayuno, ayer, '08:30');
      // DL-153, D-2 (criterios de Dirección del 2026-10-24): hace tres días, el desayuno con la opción del plan y, en el
      // almuerzo, una comida diferente sin cantidades. El almuerzo tiene registro sin ser la opción del plan; el día es un
      // subtotal por la cantidad, no por una comida sin registro.
      const haceTres = diaMas(hoy, -3);
      await registrarComida(desayuno, haceTres, '08:30');
      await pedir('POST', '/me/nutrition/meal-records', {
        token: ase,
        superficie: 'APK',
        cuerpo: { kind: 'DIFFERENT', activePlanId: opciones.plan.planId, dayTypeId: opciones.selectedDayTypeId, mealId: almuerzo.mealId, occurredAt: instante(haceTres, '13:00').toISOString(), description: 'Una pizza con amigos', approximateQuantity: null, mediaIds: [] },
      });
      e.comidas = { anteayer, ayer, haceTres, faltante: almuerzo.label, desayuno: desayuno.label, almuerzo: almuerzo.label, planVersionId: opciones.plan.planId, objetivo, desayunoAnteayer, almuerzoAnteayer };
    }
    if (r.datos.includes('revision-con-evidencia')) {
      // DL-154: el profesional revisa con las dos comidas de anteayer y la versión del plan (no con el desayuno de ayer, que
      // está en el período). Después de la revisión, la persona deshace el almuerzo de anteayer desde la APK, y el
      // profesional activa otra versión del plan: la revisada no cambia, deja de ser la vigente (D-2).
      const { anteayer, ayer, desayunoAnteayer, almuerzoAnteayer, planVersionId, objetivo } = e.comidas;
      const revision = (
        await pedir('POST', `/advisees/${e.ase.id}/nutrition/reviews`, {
          token: pro,
          cuerpo: {
            period: { start: anteayer, end: ayer, timeZone: ZONA },
            evidenceReferences: [
              { type: 'EXECUTION', id: desayunoAnteayer.recordId },
              { type: 'EXECUTION', id: almuerzoAnteayer.recordId },
              { type: 'PLAN_VERSION', id: planVersionId },
            ],
            interpretation: 'Registró las dos comidas de anteayer. Interpretación sintética del recorrido.',
            result: 'MAINTAIN',
            rationale: 'Fundamento sintético del recorrido.',
            nextAction: { description: 'Seguir con el plan.' },
          },
        })
      ).data;
      await pedir('POST', `/nutrition/meal-records/${almuerzoAnteayer.recordId}/annulment`, { token: ase, superficie: 'APK', cuerpo: { reason: 'Me equivoqué de día', expectedVersion: almuerzoAnteayer.version } });
      const sucesora = (await pedir('POST', `/advisees/${e.ase.id}/nutrition/plans`, { token: pro, cuerpo: { objectiveVersionId: objetivo, initialStructure: await estructura(pro) } })).data;
      await pedir('POST', `/nutrition/plans/${sucesora.planId}/activate`, { token: pro, cuerpo: { expectedVersion: sucesora.version } });
      e.revision = { reviewId: revision.reviewId };
    }
    if (r.datos.includes('administracion')) {
      // La cuenta del navegador queda incorporada, con su código para configurar el autenticador en la consola. La otra
      // configura el suyo por la API, como lo haría desde su propia consola.
      const codigo = incorporar(e.admin.correo, NOMBRE_DEL_ADMINISTRADOR);
      const codigoDelOtro = incorporar(e.otroAdmin.correo, NOMBRE_DEL_OTRO_ADMINISTRADOR);
      const token = (await pedir('POST', '/admin/auth/sessions', { cuerpo: { identifier: e.otroAdmin.correo, credential: CREDENCIAL }, clave: false })).data.session.accessToken;
      const configuracion = (await pedir('POST', '/admin/auth/second-factor/enrollment', { token, cuerpo: { incorporationCode: codigoDelOtro }, clave: false })).data;
      await pedir('POST', '/admin/auth/second-factor/enrollment/confirm', { token, cuerpo: { code: codigoTotp(configuracion.secret) }, clave: false });
      SECRETOS.set('administracion', { codigoDeIncorporacion: codigo, secretoDelOtro: configuracion.secret });
    }
    if (r.datos.includes('comparacion') || r.datos.includes('comparacion-con-opciones')) {
      // DL-158 (WP-NUTRICION-COMPARACION): dos versiones del objetivo —la segunda, desde anteayer, con otras calorías y
      // otras proteínas— y un plan de dos comidas. Sin alternativas, cada comida tiene una opción y el día tiene indicado;
      // con alternativas, el almuerzo tiene dos y el día no. Registros desde la APK: hace seis días, las dos comidas; hace
      // cinco, nada (un hueco); hace cuatro, solo el desayuno; hace tres, el desayuno y algo diferente en el almuerzo;
      // ayer, las dos (con alternativas, la segunda opción del almuerzo). Hoy, nada todavía.
      const conOpciones = r.datos.includes('comparacion-con-opciones');
      const dia = (n) => diaMas(hoy, -n);
      const evaluacion = (await pedir('POST', `/advisees/${e.ase.id}/nutrition/evaluations`, { token: pro, cuerpo: evaluacionNutricional(instante(dia(9), '10:00')) })).data.evaluationId;
      const objetivo = (desde, kcal, proteinas) => ({
        ...objetivoNutricional(evaluacion, desde),
        estimatedEnergyRequirement: { value: kcal, unit: 'kcal/day' },
        macronutrientDistribution: { protein: { value: proteinas, unit: 'g/day' }, carbohydrate: { value: 220, unit: 'g/day' }, fat: { value: 65, unit: 'g/day' } },
      });
      // Un objetivo sintético cerca de lo que indica el plan (los dos números son del recorrido, no una recomendación).
      await pedir('POST', `/advisees/${e.ase.id}/nutrition/objectives`, { token: pro, cuerpo: objetivo(instante(dia(8), '09:00'), 750, 26) });
      const vigente = (await pedir('POST', `/advisees/${e.ase.id}/nutrition/objectives`, { token: pro, cuerpo: objetivo(instante(dia(2), '09:00'), 700, 24) })).data.versionId;
      const initialStructure = await estructuraDeLaComparacion(pro, conOpciones);
      const plan = (await pedir('POST', `/advisees/${e.ase.id}/nutrition/plans`, { token: pro, cuerpo: { objectiveVersionId: vigente, initialStructure } })).data;
      await pedir('POST', `/nutrition/plans/${plan.planId}/activate`, { token: pro, cuerpo: { expectedVersion: plan.version } });
      const opciones = (await pedir('GET', '/me/nutrition/today/options', { token: ase, superficie: 'APK' })).data;
      const [desayuno, almuerzo] = opciones.meals;
      const delAlmuerzo = almuerzo.options[almuerzo.options.length - 1];
      const registrar = (comida, opcion, fecha, hora) =>
        pedir('POST', '/me/nutrition/meal-records', {
          token: ase,
          superficie: 'APK',
          cuerpo: { kind: 'PLAN_OPTION', activePlanId: opciones.plan.planId, dayTypeId: opciones.selectedDayTypeId, mealId: comida.mealId, optionId: opcion.optionId, occurredAt: instante(fecha, hora).toISOString(), consumption: { status: 'PLAN_PORTIONS' }, observation: null },
        });
      await registrar(desayuno, desayuno.options[0], dia(6), '08:30');
      await registrar(almuerzo, delAlmuerzo, dia(6), '13:00');
      await registrar(desayuno, desayuno.options[0], dia(4), '08:30');
      await registrar(desayuno, desayuno.options[0], dia(3), '08:30');
      await pedir('POST', '/me/nutrition/meal-records', {
        token: ase,
        superficie: 'APK',
        cuerpo: { kind: 'DIFFERENT', activePlanId: opciones.plan.planId, dayTypeId: opciones.selectedDayTypeId, mealId: almuerzo.mealId, occurredAt: instante(dia(3), '13:00').toISOString(), description: 'Una pizza con amigos', approximateQuantity: null, mediaIds: [] },
      });
      await registrar(desayuno, desayuno.options[0], dia(1), '08:30');
      await registrar(almuerzo, delAlmuerzo, dia(1), '13:00');
      // Lo que dice la API, para comparar con la pantalla: el gráfico, la lectura, la tabla y el origen dicen lo mismo.
      const leer = async (metrica) => (await pedir('GET', `/advisees/${e.ase.id}/projections/NUTRITION_PRESCRIBED_VS_RECORDED?metric=${metrica}&periodStart=${dia(7)}&periodEnd=${hoy}`, { token: pro })).data.result;
      e.comparacion = { hoy, desde: dia(7), ayer: dia(1), anteayer: dia(2), haceTres: dia(3), haceSeis: dia(6), almuerzo: almuerzo.label, energia: await leer('ENERGY'), proteinas: await leer('PROTEIN') };
    }
    if (r.datos.includes('formulario-sin-responder')) {
      // UX-D01: un formulario de Nutrición pedido y sin responder, para la fila con monograma de «Esperan respuesta». La
      // primera plantilla de Nutrición del catálogo que se pueda pedir entera (una versión V2 no se sirve por FRM-02).
      const plantillas = (await pedir('GET', '/form-templates?domain=NUTRICION', { token: pro })).data;
      const intentos = [];
      for (const plantilla of plantillas) {
        // Los formularios de inicio son V2 (DL-164): su definición la sirve FRI-01, no FRM-02; la de formato 3 (DL-165),
        // a un cliente que declara leerla, como el website.
        const capacidades = dominio.CAPACIDAD_FORMULARIOS_FORMATO_3;
        const definicion = await pedir('GET', `/form-templates/${plantilla.templateId}/versions/${plantilla.latestVersionId}/definition`, { token: pro, capacidades, esperado: [200, 404, 409, 422] });
        const codigos = [...new Set([...JSON.stringify(definicion?.data ?? {}).matchAll(/"fieldCode":"([^"]+)"/g)].map((m) => m[1]))];
        if (codigos.length === 0) {
          intentos.push(`${plantilla.key}: sin campos por FRI-01 (${definicion?.error?.code ?? 'sin secciones'})`);
          continue;
        }
        const pedido = await pedir('POST', `/advisees/${e.ase.id}/form-requests`, {
          token: pro,
          cuerpo: { templateVersionId: plantilla.latestVersionId, purpose: 'Conocer tus comidas de todos los días', scope: 'NUTRICION', requestedFieldCodes: codigos, requiredFieldCodes: [] },
          capacidades,
          esperado: [201, 400, 403, 404, 409, 422],
        });
        if (pedido?.data?.formRequestId) {
          e.formulario = { formRequestId: pedido.data.formRequestId, plantilla: plantilla.name };
          break;
        }
        intentos.push(`${plantilla.key}: ${JSON.stringify(pedido?.error ?? pedido).slice(0, 300)}`);
      }
      if (!e.formulario) throw new Error(`no se pudo pedir ningún formulario de Nutrición para «Esperan respuesta» (${plantillas.length} plantillas): ${intentos.join(' | ')}`);
    }
    if (r.datos.includes('tomas-jp7')) {
      e.tomasJp7 = {
        anterior: await tomaConMediciones(pro, e.ase.id, diaMas(hoy, -14), TOMA_JP7_ANTERIOR),
        actual: await tomaConMediciones(pro, e.ase.id, diaMas(hoy, -1), TOMA_JP7),
      };
    }
    if (r.datos.includes('tomas')) {
      const pesos = [
        [diaMas(hoy, -20), 81.2],
        [diaMas(hoy, -12), 80.5],
        [diaMas(hoy, -4), 79.9],
      ];
      e.tomas = [];
      for (const [fecha, peso] of pesos) e.tomas.push({ fecha, peso, evaluationId: await toma(pro, e.ase.id, fecha, peso) });
    }
    if (r.datos.includes('recetas-con-tipo')) {
      // DL-238: dos recetas propias, una de desayuno con avena y un snack con banana, con su tipo de comida.
      const ingrediente = async (texto, gramos) => {
        const a = (await pedir('POST', '/nutrition/catalog-items/search', { token: pro, cuerpo: { q: texto, limit: 5 }, clave: false })).data[0];
        return { catalogItemId: a.catalogItemId, catalogItemVersionId: a.versionId, quantity: { value: gramos, unit: 'g' }, preparationState: 'RAW' };
      };
      const crear = async (name, mealTypes, ingredientes) =>
        (await pedir('POST', '/nutrition/recipes', { token: pro, cuerpo: { name, description: null, servings: 1, steps: [], ingredients: ingredientes, mealTypes } })).data.recipeId;
      e.recetasConTipo = {
        desayuno: await crear('Avena con leche del recorrido', ['BREAKFAST_OR_SNACK_MEAL'], [await ingrediente('avena', 40), await ingrediente('leche', 200)]),
        snack: await crear('Banana con maní del recorrido', ['SNACK'], [await ingrediente('banana', 120), await ingrediente('mani', 20)]),
      };
    }
    if (r.datos.includes('informe-registrado')) {
      // DL-236: la revisión de Nutrición con su informe, como la registra el armado web: dos hallazgos (las calorías y las
      // proteínas alineadas, con un tramo; la figura de las dos tomas, con un punto en el abdominal), el recap con el
      // progreso físico y la constancia, y la decisión. La evidencia y la interpretación las deriva BE.
      const desde = diaMas(hoy, -14);
      const ayer = diaMas(hoy, -1);
      const periodo = { start: desde, end: ayer };
      const informe = {
        findings: [
          {
            title: 'La semana pasada se cortaron los registros',
            explanation: 'En el tramo A registraste menos comidas y las proteínas bajaron. Los días sin registro no los contamos como cero.\nLo vemos en los dos gráficos: pasan a la vez. No decimos que una cosa llevó a la otra.',
            evidence: {
              kind: 'CHARTS',
              charts: [
                { kind: 'SUGGESTED', chartId: 'nutricion.energia-por-dia', exercise: null, bodyMetric: null },
                { kind: 'CUSTOM', title: 'Proteínas', series: [{ metricId: 'nutricion.proteinas', exerciseKey: null, setIndex: null, unit: null }], mode: 'PANELS' },
              ],
              period: periodo,
            },
            signals: [{ kind: 'RANGE', start: diaMas(hoy, -6), end: diaMas(hoy, -3), label: 'Semana de exámenes' }],
          },
          {
            title: 'Vas hacia tu objetivo',
            explanation: 'En las dos semanas bajaron los pliegues y el peso, que es lo que buscás.',
            evidence: { kind: 'FIGURE', currentTakeId: e.tomasJp7.actual, comparedTakeId: e.tomasJp7.anterior, measures: ['pliegue-abdominal', 'pliegue-triceps', 'pliegue-subescapular', 'peso'] },
            signals: [{ kind: 'POINT', at: { kind: 'TAKE', takeId: e.tomasJp7.actual }, siteKey: 'pliegue-abdominal', label: null }],
          },
        ],
        recap: {
          format: 'STORY_9_16',
          items: [
            { finding: 1, phrase: 'Los exámenes movieron todo' },
            { finding: 2, phrase: 'Vas hacia tu objetivo' },
          ],
          includePhotos: false,
          includeMeasures: false,
          progress: {
            physical: { against: 'PREVIOUS', measures: [{ key: 'pliegue-abdominal', desired: 'DECREASE' }, { key: 'peso', desired: 'DECREASE' }] },
            strength: null,
            consistency: { unit: 'DAYS' },
          },
        },
      };
      const revision = (
        await pedir('POST', `/advisees/${e.ase.id}/nutrition/reviews`, {
          token: pro,
          cuerpo: {
            period: { ...periodo, timeZone: ZONA },
            evidenceReferences: [],
            interpretation: '',
            result: 'ADJUST',
            rationale: 'La semana de exámenes cortó los registros; las tomas van hacia lo que buscás. Sumamos un almuerzo rápido.',
            nextAction: { description: 'Un almuerzo rápido para los días de exámenes.', nextReviewAt: diaMas(hoy, 14) },
            report: informe,
            // DL-240: la instantánea que arma el armado al registrar (acá, sintética): las calorías y las proteínas de cada día,
            // con dos días sin dato. Con ella, las salidas dibujan al instante, sin volver a leer.
            reportChartData: {
              dataAsOf: hoy,
              charts: informe.findings[0].evidence.charts.map((graph, k) => ({
                key: dominio.claveDelGraficoDelInforme(graph),
                title: k === 0 ? 'Calorías registradas por día' : 'Proteínas',
                period: periodo,
                series: [
                  {
                    metricId: k === 0 ? 'nutricion.energia' : 'nutricion.proteinas',
                    label: k === 0 ? 'Calorías' : 'Proteínas',
                    unit: k === 0 ? 'kcal' : 'g',
                    values: dominio.valoresDeLosPuntos(
                      Array.from({ length: 14 }, (_, n) => {
                        const fecha = diaMas(desde, n);
                        const sinDato = n === 9 || n === 10;
                        return [fecha, sinDato ? null : k === 0 ? 1800 + ((n * 137) % 500) - (n >= 8 && n <= 11 ? 600 : 0) : 90 + ((n * 17) % 40) - (n >= 8 && n <= 11 ? 35 : 0)];
                      }),
                      periodo,
                    ),
                  },
                ],
              })),
            },
          },
        })
      ).data;
      e.informe = { reviewId: revision.reviewId, desde, ayer };
    }
  }
  if (estado.simulacro) await datosDelSimulacro(estado.simulacro, hoy);
  if (estado.informeConFotos) await datosDelInformeConFotos(estado.informeConFotos, hoy);
  return estado;
}

/**
 * Una foto sintética de chequeo: una silueta dibujada (ninguna foto de una persona real), de frente o de perfil, sobre un
 * fondo liso; `cintura` cambia de una fecha a otra para que la comparación se vea.
 */
async function siluetaSintetica(pose, cintura, fondo) {
  const sharp = (await import('sharp')).default;
  const ancho = pose === 'SIDE' ? 0.6 : 1;
  const cuerpo = `<ellipse cx="300" cy="160" rx="${70 * ancho}" ry="85" fill="#4b5563"/>
    <path d="M${300 - 120 * ancho} 270 Q300 240 ${300 + 120 * ancho} 270 L${300 + cintura * ancho} 560 Q300 600 ${300 - cintura * ancho} 560 Z" fill="#6b7280"/>
    <rect x="${300 - 95 * ancho}" y="560" width="${80 * ancho}" height="300" rx="30" fill="#6b7280"/>
    <rect x="${300 + 15 * ancho}" y="560" width="${80 * ancho}" height="300" rx="30" fill="#6b7280"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900"><rect width="600" height="900" fill="${fondo}"/>${cuerpo}</svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 88 }).toBuffer();
}

/** Sube una foto de chequeo por la API (API-MED-01 y 02), como la APK. */
async function subirFotoDeChequeo(ase, bytes) {
  const intencion = (await pedir('POST', '/me/media/upload-intents', { token: ase, superficie: 'APK', cuerpo: { purpose: 'CHECK_IN_PHOTO', contentType: 'image/jpeg', byteSize: bytes.length, provenance: 'PERSON_PROVIDED', authorship: null } })).data;
  const r = await fetch(`${API}/api/v1${intencion.uploadPath}`, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: bytes });
  if (!r.ok) throw new Error(`subir la foto: ${r.status} ${(await r.text()).slice(0, 300)}`);
  return (await r.json()).data.mediaId;
}

/**
 * El estado de `informeConFotos`: la persona (A3, vínculo de Nutrición con su B2, un plan activo) saca dos chequeos de
 * frente y de perfil, hace 30 días y hoy, y se los comparte a su profesional con el permiso propio; el profesional registra
 * una revisión con un hallazgo de fotos de frente, con la cortina.
 */
async function datosDelInformeConFotos(e, hoy) {
  const x = EXTRAS.informeConFotos;
  const pro = await sesion(e.pro.correo);
  await verificarSegundoFactor(e.pro.correo, pro);
  for (const t of dominio.RECORRIDOS_GUIADOS) await pedir('PUT', `/me/guided-tours/${t}`, { token: pro, cuerpo: { state: 'SKIPPED' }, clave: false });
  const ase = await sesion(e.historia.correo, 'APK');
  e.historia.nombre = x.historia;
  await ponerNombre(ase, x.historia);
  await pedir('POST', '/me/health-data-consents', { token: ase, superficie: 'APK', cuerpo: { consentVersionId: dominio.VERSION_VIGENTE.DATOS_SALUD_BE.id } });
  const { vinculoId } = await vincular(pro, ase, e.historia.id, 'NUTRICION');
  e.historia.vinculo = vinculoId;
  const dia = (n) => diaMas(hoy, -n);
  const evaluacion = (await pedir('POST', `/advisees/${e.historia.id}/nutrition/evaluations`, { token: pro, cuerpo: evaluacionNutricional(instante(dia(35), '10:00')) })).data.evaluationId;
  const objetivo = (await pedir('POST', `/advisees/${e.historia.id}/nutrition/objectives`, { token: pro, cuerpo: objetivoNutricional(evaluacion, instante(dia(34), '09:00')) })).data.versionId;
  const plan = (await pedir('POST', `/advisees/${e.historia.id}/nutrition/plans`, { token: pro, cuerpo: { objectiveVersionId: objetivo, initialStructure: await estructuraDeLaComparacion(pro, true), nextReviewAt: hoy } })).data;
  await pedir('POST', `/nutrition/plans/${plan.planId}/activate`, { token: pro, cuerpo: { expectedVersion: plan.version } });

  // Los dos chequeos, de frente y de perfil.
  const chequeo = async (takenOn, cintura, fondo) => {
    const photos = [];
    for (const pose of ['FRONT', 'SIDE']) photos.push({ pose, mediaId: await subirFotoDeChequeo(ase, await siluetaSintetica(pose, cintura, fondo)) });
    return (await pedir('POST', '/me/check-in-photos', { token: ase, superficie: 'APK', cuerpo: { takenOn, photos } })).data.checkIn.checkInId;
  };
  const antes = await chequeo(dia(30), 130, '#e5e7eb');
  const despues = await chequeo(hoy, 112, '#dbe4ee');

  // El permiso propio de las fotos, desde la pantalla de los permisos de la APK nueva.
  const capacidades = dominio.CAPACIDAD_FOTOS_DE_CHEQUEO;
  const propuesta = (await pedir('GET', '/me/sharing-proposal', { token: ase, superficie: 'APK', capacidades })).data;
  const cosa = propuesta.items.find((i) => i.key === `CHECK_IN_PHOTOS:${e.pro.id}`);
  await pedir('POST', '/me/sharing-choices', { token: ase, superficie: 'APK', capacidades, cuerpo: { relationshipId: null, expectedVersion: propuesta.version, acceptedTextIds: [cosa.textId], choices: [cosa.key] } });

  // La revisión con el hallazgo de fotos, con la cortina.
  const periodo = { start: dia(14), end: dia(1) };
  const revision = (
    await pedir('POST', `/advisees/${e.historia.id}/nutrition/reviews`, {
      token: pro,
      cuerpo: {
        period: { ...periodo, timeZone: ZONA },
        evidenceReferences: [],
        interpretation: '',
        result: 'MAINTAIN',
        rationale: 'Las fotos muestran el cambio que buscabas; seguimos con el plan.',
        nextAction: { description: 'Otro chequeo de fotos en un mes.', nextReviewAt: diaMas(hoy, 30) },
        report: {
          findings: [
            {
              title: 'En la foto de frente se nota la cintura',
              explanation: 'Con la misma pose y la misma guía, en un mes la cintura se ve más angosta. Lo vemos en las dos fotos; no decimos por qué.',
              evidence: { kind: 'PHOTOS', pose: 'FRONT', checkAId: antes, checkBId: despues, mode: 'CURTAIN' },
              signals: [],
            },
          ],
        },
      },
    })
  ).data;
  e.informe = { reviewId: revision.reviewId };
}

/**
 * El estado del `simulacro` (demo del 4/12), todo sintético y por la API, como lo haría cada uno desde su superficie:
 * - el profesional, con los recorridos guiados ya vistos (como la cuenta de la demo, que ya los cerró);
 * - la persona NUEVA: solo su cuenta y su nombre. Sin A3, sin vínculos: se la invita en vivo y acepta desde el teléfono;
 * - la persona CON HISTORIA: A3, vínculos de Nutrición y Entrenamiento con su B2; en Nutrición, evaluación, objetivo y un
 *   plan activo (desayuno con una opción; almuerzo con dos), cuatro semanas de comidas registradas desde la APK (con
 *   huecos y algunas comidas diferentes) y una revisión «Mantener» de hace dos semanas, aplicada; en Entrenamiento, un
 *   plan activo con una sesión y la de hoy registrada.
 */
async function datosDelSimulacro(e, hoy) {
  const x = EXTRAS.simulacro;
  const pro = await sesion(e.pro.correo);
  await verificarSegundoFactor(e.pro.correo, pro);
  for (const t of dominio.RECORRIDOS_GUIADOS) await pedir('PUT', `/me/guided-tours/${t}`, { token: pro, cuerpo: { state: 'SKIPPED' }, clave: false });

  // La persona nueva: su cuenta (con su nombre), nada más.
  const nueva = await sesion(e.nueva.correo, 'APK');
  e.nueva.nombre = x.nueva;
  await ponerNombre(nueva, x.nueva);

  // La persona con historia.
  const ase = await sesion(e.historia.correo, 'APK');
  const h = e.historia;
  h.nombre = x.historia;
  await ponerNombre(ase, x.historia);
  await pedir('POST', '/me/health-data-consents', { token: ase, superficie: 'APK', cuerpo: { consentVersionId: dominio.VERSION_VIGENTE.DATOS_SALUD_BE.id } });
  h.vinculos = {};
  for (const alcance of x.habilitado) h.vinculos[alcance] = (await vincular(pro, ase, h.id, alcance)).vinculoId;

  // Nutrición: la evaluación de hace cinco semanas, el objetivo y el plan activo.
  const dia = (n) => diaMas(hoy, -n);
  // Los textos se leen en las capturas de la demo: sintéticos, pero de un caso (y los macros suman las kcal del objetivo).
  const evaluacion = (
    await pedir('POST', `/advisees/${h.id}/nutrition/evaluations`, {
      token: pro,
      cuerpo: { ...evaluacionNutricional(instante(dia(35), '10:00')), context: 'Primera consulta.', professionalNotes: 'Quiere ordenar el almuerzo de los días de trabajo.' },
    })
  ).data.evaluationId;
  const objetivo = (
    await pedir('POST', `/advisees/${h.id}/nutrition/objectives`, {
      token: pro,
      cuerpo: {
        ...objetivoNutricional(evaluacion, instante(dia(34), '09:00')),
        estimatedEnergyRequirement: { value: 2300, unit: 'kcal/day' },
        macronutrientDistribution: { protein: { value: 140, unit: 'g/day' }, carbohydrate: { value: 300, unit: 'g/day' }, fat: { value: 60, unit: 'g/day' } },
        mealDistribution: 'Desayuno y almuerzo del plan; el resto, libre.',
        rationale: 'Sostener el peso y ordenar el almuerzo de los días de trabajo.',
      },
    })
  ).data.versionId;
  const plan = (await pedir('POST', `/advisees/${h.id}/nutrition/plans`, { token: pro, cuerpo: { objectiveVersionId: objetivo, initialStructure: await estructuraDeLaComparacion(pro, true), nextReviewAt: hoy } })).data;
  await pedir('POST', `/nutrition/plans/${plan.planId}/activate`, { token: pro, cuerpo: { expectedVersion: plan.version } });
  const opciones = (await pedir('GET', '/me/nutrition/today/options', { token: ase, superficie: 'APK' })).data;
  const [desayuno, almuerzo] = opciones.meals;
  const base = { activePlanId: opciones.plan.planId, dayTypeId: opciones.selectedDayTypeId };
  const opcion = (comida, o, fecha, hora) =>
    pedir('POST', '/me/nutrition/meal-records', { token: ase, superficie: 'APK', cuerpo: { kind: 'PLAN_OPTION', ...base, mealId: comida.mealId, optionId: o.optionId, occurredAt: instante(fecha, hora).toISOString(), consumption: { status: 'PLAN_PORTIONS' }, observation: null } });
  const diferente = (comida, fecha, hora, description) =>
    pedir('POST', '/me/nutrition/meal-records', { token: ase, superficie: 'APK', cuerpo: { kind: 'DIFFERENT', ...base, mealId: comida.mealId, occurredAt: instante(fecha, hora).toISOString(), description, approximateQuantity: null, mediaIds: [] } });
  // Cuatro semanas, de hace 28 días a ayer: el desayuno casi todos los días (falta uno de cada seis); el almuerzo, una
  // opción u otra, con una comida diferente cada nueve días y un hueco cada siete. Hoy, nada todavía.
  const registros = [];
  for (let n = 28; n >= 1; n--) {
    const fecha = dia(n);
    if (n % 6 !== 0) registros.push({ n, ...(await opcion(desayuno, desayuno.options[0], fecha, '08:30')).data });
    if (n % 9 === 0) await diferente(almuerzo, fecha, '13:30', n % 2 ? 'Milanesa con puré en lo de mi vieja' : 'Pizza con amigos');
    else if (n % 7 !== 0) registros.push({ n, ...(await opcion(almuerzo, almuerzo.options[n % 2], fecha, '13:00')).data });
  }
  // La revisión de hace dos semanas, sobre la semana anterior, con lo que miró; aplicada (Mantener).
  const delPeriodo = registros.filter((r) => r.n >= 15 && r.n <= 21).map((r) => ({ type: 'EXECUTION', id: r.recordId }));
  const revision = (
    await pedir('POST', `/advisees/${h.id}/nutrition/reviews`, {
      token: pro,
      cuerpo: {
        period: { start: dia(21), end: dia(15), timeZone: ZONA },
        evidenceReferences: [...delPeriodo, { type: 'PLAN_VERSION', id: plan.planId }],
        interpretation: 'Registra el desayuno casi todos los días; el almuerzo alterna las dos opciones.',
        result: 'MAINTAIN',
        rationale: 'Sostiene el plan sin cambios.',
        nextAction: { description: 'Seguir con el plan y revisar en dos semanas.' },
      },
    })
  ).data;
  await pedir('POST', `/nutrition/reviews/${revision.reviewId}/apply`, { token: pro, cuerpo: { expectedVersion: 'v1' } });
  h.nutricion = { planId: plan.planId, reviewId: revision.reviewId, registros: registros.length };

  // Entrenamiento: evaluación, objetivo y un plan activo de una sesión; la de hoy, registrada desde la APK.
  const evaluacionE = (
    await pedir('POST', `/advisees/${h.id}/training/evaluations`, {
      token: pro,
      cuerpo: { occurredAt: instante(dia(35), '11:00').toISOString(), assessment: { entries: [{ concept: 'Días por semana', value: 3, unit: 'días', source: 'REPORTED' }] }, evidenceReferences: [], professionalNotes: 'Entrena tres veces por semana desde hace un año.' },
    })
  ).data.evaluationId;
  const objetivoE = (
    await pedir('POST', `/advisees/${h.id}/training/objectives`, {
      token: pro,
      cuerpo: { evaluationId: evaluacionE, effectiveFrom: instante(dia(34), '09:00').toISOString(), effectiveUntil: null, objective: { statement: 'Fuerza general, tres días.' }, rationale: 'Sumar fuerza en los básicos sin cambiar los días.' },
    })
  ).data.versionId;
  const sentadilla = (await pedir('POST', '/training/exercises', { token: pro, cuerpo: { name: 'Sentadilla con barra', muscleZones: [], didacticResources: [], provenance: { type: 'MANUAL_ENTRY' } } })).data.versionId;
  const serie = { repetitions: { value: 8 } };
  const estructuraE = { blocks: [{ label: 'Fase 1', sessions: [{ label: 'Piernas A', prescriptions: [{ prescriptionId: 'rx-sentadilla', exerciseVersionId: sentadilla, sets: [serie, serie, serie], intensity: null, suggestedLoad: { value: 60, unit: 'kg' }, restSeconds: 90 }] }] }] };
  const planE = (await pedir('POST', `/advisees/${h.id}/training/plans`, { token: pro, cuerpo: { objectiveVersionId: objetivoE, initialStructure: estructuraE } })).data;
  await pedir('POST', `/training/plans/${planE.planId}/activate`, { token: pro, cuerpo: { expectedVersion: planE.version } });
  const [ocurrencia] = (await pedir('GET', '/me/training/today', { token: ase, superficie: 'APK' })).data.occurrences;
  const borrador = (await pedir('PUT', `/training/occurrences/${ocurrencia.occurrenceId}/execution-draft`, { token: ase, superficie: 'APK', cuerpo: {}, clave: false })).data;
  const hecha = (n) => ({ setIndex: n, load: { value: 60, unit: 'kg' }, completedRepetitions: 8, rir: 2, perceivedExertion: null });
  const guardado = (
    await pedir('PATCH', `/training/execution-drafts/${borrador.draftId}`, {
      token: ase,
      superficie: 'APK',
      cuerpo: { expectedVersion: borrador.version, changes: { granularity: 'SET', sessionCondition: 'COMPLETED', exercises: [{ prescriptionId: 'rx-sentadilla', performedExerciseVersionId: sentadilla, sets: [1, 2, 3].map(hecha) }] } },
    })
  ).data;
  await pedir('POST', `/training/execution-drafts/${borrador.draftId}/confirm`, { token: ase, superficie: 'APK', cuerpo: { expectedVersion: guardado.version } });
}

export const nuevaCorrida = () => randomUUID().slice(0, 8);
