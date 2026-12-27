/**
 * El lugar de lo que se hace antes de entrar.
 *
 * - **En el teléfono**, una sola columna: la bienvenida ocupa la pantalla y los formularios empiezan con la esfera.
 * - **En una computadora**, dos partes: a la izquierda BE, quieta, que sigue a la vista mientras se completa un formulario
 *   largo; a la derecha, lo que hay que hacer. De una pantalla a la otra cambia solo la derecha.
 * - **Mientras la app pregunta** (`espera`), lo de adentro va al medio, sin nada alrededor.
 */
import type { ReactNode } from 'react';
import { Platform, View, type ViewStyle } from 'react-native';
import { ProveedorDePiezasDelAcceso } from '../../piezas-del-acceso';
import { AIRE_DE_LA_APP } from '../compu';
import { useAltoDeLaVista } from '../medidas-del-marco';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { useEsCompu } from '../usar-compu';
import { AroDeBE, EsferaDeBE, FraseDeBE, LasAreas } from './marca';
import { PIEZAS_NUEVAS_DEL_ACCESO } from './piezas';

/** Lo de la izquierda no se va al bajar por el alta. En el teléfono no existe: ahí no hay dos partes. */
const QUIETA = Platform.OS === 'web' ? ({ position: 'sticky', top: 0 } as unknown as ViewStyle) : null;

export function MarcoDelAcceso({ momento, bienvenida, children }: { readonly momento: 'acceso' | 'espera'; readonly bienvenida: boolean; readonly children: ReactNode }) {
  const compu = useEsCompu();
  const vista = useAltoDeLaVista();
  const alto = vista === null ? undefined : Math.max(0, vista - 2 * AIRE_DE_LA_APP);
  const adentro = <ProveedorDePiezasDelAcceso value={PIEZAS_NUEVAS_DEL_ACCESO}>{children}</ProveedorDePiezasDelAcceso>;
  if (momento === 'espera') return <View style={[estilos.espera, { minHeight: alto }]}>{adentro}</View>;
  if (!compu) {
    return (
      <View style={[estilos.columna, bienvenida && { minHeight: alto }]}>
        {bienvenida ? null : <EsferaDeBE />}
        {adentro}
      </View>
    );
  }
  return (
    <View style={estilos.dos}>
      <View style={[estilos.be, { minHeight: alto }, QUIETA]}>
        <AroDeBE lado={Math.round(Math.min(380, Math.max(220, (alto ?? 600) * 0.52)))} />
        <FraseDeBE grande />
        <LasAreas />
      </View>
      <View style={[estilos.derecha, { minHeight: alto }]}>
        <View style={estilos.hoja}>{adentro}</View>
      </View>
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  espera: { alignItems: 'center', justifyContent: 'center' },
  columna: { width: '100%', maxWidth: 480, alignSelf: 'center', gap: ESPACIO.normal },
  dos: { flexDirection: 'row', alignItems: 'flex-start', width: '100%', maxWidth: 1280, alignSelf: 'center', columnGap: ESPACIO.enorme },
  be: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: ESPACIO.grande },
  derecha: { width: 500, justifyContent: 'center' },
  hoja: { gap: ESPACIO.normal, padding: 32, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: C.linea, backgroundColor: C.superficie },
}));
