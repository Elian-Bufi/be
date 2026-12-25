'use client';

/**
 * La foto de un ejercicio o de una receta: se pide recién cuando está por verse y se recuerda en esta pestaña. En una lista va al
 * lado del nombre, así que para el lector de pantalla no agrega nada; en su ficha dice qué muestra. Sin foto cargada queda un dibujo
 * en su lugar: se nota que falta y no parece rota. Una que no se pudo leer es otra cosa, y se ve distinta. La de un ejercicio va sin
 * su fondo blanco (`foto-sin-fondo.ts`), apoyada en el escenario. Mientras no llegó su ficha (`undefined`) es una espera: recién sin
 * ficha, o sin foto en ella, falta.
 */
import type { FichaVisualDeEjercicio, VarianteDeMedio } from '@be/domain';
import type { ReactNode } from 'react';
import { Icono } from '../../../components/icono';
import { useALaVista, useImagenDeMedio } from '../../../lib/medios';
import type { imagenDeLaCabecera } from '../../pro/advisees/nutrition/imagenes-de-las-recetas';
import type { SesionPerdida } from '../datos/usar-estante';
import { FallaEnLaTapa } from './falla';
import { useFotoSinFondo } from './foto-sin-fondo';

export function FotoDelEjercicio({ token, sesionPerdida, ficha, variante = 'thumbnail', enSuFicha = false, className = '' }: { token: string; sesionPerdida: SesionPerdida; ficha: FichaVisualDeEjercicio | null | undefined; variante?: VarianteDeMedio; /** Sola, en grande: dice qué muestra y, si no se pudo leer, cómo reintentar. */ enSuFicha?: boolean; className?: string }) {
  const imagen = ficha?.image ?? null;
  const { ref, aLaVista } = useALaVista<HTMLSpanElement>(imagen !== null);
  const foto = useFotoSinFondo(token, imagen && aLaVista ? imagen.mediaId : null, variante, sesionPerdida);
  const falta = ficha !== undefined && imagen === null;
  return (
    <span ref={ref} className={`be-foto ${className}`} data-falta={falta || foto.tipo === 'falla' ? '' : undefined} data-recortada={foto.tipo === 'lista' && foto.recortada ? '' : undefined} aria-hidden={enSuFicha ? undefined : 'true'}>
      {foto.tipo === 'lista' ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={foto.src} alt={enSuFicha && imagen ? imagen.altText : ''} decoding="async" />
      ) : falta ? (
        <Icono nombre="entrenamiento" tamano={20} />
      ) : foto.tipo === 'falla' ? (
        enSuFicha ? (
          <FallaEnLaTapa reintentar={foto.reintentar} />
        ) : (
          <Icono nombre="sin-conexion" tamano={20} />
        )
      ) : (
        <i className="be-espera" />
      )}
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
