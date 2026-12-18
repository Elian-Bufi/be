import { Inject, Injectable } from '@nestjs/common';
import {
  ALCANCES,
  CrearGrupoDeInvitacionesRequestSchema,
  CuerpoVacioSchema,
  FINALIDAD_DE_ALCANCE,
  SecretoDeInvitacionRequestSchema,
  VIGENCIA_DE_LA_INVITACION_MS,
  areasALaVista,
  areasDelGrupo,
  esAlcance,
  estadoDeInvitacion,
  estadoDelGrupo,
  usadoPorQuienConsulta,
  formatearCodigo,
  planDeUso,
  resultadoDelUso,
  type Alcance,
  type AreasParaInvitarResponse,
  type DecisionAlUsar,
  type EstadoDeInvitacion,
  type GrupoDeInvitaciones,
  type GrupoDeInvitacionesCreadoResponse,
  type GrupoDeInvitacionesResponse,
  type GrupoUsadoResponse,
  type Procedencia,
  type ValidationIssue,
  type VistaPreviaDelGrupoResponse,
} from '@be/domain';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import type { Entorno } from '../config/entorno';
import { ENTORNO } from '../config/tokens';
import { procedenciaDe, type ContextoDeSolicitud } from '../http/contexto';
import { ErrorDeApi, errores } from '../http/errores';
import { validarCuerpo } from '../http/validacion';
import { AuditoriaService } from '../plataforma/auditoria.service';
import { IdempotenciaService, type ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { LimitadorService } from '../plataforma/limitador.service';
import { esViolacionDeUnicidad, sinDuplicar, sinViolarRegla } from '../prisma/concurrencia';
import { PrismaService } from '../prisma/prisma.service';
import { puedeActuarComoProfesional } from '../sesion/sesion-de-la-solicitud';
import type { ActorAutenticado } from '../sesion/sesion.guard';
import {
  auditarGrupo,
  busquedaDe,
  claveDeLosSecretosDeInvitacion,
  huellaDeSecretoDeInvitacion,
  itemEnLaLista,
  secretosDeInvitacion,
  type Busqueda,
  type InvitacionConResolucion,
} from './invitaciones.service';
import { nombreDeProfesional, resumenDeAlcance, token as tokenDeVersion } from './lectura';
import { exigirClave, SolicitudesService } from './solicitudes.service';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Las reglas de la base que rechazan una huella que ya es de la otra tabla: el mismo 409 que un código repetido. */
const HUELLA_DE_LA_OTRA_TABLA = /la huella ya es de/;

type GrupoCompleto = Prisma.GrupoDeInvitacionesGetPayload<{ include: { resolucion: true; invitaciones: { include: { resolucion: true } } } }>;

/** Lo que se usa: un grupo (sus áreas pendientes) o una invitación suelta, con su profesional y su estado. */
interface LoQueSeUsa {
  readonly tipo: 'GRUPO' | 'SUELTA';
  readonly id: string;
  readonly profesionalId: string;
  readonly venceEn: Date;
  readonly estado: EstadoDeInvitacion;
  /** Quién lo usó (el actor de la resolución USADO o USADA); `null` si no se usó. */
  readonly actorDelUso: string | null;
  /** Las invitaciones que cuentan: en un grupo pendiente, las pendientes; si no, todas. */
  readonly invitaciones: readonly InvitacionConResolucion[];
}

/**
 * DL-243 (ratificada por Dirección el 2026-12-18): invitar a varias áreas a la vez, con un solo código y un solo QR
 * (API-INV-06 a 10). Por dentro, una invitación de las de siempre por área (`invitacion_de_vinculo.grupo_id`) y, al
 * usarlo, una solicitud de REL-01 por área. Las garantías son las de WP-INVITACION (`InvitacionesService`):
 * - **Sin oráculo** (08 §24.5): un grupo que no existe, un secreto mal escrito, un profesional que ya no está disponible
 *   o que ya no atiende ninguna de las áreas, el mismo 404. Un área que el profesional perdió no se nombra.
 * - **Un solo uso**: una resolución por grupo y una por invitación (claves primarias). Usar y anular bloquean el grupo y
 *   sus invitaciones (el grupo antes, prisma/concurrencia.ts); el uso que pierde ve la resolución del otro (422).
 * - **El token y el código no se guardan**: se calculan desde el id del grupo con etiquetas propias (`grupo-token|`,
 *   `grupo-codigo|`), se guarda su huella con clave, y se vuelven a calcular solo para el reintento de API-INV-06.
 * - **7 días**: el grupo y sus invitaciones vencen juntos (la base exige el mismo vencimiento).
 * - **Usar no acepta nada** (REG-06-46, INV-06-55/56): las solicitudes nacen PENDIENTE; aceptar sigue siendo REL-03.
 */
@Injectable()
export class GruposDeInvitacionesService {
  private readonly clave: Buffer;
  private readonly huella: (secreto: string) => string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly idempotencia: IdempotenciaService,
    private readonly auditoria: AuditoriaService,
    private readonly limitador: LimitadorService,
    private readonly solicitudes: SolicitudesService,
    @Inject(ENTORNO) entorno: Entorno,
  ) {
    this.clave = claveDeLosSecretosDeInvitacion(entorno.jwtSecret);
    this.huella = (secreto) => huellaDeSecretoDeInvitacion(entorno.jwtSecret, secreto);
  }

  // ─── API-INV-06 · crear el grupo ──────────────────────────────────────────────────────────────
  async crear(actor: ActorAutenticado, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const operacion = 'API-INV-06';
    exigirClave(clave);
    const pedido = validarCuerpo(CrearGrupoDeInvitacionesRequestSchema, cuerpo);
    const huella = IdempotenciaService.huella(pedido);
    const procedencia = procedenciaDe(ctx, 'UC-P04', operacion);
    try {
      const guardado = await this.idempotencia.ejecutar({ operacion, ambito: actor.identidadId, clave: clave as string, huella }, async (tx) => {
        const alcances = areasDelPedido(pedido.scopes);
        // Su cuenta, en modo compartido como en API-INV-01; después, su habilitación en cada área (todas o ninguna).
        const cuentas = await this.solicitudes.bloquearCuentas(tx, actor.identidadId, actor.identidadId);
        if (cuentas.get(actor.identidadId) !== 'OPERATIVA') throw errores.estadoNoPermite();
        const sinHabilitacion: ValidationIssue[] = [];
        for (const [i, alcance] of pedido.scopes.map((s, i) => [i, s.code as Alcance] as const)) {
          if (!(await this.solicitudes.profesionalHabilitado(tx, actor.identidadId, alcance))) sinHabilitacion.push({ code: 'SCOPE_NOT_AVAILABLE', path: `scopes[${i}].code` });
        }
        if (sinHabilitacion.length > 0) throw errores.alcancesNoDisponibles(sinHabilitacion);

        const momento = ctx.momentoDeRecepcion;
        const venceEn = new Date(momento.getTime() + VIGENCIA_DE_LA_INVITACION_MS);
        const grupoId = randomUUID();
        const secretos = secretosDeInvitacion(this.clave, grupoId, 'grupo-');
        // Un código repetido (o que ya es de una invitación) choca con la base: 409, y el reintento genera otro grupo.
        await conflictoSiSeRepite(
          tx.grupoDeInvitaciones.create({
            data: {
              id: grupoId,
              profesionalId: actor.identidadId,
              hashDelToken: this.huella(secretos.token),
              hashDelCodigo: this.huella(secretos.codigo),
              procedencia: procedencia as unknown as Prisma.InputJsonValue,
              momentoDeOcurrencia: momento,
              venceEn,
            },
          }),
        );
        await auditarGrupo(this.auditoria, tx, operacion, actor.identidadId, null, grupoId, ctx);
        for (const alcance of alcances) {
          // Cada invitación conserva sus huellas, desde su propio id, como las sueltas; nunca se muestran.
          const id = randomUUID();
          const propios = secretosDeInvitacion(this.clave, id);
          await conflictoSiSeRepite(
            tx.invitacionDeVinculo.create({
              data: {
                id,
                grupoId,
                profesionalId: actor.identidadId,
                alcance,
                finalidad: FINALIDAD_DE_ALCANCE[alcance],
                hashDelToken: this.huella(propios.token),
                hashDelCodigo: this.huella(propios.codigo),
                procedencia: procedencia as unknown as Prisma.InputJsonValue,
                momentoDeOcurrencia: momento,
                venceEn,
              },
            }),
          );
          await this.auditarInvitacion(tx, operacion, actor.identidadId, null, id, ctx);
        }
        const grupo = await leerGrupo(tx, grupoId);
        // Lo que queda en el registro de idempotencia: sin el token ni el código (08 §24.3).
        const respuesta: GrupoDeInvitacionesResponse = { data: itemDeGrupo(grupo, momento) };
        return { estadoHttp: 201, cuerpo: respuesta as unknown as Prisma.InputJsonValue };
      });
      return await this.conSecretos(guardado);
    } catch (e) {
      await this.auditarRechazo(e, operacion, actor.identidadId, ctx);
      throw e;
    }
  }

  // ─── API-INV-07 · las áreas en las que puede invitar hoy ──────────────────────────────────────
  async areasParaInvitar(actor: ActorAutenticado): Promise<AreasParaInvitarResponse> {
    const cliente = this.prisma as unknown as Prisma.TransactionClient;
    const areas: AreasParaInvitarResponse['data']['areas'][number][] = [];
    // UF-11: sin el segundo factor de la sesión, ninguna (profesionalHabilitado lo mira).
    for (const alcance of ALCANCES) {
      if (await this.solicitudes.profesionalHabilitado(cliente, actor.identidadId, alcance)) areas.push({ scope: resumenDeAlcance(alcance), purpose: FINALIDAD_DE_ALCANCE[alcance] });
    }
    return { data: { areas } };
  }

  // ─── API-INV-08 · ver un grupo o una suelta ───────────────────────────────────────────────────
  async ver(actor: ActorAutenticado, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<VistaPreviaDelGrupoResponse> {
    const operacion = 'API-INV-08';
    const secreto = validarCuerpo(SecretoDeInvitacionRequestSchema, cuerpo);
    // Cada intento cuenta, exista o no: el mismo límite que API-INV-04 y 05 (el 429 tampoco es un oráculo).
    this.limitador.consumir('invitacion', null, actor.identidadId);
    try {
      const cliente = this.prisma as unknown as Prisma.TransactionClient;
      const busqueda = busquedaDe(secreto, this.huella);
      const encontrado = busqueda ? await this.buscar(cliente, busqueda) : null;
      if (!encontrado) throw errores.invitacionNoEncontrada('INVITACION_DESCONOCIDA');
      const usado = await this.loQueSeUsa(cliente, encontrado, ctx.momentoDeRecepcion);
      const plan = await this.plan(cliente, usado, actor.identidadId);
      const aLaVista = areasALaVista(plan);
      // Si el profesional no puede atender ninguna de las áreas, el mismo 404 que uno que no existe.
      if (aLaVista.length === 0) throw errores.invitacionNoEncontrada('NINGUN_AREA_DISPONIBLE');
      const pendientes = await this.conSolicitudPendiente(cliente, usado.profesionalId, actor.identidadId, ctx.momentoDeRecepcion);
      const profesional = await cliente.identidad.findUniqueOrThrow({ where: { id: usado.profesionalId }, select: { perfilProfesional: { select: { nombreVisible: true } } } });
      await this.auditarLoUsado(this.prisma, operacion, actor.identidadId, null, usado, ctx);
      return {
        data: {
          professional: { displayName: nombreDeProfesional(profesional.perfilProfesional) },
          areas: aLaVista.map((d) => ({
            scope: resumenDeAlcance(d.area),
            purpose: FINALIDAD_DE_ALCANCE[d.area],
            status: d.decision === 'SALTEAR' ? 'ALREADY_LINKED' : pendientes.has(d.area) ? 'PENDING_REQUEST' : 'TO_REQUEST',
          })),
          expiresAt: usado.venceEn.toISOString(),
          state: usado.estado,
          usedByYou: usadoPorQuienConsulta(usado, actor.identidadId),
        },
      };
    } catch (e) {
      await this.auditarRechazo(e, operacion, actor.identidadId, ctx);
      throw e;
    }
  }

  // ─── API-INV-09 · usar un grupo o una suelta ──────────────────────────────────────────────────
  async usar(actor: ActorAutenticado, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const operacion = 'API-INV-09';
    exigirClave(clave);
    const secreto = validarCuerpo(SecretoDeInvitacionRequestSchema, cuerpo);
    this.limitador.consumir('invitacion', null, actor.identidadId);
    const busqueda = busquedaDe(secreto, this.huella);
    // La huella del pedido lleva la huella con clave del secreto, no el secreto (08 §24.3).
    const huella = IdempotenciaService.huella({ busqueda });
    const procedencia = procedenciaDe(ctx, 'UC-P04', operacion);
    try {
      for (let intento = 1; ; intento++) {
        try {
          return await this.idempotencia.ejecutar({ operacion, ambito: actor.identidadId, clave: clave as string, huella }, (tx) =>
            this.usarEnTransaccion(tx, actor, busqueda, procedencia, ctx),
          );
        } catch (e) {
          // Una solicitud equivalente que nació al mismo tiempo por otro camino: se repite una vez, como API-INV-05.
          if (intento < 2 && esViolacionDeUnicidad(e)) continue;
          throw e;
        }
      }
    } catch (e) {
      await this.auditarRechazo(e, operacion, actor.identidadId, ctx);
      throw e;
    }
  }

  private async usarEnTransaccion(
    tx: Prisma.TransactionClient,
    actor: ActorAutenticado,
    busqueda: Busqueda | null,
    procedencia: Procedencia,
    ctx: ContextoDeSolicitud,
  ): Promise<ResultadoIdempotente> {
    const operacion = 'API-INV-09';
    const ahora = ctx.momentoDeRecepcion;
    const encontrado = busqueda ? await this.buscar(tx, busqueda) : null;
    if (!encontrado) throw errores.invitacionNoEncontrada('INVITACION_DESCONOCIDA');

    // Orden único de bloqueos (prisma/concurrencia.ts): las dos cuentas en modo compartido, el grupo y sus invitaciones
    // en el orden del alcance (o la suelta); las solicitudes, después. Las resoluciones se leen en otra sentencia.
    await this.solicitudes.bloquearCuentas(tx, encontrado.profesionalId, actor.identidadId);
    if (encontrado.tipo === 'GRUPO') {
      await tx.$queryRaw`SELECT 1 FROM "grupo_de_invitaciones" WHERE "id" = ${encontrado.id}::uuid FOR NO KEY UPDATE`;
      await tx.$queryRaw`SELECT 1 FROM "invitacion_de_vinculo" WHERE "grupo_id" = ${encontrado.id}::uuid ORDER BY "alcance" FOR NO KEY UPDATE`;
    } else {
      await tx.$queryRaw`SELECT 1 FROM "invitacion_de_vinculo" WHERE "id" = ${encontrado.id}::uuid FOR NO KEY UPDATE`;
    }
    const usado = await this.loQueSeUsa(tx, encontrado, ahora);

    // El profesional no usa el suyo; y tiene que estar vigente.
    if (usado.profesionalId === actor.identidadId) throw errores.contraparteNoElegible();
    if (usado.estado === 'USED') throw errores.invitacionUsada();
    if (usado.estado === 'REVOKED') throw errores.invitacionAnulada();
    if (usado.estado === 'EXPIRED') throw errores.invitacionVencida();

    // Se mira antes de pedir: así un área con vínculo o que el profesional perdió se saltea, en lugar del 409 o el 404
    // con que responde crearEnTransaccion.
    const plan = await this.plan(tx, usado, actor.identidadId);
    const resultado = resultadoDelUso(plan);
    if (resultado === 'TODAS_CON_VINCULO') throw errores.conflictoDeRecurso();
    if (resultado === 'NINGUNA_DISPONIBLE') throw errores.invitacionNoEncontrada(usado.tipo === 'GRUPO' ? 'NINGUN_AREA_DISPONIBLE' : 'PROFESIONAL_NO_DISPONIBLE');

    // El grupo queda usado antes que sus áreas: la base admite USADA y SALTEADA solo con el grupo usado por esta persona.
    if (usado.tipo === 'GRUPO') {
      await tx.resolucionDeGrupoDeInvitaciones.create({
        data: { grupoId: usado.id, tipo: 'USADO', actorId: actor.identidadId, procedencia: procedencia as unknown as Prisma.InputJsonValue, momentoDeOcurrencia: ahora },
      });
      await auditarGrupo(this.auditoria, tx, operacion, actor.identidadId, actor.identidadId, usado.id, ctx);
    }
    const porArea = new Map(usado.invitaciones.map((i) => [i.alcance, i]));
    const pedidas: GrupoUsadoResponse['data']['requests'][number][] = [];
    let nacioAlguna = false;
    for (const d of plan) {
      const invitacion = porArea.get(d.area);
      if (!invitacion) continue;
      if (d.decision === 'SALTEAR') {
        await tx.resolucionDeInvitacion.create({
          data: {
            invitacionId: invitacion.id,
            tipo: 'SALTEADA',
            motivoDelSalteo: d.motivo,
            actorId: actor.identidadId,
            procedencia: procedencia as unknown as Prisma.InputJsonValue,
            momentoDeOcurrencia: ahora,
          },
        });
        // El motivo real, solo en la auditoría (y en la lista del profesional).
        await this.auditarInvitacion(tx, operacion, actor.identidadId, actor.identidadId, invitacion.id, ctx, d.motivo);
        continue;
      }
      // Exactamente REL-01, iniciada por el profesional y dirigida a quien la usa, sin avisarle lo que hizo él mismo.
      const r = await this.solicitudes.crearEnTransaccion(tx, {
        profesionalId: usado.profesionalId,
        asesoradoId: actor.identidadId,
        alcance: d.area,
        iniciador: 'PROFESIONAL',
        solicitanteId: actor.identidadId,
        avisarALaContraparte: false,
        procedencia,
        momento: ahora,
      });
      const solicitudId = r.tipo === 'CREADA' ? r.solicitud.id : r.id;
      const version = r.tipo === 'CREADA' ? r.solicitud.version : (await tx.solicitudDeVinculo.findUniqueOrThrow({ where: { id: r.id }, select: { version: true } })).version;
      if (r.tipo === 'CREADA') nacioAlguna = true;
      await tx.resolucionDeInvitacion.create({
        data: {
          invitacionId: invitacion.id,
          tipo: 'USADA',
          actorId: actor.identidadId,
          solicitudDeVinculoId: solicitudId,
          procedencia: procedencia as unknown as Prisma.InputJsonValue,
          momentoDeOcurrencia: ahora,
        },
      });
      await this.auditarInvitacion(tx, operacion, actor.identidadId, actor.identidadId, invitacion.id, ctx);
      pedidas.push({ scope: resumenDeAlcance(d.area), relationshipRequestId: solicitudId, version: tokenDeVersion(version), deduplicated: r.tipo === 'DEDUPLICADA' });
    }
    const respuesta: GrupoUsadoResponse = {
      data: {
        requests: pedidas,
        // A la persona solo se le dice lo suyo: dónde ya trabajan juntos. Un área que el profesional perdió no se nombra.
        skipped: plan.filter((d): d is Extract<DecisionAlUsar, { decision: 'SALTEAR' }> => d.decision === 'SALTEAR' && d.motivo === 'VINCULO_VIGENTE').map((d) => ({ scope: resumenDeAlcance(d.area), reason: 'ALREADY_LINKED' as const })),
      },
    };
    return { estadoHttp: nacioAlguna ? 201 : 200, cuerpo: respuesta as unknown as Prisma.InputJsonValue };
  }

  // ─── API-INV-10 · anular el grupo entero ──────────────────────────────────────────────────────
  async anular(actor: ActorAutenticado, groupId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const operacion = 'API-INV-10';
    exigirClave(clave);
    validarCuerpo(CuerpoVacioSchema, cuerpo);
    const huella = IdempotenciaService.huella({ groupId });
    const procedencia = procedenciaDe(ctx, 'UC-P04', operacion);
    try {
      return await this.idempotencia.ejecutar({ operacion, ambito: actor.identidadId, clave: clave as string, huella }, async (tx) => {
        const ahora = ctx.momentoDeRecepcion;
        // Solo el propio: uno ajeno o inexistente da el mismo 404; sin el segundo factor de la sesión, también (UF-11).
        if (!UUID.test(groupId)) throw errores.recursoNoEncontrado();
        const id = groupId.toLowerCase();
        const [propio] = await tx.$queryRaw<{ id: string }[]>`
          SELECT "id"::text AS "id" FROM "grupo_de_invitaciones"
           WHERE "id" = ${id}::uuid AND "profesional_id" = ${actor.identidadId}::uuid FOR NO KEY UPDATE`;
        if (!propio || !puedeActuarComoProfesional(actor.identidadId)) throw errores.recursoNoEncontrado();
        await tx.$queryRaw`SELECT 1 FROM "invitacion_de_vinculo" WHERE "grupo_id" = ${id}::uuid ORDER BY "alcance" FOR NO KEY UPDATE`;
        const grupo = await leerGrupo(tx, id);
        const estado = estadoDelGrupo({ resolucion: grupo.resolucion?.tipo ?? null, venceEn: grupo.venceEn }, ahora);
        if (estado === 'USED') throw errores.invitacionUsada();
        if (estado === 'REVOKED') throw errores.invitacionAnulada();
        if (estado === 'EXPIRED') throw errores.invitacionVencida();
        await tx.resolucionDeGrupoDeInvitaciones.create({
          data: { grupoId: id, tipo: 'ANULADO', actorId: actor.identidadId, procedencia: procedencia as unknown as Prisma.InputJsonValue, momentoDeOcurrencia: ahora },
        });
        await auditarGrupo(this.auditoria, tx, operacion, actor.identidadId, null, id, ctx);
        for (const i of grupo.invitaciones.filter((x) => x.resolucion === null)) {
          await tx.resolucionDeInvitacion.create({
            data: { invitacionId: i.id, tipo: 'REVOCADA', actorId: actor.identidadId, procedencia: procedencia as unknown as Prisma.InputJsonValue, momentoDeOcurrencia: ahora },
          });
          await this.auditarInvitacion(tx, operacion, actor.identidadId, null, i.id, ctx);
        }
        const respuesta: GrupoDeInvitacionesResponse = { data: itemDeGrupo(await leerGrupo(tx, id), ahora) };
        return { estadoHttp: 200, cuerpo: respuesta as unknown as Prisma.InputJsonValue };
      });
    } catch (e) {
      await this.auditarRechazo(e, operacion, actor.identidadId, ctx, groupId);
      throw e;
    }
  }

  // ─── Buscar, leer y planear ───────────────────────────────────────────────────────────────────

  /**
   * La huella en los grupos y, si no está, en las sueltas. La huella de una invitación de un grupo no sirve: su secreto
   * nunca se mostró (el mismo 404).
   */
  private async buscar(tx: Prisma.TransactionClient, busqueda: Busqueda): Promise<{ readonly tipo: 'GRUPO' | 'SUELTA'; readonly id: string; readonly profesionalId: string } | null> {
    const grupo = await tx.grupoDeInvitaciones.findUnique({ where: busqueda, select: { id: true, profesionalId: true } });
    if (grupo) return { tipo: 'GRUPO', ...grupo };
    const suelta = await tx.invitacionDeVinculo.findUnique({ where: busqueda, select: { id: true, profesionalId: true, grupoId: true } });
    return suelta && suelta.grupoId === null ? { tipo: 'SUELTA', id: suelta.id, profesionalId: suelta.profesionalId } : null;
  }

  /** Lo que se usa, con su estado: en un grupo pendiente, sus áreas pendientes; si no, todas (para mostrar su estado). */
  private async loQueSeUsa(tx: Prisma.TransactionClient, encontrado: { readonly tipo: 'GRUPO' | 'SUELTA'; readonly id: string }, ahora: Date): Promise<LoQueSeUsa> {
    if (encontrado.tipo === 'SUELTA') {
      const i = await tx.invitacionDeVinculo.findUniqueOrThrow({ where: { id: encontrado.id }, include: { resolucion: true } });
      return { tipo: 'SUELTA', id: i.id, profesionalId: i.profesionalId, venceEn: i.venceEn, estado: estadoDeInvitacion({ resolucion: i.resolucion?.tipo ?? null, venceEn: i.venceEn }, ahora),
        actorDelUso: i.resolucion?.tipo === 'USADA' ? i.resolucion.actorId : null,
        invitaciones: [i],
      };
    }
    const g = await leerGrupo(tx, encontrado.id);
    const estado = estadoDelGrupo({ resolucion: g.resolucion?.tipo ?? null, venceEn: g.venceEn }, ahora);
    const invitaciones = estado === 'PENDING' ? g.invitaciones.filter((i) => i.resolucion === null) : g.invitaciones;
    const actorDelUso = g.resolucion?.tipo === 'USADO' ? g.resolucion.actorId : null;
    return { tipo: 'GRUPO', id: g.id, profesionalId: g.profesionalId, venceEn: g.venceEn, estado, actorDelUso, invitaciones };
  }

  /**
   * Qué pasa con cada área (`planDeUso`): las que el profesional puede atender hoy (con la cuenta operativa) y en las que
   * la persona ya tiene un vínculo vigente con él, en cualquier área. Una suelta no lleva la regla de acompañar.
   */
  private async plan(tx: Prisma.TransactionClient, usado: LoQueSeUsa, personaId: string): Promise<readonly DecisionAlUsar[]> {
    const areas = usado.invitaciones.map((i) => i.alcance);
    const disponibles = new Set<Alcance>();
    for (const a of areas) if (await this.solicitudes.profesionalDisponible(tx, usado.profesionalId, a)) disponibles.add(a);
    const vigentes = await tx.alcanceDeVinculo.findMany({
      where: { estado: { not: 'FINALIZADO' }, vinculo: { profesionalId: usado.profesionalId, asesoradoId: personaId } },
      select: { alcance: true },
    });
    return planDeUso({ areas, disponibles, conVinculo: new Set(vigentes.map((v) => v.alcance)), acompaniar: usado.tipo === 'GRUPO' });
  }

  /** Las áreas con una solicitud equivalente pendiente y sin vencer entre los dos: se reusan al usar (REG-06-44). */
  private async conSolicitudPendiente(tx: Prisma.TransactionClient, profesionalId: string, personaId: string, ahora: Date): Promise<ReadonlySet<Alcance>> {
    const filas = await tx.solicitudDeVinculo.findMany({ where: { profesionalId, asesoradoId: personaId, estado: 'PENDIENTE', venceEn: { gt: ahora } }, select: { alcance: true, finalidad: true } });
    return new Set(filas.filter((f) => f.finalidad === FINALIDAD_DE_ALCANCE[f.alcance]).map((f) => f.alcance));
  }

  // ─── Los secretos ─────────────────────────────────────────────────────────────────────────────

  /**
   * La respuesta de API-INV-06 con el token y el código del grupo, recalculados y comparados con las huellas guardadas.
   * Vale para la primera respuesta y para el reintento con la misma clave, que sirve lo guardado (sin ellos).
   */
  private async conSecretos(guardado: ResultadoIdempotente): Promise<ResultadoIdempotente> {
    const cuerpo = guardado.cuerpo as unknown as GrupoDeInvitacionesResponse;
    const id = cuerpo.data.groupId;
    const fila = await this.prisma.grupoDeInvitaciones.findUniqueOrThrow({ where: { id }, select: { hashDelToken: true, hashDelCodigo: true } });
    const { token, codigo } = secretosDeInvitacion(this.clave, id, 'grupo-');
    if (this.huella(token) !== fila.hashDelToken || this.huella(codigo) !== fila.hashDelCodigo) throw errores.invitacionNoRecuperable();
    const respuesta: GrupoDeInvitacionesCreadoResponse = { data: { ...cuerpo.data, token, code: formatearCodigo(codigo) } };
    return { estadoHttp: guardado.estadoHttp, cuerpo: respuesta as unknown as Prisma.InputJsonValue };
  }

  // ─── Auditoría ────────────────────────────────────────────────────────────────────────────────

  private async auditarInvitacion(
    cliente: Prisma.TransactionClient | PrismaService,
    operacion: string,
    actorId: string,
    sujetoId: string | null,
    invitacionId: string,
    ctx: ContextoDeSolicitud,
    motivo: string | null = null,
  ): Promise<void> {
    await this.auditoria.registrar(
      {
        operacion,
        resultado: 'EXITO',
        motivo,
        actorId,
        sujetoId,
        recursoTipo: 'InvitacionDeVinculo',
        recursoId: invitacionId,
        superficie: ctx.superficie,
        requestId: ctx.requestId,
        momentoDeOcurrencia: ctx.momentoDeRecepcion,
      },
      cliente as Prisma.TransactionClient,
    );
  }

  /** API-INV-08 audita lo que se vio: el grupo, o la invitación suelta. */
  private async auditarLoUsado(cliente: PrismaService, operacion: string, actorId: string, sujetoId: string | null, usado: LoQueSeUsa, ctx: ContextoDeSolicitud): Promise<void> {
    if (usado.tipo === 'GRUPO') await auditarGrupo(this.auditoria, cliente, operacion, actorId, sujetoId, usado.id, ctx);
    else await this.auditarInvitacion(cliente, operacion, actorId, sujetoId, usado.id, ctx);
  }

  /** Rechazo auditado fuera de la transacción revertida, con su motivo real (el 404 idéntico). Nunca el token ni el código. */
  private async auditarRechazo(e: unknown, operacion: string, actorId: string, ctx: ContextoDeSolicitud, grupoId?: string): Promise<void> {
    if (!(e instanceof ErrorDeApi)) return;
    const conId = grupoId !== undefined && UUID.test(grupoId);
    await this.auditoria.registrar({
      operacion,
      resultado: 'RECHAZO',
      motivo: e.motivoDeAuditoria ?? e.code,
      actorId,
      recursoTipo: conId ? 'GrupoDeInvitaciones' : null,
      recursoId: conId ? grupoId.toLowerCase() : null,
      superficie: ctx.superficie,
      requestId: ctx.requestId,
      momentoDeOcurrencia: ctx.momentoDeRecepcion,
    });
  }
}

/**
 * Las áreas del pedido de API-INV-06, en el orden del catálogo, con las reglas de API-INV-01 por área y las del grupo:
 * fuera del catálogo → 422 SCOPE_NOT_AVAILABLE (con la ruta de cada una); finalidad vacía → 422 PURPOSE_REQUIRED; ajena,
 * repetida o Antropometría sola → 422 VALIDATION_FAILED, con todos los issues a la vez.
 */
function areasDelPedido(scopes: readonly { readonly code: string; readonly purpose: string }[]): readonly Alcance[] {
  const fueraDelCatalogo = scopes.flatMap((s, i) => (esAlcance(s.code) ? [] : [{ code: 'SCOPE_NOT_AVAILABLE', path: `scopes[${i}].code` }]));
  if (fueraDelCatalogo.length > 0) throw errores.alcancesNoDisponibles(fueraDelCatalogo);
  if (scopes.some((s) => s.purpose.trim() === '')) throw errores.finalidadRequerida();
  const alcances = scopes.map((s) => s.code as Alcance);
  const ajenas: ValidationIssue[] = scopes.flatMap((s, i) => (s.purpose === FINALIDAD_DE_ALCANCE[s.code as Alcance] ? [] : [{ code: 'PURPOSE_NOT_AVAILABLE', path: `scopes[${i}].purpose` }]));
  const grupo = areasDelGrupo(alcances);
  const problemas = [...ajenas, ...(grupo.ok ? [] : grupo.problemas)];
  if (problemas.length > 0 || !grupo.ok) throw errores.validacionFallida(problemas.map((p) => ({ code: p.code, path: p.path })));
  return grupo.areas;
}

/** Una escritura que choca con una huella ya usada (en su tabla o en la otra): 409, y el reintento genera otro código. */
function conflictoSiSeRepite<T>(escritura: PromiseLike<T>): Promise<T> {
  return sinViolarRegla(sinDuplicar(escritura, () => errores.conflictoConcurrente()), HUELLA_DE_LA_OTRA_TABLA, () => errores.conflictoConcurrente());
}

function leerGrupo(tx: Prisma.TransactionClient, id: string): Promise<GrupoCompleto> {
  return tx.grupoDeInvitaciones.findUniqueOrThrow({ where: { id }, include: { resolucion: true, invitaciones: { include: { resolucion: true } } } });
}

/** Un grupo visto por su profesional: su estado derivado y una invitación por área, en el orden del catálogo. */
function itemDeGrupo(g: GrupoCompleto, ahora: Date): GrupoDeInvitaciones {
  return {
    groupId: g.id,
    state: estadoDelGrupo({ resolucion: g.resolucion?.tipo ?? null, venceEn: g.venceEn }, ahora),
    createdAt: g.momentoDeOcurrencia.toISOString(),
    expiresAt: g.venceEn.toISOString(),
    invitations: [...g.invitaciones].sort((a, b) => ALCANCES.indexOf(a.alcance) - ALCANCES.indexOf(b.alcance)).map((i) => itemEnLaLista(i, ahora)),
  };
}
