-- DL-251 (decidido por Dirección el 2026-12-24): las favoritas del profesional, la estrella de una receta o de una plantilla,
-- propia o de BE, que hasta acá recordaba el navegador. Cuatro tablas con la forma de «Mis habituales» (DL-109): una fila por
-- profesional y cosa marcada, con su mismo estado (EstadoDeHabitual); mutables, sin disparadores de solo-agregar: la historia
-- queda en los eventos. Todo es aditivo. SQL derivado del schema con prisma migrate diff.

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "TipoDeEventoDeNutricion" ADD VALUE 'RecetaFavoritaMarcada';
ALTER TYPE "TipoDeEventoDeNutricion" ADD VALUE 'RecetaFavoritaQuitada';
ALTER TYPE "TipoDeEventoDeNutricion" ADD VALUE 'PlantillaNutricionalFavoritaMarcada';
ALTER TYPE "TipoDeEventoDeNutricion" ADD VALUE 'PlantillaNutricionalFavoritaQuitada';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "TipoDeEventoDeEntrenamiento" ADD VALUE 'PlantillaDeEntrenamientoFavoritaMarcada';
ALTER TYPE "TipoDeEventoDeEntrenamiento" ADD VALUE 'PlantillaDeEntrenamientoFavoritaQuitada';
ALTER TYPE "TipoDeEventoDeEntrenamiento" ADD VALUE 'PlantillaDeBeFavoritaMarcada';
ALTER TYPE "TipoDeEventoDeEntrenamiento" ADD VALUE 'PlantillaDeBeFavoritaQuitada';

-- CreateTable
CREATE TABLE "receta_favorita" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "profesional_id" UUID NOT NULL,
    "receta_id" UUID NOT NULL,
    "estado" "EstadoDeHabitual" NOT NULL DEFAULT 'ACTIVO',
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "momento_de_actualizacion" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "receta_favorita_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plantilla_nutricional_favorita" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "profesional_id" UUID NOT NULL,
    "plantilla_id" UUID NOT NULL,
    "estado" "EstadoDeHabitual" NOT NULL DEFAULT 'ACTIVO',
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "momento_de_actualizacion" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plantilla_nutricional_favorita_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plantilla_de_entrenamiento_favorita" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "profesional_id" UUID NOT NULL,
    "plantilla_id" UUID NOT NULL,
    "estado" "EstadoDeHabitual" NOT NULL DEFAULT 'ACTIVO',
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "momento_de_actualizacion" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plantilla_de_entrenamiento_favorita_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plantilla_de_be_favorita" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "profesional_id" UUID NOT NULL,
    "clave" TEXT NOT NULL,
    "estado" "EstadoDeHabitual" NOT NULL DEFAULT 'ACTIVO',
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "momento_de_actualizacion" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plantilla_de_be_favorita_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "receta_favorita_profesional_id_estado_momento_de_actualizac_idx" ON "receta_favorita"("profesional_id", "estado", "momento_de_actualizacion");

-- CreateIndex
CREATE UNIQUE INDEX "receta_favorita_profesional_id_receta_id_key" ON "receta_favorita"("profesional_id", "receta_id");

-- CreateIndex
CREATE INDEX "plantilla_nutricional_favorita_profesional_id_estado_moment_idx" ON "plantilla_nutricional_favorita"("profesional_id", "estado", "momento_de_actualizacion");

-- CreateIndex
CREATE UNIQUE INDEX "plantilla_nutricional_favorita_profesional_id_plantilla_id_key" ON "plantilla_nutricional_favorita"("profesional_id", "plantilla_id");

-- CreateIndex
CREATE INDEX "plantilla_de_entrenamiento_favorita_profesional_id_estado_m_idx" ON "plantilla_de_entrenamiento_favorita"("profesional_id", "estado", "momento_de_actualizacion");

-- CreateIndex
CREATE UNIQUE INDEX "plantilla_de_entrenamiento_favorita_profesional_id_plantill_key" ON "plantilla_de_entrenamiento_favorita"("profesional_id", "plantilla_id");

-- CreateIndex
CREATE INDEX "plantilla_de_be_favorita_profesional_id_estado_momento_de_a_idx" ON "plantilla_de_be_favorita"("profesional_id", "estado", "momento_de_actualizacion");

-- CreateIndex
CREATE UNIQUE INDEX "plantilla_de_be_favorita_profesional_id_clave_key" ON "plantilla_de_be_favorita"("profesional_id", "clave");

-- AddForeignKey
ALTER TABLE "receta_favorita" ADD CONSTRAINT "receta_favorita_profesional_id_fkey" FOREIGN KEY ("profesional_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "receta_favorita" ADD CONSTRAINT "receta_favorita_receta_id_fkey" FOREIGN KEY ("receta_id") REFERENCES "receta"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "plantilla_nutricional_favorita" ADD CONSTRAINT "plantilla_nutricional_favorita_profesional_id_fkey" FOREIGN KEY ("profesional_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "plantilla_nutricional_favorita" ADD CONSTRAINT "plantilla_nutricional_favorita_plantilla_id_fkey" FOREIGN KEY ("plantilla_id") REFERENCES "plantilla_de_plan_nutricional"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "plantilla_de_entrenamiento_favorita" ADD CONSTRAINT "plantilla_de_entrenamiento_favorita_profesional_id_fkey" FOREIGN KEY ("profesional_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "plantilla_de_entrenamiento_favorita" ADD CONSTRAINT "plantilla_de_entrenamiento_favorita_plantilla_id_fkey" FOREIGN KEY ("plantilla_id") REFERENCES "plantilla_de_plan_de_entrenamiento"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "plantilla_de_be_favorita" ADD CONSTRAINT "plantilla_de_be_favorita_profesional_id_fkey" FOREIGN KEY ("profesional_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "plantilla_de_be_favorita" ADD CONSTRAINT "plantilla_de_be_favorita_clave_fkey" FOREIGN KEY ("clave") REFERENCES "plantilla_de_be"("clave") ON DELETE RESTRICT ON UPDATE RESTRICT;

