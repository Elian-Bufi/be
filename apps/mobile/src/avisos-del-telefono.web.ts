/**
 * PRUEBA APP WEB (borrador, docs/borradores/PLAN-APP-WEB.md): los avisos del teléfono, en el navegador.
 *
 * `expo-notifications` en la web no da token de Expo ni avisos programados (`getLastNotificationResponse` ni siquiera
 * existe y rompía la app al abrir). Los avisos de una app web van por Web Push (un service worker y claves VAPID en la
 * API), que BE todavía no tiene. Mientras tanto, en la web:
 * - el permiso figura como negado, así Cuenta no ofrece activar algo que no va a llegar;
 * - el aviso del descanso no se programa: con la pestaña abierta, la sesión lo muestra igual.
 * El centro de novedades (la campana) no depende de esto y funciona igual.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { api } from './api';
import type { CanalDelTelefono, DependenciasDeAvisos } from './avisos';
import type { PermisoDeAvisos } from './descanso-automatico';

const canal: CanalDelTelefono = {
  permiso: async () => 'denegado',
  pedirPermiso: async () => 'denegado',
  token: async () => {
    throw new Error('Los avisos todavía no llegan a la app web.');
  },
};

export const dependenciasDeAvisos: DependenciasDeAvisos = {
  canal,
  almacen: {
    leer: (clave) => AsyncStorage.getItem(clave),
    guardar: (clave, valor) => AsyncStorage.setItem(clave, valor),
    borrar: (clave) => AsyncStorage.removeItem(clave),
  },
  api: {
    registrar: (token, deviceId, expoPushToken) => api.registrarSuscripcionPush(token, deviceId, { expoPushToken, platform: 'ANDROID' }),
    retirar: (token, deviceId) => api.retirarSuscripcionPush(token, deviceId),
  },
  nuevoIdentificador: () => randomUUID(),
};

export function escucharAvisosTocados(_alTocar: (datos: unknown) => void): () => void {
  return () => undefined;
}

export function avisoQueAbrioLaApp(): unknown {
  return null;
}

export async function permisoDeAvisos(): Promise<PermisoDeAvisos> {
  return 'negado';
}

export async function pedirPermisoDeAvisos(): Promise<PermisoDeAvisos> {
  return 'negado';
}

export async function programarAvisoDelDescanso(_enSegundos: number): Promise<void> {
  // Sin avisos en la web: la sesión abierta muestra el descanso.
}

export async function cancelarAvisoDelDescanso(): Promise<void> {
  // No hay nada programado.
}

export function escucharAvisosRecibidos(_alLlegar: () => void): () => void {
  return () => undefined;
}
