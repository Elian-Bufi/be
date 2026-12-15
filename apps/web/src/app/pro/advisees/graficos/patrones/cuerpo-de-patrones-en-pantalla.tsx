'use client';

/**
 * El cuerpo de «Patrones» (WP-GRAFICOS fase 2, rama E; DL-174 y DL-183), el mismo en la ficha y en el editor del plan, de
 * arriba abajo:
 * 1. la cinta del tiempo (GR-23), fija arriba al desplazar;
 * 2. «En el tiempo»: los gráficos del enfoque que van sobre fechas, cada uno en su tarjeta a todo el ancho, con el mismo
 *    eje y un solo cursor para toda la columna (`ProveedorDelCursor`);
 * 3. «Comparaciones»: lo que no va sobre el tiempo, con su propio eje;
 * 4. «Ver la relación»: los cruces preparados del caso 1, cada uno a pedido (se lee al abrirlo: GR-VE05);
 * 5. «Agregar un gráfico», si la pantalla deja editar;
 * 6. lo que falta, dicho.
 *
 * Cada tarjeta tiene la pregunta como título, el ejercicio si lo lleva, «Abrir en Analizar» y, al editar, «Subir», «Bajar»
 * y «Quitar». El método, la cobertura y «Ver la tabla» los pone cada gráfico (el nivel «Datos»: GR-VE06). Un área sin
 * acceso no aparece (`tarjetasDelEnfoque`), y nada de acá escribe en un plan.
 *
 * En la ficha, cada tarjeta suma «Para la revisión» (pedido del 2026-12-04, `paraLaRevision`): la pone quien contiene al
 * cuerpo, que sabe qué revisiones hay que preparar. En el editor del plan no está.
 */
import type { AccesoDeLaPersona, GraficoDelEnfoque, VigenciaDePlan } from '@be/domain';
import { Fragment, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Enlace } from '../../../../../components/enlace';
import { Icono } from '../../../../../components/icono';
import { bandasDeVersion } from '../adaptadores';
import { GraficoArmadoEnPantalla } from '../arma-tu-grafico/grafico-armado';
import { CintaDelTiempoLeida } from '../cinta-del-tiempo-en-pantalla';
import { contextoDelRegistro } from '../cruces/preguntas-con-graficos';
import { ProveedorDelCursor } from '../cursor-de-fechas';
import { empiezaAntesDelVinculo, type PeriodoDelGrafico } from '../eje-de-fechas';
import { useBandasDelHistorial } from '../entrenamiento/historial-del-ejercicio';
import { ProveedorDelComparador } from '../entrenamiento/lecturas-del-ejercicio';
import type { DisponiblesLeidos, ParametrosDeLectura } from '../lecturas';
import type { SerieQueSeMira } from '../entrenamiento/carga-repeticiones-y-rir';
import type { DensidadDelGrafico } from '../paneles-alineados';
import type { PropsDelGrafico } from '../registro-de-graficos';
import { REGISTRO_DE_GRAFICOS } from '../registros';
import {
  altoQueGuardaLaCinta,
  claveDelSelectorDeEjercicio,
  conEjercicioFijo,
  COPY_DE_PATRONES as C,
  crucesDeLaRelacion,
  ejercicioPorDefectoDePatrones,
  ejerciciosParaElegir,
  enlaceEnAnalizar,
  loQueFalta,
  serieParaAnalizar,
  sugeridosQueFaltan,
  tarjetasDelEnfoque,
  tituloDeLaTarjeta,
  vecinasEnLaSeccion,
  type Tarjeta,
  type TarjetaSugerida,
  type VecinasDeLaTarjeta,
} from './patrones';

/** Lo que la pantalla deja hacer con las tarjetas mientras se edita un enfoque. */
export interface EdicionDeLasTarjetas {
  /** Intercambia dos gráficos del enfoque por su posición: «Subir» y «Bajar» lo hacen con la vecina que se ve en la sección. */
  readonly intercambiar: (a: number, b: number) => void;
  readonly quitar: (indice: number) => void;
  readonly total: number;
}

export interface PropsDelCuerpo {
  readonly lectura: Omit<ParametrosDeLectura, 'periodo'>;
  readonly periodo: PeriodoDelGrafico;
  readonly disponibles: DisponiblesLeidos;
  readonly acceso: AccesoDeLaPersona;
  readonly charts: readonly GraficoDelEnfoque[];
  readonly densidad: DensidadDelGrafico;
  /** Las versiones de qué áreas van de fondo: en el editor, solo las del plan que se edita. */
  readonly fondo: readonly ('NUTRICION' | 'ENTRENAMIENTO')[];
  readonly edicion: EdicionDeLasTarjetas | null;
  /** «Agregar un gráfico»: un sugerido que falta, o abrir «Armá tu gráfico». Sin esto, la sección no está. */
  readonly agregar: { readonly sugerido: (g: GraficoDelEnfoque) => void; readonly armar: () => void } | null;
  /** Pedido del 2026-12-04: «Para la revisión» en cada tarjeta, si quien contiene al cuerpo lo ofrece. */
  readonly paraLaRevision?: ((t: Tarjeta) => ReactNode) | null;
}

export function CuerpoDePatrones({ lectura, periodo, disponibles, acceso, charts, densidad, fondo, edicion, agregar, paraLaRevision = null }: PropsDelCuerpo) {
  const contexto = useMemo(() => contextoDelRegistro(acceso, disponibles), [acceso, disponibles]);
  // GPF-08: el ejercicio de los gráficos lo elige el profesional; abre en el básico con más sesiones (GPF-D08).
  const idDelEjercicio = useId();
  const paraElegir = useMemo(() => ejerciciosParaElegir(disponibles.ejercicios), [disponibles.ejercicios]);
  const [elegido, setElegido] = useState<string | null>(null);
  const preferido = elegido !== null && paraElegir.some((x) => x.exerciseKey === elegido) ? elegido : ejercicioPorDefectoDePatrones(disponibles.ejercicios);
  const tarjetas = useMemo(() => tarjetasDelEnfoque(charts, contexto, REGISTRO_DE_GRAFICOS, preferido), [charts, contexto, preferido]);
  const relacion = useMemo(() => crucesDeLaRelacion(tarjetas.relacion, contexto, REGISTRO_DE_GRAFICOS, preferido), [tarjetas.relacion, contexto, preferido]);
  const faltan = useMemo(() => (agregar ? sugeridosQueFaltan(charts, contexto, REGISTRO_DE_GRAFICOS) : []), [agregar, charts, contexto]);
  const vigencias = useMemo(
    () => ({
      nutricion: fondo.includes('NUTRICION') ? disponibles.vigencias.nutricion : [],
      entrenamiento: fondo.includes('ENTRENAMIENTO') ? disponibles.vigencias.entrenamiento : [],
    }),
    [fondo, disponibles.vigencias],
  );
  const nombres = useMemo(() => new Map((disponibles.ejercicios ?? []).map((x): [string, string] => [x.exerciseKey, x.name])), [disponibles.ejercicios]);
  const conEntrenamiento = [...tarjetas.enElTiempo, ...tarjetas.comparaciones].some((t) => t.tipo === 'SUGERIDO' && t.grafico.area === 'ENTRENAMIENTO');
  const falta = loQueFalta({ noAplican: tarjetas.noAplican, empiezaAntesDelVinculo: empiezaAntesDelVinculo(periodo) });
  const sinNada = tarjetas.enElTiempo.length === 0 && tarjetas.comparaciones.length === 0 && relacion.length === 0;
  // «Subir» y «Bajar» mueven entre las tarjetas que se ven en la misma sección (no con un gráfico oculto ni de otra sección).
  const vecinas = useMemo(() => new Map([...vecinasEnLaSeccion(tarjetas.enElTiempo), ...vecinasEnLaSeccion(tarjetas.comparaciones)]), [tarjetas]);
  const props = { lectura, periodo, densidad, acceso, nombres, vigencias, asesoradoId: lectura.asesoradoId, edicion, paraLaRevision };
  // C14 (2/12): «Ejercicio ▾» va justo arriba de los gráficos de ese ejercicio, no arriba de la cinta.
  const junto = useMemo(() => claveDelSelectorDeEjercicio([...tarjetas.enElTiempo, ...tarjetas.comparaciones]), [tarjetas]);

  const elegirElEjercicio =
    conEntrenamiento && paraElegir.length > 1 ? (
      <div className="campo campo--en-linea patrones__ejercicio" data-ejercicio-de-patrones>
        <label htmlFor={idDelEjercicio}>{C.ejercicioDeLosGraficos}</label>
        <select id={idDelEjercicio} value={preferido ?? ''} onChange={(e) => setElegido(e.target.value)} aria-describedby={`${idDelEjercicio}-nota`}>
          {paraElegir.map((x) => (
            <option key={x.exerciseKey} value={x.exerciseKey}>
              {x.name} · {C.sesionesDelEjercicio(x.sessions)}
            </option>
          ))}
        </select>
        <span id={`${idDelEjercicio}-nota`} className="nota">
          {C.ejercicioDeLosGraficosNota}
        </span>
      </div>
    ) : null;
  const conElSelector = (t: Tarjeta, tarjeta: ReactNode) => (
    <Fragment key={t.clave}>
      {t.clave === junto ? elegirElEjercicio : null}
      {tarjeta}
    </Fragment>
  );
  const contenido = (
    <ProveedorDelCursor>
      <CintaQueSePega densidad={densidad}>
        <CintaDelTiempoLeida lectura={lectura} alcances={acceso.alcances} vigencias={[...vigencias.nutricion, ...vigencias.entrenamiento]} periodo={periodo} densidad={densidad} />
      </CintaQueSePega>
      {sinNada ? (
        <p className="nota patrones__vacio" data-patrones-vacio>
          {acceso.alcances.length === 0 ? C.sinAreas : C.sinGraficos}
        </p>
      ) : null}
      {tarjetas.enElTiempo.length > 0 ? (
        <Seccion titulo={C.enElTiempo} detalle={C.enElTiempoDetalle} clave="en-el-tiempo">
          {tarjetas.enElTiempo.map((t) => conElSelector(t, <TarjetaDePatrones t={t} {...props} vecinas={vecinas.get(t.clave) ?? null} />))}
        </Seccion>
      ) : null}
      {tarjetas.comparaciones.length > 0 ? (
        <Seccion titulo={C.comparaciones} detalle={C.comparacionesDetalle} clave="comparaciones">
          {tarjetas.comparaciones.map((t) => conElSelector(t, <TarjetaDePatrones t={t} {...props} vecinas={vecinas.get(t.clave) ?? null} />))}
        </Seccion>
      ) : null}
      {relacion.length > 0 ? (
        <Seccion titulo={C.verLaRelacion} detalle={C.verLaRelacionDetalle} clave="ver-la-relacion">
          {relacion.map((t) => (
            <CruceAPedido key={t.clave} t={t} {...props} />
          ))}
        </Seccion>
      ) : null}
      {agregar ? (
        <Seccion titulo={C.agregarUnGrafico} detalle={C.agregarDetalle} clave="agregar">
          <ul className="patrones__agregar">
            {faltan.map(({ grafico, referencia }) => (
              <li key={grafico.id}>
                <button type="button" className="boton boton--secundario boton--compacto" data-agregar-grafico={grafico.id} onClick={() => agregar.sugerido(referencia)}>
                  <Icono nombre="mas" tamano={18} />
                  {grafico.titulo}
                </button>
              </li>
            ))}
            <li>
              <button type="button" className="boton boton--secundario boton--compacto" data-arma-tu-grafico onClick={agregar.armar}>
                <Icono nombre="separadas" tamano={18} />
                {C.armaTuGrafico}
              </button>
              <span className="nota"> {C.armaTuGraficoDetalle}</span>
            </li>
          </ul>
        </Seccion>
      ) : null}
      {falta.length > 0 ? (
        <Seccion titulo={C.loQueFalta} clave="lo-que-falta">
          <ul className="patrones__falta">
            {falta.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </Seccion>
      ) : null}
    </ProveedorDelCursor>
  );
  // El comparador de Entrenamiento se lee una vez para todas las tarjetas que lo usan (sin pedir dos veces lo que está en vuelo).
  return (
    <div className={`patrones patrones--${densidad.toLowerCase()}`} data-patrones>
      {conEntrenamiento ? (
        <ProveedorDelComparador lectura={lectura} periodo={periodo}>
          {contenido}
        </ProveedorDelComparador>
      ) : (
        contenido
      )}
    </div>
  );
}

/**
 * La cinta, fija arriba al desplazar (GR-VE14): pegada, muestra solo el dibujo y lo elegido, para no tapar los gráficos;
 * la explicación, la leyenda y «Ver la lista» vuelven al subir. En el panel del editor no se pega (es angosto y corto).
 *
 * C01 (2/12): pegada, guarda en la página el alto que tenía entera (`--alto-de-la-cinta`, `altoQueGuardaLaCinta`); lo que
 * no se ve queda transparente y deja pasar el ratón. Antes se achicaba también su lugar: lo de abajo subía, el navegador
 * devolvía el desplazamiento para que no saltara, la cinta se despegaba y volvía a crecer, y la rueda se trababa.
 */
function CintaQueSePega({ densidad, children }: { densidad: DensidadDelGrafico; children: ReactNode }) {
  const marca = useRef<HTMLDivElement>(null);
  const cinta = useRef<HTMLDivElement>(null);
  const [alto, setAlto] = useState<number | null>(null);
  useEffect(() => {
    const m = marca.current;
    if (!m || densidad === 'COMPACTA' || typeof IntersectionObserver === 'undefined') return;
    const o = new IntersectionObserver(([e]) => {
      const pegada = e ? !e.isIntersecting && e.boundingClientRect.top < 0 : false;
      // Se mide acá, antes de esconder nada: la cinta todavía está entera.
      setAlto((anterior) => altoQueGuardaLaCinta(anterior, pegada, () => cinta.current?.getBoundingClientRect().height ?? null));
    });
    o.observe(m);
    return () => o.disconnect();
  }, [densidad]);
  const estilo = alto === null ? undefined : ({ '--alto-de-la-cinta': `${alto}px` } as CSSProperties);
  return (
    <>
      <div ref={marca} className="patrones__marca-de-la-cinta" aria-hidden="true" />
      <div ref={cinta} className="patrones__cinta" data-pegada={alto !== null ? '' : undefined} style={estilo}>
        {children}
      </div>
    </>
  );
}

function Seccion({ titulo, detalle = null, clave, children }: { titulo: string; detalle?: string | null; clave: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="patrones__seccion" aria-labelledby={id} data-seccion-de-patrones={clave}>
      <div className="patrones__titulo-de-seccion">
        <h3 id={id}>{titulo}</h3>
        {detalle ? <p className="nota">{detalle}</p> : null}
      </div>
      <div className="patrones__lista">{children}</div>
    </section>
  );
}

interface PropsDeLaTarjeta {
  readonly t: Tarjeta;
  readonly lectura: Omit<ParametrosDeLectura, 'periodo'>;
  readonly periodo: PeriodoDelGrafico;
  readonly densidad: DensidadDelGrafico;
  readonly acceso: AccesoDeLaPersona;
  readonly nombres: ReadonlyMap<string, string>;
  readonly vigencias: { readonly nutricion: readonly VigenciaDePlan[]; readonly entrenamiento: readonly VigenciaDePlan[] };
  readonly asesoradoId: string;
  readonly edicion: EdicionDeLasTarjetas | null;
  /** Con qué gráfico se intercambia al subir o bajar (las vecinas que se ven en su sección). */
  readonly vecinas?: VecinasDeLaTarjeta | null;
  /** «Para la revisión», si la pantalla lo ofrece (la ficha). */
  readonly paraLaRevision?: ((t: Tarjeta) => ReactNode) | null;
}

/**
 * Lo que se dice debajo del título: el ejercicio ya está en el título (C14); si el enfoque lo fija, se dice, con su serie.
 */
const detalleDelEjercicio = (t: Tarjeta): string | null => (t.tipo === 'SUGERIDO' && t.ejercicio && conEjercicioFijo(t) ? C.fijoEnTuEnfoque(t.ejercicio.serie) : null);

/** El título de la tarjeta: con el ejercicio adelante, en su peso, para que el gráfico no pierda de qué ejercicio es. */
function TituloDeLaTarjeta({ t }: { t: Tarjeta }) {
  if (t.tipo !== 'SUGERIDO' || !t.ejercicio) return <>{t.titulo}</>;
  return (
    <>
      <span className="patrones__ejercicio-del-titulo" data-ejercicio-del-titulo>
        {t.ejercicio.nombre}
      </span>
      <span className="patrones__separador-del-titulo"> · </span>
      {t.titulo}
    </>
  );
}

export function TarjetaDePatrones(p: PropsDeLaTarjeta) {
  const { t, periodo, asesoradoId, edicion, vecinas = null } = p;
  const id = useId();
  // C16: la serie de cada sesión que se mira en GR-03 vive en la tarjeta, así «Abrir en Analizar» abre con la misma.
  const [mirada, setMirada] = useState<SerieQueSeMira>('ULTIMA');
  const conSerieElegida = t.tipo === 'SUGERIDO' && t.grafico.id === 'entrenamiento.carga-repeticiones-y-rir' && t.ejercicio !== null;
  const href = enlaceEnAnalizar(t, asesoradoId, periodo, conSerieElegida ? mirada : undefined);
  const queAbre = conSerieElegida && t.tipo === 'SUGERIDO' && t.ejercicio ? C.conLaSerie(serieParaAnalizar(t.ejercicio.serie, mirada)) : '';
  const serieQueSeMira = useMemo(() => ({ valor: mirada, elegir: setMirada }), [mirada]);
  const detalle = detalleDelEjercicio(t);
  return (
    <article className="tarjeta patrones__tarjeta" aria-labelledby={id} data-tarjeta={t.clave} data-grafico={t.tipo === 'SUGERIDO' ? t.grafico.id : 'armado'}>
      <header className="patrones__cabecera">
        <div className="patrones__pregunta">
          <h4 id={id}>
            <TituloDeLaTarjeta t={t} />
          </h4>
          {detalle ? <p className="nota">{detalle}</p> : null}
        </div>
        <div className="patrones__acciones">
          {href ? (
            <Enlace href={href} className="boton boton--secundario boton--compacto" data-abrir-en-analizar>
              <Icono nombre="analizar" tamano={18} />
              {C.abrirEnAnalizar}
              <span className="visualmente-oculto">
                : {tituloDeLaTarjeta(t)}
                {queAbre}
              </span>
            </Enlace>
          ) : null}
          {p.paraLaRevision ? p.paraLaRevision(t) : null}
          {edicion ? <ControlesDeEdicion t={t} edicion={edicion} vecinas={vecinas} /> : null}
        </div>
      </header>
      <div className="patrones__grafico">
        {t.tipo === 'ARMADO' ? <GraficoArmadoEnPantalla grafico={t.armado} lectura={p.lectura} periodo={periodo} densidad={p.densidad} ejercicios={p.nombres} acceso={p.acceso} /> : <GraficoSugerido {...p} t={t} serieQueSeMira={serieQueSeMira} />}
      </div>
    </article>
  );
}

function ControlesDeEdicion({ t, edicion, vecinas }: { t: Tarjeta; edicion: EdicionDeLasTarjetas; vecinas: VecinasDeLaTarjeta | null }) {
  const ultimo = edicion.total <= 1;
  const anterior = vecinas?.anterior ?? null;
  const siguiente = vecinas?.siguiente ?? null;
  return (
    <span className="patrones__edicion" role="group" aria-label={`Ordenar o quitar: ${t.titulo}`}>
      <button type="button" className="boton boton--quieto boton--compacto" disabled={anterior === null} onClick={() => (anterior === null ? undefined : edicion.intercambiar(t.indice, anterior))} data-subir>
        <Icono nombre="arriba" tamano={18} />
        {C.subir}
      </button>
      <button type="button" className="boton boton--quieto boton--compacto" disabled={siguiente === null} onClick={() => (siguiente === null ? undefined : edicion.intercambiar(t.indice, siguiente))} data-bajar>
        <Icono nombre="abajo" tamano={18} />
        {C.bajar}
      </button>
      <button type="button" className="boton boton--quieto boton--compacto" disabled={ultimo} onClick={() => edicion.quitar(t.indice)} data-quitar>
        <Icono nombre="cerrar" tamano={18} />
        {C.quitar}
      </button>
      {ultimo ? <span className="nota">{C.noSeQuitaElUltimo}</span> : null}
    </span>
  );
}

type PropsDelSugerido = PropsDeLaTarjeta & { t: TarjetaSugerida; serieQueSeMira?: PropsDelGrafico['serieQueSeMira'] };

/** Un gráfico del registro con sus versiones de fondo: las de su área, si van de fondo en esta pantalla. */
function GraficoSugerido(p: PropsDelSugerido) {
  if (p.t.grafico.area === 'ENTRENAMIENTO' && p.t.ejercicio && p.vigencias.entrenamiento.length > 0) return <GraficoDeEntrenamiento {...p} />;
  const bandas = p.t.grafico.area === 'NUTRICION' ? bandasDeVersion(p.vigencias.nutricion, 'NUTRICION') : p.t.grafico.area === 'ENTRENAMIENTO' ? bandasDeVersion(p.vigencias.entrenamiento, 'ENTRENAMIENTO') : [];
  const G = p.t.grafico.Grafico;
  return <G lectura={p.lectura} periodo={p.periodo} densidad={p.densidad} ejercicio={p.t.ejercicio} medida={p.t.medida} bandas={bandas} acceso={p.acceso} serieQueSeMira={p.serieQueSeMira} />;
}

/**
 * Los de Entrenamiento llevan las versiones con el cambio de lo indicado, como en el historial del ejercicio (GR-VB01):
 * GR-02, de todas las series; GR-03, GR-05 y GR-06, de la serie del gráfico. Del comparador que ya se leyó para todos.
 */
function GraficoDeEntrenamiento(p: PropsDelSugerido) {
  const ejercicio = p.t.ejercicio!;
  const bandas = useBandasDelHistorial(p.lectura, p.periodo, p.vigencias.entrenamiento, ejercicio.exerciseKey, ejercicio.serie ?? 1);
  const G = p.t.grafico.Grafico;
  return (
    <G
      lectura={p.lectura}
      periodo={p.periodo}
      densidad={p.densidad}
      ejercicio={ejercicio}
      medida={p.t.medida}
      bandas={p.t.grafico.id === 'entrenamiento.fuerza-estimada' ? bandas.delEjercicio : bandas.deLaSerie}
      acceso={p.acceso}
      // GPF-05: con las vigencias que ya leyó «Patrones», la franja dura lo que rigió cada versión (no del primer al
      // último día con sesiones, que dejaba huecos entre versiones).
      vigencias={p.vigencias.entrenamiento}
      serieQueSeMira={p.serieQueSeMira}
    />
  );
}

/**
 * Un cruce de «Ver la relación», a pedido: la tarjeta dice qué junta y se lee recién al abrirla (GR-VE05). Así «Patrones»
 * queda lejos del límite de lecturas, y lo que se ve primero son los gráficos del enfoque.
 */
function CruceAPedido(p: PropsDeLaTarjeta & { t: TarjetaSugerida }) {
  const [abierto, setAbierto] = useState(false);
  if (abierto) return <TarjetaDePatrones {...p} edicion={null} />;
  return (
    <article className="tarjeta patrones__tarjeta patrones__tarjeta--a-pedido" data-tarjeta={p.t.clave} data-grafico={p.t.grafico.id}>
      <header className="patrones__cabecera">
        <div className="patrones__pregunta">
          <h4>
            <TituloDeLaTarjeta t={p.t} />
          </h4>
          {detalleDelEjercicio(p.t) ? <p className="nota">{detalleDelEjercicio(p.t)}</p> : null}
        </div>
        <div className="patrones__acciones">
          <button type="button" className="boton boton--secundario boton--compacto" onClick={() => setAbierto(true)} data-ver-el-cruce>
            <Icono nombre="comparar" tamano={18} />
            {C.abrirLaRelacion}
            <span className="visualmente-oculto">: {tituloDeLaTarjeta(p.t)}</span>
          </button>
        </div>
      </header>
    </article>
  );
}
