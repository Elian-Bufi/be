/**
 * DL-207 · el formulario de un ejercicio del catálogo de todos en Administración, sin React (para las pruebas): lo que se
 * escribe (el borrador), lo que falta o está mal, y el pedido que sale para la API.
 * - **El alta** (API-CEJ-03) manda todo lo cargado; los otros nombres sin completar no viajan.
 * - **Los cambios** (API-CEJ-04) mandan solo lo que cambió, contra la versión que se vio: sin cambios no hay pedido. Las
 *   listas viajan completas (los nombres alternativos y las zonas): la API retira lo que falta.
 */
import {
  CLASIFICACION_VACIA,
  claveDeNombreAlternativo,
  COPY_EJERCICIOS_EN_ADMINISTRACION as C,
  nombreComparable,
  problemasDeNombresAlternativos,
  ZONAS_MUSCULARES,
  type CambiarEjercicioDeTodosRequest,
  type ClasificacionDeEjercicio,
  type CrearEjercicioDeTodosRequest,
  type EjercicioDeAdministracion,
  type NombreAlternativoPedido,
} from '@be/domain';

export type RolDeZonaElegido = '' | 'PRIMARY' | 'SECONDARY';

/**
 * Lo que respondió un cambio, con la ruta firmada de la imagen que ya se tenía (2/12): el alta, los cambios y la baja no la
 * traen, y sin ella la miniatura de la fila quedaba en el ícono aunque el ejercicio siga con la misma imagen. Si la imagen
 * cambió o se quitó, vale lo que dice la respuesta.
 */
export function conLaRutaDeAntes(nuevo: EjercicioDeAdministracion, antes: EjercicioDeAdministracion | undefined): EjercicioDeAdministracion {
  if (nuevo.imagePath !== undefined || !nuevo.image || !antes?.image || antes.image.mediaId !== nuevo.image.mediaId || !antes.imagePath) return nuevo;
  return { ...nuevo, imagePath: antes.imagePath };
}

export interface OtroNombre {
  /** Solo para la lista de la pantalla (la clave de React y el id de cada campo). */
  readonly clave: string;
  readonly nombre: string;
  readonly idioma: 'ES' | 'EN';
  readonly region: string;
}

export interface BorradorDeEjercicio {
  readonly nombre: string;
  readonly otros: readonly OtroNombre[];
  readonly clasificacion: ClasificacionDeEjercicio;
  /** Lo elegido para cada una de las 17 zonas: su rol, o nada si el ejercicio no la nombra. */
  readonly zonas: Readonly<Record<string, RolDeZonaElegido>>;
}

let contador = 0;
/** Una clave nueva para un renglón de «Otro nombre». */
export const claveDeRenglon = (): string => `otro-${++contador}`;

/** El borrador de un ejercicio: el que se edita, o uno vacío para el alta. */
export function borradorDe(e?: EjercicioDeAdministracion | null): BorradorDeEjercicio {
  const roles = new Map((e?.muscleZones ?? []).map((z) => [z.zoneId, z.role]));
  return {
    nombre: e?.name ?? '',
    otros: (e?.alternativeNames ?? []).map((n) => ({ clave: claveDeRenglon(), nombre: n.name, idioma: n.language, region: n.region ?? '' })),
    clasificacion: e ? { ...e.classification, equipment: [...e.classification.equipment] } : { ...CLASIFICACION_VACIA, equipment: [] },
    zonas: Object.fromEntries(ZONAS_MUSCULARES.map((z) => [z.zoneId, roles.get(z.zoneId) ?? ''])),
  };
}

/** Las zonas elegidas, en el orden del catálogo (el que dibuja la figura y viaja a la API). */
export function zonasDelBorrador(b: BorradorDeEjercicio): { zoneId: string; role: 'PRIMARY' | 'SECONDARY' }[] {
  return ZONAS_MUSCULARES.flatMap((z) => {
    const rol = b.zonas[z.zoneId];
    return rol ? [{ zoneId: z.zoneId, role: rol }] : [];
  });
}

/** Los otros nombres completos, como los pide la API (los renglones vacíos no viajan; el país, en mayúsculas). */
export function otrosNombresDelBorrador(b: BorradorDeEjercicio): NombreAlternativoPedido[] {
  return b.otros
    .filter((o) => o.nombre.trim() !== '')
    .map((o) => ({ name: o.nombre.trim(), language: o.idioma, ...(o.region.trim() ? { region: o.region.trim().toUpperCase() } : {}) }));
}

/** Un problema del formulario, con el id del campo que lo tiene (el resumen enumera y el campo se marca). */
export interface ProblemaDelFormulario {
  readonly campo: string;
  readonly texto: string;
}

/** Lo que falta o está mal, antes de mandar nada. `idDe` arma el id de cada campo como lo dibuja la pantalla. */
export function problemasDelBorrador(b: BorradorDeEjercicio, idDe: (campo: string) => string): ProblemaDelFormulario[] {
  const problemas: ProblemaDelFormulario[] = [];
  if (!b.nombre.trim()) problemas.push({ campo: idDe('nombre'), texto: C.formulario.faltaElNombre });
  const completos = b.otros.filter((o) => o.nombre.trim() !== '');
  for (const o of completos) {
    if (o.region.trim() && !/^[A-Za-z]{2}$/.test(o.region.trim())) problemas.push({ campo: idDe(`region-${o.clave}`), texto: C.formulario.regionInvalida });
  }
  if (b.nombre.trim()) {
    for (const p of problemasDeNombresAlternativos(b.nombre, otrosNombresDelBorrador(b))) {
      const i = Number(/\[(\d+)\]/.exec(p.path)?.[1] ?? -1);
      const o = completos[i];
      if (o) problemas.push({ campo: idDe(`otro-${o.clave}`), texto: C.errores.alternativoRepetido });
    }
  }
  return problemas;
}

/** API-CEJ-03: todo lo cargado. */
export function pedidoDeAlta(b: BorradorDeEjercicio): CrearEjercicioDeTodosRequest {
  const otros = otrosNombresDelBorrador(b);
  const zonas = zonasDelBorrador(b);
  const clasificada = b.clasificacion.muscleGroup !== null || b.clasificacion.movementPattern !== null || b.clasificacion.joints !== null || b.clasificacion.equipment.length > 0;
  return {
    name: b.nombre.trim(),
    ...(otros.length > 0 ? { alternativeNames: otros } : {}),
    ...(clasificada ? { classification: b.clasificacion } : {}),
    ...(zonas.length > 0 ? { muscleZones: zonas } : {}),
  };
}

const mismaClasificacion = (a: ClasificacionDeEjercicio, b: ClasificacionDeEjercicio): boolean =>
  a.muscleGroup === b.muscleGroup && a.movementPattern === b.movementPattern && a.joints === b.joints && [...a.equipment].sort().join() === [...b.equipment].sort().join();

const mismosOtros = (a: readonly NombreAlternativoPedido[], b: readonly NombreAlternativoPedido[]): boolean => {
  const x = a.map(claveDeNombreAlternativo).sort();
  const y = b.map(claveDeNombreAlternativo).sort();
  return x.length === y.length && x.every((k, i) => k === y[i]);
};

/**
 * API-CEJ-04: solo lo que cambió respecto del ejercicio que se abrió, con su versión. Sin cambios, `null` (no hay nada que
 * guardar). Un nombre que solo cambia en los espacios de los bordes no es un cambio.
 */
export function pedidoDeCambio(e: EjercicioDeAdministracion, b: BorradorDeEjercicio): CambiarEjercicioDeTodosRequest | null {
  const antes = borradorDe(e);
  const pedido: { -readonly [K in keyof CambiarEjercicioDeTodosRequest]: CambiarEjercicioDeTodosRequest[K] } = { expectedVersion: e.version };
  const nombre = b.nombre.trim();
  if (nombre !== e.name) pedido.name = nombre;
  const otros = otrosNombresDelBorrador(b);
  if (!mismosOtros(otros, otrosNombresDelBorrador(antes))) pedido.alternativeNames = otros;
  if (!mismaClasificacion(b.clasificacion, antes.clasificacion)) pedido.classification = b.clasificacion;
  const zonas = zonasDelBorrador(b);
  if (JSON.stringify(zonas) !== JSON.stringify(zonasDelBorrador(antes))) pedido.muscleZones = zonas;
  return Object.keys(pedido).length > 1 ? pedido : null;
}

/**
 * La clave de idempotencia de un envío: la de la pantalla abierta y la huella de lo que se manda. Reintentar lo mismo (un
 * corte de red) repite la clave y la API responde lo mismo; mandar otra cosa usa otra clave (la misma con otro cuerpo
 * sería un 409).
 */
export function claveDelEnvio(base: string, pedido: unknown): string {
  const texto = JSON.stringify(pedido);
  let h = 5381;
  for (let i = 0; i < texto.length; i++) h = ((h << 5) + h + texto.charCodeAt(i)) >>> 0;
  return `${base}-${h.toString(36)}`;
}

/** Si el nombre escrito es el de otro ejercicio del catálogo que ya se ve en la lista (un aviso temprano; la API decide). */
export function nombreYaEnLaLista(nombre: string, lista: readonly Pick<EjercicioDeAdministracion, 'exerciseId' | 'name' | 'available'>[], salvo: string | null): boolean {
  const buscado = nombreComparable(nombre);
  return buscado !== '' && lista.some((e) => e.available && e.exerciseId !== salvo && nombreComparable(e.name) === buscado);
}
