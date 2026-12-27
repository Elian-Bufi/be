/**
 * Una imagen de la revisión, dibujada en la pantalla: las piezas de `lamina.ts` del ancho que se pida. Las letras son
 * trazos del dibujo, no textos de la app: no crecen con la letra del teléfono, porque la imagen que se comparte es una sola.
 */
import { memo, useId } from 'react';
import Svg, { Circle, Defs, Image, Path, RadialGradient, Rect, Stop, Text } from 'react-native-svg';
import { LETRA } from '../../letra';
import type { Pieza } from './lamina';

const ISOTIPO = require('../../../../assets/isotipo.png');

function Dibujada({ p, luz }: { readonly p: Pieza; readonly luz: string }) {
  switch (p.t) {
    case 'caja':
      return <Rect x={p.x} y={p.y} width={p.w} height={p.h} rx={Math.min(p.r, p.w / 2, p.h / 2)} fill={p.relleno ?? 'none'} fillOpacity={p.opacidad ?? 1} stroke={p.borde ?? 'none'} strokeWidth={p.borde ? 2 : 0} />;
    case 'circulo':
      return <Circle cx={p.x} cy={p.y} r={p.r} fill={p.relleno ?? 'none'} stroke={p.borde ?? 'none'} strokeWidth={p.borde ? (p.grosor ?? 2) : 0} />;
    case 'trazo':
      return <Path d={p.d} fill="none" stroke={p.color} strokeWidth={p.grosor} strokeLinecap={p.redondo ? 'round' : 'butt'} strokeLinejoin="round" {...(p.cortado ? { strokeDasharray: [...p.cortado] } : {})} />;
    case 'luz':
      return <Circle cx={p.x} cy={p.y} r={p.r} fill={`url(#${luz})`} />;
    case 'texto':
      return (
        <Text x={p.x} y={p.y} fontFamily={LETRA[p.letra]} fontSize={p.tamano} letterSpacing={p.juntas * p.tamano} textAnchor={p.desde} fill={p.color}>
          {p.texto}
        </Text>
      );
    case 'esfera':
      return <Image href={ISOTIPO} x={p.x} y={p.y} width={p.lado} height={p.lado} />;
  }
}

export const LaminaDibujada = memo(function LaminaDibujada({ piezas, ancho, alto, aLoAncho }: { readonly piezas: readonly Pieza[]; readonly ancho: number; readonly alto: number; /** Cuántos puntos de pantalla ocupa. */ readonly aLoAncho: number }) {
  // `useId` trae signos que un `url(#…)` no acepta.
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg width={aLoAncho} height={(aLoAncho * alto) / ancho} viewBox={`0 0 ${ancho} ${alto}`} accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none">
      <Defs>
        {piezas.map((p, i) =>
          p.t === 'luz' ? (
            <RadialGradient key={i} id={`luz${id}n${i}`} gradientUnits="userSpaceOnUse" cx={p.x} cy={p.y} r={p.r}>
              <Stop offset={0} stopColor={p.color} stopOpacity={p.opacidad} />
              <Stop offset={1} stopColor={p.color} stopOpacity={0} />
            </RadialGradient>
          ) : null,
        )}
      </Defs>
      {piezas.map((p, i) => (
        <Dibujada key={i} p={p} luz={`luz${id}n${i}`} />
      ))}
    </Svg>
  );
});
