-- DL-219 (pedido de Dirección del 2026-12-03): la finalidad del medio para la foto de perfil de una cuenta (API:
-- PROFILE_PHOTO). Solo aditiva. Migración propia, como 20261006100000_finalidad_referencia_de_ejercicio: PostgreSQL no
-- permite usar un valor de enum en la misma transacción en que se agrega, y la migración siguiente lo cita.
ALTER TYPE "FinalidadDeMedio" ADD VALUE 'FOTO_DE_PERFIL';
