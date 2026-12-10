import { Injectable } from '@nestjs/common';
import { PdpService } from '../autorizacion/pdp.service';
import { AuditoriaService } from '../plataforma/auditoria.service';
import { EjecutorDeDominio } from '../plataforma/ejecutor';
import { IdempotenciaService } from '../plataforma/idempotencia.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * DL-235 · el esqueleto común (idempotencia, transacción, PDP y auditoría) para la familia FCH. Las fotos de chequeo son
 * del cuerpo: Antropometría es el Alcance fijo de la metadata de cada denegación. Quién las ve no depende del Alcance: lo
 * decide el permiso propio de las fotos, con el PDP en cualquier área (`decidirAlgunAlcanceEnTransaccion`).
 */
@Injectable()
export class EjecutorDeFotosDeChequeo extends EjecutorDeDominio {
  constructor(prisma: PrismaService, idempotencia: IdempotenciaService, auditoria: AuditoriaService, pdp: PdpService) {
    super('ANTROPOMETRIA', prisma, idempotencia, auditoria, pdp);
  }
}
