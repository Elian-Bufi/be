'use client';

/**
 * Tus ejercicios habituales: cada uno con su foto arriba y sus músculos abajo. Tocar uno lo abre en grande, con el cuerpo de
 * frente y de espalda. Son una marca y nada más: las series, las repeticiones y los descansos se ponen en cada plan.
 */
import { numero, type EjercicioDeCatalogo, type FichaVisualDeEjercicio } from '@be/domain';
import { useState } from 'react';
import { Icono } from '../../../../components/icono';
import type { LoMarcado } from '../../datos/habituales';
import type { LosEjercicios } from '../../datos/plantillas';
import { textoDelPorQue, type SesionPerdida } from '../../datos/usar-estante';
import type { AvisoDeLaPagina } from '../../piezas/aviso';
import { Cuerpo } from '../../piezas/cuerpo';
import { Falla } from '../../piezas/falla';
import { FotoDelEjercicio } from '../../piezas/foto';
import { EscalaDePapeles } from '../../piezas/matriz';
import { siNoEspera } from '../../piezas/si-no-espera';
import { useSeguirEnLaLista } from '../../piezas/usar-seguir';
import { Ventana } from '../../piezas/ventana';
import { nivelesDe, QueMusculos } from '../lamina';
import { AgregarEjercicios } from './agregar';
import type { ZonaDelEjercicio } from '../lectura';
import { conSuNombre, musculosEnCorto, porPapel } from './lectura';

/** Hasta cuántos se ven sin pedir más; si son más que esos, dos filas de una compu chica y un botón. */
const ENTRAN = 21;
const DE_ENTRADA = 14;

interface DeUno {
  readonly token: string;
  readonly sesionPerdida: SesionPerdida;
}

export function EjerciciosHabituales({ marcado, fichas, avisar, ...cuenta }: DeUno & { marcado: LoMarcado<EjercicioDeCatalogo>; fichas: LosEjercicios; avisar: (a: AvisoDeLaPagina) => void }) {
  const { lectura, releer, enCurso, quitar, agregar } = marcado;
  const { seccion, seguirEn } = useSeguirEnLaLista();
  const [todos, setTodos] = useState(false);
  const [abierto, setAbierto] = useState<EjercicioDeCatalogo | null>(null);
  const [agregando, setAgregando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lista = lectura.tipo === 'lista' ? lectura.valor : null;
  const seVen = lista && (todos || lista.length <= ENTRAN ? lista : lista.slice(0, DE_ENTRADA));

  const volver = async (e: EjercicioDeCatalogo, lugar: number) => {
    const r = await agregar(e, lugar);
    if (r && 'noSePudo' in r) setError(conSuNombre(e.name, r.noSePudo));
    else if (r) avisar({ texto: `«${e.name}» está de nuevo entre tus habituales.` });
  };
  const sacar = async (e: EjercicioDeCatalogo) => {
    setError(null);
    const r = await quitar(e);
    if (!r) return;
    setAbierto(null);
    if ('noSePudo' in r) return setError(conSuNombre(e.name, r.noSePudo));
    seguirEn(r.lugar);
    avisar({ texto: `Quitaste «${e.name}» de tus habituales.`, accion: { texto: 'Deshacer', alTocar: () => void volver(e, r.lugar) } });
  };

  return (
    <section ref={seccion} className="be-seccion be-seccion--primera" aria-labelledby="titulo-de-los-ejercicios">
      <div className="be-seccion__cabeza">
        <div className="be-seccion__titulo">
          <h2 id="titulo-de-los-ejercicios" tabIndex={-1}>
            Ejercicios
          </h2>
          <p className="be-nota">Los que más usás. Los encontrás juntos, en «Favoritos», al agregar ejercicios a un plan.</p>
        </div>
        <div className="be-seccion__acciones">
          <button type="button" className="be-boton be-boton--secundario" disabled={!lista} aria-haspopup="dialog" onClick={() => setAgregando(true)}>
            <Icono nombre="mas" tamano={18} />
            Agregar<span className="visualmente-oculto"> ejercicios</span>
          </button>
        </div>
      </div>
      {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
      {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'tus ejercicios habituales')} reintentar={releer} /> : null}
      {seVen && seVen.length > 0 && fichas.estado === 'falla' ? <Falla texto={textoDelPorQue(fichas.motivo ?? 'OTRO', 'las fotos')} reintentar={fichas.releer} /> : null}
      {seVen && seVen.length === 0 ? <p className="be-vacio">Todavía no marcaste ninguno. Los que marques quedan a mano, en «Favoritos», al armar una sesión.</p> : null}
      {lectura.tipo === 'cargando' ? <EjerciciosQueVienen /> : null}
      {seVen && seVen.length > 0 ? (
        <ul className="be-ejercicios">
          {seVen.map((e) => (
            <li key={e.exerciseId} className="be-ejercicio">
              <button type="button" className="be-ejercicio__abrir" aria-haspopup="dialog" onClick={() => setAbierto(e)}>
                <LoDelEjercicio {...cuenta} ejercicio={e} ficha={fichas.ficha(e.exerciseId)} />
              </button>
              <button type="button" className="be-redondo be-ejercicio__quitar" data-seguir aria-label={`Quitar «${e.name}» de tus habituales`} {...siNoEspera(enCurso.has(e.exerciseId), () => void sacar(e))}>
                <Icono nombre="cerrar" tamano={15} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {lista && seVen && lista.length > seVen.length ? (
        <button type="button" className="be-boton be-boton--secundario be-ver-mas" onClick={() => setTodos(true)}>
          Ver los {numero(lista.length)}
        </button>
      ) : null}
      {abierto ? <EnGrande {...cuenta} ejercicio={abierto} ficha={fichas.ficha(abierto.exerciseId)} quitando={enCurso.has(abierto.exerciseId)} alQuitar={() => void sacar(abierto)} alCerrar={() => setAbierto(null)} /> : null}
      {agregando ? <AgregarEjercicios {...cuenta} marcado={marcado} alCerrar={() => setAgregando(false)} /> : null}
    </section>
  );
}

/**
 * Lo que muestra la tarjeta de un ejercicio: su foto, su nombre y sus músculos; más fuerte, los principales. Con los músculos en
 * `null` (los trae su ficha, que todavía no llegó) no se dice nada: que no se sepa no es que no tenga. `clase` es un renglón más,
 * con cómo se hace: «Tracción · Barra».
 */
export function LoDelEjercicio({ ejercicio, ficha, clase = [], token, sesionPerdida }: DeUno & { ejercicio: { readonly name: string; readonly muscleZones: readonly ZonaDelEjercicio[] | null }; ficha: FichaVisualDeEjercicio | null | undefined; clase?: readonly string[] }) {
  const { principales, acompanan } = musculosEnCorto(ejercicio.muscleZones ?? []);
  return (
    <>
      <FotoDelEjercicio token={token} sesionPerdida={sesionPerdida} ficha={ficha} className="be-ejercicio__foto" />
      <strong>{ejercicio.name}</strong>
      <small>
        {principales || acompanan || !ejercicio.muscleZones ? null : 'Sin músculos cargados'}
        {principales ? <b>{principales}</b> : null}
        {principales && acompanan ? ', ' : null}
        {acompanan}
      </small>
      {clase.length > 0 ? (
        <small className="be-ejercicio__clase">
          {clase.map((c) => (
            <span key={c}>{c}</span>
          ))}
        </small>
      ) : null}
    </>
  );
}

function EnGrande({ ejercicio, ficha, quitando, alQuitar, alCerrar, ...cuenta }: DeUno & { ejercicio: EjercicioDeCatalogo; ficha: FichaVisualDeEjercicio | null | undefined; quitando: boolean; alQuitar: () => void; alCerrar: () => void }) {
  const papeles = porPapel(ejercicio.muscleZones);
  return (
    <Ventana
      titulo={ejercicio.name}
      bajada={ejercicio.provenance === 'PROFESSIONAL_MANUAL' ? 'Lo cargaste vos.' : null}
      enviando={quitando}
      alCerrar={alCerrar}
      pie={
        <button type="button" className="be-boton be-boton--secundario" {...siNoEspera(quitando, alQuitar)}>
          {quitando ? 'Quitando…' : 'Quitar de tus habituales'}
        </button>
      }
    >
      <FotoDelEjercicio {...cuenta} ficha={ficha} variante="large" className="be-ejercicio__en-grande" />
      <div className="be-ejercicio__cuerpo">
        <Cuerpo niveles={nivelesDe(papeles)} />
        <div>
          <p>
            <QueMusculos {...papeles} />
          </p>
          {papeles.principales.length > 0 && papeles.acompanan.length > 0 ? <EscalaDePapeles /> : null}
        </div>
      </div>
    </Ventana>
  );
}

/** La espera, en la misma grilla que lo que viene: al llegar, nada cambia de lugar. */
export function EjerciciosQueVienen({ cuantos = 7, className = '' }: { cuantos?: number; className?: string }) {
  return (
    <div role="status">
      <span className="visualmente-oculto">Leyendo los ejercicios…</span>
      <ul className={`be-ejercicios ${className}`} aria-hidden="true">
        {Array.from({ length: cuantos }, (_, i) => (
          <li key={i} className="be-ejercicio be-ejercicio--que-viene">
            <i className="be-espera be-ejercicio__foto" />
            <i className="be-espera" />
            <i className="be-espera" />
          </li>
        ))}
      </ul>
    </div>
  );
}
