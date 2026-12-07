-- DL-236 (WP-INFORME-REVISION, pedido de Dirección del 2026-12-07): el informe de revisión. Migración aditiva: dos tablas
-- nuevas, sin tocar nada de lo anterior.
-- - orrador_de_informe_de_revision: el borrador, uno por profesional, persona y área (RF-INF-13). Es trabajo en curso:
--   se reescribe con su versión y se borra al registrar la revisión o al descartarlo.
-- - ersion_de_informe_de_revision: las versiones del informe registrado, de solo agregar (RNF-INF-06). La 1 nace con la
--   revisión (API-NUT-18 o API-TRN-22); corregir suma la siguiente, que remite a la anterior con su motivo.
-- Las dos guardan configuración (qué gráficos, tomas, chequeos y fechas), nunca datos de salud ni píxeles.
-- CreateTable
CREATE TABLE "borrador_de_informe_de_revision" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "profesional_id" UUID NOT NULL,
    "asesorado_id" UUID NOT NULL,
    "alcance" "Alcance" NOT NULL,
    "contenido" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "momento_de_actualizacion" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "borrador_de_informe_de_revision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "version_de_informe_de_revision" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "revision_nutricional_id" UUID,
    "revision_de_entrenamiento_id" UUID,
    "numero" INTEGER NOT NULL,
    "predecesora_id" UUID,
    "contenido" JSONB NOT NULL,
    "evidencia_examinada" JSONB NOT NULL,
    "motivo" TEXT,
    "autor_id" UUID NOT NULL,
    "procedencia" JSONB NOT NULL,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "version_de_informe_de_revision_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "borrador_de_informe_de_revision_profesional_id_asesorado_id_key" ON "borrador_de_informe_de_revision"("profesional_id", "asesorado_id", "alcance");

-- CreateIndex
CREATE UNIQUE INDEX "version_de_informe_de_revision_predecesora_id_key" ON "version_de_informe_de_revision"("predecesora_id");

-- CreateIndex
CREATE UNIQUE INDEX "version_de_informe_de_revision_revision_nutricional_id_nume_key" ON "version_de_informe_de_revision"("revision_nutricional_id", "numero");

-- CreateIndex
CREATE UNIQUE INDEX "version_de_informe_de_revision_revision_de_entrenamiento_id_key" ON "version_de_informe_de_revision"("revision_de_entrenamiento_id", "numero");

-- AddForeignKey
ALTER TABLE "borrador_de_informe_de_revision" ADD CONSTRAINT "borrador_de_informe_de_revision_profesional_id_fkey" FOREIGN KEY ("profesional_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "borrador_de_informe_de_revision" ADD CONSTRAINT "borrador_de_informe_de_revision_asesorado_id_fkey" FOREIGN KEY ("asesorado_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "version_de_informe_de_revision" ADD CONSTRAINT "version_de_informe_de_revision_revision_nutricional_id_fkey" FOREIGN KEY ("revision_nutricional_id") REFERENCES "revision_nutricional"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "version_de_informe_de_revision" ADD CONSTRAINT "version_de_informe_de_revision_revision_de_entrenamiento_i_fkey" FOREIGN KEY ("revision_de_entrenamiento_id") REFERENCES "revision_de_entrenamiento"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "version_de_informe_de_revision" ADD CONSTRAINT "version_de_informe_de_revision_predecesora_id_fkey" FOREIGN KEY ("predecesora_id") REFERENCES "version_de_informe_de_revision"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "version_de_informe_de_revision" ADD CONSTRAINT "version_de_informe_de_revision_autor_id_fkey" FOREIGN KEY ("autor_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Un borrador es de un área con revisiones (Antropometría no tiene) y su versión empieza en 1.
ALTER TABLE "borrador_de_informe_de_revision" ADD CONSTRAINT "borrador_de_informe_de_revision_area" CHECK ("alcance" IN ('NUTRICION', 'ENTRENAMIENTO'));
ALTER TABLE "borrador_de_informe_de_revision" ADD CONSTRAINT "borrador_de_informe_de_revision_version" CHECK ("version" >= 1);
-- Una versión es de una revisión y de una sola; la 1 no corrige a nadie y las siguientes dicen por qué.
ALTER TABLE "version_de_informe_de_revision" ADD CONSTRAINT "version_de_informe_de_revision_una_revision" CHECK (num_nonnulls("revision_nutricional_id", "revision_de_entrenamiento_id") = 1);
ALTER TABLE "version_de_informe_de_revision" ADD CONSTRAINT "version_de_informe_de_revision_cadena" CHECK ("numero" >= 1 AND (("numero" = 1) = ("predecesora_id" IS NULL)));
ALTER TABLE "version_de_informe_de_revision" ADD CONSTRAINT "version_de_informe_de_revision_motivo" CHECK ("numero" = 1 OR ("motivo" IS NOT NULL AND btrim("motivo") <> ''));
-- Historia por adición, como el resto: ni UPDATE, ni DELETE, ni TRUNCATE.
CREATE TRIGGER "version_de_informe_de_revision_solo_agregar" BEFORE UPDATE OR DELETE ON "version_de_informe_de_revision" FOR EACH ROW EXECUTE FUNCTION "be_solo_agregar"();
CREATE TRIGGER "version_de_informe_de_revision_sin_truncate" BEFORE TRUNCATE ON "version_de_informe_de_revision" FOR EACH STATEMENT EXECUTE FUNCTION "be_solo_agregar"();
