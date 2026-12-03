'use client';

/**
 * El ABM del Recetario de BE en la consola de Administración (pedido de Dirección del 2026-12-01; API-RCT-06 a 12):
 * - **La lista** del recetario, con el buscador por nombre y el filtro «Disponibles» / «Dadas de baja» (API-RCT-06): cada
 *   receta con su miniatura, sus porciones y su energía, de dónde salió (la semilla con su código, una propuesta o el alta
 *   de Administración) y si se ofrece.
 * - **«Nueva receta» y «Editar»** abren el mismo editor que usa el profesional en «Mis recetas» (`pro/recipes/editor-de-
 *   receta.tsx`), con la fuente de Administración: el buscador de alimentos (los verificados), el cálculo de la API mientras
 *   se edita y la foto con su procedencia y su autoría. Guardar emite una versión nueva; los planes y las copias que ya
 *   usan la receta conservan la suya.
 * - **«Dar de baja»**, con una confirmación en la página y un motivo opcional, y **«Volver a dar de alta»** (API-RCT-10). No
 *   se borra nada: la historia queda a la vista.
 * Toda acción va con la sesión administrativa y el segundo factor, y queda auditada (la API lo exige en cada ruta).
 */
import {
  COPY,
  COPY_RECETARIO_ADMINISTRADO as C,
  COPY_RECETAS,
  nutrienteParaMostrar,
  type DisponibilidadEnElRecetario,
  type Receta,
  type RecetaDelRecetarioAdministrada,
  type ResultadoAdministrativo,
  type RutasDeLaImagen,
} from '@be/domain';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { DialogoDeConfirmacion } from '../../../components/dialogo';
import { Campo } from '../../../components/formulario';
import { Icono } from '../../../components/icono';
import { type Resultado } from '../../../lib/api';
import { apiAdministrativa } from '../../../lib/api-administrativa';
import { fecha } from '../../../lib/formato';
import { useALaVista, useImagenDeMedio } from '../../../lib/medios';
import { nuevaClaveAdministrativa, useAdministracion } from '../../../lib/sesion-administrativa';
import { EditorDeReceta } from '../../pro/recipes/editor-de-receta';
import { BarraDelCatalogo, EstadoDeLaLista, HistoriaDelCatalogo, RenglonDeHecho, type CambioEnPalabras } from '../catalogo/barra-del-catalogo';
import { fuenteDeAdministracion } from '../../pro/recipes/fuente-del-editor';

type Administrada = RecetaDelRecetarioAdministrada;
type Abierta = { readonly tipo: 'nueva' } | { readonly tipo: 'receta'; readonly receta: Administrada };

/** Una lectura de una imagen por la sesión del profesional no dice nada de la sesión administrativa. */
const sinSesionQuePerder = (): boolean => false;

/**
 * Lo que dice la consola cuando la API no hizo el cambio de la disponibilidad. DL-212: la versión vieja no es «ya estaba
 * así» (cambió en otra pestaña), y volver a darla de alta con el nombre de otra disponible lo dice.
 */
export function textoDeLaDisponibilidad(res: { readonly ok: false; readonly tipo: string; readonly codigo?: string; readonly issues?: readonly { readonly code: string }[] }): string {
  if (res.tipo !== 'API') return COPY.noDisponible;
  if (res.codigo === 'INVALID_STATE_TRANSITION') return C.yaEstaba;
  if (res.codigo === 'VERSION_CONFLICT') return C.cambioEnOtraPestana;
  if (res.codigo === 'VALIDATION_FAILED' && res.issues?.some((i) => i.code === 'NAME_ALREADY_IN_RECIPE_BOOK')) return C.nombreRepetidoAlReactivar;
  return COPY.noDisponible;
}

type Filtro = DisponibilidadEnElRecetario | 'ALL';
const OPCIONES: readonly { readonly valor: Filtro; readonly texto: string }[] = (['AVAILABLE', 'WITHDRAWN', 'ALL'] as const).map((valor) => ({ valor, texto: C.filtro[valor] }));

/** Si una receta, como quedó, sigue en la lista de ese filtro. */
export const sigueEnElFiltro = (filtro: Filtro, r: Pick<Administrada, 'availability'>): boolean => filtro === 'ALL' || r.availability === filtro;

/** La historia de la receta para el componente común: las bajas y las vueltas (con su motivo) y la foto, de lo más nuevo a lo más viejo. */
export function historiaDeLaReceta(r: Pick<Administrada, 'availabilityHistory' | 'imageHistory'>): CambioEnPalabras[] {
  const disponibilidad = r.availabilityHistory.map((h) => ({ que: C.estado[h.availability], quien: h.administratorName ?? C.autor.ADMINISTRATION, cuando: h.decidedAt, motivo: h.reason }));
  const fotos = (r.imageHistory ?? []).map((h) => ({ que: C.cambioDeFoto[h.change], quien: h.author === 'ADMINISTRATION' ? (h.authorName ?? C.autor.ADMINISTRATION) : C.autor[h.author], cuando: h.recordedAt, motivo: null }));
  return [...disponibilidad, ...fotos].sort((a, b) => b.cuando.localeCompare(a.cuando)).map((c) => ({ ...c, cuando: fecha(c.cuando) }));
}

/** La disponibilidad de la receta abierta: su estado, su historia, «Dar de baja» con confirmación y «Volver a dar de alta». */
function Disponibilidad({ receta, bloqueada, alCambiar }: { receta: Administrada; bloqueada: boolean; alCambiar: (r: Administrada, texto: string) => void }) {
  const id = useId();
  const { sesion, revisar } = useAdministracion();
  const [clave, setClave] = useState(nuevaClaveAdministrativa);
  const [confirmar, setConfirmar] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);
  const dadaDeBaja = receta.availability === 'WITHDRAWN';

  async function cambiar(decision: 'WITHDRAW' | 'RESTORE') {
    if (!sesion?.token) return;
    setEnviando(true);
    setFallo(null);
    const res = await apiAdministrativa.disponibilidadDeRecetaDelRecetario(
      sesion.token,
      receta.recipeId,
      { decision, expectedVersion: receta.version, ...(decision === 'WITHDRAW' && motivo.trim() ? { reason: motivo.trim() } : {}) },
      `${clave}-${decision}`,
    );
    setEnviando(false);
    if (res.ok) {
      setConfirmar(false);
      setMotivo('');
      setClave(nuevaClaveAdministrativa());
      return alCambiar(res.datos.data, decision === 'WITHDRAW' ? C.dadaDeBaja(receta.name) : C.dadaDeAlta(receta.name));
    }
    if (revisar(res)) return;
    setFallo(textoDeLaDisponibilidad(res));
  }

  return (
    <section className="seccion" aria-labelledby={`${id}-titulo`} data-disponibilidad={receta.availability}>
      <h3 id={`${id}-titulo`}>{C.disponibilidad}</h3>
      <p>
        <span className="insignia">{C.estado[receta.availability]}</span> {dadaDeBaja ? C.dadaDeBajaQueEs : C.disponibleQueEs}
      </p>
      {bloqueada ? <p className="nota">Guardá los cambios de la receta antes de cambiar su disponibilidad.</p> : null}
      <div className="acciones">
        {dadaDeBaja ? (
          <button type="button" className="boton boton--primario" disabled={enviando || bloqueada} onClick={() => void cambiar('RESTORE')} data-volver-a-dar-de-alta>
            {enviando ? C.dandoDeAlta : C.volverADarDeAlta}
          </button>
        ) : (
          <button type="button" className="boton boton--secundario" disabled={enviando || bloqueada} onClick={() => setConfirmar(true)} data-dar-de-baja>
            {C.darDeBaja}
          </button>
        )}
      </div>
      {/* El renglón del error ocupa su lugar: que aparezca no corre la página (RP-19). */}
      <p className="nota nota--error recetario__lugar-del-aviso" role="alert">
        {!confirmar && fallo ? fallo : ''}
      </p>
      {/* DL-212: la historia común del catálogo: las bajas y las vueltas, y cada carga o retiro de la foto, con quién y cuándo. */}
      <HistoriaDelCatalogo cambios={historiaDeLaReceta(receta)} sinHistoria={C.sinHistoria} />
      <DialogoDeConfirmacion
        abierto={confirmar}
        titulo={C.darDeBajaPregunta(receta.name)}
        textoVolver="Volver"
        textoConfirmar={C.darDeBaja}
        textoEnviando={C.dandoDeBaja}
        peligro
        focoEnVolver
        enviando={enviando}
        error={confirmar ? fallo : null}
        onVolver={() => {
          setConfirmar(false);
          setFallo(null);
        }}
        onConfirmar={() => void cambiar('WITHDRAW')}
      >
        <p>{C.darDeBajaExplica}</p>
        <Campo id={`${id}-motivo`} etiqueta={C.motivoDeLaBaja} value={motivo} maxLength={300} onChange={(e) => setMotivo(e.target.value)} />
      </DialogoDeConfirmacion>
    </section>
  );
}

/** La foto chica, ya a la vista: la miniatura de las rutas firmadas que trajo la lista (API-RCT-06), sin un acceso que pedir. */
function FotoChica({ medioId, rutas }: { medioId: string; rutas: RutasDeLaImagen | null }) {
  const { estado } = useImagenDeMedio('', medioId, sinSesionQuePerder, { recordar: true, variante: 'thumbnail', rutas });
  if (estado.tipo === 'lista') return <img src={estado.dataUrl} alt="" decoding="async" />;
  return estado.tipo === 'cargando' ? null : <Icono nombre="comida" tamano={20} />;
}

/**
 * La miniatura de una fila (corrección del 2/12), del mismo tamaño que la de los ejercicios: la foto, pedida recién cuando la
 * fila aparece en pantalla; sin foto, o si no se puede leer, el ícono del plato atenuado. Es decorativa: el nombre está al
 * lado y la fila dice «Con foto».
 */
function MiniaturaDeReceta({ receta }: { receta: Administrada }) {
  const imagen = receta.image;
  const { ref, aLaVista } = useALaVista<HTMLSpanElement>(imagen !== null);
  return (
    <span ref={ref} className="miniatura-administrativa miniatura-administrativa--foto" aria-hidden="true" data-miniatura-de-la-receta>
      {imagen && aLaVista ? <FotoChica medioId={imagen.mediaId} rutas={imagen.paths ?? null} /> : imagen ? null : <Icono nombre="comida" tamano={20} />}
    </span>
  );
}

/** Una fila de la lista: la miniatura, el nombre, las porciones, de dónde salió y «Editar». */
function Fila({ receta, alAbrir }: { receta: Administrada; alAbrir: () => void }) {
  // DL-212: la misma fila que los ejercicios (la miniatura, el cuerpo y la acción a la derecha) y la misma marca de la baja.
  return (
    <li className="lista__item ejercicios-de-todos__item" data-receta-del-recetario={receta.recipeId} data-estado={receta.availability}>
      <div className="ejercicios-de-todos__cabecera">
        <MiniaturaDeReceta receta={receta} />
        <div className="ejercicios-de-todos__cuerpo">
          <p className="lista__titulo">
            {receta.name}
            {receta.availability === 'WITHDRAWN' ? <span className="plantilla-de-be__propuesta ejercicios-de-todos__baja">{C.estado.WITHDRAWN}</span> : null}
          </p>
          <p className="nota">
            {COPY_RECETAS.porcionesYEnergia(receta.servings, nutrienteParaMostrar(receta.calculation.perServing.energyKcal, 'energyKcal'))} · {COPY_RECETAS.version(receta.versionNumber)}
          </p>
          <p className="nota">
            {C.origen[receta.source](receta.seedKey)} · {receta.image ? 'Con foto' : 'Sin foto'}
          </p>
        </div>
        <div className="acciones ejercicios-de-todos__acciones">
          <button type="button" className="boton boton--secundario" onClick={alAbrir} data-editar-receta>
            {C.abrir(receta.name)}
          </button>
        </div>
      </div>
    </li>
  );
}

export function RecetarioAdministrado() {
  const idDeLaBarra = useId();
  const { sesion, revisar } = useAdministracion();
  const token = sesion?.token ?? null;
  const [filtro, setFiltro] = useState<Filtro>('AVAILABLE');
  const [texto, setTexto] = useState('');
  const [buscado, setBuscado] = useState('');
  const [lista, setLista] = useState<readonly Administrada[] | 'falla' | null>(null);
  const [siguiente, setSiguiente] = useState<string | null>(null);
  const [masCargando, setMasCargando] = useState(false);
  const [abierta, setAbierta] = useState<Abierta | null>(null);
  const [montaje, setMontaje] = useState(0);
  const [sucio, setSucio] = useState(false);
  const [hecho, setHecho] = useState('');
  // La receta abierta, para la fuente del editor: Administración no tiene una lectura de a una (la lista la trae entera).
  const actual = useRef<Administrada | null>(null);
  actual.current = abierta?.tipo === 'receta' ? abierta.receta : null;
  const fuente = useMemo(() => (token ? fuenteDeAdministracion(apiAdministrativa, token, () => actual.current) : null), [token]);
  const sesionPerdida = useCallback((r: Resultado<unknown>) => revisar(r as ResultadoAdministrativo<unknown>), [revisar]);

  const leer = useCallback(
    async (cursor: string | null = null) => {
      if (!token) return;
      if (cursor) setMasCargando(true);
      else setLista(null);
      const r = await apiAdministrativa.recetario(token, { availability: filtro, limit: 30, ...(buscado ? { q: buscado } : {}), ...(cursor ? { cursor } : {}) });
      setMasCargando(false);
      if (r.ok) {
        setSiguiente(r.datos.page.nextCursor);
        return setLista((l) => (cursor && l && l !== 'falla' ? [...l, ...r.datos.data] : r.datos.data));
      }
      if (!revisar(r)) setLista('falla');
    },
    [token, revisar, filtro, buscado],
  );
  useEffect(() => {
    void leer();
  }, [leer]);

  /** Lo que devolvió la API reemplaza a la receta en la lista (o la suma, si es nueva y del filtro que se ve). */
  const actualizar = (r: Administrada) => {
    setLista((l) => {
      if (!l || l === 'falla') return l;
      const sigue = sigueEnElFiltro(filtro, r);
      const esta = l.some((x) => x.recipeId === r.recipeId);
      if (esta) return sigue ? l.map((x) => (x.recipeId === r.recipeId ? r : x)) : l.filter((x) => x.recipeId !== r.recipeId);
      return sigue ? [r, ...l] : l;
    });
  };

  if (abierta && token && fuente) {
    const receta = abierta.tipo === 'receta' ? abierta.receta : null;
    return (
      <div className="secciones" data-recetario-abierto>
        <p className="nota recetario__lugar-del-aviso" role="status" data-hecho>
          {hecho}
        </p>
        <EditorDeReceta
          key={`${receta?.recipeId ?? 'nueva'}-${montaje}`}
          token={token}
          sesionPerdida={sesionPerdida}
          recetaId={receta?.recipeId ?? null}
          fuente={fuente}
          alCambiarLoEscrito={setSucio}
          alCambiarLaReceta={(r: Receta) => {
            const completa = r as Administrada;
            setAbierta({ tipo: 'receta', receta: completa });
            actualizar(completa);
          }}
          onVolver={() => {
            setAbierta(null);
            setHecho('');
            setSucio(false);
          }}
          onGuardada={(r: Receta, aviso) => {
            const completa = r as Administrada;
            const eraNueva = abierta.tipo === 'nueva';
            setHecho(eraNueva ? C.guardadaNueva(completa.name) : aviso);
            setAbierta({ tipo: 'receta', receta: completa });
            setSucio(false);
            setMontaje((n) => n + 1);
            actualizar(completa);
          }}
        />
        {receta ? (
          <Disponibilidad
            receta={receta}
            bloqueada={sucio}
            alCambiar={(r, textoHecho) => {
              setHecho(textoHecho);
              setAbierta({ tipo: 'receta', receta: r });
              // La receta cambió de versión: el editor la vuelve a tomar, sin cambios pendientes (la disponibilidad se cambia sin ellos).
              setMontaje((n) => n + 1);
              actualizar(r);
            }}
          />
        ) : null}
      </div>
    );
  }

  return (
    <div className="secciones" data-recetario-administrado>
      <p className="bajada">{C.queEs}</p>
      {/* DL-212: la barra común del catálogo (el buscador, «Mostrar» con «Todas» y el alta), como en Ejercicios. */}
      <BarraDelCatalogo
        id={idDeLaBarra}
        dato="recetario"
        rotulo={C.buscar}
        ayuda={C.buscarAyuda}
        texto={texto}
        alCambiarTexto={setTexto}
        alBuscar={setBuscado}
        estado={filtro}
        opciones={OPCIONES}
        alCambiarEstado={setFiltro}
        nuevo={
          <button
            type="button"
            className="boton boton--primario"
            onClick={() => {
              setHecho('');
              setAbierta({ tipo: 'nueva' });
            }}
            data-nueva-receta
          >
            <Icono nombre="mas" tamano={18} />
            {C.nueva}
          </button>
        }
      />
      <RenglonDeHecho texto={hecho} dato="recetario" />
      <EstadoDeLaLista
        lista={lista === null || lista === 'falla' ? lista : lista.length}
        vacio={C.ningunaSinBuscar[filtro]}
        vacioConBusqueda={C.sinRecetas[filtro]}
        buscando={buscado !== ''}
        alReintentar={() => void leer()}
      />
      {lista && lista !== 'falla' && lista.length > 0 ? (
        <ul className="lista propuestas-al-recetario" aria-label={C.filtro[filtro]}>
          {lista.map((r) => (
            <Fila
              key={r.recipeId}
              receta={r}
              alAbrir={() => {
                setHecho('');
                setAbierta({ tipo: 'receta', receta: r });
              }}
            />
          ))}
        </ul>
      ) : null}
      {siguiente && lista && lista !== 'falla' ? (
        <div className="acciones">
          <button type="button" className="boton boton--secundario" disabled={masCargando} onClick={() => void leer(siguiente)}>
            {masCargando ? 'Cargando…' : 'Ver más'}
          </button>
        </div>
      ) : null}
    </div>
  );
}
