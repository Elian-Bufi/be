'use client';

/**
 * Pedido de Dirección del 2026-12-02: «Recordáselo por WhatsApp» y «Copiar el enlace», en el Resumen de Nutrición y de
 * Entrenamiento.
 * - Cuando el marco, que ya leyó API-DSH-03, ve que el área está disponible, se ofrece «Copiar el enlace»: el del área
 *   (`/abrir/nutricion` o `/abrir/entrenamiento`), para que el profesional escriba su propio mensaje. Si todavía no leyó o no
 *   pudo leer, no se dibuja nada.
 * - «Recordáselo por WhatsApp» aparece, además, solo cuando la persona no tiene registros en los últimos días: nunca dice
 *   «no registra» sin saberlo. Abre WhatsApp en otra pestaña con el mensaje ya escrito (`lib/recordatorio-por-whatsapp.ts`):
 *   al teléfono que la persona cargó, o a elegir el contacto. El mensaje no lleva datos de salud, y su enlace abre la app de
 *   BE en esa área. Con «Ocultar nombres» (TB-05) el enlace no lleva el número: se elige el contacto.
 * Acciones discretas, sin colores de alarma.
 */
import { useEffect, useRef, useState } from 'react';
import { Icono } from '../../../components/icono';
import { useNombresOcultos } from '../../../lib/nombres-ocultos';
import { enlaceDeRecordatorio, enlaceParaAbrirLaApp, mensajeDePlanNuevo, mensajeDeRecordatorio, type AreaDelRecordatorio } from '../../../lib/recordatorio-por-whatsapp';
import { telefonoALaVista } from '../../../lib/telefono-a-la-vista';
import { usePerfilDeLaPersona, useReleerElPerfil } from './datos-de-la-persona';
import { usePersonaDelArea, useResumenDelMarco } from './marco-del-area';

/**
 * Crítica de Dirección del 2026-12-04: en el aviso de «Versión N vigente desde hoy», «Avisale por WhatsApp», con el
 * mensaje ya escrito y el enlace que abre esa área de la app. Al número que la persona cargó, o a elegir el contacto.
 * Crítica del 2026-12-04: el perfil se vuelve a leer al aparecer el aviso (recién se activó el plan) y al acercarse al
 * botón: si la persona cargó su celular desde la app mientras la web estaba abierta, el enlace sale con el número.
 */
export function AvisarPlanNuevoPorWhatsApp({ area }: { area: AreaDelRecordatorio }) {
  const perfil = usePerfilDeLaPersona();
  const releer = useReleerElPerfil();
  useEffect(() => releer(), [releer]);
  const nombre = usePersonaDelArea();
  const nombresOcultos = useNombresOcultos();
  const [origen, setOrigen] = useState<string | null>(null);
  useEffect(() => setOrigen(window.location.origin), []);
  if (origen === null) return null;
  const href = enlaceDeRecordatorio(telefonoALaVista(perfil?.phone, nombresOcultos), mensajeDePlanNuevo(area, nombre, enlaceParaAbrirLaApp(origen, area)));
  return (
    <a className="boton boton--discreto" href={href} target="_blank" rel="noopener noreferrer" data-avisar-plan-nuevo={area} onPointerEnter={releer} onFocus={releer}>
      <Icono nombre="texto" tamano={15} />
      Avisale por WhatsApp
      <span className="visualmente-oculto"> (se abre en otra pestaña)</span>
    </a>
  );
}

/** Cuánto queda a la vista «Enlace copiado». */
const COPIADO_MS = 2_500;

export function RecordatorioPorWhatsApp({ area }: { area: AreaDelRecordatorio }) {
  const resumen = useResumenDelMarco();
  const perfil = usePerfilDeLaPersona();
  const releer = useReleerElPerfil();
  const nombre = usePersonaDelArea();
  const nombresOcultos = useNombresOcultos();
  // El origen del website se lee en el navegador, después de montar (el servidor no lo sabe).
  const [origen, setOrigen] = useState<string | null>(null);
  useEffect(() => setOrigen(window.location.origin), []);
  const [copia, setCopia] = useState<'copiado' | 'fallo' | null>(null);
  const reloj = useRef<number | null>(null);
  const campo = useRef<HTMLInputElement | null>(null);
  useEffect(
    () => () => {
      if (reloj.current !== null) window.clearTimeout(reloj.current);
    },
    [],
  );
  // Si no se pudo copiar, el enlace queda a la vista y seleccionado: alcanza con copiarlo con el teclado.
  useEffect(() => {
    if (copia === 'fallo') campo.current?.select();
  }, [copia]);

  if (resumen === null || resumen === 'nada' || origen === null) return null;
  const dominio = area === 'NUTRICION' ? resumen.nutrition : resumen.training;
  if (!dominio.available) return null;
  const registros = dominio.summary === null ? 0 : area === 'NUTRICION' ? (dominio.summary as { registeredIntakes: number }).registeredIntakes : (dominio.summary as { registeredExecutions: number }).registeredExecutions;

  const enlace = enlaceParaAbrirLaApp(origen, area);

  async function copiar() {
    let resultado: 'copiado' | 'fallo' = 'fallo';
    try {
      await navigator.clipboard.writeText(enlace);
      resultado = 'copiado';
    } catch {
      resultado = 'fallo';
    }
    setCopia(resultado);
    if (reloj.current !== null) window.clearTimeout(reloj.current);
    // El enlace seleccionado se deja a la vista hasta que se copie o se vuelva a tocar el botón.
    if (resultado === 'copiado') reloj.current = window.setTimeout(() => setCopia(null), COPIADO_MS);
  }

  // Con «Ocultar nombres», el enlace no lleva el número (`wa.me/?text=`): el profesional elige el contacto.
  const href = registros > 0 ? null : enlaceDeRecordatorio(telefonoALaVista(perfil?.phone, nombresOcultos), mensajeDeRecordatorio(area, nombre, enlace));
  return (
    <p className="recordatorio-por-whatsapp nota" data-recordatorio-por-whatsapp={area}>
      {href ? (
        <>
          No hay registros en los últimos días.{' '}
          <a className="boton boton--discreto boton--compacto" href={href} target="_blank" rel="noopener noreferrer" data-recordar-por-whatsapp onPointerEnter={releer} onFocus={releer}>
            <Icono nombre="texto" tamano={15} />
            Recordáselo por WhatsApp
            <span className="visualmente-oculto"> (se abre en otra pestaña)</span>
          </a>{' '}
        </>
      ) : null}
      <button type="button" className="boton boton--discreto boton--compacto" onClick={() => void copiar()} data-copiar-el-enlace={area}>
        <Icono nombre="duplicar" tamano={15} />
        Copiar el enlace
      </button>
      <span className="nota" role="status" data-enlace-copiado>
        {copia === 'copiado' ? ' Enlace copiado' : copia === 'fallo' ? ' No se pudo copiar: seleccioná el enlace.' : ''}
      </span>
      {copia === 'fallo' ? <input ref={campo} type="text" readOnly value={enlace} aria-label="Enlace para abrir la app" data-enlace-para-copiar /> : null}
    </p>
  );
}