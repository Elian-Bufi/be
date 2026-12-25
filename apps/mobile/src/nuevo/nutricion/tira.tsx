/**
 * Las comidas del día en una tira: la foto chica, el nombre entero y, debajo, lo que se sabe de ella (las calorías si ya
 * suma, la hora si no). La elegida lleva un aro; la registrada, su tilde.
 *
 * Hasta cinco se reparten el ancho; con más, la tira se desliza y la que sigue asoma, así se ve que hay más. Los nombres no
 * se cortan: si no entran en un renglón, van en dos.
 */
import type { Resultado } from '@be/domain';
import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { estadoParaElLector } from '../../para-el-lector';
import { Icono, type NombreDeIconoNuevo } from '../icono';
import { ImagenRedonda } from '../imagen-redonda';
import { estilosPorTema, MARGEN } from '../tema';
import { Texto } from '../texto';

const FOTO = 44;
const SIN_DESLIZAR = 5;
/** El ancho de una comida cuando la tira se desliza: entran cuatro y media en un teléfono de 412. */
const ANCHO_AL_DESLIZAR = 82;

export interface ComidaDeLaTira {
  readonly clave: string;
  readonly nombre: string;
  readonly mediaId: string | null;
  readonly icono: NombreDeIconoNuevo;
  readonly registrada: boolean;
  /** «451 kcal», «13:15» o nada. */
  readonly dato: string | null;
  readonly paraLeer: string;
}

export function TiraDeComidas({ token, sesionPerdida, comidas, elegida, alElegir, ancho }: { readonly token: string; readonly sesionPerdida: (r: Resultado<unknown>) => boolean; readonly comidas: readonly ComidaDeLaTira[]; readonly elegida: string | null; readonly alElegir: (clave: string) => void; readonly ancho: number }) {
  const lista = useRef<ScrollView>(null);
  const desliza = comidas.length > SIN_DESLIZAR;
  const cada = desliza ? ANCHO_AL_DESLIZAR : Math.floor(ancho / Math.max(1, comidas.length));
  const indice = comidas.findIndex((c) => c.clave === elegida);
  useEffect(() => {
    if (desliza && indice >= 0) lista.current?.scrollTo({ x: Math.max(0, (indice - 1) * cada), animated: false });
  }, [desliza, indice, cada]);
  const adentro = comidas.map((c) => {
    const esta = c.clave === elegida;
    return (
      <Pressable key={c.clave} accessibilityRole="tab" accessibilityLabel={c.paraLeer} {...estadoParaElLector({ selected: esta })} onPress={() => alElegir(c.clave)} style={({ pressed }) => [estilos.comida, { width: cada }, pressed && estilos.apretada]}>
        <View style={[estilos.aro, esta && estilos.aroElegido]}>
          <ImagenRedonda token={token} mediaId={c.mediaId} sesionPerdida={sesionPerdida} diametro={FOTO} icono={c.icono} />
          {c.registrada ? (
            <View style={estilos.tilde}>
              <Icono nombre="tilde" tamano={13} color="fondo" marcado />
            </View>
          ) : null}
        </View>
        <Texto clase={esta ? 'notaFuerte' : 'nota'} color={esta ? 'tinta' : 'tenue'} numberOfLines={2} maxFontSizeMultiplier={1.3} style={estilos.nombre}>
          {c.nombre}
        </Texto>
        {c.dato ? (
          <Texto clase="datoChico" color={c.registrada ? 'nutricion1' : 'tenue'} numberOfLines={1} maxFontSizeMultiplier={1.3}>
            {c.dato}
          </Texto>
        ) : null}
      </Pressable>
    );
  });
  if (!desliza)
    return (
      <View style={estilos.fila} accessibilityRole="tablist" accessibilityLabel="Comidas del día">
        {adentro}
      </View>
    );
  return (
    <ScrollView ref={lista} horizontal showsHorizontalScrollIndicator={false} style={estilos.deslizable} contentContainerStyle={estilos.dentroDelDeslizable} accessibilityRole="tablist" accessibilityLabel="Comidas del día">
      {adentro}
    </ScrollView>
  );
}

const estilos = estilosPorTema((C) => ({
  fila: { flexDirection: 'row' },
  // Hasta el borde de la pantalla: lo que asoma se corta en el borde y no en el margen.
  deslizable: { flexGrow: 0, marginHorizontal: -MARGEN },
  dentroDelDeslizable: { paddingHorizontal: MARGEN },
  comida: { alignItems: 'center', gap: 2, paddingHorizontal: 2 },
  aro: { padding: 3, borderRadius: 999, borderWidth: 2, borderColor: 'transparent' },
  aroElegido: { borderColor: C.tinta },
  tilde: { position: 'absolute', right: -1, bottom: 0, width: 19, height: 19, borderRadius: 10, borderWidth: 2, borderColor: C.fondo, backgroundColor: C.nutricion1, alignItems: 'center', justifyContent: 'center' },
  nombre: { textAlign: 'center' },
  apretada: { opacity: 0.6 },
}));
