'use client';

/**
 * Los grupos de alimentos, como las góndolas de un almacén: el dibujo, el nombre y cuántos quedarían con todo lo demás que se
 * eligió. Se eligen varios a la vez. Uno que no llevaría a ninguno se ve apagado y no se toca.
 *
 * `ElegirGrupo` es otra cosa: el grupo de un alimento que se carga, uno solo.
 */
import { COPY_ALIMENTOS, GRUPOS_DE_ALIMENTO, numero, type GrupoDeAlimento } from '@be/domain';
import { useEffect, useRef } from 'react';
import { Icono } from '../../../components/icono';
import { Pastillas } from '../piezas/pastillas';
import { siNoEspera } from '../piezas/si-no-espera';
import { GRUPO_EN_CORTO, GRUPOS, iconoDelGrupo, type GrupoElegible } from './lectura';

/** El lugar de un número de dos cifras, hasta que se sepa. */
const POR_VENIR = '  ';

export function Grupos({
  cuantos,
  sinGrupo,
  elegidos,
  leyendo,
  alTocar,
}: {
  cuantos: ReadonlyMap<GrupoElegible, number>;
  /** Si hay alguno sin grupo: solo pasa con los que se cargan a mano. */
  sinGrupo: boolean;
  elegidos: readonly GrupoElegible[];
  leyendo: boolean;
  alTocar: (g: GrupoElegible) => void;
}) {
  // En el teléfono van en una fila que se corre: el último elegido queda a la vista, también si vino en la dirección.
  const fila = useRef<HTMLDivElement>(null);
  const ultimo = elegidos.at(-1);
  useEffect(() => {
    const caja = fila.current;
    const uno = ultimo ? caja?.querySelector(`[data-valor='${ultimo}']`)?.getBoundingClientRect() : null;
    if (!caja || !uno || caja.scrollWidth <= caja.clientWidth) return;
    const de = caja.getBoundingClientRect();
    caja.scrollLeft += uno.left - de.left - (de.width - uno.width) / 2;
  }, [ultimo]);
  return (
    <div className="be-gondolas">
      <div ref={fila} role="group" aria-label="Grupos: con más de uno, quedan los de todos">
        {GRUPOS.filter((g) => g !== 'SIN_GRUPO' || sinGrupo || elegidos.includes(g)).map((g) => {
          const n = cuantos.get(g) ?? 0;
          const elegido = elegidos.includes(g);
          return (
            <button key={g} type="button" className="be-gondola" data-valor={g} data-falta={g === 'SIN_GRUPO' ? '' : undefined} aria-pressed={elegido} {...siNoEspera(!leyendo && n === 0 && !elegido, () => alTocar(g))}>
              <Icono nombre={iconoDelGrupo(g)} tamano={24} />
              <span>{GRUPO_EN_CORTO[g]}</span>
              <small>
                {leyendo ? POR_VENIR : numero(n)}
                {leyendo ? null : <span className="visualmente-oculto"> {n === 1 ? 'alimento' : 'alimentos'}</span>}
              </small>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ElegirGrupo({ elegido, aLaVista = false, ayuda, espera, alElegir }: { elegido: GrupoDeAlimento | null; /** Si la etiqueta se ve, o la dice lo de arriba. */ aLaVista?: boolean; ayuda?: string; espera: boolean; alElegir: (g: GrupoDeAlimento) => void }) {
  return (
    <Pastillas
      etiqueta={COPY_ALIMENTOS.grupo}
      aLaVista={aLaVista}
      ayuda={ayuda}
      opciones={GRUPOS_DE_ALIMENTO.map((g) => ({ valor: g, texto: GRUPO_EN_CORTO[g], icono: <Icono nombre={iconoDelGrupo(g)} tamano={15} />, apagada: espera }))}
      elegidas={elegido ? [elegido] : []}
      alTocar={alElegir}
    />
  );
}
