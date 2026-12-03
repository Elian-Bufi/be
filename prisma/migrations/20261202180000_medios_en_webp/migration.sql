-- Imágenes en WebP (pedido de Dirección del 2026-12-02: «todas las imágenes de BE en WebP, para que pesen menos, sin que
-- se vean peor»). Migración aditiva: no convierte nada por sí misma (las migraciones corren en el despliegue, sin sharp).
-- 1. `recodificacion_de_medio`: el rastro de un medio de antes que pasa de JPEG a WebP con el comando
--    `medios/comando-de-medios.ts a-webp`. Una fila por medio (la clave es el medio), de solo agregar, con lo que estaba
--    guardado y lo que quedó.
-- 2. La base deja reescribir los bytes y los datos de lo guardado de un medio DISPONIBLE solo con esa fila y solo con sus
--    mismos valores: el SHA-256 de los bytes de antes y de los de después lo calcula la base. Lo declarado, lo recibido
--    (el SHA-256 de la subida, que identifica una subida repetida y la huella de una receta), el estado y los momentos no
--    cambian. Sin la fila, todo sigue como en DL-120: los bytes no se reescriben. Al confirmar, la base comprueba que el
--    medio y sus bytes quedaron los dos en lo nuevo (un trigger diferido): no hay conversión a medias.
-- 3. La miniatura WebP de 400 px deja de ser solo de la imagen de una receta: la foto de una comida y la imagen de un
--    ejercicio también la tienen. La grande sigue siendo solo de la imagen de una receta.

-- CreateTable
CREATE TABLE "recodificacion_de_medio" (
    "medio_id" UUID NOT NULL,
    "tipo_anterior" TEXT NOT NULL,
    "bytes_anteriores" INTEGER NOT NULL,
    "ancho_anterior" INTEGER NOT NULL,
    "alto_anterior" INTEGER NOT NULL,
    "sha256_anterior" TEXT NOT NULL,
    "tipo_nuevo" TEXT NOT NULL,
    "bytes_nuevos" INTEGER NOT NULL,
    "ancho_nuevo" INTEGER NOT NULL,
    "alto_nuevo" INTEGER NOT NULL,
    "sha256_nuevo" TEXT NOT NULL,
    "operador" TEXT NOT NULL,
    "procedencia" JSONB NOT NULL,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recodificacion_de_medio_pkey" PRIMARY KEY ("medio_id")
);

-- AddForeignKey
ALTER TABLE "recodificacion_de_medio" ADD CONSTRAINT "recodificacion_de_medio_medio_id_fkey" FOREIGN KEY ("medio_id") REFERENCES "medio"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- ─── La recodificación: de JPEG a WebP, una vez, con lo que estaba guardado de verdad ─────────────────────────────────
ALTER TABLE "recodificacion_de_medio" ADD CONSTRAINT "recodificacion_de_medio_coherente" CHECK (
  "tipo_anterior" = 'image/jpeg' AND "tipo_nuevo" = 'image/webp'
  AND "bytes_anteriores" > 0 AND "bytes_nuevos" > 0 AND "ancho_anterior" > 0 AND "alto_anterior" > 0 AND "ancho_nuevo" > 0 AND "alto_nuevo" > 0
  AND "sha256_anterior" ~ '^[0-9a-f]{64}$' AND "sha256_nuevo" ~ '^[0-9a-f]{64}$' AND "sha256_anterior" <> "sha256_nuevo"
  AND char_length(btrim("operador")) BETWEEN 1 AND 120
  AND jsonb_typeof("procedencia") = 'object'
);
CREATE FUNCTION "be_recodificacion_de_medio_insertar"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- Lo de antes es lo que está guardado ahora mismo: los datos del medio y el SHA-256 de sus bytes, calculado acá.
  IF NOT EXISTS (
       SELECT 1 FROM "medio" m JOIN "contenido_de_medio" c ON c."medio_id" = m."id"
        WHERE m."id" = NEW."medio_id" AND m."estado" = 'DISPONIBLE'
          AND m."tipo_procesado" = NEW."tipo_anterior" AND m."bytes_procesados" = NEW."bytes_anteriores"
          AND m."ancho_procesado" = NEW."ancho_anterior" AND m."alto_procesado" = NEW."alto_anterior"
          AND m."sha256_procesado" = NEW."sha256_anterior"
          AND octet_length(c."bytes") = NEW."bytes_anteriores" AND encode(sha256(c."bytes"), 'hex') = NEW."sha256_anterior") THEN
    RAISE EXCEPTION 'BE: una recodificación parte de lo que está guardado en un medio DISPONIBLE (imágenes en WebP)' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "recodificacion_de_medio_insertar" BEFORE INSERT ON "recodificacion_de_medio" FOR EACH ROW EXECUTE FUNCTION "be_recodificacion_de_medio_insertar"();
-- Al confirmar, el medio y sus bytes quedaron los dos en lo nuevo: una transacción que reescribe solo uno (o ninguno) se
-- rechaza entera. Sin esto, un medio podía decir WebP con los bytes en JPEG (o al revés) y, como la recodificación es una
-- por medio y de solo agregar, no habría forma de repararlo.
CREATE FUNCTION "be_recodificacion_de_medio_completa"() RETURNS trigger LANGUAGE plpgsql AS $$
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
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER "recodificacion_de_medio_completa" AFTER INSERT ON "recodificacion_de_medio"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION "be_recodificacion_de_medio_completa"();
CREATE TRIGGER "recodificacion_de_medio_solo_agregar" BEFORE UPDATE OR DELETE ON "recodificacion_de_medio" FOR EACH ROW EXECUTE FUNCTION "be_solo_agregar"();
CREATE TRIGGER "recodificacion_de_medio_sin_truncate" BEFORE TRUNCATE ON "recodificacion_de_medio" FOR EACH STATEMENT EXECUTE FUNCTION "be_solo_agregar"();

-- ─── Medio: la transición declarada DISPONIBLE → DISPONIBLE, solo para lo guardado y solo con su recodificación ────────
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
  -- Imágenes en WebP: lo guardado cambia de JPEG a WebP solo con su recodificación, que dice lo de antes y lo de después.
  -- Lo recibido, el momento de la subida y la supresión no cambian.
  IF OLD."estado" = 'DISPONIBLE' AND NEW."estado" = 'DISPONIBLE'
     AND (NEW."tipo_original", NEW."bytes_originales", NEW."ancho_original", NEW."alto_original", NEW."sha256_original", NEW."momento_de_subida",
          NEW."momento_de_supresion", NEW."motivo_de_supresion")
         IS NOT DISTINCT FROM (OLD."tipo_original", OLD."bytes_originales", OLD."ancho_original", OLD."alto_original", OLD."sha256_original", OLD."momento_de_subida",
          OLD."momento_de_supresion", OLD."motivo_de_supresion")
     AND EXISTS (
       SELECT 1 FROM "recodificacion_de_medio" r
        WHERE r."medio_id" = OLD."id"
          AND r."tipo_anterior" = OLD."tipo_procesado" AND r."bytes_anteriores" = OLD."bytes_procesados" AND r."ancho_anterior" = OLD."ancho_procesado"
          AND r."alto_anterior" = OLD."alto_procesado" AND r."sha256_anterior" = OLD."sha256_procesado"
          AND r."tipo_nuevo" = NEW."tipo_procesado" AND r."bytes_nuevos" = NEW."bytes_procesados" AND r."ancho_nuevo" = NEW."ancho_procesado"
          AND r."alto_nuevo" = NEW."alto_procesado" AND r."sha256_nuevo" = NEW."sha256_procesado") THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'BE: TRANSICION_NO_DECLARADA en medio % -> % (DL-120)', OLD."estado", NEW."estado" USING ERRCODE = 'check_violation';
END $$;

-- Los bytes se guardan una vez, al subir un medio PENDIENTE; no se reescriben salvo con su recodificación (los SHA-256
-- de antes y de después los calcula la base); se borran solo con el medio SUPRIMIDO.
CREATE OR REPLACE FUNCTION "be_contenido_de_medio_guardar"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NOT EXISTS (SELECT 1 FROM "medio" WHERE "id" = NEW."medio_id" AND "estado" = 'PENDIENTE') THEN
      RAISE EXCEPTION 'BE: los bytes de un medio se guardan una vez, al subirlo (DL-120)' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NEW."medio_id" = OLD."medio_id" AND NEW."momento_de_registro" = OLD."momento_de_registro" AND EXISTS (
         SELECT 1 FROM "recodificacion_de_medio" r JOIN "medio" m ON m."id" = r."medio_id"
          WHERE r."medio_id" = OLD."medio_id" AND m."estado" = 'DISPONIBLE'
            AND r."sha256_anterior" = encode(sha256(OLD."bytes"), 'hex')
            AND r."sha256_nuevo" = encode(sha256(NEW."bytes"), 'hex') AND r."bytes_nuevos" = octet_length(NEW."bytes")) THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'BE: los bytes de un medio no se reescriben (DL-120)' USING ERRCODE = 'restrict_violation';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM "medio" WHERE "id" = OLD."medio_id" AND "estado" = 'SUPRIMIDO') THEN
    RAISE EXCEPTION 'BE: los bytes de un medio se borran solo al suprimirlo (08:451)' USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN OLD;
END $$;

-- ─── La miniatura, de cualquier medio; la grande, solo de la imagen de una receta ─────────────────────────────────────
CREATE OR REPLACE FUNCTION "be_variante_de_medio_guardar"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NOT EXISTS (SELECT 1 FROM "medio" WHERE "id" = NEW."medio_id" AND "estado" IN ('PENDIENTE', 'DISPONIBLE')
                     AND (NEW."variante" = 'MINIATURA' OR "finalidad" = 'RECETA_REFERENCIA')) THEN
      RAISE EXCEPTION 'BE: la miniatura es de un medio que no se suprimió, y la grande, de la imagen de una receta (DL-191; imágenes en WebP)' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'BE: una variante de un medio no se reescribe (DL-191)' USING ERRCODE = 'restrict_violation';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM "medio" WHERE "id" = OLD."medio_id" AND "estado" = 'SUPRIMIDO') THEN
    RAISE EXCEPTION 'BE: las variantes de un medio se borran solo al suprimirlo (08:451)' USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN OLD;
END $$;
