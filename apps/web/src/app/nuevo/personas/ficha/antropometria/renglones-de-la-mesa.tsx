'use client';

/**
 * Las medidas de una toma nueva, de a un grupo: el nombre con lo que dio la vez pasada, uno a tres lugares para escribir y cuánto cambió.
 * - **Lo que no se entiende se dice al soltar el campo,** y lo que se aleja mucho se pregunta, con su botón para decir que está bien.
 * - **Con más de una vez se lee cuál se guarda:** el promedio de dos o, con tres, el del medio.
 */
import { numero } from '@be/domain';
import type { KeyboardEvent } from 'react';
import { Icono } from '../../../../../components/icono';
import { conVariables } from '../../../piezas/variables';
import { CampoDeMedida } from './campo-de-medida';
import { loPregunta } from './controles';
import { GRUPO, laDiferencia, type Antes, type Grupo, type Lugar, type Renglon, type Vale } from './mesa';

const VUELTA = ['primera vez', 'segunda vez', 'tercera vez'];

export interface EstadoDelRenglon {
  readonly escritos: readonly string[];
  readonly unidad: string;
  readonly veces: number;
  readonly vale: Vale;
  readonly antes: Antes | null;
  /** Es el mismo protocolo que la vez pasada: se puede decir cuánto cambió. */
  readonly seResta: boolean;
  /** Tiene otras tomas: si esta medida no está en ninguna, se dice. */
  readonly hayTomas: boolean;
  readonly falta: Vale['falta'];
  /** Se aleja mucho: cuánto dio la vez pasada. */
  readonly pregunta: number | null;
  /** La edad que se propone. */
  readonly propone: number | null;
}
interface Comunes {
  readonly idDe: (l: Lugar) => string;
  readonly deshabilitado: boolean;
  readonly alEscribir: (l: Lugar, texto: string) => void;
  readonly alEntrar: (l: Lugar) => void;
  readonly alSalir: () => void;
  readonly alTeclear: (e: KeyboardEvent<HTMLInputElement>, r: Renglon, vez: number) => void;
  readonly alAceptar: (r: Renglon) => void;
  readonly alVerDonde: (clave: string) => void;
}

export function GrupoDeRenglones({ grupo, renglones, paraTodos, activa, de, ...comunes }: Comunes & { grupo: Grupo; renglones: readonly Renglon[]; paraTodos: 1 | 2; activa: string | null; de: (r: Renglon) => EstadoDelRenglon }) {
  if (renglones.length === 0) return null;
  return (
    <section className="be-tomanueva__grupo" data-grupo={grupo} aria-label={GRUPO[grupo]}>
      <h3>
        {GRUPO[grupo]}
        {paraTodos === 2 ? (
          <small aria-hidden="true">
            <i>primera</i>
            <i>segunda</i>
          </small>
        ) : null}
      </h3>
      <ul>
        {renglones.map((r) => (
          <UnRenglon key={r.clave} renglon={r} estado={de(r)} activa={activa === r.clave} {...comunes} />
        ))}
      </ul>
    </section>
  );
}

function UnRenglon({ renglon: r, estado: e, activa, idDe, deshabilitado, alEscribir, alEntrar, alSalir, alTeclear, alAceptar, alVerDonde }: Comunes & { renglon: Renglon; estado: EstadoDelRenglon; activa: boolean }) {
  const id = idDe({ clave: r.clave, vez: 0 });
  const { vale } = e;
  const conAntes = e.antes !== null || e.hayTomas;
  const dice = e.falta ? `${e.veces > 1 ? `La ${VUELTA[e.falta.vez]}: ${e.falta.dice.charAt(0).toLowerCase()}${e.falta.dice.slice(1)}` : e.falta.dice}` : null;
  return (
    <li className="be-tomanueva__renglon" data-veces={e.veces} data-activa={activa ? '' : undefined} style={conVariables({ '--veces': e.veces })}>
      <span className="be-tomanueva__nombre">
        <span>{r.nombre}</span>
        {conAntes ? <small id={`${id}-antes`}>{e.antes ? `antes ${numero(e.antes.valor)}` : 'sin dato antes'}</small> : null}
        {r.grupo === 'pliegues' || r.grupo === 'perimetros' ? (
          <button type="button" className="be-boton be-boton--quieto be-boton--compacto" aria-haspopup="dialog" onClick={() => alVerDonde(r.clave)}>
            Dónde
            <span className="visualmente-oculto"> se mide: {r.completo}</span>
          </button>
        ) : null}
      </span>
      {Array.from({ length: e.veces }, (_, vez) => (
        <CampoDeMedida
          key={vez}
          id={idDe({ clave: r.clave, vez })}
          etiqueta={`${r.completo}${e.veces > 1 ? `, ${VUELTA[vez]}` : ''}`}
          etiquetaOculta
          unidad={e.unidad}
          valor={e.escritos[vez] ?? ''}
          alCambiar={(v) => alEscribir({ clave: r.clave, vez }, v)}
          alEntrar={() => alEntrar({ clave: r.clave, vez })}
          alSalir={alSalir}
          alTeclear={(ev) => alTeclear(ev, r, vez)}
          describe={[conAntes ? `${id}-antes` : null, dice && e.falta?.vez === vez ? `${id}-falta` : null, e.pregunta !== null ? `${id}-pregunta` : null].filter(Boolean).join(' ') || undefined}
          marcado={(dice !== null && e.falta?.vez === vez) || e.pregunta !== null}
          deshabilitado={deshabilitado}
        />
      ))}
      <span className="be-tomanueva__queda">
        {e.propone !== null ? (
          <button type="button" className="be-boton be-boton--quieto be-boton--compacto" onClick={() => alEscribir({ clave: r.clave, vez: 0 }, String(e.propone))}>
            Usar {e.propone}
          </button>
        ) : vale.valor === null ? null : (
          <>
            {vale.de === 'una' ? null : (
              <>
                <strong>{numero(vale.valor)}</strong> <small>{vale.de === 'promedio' ? 'promedio' : 'la del medio'}</small>
              </>
            )}
            {e.antes && e.seResta && r.clave !== 'edad' ? (
              <span>
                <span className="visualmente-oculto">contra la vez pasada: </span>
                {laDiferencia(vale.valor, e.antes.valor)}
              </span>
            ) : null}
          </>
        )}
      </span>
      {dice ? (
        <p id={`${id}-falta`} className="be-campo__error" role="alert">
          <Icono nombre="aviso" tamano={15} />
          {dice}
        </p>
      ) : e.pregunta !== null && vale.valor !== null ? (
        <p id={`${id}-pregunta`} className="be-tomanueva__pregunta" role="status">
          {loPregunta(vale.valor, e.unidad, e.pregunta)}
          <button type="button" className="be-boton be-boton--quieto be-boton--compacto" onClick={() => alAceptar(r)}>
            Está bien
          </button>
        </p>
      ) : vale.difieren !== null && e.veces > 2 ? (
        <p className="be-nota">Entre las dos hay {numero(vale.difieren)} % de diferencia. Con una tercera, se guarda la del medio.</p>
      ) : null}
    </li>
  );
}
