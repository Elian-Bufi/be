'use client';

/**
 * En la versión nueva conviven dos lugares que no comparten nada más que la apariencia: el espacio profesional, con sus compuertas, y
 * Administración, con otra sesión. Se elige por la dirección, así ninguno monta lo del otro: ni pide sus datos ni redirige a su entrada.
 */
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { esDeAdministracion } from '../../../lib/sesion';

export function SegunDonde({ administracion, children }: { administracion: ReactNode; children: ReactNode }) {
  return esDeAdministracion(usePathname()) ? administracion : children;
}
