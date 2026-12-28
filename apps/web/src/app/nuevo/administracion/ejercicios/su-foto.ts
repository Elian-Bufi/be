/** La foto de un ejercicio del lado de Administración: viene con su ruta firmada. Sin React. */
import type { EjercicioDeAdministracion } from '@be/domain';
import type { ConSuFoto } from '../../piezas/foto';

/** No hay una sesión de profesional que se pueda perder al pedirla. */
export const nadaQuePerder = (): boolean => false;

export const conSuFoto = (e: Pick<EjercicioDeAdministracion, 'image' | 'imagePath'>, releer: () => void): ConSuFoto => ({ image: e.image, firmada: { ruta: e.imagePath ?? null, releer } });
