'use client';

/**
 * RR-12 (WP-RESUMEN-Y-REVISIONES): «Hitos del período» en las Revisiones de Nutrición y de Entrenamiento, una sola pieza.
 * - **La fuente es la Línea de tiempo del servidor** (API-DSH-04, `api.lineaDeTiempo`), con el tope de 366 días: el
 *   último año hasta hoy, y el rango se dice. Nada se une en el navegador: de la lista de Revisiones solo se toma, por su
 *   id, el resultado de cada revisión y si se aplicó.
 * - **Qué muestra:** las activaciones del plan, las versiones del objetivo y las revisiones, de lo más nuevo a lo más
 *   viejo (`hitosDelPeriodo`, del dominio). Las «Mantener» seguidas van en un renglón que se abre (RR-D4): «7 revisiones ·
 *   Mantener · may–nov · todas aplicadas»; si alguna está sin aplicar, el renglón lo dice.
 * - **Un enlace directo** (`revision=`) abre el grupo que la contiene y muestra todos los renglones si hiciera falta.
 *   «Ver la revisión» lleva a esa revisión de la lista, abierta y con el foco.
 * - **Una lectura que falla se dice** y se reintenta; un período sin hitos se dice solo si se leyó bien.
 */
import {
  COPY_HITOS as T,
  ETIQUETA_DE_RESULTADO,
  hitosDelPeriodo,
  renglonDeLaRevision,
  textoDelGrupo,
  TIPOS_DE_HITO_DE_LAS_REVISIONES,
  type AreaDeLasRevisiones,
  numero,
  type EntradaDeLineaDeTiempo,
  type LineaDeTiempoResponse,
  type RevisionDeLaLista,
} from '@be/domain';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Icono } from '../../../components/icono';
import { api, type Resultado } from '../../../lib/api';
import { diaDelAnioEnCurso, rangoCivil } from '../../../lib/formato';
import { useRevisionPedida } from './retorno-y-preparacion';
import { hoyEn, restarDias } from './seguimiento/estado';

/** El tope de la Línea de tiempo: 366 días, de hoy menos 365 a hoy. */
export const DIAS_DE_LOS_HITOS = 366;
/** Cuántas páginas de 50 se leen como mucho: lo que no entra se dice. */
const PAGINAS = 4;
/** Cuántos renglones se ven antes de «Ver los N renglones». */
export const RENGLONES_A_LA_VISTA = 6;

const DOMINIO: Readonly<Record<AreaDeLasRevisiones, 'NUTRITION' | 'TRAINING'>> = { NUTRICION: 'NUTRITION', ENTRENAMIENTO: 'TRAINING' };

type Lectura =
  | { readonly tipo: 'cargando' }
  | { readonly tipo: 'falla' }
  | { readonly tipo: 'sin-acceso' }
  | { readonly tipo: 'lista'; readonly entradas: readonly EntradaDeLineaDeTiempo[]; readonly recortada: boolean };

export function HitosDelPeriodo({
  area,
  token,
  asesoradoId,
  sesionPerdida,
  revisiones,
  onVerRevision,
}: {
  area: AreaDeLasRevisiones;
  token: string;
  asesoradoId: string;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
  /** Lo que la lista sabe de cada revisión: su resultado y si se aplicó. */
  revisiones: readonly RevisionDeLaLista[];
  /** Lleva a esa revisión de la lista, abierta y con el foco. */
  onVerRevision: (reviewId: string) => void;
}) {
  const id = useId();
  const hoy = hoyEn();
  const desde = restarDias(hoy, DIAS_DE_LOS_HITOS - 1);
  const [lectura, setLectura] = useState<Lectura>({ tipo: 'cargando' });
  const turno = useRef(0);
  const leer = useCallback(async () => {
    const este = ++turno.current;
    setLectura({ tipo: 'cargando' });
    const entradas: EntradaDeLineaDeTiempo[] = [];
    let cursor: string | null = null;
    for (let pagina = 0; pagina < PAGINAS; pagina++) {
      const desdeAca: string | null = cursor;
      const r: Resultado<LineaDeTiempoResponse> = await api.lineaDeTiempo(token, asesoradoId, {
        periodStart: desde,
        periodEnd: hoy,
        domain: DOMINIO[area],
        type: TIPOS_DE_HITO_DE_LAS_REVISIONES[area].join(','),
        counts: 'matching',
        limit: '50',
        ...(desdeAca ? { cursor: desdeAca } : {}),
      });
      if (este !== turno.current || sesionPerdida(r)) return;
      if (!r.ok) {
        // Un 404 es «sin acceso» (anti-enumeración); cualquier otra falla se declara.
        setLectura(r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND' ? { tipo: 'sin-acceso' } : { tipo: 'falla' });
        return;
      }
      entradas.push(...r.datos.data.entries);
      if (!r.datos.page.hasMore || r.datos.page.nextCursor === null) return setLectura({ tipo: 'lista', entradas, recortada: false });
      cursor = r.datos.page.nextCursor;
    }
    setLectura({ tipo: 'lista', entradas, recortada: true });
  }, [token, asesoradoId, sesionPerdida, area, desde, hoy]);
  useEffect(() => {
    void leer();
  }, [leer]);

  const renglones = useMemo(() => (lectura.tipo === 'lista' ? hitosDelPeriodo(lectura.entradas, revisiones) : []), [lectura, revisiones]);
  // Un enlace directo abre el grupo justo; abrir y cerrar después es de quien mira.
  const pedida = useRevisionPedida();
  const conLaPedida = pedida ? renglonDeLaRevision(renglones, pedida) : null;
  const [abiertos, setAbiertos] = useState<ReadonlySet<string>>(new Set());
  const [todos, setTodos] = useState(false);
  useEffect(() => {
    if (!conLaPedida) return;
    setAbiertos((a) => (a.has(conLaPedida) ? a : new Set([...a, conLaPedida])));
    if (renglones.findIndex((r) => r.clave === conLaPedida) >= RENGLONES_A_LA_VISTA) setTodos(true);
  }, [conLaPedida, renglones]);
  const alternar = (clave: string, abierto: boolean) =>
    setAbiertos((a) => {
      if (a.has(clave) === abierto) return a;
      const s = new Set(a);
      if (abierto) s.add(clave);
      else s.delete(clave);
      return s;
    });
  const aLaVista = todos ? renglones : renglones.slice(0, RENGLONES_A_LA_VISTA);

  return (
    <section className="hitos" aria-labelledby={`${id}-titulo`} data-hitos={lectura.tipo}>
      <div className="hitos__cabecera">
        <h3 id={`${id}-titulo`}>{T.titulo}</h3>
        <p className="nota hitos__rango">{T.rango(rangoCivil(desde, hoy))}</p>
      </div>
      {lectura.tipo === 'cargando' ? (
        <p className="nota" role="status">
          Leyendo la historia del seguimiento…
        </p>
      ) : null}
      {lectura.tipo === 'falla' ? (
        <p className="nota" role="alert">
          {T.noSeLeyo}{' '}
          <button type="button" className="boton boton--discreto boton--compacto" onClick={() => void leer()}>
            Reintentar<span className="visualmente-oculto"> la lectura de los hitos del período</span>
          </button>
        </p>
      ) : null}
      {lectura.tipo === 'sin-acceso' ? <p className="nota">{T.sinAcceso}</p> : null}
      {lectura.tipo === 'lista' && renglones.length === 0 ? <p className="nota">{T.sinHitos}</p> : null}
      {aLaVista.length > 0 ? (
        <ol className="hitos__lista">
          {aLaVista.map((r) =>
            r.tipo === 'GRUPO' ? (
              <li key={r.clave} className="hitos__item" data-hito-grupo={r.clave}>
                <details className="hitos__grupo" open={abiertos.has(r.clave)} onToggle={(e) => alternar(r.clave, e.currentTarget.open)}>
                  <summary className="hitos__renglon">
                    <span className="hitos__cuando">{diaDelAnioEnCurso(r.hasta, hoy)}</span>
                    <span className="hitos__que">
                      <Icono nombre="revision" tamano={15} /> {textoDelGrupo(r)}
                    </span>
                  </summary>
                  <ol className="hitos__lista hitos__lista--adentro">
                    {r.revisiones.map((h) => (
                      <li key={h.entrada.timelineEntryId} className="hitos__item">
                        <Renglon entrada={h.entrada} revision={h.revision} hoy={hoy} onVerRevision={onVerRevision} />
                      </li>
                    ))}
                  </ol>
                </details>
              </li>
            ) : (
              <li key={r.clave} className="hitos__item">
                <Renglon entrada={r.entrada} revision={r.revision} hoy={hoy} onVerRevision={onVerRevision} />
              </li>
            ),
          )}
        </ol>
      ) : null}
      {lectura.tipo === 'lista' && lectura.recortada ? <p className="nota">{T.recortada(lectura.entradas.length)}</p> : null}
      {renglones.length > RENGLONES_A_LA_VISTA ? (
        <button type="button" className="boton boton--discreto boton--compacto hitos__mas" aria-expanded={todos} onClick={() => setTodos((t) => !t)}>
          {todos ? T.verMenos : T.verTodos(renglones.length)}
        </button>
      ) : null}
    </section>
  );
}

const detalle = (e: EntradaDeLineaDeTiempo, rotulo: string): string | null => e.details.find((d) => d.label === rotulo)?.value ?? null;

/** Un hecho en un renglón: cuándo, qué y, si es una revisión, si se aplicó y «Ver la revisión». */
function Renglon({ entrada: e, revision, hoy, onVerRevision }: { entrada: EntradaDeLineaDeTiempo; revision: RevisionDeLaLista | null; hoy: string; onVerRevision: (reviewId: string) => void }) {
  const cuando = diaDelAnioEnCurso(e.occurredDate, hoy);
  const esRevision = e.eventType === 'NUTRITION_REVIEW_RECORDED' || e.eventType === 'TRAINING_REVIEW_RECORDED';
  const esObjetivo = e.eventType === 'NUTRITION_OBJECTIVE_SET' || e.eventType === 'TRAINING_OBJECTIVE_SET';
  if (esRevision) {
    const resultado = revision ? ETIQUETA_DE_RESULTADO[revision.result] : detalle(e, 'Resultado');
    const aplicacion = revision ? (revision.aplicada ? T.aplicada : T.sinAplicar) : null;
    return (
      <div className="hitos__renglon" data-hito="revision" data-hito-revision={e.source.id}>
        <span className="hitos__cuando">{cuando}</span>
        <span className="hitos__que">
          <Icono nombre="revision" tamano={15} /> Revisión{resultado ? ` · ${resultado}` : ''}
          {aplicacion ? <span className="tenue"> · {aplicacion}</span> : null}
        </span>
        <button type="button" className="boton boton--discreto boton--compacto" onClick={() => onVerRevision(e.source.id)}>
          {T.verLaRevision}
          <span className="visualmente-oculto"> del {cuando}</span>
        </button>
      </div>
    );
  }
  // Lo que dice el objetivo, en una línea: las calorías de Nutrición o el enunciado de Entrenamiento.
  // El servidor escribe «2100 kcal/día»: acá, con los miles como en el resto de BE («2.100»).
  const delObjetivo = esObjetivo ? ((detalle(e, 'Requerimiento energético estimado') ?? detalle(e, 'Objetivo'))?.replace(/\b\d{4,}\b/g, (n) => numero(Number(n))) ?? null) : null;
  return (
    <div className="hitos__renglon" data-hito={esObjetivo ? 'objetivo' : 'plan'}>
      <span className="hitos__cuando">{cuando}</span>
      <span className="hitos__que" title={delObjetivo ?? undefined}>
        <Icono nombre={esObjetivo ? 'objetivo' : 'plan'} tamano={15} /> {e.title}
        {delObjetivo ? <span className="tenue"> · {delObjetivo}</span> : null}
      </span>
    </div>
  );
}

/** Lo que la lista de Revisiones le pasa a los hitos: el resultado de cada revisión y si se aplicó. */
export const revisionesParaLosHitos = (lista: readonly { readonly reviewId: string; readonly result: RevisionDeLaLista['result']; readonly application: unknown }[]): RevisionDeLaLista[] =>
  lista.map((r) => ({ reviewId: r.reviewId, result: r.result, aplicada: r.application !== null }));
