/**
 * «Sin pérdidas silenciosas» (DL-117, decisión de Dirección del 2026-10-04). Una pantalla con algo escrito y todavía sin
 * guardar lo declara (`useCambiosSinGuardar`). Salir de ella por la barra, la cabecera, el avatar, el menú o el botón
 * atrás pregunta antes, con la ventana de preguntas de la app (`preguntas.ts`), que dice qué se pierde. «Seguir acá» es la
 * salida segura, y es la que eligen el botón atrás, Escape y tocar afuera.
 *
 * Solo preguntan esas salidas, que son las mismas en toda la app. Lo que una pantalla hace por sí misma (registrar y
 * pasar al detalle, ir a Privacidad desde un aviso) lo decide esa pantalla. Que la sesión termine tampoco pregunta: el
 * aviso de la sesión dice por qué se salió.
 *
 * No guarda nada en el teléfono: lo escrito vive en la pantalla, y la declaración solo dice que existe. El registro, sin
 * React, está en `registro-de-cambios.ts`. Una pantalla que guarda lo escrito en el teléfono (la sesión de entrenamiento
 * desde PA-02, un formulario desde FR-01) lo declara solo mientras no quedó guardado: si no, la pregunta no sería cierta.
 */
import { createContext, useContext, useEffect, useId, type ReactNode } from 'react';
import { avisarAlCerrarLaPestana } from './aviso-al-cerrar';
import { avisarMientrasHayCambios } from './aviso-mientras-hay-cambios';
import { preguntar } from './preguntas';
import type { RegistroDeCambios } from './registro-de-cambios';

const Contexto = createContext<RegistroDeCambios | null>(null);

export function ProveedorDeCambios({ registro, children }: { registro: RegistroDeCambios; children: ReactNode }) {
  return <Contexto.Provider value={registro}>{children}</Contexto.Provider>;
}

/**
 * Declara lo que se perdería al salir, dicho para la persona («el registro de «Almuerzo»»), o `null` si no hay nada
 * escrito sin guardar. Al desmontarse, la pantalla deja de declararlo.
 */
export function useCambiosSinGuardar(que: string | null): void {
  const registro = useContext(Contexto);
  const id = useId();
  useEffect(() => {
    registro?.declarar(id, que);
  }, [registro, id, que]);
  useEffect(() => () => registro?.declarar(id, null), [registro, id]);
  // App web: mientras haya algo escrito, recargar o cerrar la pestaña también pregunta, con el aviso del navegador
  // (`aviso-al-cerrar.web.ts`). Sin cambios no se escucha nada. En el teléfono no hace nada.
  useEffect(() => avisarMientrasHayCambios(que, registro, avisarAlCerrarLaPestana), [registro, que]);
}

/**
 * App web: declara que recargar o cerrar la pestaña perdería algo, sin que salir de la pantalla pregunte. No es la misma
 * pérdida: lo guardado cifrado en el teléfono sigue ahí al salir y volver, pero en la web no sobrevive a recargar
 * (`lo-que-se-pierde-al-recargar.ts`); y hay campos en los que salir de la pantalla no pregunta. Solo pone el aviso del
 * navegador y no toca el registro: la pregunta de la app sigue saliendo donde salía. En la APK no hace nada.
 */
export function useSePierdeAlRecargar(hay: boolean): void {
  useEffect(() => (hay ? avisarAlCerrarLaPestana(() => true) : undefined), [hay]);
}

/** Lo que se pierde en la captura de un chequeo: son fotos, no algo escrito, y la pregunta lo dice así. */
export const LAS_FOTOS_DEL_CHEQUEO = 'las fotos de este chequeo';

/** Pregunta antes de salir con algo escrito sin guardar. `confirmar` corre solo si la persona lo elige. */
export function preguntarAntesDeSalir(que: string, confirmar: () => void): void {
  void preguntar<boolean>({
    titulo: '¿Salir sin guardar?',
    detalle: que === LAS_FOTOS_DEL_CHEQUEO ? `Todavía no guardaste ${que}. Si salís ahora, se pierden.` : `Todavía no guardaste ${que}. Si salís ahora, se pierde lo que escribiste.`,
    cancelar: { texto: 'Seguir acá', valor: false },
    opciones: [{ texto: 'Salir sin guardar', valor: true, tipo: 'peligro' }],
  }).then((salir) => {
    if (salir) confirmar();
  });
}
