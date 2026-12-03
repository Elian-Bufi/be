'use client';

/**
 * Navegación de las rutas con sesión. Dos espacios separados (10-B01; criterio 11A n.º 1): el del asesorado vive bajo
 * `/account` y nunca bajo `/pro` (DL-025); el profesional tiene su propio espacio en `/pro` (DL-041).
 * Mostrar u ocultar un enlace no autoriza nada: cada operación la decide la API.
 *
 * WP-ESCRITORIO-AMABLE: en el espacio profesional quedan los cuatro lugares de trabajo; «Cuenta» está en el menú de la
 * esquina del encabezado (`MenuDeCuenta`).
 */
import { Enlace } from './enlace';
import { usePathname } from 'next/navigation';
import { useRef } from 'react';
import { useActualALaVista } from './pestanas';
import { useRoles } from '../lib/roles';

/** DL-211: «Inicio» primero (`/account/home`, adonde entra la persona) y «Cuenta», la configuración, al final. */
const DE_CUENTA = [
  { href: '/account/home', texto: 'Inicio' },
  { href: '/account/relationships', texto: 'Vínculos' },
  { href: '/account/privacy', texto: 'Privacidad' },
  { href: '/account', texto: 'Cuenta' },
] as const;

/**
 * `tambien`: rutas que viven en otra carpeta pero son parte de la sección, como dicen sus migas. «Mis alimentos»
 * (/pro/foods) es de «Plantillas y habituales»; sin esto, el menú marcaba «Espacio profesional» (recorrido del tutor, 29/11).
 */
const PROFESIONAL = [
  { href: '/pro', texto: 'Espacio profesional' },
  { href: '/pro/templates', texto: 'Plantillas y habituales', tambien: ['/pro/foods'] },
  { href: '/pro/recipes', texto: 'Mis recetas' },
  { href: '/pro/exercises', texto: 'Mis ejercicios' },
] as const;

type EnlaceDeLaBarra = { readonly href: string; readonly texto: string; readonly tambien?: readonly string[] };

/** DL-218: con el espacio profesional, la barra de la persona lo ofrece al final; aparece solo cuando la API lo informa. */
const AL_ESPACIO_PROFESIONAL = { href: '/pro', texto: 'Espacio profesional' } as const;

export function NavegacionDeCuenta() {
  const { lectura } = useRoles();
  const conEspacio = lectura.tipo === 'listo' && lectura.roles.esProfesional;
  return <Navegacion etiqueta="Tu cuenta" enlaces={conEspacio ? [...DE_CUENTA, AL_ESPACIO_PROFESIONAL] : DE_CUENTA} />;
}

export function NavegacionProfesional() {
  // El recorrido del Espacio profesional ilumina la barra: «Plantillas y habituales», «Mis recetas» y «Mis ejercicios».
  return <Navegacion etiqueta="Espacio profesional" enlaces={PROFESIONAL} delEspacio />;
}

/** Cuánto de la ruta cubre el enlace: el largo de su prefijo más largo que la contiene; 0 si no la contiene. */
const cobertura = (ruta: string, e: EnlaceDeLaBarra): number =>
  Math.max(0, ...[e.href, ...(e.tambien ?? [])].filter((p) => ruta === p || ruta.startsWith(`${p}/`)).map((p) => p.length));

function Navegacion({ etiqueta, enlaces, delEspacio = false }: { etiqueta: string; enlaces: readonly EnlaceDeLaBarra[]; delEspacio?: boolean }) {
  const ruta = usePathname();
  // La sección actual es el enlace más específico que contiene la ruta: /account/relationships/detail marca «Vínculos».
  const actual = enlaces
    .map((e) => ({ href: e.href, largo: cobertura(ruta, e) }))
    .filter((e) => e.largo > 0)
    .sort((a, b) => b.largo - a.largo)[0]?.href;
  // DL-113: en el teléfono la línea se desplaza de costado; la sección actual queda siempre a la vista.
  const lista = useRef<HTMLUListElement>(null);
  useActualALaVista(lista, actual);
  // ED-02: con cambios sin guardar, un enlace de la barra guarda antes o pregunta (en /pro; en /account no hay editores).
  const items = (
    <ul ref={lista} className="desplazable-x">
      {enlaces.map((e) => (
        <li key={e.href}>
          <Enlace href={e.href} aria-current={e.href === actual ? (ruta === e.href ? 'page' : 'location') : undefined}>
            {e.texto}
          </Enlace>
        </li>
      ))}
    </ul>
  );
  return delEspacio ? (
    <nav className="navegacion" aria-label={etiqueta} data-recorrido="navegacion-profesional">
      {items}
    </nav>
  ) : (
    <nav className="navegacion" aria-label={etiqueta}>
      {items}
    </nav>
  );
}
