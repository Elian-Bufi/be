-- DL-235 (a ratificar; Dirección aprobó la función el 2026-12-07 para la defensa del 18/12): las fotos de chequeo.
-- Migración aditiva: dos enumeraciones y tres tablas nuevas, un CHECK nuevo sobre `medio` y la versión de texto del permiso;
-- no cambia nada que ya exista.
-- - `chequeo_corporal`: un chequeo de la persona, con su fecha. Solo se agrega; borrarlo deja la fila con su momento de
--   supresión, después de suprimir todas sus fotos.
-- - `foto_de_chequeo`: una foto de un chequeo (frente, perfil o espalda), un medio de finalidad FOTO_DE_CHEQUEO del mismo
--   dueño. Borrarla suprime el medio (se borran sus bytes) y deja esta fila con su momento de supresión: una revisión que la
--   citó dice «foto retirada».
-- - `autorizacion_de_fotos_de_chequeo`: «Compartir mis fotos de chequeo con un profesional», el permiso propio de las fotos,
--   por persona y por profesional, aparte de A3, de B2 y de todo lo demás que se comparte (DL-176). Cada cambio es una fila
--   nueva que sucede a la anterior del mismo par; la ACTIVA guarda el texto aceptado y su hash (08 §12.2).
-- Quién las ve lo decide la API con el PDP (API-FCH-05 y 06): el permiso tiene que estar ACTIVO y el PDP tiene que dejar al
-- profesional en algún área (aceptado, ni en pausa ni terminado, con su B2 y el A3 de la persona).
-- Garantías en la base, aunque el código se equivoque:
--   - el permiso solo se agrega, también frente a TRUNCATE (08 §29); el chequeo y la foto no se eliminan ni se reescriben:
--     solo se les pone, una vez, el momento de supresión;
--   - una foto suprimida tiene su medio SUPRIMIDO (sin bytes), y un chequeo suprimido no tiene fotos sin suprimir;
--   - una foto es un medio FOTO_DE_CHEQUEO, disponible al agregarla, de la misma persona que el chequeo, y una sola vez;
--   - el permiso lo da y lo retira la persona, a un profesional con quien tiene un vínculo; las versiones de un par van de a
--     una, sin huecos ni bifurcaciones, y la ACTIVA acepta una versión del texto de su tipo, con su hash.
-- Datos sintéticos en `test`. Con personas reales, después de la ratificación de Dirección y de la revisión legal: el texto
-- es una propuesta (VERSIONES_PROPUESTAS) y la función sale apagada (`BE_FOTOS_DE_CHEQUEO`).

-- 1. La versión de texto del permiso, generada desde @be/domain (`node scripts/generar-sql-catalogo-de-textos.cjs --ids
--    fotos-de-chequeo-2026-12-propuesta`). La ratificada entra como sucesora, con otro id, y no hereda aceptaciones
--    (09 §31.2.6).
-- Catálogo de textos versionados (08 §12.2; DEUDA_LEGAJO DL-028). Generado desde @be/domain.
INSERT INTO "version_de_texto" ("id", "tipo", "titulo", "finalidad", "texto", "hash", "vigente_desde") VALUES ('fotos-de-chequeo-2026-12-propuesta', 'FOTOS_DE_CHEQUEO_COMPARTIDAS', $be_texto$Compartir mis fotos de chequeo con un profesional$be_texto$, 'COMPARTIR_FOTOS_DE_CHEQUEO_CON_UN_PROFESIONAL', $be_texto$Compartir mis fotos de chequeo con un profesional — versión propuesta 2026-12

Texto de demostración para el trabajo final BE. No es un texto legal ni se aplica a datos reales.

Texto propuesto, pendiente de validación jurídica y a ratificar por Dirección.

Qué compartís: tus fotos de chequeo, las que sacás o subís en «Fotos de chequeo» (de frente, de perfil y de espalda), con la fecha de cada chequeo. Son imágenes de tu cuerpo: por eso este permiso va aparte de todo lo demás y nunca viene marcado.

Con quién: solo con el profesional que elegís acá, mientras su vínculo con vos esté vigente y su acceso esté autorizado. Cada profesional necesita su propio permiso: compartirlas con uno no las comparte con otro. Si el vínculo se pausa o termina, deja de verlas.

Para qué: para que compare cómo cambia tu cuerpo entre dos fechas y te lo explique, por ejemplo en una revisión.

Cómo se cuidan: se guardan en privado. Cada vez que tu profesional abre una foto, la ve por un enlace que vence a los 15 minutos, y queda registrado. Las fotos nunca van en los avisos del teléfono ni en el correo, y nunca se mandan a ninguna inteligencia artificial.

Podés dejar de compartirlas cuando quieras, desde «Quién ve qué»: tu profesional deja de verlas en ese momento. También podés borrar una foto o un chequeo entero: se borra el archivo de verdad, y donde tu profesional la había usado queda «foto retirada». Dejar de compartir o borrar no deshace lo que tu profesional ya vio. Si cerrás tu cuenta, tus fotos se borran.

Aceptar esta versión no acepta versiones futuras.$be_texto$, '724edf772920413596a96e472d17d8dc049dc2a3ff7d41f63200665cee9f7fbd', '2026-12-07T00:00:00.000Z');

-- 2. Las enumeraciones, las tablas, los índices y las claves foráneas, generados desde prisma/schema.prisma con
--    `prisma migrate diff`.
-- CreateEnum
CREATE TYPE "PoseDeChequeo" AS ENUM ('FRENTE', 'PERFIL', 'ESPALDA');

-- CreateEnum
CREATE TYPE "EstadoDeAutorizacionDeFotos" AS ENUM ('ACTIVA', 'RETIRADA');

-- CreateTable
CREATE TABLE "chequeo_corporal" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "asesorado_id" UUID NOT NULL,
    "fecha" DATE NOT NULL,
    "procedencia" JSONB NOT NULL,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "momento_de_supresion" TIMESTAMPTZ(3),

    CONSTRAINT "chequeo_corporal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "foto_de_chequeo" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "chequeo_id" UUID NOT NULL,
    "pose" "PoseDeChequeo" NOT NULL,
    "medio_id" UUID NOT NULL,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "momento_de_supresion" TIMESTAMPTZ(3),

    CONSTRAINT "foto_de_chequeo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "autorizacion_de_fotos_de_chequeo" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "asesorado_id" UUID NOT NULL,
    "profesional_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "predecesora_id" UUID,
    "estado" "EstadoDeAutorizacionDeFotos" NOT NULL,
    "version_de_texto_id" TEXT,
    "hash_del_texto" TEXT,
    "actor_id" UUID NOT NULL,
    "procedencia" JSONB NOT NULL,
    "momento_de_ocurrencia" TIMESTAMPTZ(3) NOT NULL,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "autorizacion_de_fotos_de_chequeo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "chequeo_corporal_asesorado_id_fecha_idx" ON "chequeo_corporal"("asesorado_id", "fecha");

-- CreateIndex
CREATE UNIQUE INDEX "foto_de_chequeo_medio_id_key" ON "foto_de_chequeo"("medio_id");

-- CreateIndex
CREATE UNIQUE INDEX "foto_de_chequeo_chequeo_id_pose_key" ON "foto_de_chequeo"("chequeo_id", "pose");

-- CreateIndex
CREATE UNIQUE INDEX "autorizacion_de_fotos_de_chequeo_predecesora_id_key" ON "autorizacion_de_fotos_de_chequeo"("predecesora_id");

-- CreateIndex
CREATE INDEX "autorizacion_de_fotos_de_chequeo_profesional_id_idx" ON "autorizacion_de_fotos_de_chequeo"("profesional_id");

-- CreateIndex
CREATE INDEX "autorizacion_de_fotos_de_chequeo_version_de_texto_id_idx" ON "autorizacion_de_fotos_de_chequeo"("version_de_texto_id");

-- CreateIndex
CREATE UNIQUE INDEX "autorizacion_de_fotos_par_version_key" ON "autorizacion_de_fotos_de_chequeo"("asesorado_id", "profesional_id", "version");

-- AddForeignKey
ALTER TABLE "chequeo_corporal" ADD CONSTRAINT "chequeo_corporal_asesorado_id_fkey" FOREIGN KEY ("asesorado_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "foto_de_chequeo" ADD CONSTRAINT "foto_de_chequeo_chequeo_id_fkey" FOREIGN KEY ("chequeo_id") REFERENCES "chequeo_corporal"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "foto_de_chequeo" ADD CONSTRAINT "foto_de_chequeo_medio_id_fkey" FOREIGN KEY ("medio_id") REFERENCES "medio"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "autorizacion_de_fotos_de_chequeo" ADD CONSTRAINT "autorizacion_de_fotos_de_chequeo_asesorado_id_fkey" FOREIGN KEY ("asesorado_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "autorizacion_de_fotos_de_chequeo" ADD CONSTRAINT "autorizacion_de_fotos_de_chequeo_profesional_id_fkey" FOREIGN KEY ("profesional_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "autorizacion_de_fotos_de_chequeo" ADD CONSTRAINT "autorizacion_de_fotos_de_chequeo_predecesora_id_fkey" FOREIGN KEY ("predecesora_id") REFERENCES "autorizacion_de_fotos_de_chequeo"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "autorizacion_de_fotos_de_chequeo" ADD CONSTRAINT "autorizacion_de_fotos_de_chequeo_version_de_texto_id_fkey" FOREIGN KEY ("version_de_texto_id") REFERENCES "version_de_texto"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;


-- ─── 3. El medio de una foto de chequeo ──────────────────────────────────────────────────────────────────────────────
-- La aporta la persona y no lleva autoría: no es un recurso didáctico ni una imagen generada (como la foto de perfil).
ALTER TABLE "medio" ADD CONSTRAINT "medio_foto_de_chequeo_de_la_persona"
  CHECK ("finalidad" <> 'FOTO_DE_CHEQUEO' OR ("procedencia_de_imagen" = 'APORTADA_POR_LA_PERSONA' AND "autoria" IS NULL));

-- ─── 4. La forma de cada fila ───────────────────────────────────────────────────────────────────────────────────────
ALTER TABLE "chequeo_corporal" ADD CONSTRAINT "chequeo_corporal_procedencia_es_objeto" CHECK (COALESCE(jsonb_typeof("procedencia") = 'object', FALSE));
ALTER TABLE "chequeo_corporal" ADD CONSTRAINT "chequeo_corporal_supresion_despues_del_registro" CHECK ("momento_de_supresion" IS NULL OR "momento_de_supresion" >= "momento_de_registro");
ALTER TABLE "foto_de_chequeo" ADD CONSTRAINT "foto_de_chequeo_supresion_despues_del_registro" CHECK ("momento_de_supresion" IS NULL OR "momento_de_supresion" >= "momento_de_registro");

ALTER TABLE "autorizacion_de_fotos_de_chequeo" ADD CONSTRAINT "autorizacion_de_fotos_version_positiva" CHECK ("version" >= 1);
ALTER TABLE "autorizacion_de_fotos_de_chequeo" ADD CONSTRAINT "autorizacion_de_fotos_primera_sin_predecesora" CHECK (("version" = 1) = ("predecesora_id" IS NULL));
ALTER TABLE "autorizacion_de_fotos_de_chequeo" ADD CONSTRAINT "autorizacion_de_fotos_texto_solo_al_darla" CHECK (
  ("estado" = 'ACTIVA') = ("version_de_texto_id" IS NOT NULL) AND ("estado" = 'ACTIVA') = ("hash_del_texto" IS NOT NULL));
ALTER TABLE "autorizacion_de_fotos_de_chequeo" ADD CONSTRAINT "autorizacion_de_fotos_la_da_la_persona" CHECK ("actor_id" = "asesorado_id");
ALTER TABLE "autorizacion_de_fotos_de_chequeo" ADD CONSTRAINT "autorizacion_de_fotos_a_otra_identidad" CHECK ("profesional_id" <> "asesorado_id");
ALTER TABLE "autorizacion_de_fotos_de_chequeo" ADD CONSTRAINT "autorizacion_de_fotos_procedencia_es_objeto" CHECK (COALESCE(jsonb_typeof("procedencia") = 'object', FALSE));

-- ─── 5. El permiso solo se agrega (08 §29) ──────────────────────────────────────────────────────────────────────────
CREATE TRIGGER "autorizacion_de_fotos_de_chequeo_solo_agregar" BEFORE UPDATE OR DELETE ON "autorizacion_de_fotos_de_chequeo" FOR EACH ROW EXECUTE FUNCTION "be_solo_agregar"();
CREATE TRIGGER "autorizacion_de_fotos_de_chequeo_sin_truncate" BEFORE TRUNCATE ON "autorizacion_de_fotos_de_chequeo" FOR EACH STATEMENT EXECUTE FUNCTION "be_solo_agregar"();
CREATE TRIGGER "chequeo_corporal_sin_truncate" BEFORE TRUNCATE ON "chequeo_corporal" FOR EACH STATEMENT EXECUTE FUNCTION "be_solo_agregar"();
CREATE TRIGGER "foto_de_chequeo_sin_truncate" BEFORE TRUNCATE ON "foto_de_chequeo" FOR EACH STATEMENT EXECUTE FUNCTION "be_solo_agregar"();

-- La versión sucede a la última del mismo par (sin bifurcar la cadena), entre una persona y un profesional que tienen un
-- vínculo; si queda ACTIVA, acepta una versión de texto de su tipo con el hash de esa versión (08 §12.2: la mostrada es la
-- aceptada).
CREATE FUNCTION "be_autorizacion_de_fotos_de_chequeo_guardar"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "vinculo" WHERE "asesorado_id" = NEW."asesorado_id" AND "profesional_id" = NEW."profesional_id") THEN
    RAISE EXCEPTION 'BE: el permiso de las fotos de chequeo es para un profesional con un vínculo con esa persona (DL-235)' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."predecesora_id" IS NULL THEN
    IF EXISTS (SELECT 1 FROM "autorizacion_de_fotos_de_chequeo" WHERE "asesorado_id" = NEW."asesorado_id" AND "profesional_id" = NEW."profesional_id") THEN
      RAISE EXCEPTION 'BE: el permiso de las fotos de este par ya tiene una primera versión (DL-235)' USING ERRCODE = 'check_violation';
    END IF;
  ELSIF NOT EXISTS (
    SELECT 1 FROM "autorizacion_de_fotos_de_chequeo"
     WHERE "id" = NEW."predecesora_id" AND "asesorado_id" = NEW."asesorado_id" AND "profesional_id" = NEW."profesional_id" AND "version" = NEW."version" - 1
       AND "version" = (SELECT MAX("version") FROM "autorizacion_de_fotos_de_chequeo" WHERE "asesorado_id" = NEW."asesorado_id" AND "profesional_id" = NEW."profesional_id")) THEN
    RAISE EXCEPTION 'BE: una versión del permiso de las fotos sucede a la última del mismo par (DL-235)' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."estado" = 'ACTIVA' AND NOT EXISTS (
    SELECT 1 FROM "version_de_texto" WHERE "id" = NEW."version_de_texto_id" AND "tipo" = 'FOTOS_DE_CHEQUEO_COMPARTIDAS' AND "hash" = NEW."hash_del_texto") THEN
    RAISE EXCEPTION 'BE: el permiso de las fotos acepta una versión de su texto, con su hash (08 §12.2)' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "autorizacion_de_fotos_de_chequeo_guardar" BEFORE INSERT ON "autorizacion_de_fotos_de_chequeo" FOR EACH ROW EXECUTE FUNCTION "be_autorizacion_de_fotos_de_chequeo_guardar"();

-- ─── 6. El chequeo y sus fotos: nacen vivos, no se eliminan, y lo único que cambia es su supresión, una vez ─────────────
CREATE FUNCTION "be_chequeo_corporal_guardar"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW."momento_de_supresion" IS NOT NULL THEN
      RAISE EXCEPTION 'BE: un chequeo nace sin suprimir (DL-235)' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'BE: un chequeo no se elimina: borrarlo suprime sus fotos y deja el registro (08:451)' USING ERRCODE = 'restrict_violation';
  END IF;
  IF (NEW."id", NEW."asesorado_id", NEW."fecha", NEW."procedencia", NEW."momento_de_registro") IS DISTINCT FROM (OLD."id", OLD."asesorado_id", OLD."fecha", OLD."procedencia", OLD."momento_de_registro")
     OR OLD."momento_de_supresion" IS NOT NULL OR NEW."momento_de_supresion" IS NULL THEN
    RAISE EXCEPTION 'BE: de un chequeo solo cambia, una vez, su momento de supresión (DL-235)' USING ERRCODE = 'restrict_violation';
  END IF;
  IF EXISTS (SELECT 1 FROM "foto_de_chequeo" WHERE "chequeo_id" = OLD."id" AND "momento_de_supresion" IS NULL) THEN
    RAISE EXCEPTION 'BE: un chequeo se suprime después de suprimir todas sus fotos (DL-235)' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "chequeo_corporal_guardar" BEFORE INSERT OR UPDATE OR DELETE ON "chequeo_corporal" FOR EACH ROW EXECUTE FUNCTION "be_chequeo_corporal_guardar"();

CREATE FUNCTION "be_foto_de_chequeo_guardar"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW."momento_de_supresion" IS NOT NULL THEN
      RAISE EXCEPTION 'BE: una foto de chequeo nace sin suprimir (DL-235)' USING ERRCODE = 'check_violation';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM "chequeo_corporal" c JOIN "medio" m ON m."id" = NEW."medio_id"
       WHERE c."id" = NEW."chequeo_id" AND c."momento_de_supresion" IS NULL
         AND m."propietario_id" = c."asesorado_id" AND m."finalidad" = 'FOTO_DE_CHEQUEO' AND m."estado" = 'DISPONIBLE') THEN
      RAISE EXCEPTION 'BE: una foto de chequeo es un medio FOTO_DE_CHEQUEO disponible de la misma persona, en un chequeo vivo (DL-235)' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'BE: una foto de chequeo no se elimina: borrarla suprime su medio y deja el registro (08:451)' USING ERRCODE = 'restrict_violation';
  END IF;
  IF (NEW."id", NEW."chequeo_id", NEW."pose", NEW."medio_id", NEW."momento_de_registro") IS DISTINCT FROM (OLD."id", OLD."chequeo_id", OLD."pose", OLD."medio_id", OLD."momento_de_registro")
     OR OLD."momento_de_supresion" IS NOT NULL OR NEW."momento_de_supresion" IS NULL THEN
    RAISE EXCEPTION 'BE: de una foto de chequeo solo cambia, una vez, su momento de supresión (DL-235)' USING ERRCODE = 'restrict_violation';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM "medio" WHERE "id" = OLD."medio_id" AND "estado" = 'SUPRIMIDO') THEN
    RAISE EXCEPTION 'BE: una foto de chequeo se suprime con su medio SUPRIMIDO, sin bytes (08:451)' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "foto_de_chequeo_guardar" BEFORE INSERT OR UPDATE OR DELETE ON "foto_de_chequeo" FOR EACH ROW EXECUTE FUNCTION "be_foto_de_chequeo_guardar"();
