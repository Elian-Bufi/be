/**
 * DL-210 (pedido de Dirección del 2026-12-02) · el pedido para ser profesional en el website, sin React, leyendo el código y
 * probando lo que no dibuja:
 *  - TEST-SPR-WEB-01: en la cuenta, «¿Sos profesional?» con los mismos campos, rótulos y reglas que «Incorporar un
 *    profesional»; el estado en una línea; corregir manda el pedido que se vio; el espacio profesional sin volver a entrar;
 *  - TEST-SPR-WEB-02: en Administración, la lista de los pendientes encima de la de profesionales, con el correo, el tipo,
 *    la matrícula, las áreas, el comentario y la fecha; «Incorporar» abre el mismo formulario ya completo y va por
 *    API-SPR-04; «No habilitar» pide el motivo;
 *  - TEST-SPR-WEB-03: los textos, en español rioplatense y con voseo, sin calificar.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as D from '@be/domain';

const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const CUENTA = leer('app/account/cuenta.tsx');
const SER = leer('app/account/ser-profesional.tsx');
const FORM = leer('app/account/professional/formulario-del-pedido.tsx');
const INCORPORAR = leer('app/admin/incorporar.tsx');
const PEDIDOS = leer('app/admin/pedidos-para-ser-profesional.tsx');
const LISTA = leer('app/admin/lista.tsx');
const S = D.COPY_SER_PROFESIONAL;
const P = D.COPY_PEDIDOS_PARA_SER_PROFESIONAL;

test('TEST-SPR-WEB-01 · la cuenta pide entrar como profesional con lo mismo que «Incorporar» y ve su estado', () => {
  // DL-218: la Cuenta en tres bloques; lo profesional, en «Como profesional», con los roles que se releen solos.
  assert.match(CUENTA, /<ComoProfesional token=\{token\} lectura=\{roles\} alReintentar=\{\(\) => void releer\(\)\} \/>/);
  const bloques = ['id="tu-cuenta"', 'id="como-persona"', 'id="como-profesional"'].map((b) => CUENTA.indexOf(b));
  assert.ok(bloques.every((i, n) => i > 0 && (n === 0 || i > bloques[n - 1])), 'los tres bloques, en orden');
  // Los textos que pidió Dirección.
  assert.equal(S.titulo, '¿Sos profesional?');
  assert.equal(S.queEs, 'Pedí el acceso como profesional: Administración verifica tu matrícula o tu formación y te habilita las áreas.');
  assert.equal(S.pendiente('2 dic'), 'Pedido enviado el 2 dic · Administración lo está revisando');
  assert.equal(S.habilitado, 'Habilitado');
  assert.equal(S.noHabilitado('Falta la matrícula.'), 'No se habilitó: Falta la matrícula.');
  // Los mismos rótulos que «Incorporar un profesional» y la misma regla antes de enviar (el formulario, en su página).
  const I = 'COPY_ADMINISTRACION.incorporacion';
  assert.match(FORM, new RegExp(`const I = ${I.replace('.', '\\.')};`));
  for (const rotulo of ['I.nombre', 'I.matriculaNumero', 'I.matriculaNumeroAyuda', 'I.matriculaJurisdiccion']) assert.ok(FORM.includes(`{${rotulo}}`), rotulo);
  assert.match(FORM, /const evaluado = evaluarPedidoParaSerProfesional\(cuerpo\(null\)\);\n\s*if \(!evaluado\.ok\) return mostrar\(evaluado\.issues\);/);
  assert.match(FORM, /S\.problema\[i\.code\] \?\? I\.problema\[i\.code\] \?\? S\.problemaDelCertificado\[i\.code\] \?\? COPY\.noDisponible/);
  // Corregir manda el pedido abierto que se vio; volver a pedir, ninguno.
  assert.match(FORM, /const corrige = anterior\?\.state === 'PENDING' \? anterior\.requestId : null;/);
  assert.match(FORM, /replacesRequestId: corrige,/);
  assert.match(FORM, /if \(r\.codigo === 'VERSION_CONFLICT'\) return alCambiarMientrasTanto\(\);/);
  // Un intento, una clave: el resultado incierto la conserva; editar la renueva.
  assert.match(FORM, /clave\.current \?\?= nuevaClaveDeIdempotencia\(\);\n\s*const r = await api\.pedirSerProfesional\(token, cuerpo\(mediaId\), clave\.current\);/);
  assert.match(FORM, /if \(r\.tipo === 'RED' \|\| r\.codigo === 'RESPUESTA_NO_RECONOCIDA'\) return setFalla\(COPY\.resultadoIncierto\);/);
  // Habilitada: sin volver a entrar (los roles se releen solos) y con «Ir al Espacio profesional» en «Como profesional».
  assert.match(SER, /href="\/pro"/);
  assert.doesNotMatch(CUENTA, /href="\/pro"/);
  assert.match(S.espacioListo, /no hace falta que vuelvas a entrar/);
  // Lo de la cuenta (path «(account)») va al aviso del formulario, no al campo del nombre.
  assert.match(FORM, /if \(i\.path === '\(account\)'\) setFalla\(texto\);/);
  // «Ver si ya se resolvió» que no puede leer, lo dice.
  assert.match(SER, /if \(!leyo\) setAviso\(\{ tipo: 'error', texto: S\.noSePudoVer \}\);/);
  // Al enviar, el estado es lo que devolvió la API, sin depender de otra lectura.
  assert.match(FORM, /return alEnviar\(corrige \? S\.corregido : S\.enviado, r\.datos\.data\);/);
  // Si la incorporaron mientras tanto: se cierra el formulario y se vuelve a leer.
  assert.match(FORM, /if \(r\.codigo === 'INVALID_STATE_TRANSITION'\) return alSerYaProfesional\(\);/);
  // El foco: al abrir, al título del formulario.
  assert.match(FORM, /<h2 id=\{`\$\{id\}-titulo`\} ref=\{titulo\} tabIndex=\{-1\}/);
  assert.match(FORM, /useEffect\(\(\) => \{\n\s*titulo\.current\?\.focus\(\);\n\s*\}, \[\]\);/);
  // Lo pedido carga el formulario para corregirlo o volver a pedirlo.
  assert.match(FORM, /const inicial = anterior \? datosDelPedidoParaElFormulario\(anterior\) : null;/);
});

test('TEST-CTA-WEB-01 · DL-218: entrada, cambio de entorno, Cuenta en tres bloques, la tarjeta del pedido y el formulario', () => {
  const COPIA = leer('lib/copy.ts');
  const LOGIN = leer('app/login/formulario-de-login.tsx');
  const LAYOUT_PRO = leer('app/pro/layout.tsx');
  const COMPUERTA = leer('components/solo-con-espacio-profesional.tsx');
  const MENU = leer('components/menu-de-cuenta.tsx');
  const BARRA = leer('components/navegacion.tsx');
  const ROLES = leer('lib/roles.ts');
  const INICIO = leer('app/account/home/inicio-de-la-persona.tsx');
  const REGISTRO = leer('app/register/formulario-de-registro.tsx');
  const FICHA = leer('app/admin/professional/ficha.tsx');
  // 1. La entrada: un retorno de /pro se sigue solo con el espacio profesional; la compuerta de /pro manda al Inicio.
  assert.match(COPIA, /if \(esDelEspacioProfesional\(destino\) && !capacidades\?\.includes\('PROFESSIONAL_WORKSPACE'\)\) return INICIO_DE_LA_PERSONA;/);
  assert.equal((LOGIN.match(/buscarDestinoAlEntrar\(/g) ?? []).length, 2);
  assert.doesNotMatch(LOGIN, /router\.(push|replace)\(destinoSeguro/);
  assert.match(LAYOUT_PRO, /<SoloConEspacioProfesional>/);
  assert.match(COMPUERTA, /if \(sinEspacio\) router\.replace\(INICIO_DE_LA_PERSONA\);/);
  // 2. El menú: los entornos según los roles, el actual marcado; la barra suma el Espacio profesional; los roles se releen.
  assert.match(MENU, /entornosDeLaCuenta\(roles\.roles\.capacidades\)/);
  assert.match(MENU, /aria-current=\{e === entornoActual \? 'true' : undefined\}/);
  assert.match(BARRA, /conEspacio \? \[\.\.\.DE_CUENTA, AL_ESPACIO_PROFESIONAL\] : DE_CUENTA/);
  assert.match(ROLES, /window\.addEventListener\('focus', alVolver\);/);
  assert.match(ROLES, /document\.addEventListener\('visibilitychange', alVolver\);/);
  assert.match(ROLES, /RELEER_LOS_ROLES_CADA_MS\);/);
  // 3. La Cuenta: el lugar de la foto de perfil arriba de «Tu cuenta», la sesión en una frase y sin la sección «Privacidad».
  assert.ok(CUENTA.indexOf('FotoDePerfil') > 0 && CUENTA.indexOf('FotoDePerfil') < CUENTA.indexOf('id="tu-cuenta"'));
  assert.match(CUENTA, /cierreDeLaSesion\(cuenta\.session\.expiresAt\)/);
  assert.doesNotMatch(CUENTA, /titulo-privacidad/);
  assert.match(CUENTA, /<Link href="\/account\/privacy">\{C\.verPrivacidad\}<\/Link>/);
  // 4. El Inicio: la tarjeta del pedido arriba, con «Ver si ya se resolvió» y «Corregir el pedido».
  assert.match(INICIO, /\{pedido && tarjetaEnElInicio\(pedido\) \? <TarjetaDelPedido token=\{token\} pedido=\{pedido\} \/> : null\}/);
  assert.ok(INICIO.indexOf('<TarjetaDelPedido') < INICIO.indexOf('<DescargaDeLaApp'), 'arriba');
  assert.match(SER, /\{S\.verSiSeResolvio\}/);
  assert.match(SER, /href=\{CORREGIR_EL_PEDIDO\}/);
  assert.match(SER, /role="status" aria-live="polite"/);
  // 5. El registro: la pregunta arriba de todo (también de Google); acompañar como profesional sigue al pedido.
  assert.ok(REGISTRO.indexOf('<ParaQueVenis') < REGISTRO.indexOf('<AccesoConGoogle alEntrar'));
  assert.match(REGISTRO, /paraQue === 'PROFESIONAL' \? `\$\{rutas\.entrar\}\?volver=\$\{PAGINA_DEL_PEDIDO\}` : rutas\.entrar/);
  // Sin la entrada de la versión nueva alrededor, las rutas son las públicas de siempre.
  const RUTAS = readFileSync(new URL('../src/lib/rutas-de-la-entrada.tsx', import.meta.url), 'utf8');
  assert.match(RUTAS, /const LAS_PUBLICAS: RutasDeLaEntrada = \{ entrar: '\/login', crear: '\/register', recuperar: '\/recover', alEntrar: null, versionNueva: false \};/);
  assert.match(RUTAS, /createContext\(LAS_PUBLICAS\)/);
  assert.match(REGISTRO, /useState<ParaQueVenisABe>\('SEGUIMIENTO'\)/);
  // 6. El formulario: etiquetas arriba y ayudas debajo, áreas como casillas grandes con ícono, botones al pie.
  const campo = FORM.slice(FORM.indexOf('function CampoDelPedido'), FORM.indexOf('export function FormularioDelPedido'));
  assert.ok(campo.indexOf('<label') < campo.indexOf('{children(descripcion)}') && campo.indexOf('{children(descripcion)}') < campo.indexOf('campo__ayuda'));
  assert.match(FORM, /className=\{`casilla-grande\$\{marcada/);
  assert.match(FORM, /<Icono nombre=\{ICONO_DEL_AREA\[a\]\} tamano=\{24\} \/>/);
  assert.match(FORM, /className="acciones formulario-ser-profesional__pie"/);
  // 7. El certificado: se sube al enviar (API-SPR-06 y API-MED-02) y viaja en el pedido; quien lo pidió lo ve con API-MED-03;
  //    Administración, con API-SPR-07, en una pestaña nueva (la pestaña se abre en el clic: el navegador no la bloquea).
  assert.match(FORM, /api\.intencionDeCertificado\(token, \{ contentType: tipo, byteSize: certificado\.archivo\.size \}, claveDelCertificado\.current\)/);
  assert.match(FORM, /api\.subirMedio\(intencion\.datos\.data\.uploadPath, certificado\.archivo, tipo\)/);
  assert.match(FORM, /certificateMediaId,\n/);
  assert.match(FORM, /accept="application\/pdf,\.pdf,image\/jpeg,image\/png,image\/webp"/);
  assert.match(PEDIDOS, /apiAdministrativa\.accesoAlCertificadoDelPedido\(token, pedido\.requestId\)/);
  assert.match(PEDIDOS, /abrirEnOtraPestana\(/);
  assert.match(leer('lib/abrir-en-otra-pestana.ts'), /const ventana = typeof window === 'undefined' \? null : window\.open\('', '_blank'\);/);
  assert.match(leer('lib/abrir-en-otra-pestana.ts'), /ventana\.opener = null;/);
  // 8. Administración: debajo de «Suspender» y «Retirar habilitación», la diferencia, con los textos del dominio.
  assert.match(FICHA, /<DiferenciaDeLasDecisiones decisiones=\{area\.availableDecisions\} \/>/);
  assert.match(FICHA, /const D = COPY_ADMINISTRACION\.diferenciaDeLasDecisiones;/);
});

test('TEST-SPR-WEB-02 · Administración ve los pendientes, incorpora con el mismo formulario y no habilita con un motivo', () => {
  // Encima de la lista de profesionales, con su ancla (la navegación y la tarjeta llevan ahí).
  assert.match(LISTA, /<PedidosParaSerProfesional \/>/);
  assert.match(PEDIDOS, /<section id=\{ID_DE_PEDIDOS_PROFESIONALES\} className="pedidos-profesionales"/);
  assert.match(PEDIDOS, /apiAdministrativa\.pedidosParaSerProfesional\(token, \{ limit: DE_A \}\)/);
  // Cada pedido: el nombre, el correo de la cuenta, el tipo, la matrícula, las áreas, el comentario y la fecha.
  for (const dato of ['p.professionalName', 'p.account.email', 'p.profileType', 'p.license.number', 'p.scopes.map', 'p.comment', 'P.pedidoEl(diaSinElAnioEnCurso(p.createdAt))']) assert.ok(PEDIDOS.includes(dato), dato);
  // «Incorporar»: el mismo formulario de «Incorporar un profesional», ya completo, por API-SPR-04.
  assert.match(PEDIDOS, /<FormularioDeIncorporacion pedido=\{p\}/);
  assert.match(INCORPORAR, /export function FormularioDeIncorporacion\(/);
  assert.match(INCORPORAR, /<FormularioDeIncorporacion pedido=\{null\} alCancelar=\{\(\) => setAbierto\(false\)\} \/>/);
  assert.match(INCORPORAR, /const inicial = pedido \? datosDelPedidoParaElFormulario\(pedido\) : null;/);
  assert.match(INCORPORAR, /\? await apiAdministrativa\.incorporarDesdePedido\(sesion\.token, pedido\.requestId, revisado\(\), clave\.current\)\n\s*: await apiAdministrativa\.incorporarProfesional\(sesion\.token, porCorreo\(\), clave\.current\);/);
  assert.match(INCORPORAR, /const evaluada = pedido \? evaluarIncorporacionDesdePedido\(revisado\(\)\) : evaluarIncorporacion\(porCorreo\(\)\);/);
  // Desde un pedido no hay campo del correo: se muestra el de la cuenta.
  assert.match(INCORPORAR, /<dd>\{pedido\.account\.email \?\? P\.sinCorreo\}<\/dd>/);
  // «No habilitar»: el motivo con la regla del dominio, por API-SPR-05.
  assert.match(PEDIDOS, /if \(!motivoDeNoHabilitar\(motivo\)\) \{/);
  assert.match(PEDIDOS, /apiAdministrativa\.noHabilitarPedido\(token, pedido\.requestId, \{ reason: motivo \}, clave\.current\)/);
  // Un pedido que cambió mientras tanto: se vuelve a leer y se dice; la tarjeta vuelve a contar.
  assert.match(PEDIDOS, /if \(r\.codigo === 'VERSION_CONFLICT' \|\| r\.codigo === 'RESOURCE_NOT_FOUND'\) return alCambiarElPedido\(\);/);
  assert.match(PEDIDOS, /avisarQueCambiaronLosPedidos\(\);/);
  // El foco (revisión del 2026-12-02): al abrir «Incorporar», a su título; al cancelar, al botón que lo abrió.
  assert.match(PEDIDOS, /<h4 id=\{`\$\{id\}-\$\{p\.requestId\}-incorporar`\} tabIndex=\{-1\}>/);
  assert.match(PEDIDOS, /document\.getElementById\(`\$\{id\}-\$\{accion\.pedidoId\}-incorporar`\)\?\.focus\(\);/);
  assert.match(PEDIDOS, /<button id=\{botonDe\(\{ pedidoId: p\.requestId, que: 'incorporar' \}\)\}/);
  assert.match(PEDIDOS, /<button id=\{botonDe\(\{ pedidoId: p\.requestId, que: 'no-habilitar' \}\)\}/);
  assert.equal((PEDIDOS.match(/alCancelar=\{\(\) => cancelar\(accion\)\}/g) ?? []).length, 2);
  // Dos formularios de incorporación abiertos a la vez (el de la cabecera y el de un pedido) no repiten ids.
  assert.match(INCORPORAR, /const base = useId\(\);/);
  assert.doesNotMatch(INCORPORAR, /id="inc-|htmlFor="inc-|'inc-/);
});

test('TEST-SPR-WEB-03 · los textos: rioplatenses, con voseo y sin calificar', () => {
  const textos = [
    ...Object.values(S).flatMap((v) => (typeof v === 'string' ? [v] : typeof v === 'function' ? [v('X')] : Object.values(v))),
    ...Object.values(P).flatMap((v) => (typeof v === 'string' ? [v] : [v('X')])),
  ];
  for (const t of textos) {
    assert.doesNotMatch(t, /\b(puedes|tienes|debes|quieres|tu solicitud ha sido|aprobad[oa]|rechazad[oa]|excelente|perfecto)\b/i, t);
  }
  assert.ok(textos.some((t) => /Pedí|querés|trabajás|corregir/.test(t)), 'con voseo');
  // La fila del pedido dice «No se habilitó», no «Rechazado».
  assert.equal(P.noHabilitar, 'No habilitar');
  assert.equal(P.titulo, 'Pedidos para ser profesional');
});
