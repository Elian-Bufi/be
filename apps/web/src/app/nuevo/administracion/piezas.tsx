'use client';

/** Lo que se repite en las páginas de Administración: el renglón, la lista que se lee de a hojas, lo que alguien escribió y confirmar. */
import { COPY } from '@be/domain';
import type { ReactNode } from 'react';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { Retrato } from '../../../components/retrato';
import type { UnaLista } from '../datos/administracion';
import { textoDelPorQue } from '../datos/usar-estante';
import { SE_ABRE_EN_LA_ANTERIOR } from '../marco/secciones';
import { Falla } from '../piezas/falla';
import { siNoEspera } from '../piezas/si-no-espera';
import { Cancelar, Ventana } from '../piezas/ventana';
import { TIPO, type EnLaCola } from './cola';

/**
 * Una cosa de una lista: qué es, de quién, desde cuándo y qué se hace. Se toca en cualquier parte del renglón y hace lo que dice su
 * botón.
 */
export function Renglon({ cosa: c, abierto = false, conIcono = true, alAbrir }: { cosa: EnLaCola; abierto?: boolean; conIcono?: boolean; alAbrir: (clave: string) => void }) {
  const dice = (
    <>
      {c.accion}
      <span className="visualmente-oculto">
        : {c.titulo}. {c.detalle}
        {c.href ? `. ${SE_ABRE_EN_LA_ANTERIOR}` : ''}
      </span>
    </>
  );
  return (
    <li className="be-admin-renglon" data-abierto={abierto ? '' : undefined} data-sin-icono={conIcono ? undefined : ''}>
      {!conIcono ? null : c.retrato ? (
        <Retrato nombre={c.retrato.nombre} identidad={c.retrato.identidad} tamano="medio" />
      ) : (
        <span className="be-admin-renglon__icono">
          <Icono nombre={TIPO[c.tipo].icono} />
        </span>
      )}
      <p className="be-admin-renglon__que" aria-hidden="true">
        <strong>{c.titulo}</strong>
        <small>{c.detalle}</small>
      </p>
      {c.cuando ? (
        <span className="be-admin-renglon__cuando" data-apuro={c.apuro ?? undefined}>
          {c.cuando}
        </span>
      ) : null}
      {c.href ? (
        <Enlace href={c.href} className="be-boton be-boton--secundario be-boton--compacto be-admin-renglon__abrir">
          {dice}
          <Icono nombre="abrir" tamano={15} />
        </Enlace>
      ) : (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto be-admin-renglon__abrir" aria-haspopup="dialog" onClick={() => alAbrir(c.clave)}>
          {dice}
        </button>
      )}
    </li>
  );
}

export function RenglonesQueVienen({ cuantos = 6 }: { cuantos?: number }) {
  return (
    <ul className="be-admin-renglones" aria-hidden="true">
      {Array.from({ length: cuantos }, (_, i) => (
        <li key={i} className="be-admin-renglon be-admin-renglon--que-viene">
          <span className="be-espera" />
          <span className="be-espera" />
        </li>
      ))}
    </ul>
  );
}

/** Una lista que se lee de a hojas, con lo que se dice mientras llega, cuando no llega y cuando está vacía. */
export function ListaLeida<T>({ lista, que, vacio, mientras = <RenglonesQueVienen />, children }: { lista: UnaLista<T>; /** «los pedidos de datos» */ que: string; vacio: ReactNode; mientras?: ReactNode; children: (filas: readonly T[]) => ReactNode }) {
  const { lectura, trayendo } = lista;
  if (lectura.tipo === 'cargando') return mientras;
  if (lectura.tipo === 'falla') return <Falla texto={textoDelPorQue(lectura.motivo, que)} reintentar={lista.releer} />;
  const { filas, siguiente } = lectura.valor;
  return (
    <>
      {lectura.sinActualizar ? <Falla texto="No se pudo actualizar: es lo de la última vez que se leyó." reintentar={lista.releer} /> : null}
      {filas.length === 0 && !siguiente ? vacio : children(filas)}
      {trayendo === 'falla' ? <Falla texto={COPY.errorAlTraerMas} /> : null}
      {siguiente ? (
        <button type="button" className="be-boton be-boton--secundario be-ver-mas" aria-busy={trayendo === 'si'} {...siNoEspera(trayendo === 'si', lista.verMas)}>
          {trayendo === 'si' ? 'Trayendo…' : 'Ver más'}
        </button>
      ) : null}
    </>
  );
}

/** Lo que escribió otra persona, tal cual y con sus renglones. */
export function Cita({ de, children }: { /** «Lo que contó» */ de: string; children: string }) {
  return (
    <figure className="be-admin-cita">
      <figcaption>{de}</figcaption>
      <blockquote>{children}</blockquote>
    </figure>
  );
}

/** Lo que pasa al confirmar, en partes con su título. */
export function QuePasa({ partes }: { partes: readonly { readonly titulo: string; readonly cosas: readonly string[] }[] }) {
  return (
    <div className="be-admin-que-pasa">
      {partes.map((p) => (
        <section key={p.titulo}>
          <h3>{p.titulo}</h3>
          <ul>
            {p.cosas.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Un botón que manda un formulario o hace algo: mientras se manda, espera y lo dice. */
export function BotonQueManda({ forma, dice, mandandoDice, mandando, peligro = false, alTocar }: { forma?: string; dice: ReactNode; mandandoDice: string; mandando: boolean; peligro?: boolean; alTocar?: () => void }) {
  return (
    <button type={forma ? 'submit' : 'button'} form={forma} className={`be-boton${peligro ? ' be-admin-peligro' : ''}`} aria-disabled={mandando || undefined} aria-busy={mandando} onClick={alTocar && !mandando ? alTocar : undefined}>
      {mandando ? mandandoDice : dice}
    </button>
  );
}

/** Lo que no se puede deshacer, dicho antes de hacerlo. */
export function Confirmacion({ titulo, confirmar, mandandoDice, mandando, alConfirmar, alCerrar, children }: { titulo: string; confirmar: string; mandandoDice: string; mandando: boolean; alConfirmar: () => void; alCerrar: () => void; children: ReactNode }) {
  return (
    <Ventana
      titulo={titulo}
      ancho="chica"
      enviando={mandando}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <BotonQueManda dice={confirmar} mandandoDice={mandandoDice} mandando={mandando} peligro alTocar={alConfirmar} />
        </>
      }
    >
      {children}
    </Ventana>
  );
}
