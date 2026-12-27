'use client';

/**
 * «Para empezar»: lo que te toca, primero lo más atrasado, cada cosa con el botón que la resuelve.
 * - **Por pendiente o por persona.** Por persona, todo lo de cada una va junto. Se recuerda en este navegador.
 * - **Se ven los primeros** y el resto está a un toque. El orden no cambia.
 * - **Tocar a la persona la abre,** sin salir de acá.
 * - **De a una** (`de-a-una.tsx`) los pasa en ese mismo orden. Si se salió por la mitad, se sigue por donde se iba.
 */
import { useState } from 'react';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { Retrato } from '../../../components/retrato';
import { AREA, queHacer, type Persona } from '../personas/lectura';
import { IconoDelArea } from '../personas/pulso';
import { Segmento } from '../piezas/segmento';
import { comoSeDice, porPersona, type ParaHacer } from './lectura';

export type Modo = 'pendiente' | 'persona';
/** Cuántos renglones se ven de entrada. */
const DE_ENTRADA = 5;

export function ParaEmpezar({
  cosas,
  modo,
  alElegirElModo,
  hoy,
  alAbrir,
  alIrDeAUna,
  porLaMitad,
  siNoHay,
}: {
  cosas: readonly ParaHacer[];
  modo: Modo;
  alElegirElModo: (modo: Modo) => void;
  hoy: string;
  alAbrir: (personaId: string) => void;
  alIrDeAUna: () => void;
  /** Se habían empezado a pasar de a una. */
  porLaMitad: boolean;
  /** Lo que se dice sin nada para hacer: depende de si se terminó de leer. */
  siNoHay: string;
}) {
  const [todas, setTodas] = useState(false);
  const personas = porPersona(cosas);
  const cuantas = modo === 'persona' ? personas.length : cosas.length;
  const seVen = todas ? cuantas : DE_ENTRADA;
  return (
    <section className="be-semana-empezar" aria-labelledby="para-empezar">
      <div className="be-semana-empezar__cabeza">
        <h2 id="para-empezar" tabIndex={-1}>
          Para empezar
        </h2>
        {cosas.length > 0 ? (
          <Segmento
            etiqueta="Cómo ver lo que hay para hacer"
            valor={modo}
            opciones={[
              { valor: 'pendiente', texto: 'Por pendiente' },
              { valor: 'persona', texto: 'Por persona' },
            ]}
            alElegir={alElegirElModo}
          />
        ) : null}
        {cosas.length > 1 ? (
          <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={alIrDeAUna}>
            <Icono nombre="pendientes" tamano={18} />
            {porLaMitad ? 'Seguir de a una' : 'Ir de a una'}
          </button>
        ) : null}
      </div>
      {cosas.length === 0 ? (
        <p className="be-nota">{siNoHay}</p>
      ) : (
        <ul className="be-semana-hacer">
          {modo === 'persona'
            ? personas.slice(0, seVen).map(({ persona, cosas: suyas }) => (
                <li key={persona.identityId}>
                  <Quien persona={persona} debajo={suyas.length === 1 ? '1 cosa' : `${suyas.length} cosas`} alAbrir={alAbrir} />
                  <ul>
                    {suyas.map((c) => (
                      <li key={c.clave}>
                        <LoQueEs cosa={c} hoy={hoy} conElArea />
                      </li>
                    ))}
                  </ul>
                </li>
              ))
            : cosas.slice(0, seVen).map((c) => (
                <li key={c.clave}>
                  <Quien persona={c.persona} area={c} alAbrir={alAbrir} />
                  <LoQueEs cosa={c} hoy={hoy} />
                </li>
              ))}
        </ul>
      )}
      {cuantas > DE_ENTRADA ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-expanded={todas} onClick={() => setTodas((t) => !t)}>
          {todas ? 'Ver menos' : modo === 'persona' ? `Ver a las ${cuantas}` : `Ver los ${cuantas}`}
          <Icono nombre={todas ? 'arriba' : 'abajo'} tamano={18} />
        </button>
      ) : null}
    </section>
  );
}

/** De quién es: se toca y se abre. Debajo, el área o cuántas cosas tiene. */
function Quien({ persona: p, area = null, debajo = null, alAbrir }: { persona: Persona; area?: ParaHacer | null; debajo?: string | null; alAbrir: (personaId: string) => void }) {
  return (
    <button type="button" className="be-semana-quien" aria-haspopup="dialog" onClick={() => alAbrir(p.identityId)}>
      <Retrato nombre={p.nombre} identidad={p.identityId} tamano="medio" />
      <span>
        {p.nombre}
        {p.conReferencia ? <small> {p.referencia}</small> : null}
        <small className="be-semana-quien__debajo">
          {area ? (
            <>
              <IconoDelArea area={area.cosa.area} tamano={15} />
              {AREA[area.cosa.area].nombre}
            </>
          ) : (
            debajo
          )}
        </small>
      </span>
    </button>
  );
}

/** Qué es, de cuándo, y el botón que lo resuelve. */
function LoQueEs({ cosa: c, hoy, conElArea = false }: { cosa: ParaHacer; hoy: string; conElArea?: boolean }) {
  const { que, mas } = comoSeDice(c, hoy);
  const { texto, href } = queHacer(c.persona.identityId, c.cosa);
  return (
    <>
      <p className="be-semana-hacer__que">
        {conElArea ? <IconoDelArea area={c.cosa.area} /> : null}
        <strong>
          {conElArea ? <span className="visualmente-oculto">{AREA[c.cosa.area].nombre}. </span> : null}
          {que}
        </strong>
        {mas ? <small>{mas}</small> : null}
      </p>
      <Enlace href={href} className="be-boton be-boton--secundario be-boton--compacto">
        {texto}
        <span className="visualmente-oculto">
          : {c.persona.nombre}, {AREA[c.cosa.area].nombre}
        </span>
      </Enlace>
    </>
  );
}
