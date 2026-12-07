import { Body, Controller, Headers, HttpCode, Inject, Logger, Post, Req } from '@nestjs/common';
import { CorridaDeRecordatoriosRequestSchema } from '@be/domain';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { Entorno } from '../config/entorno';
import { ENTORNO } from '../config/tokens';
import { contextoDe, type SolicitudConContexto } from '../http/contexto';
import { errores } from '../http/errores';
import { validarCuerpo } from '../http/validacion';
import { MediosService } from '../medios/medios.service';
import { RecordatoriosService } from './recordatorios.service';

/** Compara sin revelar por el tiempo cuánto del secreto coincide: las dos huellas tienen siempre el mismo largo. */
export function mismoSecreto(recibido: string, esperado: string): boolean {
  const a = createHash('sha256').update(recibido, 'utf8').digest();
  const b = createHash('sha256').update(esperado, 'utf8').digest();
  return timingSafeEqual(a, b);
}

/** El nombre del error, nunca su mensaje: el de Prisma puede citar valores de la consulta. */
export function nombreDelError(e: unknown): string {
  return e instanceof Error ? e.name : 'desconocido';
}

/**
 * La ruta interna que llama la tarea programada de la plataforma (07 §24: «un cron administrado de la plataforma llamando
 * un endpoint interno idempotente»; DL-133). Fuera de `/api/v1`, como las señales de salud: no es parte del contrato de
 * los clientes ni del OpenAPI.
 * - Exige `Authorization: Bearer <BE_SECRETO_DE_TAREAS>`. Sin el secreto configurado, o con otro, responde el mismo 404
 *   que una ruta inexistente: no revela que existe.
 * - Repetirla no duplica nada: cada recordatorio es único por persona, tipo, día y franja.
 */
@Controller('internal')
export class TareasController {
  private readonly registro = new Logger('Tareas');

  constructor(
    @Inject(ENTORNO) private readonly entorno: Entorno,
    private readonly recordatorios: RecordatoriosService,
    private readonly medios: MediosService,
  ) {}

  @Post('reminder-runs')
  @HttpCode(200)
  async correr(@Headers('authorization') autorizacion: string | undefined, @Body() cuerpo: unknown, @Req() req: SolicitudConContexto): Promise<unknown> {
    const secreto = this.entorno.secretoDeTareas;
    if (!secreto || !autorizacion || !mismoSecreto(autorizacion, `Bearer ${secreto}`)) throw errores.recursoNoEncontrado();
    const pedido = validarCuerpo(CorridaDeRecordatoriosRequestSchema, cuerpo);
    // DL-218: de paso, el plazo de los certificados que ningún pedido cita (24 horas). Antes de los recordatorios, que
    // fuera de su franja responden 409; un error del barrido no frena los recordatorios, pero queda en el registro de la
    // API (revisión de código de #365): solo el tipo de error y el requestId, sin el detalle de Prisma ni datos de nadie.
    const ctx = contextoDe(req);
    await this.medios.barrerCertificadosSinPedido(ctx).catch((e: unknown) => {
      this.registro.error(`barrido de certificados sin pedido fallido: ${nombreDelError(e)} (requestId ${ctx.requestId ?? '-'})`);
      return 0;
    });
    // DL-235: y las fotos de chequeo subidas que ningún chequeo usa (24 horas), con el mismo cuidado.
    await Promise.resolve()
      .then(() => this.medios.barrerFotosDeChequeoSueltas(ctx))
      .catch((e: unknown) => {
        this.registro.error(`barrido de fotos de chequeo sueltas fallido: ${nombreDelError(e)} (requestId ${ctx.requestId ?? '-'})`);
        return 0;
      });
    return this.recordatorios.correr(pedido.slot ?? null, ctx);
  }
}
