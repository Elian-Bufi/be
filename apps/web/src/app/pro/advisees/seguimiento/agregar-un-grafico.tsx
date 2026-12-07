'use client';

/**
 * «Agregar un gráfico» desde la revisión que se prepara (pedido de Elián del 2026-12-07; DL-233, a ratificar). Sumar un
 * gráfico de Analizar pedía ir a Analizar antes de empezar la revisión y tocar «Para la revisión» en cada uno; ahora se
 * suma desde el mismo formulario, en un cuadro con tres caminos:
 * - **«Sugeridos de <área>»:** los gráficos del registro que se ofrecen con esta persona y van en esta revisión (los del
 *   área, y después los de Antropometría y los cruces), con el ejercicio que se elige arriba;
 * - **«Tus enfoques»** (GR-27, API-GRF-01): elegís un enfoque y uno de sus gráficos;
 * - **«Armá uno»:** «Armá tu gráfico» (GR-26) en el mismo cuadro, con «Agregar a la revisión» al final.
 *
 * Cada gráfico se ve antes de sumarlo, con el período de la revisión, y se guarda como desde Analizar (`chart: 'ANALYSIS'`,
 * `agregar-un-grafico-reglas.ts`): al final, con la nota vacía. Es un solo cuadro (`CuadroEnfocado`): «Armá uno» es un
 * paso de este cuadro, no otro encima. Se carga a pedido (`next/dynamic` en `graficos-adjuntos.tsx`), con el registro de
 * los gráficos: una revisión que no lo abre no lo baja. Lee lo disponible del período una vez, para la lista y la vista
 * previa; los enfoques, recién al abrirlo.
 */
import { claveDelGraficoAdjunto, NOMBRE_DEL_AREA, type GraficoDelEnfoque } from '@be/domain';
import { useId, useMemo, useState, type SyntheticEvent } from 'react';
import { createPortal } from 'react-dom';
import { CuadroEnfocado } from '../../../../components/cuadro-enfocado';
import { BloqueDeEstado, Cargando } from '../../../../components/estados';
import type { Resultado } from '../../../../lib/api';
import { rangoCivil } from '../../../../lib/formato';
import { useCompositor } from '../graficos/arma-tu-grafico/compositor-en-pantalla';
import { contextoDelRegistro } from '../graficos/cruces/preguntas-con-graficos';
import type { PeriodoDelGrafico } from '../graficos/eje-de-fechas';
import { useEnfoques } from '../graficos/patrones/lecturas-de-los-enfoques';
import { COPY_DE_PATRONES, ejercicioPorDefectoDePatrones, ejerciciosParaElegir } from '../graficos/patrones/patrones';
import { REGISTRO_DE_GRAFICOS } from '../graficos/registros';
import type { AreaDeLaBandeja } from '../resumen-del-area/bandeja';
import { deUnEnfoque, graficoDelArmado, motivoDelArmado, motivoParaNoSumar, sugeridosDeLaRevision, type OpcionParaLaRevision } from './agregar-un-grafico-reglas';
import { ProveedorDeUnGrafico, textoDeFalla, useSeguimiento } from './contexto';
import { hoyEn } from './estado';
import { DibujoDelGraficoDeAnalizar } from './grafico-de-analizar-adjunto';
import { accesoDeLosDisponibles } from './selector';
import { useDisponibles } from './series';

export const COPY_AGREGAR_UN_GRAFICO = {
  titulo: 'Agregar un gráfico',
  deDonde: 'De dónde',
  sugeridos: (area: string) => `Sugeridos de ${area}`,
  enfoques: 'Tus enfoques',
  armar: 'Armá uno',
  conElPeriodo: (rango: string) => `Con el período de la revisión, ${rango}. Se suma al final, con su nota para escribir.`,
  vistaPrevia: 'Vista previa',
  sinElegir: 'Elegí un gráfico para verlo con el período de la revisión.',
  yaEsta: 'ya está en la revisión',
  agregar: 'Agregar a la revisión',
  sinSugeridos: (area: string) => `Con esta persona y este período no hay gráficos sugeridos para una revisión de ${area}.`,
  sinEnfoques: 'Todavía no tenés enfoques. Los armás en «Patrones», en la ficha de cada persona.',
  enfoque: 'Enfoque',
  sinGraficosDelEnfoque: (area: string) => `Ninguno de los gráficos de este enfoque se puede dibujar acá: con esta persona y este período, ninguno va en una revisión de ${area}.`,
  pistaDelNombre: 'El nombre se ve con el gráfico en la revisión.',
  noSeLeyo: 'lo que se puede graficar en el período de la revisión',
} as const;

const C = COPY_AGREGAR_UN_GRAFICO;

type Camino = 'SUGERIDOS' | 'ENFOQUES' | 'ARMAR';

export interface PropsDeAgregarUnGrafico {
  readonly abierto: boolean;
  readonly area: AreaDeLaBandeja;
  readonly periodo: { readonly start: string; readonly end: string };
  readonly lectura: { readonly token: string; readonly asesoradoId: string; readonly sesionPerdida: (r: Resultado<unknown>) => boolean };
  /** Las claves de los gráficos que ya están en la revisión (`claveDelGraficoAdjunto`). */
  readonly elegidos: ReadonlySet<string>;
  /** Cuántos más entran, hasta `MAXIMO_DE_GRAFICOS_ADJUNTOS`. */
  readonly lugar: number;
  readonly onAgregar: (graph: GraficoDelEnfoque, titulo: string) => void;
  readonly onCerrar: () => void;
}

/**
 * El cuadro, con las lecturas de un gráfico en el período de la revisión (el mismo marco que la vista previa de cada uno).
 * Va fuera del formulario de la revisión, en `body`: un Enter en el nombre de un armado enviaba la revisión (el envío
 * implícito de un `<form>`), y sus avisos escuchaban los campos del cuadro. Por lo mismo, el teclado y el foco del cuadro
 * no siguen hacia el formulario (en React, un portal los propaga a sus ancestros).
 */
export function AgregarUnGrafico(p: PropsDeAgregarUnGrafico) {
  const corta = (e: SyntheticEvent) => e.stopPropagation();
  return createPortal(
    <div className="agregar-un-grafico__fuera-del-formulario" onKeyDown={corta} onFocus={corta} onBlur={corta} onSubmit={corta}>
      <ProveedorDeUnGrafico token={p.lectura.token} asesoradoId={p.lectura.asesoradoId} sesionPerdida={p.lectura.sesionPerdida} desde={p.periodo.start} hasta={p.periodo.end}>
        <CuadroDeAgregar {...p} />
      </ProveedorDeUnGrafico>
    </div>,
    document.body,
  );
}

function CuadroDeAgregar({ abierto, area, periodo, lectura, elegidos, lugar, onAgregar, onCerrar }: PropsDeAgregarUnGrafico) {
  const id = useId();
  const { token, sesionPerdida } = useSeguimiento();
  const disponibles = useDisponibles();
  const acceso = useMemo(() => accesoDeLosDisponibles(disponibles), [disponibles]);
  const contexto = useMemo(() => contextoDelRegistro(acceso, disponibles), [acceso, disponibles]);
  const periodoDelGrafico: PeriodoDelGrafico = useMemo(() => ({ desde: periodo.start, hasta: periodo.end, hoy: hoyEn(), desdeElVinculo: null }), [periodo.start, periodo.end]);
  const [camino, setCamino] = useState<Camino>('SUGERIDOS');
  const [elegida, setElegida] = useState<string | null>(null);
  // El ejercicio de los gráficos de un ejercicio, como en «Patrones»: abre en el básico con más sesiones.
  const paraElegir = useMemo(() => ejerciciosParaElegir(disponibles.ejercicios), [disponibles.ejercicios]);
  const [ejercicio, setEjercicio] = useState<string | null>(null);
  const preferido = ejercicio !== null && paraElegir.some((x) => x.exerciseKey === ejercicio) ? ejercicio : ejercicioPorDefectoDePatrones(disponibles.ejercicios);
  const enfoques = useEnfoques(token, sesionPerdida);
  const [enfoqueId, setEnfoqueId] = useState<string | null>(null);
  const armar = useCompositor({ abierto: abierto && camino === 'ARMAR', acceso, ejercicios: disponibles.ejercicios, medidas: disponibles.antropometria, lectura, periodo: periodoDelGrafico, pistaDelNombre: C.pistaDelNombre });

  const sugeridos = useMemo(() => (disponibles.cargando ? [] : sugeridosDeLaRevision(contexto, REGISTRO_DE_GRAFICOS, area, preferido)), [disponibles.cargando, contexto, area, preferido]);
  const mios = enfoques.lectura.tipo === 'lista' ? enfoques.lectura.enfoques : [];
  const enfoque = mios.find((e) => e.setId === enfoqueId) ?? mios[0] ?? null;
  const delEnfoque = useMemo(() => (enfoque && !disponibles.cargando ? deUnEnfoque(enfoque.content.charts, contexto, REGISTRO_DE_GRAFICOS, area, preferido) : []), [enfoque, disponibles.cargando, contexto, area, preferido]);
  const opciones = camino === 'SUGERIDOS' ? sugeridos : camino === 'ENFOQUES' ? delEnfoque : [];
  const opcion = opciones.find((o) => o.clave === elegida) ?? null;

  const delArmado = armar.armado.series.length > 0 ? graficoDelArmado(armar.armado) : null;
  // Lo armado, como una opción más: con eso se sabe si ya está en la revisión (las mismas series y el mismo modo).
  const armadoComoOpcion = delArmado ? { clave: claveDelGraficoAdjunto({ chart: 'ANALYSIS', graph: delArmado }) } : null;
  const principal =
    camino === 'ARMAR'
      ? {
          texto: C.agregar,
          apagado: lugar <= 0 || (armadoComoOpcion && elegidos.has(armadoComoOpcion.clave)) ? motivoParaNoSumar(armadoComoOpcion, elegidos, lugar) : (armar.apagado ?? (delArmado ? motivoDelArmado(delArmado, area) : null)),
          alTocar: () => {
            if (!delArmado) return;
            onAgregar(delArmado, delArmado.kind === 'CUSTOM' ? delArmado.title : C.titulo);
            armar.vaciar();
          },
        }
      : {
          texto: C.agregar,
          apagado: motivoParaNoSumar(opcion, elegidos, lugar),
          alTocar: () => {
            if (!opcion) return;
            onAgregar(opcion.graph, opcion.titulo);
            setElegida(null);
          },
        };

  const caminos: readonly { readonly clave: Camino; readonly texto: string }[] = [
    { clave: 'SUGERIDOS', texto: C.sugeridos(NOMBRE_DEL_AREA[area]) },
    { clave: 'ENFOQUES', texto: C.enfoques },
    { clave: 'ARMAR', texto: C.armar },
  ];

  return (
    <CuadroEnfocado
      abierto={abierto}
      forma="panel"
      titulo={C.titulo}
      sobretitulo={`Revisión de ${NOMBRE_DEL_AREA[area]}`}
      conCambios={camino === 'ARMAR' && armar.conCambios}
      ancho
      principal={principal}
      onCerrar={onCerrar}
      className="agregar-un-grafico"
    >
      <p className="nota">{C.conElPeriodo(rangoCivil(periodo.start, periodo.end))}</p>
      <fieldset className="segmentos agregar-un-grafico__caminos" data-caminos-para-agregar>
        <legend>{C.deDonde}</legend>
        <div className="segmentos__fila">
          {caminos.map((x) => (
            <label key={x.clave} className="segmento">
              <input
                type="radio"
                name={`${id}-camino`}
                checked={camino === x.clave}
                onChange={() => {
                  setCamino(x.clave);
                  setElegida(null);
                }}
                data-camino={x.clave}
              />
              {x.texto}
            </label>
          ))}
        </div>
      </fieldset>

      {camino === 'ARMAR' ? (
        <div data-armar-para-la-revision>{armar.cuerpo}</div>
      ) : disponibles.cargando ? (
        <Cargando forma="lista" que="los gráficos que se pueden sumar" />
      ) : disponibles.falla && disponibles.ejercicios === null && !disponibles.nutricion && disponibles.antropometria === null ? (
        <BloqueDeEstado tipo="error" icono="aviso" onReintentar={disponibles.recargar} textoDelBoton="Reintentar" rol="alert">
          {textoDeFalla(disponibles.falla, C.noSeLeyo)}
        </BloqueDeEstado>
      ) : (
        <>
          {camino === 'ENFOQUES' ? (
            enfoques.lectura.tipo === 'cargando' ? (
              <Cargando forma="lista" que="tus enfoques" />
            ) : enfoques.lectura.tipo === 'error' ? (
              <BloqueDeEstado tipo="error" icono="aviso" onReintentar={() => void enfoques.recargar()} textoDelBoton="Reintentar" rol="alert">
                {textoDeFalla(enfoques.lectura.motivo, 'tus enfoques')}
              </BloqueDeEstado>
            ) : mios.length === 0 ? (
              <p className="nota" data-sin-enfoques>
                {C.sinEnfoques}
              </p>
            ) : (
              <div className="campo">
                <label htmlFor={`${id}-enfoque`}>{C.enfoque}</label>
                <select
                  id={`${id}-enfoque`}
                  value={enfoque?.setId ?? ''}
                  onChange={(e) => {
                    setEnfoqueId(e.target.value);
                    setElegida(null);
                  }}
                >
                  {mios.map((e) => (
                    <option key={e.setId} value={e.setId}>
                      {e.name} · {e.content.charts.length === 1 ? '1 gráfico' : `${e.content.charts.length} gráficos`}
                    </option>
                  ))}
                </select>
              </div>
            )
          ) : null}
          {paraElegir.length > 1 && opcionesConEjercicio(camino === 'SUGERIDOS' ? sugeridos : delEnfoque) ? (
            <div className="campo campo--en-linea">
              <label htmlFor={`${id}-ejercicio`}>{COPY_DE_PATRONES.ejercicioDeLosGraficos}</label>
              <select id={`${id}-ejercicio`} value={preferido ?? ''} onChange={(e) => setEjercicio(e.target.value)} aria-describedby={`${id}-ejercicio-nota`}>
                {paraElegir.map((x) => (
                  <option key={x.exerciseKey} value={x.exerciseKey}>
                    {x.name} · {COPY_DE_PATRONES.sesionesDelEjercicio(x.sessions)}
                  </option>
                ))}
              </select>
              <span id={`${id}-ejercicio-nota`} className="nota">
                {COPY_DE_PATRONES.ejercicioDeLosGraficosNota}
              </span>
            </div>
          ) : null}
          {camino === 'SUGERIDOS' && sugeridos.length === 0 ? <p className="nota">{C.sinSugeridos(NOMBRE_DEL_AREA[area])}</p> : null}
          {camino === 'ENFOQUES' && enfoque && delEnfoque.length === 0 ? <p className="nota">{C.sinGraficosDelEnfoque(NOMBRE_DEL_AREA[area])}</p> : null}
          {opciones.length > 0 ? <ListaDeOpciones id={`${id}-${camino}`} opciones={opciones} elegida={opcion?.clave ?? null} elegidos={elegidos} onElegir={setElegida} /> : null}
          {opciones.length > 0 ? (
            <section className="agregar-un-grafico__vista-previa" aria-label={C.vistaPrevia} data-vista-previa-para-la-revision>
              <h3>{C.vistaPrevia}</h3>
              {opcion ? <DibujoDelGraficoDeAnalizar key={opcion.clave} graph={opcion.graph} disponibles={disponibles} /> : <p className="nota">{C.sinElegir}</p>}
            </section>
          ) : null}
        </>
      )}
    </CuadroEnfocado>
  );
}

/** Si alguna opción depende del ejercicio elegido (lleva uno): solo entonces se ofrece elegirlo. */
const opcionesConEjercicio = (opciones: readonly OpcionParaLaRevision[]): boolean => opciones.some((o) => o.graph.kind === 'SUGGESTED' && o.graph.exercise !== null);

/** Los gráficos que se pueden sumar, como un grupo de radios: uno ya en la revisión se ve, y lo dice. */
function ListaDeOpciones({ id, opciones, elegida, elegidos, onElegir }: { id: string; opciones: readonly OpcionParaLaRevision[]; elegida: string | null; elegidos: ReadonlySet<string>; onElegir: (clave: string) => void }) {
  return (
    <fieldset className="agregar-un-grafico__opciones" data-opciones-para-la-revision>
      <legend className="visualmente-oculto">Gráficos que se pueden sumar</legend>
      <ul className="agregar-un-grafico__lista">
        {opciones.map((o) => {
          const yaEsta = elegidos.has(o.clave);
          return (
            <li key={o.clave}>
              <label className="casilla agregar-un-grafico__opcion" data-ya-en-la-revision={yaEsta ? 'si' : undefined}>
                <input type="radio" name={`${id}-grafico`} checked={elegida === o.clave} onChange={() => onElegir(o.clave)} data-opcion-para-la-revision={o.clave} />
                <span>
                  <b>{o.titulo}</b> <span className="tenue">· {o.detalle}</span>
                  {yaEsta ? <span className="tenue"> · {C.yaEsta}</span> : null}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

