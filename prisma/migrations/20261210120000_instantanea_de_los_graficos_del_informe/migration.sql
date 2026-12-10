-- DL-240 (pulido de las salidas del informe, pedido del 2026-12-10): la instantánea de los gráficos de cada versión del
-- informe de revisión, lo que vio el profesional al registrarla. Aditiva: una columna que puede ir vacía (las versiones de
-- antes no la tienen y las salidas dibujan los gráficos en vivo).
ALTER TABLE "version_de_informe_de_revision" ADD COLUMN "instantanea_de_graficos" JSONB;
