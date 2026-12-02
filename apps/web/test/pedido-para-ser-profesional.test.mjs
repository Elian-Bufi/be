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
const INCORPORAR = leer('app/admin/incorporar.tsx');
const PEDIDOS = leer('app/admin/pedidos-para-ser-profesional.tsx');
const LISTA = leer('app/admin/lista.tsx');
const S = D.COPY_SER_PROFESIONAL;
const P = D.COPY_PEDIDOS_PARA_SER_PROFESIONAL;

test('TEST-SPR-WEB-01 · la cuenta pide entrar como profesional con lo mismo que «Incorporar» y ve su estado', () => {
  // La sección está en la cuenta, después del estado, y vuelve a leer la cuenta al quedar habilitada.
  assert.match(CUENTA, /<SerProfesional token=\{token\} alPerderSesion=\{sesionPerdida\} alHabilitarse=\{cargarCuenta\} \/>/);
  assert.ok(CUENTA.indexOf('<SerProfesional') > CUENTA.indexOf('titulo-estado') && CUENTA.indexOf('<SerProfesional') < CUENTA.indexOf('<TuNombre'));
  // Los textos que pidió Dirección.
  assert.equal(S.titulo, '¿Sos profesional?');
  assert.equal(S.queEs, 'Pedí el acceso como profesional: Administración verifica tu matrícula o tu formación y te habilita las áreas.');
  assert.equal(S.pendiente('2 dic'), 'Pedido enviado el 2 dic · Administración lo está revisando');
  assert.equal(S.habilitado, 'Habilitado');
  assert.equal(S.noHabilitado('Falta la matrícula.'), 'No se habilitó: Falta la matrícula.');
  // Los mismos rótulos que «Incorporar un profesional» y la misma regla antes de enviar.
  const I = 'COPY_ADMINISTRACION.incorporacion';
  assert.match(SER, new RegExp(`const I = ${I.replace('.', '\\.')};`));
  for (const rotulo of ['I.nombre', 'I.tipo', 'I.sanitario', 'I.noSanitario', 'I.matriculaNumero', 'I.matriculaNumeroAyuda', 'I.matriculaJurisdiccion']) assert.ok(SER.includes(`{${rotulo}}`), rotulo);
  assert.match(SER, /const evaluado = evaluarPedidoParaSerProfesional\(cuerpo\(\)\);\n\s*if \(!evaluado\.ok\) return mostrar\(evaluado\.issues\);/);
  assert.match(SER, /S\.problema\[i\.code\] \?\? I\.problema\[i\.code\] \?\? COPY\.noDisponible/);
  // Corregir manda el pedido abierto que se vio; volver a pedir, ninguno.
  assert.match(SER, /const corrige = anterior\?\.state === 'PENDING' \? anterior\.requestId : null;/);
  assert.match(SER, /replacesRequestId: corrige,/);
  assert.match(SER, /if \(r\.codigo === 'VERSION_CONFLICT'\) return alCambiarMientrasTanto\(\);/);
  // Un intento, una clave: el resultado incierto la conserva; editar la renueva.
  assert.match(SER, /clave\.current \?\?= nuevaClaveDeIdempotencia\(\);\n\s*const r = await api\.pedirSerProfesional\(token, cuerpo\(\), clave\.current\);/);
  assert.match(SER, /if \(r\.tipo === 'RED' \|\| r\.codigo === 'RESPUESTA_NO_RECONOCIDA'\) return setFalla\(COPY\.resultadoIncierto\);/);
  // Habilitada: el enlace al espacio profesional, sin volver a entrar (la capacidad se lee en cada pantalla).
  assert.match(SER, /<Link className="boton boton--secundario" href="\/pro">\n\s*\{S\.irAlEspacio\}/);
  assert.match(S.espacioListo, /no hace falta que vuelvas a entrar/);
  assert.match(SER, /if \(habilitadaAntes\.current === false && ahora\) alHabilitarse\(\);/);
  // Una cuenta profesional que no llegó por un pedido no ve la sección.
  assert.match(SER, /if \(isProfessional && pedido\?\.state !== 'ENABLED'\) return null;/);
  // Lo pedido carga el formulario para corregirlo o volver a pedirlo.
  assert.match(SER, /const inicial = anterior \? datosDelPedidoParaElFormulario\(anterior\) : null;/);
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
