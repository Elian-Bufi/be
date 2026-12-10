'use client';

/**
 * DL-191 (WP-RECETARIO-E-IMAGENES, REC-04 y REC-05) · las recetas en el cajón «Agregar receta como opción» del editor del
 * plan de Nutrición:
 * - **La imagen, donde se elige la receta.** Cada receta propia muestra su miniatura y «Cargar la imagen» (o «Cambiar la
 *   imagen»), que abre en el mismo renglón el recuadro de siempre (`ImagenDeReceta`). La imagen es de la receta: cambiarla
 *   acá la cambia en Mis recetas y en los planes que la ofrecen.
 * - Desde el 10/12, el Recetario de BE se elige en el panel de recetas del editor del plan (`advisees/nutrition/panel-de-recetas.tsx`),
 *   y el renglón de una receta en el cajón (`ImagenEnElCajon`) sirve donde siga habiendo un cajón.
 */
import { COPY_RECETARIO, type Receta } from '@be/domain';
import { useState } from 'react';
import { Icono } from '../../../components/icono';
import type { Resultado } from '../../../lib/api';
import { ImagenDeReceta, ImagenGuardada } from './imagen-de-receta';

type Sesion = { readonly token: string; readonly sesionPerdida: (r: Resultado<unknown>) => boolean };

/** La miniatura de una receta en el cajón y, si es propia, cargar o cambiar su imagen sin salir del plan. */
export function ImagenEnElCajon({ token, sesionPerdida, receta, onCambio }: Sesion & { receta: Receta; onCambio: (r: Receta) => void }) {
  const [abierta, setAbierta] = useState(false);
  const propia = receta.origin === 'OWN';
  return (
    <div className="receta-en-el-cajon__imagen" data-imagen-en-el-cajon={receta.recipeId}>
      <ImagenGuardada token={token} medioId={receta.image?.mediaId ?? null} nombre={receta.name} sesionPerdida={sesionPerdida} chica rutas={receta.image?.paths ?? null} />
      {propia ? (
        <button type="button" className="boton boton--discreto boton--compacto" aria-expanded={abierta} onClick={() => setAbierta((x) => !x)} data-cargar-imagen-en-el-cajon>
          <Icono nombre="imagen" tamano={18} />
          {receta.image ? COPY_RECETARIO.cambiarImagenDeLaReceta : COPY_RECETARIO.cargarImagenDeLaReceta}
          <span className="visualmente-oculto"> de {receta.name}</span>
        </button>
      ) : null}
      {propia && abierta ? (
        <div className="receta-en-el-cajon__carga">
          <p className="nota">{COPY_RECETARIO.laImagenEsDeLaReceta}</p>
          <ImagenDeReceta token={token} receta={receta} sesionPerdida={sesionPerdida} onCambio={(r) => onCambio(r)} />
        </div>
      ) : null}
    </div>
  );
}
