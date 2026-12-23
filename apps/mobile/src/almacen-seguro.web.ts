/**
 * PRUEBA APP WEB (borrador, docs/borradores/PLAN-APP-WEB.md): en el navegador no hay almacenamiento seguro de la
 * plataforma. `expo-secure-store` no tiene versión web, y guardar el token en `localStorage` o `sessionStorage` lo deja al
 * alcance de cualquier script de la página: con un solo XSS, alguien se lleva la sesión.
 *
 * Por eso, en la web la credencial vive solo en la memoria de la pestaña. Al recargar se pierde, y la sesión vuelve con la
 * cookie HttpOnly de reanudación que ya usa el website (DL-147, `POST /auth/sessions/resume`), que el JavaScript nunca ve.
 * Conectar esa reanudación al arranque de la app es parte del plan, no de esta prueba.
 *
 * Con la credencial se pierden las claves que descifran lo «guardado en el teléfono» (los formularios y el entrenamiento en
 * curso): por eso, con algo ahí, la pestaña pregunta antes de recargar (`lo-que-se-pierde-al-recargar.ts`).
 */
import type { AlmacenSeguro } from './sesion-persistente';

const enMemoria = new Map<string, string>();

export const almacenSeguro: AlmacenSeguro = {
  leer: async (clave) => enMemoria.get(clave) ?? null,
  guardar: async (clave, valor) => {
    enMemoria.set(clave, valor);
  },
  borrar: async (clave) => {
    enMemoria.delete(clave);
  },
};
