'use client';

/**
 * Agregar a tus habituales. Cada cosa del catálogo es un interruptor: tocarla la suma, tocarla otra vez la saca, y la ventana
 * queda abierta para seguir.
 * - **Los ejercicios** se leen enteros una vez y se buscan acá, por nombre, músculo o equipo; los que en BE también se llaman de
 *   otra manera los trae ella, igual que en «Ejercicios» (`encontrar`). Se ven de a doce: cada foto nueva es un acceso que cuenta
 *   para el límite de lecturas.
 * - **Los alimentos** son miles: los busca la API mientras se escribe, como en el editor de un plan. Antes de buscar se proponen
 *   los de tus comidas habituales.
 */
import {
  GRUPOS_MUSCULARES,
  iconoDelAlimento,
  NOMBRE_DEL_GRUPO_MUSCULAR,
  numero,
  origenEnElCatalogo,
  type EjercicioDeCatalogo,
  type EjercicioEncontrado,
  type ElementoDeCatalogo,
  type ElementoEncontrado,
  type GrupoMuscular,
} from '@be/domain';
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Icono } from '../../../../components/icono';
import { api } from '../../../../lib/api';
import { dia } from '../../../../lib/formato';
import { mensajeDeFallo } from '../../../../lib/intento';
import { hayQueBuscar, PAUSA_DEL_BUSCADOR } from '../../../pro/advisees/nutrition/opcion-en-un-cuadro';
import { COPY_CATALOGO_EN_LA_SESION } from '../../../pro/advisees/training/catalogo-en-la-sesion';
import { useElCatalogo } from '../../datos/catalogo';
import type { LosAlimentos } from '../../datos/comidas';
import { useLosQueEncuentraBe } from '../../datos/ejercicios';
import type { LoMarcado } from '../../datos/habituales';
import { useLosEjercicios } from '../../datos/plantillas';
import { textoDelPorQue, type SesionPerdida } from '../../datos/usar-estante';
import { encontrar } from '../../ejercicios/lectura';
import { Buscar } from '../../piezas/buscar';
import { conElOtroNombre } from '../../piezas/como-se-busca';
import { Falla } from '../../piezas/falla';
import { Segmento } from '../../piezas/segmento';
import { siNoEspera } from '../../piezas/si-no-espera';
import { usePausa } from '../../piezas/usar-pausa';
import { Ventana } from '../../piezas/ventana';
import { LoQueTrae } from './alimentos';
import { EjerciciosQueVienen, LoDelEjercicio } from './ejercicios';
import { conSuNombre, porSuNombrePrimero } from './lectura';

interface Agregar<V> {
  readonly token: string;
  readonly sesionPerdida: SesionPerdida;
  readonly marcado: LoMarcado<V>;
  readonly alCerrar: () => void;
}

/** Marca lo que no estaba y saca lo que estaba; si no se pudo, lo dice con su nombre. */
function useInterruptor<V extends { readonly name: string }>(marcado: LoMarcado<V>, claveDe: (v: V) => string) {
  const [error, setError] = useState<string | null>(null);
  const { lectura } = marcado;
  const marcadas = useMemo(() => new Set(lectura.tipo === 'lista' ? lectura.valor.map(claveDe) : []), [lectura, claveDe]);
  const tocar = async (v: V) => {
    setError(null);
    const r = await (marcadas.has(claveDe(v)) ? marcado.quitar(v) : marcado.agregar(v));
    if (r && 'noSePudo' in r) setError(conSuNombre(v.name, r.noSePudo));
  };
  return { marcadas, tocar, falla: error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null };
}

/** El campo donde se busca y, al lado, cuántos hay. */
function Buscador({ etiqueta, ayuda, campo, texto, alEscribir, cuantos, children }: { etiqueta: string; ayuda: string; campo: RefObject<HTMLInputElement | null>; texto: string; alEscribir: (t: string) => void; cuantos: string; children?: ReactNode }) {
  return (
    <div className="be-agregar__busca">
      <Buscar etiqueta={etiqueta} ayuda={ayuda} referencia={campo} texto={texto} alEscribir={alEscribir} />
      {children}
      <p className="be-nota" role="status">
        {cuantos}
      </p>
    </div>
  );
}

const Marca = ({ puesta }: { puesta: boolean }) => (
  <span className="be-marca-de-habitual" aria-hidden="true">
    <Icono nombre={puesta ? 'tilde' : 'mas'} tamano={18} />
  </span>
);

// ─── Los ejercicios ───────────────────────────────────────────────────────────────────────────

const DE_A = 12;
const GRUPOS: readonly { readonly valor: GrupoMuscular | 'todos'; readonly texto: string }[] = [{ valor: 'todos', texto: 'Todos' }, ...GRUPOS_MUSCULARES.map((g) => ({ valor: g, texto: NOMBRE_DEL_GRUPO_MUSCULAR[g] }))];
const claveDelEjercicio = (e: EjercicioDeCatalogo): string => e.exerciseId;
const NINGUNO: readonly EjercicioEncontrado[] = [];
const TODOS_SIRVEN = (): boolean => true;

/** El catálogo con su buscador: se marca tocando. Lo que se hace con lo marcado lo decide quien lo abre. */
export function CatalogoParaMarcar({
  token,
  sesionPerdida,
  campo,
  marcadas,
  ocupadas,
  alTocar,
  cuales = TODOS_SIRVEN,
  falla = null,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  campo: RefObject<HTMLInputElement | null>;
  /** Por su `exerciseId`. */
  marcadas: ReadonlySet<string>;
  /** Las que se están guardando: no se tocan hasta que BE conteste. */
  ocupadas?: ReadonlySet<string>;
  alTocar: (e: EjercicioEncontrado) => void;
  /** Cuáles se ofrecen, si no son todos. Estable: si cambia, la lista se arma de nuevo. */
  cuales?: (e: EjercicioEncontrado) => boolean;
  falla?: ReactNode;
}) {
  const [texto, setTexto] = useState('');
  const [grupo, setGrupo] = useState<GrupoMuscular | 'todos'>('todos');
  const buscado = usePausa(texto, PAUSA_DEL_BUSCADOR).trim();
  const { lectura, releer } = useElCatalogo(token, sesionPerdida);
  const catalogo = lectura.tipo === 'lista' ? lectura.valor : null;
  const deBe = useLosQueEncuentraBe(token, catalogo && hayQueBuscar(buscado) ? buscado : null, sesionPerdida);
  const posibles = useMemo(() => (catalogo?.ejercicios ?? NINGUNO).filter(cuales), [catalogo, cuales]);
  const buscando = hayQueBuscar(buscado) && deBe.lectura.tipo === 'cargando';
  const contesto = hayQueBuscar(buscado) && deBe.lectura.tipo === 'lista' ? deBe.lectura.valor : NINGUNO;
  const sinRespuesta = hayQueBuscar(buscado) && deBe.lectura.tipo === 'falla' ? deBe.lectura.motivo : null;
  /** Todavía no se puede decir que no hay ninguno: BE no contestó, o no se le pudo preguntar. */
  const noSeSabe = buscando || sinRespuesta !== null;
  const { encontrados, sonParecidos } = useMemo(() => {
    const r = encontrar(posibles, buscado, contesto.filter(cuales));
    const deSuGrupo = r.encontrados.filter((e) => grupo === 'todos' || e.classification?.muscleGroup === grupo);
    return { encontrados: porSuNombrePrimero(deSuGrupo, r.sonParecidos ? '' : buscado), sonParecidos: r.sonParecidos };
  }, [posibles, cuales, buscado, contesto, grupo]);
  // Al cambiar lo que se busca se vuelve a los primeros doce.
  const filtro = `${grupo}|${buscado}`;
  const [visto, setVisto] = useState({ filtro, cuantos: DE_A });
  const cuantos = visto.filtro === filtro ? visto.cuantos : DE_A;
  const seVen = useMemo(() => encontrados.slice(0, cuantos), [encontrados, cuantos]);
  const fichas = useLosEjercicios(token, useMemo(() => seVen.map(claveDelEjercicio), [seVen]), sesionPerdida);
  const total = posibles.length;
  const faltan = encontrados.length - seVen.length;
  const cuantosHay = encontrados.length === total ? `${numero(total)} ejercicios` : `${numero(encontrados.length)} de ${numero(total)} ejercicios`;
  /** Se marca el del catálogo: el otro nombre es de esta búsqueda. */
  const elDelCatalogo = (e: EjercicioEncontrado): EjercicioEncontrado => catalogo?.ejercicios.find((x) => x.exerciseId === e.exerciseId) ?? e;

  return (
    <>
      <Buscador
        etiqueta="Buscar un ejercicio"
        ayuda="Buscar por ejercicio, músculo o equipo"
        campo={campo}
        texto={texto}
        alEscribir={setTexto}
        cuantos={!catalogo || (noSeSabe && encontrados.length === 0) ? '' : sonParecidos && encontrados.length > 0 ? `Nada se llama «${buscado}». Esto es lo que más se le parece.` : cuantosHay}
      >
        <Segmento etiqueta="Qué grupo muscular" valor={grupo} opciones={GRUPOS} alElegir={setGrupo} />
      </Buscador>
      {falla}
      {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'el catálogo')} reintentar={releer} /> : null}
      {seVen.length > 0 && fichas.estado === 'falla' ? <Falla texto={textoDelPorQue(fichas.motivo ?? 'OTRO', 'las fotos')} reintentar={fichas.releer} /> : null}
      {catalogo && !catalogo.completo ? <Falla texto={COPY_CATALOGO_EN_LA_SESION.incompleto(total)} reintentar={() => releer(true)} /> : null}
      {sinRespuesta ? <Falla texto={textoDelPorQue(sinRespuesta, 'los que tienen otro nombre')} reintentar={deBe.releer} /> : null}
      {lectura.tipo === 'cargando' || (buscando && encontrados.length === 0) ? <EjerciciosQueVienen cuantos={DE_A} /> : null}
      {catalogo && !noSeSabe && encontrados.length === 0 ? <p className="be-vacio">Ningún ejercicio coincide. Probá con otra palabra o con otro grupo.</p> : null}
      {seVen.length > 0 ? (
        <ul className="be-ejercicios">
          {seVen.map((e) => (
            <li key={e.exerciseId} className="be-ejercicio">
              <button type="button" className="be-ejercicio__abrir" aria-pressed={marcadas.has(e.exerciseId)} {...siNoEspera(ocupadas?.has(e.exerciseId) ?? false, () => alTocar(elDelCatalogo(e)))}>
                <LoDelEjercicio token={token} sesionPerdida={sesionPerdida} ejercicio={e} ficha={fichas.ficha(e.exerciseId)} />
                <Marca puesta={marcadas.has(e.exerciseId)} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {faltan > 0 ? (
        <button type="button" className="be-boton be-boton--secundario be-ver-mas" onClick={() => setVisto({ filtro, cuantos: cuantos + DE_A })}>
          Ver {numero(Math.min(DE_A, faltan))} más
        </button>
      ) : null}
    </>
  );
}

export function AgregarEjercicios({ token, sesionPerdida, marcado, alCerrar }: Agregar<EjercicioDeCatalogo>) {
  const campo = useRef<HTMLInputElement>(null);
  const { marcadas, tocar, falla } = useInterruptor(marcado, claveDelEjercicio);
  return (
    <Ventana titulo="Agregar ejercicios" bajada="Tocá los que más usás: quedan en «Favoritos» para cualquier plan." ancho="grande" enfocar={campo} alCerrar={alCerrar}>
      <CatalogoParaMarcar token={token} sesionPerdida={sesionPerdida} campo={campo} marcadas={marcadas} ocupadas={marcado.enCurso} alTocar={(e) => void tocar(e)} falla={falla} />
    </Ventana>
  );
}

// ─── Los alimentos ────────────────────────────────────────────────────────────────────────────

const claveDelAlimento = (a: ElementoDeCatalogo): string => a.catalogItemId;
/** Lo que se dice abajo del buscador: qué falta escribir, o cuántos aparecieron. */
function cuantosHay(b: Busqueda, n: number): string {
  if (b.tipo === 'quieta') return 'Escribí al menos dos letras para buscar en todo el catálogo.';
  if (b.tipo === 'buscando') return 'Buscando…';
  if (b.tipo === 'falla' || n === 0) return '';
  return b.hayMas ? `Los primeros ${numero(n)}: seguí escribiendo para encontrar el que buscás.` : `${numero(n)} con «${b.texto}»`;
}
type Busqueda = { readonly tipo: 'quieta' } | { readonly tipo: 'buscando' } | { readonly tipo: 'lista'; readonly texto: string; readonly alimentos: readonly ElementoEncontrado[]; readonly hayMas: boolean } | { readonly tipo: 'falla'; readonly motivo: string };

/** Cuántos se proponen antes de buscar. */
const SE_PROPONEN = 12;

export function AgregarAlimentos({ token, sesionPerdida, marcado, alimentos, deTusComidas, alCerrar }: Agregar<ElementoDeCatalogo> & { alimentos: LosAlimentos; deTusComidas: readonly string[] }) {
  const campo = useRef<HTMLInputElement>(null);
  const [texto, setTexto] = useState('');
  const [vez, setVez] = useState(0);
  const [busqueda, setBusqueda] = useState<Busqueda>({ tipo: 'quieta' });
  const buscado = usePausa(texto.trim(), PAUSA_DEL_BUSCADOR);
  const { marcadas, tocar, falla } = useInterruptor(marcado, claveDelAlimento);
  // Se eligen al abrir: marcar uno no lo saca de abajo del dedo.
  const [propuestos] = useState(() => deTusComidas.filter((id) => !marcadas.has(id)));
  useEffect(() => {
    if (!hayQueBuscar(buscado)) return setBusqueda({ tipo: 'quieta' });
    let vigente = true;
    // Lo que se había encontrado queda a la vista hasta que llega lo nuevo.
    setBusqueda((b) => (b.tipo === 'lista' ? b : { tipo: 'buscando' }));
    void api.buscarEnCatalogo(token, buscado).then((r) => {
      if (!vigente || sesionPerdida(r)) return;
      setBusqueda(r.ok ? { tipo: 'lista', texto: buscado, alimentos: r.datos.data, hayMas: r.datos.page.hasMore } : { tipo: 'falla', motivo: mensajeDeFallo(r) });
    });
    return () => {
      vigente = false;
    };
  }, [buscado, vez, token, sesionPerdida]);
  const seProponen = (id: string): readonly ElementoEncontrado[] => {
    const a = alimentos.delCatalogo(id);
    return a?.available && !a.retired ? [a] : [];
  };
  const deEntrada = busqueda.tipo === 'quieta' ? propuestos.flatMap(seProponen).slice(0, SE_PROPONEN) : [];
  const hay = busqueda.tipo === 'lista' ? busqueda.alimentos : deEntrada;

  return (
    <Ventana titulo="Agregar alimentos" bajada="Tocá los que más usás: salen primero cuando buscás uno para un plan." ancho="grande" enfocar={campo} alCerrar={alCerrar}>
      <Buscador
        etiqueta="Buscar un alimento"
        ayuda="Buscar un alimento"
        campo={campo}
        texto={texto}
        alEscribir={setTexto}
        cuantos={cuantosHay(busqueda, hay.length)}
      />
      {falla}
      {busqueda.tipo === 'falla' ? <Falla texto={busqueda.motivo} reintentar={() => setVez((v) => v + 1)} /> : null}
      {busqueda.tipo === 'lista' && hay.length === 0 ? <p className="be-vacio">No encontramos ninguno con «{busqueda.texto}».</p> : null}
      {deEntrada.length > 0 ? <h3 className="be-agregar__de-donde">De tus comidas habituales</h3> : null}
      {hay.length > 0 ? (
        <ul className="be-alimentos be-alimentos--para-elegir">
          {hay.map((a) => (
            <li key={a.catalogItemId}>
              <button type="button" aria-pressed={marcadas.has(a.catalogItemId)} {...siNoEspera(marcado.enCurso.has(a.catalogItemId), () => void tocar(a))}>
                <LoQueTrae nombre={conElOtroNombre(a.name, a.matchedAlternativeName)} composicion={a.composition} icono={iconoDelAlimento(a.foodGroup)} origen={origenEnElCatalogo(a, dia).breve} />
                <Marca puesta={marcadas.has(a.catalogItemId)} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </Ventana>
  );
}
