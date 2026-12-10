/**
 * Website · la pantalla única de consentimiento (WP-COMPARTIR, DL-176; pedido de Elián del 2026-12-10: los permisos del
 * vínculo juntos, en un flujo corto, justo después de aceptar al profesional). Las decisiones, sin React, para probarlas
 * solas (`compartir-en-la-web.test.mjs`). Son las mismas reglas que la APK (`apps/mobile/src/compartir-en-el-telefono.ts`):
 * cuando el dominio las tenga, se usan de ahí.
 *
 * - **Qué se marca al entrar:** lo que la API trae preseleccionado (lo que la persona nunca decidió), coherente: lo que pide
 *   el A3, solo con el A3 (dado o marcado).
 * - **Qué manda el toque** (API-CMP-02): la versión que se vio, los textos de lo marcado (la mostrada es la aceptada,
 *   08 §12.2) y las claves.
 * - **Qué se dice de cada cosa:** qué, de quién, para quién y para qué, en una línea; nunca «todos tus datos» (10-B04).
 */
import {
  COPY,
  COPY_COMPARTIR as C,
  COPY_VINCULO,
  ETIQUETA_DE_FINALIDAD,
  FINALIDAD_DE_ALCANCE,
  PIDEN_EL_A3,
  enumerarNombres,
  type CompartirLoElegidoRequest,
  type LoQueSePuedeCompartirResponse,
  type Resultado,
} from '@be/domain';

export type Propuesta = LoQueSePuedeCompartirResponse['data'];
export type Cosa = Propuesta['items'][number];
export type TextoDeLaPropuesta = Propuesta['texts'][number];

// ─── La elección ────────────────────────────────────────────────────────────────────────────────────────────────────

/** Si con lo marcado hay A3: dado, o marcado en este mismo toque. */
export function hayA3(items: readonly Cosa[], marcadas: ReadonlySet<string>): boolean {
  const a3 = items.find((i) => i.kind === 'HEALTH_DATA');
  return a3?.given === true || marcadas.has('HEALTH_DATA');
}

/** Si una cosa se puede marcar con lo demás (lo que pide el A3, solo con el A3). */
export function sePuedeMarcar(items: readonly Cosa[], marcadas: ReadonlySet<string>, key: string): boolean {
  const cosa = items.find((i) => i.key === key);
  if (!cosa || !cosa.offered) return false;
  return !PIDEN_EL_A3.has(cosa.kind) || hayA3(items, marcadas);
}

/** Lo marcado, sin lo que ya no se puede dar con lo demás (desmarcar el A3 desmarca lo que lo pide). */
export function coherentes(items: readonly Cosa[], marcadas: ReadonlySet<string>): Set<string> {
  return new Set([...marcadas].filter((k) => sePuedeMarcar(items, marcadas, k)));
}

/** Lo que trae marcado la pantalla al entrar: lo ofrecido y preseleccionado (CMP-D3). */
export function marcadasAlEntrar(items: readonly Cosa[]): Set<string> {
  return coherentes(items, new Set(items.filter((i) => i.offered && i.preselected).map((i) => i.key)));
}

/** Tocar una casilla: marca o desmarca, y deja todo coherente. */
export function alternar(items: readonly Cosa[], marcadas: ReadonlySet<string>, key: string): Set<string> {
  const nuevas = new Set(marcadas);
  if (nuevas.has(key)) nuevas.delete(key);
  else if (sePuedeMarcar(items, nuevas, key)) nuevas.add(key);
  return coherentes(items, nuevas);
}

/** Los textos de lo marcado, sin repetir, en el orden de las cosas. */
export function textosDeLoMarcado(items: readonly Cosa[], marcadas: ReadonlySet<string>): string[] {
  return [...new Set(items.filter((i) => marcadas.has(i.key)).map((i) => i.textId))];
}

/** El pedido de API-CMP-02: la versión que se vio, los textos de lo marcado y las claves, en el orden de las cosas. */
export function pedidoDelToque(p: Propuesta, marcadas: ReadonlySet<string>): CompartirLoElegidoRequest {
  return { relationshipId: p.relationshipId, expectedVersion: p.version, acceptedTextIds: textosDeLoMarcado(p.items, marcadas), choices: p.items.filter((i) => marcadas.has(i.key)).map((i) => i.key) };
}

// ─── Lo que se dice ─────────────────────────────────────────────────────────────────────────────────────────────────

/** La línea de una cosa: qué, de quién, para quién y para qué. */
export function lineaDe(cosa: Cosa): string {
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
  }
}

/** Lo que se ofrece y lo que ya está dado, por separado, en el orden de la API. */
export function partesDeLaPropuesta(p: Propuesta): { readonly ofrecidas: readonly Cosa[]; readonly dadas: readonly Cosa[] } {
  return { ofrecidas: p.items.filter((i) => i.offered), dadas: p.items.filter((i) => i.given && !i.offered) };
}

/** Los textos de lo marcado, para leerlos completos antes de tocar el botón. */
export function textosParaLeer(p: Propuesta, marcadas: ReadonlySet<string>): readonly TextoDeLaPropuesta[] {
  const ids = textosDeLoMarcado(p.items, marcadas);
  return ids.flatMap((id) => p.texts.filter((t) => t.id === id));
}

/** Si alguno de esos textos es una propuesta pendiente de validación jurídica: se dice. */
export const hayPropuestas = (textos: readonly TextoDeLaPropuesta[]): boolean => textos.some((t) => t.approval === 'PENDING_APPROVAL');

/** El botón principal: «Aceptar y compartir» al entrar; con «Elegir qué compartir» abierto, «… lo elegido». */
export const textoDelBoton = (eligiendo: boolean): string => (eligiendo ? C.compartirLoElegido : C.aceptarYCompartir);

/** Si después de compartir sigue faltando el tratamiento de los datos de salud: el último paso va en Privacidad. */
export const faltaElA3 = (p: Propuesta, marcadas: ReadonlySet<string>): boolean => {
  const a3 = p.items.find((i) => i.kind === 'HEALTH_DATA');
  return a3 !== undefined && !a3.given && !marcadas.has(a3.key);
};

/** Lo que dice un rechazo del toque, y qué se ofrece después. */
export interface RechazoDelToque {
  readonly mensaje: string;
  /** Algo cambió mientras se miraba: «Actualizar» vuelve a leer. */
  readonly actualizar: boolean;
  /** Falta el A3: «Ir a Privacidad». */
  readonly privacidad: boolean;
  /** Sin respuesta segura: «Reintentar», con la misma clave. */
  readonly reintentar: boolean;
}

export function rechazoDelToque(r: Resultado<unknown>): RechazoDelToque {
  const base = { actualizar: false, privacidad: false, reintentar: false };
  if (r.ok) return { ...base, mensaje: C.noSePudo };
  if (r.tipo !== 'API' || r.codigo === 'RESPUESTA_NO_RECONOCIDA') return { ...base, mensaje: COPY.resultadoIncierto, reintentar: true };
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

/** La dirección de la pantalla, desde el vínculo recién aceptado (`recien=1` dice arriba que quedó aceptado). */
export const direccionDeLaPantalla = (vinculoId: string, recienAceptado = false): string => `/account/relationships/consent?id=${encodeURIComponent(vinculoId)}${recienAceptado ? '&recien=1' : ''}`;
