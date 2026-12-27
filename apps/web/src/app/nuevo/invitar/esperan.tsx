'use client';

/**
 * Lo que mandaste y espera una respuesta: las invitaciones y los pedidos de vínculo. Aparte, lo anterior: en qué terminó cada uno.
 * - **«Mandar otra»** hace una igual y anula esta: el enlace y el código no se pueden volver a ver.
 * - **Anular pregunta en el mismo renglón.** De una de varias áreas se puede sacar una sola; si era la última de Nutrición o
 *   Entrenamiento, se va entera, y se avisa antes.
 * - Un pedido de vínculo no se puede anular: lo contesta la persona.
 */
import { COPY_INVITACION, type Alcance, type InvitacionEnLaLista, type SolicitudDeVinculo } from '@be/domain';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icono } from '../../../components/icono';
import { Retrato } from '../../../components/retrato';
import { useNombres } from '../../../lib/nombres-ocultos';
import { anularLaAreaAnulaElGrupo, sePuedeAnularSoloEstaArea } from '../../pro/invitaciones-por-grupo';
import { useAnular } from '../datos/invitaciones';
import { useLoQueMandaste } from '../datos/semana';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { useAbrir } from '../marco/abrir';
import { AREA, AREAS } from '../personas/lectura';
import { IconoDelArea } from '../personas/pulso';
import { Falla } from '../piezas/falla';
import { Novedad } from '../piezas/novedad';
import { Segmento } from '../piezas/segmento';
import { Ventana } from '../piezas/ventana';
import { LoAnterior } from './anterior';
import { deQueEs, elDia, elDiaYLaHora, enFrase, lasQueEsperan, susPartes, type UnaInvitacion } from './lectura';
import './invitar.css';

/** Los dibujos de las áreas, en el lugar donde iría la cara: todavía no se sabe quién es. */
export function SusAreas({ areas }: { areas: readonly string[] }) {
  return (
    <span className="be-invitar-de" aria-hidden="true">
      {AREAS.filter((a) => areas.includes(AREA[a].alcance)).map((a) => (
        <IconoDelArea key={a} area={a} />
      ))}
    </span>
  );
}

export function CajonDeLosQueEsperan({ token, identidadId, sesionPerdida, enLoAnterior = false, alCerrar }: { token: string; identidadId: string; sesionPerdida: SesionPerdida; enLoAnterior?: boolean; alCerrar: () => void }) {
  const { abrir } = useAbrir();
  const { delAsesorado } = useNombres();
  const { lectura, releer } = useLoQueMandaste(token, identidadId, sesionPerdida);
  const { anulando, anular } = useAnular(token, identidadId, sesionPerdida);
  const [cuales, setCuales] = useState<'esperan' | 'anterior'>(enLoAnterior ? 'anterior' : 'esperan');
  const [novedad, setNovedad] = useState<string | null>(null);
  const [falla, setFalla] = useState<string | null>(null);
  const lista = useRef<HTMLDivElement>(null);

  const mandaste = lectura.tipo === 'lista' ? lectura.valor : null;
  const invitaciones = mandaste ? lasQueEsperan(mandaste.invitaciones) : [];
  const pedidos = mandaste ? mandaste.solicitudes.filter((s) => s.state === 'PENDIENTE') : [];
  const cuantas = invitaciones.length + pedidos.length;

  /** Si se anuló: el renglón que sigue estando, con un área menos, cierra su pregunta. */
  const anularla = async (i: UnaInvitacion, una: InvitacionEnLaLista | null): Promise<boolean> => {
    setFalla(null);
    setNovedad(null);
    const entera = una === null || anularLaAreaAnulaElGrupo(i.partes, una.invitationId);
    const r = await anular(i, una);
    if (!r) return false;
    if ('noSePudo' in r) setFalla(r.noSePudo);
    else setNovedad(entera ? COPY_INVITACION.anulada : COPY_INVITACION.areaAnulada(una.scope.label));
    // El renglón que se tocó puede no estar más.
    lista.current?.focus();
    return !('noSePudo' in r);
  };

  return (
    <Ventana
      titulo="Esperan una respuesta"
      bajada="Las invitaciones y los pedidos de vínculo que mandaste."
      ancho="cajon"
      enviando={anulando}
      alCerrar={alCerrar}
      pie={
        <>
          <button type="button" className="be-boton be-boton--secundario" disabled={anulando} onClick={() => abrir({ que: 'pedir' })}>
            Pedir un vínculo
          </button>
          <button type="button" className="be-boton" disabled={anulando} onClick={() => abrir({ que: 'invitar' })}>
            Invitar a alguien
          </button>
        </>
      }
    >
      <Segmento
        etiqueta="Cuáles se ven"
        valor={cuales}
        opciones={[
          { valor: 'esperan' as const, texto: 'Esperan', ...(mandaste ? { cuantas } : {}) },
          { valor: 'anterior' as const, texto: 'Lo anterior' },
        ]}
        alElegir={(c) => {
          setCuales(c);
          setNovedad(null);
          setFalla(null);
        }}
      />
      <div ref={lista} className="be-invitar-cajon" tabIndex={-1}>
        <Novedad dice={novedad} />
        {falla ? <Falla texto={falla} alCerrar={() => setFalla(null)} /> : null}
        {cuales === 'anterior' ? (
          <LoAnterior token={token} identidadId={identidadId} sesionPerdida={sesionPerdida} />
        ) : lectura.tipo === 'falla' ? (
          <Falla texto={textoDelPorQue(lectura.motivo, 'las invitaciones y los vínculos que pediste')} reintentar={releer} />
        ) : !mandaste ? (
          <span className="be-espera be-invitar-espera" aria-hidden="true" />
        ) : (
          <>
            {lectura.tipo === 'lista' && lectura.sinActualizar !== undefined ? <Falla texto="No se pudo actualizar: lo que se ve es de la última vez que se leyó." reintentar={() => releer(true)} /> : null}
            {!mandaste.completo ? <Falla texto="Hay más de lo que se ve: la lectura se cortó." reintentar={() => releer(true)} /> : null}
            {cuantas === 0 ? <p className="be-vacio">Nada espera una respuesta. En «Lo anterior» está en qué terminó cada una.</p> : null}
            {invitaciones.length > 0 ? (
              <Grupo titulo="Invitaciones">
                {invitaciones.map((i) => (
                  <UnaQueEspera key={i.clave} invitacion={i} anulando={anulando} alAnular={(una) => anularla(i, una)} alMandarOtra={() => abrir({ que: 'invitar', como: i })} />
                ))}
              </Grupo>
            ) : null}
            {pedidos.length > 0 ? (
              <Grupo titulo="Pedidos de vínculo" bajada="Los contesta la persona, desde la app.">
                {pedidos.map((s) => (
                  <UnPedido key={s.relationshipRequestId} pedido={s} nombre={delAsesorado(s.advisee)} />
                ))}
              </Grupo>
            ) : null}
          </>
        )}
      </div>
    </Ventana>
  );
}

export function Grupo({ titulo, bajada = null, children }: { titulo: string; bajada?: string | null; children: ReactNode }) {
  return (
    <section className="be-invitar-grupo">
      <h3>{titulo}</h3>
      {bajada ? <p className="be-nota">{bajada}</p> : null}
      <ul className="be-por-hacer">{children}</ul>
    </section>
  );
}

function UnPedido({ pedido: s, nombre }: { pedido: SolicitudDeVinculo; nombre: string }) {
  return (
    <li>
      <Retrato nombre={nombre} identidad={s.advisee.identityId} tamano="medio" />
      <p>
        <strong>{nombre}</strong>
        <small>
          {s.scope.label}, pedido el {elDia(s.createdAt)}
          {s.expiresAt ? `. Vence ${elDiaYLaHora(s.expiresAt)}` : ''}
        </small>
      </p>
    </li>
  );
}

/** Lo que se está por anular: `null`, entera. */
type PorAnular = { readonly una: InvitacionEnLaLista | null };

function UnaQueEspera({ invitacion: i, anulando, alAnular, alMandarOtra }: { invitacion: UnaInvitacion; anulando: boolean; alAnular: (una: InvitacionEnLaLista | null) => Promise<boolean>; alMandarOtra: () => void }) {
  const [porAnular, setPorAnular] = useState<PorAnular | null>(null);
  const noAnular = useRef<HTMLButtonElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  // Lo seguro queda a un Enter.
  useEffect(() => {
    if (porAnular) noAnular.current?.focus();
  }, [porAnular]);
  const anular = async (una: InvitacionEnLaLista | null) => {
    if (!anulando && (await alAnular(una))) setPorAnular(null);
  };
  const dejarla = () => {
    setPorAnular(null);
    requestAnimationFrame(() => boton.current?.focus());
  };
  const partes = susPartes(i);
  const de = deQueEs(i);
  const sueltas = partes.filter((p) => sePuedeAnularSoloEstaArea(i.partes, p.invitationId));
  const pregunta = (una: InvitacionEnLaLista | null): string => {
    if (una === null) return '¿Anularla? El enlace y el código dejan de servir.';
    if (anularLaAreaAnulaElGrupo(i.partes, una.invitationId)) return COPY_INVITACION.anularLaUltimaArea;
    return `¿Sacar ${una.scope.label}? El enlace y el código siguen sirviendo para ${enFrase(partes.filter((p) => p !== una).map((p) => p.scope.label))}.`;
  };
  return (
    <li className="be-invitar-renglon">
      <SusAreas areas={partes.map((p) => p.scope.code as Alcance)} />
      <p>
        <strong>{de}</strong>
        <small>Vence {elDiaYLaHora(i.vence)}</small>
      </p>
      {porAnular ? (
        <div
          className="be-invitar-pregunta"
          role="group"
          aria-label={`Anular la invitación de ${de}`}
          // Escape contesta la pregunta, no cierra el cajón.
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return;
            e.preventDefault();
            if (!anulando && !e.repeat) dejarla();
          }}
        >
          <p>{pregunta(porAnular.una)}</p>
          <button
            ref={noAnular}
            type="button"
            className="be-boton be-boton--secundario be-boton--compacto"
            disabled={anulando}
            onClick={dejarla}
          >
            {COPY_INVITACION.noAnular}
          </button>
          <button type="button" className="be-boton be-boton--quieto be-boton--compacto" aria-disabled={anulando} onClick={() => void anular(porAnular.una)}>
            {anulando ? 'Anulando…' : COPY_INVITACION.siAnular}
          </button>
        </div>
      ) : (
        <div className="be-invitar-acciones">
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={alMandarOtra}>
            Mandar otra
            <span className="visualmente-oculto">, en lugar de la de {de}</span>
          </button>
          <button ref={boton} type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => setPorAnular({ una: null })}>
            Anular
            <span className="visualmente-oculto"> la de {de}</span>
          </button>
          {sueltas.map((p) => (
            <button key={p.invitationId} type="button" className="be-boton be-boton--quieto be-boton--compacto" onClick={() => setPorAnular({ una: p })}>
              Sacar {p.scope.label}
              <Icono nombre="cerrar" tamano={15} />
            </button>
          ))}
        </div>
      )}
    </li>
  );
}
