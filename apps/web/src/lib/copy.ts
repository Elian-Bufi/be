/**
 * Avisos de llegada y retorno seguro: propios de la navegación del website. El copy compartido vive en @be/domain.
 */
export { COPY } from '@be/domain';

/** Avisos que la pantalla de login o de inicio puede mostrar al llegar (solo claves conocidas: nada del query se refleja). */
export const AVISOS = {
  'sesion-cerrada': 'Cerraste la sesión.',
  'sesiones-cerradas': 'Cerraste todas tus sesiones.',
  'sesion-no-valida': 'La sesión ya no es válida. Iniciá sesión para continuar.',
  // DL-147: la sesión dura 12 h desde que se inició; al volver a entrar, se vuelve al mismo lugar.
  'sesion-vencida': 'Tu sesión venció. Volvé a entrar para seguir donde estabas.',
  // DL-273: el salón de un gimnasio se guarda solo y no deja copia en el navegador. Si quedó algo sin guardar, se dice: seguiría creyendo que está.
  'sesion-vencida-salon': 'Tu sesión venció y lo último que cambiaste en el salón no llegó a guardarse. Volvé a entrar para seguir desde lo que quedó guardado.',
  'sesion-no-valida-salon': 'La sesión ya no es válida, y lo último que cambiaste en el salón no llegó a guardarse. Iniciá sesión para seguir desde lo que quedó guardado.',
  // DL-147: la reanudación falló por la conexión, no por la sesión ni por los datos de acceso.
  'sin-conexion': 'No pudimos conectarnos con BE para recuperar tu sesión: no venció ni tus datos están mal. Cuando vuelva la conexión seguimos solos; si no, volvé a entrar.',
  reautenticar: 'Por seguridad, volvé a iniciar sesión para confirmar esta acción.',
  'cierre-registrado': 'Solicitud de cierre registrada.',
} as const;

export type ClaveDeAviso = keyof typeof AVISOS;

/** El aviso de una sesión que terminó sola, con lo que se perdió si algo quedó sin guardar. */
export const avisoAlPerderla = (como: 'sesion-vencida' | 'sesion-no-valida', sePierde: 'salon' | null): ClaveDeAviso => (sePierde ? `${como}-${sePierde}` : como);

export function avisoDe(valor: string | null): string | null {
  return valor && Object.hasOwn(AVISOS, valor) ? AVISOS[valor as ClaveDeAviso] : null;
}

/**
 * El Inicio de la persona en el website (DL-211, decisión de Dirección del 2026-12-02: «el /account no debería ser el
 * inicio»): adonde va quien no es profesional al entrar, y adonde cae un retorno que no es propio. `/account` sigue siendo
 * Cuenta, la configuración.
 */
export const INICIO_DE_LA_PERSONA = '/account/home';

/**
 * Adónde va una cuenta sin el espacio profesional que pidió una página de ese espacio: a su Inicio, salvo que fuera a «Tu cuenta»
 * (la ayuda manda ahí a avisar un problema). La suya está en `/account`.
 */
export const inicioSinEspacio = (ruta: string): '/account' | typeof INICIO_DE_LA_PERSONA => (/^\/nuevo\/cuenta\/?(\?|$)/.test(ruta) ? '/account' : INICIO_DE_LA_PERSONA);

/** DL-218: la página del pedido para ser profesional (adonde sigue el alta de quien viene a acompañar como profesional). */
export const PAGINA_DEL_PEDIDO = '/account/professional';

/** Rutas propias a las que se puede volver después del login. */
// DL-191: también el Recetario de BE, la otra pestaña de las recetas. DL-218: también la página del pedido.
const RUTAS_DE_RETORNO: ReadonlySet<string> = new Set([INICIO_DE_LA_PERSONA, PAGINA_DEL_PEDIDO, '/account','/account/relationships', '/account/privacy', '/account/news', '/pro', '/pro/templates', '/pro/recipes', '/pro/recipes?vista=recetario', '/pro/foods', '/pro/exercises', '/pro/news',
  // La versión nueva del espacio profesional (Dirección, 2026-12-24).
  '/nuevo', '/nuevo/plantillas', '/nuevo/plantillas/comidas', '/nuevo/plantillas/habituales', '/nuevo/ejercicios', '/nuevo/alimentos', '/nuevo/recetas', '/nuevo/personas', '/nuevo/semana', '/nuevo/maquinas', '/nuevo/maquinas/salon', '/nuevo/novedades', '/nuevo/cuenta', '/nuevo/ayuda']);
/** Rutas que llevan un identificador opaco en el query (el export estático no admite segmentos dinámicos, DL-041). */
const RUTAS_CON_ID: ReadonlySet<string> = new Set([
  '/account/relationships/detail',
  '/account/relationships/consent',
  '/pro/advisees',
  '/pro/advisees/nutrition',
  '/pro/advisees/anthropometry',
  '/pro/advisees/training',
  '/pro/advisees/forms',
  '/pro/recipes',
  // PLT (DL-182): el editor de una plantilla de entrenamiento, por su preparación.
  '/pro/templates/training',
  // La versión nueva: una plantilla abierta.
  '/nuevo/plantillas',
  '/nuevo/plantillas/comidas',
  '/nuevo/semana',
  '/nuevo/maquinas',
  '/nuevo/maquinas/salon',
  '/nuevo/ejercicios',
  '/nuevo/alimentos',
  '/nuevo/recetas',
  '/nuevo/personas',
  '/nuevo/personas/ficha',
  '/nuevo/personas/ficha/nutricion',
  '/nuevo/personas/ficha/entrenamiento',
  '/nuevo/personas/ficha/antropometria',
  '/nuevo/personas/ficha/revisiones',
  '/nuevo/mesa/comidas',
  '/nuevo/mesa/entrenamiento',
]);
/** El nombre del parámetro con el identificador, si no es `id`: «Mis recetas» abre una receta con `?receta=` (DL-119). */
const PARAMETRO_DEL_ID: Readonly<Record<string, string>> = { '/pro/recipes': 'receta', '/pro/templates/training': 'preparacion', '/nuevo/plantillas': 'plantilla', '/nuevo/plantillas/comidas': 'plantilla', '/nuevo/ejercicios': 'ejercicio', '/nuevo/alimentos': 'alimento', '/nuevo/recetas': 'receta', '/nuevo/personas': 'persona', '/nuevo/semana': 'persona', '/nuevo/maquinas': 'gimnasio', '/nuevo/maquinas/salon': 'gimnasio' };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Una plantilla de BE no tiene un identificador: se abre por su clave (`?be=BE-TORSO-PIERNA`), con la forma del contrato. */
const CLAVE_DE_BE = /^BE-[A-Z0-9-]{2,60}$/;

/**
 * DL-147: las vistas a las que se puede volver en cada ruta después de entrar de nuevo. Un pedido de información a medio
 * armar (`vista=pedir`) no se retoma, como antes: lo escrito no se guardó.
 */
const VISTAS_DEL_RETORNO: Readonly<Record<string, ReadonlySet<string>>> = {
  '/pro/advisees': new Set(['resumen', 'linea', 'analizar']),
  '/pro/advisees/nutrition': new Set(['resumen', 'plan', 'registros', 'revisiones']),
  '/pro/advisees/training': new Set(['resumen', 'plan', 'ejecuciones', 'revisiones']),
  '/pro/advisees/anthropometry': new Set(['evaluaciones', 'evolucion', 'composicion', 'lamina']),
  '/pro/advisees/forms': new Set(['solicitudes']),
  // DL-191: una receta del Recetario de BE se abre con `?receta=…&vista=recetario`.
  '/pro/recipes': new Set(['recetario']),
  // La ficha de la versión nueva (`personas/ficha/rutas.ts`): la primera vista de cada pestaña no va en la dirección.
  '/nuevo/personas/ficha/nutricion': new Set(['plan', 'registros']),
  '/nuevo/personas/ficha/entrenamiento': new Set(['trabajo', 'plan', 'registros']),
  '/nuevo/personas/ficha/antropometria': new Set(['tomas', 'calculos', 'fotos']),
  '/nuevo/personas/ficha/revisiones': new Set(['bitacora']),
};
const DIAS_DE_UN_ATAJO: ReadonlySet<string> = new Set(['7', '30', '90', '365']);
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Retorno seguro después del login (10-B01:1146-1189): solo rutas propias conocidas, con el identificador de la ruta
 * (`id`, o `receta` en «Mis recetas») con forma de UUID. Desde DL-147 también vuelve a la misma vista y al mismo
 * período (`vista` de las de esa ruta; `p`, un atajo de días; o `desde` y `hasta`, dos fechas). Cualquier otra cosa
 * (otro origen, otro parámetro, un valor con otra forma, `//`) vuelve al Inicio de la persona (DL-211; antes, a Cuenta).
 * Un profesional que cae ahí tiene el enlace a su espacio. Lo que se escribe en un buscador o en
 * una nota nunca viaja en la dirección: no hay nada de eso que conservar.
 */
export function destinoSeguro(valor: string | null): string {
  if (!valor) return INICIO_DE_LA_PERSONA;
  if (RUTAS_DE_RETORNO.has(valor)) return valor;
  const corte = valor.indexOf('?');
  if (corte < 0) return INICIO_DE_LA_PERSONA;
  const ruta = valor.slice(0, corte);
  if (!RUTAS_CON_ID.has(ruta)) return INICIO_DE_LA_PERSONA;
  const parametro = PARAMETRO_DEL_ID[ruta] ?? 'id';
  const pares = valor.slice(corte + 1).split('&').map((p) => p.split('='));
  if (pares.some((p) => p.length !== 2) || new Set(pares.map(([n]) => n)).size !== pares.length) return INICIO_DE_LA_PERSONA;
  const de = new Map(pares.map(([n, v]) => [n, v] as const));
  if (ruta === '/nuevo/plantillas' && de.size === 1 && CLAVE_DE_BE.test(de.get('be') ?? '')) return valor;
  const id = de.get(parametro);
  if (!id || !UUID.test(id)) return INICIO_DE_LA_PERSONA;
  const vista = de.get('vista');
  const p = de.get('p');
  const desde = de.get('desde');
  const hasta = de.get('hasta');
  // El editor de una plantilla sabe a qué versión del espacio se vuelve (`vuelta.ts`).
  const volver = de.get('volver');
  const conocidos = new Set([parametro, 'vista', 'p', 'desde', 'hasta', ...(ruta === '/pro/templates/training' ? ['volver'] : [])]);
  if ([...de.keys()].some((n) => !conocidos.has(n))) return INICIO_DE_LA_PERSONA;
  if (vista !== undefined && !VISTAS_DEL_RETORNO[ruta]?.has(vista)) return INICIO_DE_LA_PERSONA;
  if (volver !== undefined && volver !== 'nuevo') return INICIO_DE_LA_PERSONA;
  if (p !== undefined && !DIAS_DE_UN_ATAJO.has(p)) return INICIO_DE_LA_PERSONA;
  if ((desde === undefined) !== (hasta === undefined) || (desde !== undefined && (!FECHA.test(desde) || !FECHA.test(hasta ?? '') || p !== undefined))) return INICIO_DE_LA_PERSONA;
  return [`${ruta}?${parametro}=${id}`, vista ? `vista=${vista}` : null, p ? `p=${p}` : null, desde ? `desde=${desde}&hasta=${hasta}` : null, volver ? `volver=${volver}` : null].filter(Boolean).join('&');
}

/**
 * DL-147: el retorno de la página que se está mirando cuando hay que volver a entrar: su ruta y, de su dirección, solo el
 * identificador, la vista y el período, validados por `destinoSeguro`. Si así no da un destino propio, el que pidió la
 * página. Los parámetros que no se conservan (un filtro, una métrica) se pierden: volver es a la misma vista, no al mismo
 * estado de cada control.
 */
export function retornoDeLaPagina(ruta: string, busqueda: string, pedido: string): string {
  const limpia = ruta.length > 1 ? ruta.replace(/\/+$/, '') : ruta;
  const p = new URLSearchParams(busqueda);
  // En la versión nueva cada lista abre lo suyo con su nombre (`plantilla`, `persona`); en las otras rutas esos nombres quieren decir otra cosa.
  const elSuyo = limpia.startsWith('/nuevo/') ? PARAMETRO_DEL_ID[limpia] : undefined;
  const nombres = new Set(['id', 'receta', ...(elSuyo ? [elSuyo] : []), ...(limpia === '/nuevo/plantillas' ? ['be'] : []), 'vista', 'p', 'desde', 'hasta']);
  const partes = [...nombres].filter((n) => p.has(n)).map((n) => `${n}=${p.get(n)}`);
  const seguro = destinoSeguro(partes.length > 0 ? `${limpia}?${partes.join('&')}` : limpia);
  return seguro !== INICIO_DE_LA_PERSONA || limpia === INICIO_DE_LA_PERSONA ? seguro : pedido;
}

/**
 * El inicio de quien tiene sesión (DL-025; pedido de Dirección del 2026-10-17): el profesional entra a su espacio, y el
 * resto, desde DL-211 (2026-12-02), a su Inicio (`/account/home`), no a Cuenta. Es adonde lleva el login sin un retorno
 * pedido, el registro con Google y la portada con la sesión abierta. La capacidad la informa la API (ACC-05) y solo elige
 * la página: no autoriza nada, porque `/pro` vuelve a preguntar. Sin la respuesta de la API (`null`), el Inicio, que
 * reintenta cada lectura y ofrece el espacio profesional cuando la API lo informa.
 */
export function inicioPropio(capacidades: readonly string[] | null): '/pro' | typeof INICIO_DE_LA_PERSONA {
  return capacidades?.includes('PROFESSIONAL_WORKSPACE') ? '/pro' : INICIO_DE_LA_PERSONA;
}

/**
 * DL-218 (Elián, 2026-12-03): adónde va quien acaba de entrar. Una cuenta nueva, desde una sesión nueva en la compu, cayó
 * en `/pro` con «No encontramos un recurso disponible»: el retorno (`volver=/pro`) había quedado de la sesión anterior, de
 * otra cuenta, y se seguía sin mirar la cuenta que entró. Ahora:
 * - **sin retorno,** el inicio propio (`inicioPropio`);
 * - **con un retorno del espacio profesional** (`/pro…` o, en la versión nueva, `/nuevo…`), solo si la API le informa el
 *   espacio a esta cuenta; si no, su Inicio de persona, que muestra arriba su pedido para ser profesional si lo tiene
 *   (o su Cuenta, si iba a «Tu cuenta»: `inicioSinEspacio`);
 * - **con otro retorno propio,** ese (`destinoSeguro`).
 * Sin la respuesta de la API (`null`), un retorno de `/pro` tampoco se sigue: el Inicio reintenta.
 */
export function destinoAlEntrar(volver: string | null, capacidades: readonly string[] | null): string {
  if (!volver) return inicioPropio(capacidades);
  const destino = destinoSeguro(volver);
  if (esDelEspacioProfesional(destino) && !capacidades?.includes('PROFESSIONAL_WORKSPACE')) return inicioSinEspacio(destino);
  return destino;
}

/** Si una ruta (con o sin parámetros) es del espacio profesional: la versión de siempre o la nueva. */
export const esDelEspacioProfesional = (ruta: string): boolean => ['/pro', '/nuevo'].some((raiz) => ruta === raiz || ruta.startsWith(`${raiz}/`) || ruta.startsWith(`${raiz}?`));
