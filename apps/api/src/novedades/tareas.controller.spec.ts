/**
 * Revisión de código de #365 · la tarea programada (POST /internal/reminder-runs): un error del barrido de los
 * certificados sin pedido (DL-218) no frena los recordatorios, pero queda en el registro de la API, con el tipo de error y
 * el requestId, sin el mensaje (el de Prisma puede citar valores de la consulta) ni datos de nadie.
 */
import { Logger } from '@nestjs/common';
import type { Entorno } from '../config/entorno';
import type { SolicitudConContexto } from '../http/contexto';
import type { MediosService } from '../medios/medios.service';
import type { RecordatoriosService } from './recordatorios.service';
import { nombreDelError, TareasController } from './tareas.controller';

const SECRETO = 'secreto-sintetico-de-tareas';

function armar(barrer: () => Promise<number>, barrerFotos: () => Promise<number> = () => Promise.resolve(0)) {
  const correr = jest.fn().mockResolvedValue({ data: { created: 0 } });
  const controlador = new TareasController(
    { secretoDeTareas: SECRETO } as unknown as Entorno,
    { correr } as unknown as RecordatoriosService,
    // DL-235: el barrido de las fotos de chequeo sueltas, con el mismo cuidado.
    { barrerCertificadosSinPedido: jest.fn(barrer), barrerFotosDeChequeoSueltas: jest.fn(barrerFotos) } as unknown as MediosService,
  );
  const req = { requestId: 'req-sintetico', momentoDeRecepcion: new Date(), ip: null, get: () => undefined } as unknown as SolicitudConContexto;
  return { controlador, correr, req };
}

describe('TareasController · el barrido de certificados', () => {
  afterEach(() => jest.restoreAllMocks());

  it('un error del barrido queda registrado sin su mensaje y no frena los recordatorios', async () => {
    const registrar = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    class PrismaClientKnownRequestError extends Error {
      override name = 'PrismaClientKnownRequestError';
    }
    const { controlador, correr, req } = armar(() => Promise.reject(new PrismaClientKnownRequestError('Unique constraint failed on ana@ejemplo.test')));
    await controlador.correr(`Bearer ${SECRETO}`, {}, req);
    expect(correr).toHaveBeenCalledTimes(1);
    expect(registrar).toHaveBeenCalledTimes(1);
    const linea = String(registrar.mock.calls[0]?.[0]);
    expect(linea).toContain('PrismaClientKnownRequestError');
    expect(linea).not.toContain('ana@ejemplo.test');
    expect(linea).not.toContain('Unique constraint');
  });

  it('sin error, no registra nada', async () => {
    const registrar = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const { controlador, correr, req } = armar(() => Promise.resolve(2));
    await controlador.correr(`Bearer ${SECRETO}`, {}, req);
    expect(correr).toHaveBeenCalledTimes(1);
    expect(registrar).not.toHaveBeenCalled();
  });

  it('DL-235 · un error del barrido de las fotos de chequeo sueltas tampoco frena los recordatorios ni dice su mensaje', async () => {
    const registrar = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const { controlador, correr, req } = armar(
      () => Promise.resolve(0),
      () => Promise.reject(new Error('medio 3f1c sintetico')),
    );
    await controlador.correr(`Bearer ${SECRETO}`, {}, req);
    expect(correr).toHaveBeenCalledTimes(1);
    expect(registrar).toHaveBeenCalledTimes(1);
    expect(String(registrar.mock.calls[0]?.[0])).toMatch(/fotos de chequeo sueltas fallido: Error/);
    expect(String(registrar.mock.calls[0]?.[0])).not.toContain('3f1c');
  });

  it('el nombre del error, nunca su mensaje', () => {
    expect(nombreDelError(new TypeError('detalle con datos'))).toBe('TypeError');
    expect(nombreDelError('una cadena')).toBe('desconocido');
  });
});
