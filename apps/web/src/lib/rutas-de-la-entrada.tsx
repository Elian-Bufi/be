'use client';

/**
 * Adónde llevan los enlaces de entrar, crear la cuenta y recuperarla. Los formularios son uno solo para las dos caras: en las
 * páginas públicas van a las de siempre y, dentro de la entrada de la versión nueva, a las suyas.
 * `alEntrar` es adónde va quien entra sin un retorno pedido; `null`, al inicio de su cuenta (`destinoAlEntrar`).
 */
import { createContext, useContext, type ReactNode } from 'react';

export interface RutasDeLaEntrada {
  readonly entrar: string;
  readonly crear: string;
  readonly recuperar: string;
  readonly alEntrar: string | null;
  /** La cara nueva: «Ver» en las contraseñas y lo que lleva a otra pantalla, como botones en una fila. */
  readonly versionNueva: boolean;
}

const LAS_PUBLICAS: RutasDeLaEntrada = { entrar: '/login', crear: '/register', recuperar: '/recover', alEntrar: null, versionNueva: false };
/** Quien no tiene el espacio profesional va igual a su Inicio: lo decide `destinoAlEntrar` con lo que informa la API. */
const LAS_NUEVAS: RutasDeLaEntrada = { entrar: '/nuevo/entrar', crear: '/nuevo/entrar/cuenta', recuperar: '/nuevo/entrar/clave', alEntrar: '/nuevo', versionNueva: true };

/** A qué entrada se manda a quien se quedó sin sesión: desde la versión nueva, a la suya. */
export const entradaDesde = (ruta: string) => (ruta === '/nuevo' || ruta.startsWith('/nuevo/') ? LAS_NUEVAS : LAS_PUBLICAS).entrar;

const Rutas = createContext(LAS_PUBLICAS);

export const useRutasDeLaEntrada = () => useContext(Rutas);

export function ConLasRutasNuevas({ children }: { children: ReactNode }) {
  return <Rutas.Provider value={LAS_NUEVAS}>{children}</Rutas.Provider>;
}
