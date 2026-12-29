/**
 * Las comidas del día en una tira: la foto chica, el nombre entero y, debajo, lo que se sabe de ella (las calorías si ya
 * suma, la hora si no). La elegida lleva un aro; la registrada, su tilde.
 *
 * Hasta cinco se reparten el ancho; con más, la tira se desliza y la que sigue asoma, así se ve que hay más. Los nombres no
 * se cortan: si no entran en un renglón, van en dos o en tres.
 *
 * En una computadora con lugar van en una lista, una debajo de la otra, con el dato a la derecha.
 */
import type { Resultado } from '@be/domain';
import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { estadoParaElLector } from '../../para-el-lector';
import type { ConPuntero } from '../boton';
import { Icono, type NombreDeIconoNuevo } from '../icono';
import { ImagenRedonda } from '../imagen-redonda';
import { ESPACIO, estilosPorTema, MARGEN, RADIO } from '../tema';
import { Texto } from '../texto';

const FOTO = 44;
const SIN_DESLIZAR = 5;
/** El ancho de una comida cuando la tira se desliza: entran cuatro y media en un teléfono de 412. Crece con la letra de la persona. */
const ANCHO_AL_DESLIZAR = 82;
const LETRA_MAXIMA = 1.3;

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

export function TiraDeComidas({
  token,
  sesionPerdida,
  comidas,
  elegida,
  alElegir,
  ancho,
  enLista = false,
  hastaElBorde = true,
}: {
  readonly token: string;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
  readonly comidas: readonly ComidaDeLaTira[];
  readonly elegida: string | null;
  readonly alElegir: (clave: string) => void;
  readonly ancho: number;
  /** Una debajo de la otra: en la computadora, cuando tienen su columna. */
  readonly enLista?: boolean;
  /** Si la tira que se desliza llega al borde de la pantalla. En la computadora termina donde termina su columna. */
  readonly hastaElBorde?: boolean;
}) {
  const lista = useRef<ScrollView>(null);
  const desliza = comidas.length > SIN_DESLIZAR;
  const letra = Math.min(LETRA_MAXIMA, Math.max(1, useWindowDimensions().fontScale || 1));
  const cada = desliza ? Math.round(ANCHO_AL_DESLIZAR * letra) : Math.floor(ancho / Math.max(1, comidas.length));
  const indice = comidas.findIndex((c) => c.clave === elegida);
  useEffect(() => {
    if (desliza && indice >= 0) lista.current?.scrollTo({ x: Math.max(0, (indice - 1) * cada), animated: false });
  }, [desliza, indice, cada]);
  const adentro = comidas.map((c) => {
    const esta = c.clave === elegida;
    return (
      <Pressable
        key={c.clave}
        accessibilityRole="tab"
        accessibilityLabel={c.paraLeer}
        {...estadoParaElLector({ selected: esta })}
        onPress={() => alElegir(c.clave)}
        style={({ pressed, hovered }: ConPuntero) => [enLista ? estilos.renglon : [estilos.comida, { width: cada }], enLista && (esta || hovered) && estilos.renglonElegido, pressed && estilos.apretada]}
      >
        <View style={[estilos.aro, esta && !enLista && estilos.aroElegido]}>
          <ImagenRedonda token={token} mediaId={c.mediaId} sesionPerdida={sesionPerdida} diametro={FOTO} icono={c.icono} />
          {c.registrada ? (
            <View style={estilos.tilde}>
              <Icono nombre="tilde" tamano={13} color="fondo" marcado />
            </View>
          ) : null}
        </View>
        <Texto clase={esta ? 'notaFuerte' : 'nota'} color={esta ? 'tinta' : 'tenue'} numberOfLines={3} maxFontSizeMultiplier={LETRA_MAXIMA} style={enLista ? estilos.crece : estilos.nombre}>
          {c.nombre}
        </Texto>
        {c.dato ? (
          <Texto clase="datoChico" color={c.registrada ? 'nutricion1' : 'tenue'} numberOfLines={1} maxFontSizeMultiplier={LETRA_MAXIMA}>
            {c.dato}
          </Texto>
        ) : null}
      </Pressable>
    );
  });
  if (enLista || !desliza)
    return (
      <View style={enLista ? estilos.lista : estilos.fila} accessibilityRole="tablist" accessibilityLabel="Comidas del día">
        {adentro}
      </View>
    );
  return (
    <ScrollView ref={lista} horizontal showsHorizontalScrollIndicator={false} style={[estilos.deslizable, hastaElBorde && estilos.hastaElBorde]} contentContainerStyle={hastaElBorde ? estilos.dentroDelDeslizable : null} accessibilityRole="tablist" accessibilityLabel="Comidas del día">
      {adentro}
    </ScrollView>
  );
}

const estilos = estilosPorTema((C) => ({
  fila: { flexDirection: 'row' },
  // Hasta el borde de la pantalla: lo que asoma se corta en el borde y no en el margen.
  deslizable: { flexGrow: 0 },
  hastaElBorde: { marginHorizontal: -MARGEN },
  dentroDelDeslizable: { paddingHorizontal: MARGEN },
  comida: { alignItems: 'center', gap: 2, paddingHorizontal: 2 },
  aro: { padding: 3, borderRadius: 999, borderWidth: 2, borderColor: 'transparent' },
  aroElegido: { borderColor: C.tinta },
  tilde: { position: 'absolute', right: -1, bottom: 0, width: 19, height: 19, borderRadius: 10, borderWidth: 2, borderColor: C.fondo, backgroundColor: C.nutricion1, alignItems: 'center', justifyContent: 'center' },
  nombre: { textAlign: 'center' },
  lista: { gap: ESPACIO.minimo },
  renglon: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, paddingHorizontal: ESPACIO.chico, borderRadius: RADIO.control },
  renglonElegido: { backgroundColor: C.velo },
  crece: { flex: 1 },
  apretada: { opacity: 0.6 },
}));
