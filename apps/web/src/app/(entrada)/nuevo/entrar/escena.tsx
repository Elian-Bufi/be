import type { ReactNode } from 'react';
import { Enlace } from '../../../../components/enlace';
import isotipo from '../../../../marca/isotipo-96.png';
import { LETRAS_DE_LA_VERSION_NUEVA } from '../../../../letra/letra-de-la-version-nueva';
import '../../../nuevo/nuevo.css';
import { AroDelAnio } from './aro-del-anio';
import './entrar.css';

/**
 * Lo primero que se ve de BE sin haber entrado: lo que hay que hacer de un lado y el año alrededor del logo del otro. La usan la entrada
 * de la versión nueva, la invitación y «Abrí BE en tu teléfono».
 * `paraQuienInvitan`: quien llega con una invitación o un recordatorio no viene a contratar BE; la marca lleva al inicio, el aro se ve
 * también en el teléfono y al pie, en lugar de «Instituciones», está «Qué es BE» (en el teléfono la marca de arriba no se ve).
 */
export function Escena({ children, paraQuienInvitan = false }: { readonly children: ReactNode; readonly paraQuienInvitan?: boolean }) {
  return (
    <div className={`be be-entrar ${LETRAS_DE_LA_VERSION_NUEVA}`} data-tema="azul-noche">
      <a className="saltar" href="#contenido">
        Saltar al contenido
      </a>
      <div className="be-entrar__lado">
        <header>
          <Enlace href={paraQuienInvitan ? '/' : '/nuevo/entrar'} className="be-marca" aria-label={paraQuienInvitan ? 'BE, ir al inicio' : 'BE, la entrada'}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={isotipo.src} width={30} height={30} alt="" />
            BE
          </Enlace>
        </header>
        <main id="contenido" className="be-entrar__cuerpo">
          {children}
          <noscript>
            <p>Si algo no aparece, prendé JavaScript en este navegador.</p>
          </noscript>
        </main>
        <footer>
          <Enlace className="be-boton be-boton--quieto be-boton--compacto" href={paraQuienInvitan ? '/' : '/nuevo/instituciones'}>
            {paraQuienInvitan ? 'Qué es BE' : 'Instituciones'}
          </Enlace>
          <Enlace className="be-boton be-boton--quieto be-boton--compacto" href="/legal/terminos">Términos</Enlace>
          <Enlace className="be-boton be-boton--quieto be-boton--compacto" href="/legal/privacidad">Privacidad</Enlace>
          <Enlace className="be-boton be-boton--quieto be-boton--compacto" href="/help">Ayuda</Enlace>
        </footer>
      </div>
      <AroDelAnio enElTelefono={paraQuienInvitan} />
    </div>
  );
}
