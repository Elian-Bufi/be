'use client';

/**
 * Pedido del 10/12 (crítica 1 de Elián) · «Agregar receta como opción», en un cuadro grande (unos 1280 × 820 a 1440; casi
 * toda la pantalla a 1280 y a 1024), con las maquetas de Claude como guía:
 * - arriba, la comida («Almuerzo · Día habitual · ya tiene 3 opciones»), «Receta nueva» y «Cerrar»;
 * - debajo, el buscador ancho y las dos pestañas, «Recetario de BE · N» y «Tus recetas · N» (N: cuántas cumplen lo pedido);
 * - a la izquierda, los filtros en una columna fija (los de DL-238, todos a la vista);
 * - a la derecha, una grilla de tarjetas: la foto (o «Sin foto»), el nombre, las kcal y la proteína de una porción, en
 *   cuántos planes la usó, y «Agregar», que pasa a «Agregada ✓»;
 * - se suman varias sin cerrar; abajo, «2 agregadas a Almuerzo: … · Deshacer» y «Listo, volver al plan».
 * Lee lo mismo que el cajón de antes (API-REC-02 y API-RCT-01, con los mismos filtros). Escape cierra, el foco queda adentro
 * mientras está abierto y vuelve al botón que lo abrió (el `<dialog>` modal de `CuadroEnfocado`).
 */
import { COPY_RECETARIO, COPY_RECETAS, nutrienteParaMostrar, type FiltrosDeRecetasEnLaApi, type Rango as RangoIndicado, type RecetaDeLaLista } from '@be/domain';
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { CuadroEnfocado } from '../../../../components/cuadro-enfocado';
import { Enlace } from '../../../../components/enlace';
import { Cargando } from '../../../../components/estados';
import { Aviso } from '../../../../components/formulario';
import { Icono } from '../../../../components/icono';
import { api } from '../../../../lib/api';
import { mensajeDeFallo } from '../../../../lib/intento';
import { FiltrosDeRecetas } from '../../recipes/filtros-de-recetas';
import { claveDeLaConsulta, cuantosFiltros, filtrosDeLaComida, FILTROS_VACIOS, parametrosDeLosFiltros, type FiltrosElegidos } from '../../recipes/filtros-de-recetas-reglas';
import { ImagenDeReceta, ImagenGuardada } from '../../recipes/imagen-de-receta';
import { QueEsElRecetario } from '../../recipes/recetario-de-be';
import { COPY_FRANJAS, primeroLasQueEntran, recetaFrenteAlRango } from './franjas-por-comida';
import { MarcaDeLaReceta } from './lo-que-evita';
import { useNutricion } from './nutricion';
import { COPY_PANEL_DE_RECETAS as T, dentroDelRangoEnPalabras, loPedidoEnPalabras, porQueNoSeSuma, type AgregadaEnElPanel } from './panel-de-recetas-reglas';
import { COPY_RECETA_NUEVA } from './receta-en-el-plan';
import { PAGINAS_DE_RECETAS, RECETAS_POR_PAGINA } from './recetas-para-elegir';

type Origen = 'propias' | 'recetario';
type Opciones = Parameters<typeof porQueNoSeSuma>[0];

export function PanelDeRecetas({
  abierto,
  comida,
  dia,
  opciones,
  rango,
  alAgregar,
  alDeshacer,
  alCrearNueva,
  onCerrar,
}: {
  abierto: boolean;
  comida: string;
  dia: string;
  /** Las opciones de la comida como están ahora (cambian con cada receta que se suma). */
  opciones: Opciones;
  rango: RangoIndicado | null;
  /** Suma la receta a la comida; `null` si no se pudo (la comida ya no está). */
  alAgregar: (r: RecetaDeLaLista) => AgregadaEnElPanel | null;
  alDeshacer: (a: AgregadaEnElPanel) => void;
  alCrearNueva: () => void;
  onCerrar: () => void;
}) {
  // Lo sumado en esta apertura: vive acá (el contenido del cuadro solo se dibuja abierto) y empieza vacío cada vez.
  const [agregadas, setAgregadas] = useState<readonly AgregadaEnElPanel[]>([]);
  useEffect(() => {
    if (abierto) setAgregadas([]);
  }, [abierto]);
  const buscador = useRef<HTMLInputElement>(null);
  const ultima = agregadas[agregadas.length - 1];
  const deshacer = (a: AgregadaEnElPanel) => {
    alDeshacer(a);
    setAgregadas((xs) => xs.filter((x) => x !== a));
  };
  return (
    <CuadroEnfocado
      abierto={abierto}
      forma="dialogo"
      className="panel-de-recetas"
      titulo={T.titulo}
      sobretitulo={comida ? T.sobretitulo(comida, dia, opciones.length) : null}
      focoInicial={buscador}
      accionesDeCabecera={
        <button type="button" className="boton boton--secundario" onClick={alCrearNueva} data-receta-nueva>
          <Icono nombre="mas" tamano={18} />
          {COPY_RECETA_NUEVA.recetaNueva}
        </button>
      }
      pie={
        <p className="panel-de-recetas__agregadas" role="status" data-agregadas-en-el-panel={agregadas.length}>
          {ultima ? (
            <>
              <strong>{T.agregadas(agregadas.length, comida)}</strong> <span className="nota">{enLista(agregadas.map((a) => a.nombre))}.</span>{' '}
              <button type="button" className="boton boton--discreto boton--compacto" onClick={() => deshacer(ultima)} data-deshacer-la-ultima>
                {T.deshacer}
                <span className="visualmente-oculto"> {T.deshacerLaUltima(ultima.nombre)}</span>
              </button>
            </>
          ) : (
            <span className="nota">{T.ningunaTodavia}</span>
          )}
        </p>
      }
      principal={{ texto: T.listo, alTocar: onCerrar }}
      sinCancelar
      onCerrar={onCerrar}
    >
      <ContenidoDelPanel
        comida={comida}
        opciones={opciones}
        rango={rango}
        buscador={buscador}
        agregadas={agregadas}
        alAgregar={(r) => {
          const a = alAgregar(r);
          if (a) setAgregadas((xs) => [...xs, a]);
        }}
        alQuitar={(recipeVersionId) => {
          const a = [...agregadas].reverse().find((x) => x.recipeVersionId === recipeVersionId);
          if (a) deshacer(a);
        }}
      />
    </CuadroEnfocado>
  );
}

const enLista = (ns: readonly string[]): string => (ns.length <= 1 ? (ns[0] ?? '') : `${ns.slice(0, -1).join(', ')} y ${ns[ns.length - 1]}`);

type EstadoDeLaLista = { tipo: 'cargando' } | { tipo: 'error'; texto: string } | { tipo: 'lista'; recetas: readonly RecetaDeLaLista[]; mas: string | null; total: number };

/** Los parámetros de cada pestaña: «Tus recetas» no acepta el orden por nombre (el de siempre es la más reciente). */
const parametrosDe = (origen: Origen, f: FiltrosElegidos, texto: string): FiltrosDeRecetasEnLaApi => parametrosDeLosFiltros(f, texto, origen === 'recetario' ? 'name' : 'recent');

function ContenidoDelPanel({
  comida,
  opciones,
  rango,
  buscador,
  agregadas,
  alAgregar,
  alQuitar,
}: {
  comida: string;
  opciones: Opciones;
  rango: RangoIndicado | null;
  buscador: RefObject<HTMLInputElement | null>;
  agregadas: readonly AgregadaEnElPanel[];
  alAgregar: (r: RecetaDeLaLista) => void;
  alQuitar: (recipeVersionId: string) => void;
}) {
  const { token, sesionPerdida } = useNutricion();
  const [origen, setOrigen] = useState<Origen>('propias');
  const [texto, setTexto] = useState('');
  const [textoPedido, setTextoPedido] = useState('');
  // DL-238: el tipo arranca con el de la comida, por su nombre; se quita con un toque.
  const [filtros, setFiltros] = useState<FiltrosElegidos>(() => filtrosDeLaComida(comida));
  const [primeroLasQueEntranEnElRango, setPrimeroLasQueEntran] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setTextoPedido(texto), 300);
    return () => window.clearTimeout(t);
  }, [texto]);
  const parametros = useMemo(() => parametrosDe(origen, filtros, textoPedido), [origen, filtros, textoPedido]);
  const clave = `${origen}|${claveDeLaConsulta(parametros)}`;
  const otro: Origen = origen === 'propias' ? 'recetario' : 'propias';
  const parametrosDelOtro = useMemo(() => parametrosDe(otro, filtros, textoPedido), [otro, filtros, textoPedido]);
  const claveDelOtro = `${otro}|${claveDeLaConsulta(parametrosDelOtro)}`;
  const leer = useCallback((de: Origen, p: Record<string, string>) => (de === 'propias' ? api.listarRecetas(token, p) : api.recetarioDeBe(token, p)), [token]);

  // La lista de la pestaña abierta: hasta `PAGINAS_DE_RECETAS` páginas (el orden «primero las que entran» las mira a todas);
  // lo que queda, con «Ver más». Solo cuenta la respuesta del último pedido.
  const [estado, setEstado] = useState<EstadoDeLaLista>({ tipo: 'cargando' });
  const ultimoPedido = useRef(0);
  const cargar = useCallback(
    async (cursor?: string) => {
      const este = ++ultimoPedido.current;
      if (!cursor) setEstado({ tipo: 'cargando' });
      const leidas: RecetaDeLaLista[] = [];
      let siguiente = cursor;
      let total = 0;
      for (let pagina = 0; pagina < PAGINAS_DE_RECETAS; pagina++) {
        const r = await leer(origen, { limit: String(RECETAS_POR_PAGINA), ...parametros, ...(siguiente ? { cursor: siguiente } : {}) });
        if (este !== ultimoPedido.current || sesionPerdida(r)) return;
        if (!r.ok) return setEstado({ tipo: 'error', texto: r.tipo === 'API' && r.codigo === 'ACTION_FORBIDDEN' ? COPY_RECETAS.soloNutricion : mensajeDeFallo(r) });
        leidas.push(...r.datos.data);
        total = r.datos.total;
        siguiente = r.datos.page.hasMore ? (r.datos.page.nextCursor ?? undefined) : undefined;
        if (!siguiente) break;
      }
      if (este !== ultimoPedido.current) return;
      setEstado((e) => ({ tipo: 'lista', recetas: cursor && e.tipo === 'lista' ? [...e.recetas, ...leidas] : leidas, mas: siguiente ?? null, total }));
    },
    // Se vuelve a leer cuando cambia lo que se pide (`clave`), no con cada objeto nuevo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clave, sesionPerdida, leer],
  );
  useEffect(() => {
    void cargar();
  }, [cargar]);

  // Cuántas hay en la otra pestaña, con lo mismo pedido: una lectura de una sola receta (la cuenta viene con la lista).
  const [totalDelOtro, setTotalDelOtro] = useState<{ readonly clave: string; readonly total: number } | null>(null);
  useEffect(() => {
    let vigente = true;
    void leer(otro, { limit: '1', ...parametrosDelOtro }).then((r) => {
      if (vigente && r.ok) setTotalDelOtro({ clave: claveDelOtro, total: r.datos.total });
    });
    return () => {
      vigente = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveDelOtro, leer]);
  const totalDe = (de: Origen): number | null => (de === origen ? (estado.tipo === 'lista' ? estado.total : null) : totalDelOtro?.clave === claveDelOtro ? totalDelOtro.total : null);

  /** La receta propia que cambió de foto, en su tarjeta. */
  const actualizar = (r: RecetaDeLaLista) => setEstado((e) => (e.tipo === 'lista' ? { ...e, recetas: e.recetas.map((x) => (x.recipeId === r.recipeId ? { ...r, usedInPlans: x.usedInPlans } : x)) } : e));
  const visibles = estado.tipo === 'lista' ? (primeroLasQueEntranEnElRango && rango ? primeroLasQueEntran(estado.recetas, rango) : estado.recetas) : [];
  const conFiltros = cuantosFiltros(filtros) > 0 || textoPedido.trim() !== '';
  const sumadas = new Set(agregadas.map((a) => a.recipeVersionId));
  const pedido = loPedidoEnPalabras(filtros, textoPedido);

  return (
    <div className="panel-de-recetas__contenido">
      <div className="panel-de-recetas__busqueda">
        <label className="panel-de-recetas__buscador">
          <Icono nombre="buscar" tamano={18} />
          <span className="visualmente-oculto">{T.buscar}</span>
          <input ref={buscador} type="search" autoComplete="off" placeholder={T.ejemploDeBusqueda} value={texto} onChange={(e) => setTexto(e.target.value)} data-buscar-receta />
        </label>
        {/* DL-191: el Recetario de BE o «Tus recetas»; cada una dice cuántas cumplen lo pedido. */}
        <div className="panel-de-recetas__origen" role="group" aria-label={T.deDonde}>
          <button type="button" aria-pressed={origen === 'recetario'} onClick={() => setOrigen('recetario')} data-origen-recetario>
            {T.recetario(totalDe('recetario'))}
          </button>
          <button type="button" aria-pressed={origen === 'propias'} onClick={() => setOrigen('propias')} data-origen-propias>
            {T.propias(totalDe('propias'))}
          </button>
        </div>
      </div>
      <div className="panel-de-recetas__cuerpo">
        <aside className="panel-de-recetas__filtros" aria-label="Filtros">
          <FiltrosDeRecetas
            valor={filtros}
            onCambiar={setFiltros}
            token={token}
            sesionPerdida={sesionPerdida}
            columna
            alFinal={
              rango ? (
                <label className="casilla">
                  <input type="checkbox" checked={primeroLasQueEntranEnElRango} onChange={(e) => setPrimeroLasQueEntran(e.target.checked)} data-primero-las-que-entran />
                  <span>{COPY_FRANJAS.primeroLasQueEntran(comida)}</span>
                </label>
              ) : comida ? (
                <p className="nota">{COPY_FRANJAS.sinRangoParaComparar(comida)}</p>
              ) : null
            }
          />
        </aside>
        <section className="panel-de-recetas__resultados" aria-label="Recetas" data-recetario-en-el-cajon={origen === 'recetario' ? '' : undefined}>
          <div className="panel-de-recetas__renglon">
            <p role="status" data-cuantas-recetas>
              {estado.tipo === 'lista' ? <strong>{T.cuantas(estado.total)}</strong> : null}
              {estado.tipo === 'lista' && pedido.length > 0 ? <span className="nota"> · {pedido.join(' · ')}</span> : null}
            </p>
            {origen === 'recetario' ? (
              <div className="nota encabezado-con-ayuda">
                <p className="encabezado-con-ayuda__titulo">{COPY_RECETARIO.soloLectura}</p>
                <QueEsElRecetario />
              </div>
            ) : null}
          </div>
          {estado.tipo === 'cargando' ? <Cargando /> : null}
          {estado.tipo === 'error' ? (
            <Aviso tipo="error">
              <p>{estado.texto}</p>
              <button type="button" className="boton boton--discreto" onClick={() => void cargar()}>
                Reintentar
              </button>
            </Aviso>
          ) : null}
          {estado.tipo === 'lista' && estado.recetas.length === 0 ? (
            conFiltros ? (
              <p>
                {T.ningunaConFiltros}{' '}
                <button type="button" className="boton boton--discreto" onClick={() => (setTexto(''), setFiltros({ ...FILTROS_VACIOS, porUso: filtros.porUso }))}>
                  Borrar la búsqueda y los filtros
                </button>
              </p>
            ) : origen === 'propias' ? (
              <p>
                {COPY_RECETAS.sinRecetasParaElegir} <Enlace href="/pro/recipes">{COPY_RECETAS.irAMisRecetas}</Enlace>
              </p>
            ) : (
              <p>{COPY_RECETARIO.sinRecetas}</p>
            )
          ) : null}
          {visibles.length > 0 ? (
            <ul className="panel-de-recetas__grilla">
              {visibles.map((r) => (
                <TarjetaDeReceta
                  key={r.recipeId}
                  receta={r}
                  comida={comida}
                  dentro={dentroDelRangoEnPalabras(recetaFrenteAlRango(r.calculation.perServing, rango, r.name), comida)}
                  sumada={sumadas.has(r.recipeVersionId)}
                  motivo={porQueNoSeSuma(opciones, r.recipeVersionId)}
                  alAgregar={() => alAgregar(r)}
                  alQuitar={() => alQuitar(r.recipeVersionId)}
                  alCambiarLaFoto={actualizar}
                />
              ))}
            </ul>
          ) : null}
          {estado.tipo === 'lista' && estado.mas ? (
            <p className="panel-de-recetas__mas">
              <button type="button" className="boton boton--secundario" onClick={() => void cargar(estado.mas ?? undefined)}>
                {T.verMas}
              </button>
            </p>
          ) : null}
        </section>
      </div>
    </div>
  );
}

/** Una receta en la grilla: la foto, el nombre, una porción, el uso, dónde cae frente al rango y «Agregar». */
function TarjetaDeReceta({
  receta: r,
  comida,
  dentro,
  sumada,
  motivo,
  alAgregar,
  alQuitar,
  alCambiarLaFoto,
}: {
  receta: RecetaDeLaLista;
  comida: string;
  dentro: string | null;
  sumada: boolean;
  motivo: 'YA_ESTA' | 'TOPE' | null;
  alAgregar: () => void;
  alQuitar: () => void;
  alCambiarLaFoto: (r: RecetaDeLaLista) => void;
}) {
  const { token, sesionPerdida } = useNutricion();
  const propia = r.origin === 'OWN';
  const [cargandoFoto, setCargandoFoto] = useState(false);
  const porcion = r.calculation.perServing;
  // Ya en la comida desde antes (no por este panel), o la comida llena: no se suma, y se dice por qué.
  const noSeSuma = !sumada && motivo !== null;
  const atributos = propia ? { 'data-receta-para-elegir': '' } : { 'data-receta-del-recetario': r.recipeId };
  return (
    <li className={`receta-del-panel${sumada ? ' receta-del-panel--sumada' : ''}${cargandoFoto ? ' receta-del-panel--con-la-foto-abierta' : ''}`} {...atributos}>
      {/* DL-191 (REC-04): la foto es de la receta; en una propia se carga o se cambia acá mismo. */}
      <div className="receta-del-panel__foto" data-imagen-en-el-cajon={r.recipeId}>
        {r.image ? (
          <ImagenGuardada token={token} medioId={r.image.mediaId} nombre={r.name} sesionPerdida={sesionPerdida} variante="thumbnail" rutas={r.image.paths ?? null} />
        ) : (
          <span className="receta-del-panel__sin-foto">
            <Icono nombre="comida" tamano={24} />
            {T.sinFoto}
          </span>
        )}
        {propia ? (
          <button type="button" className="boton boton--discreto boton--compacto receta-del-panel__cambiar-foto" aria-expanded={cargandoFoto} onClick={() => setCargandoFoto((x) => !x)} data-cargar-imagen-en-el-cajon>
            <Icono nombre="imagen" tamano={15} />
            {r.image ? COPY_RECETARIO.cambiarImagenDeLaReceta : COPY_RECETARIO.cargarImagenDeLaReceta}
            <span className="visualmente-oculto"> de {r.name}</span>
          </button>
        ) : null}
        {propia && cargandoFoto ? (
          <div className="receta-del-panel__carga">
            <p className="nota">{COPY_RECETARIO.laImagenEsDeLaReceta}</p>
            <ImagenDeReceta token={token} receta={r} sesionPerdida={sesionPerdida} onCambio={(x) => alCambiarLaFoto({ ...x, usedInPlans: r.usedInPlans })} />
          </div>
        ) : null}
      </div>
      <div className="receta-del-panel__cuerpo">
        <p className="receta-del-panel__nombre lista__titulo">
          {r.name}
          {propia ? null : <span className="visualmente-oculto"> · {COPY_RECETARIO.deBe}</span>}
        </p>
        <p className="receta-del-panel__porcion">
          <strong>{nutrienteParaMostrar(porcion.energyKcal, 'energyKcal') ?? T.sinDato}</strong> kcal · <strong>{nutrienteParaMostrar(porcion.proteinG, 'proteinG') ?? T.sinDato}</strong> g P{' '}
          <span className="nota">· {T.porPorcion}</span>
        </p>
        <MarcaDeLaReceta ingredientes={r.ingredients.map((x) => x.name)} />
        <p className="nota" data-uso-de-la-receta={r.usedInPlans}>
          {T.uso(r.usedInPlans)}
        </p>
        {dentro ? (
          <p className="nota" data-receta-frente-al-rango>
            {dentro}
          </p>
        ) : null}
        {noSeSuma ? (
          <p className="nota receta-del-panel__motivo" data-no-se-suma={motivo}>
            {motivo === 'YA_ESTA' ? T.yaEsta : T.tope}
          </p>
        ) : null}
        <button
          type="button"
          className={`boton ${sumada ? 'boton--secundario receta-del-panel__sumada' : 'boton--secundario'} receta-del-panel__agregar`}
          aria-pressed={sumada}
          disabled={noSeSuma}
          onClick={sumada ? alQuitar : alAgregar}
          data-agregar-receta={r.recipeId}
          data-agregar-del-recetario={propia ? undefined : ''}
        >
          {sumada ? T.agregada : T.agregar}
          <span className="visualmente-oculto">
            {' '}
            {r.name} {sumada ? `(tocá para sacarla de ${comida})` : `a ${comida}`}
          </span>
        </button>
      </div>
    </li>
  );
}
