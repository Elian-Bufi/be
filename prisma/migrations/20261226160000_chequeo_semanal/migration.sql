-- DL-261 (Dirección, 2026-12-26): el chequeo semanal. Todo es aditivo.
-- - `chequeo_semanal`: una fila por profesional y persona, con el día y si está encendido. Se reescribe, como las favoritas
--   (DL-251): su historia queda en los eventos.
-- - `respuesta_de_chequeo_semanal`: lo que la persona contó. De solo agregar: corregir es una versión nueva. Un envío que le
--   llega a dos profesionales deja una fila para cada uno, con el mismo `envio_id`.

-- CreateEnum
CREATE TYPE "EstadoDeChequeoSemanal" AS ENUM ('ENCENDIDO', 'APAGADO');

-- CreateEnum
CREATE TYPE "NivelDelChequeoSemanal" AS ENUM ('BAJO', 'MEDIO', 'ALTO');

-- CreateEnum
CREATE TYPE "LoQueMasCostoEnLaSemana" AS ENUM ('NADA', 'HORARIOS', 'COCINAR', 'FIN_DE_SEMANA', 'CANTIDADES', 'ENTRENAR');

-- AlterEnum
ALTER TYPE "TipoDeEventoDeFormulario" ADD VALUE 'ChequeoSemanalEncendido';
ALTER TYPE "TipoDeEventoDeFormulario" ADD VALUE 'ChequeoSemanalCambiado';
ALTER TYPE "TipoDeEventoDeFormulario" ADD VALUE 'ChequeoSemanalApagado';
ALTER TYPE "TipoDeEventoDeFormulario" ADD VALUE 'RespuestaDeChequeoRegistrada';
ALTER TYPE "TipoDeEventoDeFormulario" ADD VALUE 'RespuestaDeChequeoCorregida';

-- CreateTable
CREATE TABLE "chequeo_semanal" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "profesional_id" UUID NOT NULL,
    "asesorado_id" UUID NOT NULL,
    "estado" "EstadoDeChequeoSemanal" NOT NULL,
    "dia" INTEGER NOT NULL,
    "desde" DATE NOT NULL,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "momento_de_actualizacion" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chequeo_semanal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "respuesta_de_chequeo_semanal" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "chequeo_id" UUID NOT NULL,
    "envio_id" UUID NOT NULL,
    "fecha" DATE NOT NULL,
    "version" INTEGER NOT NULL,
    "hambre" "NivelDelChequeoSemanal" NOT NULL,
    "energia" "NivelDelChequeoSemanal" NOT NULL,
    "descanso" "NivelDelChequeoSemanal" NOT NULL,
    "lo_que_mas_costo" "LoQueMasCostoEnLaSemana" NOT NULL,
    "mensaje" TEXT,
    "procedencia" JSONB NOT NULL,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "respuesta_de_chequeo_semanal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "chequeo_semanal_asesorado_id_estado_idx" ON "chequeo_semanal"("asesorado_id", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "chequeo_semanal_profesional_id_asesorado_id_key" ON "chequeo_semanal"("profesional_id", "asesorado_id");

-- CreateIndex
CREATE UNIQUE INDEX "respuesta_de_chequeo_semanal_chequeo_id_fecha_version_key" ON "respuesta_de_chequeo_semanal"("chequeo_id", "fecha", "version");

-- AddForeignKey
ALTER TABLE "chequeo_semanal" ADD CONSTRAINT "chequeo_semanal_profesional_id_fkey" FOREIGN KEY ("profesional_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "chequeo_semanal" ADD CONSTRAINT "chequeo_semanal_asesorado_id_fkey" FOREIGN KEY ("asesorado_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "respuesta_de_chequeo_semanal" ADD CONSTRAINT "respuesta_de_chequeo_semanal_chequeo_id_fkey" FOREIGN KEY ("chequeo_id") REFERENCES "chequeo_semanal"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Las reglas que Prisma no declara.
ALTER TABLE "chequeo_semanal" ADD CONSTRAINT "chequeo_semanal_dia_ck" CHECK ("dia" BETWEEN 1 AND 7);
ALTER TABLE "respuesta_de_chequeo_semanal" ADD CONSTRAINT "respuesta_de_chequeo_semanal_version_ck" CHECK ("version" >= 1);
ALTER TABLE "respuesta_de_chequeo_semanal" ADD CONSTRAINT "respuesta_de_chequeo_semanal_mensaje_ck" CHECK ("mensaje" IS NULL OR char_length("mensaje") BETWEEN 1 AND 500);

CREATE TRIGGER "respuesta_de_chequeo_semanal_solo_agregar" BEFORE UPDATE OR DELETE ON "respuesta_de_chequeo_semanal" FOR EACH ROW EXECUTE FUNCTION "be_solo_agregar"();
CREATE TRIGGER "respuesta_de_chequeo_semanal_sin_truncate" BEFORE TRUNCATE ON "respuesta_de_chequeo_semanal" FOR EACH STATEMENT EXECUTE FUNCTION "be_solo_agregar"();
