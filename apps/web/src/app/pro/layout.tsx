import type { ReactNode } from 'react';
import { AntesDeSeguir } from '../../components/antes-de-seguir';
import { SalidaSegura } from '../../components/salida-segura';
import { SegundoFactorDelProfesional } from '../../components/segundo-factor-del-profesional';
import { SoloConEspacioProfesional } from '../../components/solo-con-espacio-profesional';

/**
 * DL-218: antes que todo, **solo con el espacio profesional** (`SoloConEspacioProfesional`): una cuenta sin él va a su
 * Inicio de persona, sin ver la barra del profesional.
 *
 * Después, todo `/pro` pasa por dos compuertas, en este orden:
 * 1. **«Antes de seguir»** (WP-USO-FINAL UF-01, UF-D4): con una sesión, primero lo que le falta a la cuenta para seguir,
 *    como su nombre personal. Es la misma compuerta que la de `/account`.
 * 2. **El segundo factor del profesional** (UF-11, UF-D12): antes de ver a una persona, el código de la aplicación de
 *    códigos, una vez por sesión; la primera vez, se configura. `/account` no lo pide: es de la persona. Desde DL-177
 *    (2026-11-18) la API responde NOT_REQUIRED a todo profesional y esta compuerta deja pasar sin mostrar nada; queda
 *    puesta para cuando vuelva una verificación (la próxima será un código por correo, que hoy no existe).
 *
 * ED-02 y ED-65 (WP-EDITORES-PROFESIONAL): un enlace interno con cambios sin guardar guarda antes de salir o pregunta
 * (`SalidaSegura`).
 *
 * La escala fina del escritorio (Dirección, 29/11): `.superficie-escritorio` marca la página para que globals.css baje la
 * letra base a 14 px (`html:has(...)`). No dibuja nada: `display: contents`.
 */
export default function LayoutDelEspacioProfesional({ children }: { children: ReactNode }) {
  return (
    <div className="superficie-escritorio">
      <SalidaSegura>
        <SoloConEspacioProfesional>
          <AntesDeSeguir espacio="pro">
            <SegundoFactorDelProfesional>{children}</SegundoFactorDelProfesional>
          </AntesDeSeguir>
        </SoloConEspacioProfesional>
      </SalidaSegura>
    </div>
  );
}
