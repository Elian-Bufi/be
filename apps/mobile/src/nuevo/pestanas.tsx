/**
 * Las pestañas de una zona («Hoy · Plan · Registros»): la elegida va subrayada y en `tinta`; las otras, en `tenue`. Cada
 * una mide 44 dp de alto y se toca entera. Al lado puede ir algo que dependa de la pestaña (el día que se mira).
 *
 * En una computadora van en la cabecera, al lado del título (`pestanas-en-la-cabecera.ts`): acá queda solo lo de al lado.
 */
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import type { ConPuntero } from './boton';
import { estadoParaElLector } from '../para-el-lector';
import { usePestanasEnLaCabecera } from './pestanas-en-la-cabecera';
import { ESPACIO, estilosPorTema, TOQUE } from './tema';
import { Texto } from './texto';
import { useEsCompu } from './usar-compu';

export function Pestanas<T extends string>({
  etiqueta,
  opciones,
  valor,
  alElegir,
  alLado,
}: {
  /** Lo que dice el lector del grupo: «Qué ver en Nutrición». */
  readonly etiqueta: string;
  readonly opciones: readonly { readonly valor: T; readonly texto: string }[];
  readonly valor: T;
  readonly alElegir: (valor: T) => void;
  readonly alLado?: ReactNode;
}) {
  const compu = useEsCompu();
  usePestanasEnLaCabecera(compu ? { etiqueta, opciones, valor } : null, (elegida) => alElegir(elegida as T));
  if (compu) return alLado ? <View style={estilos.soloLoDeAlLado}>{alLado}</View> : null;
  return (
    <View style={estilos.fila}>
      <TiraDePestanas etiqueta={etiqueta} opciones={opciones} valor={valor} alElegir={alElegir} />
      {alLado}
    </View>
  );
}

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
  return (
    <View style={[estilos.pestanas, separadas && estilos.separadas]} accessibilityRole="tablist" accessibilityLabel={etiqueta}>
      {opciones.map((o) => {
        const elegida = o.valor === valor;
        return (
          <Pressable key={o.valor} accessibilityRole="tab" accessibilityLabel={o.texto} {...estadoParaElLector({ selected: elegida })} onPress={() => alElegir(o.valor)} style={({ pressed }) => [estilos.pestana, pressed && estilos.apretada]}>
            {({ hovered }: ConPuntero) => (
              <>
                <Texto clase="nombre" color={elegida || hovered ? 'tinta' : 'tenue'} maxFontSizeMultiplier={1.6}>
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
  soloLoDeAlLado: { flexDirection: 'row' },
}));
