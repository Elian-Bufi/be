-- DL-265 (2026-12-27): «Hice otra actividad», lo que la persona hizo fuera del plan. Todo es aditivo.
-- `otra_actividad`: de solo agregar. Corregirla o quitarla es una versión nueva de la misma `actividad_id`; la anterior queda.

-- CreateEnum
CREATE TYPE "ClaseDeOtraActividad" AS ENUM ('CAMINAR', 'CORRER', 'BICI', 'NADAR', 'YOGA', 'FUTBOL', 'PADEL', 'OTRA');

-- CreateEnum
CREATE TYPE "EstadoDeOtraActividad" AS ENUM ('ANOTADA', 'QUITADA');

-- CreateTable
CREATE TABLE "otra_actividad" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "actividad_id" UUID NOT NULL,
    "asesorado_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "estado" "EstadoDeOtraActividad" NOT NULL,
    "fecha" DATE NOT NULL,
    "clase" "ClaseDeOtraActividad" NOT NULL,
    "nombre" TEXT,
    "minutos" INTEGER NOT NULL,
    "esfuerzo" INTEGER,
    "nota" TEXT,
    "procedencia" JSONB NOT NULL,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "otra_actividad_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "otra_actividad_asesorado_id_fecha_idx" ON "otra_actividad"("asesorado_id", "fecha");

-- CreateIndex
CREATE UNIQUE INDEX "otra_actividad_actividad_id_version_key" ON "otra_actividad"("actividad_id", "version");

-- AddForeignKey
ALTER TABLE "otra_actividad" ADD CONSTRAINT "otra_actividad_asesorado_id_fkey" FOREIGN KEY ("asesorado_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Las reglas que Prisma no declara.
ALTER TABLE "otra_actividad" ADD CONSTRAINT "otra_actividad_version_ck" CHECK ("version" >= 1);
ALTER TABLE "otra_actividad" ADD CONSTRAINT "otra_actividad_minutos_ck" CHECK ("minutos" BETWEEN 1 AND 600);
ALTER TABLE "otra_actividad" ADD CONSTRAINT "otra_actividad_esfuerzo_ck" CHECK ("esfuerzo" IS NULL OR "esfuerzo" BETWEEN 0 AND 10);
ALTER TABLE "otra_actividad" ADD CONSTRAINT "otra_actividad_nombre_ck" CHECK (("clase" = 'OTRA') = ("nombre" IS NOT NULL) AND ("nombre" IS NULL OR char_length("nombre") BETWEEN 1 AND 40));
ALTER TABLE "otra_actividad" ADD CONSTRAINT "otra_actividad_nota_ck" CHECK ("nota" IS NULL OR char_length("nota") BETWEEN 1 AND 280);

CREATE TRIGGER "otra_actividad_solo_agregar" BEFORE UPDATE OR DELETE ON "otra_actividad" FOR EACH ROW EXECUTE FUNCTION "be_solo_agregar"();
CREATE TRIGGER "otra_actividad_sin_truncate" BEFORE TRUNCATE ON "otra_actividad" FOR EACH STATEMENT EXECUTE FUNCTION "be_solo_agregar"();
