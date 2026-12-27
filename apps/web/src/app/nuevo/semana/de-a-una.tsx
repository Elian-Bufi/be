'use client';

/**
 * «Ir de a una»: lo que hay para empezar, una cosa por vez y con lo necesario para decidirla.
 * - **La fila queda como estaba al abrir.** Lo que se resuelve mientras tanto no corre a las demás de lugar: en la suya, se dice.
 * - **Lleva a donde se hace,** y lo único que se hace acá es aplicar una revisión ya registrada, con la misma pieza que la ficha
 *   (`revisiones/aplicar.tsx`). Si deja un borrador del plan, no se salta a él: se ofrece, y se puede seguir con la próxima.
 * - **Cuál se mira va en la dirección** (`?de-a-una=…`): «atrás» desde la ficha vuelve a la misma. Dónde se iba se guarda en la pestaña,
 *   sin nombres (`pasar.ts`), para seguir si se vuelve por otro lado.
 * - **Con el teclado:** J, la que sigue; K, la anterior; Escape, cerrar.
 * - **Al final** se dice lo que se aplicó y lo que queda, para volver a una. Sin cuentas ni festejos.
 */
import { useEffect, useRef, useState } from 'react';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { Retrato } from '../../../components/retrato';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { guardarLugar, leerLugar, lugarParaGuardar } from '../../pro/cajon';
import { useLoQueSeSumo, useUnaRevision } from '../datos/de-a-una';
import { useElTablero } from '../datos/personas';
import type { DeQuien } from '../datos/revisiones';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { AplicarLa } from '../personas/ficha/revisiones/aplicar';
import { paraSeguirElBorrador } from '../personas/ficha/revisiones/caminos';
import { nombreDelResultado, type AreaConRevision } from '../personas/ficha/revisiones/lectura';
import '../personas/ficha/revisiones/revisiones.css';
import { hrefDeFicha, hrefDeLaRevision } from '../personas/ficha/rutas';
import { AREA, areasDelTablero, diasDe, elDiaCivil, enDosRenglones, escalaDe, queHacer, type Persona } from '../personas/lectura';
import { Recorrido } from '../personas/vistazo';
import { Falla } from '../piezas/falla';
import { Dato, Parte } from '../piezas/parte';
import { siNoEspera } from '../piezas/si-no-espera';
import { Ventana } from '../piezas/ventana';
import { porPersona, type ParaHacer } from './lectura';
import { AL_FINAL, deCuando, elBoton, enCual, laPregunta, laUltimaRevision, loNuevo } from './pasar';

alSalirDeLaSesion(() => guardarLugar(null));

/** Lo que pasó al aplicar una, y el borrador que dejó. */
interface Aplicada {
  readonly dice: string;
  readonly borrador: string | null;
}

export function DeAUna({
  token,
  sesionPerdida,
  cosas,
  personas,
  pedida,
  siguenEnPie,
  hoy,
  zona,
  alPasar,
  alAplicar,
  alCerrar,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  /** Lo que hay para hacer, en el orden en que se lo ve. */
  cosas: readonly ParaHacer[];
  /** Como están ahora: la fila guarda a las de cuando se abrió. */
  personas: readonly Persona[];
  /** Lo que dice la dirección. */
  pedida: string;
  /** Las que todavía están sin resolver. `null`: no se terminó de leer, y no se sabe. */
  siguenEnPie: ReadonlySet<string> | null;
  hoy: string;
  zona: string;
  alPasar: (clave: string) => void;
  /** Se aplicó una: hay que volver a leer. */
  alAplicar: () => void;
  alCerrar: () => void;
}) {
  const [fila] = useState(cosas);
  const [lugar] = useState(() => leerLugar(Date.now()));
  const [aplicadas, setAplicadas] = useState<ReadonlyMap<string, Aplicada>>(new Map());
  const claves = fila.map((c) => c.clave);
  const n = enCual(pedida, claves, lugar);
  const actual = n === null ? null : (fila[n] ?? null);
  const clave = actual?.clave ?? AL_FINAL;

  useEffect(() => {
    if (clave !== pedida) alPasar(clave);
  }, [clave, pedida, alPasar]);
  useEffect(() => {
    guardarLugar(n === null ? null : lugarParaGuardar(fila.map((c) => c.clave), n, [], Date.now()));
  }, [fila, n]);

  const anterior = n === null ? fila.at(-1)?.clave : fila[n - 1]?.clave;
  const siguiente = n === null ? undefined : (fila[n + 1]?.clave ?? AL_FINAL);
  const adentro = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const cuadro = adentro.current?.closest('dialog');
    const alTeclear = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
      const a = { j: siguiente, k: anterior }[e.key.toLowerCase()];
      if (!a) return;
      e.preventDefault();
      alPasar(a);
    };
    cuadro?.addEventListener('keydown', alTeclear);
    return () => cuadro?.removeEventListener('keydown', alTeclear);
  }, [anterior, siguiente, alPasar]);

  const hecha = actual ? (aplicadas.get(actual.clave) ?? null) : null;
  const yaEsta = actual !== null && !hecha && siguenEnPie !== null && !siguenEnPie.has(actual.clave);
  const pasar = (
    <div className="be-vistazo__pasar" role="group" aria-label="Pasar a otra">
      <button type="button" className="be-redondo" aria-label="La anterior" {...siNoEspera(!anterior, () => (anterior ? alPasar(anterior) : undefined))}>
        <Icono nombre="izquierda" />
      </button>
      <button type="button" className="be-redondo" aria-label="La que sigue" {...siNoEspera(!siguiente, () => (siguiente ? alPasar(siguiente) : undefined))}>
        <Icono nombre="derecha" />
      </button>
      <span className="be-nota" aria-live="polite">
        {actual ? <span className="visualmente-oculto">{actual.persona.nombre}, </span> : null}
        {n === null ? 'Al final' : `${n + 1} de ${fila.length}`}
      </span>
    </div>
  );
  const persona = actual?.persona;
  return (
    <Ventana
      titulo={!actual ? 'Llegaste al final' : hecha ? 'Revisión aplicada' : laPregunta(actual.cosa)}
      retrato={persona ? <Retrato nombre={persona.nombre} identidad={persona.identityId} tamano="grande" /> : null}
      bajada={persona ? `${persona.nombre}${persona.conReferencia ? ` · ${persona.referencia}` : ''}` : null}
      className="be-semana-una"
      queMuestra={clave}
      enLaDireccion
      alCerrar={alCerrar}
      pie={
        <>
          {pasar}
          {actual ? (
            <>
              <Enlace href={hrefDeFicha(actual.persona.identityId)} className="be-boton be-boton--secundario">
                Abrir la ficha
              </Enlace>
              <LoPrincipal cosa={actual} hecha={hecha} yaEsta={yaEsta} alSeguir={() => (siguiente ? alPasar(siguiente) : undefined)} />
            </>
          ) : (
            <>
              {fila[0] ? (
                <button type="button" className="be-boton be-boton--secundario" onClick={() => alPasar(fila[0]!.clave)}>
                  Volver a la primera
                </button>
              ) : null}
              <button type="button" className="be-boton" onClick={alCerrar}>
                Cerrar
              </button>
            </>
          )}
        </>
      }
    >
      <div ref={adentro} className="be-semana-una__cuerpo">
        {actual ? (
          <Una
            key={actual.clave}
            cosa={actual}
            hilos={(personas.find((p) => p.identityId === actual.persona.identityId) ?? actual.persona).hilos}
            hecha={hecha}
            yaEsta={yaEsta}
            quien={{ token, sesionPerdida, id: actual.persona.identityId, zona }}
            hoy={hoy}
            alAplicar={(a) => {
              setAplicadas((m) => new Map(m).set(actual.clave, a));
              alAplicar();
            }}
            alActualizar={alAplicar}
          />
        ) : (
          <AlFinal aplicadas={fila.filter((c) => aplicadas.has(c.clave))} quedan={fila.filter((c) => !aplicadas.has(c.clave) && (siguenEnPie?.has(c.clave) ?? true))} hoy={hoy} alVolver={alPasar} />
        )}
      </div>
    </Ventana>
  );
}

/** El botón de cada una. Aplicar está adentro, al lado de lo que se aplica. */
function LoPrincipal({ cosa: { persona, cosa }, hecha, yaEsta, alSeguir }: { cosa: ParaHacer; hecha: Aplicada | null; yaEsta: boolean; alSeguir: () => void }) {
  if (hecha?.borrador)
    return (
      <Enlace href={hecha.borrador} className="be-boton">
        Seguir el borrador
      </Enlace>
    );
  if (hecha || yaEsta)
    return (
      <button type="button" className="be-boton" onClick={alSeguir}>
        Seguir con la próxima
      </button>
    );
  if (cosa.que === 'sin-aplicar' && cosa.revisionId) return null;
  return (
    <Enlace href={queHacer(persona.identityId, cosa).href} className="be-boton">
      {elBoton(cosa)}
    </Enlace>
  );
}

function Una({ cosa: { persona, cosa }, hilos, hecha, yaEsta, quien, hoy, alAplicar, alActualizar }: { cosa: ParaHacer; hilos: Persona['hilos']; hecha: Aplicada | null; yaEsta: boolean; quien: DeQuien; hoy: string; alAplicar: (a: Aplicada) => void; alActualizar: () => void }) {
  const area: AreaConRevision = cosa.area === 'entrenamiento' ? 'entrenamiento' : 'nutricion';
  const { lectura, releer } = useElTablero(quien.token, persona.identityId, quien.sesionPerdida);
  const tablero = lectura.tipo === 'lista' ? lectura.valor : null;
  const porAplicar = cosa.que === 'sin-aplicar' ? cosa.revisionId : null;
  const corte = tablero && !porAplicar ? laUltimaRevision(tablero, area, hoy) : null;
  const sumado = useLoQueSeSumo(quien, area, corte);
  const nuevo = tablero && sumado.lectura.tipo === 'lista' ? loNuevo(tablero, area, sumado.lectura.valor, { hoy, zona: quien.zona }) : null;
  const deEsaArea = tablero ? (areasDelTablero(tablero, hilos, hoy, quien.zona).find((a) => a.area === cosa.area) ?? null) : null;
  // Recién aplicada, mientras se vuelve a leer no se muestra lo de antes.
  const hilo = deEsaArea?.hilo ?? (hecha ? null : hilos.find((h) => h.area === cosa.area)) ?? null;
  const seAplico = (a: Aplicada) => {
    alAplicar(a);
    releer(true);
  };
  return (
    <>
      {hecha ? (
        <SeAplico dice={hecha.dice} />
      ) : (
        <p className="be-semana-una__que">{yaEsta ? 'Esto ya está resuelto.' : deCuando(cosa, hoy)}</p>
      )}
      {hilo && diasDe([hilo]).length > 0 ? <Recorrido hilos={[hilo]} escala={escalaDe(diasDe([hilo]), hoy)} hoy={hoy} /> : null}
      {porAplicar && !hecha && !yaEsta ? <PorAplicar quien={quien} area={area} revisionId={porAplicar} hoy={hoy} alAplicar={seAplico} alActualizar={alActualizar} /> : null}
      {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, `cómo viene en ${AREA[cosa.area].nombre}`)} reintentar={releer} /> : null}
      {lectura.tipo === 'cargando' ? <span className="be-espera be-vistazo__que-viene" aria-hidden="true" /> : null}
      {nuevo ? (
        <Parte titulo={`Desde la revisión del ${nuevo.desde}`}>
          <ul className="be-semana-una__nuevo">
            {nuevo.partes.map((p) => (
              <li key={p.texto} data-sin-cifra={p.cifra === null ? '' : undefined}>
                {p.cifra === null ? null : <strong>{p.cifra} </strong>}
                {p.texto}
              </li>
            ))}
          </ul>
        </Parte>
      ) : null}
      {sumado.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(sumado.lectura.motivo, 'lo que registró desde la última revisión')} reintentar={() => sumado.releer()} /> : null}
      {deEsaArea ? (
        <Parte titulo={AREA[cosa.area].nombre}>
          <dl className="be-datos">
            {deEsaArea.datos.map((d) => (
              <Dato key={d.nombre} {...d} />
            ))}
          </dl>
        </Parte>
      ) : null}
    </>
  );
}

/** Lo que se decidió en la revisión, y aplicarla. Sin poder leerla no se la aplica desde acá. */
function PorAplicar({ quien, area, revisionId, hoy, alAplicar, alActualizar }: { quien: DeQuien; area: AreaConRevision; revisionId: string; hoy: string; alAplicar: (a: Aplicada) => void; alActualizar: () => void }) {
  const { lectura, releer } = useUnaRevision(quien, area, revisionId);
  if (lectura.tipo === 'falla') return <Falla texto={textoDelPorQue(lectura.motivo, 'la revisión')} reintentar={releer} />;
  if (lectura.tipo !== 'lista') return <span className="be-espera be-vistazo__que-viene" aria-hidden="true" />;
  const r = lectura.valor;
  return (
    <Parte titulo="Lo que decidiste">
      <dl className="be-datos be-semana-una__decidido">
        <Dato nombre="Resultado" valor={nombreDelResultado(r)} />
        <Dato nombre="La próxima, cuando se aplique" valor={r.proxima ? elDiaCivil(r.proxima, hoy) : null} falta="Sin una fecha" />
        <Dato nombre="Por qué" valor={r.porQue || null} />
        <Dato nombre="Qué sigue" valor={r.sigue || null} />
      </dl>
      {r.aplicada ? (
        <p className="be-nota">Ya está aplicada.</p>
      ) : (
        <section className="be-rev-falta" aria-label="Falta aplicarla">
          <AplicarLa
            quien={quien}
            area={area}
            revisionId={r.id}
            resultado={r.resultado}
            noSePudo={null}
            irAlBorrador={false}
            alAplicar={(_, dice, borrador) => alAplicar({ dice, borrador: borrador ? paraSeguirElBorrador(quien.id, area, borrador) : null })}
            alActualizar={() => {
              releer();
              alActualizar();
            }}
          >
            <Enlace href={hrefDeLaRevision(quien.id, r.id)} className="be-boton be-boton--secundario">
              Leerla entera
            </Enlace>
          </AplicarLa>
        </section>
      )}
    </Parte>
  );
}

/** El botón que se tocó ya no está: el foco viene acá. */
function SeAplico({ dice }: { dice: string }) {
  const renglon = useRef<HTMLParagraphElement>(null);
  useEffect(() => renglon.current?.focus(), []);
  return (
    <p ref={renglon} className="be-rev-hecho" role="status" tabIndex={-1}>
      <Icono nombre="tilde" tamano={20} />
      {dice}
    </p>
  );
}

function AlFinal({ aplicadas, quedan, hoy, alVolver }: { aplicadas: readonly ParaHacer[]; quedan: readonly ParaHacer[]; hoy: string; alVolver: (clave: string) => void }) {
  return (
    <>
      {aplicadas.length > 0 ? (
        <Parte titulo="Lo que aplicaste">
          <ul className="be-por-hacer">
            {porPersona(aplicadas).map(({ persona, cosas }) => (
              <li key={persona.identityId}>
                <Retrato nombre={persona.nombre} identidad={persona.identityId} tamano="medio" />
                <p>
                  <strong>{persona.nombre}</strong>
                  <small>Revisión de {cosas.map((c) => AREA[c.cosa.area].nombre).join(' y de ')}</small>
                </p>
              </li>
            ))}
          </ul>
        </Parte>
      ) : null}
      {quedan.length > 0 ? (
        <Parte titulo="Sigue en «Para empezar»">
          <ul className="be-por-hacer">
            {quedan.map(({ clave, persona, cosa }) => {
              const { que, como } = enDosRenglones(cosa, hoy);
              return (
                <li key={clave}>
                  <Retrato nombre={persona.nombre} identidad={persona.identityId} tamano="medio" />
                  <p>
                    <strong>{persona.nombre}</strong>
                    <small>
                      {que}: {como}
                    </small>
                  </p>
                  <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => alVolver(clave)}>
                    Volver
                    <span className="visualmente-oculto">
                      {' '}
                      a {persona.nombre}, {que}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Parte>
      ) : (
        <p className="be-semana-una__que">No queda nada para empezar.</p>
      )}
    </>
  );
}
