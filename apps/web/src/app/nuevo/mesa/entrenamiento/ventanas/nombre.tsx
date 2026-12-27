'use client';

/** El nombre de la sesión que se mira. */
import { useId, useRef, useState, type FormEvent } from 'react';
import { Campo } from '../../../piezas/campo';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { conLaSesion, nombreDeSesion } from '../cambios';
import { useMesa } from '../contexto';
import type { PropsDeUnaVentana } from './index';

export function VentanaDeNombre({ alCerrar }: PropsDeUnaVentana) {
  const id = useId();
  const { sesion, lugar, cambiar } = useMesa();
  const campo = useRef<HTMLInputElement>(null);
  const deAntes = sesion ? nombreDeSesion(sesion, lugar.sesion) : '';
  const [nombre, setNombre] = useState(deAntes);
  const [falta, setFalta] = useState(false);
  const guardar = (e: FormEvent) => {
    e.preventDefault();
    const n = nombre.trim();
    if (!n) {
      setFalta(true);
      return campo.current?.focus();
    }
    if (n !== sesion?.label) cambiar((x) => conLaSesion(x, lugar, { label: n }), { que: `«${deAntes}» ahora es «${n}».` });
    alCerrar();
  };
  return (
    <Ventana
      titulo="El nombre de la sesión"
      ancho="chica"
      enfocar={campo}
      sinGuardar={nombre.trim() !== deAntes ? 'el nombre de la sesión' : null}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton">
            Aplicar
          </button>
        </>
      }
    >
      <form id={id} className="be-formulario" onSubmit={guardar} noValidate>
        <Campo
          etiqueta="Nombre"
          valor={nombre}
          maximo={120}
          referencia={campo}
          error={falta && !nombre.trim() ? 'Escribí el nombre de la sesión.' : null}
          alCambiar={(v) => {
            setNombre(v);
            setFalta(false);
          }}
          ayuda="Es el que ve en la app."
        />
      </form>
    </Ventana>
  );
}
