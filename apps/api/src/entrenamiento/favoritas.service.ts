import { Injectable } from '@nestjs/common';
import { ClaveDePlantillaDeBeSchema, type FavoritasDeEntrenamientoResponse } from '@be/domain';
import type { Prisma } from '@prisma/client';
import type { ContextoDeSolicitud } from '../http/contexto';
import { CASO_DE_USO_DE_FAVORITAS, FavoritasPropias, type DefinicionDeFavoritas } from '../plataforma/favoritas-propias';
import type { ActorAutenticado } from '../sesion/sesion.guard';
import { EjecutorDeEntrenamiento, esUuid } from './ejecutor';
import { registrarEventoDeEntrenamiento } from './eventos';
import { decisionesSobreLasPlantillasDeBe, estadoVigente } from './plantillas-de-be';
import { exigirProfesionalDeEntrenamiento } from './profesional-de-entrenamiento';

type Tx = Prisma.TransactionClient;

/** DL-251 · Las favoritas de Entrenamiento (API-FAV-04 a 06): las plantillas propias y, por su clave, las Plantillas de BE. */
@Injectable()
export class FavoritasDeEntrenamientoService {
  readonly plantillas: FavoritasPropias;
  readonly plantillasDeBe: FavoritasPropias;

  constructor(private readonly ejecutor: EjecutorDeEntrenamiento) {
    const comun = { ejecutor: () => ejecutor, exigirProfesional: exigirProfesionalDeEntrenamiento, enPlural: 'plantillas favoritas' } as const;
    this.plantillas = new FavoritasPropias({
      ...comun,
      operacion: 'API-FAV-05',
      recurso: 'PlantillaDeEntrenamientoFavorita',
      recursoMarcado: 'PlantillaDePlanDeEntrenamiento',
      columna: 'plantillaId',
      nombreEnLaApi: 'id',
      referencia: (cruda) => (esUuid(cruda) ? cruda.toLowerCase() : null),
      delegado: (tx) => tx.plantillaDeEntrenamientoFavorita as never,
      puedeLeer: async (tx, profesionalId, id) => (await tx.plantillaDePlanDeEntrenamiento.count({ where: { id, profesionalId } })) === 1,
      evento: evento('PlantillaDeEntrenamientoFavoritaMarcada', 'PlantillaDeEntrenamientoFavoritaQuitada'),
    });
    this.plantillasDeBe = new FavoritasPropias({
      ...comun,
      operacion: 'API-FAV-06',
      recurso: 'PlantillaDeBeFavorita',
      recursoMarcado: 'PlantillaDeBe',
      columna: 'clave',
      nombreEnLaApi: 'key',
      referencia: (cruda) => (ClaveDePlantillaDeBeSchema.safeParse(cruda).success ? cruda : null),
      delegado: (tx) => tx.plantillaDeBeFavorita as never,
      // La misma regla que la lista del profesional (API-TPB-01): las que se ofrecen hoy.
      puedeLeer: async (tx, _profesionalId, clave) =>
        (await tx.plantillaDeBeGuardada.count({ where: { clave } })) === 1 && estadoVigente(await decisionesSobreLasPlantillasDeBe(tx), clave) === 'PUBLISHED',
      evento: evento('PlantillaDeBeFavoritaMarcada', 'PlantillaDeBeFavoritaQuitada'),
    });
  }

  /** API-FAV-04. En serie: las consultas van por la conexión de la transacción. */
  listar(actor: ActorAutenticado, ctx: ContextoDeSolicitud): Promise<FavoritasDeEntrenamientoResponse> {
    return this.ejecutor.leer({
      operacion: 'API-FAV-04',
      casoDeUso: CASO_DE_USO_DE_FAVORITAS,
      actor,
      ctx,
      recursoIntentado: null,
      lectura: async (tx: Tx) => {
        await exigirProfesionalDeEntrenamiento(tx, actor.identidadId);
        const templateIds = await this.plantillas.marcadas(tx, actor.identidadId);
        const baseTemplateKeys = await this.plantillasDeBe.marcadas(tx, actor.identidadId);
        return { data: { templateIds, baseTemplateKeys } };
      },
    });
  }
}

function evento(
  marcada: 'PlantillaDeEntrenamientoFavoritaMarcada' | 'PlantillaDeBeFavoritaMarcada',
  quitada: 'PlantillaDeEntrenamientoFavoritaQuitada' | 'PlantillaDeBeFavoritaQuitada',
): DefinicionDeFavoritas['evento'] {
  return (tx, tipo, actorId, recurso, estadoPrevio, procedencia, momento) =>
    registrarEventoDeEntrenamiento(tx, {
      tipo: tipo === 'MARCADA' ? marcada : quitada,
      profesionalId: actorId,
      asesoradoId: null,
      recurso,
      estadoPrevio,
      estadoPosterior: tipo === 'MARCADA' ? 'ACTIVO' : 'QUITADO',
      actorId,
      procedencia,
      momento,
    });
}
