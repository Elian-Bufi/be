'use client';

/**
 * Con qué ecuaciones se mira a una persona: la misma toma según cada una, en una sola escala, para elegir viendo cuánto cambia el
 * número. Lo elegido va a la dirección y vale para todas las tomas a la vez: comparar una ecuación con otra no dice nada de la persona.
 * - Van en el orden del catálogo, y ninguna viene recomendada. La que no da con esta toma se puede elegir igual, si da con otras.
 * - **Cómo se calcula** está abajo, de la que está elegida: la fórmula, la cuenta con los números de la toma y de dónde sale.
 */
import { cuentaDeEjemplo, textoDelPasoDeLaCadena, type PasoDeLaCadena } from '@be/domain';
import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { Parte } from '../../../piezas/parte';
import { Segmento } from '../../../piezas/segmento';
import { conVariables } from '../../../piezas/variables';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { elDiaCivil } from '../../lectura';
import { useFicha } from '../usar-ficha';
import { ejeDeLaGrasa, enumerar, enUnRenglon, kilos, MUSCULOS, nombreCorto, NOMBRE_DE_LA_CONVERSION, NOMBRE_DEL_MUSCULO, pasoDeLaGrasa, pasoDelMusculo, segunCadaUna, type Ecuaciones, type PorQueNoSale, type TomaMedida } from './cuentas';

/** «falta el pliegue pectoral», «Faulkner no tiene ecuación para mujeres». */
export const porQueNoSale = (p: PorQueNoSale): string => (p.faltan.length > 0 ? `${p.faltan.length === 1 ? 'Falta' : 'Faltan'} ${enumerar(p.faltan)}.` : (p.motivo ?? 'No da con esta toma.').replace(/ \(D-\d+.*?\)/, ''));

export function ElegirEcuaciones({ tomas, toma, ecuaciones, sexoElegido, alUsar, alCerrar }: { tomas: readonly TomaMedida[]; /** La que se mira: con sus números se elige. */ toma: TomaMedida; ecuaciones: Ecuaciones; sexoElegido: boolean; alUsar: (e: Ecuaciones, eligioElSexo: boolean) => void; alCerrar: () => void }) {
  const { hoy } = useFicha();
  const id = useId();
  const [elegidas, setElegidas] = useState(ecuaciones);
  const [eligioElSexo, setEligioElSexo] = useState(false);
  const { grasa, musculo, conversion, sexo } = elegidas;
  const { dan, noDan } = segunCadaUna(tomas, elegidas);
  const conValor = dan.map((d) => ({ ...d, paso: pasoDeLaGrasa(toma, d.clave, elegidas) }));
  const eje = ejeDeLaGrasa(conValor.flatMap((d) => (d.paso?.valor == null ? [] : [d.paso.valor])));
  const enElEje = (v: number): string => `${((v - eje.abajo) / (eje.arriba - eje.abajo)) * 100}%`;
  const usar = (e: FormEvent) => {
    e.preventDefault();
    alUsar(elegidas, eligioElSexo);
  };
  return (
    <Ventana
      titulo="Elegir las ecuaciones"
      bajada="La misma toma, según cada una. Para comparar en el tiempo, siempre la misma."
      ancho="cajon"
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton">
            Usar estas
          </button>
        </>
      }
    >
      <form id={id} className="be-calculos-elegir" onSubmit={usar}>
        <Parte titulo="Porcentaje de grasa" bajada={`Sobre los ${kilos(toma.valores.peso ?? 0)} de la toma del ${elDiaCivil(toma.dia, hoy)}.`}>
          <fieldset className="be-calculos-elegir__opciones">
            <legend className="visualmente-oculto">Con qué ecuación se calcula la grasa</legend>
            {conValor.map((d) => (
              <label key={d.clave}>
                <input type="radio" name={`${id}-grasa`} checked={d.clave === grasa} onChange={() => setElegidas((x) => ({ ...x, grasa: d.clave }))} />
                <i aria-hidden="true" />
                <span>
                  {d.nombre} <small>{d.detalle}</small>
                </span>
                {d.paso?.valor == null ? (
                  <small className="be-calculos-elegir__falta">{porQueNoSale({ faltan: d.paso?.faltan ?? [], motivo: d.paso?.motivo ?? null })}</small>
                ) : (
                  <>
                    <span className="be-calculos-elegir__eje" aria-hidden="true">
                      <i style={conVariables({ '--en': enElEje(d.paso.valor) })} />
                    </span>
                    <strong>{textoDelPasoDeLaCadena({ ...d.paso, base: null })}</strong>
                  </>
                )}
              </label>
            ))}
            <div className="be-calculos-elegir__marcas" aria-hidden="true">
              {eje.marcas.map((m) => (
                <span key={m} style={conVariables({ '--en': enElEje(m) })}>
                  {m}
                </span>
              ))}
            </div>
          </fieldset>
          {noDan.length > 0 ? (
            <ul className="be-calculos-elegir__no-dan">
              {noDan.map((n) => (
                <li key={n.clave} className="be-nota">
                  <strong>{enUnRenglon(n)}.</strong> {porQueNoSale(n.porQue)}
                </li>
              ))}
            </ul>
          ) : null}
        </Parte>
        <div className="be-calculos-elegir__dos">
          <div>
            <span>
              De densidad a grasa <small>Solo cambia a las que pasan por la densidad.</small>
            </span>
            <Segmento etiqueta="De densidad a grasa" valor={conversion} opciones={(['SIRI', 'BROZEK'] as const).map((valor) => ({ valor, texto: NOMBRE_DE_LA_CONVERSION[valor] }))} alElegir={(v) => setElegidas((x) => ({ ...x, conversion: v }))} />
          </div>
          <div>
            <span>
              Ecuaciones para {sexoElegido || eligioElSexo ? null : <small>Todavía no se eligió: se leen estas.</small>}
            </span>
            <Segmento
              etiqueta="Ecuaciones para"
              valor={sexo}
              opciones={[
                { valor: 'MUJER', texto: 'Mujeres' },
                { valor: 'HOMBRE', texto: 'Hombres' },
              ]}
              alElegir={(v) => {
                setElegidas((x) => ({ ...x, sexo: v }));
                setEligioElSexo(true);
              }}
            />
          </div>
        </div>
        <Parte titulo="Músculo">
          <fieldset className="be-calculos-elegir__opciones">
            <legend className="visualmente-oculto">Con qué ecuación se calcula el músculo</legend>
            {MUSCULOS.map((m) => {
              const paso = pasoDelMusculo(toma, { ...elegidas, musculo: m });
              return (
                <label key={m}>
                  <input type="radio" name={`${id}-musculo`} checked={m === musculo} onChange={() => setElegidas((x) => ({ ...x, musculo: m }))} />
                  <i aria-hidden="true" />
                  <span>
                    {NOMBRE_DEL_MUSCULO[m].nombre} <small>{NOMBRE_DEL_MUSCULO[m].detalle}</small>
                  </span>
                  {paso?.valor == null ? <small className="be-calculos-elegir__falta">{paso ? porQueNoSale(paso) : `${nombreCorto(grasa).nombre} no reparte el peso en cuatro.`}</small> : <strong>{kilos(paso.valor)}</strong>}
                </label>
              );
            })}
          </fieldset>
        </Parte>
        <Parte titulo="Cómo se calcula">
          <ComoSeCalcula paso={pasoDeLaGrasa(toma, grasa, elegidas)} programa={grasa} ecuaciones={elegidas} titulo={`La grasa: ${enUnRenglon(nombreCorto(grasa))}`} />
          <ComoSeCalcula paso={pasoDelMusculo(toma, elegidas)} programa={musculo === 'cuatro-componentes' ? grasa : musculo} ecuaciones={elegidas} titulo={`El músculo: ${NOMBRE_DEL_MUSCULO[musculo].nombre}, ${NOMBRE_DEL_MUSCULO[musculo].detalle}`} />
        </Parte>
      </form>
    </Ventana>
  );
}

/** La fórmula, la cuenta con los números de la toma —o una de ejemplo, si no se pudo hacer— y de dónde sale. */
export function ComoSeCalcula({ paso, programa, ecuaciones, titulo = null }: { paso: PasoDeLaCadena | null; programa: string; ecuaciones: Pick<Ecuaciones, 'sexo' | 'conversion'>; titulo?: ReactNode }) {
  if (!paso) return null;
  const cuenta = paso.cuenta ?? cuentaDeEjemplo(programa, ecuaciones.sexo, paso.clave, ecuaciones.conversion);
  return (
    <div className="be-calculos-como">
      {titulo ? <h4>{titulo}</h4> : null}
      <p>{paso.formula.replace(/ de el /g, ' del ')}</p>
      {cuenta ? (
        <p className="be-calculos-como__cuenta">
          <small>{paso.cuenta ? 'Con esta toma' : 'Un ejemplo'}</small>
          {cuenta}
        </p>
      ) : null}
      <p className="be-nota">{paso.fuente}</p>
    </div>
  );
}
