'use client';

/**
 * Lo que se le pidió: qué formulario, para qué y si ya lo respondió. Uno sin responder se puede cargar con ella en la charla o
 * recordárselo; de uno respondido se abre lo que contestó, con sus versiones. Que no lo haya respondido no se cuenta ni se califica: es
 * de ella.
 *
 * Si algo ya se cargó y espera que lo confirme, la lista no lo trae: se mira el detalle de los que esperan, los más nuevos.
 */
import type { SolicitudDeFormulario } from '@be/domain';
import { useState } from 'react';
import { Segmento } from '../../../piezas/segmento';
import { useSolicitudes, useUnaSolicitud } from '../../../datos/contexto';
import { AREA, AREAS, elDiaDe } from '../../lectura';
import { IconoDelArea } from '../../pulso';
import { useFicha } from '../usar-ficha';
import { MientrasLlega } from './piezas';
import { CUALES, losQueSeMiran, type Cuales } from './respuestas';

const TEXTO: Readonly<Record<Cuales, string>> = { todas: 'Todos', 'sin-responder': 'Sin responder', respondidas: 'Respondidos' };
const SIN: Readonly<Record<Cuales, string>> = { todas: 'Todavía no le pediste ningún formulario.', 'sin-responder': 'No hay ninguno esperando respuesta.', respondidas: 'Todavía no respondió ninguno.' };

/** De cuántos de los que esperan se mira si hay algo cargado. */
const SE_MIRAN = 4;

export function Pedidos() {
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
          const seMiran = new Set(
            losQueSeMiran(solicitudes, 'sin-responder')
              .slice(0, SE_MIRAN)
              .map((s) => s.formRequestId),
          );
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
                        {espera ? null : <small>Se lo pediste el {elDiaDe(s.createdAt, hoy, zona)}</small>}
                        {espera ? (
                          <SinResponder solicitud={s} mirar={seMiran.has(s.formRequestId)} />
                        ) : (
                          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => abrir({ que: 'cargar', solicitudId: s.formRequestId })}>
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

function SinResponder({ solicitud: s, mirar }: { solicitud: SolicitudDeFormulario; mirar: boolean }) {
  const ficha = useFicha();
  const { hoy, zona, abrir } = ficha;
  const { lectura } = useUnaSolicitud(ficha, mirar ? s.formRequestId : null, 'si-falta');
  const cargado = lectura.tipo === 'lista' ? lectura.valor.proposal : null;
  const noEra = lectura.tipo === 'lista' && lectura.valor.lastProposalOutcome?.outcome === 'REJECTED' ? lectura.valor.lastProposalOutcome : null;
  const dia = (iso: string) => elDiaDe(iso, hoy, zona);
  const deCual = <span className="visualmente-oculto">: {s.templateName}</span>;
  return (
    <>
      <small>{cargado ? `Lo cargaste el ${dia(cargado.loadedAt)}: falta que lo confirme` : noEra ? `El ${dia(noEra.resolvedAt)} dijo que lo que cargaste no era correcto` : `Se lo pediste el ${dia(s.createdAt)}`}</small>
      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => abrir({ que: 'whatsapp' })}>
        Recordárselo
        {deCual}
      </button>
      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => abrir({ que: 'cargar', solicitudId: s.formRequestId })}>
        {cargado ? 'Ver lo que cargaste' : 'Cargarlo juntos'}
        {deCual}
      </button>
    </>
  );
}
