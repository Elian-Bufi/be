'use client';

/**
 * Lo que se guarda con un nombre —una sesión, una comida— se maneja igual: se ve entero, se le cambia el nombre y se quita. Lo
 * que tiene adentro no se edita acá: se guarda otra vez desde el editor de un plan.
 *
 * Quitar no pregunta, porque se puede deshacer. Solo pregunta cuando no se podría: si lleva algo que ya no está en el catálogo,
 * BE no la deja volver a guardar.
 */
import { useState, type ReactNode } from 'react';
import { Icono } from '../../../../components/icono';
import type { Guardado, LoGuardado } from '../../datos/habituales';
import { textoDelPorQue } from '../../datos/usar-estante';
import type { AvisoDeLaPagina } from '../../piezas/aviso';
import { Falla } from '../../piezas/falla';
import { siNoEspera } from '../../piezas/si-no-espera';
import { useSeguirEnLaLista } from '../../piezas/usar-seguir';
import { Cancelar, Ventana } from '../../piezas/ventana';
import { VentanaDeNombre } from '../nombre';
import { conSuNombre } from './lectura';

/** Lo que cambia entre unas y otras. */
export interface Cuales<V> {
  /** Para los identificadores de la página: «sesiones». */
  readonly clave: string;
  readonly titulo: string;
  readonly bajada: ReactNode;
  /** «tus sesiones habituales»: para decir qué no se pudo leer. */
  readonly que: string;
  /** Si no se pudo leer lo que llevan (sus fotos, lo que trae cada alimento), se dice arriba de la lista. */
  readonly falla?: ReactNode;
  readonly siNoHay: string;
  /** Si, después de quitarla, se la podría traer de vuelta. */
  readonly tieneVuelta: (v: V) => boolean;
  /** Lo que se ve de una en la lista: su dibujo y, al lado, su nombre y lo que lleva. */
  readonly renglon: (v: V) => ReactNode;
  /** Una abierta: un renglón que la resume y lo que lleva adentro. */
  readonly abierta: (v: V) => { readonly resumen: ReactNode; readonly adentro: ReactNode };
  readonly ancho: 'media' | 'grande';
  /** Qué no cambia al ponerle otro nombre. */
  readonly alRenombrar?: string;
}

type Abierta = { readonly que: 'ver' | 'nombre' | 'quitar'; readonly presetId: string };

export function Guardados<V extends Guardado>({ cuales, guardado, avisar }: { cuales: Cuales<V>; guardado: LoGuardado<V>; avisar: (a: AvisoDeLaPagina) => void }) {
  const { lectura, releer, enCurso, renombrar, quitar, recuperar } = guardado;
  const { seccion, seguirEn } = useSeguirEnLaLista();
  const [ventana, setVentana] = useState<Abierta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lista = lectura.tipo === 'lista' ? lectura.valor : null;
  const una = ventana && lista?.find((v) => v.presetId === ventana.presetId);
  const cerrar = () => setVentana(null);

  const volver = async (v: V, lugar: number) => {
    const r = await recuperar(v, lugar);
    if (r && 'noSePudo' in r) setError(conSuNombre(v.name, r.noSePudo));
    else if (r) avisar({ texto: `«${v.name}» está de nuevo entre tus habituales.` });
  };
  const sacar = async (v: V) => {
    setError(null);
    const r = await quitar(v);
    if (!r) return;
    cerrar();
    if ('noSePudo' in r) return setError(conSuNombre(v.name, r.noSePudo));
    seguirEn(r.lugar);
    avisar({ texto: `Quitaste «${v.name}» de tus habituales.`, ...(cuales.tieneVuelta(v) ? { accion: { texto: 'Deshacer', alTocar: () => void volver(v, r.lugar) } } : {}) });
  };
  const pedirQuitar = (v: V) => (cuales.tieneVuelta(v) ? void sacar(v) : setVentana({ que: 'quitar', presetId: v.presetId }));

  return (
    <section ref={seccion} aria-labelledby={`titulo-de-las-${cuales.clave}`}>
      <h2 id={`titulo-de-las-${cuales.clave}`} tabIndex={-1}>
        {cuales.titulo}
      </h2>
      <p className="be-nota">{cuales.bajada}</p>
      {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
      {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, cuales.que)} reintentar={releer} /> : null}
      {lectura.tipo === 'cargando' ? <RenglonesQueVienen que={cuales.que} /> : null}
      {lista && lista.length === 0 ? <p className="be-vacio">{cuales.siNoHay}</p> : null}
      {lista && lista.length > 0 ? cuales.falla : null}
      {lista && lista.length > 0 ? (
        <ul className="be-guardados">
          {lista.map((v) => (
            <li key={v.presetId} className="be-guardado">
              {cuales.renglon(v)}
              <span className="be-guardado__acciones">
                <button type="button" className="be-boton be-boton--secundario be-boton--compacto" data-seguir aria-haspopup="dialog" onClick={() => setVentana({ que: 'ver', presetId: v.presetId })}>
                  Ver<span className="visualmente-oculto"> «{v.name}»</span>
                </button>
                <button type="button" className="be-redondo" aria-label={`Quitar «${v.name}» de tus habituales`} {...siNoEspera(enCurso.has(v.presetId), () => pedirQuitar(v))}>
                  <Icono nombre="cerrar" tamano={18} />
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {una && ventana.que === 'ver' ? <EnUnaVentana cuales={cuales} una={una} quitando={enCurso.has(una.presetId)} alQuitar={() => pedirQuitar(una)} alRenombrar={() => setVentana({ que: 'nombre', presetId: una.presetId })} alCerrar={cerrar} /> : null}
      {una && ventana.que === 'nombre' ? (
        <VentanaDeNombre<Guardado>
          plantilla={una}
          bajada={cuales.alRenombrar ?? 'Lo que tiene adentro no cambia, ni los planes donde ya la sumaste.'}
          cambiando={enCurso.has(una.presetId)}
          cambiar={(_, { name }) => renombrar(una, name ?? una.name)}
          alGuardar={(texto) => avisar({ texto })}
          alCerrar={() => setVentana({ que: 'ver', presetId: una.presetId })}
        />
      ) : null}
      {una && ventana.que === 'quitar' ? <SinVuelta una={una} quitando={enCurso.has(una.presetId)} alQuitar={() => void sacar(una)} alCerrar={cerrar} /> : null}
    </section>
  );
}

function EnUnaVentana<V extends Guardado>({ cuales, una, quitando, alQuitar, alRenombrar, alCerrar }: { cuales: Cuales<V>; una: V; quitando: boolean; alQuitar: () => void; alRenombrar: () => void; alCerrar: () => void }) {
  const { resumen, adentro } = cuales.abierta(una);
  return (
    <Ventana
      titulo={una.name}
      bajada={resumen}
      ancho={cuales.ancho}
      enviando={quitando}
      alCerrar={alCerrar}
      pie={
        <>
          <button type="button" className="be-boton be-boton--secundario" {...siNoEspera(quitando, alQuitar)}>
            {quitando ? 'Quitando…' : 'Quitar'}
          </button>
          <button type="button" className="be-boton be-boton--secundario" {...siNoEspera(quitando, alRenombrar)}>
            Cambiar el nombre
          </button>
        </>
      }
    >
      {adentro}
    </Ventana>
  );
}

function SinVuelta({ una, quitando, alQuitar, alCerrar }: { una: Guardado; quitando: boolean; alQuitar: () => void; alCerrar: () => void }) {
  return (
    <Ventana
      titulo={`¿Quitar «${una.name}»?`}
      ancho="chica"
      enviando={quitando}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="button" className="be-boton" {...siNoEspera(quitando, alQuitar)}>
            {quitando ? 'Quitando…' : 'Quitar'}
          </button>
        </>
      }
    >
      <p>Lleva algo que ya no está en el catálogo: si la quitás, no se puede traer de vuelta. Los planes donde ya la sumaste no cambian.</p>
    </Ventana>
  );
}

export function RenglonesQueVienen({ que }: { que: string }) {
  return (
    <div role="status">
      <span className="visualmente-oculto">Leyendo {que}…</span>
      <ul className="be-guardados" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <li key={i} className="be-guardado be-guardado--que-viene">
            <i className="be-espera" />
            <i className="be-espera" />
          </li>
        ))}
      </ul>
    </div>
  );
}
