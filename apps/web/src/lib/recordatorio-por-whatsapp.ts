/**
 * Pedido de Dirección del 2026-12-02: desde el Resumen de un área, el profesional le recuerda a la persona por WhatsApp que
 * registre, con un mensaje ya escrito que lleva un enlace (`/abrir` del website) que abre la app de BE.
 * - Con el teléfono que la persona cargó en su perfil: `https://wa.me/<dígitos>?text=<texto>`; sin él, `https://wa.me/?text=<texto>`
 *   y el profesional elige el contacto.
 * - El mensaje es corto y cálido, sin calificar ni retar, y no lleva ningún dato de salud: ni pesos, ni cifras, ni cuántos
 *   días pasaron sin registrar. Lo único propio es el nombre que ya muestra la ficha.
 * Lógica pura, sin React: se prueba en Node.
 */
import { enlaceDeWhatsApp } from '@be/domain';

/** Antropometría no lo lleva: una toma no se «registra» día a día, y recordarla por WhatsApp no tiene sentido. */
export type AreaDelRecordatorio = 'NUTRICION' | 'ENTRENAMIENTO';

/** Cómo empieza la referencia neutral de `referenciaNeutral` («Persona · d21da6»). */
const PREFIJO_NEUTRAL = 'Persona ·';

/** La parte final del enlace de cada área: `/abrir/nutricion` abre Nutrición y `/abrir/entrenamiento`, Entrenamiento. */
export const RUTA_PARA_ABRIR_POR_AREA: Record<AreaDelRecordatorio, string> = { NUTRICION: '/abrir/nutricion', ENTRENAMIENTO: '/abrir/entrenamiento' };

/**
 * El enlace que abre la app de BE: la página `/abrir` del website (con los App Links verificados, abre la APK directo). Con
 * el área, abre la pantalla principal de esa área (`/abrir/nutricion`, `/abrir/entrenamiento`); sin ella, Inicio.
 */
export const enlaceParaAbrirLaApp = (origenWeb: string, area?: AreaDelRecordatorio): string =>
  `${origenWeb.replace(/\/+$/, '')}${area ? RUTA_PARA_ABRIR_POR_AREA[area] : '/abrir'}`;

/**
 * El mensaje. Con «Ocultar nombres» el marco muestra una referencia neutral («Persona · d21da6»), que no se le puede
 * escribir a nadie: ahí el saludo va sin nombre.
 */
export function mensajeDeRecordatorio(area: AreaDelRecordatorio, nombre: string | null, enlace: string): string {
  const propio = nombre && !nombre.startsWith(PREFIJO_NEUTRAL) ? nombre.trim() : '';
  const saludo = propio ? `Hola, ${propio}:` : 'Hola:';
  return area === 'NUTRICION'
    ? `${saludo} vi que estos días no hay comidas registradas en BE. ¿Todo bien? Cuando puedas, entrá a la app y cargalas: ${enlace}`
    : `${saludo} vi que estos días no hay entrenamientos registrados en BE. ¿Todo bien? Cuando puedas, entrá a la app: ${enlace}`;
}

/**
 * Crítica de Dirección del 2026-12-04: al activar una versión nueva del plan, avisarle a la persona por WhatsApp que
 * tiene una planificación nueva para ver. Sin datos de salud: ni calorías, ni ejercicios, ni cambios; solo que está.
 */
export function mensajeDePlanNuevo(area: AreaDelRecordatorio, nombre: string | null, enlace: string): string {
  const propio = nombre && !nombre.startsWith(PREFIJO_NEUTRAL) ? nombre.trim() : '';
  const saludo = propio ? `Hola, ${propio}:` : 'Hola:';
  const cual = area === 'NUTRICION' ? 'de Nutrición' : 'de Entrenamiento';
  return `${saludo} ya tenés tu plan nuevo ${cual} en BE. Entrá a verlo cuando puedas: ${enlace}`;
}

/** Solo el saludo, para seguir escribiendo: al número de la persona o, sin él, a elegir el contacto. Una referencia neutral no se saluda. */
export function enlaceParaEscribirle(telefono: string | null, nombre: string | null): string {
  const propio = nombre && !nombre.startsWith(PREFIJO_NEUTRAL) ? nombre.trim() : '';
  return enlaceDeRecordatorio(telefono, propio ? `Hola, ${propio}:` : 'Hola:');
}
/**
 * Crítica del 2026-12-04 · «Escribir por WhatsApp» en la ficha sin el celular de la persona: el saludo escrito y sin
 * número, para que el profesional elija el contacto.
 */
export const enlaceParaElegirElContacto = (nombre: string | null): string => enlaceParaEscribirle(null, nombre);

/** El enlace de WhatsApp con el texto ya escrito: al número de la persona si BE lo tiene, o a elegir el contacto. */
export function enlaceDeRecordatorio(telefono: string | null, texto: string): string {
  const base = telefono ? enlaceDeWhatsApp(telefono) : 'https://wa.me/';
  return `${base}?text=${encodeURIComponent(texto)}`;
}
