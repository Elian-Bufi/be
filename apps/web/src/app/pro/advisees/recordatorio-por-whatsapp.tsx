'use client';

/**
 * Pedido de Dirección del 2026-12-02: «Recordáselo por WhatsApp», en el Resumen de Nutrición y de Entrenamiento.
 * - Aparece solo cuando el marco, que ya leyó API-DSH-03, ve que el área está disponible y la persona no tiene registros en
 *   los últimos días. Si todavía no leyó, no pudo leer o hay registros, no se dibuja: nunca dice «no registra» sin saberlo.
 * - Abre WhatsApp en otra pestaña con el mensaje ya escrito (`lib/recordatorio-por-whatsapp.ts`): al teléfono que la
 *   persona cargó, o a elegir el contacto. El mensaje no lleva datos de salud, y el enlace abre la app de BE (`/abrir`).
 * Una acción discreta, sin colores de alarma.
 */
import { useEffect, useState } from 'react';
import { Icono } from '../../../components/icono';
import { enlaceDeRecordatorio, enlaceParaAbrirLaApp, mensajeDeRecordatorio, type AreaDelRecordatorio } from '../../../lib/recordatorio-por-whatsapp';
import { usePerfilDeLaPersona } from './datos-de-la-persona';
import { usePersonaDelArea, useResumenDelMarco } from './marco-del-area';

export function RecordatorioPorWhatsApp({ area }: { area: AreaDelRecordatorio }) {
  const resumen = useResumenDelMarco();
  const perfil = usePerfilDeLaPersona();
  const nombre = usePersonaDelArea();
  // El origen del website se lee en el navegador, después de montar (el servidor no lo sabe).
  const [origen, setOrigen] = useState<string | null>(null);
  useEffect(() => setOrigen(window.location.origin), []);

  if (resumen === null || resumen === 'nada' || origen === null) return null;
  const dominio = area === 'NUTRICION' ? resumen.nutrition : resumen.training;
  if (!dominio.available) return null;
  const registros = dominio.summary === null ? 0 : area === 'NUTRICION' ? (dominio.summary as { registeredIntakes: number }).registeredIntakes : (dominio.summary as { registeredExecutions: number }).registeredExecutions;
  if (registros > 0) return null;

  const href = enlaceDeRecordatorio(perfil?.phone ?? null, mensajeDeRecordatorio(area, nombre, enlaceParaAbrirLaApp(origen)));
  return (
    <p className="recordatorio-por-whatsapp nota" data-recordatorio-por-whatsapp={area}>
      No hay registros en los últimos días.{' '}
      <a className="boton boton--discreto boton--compacto" href={href} target="_blank" rel="noopener noreferrer" data-recordar-por-whatsapp>
        <Icono nombre="texto" tamano={15} />
        Recordáselo por WhatsApp
        <span className="visualmente-oculto"> (se abre en otra pestaña)</span>
      </a>
    </p>
  );
}
