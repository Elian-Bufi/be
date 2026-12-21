-- DL-243 (ratificada por Dirección el 2026-12-18): invitar a varias áreas a la vez, con un solo código y un solo QR.
-- Primera de dos migraciones aditivas: solo el cierre nuevo de una invitación, `SALTEADA` (un área de un grupo que no
-- entró al usarlo). Va sola porque PostgreSQL no permite usar un valor de enum en la misma transacción en que se agrega,
-- y la migración siguiente (20261218120100_grupos_de_invitaciones_2) lo cita en un CHECK y en los disparadores.
ALTER TYPE "TipoDeResolucionDeInvitacion" ADD VALUE 'SALTEADA';
