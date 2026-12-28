import { Module } from '@nestjs/common';
import { SesionModule } from '../sesion/sesion.module';
import { ConexionesController } from './conexiones.controller';
import { ConexionesService } from './conexiones.service';

/** DL-262: las claves de conexión, para que un asistente entre al catálogo y a las plantillas de quien las creó. */
@Module({ imports: [SesionModule], controllers: [ConexionesController], providers: [ConexionesService] })
export class ConexionesModule {}
