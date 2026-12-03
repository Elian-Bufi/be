'use client';

/**
 * DL-207 (pedido de Dirección del 2026-12-01) · Los ejercicios del catálogo de todos en la consola de Administración
 * (API-CEJ-01 a 05), con el patrón de los alimentos y de las Plantillas de BE:
 * - **La lista,** con el buscador (encuentra también por los nombres alternativos, sin importar las tildes) y el filtro
 *   «Disponibles», «Dados de baja» o «Todos» (DL-212, la barra común del catálogo). De cada uno, el nombre, de dónde viene,
 *   su clasificación y sus zonas. La falla de la lectura ofrece «Reintentar».
 * - **DL-212:** el alta deja el formulario abierto, ya en edición, para cargar la imagen en el mismo recorrido; el formulario
 *   muestra la historia (qué, quién y cuándo); volver a dar de alta uno con el nombre ocupado lo dice.
 * - **«Nuevo ejercicio»** y **«Editar»** abren el mismo formulario en la página: el nombre, los otros nombres (con su idioma
 *   y su país), la clasificación y las zonas, con la figura que cambia mientras se elige. Guardar manda solo lo que cambió,
 *   contra la versión que se vio: si cambió en otra pestaña, lo dice y ofrece volver a leerlo.
 * - **«Dar de baja»** pregunta en un diálogo de la página (nunca `confirm()`) y dice qué pasa: deja los buscadores y lo ya
 *   armado lo sigue mostrando. **«Volver a dar de alta»** lo devuelve.
 * Toda acción va con la sesión administrativa y el segundo factor, y queda auditada (la API lo exige en cada ruta).
 */
import {
  ARTICULACIONES,
  clasificacionEnUnRenglon,
  COPY,
  COPY_EJERCICIOS_EN_ADMINISTRACION as C,
  COPY_FIGURA_DE_ZONAS,
  EQUIPAMIENTOS,
  GRUPOS_MUSCULARES,
  NOMBRE_DE_LAS_ARTICULACIONES,
  NOMBRE_DEL_EQUIPAMIENTO,
  NOMBRE_DEL_GRUPO_MUSCULAR,
  NOMBRE_DEL_PATRON,
  nombreDeZona,
  PATRONES_DE_MOVIMIENTO,
  ZONAS_MUSCULARES,
  type EjercicioDeAdministracion,
  type ResultadoAdministrativo,
} from '@be/domain';
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { DialogoDeConfirmacion } from '../../../components/dialogo';
import { FiguraDeZonas } from '../../../components/figura-de-zonas';
import { Aviso, Campo, erroresPorCampo, ResumenDeErrores } from '../../../components/formulario';
import { Icono } from '../../../components/icono';
import { apiAdministrativa } from '../../../lib/api-administrativa';
import { dia, fecha } from '../../../lib/formato';
import { nuevaClaveAdministrativa, useAdministracion } from '../../../lib/sesion-administrativa';
import { BarraDelCatalogo, EstadoDeLaLista, HistoriaDelCatalogo, RenglonDeHecho, type CambioEnPalabras } from '../catalogo/barra-del-catalogo';
import { ImagenDelEjercicioDeTodos, MiniaturaDelEjercicio } from './imagen-del-ejercicio';
import {
  borradorDe,
  claveDeRenglon,
  claveDelEnvio,
  conLaRutaDeAntes,
  nombreYaEnLaLista,
  pedidoDeAlta,
  pedidoDeCambio,
  problemasDelBorrador,
  zonasDelBorrador,
  type BorradorDeEjercicio,
  type ProblemaDelFormulario,
  type RolDeZonaElegido,
} from './formulario';

type Filtro = 'AVAILABLE' | 'RETIRED' | 'ALL';
type Lista = { readonly filas: readonly EjercicioDeAdministracion[]; readonly siguiente: string | null };

/** DL-212: «Mostrar» con «Todos», como en las otras secciones del catálogo. */
const OPCIONES: readonly { readonly valor: Filtro; readonly texto: string }[] = [
  { valor: 'AVAILABLE', texto: C.disponibles },
  { valor: 'RETIRED', texto: C.dadosDeBaja },
  { valor: 'ALL', texto: C.todos },
];

/** Si un ejercicio, como quedó, sigue en la lista de ese filtro. */
export const sigueEnElFiltro = (filtro: Filtro, e: Pick<EjercicioDeAdministracion, 'available'>): boolean => filtro === 'ALL' || (filtro === 'AVAILABLE') === e.available;

/** La historia en palabras, para el componente común. */
const historiaEnPalabras = (e: EjercicioDeAdministracion): CambioEnPalabras[] =>
  (e.history ?? []).map((h) => ({ que: C.historia.cambio[h.change], detalle: h.detail, quien: h.actor === 'ADMINISTRATION' ? (h.administratorName ?? C.historia.quien.ADMINISTRATION) : C.historia.quien[h.actor], cuando: fecha(h.recordedAt) }));

/** Las zonas en palabras: «Dorsal ancho (principal) · Bíceps». */
function zonasEnPalabras(e: EjercicioDeAdministracion): string {
  if (e.muscleZones.length === 0) return C.sinZonas;
  return e.muscleZones.map((z) => `${nombreDeZona(z.zoneId) ?? z.zoneId}${z.role === 'PRIMARY' ? ` (${COPY_FIGURA_DE_ZONAS.principal.toLowerCase()})` : ''}`).join(' · ');
}

export function EjerciciosDeTodosEnAdministracion() {
  const id = useId();
  const { sesion, revisar } = useAdministracion();
  const token = sesion?.token ?? null;
  const [filtro, setFiltro] = useState<Filtro>('AVAILABLE');
  const [texto, setTexto] = useState('');
  const [buscado, setBuscado] = useState('');
  const [lista, setLista] = useState<Lista | 'falla' | null>(null);
  /** El ejercicio con el formulario abierto, o `nuevo` para el alta. */
  const [abierto, setAbierto] = useState<string | null>(null);
  /**
   * DL-212 · el que se acaba de dar de alta: el formulario de arriba sigue abierto, ya en edición, con la imagen y la
   * historia (antes se cerraba y la imagen se cargaba recién al reabrirlo con «Editar»).
   */
  const [recienCreado, setRecienCreado] = useState<EjercicioDeAdministracion | null>(null);
  const [hecho, setHecho] = useState('');
  const nuevo = useRef<HTMLButtonElement>(null);

  const leer = useCallback(
    async (cursor?: string) => {
      if (!token) return;
      if (!cursor) setLista(null);
      const r = await apiAdministrativa.ejerciciosDeTodos(token, { state: filtro, ...(buscado ? { q: buscado } : {}), limit: 25, ...(cursor ? { cursor } : {}) });
      if (r.ok) return setLista((antes) => ({ filas: [...(cursor && antes && antes !== 'falla' ? antes.filas : []), ...r.datos.data], siguiente: r.datos.page.nextCursor }));
      if (!revisar(r)) setLista('falla');
    },
    [token, revisar, filtro, buscado],
  );
  useEffect(() => {
    void leer();
  }, [leer]);

  /** Lo que respondió la API después de guardar: reemplaza la fila, o la saca si ya no es de este filtro. */
  const actualizar = (e: EjercicioDeAdministracion, aviso: string, quedaAbierto = false) => {
    setHecho(aviso);
    if (!quedaAbierto) {
      setAbierto(null);
      setRecienCreado(null);
    }
    setLista((l) => {
      if (!l || l === 'falla') return l;
      const sigue = sigueEnElFiltro(filtro, e);
      const esta = l.filas.some((x) => x.exerciseId === e.exerciseId);
      const filas = esta ? l.filas.flatMap((x) => (x.exerciseId === e.exerciseId ? (sigue ? [conLaRutaDeAntes(e, x)] : []) : [x])) : sigue ? [e, ...l.filas] : l.filas;
      return { ...l, filas };
    });
  };

  /** Un cambio que no cierra el formulario (la imagen): la fila muestra lo nuevo. */
  const refrescar = (e: EjercicioDeAdministracion) => setLista((l) => (l && l !== 'falla' ? { ...l, filas: l.filas.map((x) => (x.exerciseId === e.exerciseId ? conLaRutaDeAntes(e, x) : x)) } : l));

  const filas = lista && lista !== 'falla' ? lista.filas : [];
  return (
    <div className="ejercicios-de-todos" data-ejercicios-de-todos>
      <BarraDelCatalogo
        id={id}
        dato="ejercicios"
        rotulo={C.buscar}
        ayuda={C.buscarAyuda}
        texto={texto}
        alCambiarTexto={setTexto}
        alBuscar={setBuscado}
        estado={filtro}
        opciones={OPCIONES}
        alCambiarEstado={(f) => (setFiltro(f), setAbierto(null), setRecienCreado(null))}
        nuevo={
          <button
            ref={nuevo}
            type="button"
            className="boton boton--primario"
            aria-expanded={abierto === 'nuevo'}
            onClick={() => (setHecho(''), setRecienCreado(null), setAbierto(abierto === 'nuevo' ? null : 'nuevo'))}
            data-nuevo-ejercicio
          >
            <Icono nombre="mas" />
            {C.nuevo}
          </button>
        }
      />
      {/* El renglón de lo hecho ocupa su lugar: que aparezca no corre la lista (RP-19). */}
      <RenglonDeHecho texto={hecho} dato="ejercicios" />
      {abierto === 'nuevo' && token ? (
        <FormularioDeEjercicio
          // Recién dado de alta, el mismo lugar se vuelve a armar como edición: lee el detalle (la imagen y la historia).
          key={recienCreado?.exerciseId ?? 'nuevo'}
          token={token}
          ejercicio={recienCreado}
          lista={filas}
          alGuardar={(e, aviso) => {
            if (recienCreado) return actualizar(e, aviso ?? C.hecho.guardado(e.name));
            setRecienCreado(e);
            actualizar(e, C.hecho.creado(e.name), true);
          }}
          alRefrescar={refrescar}
          alCancelar={() => (setAbierto(null), setRecienCreado(null), nuevo.current?.focus())}
        />
      ) : null}
      <EstadoDeLaLista
        lista={lista === null || lista === 'falla' ? lista : lista.filas.length}
        vacio={filtro === 'RETIRED' ? C.ningunoDadoDeBaja : C.ningunoParaMostrar}
        vacioConBusqueda={C.ninguno}
        buscando={buscado !== ''}
        alReintentar={() => void leer()}
      />
      {lista && lista !== 'falla' && lista.filas.length > 0 ? (
        <ul className="lista ejercicios-de-todos__lista">
          {lista.filas.map((e) => (
            <FilaDeEjercicio
              key={e.exerciseId}
              e={e}
              token={token}
              abierto={abierto === e.exerciseId}
              lista={filas}
              alAbrir={() => (setHecho(''), setAbierto(abierto === e.exerciseId ? null : e.exerciseId))}
              alCambiar={actualizar}
              alRefrescar={refrescar}
              alCerrar={() => setAbierto(null)}
            />
          ))}
        </ul>
      ) : null}
      {lista && lista !== 'falla' && lista.siguiente ? (
        <div className="acciones">
          <button type="button" className="boton boton--secundario" onClick={() => void leer(lista.siguiente ?? undefined)}>
            {C.verMas}
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** Lo que dice la fila cuando no se pudo volver a dar de alta: la versión vieja, el estado, el nombre ocupado (DL-212) u otra cosa. */
export function textoDeLaReactivacion(r: { readonly tipo: string; readonly codigo?: string; readonly issues?: readonly { readonly code: string }[] }): string {
  if (r.tipo !== 'API') return COPY.noDisponible;
  if (r.codigo === 'VERSION_CONFLICT') return C.errores.conflicto;
  if (r.codigo === 'INVALID_STATE_TRANSITION') return C.errores.yaEstaba;
  if (r.codigo === 'VALIDATION_FAILED' && r.issues?.some((i) => i.code === 'NAME_ALREADY_IN_CATALOG')) return C.errores.nombreRepetidoAlReactivar;
  return COPY.noDisponible;
}

function FilaDeEjercicio({
  e,
  token,
  abierto,
  lista,
  alAbrir,
  alCambiar,
  alRefrescar,
  alCerrar,
}: {
  e: EjercicioDeAdministracion;
  token: string | null;
  abierto: boolean;
  lista: readonly EjercicioDeAdministracion[];
  alAbrir: () => void;
  alCambiar: (e: EjercicioDeAdministracion, aviso: string) => void;
  alRefrescar: (e: EjercicioDeAdministracion) => void;
  alCerrar: () => void;
}) {
  const { revisar } = useAdministracion();
  const [clave] = useState(nuevaClaveAdministrativa);
  const [enviando, setEnviando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);
  const editar = useRef<HTMLButtonElement>(null);
  const clasificacion = clasificacionEnUnRenglon(e.classification);

  async function reactivar() {
    if (!token) return;
    setEnviando(true);
    setFallo(null);
    const pedido = { expectedVersion: e.version, decision: 'REINSTATE' as const };
    const r = await apiAdministrativa.disponibilidadDeEjercicioDeTodos(token, e.exerciseId, pedido, claveDelEnvio(clave, pedido));
    setEnviando(false);
    if (r.ok) return alCambiar(r.datos.data, C.hecho.reactivado(r.datos.data.name));
    if (revisar(r)) return;
    setFallo(textoDeLaReactivacion(r));
  }

  return (
    <li className="lista__item ejercicios-de-todos__item" data-ejercicio-de-todos={e.exerciseId} data-disponible={e.available ? 'si' : 'no'}>
      <div className="ejercicios-de-todos__cabecera">
        <MiniaturaDelEjercicio ejercicio={e} />
        <div className="ejercicios-de-todos__cuerpo">
          <p className="lista__titulo">
            {e.name}
            {e.available ? null : <span className="plantilla-de-be__propuesta ejercicios-de-todos__baja">{C.dadoDeBaja}</span>}
          </p>
          {e.alternativeNames.length > 0 ? <p className="nota">También: {e.alternativeNames.map((n) => n.name).join(' · ')}</p> : null}
          <p className="nota">
            {C.origen[e.origin]} · {clasificacion ?? C.sinClasificar} · {e.image ? `${C.conImagen} · ` : ''}actualizado el {dia(e.updatedAt)}
          </p>
          <p className="nota" data-zonas-del-ejercicio>
            {zonasEnPalabras(e)}
          </p>
        </div>
        <div className="acciones ejercicios-de-todos__acciones">
          {e.available ? (
            <button ref={editar} type="button" className="boton boton--secundario" aria-expanded={abierto} onClick={alAbrir} data-editar-ejercicio>
              {C.editar}
              <span className="visualmente-oculto"> {e.name}</span>
            </button>
          ) : (
            <button type="button" className="boton boton--primario" disabled={enviando} onClick={() => void reactivar()} data-reactivar-ejercicio>
              {enviando ? C.formulario.guardando : C.baja.reactivar}
              <span className="visualmente-oculto"> {e.name}</span>
            </button>
          )}
        </div>
      </div>
      {e.available ? null : <p className="nota">{C.baja.retiradoNoSeEdita}</p>}
      {fallo ? (
        <p className="nota nota--error" role="alert">
          {fallo}
        </p>
      ) : null}
      {abierto && token && e.available ? (
        <FormularioDeEjercicio
          token={token}
          ejercicio={e}
          lista={lista}
          alGuardar={(nuevo, aviso) => alCambiar(nuevo, aviso ?? C.hecho.guardado(nuevo.name))}
          alRefrescar={alRefrescar}
          alCancelar={() => (alCerrar(), editar.current?.focus())}
        />
      ) : null}
    </li>
  );
}

/** Un selector de la clasificación: «Sin indicar» o un valor, con su nombre en pantalla. */
function Elegir<K extends string>({ id, rotulo, valores, nombres, valor, alElegir, dato }: { id: string; rotulo: string; valores: readonly K[]; nombres: Readonly<Record<K, string>>; valor: K | null; alElegir: (v: K | null) => void; dato: string }) {
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <select id={id} value={valor ?? ''} onChange={(ev) => alElegir((ev.target.value || null) as K | null)} data-clasificacion-de-todos={dato}>
        <option value="">Sin indicar</option>
        {valores.map((v) => (
          <option key={v} value={v}>
            {nombres[v]}
          </option>
        ))}
      </select>
    </div>
  );
}

function FormularioDeEjercicio({
  token,
  ejercicio,
  lista,
  alGuardar,
  alRefrescar,
  alCancelar,
}: {
  token: string;
  /** El que se edita, o `null` para el alta. */
  ejercicio: EjercicioDeAdministracion | null;
  lista: readonly EjercicioDeAdministracion[];
  alGuardar: (e: EjercicioDeAdministracion, aviso?: string) => void;
  /** Un cambio que no cierra el formulario (la imagen). */
  alRefrescar?: (e: EjercicioDeAdministracion) => void;
  alCancelar: () => void;
}) {
  const base = useId();
  const idDe = (campo: string) => `${base}-${campo}`;
  const { revisar } = useAdministracion();
  const [clave] = useState(nuevaClaveAdministrativa);
  const [visto, setVisto] = useState<EjercicioDeAdministracion | null>(ejercicio);
  const [b, setB] = useState<BorradorDeEjercicio>(() => borradorDe(ejercicio));
  const [problemas, setProblemas] = useState<readonly ProblemaDelFormulario[]>([]);
  const [intento, setIntento] = useState(0);
  const [enviando, setEnviando] = useState<'guardando' | 'baja' | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [conflicto, setConflicto] = useState(false);
  const [preguntarBaja, setPreguntarBaja] = useState(false);
  const [falloDeBaja, setFalloDeBaja] = useState<string | null>(null);
  const [avisoDeImagen, setAvisoDeImagen] = useState('');
  const tocado = useRef(false);
  const titulo = useRef<HTMLHeadingElement>(null);
  // Abrir el formulario lleva el foco a su título: con el teclado, lo que sigue es completarlo.
  useEffect(() => titulo.current?.focus(), []);
  // Al abrir uno, se lee de nuevo (API-CEJ-02): la versión de ahora, la ruta para ver su imagen y la historia (DL-212). Si
  // todavía no se tocó nada, el borrador sigue a lo leído.
  useEffect(() => {
    if (!ejercicio) return;
    let vigente = true;
    void apiAdministrativa.ejercicioDeTodos(token, ejercicio.exerciseId).then((r) => {
      if (!vigente || !r.ok) return;
      setVisto(r.datos.data);
      if (!tocado.current) setB(borradorDe(r.datos.data));
    });
    return () => {
      vigente = false;
    };
    // Solo al abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /** Después de un cambio que no cierra el formulario (la imagen): la versión y la historia de ahora, sin tocar el borrador. */
  async function releerLaHistoria(id: string) {
    const r = await apiAdministrativa.ejercicioDeTodos(token, id);
    if (r.ok) setVisto(r.datos.data);
  }
  const porCampo = erroresPorCampo(problemas.map((p) => ({ id: p.campo, texto: p.texto })));
  const zonas = zonasDelBorrador(b);
  const repetido = nombreYaEnLaLista(b.nombre, lista, visto?.exerciseId ?? null);

  const cambiar = (parcial: Partial<BorradorDeEjercicio>) => {
    tocado.current = true;
    setFallo(null);
    setB((x) => ({ ...x, ...parcial }));
  };

  async function volverALeer() {
    if (!visto) return;
    const r = await apiAdministrativa.ejercicioDeTodos(token, visto.exerciseId);
    if (r.ok) {
      setVisto(r.datos.data);
      setB(borradorDe(r.datos.data));
      setConflicto(false);
      setFallo(null);
      return;
    }
    if (!revisar(r)) setFallo(COPY.noDisponible);
  }

  /** Lo que dice la API cuando no se guardó: la sesión, la versión vieja, el nombre repetido o algo más. */
  function explicar(r: Exclude<ResultadoAdministrativo<unknown>, { ok: true }>) {
    if (revisar(r)) return;
    if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') {
      setConflicto(true);
      return setFallo(C.errores.conflicto);
    }
    if (r.tipo === 'API' && r.codigo === 'VALIDATION_FAILED' && r.issues?.some((i) => i.code === 'NAME_ALREADY_IN_CATALOG')) {
      setIntento((n) => n + 1);
      return setProblemas([{ campo: idDe('nombre'), texto: C.errores.nombreRepetido }]);
    }
    if (r.tipo === 'API' && r.codigo === 'INVALID_STATE_TRANSITION') return setFallo(C.baja.retiradoNoSeEdita);
    setFallo(COPY.noDisponible);
  }

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    if (enviando) return;
    const encontrados = problemasDelBorrador(b, idDe);
    setProblemas(encontrados);
    setIntento((n) => n + 1);
    if (encontrados.length > 0) return;
    setFallo(null);
    if (visto) {
      const pedido = pedidoDeCambio(visto, b);
      if (!pedido) return setFallo(C.formulario.sinCambios);
      setEnviando('guardando');
      const r = await apiAdministrativa.cambiarEjercicioDeTodos(token, visto.exerciseId, pedido, claveDelEnvio(clave, pedido));
      setEnviando(null);
      if (r.ok) return alGuardar(r.datos.data);
      return explicar(r);
    }
    const pedido = pedidoDeAlta(b);
    setEnviando('guardando');
    const r = await apiAdministrativa.crearEjercicioDeTodos(token, pedido, claveDelEnvio(clave, pedido));
    setEnviando(null);
    if (r.ok) return alGuardar(r.datos.data);
    explicar(r);
  }

  async function darDeBaja() {
    if (!visto) return;
    setEnviando('baja');
    setFalloDeBaja(null);
    const pedido = { expectedVersion: visto.version, decision: 'RETIRE' as const };
    const r = await apiAdministrativa.disponibilidadDeEjercicioDeTodos(token, visto.exerciseId, pedido, claveDelEnvio(clave, pedido));
    setEnviando(null);
    if (r.ok) {
      setPreguntarBaja(false);
      return alGuardar(r.datos.data, C.hecho.dadoDeBaja(r.datos.data.name));
    }
    if (revisar(r)) return;
    if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') {
      setPreguntarBaja(false);
      setConflicto(true);
      return setFallo(C.errores.conflicto);
    }
    setFalloDeBaja(r.tipo === 'API' && r.codigo === 'INVALID_STATE_TRANSITION' ? C.errores.yaEstaba : COPY.noDisponible);
  }

  const F = C.formulario;
  return (
    <>
    <form className="formulario ejercicio-de-todos" onSubmit={(ev) => void guardar(ev)} noValidate data-formulario-de-ejercicio={visto?.exerciseId ?? 'nuevo'}>
      <h2 ref={titulo} tabIndex={-1} className="ejercicio-de-todos__titulo">
        {visto ? F.tituloEditar(visto.name) : F.tituloNuevo}
      </h2>
      <ResumenDeErrores titulo="Revisá lo marcado antes de guardar:" errores={problemas.map((p) => ({ id: p.campo, texto: p.texto }))} intento={intento} />

      <Campo
        id={idDe('nombre')}
        etiqueta={F.nombre}
        ayuda={F.nombreAyuda}
        value={b.nombre}
        maxLength={120}
        autoComplete="off"
        error={porCampo[idDe('nombre')] ?? (repetido ? C.errores.nombreRepetido : null)}
        onChange={(ev) => cambiar({ nombre: ev.target.value })}
        data-nombre-del-ejercicio
      />

      <fieldset className="grupo ejercicio-de-todos__otros">
        <legend>{F.alternativos}</legend>
        <p className="campo__ayuda">{F.alternativosAyuda}</p>
        {b.otros.map((o, i) => (
          <div key={o.clave} className="ejercicio-de-todos__otro" data-otro-nombre>
            <Campo
              id={idDe(`otro-${o.clave}`)}
              etiqueta={`${F.nombreAlternativo} ${i + 1}`}
              value={o.nombre}
              maxLength={120}
              autoComplete="off"
              error={porCampo[idDe(`otro-${o.clave}`)] ?? null}
              onChange={(ev) => cambiar({ otros: b.otros.map((x) => (x.clave === o.clave ? { ...x, nombre: ev.target.value } : x)) })}
            />
            <div className="campo">
              <label htmlFor={idDe(`idioma-${o.clave}`)}>{F.idioma}</label>
              <select id={idDe(`idioma-${o.clave}`)} value={o.idioma} onChange={(ev) => cambiar({ otros: b.otros.map((x) => (x.clave === o.clave ? { ...x, idioma: ev.target.value as 'ES' | 'EN' } : x)) })}>
                <option value="ES">{F.idiomas.ES}</option>
                <option value="EN">{F.idiomas.EN}</option>
              </select>
            </div>
            <Campo
              id={idDe(`region-${o.clave}`)}
              etiqueta={F.region}
              ayuda={F.regionAyuda}
              value={o.region}
              maxLength={2}
              autoComplete="off"
              className="ejercicio-de-todos__region"
              error={porCampo[idDe(`region-${o.clave}`)] ?? null}
              onChange={(ev) => cambiar({ otros: b.otros.map((x) => (x.clave === o.clave ? { ...x, region: ev.target.value.toUpperCase() } : x)) })}
            />
            <button type="button" className="boton boton--enlace ejercicio-de-todos__quitar" onClick={() => cambiar({ otros: b.otros.filter((x) => x.clave !== o.clave) })}>
              <Icono nombre="cerrar" />
              <span className="visualmente-oculto">{F.quitarAlternativo(o.nombre)}</span>
            </button>
          </div>
        ))}
        <button type="button" className="boton boton--secundario" onClick={() => cambiar({ otros: [...b.otros, { clave: claveDeRenglon(), nombre: '', idioma: 'ES', region: '' }] })} data-agregar-otro-nombre>
          <Icono nombre="mas" />
          {F.agregarAlternativo}
        </button>
      </fieldset>

      <fieldset className="grupo clasificacion-del-propio">
        <legend>{F.clasificacion}</legend>
        <p className="campo__ayuda">{F.clasificacionAyuda}</p>
        <div className="clasificacion-del-propio__selectores">
          <Elegir id={idDe('grupo')} dato="grupo" rotulo="Grupo muscular" valores={GRUPOS_MUSCULARES} nombres={NOMBRE_DEL_GRUPO_MUSCULAR} valor={b.clasificacion.muscleGroup} alElegir={(v) => cambiar({ clasificacion: { ...b.clasificacion, muscleGroup: v } })} />
          <Elegir id={idDe('patron')} dato="patron" rotulo="Patrón" valores={PATRONES_DE_MOVIMIENTO} nombres={NOMBRE_DEL_PATRON} valor={b.clasificacion.movementPattern} alElegir={(v) => cambiar({ clasificacion: { ...b.clasificacion, movementPattern: v } })} />
          <Elegir id={idDe('articulaciones')} dato="articulaciones" rotulo="Articulaciones" valores={ARTICULACIONES} nombres={NOMBRE_DE_LAS_ARTICULACIONES} valor={b.clasificacion.joints} alElegir={(v) => cambiar({ clasificacion: { ...b.clasificacion, joints: v } })} />
        </div>
        <fieldset className="clasificacion-del-propio__equipamiento">
          <legend>Equipamiento</legend>
          <div className="clasificacion-del-propio__casillas">
            {EQUIPAMIENTOS.map((q) => (
              <label key={q} className="casilla-con-explicacion">
                <input
                  type="checkbox"
                  checked={b.clasificacion.equipment.includes(q)}
                  onChange={(ev) => cambiar({ clasificacion: { ...b.clasificacion, equipment: ev.target.checked ? [...b.clasificacion.equipment, q] : b.clasificacion.equipment.filter((x) => x !== q) } })}
                  data-equipamiento-de-todos={q}
                />
                <span>{NOMBRE_DEL_EQUIPAMIENTO[q]}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </fieldset>

      <div className="zonas-propias">
        <fieldset className="grupo zonas-propias__eleccion">
          <legend>{F.zonas}</legend>
          <p className="campo__ayuda">{F.zonasAyuda}</p>
          <div className="zonas-propias__lista">
            {ZONAS_MUSCULARES.map((z) => (
              <div key={z.zoneId} className="campo">
                <label htmlFor={idDe(`zona-${z.zoneId}`)}>{z.name}</label>
                <select id={idDe(`zona-${z.zoneId}`)} value={b.zonas[z.zoneId] ?? ''} data-zona={z.zoneId} onChange={(ev) => cambiar({ zonas: { ...b.zonas, [z.zoneId]: ev.target.value as RolDeZonaElegido } })}>
                  <option value="">No la nombra</option>
                  <option value="PRIMARY">{COPY_FIGURA_DE_ZONAS.principal}</option>
                  <option value="SECONDARY">{COPY_FIGURA_DE_ZONAS.secundaria}</option>
                </select>
              </div>
            ))}
          </div>
        </fieldset>
        <section className="zonas-propias__vista" aria-label="Así se ve">
          <p className="detalle-visual__titulo">Así se ve</p>
          <FiguraDeZonas zonas={zonas} sinZonas="Todavía no elegiste ninguna zona." chica nota={COPY_FIGURA_DE_ZONAS.queMuestra} />
        </section>
      </div>

      {fallo ? (
        <Aviso tipo="error" enfocar>
          <p>{fallo}</p>
          {conflicto ? (
            <p>
              <button type="button" className="boton boton--secundario" onClick={() => void volverALeer()} data-volver-a-leer>
                Volver a leerlo
              </button>
            </p>
          ) : null}
        </Aviso>
      ) : null}

      <div className="acciones ejercicio-de-todos__acciones">
        <button type="submit" className="boton boton--primario" aria-disabled={enviando !== null || undefined} data-guardar-ejercicio>
          {enviando === 'guardando' ? F.guardando : visto ? F.guardar : F.crear}
        </button>
        <button type="button" className="boton boton--enlace" onClick={alCancelar}>
          {F.cancelar}
        </button>
        {visto ? (
          <button type="button" className="boton boton--secundario ejercicio-de-todos__baja" onClick={() => (setFalloDeBaja(null), setPreguntarBaja(true))} data-dar-de-baja>
            {C.baja.dar}
          </button>
        ) : null}
      </div>
    </form>

      {/* La imagen va fuera del formulario: se guarda aparte (API-CEJ-06 y 07), y Enter en sus campos no lo envía. */}
      {visto ? (
        <>
          <p className="nota recetario__lugar-del-aviso" role="status">
            {avisoDeImagen}
          </p>
          <ImagenDelEjercicioDeTodos
            token={token}
            ejercicio={visto}
            alCambiar={(e, aviso) => {
              setVisto({ ...e, history: visto.history });
              setAvisoDeImagen(aviso);
              alRefrescar?.(e);
              void releerLaHistoria(e.exerciseId);
            }}
          />
          <HistoriaDelCatalogo cambios={historiaEnPalabras(visto)} titulo={C.historia.titulo} sinHistoria={C.historia.sinHistoria} />
        </>
      ) : null}

      {/* El diálogo va fuera del formulario: sus botones no lo envían. */}
      {visto ? (
        <DialogoDeConfirmacion
          abierto={preguntarBaja}
          titulo={C.baja.pregunta(visto.name)}
          textoVolver={C.baja.cancelar}
          textoConfirmar={C.baja.confirmar}
          textoEnviando="Dando de baja…"
          peligro
          enviando={enviando === 'baja'}
          error={falloDeBaja}
          onVolver={() => setPreguntarBaja(false)}
          onConfirmar={() => void darDeBaja()}
        >
          <p>{C.baja.explicacion}</p>
        </DialogoDeConfirmacion>
      ) : null}
    </>
  );
}
