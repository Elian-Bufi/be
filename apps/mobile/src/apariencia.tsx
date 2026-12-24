/**
 * Apariencia de la APK (Dirección, 2026-09-30): «Azul noche» (predeterminada) o «Claro», como el website. La elige la
 * persona en Cuenta y queda guardada en este teléfono (no viaja a la cuenta ni a otros dispositivos).
 *
 * El estado vive en la raíz de la app: al cambiarlo, la raíz se vuelve a dibujar y con ella toda la app, sin perder la
 * pantalla en la que está la persona ni su sesión. Si el teléfono no deja leer o guardar la preferencia, se usa la
 * predeterminada y el cambio vale mientras la app esté abierta: nunca se rompe por eso.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { esTema, fijarTema, TEMAS, temaVigente, type Tema } from './tema';
import { StyleSheet, Text, View } from 'react-native';
import { useApariencia, type Apariencia } from './contexto-de-apariencia';
import { estilos, Segmentos } from './ui';
import { DONDE_SE_GUARDA } from './donde-se-guarda';

// El contexto vive aparte (`contexto-de-apariencia.ts`) para que el ícono de la familia lo lea sin un círculo de
// importaciones con `ui.tsx`; se reexporta acá, donde lo buscan las pantallas.
export { ProveedorDeApariencia, useApariencia, type Apariencia } from './contexto-de-apariencia';

/** La misma clave que el website (`apps/web/src/lib/apariencia.ts`). */
export const CLAVE_DE_APARIENCIA = 'be-apariencia';
export const NOMBRE_DEL_TEMA: Readonly<Record<Tema, string>> = { 'azul-noche': 'Azul noche', claro: 'Claro' };
/** Cuánto se espera la preferencia guardada antes de dibujar con la predeterminada. */
const ESPERA_MAXIMA_MS = 1500;

/**
 * Para la raíz: lee la preferencia guardada antes del primer dibujo (`lista`), y cambia y guarda el tema. Una
 * preferencia que llega después de la espera máxima no se aplica: el tema no cambia solo a mitad de uso.
 */
export function useAparienciaGuardada(): Apariencia & { readonly lista: boolean } {
  const [tema, setTema] = useState<Tema>(temaVigente());
  const [lista, setLista] = useState(false);
  const yaLista = useRef(false);
  useEffect(() => {
    const terminar = () => {
      if (yaLista.current) return;
      yaLista.current = true;
      setLista(true);
    };
    const limite = setTimeout(terminar, ESPERA_MAXIMA_MS);
    AsyncStorage.getItem(CLAVE_DE_APARIENCIA)
      .then((guardado) => {
        if (!yaLista.current && esTema(guardado)) {
          fijarTema(guardado);
          setTema(guardado);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        clearTimeout(limite);
        terminar();
      });
    return () => clearTimeout(limite);
  }, []);
  const cambiarTema = useCallback((nuevo: Tema) => {
    // Primero el tema vigente: el dibujo que dispara `setTema` ya lee los colores nuevos.
    fijarTema(nuevo);
    setTema(nuevo);
    AsyncStorage.setItem(CLAVE_DE_APARIENCIA, nuevo).catch(() => undefined);
  }, []);
  return { tema, cambiarTema, lista };
}

// En la web, un bloque dentro de una fila que salta de renglón mide lo que su texto entero: sin este tope, el selector era
// más ancho que la tarjeta y «Claro» quedaba tapado en el teléfono. En la APK el ancho ya llega hasta el de la fila.
const propios = StyleSheet.create({ selector: { maxWidth: '100%' } });

/**
 * El selector de Cuenta. Es una preferencia visual, como la figura de «Mi evolución», y usa las mismas píldoras
 * (`Segmentos`, rol radiogroup): siempre hay un tema elegido.
 */
export function SelectorDeApariencia() {
  const { tema, cambiarTema } = useApariencia();
  return (
    <View style={[estilos.campo, propios.selector]}>
      <Text style={estilos.etiqueta}>Colores de la app</Text>
      <Text style={estilos.tenue}>{`Azul noche es la predeterminada. ${DONDE_SE_GUARDA.loQueElijas}`}</Text>
      <Segmentos etiqueta="Colores de la app" opciones={TEMAS.map((t) => ({ valor: t, texto: NOMBRE_DEL_TEMA[t] }))} valor={tema} alElegir={cambiarTema} />
    </View>
  );
}
