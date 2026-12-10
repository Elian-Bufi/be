/**
 * DL-240 · el método manda (críticas 8 a 10 de Elián, 10/12): qué mide y qué da cada método, qué le falta a una toma y lo
 * que se va a obtener con lo que alcanza.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cuentaDelPaquete,
  eleccionDelPaquete,
  loQueDaElPaquete,
  loQueFaltaParaRepartirElPeso,
  loQueSeVaAObtener,
  medicionesDelPaquete,
  PAQUETES_DE_MEDICION,
  paqueteDeLaEleccion,
  paqueteDeMedicion,
} from './paquetes-de-medicion';
import { medicionesDelPrograma, PROGRAMAS_DE_RESULTADO } from './resultados-antropometricos';

const pk = (clave: string) => paqueteDeMedicion(clave)!;

test('DL-240 · cada método es un paquete de programas que ya existen, y lo que mide es la unión de lo que piden', () => {
  const existentes = new Set(PROGRAMAS_DE_RESULTADO.map((p) => p.clave));
  for (const m of PAQUETES_DE_MEDICION) {
    for (const p of m.programas) assert.ok(existentes.has(p), `${m.clave}: ${p}`);
    const union = new Set(m.programas.flatMap((p) => medicionesDelPrograma(p, 'HOMBRE')));
    assert.deepEqual(new Set(medicionesDelPaquete(m, 'HOMBRE')), union, m.clave);
  }
  assert.deepEqual(
    PAQUETES_DE_MEDICION.filter((m) => m.principal).map((m) => m.nombre),
    ['Básico, sin pliegues', 'ISAK 6 pliegues', 'ISAK 8 pliegues', 'Perfil ISAK completo'],
  );
});

test('DL-240 · lo que da cada método', () => {
  assert.deepEqual(pk('basico').programas, ['rfm', 'imc', 'cintura-cadera', 'cintura-talla', 'conicidad']);
  assert.equal(medicionesDelPaquete(pk('basico'), 'HOMBRE').some((c) => c.startsWith('pliegue-')), false, 'sin pliegues');
  assert.deepEqual(pk('isak-6-pliegues').programas, ['isak-6', 'yuhasz-carter', 'imc']);
  // El de 8 es el de 6 más la suma de 8.
  assert.deepEqual(new Set(pk('isak-8-pliegues').programas), new Set([...pk('isak-6-pliegues').programas, 'isak-8']));
  for (const p of ['isak-6', 'isak-8', 'yuhasz-carter', 'kerr-5c', 'somatotipo', 'imc', 'cintura-cadera', 'cintura-talla']) assert.ok(pk('perfil-isak').programas.includes(p), p);
  assert.match(loQueDaElPaquete(pk('isak-8-pliegues')), /Suma de 8 pliegues/);
  // Los otros métodos de grasa, sueltos, cada uno con lo suyo.
  for (const p of ['durnin-womersley', 'jackson-pollock-3', 'jackson-pollock-7', 'faulkner']) assert.deepEqual(pk(p).programas, [p]);
});

test('DL-240 · la elección en la dirección se reconoce como un método; ajustada a mano, no', () => {
  assert.equal(eleccionDelPaquete(pk('isak-6-pliegues')), 'isak-6,yuhasz-carter,imc');
  assert.equal(paqueteDeLaEleccion(['imc', 'yuhasz-carter', 'isak-6'], false)?.clave, 'isak-6-pliegues');
  assert.equal(paqueteDeLaEleccion(['isak-6', 'yuhasz-carter'], false), null);
});

test('DL-240 · el contador y lo que falta: con lo que alcanza se calcula, y del resto se dice qué falta', () => {
  const m = pk('isak-6-pliegues');
  const pide = medicionesDelPaquete(m, 'HOMBRE');
  const conDato = new Set(pide.filter((c) => c !== 'talla'));
  assert.deepEqual(cuentaDelPaquete(pide, conDato), { cargadas: pide.length - 1, total: pide.length, faltan: ['talla'] });
  const obtener = loQueSeVaAObtener(m.programas, 'HOMBRE', false, conDato);
  assert.deepEqual(
    obtener.map((o) => [o.programa, o.listo]),
    [
      ['isak-6', true],
      ['yuhasz-carter', true],
      ['imc', false],
    ],
  );
  assert.equal(obtener[2]!.falta, 'Falta la talla.');
});

test('DL-240 · crítica 9: qué le falta a una toma para repartir el peso, con el Perfil ISAK completo', () => {
  const pide = medicionesDelPrograma('kerr-5c', 'HOMBRE');
  const sinTallaNiDiametros = new Set(pide.filter((c) => c !== 'talla' && !c.startsWith('diametro-')));
  const falta = loQueFaltaParaRepartirElPeso(sinTallaNiDiametros, 'HOMBRE')!;
  assert.equal(falta.paquete.nombre, 'Perfil ISAK completo');
  assert.match(falta.faltan, /diámetros/);
  assert.match(falta.faltan, /la talla/);
  assert.equal(loQueFaltaParaRepartirElPeso(new Set(pide), 'HOMBRE'), null);
});
