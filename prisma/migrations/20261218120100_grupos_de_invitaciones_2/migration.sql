-- DL-243 (ratificada por Dirección el 2026-12-18): invitar a varias áreas a la vez, con un solo código y un solo QR.
-- Segunda de dos migraciones aditivas (la primera, 20261218120000_grupos_de_invitaciones_1, agrega `SALTEADA`). No se
-- migra ni se reescribe ninguna fila: las invitaciones de hoy quedan con `grupo_id` nulo y siguen sueltas.
-- 1. Tablas, columnas, índices y claves foráneas generados desde prisma/schema.prisma con `prisma migrate diff`.
-- 2. Garantías en la base, aunque el código se equivoque:
--    - el grupo y su resolución solo se agregan (también frente a TRUNCATE); una sola resolución por grupo (clave primaria);
--    - el grupo guarda solo huellas en hexadecimal, distintas entre sí; vence a los 7 días como máximo; quien lo crea
--      tiene perfil profesional;
--    - un área por grupo (índice único parcial) y cada invitación de un grupo, del mismo profesional y con la misma
--      ocurrencia y el mismo vencimiento que su grupo;
--    - un código (o un token) no se repite entre las dos tablas: el disparador de alta de cada una rechaza una huella que
--      ya esté en la otra;
--    - la resolución del grupo, coherente con él: dentro de su vigencia, lo anula su profesional y lo usa otra persona;
--    - `SALTEADA` lleva su motivo (y solo ella), no lleva solicitud, y la base la admite solo en una invitación de un grupo
--      que ya usó esa misma persona. Un área de un grupo también se usa (`USADA`) solo con el grupo usado por esa persona.

-- CreateEnum
CREATE TYPE "MotivoDelSalteo" AS ENUM ('VINCULO_VIGENTE', 'AREA_NO_DISPONIBLE', 'SIN_AREA_QUE_ACOMPANE');

-- CreateEnum
CREATE TYPE "TipoDeResolucionDeGrupo" AS ENUM ('USADO', 'ANULADO');

-- AlterTable
ALTER TABLE "invitacion_de_vinculo" ADD COLUMN     "grupo_id" UUID;

-- AlterTable
ALTER TABLE "resolucion_de_invitacion" ADD COLUMN     "motivo_del_salteo" "MotivoDelSalteo";

-- CreateTable
CREATE TABLE "grupo_de_invitaciones" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "profesional_id" UUID NOT NULL,
    "hash_del_token" TEXT NOT NULL,
    "hash_del_codigo" TEXT NOT NULL,
    "procedencia" JSONB NOT NULL,
    "momento_de_ocurrencia" TIMESTAMPTZ(3) NOT NULL,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vence_en" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "grupo_de_invitaciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resolucion_de_grupo_de_invitaciones" (
    "grupo_id" UUID NOT NULL,
    "tipo" "TipoDeResolucionDeGrupo" NOT NULL,
    "actor_id" UUID NOT NULL,
    "procedencia" JSONB NOT NULL,
    "momento_de_ocurrencia" TIMESTAMPTZ(3) NOT NULL,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "resolucion_de_grupo_de_invitaciones_pkey" PRIMARY KEY ("grupo_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "grupo_de_invitaciones_hash_del_token_key" ON "grupo_de_invitaciones"("hash_del_token");

-- CreateIndex
CREATE UNIQUE INDEX "grupo_de_invitaciones_hash_del_codigo_key" ON "grupo_de_invitaciones"("hash_del_codigo");

-- CreateIndex
CREATE INDEX "grupo_de_invitaciones_profesional_id_momento_de_registro_id_idx" ON "grupo_de_invitaciones"("profesional_id", "momento_de_registro" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "resolucion_de_grupo_de_invitaciones_actor_id_idx" ON "resolucion_de_grupo_de_invitaciones"("actor_id");

-- AddForeignKey
ALTER TABLE "invitacion_de_vinculo" ADD CONSTRAINT "invitacion_de_vinculo_grupo_id_fkey" FOREIGN KEY ("grupo_id") REFERENCES "grupo_de_invitaciones"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "grupo_de_invitaciones" ADD CONSTRAINT "grupo_de_invitaciones_profesional_id_fkey" FOREIGN KEY ("profesional_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "resolucion_de_grupo_de_invitaciones" ADD CONSTRAINT "resolucion_de_grupo_de_invitaciones_grupo_id_fkey" FOREIGN KEY ("grupo_id") REFERENCES "grupo_de_invitaciones"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "resolucion_de_grupo_de_invitaciones" ADD CONSTRAINT "resolucion_de_grupo_de_invitaciones_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;



-- ─── El grupo y su resolución solo se agregan (08 §29) ──────────────────────────────────────────────────────────────
CREATE TRIGGER "grupo_de_invitaciones_solo_agregar" BEFORE UPDATE OR DELETE ON "grupo_de_invitaciones" FOR EACH ROW EXECUTE FUNCTION "be_solo_agregar"();
CREATE TRIGGER "grupo_de_invitaciones_sin_truncate" BEFORE TRUNCATE ON "grupo_de_invitaciones" FOR EACH STATEMENT EXECUTE FUNCTION "be_solo_agregar"();
CREATE TRIGGER "resolucion_de_grupo_de_invitaciones_solo_agregar" BEFORE UPDATE OR DELETE ON "resolucion_de_grupo_de_invitaciones" FOR EACH ROW EXECUTE FUNCTION "be_solo_agregar"();
CREATE TRIGGER "resolucion_de_grupo_de_invitaciones_sin_truncate" BEFORE TRUNCATE ON "resolucion_de_grupo_de_invitaciones" FOR EACH STATEMENT EXECUTE FUNCTION "be_solo_agregar"();

-- ─── La forma de un grupo, como la de una invitación ────────────────────────────────────────────────────────────────
-- Solo la huella con clave en hexadecimal: un token o un código en claro no tienen esta forma (08 §24.3; DL-136 D-4).
ALTER TABLE "grupo_de_invitaciones" ADD CONSTRAINT "grupo_de_invitaciones_solo_hashes" CHECK (
  "hash_del_token" ~ '^[0-9a-f]{64}$' AND "hash_del_codigo" ~ '^[0-9a-f]{64}$' AND "hash_del_token" <> "hash_del_codigo");
-- Vence después de crearse y, como máximo, a los 7 días que aprobó Dirección.
ALTER TABLE "grupo_de_invitaciones" ADD CONSTRAINT "grupo_de_invitaciones_vigencia" CHECK (
  "vence_en" > "momento_de_ocurrencia" AND "vence_en" <= "momento_de_ocurrencia" + interval '7 days');
ALTER TABLE "grupo_de_invitaciones" ADD CONSTRAINT "grupo_de_invitaciones_procedencia_es_objeto" CHECK (jsonb_typeof("procedencia") = 'object');
ALTER TABLE "resolucion_de_grupo_de_invitaciones" ADD CONSTRAINT "resolucion_de_grupo_de_invitaciones_procedencia_es_objeto" CHECK (jsonb_typeof("procedencia") = 'object');

-- ─── Un área por grupo ──────────────────────────────────────────────────────────────────────────────────────────────
-- Parcial: las invitaciones sueltas (grupo nulo) no se cuentan.
CREATE UNIQUE INDEX "invitacion_de_vinculo_un_area_por_grupo" ON "invitacion_de_vinculo" ("grupo_id", "alcance") WHERE "grupo_id" IS NOT NULL;

-- ─── El cierre SALTEADA lleva su motivo, y solo él ──────────────────────────────────────────────────────────────────
-- No lleva solicitud: el CHECK `resolucion_de_invitacion_solicitud_segun_tipo` (solicitud solo en USADA) sigue valiendo.
ALTER TABLE "resolucion_de_invitacion" ADD CONSTRAINT "resolucion_de_invitacion_motivo_segun_tipo" CHECK (("tipo" = 'SALTEADA') = ("motivo_del_salteo" IS NOT NULL));

-- ─── Quién crea un grupo, y un código que no se repite entre las dos tablas ─────────────────────────────────────────
-- Como en la invitación: un profesional. Una huella que ya es de una invitación (de su token o de su código) se rechaza:
-- el servicio responde el mismo 409 que a un código repetido, y el reintento genera otro grupo con otro código.
CREATE FUNCTION "be_grupo_de_invitaciones_guardar"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "perfil_profesional" WHERE "identidad_id" = NEW."profesional_id") THEN
    RAISE EXCEPTION 'BE: quien invita no tiene perfil profesional' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (SELECT 1 FROM "invitacion_de_vinculo"
              WHERE "hash_del_token" IN (NEW."hash_del_token", NEW."hash_del_codigo")
                 OR "hash_del_codigo" IN (NEW."hash_del_token", NEW."hash_del_codigo")) THEN
    RAISE EXCEPTION 'BE: la huella ya es de una invitación (un código no se repite entre grupos e invitaciones)' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "grupo_de_invitaciones_guardar" BEFORE INSERT ON "grupo_de_invitaciones" FOR EACH ROW EXECUTE FUNCTION "be_grupo_de_invitaciones_guardar"();

-- La invitación (20261016180000), con lo nuevo: su huella no es de un grupo, y si es de un grupo, es del mismo
-- profesional y con la misma ocurrencia y el mismo vencimiento que él.
CREATE OR REPLACE FUNCTION "be_invitacion_de_vinculo_guardar"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_grupo "grupo_de_invitaciones"%ROWTYPE;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "perfil_profesional" WHERE "identidad_id" = NEW."profesional_id") THEN
    RAISE EXCEPTION 'BE: quien invita no tiene perfil profesional' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (SELECT 1 FROM "grupo_de_invitaciones"
              WHERE "hash_del_token" IN (NEW."hash_del_token", NEW."hash_del_codigo")
                 OR "hash_del_codigo" IN (NEW."hash_del_token", NEW."hash_del_codigo")) THEN
    RAISE EXCEPTION 'BE: la huella ya es de un grupo de invitaciones (un código no se repite entre grupos e invitaciones)' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."grupo_id" IS NOT NULL THEN
    SELECT * INTO v_grupo FROM "grupo_de_invitaciones" WHERE "id" = NEW."grupo_id";
    IF NOT FOUND THEN
      RAISE EXCEPTION 'BE: la invitación no tiene grupo' USING ERRCODE = 'foreign_key_violation';
    END IF;
    IF NEW."profesional_id" <> v_grupo."profesional_id" OR NEW."momento_de_ocurrencia" <> v_grupo."momento_de_ocurrencia" OR NEW."vence_en" <> v_grupo."vence_en" THEN
      RAISE EXCEPTION 'BE: una invitación de un grupo es del mismo profesional, con la misma ocurrencia y el mismo vencimiento que su grupo' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END $$;

-- ─── La resolución del grupo, coherente con él ──────────────────────────────────────────────────────────────────────
-- Nada se resuelve antes de crearse ni después de vencer. Lo anula su profesional; lo usa otra persona.
CREATE FUNCTION "be_resolucion_de_grupo_de_invitaciones_guardar"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_grupo "grupo_de_invitaciones"%ROWTYPE;
BEGIN
  SELECT * INTO v_grupo FROM "grupo_de_invitaciones" WHERE "id" = NEW."grupo_id";
  IF NOT FOUND THEN
    RAISE EXCEPTION 'BE: la resolución no tiene grupo' USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF NEW."momento_de_ocurrencia" < v_grupo."momento_de_ocurrencia" OR NEW."momento_de_ocurrencia" >= v_grupo."vence_en" THEN
    RAISE EXCEPTION 'BE: un grupo se usa o se anula mientras está vigente' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."tipo" = 'ANULADO' AND NEW."actor_id" <> v_grupo."profesional_id" THEN
    RAISE EXCEPTION 'BE: solo el profesional que lo creó anula un grupo' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."tipo" = 'USADO' AND NEW."actor_id" = v_grupo."profesional_id" THEN
    RAISE EXCEPTION 'BE: el profesional no usa su propio grupo' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "resolucion_de_grupo_de_invitaciones_guardar" BEFORE INSERT ON "resolucion_de_grupo_de_invitaciones" FOR EACH ROW EXECUTE FUNCTION "be_resolucion_de_grupo_de_invitaciones_guardar"();

-- ─── Cada resolución de una invitación, coherente con ella (20261016180000), y con su grupo ─────────────────────────
-- Lo de siempre: nada se resuelve antes de crearse ni después de vencer; la anula su profesional; la usa otra persona, y
-- la solicitud que queda es de ese profesional para esa persona, en el alcance y la finalidad de la invitación. Lo nuevo:
-- un área de un grupo se usa o se saltea solo con el grupo ya usado por esa misma persona, y una suelta no se saltea.
CREATE OR REPLACE FUNCTION "be_resolucion_de_invitacion_guardar"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_invitacion "invitacion_de_vinculo"%ROWTYPE;
BEGIN
  SELECT * INTO v_invitacion FROM "invitacion_de_vinculo" WHERE "id" = NEW."invitacion_id";
  IF NOT FOUND THEN
    RAISE EXCEPTION 'BE: la resolución no tiene invitación' USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF NEW."momento_de_ocurrencia" < v_invitacion."momento_de_ocurrencia" OR NEW."momento_de_ocurrencia" >= v_invitacion."vence_en" THEN
    RAISE EXCEPTION 'BE: una invitación se usa o se anula mientras está vigente' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."tipo" = 'REVOCADA' AND NEW."actor_id" <> v_invitacion."profesional_id" THEN
    RAISE EXCEPTION 'BE: solo el profesional que la creó anula una invitación' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."tipo" = 'USADA' THEN
    IF NEW."actor_id" = v_invitacion."profesional_id" THEN
      RAISE EXCEPTION 'BE: el profesional no usa su propia invitación' USING ERRCODE = 'check_violation';
    END IF;
    -- Sin solicitud, la rechaza el CHECK `resolucion_de_invitacion_solicitud_segun_tipo`.
    IF NEW."solicitud_de_vinculo_id" IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM "solicitud_de_vinculo"
       WHERE "id" = NEW."solicitud_de_vinculo_id" AND "profesional_id" = v_invitacion."profesional_id"
         AND "asesorado_id" = NEW."actor_id" AND "alcance" = v_invitacion."alcance" AND "finalidad" = v_invitacion."finalidad") THEN
      RAISE EXCEPTION 'BE: la solicitud no es la de esta invitación para quien la usó' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  IF NEW."tipo" IN ('USADA', 'SALTEADA') AND v_invitacion."grupo_id" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM "resolucion_de_grupo_de_invitaciones"
     WHERE "grupo_id" = v_invitacion."grupo_id" AND "tipo" = 'USADO' AND "actor_id" = NEW."actor_id") THEN
    RAISE EXCEPTION 'BE: un área de un grupo se usa o se saltea solo con el grupo usado por esa misma persona' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."tipo" = 'SALTEADA' AND v_invitacion."grupo_id" IS NULL THEN
    RAISE EXCEPTION 'BE: una invitación suelta no se saltea' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
