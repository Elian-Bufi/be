/**
 * DL-116 · guardia de trazabilidad de las operaciones del contrato (`packages/domain/src/openapi.ts`) frente al 09.
 *
 * Un ID del 09 nombra una sola operación. Si BE reusa ese ID para otra cosa, un conteo por ID da por hecha una operación
 * que no existe: pasó con API-DSH-04, que en el 09 es la línea temporal y en BE nombraba «Pendientes» (DL-116).
 * Esta guardia lee el 09 (solo lectura: el legajo está en el manifiesto y no se toca) y exige:
 * 1. una operación con un ID del inventario P0 del 09 tiene el método y la ruta que el 09 le da;
 * 2. una operación con un ID que no está en el inventario es una extensión declarada de BE, con una familia propia
 *    (TPL, TPN, HAB, HAN, CAR, REC, MED, ING, SER, EJE, TIE, EVI, VAN, NOV, INV, GOO, ADM, ZON, FRI, HBT, PLN, PLE, RES, MFA, SOP, FZA, INC, MET, NPP), con un sufijo sobre un ID del 09 (LISTA, PROPIA, PERIODO), con un ID P1 que el 09
 *    nombra o con un ID nuevo de una familia del 09 que el 09 no usa, declarado con su DL (API-ACC-07, API-TRN-25), con o sin
 *    sufijo, y cita su fuente;
 * 3. ningún ID se repite.
 * Requiere `npm run build:domain` antes.
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');
const DOCS_DEL_09 = [path.join(RAIZ, 'docs/legajo/09_BE_LEG_09_v0.16.1.md'), ...fs.readdirSync(path.join(RAIZ, 'docs/legajo/09_AUX')).filter((f) => f.endsWith('.md')).map((f) => path.join(RAIZ, 'docs/legajo/09_AUX', f))];
const INVENTARIO = path.join(RAIZ, 'docs/legajo/09_AUX/INVENTARIO_API_P0_BE_LEG_09_v0.16.1_122_OPERACIONES_2026-09-07.md');
const { OPERACIONES } = require(path.join(RAIZ, 'packages/domain/dist/openapi.js'));

/**
 * Las familias propias de BE, cada una con la DL que la declara.
 * AGE (DL-137): la agenda del día del titular, una operación propia porque «Hoy» no cambia de forma.
 * GOO (DL-138): el 09 solo bosqueja el acceso con Google («Google federated authorize/complete — P1», 09 §12 y 09v12 §11)
 * sin IDs; BE verifica el ID token que el cliente obtuvo de Google, y lo declara como familia propia.
 * ZON (DL-081): el 09v10 §8 describe el catálogo de las 17 zonas sin un ID de operación; BE declara su descubrimiento.
 * FRI (DL-164): los formularios de inicio con tipos nuevos y la propuesta del profesional que la persona confirma; el 09
 * §22 no tiene esas operaciones, y las de FRM quedan como están para las APK instaladas (DL-152; DL-137 D-7).
 * HBT (DL-165 D-9, FR-10): los hábitos de la persona y la autorización para compartirlos con sus profesionales; el 09 no
 * las tiene. El diseño las llamaba HAB, que ya es «Mis habituales» de DL-109: repetir la familia es lo que esta guardia
 * frena (D-14).
 * PLN y PLE (DL-163 D-17 a D-21; WP-TABLERO-ALTA-GAMA §4.4 y §4.5): planificar Nutrición y Entrenamiento desde el
 * escritorio profesional; el 09 no las tiene. La primera de cada una es descartar un borrador que nunca se activó (D-21,
 * TB-47: API-PLN-07 y API-PLE-05). No chocan con HAB ni con HBT.
 * RES (DL-163 D-13, ampliada por Dirección el 2026-11-07; WP-TABLERO-ALTA-GAMA §4.3, TB-52 a TB-56): lo que la persona
 * comparte de otras áreas, el plan del otro y el pedido de verlo; el 09 no la tiene.
 * MFA (DL-169, UF-11 de WP-USO-FINAL): el segundo factor del profesional sobre su sesión común (08 §25 y §42, condición 6);
 * el 09 solo lo nombra como política (MFA_REQUIRED, 09v7 §4.3) y el de Administración es la familia ADM.
 * SOP (DL-169, UF-07 de WP-USO-FINAL): el canal de ayuda y contacto, leído de la configuración; el 09 no lo tiene, y las
 * incidencias de RF-068 (09 v0.12 §16) quedan afuera.
 * FZA (DL-171, ED-72 de WP-EDITORES-PROFESIONAL): la serie observada por el profesional, con su estimación Epley v1; el 09
 * no la tiene (09v10:356 no fija una fórmula, y DL-171 registra la decisión de Dirección que lo enmienda sin tocar el legajo).
 * Las prescripciones y los repartos habituales de ED-13 (API-HAB-06 a 08 y API-HAN-06 a 08) siguen en HAB y HAN (DL-109),
 * extendidas por DL-167.
 * INC y MET (DL-172, pedido de Dirección del 2026-11-13): las incidencias de RF-068 y los métodos de acceso de RF-004. El 09
 * v0.12 los bosqueja como superficies candidatas (§16 y §12), con rutas y sin IDs; BE las declara como familias propias y
 * conserva las rutas del bosquejo (las de Administración, bajo /admin).
 * NPP (DL-173, PG-16 de WP-PULIDO-GRANDES, con PG-D11 aprobada por Dirección el 2026-11-14): las notas propias del
 * profesional sobre una persona, que solo lee su autor. El 09 no las tiene; no son la nota de coordinación (API-CRD-01),
 * que se manda a otros profesionales.
 */
const FAMILIAS_DE_BE = { TPL: 'DL-108', TPN: 'DL-108', HAB: 'DL-109', HAN: 'DL-109', CAR: 'DL-107 y DL-116', REC: 'DL-119', MED: 'DL-120', ING: 'DL-121', SER: 'DL-122', EJE: 'DL-123', TIE: 'DL-124', EVI: 'DL-125', VAN: 'DL-128', NOV: 'DL-133', INV: 'DL-136', AGE: 'DL-137', GOO: 'DL-138', ADM: 'DL-155', ZON: 'DL-081', FRI: 'DL-164', HBT: 'DL-165', PLN: 'DL-163', PLE: 'DL-163', RES: 'DL-163', MFA: 'DL-169', SOP: 'DL-169', FZA: 'DL-171', INC: 'DL-172', MET: 'DL-172', NPP: 'DL-173' };
/**
 * HIA (DL-175, WP-HISTORIA-ANTERIOR; decidido por Dirección el 2026-11-15): la historia anterior de un área, para el
 * profesional nuevo, con el permiso de la persona (08 §14.1, «Cambio de profesional»; REG-06-55; RF-025). El 09 no la tiene,
 * y no es HAN (los habituales de Nutrición, DL-109) ni RES (lo de otras áreas, DL-163). Se declara aparte de la lista para
 * que se integre sin pisar a otra familia que se sume en paralelo.
 */
FAMILIAS_DE_BE.HIA = 'DL-175';
/**
 * CMP (DL-176, WP-COMPARTIR; decidido por Dirección el 2026-11-15): compartir casi por omisión, con una sola pantalla de
 * consentimiento al aceptar el vínculo y un toque que escribe todo lo elegido. El 09 no la tiene, y no es RES, HBT ni HIA:
 * agrupa sus actos en una transacción y les suma el A3 y el B2.
 */
FAMILIAS_DE_BE.CMP = 'DL-176';
/**
 * CTX (DL-179, WP-CONTEXTO-DE-LA-PERSONA; decidido por Dirección el 2026-11-18): las lecturas del panel «Contexto de
 * <nombre>» que BE no tenía (las respuestas propias, vigentes, y el cuerpo, propio o por el resumen compartido). El 09 no la
 * tiene, y no es FRI (los formularios para la persona), RES (lo de otras áreas) ni ANT.
 */
FAMILIAS_DE_BE.CTX = 'DL-179';
/**
 * ALI (DL-180, WP-NUTRICION-ALIMENTOS; aprobado por Dirección el 2026-11-16): los alimentos que un profesional carga a mano
 * (corregirlos con versiones, retirarlos y consultarlos por su identidad) y su revisión por Administración (certificarlos,
 * marcarlos como equivalentes de uno verificado). El 09 no la tiene: no es NUT ni INT-NUT, que cargan y buscan, ni ADM,
 * que administra profesionales. Se declara aparte de la lista para que se integre sin pisar a otra familia en paralelo.
 */
FAMILIAS_DE_BE.ALI = 'DL-180';
/**
 * Los sufijos de BE sobre un ID del 09: una variante de esa operación (la lista propia, lo propio, por período, la
 * búsqueda con el texto en el cuerpo, DL-127, la reanudación de la sesión del website, DL-147, la evidencia resuelta
 * de una revisión, DL-154, y la renovación de la sesión de la APK, DL-229).
 */
const SUFIJOS_DE_BE = ['LISTA', 'PROPIA', 'PERIODO', 'BUSQUEDA', 'REANUDACION', 'EVIDENCIA', 'DESCARGA', 'RENOVACION'];
/**
 * Las operaciones que el 09 define fuera del inventario P0, con su ruta, y que BE implementa tal cual, cada una con la DL
 * que la trae: los derechos del titular y la exportación propia (09 v0.12 §14 y §15; UF-06 de WP-USO-FINAL, DL-169). La
 * guardia exige que tengan el método y la ruta que el 09 les da. DESCARGA (DL-169) es la descarga firmada de API-EXP-02.
 */
const IDS_DEL_09_FUERA_DEL_INVENTARIO = { 'API-RGT-01': 'DL-169', 'API-RGT-02': 'DL-169', 'API-RGT-03': 'DL-169', 'API-EXP-01': 'DL-169', 'API-EXP-02': 'DL-169' };
/**
 * Los IDs nuevos dentro de una familia del 09 que el 09 no usa, cada uno con la DL que lo declara. El 09 tiene API-ACC-01
 * a 06 y las P1; DL-169 (WP-USO-FINAL, UF-D4, ratificada por Dirección el 2026-11-11) suma API-ACC-07, «Lo que falta para
 * seguir», y API-ACC-08, «Aceptar la versión vigente» de los términos o de la privacidad (UF-05). DL-173 (PG-15 de
 * WP-PULIDO-GRANDES, con PG-D10 aprobada por Dirección el 2026-11-14) suma API-TRN-25, la nota para el profe al finalizar
 * la sesión: el 09 llega a API-TRN-24. Sus variantes (LISTA y PROPIA) son sufijos sobre ese ID. La guardia exige además
 * que el 09 no tenga ese ID: si lo usara, serían dos operaciones con el mismo nombre.
 */
const IDS_NUEVOS_EN_FAMILIAS_DEL_09 = { 'API-ACC-07': 'DL-169', 'API-ACC-08': 'DL-169', 'API-ACC-09': 'DL-169', 'API-TRN-25': 'DL-173' };
/**
 * DL-208 (pedido de Dirección del 2026-12-02): API-ACC-10, los datos del perfil propio para los profesionales (el sexo
 * para los cálculos y el teléfono celular). El 09 llega a API-ACC-06 y BE ya usa hasta API-ACC-09. Se declara aparte para
 * que se integre sin pisar a otro ID que se sume en paralelo.
 */
IDS_NUEVOS_EN_FAMILIAS_DEL_09['API-ACC-10'] = 'DL-208';

const normalizar = (ruta) => ruta.replace(/^\/api\/v1/, '').replace(/\?.*$/, '').replace(/\{[^}]+\}/g, '{}').replace(/\/$/, '');

/**
 * id → [{ metodo, ruta, fuente }] desde los encabezados de operación del 09 y el primer bloque http que los sigue. Si el
 * 09 solo nombra la operación en una tabla de trazabilidad, se toma de ahí.
 */
function rutasDel09() {
  const rutas = new Map();
  const encabezado = /^#+\s+(?:[0-9.]+\s+)?`?(API-[A-Z]+(?:-[A-Z0-9]+)?-\d{2})`?(?:\s+—.*)?\s*$/;
  for (const archivo of DOCS_DEL_09) {
    const lineas = fs.readFileSync(archivo, 'utf8').split('\n');
    for (let i = 0; i < lineas.length; i++) {
      const m = lineas[i].match(encabezado);
      if (!m) continue;
      for (let j = i + 1; j < Math.min(lineas.length, i + 40); j++) {
        if (encabezado.test(lineas[j])) break;
        if (!lineas[j].startsWith('```http')) continue;
        const r = (lineas[j + 1] || '').match(/^(GET|POST|PUT|PATCH|DELETE)\s+(\S+)/);
        if (r) {
          if (!rutas.has(m[1])) rutas.set(m[1], []);
          rutas.get(m[1]).push({ metodo: r[1].toLowerCase(), ruta: normalizar(r[2]), fuente: `${path.basename(archivo)}:${j + 2}` });
        }
        break;
      }
    }
    // Una operación que el 09 solo nombra en una tabla de trazabilidad («API-CRD-01 · POST /advisees/{id}/…»).
    for (const [i, linea] of lineas.entries()) {
      for (const m of linea.matchAll(/(API-[A-Z]+(?:-[A-Z0-9]+)?-\d{2}) · (GET|POST|PUT|PATCH|DELETE) (\/\S+?)[;|]/g)) {
        if (rutas.has(m[1])) continue;
        rutas.set(m[1], [{ metodo: m[2].toLowerCase(), ruta: normalizar(m[3]), fuente: `${path.basename(archivo)}:${i + 1}` }]);
      }
    }
  }
  return rutas;
}

/**
 * MAQ (DL-272, pedido de Dirección del 2026-12-30): las máquinas de un gimnasio, cada una con un código para su QR o su etiqueta
 * NFC, y la página pública que se abre al escanearlo. El 09 no la tiene: no nombra gimnasios ni equipamiento con identidad. Se
 * declara aparte para que se integre sin pisar a otra familia en paralelo. Desde DL-273 (pedido del 2027-01-01), también el salón en 3D
 * del gimnasio, con cada máquina en su lugar (API-MAQ-09 a 11).
 */
FAMILIAS_DE_BE.MAQ = 'DL-272';

const inventario = new Set([...fs.readFileSync(INVENTARIO, 'utf8').matchAll(/`(API-[A-Z-]+-\d{2})`/g)].map((m) => m[1]));
const del09 = rutasDel09();

/**
 * GRF (DL-174, GR-27 de WP-GRAFICOS, pedido de Dirección del 2026-11-14): los enfoques, conjuntos de gráficos con nombre
 * del profesional, y dónde los eligió (la persona o uno de sus planes). El 09 no los tiene, y no son las vistas de
 * «Analizar» (VAN, DL-128), que guardan una sola configuración y no se eligen para nadie. Se declara aparte de la lista de
 * arriba para que se integre sin pisar a otra familia que se sume en paralelo.
 */
FAMILIAS_DE_BE.GRF = 'DL-174';
/**
 * EVF (DL-185, WP-EVALUACION-Y-FORMULARIOS; pedido de Dirección del 2026-11-19): los formularios que la persona respondió,
 * vinculados por referencia a la evaluación inicial de Nutrición o de Entrenamiento. El 09 no la tiene, y no es CTX (el
 * panel, que solo lee) ni FRI (los formularios para la persona). Se declara aparte para no pisar a otra familia en paralelo.
 */
FAMILIAS_DE_BE.EVF = 'DL-185';

/**
 * OBC (DL-186, WP-OBJETIVO-Y-CALCULADOR; pedido de Dirección del 2026-11-19): el objetivo nutricional con una toma de
 * Antropometría de referencia y el calculador de macros del profesional. El 09 no la tiene: no es NUT (API-NUT-04 sigue
 * igual, sin referencia ni cálculo) ni ANT (que lee las tomas para el área). Se declara aparte para que se integre sin pisar
 * a otra familia que se sume en paralelo.
 */
FAMILIAS_DE_BE.OBC = 'DL-186';
/**
 * MHA (DL-190, WP-ANTROPOMETRIA-METODO-Y-KERR; decisión de Dirección del 2026-11-21): el método habitual del profesional, el
 * que usó para calcular en su última toma con cualquier persona, para que venga elegido al empezar una toma (RP-18). El 09
 * no la tiene, y no es MTH (el catálogo, que no mira la práctica de nadie) ni CAL (las corridas de una persona). Se declara
 * aparte para que se integre sin pisar a otra familia que se sume en paralelo.
 */
FAMILIAS_DE_BE.MHA = 'DL-190';
/**
 * RCT (DL-191, WP-RECETARIO-E-IMAGENES; aprobado por Dirección el 2026-11-22): el Recetario de BE, curado por
 * Administración y de solo lectura para Nutrición; copiarlo a Mis recetas, proponer una receta propia con la cesión de la
 * foto y la revisión de Administración. El 09 no la tiene, y no es REC (las recetas propias, DL-119) ni ALI (el canon de
 * alimentos, DL-180), aunque copia su patrón. Se declara aparte para que se integre sin pisar a otra familia en paralelo.
 */
FAMILIAS_DE_BE.RCT = 'DL-191';
/**
 * RGU (DL-195, WP-RECORRIDOS-GUIADOS; pedido de Dirección del 2026-11-23): los recorridos guiados que vio u omitió el
 * usuario de la sesión, para que aparezcan solos una sola vez por usuario. Una preferencia de la pantalla, sin datos de
 * salud; el 09 no la tiene, y no es NOV (las preferencias de los avisos). Se declara aparte para que se integre sin pisar a
 * otra familia en paralelo.
 */
FAMILIAS_DE_BE.RGU = 'DL-195';

/**
 * RMX y ESF (DL-198, WP-EDITOR-ENTRENAMIENTO-TANDA-2; decisiones de Dirección del 2026-11-25): el 1RM de referencia de una
 * persona en un ejercicio (la calibración, el último registro en rango y lo declarado) y el esfuerzo de la sesión (Foster)
 * que responde la persona al terminar. El 09 no las tiene; API-EJE-06 es de la familia EJE (DL-123), ya declarada.
 */
FAMILIAS_DE_BE.RMX = 'DL-198';
FAMILIAS_DE_BE.ESF = 'DL-198';
/**
 * TPB (DL-199, WP-EDITOR-ENTRENAMIENTO-TANDA-3): las Plantillas de BE de Entrenamiento, curadas por BE y ofrecidas o
 * retiradas por Administración, y empezar el plan de una persona desde una. El 09 no las tiene.
 */
FAMILIAS_DE_BE.TPB = 'DL-199';
/**
 * CEJ (DL-207, pedido de Dirección del 2026-12-01): el catálogo de ejercicios de todos en Administración: listarlo, darlos
 * de alta, cambiarlos y darlos de baja o de alta de nuevo. El 09 no la tiene, y no es EJE (los ejercicios propios del
 * profesional, DL-123) ni TPB (las Plantillas de BE). Se declara aparte para que se integre sin pisar a otra familia en
 * paralelo.
 */
FAMILIAS_DE_BE.CEJ = 'DL-207';
/**
 * FPF (DL-219, pedido de Dirección del 2026-12-03): la foto de perfil de una cuenta, leerla (la de varias, la de una y la
 * de Administración) y quitarla. Subirla es MED (API-MED-01 y 02, con su finalidad nueva). El 09 no la tiene. Se declara
 * aparte para que se integre sin pisar a otra familia en paralelo.
 */
FAMILIAS_DE_BE.FPF = 'DL-219';

test('DL-219 · la familia FPF son las cuatro operaciones de la foto de perfil, cada una cita DL-219 y el 09 no la usa', () => {
  const fpf = OPERACIONES.filter((o) => o.id.startsWith('API-FPF-'));
  assert.deepEqual(fpf.map((o) => [o.id, o.metodo, o.ruta]), [
    ['API-FPF-01', 'get', '/profile-photos'],
    ['API-FPF-02', 'get', '/identities/{identityId}/profile-photo'],
    ['API-FPF-03', 'delete', '/me/profile-photo'],
    ['API-FPF-04', 'get', '/admin/profile-photos'],
  ]);
  for (const o of fpf) assert.ok(o.fuente.includes('DL-219'), `${o.id} no cita DL-219`);
  assert.deepEqual([...del09.keys()].filter((id) => id.startsWith('API-FPF-')), []);
});
/**
 * DIA (DL-209, pedido de Dirección del 2026-12-02): el registro diario de la persona, con pasos, peso y horas de sueño, y
 * lo que ve el profesional que recibe sus hábitos. El 09 no la tiene, y no es HBT (los hábitos declarados, versionados como
 * un todo), ANT (las tomas) ni NUT. Se declara aparte para que se integre sin pisar a otra familia en paralelo.
 */
FAMILIAS_DE_BE.DIA = 'DL-209';
/**
 * INF (DL-236, WP-INFORME-REVISION; pedido de Dirección del 2026-12-07): el informe de revisión (el interruptor, el borrador,
 * la corrección y la lectura para las salidas). Registrarlo va con la revisión (API-NUT-18 y API-TRN-22). El 09 no la tiene.
 */
FAMILIAS_DE_BE.INF = 'DL-236';
/**
 * SPR (DL-210, pedido de Dirección del 2026-12-02): el pedido para ser profesional, desde la cuenta, y su resolución por
 * Administración (incorporar desde el pedido, con la lógica de API-ADM-14, o no habilitarlo). El 09 no la tiene, y no es ADM
 * (que administra profesionales ya registrados) ni RGT (los derechos del titular). Se declara aparte para que se integre
 * sin pisar a otra familia en paralelo.
 */
FAMILIAS_DE_BE.SPR = 'DL-210';

test('DL-210 · la familia SPR son las siete operaciones del pedido para ser profesional, cada una cita DL-210 y el 09 no la usa', () => {
  const spr = OPERACIONES.filter((o) => o.id.startsWith('API-SPR-'));
  assert.deepEqual(spr.map((o) => [o.id, o.metodo, o.ruta]), [
    ['API-SPR-01', 'post', '/me/professional-access-requests'],
    ['API-SPR-02', 'get', '/me/professional-access-request'],
    ['API-SPR-03', 'post', '/admin/professional-access-requests/query'],
    ['API-SPR-04', 'post', '/admin/professional-access-requests/{requestId}/incorporation'],
    ['API-SPR-05', 'post', '/admin/professional-access-requests/{requestId}/rejection'],
    // DL-218 (Dirección, 2026-12-03): el certificado opcional del pedido, que sube la cuenta y abre Administración.
    ['API-SPR-06', 'post', '/me/professional-access-request/certificate/upload-intents'],
    ['API-SPR-07', 'post', '/admin/professional-access-requests/{requestId}/certificate/access'],
  ]);
  for (const o of spr) assert.ok(o.fuente.includes('DL-210'), `${o.id} no cita DL-210`);
  for (const o of spr.slice(5)) assert.ok(o.fuente.includes('DL-218'), `${o.id} no cita DL-218`);
  assert.deepEqual([...del09.keys()].filter((id) => id.startsWith('API-SPR-')), []);
});

/**
 * FCH (DL-235, ratificada por Dirección el 2026-12-10; pedido de Dirección del 2026-12-07): las fotos de chequeo de la persona (frente, perfil y
 * espalda), agrupadas por fecha, borrables, y lo que ve el profesional con el permiso propio de las fotos. Subirlas es MED
 * (API-MED-01 y 02, con su finalidad nueva); el permiso se da y se retira por CMP. El 09 no la tiene. Se declara aparte
 * para que se integre sin pisar a otra familia en paralelo.
 */
FAMILIAS_DE_BE.FCH = 'DL-235';
/**
 * FAV (DL-251; decidido por Dirección el 2026-12-24): las favoritas del profesional, la estrella de una receta o de una
 * plantilla, propia o de BE. El 09 no la tiene, y no es HAB ni HAN (los habituales de DL-109, que son lo que está a mano al
 * armar un plan), aunque guarda su marca con las mismas reglas.
 */
FAMILIAS_DE_BE.FAV = 'DL-251';
/** ACT (DL-265): lo que la persona hizo fuera del plan. El 09 no la tiene, y no es TRN: no es una sesión ni un registro del plan. */
FAMILIAS_DE_BE.ACT = 'DL-265';

test('DL-265 · la familia ACT son las cinco operaciones de «Hice otra actividad», y cada una cita DL-265', () => {
  const act = OPERACIONES.filter((o) => o.id.startsWith('API-ACT-'));
  assert.deepEqual(act.map((o) => [o.id, o.metodo, o.ruta]), [
    ['API-ACT-01', 'get', '/me/other-activities'],
    ['API-ACT-02', 'post', '/me/other-activities'],
    ['API-ACT-03', 'put', '/me/other-activities/{activityId}'],
    ['API-ACT-04', 'post', '/me/other-activities/{activityId}/removal'],
    ['API-ACT-05', 'get', '/advisees/{adviseeId}/other-activities'],
  ]);
  for (const o of act) assert.ok(o.fuente.includes('DL-265'), `${o.id} no cita DL-265`);
  assert.deepEqual([...del09.keys()].filter((id) => id.startsWith('API-ACT-')), []);
});
/** CHS (DL-261; pedido por Dirección el 2026-12-26): el chequeo semanal de la persona. El 09 no la tiene. */
FAMILIAS_DE_BE.CHS = 'DL-261';

test('DL-261 · la familia CHS son las cuatro operaciones del chequeo semanal, y cada una cita DL-261', () => {
  const chs = OPERACIONES.filter((o) => o.id.startsWith('API-CHS-'));
  assert.deepEqual(chs.map((o) => [o.id, o.metodo, o.ruta]), [
    ['API-CHS-01', 'get', '/advisees/{adviseeId}/weekly-check-in'],
    ['API-CHS-02', 'put', '/advisees/{adviseeId}/weekly-check-in'],
    ['API-CHS-03', 'get', '/me/weekly-check-in'],
    ['API-CHS-04', 'post', '/me/weekly-check-in/answers'],
  ]);
  for (const o of chs) assert.ok(o.fuente.includes('DL-261'), `${o.id} no cita DL-261`);
  assert.deepEqual([...del09.keys()].filter((id) => id.startsWith('API-CHS-')), []);
});
/**
 * CNX (DL-262; pedido de Dirección del 2026-12-26): las claves de conexión, para que un asistente entre al catálogo y a las
 * plantillas de quien las creó. El 09 no la tiene, y no es ACC ni GOO: la sesión que abre es de otra clase y llega solo a una lista.
 */
FAMILIAS_DE_BE.CNX = 'DL-262';

test('DL-235 · la familia FCH son las siete operaciones de las fotos de chequeo, cada una cita DL-235 y el 09 no la usa', () => {
  const fch = OPERACIONES.filter((o) => o.id.startsWith('API-FCH-'));
  assert.deepEqual(fch.map((o) => [o.id, o.metodo, o.ruta]), [
    ['API-FCH-01', 'get', '/me/check-in-photos'],
    ['API-FCH-02', 'post', '/me/check-in-photos'],
    ['API-FCH-03', 'delete', '/me/check-in-photos/{checkInId}'],
    ['API-FCH-04', 'delete', '/me/check-in-photos/{checkInId}/photos/{photoId}'],
    ['API-FCH-05', 'get', '/advisees/{adviseeId}/check-in-photos'],
    ['API-FCH-06', 'get', '/advisees/{adviseeId}/check-in-photos/access'],
    // Revisión del PR 381: los bytes para el profesional, con su sesión.
    ['API-FCH-07', 'get', '/advisees/{adviseeId}/check-in-photos/content/{token}'],
  ]);
  for (const o of fch) assert.ok(o.fuente.includes('DL-235'), `${o.id} no cita DL-235`);
  assert.deepEqual([...del09.keys()].filter((id) => id.startsWith('API-FCH-')), []);
});

test('DL-209 · la familia DIA son las tres operaciones del registro diario, cada una cita DL-209 y el 09 no la usa', () => {
  const dia = OPERACIONES.filter((o) => o.id.startsWith('API-DIA-'));
  assert.deepEqual(dia.map((o) => [o.id, o.metodo, o.ruta]), [
    ['API-DIA-01', 'get', '/me/daily-log'],
    ['API-DIA-02', 'put', '/me/daily-log/{date}'],
    ['API-DIA-03', 'get', '/advisees/{adviseeId}/daily-log'],
  ]);
  for (const o of dia) assert.ok(o.fuente.includes('DL-209'), `${o.id} no cita DL-209`);
  assert.deepEqual([...del09.keys()].filter((id) => id.startsWith('API-DIA-')), []);
});

/**
 * DL-213 (críticas de Dirección a la APK 0.33, 2026-12-02): API-NOV-07 y 08, marcar las novedades como vistas sin abrirlas,
 * son de la familia NOV (DL-133) y citan la DL que las suma.
 */
test('DL-213 · API-NOV-07 y 08 marcan como vistas, citan DL-213 y el 09 no las usa', () => {
  const nuevas = OPERACIONES.filter((o) => o.id === 'API-NOV-07' || o.id === 'API-NOV-08');
  assert.deepEqual(nuevas.map((o) => [o.id, o.metodo, o.ruta]), [
    ['API-NOV-07', 'post', '/me/news/read'],
    ['API-NOV-08', 'post', '/me/news/read-all'],
  ]);
  for (const o of nuevas) assert.ok(o.fuente.includes('DL-213'), `${o.id} no cita DL-213`);
  assert.deepEqual([...del09.keys()].filter((id) => id === 'API-NOV-07' || id === 'API-NOV-08'), []);
});

test('el inventario del 09 tiene 122 operaciones y de cada una se lee su ruta', () => {
  assert.equal(inventario.size, 122);
  const sinRuta = [...inventario].filter((id) => !del09.has(id));
  assert.deepEqual(sinRuta, [], `sin ruta en el 09: ${sinRuta.join(', ')}`);
});

test('una operación con un ID del 09 tiene el método y la ruta que el 09 le da (DL-116)', () => {
  const choques = [];
  for (const op of OPERACIONES.filter((o) => inventario.has(o.id))) {
    const rutas = del09.get(op.id);
    const propia = { metodo: op.metodo, ruta: normalizar(op.ruta) };
    if (!rutas.some((r) => r.metodo === propia.metodo && r.ruta === propia.ruta)) {
      choques.push(`${op.id}: el contrato dice ${propia.metodo.toUpperCase()} ${propia.ruta}; el 09, ${rutas.map((r) => `${r.metodo.toUpperCase()} ${r.ruta} (${r.fuente})`).join(' o ')}`);
    }
  }
  assert.deepEqual(choques, [], choques.join('\n'));
});

test('un ID fuera del inventario es una extensión declarada de BE y cita su fuente', () => {
  const sinDeclarar = [];
  for (const op of OPERACIONES.filter((o) => !inventario.has(o.id))) {
    const familia = op.id.match(/^API-([A-Z]+)-\d{2}$/);
    const sufijo = op.id.match(/^(API-[A-Z]+-\d{2})-([A-Z]+)$/);
    const p1 = /^API-[A-Z]+-P1-\d{2}$/.test(op.id) && del09.has(op.id);
    const nuevoEnFamiliaDel09 = op.id in IDS_NUEVOS_EN_FAMILIAS_DEL_09 && !del09.has(op.id);
    const del09FueraDelInventario = op.id in IDS_DEL_09_FUERA_DEL_INVENTARIO && del09.has(op.id);
    const baseDelSufijo = sufijo && (inventario.has(sufijo[1]) || sufijo[1] in IDS_DEL_09_FUERA_DEL_INVENTARIO || sufijo[1] in IDS_NUEVOS_EN_FAMILIAS_DEL_09);
    const declarada = (familia && familia[1] in FAMILIAS_DE_BE) || (baseDelSufijo && SUFIJOS_DE_BE.includes(sufijo[2])) || p1 || nuevoEnFamiliaDel09 || del09FueraDelInventario;
    if (!declarada || !op.fuente || !op.fuente.trim()) sinDeclarar.push(op.id);
  }
  assert.deepEqual(sinDeclarar, [], `extensiones sin declarar: ${sinDeclarar.join(', ')}`);
});

test('RP-18 · la familia MHA es la lectura del método habitual, cita DL-190 y el 09 no la usa', () => {
  const mha = OPERACIONES.filter((o) => o.id.startsWith('API-MHA-'));
  assert.deepEqual(mha.map((o) => [o.id, o.metodo, o.ruta]), [['API-MHA-01', 'get', '/professional-methods/usual']]);
  for (const o of mha) assert.ok(o.fuente.includes('DL-190'), `${o.id} no cita DL-190`);
  assert.deepEqual([...del09.keys()].filter((id) => id.startsWith('API-MHA-')), []);
});

test('ningún ID de operación se repite', () => {
  const vistos = new Set();
  const repetidos = OPERACIONES.map((o) => o.id).filter((id) => (vistos.has(id) ? true : (vistos.add(id), false)));
  assert.deepEqual(repetidos, []);
});

test('un ID nuevo en una familia del 09 es uno que el 09 no usa, y está en el contrato (DL-169)', () => {
  for (const [id, dl] of Object.entries(IDS_NUEVOS_EN_FAMILIAS_DEL_09)) {
    assert.equal(del09.has(id), false, `${id} (${dl}) ya es una operación del 09`);
    assert.equal(inventario.has(id), false, `${id} (${dl}) está en el inventario P0 del 09`);
    assert.ok(OPERACIONES.some((o) => o.id === id && o.fuente.includes(dl)), `${id} no está en el contrato o no cita ${dl}`);
  }
});

test('una operación del 09 fuera del inventario tiene el método y la ruta que el 09 le da, y cita su DL (DL-169)', () => {
  const choques = [];
  for (const [id, dl] of Object.entries(IDS_DEL_09_FUERA_DEL_INVENTARIO)) {
    const op = OPERACIONES.find((o) => o.id === id);
    const rutas = del09.get(id);
    if (!op || !rutas) {
      choques.push(`${id}: ${!op ? 'no está en el contrato' : 'el 09 no la define'}`);
      continue;
    }
    if (!op.fuente.includes(dl)) choques.push(`${id}: no cita ${dl}`);
    if (!rutas.some((r) => r.metodo === op.metodo && r.ruta === normalizar(op.ruta))) {
      choques.push(`${id}: el contrato dice ${op.metodo.toUpperCase()} ${normalizar(op.ruta)}; el 09, ${rutas.map((r) => `${r.metodo.toUpperCase()} ${r.ruta}`).join(' o ')}`);
    }
  }
  assert.deepEqual(choques, [], choques.join('\n'));
});

test('GR-27 · la familia GRF son las siete operaciones de los enfoques, cada una cita DL-174 y el 09 no la usa (TEST-GRF-082)', () => {
  const grf = OPERACIONES.filter((o) => o.id.startsWith('API-GRF-'));
  assert.deepEqual(grf.map((o) => o.id), ['API-GRF-01', 'API-GRF-02', 'API-GRF-03', 'API-GRF-04', 'API-GRF-05', 'API-GRF-06', 'API-GRF-07']);
  for (const o of grf) assert.ok(o.fuente.includes('DL-174'), `${o.id} no cita DL-174`);
  assert.deepEqual([...del09.keys()].filter((id) => id.startsWith('API-GRF-')), []);
});

test('ED-72 · la familia FZA cita DL-171 en cada operación y el 09 no la usa (TEST-EDP-062)', () => {
  const fza = OPERACIONES.filter((o) => o.id.startsWith('API-FZA-'));
  assert.deepEqual(fza.map((o) => o.id), ['API-FZA-01', 'API-FZA-02', 'API-FZA-03']);
  for (const o of fza) assert.ok(o.fuente.includes('DL-171'), `${o.id} no cita DL-171`);
  assert.deepEqual([...del09.keys()].filter((id) => id.startsWith('API-FZA-')), []);
});

test('PG-15 y PG-16 · API-TRN-25 y sus variantes, y la familia NPP, citan DL-173; el 09 no usa ninguno (TEST-PG-014 y TEST-PG-015)', () => {
  const notas = OPERACIONES.filter((o) => /^API-TRN-25(-|$)/.test(o.id) || o.id.startsWith('API-NPP-'));
  assert.deepEqual(notas.map((o) => o.id), ['API-TRN-25', 'API-TRN-25-LISTA', 'API-TRN-25-PROPIA', 'API-NPP-01', 'API-NPP-02', 'API-NPP-03']);
  for (const o of notas) assert.ok(o.fuente.includes('DL-173'), `${o.id} no cita DL-173`);
  assert.deepEqual([...del09.keys()].filter((id) => id.startsWith('API-NPP-') || id.startsWith('API-TRN-25')), []);
});

test('DL-175 · la familia HIA son las cuatro operaciones de la historia anterior, cada una cita DL-175 y el 09 no la usa (TEST-HA-013)', () => {
  const hia = OPERACIONES.filter((o) => o.id.startsWith('API-HIA-'));
  assert.deepEqual(hia.map((o) => o.id), ['API-HIA-01', 'API-HIA-02', 'API-HIA-03', 'API-HIA-04']);
  for (const o of hia) assert.ok(o.fuente.includes('DL-175'), `${o.id} no cita DL-175`);
  assert.deepEqual([...del09.keys()].filter((id) => id.startsWith('API-HIA-')), []);
});

test('DL-179 · la familia CTX son las dos lecturas del contexto de la persona, cada una cita DL-179 y el 09 no la usa (TEST-CTX-010)', () => {
  const ctx = OPERACIONES.filter((o) => o.id.startsWith('API-CTX-'));
  assert.deepEqual(ctx.map((o) => o.id), ['API-CTX-01', 'API-CTX-02']);
  for (const o of ctx) assert.ok(o.fuente.includes('DL-179'), `${o.id} no cita DL-179`);
  assert.deepEqual([...del09.keys()].filter((id) => id.startsWith('API-CTX-')), []);
});

test('DL-176 · la familia CMP son las tres operaciones de la pantalla única, cada una cita DL-176 y el 09 no la usa (TEST-CMP-013)', () => {
  const cmp = OPERACIONES.filter((o) => o.id.startsWith('API-CMP-'));
  assert.deepEqual(cmp.map((o) => o.id), ['API-CMP-01', 'API-CMP-02', 'API-CMP-03']);
  for (const o of cmp) assert.ok(o.fuente.includes('DL-176'), `${o.id} no cita DL-176`);
  assert.deepEqual([...del09.keys()].filter((id) => id.startsWith('API-CMP-')), []);
});
