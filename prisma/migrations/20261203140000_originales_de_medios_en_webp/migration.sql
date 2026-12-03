-- Imágenes en WebP, con cuidado (revisión del comando `a-webp`, 2026-12-02): el JPEG que se reemplaza no se pierde.
-- Migración aditiva: no convierte ni restaura nada por sí misma.
-- 1. `original_de_medio`: los bytes que estaban guardados antes de recodificar, al lado, con la clave «original/<medio>».
--    Uno por recodificación; entra solo si es exactamente lo de antes (el SHA-256 lo calcula la base). No se reescribe; se
--    borra al suprimir el medio (08:451: suprimir borra todos sus bytes) o al deshacer, cuando sus bytes ya volvieron a su
--    lugar.
-- 2. `recodificacion_de_medio.clave_del_original`: dónde quedó el original. Una recodificación nueva no se confirma sin él
--    (se suma al trigger diferido que ya comprobaba el medio y sus bytes). Las de antes quedan con null.
-- 3. `reversion_de_recodificacion`: deshacer una recodificación (comando `a-webp-deshacer`), una vez por medio, de solo
--    agregar. La base deja volver lo guardado de lo nuevo a lo de antes solo con esa fila y solo a lo que dice la
--    recodificación; al confirmar, comprueba que el medio y sus bytes volvieron los dos. La ida queda cerrada para un medio
--    deshecho: no se vuelve a convertir.

-- AlterTable
ALTER TABLE "recodificacion_de_medio" ADD COLUMN     "clave_del_original" TEXT;

-- CreateTable
CREATE TABLE "original_de_medio" (
    "medio_id" UUID NOT NULL,
    "tipo" TEXT NOT NULL,
    "bytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "contenido" BYTEA NOT NULL,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "original_de_medio_pkey" PRIMARY KEY ("medio_id")
);

-- CreateTable
CREATE TABLE "reversion_de_recodificacion" (
    "medio_id" UUID NOT NULL,
    "operador" TEXT NOT NULL,
    "procedencia" JSONB NOT NULL,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reversion_de_recodificacion_pkey" PRIMARY KEY ("medio_id")
);

-- AddForeignKey
ALTER TABLE "original_de_medio" ADD CONSTRAINT "original_de_medio_medio_id_fkey" FOREIGN KEY ("medio_id") REFERENCES "recodificacion_de_medio"("medio_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "reversion_de_recodificacion" ADD CONSTRAINT "reversion_de_recodificacion_medio_id_fkey" FOREIGN KEY ("medio_id") REFERENCES "recodificacion_de_medio"("medio_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- ─── Dónde quedó el original ──────────────────────────────────────────────────────────────────────────────────────────
ALTER TABLE "recodificacion_de_medio" ADD CONSTRAINT "recodificacion_de_medio_clave_del_original" CHECK (
  "clave_del_original" IS NULL OR "clave_del_original" = 'original/' || "medio_id"::text
);

-- Al confirmar: el medio y sus bytes quedaron los dos en lo nuevo (como antes) y, desde ahora, el original quedó al lado.
CREATE OR REPLACE FUNCTION "be_recodificacion_de_medio_completa"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
       SELECT 1 FROM "medio" m JOIN "contenido_de_medio" c ON c."medio_id" = m."id"
        WHERE m."id" = NEW."medio_id"
          AND m."tipo_procesado" = NEW."tipo_nuevo" AND m."bytes_procesados" = NEW."bytes_nuevos"
          AND m."ancho_procesado" = NEW."ancho_nuevo" AND m."alto_procesado" = NEW."alto_nuevo"
          AND m."sha256_procesado" = NEW."sha256_nuevo"
          AND octet_length(c."bytes") = NEW."bytes_nuevos" AND encode(sha256(c."bytes"), 'hex') = NEW."sha256_nuevo") THEN
    RAISE EXCEPTION 'BE: una recodificación deja el medio y sus bytes en lo nuevo, los dos en la misma transacción (imágenes en WebP)' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."clave_del_original" IS NULL OR NOT EXISTS (
       SELECT 1 FROM "original_de_medio" o
        WHERE o."medio_id" = NEW."medio_id" AND o."sha256" = NEW."sha256_anterior" AND o."bytes" = NEW."bytes_anteriores") THEN
    RAISE EXCEPTION 'BE: una recodificación guarda el original al lado, en la misma transacción (imágenes en WebP, con vuelta atrás)' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END $$;

-- ─── El original: lo de antes, exacto; no se reescribe; se borra al suprimir o al deshacer ─────────────────────────────
ALTER TABLE "original_de_medio" ADD CONSTRAINT "original_de_medio_coherente" CHECK (
  "bytes" > 0 AND "sha256" ~ '^[0-9a-f]{64}$' AND char_length("tipo") BETWEEN 1 AND 60
);
CREATE FUNCTION "be_original_de_medio_guardar"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- El SHA-256 y el tamaño los calcula la base: el original es lo que dice la recodificación que había.
    IF NEW."bytes" <> octet_length(NEW."contenido") OR NEW."sha256" <> encode(sha256(NEW."contenido"), 'hex') OR NOT EXISTS (
         SELECT 1 FROM "recodificacion_de_medio" r JOIN "medio" m ON m."id" = r."medio_id"
          WHERE r."medio_id" = NEW."medio_id" AND m."estado" = 'DISPONIBLE'
            AND r."clave_del_original" = 'original/' || NEW."medio_id"::text
            AND r."tipo_anterior" = NEW."tipo" AND r."bytes_anteriores" = NEW."bytes" AND r."sha256_anterior" = NEW."sha256"
            AND NOT EXISTS (SELECT 1 FROM "reversion_de_recodificacion" v WHERE v."medio_id" = r."medio_id")) THEN
      RAISE EXCEPTION 'BE: el original de un medio recodificado es lo que estaba guardado antes (imágenes en WebP)' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'BE: el original de un medio recodificado no se reescribe (imágenes en WebP)' USING ERRCODE = 'restrict_violation';
  END IF;
  -- Se borra con el medio SUPRIMIDO, o deshecha la recodificación con sus bytes ya de vuelta en el medio.
  IF EXISTS (SELECT 1 FROM "medio" WHERE "id" = OLD."medio_id" AND "estado" = 'SUPRIMIDO')
     OR EXISTS (
       SELECT 1 FROM "reversion_de_recodificacion" v JOIN "contenido_de_medio" c ON c."medio_id" = v."medio_id"
        WHERE v."medio_id" = OLD."medio_id" AND encode(sha256(c."bytes"), 'hex') = OLD."sha256") THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'BE: el original de un medio recodificado se borra solo al suprimirlo o al deshacer la recodificación (imágenes en WebP)' USING ERRCODE = 'restrict_violation';
END $$;
CREATE TRIGGER "original_de_medio_guardar" BEFORE INSERT OR UPDATE OR DELETE ON "original_de_medio" FOR EACH ROW EXECUTE FUNCTION "be_original_de_medio_guardar"();
CREATE TRIGGER "original_de_medio_sin_truncate" BEFORE TRUNCATE ON "original_de_medio" FOR EACH STATEMENT EXECUTE FUNCTION "be_solo_agregar"();

-- ─── Deshacer: una vez por medio, desde lo nuevo, con el original al lado ─────────────────────────────────────────────
ALTER TABLE "reversion_de_recodificacion" ADD CONSTRAINT "reversion_de_recodificacion_coherente" CHECK (
  char_length(btrim("operador")) BETWEEN 1 AND 120 AND jsonb_typeof("procedencia") = 'object'
);
CREATE FUNCTION "be_reversion_de_recodificacion_insertar"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- Lo guardado ahora es lo nuevo de la recodificación y el original está al lado.
  IF NOT EXISTS (
       SELECT 1 FROM "recodificacion_de_medio" r
         JOIN "medio" m ON m."id" = r."medio_id"
         JOIN "contenido_de_medio" c ON c."medio_id" = r."medio_id"
         JOIN "original_de_medio" o ON o."medio_id" = r."medio_id"
        WHERE r."medio_id" = NEW."medio_id" AND m."estado" = 'DISPONIBLE'
          AND m."tipo_procesado" = r."tipo_nuevo" AND m."bytes_procesados" = r."bytes_nuevos" AND m."sha256_procesado" = r."sha256_nuevo"
          AND octet_length(c."bytes") = r."bytes_nuevos" AND encode(sha256(c."bytes"), 'hex') = r."sha256_nuevo"
          AND o."sha256" = r."sha256_anterior") THEN
    RAISE EXCEPTION 'BE: deshacer una recodificación parte de lo nuevo, con el original al lado (imágenes en WebP)' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "reversion_de_recodificacion_insertar" BEFORE INSERT ON "reversion_de_recodificacion" FOR EACH ROW EXECUTE FUNCTION "be_reversion_de_recodificacion_insertar"();
CREATE FUNCTION "be_reversion_de_recodificacion_completa"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
       SELECT 1 FROM "recodificacion_de_medio" r
         JOIN "medio" m ON m."id" = r."medio_id"
         JOIN "contenido_de_medio" c ON c."medio_id" = r."medio_id"
        WHERE r."medio_id" = NEW."medio_id"
          AND m."tipo_procesado" = r."tipo_anterior" AND m."bytes_procesados" = r."bytes_anteriores"
          AND m."ancho_procesado" = r."ancho_anterior" AND m."alto_procesado" = r."alto_anterior"
          AND m."sha256_procesado" = r."sha256_anterior"
          AND octet_length(c."bytes") = r."bytes_anteriores" AND encode(sha256(c."bytes"), 'hex') = r."sha256_anterior") THEN
    RAISE EXCEPTION 'BE: deshacer una recodificación deja el medio y sus bytes en lo de antes, los dos en la misma transacción (imágenes en WebP)' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER "reversion_de_recodificacion_completa" AFTER INSERT ON "reversion_de_recodificacion"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION "be_reversion_de_recodificacion_completa"();
CREATE TRIGGER "reversion_de_recodificacion_solo_agregar" BEFORE UPDATE OR DELETE ON "reversion_de_recodificacion" FOR EACH ROW EXECUTE FUNCTION "be_solo_agregar"();
CREATE TRIGGER "reversion_de_recodificacion_sin_truncate" BEFORE TRUNCATE ON "reversion_de_recodificacion" FOR EACH STATEMENT EXECUTE FUNCTION "be_solo_agregar"();

-- ─── Medio: la ida (sin reversión) y la vuelta (con su reversión), solo para lo guardado ──────────────────────────────
CREATE OR REPLACE FUNCTION "be_medio_guardar"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW."estado" <> 'PENDIENTE' OR NEW."momento_de_subida" IS NOT NULL OR NEW."sha256_original" IS NOT NULL OR NEW."sha256_procesado" IS NOT NULL THEN
      RAISE EXCEPTION 'BE: un medio nace PENDIENTE, sin bytes (DL-120)' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'BE: un medio no se elimina: suprimirlo borra los bytes y deja el registro (08:451)' USING ERRCODE = 'restrict_violation';
  END IF;
  IF (NEW."id", NEW."propietario_id", NEW."finalidad", NEW."procedencia_de_imagen", NEW."autoria", NEW."tipo_declarado", NEW."bytes_declarados",
      NEW."procedencia", NEW."momento_de_registro")
     IS DISTINCT FROM (OLD."id", OLD."propietario_id", OLD."finalidad", OLD."procedencia_de_imagen", OLD."autoria", OLD."tipo_declarado", OLD."bytes_declarados",
      OLD."procedencia", OLD."momento_de_registro") THEN
    RAISE EXCEPTION 'BE: el medio conserva su propietario, su finalidad y lo declarado (DL-120)' USING ERRCODE = 'restrict_violation';
  END IF;
  IF OLD."estado" = 'PENDIENTE' AND NEW."estado" = 'DISPONIBLE' THEN
    RETURN NEW;
  END IF;
  IF OLD."estado" IN ('PENDIENTE', 'DISPONIBLE') AND NEW."estado" = 'SUPRIMIDO' THEN
    -- Suprimir no reescribe lo recibido ni lo guardado: marca el estado, el momento y el motivo.
    IF (NEW."tipo_original", NEW."bytes_originales", NEW."ancho_original", NEW."alto_original", NEW."sha256_original", NEW."tipo_procesado",
        NEW."bytes_procesados", NEW."ancho_procesado", NEW."alto_procesado", NEW."sha256_procesado", NEW."momento_de_subida")
       IS DISTINCT FROM (OLD."tipo_original", OLD."bytes_originales", OLD."ancho_original", OLD."alto_original", OLD."sha256_original", OLD."tipo_procesado",
        OLD."bytes_procesados", OLD."ancho_procesado", OLD."alto_procesado", OLD."sha256_procesado", OLD."momento_de_subida") THEN
      RAISE EXCEPTION 'BE: suprimir un medio no reescribe sus metadatos (08:451)' USING ERRCODE = 'restrict_violation';
    END IF;
    RETURN NEW;
  END IF;
  -- Imágenes en WebP: lo guardado cambia solo con su recodificación. La ida, de lo de antes a lo nuevo, mientras no se
  -- deshizo; la vuelta, de lo nuevo a lo de antes, con su reversión. Lo recibido, la subida y la supresión no cambian.
  IF OLD."estado" = 'DISPONIBLE' AND NEW."estado" = 'DISPONIBLE'
     AND (NEW."tipo_original", NEW."bytes_originales", NEW."ancho_original", NEW."alto_original", NEW."sha256_original", NEW."momento_de_subida",
          NEW."momento_de_supresion", NEW."motivo_de_supresion")
         IS NOT DISTINCT FROM (OLD."tipo_original", OLD."bytes_originales", OLD."ancho_original", OLD."alto_original", OLD."sha256_original", OLD."momento_de_subida",
          OLD."momento_de_supresion", OLD."motivo_de_supresion") THEN
    IF EXISTS (
         SELECT 1 FROM "recodificacion_de_medio" r
          WHERE r."medio_id" = OLD."id"
            AND NOT EXISTS (SELECT 1 FROM "reversion_de_recodificacion" v WHERE v."medio_id" = r."medio_id")
            AND r."tipo_anterior" = OLD."tipo_procesado" AND r."bytes_anteriores" = OLD."bytes_procesados" AND r."ancho_anterior" = OLD."ancho_procesado"
            AND r."alto_anterior" = OLD."alto_procesado" AND r."sha256_anterior" = OLD."sha256_procesado"
            AND r."tipo_nuevo" = NEW."tipo_procesado" AND r."bytes_nuevos" = NEW."bytes_procesados" AND r."ancho_nuevo" = NEW."ancho_procesado"
            AND r."alto_nuevo" = NEW."alto_procesado" AND r."sha256_nuevo" = NEW."sha256_procesado") THEN
      RETURN NEW;
    END IF;
    IF EXISTS (
         SELECT 1 FROM "recodificacion_de_medio" r JOIN "reversion_de_recodificacion" v ON v."medio_id" = r."medio_id"
          WHERE r."medio_id" = OLD."id"
            AND r."tipo_nuevo" = OLD."tipo_procesado" AND r."bytes_nuevos" = OLD."bytes_procesados" AND r."ancho_nuevo" = OLD."ancho_procesado"
            AND r."alto_nuevo" = OLD."alto_procesado" AND r."sha256_nuevo" = OLD."sha256_procesado"
            AND r."tipo_anterior" = NEW."tipo_procesado" AND r."bytes_anteriores" = NEW."bytes_procesados" AND r."ancho_anterior" = NEW."ancho_procesado"
            AND r."alto_anterior" = NEW."alto_procesado" AND r."sha256_anterior" = NEW."sha256_procesado") THEN
      RETURN NEW;
    END IF;
  END IF;
  RAISE EXCEPTION 'BE: TRANSICION_NO_DECLARADA en medio % -> % (DL-120)', OLD."estado", NEW."estado" USING ERRCODE = 'check_violation';
END $$;

-- Los bytes: se guardan una vez, al subir un medio PENDIENTE; se reescriben solo con su recodificación (la ida, mientras
-- no se deshizo) o con su reversión (la vuelta), con los SHA-256 calculados acá; se borran solo con el medio SUPRIMIDO.
CREATE OR REPLACE FUNCTION "be_contenido_de_medio_guardar"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NOT EXISTS (SELECT 1 FROM "medio" WHERE "id" = NEW."medio_id" AND "estado" = 'PENDIENTE') THEN
      RAISE EXCEPTION 'BE: los bytes de un medio se guardan una vez, al subirlo (DL-120)' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NEW."medio_id" = OLD."medio_id" AND NEW."momento_de_registro" = OLD."momento_de_registro" AND (
         EXISTS (
           SELECT 1 FROM "recodificacion_de_medio" r JOIN "medio" m ON m."id" = r."medio_id"
            WHERE r."medio_id" = OLD."medio_id" AND m."estado" = 'DISPONIBLE'
              AND NOT EXISTS (SELECT 1 FROM "reversion_de_recodificacion" v WHERE v."medio_id" = r."medio_id")
              AND r."sha256_anterior" = encode(sha256(OLD."bytes"), 'hex')
              AND r."sha256_nuevo" = encode(sha256(NEW."bytes"), 'hex') AND r."bytes_nuevos" = octet_length(NEW."bytes"))
         OR EXISTS (
           SELECT 1 FROM "recodificacion_de_medio" r
             JOIN "reversion_de_recodificacion" v ON v."medio_id" = r."medio_id"
             JOIN "medio" m ON m."id" = r."medio_id"
            WHERE r."medio_id" = OLD."medio_id" AND m."estado" = 'DISPONIBLE'
              AND r."sha256_nuevo" = encode(sha256(OLD."bytes"), 'hex')
              AND r."sha256_anterior" = encode(sha256(NEW."bytes"), 'hex') AND r."bytes_anteriores" = octet_length(NEW."bytes"))) THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'BE: los bytes de un medio no se reescriben (DL-120)' USING ERRCODE = 'restrict_violation';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM "medio" WHERE "id" = OLD."medio_id" AND "estado" = 'SUPRIMIDO') THEN
    RAISE EXCEPTION 'BE: los bytes de un medio se borran solo al suprimirlo (08:451)' USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN OLD;
END $$;
