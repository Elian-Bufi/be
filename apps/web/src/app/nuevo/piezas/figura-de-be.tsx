/**
 * La figura de BE: la que se ve donde no hay una foto de la persona. Es un dibujo, y el texto de al lado dice qué pasó con la foto.
 * - **Un solo lugar.** Para cambiar de figura, o sumar una pose, alcanza con tocar `FIGURAS`.
 * - **Solo la que corresponde:** la de esa persona y la de esa pose. Si no se sabe cuál es la suya, o falta el dibujo, no va ninguna.
 */
import type { PoseDeChequeo, SexoDeLaLamina } from '@be/domain';

const FIGURAS: Readonly<Record<SexoDeLaLamina, Partial<Record<PoseDeChequeo, string>>>> = {
  MUJER: { FRONT: '/figura/mujer-entero.png' },
  HOMBRE: { FRONT: '/figura/hombre-entero.png' },
};

export const laFiguraDeBe = (sexo: SexoDeLaLamina | null, pose: PoseDeChequeo): string | null => (sexo ? (FIGURAS[sexo][pose] ?? null) : null);

export function FiguraDeBe({ sexo, pose }: { sexo: SexoDeLaLamina | null; pose: PoseDeChequeo }) {
  const cual = laFiguraDeBe(sexo, pose);
  return cual ? <img className="be-figura-de-be" src={cual} alt="" draggable={false} /> : null;
}
