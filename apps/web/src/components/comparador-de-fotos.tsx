'use client';

/**
 * DL-235 (ratificada por Dirección el 2026-12-10; RF-INF-08) · `ComparadorDeFotos`: dos chequeos de una misma pose, lado a lado o con una cortina.
 * Reutilizable: lo usa la sección «Fotos de chequeo» de Antropometría y lo puede usar el informe de la revisión (la
 * selección sale por `alCambiar`, y lo de arriba a la derecha va en `acciones`, por ejemplo «Agregar al informe»).
 *
 * No lee la API: recibe los chequeos (fechas y poses), cómo está cada foto (`foto`) y a quién pedirle las que muestra
 * (`pedirFotos`, que con `useFotosParaComparar` llama a API-FCH-06). Así el informe puede volver a dibujar una comparación
 * guardada con el acceso de ese momento: una foto que la persona borró o dejó de compartir se ve como «Foto retirada» y
 * nunca se reemplaza por otra (RN-INF-04, RN-INF-06).
 *
 * Accesibilidad (WCAG 2.2 AA):
 * - las poses son pestañas (`tablist`), con flechas, Inicio y Fin; cómo comparar, un grupo de opciones (`radiogroup`);
 * - las fechas son botones que dicen si están elegidos (`aria-pressed`);
 * - la cortina es un deslizador (`slider`) que se mueve con flechas, Re Pág, Av Pág, Inicio y Fin, y con el puntero; dice
 *   su valor en palabras (`aria-valuetext`);
 * - cada foto tiene su texto alternativo (pose y fecha), y la retirada lo dice en texto, no solo con un dibujo.
 * Los colores salen de los tokens (`tokens.css`).
 */
import { COPY_FOTOS_DE_CHEQUEO, NOMBRE_DE_LA_POSE, POSES_DE_CHEQUEO, chequeosConLaPose, comparacionInicial, diasEntreChequeos, elegirFecha, moverLaCortina, type ParDeChequeos, type PoseDeChequeo } from '@be/domain';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import type { ChequeoDelComparador, FotoDelComparador } from '../lib/fotos-de-chequeo';
import './comparador-de-fotos.css';

const C = COPY_FOTOS_DE_CHEQUEO.comparar;

export type ModoDeComparar = 'lado-a-lado' | 'cortina';

/** Lo que se está comparando: la pose, los dos chequeos, cómo y dónde está la cortina (de 0 a 100). */
export interface SeleccionDelComparador {
  readonly pose: PoseDeChequeo;
  readonly antes: string | null;
  readonly despues: string | null;
  readonly modo: ModoDeComparar;
  readonly cortina: number;
}

/** «6 nov»: la fecha corta de un chequeo, sin la zona del navegador (la fecha es civil). */
export function fechaCorta(fecha: string): string {
  const d = new Date(`${fecha}T12:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return fecha;
  return new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(d).replace('.', '');
}

/** Cada cuánto se revisa si una ruta está por vencer (las rutas valen 15 minutos). */
const REVISAR_LAS_RUTAS_MS = 30_000;

export function ComparadorDeFotos({
  chequeos,
  foto,
  pedirFotos,
  seleccionInicial,
  alCambiar,
  titulo,
  eyebrow = C.eyebrow,
  acciones,
  avisarSoloAlTocar = false,
}: {
  /**
   * Revisión del PR 397: `alCambiar` solo avisa lo que eligió la persona (una pose, una fecha, cómo comparar), nunca lo
   * que el comparador acomodó solo al abrirse: así el informe no reescribe en silencio la comparación guardada.
   */
  avisarSoloAlTocar?: boolean;
  chequeos: readonly ChequeoDelComparador[];
  foto: (fotoId: string) => FotoDelComparador;
  pedirFotos: (fotoIds: readonly (string | null | undefined)[]) => void;
  seleccionInicial?: Partial<SeleccionDelComparador>;
  alCambiar?: (seleccion: SeleccionDelComparador) => void;
  titulo?: string;
  eyebrow?: string;
  acciones?: ReactNode;
}) {
  const paraComparar = useMemo(() => chequeos.map((c) => ({ id: c.id, fecha: c.fecha, poses: c.fotos.map((f) => f.pose) })), [chequeos]);
  const poseInicial = seleccionInicial?.pose ?? POSES_DE_CHEQUEO.find((p) => chequeosConLaPose(paraComparar, p).length >= 2) ?? POSES_DE_CHEQUEO.find((p) => chequeosConLaPose(paraComparar, p).length > 0) ?? 'FRONT';
  const [pose, setPose] = useState<PoseDeChequeo>(poseInicial);
  const [par, setPar] = useState<ParDeChequeos>(() =>
    comparacionInicial(paraComparar, poseInicial, seleccionInicial?.antes !== undefined || seleccionInicial?.despues !== undefined ? { antes: seleccionInicial?.antes ?? null, despues: seleccionInicial?.despues ?? null } : null),
  );
  const [modo, setModo] = useState<ModoDeComparar>(seleccionInicial?.modo ?? 'cortina');
  const [cortina, setCortina] = useState<number>(seleccionInicial?.cortina ?? 50);
  const idDelTitulo = useId();
  const idDeLasFechas = useId();
  const tocado = useRef(false);
  const tocar = <T,>(f: (x: T) => void) => (x: T) => {
    tocado.current = true;
    f(x);
  };

  // Si cambian los chequeos (otra lectura), el par se vuelve a elegir con lo que hay, conservando lo que se pueda.
  useEffect(() => {
    setPar((actual) => comparacionInicial(paraComparar, pose, actual));
  }, [paraComparar, pose]);

  const conLaPose = chequeosConLaPose(paraComparar, pose);
  const chequeoDe = (id: string | null) => (id ? (chequeos.find((c) => c.id === id) ?? null) : null);
  const fotoIdDe = (id: string | null) => chequeoDe(id)?.fotos.find((f) => f.pose === pose)?.fotoId ?? null;
  const fotoAntes = fotoIdDe(par.antes);
  const fotoDespues = fotoIdDe(par.despues);

  // Pide las dos fotos que se muestran, y las vuelve a pedir antes de que venza su ruta.
  useEffect(() => {
    pedirFotos([fotoAntes, fotoDespues]);
    const revisar = setInterval(() => pedirFotos([fotoAntes, fotoDespues]), REVISAR_LAS_RUTAS_MS);
    return () => clearInterval(revisar);
  }, [fotoAntes, fotoDespues, pedirFotos]);

  useEffect(() => {
    if (avisarSoloAlTocar && !tocado.current) return;
    alCambiar?.({ pose, antes: par.antes, despues: par.despues, modo, cortina });
  }, [alCambiar, avisarSoloAlTocar, pose, par.antes, par.despues, modo, cortina]);

  const fechaAntes = chequeoDe(par.antes)?.fecha ?? null;
  const fechaDespues = chequeoDe(par.despues)?.fecha ?? null;

  return (
    <section className="comparador-de-fotos" aria-labelledby={idDelTitulo}>
      <div className="comparador-de-fotos__cabeza">
        <div className="comparador-de-fotos__titulos">
          <p className="comparador-de-fotos__eyebrow" id={titulo ? undefined : idDelTitulo}>
            {eyebrow}
          </p>
          {titulo ? (
            <h2 className="comparador-de-fotos__titulo" id={idDelTitulo}>
              {titulo}
            </h2>
          ) : null}
        </div>
        {acciones ? <div className="comparador-de-fotos__acciones">{acciones}</div> : null}
      </div>

      <div className="comparador-de-fotos__controles">
        <PestanasDePose pose={pose} alElegir={tocar(setPose)} conFotos={(p) => chequeosConLaPose(paraComparar, p).length > 0} />
        <div role="radiogroup" aria-label={C.como} className="comparador-de-fotos__grupo">
          {(['lado-a-lado', 'cortina'] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={modo === m} className="comparador-de-fotos__opcion" data-elegida={modo === m} onClick={() => tocar(setModo)(m)}>
              {m === 'lado-a-lado' ? C.ladoALado : C.cortina}
            </button>
          ))}
        </div>
        {fechaAntes && fechaDespues ? (
          <span className="comparador-de-fotos__comparando" aria-live="polite">
            {C.comparando(fechaCorta(fechaAntes), fechaCorta(fechaDespues), diasEntreChequeos(fechaAntes, fechaDespues))}
          </span>
        ) : null}
      </div>

      {conLaPose.length === 0 ? (
        <p className="comparador-de-fotos__vacio">{C.sinPose}</p>
      ) : !par.antes || !par.despues || !fechaAntes || !fechaDespues ? (
        <div className="comparador-de-fotos__lado-a-lado">
          <Foto foto={fotoDespues ? foto(fotoDespues) : { estado: 'retirada' }} alt={COPY_FOTOS_DE_CHEQUEO.fotoDe(NOMBRE_DE_LA_POSE[pose], fechaDespues ? fechaCorta(fechaDespues) : '')} rotulo={fechaDespues ? C.despues(fechaCorta(fechaDespues)) : null} />
          <p className="comparador-de-fotos__vacio">{C.unSoloChequeo}</p>
        </div>
      ) : (
        <DosFotos
          pose={pose}
          antes={{ fotoId: fotoAntes, fecha: fechaAntes }}
          despues={{ fotoId: fotoDespues, fecha: fechaDespues }}
          foto={foto}
          pedirFotos={pedirFotos}
          modo={modo}
          cortina={cortina}
          alMoverLaCortina={setCortina}
        />
      )}

      <div className="comparador-de-fotos__fechas">
        <span className="comparador-de-fotos__rotulo-de-fechas" id={idDeLasFechas}>
          {C.chequeos}
        </span>
        <div role="group" aria-labelledby={idDeLasFechas} className="comparador-de-fotos__chips">
          {conLaPose.map((c) => {
            const elegida = c.id === par.antes || c.id === par.despues;
            return (
              <button key={c.id} type="button" aria-pressed={elegida} className="comparador-de-fotos__chip" data-elegida={elegida} onClick={() => tocar(setPar)((actual: ParDeChequeos) => elegirFecha(paraComparar, pose, actual, c.id))}>
                {fechaCorta(c.fecha)}
              </button>
            );
          })}
        </div>
        <span className="comparador-de-fotos__ayuda">{C.elegiDos}</span>
      </div>
    </section>
  );
}

/** Una foto de una comparación: su id (`null` si ya no está) y la fecha del chequeo (`AAAA-MM-DD`). */
export interface FotoDeLaComparacion {
  readonly fotoId: string | null;
  readonly fecha: string;
}

/**
 * Dos fotos de una pose, lado a lado o con la cortina, sin elegir nada: la comparación que un informe guardó (la pose, los
 * dos ids y sus fechas) y que vuelve a dibujar con el acceso de hoy. Una foto que ya no está (borrada, de un permiso
 * retirado) se ve «Foto retirada», nunca otra. Pide sus fotos y las vuelve a pedir antes de que venza su ruta. La cortina
 * es controlada si se pasa `alMoverLaCortina`; si no, la maneja sola.
 */
export function DosFotos({
  pose,
  antes,
  despues,
  foto,
  pedirFotos,
  modo,
  cortina,
  alMoverLaCortina,
}: {
  pose: PoseDeChequeo;
  antes: FotoDeLaComparacion;
  despues: FotoDeLaComparacion;
  foto: (fotoId: string) => FotoDelComparador;
  pedirFotos: (fotoIds: readonly (string | null | undefined)[]) => void;
  modo: ModoDeComparar;
  cortina?: number;
  alMoverLaCortina?: (valor: number) => void;
}) {
  const [propia, setPropia] = useState(cortina ?? 50);
  const valor = alMoverLaCortina ? (cortina ?? 50) : propia;
  const mover = alMoverLaCortina ?? setPropia;
  useEffect(() => {
    pedirFotos([antes.fotoId, despues.fotoId]);
    const revisar = setInterval(() => pedirFotos([antes.fotoId, despues.fotoId]), REVISAR_LAS_RUTAS_MS);
    return () => clearInterval(revisar);
  }, [antes.fotoId, despues.fotoId, pedirFotos]);
  const deAntes = antes.fotoId ? foto(antes.fotoId) : ({ estado: 'retirada' } as const);
  const deDespues = despues.fotoId ? foto(despues.fotoId) : ({ estado: 'retirada' } as const);
  const a = fechaCorta(antes.fecha);
  const d = fechaCorta(despues.fecha);
  if (modo === 'lado-a-lado') {
    return (
      <figure className="comparador-de-fotos__lado-a-lado" aria-label={C.ladoALadoParaLeer(a, d)}>
        <Foto foto={deAntes} alt={COPY_FOTOS_DE_CHEQUEO.fotoDe(NOMBRE_DE_LA_POSE[pose], a)} rotulo={C.antes(a)} />
        <Foto foto={deDespues} alt={COPY_FOTOS_DE_CHEQUEO.fotoDe(NOMBRE_DE_LA_POSE[pose], d)} rotulo={C.despues(d)} />
      </figure>
    );
  }
  return <Cortina antes={deAntes} despues={deDespues} fechaAntes={a} fechaDespues={d} pose={NOMBRE_DE_LA_POSE[pose]} valor={valor} alMover={mover} />;
}

/** Las tres poses como pestañas: flechas, Inicio y Fin mueven el foco y eligen (WAI-ARIA, pestañas con activación automática). */
function PestanasDePose({ pose, alElegir, conFotos }: { pose: PoseDeChequeo; alElegir: (p: PoseDeChequeo) => void; conFotos: (p: PoseDeChequeo) => boolean }) {
  const botones = useRef<(HTMLButtonElement | null)[]>([]);
  const alTeclear = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const n = POSES_DE_CHEQUEO.length;
    const destino = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : null;
    if (destino === null) return;
    e.preventDefault();
    alElegir(POSES_DE_CHEQUEO[destino]!);
    botones.current[destino]?.focus();
  };
  return (
    <div role="tablist" aria-label={C.pose} className="comparador-de-fotos__grupo">
      {POSES_DE_CHEQUEO.map((p, i) => (
        <button
          key={p}
          ref={(b) => {
            botones.current[i] = b;
          }}
          type="button"
          role="tab"
          aria-selected={pose === p}
          tabIndex={pose === p ? 0 : -1}
          className="comparador-de-fotos__pestana"
          data-elegida={pose === p}
          data-sin-fotos={!conFotos(p)}
          onClick={() => alElegir(p)}
          onKeyDown={(e) => alTeclear(e, i)}
        >
          {NOMBRE_DE_LA_POSE[p]}
        </button>
      ))}
    </div>
  );
}

/** Una foto, o lo que la reemplaza: «Cargando», «Foto retirada» o el error. Nunca otra foto. */
function Foto({ foto, alt, rotulo, recortada }: { foto: FotoDelComparador; alt: string; rotulo: string | null; recortada?: number }) {
  return (
    <div className="comparador-de-fotos__marco" style={recortada !== undefined ? { clipPath: `inset(0 0 0 ${recortada}%)` } : undefined}>
      {foto.estado === 'disponible' ? (
        <img className="comparador-de-fotos__imagen" src={foto.url} alt={alt} width={foto.ancho} height={foto.alto} draggable={false} referrerPolicy="no-referrer" />
      ) : foto.estado === 'retirada' ? (
        <div className="comparador-de-fotos__retirada" role="img" aria-label={`${C.fotoRetirada}. ${C.fotoRetiradaDetalle}`}>
          <strong>{C.fotoRetirada}</strong>
          <span>{C.fotoRetiradaDetalle}</span>
        </div>
      ) : foto.estado === 'no-disponible' ? (
        <div className="comparador-de-fotos__retirada" role="img" aria-label={C.noDisponible}>
          <span>{C.noDisponible}</span>
        </div>
      ) : foto.estado === 'error' ? (
        <div className="comparador-de-fotos__retirada" role="img" aria-label={C.noSeCargaron}>
          <span>{C.noSeCargaron}</span>
        </div>
      ) : (
        <div className="comparador-de-fotos__cargando" role="img" aria-label={C.cargando} />
      )}
      {rotulo ? <span className="comparador-de-fotos__fecha">{rotulo}</span> : null}
    </div>
  );
}

/**
 * La cortina: la foto de antes entera y la de después encima, recortada desde la izquierda hasta la cortina. El divisor es
 * un deslizador: se mueve con el teclado (`moverLaCortina`) o arrastrándolo con el puntero.
 */
function Cortina({ antes, despues, fechaAntes, fechaDespues, pose, valor, alMover }: { antes: FotoDelComparador; despues: FotoDelComparador; fechaAntes: string; fechaDespues: string; pose: string; valor: number; alMover: (v: number) => void }) {
  const caja = useRef<HTMLDivElement | null>(null);
  const arrastrando = useRef(false);
  const desdeElPuntero = useCallback(
    (clientX: number) => {
      const r = caja.current?.getBoundingClientRect();
      if (!r || r.width <= 0) return;
      alMover(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100)));
    },
    [alMover],
  );
  const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
    const nuevo = moverLaCortina(valor, e.key);
    if (nuevo === null) return;
    e.preventDefault();
    alMover(nuevo);
  };
  const alBajar = (e: PointerEvent<HTMLDivElement>) => {
    arrastrando.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    desdeElPuntero(e.clientX);
  };
  return (
    <figure className="comparador-de-fotos__cortina" aria-label={C.cortinaParaLeer(fechaAntes, fechaDespues)}>
      <div
        ref={caja}
        className="comparador-de-fotos__escena"
        onPointerDown={alBajar}
        onPointerMove={(e) => arrastrando.current && desdeElPuntero(e.clientX)}
        onPointerUp={() => {
          arrastrando.current = false;
        }}
        onPointerCancel={() => {
          arrastrando.current = false;
        }}
      >
        <Foto foto={antes} alt={COPY_FOTOS_DE_CHEQUEO.fotoDe(pose, fechaAntes)} rotulo={null} />
        <div className="comparador-de-fotos__encima">
          <Foto foto={despues} alt={COPY_FOTOS_DE_CHEQUEO.fotoDe(pose, fechaDespues)} rotulo={null} recortada={valor} />
        </div>
        <span className="comparador-de-fotos__fecha comparador-de-fotos__fecha--izquierda">{C.antes(fechaAntes)}</span>
        <span className="comparador-de-fotos__fecha comparador-de-fotos__fecha--derecha">{C.despues(fechaDespues)}</span>
        <div className="comparador-de-fotos__linea" style={{ left: `${valor}%` }} aria-hidden="true" />
        <div
          role="slider"
          tabIndex={0}
          aria-label={C.moverLaCortina}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(valor)}
          aria-valuetext={C.cortinaValor(valor)}
          aria-orientation="horizontal"
          className="comparador-de-fotos__tirador"
          style={{ left: `${valor}%` }}
          onKeyDown={alTeclear}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
            <path d="M9 6l-6 6 6 6M15 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
    </figure>
  );
}
