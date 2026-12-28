'use client';

/**
 * Corregir o anular una medida de una toma registrada, en una ventana encima del cajón.
 * - **Antes se lee qué va a pasar:** el valor que se tomó no se borra, y qué cálculos se vuelven a hacer. Anular no se deshace, así que
 *   lo dice antes del botón.
 * - **Un valor que se aleja mucho del de la vez pasada se pregunta.** Con guardar otra vez, queda: a veces es verdad.
 * - **Si no se sabe si quedó,** se vuelve a leer la toma: si ya estaba, la ventana termina sola en lugar de pedir que se repita.
 */
import { COPY_ANTROPOMETRIA, medicionConArticulo, numero, type Medicion } from '@be/domain';
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { enterAlQueFalta } from '../../../../../components/formulario';
import { numeroEnCampo } from '../../../../../lib/formato';
import { useCambiarUnaMedida } from '../../../datos/cambiar-una-medida';
import type { Quedo } from '../../../datos/guardar';
import type { NoSePudo } from '../../../datos/habituales';
import { Campo } from '../../../piezas/campo';
import { Falla } from '../../../piezas/falla';
import { Pastillas } from '../../../piezas/pastillas';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { useFicha } from '../usar-ficha';
import { CampoDeMedida } from './campo-de-medida';
import { conSuUnidad, elQueRige, faltaElMotivo, loPregunta, loQueSeCorrige, MOTIVOS, seAleja } from './controles';

const LARGO_DEL_MOTIVO = 1000;
/** «el perímetro de cintura», sin lo que el catálogo aclara entre paréntesis. */
const cual = (clave: string): string => medicionConArticulo(clave).replace(/ \(.+\)$/, '');

export interface PorCambiar {
  readonly que: 'corregir' | 'anular';
  readonly medicion: Medicion;
  /** Cuánto dio en la toma anterior, si se tomó igual. */
  readonly antes: number | null;
  /** Los cálculos que la usan y se vuelven a hacer. */
  readonly laUsan: readonly string[];
}
interface Comunes {
  readonly loQue: PorCambiar;
  /** Volver a leer la toma: después de un corte, o si cambió en otro lado. */
  readonly releer: () => void;
  readonly alQuedar: () => void;
  readonly alCerrar: () => void;
}

export function CambiarMedida(p: Comunes) {
  return p.loQue.que === 'corregir' ? <Corregir {...p} /> : <Anular {...p} />;
}

/** Lo que comparten las dos: mandar, contar qué pasó y, con la duda, mirar si ya estaba. */
function useMandar({ releer, alQuedar, alCerrar }: Comunes, yaEsta: boolean) {
  const [error, setError] = useState<string | null>(null);
  const [enDuda, setEnDuda] = useState(false);
  useEffect(() => {
    if (enDuda && yaEsta) alQuedar();
  }, [enDuda, yaEsta, alQuedar]);
  return {
    error,
    enDuda,
    sacarElError: () => setError(null),
    mandar: async (hacer: () => Promise<Quedo | NoSePudo | null>) => {
      setError(null);
      const r = await hacer();
      if (!r) return;
      if ('quedo' in r) return alQuedar();
      setEnDuda(r.enDuda ?? false);
      setError(r.noSePudo);
      releer();
    },
    cerrar: () => {
      if (enDuda) releer();
      alCerrar();
    },
  };
}

function Corregir(p: Comunes) {
  const { medicion: m, antes, laUsan } = p.loQue;
  const { token, sesionPerdida } = useFicha();
  const id = useId();
  const campo = useRef<HTMLInputElement>(null);
  const [correcciones] = useState(m.corrections.length);
  const rige = elQueRige(m);
  const [tenia] = useState(rige === null ? '' : numeroEnCampo(rige));
  const [valor, setValor] = useState(tenia);
  const [motivo, setMotivo] = useState('');
  const [seIntento, setSeIntento] = useState(false);
  /** El que se aleja mucho y ya se preguntó: guardarlo de nuevo es decir que sí. */
  const [preguntado, setPreguntado] = useState<number | null>(null);
  const { guardando, corregir } = useCambiarUnaMedida(token, sesionPerdida);
  const { error, enDuda, sacarElError, mandar, cerrar } = useMandar(p, m.corrections.length > correcciones);
  const falta = loQueSeCorrige(rige, valor, motivo);
  const faltan = [falta.faltaElValor ? `${id}-valor` : null, falta.faltaElMotivo ? `${id}-motivo` : null].filter((x) => x !== null);
  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    setSeIntento(true);
    if (falta.valor === null || falta.faltaElMotivo) return document.getElementById(faltan[0] ?? '')?.focus();
    if (seAleja(falta.valor, antes) && preguntado !== falta.valor) {
      setPreguntado(falta.valor);
      return campo.current?.focus();
    }
    await mandar(() => corregir(m, falta.valor!, motivo.trim()));
  };
  const pregunta = preguntado !== null && preguntado === falta.valor && antes !== null ? `${loPregunta(preguntado, m.magnitude.unit, antes)} Si está bien, guardala de nuevo.` : null;
  return (
    <Ventana
      titulo={`Corregir ${cual(m.metric)}`}
      bajada={rige === null ? 'El valor que se tomó no se borra: queda en su historia.' : `Ahora vale ${conSuUnidad(rige, m.magnitude.unit)}. Ese valor no se borra: queda en su historia.`}
      ancho="chica"
      enviando={guardando}
      sinGuardar={valor !== tenia || motivo.trim() !== '' || enDuda ? 'la corrección' : null}
      enDuda={enDuda}
      enfocar={campo}
      alCerrar={cerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={guardando || undefined}>
            {guardando ? 'Guardando…' : 'Guardar la corrección'}
          </button>
        </>
      }
    >
      <form id={id} noValidate onSubmit={(e) => void guardar(e)} onKeyDown={(e) => enterAlQueFalta(e, faltan)}>
        {error ? <Falla texto={error} alCerrar={sacarElError} /> : null}
        <div className="be-formulario">
          <CampoDeMedida id={`${id}-valor`} etiqueta="El valor correcto" unidad={m.magnitude.unit} valor={valor} alCambiar={setValor} referencia={campo} error={(seIntento ? falta.faltaElValor : null) ?? pregunta} ayuda={antes === null ? null : `La vez pasada dio ${conSuUnidad(antes, m.magnitude.unit)}.`} deshabilitado={guardando} />
          <Motivo id={`${id}-motivo`} etiqueta={COPY_ANTROPOMETRIA.motivoDeCorreccion} motivos={MOTIVOS.corregir} valor={motivo} alCambiar={setMotivo} error={seIntento ? falta.faltaElMotivo : null} deshabilitado={guardando} />
          <QuePasa laUsan={laUsan} dice={(cuales) => <>Con el valor nuevo se {laUsan.length === 1 ? 'vuelve' : 'vuelven'} a calcular: {cuales}. {laUsan.length === 1 ? 'El de antes queda guardado.' : 'Los de antes quedan guardados.'}</>} />
        </div>
      </form>
    </Ventana>
  );
}

function Anular(p: Comunes) {
  const { medicion: m, laUsan } = p.loQue;
  const { token, sesionPerdida } = useFicha();
  const id = useId();
  const [motivo, setMotivo] = useState('');
  const [seIntento, setSeIntento] = useState(false);
  const { guardando, anular } = useCambiarUnaMedida(token, sesionPerdida);
  const { error, enDuda, sacarElError, mandar, cerrar } = useMandar(p, m.annulment !== null);
  const falta = faltaElMotivo(motivo);
  const rige = elQueRige(m);
  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    setSeIntento(true);
    if (falta) return document.getElementById(`${id}-motivo`)?.focus();
    await mandar(() => anular(m, motivo.trim()));
  };
  return (
    <Ventana
      titulo={`Anular ${cual(m.metric)}`}
      bajada={rige === null ? null : `Vale ${numero(rige)} ${m.magnitude.unit}.`}
      ancho="chica"
      enviando={guardando}
      sinGuardar={motivo.trim() !== '' || enDuda ? 'el motivo' : null}
      enDuda={enDuda}
      alCerrar={cerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={guardando || undefined}>
            {guardando ? 'Anulando…' : COPY_ANTROPOMETRIA.confirmarAnulacion}
          </button>
        </>
      }
    >
      <form id={id} noValidate onSubmit={(e) => void guardar(e)}>
        {error ? <Falla texto={error} alCerrar={sacarElError} /> : null}
        <div className="be-formulario">
          <p className="be-toma-cambiar__antes">
            {COPY_ANTROPOMETRIA.explicacionDeAnulacion} {COPY_ANTROPOMETRIA.sinReversion}
          </p>
          <QuePasa laUsan={laUsan} dice={(cuales) => <>{laUsan.length === 1 ? 'Queda' : 'Quedan'} sin efecto, porque la usan: {cuales}.</>} />
          <Motivo id={`${id}-motivo`} etiqueta={COPY_ANTROPOMETRIA.motivoDeAnulacion} motivos={MOTIVOS.anular} valor={motivo} alCambiar={setMotivo} error={seIntento ? falta : null} deshabilitado={guardando} />
        </div>
      </form>
    </Ventana>
  );
}

function QuePasa({ laUsan, dice }: { laUsan: readonly string[]; dice: (cuales: ReactNode) => ReactNode }) {
  return laUsan.length === 0 ? null : <p className="be-aparte be-toma-cambiar__calculos"><span>{dice(<strong>{laUsan.join(', ')}</strong>)}</span></p>;
}

/** Por qué, con los motivos de siempre a mano. Con otro escrito, las pastillas se van: tocar una lo pisaría. */
function Motivo({ id, etiqueta, motivos, valor, alCambiar, error, deshabilitado }: { id: string; etiqueta: string; motivos: readonly string[]; valor: string; alCambiar: (v: string) => void; error: string | null; deshabilitado: boolean }) {
  const aMano = valor.trim() !== '' && !motivos.includes(valor);
  return (
    <div className="be-toma-cambiar__motivo">
      <Campo id={id} etiqueta={etiqueta} valor={valor} alCambiar={alCambiar} maximo={LARGO_DEL_MOTIVO} renglones={2} error={error} deshabilitado={deshabilitado} />
      {aMano ? null : <Pastillas etiqueta="Motivos de siempre" opciones={motivos.map((m) => ({ valor: m, texto: m }))} elegidas={[valor]} alTocar={(m) => (deshabilitado ? undefined : alCambiar(m === valor ? '' : m))} />}
    </div>
  );
}
