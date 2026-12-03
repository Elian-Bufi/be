'use client';

/**
 * DL-215 (pedido de Dirección del 2026-12-02) · el catálogo de alimentos de BE en la consola de Administración (API-ALI-10 a
 * 14), con las piezas de los ejercicios (DL-207) para que las secciones del «Catálogo de BE» se vean y se usen igual:
 * - **La lista,** con el buscador (encuentra también por los otros nombres, sin importar las tildes), «Mostrar»
 *   (Disponibles, Dados de baja o Todos), el origen y el grupo. De cada uno, la miniatura con el ícono de su grupo (los
 *   alimentos no tienen foto), el nombre, su origen, sus valores, su grupo y sus medidas.
 * - **«Nuevo alimento»** y **«Editar»** abren el mismo formulario en la página (`formulario-del-alimento-de-be.tsx`).
 *   Después del alta, queda abierto en edición; lo hecho se dice en un renglón fijo, que no corre la lista (RP-19).
 * - **«Volver a dar de alta»**, en lo dado de baja; si otro disponible ya tiene su nombre, lo dice.
 * - Cargando, el error con «Reintentar» y los dos vacíos (no hay, o no hay con esa búsqueda).
 * Toda acción va con la sesión administrativa y el segundo factor, y queda auditada (la API lo exige en cada ruta).
 */
import {
  COPY,
  COPY_CATALOGO_DE_ALIMENTOS_EN_ADMINISTRACION as C,
  GRUPOS_DE_ALIMENTO,
  iconoDelAlimento,
  NOMBRE_DEL_GRUPO,
  ORIGENES_DE_ALIMENTO_DE_BE,
  type AlimentoDeBeAdministrado,
  type EstadoEnElCatalogoDeAlimentos,
  type GrupoDeAlimento,
  type OrigenDeAlimentoDeBe,
} from '@be/domain';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Icono } from '../../../components/icono';
import { apiAdministrativa } from '../../../lib/api-administrativa';
import { dia } from '../../../lib/formato';
import { nuevaClaveAdministrativa, useAdministracion } from '../../../lib/sesion-administrativa';
import './catalogo-de-alimentos.css';
import { FormularioDelAlimentoDeBe } from './formulario-del-alimento-de-be';
import { borradorDesde, claveDelEnvio, valoresEnUnRenglon, type BorradorDeAlimentoDeBe } from './formulario-de-be';

type Lista = { readonly filas: readonly AlimentoDeBeAdministrado[]; readonly siguiente: string | null };

/** Si la fila sigue siendo de lo que se muestra (el estado elegido). El origen y el grupo no cambian con «Mostrar». */
export function sigueEnElFiltro(a: Pick<AlimentoDeBeAdministrado, 'available'>, estado: EstadoEnElCatalogoDeAlimentos): boolean {
  return estado === 'ALL' || (estado === 'AVAILABLE') === a.available;
}

export function CatalogoDeAlimentos({ buscarInicial = '' }: { buscarInicial?: string }) {
  const id = useId();
  const { sesion, revisar } = useAdministracion();
  const token = sesion?.token ?? null;
  const [estado, setEstado] = useState<EstadoEnElCatalogoDeAlimentos>('AVAILABLE');
  const [origen, setOrigen] = useState<OrigenDeAlimentoDeBe | ''>('');
  const [grupo, setGrupo] = useState<GrupoDeAlimento | ''>('');
  const [texto, setTexto] = useState(buscarInicial);
  const [buscado, setBuscado] = useState(buscarInicial);
  const [lista, setLista] = useState<Lista | 'falla' | null>(null);
  /** El alimento con el formulario abierto, `nuevo` para el alta. */
  const [abierto, setAbierto] = useState<string | null>(null);
  /** «Crear uno del canon a partir de este»: el alta empieza con sus valores. */
  const [desde, setDesde] = useState<BorradorDeAlimentoDeBe | undefined>(undefined);
  const [hecho, setHecho] = useState('');
  const nuevo = useRef<HTMLButtonElement>(null);

  const leer = useCallback(
    async (cursor?: string) => {
      if (!token) return;
      if (!cursor) setLista(null);
      const r = await apiAdministrativa.catalogoDeAlimentos(token, {
        state: estado,
        ...(origen ? { origin: origen } : {}),
        ...(grupo ? { group: grupo } : {}),
        ...(buscado ? { q: buscado } : {}),
        limit: 25,
        ...(cursor ? { cursor } : {}),
      });
      if (r.ok) return setLista((antes) => ({ filas: [...(cursor && antes && antes !== 'falla' ? antes.filas : []), ...r.datos.data], siguiente: r.datos.page.nextCursor }));
      if (!revisar(r)) setLista('falla');
    },
    [token, revisar, estado, origen, grupo, buscado],
  );
  useEffect(() => {
    void leer();
  }, [leer]);
  useEffect(() => {
    setTexto(buscarInicial);
    setBuscado(buscarInicial);
  }, [buscarInicial]);

  /**
   * Lo que respondió la API después de guardar: reemplaza la fila (o la saca si ya no es de lo que se muestra). El alta suma
   * la fila arriba y deja el formulario abierto en edición.
   */
  const actualizar = (a: AlimentoDeBeAdministrado, aviso: string, cerrar: boolean) => {
    setHecho(aviso);
    setDesde(undefined);
    setAbierto(cerrar ? null : a.catalogItemId);
    setLista((l) => {
      if (!l || l === 'falla') return l;
      const esta = l.filas.some((x) => x.catalogItemId === a.catalogItemId);
      if (!esta) return { ...l, filas: [a, ...l.filas] };
      const sigue = sigueEnElFiltro(a, estado);
      return { ...l, filas: l.filas.flatMap((x) => (x.catalogItemId === a.catalogItemId ? (sigue ? [a] : []) : [x])) };
    });
  };

  const crearDesde = (a: AlimentoDeBeAdministrado) => {
    setHecho('');
    setDesde(borradorDesde(a));
    setAbierto('nuevo');
  };

  const filas = lista && lista !== 'falla' ? lista.filas : [];
  const conFiltros = buscado !== '' || origen !== '' || grupo !== '';
  return (
    <div className="ejercicios-de-todos catalogo-de-alimentos" data-catalogo-de-alimentos>
      <div className="filtros-de-administracion">
        <form
          role="search"
          className="buscador-administrativo"
          onSubmit={(e) => {
            e.preventDefault();
            setBuscado(texto.trim());
          }}
        >
          <label htmlFor={`${id}-texto`}>{C.buscar}</label>
          <p id={`${id}-texto-ayuda`} className="campo__ayuda">
            {C.buscarAyuda}
          </p>
          <div className="buscador-administrativo__fila">
            <input id={`${id}-texto`} type="search" value={texto} maxLength={80} autoComplete="off" aria-describedby={`${id}-texto-ayuda`} onChange={(ev) => setTexto(ev.target.value)} data-buscar-alimento />
            <button type="submit" className="boton boton--secundario">
              <Icono nombre="buscar" />
              Buscar
            </button>
          </div>
        </form>
        <div className="campo">
          <label htmlFor={`${id}-estado`}>{C.filtro}</label>
          <select id={`${id}-estado`} value={estado} onChange={(ev) => (setEstado(ev.target.value as EstadoEnElCatalogoDeAlimentos), setAbierto(null))} data-filtro-de-estado>
            {(['AVAILABLE', 'RETIRED', 'ALL'] as const).map((e) => (
              <option key={e} value={e}>
                {C.estados[e]}
              </option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label htmlFor={`${id}-origen`}>{C.origenFiltro}</label>
          <select id={`${id}-origen`} value={origen} onChange={(ev) => (setOrigen(ev.target.value as OrigenDeAlimentoDeBe | ''), setAbierto(null))} data-filtro-de-origen>
            <option value="">{C.todos}</option>
            {ORIGENES_DE_ALIMENTO_DE_BE.map((o) => (
              <option key={o} value={o}>
                {C.origen[o]}
              </option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label htmlFor={`${id}-grupo`}>{C.grupoFiltro}</label>
          <select id={`${id}-grupo`} value={grupo} onChange={(ev) => (setGrupo(ev.target.value as GrupoDeAlimento | ''), setAbierto(null))} data-filtro-de-grupo>
            <option value="">{C.todos}</option>
            {GRUPOS_DE_ALIMENTO.map((g) => (
              <option key={g} value={g}>
                {NOMBRE_DEL_GRUPO[g]}
              </option>
            ))}
          </select>
        </div>
        <div className="acciones ejercicios-de-todos__nuevo">
          <button
            ref={nuevo}
            type="button"
            className="boton boton--primario"
            aria-expanded={abierto === 'nuevo'}
            onClick={() => (setHecho(''), setDesde(undefined), setAbierto(abierto === 'nuevo' ? null : 'nuevo'))}
            data-nuevo-alimento
          >
            <Icono nombre="mas" />
            {C.nuevo}
          </button>
        </div>
      </div>
      {/* El renglón de lo hecho ocupa su lugar: que aparezca no corre la lista (RP-19). */}
      <p className="nota recetario__lugar-del-aviso" role="status" data-alimento-hecho>
        {hecho}
      </p>
      {abierto === 'nuevo' && token ? (
        <FormularioDelAlimentoDeBe
          key={desde ? `desde-${desde.nombre}` : 'nuevo'}
          token={token}
          alimento={null}
          inicial={desde}
          lista={filas}
          alGuardar={actualizar}
          alCancelar={() => (setAbierto(null), setDesde(undefined), nuevo.current?.focus())}
        />
      ) : null}
      {lista === 'falla' ? (
        <div role="alert" data-catalogo-con-error>
          <p>{C.noSePudoLeer}</p>
          <button type="button" className="boton boton--secundario" onClick={() => void leer()} data-reintentar>
            {C.reintentar}
          </button>
        </div>
      ) : null}
      {lista === null ? <p aria-busy="true">{C.cargando}</p> : null}
      {lista && lista !== 'falla' && lista.filas.length === 0 ? <p data-catalogo-vacio>{conFiltros ? C.ningunoConBusqueda : C.ninguno[estado]}</p> : null}
      {lista && lista !== 'falla' && lista.filas.length > 0 ? (
        <ul className="lista ejercicios-de-todos__lista">
          {lista.filas.map((a) => (
            <FilaDelAlimento
              key={a.catalogItemId}
              a={a}
              token={token}
              abierto={abierto === a.catalogItemId}
              lista={filas}
              alAbrir={() => (setHecho(''), setAbierto(abierto === a.catalogItemId ? null : a.catalogItemId))}
              alCambiar={actualizar}
              alCerrar={() => setAbierto(null)}
              alCrearDesde={crearDesde}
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

function FilaDelAlimento({
  a,
  token,
  abierto,
  lista,
  alAbrir,
  alCambiar,
  alCerrar,
  alCrearDesde,
}: {
  a: AlimentoDeBeAdministrado;
  token: string | null;
  abierto: boolean;
  lista: readonly AlimentoDeBeAdministrado[];
  alAbrir: () => void;
  alCambiar: (a: AlimentoDeBeAdministrado, aviso: string, cerrar: boolean) => void;
  alCerrar: () => void;
  alCrearDesde: (a: AlimentoDeBeAdministrado) => void;
}) {
  const { revisar } = useAdministracion();
  const [clave] = useState(nuevaClaveAdministrativa);
  const [enviando, setEnviando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);
  const editar = useRef<HTMLButtonElement>(null);
  const soloLectura = !a.editable.name && !a.editable.composition && !a.editable.details;

  async function reactivar() {
    if (!token) return;
    setEnviando(true);
    setFallo(null);
    const pedido = { expectedVersion: a.version, decision: 'REINSTATE' as const };
    const r = await apiAdministrativa.disponibilidadDeAlimentoDeBe(token, a.catalogItemId, pedido, claveDelEnvio(clave, pedido));
    setEnviando(false);
    if (r.ok) return alCambiar(r.datos.data, C.hecho.reactivado(r.datos.data.name), true);
    if (revisar(r)) return;
    if (r.tipo === 'API' && r.codigo === 'VALIDATION_FAILED' && r.issues?.some((i) => i.code === 'NAME_ALREADY_IN_CATALOG')) return setFallo(C.errores.nombreRepetidoAlReactivar);
    setFallo(r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT' ? C.errores.conflicto : r.tipo === 'API' && r.codigo === 'INVALID_STATE_TRANSITION' ? C.errores.yaEstaba : COPY.noDisponible);
  }

  const medidas = a.householdMeasures.length;
  return (
    <li className="lista__item ejercicios-de-todos__item" data-alimento-de-be={a.catalogItemId} data-disponible={a.available ? 'si' : 'no'} data-origen={a.origin}>
      <div className="ejercicios-de-todos__cabecera">
        {/* Los alimentos no tienen foto: la miniatura lleva el ícono de su grupo, del mismo tamaño que las imágenes. */}
        <span className="miniatura-administrativa" aria-hidden="true" data-miniatura-del-alimento>
          <Icono nombre={iconoDelAlimento(a.foodGroup)} tamano={24} />
        </span>
        <div className="ejercicios-de-todos__cuerpo">
          <p className="lista__titulo">
            {a.name}
            <span className="catalogo-de-alimentos__origen">{C.origen[a.origin]}</span>
            {a.available ? null : <span className="plantilla-de-be__propuesta ejercicios-de-todos__baja">{C.dadoDeBaja}</span>}
          </p>
          {a.alternativeNames.length > 0 ? <p className="nota">{C.tambien(a.alternativeNames.map((n) => n.name).join(' · '))}</p> : null}
          <p className="nota" data-valores>
            {valoresEnUnRenglon(a.composition)}
          </p>
          <p className="nota">
            {a.foodGroup ? NOMBRE_DEL_GRUPO[a.foodGroup] : C.sinGrupo}
            {medidas > 0 ? ` · ${C.conMedidas(medidas)}` : ''} · {C.actualizado(dia(a.updatedAt))}
          </p>
        </div>
        <div className="acciones ejercicios-de-todos__acciones">
          {a.available ? (
            <button ref={editar} type="button" className="boton boton--secundario" aria-expanded={abierto} onClick={alAbrir} data-editar-alimento>
              {soloLectura ? C.ver : C.editar}
              <span className="visualmente-oculto"> {a.name}</span>
            </button>
          ) : (
            <button type="button" className="boton boton--primario" disabled={enviando} onClick={() => void reactivar()} data-reactivar-alimento>
              {enviando ? C.formulario.guardando : C.baja.reactivar}
              <span className="visualmente-oculto"> {a.name}</span>
            </button>
          )}
        </div>
      </div>
      {a.available ? null : <p className="nota">{C.baja.retiradoNoSeEdita}</p>}
      {fallo ? (
        <p className="nota nota--error" role="alert" data-fallo-de-la-fila>
          {fallo}
        </p>
      ) : null}
      {abierto && token && a.available ? (
        <FormularioDelAlimentoDeBe
          token={token}
          alimento={a}
          lista={lista}
          alGuardar={alCambiar}
          alCancelar={() => (alCerrar(), editar.current?.focus())}
          alCrearDesde={a.origin === 'OFFICIAL_TABLE' || a.origin === 'OPEN_FOOD_FACTS' ? alCrearDesde : undefined}
        />
      ) : null}
    </li>
  );
}
