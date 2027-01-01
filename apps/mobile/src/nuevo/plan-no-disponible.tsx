/**
 * El plan existe, pero hoy no se puede ver. La API lo dice igual cuando falta el consentimiento de datos de salud que cuando
 * el vínculo no alcanza (`NOT_AVAILABLE`): acá se mira cuál es, para decir el motivo y llevar a donde se resuelve.
 */
import { useCallback } from 'react';
import { View } from 'react-native';
import { api } from '../api';
import { useLecturaRecordada } from '../lecturas';
import type { Ir } from '../navegacion';
import { Boton } from './boton';
import { SinA3, Verificando } from './inicio/bloques';
import type { AlPerderLaSesion } from './inicio/sesion';
import { ESPACIO, estilosPorTema } from './tema';
import { Texto } from './texto';

/** Lo que se dice en Entrenamiento y en Inicio cuando falta ese consentimiento. */
export const ENTRENAR_PIDE_LA_SALUD = 'Para ver tu entrenamiento necesitás tener activo el consentimiento de datos de salud.';

/** Lo que dice Inicio, una sola vez por todo lo que necesita ese permiso. Vale para quien nunca lo dio y para quien lo retiró. */
export const INICIO_PIDE_LA_SALUD = 'Para ver tus planes, anotar lo que hacés y seguir tus medidas, BE necesita tu permiso para usar tus datos de salud. Si ya tenías registros, no se borraron.';

export function PlanNoDisponible({ token, sesionPerdida, texto, sinSalud, ir }: { readonly token: string; readonly sesionPerdida: AlPerderLaSesion; readonly texto: string; /** Lo que se dice si falta el consentimiento de datos de salud. */ readonly sinSalud: string; readonly ir: Ir }) {
  const { r } = useLecturaRecordada(token, 'permiso-de-salud', useCallback(() => api.consultarRequisitoA3(token), [token]), sesionPerdida);
  if (!r) return <Verificando />;
  if (r.ok && r.datos.data.currentConsent?.state !== 'ACTIVE') return <SinA3 texto={sinSalud} ir={ir} />;
  return (
    <View style={estilos.columna}>
      <Texto clase="nota" color="tenue">
        {texto}
      </Texto>
      <Boton texto="Ver tus vínculos" alTocar={() => ir({ nombre: 'vinculos' })} style={estilos.suelto} />
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  columna: { gap: ESPACIO.medio },
  suelto: { alignSelf: 'flex-start' },
}));
