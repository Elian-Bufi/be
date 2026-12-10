import type { Entorno } from '../config/entorno';
import { RutasFirmadas } from './rutas-firmadas';

/** Un secreto sintético: no firma nada fuera de esta prueba. */
const ENTORNO = { jwtSecret: 'secreto-sintetico-de-prueba-de-32-caracteres-o-mas' } as Entorno;
const MEDIO = '6a4f9c2e-1b3d-4e5f-8a9b-0c1d2e3f4a5b';

describe('DL-120 · rutas firmadas de los medios privados', () => {
  it('la ruta lleva solo [A-Za-z0-9._-] y se verifica con su propósito, dentro de su vigencia', () => {
    const rutas = new RutasFirmadas(ENTORNO);
    const vence = rutas.vencimiento('LECTURA');
    const token = rutas.firmar(MEDIO, 'LECTURA', vence);
    expect(token).toMatch(/^[A-Za-z0-9._-]+$/);
    expect(rutas.verificar(token, 'LECTURA')).toEqual({ medioId: MEDIO, vence, variante: null, guardable: false });
    // Una ruta de lectura no sirve para subir, ni al revés.
    expect(rutas.verificar(token, 'SUBIDA')).toBeNull();
    expect(rutas.verificar(rutas.firmar(MEDIO, 'SUBIDA', rutas.vencimiento('SUBIDA')), 'LECTURA')).toBeNull();
  });

  it('vence a los 10 minutos para subir y a los 15 para leer (08 §21)', () => {
    const rutas = new RutasFirmadas(ENTORNO);
    const ahora = Date.UTC(2026, 9, 5, 12, 0, 0);
    rutas.ahora = () => ahora;
    expect(rutas.vencimiento('SUBIDA').getTime() - ahora).toBe(10 * 60 * 1000);
    expect(rutas.vencimiento('LECTURA').getTime() - ahora).toBe(15 * 60 * 1000);
    const token = rutas.firmar(MEDIO, 'LECTURA', rutas.vencimiento('LECTURA'));
    rutas.ahora = () => ahora + 15 * 60 * 1000 - 1;
    expect(rutas.verificar(token, 'LECTURA')).not.toBeNull();
    rutas.ahora = () => ahora + 15 * 60 * 1000;
    expect(rutas.verificar(token, 'LECTURA')).toBeNull();
  });

  it('una ruta alterada (carga, firma, o firmada con otro secreto) no vale', () => {
    const rutas = new RutasFirmadas(ENTORNO);
    const token = rutas.firmar(MEDIO, 'LECTURA', rutas.vencimiento('LECTURA'));
    const [carga, firma] = token.split('.') as [string, string];
    const otraCarga = Buffer.from(`l.${MEDIO.replace('6a4f', '7a4f')}.${Math.floor(Date.now() / 1000) + 900}`, 'utf8').toString('base64url');
    const cambiarUno = (s: string) => `${s.slice(0, -1)}${s.endsWith('A') ? 'B' : 'A'}`;
    for (const alterada of [`${otraCarga}.${firma}`, `${carga}.${cambiarUno(firma)}`, `${carga}.`, carga, `${carga}.${firma}.x`, 'basura']) {
      expect(rutas.verificar(alterada, 'LECTURA')).toBeNull();
    }
    const otroServidor = new RutasFirmadas({ jwtSecret: 'otro-secreto-sintetico-de-32-caracteres-o-mas!' } as Entorno);
    expect(otroServidor.verificar(token, 'LECTURA')).toBeNull();
  });

  it('la firma vale solo en su forma canónica: otro texto que decodifica a los mismos bytes no vale', () => {
    const rutas = new RutasFirmadas(ENTORNO);
    const token = rutas.firmar(MEDIO, 'LECTURA', rutas.vencimiento('LECTURA'));
    const [carga, firma] = token.split('.') as [string, string];
    // El último carácter de una firma de 32 bytes lleva 4 bits de dato y 2 de relleno: los tres caracteres que le
    // siguen en el alfabeto decodifican a los mismos bytes. (La prueba de arriba cambia el último por «A» o por «B»:
    // con una firma terminada en «A» —una de cada 16— la alterada era una de esas gemelas y pasaba como válida.)
    const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    const ultimo = ALFABETO.indexOf(firma.slice(-1));
    expect(ultimo % 4).toBe(0);
    for (const paso of [1, 2, 3]) {
      const gemela = `${firma.slice(0, -1)}${ALFABETO[ultimo + paso]}`;
      expect(Buffer.from(gemela, 'base64url').equals(Buffer.from(firma, 'base64url'))).toBe(true);
      expect(rutas.verificar(`${carga}.${gemela}`, 'LECTURA')).toBeNull();
    }
    expect(rutas.verificar(token, 'LECTURA')).not.toBeNull();
  });

  it('la clave de las rutas es derivada: no es el secreto de las sesiones', () => {
    const rutas = new RutasFirmadas(ENTORNO);
    const clave = (rutas as unknown as { clave: Buffer }).clave;
    expect(clave.length).toBe(32);
    expect(clave.toString('utf8')).not.toContain(ENTORNO.jwtSecret);
    expect(clave.equals(Buffer.from(ENTORNO.jwtSecret).subarray(0, 32))).toBe(false);
  });
});

describe('DL-191 · TEST-REC-004 y 005: la variante y la caché del recetario van firmadas', () => {
  it('TEST-REC-004 · una ruta lleva su variante y si se puede guardar; cambiarlas rompe la firma; las de antes siguen valiendo', () => {
    const rutas = new RutasFirmadas(ENTORNO);
    const vence = rutas.vencimiento('LECTURA');
    const miniatura = rutas.firmar(MEDIO, 'LECTURA', vence, { variante: 'thumbnail' });
    expect(miniatura).toMatch(/^[A-Za-z0-9._-]+$/);
    expect(rutas.verificar(miniatura, 'LECTURA')).toEqual({ medioId: MEDIO, vence, variante: 'thumbnail', guardable: false });
    expect(rutas.verificar(rutas.firmar(MEDIO, 'LECTURA', vence, { variante: 'large', guardable: true }), 'LECTURA')).toEqual({ medioId: MEDIO, vence, variante: 'large', guardable: true });
    expect(rutas.verificar(rutas.firmar(MEDIO, 'LECTURA', vence, { guardable: true }), 'LECTURA')).toEqual({ medioId: MEDIO, vence, variante: null, guardable: true });
    // Sin opciones, la carga es la de siempre (tres segmentos): la APK publicada y las rutas emitidas antes no cambian.
    const sinVariante = rutas.firmar(MEDIO, 'LECTURA', vence, {});
    expect(Buffer.from(sinVariante.split('.')[0]!, 'base64url').toString('utf8').split('.')).toHaveLength(3);
    // La firma cubre la variante: cambiar la miniatura por la grande (o sumarle la caché) con la misma firma no vale.
    const [carga, firma] = miniatura.split('.') as [string, string];
    const texto = Buffer.from(carga, 'base64url').toString('utf8');
    for (const otra of [texto.replace(/.m$/, '.g'), texto.replace(/.m$/, '.mc'), `${texto}.x`]) {
      expect(rutas.verificar(`${Buffer.from(otra, 'utf8').toString('base64url')}.${firma}`, 'LECTURA')).toBeNull();
    }
    // Una ruta de subida no lleva opciones.
    expect(Buffer.from(rutas.firmar(MEDIO, 'SUBIDA', rutas.vencimiento('SUBIDA'), { variante: 'thumbnail' }).split('.')[0]!, 'base64url').toString('utf8').split('.')).toHaveLength(3);
  });

  it('TEST-REC-005 · la ruta de una imagen del recetario vence en la hora redonda siguiente a las 6 horas: la misma durante una hora', () => {
    const rutas = new RutasFirmadas(ENTORNO);
    const base = Date.UTC(2026, 10, 22, 10, 0, 0);
    rutas.ahora = () => base + 1000;
    const primera = rutas.vencimientoDelRecetario();
    expect(primera.toISOString()).toBe('2026-11-22T17:00:00.000Z');
    rutas.ahora = () => base + 59 * 60 * 1000;
    expect(rutas.vencimientoDelRecetario()).toEqual(primera);
    rutas.ahora = () => base + 60 * 60 * 1000 + 1000;
    expect(rutas.vencimientoDelRecetario().toISOString()).toBe('2026-11-22T18:00:00.000Z');
    // Entre 6 y 7 horas, nunca más.
    for (const t of [base + 1000, base + 30 * 60 * 1000, base + 3599 * 1000]) {
      rutas.ahora = () => t;
      const falta = rutas.vencimientoDelRecetario().getTime() - t;
      expect(falta).toBeGreaterThan(6 * 3600 * 1000 - 1);
      expect(falta).toBeLessThanOrEqual(7 * 3600 * 1000);
    }
  });
});

describe('DL-235 · revisión del PR 381: la ruta de una foto de chequeo para un profesional (API-FCH-07)', () => {
  const FOTO = '1b2c3d4e-5f60-4a7b-8c9d-0e1f2a3b4c5d';
  const PRO = '2c3d4e5f-6071-4b8c-9dae-1f2a3b4c5d6e';
  const PERSONA = '3d4e5f60-7182-4c9d-aebf-2a3b4c5d6e7f';
  it('es opaca (nada en claro) y lleva la foto, el profesional, la persona y la variante', () => {
    const rutas = new RutasFirmadas(ENTORNO);
    const vence = rutas.vencimiento('LECTURA');
    const token = rutas.firmarFotoParaElProfesional({ fotoId: FOTO, profesionalId: PRO, personaId: PERSONA, variante: 'thumbnail', vence });
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    const plano = Buffer.from(token, 'base64url').toString('latin1');
    for (const id of [FOTO, PRO, PERSONA]) expect(plano).not.toContain(id);
    expect(rutas.verificarFotoParaElProfesional(token)).toEqual({ fotoId: FOTO, profesionalId: PRO, personaId: PERSONA, variante: 'thumbnail', vence });
    // Dos rutas de la misma foto no son iguales (cada una con su vector).
    expect(rutas.firmarFotoParaElProfesional({ fotoId: FOTO, profesionalId: PRO, personaId: PERSONA, variante: 'thumbnail', vence })).not.toBe(token);
  });
  it('alterada, de otra clave, de otro propósito o vencida: null', () => {
    const rutas = new RutasFirmadas(ENTORNO);
    const ahora = Date.UTC(2026, 11, 10, 12, 0, 0);
    rutas.ahora = () => ahora;
    const token = rutas.firmarFotoParaElProfesional({ fotoId: FOTO, profesionalId: PRO, personaId: PERSONA, variante: 'large', vence: rutas.vencimiento('LECTURA') });
    const bytes = Buffer.from(token, 'base64url');
    bytes[14] = bytes[14]! ^ 1;
    expect(rutas.verificarFotoParaElProfesional(bytes.toString('base64url'))).toBeNull();
    expect(new RutasFirmadas({ jwtSecret: 'otro-secreto-sintetico-de-32-caracteres-o-mas' } as Entorno).verificarFotoParaElProfesional(token)).toBeNull();
    expect(rutas.verificarFotoParaElProfesional(rutas.firmar(FOTO, 'LECTURA', rutas.vencimiento('LECTURA')))).toBeNull();
    expect(rutas.verificar(token, 'LECTURA')).toBeNull();
    rutas.ahora = () => ahora + 15 * 60 * 1000;
    expect(rutas.verificarFotoParaElProfesional(token)).toBeNull();
  });
});
