import { Module } from '@nestjs/common';
import { SesionModule } from '../sesion/sesion.module';
import { EjecutorDelRegistroDiario } from './ejecutor';
import { RegistroDiarioController } from './registro-diario.controller';
import { RegistroDiarioService } from './registro-diario.service';

/**
 * DL-209 (pedido de Dirección del 2026-12-02): el registro diario de la persona (familia DIA). Quién lo ve sale de la
 * autorización de los hábitos (DL-165 D-9), que se lee con las funciones de `formularios/habitos-de-la-persona.ts`.
 */
@Module({
  imports: [SesionModule],
  controllers: [RegistroDiarioController],
  providers: [EjecutorDelRegistroDiario, RegistroDiarioService],
})
export class RegistroDiarioModule {}
