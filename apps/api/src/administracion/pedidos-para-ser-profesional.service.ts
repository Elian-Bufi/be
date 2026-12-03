import { Injectable } from '@nestjs/common';
import {
  ALCANCES,
  ConsultarPedidosParaSerProfesionalRequestSchema,
  CuerpoVacioSchema,
  evaluarIncorporacionDesdePedido,
  evaluarPedidoParaSerProfesional,
  IncorporarDesdePedidoRequestSchema,
  IntencionDeCertificadoRequestSchema,
  ISSUE_DE_INCORPORACION,
  ISSUE_DEL_CERTIFICADO,
  ISSUE_DEL_PEDIDO_PARA_SER_PROFESIONAL,
  LIMITES_DE_MEDIO,
  motivoDeNoHabilitar,
  NoHabilitarPedidoRequestSchema,
  PedirSerProfesionalRequestSchema,
  situacionDelArea,
  TipoDeCertificadoSchema,
  type AccesoAMedioResponse,
  type AreaPropiaDelProfesional,
  type CertificadoDelPedido,
  type EstadoDeHabilitacion,
  type EstadoDelArea,
  type EstadoDeVerificacionProfesional,
  type ListaDePedidosParaSerProfesionalResponse,
  type MiPedidoParaSerProfesionalResponse,
  type PedidoParaSerProfesional,
  type PedidoParaSerProfesionalAdministrativo,
} from '@be/domain';
import type { Prisma } from '@prisma/client';
import { procedenciaDe, type ContextoDeSolicitud } from '../http/contexto';
import { ErrorDeApi, errores } from '../http/errores';
import { validarCuerpo } from '../http/validacion';
import { AuditoriaService } from '../plataforma/auditoria.service';
import { esUuid } from '../plataforma/ejecutor';
import { IdempotenciaService, type ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { LimitadorService } from '../plataforma/limitador.service';
import { esViolacionDeRegla, momentoDeLaBase } from '../prisma/concurrencia';
import { PrismaService } from '../prisma/prisma.service';
import { MediosService, RECURSO_DE_CERTIFICADO } from '../medios/medios.service';
import type { ActorAutenticado } from '../sesion/sesion.guard';
import { AdministracionService, tomarLaIdentidad } from './administracion.service';
import type { ActorAdministrativo } from './sesion-administrativa.guard';

type Tx = Prisma.TransactionClient;
const CASO_DE_USO = 'DL-210';
const CASO_DE_USO_DEL_CERTIFICADO = 'DL-218';

const PERFIL_API = { SANITARIO: 'HEALTH_PROFESSIONAL', NO_SANITARIO: 'NON_HEALTH_PROFESSIONAL' } as const;
const ESTADO_API = { HABILITADO: 'ENABLED', NO_HABILITADO: 'NOT_ENABLED' } as const;

const SELECCION = {
  id: true,
  identidadId: true,
  nombreProfesional: true,
  tipo: true,
  matriculaNumero: true,
  matriculaJurisdiccion: true,
  alcances: true,
  comentario: true,
  momentoDeOcurrencia: true,
  resolucion: { select: { tipo: true, motivo: true, momentoDeOcurrencia: true } },
  // DL-218: el certificado, si lo lleva: qué es, cuánto pesa, cuándo se subió y si se suprimió.
  certificado: { select: { id: true, estado: true, tipoProcesado: true, bytesProcesados: true, momentoDeSubida: true } },
} as const satisfies Prisma.PedidoParaSerProfesionalSelect;
type FilaDePedido = Prisma.PedidoParaSerProfesionalGetPayload<{ select: typeof SELECCION }>;

const SELECCION_ADMINISTRATIVA = {
  ...SELECCION,
  identidad: { select: { estadoOperativoDeCuenta: true, metodosDeAcceso: { select: { tipo: true, referencia: true, correo: true } } } },
} as const satisfies Prisma.PedidoParaSerProfesionalSelect;
type FilaAdministrativa = Prisma.PedidoParaSerProfesionalGetPayload<{ select: typeof SELECCION_ADMINISTRATIVA }>;

/** Un pedido como lo ve la cuenta. Uno REEMPLAZADO no se muestra nunca: lo reemplazó el que sigue. */
function pedidoApi(f: FilaDePedido): PedidoParaSerProfesional {
  const r = f.resolucion && f.resolucion.tipo !== 'REEMPLAZADO' ? f.resolucion : null;
  return {
    requestId: f.id,
    professionalName: f.nombreProfesional,
    profileType: PERFIL_API[f.tipo],
    license: f.matriculaNumero && f.matriculaJurisdiccion ? { number: f.matriculaNumero, jurisdiction: f.matriculaJurisdiccion } : null,
    scopes: [...f.alcances],
    comment: f.comentario,
    state: r ? ESTADO_API[r.tipo as 'HABILITADO' | 'NO_HABILITADO'] : 'PENDING',
    createdAt: f.momentoDeOcurrencia.toISOString(),
    resolvedAt: r ? r.momentoDeOcurrencia.toISOString() : null,
    reason: r?.tipo === 'NO_HABILITADO' ? r.motivo : null,
    certificate: certificadoApi(f.certificado),
  };
}

/** DL-218 · el certificado de un pedido: lo guardado mientras está disponible; suprimido, solo que estuvo. */
function certificadoApi(m: FilaDePedido['certificado']): CertificadoDelPedido | null {
  if (!m) return null;
  const disponible = m.estado === 'DISPONIBLE';
  const tipo = m.tipoProcesado === 'application/pdf' || m.tipoProcesado === 'image/webp' || m.tipoProcesado === 'image/jpeg' ? m.tipoProcesado : null;
  return {
    mediaId: m.id,
    contentType: disponible ? tipo : null,
    byteSize: disponible ? m.bytesProcesados : null,
    uploadedAt: m.momentoDeSubida ? m.momentoDeSubida.toISOString() : null,
    deleted: m.estado === 'SUPRIMIDO',
  };
}

/** El correo de acceso de la cuenta (el de su contraseña o, si entra solo con Google, el de Google): lo ve solo Administración. */
function pedidoAdministrativo(f: FilaAdministrativa): PedidoParaSerProfesionalAdministrativo {
  const m = f.identidad.metodosDeAcceso;
  return {
    ...pedidoApi(f),
    account: {
      identityId: f.identidadId,
      email: m.find((x) => x.tipo === 'LOCAL')?.referencia ?? m.find((x) => x.correo)?.correo ?? null,
      accountState: f.identidad.estadoOperativoDeCuenta,
    },
  };
}

/** El pedido abierto (sin resolución) de una identidad, si lo hay. */
async function abiertoDe(tx: Tx, identidadId: string): Promise<string | null> {
  const [fila] = await tx.$queryRaw<{ id: string }[]>`
    SELECT p."id"::text AS "id" FROM "pedido_para_ser_profesional" p
     WHERE p."identidad_id" = ${identidadId}::uuid
       AND NOT EXISTS (SELECT 1 FROM "resolucion_de_pedido_para_ser_profesional" r WHERE r."pedido_id" = p."id")`;
  return fila?.id ?? null;
}

const yaEsProfesional = () =>
  new ErrorDeApi(409, 'INVALID_STATE_TRANSITION', 'Tu cuenta ya es profesional en BE.', { issues: [{ code: ISSUE_DEL_PEDIDO_PARA_SER_PROFESIONAL.YA_ES_PROFESIONAL, path: '(account)' }] }, 'YA_ES_PROFESIONAL');

const pedidoQueCambio = (motivo: string) =>
  new ErrorDeApi(409, 'VERSION_CONFLICT', 'Este pedido cambió desde que lo abriste (se resolvió o se corrigió). Revisá cómo está ahora.', undefined, motivo);

/**
 * DL-210 (pedido de Dirección del 2026-12-02): el pedido para ser profesional.
 * - **La cuenta** (API-SPR-01 y 02) pide entrar como profesional con lo mismo que pide «Incorporar un profesional», y ve su
 *   estado. Un solo pedido abierto: corregirlo lo reemplaza (contra el que vio), y después de un «No se habilitó» se vuelve
 *   a pedir. Ya profesional: 409.
 * - **Administración** (API-SPR-03 a 05) ve los pendientes con el correo de la cuenta, incorpora desde un pedido con la
 *   misma lógica de API-ADM-14 (`AdministracionService.incorporarCuenta`, que lo da por HABILITADO en la misma
 *   transacción) o no lo habilita, con el motivo que lee la cuenta.
 * - **Solo se agrega**: el pedido y su resolución son filas; nada se actualiza. La hora de cada fila es la de la base
 *   (`momentoDeLaBase`), y la base exige su orden.
 * - **Cada operación queda auditada** sin el comentario, la matrícula, el fundamento ni el motivo.
 */
@Injectable()
export class PedidosParaSerProfesionalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly administracion: AdministracionService,
    private readonly idempotencia: IdempotenciaService,
    private readonly auditoria: AuditoriaService,
    private readonly limitador: LimitadorService,
    private readonly medios: MediosService,
  ) {}

  // ─── API-SPR-01 ──────────────────────────────────────────────────────────────────────────────
  async pedir(actor: ActorAutenticado, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const pedido = validarCuerpo(PedirSerProfesionalRequestSchema, cuerpo);
    this.exigirClave(clave);
    const reemplaza = pedido.replacesRequestId === null ? null : esUuid(pedido.replacesRequestId) ? pedido.replacesRequestId.toLowerCase() : 'no-es-un-pedido';
    const procedencia = procedenciaDe(ctx, CASO_DE_USO, 'API-SPR-01');
    try {
      const evaluado = evaluarPedidoParaSerProfesional(pedido);
      if (!evaluado.ok) throw errores.validacionFallida([...evaluado.issues]);
      try {
        this.limitador.consumir('derechos', null, 'API-SPR-01', actor.identidadId);
      } catch {
        throw new ErrorDeApi(429, 'RATE_LIMITED', 'Demasiados intentos. Probá de nuevo más tarde.', undefined, 'CUPO_AGOTADO');
      }
      return await this.idempotencia.ejecutar({ operacion: 'API-SPR-01', ambito: actor.identidadId, clave: clave as string, huella: IdempotenciaService.huella(pedido) }, async (tx) => {
        const cuenta = await tomarLaIdentidad(tx, actor.identidadId);
        if (!cuenta) throw errores.sesionInvalida();
        if (cuenta.profesional) throw yaEsProfesional();
        if (cuenta.administrativa) {
          throw new ErrorDeApi(422, 'VALIDATION_FAILED', 'Una cuenta administrativa no pide ser profesional.', { issues: [{ code: ISSUE_DE_INCORPORACION.CUENTA_ADMINISTRATIVA, path: '(account)' }] }, 'CUENTA_ADMINISTRATIVA');
        }
        // Un solo pedido abierto: el que se corrige tiene que ser el que se vio; si no había, ninguno.
        const abierto = await abiertoDe(tx, actor.identidadId);
        if (abierto !== reemplaza) throw pedidoQueCambio(abierto ? 'PEDIDO_ABIERTO_DISTINTO' : 'SIN_PEDIDO_ABIERTO');
        // DL-218: primero, los certificados de esta cuenta que ningún pedido cita, pasado su plazo (revisión de código de
        // #365): así uno vencido que la tarea programada todavía no barrió no se acepta. El que cita el pedido abierto no vence.
        await this.medios.suprimirCertificadosSinPedido(tx, actor.identidadId, 'API-SPR-01', ctx);
        // DL-218: el certificado, si lo lleva: un medio propio, disponible y de su finalidad (la base también lo exige).
        const certificado = pedido.certificateMediaId ? pedido.certificateMediaId.toLowerCase() : null;
        if (certificado !== null) {
          const propio = esUuid(certificado)
            ? await tx.medio.findFirst({ where: { id: certificado, propietarioId: actor.identidadId, finalidad: 'CERTIFICADO_PROFESIONAL', estado: 'DISPONIBLE' }, select: { id: true } })
            : null;
          if (!propio) throw errores.validacionFallida([{ code: ISSUE_DEL_CERTIFICADO.INVALIDO, path: 'certificateMediaId' }]);
        }
        const certificadoAnterior = abierto ? ((await tx.pedidoParaSerProfesional.findUnique({ where: { id: abierto }, select: { certificadoMedioId: true } }))?.certificadoMedioId ?? null) : null;
        const momento = await momentoDeLaBase(tx);
        const json = procedencia as unknown as Prisma.InputJsonValue;
        if (abierto) {
          await tx.resolucionDePedidoParaSerProfesional.create({ data: { pedidoId: abierto, tipo: 'REEMPLAZADO', actorId: actor.identidadId, motivo: null, procedencia: json, momentoDeOcurrencia: momento } });
        }
        const fila = await tx.pedidoParaSerProfesional
          .create({
            data: {
              identidadId: actor.identidadId,
              nombreProfesional: evaluado.nombre,
              tipo: evaluado.tipo,
              matriculaNumero: evaluado.matricula?.numero ?? null,
              matriculaJurisdiccion: evaluado.matricula?.jurisdiccion ?? null,
              alcances: [...evaluado.alcances],
              comentario: evaluado.comentario,
              procedencia: json,
              momentoDeOcurrencia: momento,
              certificadoMedioId: certificado,
            },
            select: SELECCION,
          })
          .catch((e: unknown) => {
            // La base es la última palabra: si igual llegó a ser profesional, es el mismo 409 y no un 500.
            if (esViolacionDeRegla(e, /cuenta profesional no pide/)) throw yaEsProfesional();
            if (esViolacionDeRegla(e, /certificado de un pedido/)) throw errores.validacionFallida([{ code: ISSUE_DEL_CERTIFICADO.INVALIDO, path: 'certificateMediaId' }]);
            throw e;
          });
        // DL-218: el certificado que el pedido corregido deja de usar (reemplazado o quitado) se suprime, salvo que lo cite un
        // pedido ya resuelto (queda en su historia). El pedido reemplazado lo sigue citando, sin el archivo.
        if (certificadoAnterior && certificadoAnterior !== certificado) {
          const [citado] = await tx.$queryRaw<{ citado: boolean }[]>`
            SELECT EXISTS (SELECT 1 FROM "pedido_para_ser_profesional" p JOIN "resolucion_de_pedido_para_ser_profesional" r ON r."pedido_id" = p."id"
                            WHERE p."certificado_medio_id" = ${certificadoAnterior}::uuid AND r."tipo" <> 'REEMPLAZADO') AS "citado"`;
          if (!citado?.citado) {
            await this.medios.suprimirCertificados(
              tx,
              [certificadoAnterior],
              {
                sujetoId: actor.identidadId,
                actorId: actor.identidadId,
                motivo: certificado ? 'REEMPLAZADO_POR_LA_CUENTA' : 'QUITADO_POR_LA_CUENTA',
                fundamento: 'DL-218 · la cuenta cambió o quitó el certificado de su pedido para ser profesional antes de que se resolviera',
                ejecutor: 'API-SPR-01',
              },
              ctx,
            );
          }
        }
        await this.auditar(tx, 'API-SPR-01', 'EXITO', abierto ? 'CORRECCION' : evaluado.alcances.join(','), actor.identidadId, actor.identidadId, fila.id, ctx);
        return { estadoHttp: 201, cuerpo: { data: pedidoApi(fila) } as unknown as Prisma.InputJsonValue };
      });
    } catch (e) {
      if (e instanceof ErrorDeApi) await this.auditar(this.prisma, 'API-SPR-01', 'RECHAZO', e.motivoDeAuditoria ?? e.code, actor.identidadId, actor.identidadId, null, ctx);
      throw e;
    }
  }

  // ─── API-SPR-02 ──────────────────────────────────────────────────────────────────────────────
  async miPedido(actor: ActorAutenticado): Promise<MiPedidoParaSerProfesionalResponse> {
    const [perfil, fila] = await Promise.all([
      this.prisma.perfilProfesional.findUnique({ where: { identidadId: actor.identidadId }, select: { id: true } }),
      this.prisma.pedidoParaSerProfesional.findFirst({
        where: { identidadId: actor.identidadId, OR: [{ resolucion: { is: null } }, { resolucion: { is: { tipo: { not: 'REEMPLAZADO' } } } }] },
        orderBy: [{ momentoDeOcurrencia: 'desc' }, { momentoDeRegistro: 'desc' }],
        select: SELECCION,
      }),
    ]);
    // DL-218: si ya es profesional, sus áreas presentadas con su situación (lo propio: lo ve en Cuenta).
    const areas = perfil ? await this.areasPropias(actor.identidadId) : [];
    return { data: { isProfessional: perfil !== null, request: fila ? pedidoApi(fila) : null, areas } };
  }

  /** DL-218 · las áreas presentadas de un profesional, con la situación que les da el mismo dominio que decide. */
  private async areasPropias(identidadId: string): Promise<AreaPropiaDelProfesional[]> {
    const [verificaciones, habilitaciones] = await Promise.all([
      this.prisma.verificacionProfesional.findMany({ where: { identidadId }, select: { alcance: true, estado: true } }),
      this.prisma.habilitacion.findMany({ where: { identidadId }, select: { alcance: true, estado: true } }),
    ]);
    return ALCANCES.flatMap((alcance) => {
      const v = verificaciones.find((x) => x.alcance === alcance);
      if (!v) return [];
      const h = habilitaciones.find((x) => x.alcance === alcance);
      const estado: EstadoDelArea = { verificacion: v.estado as EstadoDeVerificacionProfesional, habilitacion: (h?.estado ?? null) as EstadoDeHabilitacion | null };
      return [{ scope: alcance, situation: situacionDelArea(estado) }];
    });
  }

  // ─── API-SPR-06 ──────────────────────────────────────────────────────────────────────────────
  /**
   * DL-218 · la intención de subida del certificado: el medio pendiente, privado, y su ruta firmada. El tipo o el tamaño
   * que no se admiten son 422 (como API-MED-01) antes del esquema estricto. Lo pide una cuenta que puede pedir ser
   * profesional: una profesional, 409; una administrativa, 422. Cupo por identidad, como el pedido.
   */
  async intencionDeCertificado(actor: ActorAutenticado, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const procedencia = procedenciaDe(ctx, CASO_DE_USO_DEL_CERTIFICADO, 'API-SPR-06');
    try {
      if (cuerpo && typeof cuerpo === 'object') {
        const { contentType, byteSize } = cuerpo as Record<string, unknown>;
        if (typeof contentType === 'string' && !TipoDeCertificadoSchema.safeParse(contentType).success) throw errores.tipoDeArchivoNoAdmitido([{ code: 'FILE_TYPE_NOT_ALLOWED', path: 'contentType' }]);
        if (typeof byteSize === 'number' && Number.isFinite(byteSize) && byteSize > LIMITES_DE_MEDIO.bytesMaximos) throw errores.tamanoDeArchivoNoAdmitido();
      }
      const pedido = validarCuerpo(IntencionDeCertificadoRequestSchema, cuerpo);
      this.exigirClave(clave);
      try {
        this.limitador.consumir('derechos', null, 'API-SPR-06', actor.identidadId);
      } catch {
        throw new ErrorDeApi(429, 'RATE_LIMITED', 'Demasiados intentos. Probá de nuevo más tarde.', undefined, 'CUPO_AGOTADO');
      }
      return await this.idempotencia.ejecutar({ operacion: 'API-SPR-06', ambito: actor.identidadId, clave: clave as string, huella: IdempotenciaService.huella(pedido) }, async (tx) => {
        const cuenta = await tomarLaIdentidad(tx, actor.identidadId);
        if (!cuenta) throw errores.sesionInvalida();
        if (cuenta.profesional) throw yaEsProfesional();
        if (cuenta.administrativa) {
          throw new ErrorDeApi(422, 'VALIDATION_FAILED', 'Una cuenta administrativa no pide ser profesional.', { issues: [{ code: ISSUE_DE_INCORPORACION.CUENTA_ADMINISTRATIVA, path: '(account)' }] }, 'CUENTA_ADMINISTRATIVA');
        }
        // DL-218: antes de una subida nueva, los certificados de esta cuenta que ningún pedido cita, pasado su plazo.
        await this.medios.suprimirCertificadosSinPedido(tx, actor.identidadId, 'API-SPR-06', ctx);
        const data = await this.medios.intencionDeCertificado(tx, actor.identidadId, pedido, procedencia as unknown as Record<string, unknown>);
        await this.auditar(tx, 'API-SPR-06', 'EXITO', pedido.contentType, actor.identidadId, actor.identidadId, data.mediaId, ctx, RECURSO_DE_CERTIFICADO);
        return { estadoHttp: 201, cuerpo: { data } as unknown as Prisma.InputJsonValue };
      });
    } catch (e) {
      if (e instanceof ErrorDeApi) await this.auditar(this.prisma, 'API-SPR-06', 'RECHAZO', e.motivoDeAuditoria ?? e.code, actor.identidadId, actor.identidadId, null, ctx, RECURSO_DE_CERTIFICADO);
      throw e;
    }
  }

  // ─── API-SPR-07 ──────────────────────────────────────────────────────────────────────────────
  /**
   * DL-218 · Administración abre el certificado de un pedido: la ruta de lectura firmada (15 minutos, sin caché). La
   * lectura queda registrada con el pedido, el medio y la cuenta. Un pedido inexistente, sin certificado o con el
   * certificado suprimido: el mismo 404, también registrado.
   */
  async accesoAlCertificado(actor: ActorAdministrativo, pedidoId: string, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<AccesoAMedioResponse> {
    this.limitador.consumir('consultaProtegida', null, actor.identidadId);
    validarCuerpo(CuerpoVacioSchema, cuerpo);
    const id = esUuid(pedidoId) ? pedidoId.toLowerCase() : null;
    const fila = id
      ? await this.prisma.pedidoParaSerProfesional.findUnique({ where: { id }, select: { identidadId: true, certificado: { select: { id: true, estado: true } } } })
      : null;
    if (!fila || fila.certificado?.estado !== 'DISPONIBLE') {
      await this.auditar(this.prisma, 'API-SPR-07', 'RECHAZO', fila ? 'SIN_CERTIFICADO' : 'PEDIDO_NO_ENCONTRADO', actor.identidadId, fila?.identidadId ?? null, id, ctx, RECURSO_DE_CERTIFICADO);
      throw new ErrorDeApi(404, 'RESOURCE_NOT_FOUND', 'Recurso no encontrado.', undefined, fila ? 'SIN_CERTIFICADO' : 'PEDIDO_NO_ENCONTRADO');
    }
    const ruta = this.medios.rutaDelCertificado(fila.certificado.id);
    // La lectura queda registrada: quién, de qué cuenta, qué medio y desde qué pedido.
    await this.auditar(this.prisma, 'API-SPR-07', 'EXITO', `PEDIDO ${id}`, actor.identidadId, fila.identidadId, fila.certificado.id, ctx, RECURSO_DE_CERTIFICADO);
    return { data: { mediaId: fila.certificado.id, path: ruta.path, expiresAt: ruta.expiresAt } };
  }

  // ─── API-SPR-03 ──────────────────────────────────────────────────────────────────────────────
  /** Los que esperan, del más viejo al más nuevo: el primero que pidió es el primero que se atiende. */
  async consultar(actor: ActorAdministrativo, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<ListaDePedidosParaSerProfesionalResponse> {
    this.limitador.consumir('consultaProtegida', null, actor.identidadId);
    const pedido = validarCuerpo(ConsultarPedidosParaSerProfesionalRequestSchema, cuerpo);
    const limite = pedido.limit ?? 20;
    const desde = pedido.cursor !== undefined ? this.leerCursor(pedido.cursor) : 0;
    const filas = await this.prisma.pedidoParaSerProfesional.findMany({
      where: { resolucion: { is: null } },
      orderBy: [{ momentoDeOcurrencia: 'asc' }, { id: 'asc' }],
      skip: desde,
      take: limite + 1,
      select: SELECCION_ADMINISTRATIVA,
    });
    const hayMas = filas.length > limite;
    await this.auditar(this.prisma, 'API-SPR-03', 'EXITO', null, actor.identidadId, null, null, ctx, 'ListaDePedidosParaSerProfesional');
    return {
      data: filas.slice(0, limite).map(pedidoAdministrativo),
      page: { limit: limite, nextCursor: hayMas ? Buffer.from(String(desde + limite), 'utf8').toString('base64url') : null, hasMore: hayMas },
    };
  }

  // ─── API-SPR-04 ──────────────────────────────────────────────────────────────────────────────
  /**
   * Incorporar desde un pedido: lo revisado (Administración lo pudo corregir) y dónde se verificó, sobre la cuenta del
   * pedido, con `AdministracionService.incorporarCuenta` (la de API-ADM-14). El orden: la forma (400), la clave, lo que se
   * puede pedir (422), el pedido (404), la cuenta tomada y el pedido todavía abierto (409), y la cuenta (422).
   */
  async incorporar(actor: ActorAdministrativo, pedidoId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const pedido = validarCuerpo(IncorporarDesdePedidoRequestSchema, cuerpo);
    this.exigirClave(clave);
    const id = esUuid(pedidoId) ? pedidoId.toLowerCase() : null;
    const procedencia = procedenciaDe(ctx, CASO_DE_USO, 'API-SPR-04');
    let sujetoId: string | null = null;
    try {
      const evaluada = evaluarIncorporacionDesdePedido(pedido);
      if (!evaluada.ok) throw errores.validacionFallida([...evaluada.issues]);
      return await this.idempotencia.ejecutar({ operacion: 'API-SPR-04', ambito: actor.identidadId, clave: clave as string, huella: IdempotenciaService.huella({ id, pedido }) }, async (tx) => {
        const fila = id ? await tx.pedidoParaSerProfesional.findUnique({ where: { id }, select: { identidadId: true } }) : null;
        if (!id || !fila) throw new ErrorDeApi(404, 'RESOURCE_NOT_FOUND', 'Recurso no encontrado.', undefined, 'PEDIDO_NO_ENCONTRADO');
        sujetoId = fila.identidadId;
        // SPR-D6 (revisión del 2026-12-02): a diferencia de API-ADM-14 por el correo, acá no se exige una cuenta sintética
        // en `test`: la cuenta lo pidió ella misma y Administración verifica antes. Si no, el caso de Elián no se cerraba.
        await tomarLaIdentidad(tx, fila.identidadId);
        if ((await abiertoDe(tx, fila.identidadId)) !== id) throw pedidoQueCambio('PEDIDO_YA_NO_ABIERTO');
        const { pedidoResueltoId } = await this.administracion.incorporarCuenta(tx, actor, fila.identidadId, evaluada, procedencia);
        // La base ya exige que el pedido abierto quede resuelto con el perfil; esto lo confirma para este pedido.
        if (pedidoResueltoId !== id) throw errores.interno();
        return { estadoHttp: 201, cuerpo: (await this.administracion.fichaDentroDe(tx, fila.identidadId)) as unknown as Prisma.InputJsonValue };
      });
    } catch (e) {
      if (e instanceof ErrorDeApi) await this.auditar(this.prisma, 'API-SPR-04', 'RECHAZO', e.motivoDeAuditoria ?? e.code, actor.identidadId, sujetoId, id, ctx);
      throw e;
    }
  }

  // ─── API-SPR-05 ──────────────────────────────────────────────────────────────────────────────
  async noHabilitar(actor: ActorAdministrativo, pedidoId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const pedido = validarCuerpo(NoHabilitarPedidoRequestSchema, cuerpo);
    this.exigirClave(clave);
    const id = esUuid(pedidoId) ? pedidoId.toLowerCase() : null;
    const procedencia = procedenciaDe(ctx, CASO_DE_USO, 'API-SPR-05');
    let sujetoId: string | null = null;
    try {
      const motivo = motivoDeNoHabilitar(pedido.reason);
      if (!motivo) throw errores.validacionFallida([{ code: ISSUE_DEL_PEDIDO_PARA_SER_PROFESIONAL.MOTIVO, path: 'reason' }]);
      return await this.idempotencia.ejecutar({ operacion: 'API-SPR-05', ambito: actor.identidadId, clave: clave as string, huella: IdempotenciaService.huella({ id, pedido }) }, async (tx) => {
        const previo = id ? await tx.pedidoParaSerProfesional.findUnique({ where: { id }, select: { identidadId: true } }) : null;
        if (!id || !previo) throw new ErrorDeApi(404, 'RESOURCE_NOT_FOUND', 'Recurso no encontrado.', undefined, 'PEDIDO_NO_ENCONTRADO');
        sujetoId = previo.identidadId;
        await tomarLaIdentidad(tx, previo.identidadId);
        if ((await abiertoDe(tx, previo.identidadId)) !== id) throw pedidoQueCambio('PEDIDO_YA_NO_ABIERTO');
        const momento = await momentoDeLaBase(tx);
        await tx.resolucionDePedidoParaSerProfesional.create({
          data: { pedidoId: id, tipo: 'NO_HABILITADO', actorId: actor.identidadId, motivo, procedencia: procedencia as unknown as Prisma.InputJsonValue, momentoDeOcurrencia: momento },
        });
        await this.auditar(tx, 'API-SPR-05', 'EXITO', null, actor.identidadId, previo.identidadId, id, ctx);
        const fila = await tx.pedidoParaSerProfesional.findUniqueOrThrow({ where: { id }, select: SELECCION_ADMINISTRATIVA });
        return { estadoHttp: 200, cuerpo: { data: pedidoAdministrativo(fila) } as unknown as Prisma.InputJsonValue };
      });
    } catch (e) {
      if (e instanceof ErrorDeApi) await this.auditar(this.prisma, 'API-SPR-05', 'RECHAZO', e.motivoDeAuditoria ?? e.code, actor.identidadId, sujetoId, id, ctx);
      throw e;
    }
  }

  // ─── Piezas comunes ──────────────────────────────────────────────────────────────────────────

  private exigirClave(clave: string | undefined): void {
    if (!IdempotenciaService.claveValida(clave)) throw errores.solicitudInvalida([{ code: 'IDEMPOTENCY_KEY_REQUIRED', path: 'Idempotency-Key' }], { header: 'Idempotency-Key' });
  }

  private leerCursor(cursor: string): number {
    const texto = /^[A-Za-z0-9_-]{1,40}$/.test(cursor) ? Buffer.from(cursor, 'base64url').toString('utf8') : '';
    const n = /^\d{1,7}$/.test(texto) ? Number(texto) : -1;
    if (!Number.isInteger(n) || n < 0 || n > 1_000_000) throw errores.cursorInvalido();
    return n;
  }

  private auditar(
    cliente: Tx | PrismaService,
    operacion: string,
    resultado: 'EXITO' | 'RECHAZO',
    motivo: string | null,
    actorId: string,
    sujetoId: string | null,
    recursoId: string | null,
    ctx: ContextoDeSolicitud,
    recursoTipo = 'PedidoParaSerProfesional',
  ): Promise<void> {
    return this.auditoria.registrar({ operacion, resultado, motivo, actorId, sujetoId, recursoTipo, recursoId, superficie: ctx.superficie, requestId: ctx.requestId, momentoDeOcurrencia: ctx.momentoDeRecepcion }, cliente as Tx);
  }
}
