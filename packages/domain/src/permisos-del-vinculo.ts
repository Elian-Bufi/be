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
 *   marcada), no; la pantalla lo avisa con el camino real para hacerlo después (el vínculo y Privacidad: «Quién ve qué»
 *   no cambia ninguno de los dos) y un botón que abre esta misma pantalla de permisos.
 */
import { ETIQUETA_DE_ALCANCE, ETIQUETA_DE_FINALIDAD, FINALIDAD_DE_ALCANCE, type Alcance } from './alcance';
import { PIDEN_EL_A3 } from './compartir';
import type { LoQueSePuedeCompartirResponse } from './contratos-compartir';
import { COPY_COMPARTIR as C, enumerarNombres } from './copy-compartir';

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
): { readonly titulo: string; readonly lineas: readonly string[]; readonly vinculos: readonly string[] } | null {
  const falta = faltaParaTrabajar(items, marcadas);
  if (!falta) return null;
  const lineas = [
    ...(falta.datosDeSalud ? [C.sinTrabajar.faltaLaSalud] : []),
    ...(falta.areas.length > 0 ? [C.sinTrabajar.faltaElArea(enumerarNombres(falta.areas.map((a) => ETIQUETA_DE_ALCANCE[a])))] : []),
    C.sinTrabajar.camino,
  ];
  return { titulo: C.sinTrabajar.titulo(nombre ?? (falta.profesionales.length === 1 ? falta.profesionales[0]! : null)), lineas, vinculos: falta.vinculos };
}

/**
 * Con «Ahora no» no se comparte nada: el aviso con todo lo que falta, como si nada estuviera marcado. `null` si ya no falta
 * nada para trabajar (por ejemplo, si solo quedaba algo de otras áreas).
 */
export const avisoDeAhoraNo = (items: readonly CosaParaCompartir[], nombre: string | null) => avisoSinTrabajar(items, new Set(), nombre);
