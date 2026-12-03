import { Inject, Injectable } from '@nestjs/common';
import {
  CuerpoVacioSchema,
  leerIdentidadesDeLaLectura,
  type FotoDePerfil,
  type FotoDePerfilResponse,
  type FotosDePerfilResponse,
  type QuitarFotoDePerfilResponse,
} from '@be/domain';
import type { Prisma } from '@prisma/client';
import type { ContextoDeSolicitud } from '../http/contexto';
import { errores } from '../http/errores';
import { sinParametrosDeQuery } from '../http/validacion';
import { AuditoriaService } from '../plataforma/auditoria.service';
import { esUuid } from '../plataforma/ejecutor';
import type { ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { conReintento } from '../prisma/concurrencia';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorAutenticado } from '../sesion/sesion.guard';
import { ALMACEN_DE_MEDIOS, type AlmacenDeMedios } from './almacen-de-medios';
import { EjecutorDeMedios } from './ejecutor';
import { bloquearFotoDePerfil, fotosParaAdministracion, fotosVisiblesPara, suprimirFotoDePerfil, type FilaDeFotoDePerfil } from './fotos-de-perfil';
import { RutasFirmadas } from './rutas-firmadas';

type Tx = Prisma.TransactionClient;

/** Cómo se audita cada foto servida: el recurso es el medio; el sujeto, su dueño. */
const RECURSO = 'FotoDePerfil';

/**
 * DL-219 (pedido de Dirección del 2026-12-03) · la foto de perfil, la familia FPF. Subirla o cambiarla es API-MED-01 con
 * `PROFILE_PHOTO` y API-MED-02 (que reemplaza la anterior); acá, leerla y quitarla.
 * - **Leer** (FPF-01, la de varias; FPF-02, la de una; FPF-04, la de Administración): quién ve qué lo decide la base en una
 *   sola consulta (`fotos-de-perfil.ts`). Cada foto servida queda en la auditoría, con su dueño como sujeto, en la misma
 *   transacción en que se firman sus rutas. Las rutas son las de API-MED-04: 15 minutos y sin caché, como toda imagen
 *   privada.
 * - **Quitar** (FPF-03): se suprime como la foto de una comida (08:451): se borran los bytes y queda el registro.
 */
@Injectable()
export class FotosDePerfilService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ejecutor: EjecutorDeMedios,
    private readonly auditoria: AuditoriaService,
    private readonly rutas: RutasFirmadas,
    @Inject(ALMACEN_DE_MEDIOS) private readonly almacen: AlmacenDeMedios,
  ) {}

  // ─── API-FPF-01 ────────────────────────────────────────────────────────────────────────────
  varias(actor: ActorAutenticado, query: Record<string, unknown>, ctx: ContextoDeSolicitud): Promise<FotosDePerfilResponse> {
    const ids = leerLaConsulta(query);
    return this.ejecutor.leer({
      operacion: 'API-FPF-01',
      casoDeUso: 'UC-P25',
      actor,
      ctx,
      recursoIntentado: null,
      lectura: async (tx) => ({ data: await this.servir(tx, 'API-FPF-01', actor.identidadId, await fotosVisiblesPara(tx, actor.identidadId, ids), ctx) }),
    });
  }

  // ─── API-FPF-02 ────────────────────────────────────────────────────────────────────────────
  una(actor: ActorAutenticado, identidadId: string, query: Record<string, unknown>, ctx: ContextoDeSolicitud): Promise<FotoDePerfilResponse> {
    sinParametrosDeQuery(query);
    return this.ejecutor.leer({
      operacion: 'API-FPF-02',
      casoDeUso: 'UC-P25',
      actor,
      ctx,
      recursoIntentado: null,
      lectura: async (tx) => {
        const visibles = esUuid(identidadId) ? await fotosVisiblesPara(tx, actor.identidadId, [identidadId.toLowerCase()]) : [];
        const [foto] = await this.servir(tx, 'API-FPF-02', actor.identidadId, visibles, ctx);
        if (!foto) {
          // Sin foto, o no le corresponde verla: el mismo 404. La auditoría no dice cuál de los dos.
          await this.auditoria.registrar(
            {
              operacion: 'API-FPF-02',
              resultado: 'RECHAZO',
              motivo: 'FOTO_NO_DISPONIBLE',
              actorId: actor.identidadId,
              sujetoId: null,
              superficie: ctx.superficie,
              requestId: ctx.requestId,
              momentoDeOcurrencia: ctx.momentoDeRecepcion,
            },
            tx,
          );
          throw errores.recursoNoEncontrado();
        }
        return { data: foto };
      },
    });
  }

  // ─── API-FPF-03 ────────────────────────────────────────────────────────────────────────────
  quitar(actor: ActorAutenticado, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-FPF-03',
      casoDeUso: 'UC-P25',
      actor,
      ctx,
      recursoIntentado: null,
      clave,
      esquema: CuerpoVacioSchema,
      cuerpo,
      huellaExtra: {},
      efecto: async (tx) => {
        await bloquearFotoDePerfil(tx, actor.identidadId);
        const suprimida = await suprimirFotoDePerfil(tx, this.almacen, actor.identidadId, {
          motivo: 'PEDIDO_DEL_TITULAR',
          fundamento: '08:451 · DL-219 · la foto de perfil, quitada por su titular',
          ejecutor: 'API-FPF-03',
        });
        const respuesta: QuitarFotoDePerfilResponse = { data: { removedMediaId: suprimida } };
        return { estadoHttp: 200, cuerpo: respuesta, sujetoId: actor.identidadId, recurso: { tipo: RECURSO, id: suprimida ?? actor.identidadId } };
      },
    });
  }

  // ─── API-FPF-04 ────────────────────────────────────────────────────────────────────────────
  /** Administración: quien llama ya exigió la sesión administrativa con el segundo factor y consumió su límite. */
  async deAdministracion(administradorId: string, query: Record<string, unknown>, ctx: ContextoDeSolicitud): Promise<FotosDePerfilResponse> {
    const ids = leerLaConsulta(query);
    return conReintento(() =>
      this.prisma.$transaction(async (tx) => ({ data: await this.servir(tx, 'API-FPF-04', administradorId, await fotosParaAdministracion(tx, ids), ctx) })),
    );
  }

  /** Las rutas firmadas de cada foto, con su acceso auditado en la misma transacción. */
  private async servir(tx: Tx, operacion: string, lectorId: string, filas: readonly FilaDeFotoDePerfil[], ctx: ContextoDeSolicitud): Promise<FotoDePerfil[]> {
    if (filas.length === 0) return [];
    await this.auditoria.registrarVarias(
      filas.map((f) => ({
        operacion,
        resultado: 'EXITO' as const,
        actorId: lectorId,
        sujetoId: f.identityId,
        recursoTipo: RECURSO,
        recursoId: f.mediaId,
        superficie: ctx.superficie,
        requestId: ctx.requestId,
        momentoDeOcurrencia: ctx.momentoDeRecepcion,
      })),
      tx,
    );
    const vence = this.rutas.vencimiento('LECTURA');
    return filas.map((f) => ({
      identityId: f.identityId,
      mediaId: f.mediaId,
      thumbnail: `/media/content/${this.rutas.firmar(f.mediaId, 'LECTURA', vence, { variante: 'thumbnail' })}`,
      medium: `/media/content/${this.rutas.firmar(f.mediaId, 'LECTURA', vence, { variante: 'large' })}`,
      expiresAt: vence.toISOString(),
      updatedAt: f.subida.toISOString(),
    }));
  }
}

/** `identityIds`, el único parámetro de una lectura de varias: de 1 a 100 identificadores. Otro parámetro, 400. */
function leerLaConsulta(query: Record<string, unknown>): string[] {
  const { identityIds, ...resto } = query ?? {};
  sinParametrosDeQuery(resto);
  const ids = leerIdentidadesDeLaLectura(identityIds);
  if (!ids) throw errores.solicitudInvalida([{ code: 'INVALID_IDENTITY_IDS', path: 'identityIds' }]);
  return ids;
}
