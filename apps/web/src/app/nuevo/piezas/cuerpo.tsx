/**
 * El cuerpo con sus músculos encendidos: el mismo maniquí y las mismas zonas que usa BE (`public/zonas/`; DL-105), de frente
 * y de espalda. Hay una figura de hombre y una de mujer, con las mismas zonas: cuál va lo dice quien la rodea
 * (`figura-del-cuerpo.tsx`); si nadie dice nada, la de hombre.
 *
 * Cada zona se pinta con el sombreado del propio maniquí: su imagen se multiplica por el color del nivel y se recorta con la
 * máscara de la zona (`nuevo.css`). Así el músculo conserva su relieve en vez de quedar como una mancha encima, y funciona
 * igual en Claro y en Azul noche, que cambian solo los colores (`tokens.css`, `--be-cuerpo` y `--be-calor-1..4`).
 *
 * Es un dibujo: para el lector de pantalla no existe. Quien lo usa pone al lado, o en palabras, lo mismo que muestra.
 */
import { ZONAS_MUSCULARES, type VistaAnatomica } from '@be/domain';
import type { CSSProperties } from 'react';
import { useFiguraDelCuerpo } from './figura-del-cuerpo';

export type Nivel = 0 | 1 | 2 | 3 | 4;
export const ARCHIVO: Readonly<Record<VistaAnatomica, 'front' | 'back'>> = { ANTERIOR: 'front', POSTERIOR: 'back' };

/** Lo que le pasa a cada zona: su nivel. Una que no figura, o en 0, queda con el color del cuerpo. */
export type NivelesPorZona = ReadonlyMap<string, Nivel>;

/** `elegidas`, las que se tocaron (`cuerpo-que-se-toca.tsx`); `senalada`, la que está debajo del puntero o tiene el foco en la lista. */
export function VistaDelCuerpo({ vista, niveles, elegidas, senalada = null, className = '' }: { vista: VistaAnatomica; niveles: NivelesPorZona; elegidas?: ReadonlySet<string>; senalada?: string | null; className?: string }) {
  const figura = useFiguraDelCuerpo();
  const lado = ARCHIVO[vista];
  if (!figura) return <span className={`be-cuerpo__vista ${className}`} />;
  return (
    <span className={`be-cuerpo__vista ${className}`} style={{ '--figura': `url(/zonas/be-body-${figura}-${lado}.webp)` } as CSSProperties}>
      <i className="be-cuerpo__silueta" />
      {ZONAS_MUSCULARES.map((z) => {
        const nivel = niveles.get(z.zoneId) ?? 0;
        const elegida = elegidas?.has(z.zoneId) ?? false;
        const encima = z.zoneId === senalada;
        return (nivel > 0 || elegida || encima) && (z.anatomicalViews as readonly VistaAnatomica[]).includes(vista) ? (
          <i key={z.zoneId} className="be-cuerpo__zona" data-zona={z.zoneId} data-nivel={nivel} data-elegida={elegida ? '' : undefined} data-encima={encima ? '' : undefined} style={{ '--mascara': `url(/zonas/be-mask-${figura}-${lado}-${z.zoneId}.png)` } as CSSProperties} />
        ) : null;
      })}
    </span>
  );
}

export function Cuerpo({ niveles, className = '' }: { niveles: NivelesPorZona; className?: string }) {
  return (
    <span className={`be-cuerpo ${className}`} aria-hidden="true">
      <VistaDelCuerpo vista="ANTERIOR" niveles={niveles} />
      <VistaDelCuerpo vista="POSTERIOR" niveles={niveles} />
    </span>
  );
}
