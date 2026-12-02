import { Injectable } from '@nestjs/common';
import { PdpService } from '../autorizacion/pdp.service';
import { AuditoriaService } from '../plataforma/auditoria.service';
import { EjecutorDeDominio } from '../plataforma/ejecutor';
import { IdempotenciaService } from '../plataforma/idempotencia.service';
import { PrismaService } from '../prisma/prisma.service';

export { esUuid } from '../plataforma/ejecutor';

/**
 * El mismo esqueleto que el resto de los dominios (`plataforma/ejecutor.ts`). El registro diario es de la persona y no de
 * un área (DL-208): la lectura del profesional decide los tres Alcances del par con `decidirAlgunAlcanceEnTransaccion`, como
 * los hábitos. El Alcance fijo de acá solo alimenta el `noRevelable()` cuando el identificador ni siquiera es válido.
 */
@Injectable()
export class EjecutorDelRegistroDiario extends EjecutorDeDominio {
  constructor(prisma: PrismaService, idempotencia: IdempotenciaService, auditoria: AuditoriaService, pdp: PdpService) {
    super('ENTRENAMIENTO', prisma, idempotencia, auditoria, pdp);
  }
}
