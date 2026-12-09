-- DL-229 (decisión de Dirección del 2026-12-07): la sesión de la APK se renueva sola mientras se usa.
-- Un motivo de revocación nuevo: un secreto de renovación que ya se había reemplazado vuelve a presentarse con otro
-- siguiente (una copia del secreto). La sesión entera deja de valer.
-- Migración propia, como 20261019200000: PostgreSQL no permite usar un valor de enum en la misma transacción en que se
-- agrega.
ALTER TYPE "MotivoDeRevocacionDeSesion" ADD VALUE IF NOT EXISTS 'RENOVACION_REUTILIZADA';
