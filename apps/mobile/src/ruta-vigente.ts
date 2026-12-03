/**
 * La pantalla vigente, para saber si la persona se movió mientras se esperaba una respuesta (DL-214, crítica E03 de la
 * 0.33). App.tsx lleva la cuenta de las navegaciones y la ofrece con `ContextoDeLaRutaVigente`; quien empieza algo largo
 * toma la marca al empezar y, después de cada espera, mira si sigue siendo la misma.
 *
 * Antes se preguntaba si la tarjeta que tocó la persona seguía montada. En Inicio, «Empezar» cambia la tarjeta de la
 * sesión por la de la sesión en curso apenas arranca la corrida: la que llamó se desmonta aunque la persona no se haya
 * movido, y la app se quedaba en Inicio con «Continuar». Lo que importa no es la tarjeta sino la pantalla.
 *
 * La marca es un número que cambia con cada navegación (también al volver a la misma pantalla por otro camino): comparar
 * rutas por igualdad no alcanzaría, porque las raíces de la barra son siempre el mismo objeto.
 */
import { createContext, useContext } from 'react';

/** Devuelve la marca de la pantalla vigente: cambia con cada navegación. */
export type MarcaDeLaRuta = () => number;

/** Fuera de App.tsx (pruebas, piezas sueltas), la marca no cambia nunca: se navega como antes de esperar. */
export const ContextoDeLaRutaVigente = createContext<MarcaDeLaRuta>(() => 0);

export function useRutaVigente(): MarcaDeLaRuta {
  return useContext(ContextoDeLaRutaVigente);
}

/** Si la persona sigue en la pantalla en que empezó la espera. */
export const sigueEnLaMismaPantalla = (desde: number, ahora: number): boolean => desde === ahora;
