-- DL-273 (2027-01-02): si quien escanea una máquina ve el plano del salón. Lo elige cada gimnasio y empieza oculto, también en los que ya
-- estaban cargados. Migración aditiva: un tipo y una columna con su valor de arranque; ningún dato se cambia.

-- CreateEnum
CREATE TYPE "PlanoParaQuienEscanea" AS ENUM ('OCULTO', 'A_LA_VISTA');

-- AlterTable
ALTER TABLE "gimnasio" ADD COLUMN "plano_para_quien_escanea" "PlanoParaQuienEscanea" NOT NULL DEFAULT 'OCULTO';
