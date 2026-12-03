-- DL-220 (pedido de Elián del 2026-12-03): los gráficos de la Vista general que el profesional adjunta a una revisión, cada
-- uno con su período y una nota corta. Aditiva: una columna JSON opcional en cada revisión; las de antes quedan en NULL y
-- responden igual que siempre. Es configuración (qué gráfico, qué fechas y por qué), nunca datos de salud.
ALTER TABLE "revision_nutricional" ADD COLUMN "graficos_adjuntos" JSONB;
ALTER TABLE "revision_de_entrenamiento" ADD COLUMN "graficos_adjuntos" JSONB;
