'use client';

/**
 * Cambiar el nombre y la descripción de una plantilla tuya, o el nombre de un habitual, que no lleva descripción. Lo que tiene
 * adentro no cambia, ni los planes que ya salieron de ahí.
 */
import { useId, useRef, useState, type FormEvent } from 'react';
import { Campo } from '../piezas/campo';
import { Falla } from '../piezas/falla';
import { Cancelar, Ventana } from '../piezas/ventana';

/** Los topes del contrato (`contratos-plantillas.ts`). */
export const TOPE_DEL_NOMBRE = 120;
export const TOPE_DE_LA_DESCRIPCION = 1000;
export const FALTA_EL_NOMBRE = 'Escribí un nombre: así la encontrás después.';

const MI_COPIA = ' · mi copia';
/** «Cuerpo completo · mi copia», sin pasarse del tope. */
export const nombreDeLaCopia = (nombre: string): string => `${nombre.slice(0, TOPE_DEL_NOMBRE - MI_COPIA.length).trimEnd()}${MI_COPIA}`;

export function VentanaDeNombre<P extends { readonly name: string; readonly description?: string | null }>({
  plantilla,
  bajada = 'No crea una versión: lo que tiene adentro no cambia.',
  cambiando,
  cambiar,
  alGuardar,
  alCerrar,
}: {
  plantilla: P;
  bajada?: string;
  cambiando: boolean;
  /** Lo cambia y dice cómo quedó, o por qué no se pudo; `null`, si se perdió la sesión. */
  cambiar: (p: P, que: { name?: string; description?: string | null }) => Promise<{ readonly quedo: P } | { readonly noSePudo: string } | null>;
  alGuardar: (texto: string) => void;
  alCerrar: () => void;
}) {
  const id = useId();
  const [nombre, setNombre] = useState(plantilla.name);
  const [descripcion, setDescripcion] = useState(plantilla.description ?? '');
  const [falta, setFalta] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const campo = useRef<HTMLInputElement>(null);
  const [n, d] = [nombre.trim(), descripcion.trim()];
  const cambio = n !== plantilla.name || d !== (plantilla.description ?? '');

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (cambiando) return;
    if (!n) {
      setFalta(true);
      return campo.current?.focus();
    }
    if (!cambio) return alCerrar();
    setError(null);
    const r = await cambiar(plantilla, { ...(n === plantilla.name ? {} : { name: n }), ...(d === (plantilla.description ?? '') ? {} : { description: d || null }) });
    if (!r) return;
    if ('noSePudo' in r) return setError(r.noSePudo);
    alGuardar('Guardado.');
    alCerrar();
  };

  return (
    <Ventana
      titulo="Cambiar el nombre"
      bajada={bajada}
      ancho="chica"
      enviando={cambiando}
      sinGuardar={cambio ? (plantilla.description === undefined ? 'el nombre' : 'el nombre y la descripción') : null}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={cambiando || undefined}>
            {cambiando ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id={id} className="be-formulario" onSubmit={(e) => void guardar(e)} noValidate>
        <Campo
          etiqueta="Nombre"
          valor={nombre}
          maximo={TOPE_DEL_NOMBRE}
          referencia={campo}
          deshabilitado={cambiando}
          error={falta && !n ? FALTA_EL_NOMBRE : null}
          alCambiar={(v) => {
            setNombre(v);
            setFalta(false);
          }}
        />
        {plantilla.description === undefined ? null : <Campo etiqueta="Descripción" opcional valor={descripcion} maximo={TOPE_DE_LA_DESCRIPCION} renglones={4} deshabilitado={cambiando} alCambiar={setDescripcion} ayuda="Para qué sirve, a quién le va bien. Solo la ves vos." />}
        {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
      </form>
    </Ventana>
  );
}
