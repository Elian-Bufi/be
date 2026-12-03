/**
 * Simulacro del 4/12 (Dirección, 1/12: «los filtros no nombraban los músculos»): «Agregar ejercicios» filtra por una de
 * las 17 zonas musculares. Deja pasar los que la trabajan como principal o como secundaria, los de principal primero, y el
 * texto encuentra un ejercicio por el nombre de sus zonas.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { filtrarElCatalogo, SIN_FILTROS } from './clasificacion-de-ejercicios';

const ej = (exerciseId: string, name: string, zonas: [string, 'PRIMARY' | 'SECONDARY'][]) => ({ exerciseId, name, classification: null, muscleZones: zonas.map(([zoneId, role]) => ({ zoneId, role })) });
const LISTA = [
  ej('a', 'Abducción de cadera en máquina', [['gluteos', 'PRIMARY']]),
  ej('b', 'Sentadilla trasera con barra', [['cuadriceps', 'PRIMARY'], ['gluteos', 'SECONDARY']]),
  ej('c', 'Hip thrust con barra', [['gluteos', 'PRIMARY'], ['isquios', 'SECONDARY']]),
  ej('d', 'Press de banca plano con barra', [['pectoral', 'PRIMARY']]),
  ej('e', 'Correr', []),
];

test('Músculo: los que trabajan la zona, primero los de principal y sin cambiar el orden de cada grupo', () => {
  const r = filtrarElCatalogo(LISTA, { ...SIN_FILTROS, zona: 'gluteos' });
  assert.deepEqual(
    r.map((e) => e.exerciseId),
    ['a', 'c', 'b'],
  );
  assert.deepEqual(filtrarElCatalogo(LISTA, { ...SIN_FILTROS, zona: 'pectoral' }).map((e) => e.exerciseId), ['d']);
  // Sin zona elegida, el orden y la lista no cambian.
  assert.deepEqual(filtrarElCatalogo(LISTA, SIN_FILTROS).map((e) => e.exerciseId), ['a', 'b', 'c', 'd', 'e']);
});

test('Músculo: un ejercicio sin zonas curadas no pasa el filtro, y se combina con el texto', () => {
  assert.equal(filtrarElCatalogo(LISTA, { ...SIN_FILTROS, zona: 'cuadriceps' }).some((e) => e.exerciseId === 'e'), false);
  assert.deepEqual(filtrarElCatalogo(LISTA, { ...SIN_FILTROS, zona: 'gluteos', texto: 'barra' }).map((e) => e.exerciseId), ['c', 'b']);
});

test('El texto encuentra por el nombre de la zona, sin tildes', () => {
  const r = filtrarElCatalogo(LISTA, { ...SIN_FILTROS, texto: 'isquio' });
  assert.deepEqual(r.map((e) => e.exerciseId), ['c']);
});
