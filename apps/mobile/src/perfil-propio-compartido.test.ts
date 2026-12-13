/**
 * Cuenta › Mis datos: «Tu nombre» y «Datos para tus profesionales» escriben sobre la misma versión del perfil. Antes cada
 * sección tenía su lectura: guardar el nombre y después el teléfono (o al revés) mandaba la versión vieja y la API
 * respondía 409 «Tus datos cambiaron en otro lugar», que además borraba lo elegido.
 */
import { describe, expect, test } from '@jest/globals';
import type { PerfilPropio, Resultado } from '@be/domain';
import { crearPerfilCompartido } from './perfil-propio-compartido';

// El jest de la APK compila sin los tipos de Node: lo poco que usa la lectura del código se declara acá.
declare const require: (modulo: string) => { readFileSync(ruta: string, codificacion: string): string; join(...partes: string[]): string };
declare const __dirname: string;
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const leer = (r: string): string => readFileSync(join(__dirname, r), 'utf8');

/** Una API en memoria con la regla de API-ACC-10: se escribe sobre la versión vigente, o 409. */
function apiEnMemoria() {
  let vigente: PerfilPropio = { displayName: 'Ana', version: 'v1', updatedAt: null, sex: null, phone: null };
  const ok = <T>(datos: T): Resultado<T> => ({ ok: true, datos }) as Resultado<T>;
  const conflicto = { ok: false, tipo: 'API', status: 409, codigo: 'VERSION_CONFLICT', issues: [] } as unknown as Resultado<{ data: PerfilPropio }>;
  return {
    consultar: async () => ok({ data: vigente }),
    guardar: async (expectedVersion: string, cambios: Partial<PerfilPropio>): Promise<Resultado<{ data: PerfilPropio }>> => {
      if (expectedVersion !== vigente.version) return conflicto;
      vigente = { ...vigente, ...cambios, version: `v${Number(vigente.version.slice(1)) + 1}` };
      return ok({ data: vigente });
    },
  };
}

const nuncaSePierde = () => false;

describe('el perfil propio compartido de Mis datos', () => {
  test('guardar el nombre y después el teléfono (y al revés) no da 409: la otra sección escribe sobre la versión nueva', async () => {
    const api = apiEnMemoria();
    const perfil = crearPerfilCompartido(api.consultar, nuncaSePierde);
    await perfil.cargar();
    const version = () => {
      const c = perfil.leer();
      if (c.tipo !== 'listo') throw new Error('sin leer');
      return c.datos.version;
    };
    // «Tu nombre» guarda y adopta lo devuelto.
    const nombre = await api.guardar(version(), { displayName: 'Ana María' });
    expect(nombre.ok).toBe(true);
    if (nombre.ok) perfil.adoptar(nombre.datos.data);
    // «Datos para tus profesionales» lee la versión del mismo perfil: v2, no la v1 que leyó al entrar.
    const telefono = await api.guardar(version(), { phone: '5491155550000', sex: 'FEMENINO' });
    expect(telefono.ok).toBe(true);
    if (telefono.ok) perfil.adoptar(telefono.datos.data);
    // Y al revés: el nombre otra vez, sobre la v3.
    const otraVez = await api.guardar(version(), { displayName: 'Ana' });
    expect(otraVez.ok).toBe(true);
    expect(version()).toBe('v3');
  });

  test('avisa a las dos secciones y una lectura que vuelve tarde no pisa un guardado más nuevo', async () => {
    let soltar: (r: Resultado<{ data: PerfilPropio }>) => void = () => undefined;
    const perfil = crearPerfilCompartido(() => new Promise((r) => (soltar = r)), nuncaSePierde);
    let avisos = 0;
    const dejar = perfil.suscribir(() => avisos++);
    const enCurso = perfil.cargar();
    expect(perfil.leer()).toEqual({ tipo: 'cargando' });
    const nuevo: PerfilPropio = { displayName: 'Ana', version: 'v5', updatedAt: null, sex: 'MASCULINO', phone: null };
    perfil.adoptar(nuevo);
    soltar({ ok: true, datos: { data: { ...nuevo, version: 'v4' } } } as Resultado<{ data: PerfilPropio }>);
    expect(await enCurso).toBeNull();
    expect(perfil.leer()).toEqual({ tipo: 'listo', datos: nuevo });
    expect(avisos).toBe(2);
    dejar();
    perfil.adoptar({ ...nuevo, version: 'v6' });
    expect(avisos).toBe(2);
  });

  test('la pantalla crea uno y se lo pasa a las dos secciones, que adoptan lo que devuelve su guardado', () => {
    const cuenta = leer('pantallas/cuenta.tsx');
    expect(cuenta).toContain('crearPerfilCompartido(() => api.consultarPerfilPropio(token)');
    expect(cuenta).toMatch(/<SeccionDeTuNombre token=\{token\} sesionPerdida=\{sesionPerdida\} perfilCompartido=\{perfilCompartido\} \/>/);
    expect(cuenta).toMatch(/<FilaDelTelefono token=\{token\} sesionPerdida=\{sesionPerdida\} perfilCompartido=\{perfilCompartido\} \/>/);
    expect(cuenta).toMatch(/<FilaDelSexo token=\{token\} sesionPerdida=\{sesionPerdida\} perfilCompartido=\{perfilCompartido\} ultima \/>/);
    const nombre = leer('pantallas/cuenta-avisos-y-nombre.tsx');
    const datos = leer('pantallas/cuenta-datos-del-perfil.tsx');
    for (const seccion of [nombre, datos]) {
      expect(seccion).toContain('perfilCompartido.adoptar(r.datos.data);');
      expect(seccion).toContain('usePerfilCompartido(perfilCompartido)');
      // Ninguna sección lee el perfil por su cuenta.
      expect(seccion).not.toContain('api.consultarPerfilPropio');
    }
    // Contra lo que se cargó en los campos, no contra la normalización.
    expect(datos).toContain('cambioDelTelefono(guardado.phone, codigo, numero)');
  });
});
