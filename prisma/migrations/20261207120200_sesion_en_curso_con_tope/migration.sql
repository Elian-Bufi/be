-- DL-230 (decisión de Dirección del 2026-12-07): una sesión de entrenamiento dura como máximo 12 horas.
-- «Una sola sesión en curso por titular» (DL-124) ya no cuenta una corrida cuyo inicio llegó a la API hace 12 horas o
-- más: quedó abierta (sin red, la app cerrada, el teléfono perdido) y no impide empezar otra.
-- El servidor no le escribe un cierre: su secuencia es del teléfono que la lleva, que todavía puede tener eventos de
-- antes del tope sin subir, y los sube aunque ya haya otra sesión empezada. El cierre por el tope lo manda la APK con su
-- propia secuencia. Lo demás de la función queda igual que en 20261006100100.
CREATE OR REPLACE FUNCTION "be_evento_de_tiempo_insertar"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "borrador_de_ejecucion_de_entrenamiento" WHERE "id" = NEW."borrador_id" AND "asesorado_id" = NEW."asesorado_id") THEN
    RAISE EXCEPTION 'BE: los tiempos de una sesión son del titular de su borrador (DL-124)' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."secuencia" <> COALESCE((SELECT max("secuencia") FROM "evento_de_tiempo_de_entrenamiento" WHERE "borrador_id" = NEW."borrador_id"), 0) + 1 THEN
    RAISE EXCEPTION 'BE: la secuencia de los eventos de tiempo no tiene huecos (DL-124)' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (SELECT 1 FROM "evento_de_tiempo_de_entrenamiento" WHERE "borrador_id" = NEW."borrador_id" AND ("corrida_id" <> NEW."corrida_id" OR "tipo" = 'SESION_FINALIZADA')) THEN
    RAISE EXCEPTION 'BE: un borrador tiene una sola corrida, y después de su fin no se registra nada (DL-124)' USING ERRCODE = 'check_violation';
  END IF;
  -- Una sola sesión en curso por titular: la ocupa otro borrador suyo sin ejecución registrada, empezado y sin terminar,
  -- cuyo inicio llegó hace menos de 12 horas (DL-230). El servicio lo decide bajo un cerrojo por titular, con la hora en
  -- que llegó el pedido; la base lo sostiene con la de su transacción, que es posterior: nunca es más estricta.
  IF NEW."tipo" = 'SESION_INICIADA' AND EXISTS (
       SELECT 1 FROM "evento_de_tiempo_de_entrenamiento" i
        WHERE i."asesorado_id" = NEW."asesorado_id" AND i."tipo" = 'SESION_INICIADA' AND i."borrador_id" <> NEW."borrador_id"
          AND i."momento_de_recepcion" > COALESCE(NEW."momento_de_recepcion", CURRENT_TIMESTAMP) - INTERVAL '12 hours'
          AND NOT EXISTS (SELECT 1 FROM "evento_de_tiempo_de_entrenamiento" f WHERE f."borrador_id" = i."borrador_id" AND f."tipo" = 'SESION_FINALIZADA')
          AND NOT EXISTS (SELECT 1 FROM "ejecucion_de_entrenamiento" x WHERE x."borrador_id" = i."borrador_id")) THEN
    RAISE EXCEPTION 'BE: el titular ya tiene otra sesión en curso (DL-124)' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
