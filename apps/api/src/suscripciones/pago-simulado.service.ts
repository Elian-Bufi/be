import { Injectable } from '@nestjs/common';
import { DecidirPagoSimuladoRequestSchema, type PagoSimuladoResponse } from '@be/domain';
import type { CobroSimulado, SuscripcionSimulada } from '@prisma/client';
import type { ContextoDeSolicitud } from '../http/contexto';
import { ErrorDeApi, errores } from '../http/errores';
import { validarCuerpo } from '../http/validacion';
import { AuditoriaService } from '../plataforma/auditoria.service';
import { LimitadorService } from '../plataforma/limitador.service';
import { NotificacionesDePagosService } from './notificaciones.service';
import { ProveedoresDePagos } from './proveedores.service';

/**
 * WP-SUSCRIPCIONES (DL-206; SUS-D06) · la página que hace de Mercado Pago (API-SUS-07 y 08). Sin sesión: el id aleatorio de
 * 128 bits es la autorización, como el `init_point`. Solo existe si el simulado es el proveedor del ambiente (M1): con las
 * credenciales de Mercado Pago cargadas, aunque haya suscripciones simuladas de antes, nadie aprueba un pago simulado. Si no,
 * o si el id no existe, el mismo 404. No muestra datos de nadie: el motivo del cobro, el monto y el estado. Cada pedido
 * consume el cupo de las lecturas protegidas por red, para que nadie barra ids.
 */
@Injectable()
export class PagoSimuladoService {
  constructor(
    private readonly proveedores: ProveedoresDePagos,
    private readonly notificaciones: NotificacionesDePagosService,
    private readonly limitador: LimitadorService,
    private readonly auditoria: AuditoriaService,
  ) {}

  // ─── API-SUS-07 ──────────────────────────────────────────────────────────────────────────────
  async leer(checkoutId: string, ctx: ContextoDeSolicitud): Promise<PagoSimuladoResponse> {
    this.limitador.consumir('consultaProtegida', ctx.direccionIp, 'pago-simulado');
    const simulado = this.proveedores.simuladoActivo;
    const fila = simulado ? await simulado.leer(checkoutId) : null;
    if (!fila) throw errores.recursoNoEncontrado();
    return { data: comoPago(fila, fila.cobros[0] ?? null) };
  }

  // ─── API-SUS-08 ──────────────────────────────────────────────────────────────────────────────
  async decidir(checkoutId: string, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<PagoSimuladoResponse> {
    this.limitador.consumir('consultaProtegida', ctx.direccionIp, 'pago-simulado');
    const pedido = validarCuerpo(DecidirPagoSimuladoRequestSchema, cuerpo);
    const simulado = this.proveedores.simuladoActivo;
    if (!simulado) throw errores.recursoNoEncontrado();
    const r = await simulado.decidir(checkoutId, pedido.decision);
    if (!r) throw errores.recursoNoEncontrado();
    if (r === 'CANCELADA') {
      await this.auditar('RECHAZO', 'CANCELADA', checkoutId, ctx);
      throw new ErrorDeApi(422, 'INVALID_STATE_TRANSITION', 'Esta suscripción ya está dada de baja.');
    }
    // El simulado avisa como lo haría Mercado Pago; BE vuelve a consultar y escribe. Se espera a que termine.
    await this.notificaciones.delSimulado(r.notificaciones);
    await this.auditar('EXITO', pedido.decision, checkoutId, ctx);
    const fila = await simulado.leer(checkoutId);
    return { data: comoPago(fila ?? { ...r.suscripcion, cobros: [] }, fila?.cobros[0] ?? null) };
  }

  private auditar(resultado: 'EXITO' | 'RECHAZO', motivo: string, checkoutId: string, ctx: ContextoDeSolicitud): Promise<void> {
    return this.auditoria.registrar({ operacion: 'API-SUS-08', resultado, motivo, actorId: null, sujetoId: null, recursoTipo: 'SuscripcionSimulada', recursoId: checkoutId, superficie: ctx.superficie, requestId: ctx.requestId, momentoDeOcurrencia: ctx.momentoDeRecepcion });
  }
}

function comoPago(s: SuscripcionSimulada, ultimo: CobroSimulado | null): PagoSimuladoResponse['data'] {
  const state = s.estado === 'cancelled' ? 'CANCELLED' : s.estado === 'authorized' || s.estado === 'paused' ? 'APPROVED' : ultimo?.estado === 'rejected' ? 'REJECTED' : 'PENDING';
  return { checkoutId: s.id, reason: s.motivo, amount: s.monto, monthsPerCharge: s.mesesPorCobro, state, returnUrl: s.urlDeRetorno };
}
