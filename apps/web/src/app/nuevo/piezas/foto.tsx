'use client';

/**
 * La foto de un ejercicio o de una receta, en chico: se pide recién cuando está por verse y se recuerda en esta pestaña. Va
 * siempre al lado del nombre, así que para el lector de pantalla no agrega nada. Sin foto cargada queda un dibujo en su
 * lugar: se nota que falta y no parece rota.
 */
import type { FichaVisualDeEjercicio } from '@be/domain';
import type { ReactNode } from 'react';
import { Icono } from '../../../components/icono';
import { useALaVista, useImagenDeMedio } from '../../../lib/medios';
import type { imagenDeLaCabecera } from '../../pro/advisees/nutrition/imagenes-de-las-recetas';
import type { SesionPerdida } from '../datos/usar-estante';

export function FotoDelEjercicio({ token, sesionPerdida, ficha, className = '' }: { token: string; sesionPerdida: SesionPerdida; ficha: FichaVisualDeEjercicio | null; className?: string }) {
  const medioId = ficha?.image?.mediaId ?? null;
  const { ref, aLaVista } = useALaVista<HTMLSpanElement>(medioId !== null);
  const { estado } = useImagenDeMedio(token, aLaVista ? medioId : null, sesionPerdida, { recordar: true, variante: 'thumbnail' });
  const espera = medioId !== null && (estado.tipo === 'cargando' || estado.tipo === 'sin-imagen');
  return (
    <span ref={ref} className={`be-foto ${className}`} data-falta={medioId === null || estado.tipo === 'fallo' ? '' : undefined} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {estado.tipo === 'lista' ? <img src={estado.dataUrl} alt="" decoding="async" /> : espera ? <i className="be-espera" /> : <Icono nombre="entrenamiento" tamano={20} />}
    </span>
  );
}

/** La foto de una receta, con sus rutas firmadas: vienen con la receta, no se pide un acceso por cada una. */
export type FotoDelPlato = NonNullable<ReturnType<typeof imagenDeLaCabecera>> & { readonly token: string; readonly sesionPerdida: SesionPerdida };

export function FotoDeLaReceta({ foto, siFalta, className = '' }: { foto: FotoDelPlato; /** Lo que va en su lugar si no se pudo leer. */ siFalta: ReactNode; className?: string }) {
  const { ref, aLaVista } = useALaVista<HTMLSpanElement>(true);
  const { estado } = useImagenDeMedio(foto.token, aLaVista ? foto.medioId : null, foto.sesionPerdida, { recordar: true, variante: 'thumbnail', rutas: foto.rutas });
  if (estado.tipo === 'fallo') return siFalta;
  return (
    <span ref={ref} className={`be-foto ${className}`} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {estado.tipo === 'lista' ? <img src={estado.dataUrl} alt="" decoding="async" /> : <i className="be-espera" />}
    </span>
  );
}
