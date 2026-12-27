/**
 * Las letras de la versión nueva (Dirección, 2026-12-24): las cuatro familias del kit de BE, incluidas en la app. No se
 * bajan de ningún servicio ni se instala un paquete de letras: son siete archivos de `assets/letra`, con su licencia al
 * lado (OFL 1.1), y este es el único que los lee (`scripts/letra-de-la-app.test.cjs`).
 *
 * - **Poppins** para títulos y cifras grandes; **Inter** para leer y para los botones; **IBM Plex Mono** para horas,
 *   unidades y ejes; **Instrument Serif**, en cursiva, para una sola palabra de la frase de arriba.
 * - **Una familia por peso.** Android elige el archivo por el nombre de la familia: con un peso aparte (`fontWeight`)
 *   buscaría otro archivo de la misma familia, no lo encontraría y engrosaría la letra a mano. Por eso ninguna pieza nueva
 *   usa `fontWeight`: cambia de familia.
 * - **Si no llegan a tiempo, la app no espera:** se dibuja con la letra del teléfono. En la web el nombre va con su
 *   respaldo, porque sin él el navegador usaría una letra con remates.
 */
import { isLoaded, loadAsync } from 'expo-font';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

const ARCHIVOS = {
  'be-titulo-300': require('../../assets/letra/poppins-300.ttf'),
  'be-titulo-500': require('../../assets/letra/poppins-500.ttf'),
  'be-texto-400': require('../../assets/letra/inter-400.ttf'),
  'be-texto-500': require('../../assets/letra/inter-500.ttf'),
  'be-dato-400': require('../../assets/letra/ibm-plex-mono-400.ttf'),
  'be-dato-500': require('../../assets/letra/ibm-plex-mono-500.ttf'),
  'be-realce': require('../../assets/letra/instrument-serif-400-italica.ttf'),
} as const;
type Familia = keyof typeof ARCHIVOS;

const RESPALDO_EN_LA_WEB: Readonly<Record<'texto' | 'dato' | 'realce', string>> = {
  texto: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  dato: 'ui-monospace, "Roboto Mono", Consolas, monospace',
  realce: 'Georgia, "Times New Roman", serif',
};
const familia = (f: Familia, respaldo: keyof typeof RESPALDO_EN_LA_WEB = 'texto'): string => (Platform.OS === 'web' ? `${f}, ${RESPALDO_EN_LA_WEB[respaldo]}` : f);

/** El nombre de cada letra, para `fontFamily`. */
export const LETRA = {
  tituloFino: familia('be-titulo-300'),
  titulo: familia('be-titulo-500'),
  texto: familia('be-texto-400'),
  textoFuerte: familia('be-texto-500'),
  dato: familia('be-dato-400', 'dato'),
  datoFuerte: familia('be-dato-500', 'dato'),
  realce: familia('be-realce', 'realce'),
} as const;

/** Cuánto se esperan antes de dibujar con la letra del teléfono. */
const ESPERA_MAXIMA_MS = 1500;

const yaEstan = (): boolean => (Object.keys(ARCHIVOS) as Familia[]).every((f) => isLoaded(f));

/**
 * Para la raíz: lee las letras la primera vez que hacen falta (`activa`) y dice cuándo se puede dibujar. Queda lista
 * también si fallan o si tardan más que la espera: una letra nunca deja a nadie afuera de la app.
 */
export function useLetrasDeLaVersionNueva(activa: boolean): boolean {
  const [listas, setListas] = useState(yaEstan);
  useEffect(() => {
    if (!activa || listas) return;
    let vigente = true;
    const terminar = () => {
      if (vigente) setListas(true);
    };
    const limite = setTimeout(terminar, ESPERA_MAXIMA_MS);
    loadAsync(ARCHIVOS)
      .catch(() => undefined)
      .finally(terminar);
    return () => {
      vigente = false;
      clearTimeout(limite);
    };
  }, [activa, listas]);
  return listas;
}
