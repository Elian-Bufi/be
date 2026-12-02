import { Injectable } from '@nestjs/common';
import {
  AceptarVersionVigenteRequestSchema,
  CAPACIDAD_DATOS_DEL_PERFIL,
  EditarPerfilPropioRequestSchema,
  GuardarDatosDelPerfilPropioRequestSchema,
  nombreVisibleValido,
  problemaDelNombre,
  telefonoNormalizado,
  type LoQueFaltaParaSeguirResponse,
  type PasoPendiente,
  type PerfilPropio,
  type PerfilPropioResponse,
  type Procedencia,
  type SexoParaLosCalculos,
} from '@be/domain';
import type { Prisma } from '@prisma/client';
import { PdpService } from '../autorizacion/pdp.service';
import type { ContextoDeSolicitud } from '../http/contexto';
import { errores } from '../http/errores';
import { AuditoriaService } from '../plataforma/auditoria.service';
import { EjecutorDeDominio } from '../plataforma/ejecutor';
import { IdempotenciaService, type ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { momentoDeLaBase, sinDuplicar } from '../prisma/concurrencia';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorAutenticado } from '../sesion/sesion.guard';
import { token } from '../vinculo/lectura';
import { pasosDeTextosPendientes, registrarAceptacionVigente } from './textos-vigentes';

type Tx = Prisma.TransactionClient;

const RECURSO = 'PerfilPropio';
const CASO_DE_USO = 'UC-P25';

/**
 * El esqueleto común (validación, transacción y auditoría REQUIRED_SAME_TX) para el perfil propio. No es un dato de
 * salud ni tiene otro titular que el actor: no decide con el PDP. El Alcance fijo de la superclase no se usa: queda el
 * de Nutrición solo porque el constructor lo exige (mismo tratamiento que VAN, MED y FRM, que lo documentan igual).
 */
@Injectable()
export class EjecutorDePerfilPropio extends EjecutorDeDominio {
  constructor(prisma: PrismaService, idempotencia: IdempotenciaService, auditoria: AuditoriaService, pdp: PdpService) {
    super('NUTRICION', prisma, idempotencia, auditoria, pdp);
  }
}

/**
 * El perfil propio: API-ACC-06 (09v8:509-554) y su lectura, API-ACC-06-PROPIA. DEUDA_LEGAJO DL-009 (opción B) y
 * DL-040, decididas por Dirección el 2026-10-15: un solo campo, el nombre visible.
 * - **Historia por adición.** Cada cambio agrega una versión (`version_de_perfil_propio`, que la base deja solo
 *   agregar) y el perfil pasa a apuntar a ella. Desde DL-169 (UF-D3) el nombre se cambia pero no se quita: `null` o un
 *   texto vacío responden 422 INVALID_PROFILE_DATA con DISPLAY_NAME_REQUIRED, y la base rechaza una versión nueva sin
 *   nombre (las viejas, guardadas con `null`, quedan en la historia).
 * - **Concurrencia:** `expectedVersion` («v0» sin versiones). La actualización del perfil está condicionada a la
 *   versión leída: dos cambios simultáneos con la misma versión dejan uno, y el otro recibe 409 VERSION_CONFLICT.
 * - **Validación:** el nombre se normaliza (sin espacios de más) y tiene de 1 a 60 caracteres, sin caracteres de
 *   control: si no, 422 INVALID_PROFILE_DATA. Un campo que no es del perfil: 400 UNKNOWN_FIELD.
 * - **API-ACC-07** (DL-169, UF-D4) dice qué le falta a la cuenta para seguir: hoy, el nombre de una cuenta anterior.
 * - **API-ACC-10** (DL-208): el sexo para los cálculos y el teléfono celular, opcionales. Cada versión copia lo que no
 *   cambia (`agregarVersion`): cambiar el nombre no borra el teléfono, y al revés. La lectura los suma solo a un cliente que
 *   declara `profile-details-1`; el profesional con un vínculo activo los lee en la ficha (API-DSH-03).
 * - **Auditoría** en la misma transacción: si no se puede auditar, no hay cambio (09v7 T18). No guarda el nombre, ni el
 *   sexo, ni el teléfono.
 */
@Injectable()
export class PerfilPropioService {
  constructor(private readonly ejecutor: EjecutorDePerfilPropio) {}

  // ─── API-ACC-06-PROPIA ─────────────────────────────────────────────────────────────────────────
  /** DL-208: con la capacidad `profile-details-1`, suma el sexo y el teléfono; sin ella, la forma de la APK 0.32. */
  consultar(actor: ActorAutenticado, ctx: ContextoDeSolicitud): Promise<PerfilPropioResponse> {
    return this.ejecutor.leer({
      operacion: 'API-ACC-06-PROPIA',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: null,
      lectura: async (tx) => ({ data: paraElCliente(await leerPerfil(tx, actor.identidadId), ctx) }),
    });
  }

  // ─── API-ACC-07 · Lo que falta para seguir (DL-169, UF-D4) ─────────────────────────────────────
  /**
   * Los pasos que la cuenta tiene que completar antes de usar BE. Hoy, `DISPLAY_NAME` si el perfil no tiene nombre (una
   * cuenta anterior a DL-169): con la propuesta del nombre profesional, si la identidad tiene perfil profesional (UF-01,
   * punto 4). Es una lectura del propio actor: no decide con el PDP ni revela nada de otro.
   */
  loQueFaltaParaSeguir(actor: ActorAutenticado, ctx: ContextoDeSolicitud): Promise<LoQueFaltaParaSeguirResponse> {
    return this.ejecutor.leer({
      operacion: 'API-ACC-07',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: null,
      lectura: async (tx) => {
        const steps: PasoPendiente[] = [];
        if ((await leerPerfil(tx, actor.identidadId)).api.displayName === null) {
          const profesional = await tx.perfilProfesional.findUnique({ where: { identidadId: actor.identidadId }, select: { nombreVisible: true } });
          steps.push({ step: 'DISPLAY_NAME', suggestion: profesional ? nombreVisibleValido(profesional.nombreVisible) : null });
        }
        // UF-05: la versión vigente de los términos y de la privacidad, solo para un cliente que sabe mostrarla.
        steps.push(...(await pasosDeTextosPendientes(tx, actor.identidadId, ctx.capacidades)));
        return { data: { steps } };
      },
    });
  }

  // ─── API-ACC-08 · Aceptar la versión vigente (UF-05, DL-169) ─────────────────────────────────────
  /**
   * Registra la aceptación de la versión vigente de los términos o de la información de privacidad que mostró «Antes de
   * seguir». Sin Idempotency-Key: si ya estaba aceptada esa versión, 200 con ese acto; si no, 201 con el nuevo.
   */
  aceptarVersionVigente(actor: ActorAutenticado, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    return this.ejecutor.escribir({
      operacion: 'API-ACC-08',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: null,
      esquema: AceptarVersionVigenteRequestSchema,
      cuerpo,
      efecto: async (tx, pedido, procedencia) => {
        const momento = await momentoDeLaBase(tx);
        const r = await registrarAceptacionVigente(tx, { identidadId: actor.identidadId, texto: pedido.text, versionId: pedido.versionId, ctx, procedencia, momento });
        return { estadoHttp: r.creado ? 201 : 200, cuerpo: r.respuesta, sujetoId: actor.identidadId, recurso: { tipo: 'ActoRegistrable', id: r.respuesta.data.actId } };
      },
    });
  }

  // ─── API-ACC-06 ────────────────────────────────────────────────────────────────────────────────
  editar(actor: ActorAutenticado, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    return this.ejecutor.escribir({
      operacion: 'API-ACC-06',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: null,
      esquema: EditarPerfilPropioRequestSchema,
      cuerpo,
      efecto: async (tx, pedido, procedencia) => {
        // DL-169 (UF-D3): se cambia, no se quita. `null` o vacío: DISPLAY_NAME_REQUIRED; inválido: INVALID_DISPLAY_NAME.
        const problema = problemaDelNombre(pedido.changes.displayName);
        if (problema) throw errores.nombreDelPerfil(problema);
        const nombre = nombreVisibleValido(pedido.changes.displayName!)!;
        const actual = await leerPerfil(tx, actor.identidadId);
        if (pedido.expectedVersion !== actual.api.version) throw errores.conflictoDeVersion();
        // DL-208: la versión nueva copia el sexo y el teléfono; cambiar el nombre no los borra.
        const nuevo = await agregarVersion(tx, actual, { nombreVisible: nombre }, procedencia);
        return { estadoHttp: 200, cuerpo: { data: paraElCliente(nuevo, ctx) }, sujetoId: actor.identidadId, recurso: { tipo: RECURSO, id: actual.perfilId } };
      },
    });
  }

  // ─── API-ACC-10 · Los datos para tus profesionales (DL-208) ────────────────────────────────────
  /**
   * El sexo para los cálculos o el teléfono celular, uno o los dos, con la versión esperada (como el nombre). La versión
   * nueva copia lo que no cambia. Ninguno es obligatorio: el teléfono se quita con `null`; el sexo, en cambio, no vuelve a
   * «sin contestar» (para no decirlo está NO_INDICA). Una cuenta sin nombre (anterior a DL-169) lo completa antes: la base
   * no acepta una versión nueva sin él. La auditoría registra la operación, nunca los valores.
   */
  guardarDatos(actor: ActorAutenticado, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    return this.ejecutor.escribir({
      operacion: 'API-ACC-10',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: null,
      esquema: GuardarDatosDelPerfilPropioRequestSchema,
      cuerpo,
      efecto: async (tx, pedido, procedencia) => {
        const { sex, phone } = pedido.changes;
        if (sex === undefined && phone === undefined) throw errores.solicitudInvalida([{ code: 'NO_CHANGES', path: 'changes' }]);
        const telefono = phone === undefined || phone === null ? phone : telefonoNormalizado(phone);
        if (telefono === null && phone !== null) throw errores.telefonoDelPerfil();
        const actual = await leerPerfil(tx, actor.identidadId);
        if (pedido.expectedVersion !== actual.api.version) throw errores.conflictoDeVersion();
        if (actual.nombreVisible === null) throw errores.nombreDelPerfil('FALTA');
        const nuevo = await agregarVersion(tx, actual, { ...(sex !== undefined ? { sexo: sex } : {}), ...(telefono !== undefined ? { telefono } : {}) }, procedencia);
        // Quien llama a esta operación sabe leer los dos datos: van siempre.
        return { estadoHttp: 200, cuerpo: { data: conLosDatos(nuevo) }, sujetoId: actor.identidadId, recurso: { tipo: RECURSO, id: actual.perfilId } };
      },
    });
  }
}

/** Lo que guarda una versión del perfil propio, la que rige. */
interface PerfilLeido {
  readonly perfilId: string;
  readonly versionEfectivaId: string | null;
  readonly numero: number;
  readonly nombreVisible: string | null;
  readonly sexo: SexoParaLosCalculos | null;
  readonly telefono: string | null;
  readonly api: PerfilPropio;
}

/** El perfil propio del actor, con su versión efectiva. Toda identidad registrada tiene uno (INV-06-22). */
async function leerPerfil(tx: Tx, identidadId: string): Promise<PerfilLeido> {
  const perfil = await tx.perfilPropio.findUnique({
    where: { identidadId },
    select: { id: true, versionEfectivaId: true, versionEfectiva: { select: { numero: true, nombreVisible: true, sexo: true, telefono: true, momentoDeRegistro: true } } },
  });
  if (!perfil) throw errores.recursoNoEncontrado();
  const v = perfil.versionEfectiva;
  return {
    perfilId: perfil.id,
    versionEfectivaId: perfil.versionEfectivaId,
    numero: v?.numero ?? 0,
    nombreVisible: v?.nombreVisible ?? null,
    sexo: v?.sexo ?? null,
    telefono: v?.telefono ?? null,
    api: { displayName: v?.nombreVisible ?? null, version: token(v?.numero ?? 0), updatedAt: v ? v.momentoDeRegistro.toISOString() : null },
  };
}

/**
 * Agrega la versión siguiente del perfil con los cambios, **copiando lo que no cambia** (DL-208: el nombre, el sexo y el
 * teléfono), y el perfil pasa a apuntar a ella. Concurrencia: dos cambios simultáneos con la misma versión chocan en el
 * número (único por perfil), y la actualización del perfil está condicionada a la versión leída; el segundo, 409. El
 * momento es el de la base (`momentoDeLaBase`), no el del proceso.
 */
async function agregarVersion(
  tx: Tx,
  actual: PerfilLeido,
  cambios: { readonly nombreVisible?: string; readonly sexo?: SexoParaLosCalculos; readonly telefono?: string | null },
  procedencia: Procedencia,
): Promise<PerfilLeido> {
  const momento = await momentoDeLaBase(tx);
  const version = await sinDuplicar(
    tx.versionDePerfilPropio.create({
      data: {
        perfilPropioId: actual.perfilId,
        numero: actual.numero + 1,
        nombreVisible: cambios.nombreVisible ?? actual.nombreVisible,
        sexo: cambios.sexo ?? actual.sexo,
        telefono: cambios.telefono !== undefined ? cambios.telefono : actual.telefono,
        procedencia: procedencia as unknown as Prisma.InputJsonValue,
        momentoDeRegistro: momento,
      },
    }),
    errores.conflictoDeVersion,
  );
  // Condicionada a la versión leída: si otra escritura avanzó en el medio, no se pisa.
  const r = await tx.perfilPropio.updateMany({ where: { id: actual.perfilId, versionEfectivaId: actual.versionEfectivaId }, data: { versionEfectivaId: version.id } });
  if (r.count !== 1) throw errores.conflictoDeVersion();
  return {
    perfilId: actual.perfilId,
    versionEfectivaId: version.id,
    numero: version.numero,
    nombreVisible: version.nombreVisible,
    sexo: version.sexo,
    telefono: version.telefono,
    api: { displayName: version.nombreVisible, version: token(version.numero), updatedAt: version.momentoDeRegistro.toISOString() },
  };
}

/** El perfil con el sexo y el teléfono (DL-208). */
const conLosDatos = (p: PerfilLeido): PerfilPropio => ({ ...p.api, sex: p.sexo, phone: p.telefono });

/**
 * El perfil en la forma que sabe leer el cliente (DL-208): con `profile-details-1`, el sexo y el teléfono; sin ella (la APK
 * 0.32, que lo valida con un objeto estricto), la de siempre.
 */
const paraElCliente = (p: PerfilLeido, ctx: ContextoDeSolicitud): PerfilPropio => (ctx.capacidades.has(CAPACIDAD_DATOS_DEL_PERFIL) ? conLosDatos(p) : p.api);
