import type { ReactNode } from 'react';
import { Enlace } from '../../../../components/enlace';
import isotipo from '../../../../marca/isotipo-96.png';
import { LETRAS_DE_LA_VERSION_NUEVA } from '../../../../letra/letra-de-la-version-nueva';
import { ConLasRutasNuevas } from '../../../../lib/rutas-de-la-entrada';
import '../../../nuevo/nuevo.css';
import { AroDelAnio } from './aro-del-anio';
import './entrar.css';

/**
 * La entrada de la versión nueva (`/nuevo/entrar…`). Va en un grupo de rutas aparte porque todavía no hay sesión: el marco de
 * `/nuevo` y sus compuertas la piden. Las páginas públicas de siempre siguen iguales.
 */
export default function LayoutDeLaEntrada({ children }: { children: ReactNode }) {
  return (
    <div className={`be be-entrar ${LETRAS_DE_LA_VERSION_NUEVA}`} data-tema="azul-noche">
      <div className="be-entrar__lado">
        <header>
          <Enlace href="/nuevo/entrar" className="be-marca" aria-label="BE, la entrada">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={isotipo.src} width={30} height={30} alt="" />
            BE
          </Enlace>
        </header>
        <main id="contenido" className="be-entrar__cuerpo">
          <ConLasRutasNuevas>{children}</ConLasRutasNuevas>
        </main>
        <footer>
          <Enlace className="be-boton be-boton--quieto be-boton--compacto" href="/nuevo/instituciones">Para instituciones</Enlace>
          <Enlace className="be-boton be-boton--quieto be-boton--compacto" href="/legal/terminos">Términos</Enlace>
          <Enlace className="be-boton be-boton--quieto be-boton--compacto" href="/legal/privacidad">Privacidad</Enlace>
          <Enlace className="be-boton be-boton--quieto be-boton--compacto" href="/help">Ayuda</Enlace>
        </footer>
      </div>
      <AroDelAnio />
    </div>
  );
}
