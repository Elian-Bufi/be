'use client';

/** Las respuestas, para leerlas: antes de mandarlas, mientras esperan que las confirme y cuando ya son suyas, con todas sus versiones. */
import { camposEnOrden, COPY_CONTEXTO, COPY_FORMULARIOS_V2 as V, seCita, type DetalleDeSolicitudV2, type PropuestaDeRespuesta, type RespuestaDeCampoV2Entrada, type RespuestaDeFormularioV2, type SeccionDePlantillaV2 } from '@be/domain';
import type { ReactNode } from 'react';
import { useNombres } from '../../../../../lib/nombres-ocultos';
import { lineasDeValor, porSeccion } from '../../../../pro/advisees/forms/formulario-de-inicio';
import { loDeclaradoV2 } from '../../../../pro/advisees/forms/lo-declarado-v2';
import { elDiaDe } from '../../lectura';
import { Plegable, Renglon } from '../contexto/piezas';
import { useFicha } from '../usar-ficha';

const SIN_RESPONDER = 'Sin responder';

/** Por tema, en el orden del formulario. `notas`: lo que se aclara de una respuesta. `alLado`: lo que se puede hacer con un tema. */
export function LoDicho({ secciones, respuestas, tambien = [], notas, alLado }: { secciones: readonly SeccionDePlantillaV2[]; respuestas: readonly RespuestaDeCampoV2Entrada[]; /** Sin responder, pero se dicen. */ tambien?: readonly string[]; notas?: (pregunta: string) => readonly (string | null)[]; alLado?: (tema: string) => ReactNode }) {
  const campos = new Map(camposEnOrden(secciones).map((c) => [c.fieldCode, c] as const));
  const dichas = new Map(respuestas.map((r) => [r.fieldCode, r.answer] as const));
  return (
    <div className="be-charla__dicho">
      {porSeccion(secciones, [...new Set([...dichas.keys(), ...tambien])]).map((g) => (
        <section key={g.clave}>
          <header>
            {/* Con un solo tema no viene su título. */}
            <h3>{g.titulo ?? secciones.find((s) => s.sectionCode === g.clave)?.title ?? 'Otras respuestas'}</h3>
            {alLado?.(g.clave)}
          </header>
          <dl className="be-contexto__datos">
            {g.codigos.map((c) => {
              const campo = campos.get(c);
              const valor = dichas.get(c);
              const sensible = !seCita(c) && valor !== undefined;
              return <Renglon key={c} pregunta={sensible ? COPY_CONTEXTO.conductaAlimentaria : (campo?.label ?? 'Una pregunta de otra versión')} respuesta={valor ? lineasDeValor(campo, valor).join('\n') : SIN_RESPONDER} notas={notas?.(c) ?? []} sensible={sensible} falta={!valor} />;
            })}
          </dl>
        </section>
      ))}
    </div>
  );
}

/** Lo cargado, hasta que lo confirme. */
export function LoCargado({ cargado, secciones, quien }: { cargado: PropuestaDeRespuesta; secciones: readonly SeccionDePlantillaV2[]; quien: string }) {
  const { hoy, zona } = useFicha();
  return (
    <>
      <ol className="be-charla__pasos">
        <li data-lista="">
          Lo cargaste
          <small>{elDiaDe(cargado.loadedAt, hoy, zona)}</small>
        </li>
        <li aria-current="step">
          {quien} lo confirma
          <small>Lo tiene en su app</small>
        </li>
        <li>
          Queda en su perfil
          <small>Hasta entonces lo ven solo ustedes dos</small>
        </li>
      </ol>
      <LoDicho secciones={secciones} respuestas={cargado.answers} />
    </>
  );
}

/** Lo que respondió, con lo que corrigió después y cómo estaba antes: ninguna versión se pierde. */
export function LoQueRespondio({ solicitud, respuesta, secciones }: { solicitud: DetalleDeSolicitudV2['request']; respuesta: RespuestaDeFormularioV2; secciones: readonly SeccionDePlantillaV2[] }) {
  const { hoy, zona } = useFicha();
  const { delProfesional } = useNombres();
  const dia = (iso: string) => elDiaDe(iso, hoy, zona);
  const lo = loDeclaradoV2(solicitud, respuesta, { sections: secciones });
  const filas = new Map(lo.filas.map((f) => [f.codigo, f] as const));
  const notas = (c: string) => {
    const f = filas.get(c);
    return [lo.corregidasAntesDeConfirmar.has(c) ? 'Lo cambió antes de confirmar' : null, f?.corregida && f.antes ? `Antes: ${f.antes.tipo === 'VALOR' && seCita(c) ? f.antes.texto : f.antes.tipo === 'VALOR' ? 'otra respuesta' : 'sin responder'}` : null];
  };
  return (
    <>
      {lo.transcripcion ? (
        <p className="be-nota be-charla__aviso">
          {V.web.transcripcion(delProfesional(lo.transcripcion.professional), dia(lo.transcripcion.loadedAt), dia(lo.transcripcion.confirmedAt))}. {V.web.corregidas(lo.transcripcion.correctedFieldCodes.length)}
        </p>
      ) : null}
      {lo.queRige ? <LoDicho secciones={secciones} respuestas={lo.queRige} tambien={lo.filas.filter((f) => f.valor === null).map((f) => f.codigo)} notas={notas} /> : <p className="be-vacio">Hay más de una corrección y no se puede decir cuál vale. Están todas acá abajo.</p>}
      {lo.historia.length > 1 || !lo.queRige ? (
        <section className="be-charla__versiones">
          <h3>Sus versiones</h3>
          {lo.historia.map((v) => (
            <Plegable key={v.id} titulo={v.tipo === 'CORRECCION' ? 'Una corrección' : 'La primera respuesta'} nota={[dia(v.cuando), v.rige ? 'la que vale hoy' : null, `${v.respondidas} de ${lo.pedidas}`].filter(Boolean).join(' · ')}>
              {v.motivo ? <p className="be-nota">Por qué la corrigió: «{v.motivo}»</p> : null}
              <dl className="be-contexto__datos">
                {v.respuestas.map((r) => (
                  <Renglon key={r.codigo} pregunta={seCita(r.codigo) ? (r.pregunta ?? 'Una pregunta de otra versión') : COPY_CONTEXTO.conductaAlimentaria} respuesta={r.valor} sensible={!seCita(r.codigo)} />
                ))}
              </dl>
            </Plegable>
          ))}
        </section>
      ) : null}
    </>
  );
}
