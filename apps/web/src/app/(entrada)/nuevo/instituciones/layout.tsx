import type { ReactNode } from 'react';
import { Enlace } from '../../../../components/enlace';
import isotipo from '../../../../marca/isotipo-96.png';
import { LETRAS_DE_LA_VERSION_NUEVA } from '../../../../letra/letra-de-la-version-nueva';
import '../../../nuevo/nuevo.css';
import './instituciones.css';

/** La página para gimnasios, estudios, clubes y consultorios (`/nuevo/instituciones`). Es pública: no pide cuenta ni lee datos. */
export default function LayoutDeInstituciones({ children }: { children: ReactNode }) {
  return (
    <div className={`be be-inst ${LETRAS_DE_LA_VERSION_NUEVA}`}>
      <header className="be-inst__barra" data-tema="azul-noche">
        <Enlace href="/nuevo/entrar" className="be-marca" aria-label="BE, la entrada">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={isotipo.src} width={30} height={30} alt="" />
          BE
        </Enlace>
        <Enlace className="be-boton be-boton--secundario" href="/nuevo/entrar">Entrar</Enlace>
      </header>
      {children}
      <footer className="be-inst__pie" data-tema="azul-noche">
        <p>
          <b>¿Trabajás por tu cuenta?</b> BE ya sirve para acompañar a tus personas.
        </p>
        <Enlace className="be-boton be-boton--secundario" href="/nuevo/entrar">Ver BE para profesionales</Enlace>
        <nav aria-label="Legales y ayuda">
          <Enlace className="be-boton be-boton--quieto be-boton--compacto" href="/legal/terminos">Términos</Enlace>
          <Enlace className="be-boton be-boton--quieto be-boton--compacto" href="/legal/privacidad">Privacidad</Enlace>
          <Enlace className="be-boton be-boton--quieto be-boton--compacto" href="/help">Ayuda</Enlace>
        </nav>
        {/* Sus licencias piden nombrarlas donde se los muestra. */}
        <small>Los cuerpos en 3D. Músculos: BodyParts3D, © The Database Center for Life Science, licencia CC Attribution 4.0 International, modificados. Cuerpo: Human Base Meshes, Blender Studio (CC0).</small>
      </footer>
    </div>
  );
}
