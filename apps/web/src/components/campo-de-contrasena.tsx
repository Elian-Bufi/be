'use client';

/** El campo de una contraseña. En la entrada de la versión nueva suma «Ver»; en las páginas públicas es el `Campo` de siempre. */
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { useRutasDeLaEntrada } from '../lib/rutas-de-la-entrada';
import { Campo } from './formulario';

export function CampoDeContrasena(props: Omit<ComponentProps<typeof Campo>, 'type' | 'boton'>) {
  const { versionNueva } = useRutasDeLaEntrada();
  const [seVe, setSeVe] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  // Al mandar el formulario se vuelve a tapar: no queda a la vista mientras se espera la respuesta.
  useEffect(() => {
    const formulario = boton.current?.form;
    const tapar = () => setSeVe(false);
    formulario?.addEventListener('submit', tapar);
    return () => formulario?.removeEventListener('submit', tapar);
  }, []);
  if (!versionNueva) return <Campo {...props} type="password" />;
  return (
    <Campo
      {...props}
      type={seVe ? 'text' : 'password'}
      autoCapitalize="none"
      spellCheck={false}
      boton={
        <button ref={boton} type="button" aria-label={seVe ? 'Ocultar la contraseña' : 'Ver la contraseña'} onClick={() => setSeVe((v) => !v)}>
          {seVe ? 'Ocultar' : 'Ver'}
        </button>
      }
    />
  );
}
