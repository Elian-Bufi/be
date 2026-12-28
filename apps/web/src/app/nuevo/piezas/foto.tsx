'use client';

/**
 * La foto de un ejercicio o de una receta: se pide recién cuando está por verse y se recuerda en esta pestaña. En una lista va al
 * lado del nombre, así que para el lector de pantalla no agrega nada; en su ficha dice qué muestra. Sin foto cargada queda un dibujo
 * en su lugar: se nota que falta y no parece rota. Una que no se pudo leer es otra cosa, y se ve distinta. La de un ejercicio va sin
 * su fondo blanco (`foto-sin-fondo.ts`), apoyada en el escenario. Mientras no llegó su ficha (`undefined`) es una espera: recién sin
 * ficha, o sin foto en ella, falta.
 */
import type { FichaVisualDeEjercicio, VarianteDeMedio } from '@be/domain';
import { useEffect, useState, type ReactNode } from 'react';
import { Icono } from '../../../components/icono';
import { useALaVista, useImagenDeMedio } from '../../../lib/medios';
import type { imagenDeLaCabecera } from '../../pro/advisees/nutrition/imagenes-de-las-recetas';
import type { SesionPerdida } from '../datos/usar-estante';
import { FallaEnLaTapa } from './falla';
import { useFotoSinFondo, type FotoFirmada } from './foto-sin-fondo';
import { pedirRutasNuevas } from './rutas-que-vencen';

/** Lo que hace falta de una ficha para mostrar su foto. */
export type ConSuFoto = Pick<FichaVisualDeEjercicio, 'image'> & { readonly firmada?: FotoFirmada };

export function FotoDelEjercicio({ token, sesionPerdida, ficha, variante = 'thumbnail', enSuFicha = false, className = '' }: { token: string; sesionPerdida: SesionPerdida; ficha: ConSuFoto | null | undefined; variante?: VarianteDeMedio; /** Sola, en grande: dice qué muestra y, si no se pudo leer, cómo reintentar. */ enSuFicha?: boolean; className?: string }) {
  const imagen = ficha?.image ?? null;
  const { ref, aLaVista } = useALaVista<HTMLSpanElement>(imagen !== null);
  const foto = useFotoSinFondo(token, imagen && aLaVista ? imagen.mediaId : null, ficha?.firmada ? 'large' : variante, sesionPerdida, ficha?.firmada ?? null);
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
export type FotoDelPlato = NonNullable<ReturnType<typeof imagenDeLaCabecera>> & { readonly token: string; readonly sesionPerdida: SesionPerdida; /** En Administración: volver a leer lo que trae sus rutas, cuando vencieron. */ readonly releer?: () => void };

export function FotoDeLaReceta({
  foto,
  siFalta,
  variante = 'thumbnail',
  dice = null,
  className = '',
}: {
  foto: FotoDelPlato;
  /** Lo que va en su lugar si no se pudo leer. */
  siFalta: ReactNode;
  variante?: VarianteDeMedio;
  /** Sola, en su ficha: qué muestra. En una lista va al lado del nombre y no agrega nada. */
  dice?: string | null;
  className?: string;
}) {
  const { ref, aLaVista } = useALaVista<HTMLSpanElement>(true);
  // Las rutas con que llegó: cada lectura de la lista trae otras, y la foto que ya se ve no se pide de nuevo por eso.
  const [fijas, setFijas] = useState({ medioId: foto.medioId, rutas: foto.rutas });
  if (fijas.medioId !== foto.medioId) setFijas({ medioId: foto.medioId, rutas: foto.rutas });
  const { estado } = useImagenDeMedio(foto.token, aLaVista ? foto.medioId : null, foto.sesionPerdida, { recordar: true, variante, rutas: fijas.medioId === foto.medioId ? fijas.rutas : foto.rutas });
  const fallo = estado.tipo === 'fallo';
  const vencida = fallo ? (fijas.rutas?.large ?? null) : null;
  const { releer } = foto;
  useEffect(() => {
    if (vencida && releer) pedirRutasNuevas(vencida, releer);
  }, [vencida, releer]);
  if (fallo && releer && foto.rutas && foto.rutas.large !== fijas.rutas?.large) setFijas({ medioId: foto.medioId, rutas: foto.rutas });
  if (fallo) return siFalta;
  return (
    <span ref={ref} className={`be-foto ${className}`} aria-hidden={dice ? undefined : 'true'}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {estado.tipo === 'lista' ? <img src={estado.dataUrl} alt={dice ?? ''} decoding="async" /> : <i className="be-espera" />}
    </span>
  );
}
