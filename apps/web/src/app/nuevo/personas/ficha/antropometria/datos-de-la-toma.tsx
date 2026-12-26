'use client';

/** Cuándo y cómo se tomó una toma nueva: el día y la hora (en el horario de BE), quién la midió, algo para recordar y con qué figura se mira. */
import { COPY_ANTROPOMETRIA, ETIQUETA_DE_ORIGEN } from '@be/domain';
import { useId, useMemo, useState, type FormEvent } from 'react';
import { FECHA_DE_TOMA_FUTURA } from '../../../../pro/advisees/anthropometry/rechazos-de-antropometria';
import { Campo } from '../../../piezas/campo';
import { Falla } from '../../../piezas/falla';
import { Segmento } from '../../../piezas/segmento';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { elDiaCivil } from '../../lectura';
import { useFicha } from '../usar-ficha';
import { ElegirDia } from './elegir-dia';
import { QueFigura } from './figura-con-medidas';
import { elMomentoDe, esFutura, leerHora, type LoDeLaMesa } from './mesa';
import type { LoLeido } from './usar-lo-leido';

const LARGO_DEL_CONTEXTO = 2000;
type Datos = Pick<LoDeLaMesa, 'dia' | 'hora' | 'origen' | 'contexto'>;

export function DatosDeLaToma({ mesa, leido, diasConToma, error, alUsar, alCerrar }: { mesa: LoDeLaMesa; leido: LoLeido; diasConToma: readonly string[]; error: string | null; alUsar: (datos: Datos) => void; alCerrar: () => void }) {
  const { hoy, zona } = useFicha();
  const id = useId();
  const [dia, setDia] = useState(mesa.dia);
  const [hora, setHora] = useState(mesa.hora);
  const [origen, setOrigen] = useState(mesa.origen);
  const [contexto, setContexto] = useState(mesa.contexto);
  const [seIntento, setSeIntento] = useState(false);
  const conToma = useMemo(() => new Set(diasConToma), [diasConToma]);
  const leida = leerHora(hora);
  const malLaHora = leida === null ? 'Escribila así: 14:30.' : esFutura({ dia, hora: leida }, zona, Date.now()) ? FECHA_DE_TOMA_FUTURA : null;
  const cambio = dia !== mesa.dia || hora !== mesa.hora || origen !== mesa.origen || contexto !== mesa.contexto;
  const usar = (e: FormEvent) => {
    e.preventDefault();
    setSeIntento(true);
    if (malLaHora || leida === null) return document.getElementById(`${id}-hora`)?.focus();
    alUsar({ dia, hora: leida, origen, contexto });
  };
  return (
    <Ventana
      titulo="Cuándo y cómo se tomó"
      ancho="media"
      sinGuardar={cambio ? 'los datos de la toma' : null}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton">
            Listo
          </button>
        </>
      }
    >
      {error && !cambio ? <Falla texto={error} /> : null}
      <form id={id} className="be-tomanueva-datos" noValidate onSubmit={usar}>
        <ElegirDia etiqueta={COPY_ANTROPOMETRIA.momentoDeLaToma} valor={dia} hasta={hoy} conAlgo={conToma} queTienen="hay una toma" alElegir={setDia} />
        <div className="be-formulario">
          <div className="be-tomanueva-datos__hora">
            <Campo id={`${id}-hora`} etiqueta={<>Hora <small>del {elDiaCivil(dia, hoy)}</small></>} valor={hora} alCambiar={setHora} maximo={8} error={seIntento || (leida !== null && malLaHora) ? malLaHora : null} />
            <button
              type="button"
              className="be-boton be-boton--secundario"
              onClick={() => {
                const ahora = elMomentoDe(new Date().toISOString(), zona);
                setDia(ahora.dia);
                setHora(ahora.hora);
              }}
            >
              Ahora
            </button>
          </div>
          <div className="be-tomanueva-datos__uno">
            <span aria-hidden="true">{COPY_ANTROPOMETRIA.origenDelDato}</span>
            <Segmento
              etiqueta={COPY_ANTROPOMETRIA.origenDelDato}
              valor={origen}
              opciones={[
                { valor: 'DIRECT_CAPTURE', texto: 'Lo medí yo' },
                { valor: 'SELF_REPORTED', texto: ETIQUETA_DE_ORIGEN.SELF_REPORTED },
              ]}
              alElegir={setOrigen}
            />
          </div>
          <Campo etiqueta={COPY_ANTROPOMETRIA.contextoDeLaToma} opcional ayuda="Algo que ayude a leerla después: en ayunas, después de entrenar." valor={contexto} alCambiar={setContexto} maximo={LARGO_DEL_CONTEXTO} renglones={2} />
          <div className="be-tomanueva-datos__uno">
            <span aria-hidden="true">Con qué figura se mira</span>
            <QueFigura sexo={leido.figura} sabida={leido.figuraSabida} alElegir={leido.alElegirFigura} />
          </div>
        </div>
      </form>
    </Ventana>
  );
}
