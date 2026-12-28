'use client';

/** El 1RM de referencia de una persona en un ejercicio: sale de una serie que se vio, de la última que registró, o se escribe. */
import { calibrar, COPY_UNO_RM, cuentaDelUnoRM, esfuerzoEnCampo, leerNumero, numero, origenDelUnoRM, type SumarUnoRMRequest } from '@be/domain';
import { useId, useState, type FormEvent } from 'react';
import { CampoDeFecha } from '../../../../../components/campo-de-fecha';
import { nuevaClaveDeIdempotencia } from '../../../../../lib/api';
import { useUnoRM, vigenteDeLosDatos } from '../../../../pro/advisees/training/uno-rm-del-ejercicio';
import { Campo } from '../../../piezas/campo';
import { Falla } from '../../../piezas/falla';
import { Segmento } from '../../../piezas/segmento';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { useMesa, type DeQuien } from '../contexto';
import { unidadDe, type UnidadDeCarga } from '../series';
import type { PropsDeUnaVentana } from './index';

type Origen = 'CALIBRATION' | 'DECLARED';
const ORIGENES: readonly { readonly valor: Origen; readonly texto: string }[] = [
  { valor: 'CALIBRATION', texto: 'Con una serie que viste' },
  { valor: 'DECLARED', texto: 'Escribirlo' },
];
const UNIDADES: readonly { readonly valor: UnidadDeCarga; readonly texto: string }[] = [
  { valor: 'kg', texto: 'Kilos' },
  { valor: 'lb', texto: 'Libras' },
];
const RIRES = [0, 0.5, 1, 1.5, 2] as const;

export function VentanaDelUnoRM({ persona, ejercicio: n, alCerrar }: PropsDeUnaVentana & { persona: DeQuien; ejercicio: number }) {
  const id = useId();
  const { token, sesionPerdida, borrador, sesion, nombreDe, hoy, abrir, avisar } = useMesa();
  const p = sesion?.prescriptions[n];
  const { notacion } = borrador.estado;
  const uno = useUnoRM({ token, asesoradoId: persona.id, exerciseId: (p && borrador.citados[p.exerciseVersionId]?.exerciseId) ?? null, sesionPerdida });
  const [origen, setOrigen] = useState<Origen>('CALIBRATION');
  const [fecha, setFecha] = useState(hoy);
  const [unidad, setUnidad] = useState<UnidadDeCarga>(p ? unidadDe(p) : 'kg');
  const [carga, setCarga] = useState('');
  const [reps, setReps] = useState('');
  const [rir, setRir] = useState<number | null>(null);
  const [escrito, setEscrito] = useState('');
  const [seIntento, setSeIntento] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [falla, setFalla] = useState<string | null>(null);
  const [clave, setClave] = useState(nuevaClaveDeIdempotencia);
  if (!p) return null;

  const volver = () => abrir({ que: 'ejercicio', ejercicio: n });
  /** Con otra cosa escrita es otro pedido: no lleva la misma clave. */
  const alTocar = <V,>(f: (v: V) => void) => (v: V) => {
    f(v);
    setFalla(null);
    setClave(nuevaClaveDeIdempotencia());
  };
  const cargaN = leerNumero(carga);
  const repsN = /^\d{1,3}$/.test(reps.trim()) ? Number(reps) : null;
  const serie = cargaN !== null && repsN !== null && rir !== null ? { carga: { value: cargaN, unit: unidad }, repeticiones: repsN, rir } : null;
  const cuenta = serie ? calibrar(serie) : null;
  const escritoN = leerNumero(escrito);
  const falta =
    origen === 'CALIBRATION'
      ? serie === null
        ? 'Completá la carga, las repeticiones y el esfuerzo.'
        : cuenta && !cuenta.ok
          ? COPY_UNO_RM.motivo[cuenta.motivo]
          : null
      : escritoN === null || escritoN <= 0 || escritoN > 1000
        ? 'Escribí un valor mayor que 0 y hasta 1000.'
        : null;
  const { datos } = uno;
  const vigente = vigenteDeLosDatos(datos);
  const registro = datos?.lastRecord ?? null;
  const usaElRegistro = datos?.current?.origin === 'RECORD' && datos.current.localDate === registro?.localDate;

  const mandar = async (cuerpo: SumarUnoRMRequest) => {
    setEnviando(true);
    const mal = await uno.sumar(cuerpo, clave);
    setEnviando(false);
    if (mal) return setFalla(mal);
    avisar({ texto: 'Quedó su 1RM de referencia. Los kilos del plan no cambiaron.' });
    volver();
  };
  const guardar = (e: FormEvent) => {
    e.preventDefault();
    if (enviando || !datos) return;
    if (falta !== null) return setSeIntento(true);
    const comun = { exerciseId: datos.exerciseId, localDate: fecha, note: null };
    void mandar(origen === 'CALIBRATION' ? { origin: 'CALIBRATION', ...comun, load: serie!.carga, completedRepetitions: serie!.repeticiones, rir: serie!.rir } : { origin: 'DECLARED', ...comun, value: { value: escritoN!, unit: unidad } });
  };
  const conCambios = carga !== '' || reps !== '' || rir !== null || escrito !== '';
  return (
    <Ventana
      titulo="1RM de referencia"
      bajada={nombreDe(p.exerciseVersionId)}
      enviando={enviando}
      sinGuardar={conCambios ? 'el 1RM' : null}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={enviando || undefined}>
            {enviando ? 'Guardando…' : 'Guardar el 1RM'}
          </button>
        </>
      }
    >
      <form id={id} className="be-formulario be-mesaent-cortos" noValidate onSubmit={guardar}>
        {uno.estado === 'falla' && !datos ? <Falla texto="No se pudo leer su 1RM." reintentar={() => void uno.leer()} /> : null}
        {falla ? <Falla texto={falla} /> : null}
        <p className="be-nota">{COPY_UNO_RM.queEs}</p>
        {vigente ? (
          <p>
            Hoy BE usa <strong>{`${numero(vigente.valor.value, 2)} ${vigente.valor.unit}`}</strong>, {origenDelUnoRM(vigente.origen, vigente.fecha, vigente.banda)}.
          </p>
        ) : null}
        {registro && !usaElRegistro ? (
          <div className="be-mesaent-aprox">
            <p>
              La última serie que registró: {numero(registro.set.load.value, 2)} {registro.set.load.unit} × {registro.set.completedRepetitions} a {notacion} {esfuerzoEnCampo(registro.set.rir, notacion)}. Da {numero(registro.value.value, 2)} {registro.value.unit}.
            </p>
            <div>
              <button
                type="button"
                className="be-boton be-boton--secundario be-boton--compacto"
                disabled={enviando}
                onClick={() => void mandar({ origin: 'RECORD', exerciseId: datos!.exerciseId, executionId: registro.executionId, prescriptionId: registro.prescriptionId, setIndex: registro.setIndex })}
              >
                Usar esa serie
              </button>
            </div>
          </div>
        ) : null}
        <Segmento etiqueta="De dónde sale" valor={origen} opciones={ORIGENES} alElegir={alTocar(setOrigen)} />
        <div className="be-mesaent-cuantos">
          {origen === 'CALIBRATION' ? (
            <>
              <Campo etiqueta="Carga" unidad={unidad} maximo={7} valor={carga} alCambiar={alTocar(setCarga)} />
              <Campo etiqueta="Repeticiones" soloCifras maximo={3} valor={reps} alCambiar={alTocar(setReps)} />
            </>
          ) : (
            <Campo etiqueta="1RM estimado" unidad={unidad} maximo={7} valor={escrito} alCambiar={alTocar(setEscrito)} />
          )}
          <CampoDeFecha id={`${id}-fecha`} etiqueta="Qué día" value={fecha} hoy={hoy} max={hoy} onChange={alTocar(setFecha)} />
        </div>
        <Segmento etiqueta="En qué unidad" valor={unidad} opciones={UNIDADES} alElegir={alTocar(setUnidad)} />
        {origen === 'CALIBRATION' ? (
          <div>
            <p className="be-mesaent-rotulo" aria-hidden="true">
              {notacion}
            </p>
            <Segmento etiqueta={notacion} valor={rir === null ? null : String(rir)} opciones={RIRES.map((r) => ({ valor: String(r), texto: esfuerzoEnCampo(r, notacion) }))} alElegir={(r) => alTocar(setRir)(Number(r))} />
            <p className="be-nota">{COPY_UNO_RM.reglaDeLaCalibracion}</p>
          </div>
        ) : null}
        {falta !== null ? (
          <p className={seIntento || (cuenta && !cuenta.ok) ? 'be-mesaent-rotas' : 'be-nota'} role={seIntento ? 'alert' : undefined}>
            {falta}
          </p>
        ) : origen === 'CALIBRATION' ? (
          <p role="status">
            <strong>{cuentaDelUnoRM(serie!)}</strong>
          </p>
        ) : null}
      </form>
    </Ventana>
  );
}
