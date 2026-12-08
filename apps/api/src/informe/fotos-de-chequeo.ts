import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PoseDeLaFoto } from '@be/domain';

type Tx = Prisma.TransactionClient;

/** El estado de la foto de una pose en un chequeo, para un profesional (o para la persona misma). */
export type EstadoDeLaFotoDelChequeo = 'COMPARTIDA' | 'RETIRADA';

/** Un chequeo de fotos de la persona, como lo necesita el informe: su fecha y, por pose, si se puede mostrar. */
export interface ChequeoParaElInforme {
  readonly checkId: string;
  /** La fecha civil del chequeo. */
  readonly fecha: string;
  readonly poses: readonly {
    readonly pose: PoseDeLaFoto;
    readonly estado: EstadoDeLaFotoDelChequeo;
    /** Una ruta firmada de vida corta para mostrarla (RNF-INF-05), solo si está compartida. La lectura queda auditada del otro lado. */
    readonly ruta: string | null;
  }[];
}

/**
 * DL-236 · lo que el informe necesita de las fotos de chequeo (DL-235, la rama `app/fotos-de-chequeo`), en una interfaz
 * chica para que las dos ramas se integren sin pisarse:
 * - `paraElProfesional(tx, personaId, profesionalId)`: los chequeos que la persona le compartió a ese profesional, con su
 *   consentimiento propio (RF-INF-08). Una pose que la persona retiró va `RETIRADA`, sin ruta; un chequeo borrado de verdad
 *   no viene. Lo usan registrar y corregir (solo se adjunta lo compartido) y la lectura del profesional.
 * - `paraLaPersona(tx, personaId)`: los suyos (lo que ella retiró, `RETIRADA`). Lo usa la lectura de la persona.
 *
 * Hasta que se conecten las fotos, esta es la implementación: no hay chequeos. Un informe con `PHOTOS` no se puede registrar
 * (`REPORT_PHOTO_NOT_SHARED`) y, si hubiera uno, cada foto se lee «no disponible». El otro lado reemplaza este proveedor
 * (`FotosDeChequeoParaElInforme`) por el suyo, con la misma firma.
 */
@Injectable()
export class FotosDeChequeoParaElInforme {
  async paraElProfesional(_tx: Tx, _personaId: string, _profesionalId: string): Promise<readonly ChequeoParaElInforme[]> {
    return [];
  }

  async paraLaPersona(_tx: Tx, _personaId: string): Promise<readonly ChequeoParaElInforme[]> {
    return [];
  }
}
