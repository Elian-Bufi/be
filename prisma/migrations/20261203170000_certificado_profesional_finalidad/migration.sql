-- DL-218 (decisión de Dirección del 2026-12-03, a ratificar): la finalidad del medio para el certificado opcional de un
-- pedido para ser profesional (API: PROFESSIONAL_CERTIFICATE): un PDF, que se guarda tal cual, o una foto, que se recodifica
-- en WebP sin metadatos, como toda imagen de BE.
-- Migración propia, como 20261006100000 (REFERENCIA_DE_EJERCICIO): PostgreSQL no permite usar un valor de enum en la misma
-- transacción en que se agrega, y la migración siguiente lo cita en sus restricciones y en sus triggers.
-- Migración aditiva: un valor nuevo, sin tocar los existentes.
ALTER TYPE "FinalidadDeMedio" ADD VALUE 'CERTIFICADO_PROFESIONAL';
