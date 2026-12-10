'use client';

/**
 * Crear o editar una receta propia (DL-119; REG-06-135, inciso 2): nombre, porciones, ingredientes del catálogo por
 * identidad y versión, preparación e imagen de referencia.
 * - Cada ingrediente lleva gramos o mililitros **del estado elegido** (crudo, cocido, tal como se adquiere). BE no
 *   convierte entre estados ni entre mililitros y gramos: si la unidad no tiene equivalencia, el cálculo lo dice.
 * - El cálculo lo hace la API (API-REC-07) mientras se edita, y otra vez al guardar: la pantalla no suma nada.
 * - Guardar una receta existente emite una versión nueva (API-REC-04). Los planes ya activados conservan la suya.
 * - **NUA-06 (WP-NUTRICION-ALIMENTOS):** la imagen de referencia se elige desde el principio, en el formulario de la
 *   receta nueva, y se carga sola al guardarla: se crea la receta (API-REC-01) y, con la versión que devuelve, se sube el
 *   medio y se asocia (API-REC-05). Si la receta quedó guardada y la imagen no, `onGuardada` lo avisa con lo elegido
 *   (`pendiente`): la receta guardada lo muestra con su falla y «Reintentar la imagen», que no vuelve a crear la receta.
 * - **ABM del Recetario (pedido de Dirección del 2026-12-01):** el mismo editor sirve a Administración para las recetas del
 *   Recetario de BE, con otra fuente (`fuente-del-editor.ts`): sus operaciones (API-RCT-07 a 12) y los alimentos
 *   verificados. Ahí no se propone ni se retira la imagen; se cambia.
 */
import {
  COPY_RECETARIO,
  COPY_RECETARIO_ADMINISTRADO,
  COPY_RECETAS,
  ETIQUETA_DE_PREPARACION,
  leerNumero,
  motivoDeNumeroIlegible,
  nombreAlternativoComoAclaracion,
  nutrienteParaMostrar,
  type CalcularRecetaRequest,
  type CalculoDeReceta,
  type DetalleDeRecetaResponse,
  type EstadoDePreparacion,
  type Receta, NOMBRE_DE_SIN_TIPO, NOMBRE_DEL_TIPO_DE_COMIDA, TIPOS_DE_COMIDA_DE_RECETA, type TipoDeComidaDeReceta } from '@be/domain';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Ayuda } from '../../../components/ayuda';
import { Cargando, ErrorConReintento } from '../../../components/estados';
import { AnuncioDeLosAvisos, Aviso, Campo, ResumenDeErrores, erroresPorCampo, useAvisosVivos } from '../../../components/formulario';
import { COPY_AVISOS_VIVOS } from '../../../components/validacion-viva';
import { OrigenEnElCatalogo } from '../../../components/origen-en-el-catalogo';
import { useAntesDeSalir, useCambiosParaSalir } from '../../../components/salida-segura';
import { type Resultado } from '../../../lib/api';
import { fecha } from '../../../lib/formato';
import { mensajeDeFallo, useClaveDeIntento } from '../../../lib/intento';
import { TablaDeCalculo } from './calculo-de-receta';
import { anotarLaImagenSinCargar, SIN_IMAGEN, type ImagenAlCrear, type ImagenPendiente } from './cargar-la-imagen';
import { autorDeLaVersion, fuenteDelProfesional, type AlimentoParaElegir, type FuenteDelEditor } from './fuente-del-editor';
import { ImagenDeLaRecetaNueva, ImagenDeReceta, useImagenParaCargar } from './imagen-de-receta';
import { ProponerAlRecetario } from './proponer-al-recetario';

type Detalle = DetalleDeRecetaResponse['data'];
type Unidad = 'g' | 'ml';

interface IngredienteEnEdicion {
  /** Estable mientras se edita, para que React no mezcle los campos al quitar uno. */
  readonly clave: string;
  readonly catalogItemId: string;
  readonly catalogItemVersionId: string;
  readonly nombre: string;
  /** La fuente del alimento, cuando se eligió en esta edición (USDA, importado o manual). */
  readonly fuente: string | null;
  readonly cantidad: string;
  readonly unidad: Unidad;
  readonly estado: EstadoDePreparacion | '';
}

type EstadoDelCalculo =
  | { readonly tipo: 'incompleto' }
  | { readonly tipo: 'calculando' }
  | { readonly tipo: 'listo'; readonly calculo: CalculoDeReceta; readonly actualizando: boolean }
  | { readonly tipo: 'fallo'; readonly texto: string };

let siguienteClave = 0;
const nuevaClave = () => `ing-${++siguienteClave}`;

/** La cantidad escrita, si es un número mayor que cero; si no, `null`. */
function cantidadValida(texto: string): number | null {
  const n = leerNumero(texto);
  return n !== null && n > 0 && n <= 5000 ? n : null;
}

/** Las porciones escritas, si son un entero de 1 a 50. */
function porcionesValidas(texto: string): number | null {
  const n = leerNumero(texto);
  return n !== null && Number.isInteger(n) && n >= 1 && n <= 50 ? n : null;
}

/** El pedido de cálculo, solo si todo lo necesario está completo y es válido. */
function pedidoDeCalculo(porciones: string, ingredientes: readonly IngredienteEnEdicion[]): CalcularRecetaRequest | null {
  const servings = porcionesValidas(porciones);
  if (servings === null || ingredientes.length === 0) return null;
  const lista: CalcularRecetaRequest['ingredients'][number][] = [];
  for (const i of ingredientes) {
    const valor = cantidadValida(i.cantidad);
    if (valor === null || i.estado === '') return null;
    lista.push({ catalogItemId: i.catalogItemId, catalogItemVersionId: i.catalogItemVersionId, quantity: { value: valor, unit: i.unidad }, preparationState: i.estado });
  }
  return { servings, ingredients: lista };
}

const comoTexto = (n: number) => String(n).replace('.', ',');

/** NUA-06: la base de los `id` de la imagen de la receta nueva; el formulario marca su procedencia si falta. */
const ID_DE_LA_IMAGEN = 'receta-imagen';

/** ED-32: los textos de las dos salidas, cuando la receta nueva se crea desde una comida del plan. */
export const COPY_RECETA_EN_EL_PLAN = {
  guardarYAgregar: (comida: string) => `Guardar la receta y agregarla a ${comida}`,
  guardarSolo: 'Guardar solo en Mis recetas',
  queHace: (comida: string) => `Las dos guardan la versión 1 en Mis recetas. La primera, además, la suma como opción de ${comida}, sin salir del plan.`,
} as const;

export function EditorDeReceta({
  token,
  sesionPerdida,
  recetaId,
  onGuardada,
  onVolver,
  enElPlan = null,
  alCambiarLoEscrito,
  imagenPendiente = null,
  fuente = null,
  alCambiarLaReceta,
}: {
  token: string;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
  recetaId: string | null;
  /**
   * `agregar` (ED-32): se eligió «Guardar la receta y agregarla a …». Fuera del plan, siempre `false`. `imagen` (NUA-06):
   * lo que pasó con la imagen elegida al crear la receta; al guardar una versión nueva, siempre `sin-imagen`.
   */
  onGuardada: (r: Receta, aviso: string, agregar: boolean, imagen: ImagenAlCrear) => void;
  onVolver: () => void;
  /**
   * ED-32: la receta nueva se crea en un cuadro, desde una comida del plan (`destino`: «Merienda»). Sin «Volver a la
   * lista» ni título propio (los pone el cuadro), y con dos salidas: guardarla y agregarla a la comida, o solo guardarla.
   */
  enElPlan?: { readonly destino: string } | null;
  /** ED-32: si hay algo escrito sin guardar, para que el cuadro pregunte al cerrarse. */
  alCambiarLoEscrito?: (hay: boolean) => void;
  /** NUA-06: la imagen que se eligió al crear esta receta y no se pudo cargar; la sección de la imagen la retoma. */
  imagenPendiente?: ImagenPendiente | null;
  /**
   * ABM del Recetario (2026-12-01): de dónde lee y dónde escribe (`fuente-del-editor.ts`). Sin ella, «Mis recetas» del
   * profesional; con la de Administración, una receta del Recetario de BE (sin proponer, y sin retirar la imagen).
   */
  fuente?: FuenteDelEditor | null;
  /** ABM del Recetario: la receta cambió sin guardar una versión (su imagen), para que quien la contiene tenga su versión. */
  alCambiarLaReceta?: (r: Receta) => void;
}) {
  const f = useMemo(() => fuente ?? fuenteDelProfesional(token), [fuente, token]);
  const deAdministracion = f.quien === 'ADMINISTRACION';
  const [cargada, setCargada] = useState<Detalle | null>(null);
  // DL-191: una receta del Recetario de BE no se edita acá (`del-recetario`): se copia a Mis recetas. Administración sí.
  const [lectura, setLectura] = useState<'cargando' | 'lista' | 'no-disponible' | 'sin-area' | 'error' | 'del-recetario'>(recetaId ? 'cargando' : 'lista');
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  // DL-238: para qué comidas sirve (ninguna: «Sin indicar»).
  const [tipos, setTipos] = useState<readonly TipoDeComidaDeReceta[]>([]);
  const [porciones, setPorciones] = useState('1');
  const [ingredientes, setIngredientes] = useState<IngredienteEnEdicion[]>([]);
  const [pasos, setPasos] = useState<string[]>([]);
  const [sucio, setSucio] = useState(false);
  // ED-65: con cambios, un enlace interno, recargar o volver a la lista preguntan. La receta nunca se guarda sola: guardarla
  // crea una versión (DL-119).
  useCambiosParaSalir(sucio, 'la receta');
  const antesDeSalir = useAntesDeSalir();
  const [calculo, setCalculo] = useState<EstadoDelCalculo>({ tipo: 'incompleto' });
  const [enviando, setEnviando] = useState(false);
  // ED-04: los avisos se muestran al guardar y se actualizan al salir de cada campo.
  const avisos = useAvisosVivos(validar);
  const errores = avisos.errores;
  const [fallo, setFallo] = useState<string | null>(null);
  const [avisoDeImagen, setAvisoDeImagen] = useState<string | null>(null);
  // NUA-06: la imagen elegida, desde la receta nueva hasta la guardada (la de antes de guardar, o la pendiente).
  const imagen = useImagenParaCargar(token, sesionPerdida, imagenPendiente, f);
  const intento = useClaveDeIntento();
  const generacion = useRef(0);

  async function cargar() {
    if (!recetaId) return;
    setLectura('cargando');
    const r = await f.consultar(recetaId);
    if (sesionPerdida(r)) return;
    if (!r.ok) return setLectura(r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND' ? 'no-disponible' : r.tipo === 'API' && r.codigo === 'ACTION_FORBIDDEN' ? 'sin-area' : 'error');
    const d = r.datos.data;
    if (d.origin === 'BE_RECIPE_BOOK' && !deAdministracion) return setLectura('del-recetario');
    setCargada(d);
    setNombre(d.name);
    setDescripcion(d.description ?? '');
    setTipos(d.mealTypes);
    setPorciones(String(d.servings));
    setIngredientes(
      d.ingredients.map((i) => ({
        clave: nuevaClave(),
        catalogItemId: i.catalogItemId,
        catalogItemVersionId: i.catalogItemVersionId,
        nombre: i.name,
        fuente: null,
        cantidad: comoTexto(i.quantity.value),
        unidad: i.quantity.unit,
        estado: i.preparationState,
      })),
    );
    setPasos([...d.steps]);
    setCalculo({ tipo: 'listo', calculo: d.calculation, actualizando: false });
    setSucio(false);
    setLectura('lista');
  }

  useEffect(() => {
    void cargar();
    // Se carga al montar: la página vuelve a montar el editor al cambiar de receta.
  }, []);

  useEffect(() => {
    alCambiarLoEscrito?.(sucio);
  }, [sucio, alCambiarLoEscrito]);

  // El cálculo de la API mientras se edita, con una espera corta para no pedirlo en cada tecla.
  const pedido = useMemo(() => pedidoDeCalculo(porciones, ingredientes), [porciones, ingredientes]);
  const clavePedido = pedido ? JSON.stringify(pedido) : null;
  useEffect(() => {
    if (!sucio) return;
    const esta = ++generacion.current;
    if (!pedido) return setCalculo({ tipo: 'incompleto' });
    setCalculo((c) => (c.tipo === 'listo' ? { ...c, actualizando: true } : { tipo: 'calculando' }));
    const espera = setTimeout(async () => {
      const r = await f.calcular(pedido);
      if (esta !== generacion.current || sesionPerdida(r)) return;
      if (r.ok) return setCalculo({ tipo: 'listo', calculo: r.datos.data, actualizando: false });
      setCalculo({ tipo: 'fallo', texto: r.tipo === 'API' && r.codigo === 'CATALOG_REFERENCE_INVALID' ? COPY_RECETAS.ingredienteNoDisponible : COPY_RECETAS.noSePudoCalcular });
    }, 350);
    return () => clearTimeout(espera);
    // `clavePedido` resume el pedido: el efecto corre cuando cambia lo que se calcula, no en cada render.
  }, [clavePedido, sucio, f, sesionPerdida]);

  const cambiar = () => {
    setSucio(true);
    setFallo(null);
  };
  const cambiarIngrediente = (clave: string, cambio: Partial<IngredienteEnEdicion>) => {
    setIngredientes((lista) => lista.map((i) => (i.clave === clave ? { ...i, ...cambio } : i)));
    cambiar();
  };

  function validar(): readonly { id: string; texto: string }[] {
    const problemas: { id: string; texto: string }[] = [];
    if (!nombre.trim()) problemas.push({ id: 'receta-nombre', texto: COPY_RECETAS.faltaElNombre });
    if (porcionesValidas(porciones) === null) problemas.push({ id: 'receta-porciones', texto: COPY_RECETAS.porcionesInvalidas });
    if (ingredientes.length === 0) problemas.push({ id: 'receta-buscar-texto', texto: COPY_RECETAS.sinIngredientes });
    for (const i of ingredientes) {
      if (cantidadValida(i.cantidad) === null) {
        const ilegible = i.cantidad.trim() !== '' && leerNumero(i.cantidad) === null;
        problemas.push({ id: `${i.clave}-cantidad`, texto: `${i.nombre}: ${ilegible ? motivoDeNumeroIlegible(i.cantidad) : COPY_RECETAS.cantidadInvalida}` });
      }
      if (i.estado === '') problemas.push({ id: `${i.clave}-estado`, texto: `${i.nombre}: ${COPY_RECETAS.faltaElEstado}` });
    }
    // NUA-06: con una imagen elegida en la receta nueva, su procedencia es parte de lo que se guarda.
    if (!cargada && imagen.elegida && !imagen.procedencia) problemas.push({ id: `${ID_DE_LA_IMAGEN}-procedencia`, texto: COPY_RECETAS.faltaLaProcedencia });
    return problemas;
  }

  async function guardar(e: FormEvent | null, agregar = enElPlan !== null) {
    e?.preventDefault();
    if (enviando) return;
    const problemas = avisos.alEnviar();
    const calculable = pedidoDeCalculo(porciones, ingredientes);
    if (problemas.length > 0 || !calculable) return;
    setEnviando(true);
    setFallo(null);
    const cuerpo = { ...calculable, name: nombre.trim(), description: descripcion.trim() || null, steps: pasos.map((p) => p.trim()).filter(Boolean), mealTypes: [...tipos] };
    const r = cargada ? await f.editar(cargada.recipeId, { ...cuerpo, expectedVersion: cargada.version }, intento.actual()) : await f.crear(cuerpo, intento.actual());
    intento.registrar(r);
    if (sesionPerdida(r)) return setEnviando(false);
    if (!r.ok) {
      setEnviando(false);
      if (r.tipo === 'API' && r.codigo === 'CATALOG_REFERENCE_INVALID') return setFallo(COPY_RECETAS.ingredienteNoDisponible);
      // ABM del Recetario: lo cargado a mano por un profesional no entra al Recetario de BE.
      if (r.tipo === 'API' && r.codigo === 'VALIDATION_FAILED' && r.issues.some((i) => i.code === 'OWN_FOOD_NOT_PROPOSABLE')) return setFallo(COPY_RECETARIO.conAlimentoAMano);
      // DL-212: en el Recetario de BE, el nombre no se repite entre las disponibles.
      if (r.tipo === 'API' && r.codigo === 'VALIDATION_FAILED' && r.issues.some((i) => i.code === 'NAME_ALREADY_IN_RECIPE_BOOK')) return setFallo(COPY_RECETARIO_ADMINISTRADO.nombreRepetido);
      if (r.tipo === 'API' && r.codigo === 'ACTION_FORBIDDEN') return setFallo(COPY_RECETAS.soloNutricion);
      return setFallo(mensajeDeFallo(r));
    }
    const enLaComida = enElPlan !== null && agregar;
    if (cargada) {
      setEnviando(false);
      setSucio(false);
      return onGuardada(r.datos.data, COPY_RECETAS.versionNueva(r.datos.data.versionNumber), enLaComida, SIN_IMAGEN);
    }
    // NUA-06: la receta nueva ya está guardada. Si se eligió una imagen, se carga ahora, con la versión que devolvió la
    // creación. Si no se puede, la receta no se vuelve a crear: lo elegido pasa a la receta guardada, con su reintento.
    const creada = r.datos.data;
    const conImagen = imagen.elegida ? await imagen.cargar(creada, true) : null;
    setEnviando(false);
    // DL-180, segundo tramo: la sesión venció en medio de la carga. La receta ya está guardada; lo elegido queda anotado y,
    // al volver de la entrada, la pantalla lo dice y ofrece reintentar.
    if (conImagen?.tipo === 'sesion-perdida') return anotarLaImagenSinCargar(creada.name, conImagen.pendiente);
    setSucio(false);
    if (conImagen?.tipo === 'asociada') return onGuardada(conImagen.receta, `${COPY_RECETAS.guardada} ${COPY_RECETAS.imagenCargada}`, enLaComida, { tipo: 'cargada' });
    if (conImagen?.tipo === 'fallo') return onGuardada(creada, COPY_RECETAS.guardada, enLaComida, { tipo: 'pendiente', pendiente: conImagen.pendiente });
    onGuardada(creada, COPY_RECETAS.guardada, enLaComida, SIN_IMAGEN);
  }

  if (lectura === 'cargando') return <Cargando />;
  if (lectura === 'error') return <ErrorConReintento onReintentar={() => void cargar()} />;
  if (lectura === 'no-disponible' || lectura === 'sin-area' || lectura === 'del-recetario') {
    return (
      <Aviso tipo="info">
        <p>{lectura === 'sin-area' ? COPY_RECETAS.soloNutricion : lectura === 'del-recetario' ? COPY_RECETARIO.soloLectura : 'No pudimos abrir esta receta.'}</p>
        <p>
          <button type="button" className="boton boton--discreto" onClick={onVolver}>
            {COPY_RECETAS.volverALaLista}
          </button>
        </p>
      </Aviso>
    );
  }

  const porCampo = erroresPorCampo(errores);
  const nombres = Object.fromEntries(ingredientes.map((i, n) => [String(n + 1), i.nombre]));
  return (
    <div className="secciones">
      {enElPlan ? null : (
        <>
          <p>
            <button type="button" className="boton boton--discreto" onClick={() => antesDeSalir(onVolver)}>
              ← {COPY_RECETAS.volverALaLista}
            </button>
          </p>
          <h2>{cargada ? `${COPY_RECETAS.editarReceta} · ${COPY_RECETAS.version(cargada.versionNumber)}` : COPY_RECETAS.nuevaReceta}</h2>
        </>
      )}
      <form onSubmit={(e) => void guardar(e)} onBlur={avisos.alSalir} onKeyDown={avisos.alEnter} noValidate className="secciones">
        <ResumenDeErrores titulo="Revisá estos datos antes de guardar" errores={errores} intento={avisos.envios} />
        <AnuncioDeLosAvisos texto={avisos.anuncio(COPY_AVISOS_VIVOS.listoParaGuardar)} />
        <section className="seccion" aria-labelledby="receta-datos">
          <h3 id="receta-datos">Datos</h3>
          <Campo id="receta-nombre" etiqueta={COPY_RECETAS.nombre} value={nombre} maxLength={120} error={porCampo['receta-nombre'] ?? null} onChange={(e) => (setNombre(e.target.value), cambiar())} />
          <div className="campo">
            <label htmlFor="receta-descripcion">{COPY_RECETAS.descripcion}</label>
            <textarea id="receta-descripcion" value={descripcion} maxLength={500} rows={2} onChange={(e) => (setDescripcion(e.target.value), cambiar())} />
          </div>
          <fieldset className="campo tipos-de-comida" data-tipos-de-comida>
            <legend>Tipo de comida</legend>
            <div className="selector-de-series">
              {TIPOS_DE_COMIDA_DE_RECETA.map((t) => (
                <button key={t} type="button" className="chip" aria-pressed={tipos.includes(t)} onClick={() => (setTipos((x) => (x.includes(t) ? x.filter((y) => y !== t) : TIPOS_DE_COMIDA_DE_RECETA.filter((y) => y === t || x.includes(y)))), cambiar())} data-tipo-de-comida={t}>
                  {NOMBRE_DEL_TIPO_DE_COMIDA[t]}
                </button>
              ))}
            </div>
            <p className="nota">{tipos.length === 0 ? `Sin marcar queda «${NOMBRE_DE_SIN_TIPO}»: no aparece al filtrar por tipo.` : 'Puede ser más de uno. Sirve para encontrarla al armar un plan.'}</p>
          </fieldset>
          <Campo
            id="receta-porciones"
            etiqueta={COPY_RECETAS.porciones}
            inputMode="numeric"
            value={porciones}
            error={porCampo['receta-porciones'] ?? null}
            onChange={(e) => (setPorciones(e.target.value), cambiar())}
          />
        </section>

        <section className="seccion" aria-labelledby="receta-ingredientes">
          <h3 id="receta-ingredientes">{COPY_RECETAS.ingredientes}</h3>
          <p className="nota">{COPY_RECETAS.avisoDeCantidades}</p>
          {ingredientes.length > 0 ? (
            <ol className="ingredientes-de-receta">
              {ingredientes.map((i, n) => (
                <li key={i.clave}>
                  {/* Un grupo por ingrediente: el lector de pantalla anuncia su nombre con cada campo, y las etiquetas quedan cortas. */}
                  <fieldset className="ingrediente-de-receta">
                  <legend>
                    {n + 1}. {i.nombre}
                  </legend>
                  {i.fuente ? <p className="nota">{i.fuente}</p> : null}
                  <div className="campos-del-ingrediente">
                    <Campo
                      id={`${i.clave}-cantidad`}
                      etiqueta={COPY_RECETAS.cantidad}
                      inputMode="decimal"
                      value={i.cantidad}
                      error={porCampo[`${i.clave}-cantidad`] ?? null}
                      onChange={(e) => cambiarIngrediente(i.clave, { cantidad: e.target.value })}
                    />
                    <div className="campo">
                      <label htmlFor={`${i.clave}-unidad`}>Unidad</label>
                      <select id={`${i.clave}-unidad`} value={i.unidad} onChange={(e) => cambiarIngrediente(i.clave, { unidad: e.target.value === 'ml' ? 'ml' : 'g' })}>
                        <option value="g">g</option>
                        <option value="ml">ml</option>
                      </select>
                    </div>
                    <div className={`campo${porCampo[`${i.clave}-estado`] ? ' campo--error' : ''}`}>
                      <label htmlFor={`${i.clave}-estado`}>{COPY_RECETAS.estadoDePreparacion}</label>
                      <select
                        id={`${i.clave}-estado`}
                        value={i.estado}
                        aria-invalid={porCampo[`${i.clave}-estado`] ? true : undefined}
                        aria-describedby={porCampo[`${i.clave}-estado`] ? `${i.clave}-estado-error` : undefined}
                        onChange={(e) => cambiarIngrediente(i.clave, { estado: (e.target.value || '') as EstadoDePreparacion | '' })}
                      >
                        <option value="">Elegí el estado</option>
                        {(Object.keys(ETIQUETA_DE_PREPARACION) as EstadoDePreparacion[]).map((p) => (
                          <option key={p} value={p}>
                            {ETIQUETA_DE_PREPARACION[p]}
                          </option>
                        ))}
                      </select>
                      {porCampo[`${i.clave}-estado`] ? (
                        <p id={`${i.clave}-estado-error`} className="campo__error">
                          <span aria-hidden="true">⚠ </span>
                          {porCampo[`${i.clave}-estado`]}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="boton boton--discreto"
                    onClick={() => {
                      setIngredientes((lista) => lista.filter((x) => x.clave !== i.clave));
                      cambiar();
                    }}
                  >
                    {COPY_RECETAS.quitarIngrediente} {i.nombre}
                  </button>
                  </fieldset>
                </li>
              ))}
            </ol>
          ) : null}
          <BuscadorDeAlimentos
            fuente={f}
            sesionPerdida={sesionPerdida}
            error={porCampo['receta-buscar-texto'] ?? null}
            onElegir={(e) => {
              setIngredientes((lista) => [
                ...lista,
                {
                  clave: nuevaClave(),
                  catalogItemId: e.catalogItemId,
                  catalogItemVersionId: e.versionId,
                  nombre: e.name,
                  fuente: e.fuente,
                  cantidad: '',
                  unidad: e.composition.referenceAmount === '100ml' ? 'ml' : 'g',
                  estado: '',
                },
              ]);
              cambiar();
            }}
          />
        </section>

        <section className="seccion" aria-labelledby="receta-calculo" aria-busy={calculo.tipo === 'calculando' || (calculo.tipo === 'listo' && calculo.actualizando)}>
          <h3 id="receta-calculo">{COPY_RECETAS.calculo}</h3>
          <Ayuda titulo="Cómo se calcula">
            <p>{COPY_RECETAS.metodo}</p>
            <p>{COPY_RECETAS.fuenteUsda}</p>
          </Ayuda>
          <div aria-live="polite">
            {calculo.tipo === 'incompleto' ? <p className="nota">{COPY_RECETAS.completaParaCalcular}</p> : null}
            {calculo.tipo === 'calculando' ? <p className="nota">{COPY_RECETAS.calculando}</p> : null}
            {calculo.tipo === 'fallo' ? (
              <Aviso tipo="error">
                <p>{calculo.texto}</p>
              </Aviso>
            ) : null}
            {calculo.tipo === 'listo' && calculo.actualizando ? <p className="nota">{COPY_RECETAS.calculando}</p> : null}
          </div>
          {calculo.tipo === 'listo' ? <TablaDeCalculo calculo={calculo.calculo} nombres={nombres} /> : null}
        </section>

        <section className="seccion" aria-labelledby="receta-pasos">
          <h3 id="receta-pasos">{COPY_RECETAS.pasos}</h3>
          {pasos.length > 0 ? (
            <ol className="pasos-de-receta">
              {pasos.map((p, n) => (
                <li key={n}>
                  <div className="campo">
                    <label htmlFor={`receta-paso-${n}`}>Paso {n + 1}</label>
                    <textarea id={`receta-paso-${n}`} value={p} maxLength={500} rows={2} onChange={(e) => (setPasos((l) => l.map((x, k) => (k === n ? e.target.value : x))), cambiar())} />
                  </div>
                  <button type="button" className="boton boton--discreto" onClick={() => (setPasos((l) => l.filter((_, k) => k !== n)), cambiar())}>
                    {COPY_RECETAS.quitarPaso} {n + 1}
                  </button>
                </li>
              ))}
            </ol>
          ) : null}
          <button type="button" className="boton boton--secundario" disabled={pasos.length >= 20} onClick={() => (setPasos((l) => [...l, '']), cambiar())}>
            {COPY_RECETAS.agregarPaso}
          </button>
        </section>

        {/* NUA-06: en la receta nueva, la imagen va en el formulario, antes de guardar: se carga con la receta. */}
        {cargada ? null : (
          <section className="seccion" aria-label={COPY_RECETAS.imagenDeReferencia}>
            <ImagenDeLaRecetaNueva id={ID_DE_LA_IMAGEN} imagen={imagen} apagado={enviando} errorDeProcedencia={porCampo[`${ID_DE_LA_IMAGEN}-procedencia`] ?? null} alCambiar={cambiar} />
          </section>
        )}

        {fallo ? (
          <Aviso tipo="error" enfocar>
            <p>{fallo}</p>
          </Aviso>
        ) : null}
        {enElPlan && !cargada ? (
          // ED-32: dos salidas; un solo principal, que guarda y agrega a la comida (Enter en el formulario hace lo mismo).
          <div className="acciones" data-dos-salidas>
            <button type="submit" className="boton boton--primario" disabled={enviando} data-guardar-y-agregar>
              {enviando ? (imagen.cargando ? COPY_RECETAS.cargandoImagen : COPY_RECETAS.guardando) : COPY_RECETA_EN_EL_PLAN.guardarYAgregar(enElPlan.destino)}
            </button>
            <button type="button" className="boton boton--secundario" disabled={enviando} onClick={() => void guardar(null, false)} data-guardar-solo>
              {COPY_RECETA_EN_EL_PLAN.guardarSolo}
            </button>
            <p className="nota">{COPY_RECETA_EN_EL_PLAN.queHace(enElPlan.destino)}</p>
          </div>
        ) : (
          <div className="acciones">
            <button type="submit" className="boton boton--primario" disabled={enviando || (cargada !== null && !sucio)}>
              {enviando ? (imagen.cargando ? COPY_RECETAS.cargandoImagen : COPY_RECETAS.guardando) : COPY_RECETAS.guardar}
            </button>
          </div>
        )}
        {cargada && sucio ? <p className="nota">Al guardar se crea la versión {cargada.versionNumber + 1}. Los planes ya activados conservan la que tenían.</p> : null}
      </form>

      {cargada ? (
        <section className="seccion" aria-label={COPY_RECETAS.imagenDeReferencia}>
          {avisoDeImagen ? (
            <Aviso tipo="exito">
              <p>{avisoDeImagen}</p>
            </Aviso>
          ) : null}
          <ImagenDeReceta
            token={token}
            receta={cargada}
            sesionPerdida={sesionPerdida}
            imagen={imagen}
            fuente={f}
            onCambio={(r, aviso) => {
              setCargada((d) => (d ? { ...d, ...r } : d));
              setAvisoDeImagen(aviso);
              alCambiarLaReceta?.(r);
            }}
          />
        </section>
      ) : null}

      {/* DL-191: proponer la receta propia al Recetario de BE (fuera del cuadro de la receta nueva del plan). */}
      {cargada && !enElPlan && !deAdministracion ? (
        <ProponerAlRecetario
          token={token}
          receta={cargada}
          sesionPerdida={sesionPerdida}
          onPropuesta={(propuesta) => setCargada((d) => (d ? { ...d, proposal: propuesta } : d))}
        />
      ) : null}

      {cargada ? (
        <section className="seccion" aria-labelledby="receta-versiones">
          <h3 id="receta-versiones">{COPY_RECETAS.historial}</h3>
          <ol className="lista-compacta" reversed>
            {[...cargada.versions].reverse().map((v) => (
              <li key={v.recipeVersionId}>
                {COPY_RECETAS.version(v.versionNumber)} · {v.name} · {fecha(v.recordedAt)}
                {/* DL-212: en el Recetario de BE, quién la escribió (la versión del profesional no lo trae). */}
                {autorDeLaVersion(v) ? ` · ${autorDeLaVersion(v)}` : ''}
                {v.recipeVersionId === cargada.recipeVersionId ? <span className="insignia">vigente</span> : null}
              </li>
            ))}
          </ol>
          <p className="nota">
            {COPY_RECETAS.porcionesYEnergia(cargada.servings, nutrienteParaMostrar(cargada.calculation.perServing.energyKcal, 'energyKcal'))}
          </p>
        </section>
      ) : null}
    </div>
  );
}

function BuscadorDeAlimentos({
  fuente,
  sesionPerdida,
  error,
  onElegir,
}: {
  fuente: FuenteDelEditor;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
  error: string | null;
  onElegir: (e: AlimentoParaElegir) => void;
}) {
  const [texto, setTexto] = useState('');
  // Lo que trajo la última búsqueda, con el texto con que se buscó: sin resultados, el mensaje lo dice.
  const [resultados, setResultados] = useState<{ readonly texto: string; readonly alimentos: readonly AlimentoParaElegir[] } | null>(null);
  const [buscando, setBuscando] = useState(false);
  // Una búsqueda que falló, con su texto (para reintentarla tal cual) y su motivo.
  const [fallo, setFallo] = useState<{ readonly texto: string; readonly motivo: string } | null>(null);
  const campo = useRef<HTMLInputElement>(null);
  // Una respuesta que llega después de otra búsqueda (o de limpiar) no pisa a la más nueva.
  const pedido = useRef(0);

  async function buscar(que = texto.trim()) {
    if (!que) return;
    const esta = ++pedido.current;
    setBuscando(true);
    setFallo(null);
    const r = await fuente.buscarAlimentos(que);
    if (esta !== pedido.current) return;
    setBuscando(false);
    if (sesionPerdida(r)) return;
    // Los resultados de la búsqueda anterior no quedan a la vista debajo de una falla: no son de este texto.
    if (!r.ok) {
      setResultados(null);
      return setFallo({ texto: que, motivo: mensajeDeFallo(r) });
    }
    setResultados({ texto: que, alimentos: r.datos.data });
  }
  /** «Limpiar búsqueda»: el campo vacío, el foco en él y el buscador como al empezar. */
  const limpiar = () => {
    pedido.current += 1;
    setBuscando(false);
    setTexto('');
    setResultados(null);
    setFallo(null);
    campo.current?.focus();
  };

  return (
    <div className="buscador">
      <div className="fila-de-dato">
        <Campo
          ref={campo}
          id="receta-buscar-texto"
          etiqueta={COPY_RECETAS.buscarIngrediente}
          value={texto}
          error={error}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            // Enter busca, sin enviar el formulario de la receta.
            if (e.key === 'Enter') {
              e.preventDefault();
              void buscar();
            }
          }}
        />
        <button type="button" className="boton boton--secundario" onClick={() => void buscar()} disabled={buscando}>
          {buscando ? 'Buscando…' : 'Buscar'}
        </button>
      </div>
      {fallo ? (
        <Aviso tipo="error">
          <p>
            No pudimos buscar «{fallo.texto}» en el catálogo. {fallo.motivo}
          </p>
          <button type="button" className="boton boton--secundario" onClick={() => void buscar(fallo.texto)} disabled={buscando}>
            Reintentar
          </button>
        </Aviso>
      ) : null}
      {resultados ? (
        resultados.alimentos.length === 0 ? (
          <div className="acciones">
            <p className="nota">Ningún alimento coincide con «{resultados.texto}».</p>
            <button type="button" className="boton boton--discreto" onClick={limpiar}>
              Limpiar búsqueda
            </button>
          </div>
        ) : (
          <ul className="lista">
            {resultados.alimentos.map((e) => (
              <li key={e.catalogItemId} className="lista__item">
                <p className="lista__titulo">
                  {e.name}
                  {/* DL-141: si apareció por un nombre alternativo, cuál: «Palta (aguacate)». */}
                  {e.alternativo ? <span className="nombre-alternativo"> ({nombreAlternativoComoAclaracion(e.alternativo)})</span> : null}
                </p>
                {/* DL-141 D-6: de dónde sale, breve; el detalle, en la pista del origen. En Administración, todos son verificados. */}
                <p className="nota">
                  {COPY_RECETAS.cada100(String(e.composition.energyKcal).replace('.', ','), e.composition.referenceAmount)} ·{' '}
                  {e.encontrado ? <OrigenEnElCatalogo item={e.encontrado} /> : COPY_RECETARIO.verificado}
                </p>
                <button
                  type="button"
                  className="boton boton--discreto"
                  onClick={() => {
                    onElegir(e);
                    setResultados(null);
                    setTexto('');
                  }}
                >
                  {COPY_RECETAS.agregarIngrediente}: {e.name}
                </button>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </div>
  );
}
