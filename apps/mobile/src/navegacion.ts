/**
 * Navegación del APK por estado, sin librería de rutas: cada pantalla es un valor de `Ruta` (App.tsx la dibuja).
 * «Atrás» (botón de Android o el de la cabecera) nunca cierra la sesión.
 *
 * **Barra y cabecera (DL-117, decisión de Dirección del 2026-10-04; DL-166, 2026-11-07).** La barra inferior lleva a cinco
 * raíces: Inicio, Nutrición, Entrenamiento, Evolución y Perfil. Desde DL-166 (PV-1), Perfil reemplaza a «Información» y
 * absorbe Cuenta (antes detrás del avatar) y el menú de la cabecera: lo de la persona queda en un solo lugar.
 *
 * **El origen.** Un detalle recuerda de dónde se abrió (`desde`: la ruta anterior entera), y «Atrás» vuelve ahí. Así, el
 * mismo detalle abierto desde Inicio vuelve a Inicio, y abierto desde su módulo vuelve al módulo. Lo decide `navegar()`,
 * una función pura:
 * - una raíz no tiene origen: la barra reinicia la cadena;
 * - ir a un detalle lo abre con `desde` igual a la pantalla actual;
 * - «reemplazar» hereda el origen de la pantalla actual (un borrador registrado pasa a ser su ejecución);
 * - ir a una pantalla que ya está en la cadena vuelve a ella, sin duplicarla;
 * - la cadena tiene un tope (`TOPE_DEL_ORIGEN`).
 *
 * **Módulo, pestaña y barra son tres cosas.** `moduloDe` dice a qué módulo pertenece una pantalla; `pestanaActiva`, qué
 * destino de la barra se resalta (Novedades, que se abre desde la campana, no resalta ninguno); la barra se ve con sesión.
 */
import { CODIGOS_DE_SESION_NO_VALIDA, type Resultado, type SecretoDeInvitacionRequest, type SesionDeOcurrencia } from '@be/domain';
import { useCallback, useState } from 'react';

/** Las vistas de «Mi evolución», sus pestañas. */
export type VistaDeEvolucion = 'ultima' | 'comparar' | 'evolucion';

export type Ruta =
  | { readonly nombre: 'bienvenida'; readonly aviso?: string }
  | { readonly nombre: 'registro' }
  // `alEntrar`: adónde lleva iniciar sesión cuando no es Inicio (por ahora, solo de vuelta a Cerrar mi cuenta).
  /** `correo`: el de la cuenta recién creada, para no escribirlo otra vez. */
  | { readonly nombre: 'login'; readonly aviso?: string; readonly alEntrar?: 'cuenta'; readonly correo?: string }
  // UF-03 (DL-169): recuperar el acceso con un código, desde Iniciar sesión. Pública, como el login.
  | { readonly nombre: 'recuperar-el-acceso' }
  // Las cinco raíces de la barra. Algunas aceptan un pedido de una sola vez: abrir la acción de registrar, o una vista y
  // una medida de «Mi evolución».
  | { readonly nombre: 'inicio' }
  // Desde Inicio, «registrar» lleva la comida de la ficha que se tocó (DL-170, AV2-14): Nutrición abre en esa comida.
  | { readonly nombre: 'hoy'; readonly accion?: 'registrar'; readonly comida?: string }
  | { readonly nombre: 'entrenamiento' }
  | { readonly nombre: 'mi-evolucion'; readonly vista?: VistaDeEvolucion; readonly metrica?: string }
  // DL-166 (PV-1): Perfil, el quinto destino.
  | { readonly nombre: 'perfil' }
  // Los detalles: recuerdan de dónde se abrieron.
  // «Formularios y pedidos» (la bandeja de antes, «Información»), desde Perfil y desde Inicio.
  | { readonly nombre: 'mis-solicitudes'; readonly desde?: Ruta }
  // Lo que era Cuenta, por partes, desde los ajustes de Perfil: Mis datos, Avisos, Sesión y este teléfono, y Cerrar mi
  // cuenta. Sin `seccion`, Mis datos.
  | { readonly nombre: 'cuenta'; readonly seccion?: SeccionDeCuenta; readonly desde?: Ruta }
  // DL-166 (PV-3): «Quién ve qué», de solo lectura, desde Perfil.
  | { readonly nombre: 'quien-ve-que'; readonly desde?: Ruta }
  // WP-NOVEDADES-Y-AVISOS (DL-133): el centro de novedades, desde la campana de la cabecera o al tocar un aviso.
  | { readonly nombre: 'novedades'; readonly desde?: Ruta }
  // REV-A (DL-134): las revisiones propias de un área, y una revisión.
  | { readonly nombre: 'revisiones'; readonly area: 'NUTRICION' | 'ENTRENAMIENTO'; readonly desde?: Ruta }
  | { readonly nombre: 'revision'; readonly area: 'NUTRICION' | 'ENTRENAMIENTO'; readonly id: string; readonly desde?: Ruta }
  | { readonly nombre: 'vinculos'; readonly desde?: Ruta }
  // WP-NOTAS-DE-COORDINACION (DL-140): las notas que tus profesionales se escriben entre ellos sobre vos, desde Cuenta y
  // desde Vínculos.
  | { readonly nombre: 'notas-de-coordinacion'; readonly desde?: Ruta }
  // WP-INVITACION (DL-136): la invitación de un profesional, desde su enlace o desde «Tengo un código».
  | { readonly nombre: 'invitacion'; readonly secreto?: SecretoDeInvitacionRequest; readonly desde?: Ruta }
  | { readonly nombre: 'vinculo'; readonly id: string; readonly desde?: Ruta }
  // WP-COMPARTIR (DL-176): la pantalla única de consentimiento; `recienAceptado`, si se llegó aceptando el vínculo. DL-243:
  // con `vinculoIds` (de 2 a 3, del mismo profesional, el primero es `vinculoId`), la de todos los componentes aceptados con
  // una invitación de varias áreas.
  | { readonly nombre: 'consentimiento'; readonly vinculoId: string; readonly vinculoIds?: readonly string[]; readonly recienAceptado?: boolean; readonly desde?: Ruta }
  // WP-COMPARTIR (DL-176): «Compartir todo con tus profesionales», desde la tarjeta única de Inicio.
  | { readonly nombre: 'compartir-todo'; readonly desde?: Ruta }
  | { readonly nombre: 'privacidad'; readonly desde?: Ruta }
  // UF-06 de WP-USO-FINAL (DL-169): «Tus datos», descargar lo propio y pedir el acceso, la rectificación o la supresión.
  | { readonly nombre: 'tus-datos'; readonly desde?: Ruta }
  // UF-07 (DL-169): «Ayuda y contacto», el canal de ayuda leído de la API.
  | { readonly nombre: 'ayuda-y-contacto'; readonly desde?: Ruta }
  // «Aprender», de la versión nueva: la lista, un tema o una lección. La de siempre no la ofrece.
  | { readonly nombre: 'aprender'; readonly tema?: string; readonly leccion?: string; readonly desde?: Ruta }
  // `compras`: «Tu lista de compras», que sale de este plan. Es de la versión nueva; la de siempre muestra el plan.
  | { readonly nombre: 'plan-actual'; readonly compras?: boolean; readonly desde?: Ruta }
  | { readonly nombre: 'registros-nutricionales'; readonly desde?: Ruta }
  | { readonly nombre: 'registro-nutricional'; readonly id: string; readonly desde?: Ruta }
  // WP-NUTRICION-RECETAS: el detalle de una opción de una comida (`id` es la opción). Con `registroId`, completa o
  // corrige las cantidades de ese registro; sin él, registra.
  | { readonly nombre: 'opcion-de-comida'; readonly id: string; readonly comidaId?: string; readonly registroId?: string; readonly desde?: Ruta }
  // «Comí algo diferente», con el contexto de la comida y del día que se estaba viendo en Hoy.
  | {
      readonly nombre: 'comida-diferente';
      readonly comidaId: string;
      readonly comida: string;
      readonly fecha: string;
      readonly planId: string;
      readonly diaTipoId: string;
      readonly desde?: Ruta;
    }
  | { readonly nombre: 'historial-de-entrenamiento'; readonly desde?: Ruta }
  | { readonly nombre: 'plan-de-entrenamiento'; readonly id: string; readonly desde?: Ruta }
  | { readonly nombre: 'mi-solicitud'; readonly id: string; readonly desde?: Ruta }
  // WP-FORMULARIOS-RONDA-2 (FR-10; DL-165 D-9): «Mis hábitos», desde Información y desde la tarjeta de Inicio.
  | { readonly nombre: 'mis-habitos'; readonly desde?: Ruta }
  // DL-209: «Tus últimos 14 días» del registro diario (pasos, peso y sueño), desde la tarjeta «Hoy» de Inicio.
  | { readonly nombre: 'mi-registro-diario'; readonly desde?: Ruta }
  // DL-235 (ratificada por Dirección el 2026-12-10): «Fotos de chequeo», desde «Mi evolución». Solo con la función prendida en la API.
  | { readonly nombre: 'fotos-de-chequeo'; readonly desde?: Ruta }
  // WP-ENTRENAMIENTO-SERIES: la sesión enfocada. `sesion` es la de «Hoy» (API-TRN-14), que se muestra mientras llega
  // API-SER-02; `modo` dice si lleva cronómetros (hoy) o no (otro día: el pasado no se cronometra).
  | {
      readonly nombre: 'sesion-de-entrenamiento';
      readonly draftId: string;
      readonly sesion?: SesionDeOcurrencia;
      readonly fecha: string;
      readonly occurrenceId?: string;
      readonly modo?: 'en-vivo' | 'otro-dia';
      readonly etiqueta?: string;
      readonly desde?: Ruta;
    }
  // DL-198: `esfuerzo`, de una sola vez como el aviso: la sesión recién registrada pregunta el esfuerzo (con los minutos del
  // cronómetro, si los hay). Al volver a esta pantalla ya no viene: se pregunta una vez.
  | { readonly nombre: 'ejecucion-de-entrenamiento'; readonly id: string; readonly aviso?: string; readonly esfuerzo?: { readonly minutos: number | null }; readonly desde?: Ruta }
  // PA-04: la corrección de una sesión registrada, en su pantalla. Se abre desde el detalle y vuelve a él.
  | { readonly nombre: 'corregir-ejecucion'; readonly id: string; readonly desde?: Ruta }
  // PA-03 (DL-160, DL-161): «Ya la hice», el registro rápido de una sesión del plan, por pasos y sin cronómetros. Con la
  // barra inferior a la vista: no es la sesión enfocada.
  | {
      readonly nombre: 'registro-rapido';
      readonly occurrenceId: string;
      readonly fecha: string;
      readonly etiqueta: string;
      readonly sessionId: string;
      readonly planId: string;
      readonly desde?: Ruta;
    };

/** Las partes de lo que era Cuenta, cada una con su pantalla desde los ajustes de Perfil (DL-166). */
export type SeccionDeCuenta = 'datos' | 'avisos' | 'sesion' | 'cierre';

/** Por qué termina la sesión en el APK; cada motivo tiene su aviso en App.tsx. */
export type Salida = 'sesion-cerrada' | 'sesiones-cerradas' | 'sesion-no-valida' | 'sesion-vencida' | 'reautenticar' | 'cierre-registrado';

/** Cómo se navega: ir (el destino recuerda de dónde se abrió) o reemplazar (hereda el origen de la pantalla actual). */
export type ModoDeNavegacion = 'ir' | 'reemplazar';

/** La firma que reciben las pantallas para navegar. */
export type Ir = (destino: Ruta, modo?: ModoDeNavegacion) => void;

/** Pantallas que necesitan una sesión en memoria. */
export function requiereSesion(ruta: Ruta): boolean {
  return ruta.nombre !== 'bienvenida' && ruta.nombre !== 'registro' && ruta.nombre !== 'login' && ruta.nombre !== 'recuperar-el-acceso';
}

// ─── La barra inferior: cinco raíces (DL-117; DL-166) ───────────────────────────────────────────

/** Los destinos de la barra. */
export type Zona = 'inicio' | 'nutricion' | 'entrenamiento' | 'evolucion' | 'perfil';

/** El módulo de una pantalla: un destino de la barra, o la campana de la cabecera (Novedades), que no es un destino. */
export type Modulo = Zona | 'novedades';

/** Los cinco destinos, en el orden de la barra, con su texto y la raíz que abre cada uno. */
export const ZONAS: readonly { readonly zona: Zona; readonly texto: string; readonly ruta: Ruta }[] = [
  { zona: 'inicio', texto: 'Inicio', ruta: { nombre: 'inicio' } },
  { zona: 'nutricion', texto: 'Nutrición', ruta: { nombre: 'hoy' } },
  { zona: 'entrenamiento', texto: 'Entrenamiento', ruta: { nombre: 'entrenamiento' } },
  { zona: 'evolucion', texto: 'Evolución', ruta: { nombre: 'mi-evolucion' } },
  { zona: 'perfil', texto: 'Perfil', ruta: { nombre: 'perfil' } },
];

/** Donde abre la APK al iniciar sesión o al recuperar una sesión guardada válida, y adonde vuelven las otras raíces. */
export const INICIO: Ruta = { nombre: 'inicio' };

/**
 * La pantalla que abre al iniciar sesión desde `login`: Inicio, salvo que Cerrar mi cuenta haya pedido volver a entrar
 * para confirmar el cierre (reautenticación): entonces vuelve a Cerrar mi cuenta, el ajuste que se estaba usando (AV-03).
 */
export function alIniciarSesion(login: Ruta): Ruta {
  return login.nombre === 'login' && login.alEntrar === 'cuenta' ? { nombre: 'cuenta', seccion: 'cierre' } : INICIO;
}

/** Si la pantalla es una raíz: la abre la barra, no tiene origen y no lleva volver en la cabecera. */
export function esRaiz(ruta: Ruta): boolean {
  return ZONAS.some((z) => z.ruta.nombre === ruta.nombre);
}

/**
 * Las pantallas que no muestran la barra inferior. Ninguna desde PA-02 (Dirección del 2026-11-02): la sesión de
 * entrenamiento ya no la oculta (WP-ENTRENAMIENTO-SERIES §7.2 decía «sin barra inferior»). Salir es seguro: lo escrito y
 * lo registrado quedan guardados en el teléfono (PA-01), y la pestaña Entrenamiento marca la sesión en curso.
 */
export function sinBarraInferior(_ruta: Ruta): boolean {
  return false;
}

/** Si una raíz trae un pedido de una sola vez (una acción, una vista, una medida): abre arriba, no donde se la dejó. */
export function traePedido(ruta: Ruta): boolean {
  return (ruta.nombre === 'hoy' && ruta.accion !== undefined) || (ruta.nombre === 'mi-evolucion' && (ruta.vista !== undefined || ruta.metrica !== undefined));
}

/** El módulo de una pantalla. `null` fuera de la sesión (Bienvenida, registro, login). */
export function moduloDe(ruta: Ruta): Modulo | null {
  switch (ruta.nombre) {
    case 'inicio':
    case 'mi-registro-diario':
      return 'inicio';
    case 'hoy':
    case 'plan-actual':
    case 'registros-nutricionales':
    case 'registro-nutricional':
    case 'opcion-de-comida':
    case 'comida-diferente':
      return 'nutricion';
    case 'entrenamiento':
    case 'historial-de-entrenamiento':
    case 'plan-de-entrenamiento':
    case 'sesion-de-entrenamiento':
    case 'ejecucion-de-entrenamiento':
    case 'corregir-ejecucion':
    case 'registro-rapido':
      return 'entrenamiento';
    case 'mi-evolucion':
    case 'fotos-de-chequeo':
      return 'evolucion';
    case 'revisiones':
    case 'revision':
      return ruta.area === 'NUTRICION' ? 'nutricion' : 'entrenamiento';
    case 'perfil':
    case 'mis-solicitudes':
    case 'mi-solicitud':
    case 'mis-habitos':
    case 'cuenta':
    case 'quien-ve-que':
    case 'vinculos':
    case 'notas-de-coordinacion':
    case 'vinculo':
    case 'invitacion':
    case 'consentimiento':
    case 'compartir-todo':
    case 'privacidad':
    case 'tus-datos':
    case 'ayuda-y-contacto':
    case 'aprender':
      return 'perfil';
    case 'novedades':
      return 'novedades';
    case 'bienvenida':
    case 'registro':
    case 'login':
    case 'recuperar-el-acceso':
      return null;
    default: {
      // Una pantalla nueva sin módulo no compila: la barra tiene que saber qué resaltar.
      const sinModulo: never = ruta;
      return sinModulo;
    }
  }
}

/** De dónde se abrió una pantalla, si lo recuerda. */
export function desdeDe(ruta: Ruta): Ruta | undefined {
  return 'desde' in ruta ? ruta.desde : undefined;
}

/** La raíz donde empieza la cadena de origen de una pantalla (ella misma si es raíz), o `null` si la cadena no llega. */
export function raizDelOrigen(ruta: Ruta): Ruta | null {
  let r: Ruta | undefined = ruta;
  for (let i = 0; r && i <= TOPE_DEL_ORIGEN + 1; i++) {
    if (esRaiz(r)) return r;
    r = desdeDe(r);
  }
  return null;
}

const ZONA_DE_LA_RAIZ: Readonly<Record<string, Zona>> = Object.fromEntries(ZONAS.map((z) => [z.ruta.nombre, z.zona]));

/**
 * El destino que la barra resalta: la raíz donde empezó el camino hasta esta pantalla, o su módulo si no lo recuerda.
 * Novedades no resalta ninguno: se abre desde la campana y no es un destino. DL-214 (E04): la sesión de entrenamiento
 * resalta siempre Entrenamiento, aunque se haya abierto desde Inicio: es «lo que está sonando» de esa pestaña. «Atrás»
 * sigue volviendo a donde se abrió.
 */
export function pestanaActiva(ruta: Ruta): Zona | null {
  const modulo = moduloDe(ruta);
  if (modulo === null || modulo === 'novedades') return null;
  if (ruta.nombre === 'sesion-de-entrenamiento') return 'entrenamiento';
  const raiz = raizDelOrigen(ruta);
  return raiz ? (ZONA_DE_LA_RAIZ[raiz.nombre] ?? modulo) : modulo;
}

/** La sesión en curso en este teléfono, en la forma que necesita la barra (`EnCurso` de `sesion-en-curso.ts`). */
export interface SesionQueSuena {
  readonly draftId: string;
  readonly occurrenceId: string;
  readonly fecha: string;
  readonly etiqueta: string;
}

/**
 * Adónde lleva tocar un destino de la barra (DL-214, crítica E04 de la 0.33). Con un entrenamiento en curso en este
 * teléfono, Entrenamiento lleva a la sesión, como un reproductor que sigue sonando: ir a Inicio y volver no saca de la
 * rutina. Desde la raíz Entrenamiento (a la que se llega con «Atrás» desde la sesión), el toque sigue siendo el de
 * siempre: así se puede mirar el Plan o el Historial con la sesión abierta. Una sesión que corre en otro dispositivo (solo
 * la informa la API) no cuenta: la raíz ya ofrece «Continuar».
 */
export function destinoDeLaZona(zona: Zona, enCurso: SesionQueSuena | null, actual: Ruta): Ruta {
  const raiz = ZONAS.find((z) => z.zona === zona)?.ruta ?? INICIO;
  if (zona !== 'entrenamiento' || !enCurso || actual.nombre === 'entrenamiento') return raiz;
  return {
    nombre: 'sesion-de-entrenamiento',
    draftId: enCurso.draftId,
    occurrenceId: enCurso.occurrenceId,
    fecha: enCurso.fecha,
    modo: 'en-vivo',
    etiqueta: enCurso.etiqueta,
    desde: { nombre: 'entrenamiento' },
  };
}

/** La pantalla madre de siempre, para un detalle que no recuerda de dónde se abrió. */
function madre(ruta: Ruta): Ruta | null {
  switch (ruta.nombre) {
    case 'registro':
    case 'login':
      return { nombre: 'bienvenida' };
    case 'recuperar-el-acceso':
      return { nombre: 'login' };
    case 'bienvenida':
    case 'inicio':
      return null;
    // Desde las otras raíces, y desde Novedades sin origen, «atrás» vuelve a Inicio.
    case 'hoy':
    case 'entrenamiento':
    case 'mi-evolucion':
    case 'perfil':
    case 'novedades':
    case 'mi-registro-diario':
      return INICIO;
    // Lo de la persona vuelve a Perfil (DL-166).
    case 'mis-solicitudes':
    case 'cuenta':
    case 'quien-ve-que':
    case 'vinculos':
    case 'notas-de-coordinacion':
    case 'privacidad':
    case 'tus-datos':
    case 'ayuda-y-contacto':
    case 'aprender':
    case 'mis-habitos':
      return { nombre: 'perfil' };
    case 'historial-de-entrenamiento':
      return { nombre: 'entrenamiento' };
    case 'fotos-de-chequeo':
      return { nombre: 'mi-evolucion' };
    case 'plan-de-entrenamiento':
      return { nombre: 'historial-de-entrenamiento' };
    case 'mi-solicitud':
      return { nombre: 'mis-solicitudes' };
    case 'sesion-de-entrenamiento':
    case 'ejecucion-de-entrenamiento':
    case 'registro-rapido':
      return { nombre: 'entrenamiento' };
    case 'corregir-ejecucion':
      return { nombre: 'ejecucion-de-entrenamiento', id: ruta.id };
    case 'plan-actual':
    case 'registros-nutricionales':
    case 'opcion-de-comida':
    case 'comida-diferente':
      return { nombre: 'hoy' };
    case 'registro-nutricional':
      return { nombre: 'registros-nutricionales' };
    case 'revisiones':
      return ruta.area === 'NUTRICION' ? { nombre: 'plan-actual' } : { nombre: 'entrenamiento' };
    case 'revision':
      return { nombre: 'revisiones', area: ruta.area };
    case 'vinculo':
    case 'invitacion':
      return { nombre: 'vinculos' };
    case 'consentimiento':
      // DL-243: la de varios componentes vuelve a Vínculos, donde están todos.
      return ruta.vinculoIds && ruta.vinculoIds.length > 1 ? { nombre: 'vinculos' } : { nombre: 'vinculo', id: ruta.vinculoId };
    case 'compartir-todo':
      return { nombre: 'quien-ve-que' };
    default: {
      const sinMadre: never = ruta;
      return sinMadre;
    }
  }
}

/**
 * La pantalla a la que vuelve «Atrás»: la de origen, si la recuerda; si no, la madre de siempre. `null`: no hay, y el
 * botón de Android queda en manos del sistema, que sale de la app. Pasa en Bienvenida y en Inicio.
 */
export function anterior(ruta: Ruta): Ruta | null {
  return desdeDe(ruta) ?? madre(ruta);
}

/** Cuántos niveles de origen se recuerdan, como mucho. Más atrás, cada pantalla vuelve a su madre de siempre. */
export const TOPE_DEL_ORIGEN = 6;

/** El identificador de una pantalla con datos propios, para saber si dos rutas son la misma pantalla. */
function identificador(ruta: Ruta): string | null {
  if ('id' in ruta) return ruta.id;
  if ('vinculoId' in ruta) return ruta.vinculoIds && ruta.vinculoIds.length > 1 ? ruta.vinculoIds.join(',') : ruta.vinculoId;
  if ('draftId' in ruta) return ruta.draftId;
  if (ruta.nombre === 'comida-diferente') return ruta.comidaId;
  if (ruta.nombre === 'registro-rapido') return ruta.occurrenceId;
  // REV-A: las revisiones de Nutrición y las de Entrenamiento son dos pantallas distintas.
  if (ruta.nombre === 'revisiones') return ruta.area;
  // DL-166: cada parte de lo que era Cuenta es su propia pantalla.
  if (ruta.nombre === 'cuenta') return ruta.seccion ?? 'datos';
  if (ruta.nombre === 'aprender') return ruta.tema ?? ruta.leccion ?? null;
  return null;
}

/** Si dos rutas muestran la misma pantalla (el mismo nombre y, si lo tiene, el mismo identificador). */
export function mismaPantalla(a: Ruta, b: Ruta): boolean {
  return a.nombre === b.nombre && identificador(a) === identificador(b);
}

/** La ruta sin su origen. */
function sinOrigen(ruta: Ruta): Ruta {
  if (!('desde' in ruta) || ruta.desde === undefined) return ruta;
  const { desde: _, ...resto } = ruta;
  return resto as Ruta;
}

/** La ruta como se la recuerda para volver: sin lo que era de una sola vez (un aviso, la pregunta del esfuerzo, un pedido). */
function paraVolver(ruta: Ruta): Ruta {
  if (ruta.nombre === 'ejecucion-de-entrenamiento' && (ruta.aviso !== undefined || ruta.esfuerzo !== undefined)) {
    const { aviso: _aviso, esfuerzo: _esfuerzo, ...resto } = ruta;
    return resto;
  }
  if (traePedido(ruta)) return { nombre: ruta.nombre } as Ruta;
  return ruta;
}

/**
 * La pantalla de la cadena a la que se vuelve, con lo de una sola vez que trae el destino: el aviso de lo que se acaba de
 * registrar. Al registrar una corrección se vuelve al detalle de la ejecución, que ya estaba en la cadena, y el aviso
 * «Corrección registrada» tiene que llegar igual (PA-04).
 */
function conLoDeUnaVez(r: Ruta, destino: Ruta): Ruta {
  if (r.nombre === 'ejecucion-de-entrenamiento' && destino.nombre === 'ejecucion-de-entrenamiento' && destino.aviso !== undefined) return { ...r, aviso: destino.aviso };
  return r;
}

/** La ruta con su cadena de origen recortada al tope. */
function recortar(ruta: Ruta, nivel = 0): Ruta {
  const desde = desdeDe(ruta);
  if (desde === undefined) return ruta;
  if (nivel >= TOPE_DEL_ORIGEN) return sinOrigen(ruta);
  return { ...ruta, desde: recortar(desde, nivel + 1) } as Ruta;
}

/** La ruta con este origen, o sin ninguno. */
function conOrigen(ruta: Ruta, desde: Ruta | undefined): Ruta {
  return recortar(desde === undefined ? sinOrigen(ruta) : ({ ...sinOrigen(ruta), desde } as Ruta));
}

/**
 * La pantalla que resulta de navegar desde `actual` hacia `destino`. La usan la barra, la cabecera, el menú y cada
 * pantalla, a través de `ir` en App.tsx. «Atrás» no pasa por acá: va directo a `anterior(ruta)`.
 */
export function navegar(actual: Ruta, destino: Ruta, modo: ModoDeNavegacion = 'ir'): Ruta {
  // Fuera de la sesión, o hacia una raíz, no hay origen: la barra reinicia la cadena.
  if (!requiereSesion(destino) || esRaiz(destino)) return sinOrigen(destino);
  // Si la pantalla ya está en la cadena (o es la actual), se vuelve a ella, con su propio origen, sin duplicarla.
  const base = modo === 'reemplazar' ? desdeDe(actual) : actual;
  for (let r = base, i = 0; r && i <= TOPE_DEL_ORIGEN + 1; r = desdeDe(r), i++) if (mismaPantalla(r, destino)) return conLoDeUnaVez(r, destino);
  // Un origen pedido explícitamente se respeta. Si no: reemplazar hereda el de la actual, e ir recuerda la actual.
  const explicito = desdeDe(destino);
  if (explicito !== undefined) return conOrigen(destino, explicito);
  if (modo === 'reemplazar') return conOrigen(destino, desdeDe(actual));
  return conOrigen(destino, requiereSesion(actual) ? paraVolver(actual) : undefined);
}

/** El nombre de cada parte de lo que era Cuenta, para volver a ella. */
const VOLVER_A_LA_SECCION: Readonly<Record<SeccionDeCuenta, string>> = {
  datos: 'Volver a Mis datos',
  avisos: 'Volver a Avisos',
  sesion: 'Volver a Sesión',
  cierre: 'Volver a Cerrar mi cuenta',
};
const volverALaSeccion = (seccion: SeccionDeCuenta | undefined): string => VOLVER_A_LA_SECCION[seccion ?? 'datos'];

/** Texto para volver a un destino, para el botón de la cabecera y el lector de pantalla (10-B10 §9). */
export function textoDeVolverA(destino: Ruta): string {
  switch (destino.nombre) {
    case 'inicio':
      return 'Volver a Inicio';
    case 'perfil':
      return 'Volver a Perfil';
    case 'cuenta':
      return volverALaSeccion(destino.seccion);
    case 'quien-ve-que':
      return 'Volver a Quién ve qué';
    case 'novedades':
      return 'Volver a Novedades';
    case 'revisiones':
      return 'Volver a Tus revisiones';
    case 'vinculos':
      return 'Volver a Vínculos';
    case 'notas-de-coordinacion':
      return 'Volver a Notas entre tus profesionales';
    case 'vinculo':
      return 'Volver al vínculo';
    case 'privacidad':
      return 'Volver a Privacidad';
    case 'tus-datos':
      return 'Volver a Tus datos';
    case 'ayuda-y-contacto':
      return 'Volver a Ayuda y contacto';
    case 'aprender':
      return 'Volver a Aprender';
    case 'hoy':
      return 'Volver a Nutrición';
    case 'entrenamiento':
      return 'Volver a Entrenamiento';
    case 'registros-nutricionales':
      return 'Volver a Registros';
    case 'registro-nutricional':
      return 'Volver al registro';
    case 'mi-evolucion':
      return 'Volver a Mi evolución';
    case 'fotos-de-chequeo':
      return 'Volver a Fotos de chequeo';
    case 'mis-solicitudes':
      return 'Volver a Formularios y pedidos';
    case 'mis-habitos':
      return 'Volver a Mis hábitos';
    case 'historial-de-entrenamiento':
      return 'Volver a Tu historial';
    case 'ejecucion-de-entrenamiento':
      return 'Volver a la sesión registrada';
    default:
      return 'Volver';
  }
}

/**
 * «Escritura denegada → contenido retirado» (B10-06:1145-1148; S10-TRN-09). Si una **escritura** del asesorado recibe
 * el 404 no revelador —el mismo para inexistente, ajeno, de otro alcance o revocado (10-B04 §40)—, la pantalla no deja
 * el contenido viejo con un aviso encima: lo retira entero y queda en su estado neutral, el mismo que muestra cuando el
 * acceso está suspendido. Es el mecanismo `accesoRetirado` del website
 * (apps/web/src/app/pro/advisees/training/entrenamiento.tsx), escrito una sola vez para las pantallas del APK.
 *
 * El APK no recibe un 403 propio de «acceso suspendido»: la suspensión llega como `planState: 'NOT_AVAILABLE'` en la
 * lectura siguiente, y por eso el estado neutral es el mismo aviso que esa lectura ya dibuja.
 */
export function useAccesoRetirado(): { readonly retirado: boolean; readonly accesoRetirado: (r: Resultado<unknown>) => boolean } {
  const [retirado, setRetirado] = useState(false);
  const accesoRetirado = useCallback((r: Resultado<unknown>) => {
    if (r.ok || r.tipo !== 'API' || r.codigo !== 'RESOURCE_NOT_FOUND') return false;
    setRetirado(true);
    return true;
  }, []);
  return { retirado, accesoRetirado };
}

/** «Esta sesión ya no sirve»: la UI olvida el token y vuelve a Iniciar sesión. Devuelve `true` si salió. */
export function useSesionPerdida(salir: (motivo: Salida) => void) {
  return useCallback(
    (r: Resultado<unknown>) => {
      if (!r.ok && r.tipo === 'API' && CODIGOS_DE_SESION_NO_VALIDA.has(r.codigo)) {
        // Solo un código de sesión cierra la sesión. Un 403, un 429, un 5xx o la falta de red no: la pantalla lo dice y
        // deja reintentar (clasificarFalla, en @be/domain).
        salir(r.codigo === 'SESSION_EXPIRED' ? 'sesion-vencida' : 'sesion-no-valida');
        return true;
      }
      return false;
    },
    [salir],
  );
}
