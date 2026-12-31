-- DL-272: las máquinas de un gimnasio, cada una con un código propio que va en un QR o en una etiqueta NFC. Migración aditiva: cuatro
-- tablas nuevas, nada de lo anterior se toca.
-- 1. Las tablas, sus índices y sus claves foráneas, como las da prisma/schema.prisma.
-- 2. Garantías en la base: la forma del código y que no cambie nunca (ya está impreso), que nada se borre, y que en una máquina haya
--    solo ejercicios del catálogo de todos: lo que carga un profesional es suyo y esta página la ve cualquiera.
-- 3. `apertura_de_maquina` es una cuenta por día. No tiene, a propósito, dónde guardar quién fue.

-- CreateTable
CREATE TABLE "gimnasio" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "responsable_id" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "procedencia" JSONB NOT NULL,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gimnasio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maquina_de_gimnasio" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "gimnasio_id" UUID NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "lugar" TEXT,
    "retirada_en" TIMESTAMPTZ(3),
    "procedencia" JSONB NOT NULL,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "maquina_de_gimnasio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ejercicio_de_maquina" (
    "maquina_id" UUID NOT NULL,
    "ejercicio_id" UUID NOT NULL,
    "orden" INTEGER NOT NULL,

    CONSTRAINT "ejercicio_de_maquina_pkey" PRIMARY KEY ("maquina_id","ejercicio_id")
);

-- CreateTable
CREATE TABLE "apertura_de_maquina" (
    "maquina_id" UUID NOT NULL,
    "dia" DATE NOT NULL,
    "cantidad" INTEGER NOT NULL,

    CONSTRAINT "apertura_de_maquina_pkey" PRIMARY KEY ("maquina_id","dia")
);

-- CreateIndex
CREATE INDEX "gimnasio_responsable_id_idx" ON "gimnasio"("responsable_id");

-- CreateIndex
CREATE UNIQUE INDEX "maquina_de_gimnasio_codigo_key" ON "maquina_de_gimnasio"("codigo");

-- CreateIndex
CREATE INDEX "maquina_de_gimnasio_gimnasio_id_idx" ON "maquina_de_gimnasio"("gimnasio_id");

-- AddForeignKey
ALTER TABLE "gimnasio" ADD CONSTRAINT "gimnasio_responsable_id_fkey" FOREIGN KEY ("responsable_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "maquina_de_gimnasio" ADD CONSTRAINT "maquina_de_gimnasio_gimnasio_id_fkey" FOREIGN KEY ("gimnasio_id") REFERENCES "gimnasio"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "ejercicio_de_maquina" ADD CONSTRAINT "ejercicio_de_maquina_maquina_id_fkey" FOREIGN KEY ("maquina_id") REFERENCES "maquina_de_gimnasio"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "ejercicio_de_maquina" ADD CONSTRAINT "ejercicio_de_maquina_ejercicio_id_fkey" FOREIGN KEY ("ejercicio_id") REFERENCES "ejercicio_de_catalogo"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "apertura_de_maquina" ADD CONSTRAINT "apertura_de_maquina_maquina_id_fkey" FOREIGN KEY ("maquina_id") REFERENCES "maquina_de_gimnasio"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- ─── Garantías ───────────────────────────────────────────────────────────────────────────────────────────────────────────
ALTER TABLE "gimnasio" ADD CONSTRAINT "gimnasio_con_nombre" CHECK (btrim("nombre") <> '' AND char_length("nombre") <= 80);
ALTER TABLE "maquina_de_gimnasio" ADD CONSTRAINT "maquina_de_gimnasio_forma" CHECK (
  "codigo" ~ '^[2-9A-HJKMNP-TV-Z]{8}$' AND btrim("nombre") <> '' AND char_length("nombre") <= 80 AND ("lugar" IS NULL OR (btrim("lugar") <> '' AND char_length("lugar") <= 40))
);
ALTER TABLE "ejercicio_de_maquina" ADD CONSTRAINT "ejercicio_de_maquina_orden" CHECK ("orden" >= 0);
ALTER TABLE "apertura_de_maquina" ADD CONSTRAINT "apertura_de_maquina_cantidad" CHECK ("cantidad" > 0);

CREATE FUNCTION "maquina_de_gimnasio_conserva_su_codigo"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."codigo" <> OLD."codigo" OR NEW."gimnasio_id" <> OLD."gimnasio_id" OR NEW."id" <> OLD."id" THEN
    RAISE EXCEPTION 'El código de una máquina no cambia: ya puede estar impreso (DL-272)';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "maquina_de_gimnasio_conserva_su_codigo" BEFORE UPDATE ON "maquina_de_gimnasio" FOR EACH ROW EXECUTE FUNCTION "maquina_de_gimnasio_conserva_su_codigo"();

CREATE FUNCTION "maquinas_no_se_borran"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Un gimnasio y sus máquinas no se borran: una máquina se retira (DL-272)';
END $$;
CREATE TRIGGER "gimnasio_no_se_borra" BEFORE DELETE ON "gimnasio" FOR EACH ROW EXECUTE FUNCTION "maquinas_no_se_borran"();
CREATE TRIGGER "maquina_de_gimnasio_no_se_borra" BEFORE DELETE ON "maquina_de_gimnasio" FOR EACH ROW EXECUTE FUNCTION "maquinas_no_se_borran"();

CREATE FUNCTION "ejercicio_de_maquina_es_de_todos"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "ejercicio_de_catalogo" WHERE "id" = NEW."ejercicio_id" AND "procedencia" = 'PROFESSIONAL_MANUAL') THEN
    RAISE EXCEPTION 'Una máquina muestra solo ejercicios del catálogo de todos (DL-272)';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "ejercicio_de_maquina_es_de_todos" BEFORE INSERT OR UPDATE ON "ejercicio_de_maquina" FOR EACH ROW EXECUTE FUNCTION "ejercicio_de_maquina_es_de_todos"();
