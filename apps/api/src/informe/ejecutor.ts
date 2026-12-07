import { Injectable } from '@nestjs/common';
import { PdpService } from '../autorizacion/pdp.service';
import { AuditoriaService } from '../plataforma/auditoria.service';
import { EjecutorDeDominio } from '../plataforma/ejecutor';
import { IdempotenciaService } from '../plataforma/idempotencia.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * El mismo esqueleto que el resto de los dominios (`plataforma/ejecutor.ts`). El informe es de la revisión de un área
 * (Nutrición o Entrenamiento): cada operación decide el PDP con el Alcance de esa revisión. El fijo de acá solo alimenta el
 * `noRevelable()` cuando la revisión ni siquiera existe.
 */
@Injectable()
export class EjecutorDelInforme extends EjecutorDeDominio {
  constructor(prisma: PrismaService, idempotencia: IdempotenciaService, auditoria: AuditoriaService, pdp: PdpService) {
    super('NUTRICION', prisma, idempotencia, auditoria, pdp);
  }
}
