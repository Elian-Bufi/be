-- DL-273: el salón en 3D de un gimnasio, guardado en BE. Migración aditiva: una tabla nueva, nada de lo anterior se toca.
-- 1. La tabla y su clave foránea, como las da prisma/schema.prisma. Un gimnasio tiene un solo salón.
-- 2. Garantías en la base: que sea un objeto y no crezca sin fin, que la versión avance de a uno (así nadie pisa lo de otro sin verlo), que
--    siga siendo del mismo gimnasio y que no se borre.

-- CreateTable
CREATE TABLE "salon_de_gimnasio" (
    "gimnasio_id" UUID NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "contenido" JSONB NOT NULL,
    "procedencia" JSONB NOT NULL,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "momento_de_actualizacion" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "salon_de_gimnasio_pkey" PRIMARY KEY ("gimnasio_id")
);

-- AddForeignKey
ALTER TABLE "salon_de_gimnasio" ADD CONSTRAINT "salon_de_gimnasio_gimnasio_id_fkey" FOREIGN KEY ("gimnasio_id") REFERENCES "gimnasio"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- ─── Garantías ───────────────────────────────────────────────────────────────────────────────────────────────────────────
-- El contrato acepta 64.000 caracteres (`TOPES_DEL_SALON.largo`); acá pesa más por los espacios que pone JSONB y por los acentos.
ALTER TABLE "salon_de_gimnasio" ADD CONSTRAINT "salon_de_gimnasio_forma" CHECK (jsonb_typeof("contenido") = 'object' AND octet_length("contenido"::text) <= 131072);
ALTER TABLE "salon_de_gimnasio" ADD CONSTRAINT "salon_de_gimnasio_version" CHECK ("version" >= 1);

CREATE FUNCTION "salon_de_gimnasio_avanza_de_a_uno"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."gimnasio_id" <> OLD."gimnasio_id" OR NEW."version" <> OLD."version" + 1 THEN
    RAISE EXCEPTION 'El salón se guarda contra la versión que se vio, y cada vez es una más (DL-273)';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "salon_de_gimnasio_avanza_de_a_uno" BEFORE UPDATE ON "salon_de_gimnasio" FOR EACH ROW EXECUTE FUNCTION "salon_de_gimnasio_avanza_de_a_uno"();
CREATE TRIGGER "salon_de_gimnasio_no_se_borra" BEFORE DELETE ON "salon_de_gimnasio" FOR EACH ROW EXECUTE FUNCTION "maquinas_no_se_borran"();
