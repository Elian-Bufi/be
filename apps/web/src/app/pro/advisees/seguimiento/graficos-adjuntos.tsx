'use client';

/**
 * DL-220 (pedido de Elián del 2026-12-03) · los gráficos de la Vista general en la revisión:
 * - **Al prepararla** (`EleccionDeGraficos`): gráficos de la tarjeta del área, cada uno con una nota corta («acá vemos tal
 *   patrón»), para apoyar la decisión de mantener, ajustar o sustituir. El período es el de la tarjeta de la que se vino
 *   (`graficos-desde` y `graficos-hasta` en la dirección) o, si no, el de la revisión. Cada elegido se ve antes de
 *   registrar.
 * - **Después** (`GraficosAdjuntos`): cada gráfico con su nota y su período, dibujado otra vez con las lecturas de la
 *   tarjeta y el acceso de hoy (una vista guardada es configuración, nunca datos de salud: DL-128).
 * Ningún porcentaje, puntaje ni juicio nuevo: son los gráficos de la tarjeta, con sus pies.
 *
 * Con más gráficos (crítica de Elián del 2026-12-04; a ratificar, cambia DL-220 y DL-221):
 * - **Hasta ocho**, también los de Analizar que llegaron de la bandeja (un gráfico del registro, uno de un enfoque o uno
 *   armado: `chart: 'ANALYSIS'`), dibujados con su tarjeta de «Patrones» (`grafico-de-analizar-adjunto.tsx`, a pedido).
 * - **En el orden que elige el profesional:** con dos o más, «El orden en la revisión» los lista con «Subir» y «Bajar».
 * - **En la revisión registrada, el primero abierto y el resto plegados**, cada uno con su período y su nota a la vista;
 *   un gráfico plegado no lee nada hasta que se abre.
 */
import {
  claveDelGraficoAdjunto,
  esDelResumenDelArea,
  GRAFICOS_DE_LA_VISTA_GENERAL_DE_ENTRENAMIENTO,
  GRAFICOS_DE_LA_VISTA_GENERAL_DE_NUTRICION,
  LARGO_DE_LA_NOTA_DEL_GRAFICO,
  MAXIMO_DE_GRAFICOS_ADJUNTOS,
  NOMBRE_DEL_AREA,
  NOMBRE_DEL_GRAFICO_DE_LA_REVISION,
  sinLasCapas,
  type GraficoAdjunto,
  type GraficoDelEnfoque,
  type GraficoDeLaRevision,
} from '@be/domain';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useId, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { Enlace } from '../../../../components/enlace';
import { Cargando } from '../../../../components/estados';
import { Icono } from '../../../../components/icono';
import type { Resultado } from '../../../../lib/api';
import { rangoCivil } from '../../../../lib/formato';
import { AreaDeTexto } from '../revision-en-preparacion';
import { ProveedorDeUnGrafico } from './contexto';
import { GraficoDeLaTarjetaEnPantalla } from './resumen-area';
import { GraficoDelResumenDelArea } from '../resumen-del-area/adjunto';
import { alternarEnLaBandeja, estaEnLaBandeja, graficosDeLaBandeja, leerLaBandeja, moverEnLaLista, tituloEnLaBandeja, useBandeja } from '../resumen-del-area/bandeja';
import { BotonesDeOrden, idDeLaClave, useAnuncioDelOrden } from '../resumen-del-area/orden-de-los-graficos';
import { hrefDeAnalizar, loNuevoDeLaBandeja, sumarAlFinal } from './lo-nuevo-de-la-bandeja';

type Area = 'NUTRICION' | 'ENTRENAMIENTO';

// Los de Analizar se dibujan con el registro de los gráficos, que trae todas sus pantallas: se cargan a pedido.
const GraficoDeAnalizarAdjunto = dynamic(() => import('./grafico-de-analizar-adjunto').then((m) => m.GraficoDeAnalizarAdjunto), { ssr: false, loading: () => <Cargando forma="grafico" que="el gráfico" /> });
const TituloDelGraficoDeAnalizar = dynamic(() => import('./grafico-de-analizar-adjunto').then((m) => m.TituloDelGraficoDeAnalizar), { ssr: false, loading: () => <>Gráfico de Analizar</> });
// DL-233: el selector de gráficos («Agregar un gráfico») trae el registro y «Armá tu gráfico»: se carga recién al tocarlo.
const SelectorDeGraficos = dynamic(() => import('./selector-de-graficos').then((m) => m.SelectorDeGraficos), { ssr: false, loading: () => null });

const DE_LA_TARJETA: Readonly<Record<Area, readonly GraficoDeLaRevision[]>> = { NUTRICION: GRAFICOS_DE_LA_VISTA_GENERAL_DE_NUTRICION, ENTRENAMIENTO: GRAFICOS_DE_LA_VISTA_GENERAL_DE_ENTRENAMIENTO };

interface Lectura {
  readonly token: string;
  readonly asesoradoId: string;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
}

/** Un gráfico que se puede elegir: de la tarjeta, del Resumen o de Analizar (con lo que lo define). */
type Candidato = Pick<GraficoAdjunto, 'chart' | 'graph' | 'omittedLayers'>;

/** Lo que define a un gráfico que llegó de la bandeja, como candidato (sin su período ni su nota). */
const comoCandidato = (g: GraficoAdjunto): Candidato => ({ chart: g.chart, ...(g.graph ? { graph: g.graph } : {}), ...(g.omittedLayers ? { omittedLayers: g.omittedLayers } : {}) });
/** Los que llegan de la bandeja y no están ya entre los de la tarjeta: los del Resumen del área y los de Analizar. */
const esDeLaBandeja = (g: Pick<GraficoAdjunto, 'chart'>): boolean => g.chart === 'ANALYSIS' || esDelResumenDelArea(g.chart);


/** Revisión del PR 376: lo que el gráfico adjunto no dibuja de lo que se veía en Analizar, para que nadie busque una banda que no está. */
function SinLasCapas({ g }: { g: Pick<GraficoAdjunto, 'omittedLayers'> }) {
  if (!g.omittedLayers || g.omittedLayers.length === 0) return null;
  return (
    <p className="nota graficos-adjuntos__sin-capas" data-sin-las-capas>
      Se sumó {sinLasCapas(g.omittedLayers)}: en Analizar se veían encima de estas series.
    </p>
  );
}

const esDia = (x: string | null): x is string => x !== null && /^\d{4}-\d{2}-\d{2}$/.test(x);

/** El período de los gráficos: el de la tarjeta de la que se vino, si vino en la dirección; si no, el de la revisión. */
export function periodoDeLosGraficos(parametros: URLSearchParams, revision: { readonly start: string; readonly end: string }): { readonly start: string; readonly end: string } {
  const desde = parametros.get('graficos-desde');
  const hasta = parametros.get('graficos-hasta');
  return esDia(desde) && esDia(hasta) && desde <= hasta ? { start: desde, end: hasta } : { start: revision.start, end: revision.end };
}

/**
 * El nombre de un gráfico adjunto, en texto: el de su tarjeta; el de uno de Analizar, el título con que se lo vio (si sigue
 * en la bandeja `deLaBandeja`) o el del armado. Sin ninguno, «Gráfico de Analizar».
 */
export function nombreDelGraficoAdjunto(g: Candidato, deLaBandeja: { readonly asesoradoId: string; readonly area: Area } | null = null): string {
  if (g.chart !== 'ANALYSIS') return NOMBRE_DEL_GRAFICO_DE_LA_REVISION[g.chart].titulo;
  const visto = deLaBandeja ? tituloEnLaBandeja(deLaBandeja.asesoradoId, deLaBandeja.area, claveDelGraficoAdjunto(g)) : null;
  return visto ?? (g.graph?.kind === 'CUSTOM' ? g.graph.title : 'Gráfico de Analizar');
}

/** El `id` del campo de la nota de un gráfico: la base y su clave, sin «|» ni «:». */
export const idDeLaNota = (id: string, g: Candidato): string => `${id}-${idDeLaClave(claveDelGraficoAdjunto(g))}`;

/** Lo que falta en los gráficos elegidos para registrar: la nota de cada uno. */
export function loQueFaltaEnLosGraficos(graficos: readonly GraficoAdjunto[], id: string, deLaBandeja: { readonly asesoradoId: string; readonly area: Area } | null = null): { id: string; texto: string }[] {
  return graficos.filter((g) => g.note.trim() === '').map((g) => ({ id: idDeLaNota(id, g), texto: `Falta la nota del gráfico «${nombreDelGraficoAdjunto(g, deLaBandeja)}».` }));
}

/** Un gráfico de la tarjeta, del Resumen o de Analizar, dibujado en su marco con el período con que se adjuntó. */
function ElGrafico({ grafico, periodo, lectura, area }: { grafico: Candidato; periodo: { readonly start: string; readonly end: string }; lectura: Lectura; area: Area }) {
  const { chart, graph } = grafico;
  return (
    <ProveedorDeUnGrafico token={lectura.token} asesoradoId={lectura.asesoradoId} sesionPerdida={lectura.sesionPerdida} desde={periodo.start} hasta={periodo.end}>
      {chart === 'ANALYSIS' ? (
        graph ? (
          <GraficoDeAnalizarAdjunto graph={graph} />
        ) : null
      ) : (
        <div className="vista-general vg-adjunto">
          <div className="area" data-area={area}>
            {/* DL-221: los del Resumen del área se dibujan con su pieza; los de la Vista general, con la tarjeta. */}
            {esDelResumenDelArea(chart) ? <GraficoDelResumenDelArea chart={chart} /> : <GraficoDeLaTarjetaEnPantalla chart={chart} />}
          </div>
        </div>
      )}
    </ProveedorDeUnGrafico>
  );
}

/** El nombre de un gráfico para la pantalla: el de uno de Analizar, con su registro (a pedido), si no se lo vio en la bandeja. */
function NombreEnPantalla({ g, deLaBandeja }: { g: Candidato; deLaBandeja: { readonly asesoradoId: string; readonly area: Area } | null }): ReactNode {
  const visto = g.chart === 'ANALYSIS' && deLaBandeja ? tituloEnLaBandeja(deLaBandeja.asesoradoId, deLaBandeja.area, claveDelGraficoAdjunto(g)) : null;
  if (g.chart === 'ANALYSIS' && !visto && g.graph) return <TituloDelGraficoDeAnalizar graph={g.graph} />;
  return nombreDelGraficoAdjunto(g, deLaBandeja);
}

/** Al preparar la revisión: hasta ocho gráficos, cada uno con su nota, cómo se ven y en qué orden van. */
export function EleccionDeGraficos({
  id,
  area,
  periodo,
  valor,
  onCambiar,
  lectura,
  errores,
}: {
  id: string;
  area: Area;
  periodo: { readonly start: string; readonly end: string };
  valor: readonly GraficoAdjunto[];
  /** El estado del formulario: también acepta una función, para sumar lo nuevo de la bandeja sobre lo último elegido. */
  onCambiar: Dispatch<SetStateAction<GraficoAdjunto[]>>;
  lectura: Lectura;
  errores: Readonly<Record<string, string | undefined>>;
}) {
  const ayuda = useId();
  // La página de la revisión: «Ir a Analizar» lleva su vuelta (revisión del PR 377).
  const parametros = useSearchParams();
  const lleno = valor.length >= MAXIMO_DE_GRAFICOS_ADJUNTOS;
  const deLaBandeja = { asesoradoId: lectura.asesoradoId, area };
  const { anuncio, anunciar } = useAnuncioDelOrden();
  // DL-221: los que llegaron de la bandeja del Resumen del área se ofrecen también, después de los de la Vista general;
  // desde el pedido del 2026-12-04, también los de Analizar.
  const [deLaBandejaAlEmpezar, setDeLaBandejaAlEmpezar] = useState<readonly Candidato[]>(() => valor.filter(esDeLaBandeja).map(comoCandidato));
  const candidatos: readonly Candidato[] = [...DE_LA_TARJETA[area].map((chart): Candidato => ({ chart })), ...deLaBandejaAlEmpezar];

  // Pedido de Elián del 2026-12-07: si la bandeja de esta pestaña gana gráficos con el formulario abierto, se suman al
  // final, como candidatos y elegidos, hasta el tope; lo elegido no se toca. Lo que estaba en la bandeja al abrirse cuenta
  // como visto: lo que el profesional sacó del formulario no vuelve. La bandeja vive en la memoria de la pestaña: lo que se
  // elija en otra pestaña no llega acá (revisión del PR 377).
  const vistos = useRef<Set<string> | null>(null);
  if (vistos.current === null) vistos.current = new Set([...valor, ...graficosDeLaBandeja(lectura.asesoradoId, area)].map((g) => claveDelGraficoAdjunto(g)));
  const bandeja = useBandeja(lectura.asesoradoId, area);
  const releerLaBandeja = useCallback(() => {
    const yaVistos = vistos.current;
    if (!yaVistos) return;
    const nuevos = loNuevoDeLaBandeja(yaVistos, graficosDeLaBandeja(lectura.asesoradoId, area));
    if (nuevos.length === 0) return;
    for (const g of nuevos) yaVistos.add(claveDelGraficoAdjunto(g));
    const nuevosCandidatos = nuevos.filter(esDeLaBandeja).map(comoCandidato);
    if (nuevosCandidatos.length > 0) setDeLaBandejaAlEmpezar((xs) => [...xs, ...nuevosCandidatos.filter((c) => !xs.some((x) => claveDelGraficoAdjunto(x) === claveDelGraficoAdjunto(c)))]);
    onCambiar((antes) => sumarAlFinal(antes, nuevos));
  }, [lectura.asesoradoId, area, onCambiar]);
  useEffect(() => {
    releerLaBandeja();
  }, [bandeja, releerLaBandeja]);
  const conAnalizar = deLaBandejaAlEmpezar.some((g) => g.chart === 'ANALYSIS');
  const conResumen = deLaBandejaAlEmpezar.some((g) => g.chart !== 'ANALYSIS');
  const elegidoDe = (c: Candidato): GraficoAdjunto | null => valor.find((g) => claveDelGraficoAdjunto(g) === claveDelGraficoAdjunto(c)) ?? null;
  const poner = (c: Candidato) => onCambiar([...valor, { chart: c.chart, ...(c.graph ? { graph: c.graph } : {}), ...(c.omittedLayers ? { omittedLayers: c.omittedLayers } : {}), period: { start: periodo.start, end: periodo.end }, note: '' }]);
  const quitar = (c: Candidato) => onCambiar(valor.filter((g) => claveDelGraficoAdjunto(g) !== claveDelGraficoAdjunto(c)));
  const conNota = (c: Candidato, nota: string) => onCambiar(valor.map((g) => (claveDelGraficoAdjunto(g) === claveDelGraficoAdjunto(c) ? { ...g, note: nota } : g)));
  const deDonde = conAnalizar ? (conResumen ? 'De la Vista general, del Resumen del área y de Analizar' : 'De la Vista general y de Analizar') : conResumen ? 'De la Vista general y del Resumen del área' : 'De la Vista general';

  // DL-233 (pedido de Elián del 2026-12-07): «Agregar un gráfico», sin salir del formulario. El cuadro se monta la primera
  // vez que se abre y queda montado (cerrarlo devuelve el foco al botón); lo sumado se guarda como desde Analizar.
  const idDelTope = useId();
  const [cuadro, setCuadro] = useState<'nunca' | 'abierto' | 'cerrado'>('nunca');
  const [sumado, setSumado] = useState('');
  const agregarDesdeElCuadro = (graph: GraficoDelEnfoque, titulo: string) => {
    const c: Candidato = { chart: 'ANALYSIS', graph };
    const clave = claveDelGraficoAdjunto(c);
    if (lleno || valor.some((g) => claveDelGraficoAdjunto(g) === clave)) return;
    // Como «Para la revisión» desde Analizar: a la bandeja del área, con el título con que se lo vio (así se nombra igual
    // en la lista, en el orden y en lo que falta). Cuenta como visto: releer la bandeja no lo suma otra vez.
    vistos.current?.add(clave);
    if (!estaEnLaBandeja(leerLaBandeja(lectura.asesoradoId, area), clave)) alternarEnLaBandeja(lectura.asesoradoId, area, { chart: 'ANALYSIS', graph, titulo }, periodo);
    setDeLaBandejaAlEmpezar((xs) => (xs.some((x) => claveDelGraficoAdjunto(x) === clave) ? xs : [...xs, c]));
    onCambiar((antes) => sumarAlFinal(antes, [{ chart: 'ANALYSIS', graph, period: { start: periodo.start, end: periodo.end }, note: '' }]));
    setSumado(`Se sumó «${titulo}» al final de los gráficos, con su nota para escribir.`);
    setCuadro('cerrado');
  };
  return (
    <fieldset className="graficos-de-la-revision" id={id} aria-describedby={ayuda}>
      <legend>
        Gráficos que lo muestran <small>opcional · hasta {MAXIMO_DE_GRAFICOS_ADJUNTOS}</small>
      </legend>
      <p className="nota" id={ayuda}>
        {deDonde}, {rangoCivil(periodo.start, periodo.end)}. Cada uno con una nota corta: qué se ve ahí. Quedan con la revisión y se vuelven a dibujar al abrirla, con el acceso de ese momento; el primero se ve abierto.
      </p>
      {/* Pedido de Elián del 2026-12-07: cómo se suman los de Analizar, dicho acá, con el camino. */}
      <p className="nota graficos-de-la-revision__de-analizar" data-como-sumar-de-analizar>
        Para sumar gráficos de Analizar, tocá «Para la revisión» en cada uno antes de empezar la revisión.{' '}
        <Enlace href={hrefDeAnalizar(lectura.asesoradoId, periodo, parametros)}>Ir a Analizar</Enlace>
      </p>
      <ul className="graficos-de-la-revision__lista">
        {candidatos.map((c) => {
          const clave = claveDelGraficoAdjunto(c);
          const elegido = elegidoDe(c);
          const detalle = c.chart === 'ANALYSIS' ? 'de Analizar' : NOMBRE_DEL_GRAFICO_DE_LA_REVISION[c.chart].detalle;
          return (
            <li key={clave} className="graficos-de-la-revision__item" data-elegido={elegido ? 'si' : 'no'}>
              <label className="casilla">
                <input type="checkbox" checked={elegido !== null} disabled={!elegido && lleno} onChange={(e) => (e.target.checked ? poner(c) : quitar(c))} />
                <span>
                  <b>
                    <NombreEnPantalla g={c} deLaBandeja={deLaBandeja} />
                  </b>{' '}
                  <span className="tenue">· {detalle}</span>
                </span>
              </label>
              {elegido ? (
                <div className="graficos-de-la-revision__elegido">
                  {/* Uno que llegó de la bandeja viaja con el período con que se eligió: si no es el de arriba, se dice. */}
                  {elegido.period.start !== periodo.start || elegido.period.end !== periodo.end ? <p className="nota">Con el período con que lo elegiste: {rangoCivil(elegido.period.start, elegido.period.end)}.</p> : null}
                  <AreaDeTexto id={idDeLaNota(id, c)} etiqueta="Nota" ayuda="Qué se ve en este gráfico: acá vemos tal patrón." valor={elegido.note} onCambiar={(nota) => conNota(c, nota)} filas={2} maximo={LARGO_DE_LA_NOTA_DEL_GRAFICO} porCampo={errores} />
                  <SinLasCapas g={elegido} />
                  <ElGrafico grafico={c} periodo={elegido.period} lectura={lectura} area={area} />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      <div className="graficos-de-la-revision__agregar">
        {/* Con ocho, el botón sigue enfocable y dice por qué no abre (el motivo, escrito debajo, es su descripción). */}
        <button
          type="button"
          className="boton boton--secundario boton--compacto"
          aria-disabled={lleno ? true : undefined}
          aria-describedby={lleno ? idDelTope : undefined}
          onClick={() => {
            if (!lleno) setCuadro('abierto');
          }}
          data-agregar-un-grafico
        >
          <Icono nombre="mas" tamano={18} />
          Agregar un gráfico
        </button>
        <span className="nota"> De los sugeridos, de tus enfoques o armado con «Armá tu gráfico».</span>
      </div>
      {lleno ? (
        <p className="nota" id={idDelTope}>
          Ya elegiste {MAXIMO_DE_GRAFICOS_ADJUNTOS}: para sumar otro, sacá uno.
        </p>
      ) : null}
      <span className="visualmente-oculto" role="status" data-sumado-desde-el-cuadro>
        {sumado}
      </span>
      {cuadro !== 'nunca' ? (
        <SelectorDeGraficos
          abierto={cuadro === 'abierto'}
          area={area}
          persona={lectura}
          periodo={periodo}
          elegidos={new Set(valor.map((g) => claveDelGraficoAdjunto(g)))}
          tope={MAXIMO_DE_GRAFICOS_ADJUNTOS}
          sobretitulo={`Revisión de ${NOMBRE_DEL_AREA[area]}`}
          onElegir={agregarDesdeElCuadro}
          onCerrar={() => setCuadro('cerrado')}
        />
      ) : null}
      {/* Pedido del 2026-12-04: el orden en que la revisión los muestra (el primero, abierto), con «Subir» y «Bajar». */}
      {valor.length > 1 ? (
        <div className="graficos-de-la-revision__orden" data-orden-de-los-graficos>
          <p className="graficos-de-la-revision__orden-titulo">
            <b>El orden en la revisión</b> <span className="tenue">· el primero se ve abierto</span>
          </p>
          <ol className="graficos-de-la-revision__orden-lista">
            {valor.map((g, i) => {
              const nombre = nombreDelGraficoAdjunto(g, deLaBandeja);
              return (
                <li key={claveDelGraficoAdjunto(g)} className="graficos-de-la-revision__orden-item">
                  <BotonesDeOrden idBase={`${idDeLaNota(id, g)}-orden`} nombre={nombre} indice={i} total={valor.length} onMover={(paso) => onCambiar(moverEnLaLista(valor, i, paso))} anunciar={anunciar} />
                  <span>
                    <NombreEnPantalla g={g} deLaBandeja={deLaBandeja} />
                  </span>
                </li>
              );
            })}
          </ol>
          <span className="visualmente-oculto" role="status">
            {anuncio}
          </span>
        </div>
      ) : null}
    </fieldset>
  );
}

/** Un gráfico de la revisión registrada: plegable, con su nota y su período a la vista; abierto, se lee y se dibuja. */
function GraficoAdjuntoPlegable({ g, abiertoAlEmpezar, lectura, area }: { g: GraficoAdjunto; abiertoAlEmpezar: boolean; lectura: Lectura; area: Area }) {
  const [abierto, setAbierto] = useState(abiertoAlEmpezar);
  return (
    <li className="graficos-adjuntos__item" data-abierto={abierto ? 'si' : 'no'}>
      <details className="graficos-adjuntos__plegable" open={abierto} onToggle={(e) => setAbierto(e.currentTarget.open)}>
        <summary className="graficos-adjuntos__resumen">
          <span className="graficos-adjuntos__nombre">
            <NombreEnPantalla g={g} deLaBandeja={null} />
          </span>
          <span className="nota"> · {rangoCivil(g.period.start, g.period.end)}</span>
          <span className="graficos-adjuntos__nota">«{g.note}»</span>
        </summary>
        {/* Plegado no lee nada: el gráfico se dibuja (y lee) recién al abrirlo. */}
        <SinLasCapas g={g} />
        {abierto ? <ElGrafico grafico={g} periodo={g.period} lectura={lectura} area={area} /> : null}
      </details>
    </li>
  );
}

/** En la revisión registrada: cada gráfico con su nota y su período, en su orden; el primero abierto, el resto plegados. */
export function GraficosAdjuntos({ area, graficos, lectura }: { area: Area; graficos: readonly GraficoAdjunto[] | undefined; lectura: Lectura }) {
  if (!graficos || graficos.length === 0) return null;
  return (
    <section className="graficos-adjuntos" aria-label="Gráficos adjuntos a la revisión">
      <h4 className="graficos-adjuntos__titulo">Gráficos que lo muestran</h4>
      <ol className="graficos-adjuntos__lista">
        {graficos.map((g, i) => (
          <GraficoAdjuntoPlegable key={claveDelGraficoAdjunto(g)} g={g} abiertoAlEmpezar={i === 0} lectura={lectura} area={area} />
        ))}
      </ol>
    </section>
  );
}
