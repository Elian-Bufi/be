'use client';

/**
 * Los ejercicios, para encontrarlos tocando el cuerpo. A la izquierda, el mapa: cuántos trabajan cada músculo, más fuerte donde
 * hay más. A la derecha, lo que queda con todo lo elegido.
 * - **Tocar un músculo** deja los que lo trabajan; con dos, los que trabajan los dos. Primero van los que lo tienen de principal.
 * - **Pasar por un ejercicio** enciende sus músculos en el cuerpo y en la lista de músculos: se compara sin abrir ninguno, y nada
 *   se mueve de lugar.
 * - **Cada opción dice cuántos quedan,** y las que no llevan a ninguno no se ofrecen.
 * - **Los que no tienen músculos cargados** no se pierden: tienen su cuenta, y al elegir un músculo se ofrecen aparte los de su
 *   mismo grupo.
 */
import {
  ARTICULACIONES,
  EQUIPAMIENTOS,
  NOMBRE_DE_LAS_ARTICULACIONES,
  NOMBRE_DEL_EQUIPAMIENTO,
  NOMBRE_DEL_PATRON,
  nombreConAlternativo,
  nombreDeZona,
  numero,
  PATRONES_DE_MOVIMIENTO,
  ZONAS_MUSCULARES,
  type FichaVisualDeEjercicio,
} from '@be/domain';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { hayQueBuscar, PAUSA_DEL_BUSCADOR } from '../../pro/advisees/nutrition/opcion-en-un-cuadro';
import { useConOtroNombre } from '../datos/ejercicios';
import { useLosEjercicios } from '../datos/plantillas';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { Buscar } from '../piezas/buscar';
import { CuerpoQueSeToca } from '../piezas/cuerpo-que-se-toca';
import { Desplegable } from '../piezas/desplegable';
import { Estrella } from '../piezas/dibujos';
import { Falla } from '../piezas/falla';
import { Pastillas } from '../piezas/pastillas';
import { Segmento } from '../piezas/segmento';
import { siNoEspera } from '../piezas/si-no-espera';
import { usePausa } from '../piezas/usar-pausa';
import { EjerciciosQueVienen, LoDelEjercicio } from '../plantillas/habituales/ejercicios';
import { porPapel } from '../plantillas/habituales/lectura';
import { nivelesDe } from '../plantillas/lamina';
import {
  algoSeLlamaAsi,
  alternarMusculo,
  alternarSinCargar,
  conSuClase,
  conSusMusculos,
  cuantosPorMusculo,
  cuantosSeVen,
  DE_QUIEN,
  delGrupoSinCargar,
  enEjercicios,
  esDe,
  hayFiltros,
  hrefDeEjercicios,
  losQueDicen,
  nivelesDelMapa,
  SIN_FILTROS,
  sinMusculosCargados,
  tituloDeLaLista,
  type Ejercicio,
  type Filtros,
} from './lectura';

/** Los que se ven sin pedir más: cada foto nueva es un acceso que cuenta para el límite de lecturas. */
const DE_A = 24;
const DEL_GRUPO = 8;
/** Cuánto tarda el cuerpo en volver al mapa: pasando de una tarjeta a otra, no parpadea. */
const PARA_VOLVER = 120;
const SIN_CARGAR = 'sin-cargar';
const CUALQUIERA = 'cualquiera';
const NINGUNA: ReadonlySet<string> = new Set();
/** Lo que se dice en lugar de cuántos hay, si esa parte no se pudo leer: no se sabe, y no es cero. */
const SIN_LEER: Readonly<Partial<Record<Filtros['de'], string>>> = { favoritos: 'Tus favoritos', tuyos: 'Tus ejercicios' };
/** El lugar de un número de dos cifras, hasta que se sepa: al llegar, los músculos no se corren. */
const POR_VENIR = '\u2007\u2007';
const puesto = (filtro: string | null): string => (filtro ? 'be-desplegable--puesto' : '');

export interface MarcarFavorito {
  /** `null`: no se pudieron leer, o se están leyendo. */
  readonly cuales: ReadonlySet<string> | null;
  readonly enCurso: ReadonlySet<string>;
  readonly alternar: (e: Ejercicio) => void;
}

export function ListaDeEjercicios({
  token,
  sesionPerdida,
  todos,
  leyendo,
  tuyosLeidos,
  filtros,
  alFiltrar,
  favoritos,
  alAbrir,
  siNoHay,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  todos: readonly Ejercicio[];
  leyendo: boolean;
  /** Si se pudo leer tu lista: el catálogo trae los tuyos que se pueden usar, y no los retirados. */
  tuyosLeidos: boolean;
  filtros: Filtros;
  alFiltrar: (f: Filtros) => void;
  favoritos: MarcarFavorito;
  alAbrir: (exerciseId: string) => void;
  /** Qué se dice en una parte que está vacía de por sí: sin favoritos, sin propios. */
  siNoHay: (de: Filtros['de']) => ReactNode;
}) {
  const [texto, setTexto] = useState('');
  const [senalada, setSenalada] = useState<string | null>(null);
  const { mirado, mirar } = useMirado();
  const marcados = favoritos.cuales ?? NINGUNA;

  // Si nada se llama así, puede ser que en BE se llame de otra manera: eso lo sabe la API.
  const buscado = texto.trim();
  const quieto = usePausa(buscado, PAUSA_DEL_BUSCADOR);
  const nadaSeLlamaAsi = useMemo(() => buscado !== '' && !algoSeLlamaAsi(todos, buscado), [todos, buscado]);
  const otroNombre = useConOtroNombre(token, nadaSeLlamaAsi && !leyendo && quieto === buscado && hayQueBuscar(buscado) ? buscado : null, sesionPerdida);
  const seBuscaOtroNombre = nadaSeLlamaAsi && hayQueBuscar(buscado) && (quieto !== buscado || otroNombre.lectura.tipo === 'cargando');

  // De lo más ancho a lo más angosto: de quién y qué dice, su clase, sus músculos. Lo que se encontró por otro nombre, igual.
  const dichos = useMemo(() => {
    if (!nadaSeLlamaAsi) return losQueDicen(todos, filtros.de, marcados, buscado);
    if (otroNombre.lectura.tipo !== 'lista') return [];
    const deEsaParte = new Map(todos.filter((e) => esDe(e, filtros.de, marcados)).map((e) => [e.exerciseId, e]));
    return otroNombre.lectura.valor.flatMap((x) => {
      const e = deEsaParte.get(x.exerciseId);
      return e ? [{ ...e, name: nombreConAlternativo(e.name, x.matchedAlternativeName) }] : [];
    });
  }, [nadaSeLlamaAsi, otroNombre.lectura, todos, filtros.de, marcados, buscado]);
  const deSuClase = useMemo(() => conSuClase(dichos, filtros), [dichos, filtros]);
  const lista = useMemo(() => conSusMusculos(deSuClase, filtros, nadaSeLlamaAsi ? '' : buscado), [deSuClase, filtros, nadaSeLlamaAsi, buscado]);
  const cuantos = useMemo(() => cuantosPorMusculo(deSuClase, filtros.musculos), [deSuClase, filtros.musculos]);
  const sinCargar = useMemo(() => deSuClase.filter(sinMusculosCargados), [deSuClase]);
  const aparte = useMemo(() => delGrupoSinCargar(sinCargar, filtros.musculos), [sinCargar, filtros.musculos]);

  const queSeVe = `${hrefDeEjercicios(filtros)}|${buscado}`;
  const [visto, setVisto] = useState({ que: queSeVe, cuantos: DE_A, delGrupo: DEL_GRUPO });
  const { cuantos: hasta, delGrupo } = visto.que === queSeVe ? visto : { cuantos: DE_A, delGrupo: DEL_GRUPO };
  const seVen = useMemo(() => lista.slice(0, cuantosSeVen(hasta, lista.length)), [lista, hasta]);
  const delGrupoSeVen = useMemo(() => aparte.ejercicios.slice(0, cuantosSeVen(delGrupo, aparte.ejercicios.length)), [aparte, delGrupo]);
  const siguen = cuantosSeVen(hasta + DE_A, lista.length) - seVen.length;
  const siguenDelGrupo = cuantosSeVen(delGrupo + DE_A, aparte.ejercicios.length) - delGrupoSeVen.length;
  const fichas = useLosEjercicios(token, useMemo(() => [...seVen, ...delGrupoSeVen].map((e) => e.exerciseId), [seVen, delGrupoSeVen]), sesionPerdida);

  const elMirado = mirado ? (todos.find((e) => e.exerciseId === mirado) ?? null) : null;
  const papeles = elMirado ? porPapel(fichas.zonas.get(elMirado.exerciseId) ?? elMirado.muscleZones ?? []) : null;
  const niveles = useMemo(() => nivelesDelMapa(cuantos, filtros.musculos), [cuantos, filtros.musculos]);
  const elegidas = useMemo(() => new Set<string>(filtros.musculos), [filtros.musculos]);
  const tocar = (zona: string) => {
    const z = ZONAS_MUSCULARES.find((x) => x.zoneId === zona)?.zoneId;
    if (z && seToca(z)) alFiltrar(alternarMusculo(filtros, z));
  };
  const cuantosDe = (zona: string) => new Map<string, number>(cuantos).get(zona) ?? 0;
  const seToca = (zona: string) => cuantosDe(zona) > 0 || elegidas.has(zona);
  /** Cada opción con los que quedarían si se la elige. Las que no llevan a ninguno no se ofrecen. */
  const opciones = <V extends string>(cualquiera: string, enElBoton: string, valores: readonly V[], nombres: Readonly<Record<V, string>>, elegida: V | null, con: (v: V | null) => Filtros) => [
    { valor: CUALQUIERA, texto: cualquiera, enElBoton },
    ...valores.flatMap((v) => {
      const n = conSusMusculos(conSuClase(dichos, con(v)), filtros).length;
      return n > 0 || v === elegida ? [{ valor: v as string, texto: nombres[v], detalle: enEjercicios(n) }] : [];
    }),
  ];
  const elegida = <V extends string>(valores: readonly V[], v: string): V | null => valores.find((x) => x === v) ?? null;
  const tarjetas = (cuales: readonly Ejercicio[]) => (
    <ul className="be-ejercicios be-ejercicios--en-la-lista">
      {cuales.map((e) => (
        <Tarjeta key={e.exerciseId} token={token} sesionPerdida={sesionPerdida} ejercicio={e} ficha={fichas.ficha(e.exerciseId)} favorito={favoritos.cuales ? favoritos.cuales.has(e.exerciseId) : null} marcando={favoritos.enCurso.has(e.exerciseId)} alMarcar={favoritos.alternar} alAbrir={alAbrir} alMirar={mirar} />
      ))}
    </ul>
  );
  /** Una parte que no se pudo leer: ni cuántos hay, ni que no hay ninguno. El porqué lo dice el aviso de arriba. */
  const sinLeer = (de: Filtros['de']): boolean => (de === 'favoritos' && !favoritos.cuales) || (de === 'tuyos' && !tuyosLeidos);
  const titulo = nadaSeLlamaAsi ? `Nada se llama «${buscado}»` : ((sinLeer(filtros.de) ? SIN_LEER[filtros.de] : null) ?? tituloDeLaLista(lista.length, filtros));
  const vacia = !leyendo && !seBuscaOtroNombre && !sinLeer(filtros.de) && seVen.length === 0;
  const deEsaParte = (de: Filtros['de']) => todos.filter((e) => esDe(e, de, marcados)).length;

  return (
    <div className="be-por-musculo">
      <aside className="be-por-musculo__mapa" aria-label="Por músculo">
        <CuerpoQueSeToca
          niveles={papeles ? nivelesDe(papeles) : niveles}
          elegidas={papeles ? NINGUNA : elegidas}
          senalada={senalada}
          alSenalar={setSenalada}
          alTocar={tocar}
          seToca={seToca}
          dice={(z) => (leyendo ? (nombreDeZona(z) ?? '') : `${nombreDeZona(z)} · ${numero(cuantosDe(z))}`)}
        />
        <Pastillas
          etiqueta="Músculos: con más de uno, quedan los que trabajan todos"
          opciones={[
            ...ZONAS_MUSCULARES.map((z) => {
              const n = cuantosDe(z.zoneId);
              return {
                valor: z.zoneId as string,
                texto: z.name,
                dice: leyendo ? POR_VENIR : numero(n),
                deQue: leyendo ? undefined : n === 1 ? 'ejercicio' : 'ejercicios',
                apagada: !seToca(z.zoneId),
                encendida: papeles ? (papeles.principales.includes(z.zoneId) ? ('principal' as const) : papeles.acompanan.includes(z.zoneId) ? ('acompana' as const) : ('no' as const)) : undefined,
              };
            }),
            ...(sinCargar.length > 0 || filtros.sinCargar
              ? [{ valor: SIN_CARGAR, texto: 'Sin músculos cargados', dice: numero(sinCargar.length), deQue: 'ejercicios', falta: true, encendida: elMirado ? (papeles && papeles.principales.length + papeles.acompanan.length === 0 ? ('principal' as const) : ('no' as const)) : undefined }]
              : []),
          ]}
          elegidas={filtros.sinCargar ? [SIN_CARGAR] : filtros.musculos}
          alTocar={(v) => (v === SIN_CARGAR ? alFiltrar(alternarSinCargar(filtros)) : tocar(v))}
          alSenalar={(v) => setSenalada(v === SIN_CARGAR ? null : v)}
          senalada={senalada}
          className="be-por-musculo__lista"
        />
      </aside>

      <section className="be-por-musculo__encontrados" aria-labelledby="titulo-de-la-lista">
        <div className="be-filtros be-filtros--juntos">
          <Segmento etiqueta="De quién" valor={filtros.de} opciones={DE_QUIEN.map((o) => ({ ...o, cuantas: leyendo || sinLeer(o.valor) ? null : deEsaParte(o.valor) }))} alElegir={(de) => alFiltrar({ ...filtros, de })} />
          <Buscar etiqueta="Buscar un ejercicio" ayuda="Sentadilla, remo, espalda…" texto={texto} alEscribir={setTexto} />
        </div>
        <div className="be-filtros be-filtros--juntos be-filtros--de-clase">
          <Desplegable
            etiqueta="Con qué se hace"
            valor={filtros.equipo ?? CUALQUIERA}
            className={puesto(filtros.equipo)}
            opciones={opciones('Cualquier equipo', 'Equipo', EQUIPAMIENTOS, NOMBRE_DEL_EQUIPAMIENTO, filtros.equipo, (equipo) => ({ ...filtros, equipo }))}
            alElegir={(v) => alFiltrar({ ...filtros, equipo: elegida(EQUIPAMIENTOS, v) })}
          />
          <Desplegable
            etiqueta="Movimiento"
            valor={filtros.movimiento ?? CUALQUIERA}
            className={puesto(filtros.movimiento)}
            opciones={opciones('Cualquier movimiento', 'Movimiento', PATRONES_DE_MOVIMIENTO, NOMBRE_DEL_PATRON, filtros.movimiento, (movimiento) => ({ ...filtros, movimiento }))}
            alElegir={(v) => alFiltrar({ ...filtros, movimiento: elegida(PATRONES_DE_MOVIMIENTO, v) })}
          />
          <Desplegable
            etiqueta="Articulaciones que mueve"
            valor={filtros.articulaciones ?? CUALQUIERA}
            className={puesto(filtros.articulaciones)}
            opciones={opciones('Una o varias', 'Articulaciones', ARTICULACIONES, NOMBRE_DE_LAS_ARTICULACIONES, filtros.articulaciones, (articulaciones) => ({ ...filtros, articulaciones }))}
            alElegir={(v) => alFiltrar({ ...filtros, articulaciones: elegida(ARTICULACIONES, v) })}
          />
        </div>
        <div className="be-encontrados__cabeza">
          <h2 id="titulo-de-la-lista" tabIndex={-1}>
            {leyendo ? 'Leyendo los ejercicios…' : titulo}
          </h2>
          {hayFiltros(filtros) ? (
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => alFiltrar({ ...SIN_FILTROS, de: filtros.de })}>
              Limpiar filtros
            </button>
          ) : null}
        </div>
        <p className="visualmente-oculto" role="status">
          {leyendo ? '' : titulo}
        </p>
        {nadaSeLlamaAsi && lista.length > 0 ? <p className="be-nota">Puede tener otro nombre en BE. Esto es lo que más se parece:</p> : null}
        {nadaSeLlamaAsi && otroNombre.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(otroNombre.lectura.motivo, 'los que tienen otro nombre')} reintentar={otroNombre.releer} /> : null}
        {fichas.estado === 'falla' ? <Falla texto={textoDelPorQue(fichas.motivo ?? 'OTRO', 'las fotos')} reintentar={fichas.releer} /> : null}
        {leyendo || (seBuscaOtroNombre && seVen.length === 0) ? <EjerciciosQueVienen cuantos={10} className="be-ejercicios--en-la-lista" /> : null}
        {seVen.length > 0 ? tarjetas(seVen) : null}
        {siguen > 0 ? (
          <button type="button" className="be-boton be-boton--secundario be-ver-mas" onClick={() => setVisto({ que: queSeVe, cuantos: hasta + DE_A, delGrupo })}>
            Ver {numero(siguen)} más
          </button>
        ) : null}
        {vacia ? (deEsaParte(filtros.de) === 0 && !buscado ? siNoHay(filtros.de) : <p className="be-vacio">{hayFiltros(filtros) ? 'Ninguno cumple con todo. Soltá un músculo o un filtro.' : 'Probá con otra palabra, o con un músculo del cuerpo.'}</p>) : null}

        {delGrupoSeVen.length > 0 ? (
          <section className="be-aparte-del-grupo" aria-labelledby="titulo-del-grupo">
            <h3 id="titulo-del-grupo" tabIndex={-1}>
              {numero(aparte.ejercicios.length)} de {aparte.deQue}, sin músculos cargados
            </h3>
            <p className="be-nota">Por eso no entran en la cuenta: todavía no se sabe si trabajan lo que elegiste.</p>
            {tarjetas(delGrupoSeVen)}
            {siguenDelGrupo > 0 ? (
              <button type="button" className="be-boton be-boton--secundario be-ver-mas" onClick={() => setVisto({ que: queSeVe, cuantos: hasta, delGrupo: delGrupo + DE_A })}>
                Ver {numero(siguenDelGrupo)} más
              </button>
            ) : null}
          </section>
        ) : null}
      </section>
    </div>
  );
}

/** El ejercicio por el que se pasa. Al salir de uno espera un momento: si se entra en otro, el cuerpo cambia una sola vez. */
function useMirado() {
  const [mirado, setMirado] = useState<string | null>(null);
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const mirar = useCallback((exerciseId: string | null) => {
    clearTimeout(espera.current);
    if (exerciseId) setMirado(exerciseId);
    else espera.current = setTimeout(() => setMirado(null), PARA_VOLVER);
  }, []);
  useEffect(() => () => clearTimeout(espera.current), []);
  return { mirado, mirar };
}

const DE_QUIEN_ES = { BE: null, TUYO: 'Tuyo', OTRO: 'De un colega', WGER: 'De wger' } as const;

const Tarjeta = memo(function Tarjeta({
  token,
  sesionPerdida,
  ejercicio: e,
  ficha,
  favorito,
  marcando,
  alMarcar,
  alAbrir,
  alMirar,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  ejercicio: Ejercicio;
  ficha: FichaVisualDeEjercicio | null | undefined;
  favorito: boolean | null;
  marcando: boolean;
  alMarcar: (e: Ejercicio) => void;
  alAbrir: (exerciseId: string) => void;
  alMirar: (exerciseId: string | null) => void;
}) {
  const marca = e.available ? DE_QUIEN_ES[e.de] : 'Retirado';
  return (
    <li className="be-ejercicio" onPointerEnter={() => alMirar(e.exerciseId)} onPointerLeave={() => alMirar(null)} onFocus={(ev) => (ev.target.matches(':focus-visible') ? alMirar(e.exerciseId) : undefined)} onBlur={() => alMirar(null)}>
      <button type="button" className="be-ejercicio__abrir" aria-haspopup="dialog" onClick={() => alAbrir(e.exerciseId)}>
        <LoDelEjercicio token={token} sesionPerdida={sesionPerdida} ejercicio={{ name: e.name, muscleZones: ficha?.muscleZones ?? e.muscleZones }} ficha={ficha} />
        {marca ? <span className="be-ejercicio__de">{marca}</span> : null}
      </button>
      {favorito === null || !e.available ? null : (
        <button type="button" className="be-favorito" aria-pressed={favorito} aria-label={`Favorito: ${e.name}`} {...siNoEspera(marcando, () => alMarcar(e))}>
          <Estrella tamano={17} />
        </button>
      )}
    </li>
  );
});
