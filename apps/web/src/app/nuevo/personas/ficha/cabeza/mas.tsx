'use client';

/** «Más»: lo que se hace de vez en cuando con esta persona. Cada cosa se abre encima de la pestaña que se mira. */
import type { NombreDeIcono } from '@be/domain';
import { Icono } from '../../../../../components/icono';
import { MenuDeAcciones } from '../../../../../components/menu-de-acciones';
import { useNombresOcultos } from '../../../../../lib/nombres-ocultos';
import { useFicha } from '../usar-ficha';

const conIcono = (nombre: NombreDeIcono) => <Icono nombre={nombre} tamano={18} />;

export function Mas() {
  const { abrir, areas } = useFicha();
  const ocultos = useNombresOcultos();
  const sinAreas = areas.length === 0 ? 'Hoy no ves ninguna de sus áreas' : null;
  return (
    <MenuDeAcciones
      rotulo="lo que se puede hacer con esta persona"
      texto="Más"
      acciones={[
        {
          clave: 'whatsapp',
          texto: 'Escribirle por WhatsApp',
          icono: conIcono('texto'),
          // El número y el saludo dicen quién es.
          noSePuede: ocultos ? 'Con los nombres ocultos no se abre' : null,
          alElegir: () => abrir({ que: 'whatsapp' }),
        },
        { clave: 'nota', texto: 'Nota de coordinación', icono: conIcono('asesorados'), detalle: 'Para quien la acompaña en otra área', noSePuede: sinAreas, alElegir: () => abrir({ que: 'nota' }) },
        { clave: 'historia', texto: 'Historia anterior a BE', icono: conIcono('linea-de-tiempo'), detalle: 'Lo que hizo con otro profesional', noSePuede: sinAreas, alElegir: () => abrir({ que: 'historia' }) },
        { clave: 'acceso', texto: 'Qué comparte con vos', icono: conIcono('acceso'), alElegir: () => abrir({ que: 'acceso' }) },
        { clave: 'recorrido', texto: 'Ver el recorrido', icono: conIcono('ayuda'), detalle: 'Qué hay en esta pantalla', alElegir: () => abrir({ que: 'recorrido' }) },
      ]}
    />
  );
}
