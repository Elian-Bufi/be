-- DL-262: las claves de conexión. Un asistente entra con una clave, que se cambia por una sesión corta de una clase nueva
-- (CONEXION), limitada al catálogo y a las plantillas propias. Todo es aditivo: dos valores de enumeración, un tipo, dos tablas y la guarda de
-- la sesión, que trata a la clase nueva como a la común. La clave no se guarda: solo su huella SHA-256.

ALTER TYPE "ClaseDeSesion" ADD VALUE 'CONEXION';
ALTER TYPE "MotivoDeRevocacionDeSesion" ADD VALUE 'CLAVE_DE_CONEXION_QUITADA';

-- CreateEnum
CREATE TYPE "AlcanceDeClaveDeConexion" AS ENUM ('CONSULTA', 'CONSULTA_Y_GUARDA');

-- CreateTable
CREATE TABLE "clave_de_conexion" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "identidad_id" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "huella" TEXT NOT NULL,
    "terminacion" TEXT NOT NULL,
    "alcance" "AlcanceDeClaveDeConexion" NOT NULL,
    "vence_en" TIMESTAMPTZ(3) NOT NULL,
    "momento_de_revocacion" TIMESTAMPTZ(3),
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clave_de_conexion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sesion_de_conexion" (
    "sesion_id" UUID NOT NULL,
    "clave_id" UUID NOT NULL,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sesion_de_conexion_pkey" PRIMARY KEY ("sesion_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "clave_de_conexion_huella_key" ON "clave_de_conexion"("huella");

-- CreateIndex
CREATE INDEX "clave_de_conexion_identidad_id_idx" ON "clave_de_conexion"("identidad_id");

-- CreateIndex
CREATE INDEX "sesion_de_conexion_clave_id_momento_de_registro_idx" ON "sesion_de_conexion"("clave_id", "momento_de_registro");

-- AddForeignKey
ALTER TABLE "clave_de_conexion" ADD CONSTRAINT "clave_de_conexion_identidad_id_fkey" FOREIGN KEY ("identidad_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "sesion_de_conexion" ADD CONSTRAINT "sesion_de_conexion_sesion_id_fkey" FOREIGN KEY ("sesion_id") REFERENCES "sesion"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "sesion_de_conexion" ADD CONSTRAINT "sesion_de_conexion_clave_id_fkey" FOREIGN KEY ("clave_id") REFERENCES "clave_de_conexion"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE "clave_de_conexion" ADD CONSTRAINT "clave_de_conexion_huella_sha256" CHECK ("huella" ~ '^[0-9a-f]{64}$');
ALTER TABLE "clave_de_conexion" ADD CONSTRAINT "clave_de_conexion_nombre_con_texto" CHECK (btrim("nombre") <> '' AND char_length("nombre") <= 40);
ALTER TABLE "clave_de_conexion" ADD CONSTRAINT "clave_de_conexion_terminacion_de_cuatro" CHECK (char_length("terminacion") = 4);

-- Una clave solo se puede quitar, una vez: ni sus datos cambian, ni vuelve a servir, ni se borra.
CREATE FUNCTION "be_clave_de_conexion_guardar"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'BE: una clave de conexión no se elimina (historia)' USING ERRCODE = 'restrict_violation';
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW."momento_de_revocacion" IS NOT NULL THEN
      RAISE EXCEPTION 'BE: una clave de conexión nace vigente' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF (NEW."id", NEW."identidad_id", NEW."nombre", NEW."huella", NEW."terminacion", NEW."alcance", NEW."vence_en", NEW."momento_de_registro")
     IS DISTINCT FROM (OLD."id", OLD."identidad_id", OLD."nombre", OLD."huella", OLD."terminacion", OLD."alcance", OLD."vence_en", OLD."momento_de_registro")
     OR OLD."momento_de_revocacion" IS NOT NULL OR NEW."momento_de_revocacion" IS NULL THEN
    RAISE EXCEPTION 'BE: de una clave de conexión solo se registra que se quitó' USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "clave_de_conexion_guardar" BEFORE INSERT OR UPDATE OR DELETE ON "clave_de_conexion" FOR EACH ROW EXECUTE FUNCTION "be_clave_de_conexion_guardar"();
CREATE TRIGGER "clave_de_conexion_sin_truncate" BEFORE TRUNCATE ON "clave_de_conexion" FOR EACH STATEMENT EXECUTE FUNCTION "be_solo_agregar"();

-- Con qué clave se abrió cada sesión: solo se agrega, y solo para una sesión de conexión de la misma identidad con una clave que vale.
CREATE FUNCTION "be_sesion_de_conexion_validar"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM "sesion" s JOIN "clave_de_conexion" c ON c."id" = NEW."clave_id" AND c."identidad_id" = s."identidad_id"
     WHERE s."id" = NEW."sesion_id" AND s."clase"::text = 'CONEXION' AND c."momento_de_revocacion" IS NULL AND c."vence_en" > s."momento_de_ocurrencia"
  ) THEN
    RAISE EXCEPTION 'BE: esa clave no abre esa sesión' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "sesion_de_conexion_validar" BEFORE INSERT ON "sesion_de_conexion" FOR EACH ROW EXECUTE FUNCTION "be_sesion_de_conexion_validar"();
CREATE TRIGGER "sesion_de_conexion_solo_agregar" BEFORE UPDATE OR DELETE ON "sesion_de_conexion" FOR EACH ROW EXECUTE FUNCTION "be_solo_agregar"();
CREATE TRIGGER "sesion_de_conexion_sin_truncate" BEFORE TRUNCATE ON "sesion_de_conexion" FOR EACH STATEMENT EXECUTE FUNCTION "be_solo_agregar"();

-- La guarda de la sesión, igual que en 20261025120100, salvo que una identidad administrativa tampoco abre sesiones de conexión.
CREATE OR REPLACE FUNCTION "be_sesion_guardar"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW."estado" <> 'ACTIVA' THEN
      RAISE EXCEPTION 'BE: una sesión nace ACTIVA' USING ERRCODE = 'check_violation';
    END IF;
    IF NEW."clase" = 'ADMINISTRATIVA' AND NOT EXISTS (SELECT 1 FROM "rol_administrativo" WHERE "identidad_id" = NEW."identidad_id" AND "estado" = 'VIGENTE') THEN
      RAISE EXCEPTION 'BE: una sesión administrativa exige un rol administrativo vigente' USING ERRCODE = 'check_violation';
    END IF;
    IF NEW."clase" <> 'ADMINISTRATIVA' AND EXISTS (SELECT 1 FROM "rol_administrativo" WHERE "identidad_id" = NEW."identidad_id" AND "estado" = 'VIGENTE') THEN
      RAISE EXCEPTION 'BE: una identidad administrativa no abre sesiones comunes' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'BE: una sesión no se elimina (historia)' USING ERRCODE = 'restrict_violation';
  END IF;
  IF (NEW."id", NEW."identidad_id", NEW."superficie", NEW."momento_de_ocurrencia", NEW."momento_de_registro", NEW."expira_en", NEW."version_de_control", NEW."clase")
     IS DISTINCT FROM (OLD."id", OLD."identidad_id", OLD."superficie", OLD."momento_de_ocurrencia", OLD."momento_de_registro", OLD."expira_en", OLD."version_de_control", OLD."clase") THEN
    RAISE EXCEPTION 'BE: los datos de emisión de una sesión son inmutables' USING ERRCODE = 'restrict_violation';
  END IF;
  IF NOT (OLD."estado" = 'ACTIVA' AND NEW."estado" IN ('FINALIZADA', 'REVOCADA')) THEN
    RAISE EXCEPTION 'BE: TRANSICION_NO_DECLARADA en sesión (% -> %)', OLD."estado", NEW."estado" USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
