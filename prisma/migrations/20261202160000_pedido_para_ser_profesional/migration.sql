-- DL-210 (pedido de Dirección del 2026-12-02): el pedido para ser profesional. Elián creó una cuenta nueva en test y no
-- tuvo cómo pedir, dentro de BE, que Administración la acepte como profesional: «Incorporar un profesional» trabajaba sobre
-- una cuenta que ya existe y suponía un pedido por el canal de ayuda, que todavía no está publicado. Ahora la cuenta lo pide
-- desde su cuenta (API-SPR-01 y 02) y Administración lo incorpora, con la misma lógica de API-ADM-14, o no lo habilita, con
-- un motivo que lee la cuenta (API-SPR-03 a 05).
-- Migración aditiva: una enumeración y dos tablas nuevas, sin tocar las existentes.
-- 1. Tablas, índices y claves foráneas generados desde prisma/schema.prisma con `prisma migrate diff`.
-- 2. Garantías en la base, aunque el código se equivoque:
--    - las dos tablas solo se agregan, también frente a TRUNCATE (08 §29); una sola resolución por pedido (clave primaria);
--    - la forma del pedido: el nombre profesional (de 1 a 60 caracteres), la matrícula de un sanitario y ninguna de un no
--      sanitario, de una a tres áreas sin repetir y el comentario acotado;
--    - lo pide una cuenta que no es profesional ni administrativa, y con un solo pedido abierto (sin resolución): la fila de
--      la identidad se toma en modo exclusivo, así dos pedidos simultáneos quedan uno después del otro;
--    - cada resolución, coherente con su pedido: HABILITADO, de un administrador con su rol vigente y con el perfil
--      profesional ya creado (en la misma transacción); NO_HABILITADO, de un administrador, con el motivo; REEMPLAZADO, de la
--      propia cuenta, sin motivo;
--    - el orden de los instantes: la API escribe `momento_de_ocurrencia` con la hora de la base (`momentoDeLaBase`), y la
--      base exige que una resolución no sea anterior a su pedido, que un pedido no sea anterior a la última resolución de la
--      misma cuenta y que ninguno esté en el futuro (con un segundo de margen por el redondeo a milisegundos). Así la
--      comparación no depende del reloj del servidor de la API.
-- Datos sintéticos en `test`.

-- CreateEnum
CREATE TYPE "TipoDeResolucionDePedidoParaSerProfesional" AS ENUM ('HABILITADO', 'NO_HABILITADO', 'REEMPLAZADO');

-- CreateTable
CREATE TABLE "pedido_para_ser_profesional" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "identidad_id" UUID NOT NULL,
    "nombre_profesional" TEXT NOT NULL,
    "tipo" "TipoDePerfilProfesional" NOT NULL,
    "matricula_numero" TEXT,
    "matricula_jurisdiccion" TEXT,
    "alcances" "Alcance"[],
    "comentario" TEXT,
    "procedencia" JSONB NOT NULL,
    "momento_de_ocurrencia" TIMESTAMPTZ(3) NOT NULL,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pedido_para_ser_profesional_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resolucion_de_pedido_para_ser_profesional" (
    "pedido_id" UUID NOT NULL,
    "tipo" "TipoDeResolucionDePedidoParaSerProfesional" NOT NULL,
    "actor_id" UUID NOT NULL,
    "motivo" TEXT,
    "procedencia" JSONB NOT NULL,
    "momento_de_ocurrencia" TIMESTAMPTZ(3) NOT NULL,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "resolucion_de_pedido_para_ser_profesional_pkey" PRIMARY KEY ("pedido_id")
);

-- CreateIndex
CREATE INDEX "pedido_para_ser_profesional_identidad_id_momento_de_ocurren_idx" ON "pedido_para_ser_profesional"("identidad_id", "momento_de_ocurrencia" DESC);

-- CreateIndex
CREATE INDEX "resolucion_de_pedido_para_ser_profesional_actor_id_idx" ON "resolucion_de_pedido_para_ser_profesional"("actor_id");

-- AddForeignKey
ALTER TABLE "pedido_para_ser_profesional" ADD CONSTRAINT "pedido_para_ser_profesional_identidad_id_fkey" FOREIGN KEY ("identidad_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "resolucion_de_pedido_para_ser_profesional" ADD CONSTRAINT "resolucion_de_pedido_para_ser_profesional_pedido_id_fkey" FOREIGN KEY ("pedido_id") REFERENCES "pedido_para_ser_profesional"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "resolucion_de_pedido_para_ser_profesional" ADD CONSTRAINT "resolucion_de_pedido_para_ser_profesional_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- ─── Solo se agrega (08 §29) ────────────────────────────────────────────────────────────────────────────────────────
CREATE TRIGGER "pedido_para_ser_profesional_solo_agregar" BEFORE UPDATE OR DELETE ON "pedido_para_ser_profesional" FOR EACH ROW EXECUTE FUNCTION "be_solo_agregar"();
CREATE TRIGGER "pedido_para_ser_profesional_sin_truncate" BEFORE TRUNCATE ON "pedido_para_ser_profesional" FOR EACH STATEMENT EXECUTE FUNCTION "be_solo_agregar"();
CREATE TRIGGER "resolucion_de_pedido_para_ser_profesional_solo_agregar" BEFORE UPDATE OR DELETE ON "resolucion_de_pedido_para_ser_profesional" FOR EACH ROW EXECUTE FUNCTION "be_solo_agregar"();
CREATE TRIGGER "resolucion_de_pedido_para_ser_profesional_sin_truncate" BEFORE TRUNCATE ON "resolucion_de_pedido_para_ser_profesional" FOR EACH STATEMENT EXECUTE FUNCTION "be_solo_agregar"();

-- ─── La forma de un pedido ──────────────────────────────────────────────────────────────────────────────────────────
-- El nombre profesional, con la regla del nombre visible (de 1 a 60 caracteres, ya sin espacios en los bordes).
ALTER TABLE "pedido_para_ser_profesional" ADD CONSTRAINT "pedido_para_ser_profesional_nombre" CHECK (
  char_length("nombre_profesional") BETWEEN 1 AND 60 AND "nombre_profesional" = btrim("nombre_profesional"));
-- Un sanitario lleva su matrícula (el número, hasta 40, y la jurisdicción, hasta 80); un no sanitario, ninguna (UF-D8).
ALTER TABLE "pedido_para_ser_profesional" ADD CONSTRAINT "pedido_para_ser_profesional_matricula_segun_tipo" CHECK (
  ("tipo" = 'SANITARIO' AND "matricula_numero" IS NOT NULL AND "matricula_jurisdiccion" IS NOT NULL
     AND char_length(btrim("matricula_numero")) BETWEEN 1 AND 40 AND char_length(btrim("matricula_jurisdiccion")) BETWEEN 1 AND 80)
  OR ("tipo" = 'NO_SANITARIO' AND "matricula_numero" IS NULL AND "matricula_jurisdiccion" IS NULL));
ALTER TABLE "pedido_para_ser_profesional" ADD CONSTRAINT "pedido_para_ser_profesional_comentario" CHECK (
  "comentario" IS NULL OR char_length(btrim("comentario")) BETWEEN 1 AND 1000);
ALTER TABLE "pedido_para_ser_profesional" ADD CONSTRAINT "pedido_para_ser_profesional_alcances" CHECK (
  "alcances" IS NOT NULL AND cardinality("alcances") BETWEEN 1 AND 3 AND array_position("alcances", NULL) IS NULL);
ALTER TABLE "pedido_para_ser_profesional" ADD CONSTRAINT "pedido_para_ser_profesional_procedencia_es_objeto" CHECK (COALESCE(jsonb_typeof("procedencia") = 'object', FALSE));

-- ─── La forma de una resolución ─────────────────────────────────────────────────────────────────────────────────────
-- El motivo, solo al no habilitar, y acotado: lo lee la cuenta.
ALTER TABLE "resolucion_de_pedido_para_ser_profesional" ADD CONSTRAINT "resolucion_de_pedido_para_ser_profesional_motivo_segun_tipo" CHECK (
  ("tipo" = 'NO_HABILITADO' AND "motivo" IS NOT NULL AND char_length(btrim("motivo")) BETWEEN 1 AND 500)
  OR ("tipo" <> 'NO_HABILITADO' AND "motivo" IS NULL));
ALTER TABLE "resolucion_de_pedido_para_ser_profesional" ADD CONSTRAINT "resolucion_de_pedido_para_ser_profesional_procedencia_es_objeto" CHECK (COALESCE(jsonb_typeof("procedencia") = 'object', FALSE));

-- ─── Quién pide, y un solo pedido abierto por cuenta ────────────────────────────────────────────────────────────────
-- La fila de la identidad, en modo exclusivo (el mismo que toma API-ADM-14): dos pedidos simultáneos, o un pedido y una
-- incorporación, quedan uno después del otro, y el segundo ve lo que dejó el primero.
CREATE FUNCTION "be_pedido_para_ser_profesional_guardar"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_ultima TIMESTAMPTZ;
BEGIN
  PERFORM 1 FROM "identidad" WHERE "id" = NEW."identidad_id" FOR NO KEY UPDATE;
  IF (SELECT count(DISTINCT a) FROM unnest(NEW."alcances") a) <> cardinality(NEW."alcances") THEN
    RAISE EXCEPTION 'BE: un pedido para ser profesional no repite un área' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (SELECT 1 FROM "perfil_profesional" WHERE "identidad_id" = NEW."identidad_id") THEN
    RAISE EXCEPTION 'BE: una cuenta profesional no pide ser profesional' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (SELECT 1 FROM "rol_administrativo" WHERE "identidad_id" = NEW."identidad_id" AND "estado" = 'VIGENTE') THEN
    RAISE EXCEPTION 'BE: una cuenta administrativa no pide ser profesional' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (SELECT 1 FROM "pedido_para_ser_profesional" p
              WHERE p."identidad_id" = NEW."identidad_id"
                AND NOT EXISTS (SELECT 1 FROM "resolucion_de_pedido_para_ser_profesional" r WHERE r."pedido_id" = p."id")) THEN
    RAISE EXCEPTION 'BE: una cuenta tiene un solo pedido para ser profesional abierto' USING ERRCODE = 'check_violation';
  END IF;
  SELECT max(r."momento_de_ocurrencia") INTO v_ultima
    FROM "resolucion_de_pedido_para_ser_profesional" r JOIN "pedido_para_ser_profesional" p ON p."id" = r."pedido_id"
   WHERE p."identidad_id" = NEW."identidad_id";
  IF NEW."momento_de_ocurrencia" < COALESCE(v_ultima, '-infinity') OR NEW."momento_de_ocurrencia" > clock_timestamp() + interval '1 second' THEN
    RAISE EXCEPTION 'BE: un pedido para ser profesional va después de la última resolución de la cuenta, y no en el futuro' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "pedido_para_ser_profesional_guardar" BEFORE INSERT ON "pedido_para_ser_profesional" FOR EACH ROW EXECUTE FUNCTION "be_pedido_para_ser_profesional_guardar"();

-- ─── Cada resolución, coherente con su pedido ───────────────────────────────────────────────────────────────────────
CREATE FUNCTION "be_resolucion_de_pedido_para_ser_profesional_guardar"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_pedido "pedido_para_ser_profesional"%ROWTYPE;
BEGIN
  SELECT * INTO v_pedido FROM "pedido_para_ser_profesional" WHERE "id" = NEW."pedido_id";
  IF NOT FOUND THEN
    RAISE EXCEPTION 'BE: la resolución no tiene pedido' USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF NEW."momento_de_ocurrencia" < v_pedido."momento_de_ocurrencia" OR NEW."momento_de_ocurrencia" > clock_timestamp() + interval '1 second' THEN
    RAISE EXCEPTION 'BE: un pedido para ser profesional se resuelve después de pedirse, y no en el futuro' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."tipo" = 'REEMPLAZADO' THEN
    IF NEW."actor_id" <> v_pedido."identidad_id" THEN
      RAISE EXCEPTION 'BE: solo la cuenta que lo pidió corrige su pedido' USING ERRCODE = 'check_violation';
    END IF;
  ELSE
    IF NOT EXISTS (SELECT 1 FROM "rol_administrativo" WHERE "identidad_id" = NEW."actor_id" AND "estado" = 'VIGENTE') THEN
      RAISE EXCEPTION 'BE: un pedido para ser profesional lo resuelve un administrador con su rol vigente' USING ERRCODE = 'check_violation';
    END IF;
    IF NEW."actor_id" = v_pedido."identidad_id" THEN
      RAISE EXCEPTION 'BE: nadie resuelve su propio pedido para ser profesional' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  IF NEW."tipo" = 'HABILITADO' AND NOT EXISTS (SELECT 1 FROM "perfil_profesional" WHERE "identidad_id" = v_pedido."identidad_id") THEN
    RAISE EXCEPTION 'BE: un pedido se da por habilitado con el perfil profesional ya creado' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "resolucion_de_pedido_para_ser_profesional_guardar" BEFORE INSERT ON "resolucion_de_pedido_para_ser_profesional" FOR EACH ROW EXECUTE FUNCTION "be_resolucion_de_pedido_para_ser_profesional_guardar"();
