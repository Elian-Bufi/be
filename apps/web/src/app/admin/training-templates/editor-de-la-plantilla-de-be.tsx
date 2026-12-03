'use client';

/**
 * DL-212 (pedido de Dirección del 2026-12-02) · el editor de una Plantilla de BE en la consola de Administración: el alta
 * (API-TPB-05) y cada versión nueva (API-TPB-06), de lo general a lo particular:
 * - **los datos**: el nombre, la descripción, cómo reparte el entrenamiento, los días y la intensidad (% RM o sin);
 * - **las fases**: su nombre, su propósito, sus semanas y su progresión (sin progresión, lineal o doble, con la semana de
 *   descarga). «Agregar una fase» copia las sesiones de la anterior, como las de la semilla;
 * - **las sesiones y sus ejercicios**, elegidos del catálogo de todos (API-CEJ-01, solo los disponibles), con las series,
 *   las repeticiones (fijas o en rango), el % RM, el descanso y las aproximaciones. Uno que se dio de baja se marca y hay que
 *   cambiarlo para guardar.
 * Guardar manda el contenido entero, contra la versión que se vio; sin cambios, no manda nada. Lo que la API rechaza lo dice
 * con el campo (el nombre repetido) o en un aviso (la versión vieja ofrece volver a leer).
 */
import {
  COPY,
  COPY_PLANTILLAS_DE_BE_EN_ADMINISTRACION as C,
  NOMBRE_DE_LA_DIVISION,
  type DivisionDeLaPlantillaDeBe,
  type EjercicioDeAdministracion,
  type PlantillaDeBeParaAdministrar,
  type ResultadoAdministrativo,
} from '@be/domain';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Aviso, Campo, erroresPorCampo, ResumenDeErrores } from '../../../components/formulario';
import { Icono } from '../../../components/icono';
import { apiAdministrativa } from '../../../lib/api-administrativa';
import { nuevaClaveAdministrativa, useAdministracion } from '../../../lib/sesion-administrativa';
import {
  borradorDe,
  campoDeLaFase,
  campoDeLaSesion,
  campoDelEjercicio,
  claveDelEnvio,
  ejercicioNuevo,
  faseNueva,
  pedidoDeAlta,
  pedidoDeVersion,
  problemasDelBorrador,
  sesionNueva,
  type BorradorDePlantilla,
  type EjercicioDelBorrador,
  type FaseDelBorrador,
  type ModeloEnElEditor,
  type ProblemaDelFormulario,
  type SesionDelBorrador,
} from './formulario';

const E = C.editor;
const DIVISIONES = Object.keys(NOMBRE_DE_LA_DIVISION) as DivisionDeLaPlantillaDeBe[];

/** Dónde se elige un ejercicio: para sumarlo al final de una sesión o para reemplazar uno. */
type Eleccion = { readonly sesion: string; readonly reemplaza: string | null };

export function EditorDeLaPlantillaDeBe({
  token,
  plantilla,
  alGuardar,
  alReleer,
  alCancelar,
}: {
  token: string;
  /** La que se edita, o `null` para el alta. */
  plantilla: PlantillaDeBeParaAdministrar | null;
  alGuardar: (p: PlantillaDeBeParaAdministrar, aviso: string) => void;
  /** Después de un 409: la plantilla como está ahora (el editor se vuelve a armar con ella). */
  alReleer: (p: PlantillaDeBeParaAdministrar) => void;
  alCancelar: () => void;
}) {
  const base = useId();
  const idDe = (campo: string) => `${base}-${campo}`;
  const { revisar } = useAdministracion();
  const [clave] = useState(nuevaClaveAdministrativa);
  const [b, setB] = useState<BorradorDePlantilla>(() => borradorDe(plantilla));
  const [problemas, setProblemas] = useState<readonly ProblemaDelFormulario[]>([]);
  const [intento, setIntento] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);
  const [conflicto, setConflicto] = useState(false);
  const [eleccion, setEleccion] = useState<Eleccion | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => titulo.current?.focus(), []);
  const porCampo = erroresPorCampo(problemas.map((p) => ({ id: p.campo, texto: p.texto })));
  const error = (campo: string) => porCampo[idDe(campo)] ?? null;

  const cambiar = (parcial: Partial<BorradorDePlantilla>) => {
    setFallo(null);
    setB((x) => ({ ...x, ...parcial }));
  };
  const cambiarFase = (f: FaseDelBorrador, parcial: Partial<FaseDelBorrador>) => cambiar({ fases: b.fases.map((x) => (x.clave === f.clave ? { ...x, ...parcial } : x)) });
  const cambiarSesion = (f: FaseDelBorrador, s: SesionDelBorrador, parcial: Partial<SesionDelBorrador>) =>
    cambiarFase(f, { sesiones: f.sesiones.map((x) => (x.clave === s.clave ? { ...x, ...parcial } : x)) });
  const cambiarEjercicio = (f: FaseDelBorrador, s: SesionDelBorrador, e: EjercicioDelBorrador, parcial: Partial<EjercicioDelBorrador>) =>
    cambiarSesion(f, s, { ejercicios: s.ejercicios.map((x) => (x.clave === e.clave ? { ...x, ...parcial } : x)) });
  const mover = (f: FaseDelBorrador, s: SesionDelBorrador, i: number, a: number) => {
    const l = [...s.ejercicios];
    [l[i], l[a]] = [l[a]!, l[i]!];
    cambiarSesion(f, s, { ejercicios: l });
  };

  /** El ejercicio elegido en el buscador: se suma a la sesión o reemplaza al que se cambia (con lo que pedía). */
  function elegir(ej: EjercicioDeAdministracion) {
    if (!eleccion) return;
    const nuevo = ejercicioNuevo({ exerciseId: ej.exerciseId, nombre: ej.name });
    cambiar({
      fases: b.fases.map((f) => ({
        ...f,
        sesiones: f.sesiones.map((s) =>
          s.clave !== eleccion.sesion
            ? s
            : {
                ...s,
                ejercicios: eleccion.reemplaza
                  ? s.ejercicios.map((x) => (x.clave === eleccion.reemplaza ? { ...x, exerciseId: ej.exerciseId, wger: null, nombre: ej.name, disponible: true } : x))
                  : [...s.ejercicios, nuevo],
              },
        ),
      })),
    });
    setEleccion(null);
  }

  function explicar(r: Exclude<ResultadoAdministrativo<unknown>, { ok: true }>) {
    if (revisar(r)) return;
    if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') {
      setConflicto(true);
      return setFallo(C.cambioEnOtraPestana);
    }
    if (r.tipo === 'API' && r.codigo === 'VALIDATION_FAILED' && r.issues?.some((i) => i.code === 'NAME_ALREADY_IN_CATALOG')) {
      setIntento((n) => n + 1);
      return setProblemas([{ campo: idDe('nombre'), texto: C.nombreRepetido }]);
    }
    if (r.tipo === 'API' && r.codigo === 'VALIDATION_FAILED' && r.issues?.some((i) => i.code === 'EXERCISE_NOT_AVAILABLE')) return setFallo(C.ejercicioNoDisponible);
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
    if (plantilla) {
      const pedido = pedidoDeVersion(plantilla, b);
      if (!pedido) return setFallo(C.sinCambios);
      setEnviando(true);
      const r = await apiAdministrativa.versionarPlantillaDeBe(token, plantilla.key, pedido, claveDelEnvio(clave, pedido));
      setEnviando(false);
      if (r.ok) return alGuardar(r.datos.data, C.guardada(r.datos.data.name, r.datos.data.version));
      return explicar(r);
    }
    const pedido = pedidoDeAlta(b);
    setEnviando(true);
    const r = await apiAdministrativa.crearPlantillaDeBe(token, pedido, claveDelEnvio(clave, pedido));
    setEnviando(false);
    if (r.ok) return alGuardar(r.datos.data, C.creada(r.datos.data.name));
    explicar(r);
  }

  async function volverALeer() {
    if (!plantilla) return;
    // Todas y por su clave: si en la otra pestaña le cambiaron el nombre, una búsqueda por el nombre de antes no la encuentra.
    const r = await apiAdministrativa.plantillasDeBe(token, { state: 'ALL' });
    const actual = r.ok ? r.datos.data.find((p) => p.key === plantilla.key) : undefined;
    // La de ahora reemplaza a la vista: el editor se vuelve a armar con ella (lo escrito se pierde, como en Ejercicios).
    if (actual) return alReleer(actual);
    if (!r.ok && revisar(r)) return;
    setFallo(COPY.noDisponible);
  }

  return (
    <form className="formulario editor-de-plantilla-de-be" onSubmit={(ev) => void guardar(ev)} noValidate data-editor-de-plantilla-de-be={plantilla?.key ?? 'nueva'}>
      <h2 ref={titulo} tabIndex={-1}>
        {plantilla ? C.editarLa(plantilla.name) : C.tituloNueva}
      </h2>
      <ResumenDeErrores titulo="Revisá lo marcado antes de guardar:" errores={problemas.map((p) => ({ id: p.campo, texto: p.texto }))} intento={intento} />

      <fieldset className="grupo">
        <legend>{E.datos}</legend>
        <Campo id={idDe('nombre')} etiqueta={E.nombre} ayuda={E.nombreAyuda} value={b.nombre} maxLength={120} autoComplete="off" error={error('nombre')} onChange={(ev) => cambiar({ nombre: ev.target.value })} data-nombre-de-la-plantilla />
        <div className="campo">
          <label htmlFor={idDe('descripcion')}>{E.descripcion}</label>
          <p id={`${idDe('descripcion')}-ayuda`} className="campo__ayuda">
            {E.descripcionAyuda}
          </p>
          <textarea id={idDe('descripcion')} rows={3} maxLength={600} value={b.descripcion} aria-describedby={`${idDe('descripcion')}-ayuda`} onChange={(ev) => cambiar({ descripcion: ev.target.value })} />
        </div>
        <div className="editor-de-plantilla-de-be__fila">
          <div className="campo campo--ancho">
            <label htmlFor={idDe('division')}>{E.division}</label>
            <select id={idDe('division')} value={b.division} onChange={(ev) => cambiar({ division: ev.target.value as DivisionDeLaPlantillaDeBe })}>
              {DIVISIONES.map((d) => (
                <option key={d} value={d}>
                  {NOMBRE_DE_LA_DIVISION[d]}
                </option>
              ))}
            </select>
          </div>
          <Campo id={idDe('dias')} etiqueta={E.dias} inputMode="numeric" value={b.dias} maxLength={1} error={error('dias')} onChange={(ev) => cambiar({ dias: ev.target.value })} />
          <div className="campo campo--ancho">
            <label htmlFor={idDe('intensidad')}>{E.intensidad}</label>
            <select id={idDe('intensidad')} value={b.intensidad} onChange={(ev) => cambiar({ intensidad: ev.target.value as 'PERCENT_RM' | 'NONE' })}>
              <option value="PERCENT_RM">{E.intensidades.PERCENT_RM}</option>
              <option value="NONE">{E.intensidades.NONE}</option>
            </select>
          </div>
        </div>
        <Campo id={idDe('dias-sugeridos')} etiqueta={E.diasSugeridos} ayuda={E.diasSugeridosAyuda} value={b.diasSugeridos} maxLength={120} autoComplete="off" onChange={(ev) => cambiar({ diasSugeridos: ev.target.value })} />
      </fieldset>

      <section aria-labelledby={idDe('fases-titulo')} className="editor-de-plantilla-de-be">
        <h3 id={idDe('fases-titulo')}>{E.fases}</h3>
        {error('fases') ? (
          <p className="nota nota--error" id={idDe('fases')}>
            {error('fases')}
          </p>
        ) : null}
        {b.fases.map((f, i) => (
          <fieldset key={f.clave} className="editor-de-plantilla-de-be__fase" data-fase-de-la-plantilla={i + 1}>
            <legend>
              {E.fase(i + 1)}
              {f.nombre ? ` · ${f.nombre}` : ''}
            </legend>
            <div className="editor-de-plantilla-de-be__fila">
              <Campo id={idDe(campoDeLaFase(f, 'nombre'))} etiqueta={E.nombreDeLaFase} value={f.nombre} maxLength={60} error={error(campoDeLaFase(f, 'nombre'))} onChange={(ev) => cambiarFase(f, { nombre: ev.target.value })} />
              <Campo id={idDe(campoDeLaFase(f, 'semanas'))} etiqueta={E.semanas} inputMode="numeric" value={f.semanas} maxLength={2} error={error(campoDeLaFase(f, 'semanas'))} onChange={(ev) => cambiarFase(f, { semanas: ev.target.value })} />
            </div>
            <Campo id={idDe(campoDeLaFase(f, 'proposito'))} etiqueta={E.proposito} value={f.proposito} maxLength={300} onChange={(ev) => cambiarFase(f, { proposito: ev.target.value })} />
            <div className="editor-de-plantilla-de-be__fila">
              <div className="campo campo--ancho">
                <label htmlFor={idDe(campoDeLaFase(f, 'modelo'))}>{E.progresion}</label>
                <select id={idDe(campoDeLaFase(f, 'modelo'))} value={f.modelo} onChange={(ev) => cambiarFase(f, { modelo: ev.target.value as ModeloEnElEditor })}>
                  {(['NINGUNA', 'LINEAR', 'DOUBLE'] as const).map((m) => (
                    <option key={m} value={m}>
                      {E.progresiones[m]}
                    </option>
                  ))}
                  {f.modelo === 'OTRA' ? <option value="OTRA">{f.original?.model ?? ''}</option> : null}
                </select>
              </div>
              {f.modelo === 'LINEAR' || f.modelo === 'DOUBLE' ? (
                <Campo id={idDe(campoDeLaFase(f, 'paso'))} etiqueta={E.pasoDeCarga} inputMode="decimal" value={f.paso} maxLength={5} error={error(campoDeLaFase(f, 'paso'))} onChange={(ev) => cambiarFase(f, { paso: ev.target.value })} />
              ) : null}
              {f.modelo === 'DOUBLE' ? (
                <>
                  <Campo id={idDe(campoDeLaFase(f, 'rango'))} etiqueta={E.rangoDesde} inputMode="numeric" value={f.rangoDesde} maxLength={2} error={error(campoDeLaFase(f, 'rango'))} onChange={(ev) => cambiarFase(f, { rangoDesde: ev.target.value })} />
                  <Campo id={idDe(campoDeLaFase(f, 'rango-hasta'))} etiqueta={E.rangoHasta} inputMode="numeric" value={f.rangoHasta} maxLength={2} onChange={(ev) => cambiarFase(f, { rangoHasta: ev.target.value })} />
                </>
              ) : null}
              <Campo id={idDe(campoDeLaFase(f, 'descarga'))} etiqueta={E.descarga} ayuda={E.descargaAyuda} inputMode="numeric" value={f.descarga} maxLength={2} error={error(campoDeLaFase(f, 'descarga'))} onChange={(ev) => cambiarFase(f, { descarga: ev.target.value })} />
            </div>

            <p className="lista__titulo">{E.sesiones}</p>
            {error(campoDeLaFase(f, 'sesiones')) ? <p className="nota nota--error">{error(campoDeLaFase(f, 'sesiones'))}</p> : null}
            {f.sesiones.map((s, j) => (
              <fieldset key={s.clave} className="editor-de-plantilla-de-be__sesion" data-sesion-de-la-plantilla>
                <legend>{E.sesion(j + 1)}</legend>
                <div className="editor-de-plantilla-de-be__fila">
                  <Campo id={idDe(campoDeLaSesion(s, 'nombre'))} etiqueta={E.nombreDeLaSesion} value={s.nombre} maxLength={60} error={error(campoDeLaSesion(s, 'nombre'))} onChange={(ev) => cambiarSesion(f, s, { nombre: ev.target.value })} />
                  <button type="button" className="boton boton--enlace" disabled={f.sesiones.length === 1} onClick={() => cambiarFase(f, { sesiones: f.sesiones.filter((x) => x.clave !== s.clave) })}>
                    <Icono nombre="cerrar" />
                    <span className="visualmente-oculto">{E.quitarSesion(s.nombre)}</span>
                  </button>
                </div>
                {error(campoDeLaSesion(s, 'ejercicios')) ? <p className="nota nota--error">{error(campoDeLaSesion(s, 'ejercicios'))}</p> : null}
                {s.ejercicios.map((e, k) => (
                  <div key={e.clave} className="editor-de-plantilla-de-be__ejercicio" data-ejercicio-de-la-plantilla={e.exerciseId ?? e.wger ?? ''}>
                    <p className="lista__titulo" id={idDe(campoDelEjercicio(e, 'nombre'))} tabIndex={-1}>
                      {k + 1}. {e.nombre}
                      {e.disponible ? null : <span className="editor-de-plantilla-de-be__no-disponible"> · {C.ejercicioNoDisponible}</span>}
                    </p>
                    <div className="editor-de-plantilla-de-be__fila">
                      <Campo id={idDe(campoDelEjercicio(e, 'series'))} etiqueta={E.series} inputMode="numeric" value={e.series} maxLength={2} error={error(campoDelEjercicio(e, 'series'))} onChange={(ev) => cambiarEjercicio(f, s, e, { series: ev.target.value })} />
                      <Campo id={idDe(campoDelEjercicio(e, 'repeticiones'))} etiqueta={E.repeticiones} ayuda={E.repeticionesAyuda} value={e.repeticiones} maxLength={9} error={error(campoDelEjercicio(e, 'repeticiones'))} onChange={(ev) => cambiarEjercicio(f, s, e, { repeticiones: ev.target.value })} />
                      <Campo id={idDe(campoDelEjercicio(e, 'porcentaje'))} etiqueta={E.porcentaje} ayuda={E.porcentajeAyuda} inputMode="decimal" value={e.porcentaje} maxLength={5} error={error(campoDelEjercicio(e, 'porcentaje'))} onChange={(ev) => cambiarEjercicio(f, s, e, { porcentaje: ev.target.value })} />
                      <Campo id={idDe(campoDelEjercicio(e, 'descanso'))} etiqueta={E.descanso} inputMode="numeric" value={e.descanso} maxLength={3} error={error(campoDelEjercicio(e, 'descanso'))} onChange={(ev) => cambiarEjercicio(f, s, e, { descanso: ev.target.value })} />
                      <Campo id={idDe(campoDelEjercicio(e, 'aproximaciones'))} etiqueta={E.aproximaciones} inputMode="numeric" value={e.aproximaciones} maxLength={1} error={error(campoDelEjercicio(e, 'aproximaciones'))} onChange={(ev) => cambiarEjercicio(f, s, e, { aproximaciones: ev.target.value })} />
                    </div>
                    <div className="acciones">
                      <button type="button" className="boton boton--discreto" onClick={() => setEleccion({ sesion: s.clave, reemplaza: e.clave })} data-cambiar-ejercicio>
                        {E.buscarEjercicio}
                        <span className="visualmente-oculto"> ({e.nombre})</span>
                      </button>
                      <button type="button" className="boton boton--enlace" disabled={k === 0} onClick={() => mover(f, s, k, k - 1)}>
                        <Icono nombre="arriba" />
                        <span className="visualmente-oculto">{E.subir(e.nombre)}</span>
                      </button>
                      <button type="button" className="boton boton--enlace" disabled={k === s.ejercicios.length - 1} onClick={() => mover(f, s, k, k + 1)}>
                        <Icono nombre="abajo" />
                        <span className="visualmente-oculto">{E.bajar(e.nombre)}</span>
                      </button>
                      <button type="button" className="boton boton--enlace" onClick={() => cambiarSesion(f, s, { ejercicios: s.ejercicios.filter((x) => x.clave !== e.clave) })}>
                        <Icono nombre="cerrar" />
                        <span className="visualmente-oculto">{E.quitarEjercicio(e.nombre)}</span>
                      </button>
                    </div>
                    {eleccion?.reemplaza === e.clave ? <BuscadorDeEjercicios token={token} alElegir={elegir} alCerrar={() => setEleccion(null)} /> : null}
                  </div>
                ))}
                {eleccion?.sesion === s.clave && eleccion.reemplaza === null ? (
                  <BuscadorDeEjercicios token={token} alElegir={elegir} alCerrar={() => setEleccion(null)} />
                ) : (
                  <div className="acciones">
                    <button type="button" className="boton boton--secundario" onClick={() => setEleccion({ sesion: s.clave, reemplaza: null })} data-agregar-ejercicio-a-la-sesion>
                      <Icono nombre="mas" />
                      {E.agregarEjercicio}
                    </button>
                  </div>
                )}
              </fieldset>
            ))}
            <div className="acciones">
              <button type="button" className="boton boton--secundario" disabled={f.sesiones.length >= 7} onClick={() => cambiarFase(f, { sesiones: [...f.sesiones, sesionNueva(f.sesiones.length + 1)] })}>
                <Icono nombre="mas" />
                {E.agregarSesion}
              </button>
              <button type="button" className="boton boton--discreto" disabled={b.fases.length === 1} onClick={() => cambiar({ fases: b.fases.filter((x) => x.clave !== f.clave) })}>
                {E.quitarFase(i + 1)}
              </button>
            </div>
          </fieldset>
        ))}
        <div className="acciones">
          <button type="button" className="boton boton--secundario" disabled={b.fases.length >= 6} onClick={() => cambiar({ fases: [...b.fases, faseNueva(b.fases[b.fases.length - 1] ?? null, b.fases.length + 1)] })} data-agregar-fase>
            <Icono nombre="mas" />
            {E.agregarFase}
          </button>
        </div>
      </section>

      {fallo ? (
        <Aviso tipo="error" enfocar>
          <p>{fallo}</p>
          {conflicto ? (
            <p>
              <button type="button" className="boton boton--secundario" onClick={() => void volverALeer()} data-volver-a-leer>
                Volver a leerla
              </button>
            </p>
          ) : null}
        </Aviso>
      ) : null}

      <div className="acciones">
        <button type="submit" className="boton boton--primario" aria-disabled={enviando || undefined} data-guardar-plantilla-de-be>
          {enviando ? E.guardando : plantilla ? E.guardar : E.crear}
        </button>
        <button type="button" className="boton boton--enlace" onClick={alCancelar}>
          {E.cancelar}
        </button>
      </div>
    </form>
  );
}

/** El buscador de ejercicios del catálogo de todos (API-CEJ-01, solo los disponibles), en el lugar donde se elige. */
function BuscadorDeEjercicios({ token, alElegir, alCerrar }: { token: string; alElegir: (e: EjercicioDeAdministracion) => void; alCerrar: () => void }) {
  const id = useId();
  const { revisar } = useAdministracion();
  const [texto, setTexto] = useState('');
  const [encontrados, setEncontrados] = useState<readonly EjercicioDeAdministracion[] | 'falla' | 'buscando' | null>(null);
  const entrada = useRef<HTMLInputElement>(null);
  useEffect(() => entrada.current?.focus(), []);

  async function buscar() {
    setEncontrados('buscando');
    const r = await apiAdministrativa.ejerciciosDeTodos(token, { state: 'AVAILABLE', limit: 10, ...(texto.trim() ? { q: texto.trim() } : {}) });
    if (r.ok) return setEncontrados(r.datos.data);
    if (!revisar(r)) setEncontrados('falla');
  }

  return (
    // Un grupo y no un formulario: va dentro del formulario de la plantilla. Enter en el campo busca (no guarda).
    <div className="buscador-administrativo" role="search" data-buscador-de-ejercicios-de-la-plantilla>
      <label htmlFor={`${id}-texto`}>{E.buscarEjercicio}</label>
      <p id={`${id}-ayuda`} className="campo__ayuda">
        {E.buscarEjercicioAyuda}
      </p>
      <div className="buscador-administrativo__fila">
        <input
          ref={entrada}
          id={`${id}-texto`}
          type="search"
          value={texto}
          maxLength={80}
          autoComplete="off"
          aria-describedby={`${id}-ayuda`}
          onChange={(ev) => setTexto(ev.target.value)}
          onKeyDown={(ev) => {
            if (ev.key === 'Enter') {
              ev.preventDefault();
              void buscar();
            }
            if (ev.key === 'Escape') alCerrar();
          }}
        />
        <button type="button" className="boton boton--secundario" onClick={() => void buscar()}>
          <Icono nombre="buscar" />
          Buscar
        </button>
        <button type="button" className="boton boton--enlace" onClick={alCerrar}>
          {E.cancelar}
        </button>
      </div>
      {encontrados === 'buscando' ? <p aria-busy="true">Buscando…</p> : null}
      {encontrados === 'falla' ? <p role="alert">{COPY.noDisponible}</p> : null}
      {Array.isArray(encontrados) && encontrados.length === 0 ? <p>{E.sinResultados}</p> : null}
      {Array.isArray(encontrados) && encontrados.length > 0 ? (
        <ul className="lista-compacta">
          {encontrados.map((e) => (
            <li key={e.exerciseId}>
              <button type="button" className="boton boton--discreto" onClick={() => alElegir(e)} data-elegir-ejercicio={e.exerciseId}>
                {E.elegir(e.name)}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
