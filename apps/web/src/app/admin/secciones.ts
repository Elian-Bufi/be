/**
 * Las secciones de la consola de Administración, en un solo lugar: la navegación de la barra (`navegacion-administrativa.tsx`),
 * lo pendiente del inicio y sus pruebas leen esta lista. Sin React, para probarla sin dibujar nada.
 *
 * Por qué existe (Dirección, 30/11): todas las pantallas de la API administrativa estaban, pero tapadas en el menú
 * «Cuenta», y solo con el segundo factor vigente; sin él, el menú no mostraba nada ni decía por qué. Ahora se ven siempre
 * con la sesión abierta, agrupadas, y sin el segundo factor se ven pero no se abren.
 *
 * Mostrar u ocultar una sección no autoriza nada: la API exige la sesión administrativa, el rol y el segundo factor en cada
 * operación (`sesion-administrativa.guard.ts`), y la puerta de cada pantalla (`puerta.tsx`) no muestra un dato antes.
 */
import {
  COPY_ADMINISTRACION,
  COPY_EJERCICIOS_EN_ADMINISTRACION,
  COPY_INCIDENCIAS,
  COPY_PEDIDOS_PARA_SER_PROFESIONAL,
  COPY_PLANTILLAS_DE_BE_EN_ADMINISTRACION,
  COPY_RECETARIO,
  COPY_RESTABLECER_SEGUNDO_FACTOR,
  COPY_CATALOGO_DE_ALIMENTOS_EN_ADMINISTRACION,
  type NombreDeIcono,
} from '@be/domain';

const C = COPY_ADMINISTRACION.consola;

/** El ancla de «Incorporar un profesional» en el inicio: el formulario se abre al llegar con ella. */
export const ID_DE_INCORPORAR = 'incorporar';

/** DL-210: el ancla de «Pedidos para ser profesional» en el inicio, encima de la lista de profesionales. */
export const ID_DE_PEDIDOS_PROFESIONALES = 'pedidos-para-ser-profesional';

/** El ancla del paso del segundo factor que muestra la puerta (el código, la configuración o los códigos por guardar). */
export const ID_DEL_PASO_DEL_ACCESO = 'paso-del-acceso';

export type ClaveDeSeccion =
  | 'recuperar'
  | 'segundo-factor'
  | 'pedidos'
  | 'incidencias'
  | 'profesionales'
  | 'pedidos-profesionales'
  | 'incorporar'
  | 'alimentos'
  | 'recetario'
  | 'plantillas'
  | 'ejercicios'
  | 'seguridad';
export type ClaveDeGrupo = 'personas' | 'profesionales' | 'catalogo' | 'acceso';

export interface SeccionAdministrativa {
  readonly clave: ClaveDeSeccion;
  /** Adónde lleva. Con `#`, a una parte de una pantalla. */
  readonly href: string;
  readonly texto: string;
  /** Una línea que dice qué se hace ahí, debajo del nombre. */
  readonly nota: string;
  readonly icono: NombreDeIcono;
  /** Otras rutas que son parte de la sección: la ficha de un profesional es de «Profesionales». */
  readonly tambien?: readonly string[];
}

export interface GrupoAdministrativo {
  readonly clave: ClaveDeGrupo;
  readonly titulo: string;
  readonly secciones: readonly SeccionAdministrativa[];
}

/** Los textos de la navegación que no son de una pantalla. Los nombres y las notas salen de cada pantalla cuando los tiene. */
export const COPY_NAVEGACION_ADMINISTRATIVA = {
  grupos: { personas: 'Personas y acceso', profesionales: 'Profesionales', catalogo: 'Catálogo de BE', acceso: 'Tu acceso' } as const satisfies Record<ClaveDeGrupo, string>,
  /** El botón de la navegación plegada (en angosto). */
  secciones: 'Secciones',
  /** Sin el segundo factor vigente: las secciones se ven, pero no se abren. */
  cerrada: 'Las secciones se abren cuando completás el segundo factor.',
  irAlPaso: 'Ir al paso',
  /** Lo que oye el lector de pantalla en una sección que todavía no se abre. */
  seAbreConElSegundoFactor: 'se abre cuando completes el segundo factor',
} as const;

const N = COPY_NAVEGACION_ADMINISTRATIVA;

/**
 * Los cuatro grupos, en el orden en que se atienden. `conRestablecimiento`: si se ofrece restablecer el segundo factor de un
 * profesional, que hoy no (DL-177: el profesional no usa el autenticador; `SEGUNDO_FACTOR_DEL_PROFESIONAL_EXIGIDO`). La
 * pantalla de `/admin/access` sigue la misma regla.
 */
export function gruposDeAdministracion(conRestablecimiento: boolean): readonly GrupoAdministrativo[] {
  const personas: SeccionAdministrativa[] = [
    { clave: 'recuperar', href: '/admin/access', texto: 'Recuperar el acceso', nota: 'Un código de un solo uso para una persona', icono: 'acceso' },
    ...(conRestablecimiento
      ? [{ clave: 'segundo-factor', href: '/admin/access#rsf-titulo', texto: COPY_RESTABLECER_SEGUNDO_FACTOR.titulo, nota: 'Cuando perdió el autenticador y los códigos', icono: 'repetir' } as const]
      : []),
    { clave: 'pedidos', href: '/admin/rights', texto: 'Pedidos de derechos', nota: 'Acceso, rectificación y supresión', icono: 'solicitud' },
    { clave: 'incidencias', href: '/admin/incidents', texto: COPY_INCIDENCIAS.administracion.titulo, nota: 'Lo que avisaron sobre el acceso, los datos o la app', icono: 'aviso' },
  ];
  return [
    { clave: 'personas', titulo: N.grupos.personas, secciones: personas },
    {
      clave: 'profesionales',
      titulo: N.grupos.profesionales,
      secciones: [
        { clave: 'profesionales', href: '/admin', texto: COPY_ADMINISTRACION.lista.titulo, nota: 'La lista, con su situación en cada área', icono: 'asesorados', tambien: ['/admin/professional'] },
        // DL-210: lo que pidieron las cuentas desde «¿Sos profesional?», para incorporarlas o no habilitarlas.
        { clave: 'pedidos-profesionales', href: `/admin#${ID_DE_PEDIDOS_PROFESIONALES}`, texto: COPY_PEDIDOS_PARA_SER_PROFESIONAL.titulo, nota: 'Las cuentas que pidieron entrar como profesional', icono: 'solicitud' },
        { clave: 'incorporar', href: `/admin#${ID_DE_INCORPORAR}`, texto: COPY_ADMINISTRACION.incorporacion.abrir, nota: 'Sobre una cuenta que ya existe', icono: 'mas' },
      ],
    },
    {
      clave: 'catalogo',
      titulo: N.grupos.catalogo,
      secciones: [
        { clave: 'alimentos', href: '/admin/foods', texto: COPY_CATALOGO_DE_ALIMENTOS_EN_ADMINISTRACION.menu, nota: COPY_CATALOGO_DE_ALIMENTOS_EN_ADMINISTRACION.menuNota, icono: 'alimento' },
        { clave: 'recetario', href: '/admin/recipes', texto: COPY_RECETARIO.recetarioDeBe, nota: 'Crear, editar y dar de baja las recetas; sumar las propuestas', icono: 'receta' },
        { clave: 'plantillas', href: '/admin/training-templates', texto: COPY_PLANTILLAS_DE_BE_EN_ADMINISTRACION.menu, nota: COPY_PLANTILLAS_DE_BE_EN_ADMINISTRACION.menuNota, icono: 'plantillas' },
        // DL-207: el catálogo de ejercicios de todos (alta, cambios y baja).
        { clave: 'ejercicios', href: '/admin/exercises', texto: COPY_EJERCICIOS_EN_ADMINISTRACION.menu, nota: COPY_EJERCICIOS_EN_ADMINISTRACION.menuNota, icono: 'entrenamiento' },
      ],
    },
    {
      clave: 'acceso',
      titulo: N.grupos.acceso,
      secciones: [{ clave: 'seguridad', href: '/admin/security', texto: C.seguridad, nota: C.opcionSeguridadNota, icono: 'candado' }],
    },
  ];
}

/** El camino de una sección, sin la parte de después de `#`. */
const caminoDe = (href: string): string => href.split('#')[0] ?? href;

/**
 * La sección en la que se está y cómo: `page` si es su pantalla; `location` si se está adentro de ella (la ficha de un
 * profesional es de «Profesionales»). Una sección con `#` es una parte de otra pantalla: nunca es la actual.
 */
export function seccionActual(grupos: readonly GrupoAdministrativo[], ruta: string): { readonly clave: ClaveDeSeccion; readonly grupo: ClaveDeGrupo; readonly como: 'page' | 'location' } | null {
  const limpia = ruta.replace(/\/$/, '') || '/';
  for (const g of grupos) {
    for (const s of g.secciones) {
      if (s.href.includes('#')) continue;
      if (caminoDe(s.href) === limpia) return { clave: s.clave, grupo: g.clave, como: 'page' };
      if ((s.tambien ?? []).some((t) => limpia === t || limpia.startsWith(`${t}/`))) return { clave: s.clave, grupo: g.clave, como: 'location' };
    }
  }
  return null;
}

/** Si las secciones se pueden abrir: solo con el segundo factor vigente, como lo dijo la API. */
export const seccionesAbiertas = (estadoDelSegundoFactor: string | null | undefined): boolean => estadoDelSegundoFactor === 'VERIFIED';

// ─── Los pedidos para ser profesional, desde la navegación o desde su tarjeta (DL-210) ─────────────

const EVENTO_DE_IR_A_PEDIDOS = 'be-admin-pedidos-profesionales';

/**
 * Ir a «Pedidos para ser profesional» del inicio: desde otra pantalla, la sección lo ve al montarse por la dirección
 * (`#pedidos-para-ser-profesional`); en el inicio, el aviso la lleva a la vista en el momento (la misma dirección no
 * vuelve a montar nada).
 */
export function irAPedidosProfesionales(): void {
  window.dispatchEvent(new Event(EVENTO_DE_IR_A_PEDIDOS));
}

/** Si se llegó con la dirección de la sección. */
export const llegoAPedidosProfesionales = (): boolean => window.location.hash === `#${ID_DE_PEDIDOS_PROFESIONALES}`;

/** Escucha los pedidos de ir a la sección mientras el inicio está a la vista. Devuelve cómo dejar de escuchar. */
export function alIrAPedidosProfesionales(hacer: () => void): () => void {
  window.addEventListener(EVENTO_DE_IR_A_PEDIDOS, hacer);
  return () => window.removeEventListener(EVENTO_DE_IR_A_PEDIDOS, hacer);
}

const EVENTO_DE_PEDIDOS_CAMBIADOS = 'be-admin-pedidos-profesionales-cambiados';

/** Un pedido se resolvió en la sección: la tarjeta de «Lo que espera una acción» vuelve a contar. */
export function avisarQueCambiaronLosPedidos(): void {
  window.dispatchEvent(new Event(EVENTO_DE_PEDIDOS_CAMBIADOS));
}

export function alCambiarLosPedidosProfesionales(hacer: () => void): () => void {
  window.addEventListener(EVENTO_DE_PEDIDOS_CAMBIADOS, hacer);
  return () => window.removeEventListener(EVENTO_DE_PEDIDOS_CAMBIADOS, hacer);
}

// ─── Incorporar desde la navegación ───────────────────────────────────────────────────────────────

const EVENTO_DE_INCORPORAR = 'be-admin-incorporar';
let incorporarPedido = false;

/**
 * «Incorporar un profesional» desde la barra. Desde otra pantalla, el inicio lo toma al montarse; en el inicio, el aviso
 * lo abre en el momento (ir a la misma dirección con otra `#` no vuelve a montar nada).
 */
export function pedirIncorporar(): void {
  incorporarPedido = true;
  window.dispatchEvent(new Event(EVENTO_DE_INCORPORAR));
}

/** Si hay un pedido de incorporar (de la barra o de la dirección), y lo da por atendido. */
export function tomarElPedidoDeIncorporar(): boolean {
  const habia = incorporarPedido || window.location.hash === `#${ID_DE_INCORPORAR}`;
  incorporarPedido = false;
  return habia;
}

/** Escucha los pedidos de incorporar mientras el inicio está a la vista. Devuelve cómo dejar de escuchar. */
export function alPedirIncorporar(hacer: () => void): () => void {
  const alAviso = () => {
    if (tomarElPedidoDeIncorporar()) hacer();
  };
  window.addEventListener(EVENTO_DE_INCORPORAR, alAviso);
  return () => window.removeEventListener(EVENTO_DE_INCORPORAR, alAviso);
}
