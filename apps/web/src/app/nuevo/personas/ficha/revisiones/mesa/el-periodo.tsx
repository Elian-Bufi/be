'use client';

/** Qué días se revisan. Cambiarlo no toca lo escrito: los gráficos de lo que se vio se acomodan solos. */
import { diasEntreFechas, sumarDias } from '@be/domain';
import { useId, useState, type FormEvent } from 'react';
import { CampoDeFecha } from '../../../../../../components/campo-de-fecha';
import { Cancelar, Ventana } from '../../../../piezas/ventana';
import { cuantoTiempo, delAl, type Tramo } from '../tiempo';
import { porQueNoEsUnPeriodo } from './reglas';

export function ElPeriodo({ periodo, deEntrada, conLaAnterior, hoy, alCambiar, alCerrar }: { periodo: Tramo; /** El que propone BE. */ deEntrada: Tramo; /** Sale de la revisión anterior; si no hay, de cuando empezó. */ conLaAnterior: boolean; hoy: string; alCambiar: (p: Tramo) => void; alCerrar: () => void }) {
  const id = useId();
  const [elegido, setElegido] = useState(periodo);
  const [tocado, setTocado] = useState(false);
  const no = porQueNoEsUnPeriodo(elegido, hoy);
  const alMandar = (e: FormEvent) => {
    e.preventDefault();
    setTocado(true);
    if (!no) alCambiar(elegido);
  };
  const comunes = [
    { texto: conLaAnterior ? 'Desde la anterior' : 'Desde el comienzo', ...deEntrada },
    { texto: 'Las últimas 2 semanas', desde: sumarDias(hoy, -13), hasta: hoy },
    { texto: 'Las últimas 4 semanas', desde: sumarDias(hoy, -27), hasta: hoy },
  ];
  return (
    <Ventana
      titulo="Qué días se revisan"
      bajada="Lo anterior se sigue viendo, para comparar."
      ancho="chica"
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={`${id}-formulario`} className="be-boton">
            Usar estos días
          </button>
        </>
      }
    >
      <form id={`${id}-formulario`} className="be-revisar-periodo" onSubmit={alMandar}>
        <div className="be-revisar-ajuste__dias">
          <CampoDeFecha id={`${id}-desde`} etiqueta="Desde" value={elegido.desde} hoy={hoy} max={hoy} onChange={(desde) => setElegido({ ...elegido, desde })} />
          <CampoDeFecha id={`${id}-hasta`} etiqueta="Hasta" value={elegido.hasta} hoy={hoy} max={hoy} onChange={(hasta) => setElegido({ ...elegido, hasta })} />
        </div>
        <p className={no ? 'be-campo__error' : 'be-nota'} role={no && tocado ? 'alert' : undefined}>
          {no ?? `Son ${cuantoTiempo(diasEntreFechas(elegido.desde, elegido.hasta) + 1)}.`}
        </p>
        <div className="be-revisar-periodo__comunes" role="group" aria-label="Los más comunes">
          {comunes.map(({ texto, desde, hasta }) => (
            <button key={texto} type="button" className="be-pastilla" aria-pressed={elegido.desde === desde && elegido.hasta === hasta} onClick={() => setElegido({ desde, hasta })}>
              {texto} <small>{delAl(desde, hasta, hoy)}</small>
            </button>
          ))}
        </div>
      </form>
    </Ventana>
  );
}
