/**
 * Los últimos días de un dato, uno al lado del otro: barras desde la base para lo que se suma en el día (pasos, sueño) y
 * puntos huecos para el peso. Un día sin el dato es un punto chiquito en la base: un hueco, nunca un cero. Hoy se marca con
 * una rayita debajo.
 *
 * Con `alMirar`, pasar por un día o tocarlo lo elige: es una comodidad para el dedo y el puntero. El lector lee el resumen
 * que da quien la usa, y los mismos valores están en la lista de días.
 */
import type { DatoDelRegistroDiario } from '@be/domain';
import { Pressable, View } from 'react-native';
import { estilosPorTema } from '../tema';

const PUNTO = 8;

export function TiraDeDias({
  dato,
  dias,
  alto,
  hoy,
  mirado = null,
  alMirar,
}: {
  readonly dato: DatoDelRegistroDiario;
  /** Del más viejo a hoy, con la altura de cada uno (0 a 1) o `null` sin dato. */
  readonly dias: readonly { readonly fecha: string; readonly altura: number | null }[];
  readonly alto: number;
  readonly hoy: string;
  readonly mirado?: string | null;
  readonly alMirar?: (fecha: string) => void;
}) {
  return (
    <View style={estilos.tira} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      {dias.map((d) => {
        const adentro = (
          <>
            <View style={[estilos.columna, { height: alto }]}>
              {d.altura === null ? (
                <View style={estilos.hueco} />
              ) : dato === 'peso' ? (
                <View style={[estilos.punto, { marginBottom: Math.round(d.altura * (alto - PUNTO)) }]} />
              ) : (
                <View style={[estilos.barra, dato === 'pasos' ? estilos.pasos : estilos.sueno, { height: Math.max(3, Math.round(d.altura * alto)) }]} />
              )}
            </View>
            <View style={[estilos.base, d.fecha === hoy && estilos.baseDeHoy]} />
          </>
        );
        if (!alMirar) {
          return (
            <View key={d.fecha} style={estilos.dia}>
              {adentro}
            </View>
          );
        }
        return (
          <Pressable key={d.fecha} accessible={false} tabIndex={-1} onPress={() => alMirar(d.fecha)} onHoverIn={() => alMirar(d.fecha)} style={[estilos.dia, estilos.tocable, d.fecha === mirado && estilos.mirado]}>
            {adentro}
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  tira: { flexDirection: 'row', gap: 2 },
  dia: { flex: 1, alignItems: 'center', gap: 4 },
  tocable: { borderRadius: 6, paddingTop: 6 },
  mirado: { backgroundColor: C.velo },
  columna: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'flex-end' },
  barra: { width: '62%', maxWidth: 14, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  punto: { width: PUNTO, height: PUNTO, borderRadius: PUNTO / 2, borderWidth: 2, borderColor: C.antropometria2 },
  hueco: { width: 4, height: 4, borderRadius: 2, borderWidth: 1, borderColor: C.tenue },
  base: { alignSelf: 'stretch', height: 2, borderRadius: 1, backgroundColor: C.suave },
  baseDeHoy: { backgroundColor: C.tinta },
  pasos: { backgroundColor: C.movimiento2 },
  sueno: { backgroundColor: C.movimiento1 },
}));
