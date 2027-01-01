/**
 * APK · WP-COMPARTIR (DL-176): las decisiones de la pantalla única de consentimiento, de la tarjeta para quien ya tiene
 * vínculos y de lo que suma «Quién ve qué», como lógica pura (las prueba `compartir-en-el-telefono.test.ts`, TEST-CMP-040
 * a 047). Las piezas que las dibujan están en `compartir.tsx` y en `pantallas/consentimiento.tsx`.
 *
 * - **Qué se marca al entrar:** lo que la API trae preseleccionado (lo que la persona nunca decidió), coherente: lo que pide
 *   el A3, solo con el A3 (dado o marcado).
 * - **Qué manda el toque:** la versión que se vio, los textos de lo marcado (la mostrada es la aceptada) y las claves.
 * - **Qué se dice de cada cosa:** qué, de quién, para quién y para qué, en una línea; nunca «todos tus datos».
 * - **La tarjeta, una sola vez:** se muestra si hay algo de lo de otras áreas, la historia anterior o los hábitos para
 *   compartir marcado, y deja de mostrarse en este teléfono, para esa cuenta, en cuanto la persona toca cualquiera de sus
 *   dos botones.
 */
import {
  COPY,
  COPY_COMPARTIR as C,
  COPY_VINCULO,
  lineaDeLoQueSeComparte,
  porQueNoSePuedeMarcar,
  sePuedeMarcarLaCosa,
  sinEsto,
  type CompartirLoElegidoRequest,
  type LoQueSePuedeCompartirResponse,
  type PedidoDeAccesoParaLaPersona,
  type PedidoDePlanParaLaPersona,
  type Resultado,
} from '@be/domain';
import type { AlmacenDeTexto } from './descanso-automatico';

export type Propuesta = LoQueSePuedeCompartirResponse['data'];
export type Cosa = Propuesta['items'][number];
export type TextoDeLaPropuesta = Propuesta['texts'][number];

// ─── La elección ────────────────────────────────────────────────────────────────────────────────────────────────────

/** Si con lo marcado hay A3: dado, o marcado en este mismo toque. */
export function hayA3(items: readonly Cosa[], marcadas: ReadonlySet<string>): boolean {
  const a3 = items.find((i) => i.kind === 'HEALTH_DATA');
  return a3?.given === true || marcadas.has('HEALTH_DATA');
}

/**
 * Si una cosa se puede marcar con lo demás: lo que pide el A3, solo con el A3; DL-239, las fotos de tus comidas, solo con
 * la autorización de su área. La regla es la del dominio (`sePuedeMarcarLaCosa`), la misma del website.
 */
export function sePuedeMarcar(items: readonly Cosa[], marcadas: ReadonlySet<string>, key: string): boolean {
  return sePuedeMarcarLaCosa(items, marcadas, key);
}

/** Lo marcado, sin lo que ya no se puede dar con lo demás (desmarcar el A3 desmarca lo que lo pide). */
export function coherentes(items: readonly Cosa[], marcadas: ReadonlySet<string>): Set<string> {
  return new Set([...marcadas].filter((k) => sePuedeMarcar(items, marcadas, k)));
}

/** Lo que trae marcado la pantalla al entrar: lo ofrecido y preseleccionado. */
export function marcadasAlEntrar(items: readonly Cosa[]): Set<string> {
  return coherentes(items, new Set(items.filter((i) => i.offered && i.preselected).map((i) => i.key)));
}

/** Tocar una cosa: la marca o la desmarca, y deja todo coherente. */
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

/**
 * Los componentes de la pantalla, los mismos que se leyeron: uno (`relationshipId`, o `null` para todo) o, DL-243, varios
 * del mismo profesional (`relationshipIds`, al aceptar una invitación de varias áreas). Va uno de los dos.
 */
function componentesDe(p: Propuesta): Pick<CompartirLoElegidoRequest, 'relationshipId' | 'relationshipIds'> {
  return p.relationshipIds && p.relationshipIds.length > 0 ? { relationshipIds: p.relationshipIds } : { relationshipId: p.relationshipId };
}

/** El pedido de API-CMP-02: la versión que se vio, los textos de lo marcado y las claves, en el orden de las cosas. */
export function pedidoDelToque(p: Propuesta, marcadas: ReadonlySet<string>): CompartirLoElegidoRequest {
  return { ...componentesDe(p), expectedVersion: p.version, acceptedTextIds: textosDeLoMarcado(p.items, marcadas), choices: p.items.filter((i) => marcadas.has(i.key)).map((i) => i.key) };
}

/** El pedido para dar una sola cosa (un interruptor de «Quién ve qué», o «Sí, compartir» a un pedido). */
export function pedidoDeUnaCosa(p: Propuesta, cosa: Cosa): CompartirLoElegidoRequest {
  return { ...componentesDe(p), expectedVersion: p.version, acceptedTextIds: [cosa.textId], choices: [cosa.key] };
}

// ─── Lo que se dice ─────────────────────────────────────────────────────────────────────────────────────────────────

/** La línea de una cosa: qué, de quién, para quién y para qué (la del dominio, la misma del website). */
export const lineaDe = (cosa: Cosa): string => lineaDeLoQueSeComparte(cosa);

/**
 * DL-239 · lo que se dice debajo de una cosa en la lista con interruptores: por qué no se puede marcar, si no se puede; si
 * está desmarcada, lo que pasa sin ella; marcada, nada.
 */
export function detalleDeLaFila(items: readonly Cosa[], marcadas: ReadonlySet<string>, cosa: Cosa): string | null {
  if (marcadas.has(cosa.key)) return null;
  return porQueNoSePuedeMarcar(items, marcadas, cosa.key) ?? sinEsto(cosa);
}

/** DL-239 · lo ofrecido que queda sin marcar, con lo que pasa sin cada cosa (la lista corta, sin interruptores). */
export function loQueNoSeComparte(p: Propuesta, marcadas: ReadonlySet<string>): readonly { readonly cosa: Cosa; readonly linea: string; readonly sinEsto: string }[] {
  return p.items.filter((i) => i.offered && !marcadas.has(i.key)).map((cosa) => ({ cosa, linea: lineaDe(cosa), sinEsto: sinEsto(cosa) }));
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

/** El texto del botón principal: «Aceptar y compartir» al entrar; con «Elegir qué compartir» abierto, «… lo elegido». */
export const textoDelBoton = (eligiendo: boolean): string => (eligiendo ? C.compartirLoElegido : C.aceptarYCompartir);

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

// ─── La tarjeta única, para quien ya tiene vínculos ─────────────────────────────────────────────────────────────────

/** Lo que muestra la tarjeta: lo de otras áreas, la historia anterior o los hábitos (el A3 y el B2 ya los recuerda Inicio). */
const DE_LA_TARJETA: ReadonlySet<Cosa['kind']> = new Set(['SUMMARY', 'PREVIOUS_HISTORY', 'HABITS']);

/**
 * Si la tarjeta tiene algo para ofrecer: alguna de esas cosas, marcada al entrar a la pantalla (coherente: sin el A3 dado ni
 * marcado, lo que lo pide no queda marcado, y la tarjeta no promete «Compartir todo» para abrir una pantalla sin nada).
 */
export const laTarjetaTieneAlgo = (p: Propuesta): boolean => {
  const marcadas = marcadasAlEntrar(p.items);
  return p.items.some((i) => DE_LA_TARJETA.has(i.kind) && marcadas.has(i.key));
};

export const claveDeLaTarjeta = (cuenta: string): string => `be:compartir-todo-vista:${cuenta}`;

export interface MarcaDeLaTarjeta {
  /** `null` mientras no se leyó para esa cuenta. */
  vista(cuenta: string): boolean | null;
  leer(cuenta: string): Promise<boolean>;
  /** `false` si no se pudo guardar: vale mientras la app esté abierta. */
  marcar(cuenta: string): Promise<boolean>;
  suscribir(alCambiar: () => void): () => void;
}

/**
 * La marca de «ya la vio», una vez por cuenta en este teléfono (como la explicación de los tiempos, AV2-33). `claveDeEsta`:
 * la de otra tarjeta de una vez (DL-208, «Completá tus datos»); por omisión, la de «Compartir todo».
 */
export function crearMarcaDeLaTarjeta(almacen: AlmacenDeTexto, claveDeEsta: (cuenta: string) => string = claveDeLaTarjeta): MarcaDeLaTarjeta {
  const vistas = new Map<string, boolean>();
  const oyentes = new Set<() => void>();
  const fijar = (cuenta: string, vista: boolean) => {
    if (vistas.get(cuenta) === vista) return;
    vistas.set(cuenta, vista);
    for (const o of oyentes) o();
  };
  return {
    vista: (cuenta) => vistas.get(cuenta) ?? null,
    async leer(cuenta) {
      if (vistas.has(cuenta)) return vistas.get(cuenta) === true;
      let vista = false;
      try {
        vista = (await almacen.getItem(claveDeEsta(cuenta))) === '1';
      } catch {
        vista = false;
      }
      fijar(cuenta, vistas.get(cuenta) === true || vista);
      return vistas.get(cuenta) === true;
    },
    async marcar(cuenta) {
      fijar(cuenta, true);
      try {
        await almacen.setItem(claveDeEsta(cuenta), '1');
        return true;
      } catch {
        return false;
      }
    },
    suscribir(alCambiar) {
      oyentes.add(alCambiar);
      return () => oyentes.delete(alCambiar);
    },
  };
}

/** Si la tarjeta se dibuja: tiene algo, y en este teléfono esa cuenta todavía no la vio (sin saberlo, no se dibuja). */
export const seMuestraLaTarjeta = (p: Propuesta | null, vista: boolean | null): boolean => p !== null && vista === false && laTarjetaTieneAlgo(p);

/**
 * Falta autorizar a un profesional: eso lo dice «todavía no puede ver tus datos», y la misma pantalla ya ofrece lo demás.
 * Hasta entonces, la tarjeta espera.
 */
export const faltaAutorizarAlguno = (p: Propuesta): boolean => p.items.some((i) => i.kind === 'AREA_CONSENT' && i.offered && !i.given);

/** Si hay algo para compartir de un profesional con otro. Sin eso, «entre tus profesionales» no corresponde: puede haber uno solo. */
export const hayEntreProfesionales = (p: Propuesta): boolean => p.items.some((i) => i.kind === 'SUMMARY' && i.offered && !i.given);

// ─── «Quién ve qué» ─────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Un interruptor de «Quién ve qué»: lo de otra área, los hábitos o, DL-235, las fotos de chequeo, para un profesional.
 * Prender el de las fotos muestra su texto entero antes de compartir (es un permiso propio, que nunca viene marcado).
 */
export interface Interruptor {
  readonly cosa: Cosa;
  readonly rotulo: string;
  /** Lo que se dice debajo: desde cuándo lo ve, o que no lo ve. */
  readonly estado: string;
  readonly prendido: boolean;
  /** Si tocarlo hace algo: retirar lo dado siempre; dar, solo si se ofrece y hay A3. */
  readonly habilitado: boolean;
  /** Por qué no se puede prender, si no se puede. */
  readonly porQueNo: string | null;
}

/**
 * Los interruptores de un profesional: lo de cada otra área que se le puede compartir, los hábitos, las fotos de chequeo y,
 * DL-239 (revisión del PR 396), las fotos de tus comidas: todo lo que se comparte se da y se retira en un solo lugar.
 */
export function interruptoresDe(p: Propuesta, profesionalId: string, dia: (iso: string) => string): Interruptor[] {
  const sinMarcar = new Set<string>();
  return p.items.flatMap((cosa): Interruptor[] => {
    if (cosa.kind !== 'SUMMARY' && cosa.kind !== 'HABITS' && cosa.kind !== 'CHECK_IN_PHOTOS' && cosa.kind !== 'VISUAL_EVIDENCE') return [];
    const quien = cosa.kind === 'VISUAL_EVIDENCE' ? cosa.professional : cosa.recipient;
    if (quien.identityId !== profesionalId) return [];
    const prendido = cosa.given;
    // Prendido, lo que ve hoy (puede ser solo el resumen, aunque se le pueda dar el plan); apagado, lo que se le daría.
    const nivel = cosa.kind === 'SUMMARY' ? (prendido && cosa.givenLevel ? cosa.givenLevel : cosa.level) : null;
    const rotulo =
      cosa.kind === 'SUMMARY' ? C.interruptorDeResumen(cosa.area, nivel === 'SUMMARY_AND_PLAN') : cosa.kind === 'HABITS' ? C.interruptorDeHabitos : cosa.kind === 'CHECK_IN_PHOTOS' ? C.interruptorDeFotos : C.interruptorDeEvidencia;
    const puede = prendido || sePuedeMarcar(p.items, sinMarcar, cosa.key);
    // Por qué no se puede prender: el A3 o, para las fotos de tus comidas, la autorización de su área.
    return [{ cosa, rotulo, estado: prendido && cosa.since ? C.loVe(dia(cosa.since)) : C.noLoVe, prendido, habilitado: puede, porQueNo: puede ? null : porQueNoSePuedeMarcar(p.items, sinMarcar, cosa.key) }];
  });
}

/**
 * DL-246 · las fotos de chequeo, una fila por profesional al que se le pueden dar (o que ya las ve), para compartirlas desde
 * su propia pantalla con un botón: el mismo interruptor de «Quién ve qué», con el nombre de quién las recibe.
 */
export function filasDeLasFotosDeChequeo(p: Propuesta, dia: (iso: string) => string): { readonly i: Interruptor; readonly nombre: string }[] {
  return p.items.flatMap((cosa) => {
    if (cosa.kind !== 'CHECK_IN_PHOTOS') return [];
    const i = interruptoresDe(p, cosa.recipient.identityId, dia).find((x) => x.cosa.key === cosa.key);
    return i ? [{ i, nombre: cosa.recipient.displayName }] : [];
  });
}

/** Lo que lee TalkBack de un interruptor: qué, y si hoy lo ve (el estado va en la etiqueta, no solo en la sugerencia). */
export const etiquetaDelInterruptor = (i: Interruptor, nombre: string): string => `${i.rotulo}, para ${nombre}. ${i.estado}.`;
export const sugerenciaDelInterruptor = (i: Interruptor): string => C.sugerenciaDelInterruptor(i.prendido);

/** La etiqueta de una fila con interruptor, con su detalle (por qué no se puede prender) si todavía no lo dice. */
export const etiquetaConDetalle = (etiqueta: string, detalle?: string | null): string => (detalle && !etiqueta.includes(detalle) ? `${etiqueta} ${detalle}` : etiqueta);

/** Un pedido para responder: de ver un plan (API-RES-09) o los hábitos (API-HBT-08), con la cosa que lo da. */
export interface PedidoParaResponder {
  readonly id: string;
  readonly tipo: 'PLAN' | 'HABITOS';
  readonly version: string;
  readonly texto: string;
  /** La cosa de la propuesta que lo da («Sí, compartir»); `null` si hoy no se puede dar desde acá (sin el A3, por ejemplo). */
  readonly cosa: Cosa | null;
  /** Por qué no se puede dar desde acá, si es por el A3 (lo único que la persona puede resolver); si no, `null`. */
  readonly porQueNo: string | null;
}

export function pedidosParaResponder(p: Propuesta | null, deUnPlan: readonly PedidoDePlanParaLaPersona[], deHabitos: readonly PedidoDeAccesoParaLaPersona[]): PedidoParaResponder[] {
  const cosaDe = (key: string): Cosa | null => {
    const cosa = p?.items.find((i) => i.key === key) ?? null;
    return cosa && p && sePuedeMarcar(p.items, new Set(), key) ? cosa : null;
  };
  // «Hace falta tu consentimiento de datos de salud» solo si es por eso: se ofrece y falta el A3 (no si la lectura falló).
  const porQueNo = (key: string): string | null => {
    const cosa = p?.items.find((i) => i.key === key);
    return p && cosa?.offered && !hayA3(p.items, new Set()) ? C.pideElA3 : null;
  };
  const conLaCosa = (key: string) => ({ cosa: cosaDe(key), porQueNo: porQueNo(key) });
  return [
    ...deUnPlan.map((x) => ({ id: x.accessRequestId, tipo: 'PLAN' as const, version: x.version, texto: C.pedidos.deUnPlan(x.professional.displayName, x.area, x.scope.code), ...conLaCosa(`SUMMARY:${x.professional.identityId}:${x.area}`) })),
    ...deHabitos.map((x) => ({ id: x.accessRequestId, tipo: 'HABITOS' as const, version: x.version, texto: C.pedidos.deHabitos(x.professional.displayName, x.scope.code), ...conLaCosa(`HABITS:${x.professional.identityId}`) })),
  ];
}
