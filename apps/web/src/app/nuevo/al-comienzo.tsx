'use client';

/** El sitio se exporta sin servidor: la redirección la hace la página, y sin dejar esta parada en el historial. */
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Cargando } from '../../components/estados';

export function AlComienzo() {
  const router = useRouter();
  useEffect(() => router.replace('/nuevo/plantillas'), [router]);
  return <Cargando />;
}
