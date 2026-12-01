-- ABM del Recetario de BE (pedido de Dirección del 2026-12-01): que Administración cree, modifique, dé de baja y vuelva a
-- dar de alta las recetas del Recetario de BE, y les cargue la foto. Migración aditiva: un tipo y una tabla nuevos, y una
-- regla de la base que se amplía; nada de lo anterior se reescribe.
-- 1. Una receta del recetario puede nacer de un administrador directamente: con administrador, sin propuesta y sin clave
--    de semilla. El trigger de DL-191 ya exige que ese administrador tenga su rol vigente.
-- 2. La baja y la vuelta, por adición (`disponibilidad_de_receta_del_recetario`): la vigente es la última; sin ninguna, se
--    ofrece. Cada cambio sigue al anterior y alterna con él; lo decide un administrador con su rol vigente. Nada se borra:
--    los planes, las opciones y las copias que ya usan una receta dada de baja la siguen mostrando.
-- CreateEnum
CREATE TYPE "DisponibilidadEnElRecetario" AS ENUM ('DISPONIBLE', 'DADA_DE_BAJA');

-- CreateTable
CREATE TABLE "disponibilidad_de_receta_del_recetario" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "receta_id" UUID NOT NULL,
    "numero" INTEGER NOT NULL,
    "estado" "DisponibilidadEnElRecetario" NOT NULL,
    "motivo" TEXT,
    "administrador_id" UUID NOT NULL,
    "procedencia" JSONB NOT NULL,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "disponibilidad_de_receta_del_recetario_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "disponibilidad_de_receta_del_recetario_receta_id_numero_key" ON "disponibilidad_de_receta_del_recetario"("receta_id", "numero");

-- AddForeignKey
ALTER TABLE "disponibilidad_de_receta_del_recetario" ADD CONSTRAINT "disponibilidad_de_receta_del_recetario_receta_id_fkey" FOREIGN KEY ("receta_id") REFERENCES "receta_del_recetario"("receta_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "disponibilidad_de_receta_del_recetario" ADD CONSTRAINT "disponibilidad_de_receta_del_recetario_administrador_id_fkey" FOREIGN KEY ("administrador_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- ─── 1. El alta directa de Administración ────────────────────────────────────────────────────────────────────────────
ALTER TABLE "receta_del_recetario" DROP CONSTRAINT "receta_del_recetario_origen_coherente";
ALTER TABLE "receta_del_recetario" ADD CONSTRAINT "receta_del_recetario_origen_coherente" CHECK (
  ("administrador_id" IS NOT NULL AND "propuesta_id" IS NOT NULL AND "clave_de_semilla" IS NULL)
  OR ("administrador_id" IS NULL AND "propuesta_id" IS NULL AND "clave_de_semilla" IS NOT NULL AND char_length(btrim("clave_de_semilla")) BETWEEN 1 AND 40)
  OR ("administrador_id" IS NOT NULL AND "propuesta_id" IS NULL AND "clave_de_semilla" IS NULL)
);

-- ─── 2. La baja y la vuelta ──────────────────────────────────────────────────────────────────────────────────────────
-- El motivo, solo en una baja y acotado; la procedencia, un objeto.
ALTER TABLE "disponibilidad_de_receta_del_recetario" ADD CONSTRAINT "disponibilidad_de_receta_del_recetario_procedencia_es_objeto" CHECK (jsonb_typeof("procedencia") = 'object');
ALTER TABLE "disponibilidad_de_receta_del_recetario" ADD CONSTRAINT "disponibilidad_de_receta_del_recetario_coherente" CHECK (
  "numero" >= 1 AND ("motivo" IS NULL OR ("estado" = 'DADA_DE_BAJA' AND char_length(btrim("motivo")) BETWEEN 1 AND 300))
);
-- Cada cambio sigue al anterior de a uno, alterna con el vigente (sin ninguno, la receta se ofrece: el primero es una
-- baja) y lo decide un administrador con su rol vigente.
CREATE FUNCTION "be_disponibilidad_de_receta_del_recetario_guardar"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_numero INTEGER;
  v_estado "DisponibilidadEnElRecetario";
BEGIN
  SELECT "numero", "estado" INTO v_numero, v_estado FROM "disponibilidad_de_receta_del_recetario"
   WHERE "receta_id" = NEW."receta_id" ORDER BY "numero" DESC LIMIT 1;
  IF NEW."numero" <> COALESCE(v_numero, 0) + 1 THEN
    RAISE EXCEPTION 'BE: cada cambio de la disponibilidad de una receta del recetario sigue al anterior' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."estado" = COALESCE(v_estado, 'DISPONIBLE') THEN
    RAISE EXCEPTION 'BE: la disponibilidad de una receta del recetario alterna: no se repite el estado vigente' USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM "rol_administrativo" WHERE "identidad_id" = NEW."administrador_id" AND "estado" = 'VIGENTE') THEN
    RAISE EXCEPTION 'BE: una receta del recetario la da de baja o de alta un administrador con su rol vigente' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "disponibilidad_de_receta_del_recetario_guardar" BEFORE INSERT ON "disponibilidad_de_receta_del_recetario" FOR EACH ROW EXECUTE FUNCTION "be_disponibilidad_de_receta_del_recetario_guardar"();

-- Historia por adición: ni UPDATE, ni DELETE, ni TRUNCATE.
CREATE TRIGGER "disponibilidad_de_receta_del_recetario_solo_agregar" BEFORE UPDATE OR DELETE ON "disponibilidad_de_receta_del_recetario" FOR EACH ROW EXECUTE FUNCTION "be_solo_agregar"();
CREATE TRIGGER "disponibilidad_de_receta_del_recetario_sin_truncate" BEFORE TRUNCATE ON "disponibilidad_de_receta_del_recetario" FOR EACH STATEMENT EXECUTE FUNCTION "be_solo_agregar"();
