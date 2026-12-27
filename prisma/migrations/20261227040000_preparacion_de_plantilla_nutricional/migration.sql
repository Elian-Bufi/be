-- DL-266: la preparación de una plantilla de comidas, sin persona. El mismo molde que la de entrenamiento (DL-182): el trabajo
-- en curso se guarda solo en esta tabla sin tocar ninguna versión; guardarlo crea la plantilla o una versión nueva y borra la
-- fila. Solo agrega: una tabla, sus índices y sus claves foráneas. No toca ninguna tabla existente.

-- CreateTable
CREATE TABLE "preparacion_de_plantilla_nutricional" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "profesional_id" UUID NOT NULL,
    "plantilla_id" UUID,
    "version_base_id" UUID,
    "nombre" TEXT,
    "descripcion" TEXT,
    "estructura" JSONB NOT NULL,
    "cantidades" "CantidadesDePlantilla" NOT NULL DEFAULT 'NO_COPIADAS',
    "version" INTEGER NOT NULL DEFAULT 1,
    "procedencia" JSONB NOT NULL,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "momento_de_actualizacion" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "preparacion_de_plantilla_nutricional_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "preparacion_de_plantilla_nutricional_plantilla_id_key" ON "preparacion_de_plantilla_nutricional"("plantilla_id");

-- CreateIndex
CREATE INDEX "preparacion_de_plantilla_nutricional_profesional_id_momento_idx" ON "preparacion_de_plantilla_nutricional"("profesional_id", "momento_de_actualizacion");

-- AddForeignKey
ALTER TABLE "preparacion_de_plantilla_nutricional" ADD CONSTRAINT "preparacion_de_plantilla_nutricional_profesional_id_fkey" FOREIGN KEY ("profesional_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "preparacion_de_plantilla_nutricional" ADD CONSTRAINT "preparacion_de_plantilla_nutricional_plantilla_id_fkey" FOREIGN KEY ("plantilla_id") REFERENCES "plantilla_de_plan_nutricional"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "preparacion_de_plantilla_nutricional" ADD CONSTRAINT "preparacion_de_plantilla_nutricional_version_base_id_fkey" FOREIGN KEY ("version_base_id") REFERENCES "version_de_plantilla_de_plan_nutricional"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
