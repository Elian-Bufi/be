import { Module } from '@nestjs/common';
import { MediosModule } from '../medios/medios.module';
import { SesionModule } from '../sesion/sesion.module';
import { FotosDeChequeoParaElInforme } from './fotos-de-chequeo';
import { InformeEnLaRevision } from './informe-en-la-revision';
import { InterruptorDelInforme } from './interruptor';

/**
 * DL-236 · lo del informe de revisión que usan las revisiones de Nutrición y de Entrenamiento (registrarlo y leerlo con la
 * revisión), sin depender de ellas: así las dos lo importan y la familia INF las importa a ellas sin un ciclo.
 */
@Module({
  // DL-235 en el informe: las rutas de las fotos (RutasFirmadas) son de los medios.
  imports: [SesionModule, MediosModule],
  providers: [InterruptorDelInforme, FotosDeChequeoParaElInforme, InformeEnLaRevision],
  exports: [InterruptorDelInforme, FotosDeChequeoParaElInforme, InformeEnLaRevision],
})
export class InformeEnLaRevisionModule {}
