import { ErrorDelComandoDeMedios, estimacionEnTexto, informeEnTexto, opcionesDelComando, reversionEnTexto } from './comando-de-medios';

const LOCAL = 'postgresql://be:be@localhost:55442/be';
const REMOTA = 'postgresql://be:be@base.remota.example:5432/be';
const ID = '0b9c6a2e-8f0e-4d1a-9c55-3b2f1e7d6a10';
const enTest = (url: string) => ({ url, appEnv: 'test' });
const aWebp = (argumentos: string[], url = LOCAL) => opcionesDelComando('a-webp', argumentos, enTest(url));
const deshacer = (argumentos: string[], url = LOCAL) => opcionesDelComando('a-webp-deshacer', argumentos, enTest(url));
const error = (f: () => unknown): string => {
  try {
    f();
    return 'SIN ERROR';
  } catch (e) {
    return e instanceof ErrorDelComandoDeMedios ? e.message.split('\n')[0]! : String(e);
  }
};

describe('Imágenes en WebP · los seguros del comando a-webp', () => {
  it('en seco por omisión contra una base local, con todas las finalidades; escribir pide --confirmo-escritura y --operador', () => {
    expect(aWebp([])).toEqual({ accion: 'a-webp', escribir: false, operador: null, finalidades: null, medios: null, lote: 10, json: false, appEnv: 'test' });
    expect(error(() => aWebp(['--confirmo-escritura', '--finalidad', 'ejercicio']))).toMatch(/Falta --operador/);
    expect(aWebp(['--finalidad', 'ejercicio', '--confirmo-escritura', '--operador', 'Quien opera', '--lote', '5', '--salida', 'json'])).toEqual({
      accion: 'a-webp',
      escribir: true,
      operador: 'Quien opera',
      finalidades: ['REFERENCIA_DE_EJERCICIO'],
      medios: null,
      lote: 5,
      json: true,
      appEnv: 'test',
    });
  });

  it('con escritura, --finalidad es obligatoria; en seco, no', () => {
    expect(error(() => aWebp(['--confirmo-escritura', '--operador', 'X']))).toMatch(/hay que elegir qué convertir con --finalidad/);
    expect(error(() => aWebp(['--confirmo-escritura', '--operador', 'X']))).toMatch(/lo decide Elián/);
    expect(aWebp(['--finalidad', 'comida']).finalidades).toEqual(['EVIDENCIA_DE_INGESTA']);
    expect(aWebp(['--finalidad', 'comida', '--confirmo-escritura', '--operador', 'X']).escribir).toBe(true);
  });

  it('--finalidad sale del enum de la finalidad del medio: comida, ejercicio o catalogo, o sus nombres; la receta no', () => {
    expect(aWebp(['--finalidad', 'catalogo']).finalidades).toEqual(['REFERENCIA_DE_EJERCICIO']);
    expect(aWebp(['--finalidad', 'ejercicio,catalogo']).finalidades).toEqual(['REFERENCIA_DE_EJERCICIO']);
    expect(aWebp(['--finalidad', 'ejercicio, comida']).finalidades).toEqual(['REFERENCIA_DE_EJERCICIO', 'EVIDENCIA_DE_INGESTA']);
    expect(aWebp(['--finalidad', 'EVIDENCIA_DE_INGESTA']).finalidades).toEqual(['EVIDENCIA_DE_INGESTA']);
    expect(error(() => aWebp(['--finalidad', 'receta']))).toMatch(/REC-D02/);
    expect(error(() => aWebp(['--finalidad', 'RECETA_REFERENCIA']))).toMatch(/REC-D02/);
    expect(error(() => aWebp(['--finalidad', 'perfil']))).toMatch(/--finalidad no conoce «perfil»/);
    expect(error(() => aWebp(['--finalidad', ',']))).toMatch(/Falta el valor de --finalidad/);
    expect(error(() => aWebp(['--finalidad', 'comida', '--finalidad', 'ejercicio']))).toMatch(/una sola vez/);
    // --medio es de deshacer.
    expect(error(() => aWebp(['--medio', ID]))).toMatch(/Opción desconocida: --medio/);
  });

  it('APP_ENV: development, test o production, también en seco; development, solo con una base local', () => {
    for (const appEnv of [undefined, '', 'staging', 'prod']) {
      expect(error(() => opcionesDelComando('a-webp', [], { url: LOCAL, appEnv }))).toMatch(/APP_ENV tiene que ser development, test o production/);
    }
    expect(opcionesDelComando('a-webp', [], { url: LOCAL, appEnv: 'development' }).appEnv).toBe('development');
    expect(error(() => opcionesDelComando('a-webp', ['--base-remota-autorizada', '--operador', 'X'], { url: REMOTA, appEnv: 'development' }))).toMatch(/Con APP_ENV=development, solo una base local/);
    expect(opcionesDelComando('a-webp', ['--base-remota-autorizada', '--operador', 'X'], { url: REMOTA, appEnv: 'production' }).appEnv).toBe('production');
    expect(error(() => opcionesDelComando('a-webp-deshacer', [], { url: LOCAL, appEnv: 'staging' }))).toMatch(/APP_ENV/);
  });

  it('una base que no es local pide --base-remota-autorizada y --operador, también en seco', () => {
    expect(error(() => aWebp([], REMOTA))).toMatch(/La base no es local/);
    expect(error(() => aWebp(['--finalidad', 'ejercicio', '--confirmo-escritura', '--operador', 'X'], REMOTA))).toMatch(/La base no es local/);
    expect(error(() => aWebp(['--base-remota-autorizada'], REMOTA))).toMatch(/Falta --operador/);
    expect(aWebp(['--base-remota-autorizada', '--operador', 'X'], REMOTA).escribir).toBe(false);
    expect(error(() => aWebp([], 'no es una url'))).toMatch(/La base no es local/);
    expect(error(() => aWebp([], ''))).toMatch(/Falta DATABASE_URL/);
  });

  it('rechaza lo que no entiende: acciones u opciones desconocidas, un lote fuera de rango o sin valor', () => {
    expect(error(() => opcionesDelComando('a-png', [], enTest(LOCAL)))).toMatch(/Acción desconocida/);
    expect(error(() => aWebp(['--todo']))).toMatch(/Opción desconocida/);
    expect(error(() => aWebp(['suelto']))).toMatch(/Argumento inesperado/);
    expect(error(() => aWebp(['--lote', '0']))).toMatch(/--lote va de 1 a 50/);
    expect(error(() => aWebp(['--lote', '51']))).toMatch(/--lote va de 1 a 50/);
    expect(error(() => aWebp(['--operador']))).toMatch(/Falta el valor de --operador/);
    expect(error(() => aWebp(['--salida', 'xml']))).toMatch(/--salida solo admite json/);
  });
});

describe('Imágenes en WebP · los seguros de a-webp-deshacer', () => {
  it('en seco sin elegir; con escritura pide --finalidad o --medio, y --operador', () => {
    expect(deshacer([])).toMatchObject({ accion: 'a-webp-deshacer', escribir: false, finalidades: null, medios: null });
    expect(error(() => deshacer(['--confirmo-escritura', '--operador', 'X']))).toMatch(/hay que elegir qué deshacer/);
    expect(error(() => deshacer(['--confirmo-escritura', '--finalidad', 'comida']))).toMatch(/Falta --operador/);
    expect(deshacer(['--confirmo-escritura', '--operador', 'X', '--finalidad', 'comida']).finalidades).toEqual(['EVIDENCIA_DE_INGESTA']);
    expect(deshacer(['--confirmo-escritura', '--operador', 'X', '--medio', `${ID.toUpperCase()},${ID}`]).medios).toEqual([ID]);
  });

  it('--medio espera ids de medio', () => {
    expect(error(() => deshacer(['--medio', 'no-es-un-id']))).toMatch(/--medio espera ids de medio/);
    expect(error(() => deshacer(['--medio', Array.from({ length: 501 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`).join(',')]))).toMatch(/hasta 500/);
  });
});

describe('Imágenes en WebP · los informes', () => {
  it('el seco dice, por finalidad, lo que se convertiría con el ahorro estimado y que no descargó nada', () => {
    const texto = estimacionEnTexto({
      factorDeAhorro: 0.42,
      finalidades: null,
      grupos: [
        { grupo: 'comida', finalidades: ['EVIDENCIA_DE_INGESTA'], medios: 3, bytesHoy: 3 * 1024 * 1024, bytesEstimados: Math.round(3 * 1024 * 1024 * 0.58), yaEnWebp: 2, deshechos: 0 },
        { grupo: 'ejercicio', finalidades: ['REFERENCIA_DE_EJERCICIO'], medios: 1, bytesHoy: 2048, bytesEstimados: 1188, yaEnWebp: 0, deshechos: 1 },
        { grupo: 'otras', finalidades: [], medios: 0, bytesHoy: 0, bytesEstimados: 0, yaEnWebp: 0, deshechos: 0 },
      ],
      recetasSinTocar: 7,
      medios: 4,
      bytesHoy: 3 * 1024 * 1024 + 2048,
      bytesEstimados: Math.round(3 * 1024 * 1024 * 0.58) + 1188,
    });
    expect(texto).toMatch(/no se descargó ninguna foto/);
    expect(texto).toMatch(/−42 %/);
    expect(texto).toMatch(/Comida de la persona \(EVIDENCIA_DE_INGESTA\): 3 en JPEG para convertir, 3 MB → ~1,7 MB\. Ya en WebP: 2\./);
    expect(texto).toMatch(/Ejercicio o catálogo \(REFERENCIA_DE_EJERCICIO\): 1 en JPEG para convertir, 2 kB → ~1,2 kB\. Ya en WebP: 0\. Deshechas \(no se vuelven a convertir\): 1\./);
    expect(texto).toMatch(/Otras: 0 en JPEG/);
    expect(texto).toMatch(/Imágenes de receta en JPEG, sin tocar: 7 \(REC-D02/);
    expect(texto).toMatch(/lo decide Elián/);
  });

  it('la conversión dice lo convertido, dónde quedó el original, lo salteado con su motivo y lo que falló', () => {
    const texto = informeEnTexto({
      finalidades: ['EVIDENCIA_DE_INGESTA', 'REFERENCIA_DE_EJERCICIO'],
      yaEnWebp: 3,
      deshechosSinTocar: 1,
      recetasSinTocar: 7,
      revisados: 4,
      convertidos: [
        { mediaId: 'a', finalidad: 'EVIDENCIA_DE_INGESTA', antes: { bytes: 2048, ancho: 1600, alto: 1200 }, despues: { bytes: 1024, ancho: 1600, alto: 1200 }, claveDelOriginal: 'original/a' },
        { mediaId: 'e', finalidad: 'REFERENCIA_DE_EJERCICIO', antes: { bytes: 2048, ancho: 1600, alto: 1200 }, despues: { bytes: 1024, ancho: 1600, alto: 1200 }, claveDelOriginal: 'original/e', confirmadoAlReleer: true },
      ],
      salteados: [{ mediaId: 'b', motivo: 'EL_WEBP_NO_PESA_MENOS' }],
      fallidos: [{ mediaId: 'c', motivo: 'ILEGIBLE' }, { mediaId: 'd', motivo: 'ILEGIBLE' }],
      bytesAntes: 4096,
      bytesDespues: 2048,
    });
    expect(texto).toMatch(/Con escritura, sobre EVIDENCIA_DE_INGESTA, REFERENCIA_DE_EJERCICIO\./);
    expect(texto).toMatch(/Ya estaban en WebP: 3\. Deshechas antes, sin tocar: 1\. En JPEG, revisados: 4\./);
    expect(texto).toMatch(/Convertidos: 2, de 4 kB a 2 kB \(−50 %\)\. De esos, 1 confirmados al releer .*: e\./);
    expect(texto).toMatch(/El original de cada uno quedó guardado al lado \(original\/<medio>\)/);
    expect(texto).toMatch(/Salteados: 1 \(EL_WEBP_NO_PESA_MENOS: 1: b\)/);
    expect(texto).toMatch(/Fallidos: 2 \(ILEGIBLE: 2: c, d\)/);
  });

  it('deshacer dice lo que restauraría (en seco) o restauró', () => {
    const informe = {
      elegidas: 3,
      restaurados: [{ mediaId: 'a', finalidad: 'EVIDENCIA_DE_INGESTA' as const, bytesNuevos: 1024, bytesAnteriores: 2048 }],
      salteados: [{ mediaId: 'b', motivo: 'SIN_ORIGINAL' as const }],
      fallidos: [],
    };
    expect(reversionEnTexto({ escribir: false, ...informe })).toMatch(/En seco: no se descargó ni se tocó nada\.\nRecodificaciones elegidas, sin deshacer: 3\.\nSe restaurarían: 1, de 1 kB a 2 kB\.\nSalteados: 1 \(SIN_ORIGINAL: 1: b\)/);
    expect(reversionEnTexto({ escribir: true, ...informe })).toMatch(/Restaurados: 1/);
  });
});
