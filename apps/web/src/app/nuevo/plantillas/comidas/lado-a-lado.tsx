'use client';

/**
 * Un día de cada una, lado a lado: dos plantillas, o una con el plan de comidas que alguien tiene hoy.
 * - **La misma escala en todos los dibujos:** lo que se ve más alto es más.
 * - Si tienen varios días distintos, se elige cuál se mira de cada una.
 * - **Con una persona de un lado,** se marca su objetivo y cuál queda más cerca. Entre dos plantillas, o dos personas, no hay
 *   contra qué: solo quién tiene más (`comparacion.ts`).
 */
import type { ResumenDePlantillaNutricional } from '@be/domain';
import { useMemo, useState, type ReactNode } from 'react';
import { useDetalleDeComidas, useLosAlimentos, useObjetivoDeComidas, usePlanDeComidasDeHoy } from '../../datos/comidas';
import { usePersonasDelArea } from '../../datos/personas';
import { textoDelPorQue, type SesionPerdida } from '../../datos/usar-estante';
import { Desplegable, type OpcionDelDesplegable } from '../../piezas/desplegable';
import { Falla } from '../../piezas/falla';
import { sinAbrirConElPunto } from '../../piezas/nombre-largo';
import { NO_HAY_NADIE } from '../../piezas/personas';
import { Segmento } from '../../piezas/segmento';
import { useMirar } from '../../piezas/usar-mirar';
import { CaraACara } from '../../piezas/vs';
import { caminoEnLasDos, caraACaraDeComidas, comidasDeLasDos, diferenciaDicha, filasPorComida, type FilaPorComida, type ParDeComidas, type Tramo } from './comparacion';
import { useFotosDeLosPlatos } from './fotos';
import { DosTramos, PanelesDeDias, PanelesDeDiferencias, PlatosDeUnLado, type LineaDelPanel, type PanelDeDias } from './instrumentos';
import {
  alimentosDe,
  conSuUnidad,
  diaDeLaTapa,
  enEnteros,
  leerPlanDeComidas,
  leerPlantillaDeComidas,
  MACROS,
  nutrientesDe,
  porQueNoSuma,
  queFaltaParaSumar,
  QUE_SE_MIRA,
  rangoCortito,
  TONO,
  UNIDAD_DEL_NUTRIENTE,
  type ComidasLeidas,
  type DiaLeido,
  type Nutriente,
  type QueSeMira,
} from './lectura';

// ─── Un lado ──────────────────────────────────────────────────────────────────────────────────

/** Lo que se puede poner de un lado, por su clave: `c:` una plantilla tuya, `p:` el plan de hoy de una persona. */
export interface LoQueSePuedeComparar {
  readonly tuyas: readonly ResumenDePlantillaNutricional[];
}
type UnLado =
  | { readonly tipo: 'cargando'; readonly nombre: string }
  | { readonly tipo: 'falla'; readonly nombre: string; readonly texto: string; readonly reintentar: () => void }
  | { readonly tipo: 'sin-nada'; readonly nombre: string; readonly texto: string }
  | LadoListo;
interface LadoListo {
  readonly tipo: 'lista';
  readonly nombre: string;
  readonly leida: ComidasLeidas;
  readonly dia: DiaLeido;
  readonly elegirDia: (clave: string) => void;
}

function useUnLado(token: string, sesionPerdida: SesionPerdida, clave: string, hay: LoQueSePuedeComparar, personas: readonly { readonly id: string; readonly nombre: string }[], leyendo: boolean): UnLado {
  const tuya = clave.startsWith('c:') ? (hay.tuyas.find((p) => p.templateId === clave.slice(2)) ?? null) : null;
  const persona = clave.startsWith('p:') ? (personas.find((p) => p.id === clave.slice(2)) ?? null) : null;
  const detalle = useDetalleDeComidas(token, tuya, sesionPerdida);
  const abierta = detalle.lectura.tipo === 'lista' ? detalle.lectura.valor : null;
  const alimentos = useLosAlimentos(token, useMemo(() => (abierta ? alimentosDe(abierta) : []), [abierta]), sesionPerdida);
  const plan = usePlanDeComidasDeHoy(token, persona?.id ?? null, sesionPerdida);
  // El día elegido, de lo que está elegido: al cambiar de plantilla se vuelve al primero.
  const [elegido, setElegido] = useState<{ readonly de: string; readonly clave: string } | null>(null);
  return useMemo((): UnLado => {
    const listo = (nombre: string, leida: ComidasLeidas): UnLado => {
      const dia = (elegido?.de === clave ? leida.dias.find((d) => d.clave === elegido.clave) : undefined) ?? diaDeLaTapa(leida);
      if (!dia || dia.comidas.length === 0) return { tipo: 'sin-nada', nombre, texto: 'Todavía no tiene comidas.' };
      return { tipo: 'lista', nombre, leida, dia, elegirDia: (c) => setElegido({ de: clave, clave: c }) };
    };
    if (tuya) {
      if (detalle.lectura.tipo === 'falla') return { tipo: 'falla', nombre: tuya.name, texto: `No se pudo leer «${tuya.name}».`, reintentar: detalle.releer };
      if (alimentos.estado === 'falla') return { tipo: 'falla', nombre: tuya.name, texto: `No se pudo leer lo que trae cada alimento de «${tuya.name}».`, reintentar: alimentos.releer };
      return abierta && alimentos.estado === 'lista' ? listo(tuya.name, leerPlantillaDeComidas(abierta, alimentos.delCatalogo)) : { tipo: 'cargando', nombre: tuya.name };
    }
    if (persona) {
      const nombre = `${persona.nombre}, hoy`;
      if (plan.lectura.tipo === 'cargando') return { tipo: 'cargando', nombre };
      if (plan.lectura.tipo === 'falla') return { tipo: 'falla', nombre, texto: `No se pudo leer el plan de ${persona.nombre}.`, reintentar: plan.releer };
      const { vigente } = plan.lectura.valor;
      return vigente ? listo(nombre, leerPlanDeComidas(vigente.plan, vigente.estimacion)) : { tipo: 'sin-nada', nombre, texto: `${persona.nombre} todavía no tiene un plan de comidas activo.` };
    }
    if (clave.startsWith('p:') && leyendo) return { tipo: 'cargando', nombre: '' };
    return { tipo: 'sin-nada', nombre: '', texto: 'Elegí qué comparar.' };
  }, [clave, tuya, persona, leyendo, detalle, abierta, alimentos, plan, elegido]);
}

// ─── Elegir ───────────────────────────────────────────────────────────────────────────────────

/** Los dos lados, con sus opciones. `fijo`: uno de los dos no se elige (la plantilla que se está mirando). */
export function LadoALadoDeComidas({
  token,
  identidadId,
  sesionPerdida,
  hay,
  a,
  b,
  alElegir,
  fijo = null,
  mira,
  alMirar,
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
  mira: QueSeMira;
  alMirar: (q: QueSeMira) => void;
  titulo: string;
  bajada: string;
  /** Del otro lado va solo el plan de una persona. */
  soloPersonas?: boolean;
  /** Si ya está por verse: antes no se piden las personas. */
  haceFalta: boolean;
}) {
  const { lectura: personas, releer } = usePersonasDelArea('NUTRICION', token, identidadId, sesionPerdida, haceFalta);
  const lista = personas.tipo === 'lista' ? personas.valor : SIN_PERSONAS;
  const leyendo = personas.tipo === 'cargando';
  const ladoA = useUnLado(token, sesionPerdida, a ?? '', hay, lista, leyendo);
  const ladoB = useUnLado(token, sesionPerdida, b ?? '', hay, lista, leyendo);
  // Con una sola persona hay un objetivo contra el que mirar; con dos, cada una tiene el suyo.
  const deQuien = [a, b].filter((x) => x?.startsWith('p:'));
  const suObjetivo = useObjetivoDeComidas(token, deQuien.length === 1 ? deQuien[0]!.slice(2) : null, sesionPerdida);
  const objetivo = deQuien.length === 1 && suObjetivo.lectura.tipo === 'lista' ? suObjetivo.lectura.valor : null;
  const opciones = useMemo<OpcionDelDesplegable<string>[]>(
    () => [...(soloPersonas ? [] : hay.tuyas.map((p) => ({ valor: `c:${p.templateId}`, texto: p.name, grupo: 'Tuyas' }))), ...lista.map((p) => ({ valor: `p:${p.id}`, texto: p.nombre, grupo: 'Lo que come hoy' }))],
    [hay, lista, soloPersonas],
  );
  /** No hay contra qué: ni otra plantilla ni nadie. Se dice, en vez de dejar un desplegable vacío. */
  const sinOtra = !leyendo && opciones.length < (soloPersonas ? 1 : 2);
  // Cada lado con su color, que es el de su línea en el dibujo: elegir y la leyenda son lo mismo.
  const deUnLado = (lado: 'a' | 'b', clave: string | null, leido: UnLado, etiqueta: string) =>
    sinOtra || (fijo === lado && !(a && b)) ? null : (
      <div className="be-lado-del-vs" data-tono={lado}>
        {fijo === lado ? (
          <strong className="be-con-raya">Esta plantilla</strong>
        ) : (
          <Desplegable etiqueta={etiqueta} valor={clave} opciones={opciones} alElegir={(v) => alElegir(lado, v)} sinElegir={!soloPersonas ? 'Elegí una' : leyendo ? 'Leyendo…' : 'Elegí a quién'} deshabilitado={opciones.length === 0} icono={clave ? <i className="be-raya" aria-hidden="true" /> : undefined} />
        )}
        {leido.tipo === 'lista' ? <QueDia lado={leido} /> : null}
      </div>
    );
  return (
    <section className="be-seccion" aria-label={titulo}>
      <div className="be-seccion__cabeza">
        <div>
          <h2>{titulo}</h2>
          <p className="be-nota">{bajada}</p>
        </div>
        <div className="be-seccion__acciones">
          {deUnLado('a', a, ladoA, soloPersonas ? 'Con el plan de quién' : 'La primera')}
          {deUnLado('b', b, ladoB, soloPersonas ? 'Con el plan de quién' : 'La segunda')}
        </div>
      </div>
      {personas.tipo === 'falla' && personas.motivo !== 'SIN_AREA' ? <Falla texto={textoDelPorQue(personas.motivo, 'las personas que acompañás')} reintentar={releer} /> : null}
      {deQuien.length === 1 && suObjetivo.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(suObjetivo.lectura.motivo, 'su objetivo')} reintentar={suObjetivo.releer} /> : null}
      {sinOtra ? (
        personas.tipo === 'lista' ? <p className="be-vacio">{soloPersonas ? NO_HAY_NADIE.NUTRICION : 'Tenés una sola en uso y todavía no acompañás la alimentación de nadie. Con otra plantilla, se ven una al lado de la otra.'}</p> : null
      ) : a && b ? (
        <LasDos token={token} sesionPerdida={sesionPerdida} a={ladoA} b={ladoB} mira={mira} alMirar={alMirar} objetivo={objetivo} />
      ) : (
        <p className="be-vacio">{soloPersonas ? 'Elegí a alguien y se ve cuánto da su día de hoy y cuánto daría con esta plantilla.' : 'Elegí dos y se ven una al lado de la otra.'}</p>
      )}
    </section>
  );
}
const SIN_PERSONAS: readonly { readonly id: string; readonly nombre: string }[] = [];

// ─── Las dos ──────────────────────────────────────────────────────────────────────────────────

type Vista = 'juntas' | 'lado-a-lado' | 'diferencia';
const VISTAS: readonly { readonly valor: Vista; readonly texto: string }[] = [
  { valor: 'juntas', texto: 'Juntas' },
  { valor: 'lado-a-lado', texto: 'Lado a lado' },
  { valor: 'diferencia', texto: 'La diferencia' },
];
type ObjetivoLeido = Extract<ReturnType<typeof useObjetivoDeComidas>['lectura'], { tipo: 'lista' }>['valor'];

function LasDos({ a, b, ...resto }: { token: string; sesionPerdida: SesionPerdida; a: UnLado; b: UnLado; mira: QueSeMira; alMirar: (q: QueSeMira) => void; objetivo: ObjetivoLeido }) {
  const queFalta = [a, b].flatMap((l, i) => (l.tipo === 'falla' ? [<Falla key={i} texto={l.texto} reintentar={l.reintentar} />] : l.tipo === 'sin-nada' ? [<p key={i} className="be-vacio">{l.texto}</p>] : []));
  if (queFalta.length > 0) return <>{queFalta}</>;
  if (a.tipo !== 'lista' || b.tipo !== 'lista') return <EsperaDeLaComparacion />;
  return <DosDias {...resto} a={a} b={b} />;
}

/** Dos planes o plantillas ya leídos, con un día de cada uno. */
export function DosLecturas({ a, b, ...resto }: { token: string; sesionPerdida: SesionPerdida; a: LoLeido; b: LoLeido; mira: QueSeMira; alMirar: (q: QueSeMira) => void; objetivo: ObjetivoLeido }) {
  const [diaA, setDiaA] = useState<string | null>(null);
  const [diaB, setDiaB] = useState<string | null>(null);
  const [ladoA, ladoB] = [elLado(a, diaA, setDiaA), elLado(b, diaB, setDiaB)];
  return (
    <>
      <div className="be-plan__cuales">
        {[ladoA, ladoB].map((l, i) => (l.tipo === 'lista' ? <QueDia key={i} lado={l} /> : null))}
      </div>
      <LasDos {...resto} a={ladoA} b={ladoB} />
    </>
  );
}
interface LoLeido {
  readonly nombre: string;
  readonly leida: ComidasLeidas;
}
function elLado({ nombre, leida }: LoLeido, elegido: string | null, elegirDia: (clave: string) => void): UnLado {
  const dia = leida.dias.find((d) => d.clave === elegido) ?? diaDeLaTapa(leida);
  return dia && dia.comidas.length > 0 ? { tipo: 'lista', nombre, leida, dia, elegirDia } : { tipo: 'sin-nada', nombre, texto: `${nombre}: todavía no tiene comidas.` };
}

/** «v. 4», al lado del número: el nombre entero no entra, y está arriba con su color. Lo que no es una versión se distingue por ese color. */
function enCorto(nombre: string): string | undefined {
  const n = /^Versión (\d+)$/.exec(nombre)?.[1];
  return n && `v.\u00a0${n}`;
}
const nombreDe = (n: Nutriente): string => MACROS.find((m) => m.nutriente === n)?.nombre ?? 'Calorías';

function DosDias({ token, sesionPerdida, a, b, mira, alMirar, objetivo }: { token: string; sesionPerdida: SesionPerdida; a: LadoListo; b: LadoListo; mira: QueSeMira; alMirar: (q: QueSeMira) => void; objetivo: ObjetivoLeido }) {
  const [vista, setVista] = useState<Vista>('juntas');
  const mirar = useMirar();
  const foto = useFotosDeLosPlatos(
    token,
    sesionPerdida,
    useMemo(() => [a.dia, b.dia], [a.dia, b.dia]),
  );
  const pares = useMemo(() => comidasDeLasDos(a.dia, b.dia), [a.dia, b.dia]);
  const nutrientes = nutrientesDe(mira);
  const faltan = [a, b].filter((l) => porQueNoSuma(l.dia) !== null);
  // Lo mirado es de estas comidas: si cambió lo que se compara, no queda nada mirado.
  const mirada = pares.some((p) => p.clave === mirar.mirado) ? mirar.mirado : null;
  const tope = Math.max(1, ...pares.flatMap((p) => [p.a, p.b].flatMap((c) => (c ? c.opciones.map((o) => Number(o.total[nutrientes[0]].exacto ?? 0)) : []))));
  const platos = (
    <div className="be-comparar__platos">
      <p className="be-nota">{faltan.length > 0 ? 'Lo que ofrece cada comida, primero.' : 'Pasá por una comida para ver sus platos. Un toque la deja fija.'}</p>
      <div>
        {([a, b] as const).map((l, i) => (
          <PlatosDeUnLado key={i} nombre={l.nombre} tono={i === 0 ? 'a' : 'b'} comidas={pares.map((p) => ({ clave: p.clave, nombre: p.nombre, comida: i === 0 ? p.a : p.b }))} mirada={faltan.length > 0 ? null : mirada} mira={mira} tope={tope} foto={foto} />
        ))}
      </div>
    </div>
  );
  return (
    <>
      <div className="be-comparar__controles">
        <Segmento etiqueta="Qué se compara" valor={mira} opciones={QUE_SE_MIRA} alElegir={alMirar} />
        <Segmento etiqueta="Cómo se ven" valor={vista} opciones={VISTAS} alElegir={setVista} />
      </div>
      {faltan.length > 0 ? (
        <>
          <div className="be-aparte">
            <p>
              <strong>No se pueden comparar las calorías.</strong> {faltan.map(porQueNoTiene).join(' ')}
            </p>
          </div>
          {platos}
        </>
      ) : (
        <>
          <div className="be-comparar">
            <div>
              <Dibujo a={a} b={b} pares={pares} nutrientes={nutrientes} vista={vista} mirar={mirar} objetivo={objetivo} />
              {nutrientes.length === 1 ? <TablaPorComida a={a} b={b} pares={pares} n={nutrientes[0]} /> : <TablaDeLosMacros a={a} b={b} pares={pares} />}
            </div>
            {platos}
          </div>
          <div className="be-vs-caja">
            <CaraACara que={`${a.nombre} al lado de ${b.nombre}`} cabezas={[sinAbrirConElPunto(a.nombre), sinAbrirConElPunto(b.nombre)]} filas={caraACaraDeComidas(a.dia, b.dia, objetivo?.porDia ?? null, objetivo?.peso ?? null)} />
            {objetivo && objetivo.peso === null ? <p className="be-nota">Sin su peso no se sabe cuántas proteínas son por kilo.</p> : null}
          </div>
        </>
      )}
    </>
  );
}

function porQueNoTiene(l: LadoListo): string {
  const falta = porQueNoSuma(l.dia);
  return falta?.tipo === 'falta' ? `En «${l.nombre}»: ${queFaltaParaSumar(falta.rango.faltan).replace(/^\p{Lu}/u, (m) => m.toLowerCase())}` : `«${l.nombre}» no tiene cantidades.`;
}


/** El día que se mira de una, si tiene varios. */
function QueDia({ lado }: { lado: LadoListo }) {
  const dias = lado.leida.dias.filter((d) => d.comidas.length > 0);
  if (dias.length < 2) return null;
  return <Desplegable className="be-desplegable--chico" etiqueta={`Qué día de ${lado.nombre}`} valor={lado.dia.clave} opciones={dias.map((d) => ({ valor: d.clave, texto: d.nombre }))} alElegir={lado.elegirDia} />;
}

// ─── El dibujo ────────────────────────────────────────────────────────────────────────────────

function Dibujo({ a, b, pares, nutrientes, vista, mirar, objetivo }: { a: LadoListo; b: LadoListo; pares: readonly ParDeComidas[]; nutrientes: readonly Nutriente[]; vista: Vista; mirar: ReturnType<typeof useMirar>; objetivo: ObjetivoLeido }) {
  if (vista === 'diferencia') {
    const paneles = nutrientes.map((n) => {
      const { comidas, dia } = filasPorComida(a.dia, b.dia, pares, n);
      const barras = comidas.map((f) => ({ clave: f.clave, nombre: f.nombre, valor: f.diferencia ?? 0, dice: diferenciaDicha(f.diferencia, n) }));
      return { clave: n, titulo: nutrientes.length > 1 ? nombreDe(n) : null, total: diferenciaDicha(dia.diferencia, n), tono: nutrientes.length > 1 ? TONO[n] : ('b' as const), barras };
    });
    return (
      <figure className="be-comparar__dibujo">
        <PanelesDeDiferencias comidas={pares} paneles={paneles} mirar={mirar} />
        <figcaption className="be-nota">Cuánto más o menos da «{b.nombre}» en cada comida, en promedio.</figcaption>
      </figure>
    );
  }
  const linea = (l: LadoListo, lado: 'a' | 'b', n: Nutriente, tono: LineaDelPanel['tono'], que?: string): LineaDelPanel[] => {
    const camino = caminoEnLasDos(pares, lado, n);
    return camino ? [{ clave: `${lado}-${n}`, tono, que, quien: vista === 'juntas' ? enCorto(l.nombre) : undefined, camino, total: que ? conSuUnidad(l.dia.promedio[n], n) : (enEnteros(l.dia.promedio[n]) ?? '—'), rango: rangoCortito(l.dia.rango[n]) ?? '—', unidad: UNIDAD_DEL_NUTRIENTE[n] }] : [];
  };
  const suObjetivo = (n: Nutriente): PanelDeDias['objetivo'] => {
    const valor = objetivo?.porDia[n] ?? null;
    return valor === null ? null : { valor, dice: enEnteros(String(valor)) ?? '' };
  };
  const paneles: PanelDeDias[] =
    vista === 'juntas'
      ? nutrientes.map((n) => ({ clave: n, titulo: nutrientes.length > 1 ? nombreDe(n) : null, lineas: [...linea(a, 'a', n, 'a'), ...linea(b, 'b', n, 'b')], objetivo: suObjetivo(n) }))
      : ([a, b] as const).map((l, i) => ({
          clave: i === 0 ? 'a' : 'b',
          titulo: l.nombre,
          lineas: nutrientes.flatMap((n) => (nutrientes.length > 1 ? linea(l, i === 0 ? 'a' : 'b', n, TONO[n], MACROS.find((m) => m.nutriente === n)?.corto) : linea(l, i === 0 ? 'a' : 'b', n, i === 0 ? 'a' : 'b'))),
          objetivo: nutrientes.length === 1 ? suObjetivo(nutrientes[0]) : null,
        }));
  return (
    <figure className="be-comparar__dibujo">
      <PanelesDeDias comidas={pares} paneles={paneles} mirar={mirar} />
      <figcaption className="visualmente-oculto">Cómo se va sumando el día con cada una. Los números están en las tablas de abajo.</figcaption>
    </figure>
  );
}

// ─── Los números ──────────────────────────────────────────────────────────────────────────────

const dichoDe = (t: FilaPorComida['a']): string => (t === 'no-la-tiene' ? 'no la tiene' : t === 'sin-dato' ? 'sin dato' : t.dice);
const paraDibujar = (t: FilaPorComida['a']): Tramo | null => (typeof t === 'string' ? null : t);

function TablaPorComida({ a, b, pares, n }: { a: LadoListo; b: LadoListo; pares: readonly ParDeComidas[]; n: Nutriente }) {
  const { comidas, dia, tope, topeDelDia } = filasPorComida(a.dia, b.dia, pares, n);
  return (
    <table className="be-tramos">
      <caption className="visualmente-oculto">De cuánto a cuánto va cada comida, según lo que elija</caption>
      <thead>
        <tr>
          <th scope="col">{n === 'energyKcal' ? 'En kcal' : 'En gramos'}</th>
          <th scope="col" data-tono="a">
            <span className="visualmente-oculto">{a.nombre}</span>
          </th>
          <td aria-hidden="true" />
          <th scope="col" data-tono="b">
            <span className="visualmente-oculto">{b.nombre}</span>
          </th>
          <th scope="col">diferencia, en promedio</th>
        </tr>
      </thead>
      <tbody>
        {[...comidas, dia].map((f) => (
          <tr key={f.clave}>
            <th scope="row">{f.nombre}</th>
            <td>{dichoDe(f.a)}</td>
            <td aria-hidden="true">
              <DosTramos a={paraDibujar(f.a)} b={paraDibujar(f.b)} tope={f === dia ? topeDelDia : tope} />
            </td>
            <td>{dichoDe(f.b)}</td>
            <td>{diferenciaDicha(f.diferencia, n, true)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Los tres macronutrientes de cada comida, en promedio: la primera y la segunda, una al lado de la otra. */
function TablaDeLosMacros({ a, b, pares }: { a: LadoListo; b: LadoListo; pares: readonly ParDeComidas[] }) {
  const deCada = MACROS.map((m) => ({ m, filas: filasPorComida(a.dia, b.dia, pares, m.nutriente) }));
  const celda = (t: FilaPorComida['a']): ReactNode => (typeof t === 'string' ? <span aria-label={dichoDe(t)}>—</span> : enEnteros(String(t.promedio)));
  const filas = [...pares.map((p, i) => ({ clave: p.clave, nombre: p.nombre, de: deCada.map((d) => d.filas.comidas[i]) })), { clave: 'dia', nombre: 'El día', de: deCada.map((d) => d.filas.dia) }];
  return (
    <table className="be-tramos be-tramos--macros">
      <caption className="visualmente-oculto">Los gramos de cada macronutriente, comida por comida, en promedio</caption>
      <thead>
        <tr>
          <th scope="col" rowSpan={2}>
            En gramos, en promedio
          </th>
          {MACROS.map((m) => (
            <th key={m.clave} scope="colgroup" colSpan={2}>
              {m.nombre}
            </th>
          ))}
        </tr>
        <tr>
          {MACROS.flatMap((m) =>
            [a, b].map((l, i) => (
              <th key={`${m.clave}-${i}`} scope="col" data-tono={i === 0 ? 'a' : 'b'}>
                <span className="visualmente-oculto">{l.nombre}</span>
              </th>
            )),
          )}
        </tr>
      </thead>
      <tbody>
        {filas.map((f) => (
          <tr key={f.clave}>
            <th scope="row">{f.nombre}</th>
            {f.de.flatMap((x, i) => [<td key={`${i}-a`}>{celda(x.a)}</td>, <td key={`${i}-b`}>{celda(x.b)}</td>])}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function EsperaDeLaComparacion() {
  return (
    <div className="be-comparar" role="status">
      <span className="visualmente-oculto">Leyendo…</span>
      <i className="be-espera be-comparar__espera" aria-hidden="true" />
      <i className="be-espera be-comparar__espera" aria-hidden="true" />
    </div>
  );
}
