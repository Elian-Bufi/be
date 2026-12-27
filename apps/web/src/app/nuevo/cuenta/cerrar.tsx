'use client';

/**
 * Las dos cosas que cierran: la sesión en todos los equipos, y la cuenta.
 * - Cerrar la cuenta es lo único de acá que no se deshace: se leen las consecuencias y se escriben tres palabras. El botón no se apaga:
 *   si falta escribirlas, lo dice.
 * - Sin saber si se cerró, se puede volver a probar: va con la misma clave (`datos/cuenta.ts`).
 */
import { VERSION_VIGENTE } from '@be/domain';
import { useId, useRef, useState, type FormEvent } from 'react';
import { cerrarEnTodosLados, cerrarLaCuenta } from '../datos/cuenta';
import { useGuardar } from '../datos/guardar';
import type { SesionPerdida } from '../datos/usar-estante';
import { Campo } from '../piezas/campo';
import { Falla } from '../piezas/falla';
import { siNoEspera } from '../piezas/si-no-espera';
import { Cancelar, Ventana } from '../piezas/ventana';
import { loEscribio, PARA_CERRARLA } from './lectura';
import { VolverAEntrar } from './volver-a-entrar';

export function CerrarTodasLasSesiones({ token, sesionPerdida, alCerrarlas, alCerrar }: { token: string; sesionPerdida: SesionPerdida; alCerrarlas: () => void; alCerrar: () => void }) {
  const [falla, setFalla] = useState<string | null>(null);
  const { guardando, guardar } = useGuardar();
  const mandar = async () => {
    setFalla(null);
    const r = await guardar(() => cerrarEnTodosLados(token, sesionPerdida));
    if (!r) return;
    if ('quedo' in r) return alCerrarlas();
    setFalla(r.noSePudo);
  };
  return (
    <Ventana
      titulo="¿Cerrar la sesión en todos lados?"
      ancho="chica"
      enviando={guardando}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="button" className="be-boton" {...siNoEspera(guardando, () => void mandar())}>
            {guardando ? 'Cerrando…' : 'Cerrarlas todas'}
          </button>
        </>
      }
    >
      {falla ? <Falla texto={falla} alCerrar={() => setFalla(null)} /> : null}
      <p>Se cierra en la app y en cada equipo donde entraste, este también. Las claves de conexión que hayas creado dejan de servir.</p>
    </Ventana>
  );
}

/** El primer renglón es el título; los demás, lo que pasa. */
const LO_QUE_PASA = VERSION_VIGENTE.CONSECUENCIAS_DE_CIERRE.texto.split('\n\n').slice(1);

export function CerrarLaCuenta({ token, sesionPerdida, alCerrarla, alVolverAEntrar, alCerrar }: { token: string; sesionPerdida: SesionPerdida; alCerrarla: () => void; alVolverAEntrar: () => void; alCerrar: () => void }) {
  const id = useId();
  const campo = useRef<HTMLInputElement>(null);
  const [escrito, setEscrito] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [falla, setFalla] = useState<{ readonly texto: string; readonly enDuda: boolean } | null>(null);
  const [hayQueEntrar, setHayQueEntrar] = useState(false);
  const { guardando, guardar } = useGuardar();

  const mandar = async (e: FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    if (!loEscribio(escrito)) {
      setError(`Escribí «${PARA_CERRARLA}» para confirmar.`);
      return campo.current?.focus();
    }
    setFalla(null);
    const r = await guardar(() => cerrarLaCuenta(token, sesionPerdida));
    if (!r) return;
    if ('quedo' in r) return alCerrarla();
    if ('volverAEntrar' in r) return setHayQueEntrar(true);
    setFalla({ texto: r.noSePudo, enDuda: r.enDuda ?? false });
  };

  return (
    <Ventana
      titulo="Cerrar tu cuenta"
      ancho="media"
      enviando={guardando}
      sinGuardar={falla?.enDuda ? 'el cierre de la cuenta' : null}
      enDuda={falla?.enDuda ?? false}
      queMuestra={hayQueEntrar ? 'entrar' : 'cerrar'}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          {hayQueEntrar ? null : (
            <button type="submit" form={id} className="be-boton be-cuenta2__peligro" aria-disabled={guardando || undefined}>
              {guardando ? 'Cerrando…' : falla?.enDuda ? 'Reintentar' : 'Cerrar mi cuenta'}
            </button>
          )}
        </>
      }
    >
      {hayQueEntrar ? (
        <VolverAEntrar para="cerrar tu cuenta" alTocar={alVolverAEntrar} />
      ) : (
        <form id={id} className="be-formulario" onSubmit={(e) => void mandar(e)} noValidate>
          {falla ? <Falla texto={falla.texto} /> : null}
          <div className="be-cuenta2__texto">
            {LO_QUE_PASA.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          <Campo
            etiqueta={`Para confirmar, escribí «${PARA_CERRARLA}»`}
            error={error}
            valor={escrito}
            alCambiar={(v) => {
              setEscrito(v);
              setError(null);
            }}
            maximo={40}
            referencia={campo}
            deshabilitado={guardando}
          />
        </form>
      )}
    </Ventana>
  );
}
