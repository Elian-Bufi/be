/**
 * Las pestañas de una zona («Hoy · Plan · Registros»): la elegida va subrayada y en `tinta`; las otras, en `tenue`. Cada
 * una mide 44 dp de alto y se toca entera. Al lado puede ir el día que se mira (`dia-que-se-mira.tsx`).
 *
 * En una computadora van en la cabecera, al lado del título (`pestanas-en-la-cabecera.ts`), con el día: acá no queda nada.
 */
import { Pressable, useWindowDimensions, View } from 'react-native';
import type { ConPuntero } from './boton';
import { estadoParaElLector } from '../para-el-lector';
import { DiaQueSeMira } from './dia-que-se-mira';
import { usePestanasEnLaCabecera, type DiaPublicado } from './pestanas-en-la-cabecera';
import { entranLasPestanas } from './que-entre';
import { ESPACIO, estilosPorTema, MARGEN, TOQUE } from './tema';
import { Texto } from './texto';
import { useEsCompu } from './usar-compu';

export function Pestanas<T extends string>({
  etiqueta,
  opciones,
  valor,
  alElegir,
  dia,
  moverElDia,
}: {
  /** Lo que dice el lector del grupo: «Qué ver en Nutrición». */
  readonly etiqueta: string;
  readonly opciones: readonly { readonly valor: T; readonly texto: string }[];
  readonly valor: T;
  readonly alElegir: (valor: T) => void;
  readonly dia?: DiaPublicado;
  readonly moverElDia?: (dias: -1 | 1) => void;
}) {
  const compu = useEsCompu();
  usePestanasEnLaCabecera(compu ? { etiqueta, opciones, valor, dia } : null, (elegida) => alElegir(elegida as T), moverElDia);
  if (compu) return null;
  return (
    <View style={estilos.fila}>
      <TiraDePestanas etiqueta={etiqueta} opciones={opciones} valor={valor} alElegir={alElegir} />
      {dia && moverElDia ? <DiaQueSeMira dia={dia} mover={moverElDia} /> : null}
    </View>
  );
}

const LETRA_MAXIMA = 1.6;

/** Las pestañas solas, sin lugar: las dibuja la pantalla o la cabecera. */
export function TiraDePestanas<T extends string>({
  etiqueta,
  opciones,
  valor,
  alElegir,
  separadas = false,
}: {
  readonly etiqueta: string;
  readonly opciones: readonly { readonly valor: T; readonly texto: string }[];
  readonly valor: T;
  readonly alElegir: (valor: T) => void;
  /** En la cabecera de la computadora, con más aire entre una y otra. */
  readonly separadas?: boolean;
}) {
  const { width, fontScale } = useWindowDimensions();
  const juntas = !separadas && !entranLasPestanas(opciones.map((o) => o.texto), width - 2 * MARGEN, ESPACIO.normal, Math.min(LETRA_MAXIMA, fontScale || 1));
  return (
    <View style={[estilos.pestanas, separadas && estilos.separadas, juntas && estilos.juntas]} accessibilityRole="tablist" accessibilityLabel={etiqueta}>
      {opciones.map((o) => {
        const elegida = o.valor === valor;
        return (
          <Pressable key={o.valor} accessibilityRole="tab" accessibilityLabel={o.texto} {...estadoParaElLector({ selected: elegida })} onPress={() => alElegir(o.valor)} style={({ pressed }) => [estilos.pestana, pressed && estilos.apretada]}>
            {({ hovered }: ConPuntero) => (
              <>
                <Texto clase={juntas ? 'notaFuerte' : 'nombre'} color={elegida || hovered ? 'tinta' : 'tenue'} maxFontSizeMultiplier={LETRA_MAXIMA}>
                  {o.texto}
                </Texto>
                <View style={[estilos.raya, elegida && estilos.rayaElegida]} />
              </>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  fila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: ESPACIO.chico },
  pestanas: { flexDirection: 'row', columnGap: ESPACIO.normal },
  pestana: { minHeight: TOQUE, justifyContent: 'center' },
  raya: { position: 'absolute', left: 0, right: 0, bottom: 4, height: 2, borderRadius: 1, backgroundColor: 'transparent' },
  rayaElegida: { backgroundColor: C.tinta },
  apretada: { opacity: 0.6 },
  separadas: { columnGap: ESPACIO.grande },
  // Con la letra muy agrandada pasan a otro renglón: ninguna queda afuera de la pantalla.
  juntas: { columnGap: ESPACIO.chico, flexWrap: 'wrap' },
}));
