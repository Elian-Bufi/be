/**
 * DL-239 (pedido de Dirección del 2026-12-10) · los permisos del vínculo, juntos: lo que dice y lo que decide la pantalla
 * de los permisos sobre lo que responde API-CMP-01, para que la APK y el website digan lo mismo. Lógica pura, sin red.
 *
 * - **Qué dice cada cosa** (`lineaDeLoQueSeComparte`): qué, de quién, para quién y para qué, en una línea.
 * - **Qué pasa sin ella** (`sinEsto`): lo concreto que el profesional no va a poder hacer, debajo de cada casilla
 *   desmarcada.
 * - **Qué se puede marcar** (`sePuedeMarcarLaCosa`): lo que pide el A3, solo con el A3; las fotos de tus comidas, solo con
 *   la autorización de su área (dada o marcada). `porQueNoSePuedeMarcar` dice por qué, si no.
 * - **Si el profesional va a poder trabajar** (`faltaParaTrabajar`): sin el A3 o sin la autorización de su área (ni dada ni
 *   marcada), no; la pantalla lo avisa con el camino real para hacerlo después, el de su superficie (`caminosDe`: en la
 *   APK, esta misma pantalla, que también se abre desde el vínculo; en el website, el vínculo y Privacidad), y un botón
 *   que abre esta misma pantalla de permisos.
 * - **La elección** (`marcadasAlAbrir`, `alternarCosa`, `pedidoParaCompartir`, `loQueNoCompartisPorAhora`…): las mismas
 *   reglas en la APK y en el website, que antes vivían en cada uno.
 */
import { ETIQUETA_DE_ALCANCE, ETIQUETA_DE_FINALIDAD, FINALIDAD_DE_ALCANCE, type Alcance } from './alcance';
import { PIDEN_EL_A3 } from './compartir';
import type { CompartirLoElegidoRequest, LoQueSePuedeCompartirResponse } from './contratos-compartir';
import { COPY } from './copy';
import { COPY_COMPARTIR as C, enumerarNombres } from './copy-compartir';
import { COPY_VINCULO } from './copy-vinculo';

/** Una cosa de API-CMP-01, como la recibe el cliente. */
export type CosaParaCompartir = LoQueSePuedeCompartirResponse['data']['items'][number];

/** La línea de una cosa: qué, de quién, para quién y para qué. */
export function lineaDeLoQueSeComparte(cosa: CosaParaCompartir): string {
  switch (cosa.kind) {
    case 'HEALTH_DATA':
      return C.linea.HEALTH_DATA;
    case 'AREA_CONSENT':
      return C.linea.AREA_CONSENT(cosa.professional.displayName, cosa.scope.code, ETIQUETA_DE_FINALIDAD[FINALIDAD_DE_ALCANCE[cosa.scope.code]]);
    case 'SUMMARY':
      return C.linea.SUMMARY(cosa.recipient.displayName, cosa.area, enumerarNombres(cosa.from.map((f) => f.displayName)), cosa.level === 'SUMMARY_AND_PLAN');
    case 'PREVIOUS_HISTORY':
      return C.linea.PREVIOUS_HISTORY(cosa.professional.displayName, cosa.area);
    case 'HABITS':
      return C.linea.HABITS(cosa.recipient.displayName);
    case 'CHECK_IN_PHOTOS':
      return C.linea.CHECK_IN_PHOTOS(cosa.recipient.displayName);
    case 'VISUAL_EVIDENCE':
      return C.linea.VISUAL_EVIDENCE(cosa.professional.displayName);
  }
}

/** Lo que pasa si no se da esa cosa: lo concreto que el profesional no va a poder hacer. */
export function sinEsto(cosa: CosaParaCompartir): string {
  switch (cosa.kind) {
    case 'HEALTH_DATA':
      return C.sinEsto.HEALTH_DATA;
    case 'AREA_CONSENT':
      return C.sinEsto.AREA_CONSENT(cosa.professional.displayName, cosa.scope.code);
    case 'SUMMARY':
      return C.sinEsto.SUMMARY(cosa.recipient.displayName, cosa.area);
    case 'PREVIOUS_HISTORY':
      return C.sinEsto.PREVIOUS_HISTORY(cosa.professional.displayName, cosa.area);
    case 'HABITS':
      return C.sinEsto.HABITS(cosa.recipient.displayName);
    case 'CHECK_IN_PHOTOS':
      return C.sinEsto.CHECK_IN_PHOTOS(cosa.recipient.displayName);
    case 'VISUAL_EVIDENCE':
      return C.sinEsto.VISUAL_EVIDENCE(cosa.professional.displayName);
  }
}

/** Si con lo marcado hay A3: dado, o marcado en este mismo toque. */
export function hayA3ConLoMarcado(items: readonly CosaParaCompartir[], marcadas: ReadonlySet<string>): boolean {
  const a3 = items.find((i) => i.kind === 'HEALTH_DATA');
  return a3?.given === true || (a3 !== undefined && marcadas.has(a3.key));
}

/** Si con lo marcado hay autorización del área de ese componente: dada, o marcada en este mismo toque. */
export function hayB2ConLoMarcado(items: readonly CosaParaCompartir[], marcadas: ReadonlySet<string>, componenteId: string): boolean {
  const b2 = items.find((i) => i.kind === 'AREA_CONSENT' && i.relationshipId === componenteId);
  return b2?.given === true || (b2 !== undefined && marcadas.has(b2.key));
}

/** Por qué no se puede marcar una cosa ofrecida con lo demás que está marcado; `null` si se puede. */
export function porQueNoSePuedeMarcar(items: readonly CosaParaCompartir[], marcadas: ReadonlySet<string>, key: string): string | null {
  const cosa = items.find((i) => i.key === key);
  if (!cosa || !cosa.offered) return null;
  if (cosa.kind === 'VISUAL_EVIDENCE' && !hayB2ConLoMarcado(items, marcadas, cosa.relationshipId)) return C.pideElB2(cosa.professional.displayName);
  if (PIDEN_EL_A3.has(cosa.kind) && !hayA3ConLoMarcado(items, marcadas)) return C.pideElA3;
  return null;
}

/** Si una cosa se puede marcar con lo demás (lo que pide el A3, solo con el A3; lo que pide su área, solo con ella). */
export function sePuedeMarcarLaCosa(items: readonly CosaParaCompartir[], marcadas: ReadonlySet<string>, key: string): boolean {
  const cosa = items.find((i) => i.key === key);
  return cosa?.offered === true && porQueNoSePuedeMarcar(items, marcadas, key) === null;
}

/**
 * Lo que falta para que un profesional pueda trabajar con tus datos, con lo marcado: el A3 (si se lista, no está dado y no
 * está marcado) y la autorización de cada área ofrecida que no está dada ni marcada. `null` si no falta nada.
 */
export function faltaParaTrabajar(
  items: readonly CosaParaCompartir[],
  marcadas: ReadonlySet<string>,
): { readonly datosDeSalud: boolean; readonly areas: readonly Alcance[]; readonly profesionales: readonly string[]; readonly vinculos: readonly string[] } | null {
  const datosDeSalud = items.some((i) => i.kind === 'HEALTH_DATA') && !hayA3ConLoMarcado(items, marcadas);
  const sinArea = items.flatMap((i) => (i.kind === 'AREA_CONSENT' && i.offered && !i.given && !marcadas.has(i.key) ? [i] : []));
  if (!datosDeSalud && sinArea.length === 0) return null;
  return {
    datosDeSalud,
    areas: [...new Set(sinArea.map((i) => i.scope.code))],
    profesionales: [...new Set(sinArea.map((i) => i.professional.displayName))],
    // Los componentes cuya área falta: el botón del aviso abre la pantalla de permisos de cada uno.
    vinculos: [...new Set(sinArea.map((i) => i.relationshipId))],
  };
}

/**
 * El aviso de que el profesional todavía no va a poder trabajar con tus datos, con lo que falta y el camino para hacerlo
 * después (el lugar real: el vínculo y Privacidad). `nombre`: el profesional del vínculo, si la pantalla es la de un
 * vínculo. `vinculos`: los componentes cuya área falta, para el botón «Compartir lo que falta», que abre la pantalla de
 * permisos de ese vínculo (con el A3 solo, la misma pantalla también lo ofrece). `null` si no falta nada.
 */
export function avisoSinTrabajar(
  items: readonly CosaParaCompartir[],
  marcadas: ReadonlySet<string>,
  nombre: string | null,
  superficie: SuperficieDeLosPermisos = 'APK',
): { readonly titulo: string; readonly lineas: readonly string[]; readonly vinculos: readonly string[] } | null {
  const falta = faltaParaTrabajar(items, marcadas);
  if (!falta) return null;
  const lineas = [
    ...(falta.datosDeSalud ? [C.sinTrabajar.faltaLaSalud] : []),
    ...(falta.areas.length > 0 ? [C.sinTrabajar.faltaElArea(enumerarNombres(falta.areas.map((a) => ETIQUETA_DE_ALCANCE[a])))] : []),
    caminosDe(superficie).caminoSinTrabajar,
  ];
  return { titulo: C.sinTrabajar.titulo(nombre ?? (falta.profesionales.length === 1 ? falta.profesionales[0]! : null)), lineas, vinculos: falta.vinculos };
}

/**
 * Con «Ahora no» no se comparte nada: el aviso con todo lo que falta, como si nada estuviera marcado. `null` si ya no falta
 * nada para trabajar (por ejemplo, si solo quedaba algo de otras áreas).
 */
export const avisoDeAhoraNo = (items: readonly CosaParaCompartir[], nombre: string | null, superficie: SuperficieDeLosPermisos = 'APK') => avisoSinTrabajar(items, new Set(), nombre, superficie);

// ─── Cada superficie, su camino (web: pedido de Dirección del 2026-12-10) ────────────────────────────────────────────

/**
 * Dónde se retira o se completa lo compartido depende de dónde está la persona: en la APK, «Quién ve qué», en su Perfil;
 * en el website, cada vínculo (en Vínculos) y Privacidad. Lo demás de la pantalla es igual en las dos.
 */
export type SuperficieDeLosPermisos = 'APK' | 'WEB';

export interface CaminosDeLaSuperficie {
  /** Debajo de lo que se comparte: dónde se retira cada cosa. */
  readonly podesRetirar: string;
  /** Después de compartir: dónde se cambia. */
  readonly listoDetalle: string;
  /** En el aviso de que el profesional todavía no puede trabajar: dónde se completa lo que falta. */
  readonly caminoSinTrabajar: string;
}

export function caminosDe(superficie: SuperficieDeLosPermisos): CaminosDeLaSuperficie {
  if (superficie === 'WEB') return C.web;
  return { podesRetirar: C.podesRetirar, listoDetalle: C.listoDetalle, caminoSinTrabajar: C.sinTrabajar.camino };
}

// ─── La elección en la pantalla (las mismas reglas en la APK y en el website) ────────────────────────────────────────

/** Lo de API-CMP-01, entero. */
export type PropuestaParaCompartir = LoQueSePuedeCompartirResponse['data'];
export type TextoParaCompartir = PropuestaParaCompartir['texts'][number];

/** Lo marcado, sin lo que ya no se puede dar con lo demás (desmarcar el A3 o el área desmarca lo que los pide). */
export function coherentesConLoMarcado(items: readonly CosaParaCompartir[], marcadas: ReadonlySet<string>): Set<string> {
  let actuales = new Set(marcadas);
  // Hasta que no cambie: sacar algo puede dejar sin lo que pedía otra cosa.
  for (;;) {
    const siguientes = new Set([...actuales].filter((k) => sePuedeMarcarLaCosa(items, actuales, k)));
    if (siguientes.size === actuales.size) return siguientes;
    actuales = siguientes;
  }
}

/** Lo que trae marcado la pantalla al abrir: lo ofrecido y preseleccionado (CMP-D3), coherente. */
export function marcadasAlAbrir(items: readonly CosaParaCompartir[]): Set<string> {
  return coherentesConLoMarcado(items, new Set(items.filter((i) => i.offered && i.preselected).map((i) => i.key)));
}

/** Tocar una casilla: la marca o la desmarca, y deja todo coherente. */
export function alternarCosa(items: readonly CosaParaCompartir[], marcadas: ReadonlySet<string>, key: string): Set<string> {
  const nuevas = new Set(marcadas);
  if (nuevas.has(key)) nuevas.delete(key);
  else if (sePuedeMarcarLaCosa(items, nuevas, key)) nuevas.add(key);
  return coherentesConLoMarcado(items, nuevas);
}

/** Los textos de lo marcado, sin repetir, en el orden de las cosas. */
export function textosDeLoMarcado(items: readonly CosaParaCompartir[], marcadas: ReadonlySet<string>): string[] {
  return [...new Set(items.filter((i) => marcadas.has(i.key)).map((i) => i.textId))];
}

/**
 * El pedido de API-CMP-02: la versión que se vio, los textos de lo marcado (la mostrada es la aceptada) y las claves. Con
 * los componentes de la pantalla: el mismo de API-CMP-01, o (DL-243) los mismos `relationshipIds` si se pidieron así.
 */
export function pedidoParaCompartir(p: PropuestaParaCompartir, marcadas: ReadonlySet<string>): CompartirLoElegidoRequest {
  const componentes = p.relationshipIds !== undefined ? { relationshipIds: p.relationshipIds } : { relationshipId: p.relationshipId };
  return { ...componentes, expectedVersion: p.version, acceptedTextIds: textosDeLoMarcado(p.items, marcadas), choices: p.items.filter((i) => marcadas.has(i.key)).map((i) => i.key) };
}

/** Lo que se ofrece y lo que ya está dado, por separado, en el orden de la API. */
export function ofrecidasYDadas(p: PropuestaParaCompartir): { readonly ofrecidas: readonly CosaParaCompartir[]; readonly dadas: readonly CosaParaCompartir[] } {
  return { ofrecidas: p.items.filter((i) => i.offered), dadas: p.items.filter((i) => i.given && !i.offered) };
}

/** «Lo que no compartís por ahora»: lo ofrecido que queda sin marcar, cada cosa con lo que pasa sin ella. */
export function loQueNoCompartisPorAhora(p: PropuestaParaCompartir, marcadas: ReadonlySet<string>): readonly { readonly cosa: CosaParaCompartir; readonly linea: string; readonly sinEsto: string }[] {
  return p.items.filter((i) => i.offered && !marcadas.has(i.key)).map((cosa) => ({ cosa, linea: lineaDeLoQueSeComparte(cosa), sinEsto: sinEsto(cosa) }));
}

/** Los textos de lo marcado, para leerlos completos antes de tocar el botón. */
export function textosParaLeerAlCompartir(p: PropuestaParaCompartir, marcadas: ReadonlySet<string>): readonly TextoParaCompartir[] {
  return textosDeLoMarcado(p.items, marcadas).flatMap((id) => p.texts.filter((t) => t.id === id));
}

/** Si alguno de esos textos es una propuesta pendiente de validación jurídica: se dice. */
export const hayPropuestasDeTexto = (textos: readonly TextoParaCompartir[]): boolean => textos.some((t) => t.approval === 'PENDING_APPROVAL');

/** El botón principal: «Aceptar y compartir» al abrir; con «Elegir qué compartir» abierto, «… lo elegido». */
export const textoDelBotonDeCompartir = (eligiendo: boolean): string => (eligiendo ? C.compartirLoElegido : C.aceptarYCompartir);

/** Lo que dice un rechazo del toque, y qué se ofrece después. */
export interface RechazoAlCompartir {
  readonly mensaje: string;
  /** Algo cambió mientras se miraba: «Actualizar» vuelve a leer. */
  readonly actualizar: boolean;
  /** Falta el A3: «Ir a Privacidad». */
  readonly privacidad: boolean;
  /** Sin respuesta segura: «Reintentar», con la misma clave. */
  readonly reintentar: boolean;
}

/** Un rechazo de API-CMP-02, por su código (`codigo`), o sin respuesta (`sinRespuesta`). */
export function rechazoAlCompartir(r: { readonly sinRespuesta: true } | { readonly sinRespuesta?: false; readonly codigo: string }): RechazoAlCompartir {
  const base = { actualizar: false, privacidad: false, reintentar: false };
  if (r.sinRespuesta || r.codigo === 'RESPUESTA_NO_RECONOCIDA') return { ...base, mensaje: COPY.resultadoIncierto, reintentar: true };
  switch (r.codigo) {
    case 'VERSION_CONFLICT':
    case 'CONSENT_VERSION_STALE':
    case 'RESOURCE_CONFLICT':
    case 'SHARING_CHOICE_NOT_AVAILABLE':
    case 'SHARING_TEXT_REQUIRED':
    case 'RELATIONSHIP_NOT_READY_FOR_CONSENT':
      return { ...base, mensaje: C.cambioAntes, actualizar: true };
    case 'ACTION_FORBIDDEN':
      return { ...base, mensaje: C.pideElA3, privacidad: true };
    case 'RESOURCE_NOT_FOUND':
      return { ...base, mensaje: COPY_VINCULO.noPudimosAbrir };
    default:
      return { ...base, mensaje: C.noSePudo };
  }
}
