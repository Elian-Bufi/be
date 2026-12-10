import { Module } from '@nestjs/common';
import { MediosModule } from '../medios/medios.module';
import { SesionModule } from '../sesion/sesion.module';
import { EjecutorDeFotosDeChequeo } from './ejecutor';
import { FotosDeChequeoController } from './fotos-de-chequeo.controller';
import { FotosDeChequeoService } from './fotos-de-chequeo.service';

/**
 * DL-235 (ratificada por Dirección el 2026-12-10) · las fotos de chequeo (familia FCH). Subirlas es la familia MED, con su almacenamiento privado y
 * sus rutas firmadas (que importa de MediosModule); el permiso propio de las fotos se da y se retira por CMP. El PDP, la
 * auditoría y la idempotencia son globales.
 */
@Module({
  imports: [SesionModule, MediosModule],
  controllers: [FotosDeChequeoController],
  providers: [EjecutorDeFotosDeChequeo, FotosDeChequeoService],
})
export class FotosDeChequeoModule {}
