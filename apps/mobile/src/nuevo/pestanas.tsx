/**
 * Las pestañas de una zona («Hoy · Plan · Registros»): la elegida va subrayada y en `tinta`; las otras, en `tenue`. Cada
 * una mide 44 dp de alto y se toca entera. Al lado puede ir algo que dependa de la pestaña (el día que se mira).
 */
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { estadoParaElLector } from '../para-el-lector';
import { ESPACIO, estilosPorTema, TOQUE } from './tema';
import { Texto } from './texto';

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
  return (
    <View style={estilos.fila}>
      <View style={estilos.pestanas} accessibilityRole="tablist" accessibilityLabel={etiqueta}>
        {opciones.map((o) => {
          const elegida = o.valor === valor;
          return (
            <Pressable key={o.valor} accessibilityRole="tab" accessibilityLabel={o.texto} {...estadoParaElLector({ selected: elegida })} onPress={() => alElegir(o.valor)} style={({ pressed }) => [estilos.pestana, pressed && estilos.apretada]}>
              <Texto clase="nombre" color={elegida ? 'tinta' : 'tenue'} maxFontSizeMultiplier={1.6}>
                {o.texto}
              </Texto>
              <View style={[estilos.raya, elegida && estilos.rayaElegida]} />
            </Pressable>
          );
        })}
      </View>
      {alLado}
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
}));
