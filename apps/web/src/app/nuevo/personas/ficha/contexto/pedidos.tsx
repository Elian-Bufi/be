'use client';

/**
 * Lo que se le pidió: qué formulario, para qué y si ya lo respondió. Uno sin responder se puede cargar con ella en la charla o
 * recordárselo; de uno respondido se va a lo que contestó. Que no lo haya respondido no se cuenta ni se califica: es de ella.
 */
import { useState } from 'react';
import { Segmento } from '../../../piezas/segmento';
import { useSolicitudes } from '../../../datos/contexto';
import { AREA, AREAS, elDiaDe } from '../../lectura';
import { IconoDelArea } from '../../pulso';
import { useFicha } from '../usar-ficha';
import { MientrasLlega } from './piezas';
import { CUALES, losQueSeMiran, type Cuales } from './respuestas';

const TEXTO: Readonly<Record<Cuales, string>> = { todas: 'Todos', 'sin-responder': 'Sin responder', respondidas: 'Respondidos' };
const SIN: Readonly<Record<Cuales, string>> = { todas: 'Todavía no le pediste ningún formulario.', 'sin-responder': 'No hay ninguno esperando respuesta.', respondidas: 'Todavía no respondió ninguno.' };

export function Pedidos({ verLaRespuesta }: { verLaRespuesta: () => void }) {
  const ficha = useFicha();
  const { hoy, zona, areas, abrir } = ficha;
  const { lectura, releer } = useSolicitudes(ficha);
  const [cuales, setCuales] = useState<Cuales>('todas');
  return (
    <section>
      <div className="be-contexto__arriba">
        <p className="be-nota">Los formularios que le pediste.</p>
        {areas.length > 0 ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => abrir({ que: 'pedir' })}>
            Pedir información
          </button>
        ) : null}
      </div>
      <MientrasLlega lectura={lectura} que="lo que le pediste" releer={releer}>
        {({ solicitudes, completas }) => {
          const filas = losQueSeMiran(solicitudes, cuales);
          return (
            <>
              {solicitudes.length > 0 ? <Segmento etiqueta="Cuáles ver" valor={cuales} opciones={CUALES.map((c) => ({ valor: c, texto: TEXTO[c], cuantas: losQueSeMiran(solicitudes, c).length, alMenos: !completas }))} alElegir={setCuales} /> : null}
              {filas.length === 0 ? <p className="be-vacio">{SIN[solicitudes.length === 0 ? 'todas' : cuales]}</p> : null}
              <ul className="be-contexto__lista">
                {filas.map((s) => {
                  const area = AREAS.find((a) => AREA[a].alcance === s.scope) ?? 'nutricion';
                  const espera = s.status === 'PENDING';
                  return (
                    <li key={s.formRequestId}>
                      <p className="be-contexto__que">
                        <IconoDelArea area={area} />
                        <strong>{s.templateName}</strong>
                        <small data-espera={espera ? '' : undefined}>{espera ? 'Sin responder' : 'Respondido'}</small>
                      </p>
                      <p>{s.purpose}</p>
                      <div>
                        <small>Se lo pediste el {elDiaDe(s.createdAt, hoy, zona)}</small>
                        {espera ? (
                          <>
                            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => abrir({ que: 'whatsapp' })}>
                              Recordárselo
                              <span className="visualmente-oculto">: {s.templateName}</span>
                            </button>
                            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => abrir({ que: 'cargar', solicitudId: s.formRequestId })}>
                              Cargarlo juntos
                              <span className="visualmente-oculto">: {s.templateName}</span>
                            </button>
                          </>
                        ) : (
                          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={verLaRespuesta}>
                            Ver lo que respondió
                            <span className="visualmente-oculto"> en {s.templateName}</span>
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              {completas ? null : <p className="be-nota">Se ven los más nuevos: hay más.</p>}
            </>
          );
        }}
      </MientrasLlega>
    </section>
  );
}
