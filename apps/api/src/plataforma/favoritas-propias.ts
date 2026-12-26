import { CodigoDeError, MarcarHabitualRequestSchema, MAXIMO_DE_FAVORITAS } from '@be/domain';
import type { Procedencia } from '@be/domain';
import type { Prisma } from '@prisma/client';
import type { ContextoDeSolicitud } from '../http/contexto';
import { ErrorDeApi } from '../http/errores';
import { momentoDeLaBase } from '../prisma/concurrencia';
import type { ActorAutenticado } from '../sesion/sesion.guard';
import type { EjecutorDeDominio } from './ejecutor';
import type { ResultadoIdempotente } from './idempotencia.service';

type Tx = Prisma.TransactionClient;

/** Una fila de cualquiera de las cuatro tablas de favoritas: la misma forma, con lo que se marcó en su columna. */
interface FilaDeFavorita {
  readonly id: string;
  readonly estado: 'ACTIVO' | 'QUITADO';
  readonly [columna: string]: unknown;
}

/** Lo que se usa del delegado de Prisma de cada tabla (`tx.recetaFavorita`, `tx.plantillaDeBeFavorita`…). */
interface Delegado {
  findMany(args: unknown): Promise<FilaDeFavorita[]>;
  findFirst(args: unknown): Promise<FilaDeFavorita | null>;
  count(args: unknown): Promise<number>;
  createMany(args: unknown): Promise<{ count: number }>;
  updateMany(args: unknown): Promise<{ count: number }>;
}

/**
 * DL-251 · Las favoritas del profesional (API-FAV-01 a 06): la estrella de una receta o de una plantilla, propia o de BE. Las
 * cuatro clases tienen las mismas reglas, y esta pieza las escribe una sola vez:
 * - solo el profesional del área, verificado y habilitado (si no, 403), y solo ve las suyas;
 * - marcar y quitar es una sola operación, idempotente: repetirla responde lo mismo y no deja otro hecho;
 * - se marca lo que el profesional puede leer (`puedeLeer`); lo ajeno y lo inexistente son el mismo 404. Lo ya marcado se
 *   puede volver a marcar aunque después se haya retirado, y quitar se puede siempre;
 * - hasta `MAXIMO_DE_FAVORITAS` de cada clase, exacto aunque dos pestañas marquen a la vez: se marca de a una por
 *   profesional y clase (un cerrojo de transacción, que se toma al final, después de las filas del área);
 * - todo queda auditado, y cada cambio deja su evento.
 */
export interface DefinicionDeFavoritas {
  readonly operacion: string;
  /** El nombre de la fila en la auditoría y en los eventos, y el de lo que se marca, para auditar el intento. */
  readonly recurso: string;
  readonly recursoMarcado: string;
  /** La columna de lo marcado (`recetaId`, `plantillaId` o `clave`) y cómo se llama en la respuesta. */
  readonly columna: string;
  readonly nombreEnLaApi: 'id' | 'key';
  /** La referencia como se guarda, o `null` si no tiene la forma de una (entonces no existe). */
  readonly referencia: (cruda: string) => string | null;
  readonly delegado: (tx: Tx) => Delegado;
  readonly ejecutor: () => EjecutorDeDominio;
  readonly exigirProfesional: (tx: Tx, identidadId: string) => Promise<void>;
  readonly puedeLeer: (tx: Tx, profesionalId: string, referencia: string) => Promise<boolean>;
  readonly evento: (tx: Tx, tipo: 'MARCADA' | 'QUITADA', actorId: string, recurso: { tipo: string; id: string }, estadoPrevio: string | null, procedencia: Procedencia, momento: Date) => Promise<void>;
  /** Para el mensaje del tope: «recetas favoritas», «plantillas favoritas». */
  readonly enPlural: string;
}

export const CASO_DE_USO_DE_FAVORITAS = 'UC-P10';

export class FavoritasPropias {
  constructor(private readonly d: DefinicionDeFavoritas) {}

  /** Lo marcado hoy, con lo último marcado primero. Sin recortar: el tope lo cuida la escritura. */
  async marcadas(tx: Tx, profesionalId: string): Promise<string[]> {
    const filas = await this.d.delegado(tx).findMany({
      where: { profesionalId, estado: 'ACTIVO' },
      orderBy: [{ momentoDeActualizacion: 'desc' }, { id: 'desc' }],
      select: { [this.d.columna]: true },
    });
    return filas.map((f) => String(f[this.d.columna]));
  }

  marcar(actor: ActorAutenticado, cruda: string, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const { d } = this;
    const referencia = d.referencia(cruda);
    const intentado = { tipo: d.recursoMarcado, id: cruda };
    return d.ejecutor().escribir({
      operacion: d.operacion,
      casoDeUso: CASO_DE_USO_DE_FAVORITAS,
      actor,
      ctx,
      recursoIntentado: intentado,
      esquema: MarcarHabitualRequestSchema,
      cuerpo,
      efecto: async (tx, pedido, procedencia) => {
        const profesionalId = actor.identidadId;
        await d.exigirProfesional(tx, profesionalId);
        if (pedido.state === 'MARKED') await this.poner(tx, profesionalId, referencia, intentado, ctx, procedencia);
        else await this.quitar(tx, profesionalId, referencia, procedencia);
        return { estadoHttp: 200, cuerpo: { data: { [d.nombreEnLaApi]: referencia ?? cruda, state: pedido.state } }, sujetoId: null, recurso: intentado };
      },
    });
  }

  private async poner(tx: Tx, profesionalId: string, referencia: string | null, intentado: { tipo: string; id: string }, ctx: ContextoDeSolicitud, procedencia: Procedencia): Promise<void> {
    const { d } = this;
    const delegado = d.delegado(tx);
    // De a una por profesional y clase: así el tope se cuenta bien aunque dos pestañas marquen a la vez.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`favoritas|${d.recurso}|${profesionalId}`}, 0))`;
    const marca = referencia === null ? null : await delegado.findFirst({ where: { profesionalId, [d.columna]: referencia } });
    if (marca?.estado === 'ACTIVO') return;
    if (referencia === null || !(await d.puedeLeer(tx, profesionalId, referencia))) throw d.ejecutor().noRevelable({ operacion: d.operacion, actorId: profesionalId, recurso: intentado }, ctx);
    if ((await delegado.count({ where: { profesionalId, estado: 'ACTIVO' } })) >= MAXIMO_DE_FAVORITAS) {
      throw new ErrorDeApi(422, CodigoDeError.TOO_MANY_FAVORITES, `Llegaste al máximo de ${MAXIMO_DE_FAVORITAS} ${d.enPlural}. Quitá alguna para marcar otra.`);
    }
    const momento = await momentoDeLaBase(tx);
    if (marca) {
      await delegado.updateMany({ where: { id: marca.id }, data: { estado: 'ACTIVO', momentoDeActualizacion: momento } });
    } else {
      await delegado.createMany({ data: [{ profesionalId, [d.columna]: referencia, momentoDeRegistro: momento, momentoDeActualizacion: momento }] });
    }
    const fila = marca ?? (await delegado.findFirst({ where: { profesionalId, [d.columna]: referencia } }));
    await d.evento(tx, 'MARCADA', profesionalId, { tipo: d.recurso, id: String(fila?.id) }, marca ? 'QUITADO' : null, procedencia, momento);
  }

  /** Quitar lo que nunca se marcó, o lo que ya se quitó, no cambia nada y responde lo mismo. */
  private async quitar(tx: Tx, profesionalId: string, referencia: string | null, procedencia: Procedencia): Promise<void> {
    const { d } = this;
    const delegado = d.delegado(tx);
    const marca = referencia === null ? null : await delegado.findFirst({ where: { profesionalId, [d.columna]: referencia, estado: 'ACTIVO' } });
    if (!marca) return;
    const momento = await momentoDeLaBase(tx);
    const r = await delegado.updateMany({ where: { id: marca.id, estado: 'ACTIVO' }, data: { estado: 'QUITADO', momentoDeActualizacion: momento } });
    if (r.count === 1) await d.evento(tx, 'QUITADA', profesionalId, { tipo: d.recurso, id: marca.id }, 'ACTIVO', procedencia, momento);
  }
}
