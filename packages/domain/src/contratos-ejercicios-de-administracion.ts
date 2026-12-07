/**
 * DL-207 (pedido de Dirección del 2026-12-01) · el catálogo de ejercicios de todos en Administración: darlos de alta,
 * cambiarlos y darlos de baja sin borrar nada. Una familia propia de BE (CEJ), con la autorización de WP-ADMINISTRACION
 * (la sesión administrativa con el segundo factor) y el patrón de «sumar al canon» de los alimentos (DL-180, API-ALI-09).
 *
 * - **API-CEJ-01** `POST /admin/exercises/query`: el catálogo de todos (lo de wger, lo que cargó Administración y lo de
 *   demostración; nunca lo que cargó a mano un profesional), con la búsqueda que tolera tildes y nombres alternativos y el
 *   filtro de disponibles o dados de baja. El texto va en el cuerpo, nunca en la URL.
 * - **API-CEJ-02** `GET /admin/exercises/{exerciseId}`: uno, con todo lo que se edita y el token de concurrencia.
 * - **API-CEJ-03** `POST /admin/exercises`: el alta, con el nombre, los nombres alternativos, la clasificación y las zonas.
 * - **API-CEJ-04** `POST /admin/exercises/{exerciseId}/changes`: cambiar lo que venga (cada campo presente reemplaza al
 *   vigente; el ausente no cambia). El nombre es una versión nueva del ejercicio; la clasificación, la siguiente de su
 *   historia; las zonas, una asignación nueva; los nombres alternativos, los que faltan se retiran y los nuevos se suman.
 * - **API-CEJ-05** `POST /admin/exercises/{exerciseId}/availability`: dar de baja (una versión RETIRADO: deja de aparecer
 *   en los buscadores de los profesionales y de las personas) o volver a dar de alta (una versión DISPONIBLE).
 * - **API-CEJ-06 y 07** `POST /admin/exercises/{exerciseId}/image-upload-intents` y `…/image`: la imagen, como la curaduría
 *   del operador (DL-162): la intención de subida (los bytes van por API-MED-02) y asociarla o retirarla.
 *
 * Nada se borra: todo es historia por adición, y lo que ya cita un ejercicio (las instantáneas de los planes activados,
 * las sesiones registradas) conserva el nombre y la versión que citaba (REG-06-112). Cambiar, dar de baja y volver a dar de
 * alta van contra la versión que se vio (`expectedVersion`, «v» y la cantidad de cambios del ejercicio): si cambió, 409
 * VERSION_CONFLICT. Nada de esto viaja a la APK: es de Administración.
 */
import { z } from 'zod';
import { ClasificacionDeEjercicioSchema } from './clasificacion-de-ejercicios';
import { IdOpaco, Instante } from './contratos';
import { RelacionConZonaSchema } from './contratos-entrenamiento';
import { ImagenDeEjercicioSchema, LicenciaDeImagenSchema, RevisionTecnicaSchema } from './contratos-entrenamiento-por-serie';
import { LIMITES_DE_MEDIO, ProcedenciaDeMedioSchema, TipoDeImagenSchema } from './contratos-medios';
import { PaginaSchema, TokenDeVersionSchema } from './contratos-vinculo';

const Texto = (max: number) => z.string().trim().min(1).max(max);

/** El largo de un nombre del catálogo (el de la carga a mano y el CHECK de los nombres alternativos). */
export const LARGO_DEL_NOMBRE_DE_EJERCICIO = 120;

/**
 * De dónde viene un ejercicio del catálogo de todos: lo cargó Administración, vino de wger (el catálogo base o lo importó un
 * profesional, que es de todos por DL-141 D-1), es de demostración (solo `test` y desarrollo lo ofrecen, UF-09) o es un
 * ejercicio propio del catálogo de BE que sembró una migración porque wger no tiene uno equivalente (DL-234).
 */
export const OrigenDeEjercicioDeTodosSchema = z.enum(['ADMINISTRATION', 'WGER', 'DEMO', 'BE']);
export type OrigenDeEjercicioDeTodos = z.infer<typeof OrigenDeEjercicioDeTodosSchema>;

/** Un nombre alternativo como se pide: el nombre, el idioma y, si es de un país, su código ISO 3166-1 alfa-2. */
export const NombreAlternativoPedidoSchema = z.strictObject({
  name: Texto(LARGO_DEL_NOMBRE_DE_EJERCICIO),
  language: z.enum(['ES', 'EN']),
  region: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .nullable()
    .optional(),
});
export type NombreAlternativoPedido = z.infer<typeof NombreAlternativoPedidoSchema>;

/** Un nombre alternativo vigente, con quién lo declaró: BE (la siembra o Administración), el proveedor o un profesional. */
export const NombreAlternativoVigenteSchema = z.strictObject({
  nameId: IdOpaco,
  name: z.string(),
  language: z.enum(['ES', 'EN']),
  region: z.string().nullable(),
  origin: z.enum(['BE', 'PROVIDER', 'PROFESSIONAL']),
});
export type NombreAlternativoVigente = z.infer<typeof NombreAlternativoVigenteSchema>;

/**
 * DL-212 · un cambio de la historia de un ejercicio del catálogo de todos: qué cambió, quién (Administración con su nombre,
 * BE con la siembra o la curaduría del operador, o un profesional con un nombre alternativo) y cuándo. Se lee de las
 * historias por adición (versiones, clasificaciones, zonas, imagen y nombres): nada se escribe aparte.
 */
export const CambioDeEjercicioDeTodosSchema = z.strictObject({
  change: z.enum(['CREATED', 'RENAMED', 'RETIRED', 'REINSTATED', 'CLASSIFIED', 'ZONES', 'IMAGE_ADDED', 'IMAGE_REMOVED', 'ALTERNATIVE_NAME_ADDED', 'ALTERNATIVE_NAME_REMOVED']),
  /** El nombre nuevo, o el nombre alternativo que entró o salió; `null` si el cambio no lleva un texto. */
  detail: z.string().nullable(),
  actor: z.enum(['ADMINISTRATION', 'BE', 'PROFESSIONAL']),
  /** El nombre administrativo de quien lo hizo, si fue Administración. */
  administratorName: z.string().nullable(),
  recordedAt: Instante,
});
export type CambioDeEjercicioDeTodos = z.infer<typeof CambioDeEjercicioDeTodosSchema>;

export const EjercicioDeAdministracionSchema = z.strictObject({
  exerciseId: IdOpaco,
  /** La versión vigente (la terminal de la cadena). */
  versionId: IdOpaco,
  /** El token para cambiarlo o darlo de baja: «v» y la cantidad de cambios de todas sus historias. */
  version: TokenDeVersionSchema,
  name: z.string(),
  /** `false`: dado de baja. */
  available: z.boolean(),
  origin: OrigenDeEjercicioDeTodosSchema,
  alternativeNames: z.array(NombreAlternativoVigenteSchema),
  classification: ClasificacionDeEjercicioSchema,
  muscleZones: z.array(RelacionConZonaSchema),
  /** La imagen vigente, con su procedencia, su licencia y su texto alternativo; `null` si no tiene. */
  image: ImagenDeEjercicioSchema.nullable(),
  /**
   * En API-CEJ-01, 02 y 07: la ruta firmada para ver la imagen vigente (API-MED-04, relativa a la base de la API, de vida
   * corta), o `null` si no tiene. La lista la trae desde el 2/12, para la miniatura de cada fila. El website la descarga
   * (su CSP no admite imágenes de la API en un `<img>`) y la muestra como data URL.
   */
  imagePath: z
    .string()
    .regex(/^\/media\/content\/[A-Za-z0-9._-]+$/)
    .nullable()
    .optional(),
  createdAt: Instante,
  updatedAt: Instante,
  /** DL-212 · solo en API-CEJ-02 (el detalle): la historia, del cambio más nuevo al más viejo (hasta 100). */
  history: z.array(CambioDeEjercicioDeTodosSchema).max(100).optional(),
});
export type EjercicioDeAdministracion =z.infer<typeof EjercicioDeAdministracionSchema>;
export const EjercicioDeAdministracionResponseSchema = z.strictObject({ data: EjercicioDeAdministracionSchema });
export type EjercicioDeAdministracionResponse = z.infer<typeof EjercicioDeAdministracionResponseSchema>;

// ─── API-CEJ-01 ──────────────────────────────────────────────────────────────────────────────

/**
 * Sin `state`, los disponibles; `ALL` (DL-212), los disponibles y los dados de baja. `q` busca en el nombre y en los nombres
 * alternativos, sin tildes ni mayúsculas.
 */
export const ConsultarEjerciciosDeTodosRequestSchema = z.strictObject({
  q: z.string().trim().max(80).optional(),
  state: z.enum(['AVAILABLE', 'RETIRED', 'ALL']).optional(),
  limit: z.number().int().min(1).max(50).optional(),
  cursor: z.string().max(200).optional(),
});
export type ConsultarEjerciciosDeTodosRequest = z.infer<typeof ConsultarEjerciciosDeTodosRequestSchema>;
export const ListaDeEjerciciosDeTodosResponseSchema = z.strictObject({ data: z.array(EjercicioDeAdministracionSchema), page: PaginaSchema });
export type ListaDeEjerciciosDeTodosResponse = z.infer<typeof ListaDeEjerciciosDeTodosResponseSchema>;

// ─── API-CEJ-03 ──────────────────────────────────────────────────────────────────────────────

/** El alta: el nombre es obligatorio; lo demás, opcional (sin zonas ni clasificación, los filtros no lo encuentran por eso). */
export const CrearEjercicioDeTodosRequestSchema = z.strictObject({
  name: Texto(LARGO_DEL_NOMBRE_DE_EJERCICIO),
  alternativeNames: z.array(NombreAlternativoPedidoSchema).max(20).optional(),
  classification: ClasificacionDeEjercicioSchema.optional(),
  muscleZones: z.array(RelacionConZonaSchema).max(17).optional(),
});
export type CrearEjercicioDeTodosRequest = z.infer<typeof CrearEjercicioDeTodosRequestSchema>;

// ─── API-CEJ-04 ──────────────────────────────────────────────────────────────────────────────

/**
 * Cambiar: cada campo presente reemplaza al vigente (las listas, completas: una vacía quita todo); el ausente no cambia. Lo
 * que queda igual no agrega nada a la historia. Un ejercicio dado de baja no se cambia: primero se vuelve a dar de alta.
 */
export const CambiarEjercicioDeTodosRequestSchema = z.strictObject({
  expectedVersion: TokenDeVersionSchema,
  name: Texto(LARGO_DEL_NOMBRE_DE_EJERCICIO).optional(),
  alternativeNames: z.array(NombreAlternativoPedidoSchema).max(20).optional(),
  classification: ClasificacionDeEjercicioSchema.optional(),
  muscleZones: z.array(RelacionConZonaSchema).max(17).optional(),
});
export type CambiarEjercicioDeTodosRequest = z.infer<typeof CambiarEjercicioDeTodosRequestSchema>;

// ─── API-CEJ-05 ──────────────────────────────────────────────────────────────────────────────

/**
 * RETIRE: darlo de baja; REINSTATE: volver a darlo de alta. El mismo estado que ya tiene: 422 INVALID_STATE_TRANSITION.
 * DL-212: volver a darlo de alta exige el nombre libre, como el alta y el renombre (422 NAME_ALREADY_IN_CATALOG si ya hay
 * otro disponible con ese nombre).
 */
export const DisponibilidadDeEjercicioDeTodosRequestSchema = z.strictObject({
  expectedVersion: TokenDeVersionSchema,
  decision: z.enum(['RETIRE', 'REINSTATE']),
});
export type DisponibilidadDeEjercicioDeTodosRequest = z.infer<typeof DisponibilidadDeEjercicioDeTodosRequestSchema>;

// ─── API-CEJ-06 y 07 · la imagen ─────────────────────────────────────────────────────────────

/**
 * API-CEJ-06: la intención de subir la imagen de un ejercicio de todos. El medio es de la cuenta administradora que la sube
 * (la base lo exige: la imagen del catálogo de todos la asocia una cuenta administradora, dueña del medio), con finalidad
 * EXERCISE_REFERENCE y su autoría. La respuesta es la de API-MED-01: los bytes se suben con API-MED-02, a su ruta firmada.
 */
export const IntencionDeImagenDeEjercicioDeTodosRequestSchema = z.strictObject({
  contentType: TipoDeImagenSchema,
  byteSize: z.number().int().positive().max(LIMITES_DE_MEDIO.bytesMaximos),
  provenance: ProcedenciaDeMedioSchema,
  authorship: Texto(300),
});
export type IntencionDeImagenDeEjercicioDeTodosRequest = z.infer<typeof IntencionDeImagenDeEjercicioDeTodosRequestSchema>;

/**
 * API-CEJ-07: asociar la imagen subida (`mediaId`, con su texto alternativo, su licencia y su revisión técnica) o
 * retirarla (`mediaId: null`, sin nada más). Asociar la misma imagen que ya tiene no agrega nada; retirar no borra el medio.
 */
export const ImagenDeEjercicioDeTodosRequestSchema = z.strictObject({
  expectedVersion: TokenDeVersionSchema,
  mediaId: IdOpaco.nullable(),
  altText: Texto(300).optional(),
  license: LicenciaDeImagenSchema.optional(),
  technicalReview: RevisionTecnicaSchema.optional(),
});
export type ImagenDeEjercicioDeTodosRequest = z.infer<typeof ImagenDeEjercicioDeTodosRequestSchema>;

// ─── Reglas compartidas (la API y el website) ─────────────────────────────────────────────────

/** Un nombre como se compara: sin tildes, en minúsculas y con un espacio entre palabras. */
export function nombreComparable(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** La clave de un nombre alternativo: el nombre comparable, el idioma y la región. Dos con la misma clave son el mismo. */
export function claveDeNombreAlternativo(n: { readonly name: string; readonly language: string; readonly region?: string | null }): string {
  return `${nombreComparable(n.name)}|${n.language}|${n.region ?? ''}`;
}

/**
 * Los problemas de una lista de nombres alternativos pedida, con su ruta (un 422 del contrato): repetido en la lista
 * (`ALTERNATIVE_NAME_DUPLICATED`) o igual al nombre del ejercicio (`ALTERNATIVE_NAME_IS_THE_NAME`).
 */
export function problemasDeNombresAlternativos(nombre: string, lista: readonly NombreAlternativoPedido[], prefijo = 'alternativeNames'): { code: string; path: string }[] {
  const vistas = new Set<string>();
  const principal = nombreComparable(nombre);
  const problemas: { code: string; path: string }[] = [];
  lista.forEach((n, i) => {
    const clave = claveDeNombreAlternativo(n);
    if (nombreComparable(n.name) === principal) problemas.push({ code: 'ALTERNATIVE_NAME_IS_THE_NAME', path: `${prefijo}[${i}].name` });
    else if (vistas.has(clave)) problemas.push({ code: 'ALTERNATIVE_NAME_DUPLICATED', path: `${prefijo}[${i}].name` });
    vistas.add(clave);
  });
  return problemas;
}

/**
 * Qué cambia en los nombres alternativos: los vigentes que no están en la lista pedida se retiran, y los pedidos que no
 * están vigentes se suman. Los que siguen, siguen (con su origen de siempre).
 */
export function diferenciaDeNombresAlternativos<V extends { readonly name: string; readonly language: string; readonly region: string | null }>(
  vigentes: readonly V[],
  pedidos: readonly NombreAlternativoPedido[],
): { readonly retirar: V[]; readonly sumar: NombreAlternativoPedido[] } {
  const pedidas = new Set(pedidos.map(claveDeNombreAlternativo));
  const actuales = new Set(vigentes.map(claveDeNombreAlternativo));
  return {
    retirar: vigentes.filter((v) => !pedidas.has(claveDeNombreAlternativo(v))),
    sumar: pedidos.filter((p, i) => !actuales.has(claveDeNombreAlternativo(p)) && pedidos.findIndex((q) => claveDeNombreAlternativo(q) === claveDeNombreAlternativo(p)) === i),
  };
}

// ─── Los textos de la pantalla de Administración ──────────────────────────────────────────────

export const COPY_EJERCICIOS_EN_ADMINISTRACION = {
  menu: 'Ejercicios',
  menuNota: 'Darlos de alta, cambiarlos o darlos de baja',
  titulo: 'Ejercicios del catálogo de BE',
  bajada:
    'Los ejercicios que ven todos los profesionales al armar un plan. Dar de baja uno no borra nada: deja de aparecer en «Agregar ejercicios», y los planes y las sesiones que ya lo usan lo siguen mostrando como estaba.',
  buscar: 'Buscar por nombre',
  buscarAyuda: 'Encuentra también por los nombres alternativos, sin importar las tildes.',
  filtro: 'Mostrar',
  disponibles: 'Disponibles',
  dadosDeBaja: 'Dados de baja',
  todos: 'Todos',
  nuevo: 'Nuevo ejercicio',
  ninguno: 'No hay ejercicios con esa búsqueda.',
  ningunoDadoDeBaja: 'No hay ejercicios dados de baja.',
  ningunoParaMostrar: 'Todavía no hay ejercicios para mostrar.',
  verMas: 'Ver más',
  editar: 'Editar',
  dadoDeBaja: 'Dado de baja',
  origen: { ADMINISTRATION: 'Cargado por Administración', WGER: 'De wger', DEMO: 'De demostración', BE: 'Propio de BE' } as const satisfies Record<OrigenDeEjercicioDeTodos, string>,
  sinZonas: 'Sin zonas',
  sinClasificar: 'Sin clasificar',
  conImagen: 'Con imagen',
  formulario: {
    tituloNuevo: 'Nuevo ejercicio',
    tituloEditar: (nombre: string): string => `Editar «${nombre}»`,
    nombre: 'Nombre',
    nombreAyuda: 'Como lo va a buscar un profesional en «Agregar ejercicios». Cambiarlo no cambia los planes ya activados.',
    alternativos: 'Nombres alternativos',
    alternativosAyuda: 'Otros nombres con los que se lo encuentra: el de otro país o el inglés.',
    agregarAlternativo: 'Agregar otro nombre',
    quitarAlternativo: (nombre: string): string => `Quitar «${nombre || 'el nombre sin completar'}»`,
    nombreAlternativo: 'Otro nombre',
    idioma: 'Idioma',
    idiomas: { ES: 'Castellano', EN: 'Inglés' } as const,
    region: 'País (opcional)',
    regionAyuda: 'Dos letras: AR, ES, MX…',
    clasificacion: 'Clasificación',
    clasificacionAyuda: 'La usan los filtros de «Agregar ejercicios».',
    zonas: 'Zonas musculares',
    zonasAyuda: 'Qué zonas nombra el ejercicio y si cada una es principal o secundaria. Es lo que muestra la figura en el plan y en la sesión.',
    crear: 'Dar de alta el ejercicio',
    guardar: 'Guardar los cambios',
    guardando: 'Guardando…',
    cancelar: 'Cancelar',
    sinCambios: 'No cambiaste nada todavía.',
    faltaElNombre: 'Escribí el nombre del ejercicio.',
    regionInvalida: 'El país va con dos letras, como AR.',
  },
  baja: {
    dar: 'Dar de baja',
    pregunta: (nombre: string): string => `¿Dar de baja «${nombre}»?`,
    explicacion: 'Deja de aparecer en «Agregar ejercicios» y en el buscador de las personas. Los planes y las sesiones que ya lo usan lo siguen mostrando. Se puede volver a dar de alta cuando quieras.',
    confirmar: 'Sí, dar de baja',
    cancelar: 'No, dejarlo como está',
    reactivar: 'Volver a dar de alta',
    retiradoNoSeEdita: 'Está dado de baja: para cambiarlo, primero volvé a darlo de alta.',
  },
  historia: {
    titulo: 'Historia',
    sinHistoria: 'Sin cambios registrados.',
    cambio: {
      CREATED: 'Se dio de alta',
      RENAMED: 'Cambió el nombre',
      RETIRED: 'Se dio de baja',
      REINSTATED: 'Se volvió a dar de alta',
      CLASSIFIED: 'Cambió la clasificación',
      ZONES: 'Cambiaron las zonas',
      IMAGE_ADDED: 'Se cargó la imagen',
      IMAGE_REMOVED: 'Se quitó la imagen',
      ALTERNATIVE_NAME_ADDED: 'Se sumó otro nombre',
      ALTERNATIVE_NAME_REMOVED: 'Se quitó otro nombre',
    } as const satisfies Record<CambioDeEjercicioDeTodos['change'], string>,
    quien: { ADMINISTRATION: 'Administración', BE: 'BE', PROFESSIONAL: 'Un profesional' } as const satisfies Record<CambioDeEjercicioDeTodos['actor'], string>,
  },
  hecho: {
    creado: (nombre: string): string => `Se dio de alta «${nombre}».`,
    guardado: (nombre: string): string => `Se guardaron los cambios de «${nombre}».`,
    dadoDeBaja: (nombre: string): string => `Se dio de baja «${nombre}».`,
    reactivado: (nombre: string): string => `«${nombre}» volvió a estar disponible.`,
  },
  errores: {
    conflicto: 'Este ejercicio cambió en otra pestaña o lo cambió otra persona de Administración. Volvé a abrirlo para ver cómo está ahora.',
    nombreRepetido: 'Ya hay un ejercicio disponible con ese nombre en el catálogo.',
    nombreRepetidoAlReactivar: 'Ya hay otro ejercicio disponible con este nombre: cambiale el nombre a ese antes de volver a dar de alta este.',
    alternativoRepetido: 'Hay un nombre alternativo repetido o igual al nombre del ejercicio.',
    yaEstaba: 'El ejercicio ya estaba así: se volvió a leer.',
    noEncontrado: 'Ese ejercicio no está en el catálogo de todos.',
  },
} as const;
