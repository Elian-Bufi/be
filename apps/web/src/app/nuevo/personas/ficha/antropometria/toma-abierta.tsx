'use client';

/**
 * Una toma, entera, en un cajón ancho: a la izquierda sus medidas con lo que cambiaron; a la derecha, lo que se calculó con ella, cómo se
 * tomó y las fotos de esos días o, con una medida elegida, lo de esa medida (`medida-abierta.tsx`).
 * - **Contra cuál se compara** se elige: la anterior o la primera. Siempre dentro de lo que se tomó igual; si no, lo dice.
 * - Las medidas ya están leídas: se ven al abrir. El detalle —la historia de cada una, con qué se calculó— llega un momento después.
 * - En el teléfono es una sola columna, y la medida elegida va arriba de la lista.
 * - **Al corregir o anular una medida** se vuelve a leer todo en silencio: la toma, y también lo que las demás vistas dicen de ella.
 */
import { COPY_ANTROPOMETRIA, COPY_DESDE_EL_INICIO, NOMBRE_DE_LA_POSE, type EvaluacionAntropometricaApi } from '@be/domain';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Enlace } from '../../../../../components/enlace';
import { Icono } from '../../../../../components/icono';
import type { ChequeoDelComparador } from '../../../../../lib/fotos-de-chequeo';
import { useLaToma } from '../../../datos/antropometria';
import { useLasFotos } from '../../../datos/fotos-de-chequeo';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { SE_ABRE_EN_LA_ANTERIOR } from '../../../marco/secciones';
import { Falla } from '../../../piezas/falla';
import { NoEsta } from '../../../piezas/no-esta';
import { Novedad } from '../../../piezas/novedad';
import { Dato, Parte } from '../../../piezas/parte';
import { Segmento } from '../../../piezas/segmento';
import { Ventana } from '../../../piezas/ventana';
import { elDiaCivil } from '../../lectura';
import { useFicha } from '../usar-ficha';
import { CambiarMedida, type PorCambiar } from './cambiar-medida';
import { enLaToma, FAMILIA, FAMILIAS, hrefDeLaLamina, hrefDeMirando, vistaDesde, type Medida, type Toma } from './lectura';
import { comoSeTomo, lasVecinas, losRenglones, losSinEfecto } from './lectura-de-la-toma';
import { elParDe } from './lectura-de-las-fotos';
import { LaClaveDelCambio } from './linea';
import { LaMedida } from './medida-abierta';
import { UnCalculo, UnRenglon, type Contra } from './renglon';
import { UnaFoto } from './una-foto';
import type { LoLeido, QueSeMira } from './usar-lo-leido';

export function TomaAbierta({ leido, tomaId, mira }: { leido: LoLeido; tomaId: string; mira: QueSeMira }) {
  const { token, sesionPerdida, id, hoy } = useFicha();
  const toma = leido.tomas.find((t) => t.id === tomaId) ?? null;
  const { lectura, releer, enSilencio } = useLaToma(token, toma ? tomaId : null, sesionPerdida);
  const [contra, setContra] = useState<Contra>('anterior');
  const cajon = useRef<HTMLDivElement>(null);
  const [porCambiar, setPorCambiar] = useState<PorCambiar | null>(null);
  /** Lo que acaba de quedar. Se va con la medida: en otra no dice nada. */
  const [novedad, setNovedad] = useState<{ readonly de: string; readonly dice: string } | null>(null);
  const deQuien = `${tomaId} ${mira.filtros.medida ?? ''}`;
  const { releer: releerLasDemas } = leido;
  const releerTodo = useCallback(() => {
    enSilencio();
    releerLasDemas();
  }, [enSilencio, releerLasDemas]);
  const que = porCambiar?.que ?? null;
  const alQuedar = useCallback(() => {
    setPorCambiar(null);
    setNovedad({ de: deQuien, dice: que === 'anular' ? COPY_ANTROPOMETRIA.anulacionHecha : COPY_ANTROPOMETRIA.correccionHecha });
    releerTodo();
  }, [deQuien, que, releerTodo]);
  // Al anularla se van sus botones: el foco queda en su renglón, que es el que cambió.
  useEffect(() => {
    if (novedad) cajon.current?.querySelector<HTMLElement>('.be-toma-renglon[aria-pressed="true"]')?.focus({ preventScroll: true });
  }, [novedad]);
  if (!toma) {
    return <NoEsta que="esa toma" puedeSer="de otra persona o de otro profesional" todos={hrefDeMirando({ ...mira.filtros, vista: 'tomas', medida: null })} enFemenino reintentar={null} alCerrar={mira.cerrar} />;
  }
  const detalle = lectura.tipo === 'lista' ? lectura.valor : null;
  const { antes, despues } = lasVecinas(leido.tomas, toma.id);
  // Cada una, comparada con las que se tomaron como en esta toma.
  const medidas = leido.medidas.map((m) => vistaDesde(m, toma.id));
  const renglones = losRenglones(medidas, toma.id, detalle);
  const primera = leido.tomas[0]!;
  const hayQueElegir = antes !== null && antes.id !== primera.id;
  const elegida = mira.filtros.medida;
  const abrir = (cual: string, medida: string | null = elegida) => mira.abrir(cual, (f) => ({ ...f, medida }));
  const calculados = medidas.filter((m) => m.familia === 'calculos' && enLaToma(m, toma.id).tipo !== 'falta');
  const suya = medidas.find((m) => m.clave === elegida) ?? null;
  const laElegida = elegida !== null && (renglones.some((r) => r.clave === elegida) || suya) ? elegida : null;
  // La medición se busca en lo último que se leyó: si cambió en otro lado, la ventana de corregir lo sabe.
  const suMedicion = porCambiar ? (detalle?.measurements.find((m) => m.measurementId === porCambiar.medicion.measurementId) ?? porCambiar.medicion) : null;
  return (
    <>
      <div ref={cajon} className="be-toma-cajon">
        <Ventana
          titulo={`Toma del ${elDiaCivil(toma.dia, hoy)}`}
          bajada={antes ? 'Al lado de cada medida, cuánto cambió. Tocala para ver su historia.' : COPY_DESDE_EL_INICIO.primeraToma}
          ancho="cajon"
          enLaDireccion
          queMuestra={toma.id}
          alCerrar={mira.cerrar}
          pie={
            <div className="be-toma__pie">
              {antes ? (
                <button type="button" className="be-boton be-boton--secundario" onClick={() => abrir(antes.id)}>
                  <Icono nombre="izquierda" tamano={18} />
                  <span className="visualmente-oculto">La toma anterior, del </span>
                  {elDiaCivil(antes.dia, hoy)}
                </button>
              ) : null}
              {despues ? (
                <button type="button" className="be-boton be-boton--secundario" onClick={() => abrir(despues.id)}>
                  <span className="visualmente-oculto">La toma que sigue, del </span>
                  {elDiaCivil(despues.dia, hoy)}
                  <Icono nombre="derecha" tamano={18} />
                </button>
              ) : null}
              <Enlace href={hrefDeLaLamina(id, toma.id)} className="be-boton be-boton--secundario">
                Armar la lámina
                <span className="visualmente-oculto">. {SE_ABRE_EN_LA_ANTERIOR}</span>
              </Enlace>
            </div>
          }
        >
          {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'el detalle de esta toma')} reintentar={() => releer()} /> : null}
          {lectura.tipo === 'lista' && lectura.sinActualizar ? <Falla texto="No se pudo volver a leer la toma: lo que se ve es de antes." reintentar={enSilencio} /> : null}
          <Novedad dice={novedad?.de === deQuien ? novedad.dice : null} />
          <div className="be-toma" data-con-medida={laElegida ? '' : undefined}>
            <div className="be-toma__medidas">
              {hayQueElegir ? (
                <Segmento<Contra>
                  etiqueta="Con cuál se compara"
                  valor={contra}
                  opciones={[
                    { valor: 'anterior', texto: `Con la del ${elDiaCivil(antes.dia, hoy)}` },
                    { valor: 'primera', texto: `Con la primera, ${elDiaCivil(primera.dia, hoy)}` },
                  ]}
                  alElegir={setContra}
                />
              ) : null}
              {FAMILIAS.filter((f) => renglones.some((r) => r.familia === f)).map((f) => (
                <section key={f} aria-label={FAMILIA[f]}>
                  <h3>{FAMILIA[f]}</h3>
                  <ul>
                    {renglones
                      .filter((r) => r.familia === f)
                      .map((r) => (
                        <li key={r.id}>
                          <UnRenglon renglon={r} tomas={leido.tomas} toma={toma} contra={antes ? contra : null} elegida={r.clave === laElegida} alTocar={() => abrir(toma.id, r.clave === laElegida ? null : r.clave)} />
                        </li>
                      ))}
                  </ul>
                </section>
              ))}
              {antes ? (
                <p className="be-nota be-antropo__clave">
                  La flecha dice para dónde fue: <LaClaveDelCambio />
                </p>
              ) : null}
              <p className="be-nota">{COPY_DESDE_EL_INICIO.sinErrorDeMedicion}</p>
            </div>
            <div className="be-toma__lado">
              {laElegida ? (
                <LaMedida key={laElegida} clave={laElegida} medida={suya} renglones={renglones.filter((r) => r.clave === laElegida)} toma={toma} detalle={detalle} cargando={lectura.tipo === 'cargando'} leido={leido} alAbrir={abrir} alCambiar={setPorCambiar} />
              ) : (
                <LaTomaEntera leido={leido} toma={toma} detalle={detalle} cargando={lectura.tipo === 'cargando'} calculados={calculados} contra={contra} mira={mira} alAbrir={abrir} />
              )}
            </div>
          </div>
        </Ventana>
      </div>
      {/* Al lado del cajón y no adentro: es otra ventana, con sus medidas. Con otra medida a la vista no tiene de qué hablar. */}
      {porCambiar && suMedicion && porCambiar.medicion.metric === elegida ? <CambiarMedida loQue={{ ...porCambiar, medicion: suMedicion }} releer={releerTodo} alQuedar={alQuedar} alCerrar={() => setPorCambiar(null)} /> : null}
    </>
  );
}

// ─── Lo de la toma entera ─────────────────────────────────────────────────────────────────────

function LaTomaEntera({
  leido,
  toma,
  detalle,
  cargando,
  calculados,
  contra,
  mira,
  alAbrir,
}: {
  leido: LoLeido;
  toma: Toma;
  detalle: EvaluacionAntropometricaApi | null;
  cargando: boolean;
  calculados: readonly Medida[];
  contra: Contra;
  mira: QueSeMira;
  alAbrir: (toma: string, medida: string | null) => void;
}) {
  const { hoy, zona } = useFicha();
  const chequeo = leido.conFotos.get(toma.id) ?? null;
  const sinEfecto = detalle ? losSinEfecto(detalle) : [];
  return (
    <>
      <Parte titulo="Lo que se calcula con la toma">
        {calculados.length === 0 ? (
          <p className="be-nota">{sinEfecto.length > 0 ? 'Ninguno de sus cálculos vale hoy.' : 'Con esta toma no se guardó ningún cálculo.'}</p>
        ) : (
          <ul className="be-toma-calculos">
            {calculados.map((m) => (
              <li key={m.clave}>
                <UnCalculo medida={m} tomas={leido.tomas} toma={toma} contra={contra} alTocar={() => alAbrir(toma.id, m.clave)} />
              </li>
            ))}
          </ul>
        )}
        {sinEfecto.length > 0 ? (
          <p className="be-nota be-toma__sin-efecto">
            Sin efecto, porque se anuló o se corrigió una medida que usaban: {sinEfecto.map((n, i) => (i === 0 ? n : enMinuscula(n))).join(', ')}.
          </p>
        ) : null}
      </Parte>
      <Parte titulo="Cómo se tomó">
        {detalle ? (
          <>
            <dl className="be-datos">
              {comoSeTomo(detalle, hoy, zona).map((d) => (
                <Dato key={d.nombre} nombre={d.nombre} valor={d.valor} falta={d.falta} />
              ))}
            </dl>
            {detalle.context ? <p className="be-toma__nota">{detalle.context}</p> : null}
          </>
        ) : cargando ? (
          <Espera que="cómo se tomó" />
        ) : (
          <p className="be-nota">No se pudo leer.</p>
        )}
      </Parte>
      {chequeo ? <LasFotosDeEsosDias key={chequeo.id} chequeo={chequeo} todos={leido.fotos?.chequeos ?? []} mismoDia={chequeo.fecha === toma.dia} mira={mira} /> : null}
    </>
  );
}

const enMinuscula = (n: string): string => n.charAt(0).toLowerCase() + n.slice(1);

function Espera({ que }: { que: string }) {
  return (
    <div role="status" aria-busy="true">
      <span className="visualmente-oculto">Leyendo {que}…</span>
      <span className="be-espera be-toma__espera" aria-hidden="true" />
    </div>
  );
}

// ─── Las fotos de esos días ───────────────────────────────────────────────────────────────────

/** Cada foto que se pide queda registrada: se piden recién cuando esta parte se ve. */
function useSeVe() {
  const ref = useRef<HTMLDivElement>(null);
  const [seVio, setSeVio] = useState(false);
  useEffect(() => {
    const e = ref.current;
    if (!e || seVio) return;
    const mirar = new IntersectionObserver((vistas) => (vistas.some((v) => v.isIntersecting) ? setSeVio(true) : undefined));
    mirar.observe(e);
    return () => mirar.disconnect();
  }, [seVio]);
  return [ref, seVio] as const;
}

function LasFotosDeEsosDias({ chequeo, todos, mismoDia, mira }: { chequeo: ChequeoDelComparador; todos: readonly ChequeoDelComparador[]; mismoDia: boolean; mira: QueSeMira }) {
  const { token, sesionPerdida, id, hoy } = useFicha();
  const [ref, seVio] = useSeVe();
  const { foto, reintentar } = useLasFotos(token, id, seVio ? chequeo.fotos.map((f) => f.fotoId) : [], sesionPerdida);
  return (
    <Parte titulo={mismoDia ? 'Las fotos de ese día' : `Las fotos del ${elDiaCivil(chequeo.fecha, hoy)}`}>
      <div ref={ref} className="be-toma-fotos">
        {chequeo.fotos.map((f) => (
          <UnaFoto key={f.fotoId} foto={foto(f.fotoId)} que={`${NOMBRE_DE_LA_POSE[f.pose]}, ${elDiaCivil(chequeo.fecha, hoy)}`} reintentar={reintentar} />
        ))}
      </div>
      {todos.length > 1 ? (
        <Enlace href={hrefDeMirando({ ...mira.filtros, vista: 'fotos', como: 'lado', medida: null, ...elParDe(todos, chequeo) })} className="be-boton be-boton--secundario be-boton--compacto">
          Comparar sus fotos
        </Enlace>
      ) : null}
    </Parte>
  );
}
