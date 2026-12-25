/**
 * Lo que rodea a una lista que se pide de a páginas (`../lista.ts`): mientras llega, si no llegó, y «Ver más» al final. Si la
 * página siguiente falla, lo que ya se ve queda, y el botón vuelve a pedir la que falta.
 */
import { COPY } from '@be/domain';
import { View } from 'react-native';
import type { EstadoDeLista } from '../lista';
import { Boton } from './boton';
import { Verificando } from './inicio/bloques';
import { Aviso } from './tarjeta';
import { ESPACIO, estilosPorTema } from './tema';
import { Texto } from './texto';

export function MientrasLlega({ estado, recargar }: { readonly estado: EstadoDeLista<unknown>; readonly recargar: () => Promise<void> }) {
  if (estado.tipo === 'cargando') return <Verificando />;
  if (estado.tipo === 'listo') return null;
  return <NoLlego sinConexion={estado.sinConexion} reintentar={() => void recargar()} />;
}

/** No llegó, y no se sabe qué hay: se dice y se vuelve a pedir. */
export function NoLlego({ sinConexion, reintentar }: { readonly sinConexion: boolean; readonly reintentar: () => void }) {
  return (
    <Aviso titulo={sinConexion ? 'Sin conexión: no pudimos confirmar esto.' : 'No pudimos cargar esto.'} icono={sinConexion ? 'sin-conexion' : 'info'}>
      <Boton texto={COPY.reintentar} alTocar={reintentar} />
    </Aviso>
  );
}

export function VerMas({ estado, verMas, texto = 'Ver más' }: { readonly estado: EstadoDeLista<unknown>; readonly verMas: () => Promise<void>; readonly texto?: string }) {
  if (estado.tipo !== 'listo' || !estado.siguiente) return null;
  const fallo = estado.mas === 'error' || estado.mas === 'sin-conexion';
  return (
    <View style={estilos.mas}>
      {fallo ? (
        <Texto clase="nota" color="error" accessibilityRole="alert">
          {estado.mas === 'sin-conexion' ? 'Sin conexión: no pudimos traer más.' : 'No pudimos traer más.'}
        </Texto>
      ) : null}
      <Boton texto={estado.mas === 'cargando' ? 'Cargando…' : fallo ? COPY.reintentar : texto} ocupado={estado.mas === 'cargando'} alTocar={() => void verMas()} />
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  mas: { gap: ESPACIO.chico, marginTop: ESPACIO.chico },
}));
