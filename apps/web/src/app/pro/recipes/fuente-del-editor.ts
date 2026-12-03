/**
 * De dónde lee y dónde escribe el editor de recetas (`editor-de-receta.tsx`). El mismo editor sirve para dos cosas:
 * - **«Mis recetas» del profesional** (DL-119): sus recetas propias, con su sesión común (API-REC-01 a 07, API-NUT-13 y los
 *   medios API-MED-01 y 02).
 * - **El Recetario de BE en Administración** (ABM del Recetario, pedido de Dirección del 2026-12-01): las recetas del
 *   recetario, con la sesión administrativa y el segundo factor (API-RCT-07 a 12, y para elegir alimentos, los verificados
 *   de API-ALI-07: lo cargado a mano por un profesional no entra al recetario).
 * La pantalla es la misma: el buscador de alimentos, el cálculo de la API mientras se edita y la imagen de referencia. Lo
 * que cambia es esta fuente. Sin React, para probarla sin la pantalla.
 */
import {
  ETIQUETA_DE_PROVEEDOR,
  type CalcularRecetaRequest,
  type CalculoDeRecetaResponse,
  type ClienteAdministrativo,
  type Composicion,
  type CrearRecetaRequest,
  type DetalleDeRecetaResponse,
  type EditarRecetaRequest,
  type ElementoDeCatalogo,
  type ElementoEncontrado,
  type Medio,
  type ProcedenciaDeMedio,
  type Receta,
} from '@be/domain';
import { api, type Resultado } from '../../../lib/api';
import { subirConIntencion, subirImagen, type ImagenElegida } from '../../../lib/medios';
import { procedenciaDeElemento } from '../advisees/nutrition/importacion';

/** Un alimento del buscador, en la forma que muestra el editor. */
export interface AlimentoParaElegir {
  readonly catalogItemId: string;
  readonly versionId: string;
  readonly name: string;
  readonly composition: Composicion;
  /** DL-141: el nombre alternativo que coincidió, si apareció por él. */
  readonly alternativo: string | null;
  /** De dónde sale, en una línea (USDA con su registro, importado, manual). */
  readonly fuente: string | null;
  /** El resultado del buscador del profesional, para la pista de su origen; `null` en Administración. */
  readonly encontrado: ElementoEncontrado | null;
}

/** Lo que se declara de la imagen al subirla. */
export interface DatosDeLaImagen {
  readonly procedencia: ProcedenciaDeMedio;
  readonly autoria: string | null;
}

export interface FuenteDelEditor {
  /** El profesional edita sus recetas; Administración, las del Recetario de BE (y no las propone ni las copia). */
  readonly quien: 'PROFESIONAL' | 'ADMINISTRACION';
  consultar(recetaId: string): Promise<Resultado<DetalleDeRecetaResponse>>;
  calcular(pedido: CalcularRecetaRequest): Promise<Resultado<CalculoDeRecetaResponse>>;
  crear(cuerpo: CrearRecetaRequest, clave: string): Promise<Resultado<{ data: Receta }>>;
  editar(recetaId: string, cuerpo: EditarRecetaRequest, clave: string): Promise<Resultado<{ data: Receta }>>;
  buscarAlimentos(texto: string): Promise<Resultado<{ data: readonly AlimentoParaElegir[] }>>;
  /** La intención y los bytes de la imagen; responde el medio. */
  subirImagen(imagen: ImagenElegida, datos: DatosDeLaImagen, clave: string): Promise<Resultado<{ data: Medio }>>;
  /** Asocia el medio a la receta, si sigue en `expectedVersion`. */
  asociarImagen(recetaId: string, mediaId: string, expectedVersion: string, clave: string): Promise<Resultado<{ data: Receta }>>;
  /**
   * DL-212 · quita la foto, si sigue en `expectedVersion`. Opcional: solo la trae la fuente de Administración (API-RCT-13);
   * el profesional retira la suya con API-REC-06, como siempre, y su pantalla no cambia.
   */
  retirarImagen?(recetaId: string, expectedVersion: string, clave: string): Promise<Resultado<{ data: Receta }>>;
}

/**
 * DL-212 · quién escribió una versión, en palabras, si la fuente lo dice (las versiones del Recetario de BE en Administración
 * traen `author` y `authorName`; las de «Mis recetas», no): el nombre administrativo, «BE» o «Un profesional».
 */
export function autorDeLaVersion(v: object): string | null {
  const { author, authorName } = v as { author?: 'ADMINISTRATION' | 'BE' | 'PROFESSIONAL'; authorName?: string | null };
  if (!author) return null;
  if (author === 'ADMINISTRATION') return authorName ?? 'Administración';
  return author === 'BE' ? 'BE' : 'Un profesional';
}

/** La fuente de un alimento donde se lo elige: con USDA, el registro y su estado de preparación (RF-060; DL-119). */
export function fuenteDelAlimento(e: ElementoDeCatalogo): string | null {
  const fuente = e.externalSource;
  if (fuente?.provider === 'USDA_FDC_SR_LEGACY' && fuente.usdaReference) {
    return `${ETIQUETA_DE_PROVEEDOR.USDA_FDC_SR_LEGACY} · NDB ${fuente.usdaReference.ndbNumber} · ${fuente.usdaReference.preparationDescription}`;
  }
  return procedenciaDeElemento(e);
}

/** El resultado del buscador del profesional, en la forma del editor: solo los disponibles. */
export function alimentosDelProfesional(encontrados: readonly ElementoEncontrado[]): AlimentoParaElegir[] {
  return encontrados
    .filter((e) => e.available)
    .map((e) => ({ catalogItemId: e.catalogItemId, versionId: e.versionId, name: e.name, composition: e.composition, alternativo: e.matchedAlternativeName ?? null, fuente: fuenteDelAlimento(e), encontrado: e }));
}

/** «Mis recetas»: la sesión común del profesional. */
export function fuenteDelProfesional(token: string): FuenteDelEditor {
  return {
    quien: 'PROFESIONAL',
    consultar: (id) => api.consultarReceta(token, id),
    calcular: (pedido) => api.calcularReceta(token, pedido),
    crear: (cuerpo, clave) => api.crearReceta(token, cuerpo, clave),
    editar: (id, cuerpo, clave) => api.editarReceta(token, id, cuerpo, clave),
    buscarAlimentos: async (texto) => {
      const r = await api.buscarEnCatalogo(token, texto);
      return r.ok ? { ...r, datos: { data: alimentosDelProfesional(r.datos.data) } } : r;
    },
    subirImagen: (imagen, datos, clave) => subirImagen(token, imagen, { finalidad: 'RECIPE_REFERENCE', procedencia: datos.procedencia, autoria: datos.autoria }, clave),
    asociarImagen: (id, mediaId, expectedVersion, clave) => api.asociarImagenDeReceta(token, id, { mediaId, expectedVersion }, clave),
  };
}

/**
 * El Recetario de BE en Administración. `actual` es la receta abierta, tal como vino de la lista (API-RCT-06 trae la receta
 * entera, con sus versiones): Administración no tiene una lectura de a una.
 */
export function fuenteDeAdministracion(cliente: ClienteAdministrativo, token: string, actual: () => DetalleDeRecetaResponse['data'] | null): FuenteDelEditor {
  const comoResultado = <T>(r: Promise<unknown>) => r as Promise<Resultado<T>>;
  return {
    quien: 'ADMINISTRACION',
    consultar: async () => {
      const receta = actual();
      return receta ? { ok: true, datos: { data: receta } } : { ok: false, tipo: 'API', status: 404, codigo: 'RESOURCE_NOT_FOUND', issues: [] };
    },
    calcular: (pedido) => comoResultado(cliente.calcularRecetaDelRecetario(token, pedido)),
    crear: (cuerpo, clave) => comoResultado(cliente.crearRecetaDelRecetario(token, cuerpo, clave)),
    editar: (id, cuerpo, clave) => comoResultado(cliente.versionarRecetaDelRecetario(token, id, cuerpo, clave)),
    buscarAlimentos: async (texto) => {
      const r = await cliente.buscarVerificados(token, { q: texto.slice(0, 80), limit: 20 });
      if (!r.ok) return r as Resultado<never>;
      return {
        ok: true,
        datos: { data: r.datos.data.map((a) => ({ catalogItemId: a.catalogItemId, versionId: a.versionId, name: a.name, composition: a.composition, alternativo: null, fuente: null, encontrado: null })) },
      };
    },
    subirImagen: (imagen, datos, clave) =>
      subirConIntencion(imagen, (tipo, bytes) =>
        comoResultado(cliente.intencionDeFotoDelRecetario(token, { contentType: tipo, byteSize: bytes, provenance: datos.procedencia, authorship: datos.autoria }, clave)),
      ),
    asociarImagen: (id, mediaId, expectedVersion, clave) => comoResultado(cliente.fotoDeRecetaDelRecetario(token, id, { mediaId, expectedVersion }, clave)),
    retirarImagen: (id, expectedVersion, clave) => comoResultado(cliente.quitarFotoDeRecetaDelRecetario(token, id, { expectedVersion }, clave)),
  };
}
