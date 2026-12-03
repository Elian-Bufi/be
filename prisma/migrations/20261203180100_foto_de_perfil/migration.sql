-- DL-219 (pedido de Dirección del 2026-12-03): la foto de perfil de una cuenta. Solo aditiva: un CHECK y un índice nuevos
-- sobre `medio`, que ninguna fila existente incumple (la finalidad es nueva).
--
-- 1. La foto de perfil la aporta la persona y no lleva autoría: no es un recurso didáctico ni una imagen generada.
ALTER TABLE "medio" ADD CONSTRAINT "medio_foto_de_perfil_de_la_persona"
  CHECK ("finalidad" <> 'FOTO_DE_PERFIL' OR ("procedencia_de_imagen" = 'APORTADA_POR_LA_PERSONA' AND "autoria" IS NULL));

-- 2. Una sola foto de perfil DISPONIBLE por propietario: la subida que la reemplaza suprime la anterior en su misma
--    transacción, con la identidad tomada (API-MED-02). Si el código se equivocara, la base no deja dos.
CREATE UNIQUE INDEX "medio_una_foto_de_perfil_por_propietario"
  ON "medio" ("propietario_id")
  WHERE "finalidad" = 'FOTO_DE_PERFIL' AND "estado" = 'DISPONIBLE';
