import { describe, expect, test } from '@jest/globals';
import {
  armarElProblema,
  CLAVE_DEL_ULTIMO_PROBLEMA,
  crearManejadorGlobal,
  crearRegistroDelProblema,
  LARGO_DE_UNA_LINEA,
  LARGO_DEL_MENSAJE,
  leerElProblema,
  LINEAS_DE_LA_PILA,
  mensajeDelError,
  sinDatosSensibles,
  textoParaCopiar,
  textosDeLaPantallaDelProblema,
  TEXTOS_DE_LA_RED,
  TOPE_DE_LO_GUARDADO,
  type AlmacenDelProblema,
} from './ultimo-problema';

/**
 * DL-226 · la red de errores de la APK, sin teléfono: qué se guarda del último problema, que nunca lleve un token, un
 * nombre ni lo escrito por la persona, el tope de tamaño y el manejador global, que guarda y después deja cerrar.
 */
const AHORA = Date.parse('2026-12-06T21:14:00.000Z');

const PILA_DE_HERMES = [
  "TypeError: Cannot read property 'map' of undefined",
  '    at TarjetaDelCardio (address at index.android.bundle:1:1834567)',
  '    at renderWithHooks (address at index.android.bundle:1:345678)',
  '    at beginWork (address at index.android.bundle:1:401234)',
].join('\n');

function errorCon(mensaje: string, pila?: string, nombre = 'TypeError'): Error {
  const e = new Error(mensaje);
  e.name = nombre;
  if (pila !== undefined) e.stack = pila;
  return e;
}

const armar = (error: unknown, extra: Partial<Parameters<typeof armarElProblema>[0]> = {}) =>
  armarElProblema({ error, origen: 'pantalla', ruta: 'sesion-de-entrenamiento', version: '0.37.0', commit: '3aeba93', ahora: AHORA, ...extra });

describe('DL-226 · qué se guarda del último problema', () => {
  test('el mensaje, las primeras líneas de la pila, la pantalla, la versión y el momento', () => {
    const p = armar(errorCon("Cannot read property 'map' of undefined", PILA_DE_HERMES), { componentes: '\n    in TarjetaDelCardio\n    in PantallaDeSesion\n    in Contenido' });
    expect(p).toEqual({
      origen: 'pantalla',
      mensaje: "TypeError: Cannot read property 'map' of undefined",
      pila: ['at TarjetaDelCardio (address at index.android.bundle:1:1834567)', 'at renderWithHooks (address at index.android.bundle:1:345678)', 'at beginWork (address at index.android.bundle:1:401234)'],
      componentes: ['in TarjetaDelCardio', 'in PantallaDeSesion', 'in Contenido'],
      ruta: 'sesion-de-entrenamiento',
      version: '0.37.0',
      commit: '3aeba93',
      momento: '2026-12-06T21:14:00.000Z',
    });
  });

  test('la pila de JavaScriptCore también se lee, y una de otra forma pierde solo la primera línea', () => {
    expect(armar(errorCon('x', 'TypeError: x\nmap@[native code]\nTarjeta@index.android.bundle:1:2345\nglobal code@index.android.bundle:3:10')).pila).toEqual(['Tarjeta@index.android.bundle:1:2345', 'global code@index.android.bundle:3:10']);
    expect(armar(errorCon('x', 'Error: x\nalgo raro\notra cosa')).pila).toEqual(['algo raro', 'otra cosa']);
    expect(armar(errorCon('x', '')).pila).toEqual([]);
  });

  test('de la pantalla va solo el nombre: lo que no tiene forma de nombre de ruta no se guarda', () => {
    expect(armar(new Error('x'), { ruta: 'mi-solicitud' }).ruta).toBe('mi-solicitud');
    expect(armar(new Error('x'), { ruta: '{"nombre":"vinculo","id":"abc"}' }).ruta).toBeNull();
    expect(armar(new Error('x'), { ruta: null }).ruta).toBeNull();
  });

  test('lo que no es un Error: un texto se guarda limpio; un objeto cualquiera, no', () => {
    expect(mensajeDelError('se rompió')).toBe('se rompió');
    expect(mensajeDelError({ peso: 72.5, nombre: 'Carolina' })).toBe('Error sin mensaje');
    expect(mensajeDelError(null)).toBe('Error sin mensaje');
    expect(mensajeDelError(errorCon('', undefined, 'RangeError'))).toBe('RangeError');
    expect(armar(undefined).pila).toEqual([]);
  });
});

describe('DL-226 · lo sensible no se guarda', () => {
  test('credenciales: Bearer, un JWT, pares token=… y las consultas de las URL', () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.c2lnbmF0dXJh';
    const t = sinDatosSensibles(`Authorization: Bearer abc.def-123 · ${jwt} · token=s3cr3t&x · password = "hunter2" · https://api.be.example/api/v1/novedades?token=zzz&q=Carolina#arriba`);
    expect(t).not.toMatch(/abc\.def-123|eyJ|s3cr3t|hunter2|zzz|Carolina|arriba/);
    expect(t).toContain('Bearer [oculto]');
    expect(t).toContain('token=[oculto]');
    expect(t).toContain('https://api.be.example/api/v1/novedades');
  });

  test('correos, identificadores, cadenas opacas y números largos', () => {
    const t = sinDatosSensibles('carolina.r+be@correo.com 0b6f1c1e-1111-4a2b-8c3d-00000000000a 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08 tel 1155667788');
    expect(t).toBe('[correo] [id] [oculto] tel [número]');
  });

  test('lo escrito por la persona o un valor leído, entre comillas, se tapa; la propiedad del código queda', () => {
    expect(sinDatosSensibles('JSON Parse error: Unexpected identifier "Me dolió la rodilla"')).toBe('JSON Parse error: Unexpected identifier "[texto]"');
    expect(sinDatosSensibles("Cannot read property 'exerciseId' of undefined")).toBe("Cannot read property 'exerciseId' of undefined");
    expect(sinDatosSensibles("No se encontró 'Carolina Romero'")).toBe("No se encontró '[texto]'");
    expect(sinDatosSensibles("No se encontró 'Carolina'")).toBe("No se encontró '[texto]'");
    expect(sinDatosSensibles('la nota «hoy entrené con fiebre»')).toBe('la nota «[texto]»');
    expect(sinDatosSensibles('`Correr en cinta` no existe')).toBe('`[texto]` no existe');
  });

  test('un nombre largo de un componente no se confunde con un token, y la pila conserva líneas y columnas', () => {
    expect(sinDatosSensibles('in PantallaDeEjecucionDeEntrenamiento', false)).toBe('in PantallaDeEjecucionDeEntrenamiento');
    expect(sinDatosSensibles('at f (address at index.android.bundle:1:1834567)', false)).toBe('at f (address at index.android.bundle:1:1834567)');
  });

  test('el problema armado no lleva nada sensible, aunque venga en el mensaje, la pila o los componentes', () => {
    const p = armar(errorCon('fallo con Bearer tok-123 para carolina@correo.com: "72,5 kg"', 'Error: x\n    at f (https://x.example/a?token=zzz)\n    at g "Carolina"'), { componentes: 'in Fila "lo que escribió"' });
    const guardado = JSON.stringify(p);
    for (const sensible of ['tok-123', 'carolina@correo.com', '72,5', 'zzz', 'Carolina', 'lo que escribió']) expect(guardado).not.toContain(sensible);
  });

  test('lo leído del teléfono se vuelve a limpiar: lo guardado a mano o por una versión vieja no se muestra crudo', () => {
    const crudo = JSON.stringify({ origen: 'fatal', mensaje: 'Error: token=abc para "Carolina"', pila: ['at f', 7, 'at g'], componentes: 'no es una lista', ruta: 'Pantalla con espacios', version: '0.37.0', commit: null, momento: '2026-12-06T21:14:00.000Z' });
    expect(leerElProblema(crudo)).toEqual({ origen: 'fatal', mensaje: 'Error: token=[oculto] para "[texto]"', pila: ['at f', 'at g'], componentes: [], ruta: null, version: '0.37.0', commit: null, momento: '2026-12-06T21:14:00.000Z' });
    expect(leerElProblema('{roto')).toBeNull();
    expect(leerElProblema(JSON.stringify({ origen: 'otro', mensaje: 'x', momento: '2026-12-06T21:14:00.000Z' }))).toBeNull();
    expect(leerElProblema(JSON.stringify({ origen: 'fatal', mensaje: 'x', momento: 'ayer' }))).toBeNull();
    expect(leerElProblema(null)).toBeNull();
  });
});

describe('DL-226 · el tope de tamaño', () => {
  test('el mensaje, cada línea y la cantidad de líneas tienen tope', () => {
    const largo = 'a '.repeat(5000);
    const pila = ['Error: x', ...Array.from({ length: 40 }, (_, i) => `    at f${i} (${'b'.repeat(500)})`)].join('\n');
    const p = armar(errorCon(largo, pila));
    expect(p.mensaje.length).toBeLessThanOrEqual(LARGO_DEL_MENSAJE);
    expect(p.mensaje.endsWith('…')).toBe(true);
    expect(p.pila.length).toBeLessThanOrEqual(LINEAS_DE_LA_PILA);
    for (const l of p.pila) expect(l.length).toBeLessThanOrEqual(LARGO_DE_UNA_LINEA);
  });

  test('lo guardado entero no pasa el tope: se sacan líneas del final y el mensaje queda', () => {
    const pila = ['Error: x', ...Array.from({ length: 8 }, (_, i) => `    at f${i} (${'c '.repeat(150)})`)].join('\n');
    const componentes = Array.from({ length: 6 }, (_, i) => `in C${i} ${'d '.repeat(150)}`).join('\n');
    const p = armar(errorCon('el mensaje', pila), { componentes });
    expect(JSON.stringify(p).length).toBeLessThanOrEqual(TOPE_DE_LO_GUARDADO);
    expect(p.mensaje).toBe('TypeError: el mensaje');
    expect(p.pila.length).toBeGreaterThan(0);
  });
});

function almacenDePrueba(falla: Partial<Record<keyof AlmacenDelProblema, boolean>> = {}) {
  const datos = new Map<string, string>();
  const almacen: AlmacenDelProblema = {
    async leer(clave) {
      if (falla.leer) throw new Error('sin almacenamiento');
      return datos.get(clave) ?? null;
    },
    async guardar(clave, valor) {
      if (falla.guardar) throw new Error('sin almacenamiento');
      datos.set(clave, valor);
    },
    async borrar(clave) {
      if (falla.borrar) throw new Error('sin almacenamiento');
      datos.delete(clave);
    },
  };
  return { datos, registro: crearRegistroDelProblema(almacen) };
}

describe('DL-226 · el último problema en el teléfono', () => {
  test('se guarda en su clave, se lee igual, el nuevo reemplaza al anterior y se borra', async () => {
    const { datos, registro } = almacenDePrueba();
    const primero = armar(new Error('uno'));
    const segundo = armar(new Error('dos'), { origen: 'fatal' });
    expect(await registro.guardar(primero)).toBe(true);
    expect(await registro.guardar(segundo)).toBe(true);
    expect([...datos.keys()]).toEqual([CLAVE_DEL_ULTIMO_PROBLEMA]);
    expect(await registro.leer()).toEqual(segundo);
    expect(await registro.borrar()).toBe(true);
    expect(await registro.leer()).toBeNull();
  });

  test('una falla del almacenamiento no tira: no es otro problema encima del que se guarda', async () => {
    const { registro } = almacenDePrueba({ leer: true, guardar: true, borrar: true });
    await expect(registro.guardar(armar(new Error('x')))).resolves.toBe(false);
    await expect(registro.leer()).resolves.toBeNull();
    await expect(registro.borrar()).resolves.toBe(false);
  });
});

describe('DL-226 · el manejador global', () => {
  function preparar(alFallar: (error: unknown) => Promise<unknown>) {
    const llamados: { error: unknown; esFatal?: boolean }[] = [];
    const esperas: (() => void)[] = [];
    const manejador = crearManejadorGlobal({ anterior: (error, esFatal) => llamados.push({ error, esFatal }), alFallar, esperar: (_ms, listo) => esperas.push(listo) });
    return { llamados, esperas, manejador };
  }
  const tanda = () => new Promise<void>((r) => setImmediate(() => r()));

  test('un error fatal se guarda primero y después pasa al manejador anterior, una sola vez', async () => {
    const orden: string[] = [];
    let terminar: () => void = () => undefined;
    const { llamados, esperas, manejador } = preparar(() => {
      orden.push('guardar');
      return new Promise<void>((r) => (terminar = r));
    });
    const e = new Error('boom');
    manejador(e, true);
    expect(orden).toEqual(['guardar']);
    expect(llamados).toEqual([]);
    terminar();
    await tanda();
    expect(llamados).toEqual([{ error: e, esFatal: true }]);
    // Si después vence la espera, no se vuelve a llamar.
    esperas.forEach((listo) => listo());
    expect(llamados).toHaveLength(1);
  });

  test('si guardar no termina, a la espera máxima sigue igual: la app no queda colgada', async () => {
    const { llamados, esperas, manejador } = preparar(() => new Promise(() => undefined));
    manejador(new Error('boom'), true);
    await tanda();
    expect(llamados).toHaveLength(0);
    esperas.forEach((listo) => listo());
    expect(llamados).toHaveLength(1);
  });

  test('si guardar falla, o tira al llamarlo, también sigue', async () => {
    const conRechazo = preparar(() => Promise.reject(new Error('sin almacenamiento')));
    conRechazo.manejador(new Error('boom'), true);
    await tanda();
    expect(conRechazo.llamados).toHaveLength(1);
    const queTira = preparar(() => {
      throw new Error('sin almacenamiento');
    });
    queTira.manejador(new Error('boom'), true);
    expect(queTira.llamados).toHaveLength(1);
  });

  test('un error que no es fatal pasa directo, sin guardar nada', () => {
    let guardados = 0;
    const { llamados, manejador } = preparar(async () => {
      guardados++;
    });
    manejador(new Error('aviso'), false);
    expect(guardados).toBe(0);
    expect(llamados).toHaveLength(1);
  });

  test('un segundo error fatal mientras se guarda el primero no espera', async () => {
    const { llamados, manejador } = preparar(() => new Promise(() => undefined));
    manejador(new Error('uno'), true);
    manejador(new Error('dos'), true);
    expect(llamados.map((l) => (l.error as Error).message)).toEqual(['dos']);
  });
});

describe('DL-226 · lo que se ve y lo que se copia', () => {
  test('«Algo salió mal»: con sesión vuelve a Inicio y dice que lo anotado sigue, sin culpar a nadie', () => {
    const conEntrenamiento = textosDeLaPantallaDelProblema({ conSesion: true, conEntrenamiento: true });
    expect(conEntrenamiento.titulo).toBe('Algo salió mal');
    expect(conEntrenamiento.boton).toBe('Volver a Inicio');
    expect(conEntrenamiento.parrafos).toContain(TEXTOS_DE_LA_RED.entrenamiento);
    expect(textosDeLaPantallaDelProblema({ conSesion: true, conEntrenamiento: false }).parrafos).not.toContain(TEXTOS_DE_LA_RED.entrenamiento);
    const sinSesion = textosDeLaPantallaDelProblema({ conSesion: false, conEntrenamiento: true });
    expect(sinSesion.boton).toBe('Volver al principio');
    expect(sinSesion.parrafos).toHaveLength(1);
    const todo = JSON.stringify([conEntrenamiento, sinSesion]).toLowerCase();
    for (const palabra of ['culpa', 'error tuyo', 'hiciste mal', 'cumplimiento', 'adherencia', 'volumen']) expect(todo).not.toContain(palabra);
  });

  test('lo que se copia lleva lo guardado y nada más', () => {
    const p = armar(errorCon("Cannot read property 'map' of undefined", PILA_DE_HERMES), { origen: 'fatal' });
    const texto = textoParaCopiar(p);
    expect(texto).toContain('Dónde: sesion-de-entrenamiento (la app se cerró)');
    expect(texto).toContain('App: 0.37.0 · commit 3aeba93');
    expect(texto).toContain("Qué pasó: TypeError: Cannot read property 'map' of undefined");
    expect(texto).toContain('at TarjetaDelCardio (address at index.android.bundle:1:1834567)');
    expect(texto.split('\n')).toHaveLength(5 + 1 + p.pila.length);
  });
});
