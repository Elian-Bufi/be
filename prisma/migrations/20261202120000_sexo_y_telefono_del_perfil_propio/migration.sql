-- DL-208 (pedido de Dirección del 2026-12-02): la persona carga desde la APK su sexo para los cálculos y su teléfono
-- celular, y el profesional con un vínculo activo los usa en la web. Van en la versión del perfil propio, que ya es de
-- solo agregar (20261015180000): cada cambio es una versión nueva que copia lo que no cambia.
-- Migración aditiva: un enum y dos columnas que admiten NULL, más una garantía. No toca ninguna fila: las versiones que ya
-- existen quedan con los dos en NULL («todavía no lo dijo»). El disparador de solo agregar es de UPDATE y DELETE: sumar
-- columnas no lo dispara.
-- 1. Enum y columnas generados desde prisma/schema.prisma con `prisma migrate diff`.
-- 2. Garantía en la base, aunque el código se equivoque: el teléfono, como lo guarda la API (solo dígitos, con el código de
--    país, de 8 a 15 y sin 0 adelante: E.164 sin el «+»).

-- CreateEnum
CREATE TYPE "SexoParaLosCalculos" AS ENUM ('FEMENINO', 'MASCULINO', 'NO_INDICA');

-- AlterTable
ALTER TABLE "version_de_perfil_propio" ADD COLUMN     "sexo" "SexoParaLosCalculos",
ADD COLUMN     "telefono" TEXT;

-- ─── El teléfono como lo guarda la API ──────────────────────────────────────────────────────────────────────────────
ALTER TABLE "version_de_perfil_propio" ADD CONSTRAINT "version_de_perfil_propio_telefono_valido"
  CHECK ("telefono" IS NULL OR "telefono" ~ '^[1-9][0-9]{7,14}$');
