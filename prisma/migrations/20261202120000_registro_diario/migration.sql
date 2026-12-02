-- DL-208 (pedido de Dirección del 2026-12-02): el registro diario de la persona. «Tres datos diarios, si la persona lo
-- quiere cargar: pasos diarios, peso y horas de sueño.» Migración aditiva: una tabla nueva; no cambia nada que ya exista.
-- - `registro_diario`: lo que la persona declara de una fecha civil, que es de ella y no de un área. Cada dato es
--   optativo y declarado por ella (SELF_REPORTED, en la procedencia de la API): el peso es el de su balanza, distinto del
--   peso de una toma de Antropometría, que sigue siendo el de los g/kg de Nutrición.
-- Quién lo ve lo decide la API con el PDP (API-DIA-03): los profesionales que reciben sus hábitos, con la autorización de
-- DL-165 D-9 (no hay un consentimiento nuevo).
-- Garantías en la base, aunque el código se equivoque:
--   - solo se agrega, también frente a TRUNCATE (08 §29): corregir un día es una versión nueva, y la vigente es la última;
--   - las versiones de una persona y una fecha van de a una, sin huecos ni bifurcaciones;
--   - cada dato está en su rango (pasos enteros de 0 a 100.000; peso de 20 a 400 kg; sueño de 0 a 24 h en cuartos de
--     hora), y la primera versión de un día declara al menos uno;
--   - la fecha no es posterior al día local de cuando se guardó: la API escribe `momento_de_ocurrencia` con la hora de la
--     base (`momentoDeLaBase`), así la comparación no depende del reloj del servidor de la API.
-- Datos sintéticos en `test`.

-- CreateTable
CREATE TABLE "registro_diario" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "asesorado_id" UUID NOT NULL,
    "fecha" DATE NOT NULL,
    "version" INTEGER NOT NULL,
    "pasos" INTEGER,
    "peso_kg" DECIMAL(5,2),
    "horas_de_sueno" DECIMAL(4,2),
    "procedencia" JSONB NOT NULL,
    "momento_de_ocurrencia" TIMESTAMPTZ(3) NOT NULL,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "registro_diario_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "registro_diario_asesorado_id_fecha_version_key" ON "registro_diario"("asesorado_id", "fecha", "version");

-- AddForeignKey
ALTER TABLE "registro_diario" ADD CONSTRAINT "registro_diario_asesorado_id_fkey" FOREIGN KEY ("asesorado_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- ─── Solo se agrega (08 §29) ────────────────────────────────────────────────────────────────────────────────────────
CREATE TRIGGER "registro_diario_solo_agregar" BEFORE UPDATE OR DELETE ON "registro_diario" FOR EACH ROW EXECUTE FUNCTION "be_solo_agregar"();
CREATE TRIGGER "registro_diario_sin_truncate" BEFORE TRUNCATE ON "registro_diario" FOR EACH STATEMENT EXECUTE FUNCTION "be_solo_agregar"();

-- ─── La forma de cada fila ──────────────────────────────────────────────────────────────────────────────────────────
ALTER TABLE "registro_diario" ADD CONSTRAINT "registro_diario_version_positiva" CHECK ("version" >= 1);
ALTER TABLE "registro_diario" ADD CONSTRAINT "registro_diario_pasos_en_rango" CHECK ("pasos" IS NULL OR "pasos" BETWEEN 0 AND 100000);
ALTER TABLE "registro_diario" ADD CONSTRAINT "registro_diario_peso_en_rango" CHECK ("peso_kg" IS NULL OR "peso_kg" BETWEEN 20 AND 400);
ALTER TABLE "registro_diario" ADD CONSTRAINT "registro_diario_sueno_en_cuartos" CHECK (
  "horas_de_sueno" IS NULL OR ("horas_de_sueno" BETWEEN 0 AND 24 AND "horas_de_sueno" * 4 = trunc("horas_de_sueno" * 4)));
ALTER TABLE "registro_diario" ADD CONSTRAINT "registro_diario_la_primera_declara_algo" CHECK (
  "version" > 1 OR "pasos" IS NOT NULL OR "peso_kg" IS NOT NULL OR "horas_de_sueno" IS NOT NULL);
ALTER TABLE "registro_diario" ADD CONSTRAINT "registro_diario_procedencia_es_objeto" CHECK (COALESCE(jsonb_typeof("procedencia") = 'object', FALSE));
-- El día no es posterior al de cuando se guardó, en la zona de la persona (la de la demo, como el resto de BE).
ALTER TABLE "registro_diario" ADD CONSTRAINT "registro_diario_no_en_el_futuro" CHECK (
  "fecha" <= ("momento_de_ocurrencia" AT TIME ZONE 'America/Argentina/Buenos_Aires')::date);

-- ─── Cada versión sucede a la última de la misma persona y la misma fecha ──────────────────────────────────────────
-- Dos inserciones simultáneas con el mismo número: el índice único deja pasar una (la API las ordena con un cerrojo).
CREATE FUNCTION "be_registro_diario_guardar"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."version" <> COALESCE((SELECT MAX("version") FROM "registro_diario" WHERE "asesorado_id" = NEW."asesorado_id" AND "fecha" = NEW."fecha"), 0) + 1 THEN
    RAISE EXCEPTION 'BE: una versión del registro diario sigue a la última de la misma persona y la misma fecha' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "registro_diario_guardar" BEFORE INSERT ON "registro_diario" FOR EACH ROW EXECUTE FUNCTION "be_registro_diario_guardar"();
