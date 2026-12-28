/**
 * Qué versión de la app usa la persona: la de siempre o la nueva (`version.ts`, decisión de Dirección del 2026-12-24).
 * Se guarda en este teléfono y se lee al abrir, igual que los colores de la app (`apariencia.tsx`), con las mismas reglas:
 * si el teléfono no deja leer o guardar, se usa la predeterminada y el cambio vale mientras la app esté abierta. Una
 * preferencia que llega después de la espera máxima no se aplica: la app no cambia sola a mitad de uso.
 *
 * El estado vive en la raíz (App.tsx), que elige qué dibujar. La sesión, la pantalla en la que está la persona y un
 * entrenamiento en curso no dependen de esto: cambiar de versión no los toca.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { DONDE_SE_GUARDA } from './donde-se-guarda';
import { estilos, Segmentos } from './ui';
import { CLAVE_DE_VERSION, NOMBRE_DE_LA_VERSION, versionDeEntrada, versionGuardada, VERSIONES, VERSION_PREDETERMINADA, type Version } from './version';

/** Cuánto se espera la preferencia guardada antes de dibujar con la predeterminada. */
const ESPERA_MAXIMA_MS = 1500;

export interface EleccionDeVersion {
  readonly version: Version;
  readonly cambiarVersion: (version: Version) => void;
}

/** Solo la web tiene dirección. */
const DE_ENTRADA = versionDeEntrada((globalThis as { readonly location?: { readonly hostname?: string } }).location?.hostname);
const ContextoDeVersion = createContext<EleccionDeVersion>({ version: VERSION_PREDETERMINADA, cambiarVersion: () => undefined });
export const ProveedorDeVersion = ContextoDeVersion.Provider;
export const useVersion = (): EleccionDeVersion => useContext(ContextoDeVersion);

/** Para la raíz: la versión guardada, leída antes del primer dibujo (`lista`), y cómo cambiarla. */
export function useVersionGuardada(): EleccionDeVersion & { readonly lista: boolean } {
  const [version, setVersion] = useState<Version>(DE_ENTRADA);
  const [lista, setLista] = useState(false);
  const yaLista = useRef(false);
  useEffect(() => {
    const terminar = () => {
      if (yaLista.current) return;
      yaLista.current = true;
      setLista(true);
    };
    const limite = setTimeout(terminar, ESPERA_MAXIMA_MS);
    AsyncStorage.getItem(CLAVE_DE_VERSION)
      .then((guardado) => {
        if (!yaLista.current) setVersion(versionGuardada(guardado, DE_ENTRADA));
      })
      .catch(() => undefined)
      .finally(() => {
        clearTimeout(limite);
        terminar();
      });
    return () => clearTimeout(limite);
  }, []);
  const cambiarVersion = useCallback((nueva: Version) => {
    setVersion(nueva);
    AsyncStorage.setItem(CLAVE_DE_VERSION, nueva).catch(() => undefined);
  }, []);
  return { version, cambiarVersion, lista };
}

/** Los textos del cambio, para quien usa la app. */
export const TEXTOS_DE_LA_VERSION = {
  titulo: 'Versión de la app',
  detalle: `Podés pasar de una a la otra cuando quieras: tus datos y lo que estés registrando siguen igual. ${DONDE_SE_GUARDA.loQueElijas}`,
} as const;

// En la web, un bloque dentro de una fila que salta de renglón mide lo que su texto entero (igual que en `apariencia.tsx`).
const propios = StyleSheet.create({ selector: { maxWidth: '100%' } });

/**
 * El selector de Perfil, con las mismas píldoras que los colores de la app: siempre hay una versión elegida. El título lo
 * pone la fila de Perfil, una sola vez; acá lo lleva el grupo para el lector de pantalla.
 */
export function SelectorDeVersion() {
  const { version, cambiarVersion } = useVersion();
  return (
    <View style={[estilos.campo, propios.selector]}>
      <Text style={estilos.tenue}>{TEXTOS_DE_LA_VERSION.detalle}</Text>
      <Segmentos etiqueta={TEXTOS_DE_LA_VERSION.titulo} opciones={VERSIONES.map((v) => ({ valor: v, texto: NOMBRE_DE_LA_VERSION[v] }))} valor={version} alElegir={cambiarVersion} />
    </View>
  );
}
