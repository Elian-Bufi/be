/**
 * WP-COMPARTIR (DEUDA_LEGAJO DL-176; decisión de Dirección del 2026-11-15): compartir es casi por omisión. Lo único que
 * pide un paso aparte es conectar con el profesional (aceptar el vínculo, por Vínculos, el enlace, el QR o el código);
 * después, una sola pantalla de consentimiento trae preseleccionado todo lo que sirve para planificar con conciencia de las
 * otras áreas, y un toque lo registra.
 *
 * Lógica pura, sin base ni red: la usan la API (API-CMP-01 a 03), la APK y sus pruebas (`compartir.test.ts`, TEST-CMP-001
 * a 012). Lo que sostiene:
 * - **qué se puede compartir** (`loQueSePuedeCompartir`): el tratamiento de los datos de salud (A3), la autorización del
 *   área (B2), lo de otras áreas (RES: el resumen y, si el área tiene plan, el plan vigente), la historia anterior de un
 *   área (HIA), los hábitos (HBT), desde DL-235 las fotos de chequeo (FCH, por profesional, nunca preseleccionadas) y,
 *   desde DL-239, las fotos de tus comidas (la evidencia visual de DL-125, por componente de Nutrición, nunca
 *   preseleccionada). Cada cosa dice si hoy está dada, si se puede dar y si va preseleccionada;
 * - **qué va preseleccionado** (CMP-D3): lo que la persona nunca decidió. Lo que retiró antes no vuelve preseleccionado;
 * - **qué depende de qué** (CMP-D4): lo de otras áreas, la historia anterior y los hábitos piden el A3 (como sus operaciones
 *   de siempre). La autorización del área, no (API-CON-02 no lo pide). Las fotos de tus comidas piden la autorización de
 *   su área, como API-EVI-02 («B2 reforzado», DL-239);
 * - **qué escribe cada toque**: cada acto con su texto, su versión y su auditoría, como lo escribiría su operación de
 *   siempre, pero solo lo elegido (`renglonesAlCompartir`, `habitosAlCompartir`), sin extender en silencio lo que ya estaba.
 */
import { ALCANCES, type Alcance } from './alcance';
import { laMatrizDejaVerElPlan, type NivelDeResumen, type TextosAceptados } from './contratos-resumenes-compartidos';
import { comoLosRecibe, renglonesDeLaAutorizacion, type ProfesionalDeLaPersona, type RenglonDeLaAutorizacion } from './habitos-de-la-persona';
import { huboOtroAntes } from './historia-anterior';
import { esAreaConPlan, type RenglonDeResumen } from './resumenes-compartidos';

// ─── Lo que se comparte ─────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Las cosas que se pueden compartir, en el orden en que se muestran. DL-235 (ratificada por Dirección el 2026-12-10) suma la sexta, `CHECK_IN_PHOTOS`:
 * las fotos de chequeo, por profesional, con su permiso propio. Solo se lista con la función prendida y a un cliente que la
 * sabe mostrar (`fotos` de `EstadoParaCompartir`), y **nunca va preseleccionada**: ni en la pantalla única al aceptar el
 * vínculo («Aceptar y compartir»), ni en «Compartir todo».
 */
export const TIPOS_DE_LO_QUE_SE_COMPARTE = ['HEALTH_DATA', 'AREA_CONSENT', 'SUMMARY', 'PREVIOUS_HISTORY', 'HABITS', 'CHECK_IN_PHOTOS', 'VISUAL_EVIDENCE'] as const;
export type TipoDeLoQueSeComparte = (typeof TIPOS_DE_LO_QUE_SE_COMPARTE)[number];

/**
 * DL-239 · las que piden la autorización de su área (el B2 del mismo componente, vigente o elegido en el mismo toque): las
 * fotos de tus comidas (`VISUAL_EVIDENCE`), como API-EVI-02. No piden el A3: API-EVI-02 tampoco.
 */
export const PIDEN_EL_B2: ReadonlySet<TipoDeLoQueSeComparte> = new Set(['VISUAL_EVIDENCE']);

/**
 * Las que piden el A3 vigente (o elegido en el mismo toque), como API-RES-02, API-HIA-02 y API-HBT-03 (CMP-D4). Las fotos
 * de chequeo también: sin el A3, BE no guarda ni muestra datos de salud.
 */
export const PIDEN_EL_A3: ReadonlySet<TipoDeLoQueSeComparte> = new Set(['SUMMARY', 'PREVIOUS_HISTORY', 'HABITS', 'CHECK_IN_PHOTOS']);

/**
 * Las que se pueden retirar una por una con API-CMP-03. El A3, el B2 y la historia anterior tienen su operación de siempre.
 * Las fotos de chequeo se retiran solo por acá (DL-235). DL-239 (revisión del PR 396): las fotos de tus comidas también,
 * desde «Quién ve qué», para que todo lo que se comparte se retire en un solo lugar (API-EVI-04 sigue igual).
 */
export const SE_RETIRAN_CON_CMP: ReadonlySet<TipoDeLoQueSeComparte> = new Set(['SUMMARY', 'HABITS', 'CHECK_IN_PHOTOS', 'VISUAL_EVIDENCE']);

/** Un componente de vínculo de la persona (también los terminados: dicen si hubo otro profesional antes en un área). */
export interface ComponenteParaCompartir {
  readonly id: string;
  readonly profesionalId: string;
  readonly alcance: Alcance;
  readonly estado: 'ACEPTADO' | 'PAUSADO' | 'FINALIZADO';
  /** ISO 8601: cuándo empezó. */
  readonly inicio: string;
}

/** Los ids de los textos vigentes de cada acto (el de B2 depende del perfil de cada profesional: va por componente). */
export interface TextosParaCompartir {
  readonly datosDeSalud: string;
  readonly resumen: string;
  readonly resumenYPlan: string;
  readonly historiaAnterior: string;
  readonly habitos: string;
  /** DL-235: el de las fotos de chequeo. Solo hace falta con `fotos.ofrecidas`. */
  readonly fotosDeChequeo?: string;
  /** DL-239: el de las fotos de tus comidas (`EVIDENCIA_VISUAL`). Solo hace falta con `evidencia.ofrecida`. */
  readonly evidenciaVisual?: string;
}

/**
 * DL-239 · las fotos de tus comidas (la evidencia visual de DL-125, 08 §12.4), en la pantalla de los permisos: un acto por
 * componente de Nutrición. Sin esto en el estado (un cliente que no la sabe mostrar en esta pantalla), no se lista ni
 * cambia la versión de lo que se vio. El pedido puntual de siempre (API-EVI-01 y 02) sigue igual.
 */
export interface EvidenciaParaCompartir {
  /** Si se lista: un cliente que declara `sharing-visual-evidence-1`. */
  readonly ofrecida: boolean;
  /** Los componentes de Nutrición con su acto vigente, y desde cuándo. */
  readonly porComponente: ReadonlyMap<string, { readonly desde: string }>;
}

/**
 * DL-235 (ratificada por Dirección el 2026-12-10) · el permiso propio de las fotos de chequeo, por profesional. Sin esto en el estado (la función
 * apagada, o un cliente que no las sabe mostrar), no se lista ni cambia la versión de lo que se vio: todo queda como antes.
 */
export interface FotosParaCompartir {
  /** Si se listan: la función prendida y el cliente que declara `check-in-photos-1`. */
  readonly ofrecidas: boolean;
  /** Los profesionales a los que se les pueden ofrecer (el interruptor por profesional); `null`, a todos. */
  readonly profesionales: ReadonlySet<string> | null;
  /** La última versión del permiso con cada profesional que alguna vez lo tuvo. */
  readonly porProfesional: ReadonlyMap<string, { readonly estado: 'ACTIVA' | 'RETIRADA'; readonly version: number; readonly desde: string }>;
}

/**
 * Lo que la persona ya decidió antes (CMP-D3, revisión del PR de WP-COMPARTIR): lo que alguna vez compartió de otras áreas
 * o de sus hábitos, y los pedidos a los que dijo «Ahora no». Con esto, lo que retiró (también una sola cosa, desde «Quién
 * ve qué», con otras que siguen compartidas) o lo que bajó de nivel no vuelve marcado: la versión vigente sola no lo dice.
 */
export interface DecisionesAnteriores {
  /** Cada renglón de lo de otras áreas que estuvo en alguna versión de la autorización (quién recibe, de qué origen y nivel). */
  readonly resumenes: readonly Pick<RenglonDeResumen, 'profesionalId' | 'alcanceDeVinculoId' | 'origenId' | 'area' | 'nivel'>[];
  /** Cada (profesional, componente) que alguna versión de la autorización de los hábitos nombró, los recibiera o no. */
  readonly habitos: readonly { readonly profesionalId: string; readonly alcanceDeVinculoId: string }[];
  /** Por profesional y área, los pedidos de ver un plan cuyo último quedó en «Ahora no». */
  readonly planesNoPorAhora: readonly { readonly profesionalId: string; readonly area: Alcance }[];
  /** Los profesionales cuyo último pedido de ver los hábitos quedó en «Ahora no». */
  readonly habitosNoPorAhora: readonly string[];
}

/** Sin nada decidido antes: lo de una persona que nunca compartió nada ni respondió un pedido. */
export const SIN_DECISIONES_ANTERIORES: DecisionesAnteriores = { resumenes: [], habitos: [], planesNoPorAhora: [], habitosNoPorAhora: [] };

/** Lo que la persona tiene hoy, leído de la base: lo único que necesita la propuesta. */
export interface EstadoParaCompartir {
  readonly componentes: readonly ComponenteParaCompartir[];
  readonly a3: { readonly estado: 'VIGENTE' | 'NUNCA' | 'REVOCADO'; readonly desde: string | null };
  /** El B2 de cada componente que alguna vez lo tuvo: si está vigente, con qué texto lo aceptó y desde cuándo. */
  readonly b2: ReadonlyMap<string, { readonly vigente: boolean; readonly textoId: string | null; readonly desde: string }>;
  /** El texto de B2 aplicable a cada componente sin terminar, según el perfil de su profesional (08 §12.3). */
  readonly textoDeB2: ReadonlyMap<string, string>;
  /** La autorización de lo de otras áreas: su estado, su versión y, si está activa, sus renglones (todos los guardados). */
  readonly resumenes: { readonly estado: 'NUNCA' | 'ACTIVA' | 'RETIRADA'; readonly version: number | null; readonly renglones: readonly RenglonDeResumen[] };
  /** La de los hábitos, y si la persona tiene hábitos para compartir (una versión con alguna respuesta). */
  readonly habitos: { readonly estado: 'NUNCA' | 'ACTIVA' | 'RETIRADA'; readonly version: number | null; readonly renglones: readonly RenglonDeLaAutorizacion[] | null; readonly hayHabitos: boolean };
  /** La última versión de la autorización de la historia anterior de cada componente que la tiene. */
  readonly historia: ReadonlyMap<string, { readonly estado: 'VIGENTE' | 'RETIRADA'; readonly version: number; readonly desde: string }>;
  readonly textos: TextosParaCompartir;
  /** Lo que ya decidió antes: lo retirado o lo que dijo que no no vuelve marcado (CMP-D3). */
  readonly decisiones: DecisionesAnteriores;
  /** DL-235: las fotos de chequeo. Ausente, como apagada. */
  readonly fotos?: FotosParaCompartir;
  /** DL-239: las fotos de tus comidas. Ausente, no se listan. */
  readonly evidencia?: EvidenciaParaCompartir;
}

interface Base {
  /** La clave estable de la cosa: lo que la app manda en API-CMP-02 y 03. */
  readonly clave: string;
  /** Si hoy está dada. */
  readonly dado: boolean;
  /** Desde cuándo está dada (ISO); `null` si no. */
  readonly desde: string | null;
  /** Si se puede dar ahora con API-CMP-02 (no está dada del todo y nada lo impide). */
  readonly ofrecido: boolean;
  /** Si la pantalla única la trae marcada (solo si se ofrece). */
  readonly preseleccionado: boolean;
  /** El id del texto que se acepta al darla. */
  readonly textoId: string;
}

export type LoQueSeComparte =
  | (Base & { readonly tipo: 'HEALTH_DATA' })
  | (Base & { readonly tipo: 'AREA_CONSENT'; readonly componenteId: string; readonly profesionalId: string; readonly area: Alcance })
  | (Base & {
      readonly tipo: 'SUMMARY';
      readonly profesionalId: string;
      readonly area: Alcance;
      /** El nivel que se ofrece (el que se da al elegirla). */
      readonly nivel: NivelDeResumen;
      /** El nivel en que hoy lo ve (el más alto de sus renglones), o `null` si no lo ve: puede ser menos que el que se ofrece. */
      readonly nivelDado: NivelDeResumen | null;
      readonly deQuienes: readonly string[];
    })
  | (Base & { readonly tipo: 'PREVIOUS_HISTORY'; readonly componenteId: string; readonly profesionalId: string; readonly area: Alcance })
  | (Base & { readonly tipo: 'HABITS'; readonly profesionalId: string })
  /** DL-235: las fotos de chequeo, para un profesional. */
  | (Base & { readonly tipo: 'CHECK_IN_PHOTOS'; readonly profesionalId: string })
  /** DL-239: las fotos de tus comidas, para el profesional de un componente de Nutrición. */
  | (Base & { readonly tipo: 'VISUAL_EVIDENCE'; readonly componenteId: string; readonly profesionalId: string; readonly area: Alcance });

// ─── Las claves ─────────────────────────────────────────────────────────────────────────────────────────────────────

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
/** La forma de una clave (en minúsculas, como la da la API). */
export const FORMA_DE_LA_CLAVE = new RegExp(`^(HEALTH_DATA|AREA_CONSENT:${UUID}|SUMMARY:${UUID}:(NUTRICION|ENTRENAMIENTO|ANTROPOMETRIA)|PREVIOUS_HISTORY:${UUID}|HABITS:${UUID}|CHECK_IN_PHOTOS:${UUID}|VISUAL_EVIDENCE:${UUID})$`);
/** Las que se retiran con API-CMP-03. */
export const FORMA_DE_LA_CLAVE_QUE_SE_RETIRA = new RegExp(`^(SUMMARY:${UUID}:(NUTRICION|ENTRENAMIENTO|ANTROPOMETRIA)|HABITS:${UUID}|CHECK_IN_PHOTOS:${UUID}|VISUAL_EVIDENCE:${UUID})$`);

export const claveDe = {
  datosDeSalud: (): string => 'HEALTH_DATA',
  area: (componenteId: string): string => `AREA_CONSENT:${componenteId}`,
  resumen: (profesionalId: string, area: Alcance): string => `SUMMARY:${profesionalId}:${area}`,
  historia: (componenteId: string): string => `PREVIOUS_HISTORY:${componenteId}`,
  habitos: (profesionalId: string): string => `HABITS:${profesionalId}`,
  /** DL-235. */
  fotos: (profesionalId: string): string => `CHECK_IN_PHOTOS:${profesionalId}`,
  /** DL-239: las fotos de tus comidas, por componente de Nutrición. */
  evidencia: (componenteId: string): string => `VISUAL_EVIDENCE:${componenteId}`,
};

/** Lo que dice una clave, para tomar los cerrojos antes de leer (y para API-CMP-03). `null` si no tiene la forma. */
export function leerClave(
  clave: string,
):
  | { readonly tipo: 'HEALTH_DATA' }
  | { readonly tipo: 'AREA_CONSENT' | 'PREVIOUS_HISTORY' | 'VISUAL_EVIDENCE'; readonly componenteId: string }
  | { readonly tipo: 'SUMMARY'; readonly profesionalId: string; readonly area: Alcance }
  | { readonly tipo: 'HABITS' | 'CHECK_IN_PHOTOS'; readonly profesionalId: string }
  | null {
  if (!FORMA_DE_LA_CLAVE.test(clave)) return null;
  const [tipo, a, b] = clave.split(':');
  if (tipo === 'HEALTH_DATA') return { tipo: 'HEALTH_DATA' };
  if (tipo === 'AREA_CONSENT') return { tipo: 'AREA_CONSENT', componenteId: a! };
  if (tipo === 'PREVIOUS_HISTORY') return { tipo: 'PREVIOUS_HISTORY', componenteId: a! };
  if (tipo === 'VISUAL_EVIDENCE') return { tipo: 'VISUAL_EVIDENCE', componenteId: a! };
  if (tipo === 'SUMMARY') return { tipo: 'SUMMARY', profesionalId: a!, area: b as Alcance };
  if (tipo === 'CHECK_IN_PHOTOS') return { tipo: 'CHECK_IN_PHOTOS', profesionalId: a! };
  return { tipo: 'HABITS', profesionalId: a! };
}

// ─── La propuesta ───────────────────────────────────────────────────────────────────────────────────────────────────

const vivos = (e: EstadoParaCompartir): ComponenteParaCompartir[] => e.componentes.filter((c) => c.estado !== 'FINALIZADO');
const unicos = (xs: readonly string[]): string[] => [...new Set(xs)];
const primero = (xs: readonly string[]): string | null => (xs.length === 0 ? null : [...xs].sort()[0]!);

/** Las áreas que lleva un profesional con la persona (sus componentes sin terminar). */
const areasDe = (profesionalId: string, comps: readonly ComponenteParaCompartir[]): Alcance[] => ALCANCES.filter((a) => comps.some((c) => c.profesionalId === profesionalId && c.alcance === a));

/**
 * El nivel que la pantalla única ofrece de un área para un profesional (CMP-D2): «el resumen y el plan vigente» si el área
 * tiene plan y la matriz lo deja (TA-87, «todos con todos»); si no (Antropometría), el resumen.
 */
export function nivelQueSeOfrece(area: Alcance, areasDelReceptor: readonly Alcance[]): NivelDeResumen {
  return esAreaConPlan(area) && laMatrizDejaVerElPlan(area, areasDelReceptor) ? 'SUMMARY_AND_PLAN' : 'SUMMARY';
}

/** Los renglones que siguen valiendo: los de un componente de quien recibe y uno de origen que hoy siguen sin terminar. */
function renglonesVivos(e: EstadoParaCompartir): RenglonDeResumen[] {
  if (e.resumenes.estado !== 'ACTIVA') return [];
  const ids = new Set(vivos(e).map((c) => c.id));
  return e.resumenes.renglones.filter((r) => ids.has(r.alcanceDeVinculoId) && ids.has(r.origenId));
}

const ORDEN_DE_NIVEL: Readonly<Record<NivelDeResumen, number>> = { SUMMARY: 1, SUMMARY_AND_PLAN: 2 };

/**
 * Si la persona ya decidió no compartir lo de un área con un profesional (CMP-D3): alguna vez lo compartió (un renglón con
 * los dos componentes sin terminar todavía) y hoy no lo comparte en ese nivel o más, porque lo retiró o lo bajó; o el último
 * pedido de ese profesional para ver ese plan quedó en «Ahora no». Un renglón que se fue porque su componente terminó no
 * cuenta: la persona no decidió nada (el profesional nuevo del área se ofrece marcado).
 */
function decidioNoCompartirLoDeUnArea(e: EstadoParaCompartir, receptor: string, area: Alcance, vivosIds: ReadonlySet<string>, existentes: readonly RenglonDeResumen[], nivelDado: NivelDeResumen | null): boolean {
  const retiro = e.decisiones.resumenes.some(
    (h) =>
      h.profesionalId === receptor &&
      h.area === area &&
      vivosIds.has(h.alcanceDeVinculoId) &&
      vivosIds.has(h.origenId) &&
      !existentes.some((x) => x.alcanceDeVinculoId === h.alcanceDeVinculoId && x.origenId === h.origenId && ORDEN_DE_NIVEL[x.nivel] >= ORDEN_DE_NIVEL[h.nivel]),
  );
  // El «Ahora no» a un pedido de ver el plan vale mientras no lo comparta con plan (si después lo compartió, ya decidió otra cosa).
  return retiro || (nivelDado !== 'SUMMARY_AND_PLAN' && e.decisiones.planesNoPorAhora.some((p) => p.profesionalId === receptor && p.area === area));
}

/**
 * Si la persona ya decidió sobre sus hábitos con un profesional (CMP-D3): alguna versión de la autorización lo nombró con un
 * componente que sigue sin terminar (los recibía y se los retiró, o le dijo que no), o el último pedido de ese profesional
 * quedó en «Ahora no».
 */
function decidioSobreLosHabitos(e: EstadoParaCompartir, profesionalId: string, vivosIds: ReadonlySet<string>): boolean {
  return e.decisiones.habitos.some((h) => h.profesionalId === profesionalId && vivosIds.has(h.alcanceDeVinculoId)) || e.decisiones.habitosNoPorAhora.includes(profesionalId);
}

/**
 * Los pares (quién recibe, de qué área) que se pueden compartir. Con un componente al aceptar, solo los que lo tocan: lo de
 * las otras áreas para ese profesional y, recíprocamente, lo de su área para los otros profesionales de la persona (CMP-D2).
 */
function paresDeResumen(comps: readonly ComponenteParaCompartir[], estos: readonly ComponenteParaCompartir[] | null): { readonly receptor: string; readonly area: Alcance }[] {
  const profesionales = unicos(comps.map((c) => c.profesionalId)).sort();
  if (estos === null) return profesionales.flatMap((receptor) => ALCANCES.map((area) => ({ receptor, area })));
  // DL-243: con varios componentes al aceptar (un grupo de invitaciones), la unión de los pares de cada uno, sin repetir.
  const pares = estos.flatMap((este) => [...ALCANCES.map((area) => ({ receptor: este.profesionalId, area })), ...profesionales.filter((p) => p !== este.profesionalId).map((receptor) => ({ receptor, area: este.alcance }))]);
  return pares.filter((p, i) => pares.findIndex((q) => q.receptor === p.receptor && q.area === p.area) === i);
}

/**
 * Lo que la persona puede compartir hoy, con lo que ya está dado. Con `alAceptar` (el componente del vínculo recién
 * aceptado, o el que se revisa desde el vínculo), solo lo que lo toca; sin él, todo (la tarjeta única y «Quién ve qué»).
 * DL-243: también varios componentes a la vez (los de un grupo de invitaciones, del mismo profesional): lo que toca a
 * alguno, una sola vez (los hábitos y las fotos de chequeo, una vez por profesional). Un componente terminado no tiene nada
 * para dar.
 */
export function loQueSePuedeCompartir(e: EstadoParaCompartir, alAceptar: string | readonly string[] | null): LoQueSeComparte[] {
  const comps = vivos(e);
  const pedidos = alAceptar === null ? null : typeof alAceptar === 'string' ? [alAceptar] : unicos(alAceptar);
  const estos = pedidos === null ? null : pedidos.flatMap((id) => e.componentes.filter((c) => c.id === id && c.estado !== 'FINALIZADO'));
  if (estos !== null && estos.length === 0) return [];
  const profesionalesDeEstos = estos === null ? null : unicos(estos.map((c) => c.profesionalId));
  const items: LoQueSeComparte[] = [];

  // El tratamiento de los datos de salud (A3): sin él, ningún profesional ve nada, y lo demás no se puede compartir.
  const a3 = e.a3.estado === 'VIGENTE';
  items.push({ tipo: 'HEALTH_DATA', clave: claveDe.datosDeSalud(), dado: a3, desde: a3 ? e.a3.desde : null, ofrecido: !a3, preseleccionado: e.a3.estado === 'NUNCA', textoId: e.textos.datosDeSalud });

  // La autorización del área (B2), por componente: se ofrece con el vínculo aceptado, si no está vigente con el texto de hoy.
  for (const c of estos ?? comps) {
    const texto = e.textoDeB2.get(c.id);
    if (!texto) continue;
    const b2 = e.b2.get(c.id);
    const vigente = b2?.vigente === true;
    const ofrecido = c.estado === 'ACEPTADO' && !(vigente && b2?.textoId === texto);
    if (!vigente && !ofrecido) continue;
    // Revocada antes, no vuelve marcada (CMP-D3); una versión nueva del texto de un B2 vigente, sí.
    const preseleccionado = ofrecido && (b2 === undefined || vigente);
    items.push({ tipo: 'AREA_CONSENT', clave: claveDe.area(c.id), componenteId: c.id, profesionalId: c.profesionalId, area: c.alcance, dado: vigente, desde: vigente ? (b2?.desde ?? null) : null, ofrecido, preseleccionado, textoId: texto });
  }

  // Lo de otras áreas (RES), por par: dado si ya recibe algo; se ofrece si falta algún renglón en el nivel que se ofrece.
  const existentes = renglonesVivos(e);
  const vivosIds = new Set(comps.map((c) => c.id));
  for (const { receptor, area } of paresDeResumen(comps, estos)) {
    const propios = comps.filter((c) => c.profesionalId === receptor);
    const origenes = comps.filter((c) => c.profesionalId !== receptor && c.alcance === area);
    if (propios.length === 0 || origenes.length === 0 || propios.some((c) => c.alcance === area)) continue;
    const nivel = nivelQueSeOfrece(area, areasDe(receptor, comps));
    const delPar = existentes.filter((r) => r.profesionalId === receptor && r.area === area);
    const completo = propios.every((r) => origenes.every((o) => delPar.some((x) => x.alcanceDeVinculoId === r.id && x.origenId === o.id && x.nivel === nivel)));
    const dado = delPar.length > 0;
    const nivelDado: NivelDeResumen | null = !dado ? null : delPar.some((r) => r.nivel === 'SUMMARY_AND_PLAN') ? 'SUMMARY_AND_PLAN' : 'SUMMARY';
    items.push({
      tipo: 'SUMMARY',
      clave: claveDe.resumen(receptor, area),
      profesionalId: receptor,
      area,
      nivel,
      nivelDado,
      deQuienes: unicos(origenes.map((o) => o.profesionalId)).sort(),
      dado,
      desde: dado ? primero(delPar.map((r) => r.desde)) : null,
      ofrecido: !completo,
      // Lo retirado (todo, o solo este par), lo bajado de nivel o un «Ahora no» a su pedido no vuelve marcado (CMP-D3).
      preseleccionado: !completo && e.resumenes.estado !== 'RETIRADA' && !decidioNoCompartirLoDeUnArea(e, receptor, area, vivosIds, existentes, nivelDado),
      textoId: nivel === 'SUMMARY_AND_PLAN' ? e.textos.resumenYPlan : e.textos.resumen,
    });
  }

  // La historia anterior (HIA), por componente: solo si antes hubo otro profesional en esa área (HA-T06).
  const todos = e.componentes.map((c) => ({ profesionalId: c.profesionalId, alcance: c.alcance, inicio: c.inicio }));
  for (const c of estos ?? comps) {
    if (!huboOtroAntes({ profesionalId: c.profesionalId, alcance: c.alcance, inicio: c.inicio }, todos)) continue;
    const h = e.historia.get(c.id);
    const dado = h?.estado === 'VIGENTE';
    items.push({ tipo: 'PREVIOUS_HISTORY', clave: claveDe.historia(c.id), componenteId: c.id, profesionalId: c.profesionalId, area: c.alcance, dado, desde: dado ? (h?.desde ?? null) : null, ofrecido: !dado, preseleccionado: !dado && h === undefined, textoId: e.textos.historiaAnterior });
  }

  // Los hábitos (HBT, que incluyen el registro diario), por profesional. DL-239: se ofrecen **siempre**, también a quien
  // todavía no cargó ninguno (antes, CMP-D5, solo si ya tenía o ya los compartía): la autorización es por profesional, no
  // por versión, y vale para lo que cargue después, como en API-HBT-03.
  for (const p of profesionalesDeEstos ?? unicos(comps.map((c) => c.profesionalId)).sort()) {
    const suyos = comps.filter((c) => c.profesionalId === p).map((c) => ({ alcanceDeVinculoId: c.id, alcance: c.alcance, estado: c.estado as 'ACEPTADO' | 'PAUSADO' }));
    if (suyos.length === 0) continue;
    const como = e.habitos.estado === 'ACTIVA' ? comoLosRecibe(suyos, p, e.habitos.renglones) : { sharing: 'DOES_NOT_RECEIVE' as const, sharedSince: null };
    const dado = como.sharing === 'RECEIVES';
    const ofrecido = !dado;
    // Lo retirado o un «no» (también de una versión anterior a un retiro de todo) no vuelve marcado (CMP-D3).
    const preseleccionado = ofrecido && (e.habitos.estado === 'NUNCA' || (e.habitos.estado === 'ACTIVA' && como.sharing === 'NOT_ASKED')) && !decidioSobreLosHabitos(e, p, vivosIds);
    items.push({ tipo: 'HABITS', clave: claveDe.habitos(p), profesionalId: p, dado, desde: dado ? como.sharedSince : null, ofrecido, preseleccionado, textoId: e.textos.habitos });
  }

  // DL-235 · las fotos de chequeo (FCH), por profesional: con la función prendida, a un cliente que las sabe mostrar, y
  // con el profesional habilitado. Un permiso propio, aparte: **nunca preseleccionado**, aunque la persona nunca haya
  // decidido nada. Es el dato más sensible que guarda BE: se elige una por una, con su texto a la vista.
  const fotos = e.fotos;
  if (fotos?.ofrecidas && e.textos.fotosDeChequeo) {
    for (const p of profesionalesDeEstos ?? unicos(comps.map((c) => c.profesionalId)).sort()) {
      if (!comps.some((c) => c.profesionalId === p)) continue;
      const ultima = fotos.porProfesional.get(p);
      const dado = ultima?.estado === 'ACTIVA';
      // Un profesional que no tiene la función (el interruptor por profesional) no se ofrece; si ya las veía, se lista
      // como dado para que la persona lo pueda retirar.
      const habilitado = fotos.profesionales === null || fotos.profesionales.has(p);
      if (!dado && !habilitado) continue;
      items.push({ tipo: 'CHECK_IN_PHOTOS', clave: claveDe.fotos(p), profesionalId: p, dado, desde: dado ? (ultima?.desde ?? null) : null, ofrecido: !dado && habilitado, preseleccionado: false, textoId: e.textos.fotosDeChequeo });
    }
  }

  // DL-239 · las fotos de tus comidas (la evidencia visual de DL-125), por componente de Nutrición: a un cliente que las
  // sabe mostrar acá. Como las fotos de chequeo, **nunca preseleccionadas**. Se ofrecen con el vínculo aceptado y su
  // autorización del área a la vista (vigente, o para dar en este mismo toque): API-EVI-02 la pide.
  const evidencia = e.evidencia;
  if (evidencia?.ofrecida && e.textos.evidenciaVisual) {
    for (const c of estos ?? comps) {
      if (c.alcance !== 'NUTRICION') continue;
      const vigente = evidencia.porComponente.get(c.id);
      const dado = vigente !== undefined;
      const conSuArea = items.some((i) => i.tipo === 'AREA_CONSENT' && i.componenteId === c.id);
      const ofrecido = !dado && c.estado === 'ACEPTADO' && conSuArea;
      if (!dado && !ofrecido) continue;
      items.push({ tipo: 'VISUAL_EVIDENCE', clave: claveDe.evidencia(c.id), componenteId: c.id, profesionalId: c.profesionalId, area: c.alcance, dado, desde: vigente?.desde ?? null, ofrecido, preseleccionado: false, textoId: e.textos.evidenciaVisual });
    }
  }
  return items;
}

// ─── La versión de lo que se vio ────────────────────────────────────────────────────────────────────────────────────

/** cyrb53: un hash corto y estable, sin cripto (la versión no protege nada: solo dice si algo cambió). */
function hashCorto(texto: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/**
 * La versión de lo que la persona vio (CMP-D6): cambia si cambia cualquier cosa que la propuesta mira (un vínculo, el A3, un
 * B2, una autorización o si hay hábitos). API-CMP-02 la compara con la de la base, con los cerrojos tomados: si no es la
 * misma, 409 VERSION_CONFLICT y la app vuelve a leer. Los textos no entran: los compara aparte (409 CONSENT_VERSION_STALE).
 */
export function versionDeLoQueSeComparte(e: EstadoParaCompartir): string {
  const ordenadas = (xs: string[]) => xs.sort();
  const partes = [
    `a3:${e.a3.estado}`,
    ...ordenadas(e.componentes.map((c) => `c:${c.id}:${c.estado}`)),
    ...ordenadas([...e.b2.entries()].map(([id, b]) => `b2:${id}:${b.vigente}:${b.textoId ?? ''}`)),
    `res:${e.resumenes.estado}:${e.resumenes.version ?? 0}`,
    `hbt:${e.habitos.estado}:${e.habitos.version ?? 0}:${e.habitos.hayHabitos}`,
    ...ordenadas([...e.historia.entries()].map(([id, h]) => `hia:${id}:${h.version}`)),
    // DL-235: solo con las fotos ofrecidas. Apagadas (o un cliente que no las conoce), la versión es la de siempre.
    ...(e.fotos?.ofrecidas ? ordenadas([...e.fotos.porProfesional.entries()].map(([id, f]) => `fch:${id}:${f.version}`)) : []),
    // DL-239: lo mismo con las fotos de tus comidas: sin listarlas, la versión es la de siempre.
    ...(e.evidencia?.ofrecida ? ordenadas([...e.evidencia.porComponente.entries()].map(([id, v]) => `evi:${id}:${v.desde}`)) : []),
  ];
  return `p${hashCorto(partes.join('|'))}`;
}

// ─── La elección ────────────────────────────────────────────────────────────────────────────────────────────────────

/** Si con esta elección hay A3: dado, o elegido en el mismo toque. */
function conElA3(items: readonly LoQueSeComparte[], elegidas: ReadonlySet<string>): boolean {
  const a3 = items.find((i) => i.tipo === 'HEALTH_DATA');
  return a3?.dado === true || elegidas.has(claveDe.datosDeSalud());
}

/** DL-239 · si con esta elección hay autorización del área de ese componente: vigente, o elegida en el mismo toque. */
function conElB2(items: readonly LoQueSeComparte[], elegidas: ReadonlySet<string>, componenteId: string): boolean {
  const b2 = items.find((i) => i.tipo === 'AREA_CONSENT' && i.componenteId === componenteId);
  return b2?.dado === true || elegidas.has(claveDe.area(componenteId));
}

/**
 * Si una cosa se puede elegir con lo demás que está elegido: lo que pide el A3, solo con el A3; lo que pide la autorización
 * de su área (DL-239), solo con ella.
 */
export function sePuedeElegir(items: readonly LoQueSeComparte[], elegidas: ReadonlySet<string>, clave: string): boolean {
  const item = items.find((i) => i.clave === clave);
  if (!item || !item.ofrecido) return false;
  if (item.tipo === 'VISUAL_EVIDENCE' && !conElB2(items, elegidas, item.componenteId)) return false;
  return !PIDEN_EL_A3.has(item.tipo) || conElA3(items, elegidas);
}

/** Lo elegido, sin lo que no se puede dar con lo demás (sacar el A3 saca lo que lo pide). */
export function eleccionCoherente(items: readonly LoQueSeComparte[], elegidas: ReadonlySet<string>): Set<string> {
  return new Set([...elegidas].filter((k) => sePuedeElegir(items, elegidas, k)));
}

/** Lo que trae marcado la pantalla única: lo ofrecido y preseleccionado, coherente (CMP-D3). */
export function eleccionInicial(items: readonly LoQueSeComparte[]): Set<string> {
  return eleccionCoherente(items, new Set(items.filter((i) => i.ofrecido && i.preseleccionado).map((i) => i.clave)));
}

/** Los ids de los textos que se aceptan con una elección, sin repetir, en el orden de las cosas. */
export function textosDeLaEleccion(items: readonly LoQueSeComparte[], elegidas: ReadonlySet<string>): string[] {
  return unicos(items.filter((i) => elegidas.has(i.clave)).map((i) => i.textoId));
}

/** Los códigos de los problemas de una elección, en `details.issues` del 422. */
export const CODIGO_DE_PROBLEMA_DE_LA_ELECCION = {
  /** Esa cosa no está en lo que hoy se puede dar: ya está dada, no existe, es ajena o no tiene la forma. */
  NOT_AVAILABLE: 'SHARING_CHOICE_NOT_AVAILABLE',
  /** Falta aceptar el texto de algo elegido. */
  TEXT_REQUIRED: 'SHARING_TEXT_REQUIRED',
} as const;

export type ResultadoDeLaEleccion =
  | { readonly ok: true; readonly elegidos: readonly LoQueSeComparte[] }
  | { readonly ok: false; readonly motivo: 'NO_DISPONIBLE'; readonly issues: readonly { readonly code: string; readonly path: string }[] }
  | { readonly ok: false; readonly motivo: 'FALTA_EL_TEXTO'; readonly issues: readonly { readonly code: string; readonly path: string }[] }
  | { readonly ok: false; readonly motivo: 'SIN_EL_A3' }
  /** DL-239: las fotos de tus comidas sin la autorización de su área, como API-EVI-02 (422 RELATIONSHIP_NOT_READY_FOR_CONSENT). */
  | { readonly ok: false; readonly motivo: 'SIN_EL_B2' }
  | { readonly ok: false; readonly motivo: 'TEXTO_VIEJO' };

/**
 * Lo que pide API-CMP-02 de la elección, en orden (la versión ya se comparó antes):
 * 1. cada clave tiene que ser algo que hoy se ofrece (si no, 422 SHARING_CHOICE_NOT_AVAILABLE, una por clave: lo ajeno y
 *    lo inexistente dan lo mismo);
 * 2. lo que pide el A3, con el A3 (si no, 403, como sus operaciones de siempre);
 * 3. cada texto aceptado tiene que ser uno de los vigentes de lo que se ofrece (si no, 409 CONSENT_VERSION_STALE), y cada
 *    cosa elegida, con su texto aceptado (si falta, 422 SHARING_TEXT_REQUIRED). La mostrada es la aceptada (08 §12.2).
 */
export function revisarLaEleccion(items: readonly LoQueSeComparte[], claves: readonly string[], textosAceptados: readonly string[]): ResultadoDeLaEleccion {
  const porClave = new Map(items.map((i) => [i.clave, i] as const));
  const noDisponibles = claves.flatMap((k, i) => (porClave.get(k)?.ofrecido === true ? [] : [{ code: CODIGO_DE_PROBLEMA_DE_LA_ELECCION.NOT_AVAILABLE, path: `choices[${i}]` }]));
  if (noDisponibles.length > 0) return { ok: false, motivo: 'NO_DISPONIBLE', issues: noDisponibles };
  const elegidas = new Set(claves);
  const elegidos = items.filter((i) => elegidas.has(i.clave));
  if (elegidos.some((i) => PIDEN_EL_A3.has(i.tipo)) && !conElA3(items, elegidas)) return { ok: false, motivo: 'SIN_EL_A3' };
  if (elegidos.some((i) => i.tipo === 'VISUAL_EVIDENCE' && !conElB2(items, elegidas, i.componenteId))) return { ok: false, motivo: 'SIN_EL_B2' };
  const vigentes = new Set(items.filter((i) => i.ofrecido).map((i) => i.textoId));
  if (textosAceptados.some((t) => !vigentes.has(t))) return { ok: false, motivo: 'TEXTO_VIEJO' };
  const aceptados = new Set(textosAceptados);
  const sinTexto = elegidos.flatMap((i) => (aceptados.has(i.textoId) ? [] : [{ code: CODIGO_DE_PROBLEMA_DE_LA_ELECCION.TEXT_REQUIRED, path: `acceptedTextIds` }]));
  if (sinTexto.length > 0) return { ok: false, motivo: 'FALTA_EL_TEXTO', issues: sinTexto.slice(0, 1) };
  return { ok: true, elegidos };
}

// ─── Lo que escribe cada acto ───────────────────────────────────────────────────────────────────────────────────────

/** Un componente sin terminar, con la forma de lo de otras áreas. */
export interface ComponenteDeResumen {
  readonly profesionalId: string;
  readonly alcanceDeVinculoId: string;
  readonly alcance: Alcance;
}

/**
 * Los renglones de la versión nueva de lo de otras áreas (CMP-D7): los que ya valían, tal cual, más los de cada par elegido
 * (por cada componente de quien recibe y cada componente de origen, en el nivel que se ofrece). Uno que ya estaba en ese
 * nivel conserva su «desde»; uno nuevo o que sube, `ahora`. A diferencia de API-RES-02 (la lista completa por permisos),
 * no extiende en silencio un par que la persona no eligió a un componente de origen nuevo.
 */
export function renglonesAlCompartir(p: {
  readonly componentes: readonly ComponenteDeResumen[];
  readonly anteriores: readonly RenglonDeResumen[];
  readonly elegidos: readonly { readonly profesionalId: string; readonly area: Alcance; readonly nivel: NivelDeResumen }[];
  readonly ahora: string;
}): RenglonDeResumen[] {
  const ids = new Set(p.componentes.map((c) => c.alcanceDeVinculoId));
  const renglones = new Map<string, RenglonDeResumen>(p.anteriores.filter((r) => ids.has(r.alcanceDeVinculoId) && ids.has(r.origenId)).map((r): [string, RenglonDeResumen] => [`${r.alcanceDeVinculoId}|${r.origenId}`, r]));
  for (const e of p.elegidos) {
    const propios = p.componentes.filter((c) => c.profesionalId === e.profesionalId);
    const origenes = p.componentes.filter((c) => c.profesionalId !== e.profesionalId && c.alcance === e.area);
    for (const r of propios) {
      for (const o of origenes) {
        const clave = `${r.alcanceDeVinculoId}|${o.alcanceDeVinculoId}`;
        const antes = renglones.get(clave);
        if (antes && antes.nivel === e.nivel) continue;
        renglones.set(clave, { profesionalId: e.profesionalId, alcanceDeVinculoId: r.alcanceDeVinculoId, origenId: o.alcanceDeVinculoId, area: e.area, nivel: e.nivel, desde: p.ahora });
      }
    }
  }
  return [...renglones.values()].sort((a, b) => a.alcanceDeVinculoId.localeCompare(b.alcanceDeVinculoId) || a.origenId.localeCompare(b.origenId));
}

/** Los textos que se aceptan con los pares elegidos, por nivel (un texto por nivel, Dirección, 2026-11-07). */
export function textosDeLosResumenesElegidos(elegidos: readonly { readonly nivel: NivelDeResumen }[], textos: Pick<TextosParaCompartir, 'resumen' | 'resumenYPlan'>): TextosAceptados {
  return { summary: elegidos.some((e) => e.nivel === 'SUMMARY') ? textos.resumen : null, summaryAndPlan: elegidos.some((e) => e.nivel === 'SUMMARY_AND_PLAN') ? textos.resumenYPlan : null };
}

/** Retirar un par (API-CMP-03): los renglones que valen, sin los de ese profesional y esa área. */
export function renglonesSinElPar(anteriores: readonly RenglonDeResumen[], componentes: readonly ComponenteDeResumen[], profesionalId: string, area: Alcance): RenglonDeResumen[] {
  const ids = new Set(componentes.map((c) => c.alcanceDeVinculoId));
  return anteriores.filter((r) => ids.has(r.alcanceDeVinculoId) && ids.has(r.origenId) && !(r.profesionalId === profesionalId && r.area === area));
}

/**
 * Los renglones de la versión nueva de los hábitos (CMP-D7): los que hoy los reciben siguen y se suman los elegidos. Los
 * `declinados` quedan nombrados como que no los ven, si quien llama sabe que la persona les dijo que no en este acto
 * (API-CMP-02 no lo sabe y no manda ninguno). Quien no se nombró sigue como estaba (o `NOT_ASKED`).
 */
export function habitosAlCompartir(p: {
  readonly profesionales: readonly ProfesionalDeLaPersona[];
  readonly anteriores: readonly RenglonDeLaAutorizacion[] | null;
  readonly elegidos: readonly string[];
  readonly declinados: readonly string[];
  readonly ahora: string;
}): RenglonDeLaAutorizacion[] {
  const vivos = new Set(p.profesionales.map((x) => x.profesionalId));
  const reciben = (p.anteriores ?? []).filter((r) => r.incluido && vivos.has(r.profesionalId)).map((r) => r.profesionalId);
  const incluidos = new Set([...reciben, ...p.elegidos]);
  return renglonesDeLaAutorizacion({ profesionales: p.profesionales, anteriores: p.anteriores, incluidos, declinados: new Set(p.declinados.filter((d) => !incluidos.has(d))), ahora: p.ahora });
}

/** Retirar los hábitos a un profesional (API-CMP-03): los demás siguen; él queda como que no los ve. Sin nadie, `null` (retirada). */
export function habitosSinElProfesional(p: { readonly profesionales: readonly ProfesionalDeLaPersona[]; readonly anteriores: readonly RenglonDeLaAutorizacion[]; readonly profesionalId: string; readonly ahora: string }): RenglonDeLaAutorizacion[] | null {
  const vivos = new Set(p.profesionales.map((x) => x.profesionalId));
  const incluidos = new Set(p.anteriores.filter((r) => r.incluido && vivos.has(r.profesionalId) && r.profesionalId !== p.profesionalId).map((r) => r.profesionalId));
  if (incluidos.size === 0) return null;
  return renglonesDeLaAutorizacion({ profesionales: p.profesionales, anteriores: p.anteriores, incluidos, declinados: new Set([p.profesionalId]), ahora: p.ahora });
}
