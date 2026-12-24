'use client';

/**
 * La foto de un ejercicio, en chico: se pide recién cuando está por verse y se recuerda en esta pestaña. Va siempre al lado
 * del nombre, así que para el lector de pantalla no agrega nada. Sin foto cargada queda el dibujo del área: se nota que
 * falta y no parece rota.
 */
import type { FichaVisualDeEjercicio } from '@be/domain';
import { Icono } from '../../../components/icono';
import { useALaVista, useImagenDeMedio } from '../../../lib/medios';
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
