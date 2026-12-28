'use client';

/** Las ventanas que se abren desde cualquier pantalla (`abrir.tsx`). Cada una se descarga la primera vez que se la usa. */
import dynamic from 'next/dynamic';
import { useSesion } from '../../../lib/sesion';
import { useSesionPerdida } from '../../../lib/sesion-requerida';
import { useAbrir, useLasAbiertas } from './abrir';

const Buscador = dynamic(() => import('../buscar/buscar').then((m) => m.Buscador), { ssr: false });
const VentanaDeInvitar = dynamic(() => import('../invitar/invitar').then((m) => m.VentanaDeInvitar), { ssr: false });
const VentanaDePedir = dynamic(() => import('../invitar/pedir').then((m) => m.VentanaDePedir), { ssr: false });
const CajonDeLosQueEsperan = dynamic(() => import('../invitar/esperan').then((m) => m.CajonDeLosQueEsperan), { ssr: false });
const VentanaDeLasPrimerasSesiones = dynamic(() => import('../personas/primeras-sesiones').then((m) => m.VentanaDeLasPrimerasSesiones), { ssr: false });

export function VentanasDelMarco() {
  const { sesion } = useSesion();
  const { sesionPerdida } = useSesionPerdida('/nuevo/semana');
  const { cerrar } = useAbrir();
  const abiertas = useLasAbiertas();
  if (!sesion) return null;
  const comunes = { token: sesion.token, identidadId: sesion.identidadId, sesionPerdida, alCerrar: cerrar };
  return abiertas.map(({ n, cual }) => {
    switch (cual.que) {
      case 'buscar':
        return <Buscador key={n} {...comunes} />;
      case 'invitar':
        return <VentanaDeInvitar key={n} {...comunes} como={cual.como ?? null} />;
      case 'pedir':
        return <VentanaDePedir key={n} {...comunes} />;
      case 'primera':
        return <VentanaDeLasPrimerasSesiones key={n} {...comunes} />;
      case 'esperan':
        return <CajonDeLosQueEsperan key={n} {...comunes} enLoAnterior={cual.enLoAnterior ?? false} />;
    }
  });
}
