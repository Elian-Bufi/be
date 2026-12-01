'use client';

/**
 * La barra de la consola de Administración: la marca con «Administración» al lado, la navegación por secciones (con la
 * sesión abierta; `navegacion-administrativa.tsx`) y, en la esquina, el menú de la cuenta administrativa. Sin el segundo
 * factor vigente, una línea debajo dice cómo abrir las secciones. Usa las mismas clases que la barra del website
 * (`Encabezado`), pero no la sesión común: ni la campana de novedades ni «Datos de la cuenta», que son de profesionales y
 * personas.
 */
import { COPY_ADMINISTRACION } from '@be/domain';
import Link from 'next/link';
import isotipo from '../../marca/isotipo-96.png';
import { MenuAdministrativo } from './menu-administrativo';
import { AvisoDeSeccionesCerradas, NavegacionAdministrativa } from './navegacion-administrativa';

const C = COPY_ADMINISTRACION.consola;

export function EncabezadoAdministrativo() {
  return (
    <header className="encabezado encabezado--administracion">
      <a className="saltar" href="#contenido">
        Saltar al contenido
      </a>
      <Link href="/admin" className="encabezado__marca" aria-label={`BE · ${C.nombre}, ir a ${C.profesionales}`}>
        {/* El isotipo es decorativo: el nombre accesible del enlace ya dice «BE · Administración». */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={isotipo.src} width={36} height={36} alt="" />
        <span aria-hidden="true">BE</span>
        <span className="encabezado__ambito" aria-hidden="true">
          {C.nombre}
        </span>
      </Link>
      <NavegacionAdministrativa />
      <MenuAdministrativo />
      <AvisoDeSeccionesCerradas />
    </header>
  );
}
