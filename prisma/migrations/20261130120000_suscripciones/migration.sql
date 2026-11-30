-- DL-206 (WP-SUSCRIPCIONES; docs/paquetes/WP-SUSCRIPCIONES.md): las suscripciones de los profesionales con Mercado Pago y
-- lo comercial de Administración. Migración aditiva: tipos y tablas nuevos y la tarifa de la semilla; nada de lo anterior
-- se toca. Lo comercial va aparte de la autorización (03 §4.1): ninguna de estas tablas la lee el PDP, y sin pago no se
-- bloquea nada (SUS-D01).
-- CreateEnum
CREATE TYPE "PeriodicidadDeCobro" AS ENUM ('MENSUAL', 'TRIMESTRAL', 'SEMESTRAL', 'ANUAL');

-- CreateEnum
CREATE TYPE "ReglaDePackYPrepago" AS ENUM ('EL_MENOR', 'SE_SUMAN');

-- CreateEnum
CREATE TYPE "EstadoDeSuscripcion" AS ENUM ('PENDIENTE', 'ACTIVA', 'PAUSADA', 'CANCELADA', 'VENCIDA');

-- CreateEnum
CREATE TYPE "ProveedorDePagos" AS ENUM ('MERCADO_PAGO', 'SIMULADO');

-- CreateEnum
CREATE TYPE "QuienCancelaLaSuscripcion" AS ENUM ('PROFESIONAL', 'ADMINISTRACION', 'PROVEEDOR');

-- CreateEnum
CREATE TYPE "EstadoDeCobro" AS ENUM ('APROBADO', 'PENDIENTE', 'RECHAZADO', 'DEVUELTO');

-- CreateEnum
CREATE TYPE "EstadoDeNotificacionDePagos" AS ENUM ('RECIBIDA', 'PROCESADA', 'IGNORADA', 'FALLIDA');

-- CreateTable
CREATE TABLE "tarifa_de_suscripcion" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "version" INTEGER NOT NULL,
    "nutricion_mensual" INTEGER NOT NULL,
    "nutricion_pack" INTEGER NOT NULL,
    "nutricion_prepago" INTEGER NOT NULL,
    "entrenamiento_mensual" INTEGER NOT NULL,
    "entrenamiento_pack" INTEGER NOT NULL,
    "entrenamiento_prepago" INTEGER NOT NULL,
    "antropometria_mensual" INTEGER NOT NULL,
    "antropometria_pack" INTEGER NOT NULL,
    "antropometria_prepago" INTEGER NOT NULL,
    "tamano_del_bloque" INTEGER NOT NULL,
    "tope_gratuito" INTEGER NOT NULL,
    "regla_pack_y_prepago" "ReglaDePackYPrepago" NOT NULL,
    "moneda" TEXT NOT NULL DEFAULT 'ARS',
    "predecesora_id" UUID,
    "administrador_id" UUID,
    "actor_servicio" TEXT,
    "fundamento" TEXT,
    "procedencia" JSONB NOT NULL,
    "vigente_desde" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tarifa_de_suscripcion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suscripcion_profesional" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "profesional_id" UUID NOT NULL,
    "tarifa_id" UUID NOT NULL,
    "areas" "Alcance"[],
    "personas" INTEGER NOT NULL,
    "periodicidad" "PeriodicidadDeCobro" NOT NULL,
    "meses_por_cobro" INTEGER NOT NULL,
    "monto_por_periodo" INTEGER NOT NULL,
    "desglose" JSONB NOT NULL,
    "estado" "EstadoDeSuscripcion" NOT NULL DEFAULT 'PENDIENTE',
    "proveedor" "ProveedorDePagos" NOT NULL,
    "id_del_proveedor" TEXT NOT NULL,
    "enlace_de_pago" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "proximo_cobro" TIMESTAMPTZ(3),
    "momento_de_activacion" TIMESTAMPTZ(3),
    "momento_de_cancelacion" TIMESTAMPTZ(3),
    "cancelada_por" "QuienCancelaLaSuscripcion",
    "cancelada_por_id" UUID,
    "motivo_de_cancelacion" TEXT,
    "momento_de_sincronizacion" TIMESTAMPTZ(3),
    "pagada_hasta" TIMESTAMPTZ(3),
    "activa_en_el_proveedor_desde" TIMESTAMPTZ(3),
    "baja_confirmada_en_el_proveedor" TIMESTAMPTZ(3),
    "procedencia" JSONB NOT NULL,
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "momento_de_actualizacion" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "suscripcion_profesional_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cobro_de_suscripcion" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "suscripcion_id" UUID NOT NULL,
    "proveedor" "ProveedorDePagos" NOT NULL,
    "id_del_proveedor" TEXT NOT NULL,
    "monto" INTEGER NOT NULL,
    "estado" "EstadoDeCobro" NOT NULL,
    "momento_del_cobro" TIMESTAMPTZ(3),
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "momento_de_actualizacion" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cobro_de_suscripcion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notificacion_de_pagos" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "proveedor" "ProveedorDePagos" NOT NULL,
    "clave" TEXT NOT NULL,
    "tema" TEXT NOT NULL,
    "accion" TEXT,
    "id_del_recurso" TEXT NOT NULL,
    "estado" "EstadoDeNotificacionDePagos" NOT NULL DEFAULT 'RECIBIDA',
    "intentos" INTEGER NOT NULL DEFAULT 0,
    "motivo" TEXT,
    "suscripcion_id" UUID,
    "cuerpo" JSONB NOT NULL,
    "momento_de_recepcion" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "momento_de_proceso" TIMESTAMPTZ(3),

    CONSTRAINT "notificacion_de_pagos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suscripcion_simulada" (
    "id" TEXT NOT NULL,
    "referencia" TEXT NOT NULL,
    "motivo" TEXT NOT NULL,
    "monto" INTEGER NOT NULL,
    "meses_por_cobro" INTEGER NOT NULL,
    "estado" TEXT NOT NULL,
    "url_de_retorno" TEXT,
    "proximo_cobro" TIMESTAMPTZ(3),
    "momento_de_registro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "momento_de_actualizacion" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "suscripcion_simulada_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cobro_simulado" (
    "id" TEXT NOT NULL,
    "suscripcion_id" TEXT NOT NULL,
    "monto" INTEGER NOT NULL,
    "estado" TEXT NOT NULL,
    "momento_del_cobro" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cobro_simulado_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tarifa_de_suscripcion_version_key" ON "tarifa_de_suscripcion"("version");

-- CreateIndex
CREATE UNIQUE INDEX "tarifa_de_suscripcion_predecesora_id_key" ON "tarifa_de_suscripcion"("predecesora_id");

-- CreateIndex
CREATE INDEX "suscripcion_profesional_profesional_id_momento_de_registro_idx" ON "suscripcion_profesional"("profesional_id", "momento_de_registro");

-- CreateIndex
CREATE INDEX "suscripcion_profesional_estado_idx" ON "suscripcion_profesional"("estado");

-- CreateIndex
CREATE UNIQUE INDEX "suscripcion_profesional_proveedor_id_del_proveedor_key" ON "suscripcion_profesional"("proveedor", "id_del_proveedor");

-- CreateIndex
CREATE INDEX "cobro_de_suscripcion_suscripcion_id_idx" ON "cobro_de_suscripcion"("suscripcion_id");

-- CreateIndex
CREATE UNIQUE INDEX "cobro_de_suscripcion_proveedor_id_del_proveedor_key" ON "cobro_de_suscripcion"("proveedor", "id_del_proveedor");

-- CreateIndex
CREATE INDEX "notificacion_de_pagos_suscripcion_id_idx" ON "notificacion_de_pagos"("suscripcion_id");

-- CreateIndex
CREATE INDEX "notificacion_de_pagos_estado_momento_de_recepcion_idx" ON "notificacion_de_pagos"("estado", "momento_de_recepcion");

-- CreateIndex
CREATE UNIQUE INDEX "notificacion_de_pagos_proveedor_clave_key" ON "notificacion_de_pagos"("proveedor", "clave");

-- CreateIndex
CREATE UNIQUE INDEX "suscripcion_simulada_referencia_key" ON "suscripcion_simulada"("referencia");

-- CreateIndex
CREATE INDEX "cobro_simulado_suscripcion_id_idx" ON "cobro_simulado"("suscripcion_id");

-- AddForeignKey
ALTER TABLE "tarifa_de_suscripcion" ADD CONSTRAINT "tarifa_de_suscripcion_administrador_id_fkey" FOREIGN KEY ("administrador_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "tarifa_de_suscripcion" ADD CONSTRAINT "tarifa_de_suscripcion_predecesora_id_fkey" FOREIGN KEY ("predecesora_id") REFERENCES "tarifa_de_suscripcion"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "suscripcion_profesional" ADD CONSTRAINT "suscripcion_profesional_profesional_id_fkey" FOREIGN KEY ("profesional_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "suscripcion_profesional" ADD CONSTRAINT "suscripcion_profesional_tarifa_id_fkey" FOREIGN KEY ("tarifa_id") REFERENCES "tarifa_de_suscripcion"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "suscripcion_profesional" ADD CONSTRAINT "suscripcion_profesional_cancelada_por_id_fkey" FOREIGN KEY ("cancelada_por_id") REFERENCES "identidad"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "cobro_de_suscripcion" ADD CONSTRAINT "cobro_de_suscripcion_suscripcion_id_fkey" FOREIGN KEY ("suscripcion_id") REFERENCES "suscripcion_profesional"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "notificacion_de_pagos" ADD CONSTRAINT "notificacion_de_pagos_suscripcion_id_fkey" FOREIGN KEY ("suscripcion_id") REFERENCES "suscripcion_profesional"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "cobro_simulado" ADD CONSTRAINT "cobro_simulado_suscripcion_id_fkey" FOREIGN KEY ("suscripcion_id") REFERENCES "suscripcion_simulada"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- ─── Garantías en la base ────────────────────────────────────────────────────────────────────────────────────────────

-- La tarifa (SUS-D04, SUS-D05): pesos enteros por persona de 1 a 1.000.000, el bloque de 1 a 100 y el tope del gratuito
-- de 0 a 100, en ARS; una sola raíz (la semilla, versión 1) y cada sucesora con la versión siguiente; la semilla la carga
-- un servicio y las demás un administrador con su rol vigente y su fundamento.
ALTER TABLE "tarifa_de_suscripcion" ADD CONSTRAINT "tarifa_de_suscripcion_precios" CHECK (
  "nutricion_mensual" BETWEEN 1 AND 1000000 AND "nutricion_pack" BETWEEN 1 AND 1000000 AND "nutricion_prepago" BETWEEN 1 AND 1000000
  AND "entrenamiento_mensual" BETWEEN 1 AND 1000000 AND "entrenamiento_pack" BETWEEN 1 AND 1000000 AND "entrenamiento_prepago" BETWEEN 1 AND 1000000
  AND "antropometria_mensual" BETWEEN 1 AND 1000000 AND "antropometria_pack" BETWEEN 1 AND 1000000 AND "antropometria_prepago" BETWEEN 1 AND 1000000
);
-- El pack y el prepago son descuentos: en cada área, ninguno pasa del precio mensual.
ALTER TABLE "tarifa_de_suscripcion" ADD CONSTRAINT "tarifa_de_suscripcion_descuentos" CHECK (
  "nutricion_pack" <= "nutricion_mensual" AND "nutricion_prepago" <= "nutricion_mensual"
  AND "entrenamiento_pack" <= "entrenamiento_mensual" AND "entrenamiento_prepago" <= "entrenamiento_mensual"
  AND "antropometria_pack" <= "antropometria_mensual" AND "antropometria_prepago" <= "antropometria_mensual"
);
ALTER TABLE "tarifa_de_suscripcion" ADD CONSTRAINT "tarifa_de_suscripcion_bloque_y_gratuito" CHECK ("tamano_del_bloque" BETWEEN 1 AND 100 AND "tope_gratuito" BETWEEN 0 AND 100);
ALTER TABLE "tarifa_de_suscripcion" ADD CONSTRAINT "tarifa_de_suscripcion_moneda" CHECK ("moneda" = 'ARS');
ALTER TABLE "tarifa_de_suscripcion" ADD CONSTRAINT "tarifa_de_suscripcion_version" CHECK ("version" >= 1);
ALTER TABLE "tarifa_de_suscripcion" ADD CONSTRAINT "tarifa_de_suscripcion_procedencia_es_objeto" CHECK (jsonb_typeof("procedencia") = 'object');
ALTER TABLE "tarifa_de_suscripcion" ADD CONSTRAINT "tarifa_de_suscripcion_quien_la_fijo" CHECK (("administrador_id" IS NULL) <> ("actor_servicio" IS NULL));
ALTER TABLE "tarifa_de_suscripcion" ADD CONSTRAINT "tarifa_de_suscripcion_fundamento" CHECK (
  ("administrador_id" IS NULL AND "fundamento" IS NULL) OR ("administrador_id" IS NOT NULL AND char_length(btrim("fundamento")) BETWEEN 1 AND 500)
);
CREATE UNIQUE INDEX "tarifa_de_suscripcion_una_raiz" ON "tarifa_de_suscripcion"((true)) WHERE "predecesora_id" IS NULL;
CREATE FUNCTION "be_tarifa_de_suscripcion_guardar"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  previa integer;
BEGIN
  IF NEW."administrador_id" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "rol_administrativo" WHERE "identidad_id" = NEW."administrador_id" AND "estado" = 'VIGENTE') THEN
    RAISE EXCEPTION 'BE: una tarifa la fija un administrador con su rol vigente (DL-206)' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."predecesora_id" IS NULL THEN
    IF NEW."version" <> 1 THEN
      RAISE EXCEPTION 'BE: la primera tarifa es la versión 1 (DL-206)' USING ERRCODE = 'check_violation';
    END IF;
  ELSE
    SELECT "version" INTO previa FROM "tarifa_de_suscripcion" WHERE "id" = NEW."predecesora_id";
    IF NEW."version" <> previa + 1 THEN
      RAISE EXCEPTION 'BE: la versión nueva de la tarifa es la siguiente de la que reemplaza (DL-206)' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "tarifa_de_suscripcion_guardar" BEFORE INSERT ON "tarifa_de_suscripcion" FOR EACH ROW EXECUTE FUNCTION "be_tarifa_de_suscripcion_guardar"();
-- Historia por adición: ni UPDATE, ni DELETE, ni TRUNCATE.
CREATE TRIGGER "tarifa_de_suscripcion_solo_agregar" BEFORE UPDATE OR DELETE ON "tarifa_de_suscripcion" FOR EACH ROW EXECUTE FUNCTION "be_solo_agregar"();
CREATE TRIGGER "tarifa_de_suscripcion_sin_truncate" BEFORE TRUNCATE ON "tarifa_de_suscripcion" FOR EACH STATEMENT EXECUTE FUNCTION "be_solo_agregar"();

-- La suscripción: a lo sumo una vigente por profesional; nace pendiente, de un profesional y con la tarifa vigente; de una
-- a tres áreas sin repetir, las personas de a bloques de esa tarifa, los meses de su periodicidad y un monto positivo;
-- cambia solo por la lista blanca de @be/domain (la versión avanza de a uno al cambiar el estado); lo que la identifica y
-- lo cotizado no cambian, y de lo terminal solo lo que el proveedor sigue diciendo. La baja dice quién y cuándo; la de Administración, además, su fundamento.
ALTER TABLE "suscripcion_profesional" ADD CONSTRAINT "suscripcion_profesional_areas" CHECK (
  "areas" IS NOT NULL AND cardinality("areas") BETWEEN 1 AND 3 AND array_position("areas", NULL) IS NULL
);
ALTER TABLE "suscripcion_profesional" ADD CONSTRAINT "suscripcion_profesional_cotizacion" CHECK (
  "personas" BETWEEN 1 AND 10000 AND "monto_por_periodo" BETWEEN 1 AND 100000000 AND jsonb_typeof("desglose") = 'array'
  AND "meses_por_cobro" = CASE "periodicidad" WHEN 'MENSUAL' THEN 1 WHEN 'TRIMESTRAL' THEN 3 WHEN 'SEMESTRAL' THEN 6 ELSE 12 END
);
ALTER TABLE "suscripcion_profesional" ADD CONSTRAINT "suscripcion_profesional_procedencia_es_objeto" CHECK (jsonb_typeof("procedencia") = 'object');
ALTER TABLE "suscripcion_profesional" ADD CONSTRAINT "suscripcion_profesional_id_del_proveedor" CHECK (char_length("id_del_proveedor") BETWEEN 1 AND 200);
ALTER TABLE "suscripcion_profesional" ADD CONSTRAINT "suscripcion_profesional_enlace" CHECK ("enlace_de_pago" IS NULL OR char_length("enlace_de_pago") BETWEEN 1 AND 2000);
ALTER TABLE "suscripcion_profesional" ADD CONSTRAINT "suscripcion_profesional_baja" CHECK (
  ("estado" = 'CANCELADA') = ("cancelada_por" IS NOT NULL AND "momento_de_cancelacion" IS NOT NULL)
);
ALTER TABLE "suscripcion_profesional" ADD CONSTRAINT "suscripcion_profesional_baja_de_administracion" CHECK (
  "cancelada_por" IS DISTINCT FROM 'ADMINISTRACION' OR ("cancelada_por_id" IS NOT NULL AND char_length(btrim("motivo_de_cancelacion")) BETWEEN 1 AND 500)
);
ALTER TABLE "suscripcion_profesional" ADD CONSTRAINT "suscripcion_profesional_motivo" CHECK ("motivo_de_cancelacion" IS NULL OR "cancelada_por" IS NOT NULL);
-- Lo que el proveedor dijo después de la baja (Administración lo revisa): solo de una terminada, y la confirmación de la baja
-- allá, solo después de eso.
ALTER TABLE "suscripcion_profesional" ADD CONSTRAINT "suscripcion_profesional_activa_en_el_proveedor" CHECK (
  ("activa_en_el_proveedor_desde" IS NULL OR "estado" IN ('CANCELADA', 'VENCIDA'))
  AND ("baja_confirmada_en_el_proveedor" IS NULL OR "activa_en_el_proveedor_desde" IS NOT NULL)
);
CREATE UNIQUE INDEX "suscripcion_profesional_una_vigente" ON "suscripcion_profesional"("profesional_id") WHERE "estado" IN ('PENDIENTE', 'ACTIVA', 'PAUSADA');
CREATE FUNCTION "be_suscripcion_profesional_guardar"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  bloque integer;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW."estado" <> 'PENDIENTE' OR NEW."version" <> 1 THEN
      RAISE EXCEPTION 'BE: una suscripción nace pendiente, en su versión 1 (DL-206)' USING ERRCODE = 'check_violation';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM "perfil_profesional" WHERE "identidad_id" = NEW."profesional_id") THEN
      RAISE EXCEPTION 'BE: se suscribe un profesional (DL-206)' USING ERRCODE = 'check_violation';
    END IF;
    IF EXISTS (SELECT 1 FROM "tarifa_de_suscripcion" WHERE "predecesora_id" = NEW."tarifa_id") THEN
      RAISE EXCEPTION 'BE: se suscribe con la tarifa vigente (DL-206)' USING ERRCODE = 'check_violation';
    END IF;
    IF (SELECT count(DISTINCT a) FROM unnest(NEW."areas") AS a) <> cardinality(NEW."areas") THEN
      RAISE EXCEPTION 'BE: las áreas de una suscripción no se repiten (DL-206)' USING ERRCODE = 'check_violation';
    END IF;
    SELECT "tamano_del_bloque" INTO bloque FROM "tarifa_de_suscripcion" WHERE "id" = NEW."tarifa_id";
    IF NEW."personas" % bloque <> 0 THEN
      RAISE EXCEPTION 'BE: las personas se contratan de a bloques (DL-206)' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW."profesional_id" <> OLD."profesional_id" OR NEW."tarifa_id" <> OLD."tarifa_id" OR NEW."proveedor" <> OLD."proveedor"
     OR NEW."id_del_proveedor" <> OLD."id_del_proveedor" OR NEW."momento_de_registro" <> OLD."momento_de_registro"
     OR NEW."areas" <> OLD."areas" OR NEW."personas" <> OLD."personas" OR NEW."periodicidad" <> OLD."periodicidad"
     OR NEW."meses_por_cobro" <> OLD."meses_por_cobro" OR NEW."monto_por_periodo" <> OLD."monto_por_periodo" OR NEW."desglose" <> OLD."desglose" THEN
    RAISE EXCEPTION 'BE: lo que identifica a una suscripción y lo cotizado no cambian (DL-206)' USING ERRCODE = 'check_violation';
  END IF;
  -- Terminada, solo cambia lo que el proveedor sigue diciendo de ella: hasta cuándo quedó paga (SUS-D21, nunca hacia atrás),
  -- que la informó activa o pausada y que confirmó la baja (una vez cada una), y cuándo se leyó.
  IF OLD."estado" IN ('CANCELADA', 'VENCIDA') THEN
    IF (to_jsonb(NEW) - ARRAY['pagada_hasta', 'activa_en_el_proveedor_desde', 'baja_confirmada_en_el_proveedor', 'momento_de_sincronizacion', 'momento_de_actualizacion'])
         IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['pagada_hasta', 'activa_en_el_proveedor_desde', 'baja_confirmada_en_el_proveedor', 'momento_de_sincronizacion', 'momento_de_actualizacion'])
       OR (OLD."activa_en_el_proveedor_desde" IS NOT NULL AND NEW."activa_en_el_proveedor_desde" IS DISTINCT FROM OLD."activa_en_el_proveedor_desde")
       OR (OLD."baja_confirmada_en_el_proveedor" IS NOT NULL AND NEW."baja_confirmada_en_el_proveedor" IS DISTINCT FROM OLD."baja_confirmada_en_el_proveedor")
       OR (OLD."pagada_hasta" IS NOT NULL AND (NEW."pagada_hasta" IS NULL OR NEW."pagada_hasta" < OLD."pagada_hasta")) THEN
      RAISE EXCEPTION 'BE: una suscripción terminada no cambia (DL-206)' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW."estado" <> OLD."estado" AND NOT (
       (OLD."estado" = 'PENDIENTE' AND NEW."estado" IN ('ACTIVA', 'PAUSADA', 'CANCELADA', 'VENCIDA'))
    OR (OLD."estado" = 'ACTIVA' AND NEW."estado" IN ('PAUSADA', 'CANCELADA', 'VENCIDA'))
    OR (OLD."estado" = 'PAUSADA' AND NEW."estado" IN ('ACTIVA', 'CANCELADA', 'VENCIDA'))
  ) THEN
    RAISE EXCEPTION 'BE: transición de suscripción no permitida: % a % (DL-206)', OLD."estado", NEW."estado" USING ERRCODE = 'check_violation';
  END IF;
  IF (NEW."estado" <> OLD."estado" AND NEW."version" <> OLD."version" + 1) OR (NEW."estado" = OLD."estado" AND NEW."version" <> OLD."version") THEN
    RAISE EXCEPTION 'BE: la versión de una suscripción avanza de a uno, solo cuando cambia su estado (DL-206)' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."cancelada_por" = 'ADMINISTRACION' AND NOT EXISTS (SELECT 1 FROM "rol_administrativo" WHERE "identidad_id" = NEW."cancelada_por_id" AND "estado" = 'VIGENTE') THEN
    RAISE EXCEPTION 'BE: Administración cancela con un administrador con su rol vigente (DL-206)' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."cancelada_por" = 'PROFESIONAL' AND NEW."cancelada_por_id" IS DISTINCT FROM NEW."profesional_id" THEN
    RAISE EXCEPTION 'BE: la baja del profesional la da el mismo profesional (DL-206)' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "suscripcion_profesional_guardar" BEFORE INSERT OR UPDATE ON "suscripcion_profesional" FOR EACH ROW EXECUTE FUNCTION "be_suscripcion_profesional_guardar"();
CREATE TRIGGER "suscripcion_profesional_sin_borrar" BEFORE DELETE ON "suscripcion_profesional" FOR EACH ROW EXECUTE FUNCTION "be_solo_agregar"();
CREATE TRIGGER "suscripcion_profesional_sin_truncate" BEFORE TRUNCATE ON "suscripcion_profesional" FOR EACH STATEMENT EXECUTE FUNCTION "be_solo_agregar"();

-- Los cobros: del mismo proveedor que su suscripción, con el monto en pesos; no cambian de suscripción ni de id.
ALTER TABLE "cobro_de_suscripcion" ADD CONSTRAINT "cobro_de_suscripcion_monto" CHECK ("monto" BETWEEN 0 AND 100000000);
ALTER TABLE "cobro_de_suscripcion" ADD CONSTRAINT "cobro_de_suscripcion_id_del_proveedor" CHECK (char_length("id_del_proveedor") BETWEEN 1 AND 200);
CREATE FUNCTION "be_cobro_de_suscripcion_guardar"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW."suscripcion_id" <> OLD."suscripcion_id" OR NEW."proveedor" <> OLD."proveedor" OR NEW."id_del_proveedor" <> OLD."id_del_proveedor" OR NEW."momento_de_registro" <> OLD."momento_de_registro") THEN
    RAISE EXCEPTION 'BE: lo que identifica a un cobro no cambia (DL-206)' USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM "suscripcion_profesional" WHERE "id" = NEW."suscripcion_id" AND "proveedor" = NEW."proveedor") THEN
    RAISE EXCEPTION 'BE: un cobro es del proveedor de su suscripción (DL-206)' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "cobro_de_suscripcion_guardar" BEFORE INSERT OR UPDATE ON "cobro_de_suscripcion" FOR EACH ROW EXECUTE FUNCTION "be_cobro_de_suscripcion_guardar"();
CREATE TRIGGER "cobro_de_suscripcion_sin_borrar" BEFORE DELETE ON "cobro_de_suscripcion" FOR EACH ROW EXECUTE FUNCTION "be_solo_agregar"();
CREATE TRIGGER "cobro_de_suscripcion_sin_truncate" BEFORE TRUNCATE ON "cobro_de_suscripcion" FOR EACH STATEMENT EXECUTE FUNCTION "be_solo_agregar"();

-- Las notificaciones (SUS-D08): una por clave y proveedor (el índice único); el cuerpo es un objeto acotado; lo único que
-- cambia es cómo terminó su proceso.
ALTER TABLE "notificacion_de_pagos" ADD CONSTRAINT "notificacion_de_pagos_cuerpo_es_objeto" CHECK (jsonb_typeof("cuerpo") = 'object' AND octet_length("cuerpo"::text) <= 4000);
ALTER TABLE "notificacion_de_pagos" ADD CONSTRAINT "notificacion_de_pagos_textos" CHECK (
  char_length("clave") BETWEEN 1 AND 300 AND char_length("tema") BETWEEN 1 AND 80 AND char_length("id_del_recurso") BETWEEN 1 AND 200
  AND ("accion" IS NULL OR char_length("accion") <= 80) AND ("motivo" IS NULL OR char_length("motivo") <= 200)
);
CREATE FUNCTION "be_notificacion_de_pagos_guardar"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."proveedor" <> OLD."proveedor" OR NEW."clave" <> OLD."clave" OR NEW."tema" <> OLD."tema" OR NEW."accion" IS DISTINCT FROM OLD."accion"
     OR NEW."id_del_recurso" <> OLD."id_del_recurso" OR NEW."cuerpo" <> OLD."cuerpo" OR NEW."momento_de_recepcion" <> OLD."momento_de_recepcion" THEN
    RAISE EXCEPTION 'BE: una notificación recibida no cambia; solo su proceso (DL-206)' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "notificacion_de_pagos_guardar" BEFORE UPDATE ON "notificacion_de_pagos" FOR EACH ROW EXECUTE FUNCTION "be_notificacion_de_pagos_guardar"();
CREATE TRIGGER "notificacion_de_pagos_sin_borrar" BEFORE DELETE ON "notificacion_de_pagos" FOR EACH ROW EXECUTE FUNCTION "be_solo_agregar"();
CREATE TRIGGER "notificacion_de_pagos_sin_truncate" BEFORE TRUNCATE ON "notificacion_de_pagos" FOR EACH STATEMENT EXECUTE FUNCTION "be_solo_agregar"();

-- El proveedor simulado (SUS-D06): los estados de Mercado Pago y montos acotados.
ALTER TABLE "suscripcion_simulada" ADD CONSTRAINT "suscripcion_simulada_estado" CHECK ("estado" IN ('pending', 'authorized', 'paused', 'cancelled'));
ALTER TABLE "suscripcion_simulada" ADD CONSTRAINT "suscripcion_simulada_monto" CHECK ("monto" BETWEEN 1 AND 100000000 AND "meses_por_cobro" IN (1, 3, 6, 12));
ALTER TABLE "cobro_simulado" ADD CONSTRAINT "cobro_simulado_estado" CHECK ("estado" IN ('approved', 'rejected'));

-- ─── La tarifa de la semilla (Dirección, 2026-11-30; TARIFA_DE_LA_SEMILLA de @be/domain) ──────────────────────────────
-- Pesos por persona activa por mes: mensual, pack completo y prepago (nunca más que el mensual). Bloques de
-- 10 personas, plan gratuito de 3 y el pack y el prepago que no se suman (SUS-D12). La prueba de integración lo compara.
INSERT INTO "tarifa_de_suscripcion" (
  "version", "nutricion_mensual", "nutricion_pack", "nutricion_prepago", "entrenamiento_mensual", "entrenamiento_pack", "entrenamiento_prepago",
  "antropometria_mensual", "antropometria_pack", "antropometria_prepago", "tamano_del_bloque", "tope_gratuito", "regla_pack_y_prepago", "actor_servicio", "procedencia"
) VALUES (
  1, 4000, 3500, 3000, 4000, 3500, 3000, 3000, 3000, 2000, 10, 3, 'EL_MENOR', 'SEMILLA_DE_LA_TARIFA_DL_206',
  jsonb_build_object('fuente', 'SEMILLA', 'casoDeUso', 'WP-SUSCRIPCIONES', 'operacion', 'MIGRACION_20261130120000', 'decision', 'Dirección, 2026-11-30')
);
