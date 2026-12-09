-- DL-229 (decisión de Dirección del 2026-12-07): la sesión de la APK se renueva sola mientras se usa y pide entrar de
-- nuevo recién después de 7 días sin abrir la app, con un tope absoluto desde el inicio de sesión. Es el «refresh
-- rotativo» que el 07 prevé para la APK (07:789 y §43-bis: «SecureStore para APK»), con rotación y detección de reuso
-- (OAuth 2.0 Security BCP, RFC 9700 §4.14.2).
-- - Al iniciar sesión, la APK que declara `session-renewal-1` recibe un secreto al azar de 256 bits. Acá se guarda su
--   huella (SHA-256), nunca el secreto.
-- - Renovar presenta el secreto vigente y el siguiente, que propone el teléfono: se agrega una fila con la huella del
--   siguiente, que reemplaza a la presentada (cadena por `predecesora_id`, única: no hay dos sucesoras). La vigente es la
--   que no tiene sucesora. Cada fila dice hasta cuándo vale el token que dio (`acceso_hasta`) y hasta cuándo se puede
--   presentar su secreto (`renovable_hasta`).
-- - La fila de la sesión no cambia: sus datos de emisión siguen inmutables (be_sesion_guardar). Una sesión renovada
--   autentica hasta el último `acceso_hasta` de su cadena, y la revocación, el cierre de la sesión y el tokenVersion
--   siguen valiendo igual: renovar una sesión que ya no está activa no es posible.
-- Solo se agrega, y solo para una sesión activa, común y de la APK.

CREATE TABLE "renovacion_de_sesion" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "sesion_id" UUID NOT NULL,
    "predecesora_id" UUID,
    "huella" TEXT NOT NULL,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceso_hasta" TIMESTAMPTZ(3) NOT NULL,
    "renovable_hasta" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "renovacion_de_sesion_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "renovacion_de_sesion_huella_es_sha256" CHECK ("huella" ~ '^[0-9a-f]{64}$'),
    -- El acceso y la ventana vencen después de darse. Cerca del tope absoluto la ventana termina con el tope, y el último
    -- acceso puede pasarlo (dura sus 12 h: una sesión no se corta en medio de un entrenamiento).
    CONSTRAINT "renovacion_de_sesion_vigencia_coherente" CHECK ("acceso_hasta" > "momento_de_registro" AND "renovable_hasta" > "momento_de_registro")
);

CREATE UNIQUE INDEX "renovacion_de_sesion_predecesora_id_key" ON "renovacion_de_sesion"("predecesora_id");
CREATE UNIQUE INDEX "renovacion_de_sesion_huella_key" ON "renovacion_de_sesion"("huella");
CREATE INDEX "renovacion_de_sesion_sesion_id_idx" ON "renovacion_de_sesion"("sesion_id");

ALTER TABLE "renovacion_de_sesion" ADD CONSTRAINT "renovacion_de_sesion_sesion_id_fkey" FOREIGN KEY ("sesion_id") REFERENCES "sesion"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "renovacion_de_sesion" ADD CONSTRAINT "renovacion_de_sesion_predecesora_id_fkey" FOREIGN KEY ("predecesora_id") REFERENCES "renovacion_de_sesion"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Solo una sesión activa, común (PERSONAL) y de la APK se renueva: la del website se reanuda (DL-147) y la administrativa
-- no se renueva. La primera fila de una sesión no tiene predecesora; las demás reemplazan a una de la misma sesión cuyo
-- secreto todavía se podía presentar.
CREATE FUNCTION "be_renovacion_de_sesion_guardar"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "sesion" s WHERE s."id" = NEW."sesion_id" AND s."superficie" = 'APK' AND s."clase" = 'PERSONAL' AND s."estado" = 'ACTIVA') THEN
    RAISE EXCEPTION 'BE: solo una sesión activa y común de la APK se renueva (DL-229)' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."predecesora_id" IS NULL THEN
    IF EXISTS (SELECT 1 FROM "renovacion_de_sesion" r WHERE r."sesion_id" = NEW."sesion_id") THEN
      RAISE EXCEPTION 'BE: una sesión tiene una sola renovación inicial (DL-229)' USING ERRCODE = 'check_violation';
    END IF;
  ELSIF NOT EXISTS (
    SELECT 1 FROM "renovacion_de_sesion" r
     WHERE r."id" = NEW."predecesora_id" AND r."sesion_id" = NEW."sesion_id" AND r."renovable_hasta" > NEW."momento_de_registro"
  ) THEN
    RAISE EXCEPTION 'BE: una renovación reemplaza a otra vigente de la misma sesión (DL-229)' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "renovacion_de_sesion_guardar" BEFORE INSERT ON "renovacion_de_sesion" FOR EACH ROW EXECUTE FUNCTION "be_renovacion_de_sesion_guardar"();

-- Solo se agrega: la historia de las renovaciones no se reescribe.
CREATE TRIGGER "renovacion_de_sesion_solo_agregar" BEFORE UPDATE OR DELETE ON "renovacion_de_sesion" FOR EACH ROW EXECUTE FUNCTION "be_solo_agregar"();
CREATE TRIGGER "renovacion_de_sesion_sin_truncate" BEFORE TRUNCATE ON "renovacion_de_sesion" FOR EACH STATEMENT EXECUTE FUNCTION "be_solo_agregar"();
