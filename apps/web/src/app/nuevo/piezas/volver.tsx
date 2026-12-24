/** Volver a la lista de plantillas, con los filtros que tenía. Y lo que se ve cuando la que se quiso abrir no se pudo leer. */
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { Falla } from './falla';

export function Volver({ href }: { href: string }) {
  return (
    <Enlace href={href} className="be-volver">
      <Icono nombre="volver" tamano={18} />
      Plantillas
    </Enlace>
  );
}

export function NoSeAbrio({ href, texto, reintentar }: { href: string; texto: string; reintentar: (() => void) | null }) {
  return (
    <>
      <header className="be-abierta">
        <Volver href={href} />
      </header>
      <Falla texto={texto} reintentar={reintentar ?? undefined} />
    </>
  );
}
