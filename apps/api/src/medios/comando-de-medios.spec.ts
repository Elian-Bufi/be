import { ErrorDelComandoDeMedios, informeEnTexto, opcionesDeAWebp } from './comando-de-medios';

const LOCAL = 'postgresql://be:be@localhost:55442/be';
const REMOTA = 'postgresql://be:be@base.remota.example:5432/be';
const error = (f: () => unknown): string => {
  try {
    f();
    return 'SIN ERROR';
  } catch (e) {
    return e instanceof ErrorDelComandoDeMedios ? e.message.split('\n')[0]! : String(e);
  }
};

describe('Imágenes en WebP · los seguros del comando a-webp', () => {
  it('en seco por omisión contra una base local; escribir pide --confirmo-escritura y --operador', () => {
    expect(opcionesDeAWebp([], LOCAL)).toEqual({ escribir: false, operador: null, lote: 10, json: false });
    expect(error(() => opcionesDeAWebp(['--confirmo-escritura'], LOCAL))).toMatch(/Falta --operador/);
    expect(opcionesDeAWebp(['--confirmo-escritura', '--operador', 'Quien opera', '--lote', '5', '--salida', 'json'], LOCAL)).toEqual({ escribir: true, operador: 'Quien opera', lote: 5, json: true });
  });

  it('una base que no es local pide --base-remota-autorizada y --operador, también en seco', () => {
    expect(error(() => opcionesDeAWebp([], REMOTA))).toMatch(/La base no es local/);
    expect(error(() => opcionesDeAWebp(['--confirmo-escritura', '--operador', 'X'], REMOTA))).toMatch(/La base no es local/);
    expect(error(() => opcionesDeAWebp(['--base-remota-autorizada'], REMOTA))).toMatch(/Falta --operador/);
    expect(opcionesDeAWebp(['--base-remota-autorizada', '--operador', 'X'], REMOTA).escribir).toBe(false);
    expect(error(() => opcionesDeAWebp([], 'no es una url'))).toMatch(/La base no es local/);
    expect(error(() => opcionesDeAWebp([], ''))).toMatch(/Falta DATABASE_URL/);
  });

  it('rechaza lo que no entiende: opciones desconocidas, un lote fuera de rango o sin valor', () => {
    expect(error(() => opcionesDeAWebp(['--todo'], LOCAL))).toMatch(/Opción desconocida/);
    expect(error(() => opcionesDeAWebp(['suelto'], LOCAL))).toMatch(/Argumento inesperado/);
    expect(error(() => opcionesDeAWebp(['--lote', '0'], LOCAL))).toMatch(/--lote va de 1 a 50/);
    expect(error(() => opcionesDeAWebp(['--lote', '51'], LOCAL))).toMatch(/--lote va de 1 a 50/);
    expect(error(() => opcionesDeAWebp(['--operador'], LOCAL))).toMatch(/Falta el valor de --operador/);
    expect(error(() => opcionesDeAWebp(['--salida', 'xml'], LOCAL))).toMatch(/--salida solo admite json/);
  });

  it('el informe dice lo convertido, lo salteado con su motivo y lo que falló', () => {
    const texto = informeEnTexto({
      escribir: false,
      yaEnWebp: 3,
      recetasSinTocar: 7,
      revisados: 4,
      convertidos: [
        { mediaId: 'a', finalidad: 'EVIDENCIA_DE_INGESTA', antes: { bytes: 2048, ancho: 1600, alto: 1200 }, despues: { bytes: 1024, ancho: 1600, alto: 1200 } },
        { mediaId: 'e', finalidad: 'REFERENCIA_DE_EJERCICIO', antes: { bytes: 2048, ancho: 1600, alto: 1200 }, despues: { bytes: 1024, ancho: 1600, alto: 1200 }, confirmadoAlReleer: true },
      ],
      salteados: [{ mediaId: 'b', motivo: 'EL_WEBP_NO_PESA_MENOS' }],
      fallidos: [{ mediaId: 'c', motivo: 'ILEGIBLE' }, { mediaId: 'd', motivo: 'ILEGIBLE' }],
      bytesAntes: 4096,
      bytesDespues: 2048,
    });
    expect(texto).toMatch(/En seco/);
    expect(texto).toMatch(/Ya estaban en WebP: 3\. En JPEG, revisados: 4\./);
    expect(texto).toMatch(/Imágenes de receta en JPEG, sin tocar: 7 \(REC-D02/);
    expect(texto).toMatch(/Se convertirían: 2, de 4 kB a 2 kB \(−50 %\)\. De esos, 1 confirmados al releer .*: e\./);
    expect(texto).toMatch(/Salteados: 1 \(EL_WEBP_NO_PESA_MENOS: 1: b\)/);
    expect(texto).toMatch(/Fallidos: 2 \(ILEGIBLE: 2: c, d\)/);
  });
});
