-- DL-235 (ratificada por Dirección el 2026-12-10; la función, aprobada el 2026-12-07): las fotos de chequeo. Solo aditiva: la finalidad del
-- medio de una foto de chequeo (API: CHECK_IN_PHOTO) y el tipo de texto de su permiso propio. Migración propia, como
-- 20261203180000_finalidad_foto_de_perfil: PostgreSQL no permite usar un valor de enum en la misma transacción en que se
-- agrega, y la migración siguiente los cita.
ALTER TYPE "FinalidadDeMedio" ADD VALUE 'FOTO_DE_CHEQUEO';
ALTER TYPE "TipoDeTexto" ADD VALUE 'FOTOS_DE_CHEQUEO_COMPARTIDAS';
