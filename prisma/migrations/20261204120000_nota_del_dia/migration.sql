-- DL-225 (pedido de Dirección del 2026-12-04): la nota del día para sus profesionales, en el registro diario de DL-209.
-- «Algún mensajito del día que pueda estar ahí y que se le registre directamente al profesional», fuera de todo contexto
-- (no es la observación de una comida ni la nota de una sesión). Migración aditiva: una columna nueva, optativa, en
-- `registro_diario`; ninguna fila cambia (la tabla sigue siendo de solo agregar).
-- - `nota`: el texto libre de la persona para ese día, limpio por la API (`normalizarNotaDelDia`). Corregirla es una
--   versión nueva del día, como corregir los pasos; borrarla deja `NULL` en la versión nueva. La anterior queda.
-- Quién la ve no cambia: la misma regla que los otros datos del día (API-DIA-03, la autorización de los hábitos de DL-165
-- D-9, con el PDP).
-- Garantías en la base, aunque el código se equivoque:
--   - sin nota es `NULL`, nunca un texto vacío o solo de blancos; y hasta 500 caracteres;
--   - la primera versión de un día declara al menos un dato **o la nota** (un día con solo la nota es un día cargado).
-- Datos sintéticos en `test`.

-- AlterTable
ALTER TABLE "registro_diario" ADD COLUMN "nota" TEXT;

-- ─── La forma de la nota ────────────────────────────────────────────────────────────────────────────────────────────
ALTER TABLE "registro_diario" ADD CONSTRAINT "registro_diario_nota_con_texto" CHECK (
  "nota" IS NULL OR ("nota" ~ '[^[:space:]]' AND char_length("nota") <= 500));

-- ─── La primera versión declara algo: ahora también la nota ─────────────────────────────────────────────────────────
ALTER TABLE "registro_diario" DROP CONSTRAINT "registro_diario_la_primera_declara_algo";
ALTER TABLE "registro_diario" ADD CONSTRAINT "registro_diario_la_primera_declara_algo" CHECK (
  "version" > 1 OR "pasos" IS NOT NULL OR "peso_kg" IS NOT NULL OR "horas_de_sueno" IS NOT NULL OR "nota" IS NOT NULL);
