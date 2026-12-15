/**
 * APK · Inicio: «Completá tus datos (2)» (DL-208). Una tarjeta discreta, hasta que la persona cargue su sexo para los
 * cálculos y su teléfono, o la cierre con «Ahora no». Como la tarjeta única de «Compartir todo» (DL-176):
 * - «Ahora no» la da por cerrada para esa cuenta en este teléfono (`crearMarcaDeLaTarjeta`, con su propia clave). Cerrada,
 *   o mientras no se sabe, no lee nada.
 * - Lee el perfil propio (API-ACC-06-PROPIA, con la capacidad `profile-details-1`) aparte: si falla, no se dibuja. El número
 *   es lo que falta; «Prefiero no decirlo» cuenta como contestado.
 * - «Completar» lleva a Mis datos, donde está la sección. Ninguno es obligatorio, y la tarjeta lo dice.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COPY_DATOS_DEL_PERFIL as C, datosDelPerfilQueFaltan, type Resultado } from '@be/domain';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { Text, View } from 'react-native';
import { api } from '../api';
import { crearMarcaDeLaTarjeta } from '../compartir-en-el-telefono';
import { Icono } from '../icono';
import { useLecturaRecordada } from '../lecturas';
import type { Ir } from '../navegacion';
import { Boton, estilosPorTema, Superficie } from '../ui';

/** La clave de «la cerró», una por cuenta en este teléfono. */
export const claveDeCompletarTusDatos = (cuenta: string): string => `be:completa-tus-datos-cerrada:${cuenta}`;

export const marcaDeCompletarTusDatos = crearMarcaDeLaTarjeta(AsyncStorage, claveDeCompletarTusDatos);

export function CompletaTusDatos({ token, identidadId, sesionPerdida, ir }: { token: string; identidadId: string; sesionPerdida: (r: Resultado<unknown>) => boolean; ir: Ir }) {
  const cerrada = useSyncExternalStore(marcaDeCompletarTusDatos.suscribir, () => marcaDeCompletarTusDatos.vista(identidadId));
  useEffect(() => {
    void marcaDeCompletarTusDatos.leer(identidadId);
  }, [identidadId]);
  if (cerrada !== false) return null;
  return <TarjetaDeCompletarTusDatos token={token} identidadId={identidadId} sesionPerdida={sesionPerdida} ir={ir} />;
}

function TarjetaDeCompletarTusDatos({ token, identidadId, sesionPerdida, ir }: { token: string; identidadId: string; sesionPerdida: (r: Resultado<unknown>) => boolean; ir: Ir }) {
  const lectura = useLecturaRecordada(token, 'perfil-propio', useCallback(() => api.consultarPerfilPropio(token), [token]), sesionPerdida);
  const perfil = lectura.r?.ok ? lectura.r.datos.data : null;
  const faltan = perfil ? datosDelPerfilQueFaltan(perfil).length : 0;
  if (faltan === 0) return null;
  return (
    <Superficie style={estilos.tarjeta}>
      <View style={estilos.cabeza}>
        <Icono nombre="persona" tamano={20} tono="acento" />
        <Text style={estilos.titulo} accessibilityRole="header">
          {C.tarjeta.titulo(faltan)}
        </Text>
      </View>
      <Text style={[estilos.texto, estilos.tenue]}>{C.tarjeta.cuerpo}</Text>
      <View style={estilos.botones}>
        <Boton texto={C.tarjeta.completar} tipo="secundario" icono="derecha" iconoAlFinal onPress={() => ir({ nombre: 'cuenta', seccion: 'datos' })} />
        <Boton texto={C.tarjeta.ahoraNo} tipo="secundario" onPress={() => void marcaDeCompletarTusDatos.marcar(identidadId)} />
      </View>
    </Superficie>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  tarjeta: { borderWidth: 1, borderColor: COLOR.borde, borderRadius: 16, padding: 16, marginVertical: 8, gap: 6 },
  cabeza: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titulo: { fontSize: 17, fontWeight: '800', color: COLOR.texto, flexShrink: 1 },
  texto: { fontSize: 15, lineHeight: 21, color: COLOR.texto, flexShrink: 1 },
  tenue: { color: COLOR.tenue },
  botones: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 },
}));
