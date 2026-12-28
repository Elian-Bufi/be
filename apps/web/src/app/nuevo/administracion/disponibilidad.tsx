'use client';

/** Sacar algo del catálogo de BE y volver a ponerlo: lo comparten los alimentos, las recetas, las plantillas y los ejercicios. Nada se borra. */
import type { ResultadoAdministrativo } from '@be/domain';
import { useId, useState, type FormEvent } from 'react';
import { algoCambio } from '../datos/administracion';
import { Campo } from '../piezas/campo';
import { Falla } from '../piezas/falla';
import { Cancelar, Ventana } from '../piezas/ventana';
import { BotonQueManda } from './piezas';
import { porQueNoSeHizo, useMandar } from './usar-mandar';

const TOPE_DEL_MOTIVO = 300;
type Mandar = ReturnType<typeof useMandar>['mandar'];
type NoSeHizo = Extract<ResultadoAdministrativo<unknown>, { ok: false }>;
/** Traer cómo está ahora, si la lista que se mira puede ya no tenerlo. */
type AlChocar = () => Promise<void>;

/** Lo que estaba en la pantalla ya no es: se lee de nuevo y se decide mirándolo. */
async function siCambio(r: NoSeHizo, alChocar: AlChocar | undefined): Promise<string | null> {
  if (r.tipo !== 'API' || (r.codigo !== 'VERSION_CONFLICT' && r.codigo !== 'INVALID_STATE_TRANSITION')) return null;
  await alChocar?.();
  algoCambio();
  return 'Otra persona lo cambió mientras lo mirabas. Fijate cómo está ahora y, si corresponde, probá de nuevo.';
}

export function DarDeBaja<T>({ pregunta, confirmar: dice = 'Dar de baja', mandandoDice = 'Dando de baja…', quienVeElMotivo = 'Queda en su historia.', conMotivo = true, quePasa, mandar, alChocar, alQuedar, alCerrar }: { pregunta: string; confirmar?: string; mandandoDice?: string; quienVeElMotivo?: string; /** De un ejercicio, BE no guarda por qué. */ conMotivo?: boolean; quePasa: readonly string[]; mandar: (motivo: string, mandar: Mandar) => Promise<ResultadoAdministrativo<T> | null>; alChocar?: AlChocar; alQuedar: (quedo: T) => void; alCerrar: () => void }) {
  const id = useId();
  const { mandando, enDuda, quieto, mandar: conSuClave } = useMandar();
  const [motivo, setMotivo] = useState('');
  const [falla, setFalla] = useState<string | null>(null);
  async function confirmar(e: FormEvent) {
    e.preventDefault();
    if (mandando) return;
    setFalla(null);
    const r = await mandar(motivo.trim(), conSuClave);
    if (!r) return;
    if (r.ok) {
      alQuedar(r.datos);
      return algoCambio();
    }
    setFalla((await siCambio(r, alChocar)) ?? porQueNoSeHizo(r));
  }
  return (
    <Ventana
      titulo={pregunta}
      ancho="chica"
      enviando={mandando}
      sinGuardar={motivo ? 'el motivo' : null}
      enDuda={enDuda}
      alCerrar={() => {
        if (enDuda) algoCambio();
        alCerrar();
      }}
      pie={
        <>
          <Cancelar />
          <BotonQueManda forma={id} dice={dice} mandandoDice={mandandoDice} mandando={mandando} peligro />
        </>
      }
    >
      <form id={id} className="be-formulario" onSubmit={(e) => void confirmar(e)} noValidate>
        {falla ? <Falla texto={falla} /> : null}
        {quePasa.map((p) => (
          <p key={p}>{p}</p>
        ))}
        {conMotivo ? <Campo etiqueta="Motivo" opcional ayuda={quienVeElMotivo} valor={motivo} alCambiar={setMotivo} maximo={TOPE_DEL_MOTIVO} renglones={2} deshabilitado={quieto} /> : null}
      </form>
    </Ventana>
  );
}

export function useDarDeAlta<T>({ mandar: pedir, que, repetido, alChocar, alQuedar }: { alChocar?: AlChocar; mandar: (token: string, clave: string) => Promise<ResultadoAdministrativo<T>>; /** Lo que se manda, para no hacerlo dos veces. */ que: unknown; /** Ya hay otro con ese nombre. */ repetido: { readonly codigo: string; readonly dice: string }; alQuedar: (quedo: T) => void }) {
  const { mandando, mandar } = useMandar();
  const [falla, setFalla] = useState<string | null>(null);
  async function dar() {
    if (mandando) return;
    setFalla(null);
    const r = await mandar(['alta', que], pedir);
    if (!r) return;
    if (r.ok) {
      alQuedar(r.datos);
      return algoCambio();
    }
    if (r.tipo === 'API' && r.codigo === 'VALIDATION_FAILED' && r.issues.some((i) => i.code === repetido.codigo)) return setFalla(repetido.dice);
    setFalla((await siCambio(r, alChocar)) ?? porQueNoSeHizo(r));
  }
  return { mandando, falla, dar: () => void dar() };
}
