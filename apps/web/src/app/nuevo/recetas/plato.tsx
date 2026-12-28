'use client';

/**
 * Con qué se reconoce una receta: su foto y, si no tiene o no se la pudo traer, su plato. El plato es un dibujo y dice algo: el
 * aro reparte las calorías de una porción entre proteínas, carbohidratos y grasas, con los mismos colores que en toda la pantalla.
 * Ninguna receta queda con un hueco gris.
 */
import type { VarianteDeMedio } from '@be/domain';
import { Icono } from '../../../components/icono';
import type { Valores } from '../alimentos/lectura';
import type { SesionPerdida } from '../datos/usar-estante';
import { FotoDeLaReceta } from '../piezas/foto';
import { repartoDeKcal, type UnaReceta } from './lectura';

/** Lo que se deja entre una parte del aro y la siguiente, de las 100 que tiene la vuelta. */
const ENTRE_PARTES = 1.5;

export function Plato({ porcion, className = '' }: { porcion: Valores; className?: string }) {
  let desde = 0;
  return (
    <span className={`be-foto be-receta__plato ${className}`} aria-hidden="true">
      <svg viewBox="0 0 64 64">
        <circle cx="32" cy="32" r="23" />
        {repartoDeKcal(porcion).map((p) => {
          const parte = <circle key={p.clave} data-tono={p.clave} cx="32" cy="32" r="23" pathLength={100} strokeDasharray={`${Math.max(p.parte - ENTRE_PARTES, 0.5)} 100`} strokeDashoffset={-desde} />;
          desde += p.parte;
          return parte;
        })}
      </svg>
      <Icono nombre="receta" tamano={20} />
    </span>
  );
}

export function FotoOPlato({
  receta: r,
  token,
  sesionPerdida,
  releer,
  variante = 'thumbnail',
  dice = null,
  className = '',
}: {
  /** En Administración: las rutas vienen firmadas, y vencen. */
  releer?: () => void;
  receta: Pick<UnaReceta, 'porcion'> & { readonly receta: Pick<UnaReceta['receta'], 'image'> };
  token: string;
  sesionPerdida: SesionPerdida;
  variante?: VarianteDeMedio;
  /** Sola, en su ficha: qué muestra. En una lista va al lado del nombre y no agrega nada. */
  dice?: string | null;
  className?: string;
}) {
  const { image } = r.receta;
  const plato = <Plato porcion={r.porcion} className={className} />;
  return image ? <FotoDeLaReceta foto={{ medioId: image.mediaId, rutas: image.paths ?? null, token, sesionPerdida, ...(releer ? { releer } : {}) }} variante={variante} dice={dice} className={className} siFalta={plato} /> : plato;
}
