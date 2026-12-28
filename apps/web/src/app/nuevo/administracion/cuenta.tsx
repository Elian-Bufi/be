'use client';

/**
 * Tu cuenta de Administración, al pie de la barra: la seguridad de tu acceso, la versión anterior, la apariencia y cerrar la sesión.
 * Abre y cierra igual que la del espacio profesional (`marco/tu-cuenta.tsx`).
 */
import { COPY_ADMINISTRACION } from '@be/domain';
import { useEffect, useId, useRef, useState } from 'react';
import { Icono } from '../../../components/icono';
import { Retrato } from '../../../components/retrato';
import { useAdministracion } from '../../../lib/sesion-administrativa';
import { Apariencia } from '../cuenta/apariencia';
import { Opcion } from '../marco/tu-cuenta';
import { TU_ACCESO } from './secciones';
import { useCerrarLaSesion } from './usar-cerrar-la-sesion';

const S = COPY_ADMINISTRACION.sesion;

export function TuCuentaDeAdministracion({ ruta }: { ruta: string }) {
  const id = useId();
  const nombre = useAdministracion().sesion?.administrador.nombre ?? null;
  const { cerrar, cerrando, problema, olvidarElProblema } = useCerrarLaSesion();
  const raiz = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const [abierto, setAbierto] = useState(false);
  useEffect(() => {
    setAbierto(false);
    olvidarElProblema();
  }, [ruta, olvidarElProblema]);
  useEffect(() => {
    if (!abierto) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setAbierto(false);
      boton.current?.focus();
    };
    const alTocar = (e: PointerEvent) => {
      if (raiz.current && e.target instanceof Node && !raiz.current.contains(e.target)) setAbierto(false);
    };
    document.addEventListener('keydown', alTeclear);
    document.addEventListener('pointerdown', alTocar);
    return () => {
      document.removeEventListener('keydown', alTeclear);
      document.removeEventListener('pointerdown', alTocar);
    };
  }, [abierto]);
  return (
    <div
      ref={raiz}
      className="be-cuenta"
      onBlur={(e) => {
        if (e.relatedTarget instanceof Node && !e.currentTarget.contains(e.relatedTarget)) setAbierto(false);
      }}
    >
      <button ref={boton} type="button" className="be-lado__fila be-lado__fila--cuenta" aria-expanded={abierto} aria-controls={`${id}-panel`} onClick={() => setAbierto((a) => !a)}>
        <Retrato nombre={nombre} tamano="chico" />
        <span className="be-lado__nombre">Tu cuenta</span>
      </button>
      {abierto ? (
        <div id={`${id}-panel`} className="be-cuenta__panel">
          {nombre ? <p className="be-cuenta__quien">{nombre}</p> : null}
          <ul>
            <li>
              <Opcion href={TU_ACCESO} icono="candado" texto={COPY_ADMINISTRACION.consola.opcionSeguridad} nota={COPY_ADMINISTRACION.consola.opcionSeguridadNota} actual={ruta === TU_ACCESO} />
            </li>
            <li>
              <Opcion href="/admin" icono="deshacer" texto="Versión anterior" nota="Sigue entera, con los mismos datos" />
            </li>
          </ul>
          <Apariencia />
          <button type="button" className="be-cuenta__opcion" onClick={() => void cerrar()} aria-disabled={cerrando || undefined} aria-busy={cerrando}>
            <Icono nombre="salir" />
            <span>{cerrando ? S.cerrando : S.cerrar}</span>
          </button>
          {problema ? (
            <p className="be-cuenta__problema" role="alert">
              {problema}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
