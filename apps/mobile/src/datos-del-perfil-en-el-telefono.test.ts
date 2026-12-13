/**
 * DL-208 · el sexo para los cálculos y el teléfono celular en la APK: la sección de Mis datos, la tarjeta «Completá tus
 * datos (2)» de Inicio y la capacidad que los trae en la lectura del perfil.
 */
import { describe, expect, test } from '@jest/globals';
import { crearMarcaDeLaTarjeta, claveDeLaTarjeta } from './compartir-en-el-telefono';

// El jest de la APK compila sin los tipos de Node: lo poco que usa la lectura del código se declara acá.
declare const require: (modulo: string) => { readFileSync(ruta: string, codificacion: string): string; join(...partes: string[]): string };
declare const __dirname: string;
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const leer = (r: string): string => readFileSync(join(__dirname, r), 'utf8');

function almacenEnMemoria() {
  const datos = new Map<string, string>();
  return { datos, getItem: async (k: string) => datos.get(k) ?? null, setItem: async (k: string, v: string) => void datos.set(k, v) };
}

describe('DL-208 · Completá tus datos', () => {
  test('«Ahora no» la cierra con su propia clave, por cuenta, sin tocar la de «Compartir todo»', async () => {
    const almacen = almacenEnMemoria();
    const clave = (cuenta: string) => `be:completa-tus-datos-cerrada:${cuenta}`;
    const marca = crearMarcaDeLaTarjeta(almacen, clave);
    expect(await marca.leer('ana')).toBe(false);
    await marca.marcar('ana');
    expect(almacen.datos.get('be:completa-tus-datos-cerrada:ana')).toBe('1');
    expect(almacen.datos.has(claveDeLaTarjeta('ana'))).toBe(false);
    expect(await crearMarcaDeLaTarjeta(almacen).leer('ana')).toBe(false);
    expect(await crearMarcaDeLaTarjeta(almacen, clave).leer('otra')).toBe(false);
    expect(leer('pantallas/inicio-datos-del-perfil.tsx')).toContain('`be:completa-tus-datos-cerrada:${cuenta}`');
  });

  test('la tarjeta va en Inicio, la sección en Mis datos, y la APK declara la capacidad que trae los dos datos', () => {
    expect(leer('pantallas/inicio.tsx')).toMatch(/<CompletaTusDatos token=\{token\} identidadId=\{identidadId\}/);
    // 12/12: filas de «Tus datos», el teléfono primero.
    const cuenta = leer('pantallas/cuenta.tsx');
    expect(cuenta).toMatch(/<FilaDelTelefono token=\{token\} sesionPerdida=\{sesionPerdida\} perfilCompartido=\{perfilCompartido\} \/>/);
    expect(cuenta).toMatch(/<FilaDelSexo token=\{token\} sesionPerdida=\{sesionPerdida\} perfilCompartido=\{perfilCompartido\} ultima \/>/);
    expect(cuenta.indexOf('<FilaDelTelefono')).toBeLessThan(cuenta.indexOf('<FilaDelIdentificador'));
    expect(cuenta).toContain('<FilaDelCorreo correo={correo} />');
    expect(leer('api.ts')).toMatch(/const CAPACIDADES = \[\s+CAPACIDAD_DATOS_DEL_PERFIL,/);
    const tarjeta = leer('pantallas/inicio-datos-del-perfil.tsx');
    expect(tarjeta).toContain("ir({ nombre: 'cuenta', seccion: 'datos' })");
    expect(tarjeta).toContain('datosDelPerfilQueFaltan(perfil)');
  });

  test('las filas: el teléfono con «Guardar» habilitado si algo cambió, el sexo que guarda al elegir, y sin reintentar a ciegas un 409', () => {
    const seccion = leer('pantallas/cuenta-datos-del-perfil.tsx');
    expect(seccion).toContain('api.guardarDatosDelPerfilPropio(token, {');
    expect(seccion).toContain('deshabilitado={!hayCambios}');
    expect(seccion).toContain("r.codigo === 'VERSION_CONFLICT'");
    expect(seccion).toContain('cambioDelTelefono(guardado.phone, codigo, numero)');
    expect(seccion).not.toMatch(/console\.|AsyncStorage/);
  });
});
