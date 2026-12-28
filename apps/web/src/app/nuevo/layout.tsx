import type { ReactNode } from 'react';
import { AntesDeSeguir } from '../../components/antes-de-seguir';
import { SalidaSegura } from '../../components/salida-segura';
import { SegundoFactorDelProfesional } from '../../components/segundo-factor-del-profesional';
import { SoloConEspacioProfesional } from '../../components/solo-con-espacio-profesional';
import { LETRAS_DE_LA_VERSION_NUEVA } from '../../letra/letra-de-la-version-nueva';
import { Marco } from './marco/marco';
import { SegunDonde } from './marco/segun-donde';
import './nuevo.css';

/**
 * La versión nueva del espacio profesional (Dirección, 2026-12-24): vive en `/nuevo/…`, en el mismo sitio y con la misma
 * sesión que `/pro/…`, que queda como estaba y a un toque. Se pasa pantalla por pantalla: lo que todavía no está acá se abre
 * en la versión anterior, y se dice.
 *
 * Pasa por las mismas compuertas que `/pro` (`app/pro/layout.tsx`), en el mismo orden: solo con el espacio profesional,
 * «Antes de seguir» y el segundo factor. La diferencia es que el marco, con la barra lateral, va por afuera: está siempre y
 * no se vuelve a montar al cambiar de página (`marco-de-la-espera.tsx`).
 *
 * `/nuevo/administracion` no pasa por nada de esto: tiene su propia sesión, con segundo factor, y su propio marco
 * (`administracion/layout.tsx`), igual que `/admin`.
 */
export default function LayoutDeLaVersionNueva({ children }: { children: ReactNode }) {
  return (
    <div className={`be ${LETRAS_DE_LA_VERSION_NUEVA}`}>
      <SegunDonde administracion={children}>
        <SalidaSegura>
          <Marco>
            <SoloConEspacioProfesional>
              <AntesDeSeguir espacio="pro">
                <SegundoFactorDelProfesional>{children}</SegundoFactorDelProfesional>
              </AntesDeSeguir>
            </SoloConEspacioProfesional>
          </Marco>
        </SalidaSegura>
      </SegunDonde>
    </div>
  );
}
