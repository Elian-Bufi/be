'use client';

/**
 * Un ejemplo en un vacío (DL-211; decisión de Dirección del 2026-12-02): debajo del aviso de que todavía no hay nada, cómo
 * se va a ver cuando haya. Los datos salen de `ejemplos.ts` del dominio y cada pantalla los dibuja con sus propias piezas,
 * dentro de esta.
 * - **Se distingue sin leer:** la marca fija «Ejemplo», la línea «Así se va a ver cuando…» y el contenido atenuado. Los
 *   nombres inventados llevan «(ejemplo)» adentro: una captura recortada tampoco pierde la marca.
 * - **No se puede tocar:** el contenido va con `inert` (ni el puntero, ni el teclado, ni el lector de pantalla entran) y
 *   esta pieza no recibe la sesión ni acciones: lo que muestra no puede llegar a la API.
 * - **El lector dice «Ejemplo»:** el grupo se llama «Ejemplo: así se va a ver cuando…», y `resumen` cuenta en palabras lo
 *   que el dibujo muestra.
 * - **«Ocultar ejemplos»** los oculta todos y lo recuerda el navegador (si puede guardarlo; si no, vale por la visita). En
 *   su lugar queda «Mostrar el ejemplo», que los vuelve a mostrar.
 * Cuándo se muestra lo decide la pantalla: solo con la lectura lista y sin nada (nunca cargando, con una falla, sin acceso
 * ni con filtros puestos).
 */
import { COPY_EJEMPLOS } from '@be/domain';
import { useId, useSyncExternalStore, type ReactNode } from 'react';
import { Icono } from './icono';

export const CLAVE_DE_LOS_EJEMPLOS = 'be-ejemplos-ocultos';

/** Lo elegido en esta visita, si el navegador no deja guardar. */
let enLaVisita: boolean | null = null;
const avisos = new Set<() => void>();

function ocultosAhora(): boolean {
  if (enLaVisita !== null) return enLaVisita;
  try {
    return window.localStorage.getItem(CLAVE_DE_LOS_EJEMPLOS) === 'si';
  } catch {
    return false;
  }
}

function suscribirse(aviso: () => void): () => void {
  avisos.add(aviso);
  // Otra pestaña los ocultó o los mostró.
  const alGuardarseEnOtra = (e: StorageEvent) => {
    if (e.key === CLAVE_DE_LOS_EJEMPLOS) aviso();
  };
  window.addEventListener('storage', alGuardarseEnOtra);
  return () => {
    avisos.delete(aviso);
    window.removeEventListener('storage', alGuardarseEnOtra);
  };
}

export function elegirEjemplosOcultos(ocultos: boolean): void {
  try {
    if (ocultos) window.localStorage.setItem(CLAVE_DE_LOS_EJEMPLOS, 'si');
    else window.localStorage.removeItem(CLAVE_DE_LOS_EJEMPLOS);
    enLaVisita = null;
  } catch {
    enLaVisita = ocultos;
  }
  avisos.forEach((a) => a());
}

/** Si los ejemplos están ocultos en este navegador. En el HTML servido, visibles. */
export function useEjemplosOcultos(): boolean {
  return useSyncExternalStore(suscribirse, ocultosAhora, () => false);
}

export function VistaDeEjemplo({
  cuando,
  resumen,
  children,
  clase,
  claseDelBoton = 'boton boton--discreto boton--compacto',
}: {
  /** Lo que completa «Así se va a ver cuando…» (`CUANDO_DEL_EJEMPLO`). */
  cuando: string;
  /** Lo que muestra el dibujo, en palabras, para el lector de pantalla: el contenido es inerte y no se lee. */
  resumen?: string;
  children: ReactNode;
  /** Una clase más, para acomodarlo a su tarjeta. */
  clase?: string;
  /** Cómo se ven «Ocultar» y «Mostrar» donde los botones son otros. */
  claseDelBoton?: string;
}) {
  const id = useId();
  const ocultos = useEjemplosOcultos();
  if (ocultos) {
    return (
      <p className="vista-de-ejemplo-oculta nota" data-ejemplo="oculto">
        <button type="button" className={claseDelBoton} onClick={() => elegirEjemplosOcultos(false)}>
          <Icono nombre="ver" tamano={18} />
          {COPY_EJEMPLOS.mostrar}
        </button>
      </p>
    );
  }
  return (
    <div className={`vista-de-ejemplo${clase ? ` ${clase}` : ''}`} role="group" aria-label={COPY_EJEMPLOS.rotulo(cuando)} aria-describedby={resumen ? `${id}-resumen` : undefined} data-ejemplo>
      <div className="vista-de-ejemplo__cabecera">
        <span className="vista-de-ejemplo__marca">{COPY_EJEMPLOS.marca}</span>
        <p className="vista-de-ejemplo__linea">{COPY_EJEMPLOS.asiSeVa(cuando)}</p>
        <button type="button" className={`${claseDelBoton} vista-de-ejemplo__ocultar`} onClick={() => elegirEjemplosOcultos(true)}>
          <Icono nombre="oculto" tamano={18} />
          {COPY_EJEMPLOS.ocultar}
        </button>
      </div>
      {resumen ? (
        <p id={`${id}-resumen`} className="visualmente-oculto">
          {resumen}
        </p>
      ) : null}
      {/* Inerte: ni el puntero ni el teclado entran, y el lector de pantalla no lo recorre (lo cuenta `resumen`). */}
      <div className="vista-de-ejemplo__contenido" inert>
        {children}
      </div>
    </div>
  );
}

/** Una captura de la portada como ejemplo (inerte por naturaleza): para lo que no se puede dibujar sin una lectura. */
export function CapturaDeEjemplo({ archivo, ancho, alto }: { archivo: string; ancho: number; alto: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="vista-de-ejemplo__captura" src={`/presentacion/${archivo}`} width={ancho} height={alto} alt="" loading="lazy" decoding="async" />
  );
}
