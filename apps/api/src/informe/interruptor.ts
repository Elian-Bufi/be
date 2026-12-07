import { Inject, Injectable } from '@nestjs/common';
import type { Entorno } from '../config/entorno';
import { ENTORNO } from '../config/tokens';

/**
 * RF-INF-19 (DL-236) · el interruptor del informe de revisión, por entorno y por profesional (`BE_INFORME_DE_REVISION`):
 * apagado (por omisión), prendido para todos, o prendido solo para una lista de profesionales. Apagado, la revisión de hoy
 * queda idéntica (CA-07): API-NUT-18 y API-TRN-22 no aceptan `report`, y las operaciones del borrador, de la corrección y
 * de la lectura del profesional responden como si no existieran. La persona sigue leyendo los informes ya registrados
 * (REV-A: sus revisiones, completas).
 */
@Injectable()
export class InterruptorDelInforme {
  constructor(@Inject(ENTORNO) private readonly entorno: Entorno) {}

  prendidoPara(profesionalId: string): boolean {
    const i = this.entorno.informeDeRevision;
    if (i.modo === 'TODOS') return true;
    if (i.modo === 'LISTA') return i.profesionales.includes(profesionalId.toLowerCase());
    return false;
  }
}
