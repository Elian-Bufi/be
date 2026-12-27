'use client';

/** Lo que la persona contó, al lado de la evaluación que se registra: lo que respondió, lo que falta y qué se cita. Igual en las dos áreas. */
import { COPY_CONTEXTO, COPY_EVALUACION_INICIAL as EI, correccionesDeLaPersona, MAXIMO_DE_CITAS_POR_EVALUACION, seCita } from '@be/domain';
import { useState } from 'react';
import { correccionEnPalabras, renglonesDelRespondido, renglonesDeRespuestas, resumenDelFormulario, type RenglonEnPalabras } from '../../../../../pro/advisees/evaluacion/datos-de-la-evaluacion';
import { diaCorto, type LoQueSabeDeLaPersona } from '../../../../../pro/advisees/evaluacion/evaluacion-inicial';
import { Renglon } from '../../contexto/piezas';
import type { FichaAbierta } from '../../usar-ficha';
import { estaCitada, type Citada } from './anotar';

/** Cuántas respuestas se ven sin pedir el resto. */
const DE_ENTRADA = 8;

export function LoQueConto({ area = 'nutricion', conto, esDeDespues, nombre, citadas, quieto, alCitar, abrir, releer }: { area?: 'nutricion' | 'entrenamiento'; conto: LoQueSabeDeLaPersona; esDeDespues: (instante: string) => boolean; nombre: string; citadas: readonly Citada[]; quieto: boolean; alCitar: (c: Citada) => void; abrir: FichaAbierta['abrir'] | undefined; releer: () => void }) {
  /** Se fue a cargar o a pedir algo: al volver puede haber más que leer. */
  const [fue, setFue] = useState(false);
  const ir = (que: Parameters<FichaAbierta['abrir']>[0]) => {
    setFue(true);
    abrir?.(que);
  };
  const { respondidos, pendientes, compartidos } = conto;
  const nada = respondidos.length === 0 && pendientes.length === 0 && !compartidos;
  return (
    <>
      {nada ? <p className="be-nota">{EI.sinFormularios(nombre)}</p> : null}
      {respondidos.some((r) => !esDeDespues(r.form.answeredAt)) ? <p className="be-nota">Quedan vinculados a esta evaluación. Si una respuesta pesa en lo que decidís, citala.</p> : null}
      {respondidos.map((r) => (
        <article key={r.form.formResponseId} className="be-evaluar__formulario">
          <h4>{r.form.templateName}</h4>
          <p className="be-nota">{r.form.transcribedConfirmedAt ? EI.confirmadoEl(nombre, diaCorto(r.form.transcribedConfirmedAt)) : EI.respondido(diaCorto(r.form.answeredAt))}</p>
          {esDeDespues(r.form.answeredAt) ? <p className="be-nota">Es de después de esta evaluación: no la completa, no queda vinculado ni se cita.</p> : null}
          {correccionesDeLaPersona({ corregidos: r.corregidos, respuestas: renglonesDelRespondido(r.form) }).map((c) => (
            <p key={c.fieldCode} className="be-evaluar__corrigio">
              {correccionEnPalabras(seCita(c.fieldCode) ? c : { ...c, pregunta: null, antes: null, ahora: null }, nombre)}
            </p>
          ))}
          <Respuestas
            clave={r.form.templateKey}
            todas={renglonesDelRespondido(r.form)}
            citar={esDeDespues(r.form.answeredAt) ? undefined : (x) => {
              const c = { formResponseId: r.form.formResponseId, fieldCode: x.fieldCode, expectedVersion: r.form.version };
              const ya = estaCitada(citadas, c);
              return { ya, no: quieto || (!ya && citadas.length >= MAXIMO_DE_CITAS_POR_EVALUACION), alTocar: () => alCitar(c) };
            }}
          />
        </article>
      ))}
      {pendientes.map((p) => (
        <article key={p.solicitud.formRequestId} className="be-evaluar__formulario">
          <h4>{p.solicitud.templateName}</h4>
          <p className="be-nota">{p.propuesta ? EI.cargadoSinConfirmar(diaCorto(p.propuesta.loadedAt), nombre) : EI.seLoPediste(diaCorto(p.solicitud.createdAt))}</p>
          {p.propuesta && p.version ? <Respuestas clave={p.version.key} todas={renglonesDeRespuestas(p.version.sections, p.propuesta.answers)} /> : null}
          {abrir ? (
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => ir({ que: 'cargar', solicitudId: p.solicitud.formRequestId })}>
              {p.propuesta ? EI.seguirCargando : EI.completarAhora(nombre)}
            </button>
          ) : null}
        </article>
      ))}
      <div className="be-evaluar__pie">
        {abrir ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => ir({ que: 'pedir', area })}>
            Pedir información
          </button>
        ) : null}
        {fue ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={releer}>
            {EI.volverALeer}
          </button>
        ) : null}
      </div>
    </>
  );
}

/** Primero lo que condiciona el plan; el resto, al pedirlo. */
function Respuestas({ clave, todas, citar }: { clave: string; todas: readonly RenglonEnPalabras[]; citar?: ((x: RenglonEnPalabras) => { readonly ya: boolean; readonly no: boolean; readonly alTocar: () => void }) | undefined }) {
  const [enteras, setEnteras] = useState(false);
  const van = enteras ? todas : resumenDelFormulario(clave, todas, DE_ENTRADA);
  return (
    <>
      <dl className="be-evaluar__respuestas">
        {van.map((x) => {
          if (!seCita(x.fieldCode)) return <Renglon key={x.fieldCode} pregunta={COPY_CONTEXTO.conductaAlimentaria} respuesta={x.text} sensible />;
          const c = citar?.(x);
          return (
            <div key={x.fieldCode}>
              <dt>{x.label}</dt>
              <dd>{x.text}</dd>
              {c ? (
                <dd className="be-evaluar__citar">
                  <button type="button" className="be-pastilla" aria-pressed={c.ya} disabled={c.no} onClick={c.alTocar}>
                    {c.ya ? 'Citada' : 'Citar'}
                    <span className="visualmente-oculto">: {x.label}</span>
                  </button>
                </dd>
              ) : null}
            </div>
          );
        })}
      </dl>
      {todas.length > van.length || enteras ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-expanded={enteras} onClick={() => setEnteras(!enteras)}>
          {enteras ? 'Ver menos' : `Ver las ${todas.length} respuestas`}
        </button>
      ) : null}
    </>
  );
}
