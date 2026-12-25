/**
 * El marco de la versión nueva: las piezas que App.tsx pone alrededor de cada pantalla (el fondo, la cabecera, la barra de
 * abajo y dónde termina el contenido) y las pantallas que ya se pasaron (por ahora, Inicio). Llevan los mismos nombres que
 * las de siempre y reciben lo mismo, así el armado de App.tsx es uno solo para las dos versiones y lo que se cambia es el
 * juego de piezas.
 *
 * El marco nuevo no tiene el desvanecido debajo de la cabecera ni el fundido arriba de la barra: la cabecera marca su
 * borde con una línea fina y la barra no flota.
 */
import { createElement, Fragment, useEffect, useState } from 'react';
import { versionALaVista, type Version } from '../version';
import { BarraNueva } from './barra';
import { CabeceraNueva } from './cabecera';
import { FondoNuevo } from './fondo';
import { PantallaDeInicioNueva } from './inicio/pantalla';
import { useLetrasDeLaVersionNueva } from './letra';
import { lugarDelContenidoNuevo } from './lugar';

/** Una pieza que el marco nuevo no tiene: no dibuja nada. */
const SinDibujo = () => createElement(Fragment);

export const MARCO_NUEVO = {
  Cabecera: CabeceraNueva,
  DesvanecidoDeLaCabecera: SinDibujo,
  FondoDeLaApp: FondoNuevo,
  BarraDeZonas: BarraNueva,
  FundidoSobreLaBarra: SinDibujo,
  lugarDelContenido: lugarDelContenidoNuevo,
  PantallaDeInicio: PantallaDeInicioNueva,
} as const;

/**
 * Qué versión se dibuja y si ya se puede dibujar. La nueva necesita sus letras:
 * - **al abrir la app** con la nueva elegida, se las espera con el fondo liso (como a la apariencia), para que la app no
 *   aparezca con una letra y cambie a la otra;
 * - **al cambiar de versión con la app abierta**, sigue a la vista la de siempre hasta que estén: la pantalla en la que
 *   está la persona no se desarma.
 * La espera tiene un máximo (`letra.ts`): si las letras no cargan, la versión nueva se ve con la letra del teléfono.
 */
export function useVersionALaVista(elegida: Version, leida: boolean): { readonly lista: boolean; readonly version: Version } {
  const letrasListas = useLetrasDeLaVersionNueva(leida && elegida === 'nueva');
  const lista = leida && (elegida !== 'nueva' || letrasListas);
  const [abrio, setAbrio] = useState(false);
  useEffect(() => {
    if (lista) setAbrio(true);
  }, [lista]);
  return { lista: lista || abrio, version: versionALaVista(elegida, letrasListas) };
}
