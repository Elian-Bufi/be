'use client';

/**
 * En qué terminó cada cosa que mandaste: las invitaciones usadas, vencidas o anuladas, y los pedidos que ya se contestaron. Los pedidos
 * se filtran por cómo terminaron y por persona; las invitaciones llegan de a treinta.
 */
import { useState } from 'react';
import { Enlace } from '../../../components/enlace';
import { Retrato } from '../../../components/retrato';
import { useNombres } from '../../../lib/nombres-ocultos';
import { chipsDeEstado, cuantasSeVen, filtrarSolicitudes, filtroVigente, personasDeLasSolicitudes, SIN_FILTRO } from '../../pro/filtro-de-solicitudes';
import { estadoDeLaSolicitud } from '../../pro/vinculo-en-palabras';
import { useLoAnterior } from '../datos/invitaciones';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { useAbrir } from '../marco/abrir';
import { hrefDePersonas, SIN_FILTROS } from '../personas/lectura';
import { Desplegable } from '../piezas/desplegable';
import { Falla } from '../piezas/falla';
import { Pastillas } from '../piezas/pastillas';
import { Grupo, SusAreas } from './esperan';
import { deQueEs, elDia, enQueTermino, lasQueYaPasaron, loQueNoEntro } from './lectura';

const TODAS = 'todas';

export function LoAnterior({ token, identidadId, sesionPerdida }: { token: string; identidadId: string; sesionPerdida: SesionPerdida }) {
  const { abrir, cerrarTodas } = useAbrir();
  const { delAsesorado } = useNombres();
  const { lectura, releer, verMas } = useLoAnterior(token, identidadId, sesionPerdida);
  const [elegido, setElegido] = useState(SIN_FILTRO);
  if (lectura.tipo === 'falla') return <Falla texto={textoDelPorQue(lectura.motivo, 'lo que mandaste')} reintentar={releer} />;
  if (lectura.tipo === 'cargando') return <span className="be-espera be-invitar-espera" aria-hidden="true" />;

  const { valor } = lectura;
  const invitaciones = lasQueYaPasaron(valor.invitaciones);
  const contestados = valor.solicitudes.filter((s) => s.state !== 'PENDIENTE');
  const filtro = filtroVigente(contestados, elegido);
  const seVen = filtrarSolicitudes(contestados, filtro);
  const estados = chipsDeEstado(contestados, filtro);
  const personas = personasDeLasSolicitudes(contestados, (s) => delAsesorado(s.advisee));
  const hayMas = valor.siguiente !== null;
  return (
    <>
      {!valor.completas ? <Falla texto="Hay más pedidos de los que se ven: la lectura se cortó." reintentar={releer} /> : null}
      {invitaciones.length + contestados.length === 0 && !hayMas ? <p className="be-vacio">Todavía no hay nada acá.</p> : null}
      {contestados.length > 0 ? (
        <>
          {estados.length > 2 || personas.length > 1 ? (
            <div className="be-invitar-filtros">
              {estados.length > 2 ? <Pastillas etiqueta="Cómo terminaron" opciones={estados.map((e) => ({ valor: e.estado, texto: `${e.rotulo} (${e.cuantas})` }))} elegidas={[filtro.estado]} alTocar={(estado) => setElegido({ ...filtro, estado })} /> : null}
              {personas.length > 1 ? (
                <Desplegable
                  etiqueta="De quién"
                  valor={filtro.persona ?? TODAS}
                  opciones={[{ valor: TODAS, texto: 'De todas las personas' }, ...personas.map((p) => ({ valor: p.id, texto: p.nombre }))]}
                  alElegir={(p) => setElegido({ ...filtro, persona: p === TODAS ? null : p })}
                />
              ) : null}
              <p className="be-nota" role="status">
                {cuantasSeVen(seVen.length, contestados.length, filtro)}
              </p>
            </div>
          ) : null}
          <Grupo titulo="Pedidos de vínculo">
            {seVen.map((s) => {
              const nombre = delAsesorado(s.advisee);
              return (
                <li key={s.relationshipRequestId}>
                  <Retrato nombre={nombre} identidad={s.advisee.identityId} tamano="medio" />
                  <p>
                    <strong>{nombre}</strong>
                    <small>
                      {s.scope.label}, pedido el {elDia(s.createdAt)}
                    </small>
                    <small>{estadoDeLaSolicitud(s.state, null)}</small>
                  </p>
                  {s.state === 'ACEPTADA' ? (
                    <Enlace href={hrefDePersonas(SIN_FILTROS, s.advisee.identityId)} className="be-boton be-boton--secundario be-boton--compacto" onClick={() => window.setTimeout(cerrarTodas)}>
                      Ver
                      <span className="visualmente-oculto"> a {nombre}</span>
                    </Enlace>
                  ) : null}
                </li>
              );
            })}
          </Grupo>
        </>
      ) : null}
      {invitaciones.length > 0 ? (
        <Grupo titulo="Invitaciones">
          {invitaciones.map((i) => (
            <li key={i.clave}>
              <SusAreas areas={i.partes.map((p) => p.scope.code)} />
              <p>
                <strong>{deQueEs(i)}</strong>
                <small>{enQueTermino(i, valor.solicitudes, delAsesorado)}</small>
                {loQueNoEntro(i).map((texto) => (
                  <small key={texto}>{texto}</small>
                ))}
              </p>
              {i.estado === 'EXPIRED' ? (
                <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => abrir({ que: 'invitar', como: i })}>
                  Crear otra
                  <span className="visualmente-oculto"> de {deQueEs(i)}</span>
                </button>
              ) : null}
            </li>
          ))}
        </Grupo>
      ) : null}
      {valor.mas === 'falla' ? <Falla texto="No se pudieron leer más." reintentar={verMas} /> : null}
      {hayMas && valor.mas !== 'falla' ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto be-invitar-otro" aria-disabled={valor.mas === 'leyendo'} onClick={verMas}>
          {valor.mas === 'leyendo' ? 'Leyendo…' : 'Ver más invitaciones'}
        </button>
      ) : null}
    </>
  );
}
