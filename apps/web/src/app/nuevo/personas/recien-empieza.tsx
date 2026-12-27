'use client';

/**
 * Para quien todavía no acompaña a nadie, en Tu semana y en Personas: qué hay que hacer primero, qué pasa después y, abajo, cómo se va a
 * ver esa pantalla (DL-211). Si ya mandó una invitación, lo primero es eso: falta que la acepten.
 * - El ejemplo no se toca y dice que lo es: lo dibujan las mismas piezas de la pantalla (`children`), con las personas de `de-ejemplo.ts`.
 */
import { CUANDO_DEL_EJEMPLO } from '@be/domain';
import { useMemo, type ReactNode } from 'react';
import { VistaDeEjemplo } from '../../../components/ejemplo';
import { useNombres } from '../../../lib/nombres-ocultos';
import { useLoQueMandaste } from '../datos/semana';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { useAbrir } from '../marco/abrir';
import { InvitarAAlguien, PedirUnVinculo } from '../marco/invitar';
import { Falla } from '../piezas/falla';
import { loQueEspera } from '../semana/lectura';
import { personasDeEjemplo } from './de-ejemplo';
import type { Persona } from './lectura';
import './recien-empieza.css';

const PASOS = [
  { que: 'La invitás', como: 'Le mandás un enlace, un QR o un código, con las áreas en las que la vas a acompañar.' },
  { que: 'Acepta y da su permiso', como: 'Entra a la app de BE con esa invitación. Hasta que acepte, no ves nada suyo.' },
  { que: 'Empiezan', como: 'Aparece acá: le pedís un formulario o le armás el plan, y ves lo que va registrando.' },
] as const;

export function RecienEmpieza({
  token,
  identidadId,
  sesionPerdida,
  hoy,
  zona,
  resumen,
  avisaLaPagina = false,
  children,
}: {
  token: string;
  identidadId: string;
  sesionPerdida: SesionPerdida;
  hoy: string;
  zona: string;
  /** Lo que muestra el ejemplo, en palabras: el lector de pantalla no lo recorre. */
  resumen: string;
  /** La página ya dice si no se pudo leer lo que se mandó. */
  avisaLaPagina?: boolean;
  children: (personas: readonly Persona[]) => ReactNode;
}) {
  const { abrir } = useAbrir();
  const { delAsesorado } = useNombres();
  const { lectura, releer } = useLoQueMandaste(token, identidadId, sesionPerdida);
  const mandaste = lectura.tipo === 'lista' ? lectura.valor : null;
  const esperan = useMemo(() => loQueEspera([], mandaste, null, { hoy, zona }, delAsesorado), [mandaste, hoy, zona, delAsesorado]);
  const personas = useMemo(() => personasDeEjemplo(hoy, zona), [hoy, zona]);
  const yaMando = esperan.length > 0;
  return (
    <>
      <section className="be-recien" aria-labelledby="recien-empieza">
        <h2 id="recien-empieza">{yaMando ? 'Falta que te respondan' : 'Todavía no acompañás a nadie'}</h2>
        {avisaLaPagina ? null : lectura.tipo === 'falla' ? (
          <Falla texto={textoDelPorQue(lectura.motivo, 'las invitaciones y los vínculos que pediste')} reintentar={releer} />
        ) : lectura.tipo === 'lista' && (lectura.sinActualizar !== undefined || !lectura.valor.completo) ? (
          <Falla texto="Puede que hayas mandado algo más: no se pudo leer todo." reintentar={() => releer(true)} />
        ) : null}
        {yaMando ? (
          <ul>
            {esperan.map((e) => (
              <li key={e.clave}>
                <strong>{e.quien}</strong>
                <span>{e.como}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <ol>
          {PASOS.map(({ que, como }, i) => (
            <li key={que} data-aca={i === (yaMando ? 1 : 0) ? '' : undefined}>
              <strong>{que}</strong>
              <span>{como}</span>
            </li>
          ))}
        </ol>
        <div className="be-recien__acciones">
          {yaMando ? (
            <button type="button" className="be-boton" aria-haspopup="dialog" onClick={() => abrir({ que: 'esperan' })}>
              Ver lo que mandaste
            </button>
          ) : (
            <InvitarAAlguien />
          )}
          {yaMando ? null : <PedirUnVinculo />}
        </div>
      </section>
      <VistaDeEjemplo cuando={CUANDO_DEL_EJEMPLO.personas} resumen={resumen} clase="be-recien-ejemplo" claseDelBoton="be-boton be-boton--secundario be-boton--compacto">
        {children(personas)}
      </VistaDeEjemplo>
    </>
  );
}
