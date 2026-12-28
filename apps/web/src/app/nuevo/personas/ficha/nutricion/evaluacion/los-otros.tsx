'use client';

/** Los datos que se suman a mano a una evaluación: qué es, cuánto y cómo se sabe. Igual en las dos áreas. */
import { Campo } from '../../../../piezas/campo';
import { Desplegable } from '../../../../piezas/desplegable';
import { siNoEspera } from '../../../../piezas/si-no-espera';
import { FUENTES, LUGAR_DE_LA_EVALUACION, unDatoVacio, type OtroDato } from './anotar';

export function LosOtros({ otros, quieto, queFalta, alCambiar }: { otros: readonly OtroDato[]; quieto: boolean; queFalta: (lugar: string) => string | null; alCambiar: (cambio: (otros: readonly OtroDato[]) => readonly OtroDato[]) => void }) {
  const otro = (clave: number, parte: Partial<OtroDato>) => alCambiar((x) => x.map((o) => (o.clave === clave ? { ...o, ...parte } : o)));
  return (
    <>
      {otros.length > 0 ? (
        <ul className="be-evaluar__otros" aria-label="Otros datos">
          {otros.map((o) => (
            <li key={o.clave}>
              <Campo id={LUGAR_DE_LA_EVALUACION.otro(o.clave, 'concepto')} etiqueta="Qué es" valor={o.concepto} maximo={120} deshabilitado={quieto} error={queFalta(LUGAR_DE_LA_EVALUACION.otro(o.clave, 'concepto'))} alCambiar={(concepto) => otro(o.clave, { concepto })} />
              <Campo id={LUGAR_DE_LA_EVALUACION.otro(o.clave, 'valor')} etiqueta="Valor" valor={o.valor} maximo={500} deshabilitado={quieto} error={queFalta(LUGAR_DE_LA_EVALUACION.otro(o.clave, 'valor'))} alCambiar={(valor) => otro(o.clave, { valor })} />
              <Campo etiqueta="Unidad" opcional valor={o.unidad} maximo={30} deshabilitado={quieto} alCambiar={(unidad) => otro(o.clave, { unidad })} />
              <div className="be-campo">
                <span aria-hidden="true">Cómo se sabe</span>
                <Desplegable etiqueta="Cómo se sabe" valor={o.fuente} opciones={FUENTES} deshabilitado={quieto} alElegir={(fuente) => otro(o.clave, { fuente })} />
              </div>
              {o.fuente === 'CALCULATED' ? <Campo id={LUGAR_DE_LA_EVALUACION.otro(o.clave, 'metodo')} etiqueta="Con qué método" valor={o.metodo} maximo={500} deshabilitado={quieto} error={queFalta(LUGAR_DE_LA_EVALUACION.otro(o.clave, 'metodo'))} alCambiar={(metodo) => otro(o.clave, { metodo })} /> : null}
              <button type="button" className="be-boton be-boton--secundario be-boton--compacto" {...siNoEspera(quieto, () => alCambiar((x) => x.filter((y) => y.clave !== o.clave)))}>
                Quitar<span className="visualmente-oculto"> {o.concepto || 'este dato'}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <button type="button" className="be-boton be-boton--secundario be-boton--compacto be-evaluar__sumar" {...siNoEspera(quieto, () => alCambiar((x) => [...x, unDatoVacio(x)]))}>
        Sumar otro dato
      </button>
    </>
  );
}
