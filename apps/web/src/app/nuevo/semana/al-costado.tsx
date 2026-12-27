'use client';

/**
 * Al costado de lo que te toca: lo que espera a otra persona (los formularios sin responder, los vínculos que pediste y las invitaciones
 * que mandaste, que se ven en su cajón) y lo que quedó a medio hacer (los planes en borrador y las tomas en preparación, para seguir). Una
 * parte sin nada no está.
 */
import { useState, type ReactNode } from 'react';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { Retrato } from '../../../components/retrato';
import { useAbrir } from '../marco/abrir';
import { AREA, queHacer } from '../personas/lectura';
import { IconoDelArea } from '../personas/pulso';
import { deMedioHacer, type LoQueEspera, type ParaHacer } from './lectura';

/** Cuántos renglones se ven en cada parte antes de «Ver los 9». */
const DE_ENTRADA = 4;

export function EsperanUnaRespuesta({ esperan }: { esperan: readonly LoQueEspera[] }) {
  const { abrir } = useAbrir();
  return (
    <Parte titulo="Esperan una respuesta">
      {esperan.map((e) => (
        <li key={e.clave}>
          {e.persona ? (
            <Retrato nombre={e.quien} identidad={e.persona.identityId} tamano="medio" />
          ) : (
            <span className="be-semana-sin-cara" aria-hidden="true">
              <Icono nombre={e.que === 'invitaciones' ? 'espera' : 'solicitar'} tamano={18} />
            </span>
          )}
          <p>
            <strong>{e.quien}</strong>
            <small>{e.como}</small>
          </p>
          {e.href !== null ? (
            <Boton href={e.href} texto="Ver" deQue={`${e.quien}, ${e.como}`} />
          ) : (
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => abrir({ que: 'esperan' })}>
              Ver
              <span className="visualmente-oculto">
                : {e.quien}, {e.como}
              </span>
            </button>
          )}
        </li>
      ))}
    </Parte>
  );
}

export function QuedoAMedioHacer({ cosas, hoy }: { cosas: readonly ParaHacer[]; hoy: string }) {
  return (
    <Parte titulo="Quedó a medio hacer">
      {cosas.map((c) => {
        const { texto, href } = queHacer(c.persona.identityId, c.cosa);
        return (
          <li key={c.clave}>
            <Retrato nombre={c.persona.nombre} identidad={c.persona.identityId} tamano="medio" />
            <p>
              <strong>{c.persona.nombre}</strong>
              <small>
                <IconoDelArea area={c.cosa.area} tamano={15} />
                <span className="visualmente-oculto">{AREA[c.cosa.area].nombre}, </span>
                {deMedioHacer(c, hoy)}
              </small>
            </p>
            <Boton href={href} texto={texto} deQue={`${c.persona.nombre}, ${AREA[c.cosa.area].nombre}`} />
          </li>
        );
      })}
    </Parte>
  );
}

function Parte({ titulo, children }: { titulo: string; children: readonly ReactNode[] }) {
  const [todos, setTodos] = useState(false);
  if (children.length === 0) return null;
  return (
    <section className="be-semana-costado">
      <h2>{titulo}</h2>
      <ul className="be-por-hacer">{todos ? children : children.slice(0, DE_ENTRADA)}</ul>
      {children.length > DE_ENTRADA ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-expanded={todos} onClick={() => setTodos((t) => !t)}>
          {todos ? 'Ver menos' : `Ver los ${children.length}`}
          <span className="visualmente-oculto">, {titulo}</span>
          <Icono nombre={todos ? 'arriba' : 'abajo'} tamano={18} />
        </button>
      ) : null}
    </section>
  );
}

function Boton({ href, texto, deQue }: { href: string; texto: string; deQue: string }) {
  return (
    <Enlace href={href} className="be-boton be-boton--secundario be-boton--compacto">
      {texto}
      <span className="visualmente-oculto">: {deQue}</span>
    </Enlace>
  );
}
