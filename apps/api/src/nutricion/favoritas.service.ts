import { Injectable } from '@nestjs/common';
import type { FavoritasDeNutricionResponse } from '@be/domain';
import type { Prisma } from '@prisma/client';
import type { ContextoDeSolicitud } from '../http/contexto';
import { CASO_DE_USO_DE_FAVORITAS, FavoritasPropias, type DefinicionDeFavoritas } from '../plataforma/favoritas-propias';
import type { ActorAutenticado } from '../sesion/sesion.guard';
import { EjecutorNutricional, esUuid } from './ejecutor';
import { registrarEventoDeNutricion } from './eventos';
import { exigirProfesionalDeNutricion } from './profesional-de-nutricion';

type Tx = Prisma.TransactionClient;
const identificador = (cruda: string): string | null => (esUuid(cruda) ? cruda.toLowerCase() : null);

/** DL-251 · Las favoritas de Nutrición (API-FAV-01 a 03): las recetas, propias y del Recetario de BE, y las plantillas propias. */
@Injectable()
export class FavoritasDeNutricionService {
  readonly recetas: FavoritasPropias;
  readonly plantillas: FavoritasPropias;

  constructor(private readonly ejecutor: EjecutorNutricional) {
    const comun = { nombreEnLaApi: 'id', referencia: identificador, ejecutor: () => ejecutor, exigirProfesional: exigirProfesionalDeNutricion } as const;
    this.recetas = new FavoritasPropias({
      ...comun,
      operacion: 'API-FAV-02',
      recurso: 'RecetaFavorita',
      recursoMarcado: 'Receta',
      columna: 'recetaId',
      delegado: (tx) => tx.recetaFavorita as never,
      // La misma regla que leer una receta (API-REC-03): la propia, o la del Recetario de BE.
      puedeLeer: async (tx, profesionalId, id) => (await tx.receta.count({ where: { id, OR: [{ profesionalId }, { delRecetario: { isNot: null } }] } })) === 1,
      evento: evento('RecetaFavoritaMarcada', 'RecetaFavoritaQuitada'),
      enPlural: 'recetas favoritas',
    });
    this.plantillas = new FavoritasPropias({
      ...comun,
      operacion: 'API-FAV-03',
      recurso: 'PlantillaNutricionalFavorita',
      recursoMarcado: 'PlantillaDePlanNutricional',
      columna: 'plantillaId',
      delegado: (tx) => tx.plantillaNutricionalFavorita as never,
      puedeLeer: async (tx, profesionalId, id) => (await tx.plantillaDePlanNutricional.count({ where: { id, profesionalId } })) === 1,
      evento: evento('PlantillaNutricionalFavoritaMarcada', 'PlantillaNutricionalFavoritaQuitada'),
      enPlural: 'plantillas favoritas',
    });
  }

  /** API-FAV-01. En serie: las consultas van por la conexión de la transacción. */
  listar(actor: ActorAutenticado, ctx: ContextoDeSolicitud): Promise<FavoritasDeNutricionResponse> {
    return this.ejecutor.leer({
      operacion: 'API-FAV-01',
      casoDeUso: CASO_DE_USO_DE_FAVORITAS,
      actor,
      ctx,
      recursoIntentado: null,
      lectura: async (tx: Tx) => {
        await exigirProfesionalDeNutricion(tx, actor.identidadId);
        const recipeIds = await this.recetas.marcadas(tx, actor.identidadId);
        const mealTemplateIds = await this.plantillas.marcadas(tx, actor.identidadId);
        return { data: { recipeIds, mealTemplateIds } };
      },
    });
  }
}

function evento(marcada: 'RecetaFavoritaMarcada' | 'PlantillaNutricionalFavoritaMarcada', quitada: 'RecetaFavoritaQuitada' | 'PlantillaNutricionalFavoritaQuitada'): DefinicionDeFavoritas['evento'] {
  return (tx, tipo, actorId, recurso, estadoPrevio, procedencia, momento) =>
    registrarEventoDeNutricion(tx, {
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
