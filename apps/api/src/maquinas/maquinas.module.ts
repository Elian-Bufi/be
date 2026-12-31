import { Module } from '@nestjs/common';
import { EjecutorDeEntrenamiento } from '../entrenamiento/ejecutor';
import { MediosModule } from '../medios/medios.module';
import { SesionModule } from '../sesion/sesion.module';
import { MaquinasController, MaquinasPublicasController } from './maquinas.controller';
import { MaquinasService } from './maquinas.service';

/** DL-272: las máquinas de un gimnasio, con el código de su QR o su etiqueta NFC (familia MAQ). */
@Module({
  imports: [SesionModule, MediosModule],
  controllers: [MaquinasController, MaquinasPublicasController],
  providers: [EjecutorDeEntrenamiento, MaquinasService],
})
export class MaquinasModule {}
