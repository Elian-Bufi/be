'use client';

/**
 * DL-236 · las salidas web del informe de revisión (RF-INF-15 a 18), sobre la lectura para las salidas (API-INF-06):
 * - **la presentación** (tablero 12): a pantalla completa, siempre en Azul noche. Portada, un hallazgo por pantalla con sus
 *   gráficos alineados, sus señales y su explicación, y el cierre con lo que decidimos y la próxima revisión. Se maneja con
 *   ← → (y Inicio, Fin), Esc para salir, la barra de avance y la letra de cada señal, que lleva a su hallazgo;
 * - **el PDF** (tablero 12): A4, siempre en Claro, del lado del cliente: la página se imprime con `@media print` y
 *   «Descargar PDF» abre el diálogo de impresión, donde se guarda como PDF;
 * - **el recap** (tablero 11, RD-05), en `recap.tsx`.
 * Lo que la lectura trae «no disponible» se dibuja así, nunca con otro dato en su lugar; las notas propias nunca llegan.
 * La figura es la silueta de las tomas (`SiluetaDeLasTomas`), no una tabla sola. Las fotos de chequeo (pedido de Dirección
 * del 2026-12-10) van en la presentación (lado a lado o con la cortina, como las eligió el profesional) y en el PDF (lado a
 * lado), bajadas con la sesión (`fotos-del-informe.tsx`); en el recap no (DL-237, regla 3).
 */
import { Enlace } from '../../../../components/enlace';
import { claveDelGraficoDelInforme, todasLasPaginas, type EvidenciaLeida, type HallazgoLeido, type InformeParaLasSalidas } from '@be/domain';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Cargando } from '../../../../components/estados';
import { api, type Resultado } from '../../../../lib/api';
import { useNombres } from '../../../../lib/nombres-ocultos';
import isotipo from '../../../../marca/isotipo-96.png';
import { useEspacioProfesional } from '../../espacio-profesional';
import { hrefDeAntropometriaDesdeUnArea, SiluetaDeLasTomas } from '../anthropometry/silueta-de-las-tomas-en-pantalla';
import type { TomaDeLaSilueta } from '../anthropometry/silueta-de-las-tomas';
import { ProveedorDeLaRevision, ProveedorDeSenales, type SenalDibujable } from '../graficos/senales-en-el-grafico';
import { ProveedorDeUnGrafico } from '../seguimiento/contexto';
import { GraficoDeAnalizarAdjunto, tituloDelGraficoDeAnalizar } from '../seguimiento/grafico-de-analizar-adjunto';
import {
  diapositivas,
  direccionDeLaMedida,
  fechaCorta,
  fechaEnLaZona,
  fechaLarga,
  hallazgoConDiasSinRegistro,
  iniciales,
  informeConDiasSinRegistro,
  NOMBRE_DEL_AREA_EN_LA_SALIDA,
  periodoEnNumeros,
  periodoEnPalabras,
  periodoQueSeMuestra,
  PIE_DE_LOS_DIAS_SIN_REGISTRO,
  primerNombre,
  salidaDeLaDireccion,
  teclaDeLaPresentacion,
  TEXTO_DE_LA_DIRECCION,
  TEXTO_DEL_RESULTADO,
  textoDeLaSenal,
  tituloDeLaPortada,
} from './salidas-reglas';
import { GraficoDeLaInstantanea, type VarianteDeLaInstantanea } from './instantanea';
import { graficoDeLaInstantanea } from './instantanea-reglas';
import { FotosDelHallazgo, ProveedorDeFotosDelInforme } from './fotos-del-informe';
import { MedidasDeLaFigura } from './medidas-de-la-figura';
import { AvisoDeLaSalida, LimiteDeLaSalida } from './aviso-de-la-salida';
import { areaDeLaDireccion, DESDE_LA_VERSION_NUEVA, hrefDeLaRevisionEnLaNueva, motivoDelAviso, vieneDeLaVersionNueva, vueltaDeLaSalida, type MotivoDelAviso } from './aviso-de-la-salida-reglas';
import { medidasEnLaSalida } from './medidas-de-la-figura-reglas';
import './salidas.css';

const Recap = dynamic(() => import('./recap').then((m) => m.Recap), { ssr: false, loading: () => <Cargando forma="tarjeta" que="el recap" /> });

/** Lo que necesita cada salida: el informe, la persona y cómo leer sus gráficos. */
export interface Lectura {
  readonly informe: InformeParaLasSalidas;
  readonly nombre: string;
  readonly token: string;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
}

type Estado = { tipo: 'cargando' } | { tipo: 'fallo'; motivo: MotivoDelAviso } | { tipo: 'listo'; lectura: Lectura };

export function SalidasDelInforme() {
  const parametros = useSearchParams();
  const id = parametros.get('id') ?? '';
  const reviewId = parametros.get('review') ?? '';
  const salida = salidaDeLaDireccion(parametros.get('salida'));
  // DL-245: sin el informe leído, el área para volver a la revisión la trae la dirección (si no, se vuelve a la ficha).
  // Abierta desde la versión nueva (`&de=nuevo`), se vuelve a esa revisión en la versión nueva.
  const deLaNueva = vieneDeLaVersionNueva(parametros.get('de'));
  const vuelta = vueltaDeLaSalida(id, areaDeLaDireccion(parametros.get('area')), deLaNueva ? { reviewId } : null);
  const { token, sesionPerdida, yo } = useEspacioProfesional(`/pro/advisees/report?id=${encodeURIComponent(id)}&review=${encodeURIComponent(reviewId)}&salida=${salida}${deLaNueva ? `&de=${DESDE_LA_VERSION_NUEVA}` : ''}`);
  const { delAsesorado } = useNombres();
  const [estado, setEstado] = useState<Estado>({ tipo: 'cargando' });

  const leer = useCallback(async (silencioso = false) => {
    if (!token || yo.tipo !== 'listo') return;
    // Al volver a leer porque vencieron las rutas de las fotos, sin la pantalla de «Cargando».
    if (!silencioso) setEstado({ tipo: 'cargando' });
    // Revisión del PR 397: el recap no lleva fotos (DL-237, regla 3), así que su lectura no las pide.
    const [r, vinculos] = await Promise.all([api.informeParaLasSalidas(token, reviewId, { sinFotos: salida === 'recap' }), todasLasPaginas((f) => api.consultarVinculos(token, { cursor: f.cursor }))]);
    if (sesionPerdida(r) || sesionPerdida(vinculos)) return;
    if (!r.ok) return setEstado({ tipo: 'fallo', motivo: motivoDelAviso(r) });
    const vinculo = vinculos.ok ? vinculos.datos.data.find((v) => v.advisee.identityId === r.datos.data.adviseeId) : undefined;
    setEstado({ tipo: 'listo', lectura: { informe: r.datos.data, nombre: vinculo ? delAsesorado(vinculo.advisee) : 'la persona', token, sesionPerdida } });
  }, [token, yo.tipo, reviewId, salida, sesionPerdida, delAsesorado]);

  useEffect(() => {
    void leer();
  }, [leer]);
  const releer = useCallback(() => void leer(true), [leer]);

  if (estado.tipo === 'cargando') return <Cargando forma="tarjeta" que="el informe" />;
  // DL-245: si no se puede abrir, un aviso en el medio de la pantalla con el camino de vuelta, nunca una línea suelta.
  if (estado.tipo === 'fallo') return <AvisoDeLaSalida motivo={estado.motivo} vuelta={vuelta} onReintentar={() => void leer()} />;
  const l = estado.lectura;
  const volver = deLaNueva ? hrefDeLaRevisionEnLaNueva(l.informe.adviseeId, reviewId) : `/pro/advisees/${l.informe.area === 'NUTRITION' ? 'nutrition' : 'training'}?id=${encodeURIComponent(l.informe.adviseeId)}`;
  // Si algo falla al dibujar la salida, el mismo aviso: la página nunca queda en blanco.
  const vueltaLeida = { href: deLaNueva ? volver : `${volver}&vista=revisiones`, texto: 'Volver a la revisión' };
  if (salida === 'recap')
    return (
      <LimiteDeLaSalida vuelta={vueltaLeida}>
        <Recap lectura={l} volver={volver} />
      </LimiteDeLaSalida>
    );
  return (
    <LimiteDeLaSalida vuelta={vueltaLeida}>
      <ProveedorDeFotosDelInforme token={l.token} informe={l.informe} releer={releer}>
        {salida === 'pdf' ? <InformeEnPdf lectura={l} volver={volver} /> : <Presentacion lectura={l} volver={volver} />}
      </ProveedorDeFotosDelInforme>
    </LimiteDeLaSalida>
  );
}

// ─── Piezas compartidas ──────────────────────────────────────────────────────────────────────────

/** Las señales que se dibujan sobre los gráficos: los tramos y los días (las de una sesión o una toma van solo en el texto). */
export function senalesDibujables(h: HallazgoLeido): SenalDibujable[] {
  return h.signals.flatMap((s): SenalDibujable[] => {
    if (s.kind === 'RANGE') return [{ letra: s.letter, tipo: 'TRAMO', desde: s.start, hasta: s.end }];
    return s.at.kind === 'DAY' ? [{ letra: s.letter, tipo: 'PUNTO', desde: s.at.date, hasta: s.at.date }] : [];
  });
}

/** Los gráficos alineados de un hallazgo, con sus señales: un tramo es un solo recuadro sobre todos (RF-INF-06). */
export function GraficosDelHallazgo({
  lectura,
  hallazgo,
  soloElPrimeroDisponible = false,
  variante = 'presentacion',
}: {
  lectura: Lectura;
  hallazgo: HallazgoLeido;
  soloElPrimeroDisponible?: boolean;
  /** DL-240: con la instantánea, cómo se dibuja (el tema y los colores de cada salida). */
  variante?: VarianteDeLaInstantanea;
}) {
  const e = hallazgo.evidence;
  const senales = useMemo(() => senalesDibujables(hallazgo), [hallazgo]);
  if (e.kind !== 'CHARTS') return null;
  // El recap lleva un solo gráfico: el primero que se puede dibujar hoy (si ninguno, el «no disponible» del primero).
  const graficos = soloElPrimeroDisponible ? [e.charts.find((g) => g.availability === 'AVAILABLE') ?? e.charts[0]!] : e.charts;
  return (
    <ProveedorDeUnGrafico token={lectura.token} asesoradoId={lectura.informe.adviseeId} sesionPerdida={lectura.sesionPerdida} desde={e.period.start} hasta={e.period.end}>
      {/* DL-244: si el gráfico muestra semanas de antes, la revisión va resaltada (también en vivo, sin instantánea). */}
      <ProveedorDeLaRevision value={e.period.start < lectura.informe.period.start ? { desde: lectura.informe.period.start, hasta: lectura.informe.period.end } : null}>
      <ProveedorDeSenales value={senales}>
        <div className="salida__graficos" data-graficos-alineados={graficos.length}>
          {graficos.map((g, k) =>
            g.availability === 'AVAILABLE' ? (
              <div key={k} className="salida__grafico">
                {/* DL-240: lo guardado al registrar, al instante; sin instantánea (un informe de antes), en vivo. */}
                {(() => {
                  const guardado = graficoDeLaInstantanea(lectura.informe.chartData, claveDelGraficoDelInforme(g.graph));
                  return guardado ? (
                    <GraficoDeLaInstantanea grafico={guardado} senales={senales} variante={variante} primerColor={k} cuantos={graficos.length} datosAl={lectura.informe.chartData?.dataAsOf} revision={lectura.informe.period} />
                  ) : (
                    <GraficoDeAnalizarAdjunto graph={g.graph} />
                  );
                })()}
              </div>
            ) : (
              <NoDisponible key={k} que={tituloDelGraficoDeAnalizar(g.graph)} />
            ),
          )}
        </div>
      </ProveedorDeSenales>
      </ProveedorDeLaRevision>
    </ProveedorDeUnGrafico>
  );
}

function NoDisponible({ que }: { que: string }) {
  return (
    <p className="salida__no-disponible" data-no-disponible>
      <b>{que}</b>
      <span>No disponible: con el acceso de hoy no se puede mostrar.</span>
    </p>
  );
}

/** Las dos tomas como la silueta las lee: solo las medidas que eligió el profesional. */
function tomasDeLaFigura(e: Extract<EvidenciaLeida, { kind: 'FIGURE' }>): { ultima: TomaDeLaSilueta; anterior: TomaDeLaSilueta } {
  const toma = (t: typeof e.currentTake, lado: 'current' | 'compared'): TomaDeLaSilueta => ({
    evaluacionId: t.takeId,
    fecha: t.date ?? '',
    texto: t.date ? fechaLarga(t.date).replace(/ de \d{4}$/, '') : 'no disponible',
    valores: new Map(
      e.measures.flatMap((m) => {
        const v = m[lado];
        return v ? [[m.key, { valor: v.value, unidad: v.unit, grupo: v.unit, clase: 'MEASURED' as const }] as const] : [];
      }),
    ),
  });
  return { ultima: toma(e.currentTake, 'current'), anterior: toma(e.comparedTake, 'compared') };
}

/** La figura de un hallazgo (RF-INF-07): la silueta con las medidas elegidas. */
/**
 * La figura de un hallazgo: la silueta de las dos tomas y, al lado, sus medidas con el cambio (DL-245): en el PDF, la tabla
 * (`conTabla`); en la presentación, la lista (`conLista`). En el recap, la silueta sola.
 */
export function FiguraDelHallazgo({ lectura, hallazgo, conTabla, conLista = false }: { lectura: Lectura; hallazgo: HallazgoLeido; conTabla: boolean; conLista?: boolean }) {
  const e = hallazgo.evidence;
  if (e.kind !== 'FIGURE') return null;
  if (e.currentTake.availability !== 'AVAILABLE' || e.comparedTake.availability !== 'AVAILABLE') return <NoDisponible que="La figura de las tomas" />;
  const { ultima, anterior } = tomasDeLaFigura(e);
  const href = hrefDeAntropometriaDesdeUnArea(lectura.informe.adviseeId, (x) => x);
  return (
    <div className="salida__figura" data-figura data-con-medidas={conTabla ? 'tabla' : conLista ? 'lista' : undefined}>
      {/* DL-245: la figura que trae el informe (el sexo declarado o el de las ecuaciones de las tomas): acá no está el perfil. */}
      <SiluetaDeLasTomas ultima={ultima} anterior={anterior} href={href} conLaLamina={false} figuraDeLaToma={lectura.informe.figure ?? null} />
      {conTabla ? <TablaDeCambios lectura={lectura} evidencia={e} senales={hallazgo.signals} /> : conLista ? <MedidasDeLaFigura evidencia={e} senales={hallazgo.signals} /> : null}
    </div>
  );
}

/**
 * La tabla de cambios de la figura (el PDF): la medida, las dos tomas, el cambio con su signo («sin cambio» si da cero) y, si
 * se sabe, su dirección. Las filas, con las mismas reglas que la lista de la presentación (`medidasEnLaSalida`, DL-245).
 */
function TablaDeCambios({ lectura, evidencia: e, senales }: { lectura: Lectura; evidencia: Extract<EvidenciaLeida, { kind: 'FIGURE' }>; senales: HallazgoLeido['signals'] }) {
  return (
    <table className="salida__tabla">
      <caption className="visualmente-oculto">Los cambios entre las dos tomas</caption>
      <thead>
        <tr>
          <th scope="col">Medida</th>
          <th scope="col">{e.comparedTake.date ? fechaCorta(e.comparedTake.date) : 'Antes'}</th>
          <th scope="col">{e.currentTake.date ? fechaCorta(e.currentTake.date) : 'Ahora'}</th>
          <th scope="col">Cambio</th>
        </tr>
      </thead>
      <tbody>
        {medidasEnLaSalida(e, senales).map((m) => {
          const direccion = direccionDeLaMedida(lectura.informe.progress, m.clave, e.currentTake.takeId, e.comparedTake.takeId);
          const palabras = direccion ? TEXTO_DE_LA_DIRECCION[direccion] : null;
          return (
            <tr key={m.clave}>
              <th scope="row">{m.nombre}</th>
              <td>{m.antes}</td>
              <td>{m.ahora}</td>
              <td data-direccion={direccion ?? 'sin-dato'}>{[m.cambio, m.sinCambio ? null : palabras].filter(Boolean).join(' · ')}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Firma({ lectura }: { lectura: Lectura }) {
  const a = lectura.informe.author;
  return (
    <span className="salida__firma">
      <span className="salida__monograma" aria-hidden="true">
        {iniciales(a.name)}
      </span>
      {a.name}
      {a.license ? ` · Matrícula ${a.license}` : ''} · {NOMBRE_DEL_AREA_EN_LA_SALIDA[lectura.informe.area]}
    </span>
  );
}

function Marca() {
  return (
    <span className="salida__marca">
      <img src={isotipo.src} alt="" width={56} height={56} />
      BE
    </span>
  );
}

// ─── La presentación ─────────────────────────────────────────────────────────────────────────────

const ANCHO = 1920;
const ALTO = 1080;

function Presentacion({ lectura, volver }: { lectura: Lectura; volver: string }) {
  const i = lectura.informe;
  const lista = useMemo(() => diapositivas(i), [i]);
  const [actual, setActual] = useState(0);
  const [letra, setLetra] = useState<string | null>(null);
  const [escala, setEscala] = useState(0.5);
  const escenario = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const medir = () => setEscala(Math.min(window.innerWidth / ANCHO, window.innerHeight / ALTO));
    medir();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, []);

  const salir = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else window.location.assign(volver);
  }, [volver]);

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const r = teclaDeLaPresentacion(e.key, actual, lista.length, i);
      if (!r) return;
      e.preventDefault();
      if ('salir' in r) return salir();
      setActual(r.ir);
      setLetra('letra' in r ? r.letra : null);
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [actual, lista.length, i, salir]);

  const d = lista[actual]!;
  const nombre = primerNombre(lectura.nombre);
  const area = NOMBRE_DEL_AREA_EN_LA_SALIDA[i.area];
  return (
    <div className="presentacion" data-tema="azul-noche" data-salida="presentacion" ref={escenario}>
      <div className="presentacion__herramientas" data-no-imprimir>
        <button type="button" className="boton boton--secundario boton--compacto" onClick={() => void escenario.current?.requestFullscreen?.()}>
          Pantalla completa
        </button>
        <Enlace className="boton boton--secundario boton--compacto" href={volver}>
          Salir
        </Enlace>
      </div>
      <div className="presentacion__escenario" style={{ width: ANCHO, height: ALTO, transform: `translate(-50%, -50%) scale(${escala})` }}>
        {d.tipo === 'HALLAZGO' ? null : (
        <section className="diapositiva" data-diapositiva={d.tipo} aria-roledescription="diapositiva" aria-label={`${actual + 1} de ${lista.length}`}>
          {d.tipo === 'PORTADA' ? (
            <>
              <div className="diapositiva__arriba">
                <Marca />
                <span className="diapositiva__rotulo">Revisión de {area.toLocaleLowerCase('es-AR')}</span>
              </div>
              <div className="portada__texto">
                <span className="portada__quien">
                  {nombre} · {periodoEnPalabras(i.period.start, i.period.end)}
                </span>
                <h1>{tituloDeLaPortada(i.period.start, i.period.end)}</h1>
                <span className="portada__bajada">
                  {i.findings.length === 1 ? 'Un hallazgo' : `${i.findings.length} hallazgos`}, lo que decidimos y {i.decision.nextAction.nextReviewAt ? 'cuándo nos volvemos a ver' : 'cómo seguimos'}.
                </span>
              </div>
              <ol className="portada__indice">
                {i.findings.map((h, k) => (
                  <li key={h.number}>
                    <button type="button" onClick={() => setActual(k + 1)}>
                      <span className="portada__numero">{h.number}</span>
                      {h.title}
                    </button>
                  </li>
                ))}
                <li className="portada__sigue">
                  <button type="button" onClick={() => setActual(lista.length - 1)}>
                    <span className="portada__numero">→</span>
                    Lo que sigue
                  </button>
                </li>
              </ol>
              <div className="diapositiva__abajo">
                <Firma lectura={lectura} />
                <span>Revisión del {fechaLarga(fechaEnLaZona(i.version.recordedAt, i.period.timeZone)).replace(/ de \d{4}$/, '')}</span>
              </div>
            </>
          ) : (
            <>
              <div className="diapositiva__arriba">
                <span className="diapositiva__rotulo diapositiva__rotulo--acento">Lo que sigue</span>
                <Avance actual={actual} total={lista.length} />
              </div>
              <div className="cierre">
                <div className="cierre__decision">
                  <span className="cierre__rotulo">Lo que decidimos</span>
                  <h2>{TEXTO_DEL_RESULTADO[i.decision.result]}</h2>
                  {i.decision.nextAction.description ? <p className="cierre__que">{i.decision.nextAction.description}</p> : null}
                  {i.decision.rationale ? <p className="cierre__por-que">{i.decision.rationale}</p> : null}
                </div>
                <div className="cierre__fecha">
                  {i.decision.nextAction.nextReviewAt ? (
                    <>
                      <span className="cierre__rotulo">Próxima revisión</span>
                      <b>{fechaCorta(i.decision.nextAction.nextReviewAt)}</b>
                      <span>{fechaLarga(i.decision.nextAction.nextReviewAt)}</span>
                    </>
                  ) : (
                    <span className="cierre__rotulo">Sin próxima revisión</span>
                  )}
                </div>
              </div>
              <div className="diapositiva__abajo">
                <Firma lectura={lectura} />
                {/* DL-244: solo si algún gráfico del informe tiene un día sin registro. */}
                {informeConDiasSinRegistro(i) ? <span>{PIE_DE_LOS_DIAS_SIN_REGISTRO}</span> : null}
              </div>
            </>
          )}
        </section>
        )}
        {/* DL-240: los hallazgos quedan montados (los que no se ven, ocultos): sus gráficos se dibujan al abrir y avanzar es al
            instante, también en un informe sin instantánea, que los lee en vivo. */}
        {lista.map((x, k) =>
          x.tipo === 'HALLAZGO' ? (
            <section key={k} className="diapositiva" data-diapositiva="HALLAZGO" data-oculta={k === actual ? undefined : 'si'} aria-hidden={k === actual ? undefined : true} aria-roledescription="diapositiva" aria-label={`${k + 1} de ${lista.length}`}>
              <DiapositivaDelHallazgo lectura={lectura} hallazgo={x.hallazgo} total={i.findings.length} actual={k} totalDeDiapositivas={lista.length} letra={k === actual ? letra : null} />
            </section>
          ) : null,
        )}
      </div>
      <ol className="presentacion__barra" aria-label="Avance de la presentación" data-no-imprimir>
        {lista.map((x, k) => (
          <li key={k}>
            <button type="button" aria-current={k === actual ? 'step' : undefined} data-hecho={k <= actual ? 'si' : 'no'} onClick={() => setActual(k)}>
              <span className="visualmente-oculto">{x.tipo === 'PORTADA' ? 'Portada' : x.tipo === 'CIERRE' ? 'Lo que sigue' : `Hallazgo ${x.hallazgo.number}: ${x.hallazgo.title}`}</span>
            </button>
          </li>
        ))}
      </ol>
      <span className="visualmente-oculto" role="status" aria-live="polite">
        {d.tipo === 'HALLAZGO' ? `Hallazgo ${d.hallazgo.number} de ${i.findings.length}: ${d.hallazgo.title}` : d.tipo === 'PORTADA' ? 'Portada' : 'Lo que sigue'}
      </span>
    </div>
  );
}

function Avance({ actual, total }: { actual: number; total: number }) {
  return (
    <span className="diapositiva__avance" aria-hidden="true">
      {Array.from({ length: total }, (_, k) => (
        <span key={k} data-hecho={k <= actual ? 'si' : 'no'} />
      ))}
    </span>
  );
}

function DiapositivaDelHallazgo({ lectura, hallazgo: h, total, actual, totalDeDiapositivas, letra }: { lectura: Lectura; hallazgo: HallazgoLeido; total: number; actual: number; totalDeDiapositivas: number; letra: string | null }) {
  const i = lectura.informe;
  const [primero, ...resto] = h.explanation.split(/\n+/);
  return (
    <>
      <div className="diapositiva__arriba">
        <span className="diapositiva__rotulo diapositiva__rotulo--senal">
          Hallazgo {h.number} de {total}
        </span>
        <Avance actual={actual} total={totalDeDiapositivas} />
      </div>
      <h2 className="hallazgo__titulo">{h.title}</h2>
      <div className="hallazgo__cuerpo" data-evidencia={h.evidence.kind}>
        <div className="hallazgo__evidencia">
          {h.evidence.kind === 'CHARTS' ? <GraficosDelHallazgo lectura={lectura} hallazgo={h} /> : h.evidence.kind === 'FIGURE' ? <FiguraDelHallazgo lectura={lectura} hallazgo={h} conTabla={false} conLista /> : <FotosDelHallazgo hallazgo={h} />}
        </div>
        <div className="hallazgo__texto">
          {h.signals.length > 0 ? (
            <ul className="hallazgo__senales">
              {h.signals.map((s) => (
                <li key={s.letter} data-activa={letra === s.letter ? 'si' : 'no'}>
                  <span className="hallazgo__letra">{s.letter}</span>
                  {textoDeLaSenal(s)}
                </li>
              ))}
            </ul>
          ) : null}
          <p className="hallazgo__explicacion">{primero}</p>
          {resto.length > 0 ? <p className="hallazgo__explicacion hallazgo__explicacion--segunda">{resto.join(' ')}</p> : null}
          {/* DL-244: solo si el gráfico tiene un día sin registro (un círculo hueco que explicar). */}
          {hallazgoConDiasSinRegistro(i, h) ? (
            <span className="hallazgo__pie">
              <span className="hallazgo__hueco" aria-hidden="true" />
              Día sin registro: no cuenta como cero.
            </span>
          ) : null}
        </div>
      </div>
      <div className="diapositiva__abajo">
        <span>
          {primerNombre(lectura.nombre)} · {NOMBRE_DEL_AREA_EN_LA_SALIDA[i.area]} · {periodoDeLosGraficos(i)}
        </span>
        <span>← → para avanzar · Esc para salir</span>
      </div>
    </>
  );
}

/** El período del pie y de la cabecera: el de los gráficos («Mostrar desde»); «14/12» solo, si es un día. */
const periodoDeLosGraficos = (i: Lectura['informe'], conAnio = false): string => {
  const p = periodoQueSeMuestra(i.period, i.findings);
  return periodoEnNumeros(p.start, p.end, conAnio);
};

// ─── El PDF ──────────────────────────────────────────────────────────────────────────────────────

function InformeEnPdf({ lectura, volver }: { lectura: Lectura; volver: string }) {
  const i = lectura.informe;
  const a = i.author;
  // El PDF va siempre en Claro (tablero 12): mientras está abierto, la página entera, y al salir vuelve el tema elegido.
  useEffect(() => {
    const raiz = document.documentElement;
    const antes = raiz.getAttribute('data-tema');
    raiz.setAttribute('data-tema', 'claro');
    return () => {
      if (antes === null) raiz.removeAttribute('data-tema');
      else raiz.setAttribute('data-tema', antes);
    };
  }, []);
  return (
    <div className="pdf-fondo" data-salida="pdf">
      <div className="pdf__herramientas" data-no-imprimir>
        <button type="button" className="boton boton--primario" onClick={() => window.print()} data-descargar-pdf>
          Descargar PDF
        </button>
        <span className="nota">En el diálogo, elegí «Guardar como PDF». Sale en A4.</span>
        <Enlace className="boton boton--secundario" href={volver}>
          Volver a la revisión
        </Enlace>
      </div>
      <article className="pdf" aria-label="Informe de revisión en A4">
        <div className="pdf__franja" aria-hidden="true" />
        <header className="pdf__encabezado">
          <Marca />
          <span>
            Informe de revisión · {NOMBRE_DEL_AREA_EN_LA_SALIDA[i.area]}
            <br />
            Registrado el {fechaLarga(fechaEnLaZona(i.version.recordedAt, i.period.timeZone))}
            {i.version.previousNumber ? ` · versión ${i.version.number}` : ''}
          </span>
        </header>
        <div className="pdf__persona">
          <h1>{lectura.nombre}</h1>
          <p>
            <span>
              <b>Período</b> {periodoDeLosGraficos(i, true)}
            </span>
            <span>
              <b>Profesional</b> {a.name}
              {a.license ? ` · Matrícula ${a.license}` : ''}
            </span>
            <span>
              <b>Datos al</b> {fechaCorta(i.dataAsOf)}
            </span>
          </p>
        </div>
        <section className="pdf__resumen">
          <h2>En resumen</h2>
          <p>{i.decision.rationale || i.findings.map((h) => h.title).join('. ')}</p>
        </section>
        {i.findings.map((h) => (
          <section key={h.number} className="pdf__hallazgo">
            <h2>
              <span>Hallazgo {h.number}</span> {h.title}
            </h2>
            {h.evidence.kind === 'CHARTS' ? <GraficosDelHallazgo lectura={lectura} hallazgo={h} variante="pdf" /> : h.evidence.kind === 'FIGURE' ? <FiguraDelHallazgo lectura={lectura} hallazgo={h} conTabla /> : <FotosDelHallazgo hallazgo={h} paraImprimir />}
            {h.signals.length > 0 ? (
              <p className="pdf__senales">
                {h.signals.map((s) => (
                  <span key={s.letter}>
                    <b className="pdf__letra">{s.letter}</b> {textoDeLaSenal(s)}
                  </span>
                ))}
              </p>
            ) : null}
            <p>{h.explanation}</p>
          </section>
        ))}
        <div className="pdf__decision">
          <div>
            <b>Lo que decidimos</b>
            <p className="pdf__que">{TEXTO_DEL_RESULTADO[i.decision.result]}</p>
            {i.decision.nextAction.description ? <p>{i.decision.nextAction.description}</p> : null}
          </div>
          <div className="pdf__proxima">
            <b>Próxima revisión</b>
            <p className="pdf__fecha">{i.decision.nextAction.nextReviewAt ? fechaCorta(i.decision.nextAction.nextReviewAt) : '—'}</p>
          </div>
        </div>
        <footer className="pdf__pie">
          <span>{informeConDiasSinRegistro(i) ? `${PIE_DE_LOS_DIAS_SIN_REGISTRO} ` : ''}Los cambios se leen contra el objetivo de la persona.</span>
          <span>hecho con BE</span>
        </footer>
      </article>
    </div>
  );
}

