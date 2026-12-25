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
 * - **Lo que se busca y lo que no se pudo leer** se dicen como en todas las listas (`piezas/encontrados.ts`).
 */
import {
  ARTICULACIONES,
  EQUIPAMIENTOS,
  GRUPOS_MUSCULARES,
  NOMBRE_DE_LAS_ARTICULACIONES,
  NOMBRE_DEL_EQUIPAMIENTO,
  NOMBRE_DEL_GRUPO_MUSCULAR,
  NOMBRE_DEL_PATRON,
  nombreDeZona,
  numero,
  PATRONES_DE_MOVIMIENTO,
  ZONAS_MUSCULARES,
  type FichaVisualDeEjercicio,
} from '@be/domain';
import { memo, useMemo, useState, type ReactNode } from 'react';
import { useLosQueEncuentraBe } from '../datos/ejercicios';
import { useLosEjercicios } from '../datos/plantillas';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { Buscar } from '../piezas/buscar';
import { CuerpoQueSeToca } from '../piezas/cuerpo-que-se-toca';
import { Desplegable } from '../piezas/desplegable';
import { Estrella } from '../piezas/dibujos';
import { comoSeDice, seEspera, type LoQueHay } from '../piezas/encontrados';
import { Falla } from '../piezas/falla';
import { Pastillas } from '../piezas/pastillas';
import { Segmento } from '../piezas/segmento';
import { siNoEspera } from '../piezas/si-no-espera';
import { SiNoHay } from '../piezas/si-no-hay';
import { useLoEscrito } from '../piezas/usar-lo-escrito';
import { useMirado } from '../piezas/usar-mirado';
import { EjerciciosQueVienen, LoDelEjercicio } from '../plantillas/habituales/ejercicios';
import { porPapel } from '../plantillas/habituales/lectura';
import { nivelesDe } from '../plantillas/lamina';
import {
  alternarMusculo,
  claseEnCorto,
  alternarSinCargar,
  conSuClase,
  conSusMusculos,
  cuantosPorMusculo,
  cuantosSeVen,
  DE_QUIEN,
  delGrupoSinCargar,
  encontrar,
  enEjercicios,
  esDe,
  hayFiltros,
  hrefDeEjercicios,
  nivelesDelMapa,
  SIN_FILTROS,
  sinMusculosCargados,
  tituloDeLaLista,
  type Ejercicio,
  type Filtros,
  type LoQueEncontroBe,
} from './lectura';

/** Los que se ven sin pedir más: cada foto nueva es un acceso que cuenta para el límite de lecturas. */
const DE_A = 24;
const DEL_GRUPO = 8;
const SIN_CARGAR = 'sin-cargar';
const CUALQUIERA = 'cualquiera';
const NINGUNA: ReadonlySet<string> = new Set();
const NADA: LoQueEncontroBe = [];
/** Cómo se llama cada parte, si no se pudo leer y no se sabe cuántos tiene. */
const SIN_LEER: Readonly<Record<Filtros['de'], string>> = { todos: 'Los ejercicios', favoritos: 'Tus favoritos', tuyos: 'Tus ejercicios', be: 'Los de BE' };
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
  leido,
  tuyosLeidos,
  filtros,
  alFiltrar,
  favoritos,
  alAbrir,
  siNoHay,
  siNoSeLeyo,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  todos: readonly Ejercicio[];
  leyendo: boolean;
  /** Cuánto del catálogo se pudo leer. Con `nada`, lo que se ve son los tuyos. */
  leido: 'todo' | 'parte' | 'nada';
  /** Si se pudo leer tu lista: el catálogo trae los tuyos que se pueden usar, y no los retirados. */
  tuyosLeidos: boolean;
  filtros: Filtros;
  /** Qué cambia de lo elegido. */
  alFiltrar: (cambio: (f: Filtros) => Filtros) => void;
  favoritos: MarcarFavorito;
  alAbrir: (exerciseId: string) => void;
  /** Qué se dice en una parte que está vacía de por sí: sin favoritos, sin propios. */
  siNoHay: (de: Filtros['de']) => ReactNode;
  /** Qué se dice en una que no se pudo leer, si hay algo más que el aviso de arriba. */
  siNoSeLeyo: (de: Filtros['de']) => ReactNode;
}) {
  const [senalada, setSenalada] = useState<string | null>(null);
  const marcados = favoritos.cuales ?? NINGUNA;

  const { texto, setTexto, buscado, paraPreguntar, loQueContesto } = useLoEscrito(leyendo);
  const deBe = useLosQueEncuentraBe(token, paraPreguntar, sesionPerdida);
  const { preguntando, sinRespuesta, contesto } = loQueContesto(deBe.lectura, NADA);
  const { encontrados, sonParecidos } = useMemo(() => encontrar(todos, buscado, contesto), [todos, buscado, contesto]);

  // De lo más ancho a lo más angosto: qué dice y de quién es, su clase, sus músculos.
  const dichos = useMemo(() => encontrados.filter((e) => esDe(e, filtros.de, marcados)), [encontrados, filtros.de, marcados]);
  const deSuClase = useMemo(() => conSuClase(dichos, filtros), [dichos, filtros]);
  const lista = useMemo(() => conSusMusculos(deSuClase, filtros, sonParecidos ? '' : buscado), [deSuClase, filtros, sonParecidos, buscado]);
  const cuantos = useMemo(() => cuantosPorMusculo(deSuClase, filtros.musculos), [deSuClase, filtros.musculos]);
  const sinCargar = useMemo(() => deSuClase.filter(sinMusculosCargados), [deSuClase]);
  const aparte = useMemo(() => delGrupoSinCargar(sinCargar, filtros.musculos), [sinCargar, filtros.musculos]);
  const { mirado, mirar } = useMirado(useMemo(() => new Set([...lista, ...aparte.ejercicios].map((e) => e.exerciseId)), [lista, aparte]));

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
    if (z && seToca(z)) alFiltrar((f) => alternarMusculo(f, z));
  };
  const cuantosDe = (zona: string) => new Map<string, number>(cuantos).get(zona) ?? 0;
  const seToca = (zona: string) => cuantosDe(zona) > 0 || elegidas.has(zona);
  const cuantosCon = (f: Filtros) => {
    const n = conSusMusculos(conSuClase(dichos, f), f).length;
    return { n, dice: numero(n), seOye: enEjercicios(n) };
  };
  /** Cada opción con los que quedarían si se la elige. Las que no llevan a ninguno no se ofrecen. */
  const opciones = <V extends string>(cualquiera: string, enElBoton: string, valores: readonly V[], nombres: Readonly<Record<V, string>>, elegida: V | null, con: (v: V | null) => Filtros) => [
    { valor: CUALQUIERA, texto: cualquiera, enElBoton, cuantos: cuantosCon(con(null)) },
    ...valores.flatMap((v) => {
      const cuantos = cuantosCon(con(v));
      return cuantos.n > 0 || v === elegida ? [{ valor: v as string, texto: nombres[v], cuantos }] : [];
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
  /** Una parte que no se pudo leer: ni cuántos hay, ni que no hay ninguno. */
  const sinLeer = (de: Filtros['de']): boolean => (de === 'tuyos' ? !tuyosLeidos : (de === 'favoritos' && !favoritos.cuales) || leido === 'nada');
  /** De lo que se leyó por la mitad se sabe cuántos hay al menos. De los favoritos, ni eso: pueden ser de los que faltan. */
  const cuantasHay = (de: Filtros['de']): number | null => (leyendo || sinLeer(de) || (leido === 'parte' && de === 'favoritos') ? null : todos.filter((e) => esDe(e, de, marcados)).length);
  const hay: LoQueHay = {
    buscado,
    leyendo,
    preguntando,
    sinRespuesta: sinRespuesta !== null,
    sonParecidos,
    leido: sinLeer(filtros.de) ? 'nada' : filtros.de === 'tuyos' ? 'todo' : leido,
    quedan: lista.length,
    sinFiltros: dichos.length,
    enTodos: filtros.de === 'todos' ? null : encontrados.filter((e) => esDe(e, 'todos', marcados)).length,
  };
  const { titulo, hayParecidos, seOye } = comoSeDice(hay, { cuenta: tituloDeLaLista(lista.length, filtros, buscado), laParte: SIN_LEER[filtros.de], enCuantos: enEjercicios });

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
          alTocar={(v) => (v === SIN_CARGAR ? alFiltrar(alternarSinCargar) : tocar(v))}
          alSenalar={(v) => setSenalada(v === SIN_CARGAR ? null : v)}
          senalada={senalada}
          className="be-por-musculo__lista"
        />
      </aside>

      <section className="be-por-musculo__encontrados" aria-labelledby="titulo-de-la-lista">
        <div className="be-filtros be-filtros--juntos">
          <Segmento etiqueta="De quién" valor={filtros.de} opciones={DE_QUIEN.map((o) => ({ ...o, cuantas: cuantasHay(o.valor), alMenos: leido === 'parte' && o.valor !== 'tuyos' }))} alElegir={(de) => alFiltrar((f) => ({ ...f, de }))} />
          <Buscar etiqueta="Buscar un ejercicio" ayuda="Sentadilla, remo, espalda…" texto={texto} alEscribir={setTexto} />
        </div>
        <div className="be-filtros be-filtros--juntos be-filtros--de-clase">
          <Desplegable
            etiqueta="Grupo muscular"
            valor={filtros.grupo ?? CUALQUIERA}
            className={puesto(filtros.grupo)}
            opciones={opciones('Cualquier grupo', 'Grupo', GRUPOS_MUSCULARES, NOMBRE_DEL_GRUPO_MUSCULAR, filtros.grupo, (grupo) => ({ ...filtros, grupo }))}
            alElegir={(v) => alFiltrar((f) => ({ ...f, grupo: elegida(GRUPOS_MUSCULARES, v) }))}
          />
          <Desplegable
            etiqueta="Con qué se hace"
            valor={filtros.equipo ?? CUALQUIERA}
            className={puesto(filtros.equipo)}
            opciones={opciones('Cualquier equipo', 'Equipo', EQUIPAMIENTOS, NOMBRE_DEL_EQUIPAMIENTO, filtros.equipo, (equipo) => ({ ...filtros, equipo }))}
            alElegir={(v) => alFiltrar((f) => ({ ...f, equipo: elegida(EQUIPAMIENTOS, v) }))}
          />
          <Desplegable
            etiqueta="Movimiento"
            valor={filtros.movimiento ?? CUALQUIERA}
            className={puesto(filtros.movimiento)}
            opciones={opciones('Cualquier movimiento', 'Movimiento', PATRONES_DE_MOVIMIENTO, NOMBRE_DEL_PATRON, filtros.movimiento, (movimiento) => ({ ...filtros, movimiento }))}
            alElegir={(v) => alFiltrar((f) => ({ ...f, movimiento: elegida(PATRONES_DE_MOVIMIENTO, v) }))}
          />
          <Desplegable
            etiqueta="Articulaciones que mueve"
            valor={filtros.articulaciones ?? CUALQUIERA}
            className={puesto(filtros.articulaciones)}
            opciones={opciones('Una o varias', 'Articulaciones', ARTICULACIONES, NOMBRE_DE_LAS_ARTICULACIONES, filtros.articulaciones, (articulaciones) => ({ ...filtros, articulaciones }))}
            alElegir={(v) => alFiltrar((f) => ({ ...f, articulaciones: elegida(ARTICULACIONES, v) }))}
          />
        </div>
        <div className="be-encontrados__cabeza">
          <h2 id="titulo-de-la-lista" tabIndex={-1}>
            {leyendo ? 'Leyendo los ejercicios…' : titulo}
          </h2>
          {hayFiltros(filtros) ? (
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => alFiltrar((f) => ({ ...SIN_FILTROS, de: f.de }))}>
              Limpiar filtros
            </button>
          ) : null}
        </div>
        <p className="visualmente-oculto" role="status">
          {seOye}
        </p>
        {hayParecidos ? <p className="be-nota">Esto es lo que más se le parece:</p> : null}
        {sinRespuesta ? <Falla texto={textoDelPorQue(sinRespuesta, 'los que tienen otro nombre')} reintentar={deBe.releer} /> : null}
        {fichas.estado === 'falla' ? <Falla texto={textoDelPorQue(fichas.motivo ?? 'OTRO', 'las fotos')} reintentar={fichas.releer} /> : null}
        {leyendo || seEspera(hay) ? <EjerciciosQueVienen cuantos={10} className="be-ejercicios--en-la-lista" /> : null}
        {seVen.length > 0 ? tarjetas(seVen) : null}
        {siguen > 0 ? (
          <button type="button" className="be-boton be-boton--secundario be-ver-mas" onClick={() => setVisto({ que: queSeVe, cuantos: hasta + DE_A, delGrupo })}>
            Ver {numero(siguen)} más
          </button>
        ) : null}
        <SiNoHay hay={hay} enCuantos={enEjercicios} siEstaVacia={siNoHay(filtros.de)} siNoSeLeyo={siNoSeLeyo(filtros.de)} alVerTodos={() => alFiltrar(() => SIN_FILTROS)} />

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
        <LoDelEjercicio token={token} sesionPerdida={sesionPerdida} ejercicio={{ name: e.name, muscleZones: ficha?.muscleZones ?? e.muscleZones }} ficha={ficha} clase={claseEnCorto(e)} />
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
