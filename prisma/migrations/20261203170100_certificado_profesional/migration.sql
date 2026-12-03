-- DL-218 (decisión de Dirección del 2026-12-03, a ratificar): el certificado opcional del pedido para ser profesional. La
-- cuenta sube un PDF o una foto (JPEG, PNG o WebP) del título, la matrícula o la certificación, hasta 10 MB (API-SPR-06 y
-- API-MED-02), y el pedido lo cita (API-SPR-01). Lo ven solo quien lo subió (API-MED-03) y Administración al revisar el
-- pedido (API-SPR-07), y cada lectura queda registrada. Al corregir el pedido, el certificado que se deja de usar se
-- suprime (se borran los bytes y queda el registro); el pedido viejo lo sigue citando, en su historia.
-- Migración aditiva: una columna nueva (nula), su índice, su clave foránea, una restricción y un trigger nuevos. Ninguna
-- fila existente cambia: los pedidos de antes quedan sin certificado.
-- 1. Columna, índice y clave foránea generados desde prisma/schema.prisma con `prisma migrate diff`.
-- 2. Garantías en la base, aunque el código se equivoque:
--    - un certificado lo aporta la persona, sin autoría, y se declara PDF, JPEG, PNG o WebP; solo un certificado puede ser
--      un PDF, y un PDF guardado es lo recibido tal cual (el mismo SHA-256) y no tiene medidas (0 × 0);
--    - el certificado de un pedido es un medio de la misma cuenta, de finalidad CERTIFICADO_PROFESIONAL y disponible al
--      pedir (después se puede suprimir: el pedido lo sigue citando).
-- Datos sintéticos en `test`.

-- AlterTable
ALTER TABLE "pedido_para_ser_profesional" ADD COLUMN "certificado_medio_id" UUID;

-- CreateIndex
CREATE INDEX "pedido_para_ser_profesional_certificado_medio_id_idx" ON "pedido_para_ser_profesional"("certificado_medio_id");

-- AddForeignKey
ALTER TABLE "pedido_para_ser_profesional" ADD CONSTRAINT "pedido_para_ser_profesional_certificado_medio_id_fkey" FOREIGN KEY ("certificado_medio_id") REFERENCES "medio"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- ─── El certificado, como medio ─────────────────────────────────────────────────────────────────────────────────────
ALTER TABLE "medio" ADD CONSTRAINT "medio_certificado_coherente" CHECK (
  ("finalidad" <> 'CERTIFICADO_PROFESIONAL'
     OR ("procedencia_de_imagen" = 'APORTADA_POR_LA_PERSONA' AND "autoria" IS NULL
         AND "tipo_declarado" IN ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')))
  AND ("tipo_declarado" <> 'application/pdf' OR "finalidad" = 'CERTIFICADO_PROFESIONAL')
  AND ("tipo_procesado" IS DISTINCT FROM 'application/pdf'
       OR ("finalidad" = 'CERTIFICADO_PROFESIONAL' AND "tipo_original" = 'application/pdf' AND "ancho_procesado" = 0 AND "alto_procesado" = 0
           AND "ancho_original" = 0 AND "alto_original" = 0 AND "sha256_procesado" = "sha256_original" AND "bytes_procesados" = "bytes_originales"))
);

-- ─── El certificado de un pedido: de la cuenta, de su finalidad y disponible al pedir ───────────────────────────────
CREATE FUNCTION "be_pedido_para_ser_profesional_certificado"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."certificado_medio_id" IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM "medio" m
        WHERE m."id" = NEW."certificado_medio_id" AND m."finalidad" = 'CERTIFICADO_PROFESIONAL'
          AND m."estado" = 'DISPONIBLE' AND m."propietario_id" = NEW."identidad_id") THEN
    RAISE EXCEPTION 'BE: el certificado de un pedido es un medio DISPONIBLE de la cuenta, de finalidad CERTIFICADO_PROFESIONAL (DL-218)' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "pedido_para_ser_profesional_certificado" BEFORE INSERT ON "pedido_para_ser_profesional" FOR EACH ROW EXECUTE FUNCTION "be_pedido_para_ser_profesional_certificado"();
