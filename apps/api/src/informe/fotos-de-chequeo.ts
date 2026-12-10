import { Inject, Injectable } from '@nestjs/common';
import { ALCANCES, FINALIDAD_DE_ALCANCE, type PoseDeLaFoto } from '@be/domain';
import type { Prisma } from '@prisma/client';
import { DenegacionDelPdp, PdpService } from '../autorizacion/pdp.service';
import { fotosDeChequeoDe, fotosDeChequeoParaElProfesional, type Entorno } from '../config/entorno';
import { ENTORNO } from '../config/tokens';
import { permisoActivo, POSE_API, RECURSO_DE_LA_FOTO, RECURSO_DE_LAS_FOTOS, tomarLasFotos } from '../fotos-de-chequeo/persistencia';
import type { ContextoDeSolicitud } from '../http/contexto';
import { RutasFirmadas } from '../medios/rutas-firmadas';
import { AuditoriaService } from '../plataforma/auditoria.service';
import { esUuid } from '../plataforma/ejecutor';

type Tx = Prisma.TransactionClient;

/** El estado de la foto de una pose en un chequeo, para un profesional (o para la persona misma). */
export type EstadoDeLaFotoDelChequeo = 'COMPARTIDA' | 'RETIRADA';

/** Un chequeo de fotos de la persona, como lo necesita el informe: su fecha y, por pose, si se puede mostrar. */
export interface ChequeoParaElInforme {
  readonly checkId: string;
  /** La fecha civil del chequeo. */
  readonly fecha: string;
  readonly poses: readonly {
    readonly pose: PoseDeLaFoto;
    /** La foto de esa pose (para la auditoría de cada ruta). */
    readonly fotoId: string;
    readonly estado: EstadoDeLaFotoDelChequeo;
    /** Una ruta de vida corta para mostrarla (RNF-INF-05), solo si está compartida y se pidió con un uso. */
    readonly ruta: string | null;
  }[];
}

/**
 * Para qué se piden: con un uso (una lectura del informe, con su operación y su contexto), la decisión queda registrada
 * y cada foto que se va a mostrar lleva su ruta y su fila en la auditoría. Sin uso (validar lo que se registra o se
 * corrige), solo se decide qué se puede adjuntar: sin rutas.
 */
export interface UsoDeLasFotos {
  readonly operacion: string;
  readonly ctx: ContextoDeSolicitud;
  /**
   * Revisión del PR 397: las fotos que el informe muestra (el chequeo y la pose de cada hallazgo con fotos). Solo esas
   * llevan ruta y su fila en la auditoría: la auditoría dice los accesos que hubo, no todas las fotos de la persona.
   */
  readonly pedidas: readonly { readonly checkId: string; readonly pose: PoseDeLaFoto }[];
}

/**
 * DL-236 con DL-235 (pedido de Dirección del 2026-12-10: las fotos reales, comparables y con cortina, en el informe de
 * revisión). Lo que el informe necesita de las fotos de chequeo, con **la misma decisión que API-FCH-05 y 06**:
 * - **El profesional** (`paraElProfesional`): la función prendida para él, el PDP en algún área (vínculo aceptado, ni en
 *   pausa ni terminado, B2, cuentas y A3) y el permiso propio de las fotos ACTIVO, con el cerrojo compartido de las fotos.
 *   Sin cualquiera de las tres, **lo mismo que no tener chequeos** (DL-235, punto 2: no sabe que hay fotos), con la
 *   denegación registrada si hay un uso. Con las tres: los chequeos de la persona, también los borrados, y por pose
 *   `COMPARTIDA` (con su ruta de API-FCH-07, que no es al portador) o `RETIRADA` (borrada: «foto retirada», punto 3).
 * - **La persona** (`paraLaPersona`): los suyos, con la ruta de API-MED-04 de lo propio (como API-FCH-01); lo que borró,
 *   `RETIRADA`. Con la función apagada, nada.
 * Cada ruta que se da queda en la auditoría, una fila por foto (RNF-INF-05).
 */
@Injectable()
export class FotosDeChequeoParaElInforme {
  constructor(
    private readonly pdp: PdpService,
    private readonly rutas: RutasFirmadas,
    private readonly auditoria: AuditoriaService,
    @Inject(ENTORNO) private readonly entorno: Entorno,
  ) {}

  async paraElProfesional(tx: Tx, personaId: string, profesionalId: string, uso: UsoDeLasFotos | null = null): Promise<readonly ChequeoParaElInforme[]> {
    if (!fotosDeChequeoParaElProfesional(this.entorno, profesionalId)) return [];
    const persona = personaId.toLowerCase();
    if (!(await this.elPdpLoDeja(tx, persona, profesionalId, uso))) return [];
    await tomarLasFotos(tx, persona, 'leer');
    if (!(await permisoActivo(tx, persona, profesionalId))) {
      if (uso) await this.pdp.registrarDenegacion(this.denegacionPorElPermiso(uso, persona, profesionalId));
      return [];
    }
    const vence = this.rutas.vencimiento('LECTURA');
    const chequeos = await this.chequeos(tx, persona, uso, (f) => this.rutaDelProfesional(f.id, profesionalId, persona, vence));
    if (uso) await this.auditarRutas(tx, uso, profesionalId, persona, chequeos);
    return chequeos;
  }

  async paraLaPersona(tx: Tx, personaId: string, uso: UsoDeLasFotos | null = null): Promise<readonly ChequeoParaElInforme[]> {
    if (!fotosDeChequeoDe(this.entorno).activas) return [];
    const persona = personaId.toLowerCase();
    await tomarLasFotos(tx, persona, 'leer');
    const vence = this.rutas.vencimiento('LECTURA');
    const chequeos = await this.chequeos(tx, persona, uso, (f) => `/media/content/${this.rutas.firmar(f.medioId, 'LECTURA', vence, { variante: 'large' })}`);
    if (uso) await this.auditarRutas(tx, uso, persona, persona, chequeos);
    return chequeos;
  }

  /**
   * El PDP de API-FCH-05 en algún área. Con un uso, registra las decisiones (y la denegación, si no deja ninguna); sin uso,
   * la misma función, sin registrar (validar un informe no lee fotos).
   */
  private async elPdpLoDeja(tx: Tx, personaId: string, profesionalId: string, uso: UsoDeLasFotos | null): Promise<boolean> {
    if (!uso) {
      for (const alcance of ALCANCES) if ((await this.pdp.evaluarSinRegistrar(tx, profesionalId, personaId, alcance)).permitida) return true;
      return false;
    }
    try {
      await this.pdp.decidirAlgunAlcanceEnTransaccion(tx, { operacion: uso.operacion, actorDeLaDecision: profesionalId, profesionalId, titularId: personaId, recurso: { tipo: RECURSO_DE_LAS_FOTOS, id: personaId } }, uso.ctx);
      return true;
    } catch (e) {
      if (!(e instanceof DenegacionDelPdp)) throw e;
      await this.pdp.registrarDenegacion(e);
      return false;
    }
  }

  private denegacionPorElPermiso(uso: UsoDeLasFotos, personaId: string, profesionalId: string): DenegacionDelPdp {
    return new DenegacionDelPdp({
      operacion: uso.operacion,
      resultado: 'DENEGADA',
      actorId: profesionalId,
      sujetoId: personaId,
      alcance: 'ANTROPOMETRIA',
      finalidad: FINALIDAD_DE_ALCANCE.ANTROPOMETRIA,
      dimensionesDesfavorables: ['CONSENTIMIENTO'],
      recursoTipo: RECURSO_DE_LAS_FOTOS,
      recursoId: personaId,
      superficie: uso.ctx.superficie,
      requestId: uso.ctx.requestId,
      momentoDeOcurrencia: new Date(),
    });
  }

  /**
   * Los chequeos de la persona, también los borrados (lo que se citó y se borró dice «foto retirada», nunca otra foto),
   * con cada pose que tuvo una foto: `COMPARTIDA` si sigue viva, `RETIRADA` si se borró. Con un uso, solo los chequeos
   * pedidos, y la ruta solo para el chequeo y la pose de cada hallazgo; sin uso (validar), todos, sin rutas.
   */
  private async chequeos(tx: Tx, personaId: string, uso: UsoDeLasFotos | null, ruta: (f: { readonly id: string; readonly medioId: string }) => string): Promise<ChequeoParaElInforme[]> {
    const pedida = (checkId: string, pose: PoseDeLaFoto) => uso?.pedidas.some((p) => p.checkId === checkId && p.pose === pose) === true;
    const filas = await tx.chequeoCorporal.findMany({
      where: { asesoradoId: personaId, ...(uso ? { id: { in: [...new Set(uso.pedidas.map((p) => p.checkId))].filter(esUuid) } } : {}) },
      orderBy: [{ fecha: 'asc' }, { momentoDeRegistro: 'asc' }, { id: 'asc' }],
      select: { id: true, fecha: true, fotos: { select: { id: true, pose: true, medioId: true, momentoDeSupresion: true, medio: { select: { estado: true } } } } },
    });
    return filas.map((c) => ({
      checkId: c.id,
      fecha: c.fecha.toISOString().slice(0, 10),
      poses: c.fotos.map((f) => {
        const viva = f.momentoDeSupresion === null && f.medio.estado === 'DISPONIBLE';
        const pose = POSE_API[f.pose] as PoseDeLaFoto;
        return { pose, estado: viva ? ('COMPARTIDA' as const) : ('RETIRADA' as const), ruta: viva && pedida(c.id, pose) ? ruta(f) : null, fotoId: f.id };
      }),
    }));
  }

  private rutaDelProfesional(fotoId: string, profesionalId: string, personaId: string, vence: Date): string {
    return `/advisees/${personaId}/check-in-photos/content/${this.rutas.firmarFotoParaElProfesional({ fotoId, profesionalId, personaId, variante: 'large', vence })}`;
  }

  /** Una fila por foto con ruta, con la operación de la lectura (RNF-INF-05). */
  private auditarRutas(tx: Tx, uso: UsoDeLasFotos, actorId: string, sujetoId: string, chequeos: readonly ChequeoParaElInforme[]): Promise<void> {
    const conRuta = chequeos.flatMap((c) => c.poses.flatMap((p) => (p.ruta ? [p.fotoId] : [])));
    if (conRuta.length === 0) return Promise.resolve();
    return this.auditoria.registrarVarias(
      conRuta.map((id) => ({ operacion: uso.operacion, resultado: 'EXITO' as const, motivo: 'RUTA_FIRMADA', actorId, sujetoId, recursoTipo: RECURSO_DE_LA_FOTO, recursoId: id, superficie: uso.ctx.superficie, requestId: uso.ctx.requestId, momentoDeOcurrencia: uso.ctx.momentoDeRecepcion })),
      tx,
    );
  }
}
