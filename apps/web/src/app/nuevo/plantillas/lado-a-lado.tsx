'use client';

/**
 * Una al lado de la otra: dos plantillas, o una con el plan que alguien hace hoy.
 * - Se compara **una semana de cada una**: si tiene varias fases, se elige cuál, y del plan de una persona se parte de la
 *   fase en la que está hoy.
 * - Dice quién tiene más y cuánto; nunca cuál conviene (`comparacion.ts`).
 */
import { COMO_SE_ESTIMA_LA_DURACION, type PlantillaDeBeApi, type ResumenDePlantillaDeEntrenamiento } from '@be/domain';
import { useMemo, useState, type ReactNode } from 'react';
import { ExplicacionAPedido } from '../../../components/explicacion-a-pedido';
import { hoyEnBuenosAires } from '../../../lib/fecha-en-palabras';
import { useLosMovimientos } from '../datos/catalogo';
import { usePersonasDelArea, usePlanDeHoy } from '../datos/personas';
import { useDetalleDeLaPlantilla, useLosEjercicios, type SesionPerdida } from '../datos/plantillas';
import { textoDelPorQue } from '../datos/usar-estante';
import { Cuerpo } from '../piezas/cuerpo';
import { Desplegable, type OpcionDelDesplegable } from '../piezas/desplegable';
import { Falla } from '../piezas/falla';
import { FotoDelEjercicio } from '../piezas/foto';
import { EscalaDeBarras } from '../piezas/matriz';
import { sinAbrirConElPunto } from '../piezas/nombre-largo';
import { NO_HAY_NADIE } from '../piezas/personas';
import { CaraACara } from '../piezas/vs';
import { Mariposa, TiemposDeLaSemana } from './instrumentos';
import { caraACara, ejerciciosDeLasDos, loQueTiene, seriesPorGrupo, seriesPorMovimiento, seriesPorRepeticiones, type EjercicioDeLaLista } from './comparacion';
import { ejerciciosDe, leerPlan, leerPlantilla, leerPlantillaDeBe, semanaDeHoy, semanaDeLaTapa, type PlantillaLeida, type SemanaLeida } from './lectura';
import { nivelesDelCuerpo } from './tapa';

// ─── Un lado ──────────────────────────────────────────────────────────────────────────────────

/** Lo que se puede poner de un lado, por su clave: `t:` una tuya, `be:` una de BE, `p:` el plan de hoy de una persona. */
export interface LoQueSePuedeComparar {
  readonly tuyas: readonly ResumenDePlantillaDeEntrenamiento[];
  readonly deBe: readonly PlantillaDeBeApi[];
}
export type UnLado =
  | { readonly tipo: 'cargando'; readonly nombre: string }
  | { readonly tipo: 'falla'; readonly nombre: string; readonly texto: string; readonly reintentar: () => void }
  | { readonly tipo: 'sin-nada'; readonly nombre: string; readonly texto: string }
  | { readonly tipo: 'lista'; readonly nombre: string; readonly leida: PlantillaLeida; readonly semana: SemanaLeida; readonly elegirSemana: (clave: string) => void };

/** Lee lo elegido para un lado, sea lo que sea. */
function useUnLado(token: string, sesionPerdida: SesionPerdida, clave: string, hay: LoQueSePuedeComparar, personas: readonly { readonly id: string; readonly nombre: string }[], leyendo: boolean): UnLado {
  const tuya = clave.startsWith('t:') ? (hay.tuyas.find((p) => p.templateId === clave.slice(2)) ?? null) : null;
  const deBe = clave.startsWith('be:') ? (hay.deBe.find((p) => p.key === clave.slice(3)) ?? null) : null;
  const persona = clave.startsWith('p:') ? (personas.find((p) => p.id === clave.slice(2)) ?? null) : null;
  const detalle = useDetalleDeLaPlantilla(token, tuya, sesionPerdida);
  const plan = usePlanDeHoy(token, persona?.id ?? null, sesionPerdida);
  // La fase elegida, de lo que está elegido: al cambiar de plantilla se vuelve a la primera.
  const [fase, setFase] = useState<{ readonly de: string; readonly clave: string } | null>(null);
  return useMemo((): UnLado => {
    const listo = (nombre: string, leida: PlantillaLeida, primera: SemanaLeida | null): UnLado => {
      const semana = (fase?.de === clave ? leida.semanas.find((s) => s.clave === fase.clave) : undefined) ?? primera;
      if (!semana || semana.sesiones.length === 0) return { tipo: 'sin-nada', nombre, texto: 'Todavía no tiene sesiones.' };
      return { tipo: 'lista', nombre, leida, semana, elegirSemana: (c) => setFase({ de: clave, clave: c }) };
    };
    if (deBe) {
      const leida = leerPlantillaDeBe(deBe);
      return listo(deBe.name, leida, semanaDeLaTapa(leida));
    }
    if (tuya) {
      if (detalle.lectura.tipo === 'cargando') return { tipo: 'cargando', nombre: tuya.name };
      if (detalle.lectura.tipo === 'falla') return { tipo: 'falla', nombre: tuya.name, texto: `No se pudo leer «${tuya.name}».`, reintentar: detalle.releer };
      const leida = leerPlantilla(detalle.lectura.valor);
      return listo(tuya.name, leida, semanaDeLaTapa(leida));
    }
    if (persona) {
      const nombre = `${persona.nombre}, hoy`;
      if (plan.lectura.tipo === 'cargando') return { tipo: 'cargando', nombre };
      if (plan.lectura.tipo === 'falla') return { tipo: 'falla', nombre, texto: `No se pudo leer el plan de ${persona.nombre}.`, reintentar: plan.releer };
      const { vigente } = plan.lectura.valor;
      if (!vigente) return { tipo: 'sin-nada', nombre, texto: `${persona.nombre} todavía no tiene un plan de entrenamiento activo.` };
      const leido = leerPlan(vigente);
      return listo(nombre, leido, semanaDeHoy(vigente, leido, hoyEnBuenosAires()));
    }
    if (clave.startsWith('p:') && leyendo) return { tipo: 'cargando', nombre: '' };
    return { tipo: 'sin-nada', nombre: '', texto: 'Elegí qué comparar.' };
  }, [clave, tuya, deBe, persona, leyendo, detalle, plan, fase]);
}

// ─── Elegir ───────────────────────────────────────────────────────────────────────────────────

/** Los dos lados, con sus opciones. `fijo`: uno de los dos no se elige (la plantilla que se está mirando). */
export function LadoALado({
  token,
  identidadId,
  sesionPerdida,
  hay,
  a,
  b,
  alElegir,
  fijo = null,
  titulo,
  bajada,
  soloPersonas = false,
  haceFalta,
}: {
  token: string;
  identidadId: string;
  sesionPerdida: SesionPerdida;
  hay: LoQueSePuedeComparar;
  a: string | null;
  b: string | null;
  alElegir: (lado: 'a' | 'b', clave: string) => void;
  fijo?: 'a' | 'b' | null;
  titulo: string;
  bajada: string;
  /** Del otro lado va solo el plan de una persona. */
  soloPersonas?: boolean;
  /** Si ya está por verse: antes no se piden las personas. */
  haceFalta: boolean;
}) {
  const { lectura: personas, releer } = usePersonasDelArea('ENTRENAMIENTO', token, identidadId, sesionPerdida, haceFalta);
  const lista = personas.tipo === 'lista' ? personas.valor : SIN_PERSONAS;
  const leyendo = personas.tipo === 'cargando';
  const ladoA = useUnLado(token, sesionPerdida, a ?? '', hay, lista, leyendo);
  const ladoB = useUnLado(token, sesionPerdida, b ?? '', hay, lista, leyendo);
  const opciones = useMemo<OpcionDelDesplegable<string>[]>(
    () => [
      ...(soloPersonas ? [] : hay.tuyas.map((p) => ({ valor: `t:${p.templateId}`, texto: p.name, grupo: 'Tuyas' }))),
      ...(soloPersonas ? [] : hay.deBe.map((p) => ({ valor: `be:${p.key}`, texto: p.name, grupo: 'De BE' }))),
      ...lista.map((p) => ({ valor: `p:${p.id}`, texto: p.nombre, grupo: 'Lo que hace hoy' })),
    ],
    [hay, lista, soloPersonas],
  );
  /** No hay a quién elegir: se dice, en vez de dejar un desplegable vacío. */
  const sinNadie = soloPersonas && !leyendo && lista.length === 0;
  const elegir = (lado: 'a' | 'b', clave: string | null, etiqueta: string) =>
    fijo === lado || sinNadie ? null : <Desplegable etiqueta={etiqueta} valor={clave} opciones={opciones} alElegir={(v) => alElegir(lado, v)} sinElegir={!soloPersonas ? 'Elegí una' : leyendo ? 'Leyendo…' : 'Elegí a quién'} deshabilitado={opciones.length === 0} />;
  return (
    <section className="be-seccion" aria-label={titulo}>
      <div className="be-seccion__cabeza">
        <div>
          <h2>{titulo}</h2>
          <p className="be-nota">{bajada}</p>
        </div>
        <div className="be-seccion__acciones">
          {elegir('a', a, soloPersonas ? 'Con el plan de quién' : 'La primera')}
          {elegir('b', b, soloPersonas ? 'Con el plan de quién' : 'La segunda')}
        </div>
      </div>
      {personas.tipo === 'falla' && personas.motivo !== 'SIN_AREA' ? <Falla texto={textoDelPorQue(personas.motivo, 'las personas que acompañás')} reintentar={releer} /> : null}
      {sinNadie ? (
        personas.tipo === 'lista' ? <p className="be-vacio">{NO_HAY_NADIE.ENTRENAMIENTO}</p> : null
      ) : a && b ? (
        <LasDos token={token} sesionPerdida={sesionPerdida} a={ladoA} b={ladoB} haceFalta={haceFalta} />
      ) : (
        <p className="be-vacio">{soloPersonas ? 'Elegí a alguien y se ve qué suma, qué saca y cuánto tiempo lleva.' : 'Elegí dos y se ven una al lado de la otra.'}</p>
      )}
    </section>
  );
}
const SIN_PERSONAS: readonly { readonly id: string; readonly nombre: string }[] = [];

// ─── Las dos ──────────────────────────────────────────────────────────────────────────────────

interface UnaLectura {
  readonly nombre: string;
  readonly leida: PlantillaLeida;
  /** Con qué fase se empieza. */
  readonly primera: SemanaLeida | null;
}
/** Dos que ya están leídas: dos versiones del plan de alguien. De cada una se elige la fase. */
export function DosLecturas({ token, sesionPerdida, a, b }: { token: string; sesionPerdida: SesionPerdida; a: UnaLectura; b: UnaLectura }) {
  const [faseA, setFaseA] = useState<string | null>(null);
  const [faseB, setFaseB] = useState<string | null>(null);
  const ladoA = useMemo(() => elLado(a, faseA, setFaseA), [a, faseA]);
  const ladoB = useMemo(() => elLado(b, faseB, setFaseB), [b, faseB]);
  return <LasDos token={token} sesionPerdida={sesionPerdida} a={ladoA} b={ladoB} haceFalta />;
}
function elLado({ nombre, leida, primera }: UnaLectura, fase: string | null, elegirSemana: (clave: string) => void): UnLado {
  const semana = leida.semanas.find((s) => s.clave === fase) ?? primera;
  return !semana || semana.sesiones.length === 0 ? { tipo: 'sin-nada', nombre, texto: `${nombre}: no tiene sesiones.` } : { tipo: 'lista', nombre, leida, semana, elegirSemana };
}

function LasDos({ token, sesionPerdida, a, b, haceFalta }: { token: string; sesionPerdida: SesionPerdida; a: UnLado; b: UnLado; haceFalta: boolean }) {
  const ids = useMemo(() => ejerciciosDe([a, b].flatMap((l) => (l.tipo === 'lista' ? [l.leida] : []))), [a, b]);
  const ejercicios = useLosEjercicios(token, ids, sesionPerdida);
  const movimientos = useLosMovimientos(token, sesionPerdida, haceFalta);
  const cuentas = useMemo(() => {
    if (a.tipo !== 'lista' || b.tipo !== 'lista' || ejercicios.estado !== 'lista') return null;
    const [x, y] = [a.semana, b.semana];
    return {
      filas: caraACara(loQueTiene(x, ejercicios.zonas), loQueTiene(y, ejercicios.zonas)),
      grupos: seriesPorGrupo(x, y, ejercicios.zonas),
      repeticiones: seriesPorRepeticiones(x, y),
      movimientos: movimientos.deCada ? seriesPorMovimiento(x, y, movimientos.deCada) : null,
      lista: ejerciciosDeLasDos(x, y),
      niveles: [nivelesDelCuerpo(x, ejercicios.zonas), nivelesDelCuerpo(y, ejercicios.zonas)] as const,
    };
  }, [a, b, ejercicios, movimientos.deCada]);

  const queFalta = [a, b].flatMap((l, i) => (l.tipo === 'falla' ? [<Falla key={i} texto={l.texto} reintentar={l.reintentar} />] : l.tipo === 'sin-nada' ? [<p key={i} className="be-vacio">{l.texto}</p>] : []));
  if (queFalta.length > 0) return <>{queFalta}</>;
  if (ejercicios.estado === 'falla') return <Falla texto="No se pudieron leer los músculos de los ejercicios." reintentar={ejercicios.releer} />;
  if (!cuentas || a.tipo !== 'lista' || b.tipo !== 'lista') return <EsperaDeLaComparacion />;
  // Una tuya puede llamarse igual que la de BE de la que salió: ahí cada una dice de quién es.
  const [nombreA, nombreB] = a.nombre === b.nombre ? [conDeQuienEs(a), conDeQuienEs(b)] : [a.nombre, b.nombre];
  const nombres = [nombreA, nombreB] as const;
  const foto = (exerciseId: string | null) => <FotoDelEjercicio token={token} sesionPerdida={sesionPerdida} ficha={ejercicios.ficha(exerciseId)} />;
  return (
    <>
      <div className="be-vs-caja">
        <div className="be-vs">
          <Cuerpo niveles={cuentas.niveles[0]} />
          <CaraACara que={`${nombreA} al lado de ${nombreB}`} cabezas={[<QueSeMira key="a" lado={a} nombre={nombreA} />, <QueSeMira key="b" lado={b} nombre={nombreB} />]} filas={cuentas.filas} />
          <Cuerpo niveles={cuentas.niveles[1]} />
        </div>
      </div>
      <section className="be-seccion">
        <h2>Cuánto tiempo lleva la semana</h2>
        <div className="be-nota be-con-pregunta">
          Lleno, el tiempo de trabajo; más suave, el de descanso. Es una estimación.
          <ExplicacionAPedido nombre="Cómo se estima el tiempo" como="div" lugar="esquina" conCartel={false}>
            <p className="nota">{COMO_SE_ESTIMA_LA_DURACION}</p>
          </ExplicacionAPedido>
        </div>
        <TiemposDeLaSemana semanas={[{ clave: 'a', nombre: nombreA, semana: a.semana }, { clave: 'b', nombre: nombreB, semana: b.semana }]} />
      </section>
      <div className="be-seccion be-de-a-dos">
        <section>
          <h2>Qué músculos trabaja</h2>
          <p className="be-nota">Series por semana.</p>
          <EscalaDeBarras />
          <Mariposa que="Series por semana de cada grupo muscular" nombres={nombres} filas={cuentas.grupos} />
        </section>
        <div>
          <section>
            <h2>Cómo son las series</h2>
            <p className="be-nota">Cuántas, según sus repeticiones. Un rango cuenta por su punto medio.</p>
            <Mariposa que="Series según cuántas repeticiones llevan" nombres={nombres} filas={cuentas.repeticiones} />
          </section>
          {cuentas.movimientos || movimientos.motivo ? (
            <section>
              <h2>Qué movimientos tiene</h2>
              {cuentas.movimientos ? (
                <>
                  <p className="be-nota">Series por semana de cada uno.</p>
                  <Mariposa que="Series por semana de cada movimiento" nombres={nombres} filas={cuentas.movimientos} />
                </>
              ) : movimientos.motivo ? (
                <Falla texto={textoDelPorQue(movimientos.motivo, 'qué movimiento es cada ejercicio')} reintentar={movimientos.releer} />
              ) : null}
            </section>
          ) : null}
        </div>
      </div>
      <section className="be-seccion">
        <h2>Con qué ejercicios</h2>
        <p className="be-nota">{cuentas.lista.enLasDos.length === 0 ? 'No comparten ninguno.' : `Comparten ${cuentas.lista.enLasDos.length}.`}</p>
        <div className="be-tres-listas">
          <ListaDeEjercicios titulo={`Solo ${nombreA}`} lista={cuentas.lista.soloA} foto={foto} />
          <ListaDeEjercicios titulo="En las dos" lista={cuentas.lista.enLasDos} foto={foto} />
          <ListaDeEjercicios titulo={`Solo ${nombreB}`} lista={cuentas.lista.soloB} foto={foto} />
        </div>
      </section>
    </>
  );
}

function ListaDeEjercicios({ titulo, lista, foto }: { titulo: string; lista: readonly EjercicioDeLaLista[]; foto: (exerciseId: string | null) => ReactNode }) {
  return (
    <section>
      <h3>
        {titulo} <small>{lista.length}</small>
      </h3>
      {lista.length === 0 ? <p className="be-nota">Ninguno.</p> : null}
      <ul>
        {lista.map((e) => (
          <li key={e.clave}>
            {foto(e.exerciseId)}
            {e.nombre}
          </li>
        ))}
      </ul>
    </section>
  );
}

type LadoListo = Extract<UnLado, { tipo: 'lista' }>;
const conDeQuienEs = ({ nombre, leida }: LadoListo): string => `${nombre} (${leida.de === 'BE' ? 'de BE' : 'tuya'})`;
/** El nombre y, si tiene varias fases, cuál se mira. */
function QueSeMira({ lado, nombre }: { lado: LadoListo; nombre: string }) {
  return (
    <>
      {sinAbrirConElPunto(nombre)}
      {lado.leida.semanas.length > 1 ? <Desplegable className="be-desplegable--chico" etiqueta={`Qué fase de ${nombre}`} valor={lado.semana.clave} opciones={lado.leida.semanas.map((s) => ({ valor: s.clave, texto: s.nombre }))} alElegir={lado.elegirSemana} /> : null}
    </>
  );
}

function EsperaDeLaComparacion() {
  return (
    <div className="be-vs-caja" aria-busy="true">
      <div className="be-vs">
        <Cuerpo niveles={new Map()} className="be-cuerpo--espera" />
        <div className="be-vs__espera" role="status">
          <span className="visualmente-oculto">Leyendo…</span>
          {Array.from({ length: 8 }, (_, i) => (
            <i key={i} className="be-espera" aria-hidden="true" />
          ))}
        </div>
        <Cuerpo niveles={new Map()} className="be-cuerpo--espera" />
      </div>
    </div>
  );
}
