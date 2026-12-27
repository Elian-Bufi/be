/**
 * Dónde entrena la persona cuando no va a su lugar de siempre, y con qué cuenta ahí («Hoy entreno en otro lado»): la próxima
 * vez viene como lo dejó. Es una comodidad de este teléfono, una por cuenta: no va a la API ni la ve nadie, y se borra al
 * cerrar la sesión (App.tsx). Si no se puede leer o guardar, se arranca de cero y no pasa nada más.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const claveDe = (identidadId: string): string => `be.otro-lado.${identidadId}`;

export const otroLadoEnElTelefono = {
  leer: (identidadId: string): Promise<string | null> => AsyncStorage.getItem(claveDe(identidadId)).catch(() => null),
  guardar: (identidadId: string, texto: string): Promise<void> => AsyncStorage.setItem(claveDe(identidadId), texto).catch(() => undefined),
  borrarDeLaCuenta: (identidadId: string): Promise<void> => AsyncStorage.removeItem(claveDe(identidadId)).catch(() => undefined),
};
