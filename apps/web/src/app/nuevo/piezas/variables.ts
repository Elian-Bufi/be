/** Las variables de estilo (`--ancho`, `--minutos`…) con las que un dibujo le dice sus medidas a la hoja de estilos. */
import type { CSSProperties } from 'react';

export const conVariables = (v: Readonly<Record<`--${string}`, string | number>>): CSSProperties => v as CSSProperties;
