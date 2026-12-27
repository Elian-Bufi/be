'use client';

/**
 * Tu nombre: el que ven los profesionales que te acompañan a vos. Se cambia y no se quita (DL-169). El que ven las personas que
 * acompañás es el profesional, que es parte de lo que verifica Administración: acá se dice cuál es y cómo se pide cambiarlo.
 */
import { COPY_DEL_NOMBRE, LARGO_MAXIMO_DEL_NOMBRE_VISIBLE, normalizarNombreVisible, type PerfilPropio } from '@be/domain';
import { useId, useState, type FormEvent } from 'react';
import { errorDelNombre } from '../../../lib/nombre-y-apellido';
import { guardarElNombre } from '../datos/cuenta';
import { useGuardar } from '../datos/guardar';
import type { SesionPerdida } from '../datos/usar-estante';
import { Campo } from '../piezas/campo';
import { Falla } from '../piezas/falla';
import { Cancelar, Ventana } from '../piezas/ventana';

export function CambiarTuNombre({
  token,
  sesionPerdida,
  perfil,
  profesional,
  alGuardar,
  alCerrar,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  perfil: PerfilPropio;
  /** El que ven las personas que acompañás, si se sabe. */
  profesional: string | null;
  alGuardar: (aviso: string) => void;
  alCerrar: () => void;
}) {
  const id = useId();
  const [escrito, setEscrito] = useState(perfil.displayName ?? '');
  const [error, setError] = useState<string | null>(null);
  const [falla, setFalla] = useState<{ readonly texto: string; readonly enDuda: boolean } | null>(null);
  const { guardando, guardar } = useGuardar();
  const nuevo = normalizarNombreVisible(escrito);

  const mandar = async (e: FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    const problema = errorDelNombre(escrito);
    setError(problema);
    setFalla(null);
    if (problema) return;
    if (nuevo === perfil.displayName) return alCerrar();
    const r = await guardar(() => guardarElNombre(token, sesionPerdida, perfil, escrito));
    if (!r) return;
    if ('campo' in r) return setError(r.campo);
    if ('noSePudo' in r) return setFalla({ texto: r.noSePudo, enDuda: r.enDuda ?? false });
    alGuardar(`Ahora tu nombre es «${nuevo}».`);
  };

  return (
    <Ventana
      titulo="Tu nombre"
      ancho="chica"
      enviando={guardando}
      sinGuardar={nuevo !== (perfil.displayName ?? '') ? 'tu nombre' : null}
      enDuda={falla?.enDuda ?? false}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={guardando || undefined}>
            {guardando ? COPY_DEL_NOMBRE.guardando : 'Guardar'}
          </button>
        </>
      }
    >
      <form id={id} className="be-formulario" onSubmit={(e) => void mandar(e)} noValidate>
        {falla ? <Falla texto={falla.texto} alCerrar={() => setFalla(null)} /> : null}
        <Campo
          etiqueta={COPY_DEL_NOMBRE.etiqueta}
          ayuda="Es el que ven los profesionales que te acompañan a vos."
          error={error}
          valor={escrito}
          alCambiar={(v) => {
            setEscrito(v);
            setError(null);
          }}
          maximo={LARGO_MAXIMO_DEL_NOMBRE_VISIBLE}
          deshabilitado={guardando}
        />
        {profesional ? (
          <p className="be-nota">
            Las personas que acompañás te ven como «{profesional}». Ese lo cambia Administración: pedilo desde «Avisar un problema».
          </p>
        ) : null}
      </form>
    </Ventana>
  );
}
