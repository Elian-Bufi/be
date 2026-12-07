import { Module } from '@nestjs/common';
import { EntrenamientoModule } from '../entrenamiento/entrenamiento.module';
import { SesionModule } from '../sesion/sesion.module';
import { EjecutorDelInforme } from './ejecutor';
import { InformeController } from './informe.controller';
import { InformeEnLaRevisionModule } from './informe-en-la-revision.module';
import { InformeDeRevisionService } from './informe.service';

/** DL-236 (WP-INFORME-REVISION): la familia INF, el informe de revisión (el borrador, la corrección y las salidas). */
@Module({
  imports: [SesionModule, InformeEnLaRevisionModule, EntrenamientoModule],
  controllers: [InformeController],
  providers: [EjecutorDelInforme, InformeDeRevisionService],
})
export class InformeModule {}
