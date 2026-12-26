/** La versión del navegador de `al-principio.tsx`: ahí está explicado para qué es. */
import { useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { View } from 'react-native';
import { estilosPorTema } from './tema';

type Nodo = Parameters<typeof createPortal>[1];

let lugar: Nodo | null = null;
const avisos = new Set<() => void>();

// Fuera del componente: con una función nueva en cada dibujo, el lugar se soltaría y se volvería a tomar cada vez.
function tomar(nodo: View | null): void {
  lugar = nodo as unknown as Nodo | null;
  avisos.forEach((avisar) => avisar());
}
function escuchar(avisar: () => void): () => void {
  avisos.add(avisar);
  return () => avisos.delete(avisar);
}

export function LugarDelPrincipio() {
  return <View ref={tomar} pointerEvents="box-none" style={estilos.lugar} />;
}

export function AlPrincipio({ children }: { readonly children: ReactNode }) {
  const nodo = useSyncExternalStore(escuchar, () => lugar);
  return nodo ? createPortal(children, nodo) : null;
}

const estilos = estilosPorTema(() => ({
  // Está antes en el orden y arriba en el dibujo: el contenido, que viene después, ocupa el ancho entero.
  lugar: { position: 'absolute', left: 0, top: 0, bottom: 0, zIndex: 1 },
}));
