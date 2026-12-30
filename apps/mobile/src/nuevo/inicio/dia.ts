/**
 * El día de Inicio, sin dibujo: qué va en el aro y a qué hora, qué queda en el centro y qué dice cada cosa. Es lógica pura,
 * para probarla sin teléfono (`dia.test.ts`); la pantalla está en `pantalla.tsx`.
 *
 * Las reglas son las de BE:
 * - **«La que sigue» sale del orden del plan** (`../../comidas-de-hoy.ts`; AV2-D1, paso 1, ratificado por Dirección el
 *   2026-11-11). La hora no decide cuál es: solo ubica cada plato en el aro y elige la palabra («Ahora», «Después», «Sin
 *   anotar»).
 * - **El plan no trae horas.** Cada comida va a la hora en que la persona suele hacerla: la mediana de sus registros de
 *   los últimos catorce días, por el nombre de la comida (cada tipo de día tiene sus propias comidas, con el mismo
 *   nombre). Sin registros suficientes, las comidas se reparten en el día en el orden del plan y no se escribe ninguna
 *   hora: BE no inventa una, y la hora habitual nunca es una meta.
 * - **Lo registrado va a la hora en que ocurrió.** Lo deshecho no cuenta.
 * - **Nada califica.** Una comida sin registrar queda punteada, sin palabras de falta, y la semana cuenta lo que hay.
 */
import type { HoyConOpcionesResponse, RegistroDeComida } from '@be/domain';
import { estadosDeLasComidas, laQueSigueEnElPlan, registroDeLaComida, type EstadoDeLaComida } from '../../comidas-de-hoy';

export type ComidaDelPlan = HoyConOpcionesResponse['data']['meals'][number];
export type OpcionDelPlan = ComidaDelPlan['options'][number];

// ─── Las horas ──────────────────────────────────────────────────────────────────────────────────

/** «13:15» en horas con decimales: 13,25. Lo que no es una hora vale 0. */
export function horaDecimal(hhmm: string): number {
  const m = /^(\d{1,2})\D(\d{2})/.exec(hhmm.trim());
  return m ? (Number(m[1]) % 24) + Number(m[2]) / 60 : 0;
}

/** 13,25 como «13:15», de 24 h y al minuto. */
export function enHora(horas: number): string {
  const minutos = Math.round((((horas % 24) + 24) % 24) * 60) % (24 * 60);
  return `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;
}

/** El nombre de una comida para comparar: sin mayúsculas, sin tildes y sin espacios de más. */
export const sinAdornos = (nombre: string): string =>
  nombre
    .trim()
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');

/** Antes de esta hora, lo que pasó cuenta como la noche del día anterior: una cena a las 00:30 no es un desayuno. */
const MADRUGADA_HASTA = 4;

/** La mediana de unas horas del día, con la madrugada contada como el final de la noche. `null` sin horas. */
export function horaDelMedio(horas: readonly number[]): number | null {
  if (horas.length === 0) return null;
  const corridas = horas.map((h) => (h < MADRUGADA_HASTA ? h + 24 : h)).sort((a, b) => a - b);
  const medio = Math.floor(corridas.length / 2);
  const mediana = corridas.length % 2 === 1 ? corridas[medio] : (corridas[medio - 1] + corridas[medio]) / 2;
  return mediana % 24;
}

export interface HoraHabitual {
  readonly hora: number;
  /** En cuántos registros se apoya. */
  readonly veces: number;
}

/** Con menos registros que estos, no hay una hora habitual: sería adivinar. */
export const REGISTROS_PARA_UNA_HORA_HABITUAL = 3;

type RegistroConHora = Pick<RegistroDeComida, 'occurredAt' | 'annulment' | 'meal'>;

/**
 * La hora en que la persona suele hacer cada comida, por su nombre sin adornos: la mediana de lo que registró. Los
 * registros deshechos y los que no son de una comida no cuentan.
 */
export function horasHabituales(registros: readonly RegistroConHora[], horaDe: (iso: string) => number, minimo = REGISTROS_PARA_UNA_HORA_HABITUAL): ReadonlyMap<string, HoraHabitual> {
  const porComida = new Map<string, number[]>();
  for (const r of registros) {
    if (r.annulment !== null || !r.meal) continue;
    const clave = sinAdornos(r.meal.label);
    porComida.set(clave, [...(porComida.get(clave) ?? []), horaDe(r.occurredAt)]);
  }
  const habituales = new Map<string, HoraHabitual>();
  for (const [clave, horas] of porComida) {
    const hora = horaDelMedio(horas);
    if (hora !== null && horas.length >= minimo) habituales.set(clave, { hora, veces: horas.length });
  }
  return habituales;
}

/**
 * Los días que ya tienen esa comida anotada: BE guarda una por comida y por día, y volver a anotarla la contaría dos veces.
 * Se busca por la comida del plan y también por su nombre, porque un día de descanso o el plan de antes tienen su propia
 * «Cena». Si el plan tiene dos comidas con el mismo nombre (dos colaciones), el nombre no alcanza y vale solo la comida.
 */
export function diasConLaComida(registros: readonly Pick<RegistroDeComida, 'localDate' | 'annulment' | 'meal'>[], comida: { readonly mealId: string; readonly label: string }, delPlan: readonly { readonly label: string }[]): string[] {
  const nombre = sinAdornos(comida.label);
  const unica = delPlan.filter((c) => sinAdornos(c.label) === nombre).length <= 1;
  const dias = registros.filter((r) => r.annulment === null && r.meal !== null && (r.meal.mealId === comida.mealId || (unica && sinAdornos(r.meal.label) === nombre))).map((r) => r.localDate);
  return [...new Set(dias)];
}

/**
 * Las comidas del plan, cada una con su registro del día. Primero vale la comida misma (`mealId`). Pero ese código cambia
 * si el plan se vuelve a activar o si la persona elige otro tipo de día, y lo que ya comió sigue siendo su desayuno: lo que
 * no encontró su comida se une por el nombre. Con la duda no se adivina, y queda como algo aparte:
 * - si el nombre se repite en el plan, o lo anotado viene de más de una comida;
 * - si se anotó en este mismo tipo de día (`tipoDeDia`): al corregir un plan los códigos se conservan, así que esa comida ya
 *   no está, y la que se llama igual es otra (se sacó la colación de la mañana y quedó la de la tarde).
 *
 * El teléfono no recibe las comidas del plan anterior: si ese otro día tenía dos con el mismo nombre, acá no se sabe.
 */
export function conSuRegistro<C extends Pick<ComidaDelPlan, 'mealId' | 'label' | 'recordId'>>(comidas: readonly C[], registros: readonly RegistroDeComida[], tipoDeDia: string | null = null): C[] {
  const vigentes = registros.filter((r) => r.annulment === null);
  const propios = comidas.map((c) => registroDeLaComida(c, vigentes));
  const usados = new Set(propios.map((r) => r?.recordId));
  const delPlan = new Set(comidas.map((c) => c.mealId));
  return comidas.map((c, i) => {
    if (propios[i] || c.recordId !== null) return c;
    const nombre = sinAdornos(c.label);
    if (nombre === '' || comidas.filter((x) => sinAdornos(x.label) === nombre).length > 1) return c;
    const suyos = vigentes.filter((r) => r.meal !== null && !delPlan.has(r.meal.mealId) && !usados.has(r.recordId) && sinAdornos(r.meal.label) === nombre);
    if (new Set(suyos.map((r) => r.meal?.mealId)).size > 1 || suyos.some((r) => tipoDeDia !== null && r.dayTypeId === tipoDeDia)) return c;
    // De la misma comida, la opción del plan antes que lo diferente, como en la comida de hoy.
    const opciones = suyos.filter((r) => r.kind === 'PLAN_OPTION');
    const ultimo = (opciones.length > 0 ? opciones : suyos).reduce<RegistroDeComida | null>((u, r) => (u === null || r.recordedAt > u.recordedAt ? r : u), null);
    return ultimo ? { ...c, recordId: ultimo.recordId } : c;
  });
}

/** La hora en que la persona suele entrenar: la mediana de las sesiones que realizó. `null` si son pocas. */
export function horaHabitualDeEntrenar(sesiones: readonly { readonly occurredAt: string; readonly realizada: boolean }[], horaDe: (iso: string) => number, minimo = REGISTROS_PARA_UNA_HORA_HABITUAL): number | null {
  const horas = sesiones.filter((s) => s.realizada).map((s) => horaDe(s.occurredAt));
  return horas.length >= minimo ? horaDelMedio(horas) : null;
}

/** Dónde va en el aro una comida sin hora habitual: repartidas de la mañana a la noche, en el orden del plan. */
export function horaDeReparto(indice: number, total: number): number {
  if (total <= 1) return 13;
  return 8 + (indice * 13) / (total - 1);
}

/** Hasta cuánto antes o después de ahora una comida es «la de ahora», en horas. */
export const CERCA_DE_AHORA = 1.5;

/**
 * La sesión sin hacer no tiene hora: va en el hueco más grande de lo que queda del día, lejos de los platos. Entre las 8 y
 * las 22, y nunca antes de dentro de una hora.
 */
export function huecoMasGrande(ocupadas: readonly number[], ahora: number): number {
  let mejor = 19;
  let distancia = -1;
  for (let x = Math.max(8, Math.ceil((ahora + 1) * 4) / 4); x <= 22; x += 0.25) {
    const d = ocupadas.length === 0 ? 0 : Math.min(...ocupadas.map((h) => Math.abs(h - x)));
    if (d > distancia + 0.01) {
      mejor = x;
      distancia = d;
    }
  }
  return mejor;
}

// ─── Las paradas del día ────────────────────────────────────────────────────────────────────────

/** De dónde sale la hora de una parada: de un registro, de ahora, de la costumbre de la persona, o de ningún lado. */
export type OrigenDeLaHora = 'registro' | 'ahora' | 'habitual' | 'sin-hora';

export interface ParadaDeComida {
  readonly tipo: 'comida';
  readonly clave: string;
  readonly comida: ComidaDelPlan;
  readonly registro: RegistroDeComida | null;
  readonly estado: EstadoDeLaComida;
  /** Dónde va en el aro, en horas. */
  readonly hora: number;
  readonly origen: OrigenDeLaHora;
  /** La hora en que la persona suele hacerla, si se sabe. */
  readonly habitual: number | null;
}

/** Un registro que no es de una comida del plan que se mira: algo distinto, o lo registrado otro día. */
export interface ParadaDeRegistro {
  readonly tipo: 'registro';
  readonly clave: string;
  readonly registro: RegistroDeComida;
  readonly hora: number;
  readonly origen: 'registro';
}

export type EstadoDeLaSesion = 'por-hacer' | 'en-curso' | 'hecha';

export interface ParadaDeSesion {
  readonly tipo: 'sesion';
  readonly clave: typeof CLAVE_DE_LA_SESION;
  readonly estado: EstadoDeLaSesion;
  readonly etiqueta: string;
  readonly hora: number;
  readonly origen: OrigenDeLaHora;
  /** Cuántas sesiones realizadas hay ese día. */
  readonly hechas: number;
}

export type Parada = ParadaDeComida | ParadaDeRegistro | ParadaDeSesion;

export const CLAVE_DE_LA_SESION = 'sesion';
export const claveDeLaComida = (mealId: string): string => `comida:${mealId}`;
export const claveDelRegistro = (recordId: string): string => `registro:${recordId}`;

/** Lo que Inicio sabe de la sesión del día que se mira. */
export interface SesionDelDia {
  readonly estado: EstadoDeLaSesion;
  readonly etiqueta: string;
  /** A qué hora se hizo, si está hecha. */
  readonly hora: number | null;
  /** A qué hora suele entrenar la persona, si se sabe. */
  readonly habitual: number | null;
  readonly hechas: number;
}

export interface DatosDeHoy {
  /** Las comidas del plan de hoy, con el tipo de día elegido. Sin plan o sin elegir, ninguna. */
  readonly comidas: readonly ComidaDelPlan[];
  /** El tipo de día elegido: dice si lo anotado en otra comida es de este mismo día del plan. */
  readonly tipoDeDia?: string | null;
  /** Los registros de hoy, como los trae «Hoy» (API-ING-01). */
  readonly registros: readonly RegistroDeComida[];
  readonly habituales: ReadonlyMap<string, HoraHabitual>;
  /** La hora de ahora, en horas con decimales. */
  readonly ahora: number;
  readonly horaDe: (iso: string) => number;
  readonly sesion: SesionDelDia | null;
}

const enElOrdenDelPlan = (comidas: readonly ComidaDelPlan[]): ComidaDelPlan[] => [...comidas].sort((a, b) => a.order - b.order);

/** Las paradas de hoy: cada comida del plan, lo registrado fuera del plan y la sesión. */
export function paradasDeHoy({ comidas, tipoDeDia = null, registros, habituales, ahora, horaDe, sesion }: DatosDeHoy): Parada[] {
  const enOrden = conSuRegistro(enElOrdenDelPlan(comidas), registros, tipoDeDia);
  const estados = estadosDeLasComidas(enOrden, registros);
  const sigue = laQueSigueEnElPlan(enOrden, registros);
  const delPlan = new Set<string>();
  const paradas: Parada[] = enOrden.map((comida, i): ParadaDeComida => {
    const registro = registroDeLaComida(comida, registros);
    if (registro) delPlan.add(registro.recordId);
    const habitual = habituales.get(sinAdornos(comida.label))?.hora ?? null;
    const estado = estados.get(comida.mealId) ?? 'por-venir';
    const base = { tipo: 'comida' as const, clave: claveDeLaComida(comida.mealId), comida, registro, estado, habitual };
    if (registro) return { ...base, hora: horaDe(registro.occurredAt), origen: 'registro' };
    // La que sigue, si es la de esta hora, va en la hora de ahora: es la hora que va a llevar su registro.
    if (comida.mealId === sigue && habitual !== null && Math.abs(habitual - ahora) <= CERCA_DE_AHORA) return { ...base, hora: ahora, origen: 'ahora' };
    if (habitual !== null) return { ...base, hora: habitual, origen: 'habitual' };
    return { ...base, hora: horaDeReparto(i, enOrden.length), origen: 'sin-hora' };
  });
  // Lo registrado hoy que no quedó en una comida del plan: tiene su plato, a su hora.
  for (const r of registros) {
    if (r.annulment !== null || delPlan.has(r.recordId)) continue;
    paradas.push({ tipo: 'registro', clave: claveDelRegistro(r.recordId), registro: r, hora: horaDe(r.occurredAt), origen: 'registro' });
  }
  if (sesion) paradas.push(paradaDeLaSesion(sesion, paradas.map((p) => p.hora), ahora));
  return paradas;
}

function paradaDeLaSesion(sesion: SesionDelDia, ocupadas: readonly number[], ahora: number): ParadaDeSesion {
  const base = { tipo: 'sesion' as const, clave: CLAVE_DE_LA_SESION, estado: sesion.estado, etiqueta: sesion.etiqueta, hechas: sesion.hechas } satisfies Partial<ParadaDeSesion>;
  if (sesion.estado === 'hecha' && sesion.hora !== null) return { ...base, hora: sesion.hora, origen: 'registro' };
  if (sesion.estado === 'en-curso') return { ...base, hora: ahora, origen: 'ahora' };
  if (sesion.habitual !== null) return { ...base, hora: sesion.habitual, origen: 'habitual' };
  return { ...base, hora: huecoMasGrande(ocupadas, ahora), origen: 'sin-hora' };
}

/** Las paradas de otro día: lo que quedó registrado, cada cosa a su hora. De lo que no se registró no se afirma nada. */
export function paradasDeOtroDia(registros: readonly RegistroDeComida[], sesion: SesionDelDia | null, horaDe: (iso: string) => number): Parada[] {
  const paradas: Parada[] = registros
    .filter((r) => r.annulment === null)
    .map((r): ParadaDeRegistro => ({ tipo: 'registro', clave: claveDelRegistro(r.recordId), registro: r, hora: horaDe(r.occurredAt), origen: 'registro' }));
  if (sesion && sesion.estado === 'hecha' && sesion.hora !== null) paradas.push({ tipo: 'sesion', clave: CLAVE_DE_LA_SESION, estado: 'hecha', etiqueta: sesion.etiqueta, hora: sesion.hora, origen: 'registro', hechas: sesion.hechas });
  return paradas;
}

/** Las paradas en el orden del reloj; a la misma hora, en el orden en que llegaron. */
export const enElOrdenDelDia = <P extends Parada>(paradas: readonly P[]): P[] => paradas.map((p, i) => ({ p, i })).sort((a, b) => a.p.hora - b.p.hora || a.i - b.i).map((x) => x.p);

// ─── Qué queda en el centro ─────────────────────────────────────────────────────────────────────

/** Con todo registrado, el aro descansa en esta hora: se ven todos los platos del día alrededor. */
export const HORA_DE_DESCANSO = 15.1;

/**
 * La parada del centro, hoy: lo que la persona eligió mirar; si no, la sesión que está en curso; si no, la comida que sigue
 * en el plan; si no queda ninguna, la sesión que falta; y si no falta nada, nada: el día está completo.
 */
export function centroDeHoy(paradas: readonly Parada[], mira: string | null, comidas: readonly ComidaDelPlan[], registros: readonly RegistroDeComida[], tipoDeDia: string | null = null): string | null {
  if (mira !== null && paradas.some((p) => p.clave === mira)) return mira;
  const sesion = paradas.find((p): p is ParadaDeSesion => p.tipo === 'sesion') ?? null;
  if (sesion?.estado === 'en-curso') return sesion.clave;
  const sigue = laQueSigueEnElPlan(conSuRegistro(enElOrdenDelPlan(comidas), registros, tipoDeDia), registros);
  if (sigue !== null) return claveDeLaComida(sigue);
  if (sesion?.estado === 'por-hacer') return sesion.clave;
  return null;
}

/** La parada del centro, otro día: lo que la persona eligió mirar; si no, lo último que registró ese día. */
export function centroDeOtroDia(paradas: readonly Parada[], mira: string | null): string | null {
  if (mira !== null && paradas.some((p) => p.clave === mira)) return mira;
  const comidas = enElOrdenDelDia(paradas.filter((p) => p.tipo !== 'sesion'));
  return comidas[comidas.length - 1]?.clave ?? paradas[0]?.clave ?? null;
}

/** Lo que se escribe al lado de una parada: su hora; «en curso» o «ahora», si es eso; y nada, si no se sabe cuándo va. */
export function horaEscritaDe(p: Parada): string | null {
  if (p.tipo === 'sesion' && p.estado === 'en-curso') return 'en curso';
  if (p.origen === 'registro' || p.origen === 'habitual') return enHora(p.hora);
  return p.origen === 'ahora' ? 'ahora' : null;
}

/** La hora que queda arriba del aro: la de la parada del centro, o la de descanso si no hay ninguna. */
export const horaDeArribaDe = (paradas: readonly Parada[], centro: string | null): number => paradas.find((p) => p.clave === centro)?.hora ?? HORA_DE_DESCANSO;

/** La parada anterior y la siguiente a la del centro, en el orden del día y dando la vuelta: lo mismo que girar el aro. */
export function vecinas(paradas: readonly Parada[], centro: string | null): { readonly anterior: string | null; readonly siguiente: string | null } {
  const enOrden = enElOrdenDelDia(paradas);
  if (enOrden.length === 0) return { anterior: null, siguiente: null };
  const i = enOrden.findIndex((p) => p.clave === centro);
  if (i < 0) {
    // Sin nada en el centro (el día completo): la anterior es la última del día y la siguiente, la primera.
    return { anterior: enOrden[enOrden.length - 1].clave, siguiente: enOrden[0].clave };
  }
  if (enOrden.length === 1) return { anterior: null, siguiente: null };
  return { anterior: enOrden[(i - 1 + enOrden.length) % enOrden.length].clave, siguiente: enOrden[(i + 1) % enOrden.length].clave };
}

// ─── Qué dice ──────────────────────────────────────────────────────────────────────────────────

/**
 * «El» o «La» para el nombre de una comida, que lo escribe el profesional. La misma regla del dominio para «registrado» y
 * «registrada» (`textoDeComidaRegistrada`): femenina si la primera palabra termina en a, -ción o -sión, salvo «día».
 */
export function articuloDe(nombre: string): 'El' | 'La' {
  const primera = (nombre.trim().split(/\s+/)[0] ?? '').toLocaleLowerCase('es-AR');
  return /(a|ción|sión)$/.test(primera) && primera !== 'día' ? 'La' : 'El';
}

/** El nombre de una comida dentro de una frase: en minúscula, como una palabra más. */
export const enMinuscula = (nombre: string): string => nombre.trim().toLocaleLowerCase('es-AR');

/** La frase de arriba del centro: una entrada en letra fina y lo que importa, resaltado. */
export interface Frase {
  readonly antes: string;
  readonly realce: string;
}

export const TEXTOS_DEL_DIA = {
  ahora: 'Ahora,',
  despues: 'Después,',
  sinAnotar: 'Sin anotar,',
  sigue: 'Sigue,',
  hoy: 'Hoy,',
  porHoy: 'Por hoy,',
  listo: 'listo',
  enCurso: 'en curso',
  ayer: 'Ayer',
  sinRegistros: 'sin registros',
  algoDistinto: 'Algo distinto',
} as const;

/** El nombre que lleva un registro: el de su comida, o «Algo distinto» si no quedó en ninguna. */
export const nombreDelRegistro = (r: Pick<RegistroDeComida, 'meal'>): string => r.meal?.label ?? TEXTOS_DEL_DIA.algoDistinto;

/** Lo que se comió en un registro, con palabras: la opción del plan, lo que la persona describió, o nada. */
export const loQueDiceElRegistro = (r: Pick<RegistroDeComida, 'option' | 'description'>): string | null => r.option?.label ?? (r.description?.trim() ? r.description.trim() : null);

/** Cómo se nombra un día que no es hoy dentro de una frase: «Ayer» o «El lunes». */
export function cualDia(fecha: string, hoy: string, diaDeLaSemana: (fecha: string) => string): string {
  return diasEntre(fecha, hoy) === 1 ? TEXTOS_DEL_DIA.ayer : `El ${diaDeLaSemana(fecha)}`;
}

/** La frase de una parada de hoy. Sin parada, el día está completo. */
export function fraseDeHoy(parada: Parada | null, ahora: number): Frase {
  if (parada === null) return { antes: TEXTOS_DEL_DIA.porHoy, realce: TEXTOS_DEL_DIA.listo };
  if (parada.tipo === 'sesion') return parada.estado === 'en-curso' ? { antes: `${parada.etiqueta},`, realce: TEXTOS_DEL_DIA.enCurso } : { antes: TEXTOS_DEL_DIA.hoy, realce: parada.etiqueta };
  if (parada.tipo === 'registro') {
    const nombre = nombreDelRegistro(parada.registro);
    return { antes: articuloDe(nombre), realce: enMinuscula(nombre) };
  }
  const nombre = enMinuscula(parada.comida.label);
  if (parada.registro) return { antes: articuloDe(parada.comida.label), realce: nombre };
  return { antes: palabraDeLaComida(parada, ahora), realce: nombre };
}

/**
 * La palabra de una comida sin registrar. Una que quedó atrás de lo ya registrado está «sin anotar». Con hora (la de ahora
 * o la habitual), manda el reloj: «Ahora», «Después» o «Sin anotar». Sin hora, manda el plan: «Sigue» o «Después»; pero con el
 * día por terminar ya no sigue nada: a las 23:42, lo que falta del día está «sin anotar».
 */
const TERMINA_EL_DIA = 22;
export function palabraDeLaComida(parada: Pick<ParadaDeComida, 'estado' | 'origen' | 'habitual'>, ahora: number): string {
  if (parada.estado === 'sin-registrar') return TEXTOS_DEL_DIA.sinAnotar;
  if (parada.origen === 'ahora') return TEXTOS_DEL_DIA.ahora;
  if (parada.habitual === null && ahora >= TERMINA_EL_DIA) return TEXTOS_DEL_DIA.sinAnotar;
  if (parada.habitual === null) return parada.estado === 'la-que-sigue' ? TEXTOS_DEL_DIA.sigue : TEXTOS_DEL_DIA.despues;
  if (Math.abs(parada.habitual - ahora) <= CERCA_DE_AHORA) return TEXTOS_DEL_DIA.ahora;
  return parada.habitual > ahora ? TEXTOS_DEL_DIA.despues : TEXTOS_DEL_DIA.sinAnotar;
}

/** Si una comida sin registrar todavía no llegó: el botón principal deja de ser «Comí esto». */
export const esParaDespues = (parada: Pick<ParadaDeComida, 'estado' | 'origen' | 'habitual'>, ahora: number): boolean => palabraDeLaComida(parada, ahora) === TEXTOS_DEL_DIA.despues;

/** La frase de una parada de otro día: «Ayer, cena». Sin parada, ese día no tiene registros. */
export function fraseDeOtroDia(parada: Parada | null, dia: string): Frase {
  if (parada === null) return { antes: `${dia},`, realce: TEXTOS_DEL_DIA.sinRegistros };
  if (parada.tipo === 'sesion') return { antes: `${dia},`, realce: parada.etiqueta };
  return { antes: `${dia},`, realce: enMinuscula(parada.tipo === 'comida' ? parada.comida.label : nombreDelRegistro(parada.registro)) };
}

/**
 * Lo que el lector de pantalla dice de una parada del aro: qué es, si está registrada y a qué hora. La hora habitual se
 * dice como costumbre («suele ser a las 21:00»), nunca como un horario a cumplir.
 */
export function paraLeerLaParada(p: Parada): string {
  if (p.tipo === 'sesion') {
    if (p.estado === 'hecha') return `${p.etiqueta}, hecho`;
    return p.estado === 'en-curso' ? `${p.etiqueta}, en curso` : `${p.etiqueta}, la sesión de hoy, sin hacer`;
  }
  if (p.tipo === 'registro') {
    const que = loQueDiceElRegistro(p.registro);
    return `${nombreDelRegistro(p.registro)}${que ? `: ${que}` : ''}, a las ${enHora(p.hora)}`;
  }
  if (p.registro) {
    const que = loQueDiceElRegistro(p.registro);
    return `${p.comida.label}${que ? `: ${que}` : ''}, a las ${enHora(p.hora)}`;
  }
  return `${p.comida.label}, sin anotar${p.habitual === null ? '' : `; suele ser a las ${enHora(p.habitual)}`}`;
}

// ─── La semana ──────────────────────────────────────────────────────────────────────────────────

/** Los días civiles entre dos fechas `AAAA-MM-DD`: cuántos faltan de `desde` a `hasta`. */
export function diasEntre(desde: string, hasta: string): number {
  return Math.round((Date.parse(`${hasta.slice(0, 10)}T00:00:00Z`) - Date.parse(`${desde.slice(0, 10)}T00:00:00Z`)) / 86_400_000);
}

/** La fecha civil que está `dias` después (o antes, con un número negativo). */
export function sumarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

const LETRAS_DE_LOS_DIAS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'] as const;

export interface DiaDeLaSemana {
  readonly fecha: string;
  /** La inicial del día: D, L, M, M, J, V, S. */
  readonly letra: string;
  readonly numero: number;
  readonly esHoy: boolean;
  /** Cuántas comidas distintas quedaron registradas ese día. */
  readonly comidas: number;
  /** Si ese día hay al menos una sesión realizada. */
  readonly conSesion: boolean;
}

/** Cuántos puntos de comida entran, como mucho, debajo de un día. */
export const PUNTOS_POR_DIA = 6;

/**
 * Los últimos siete días, con hoy al final. De cada uno, cuántas comidas distintas registró la persona (por su nombre; lo
 * que no quedó en una comida cuenta aparte) y si entrenó. Son cuentas de lo que hay: no dicen cuánto «faltó».
 */
export function ultimosSieteDias(hoy: string, registros: readonly Pick<RegistroDeComida, 'recordId' | 'localDate' | 'annulment' | 'meal'>[], sesiones: readonly { readonly date: string; readonly realizada: boolean }[]): DiaDeLaSemana[] {
  return Array.from({ length: 7 }, (_, k) => {
    const fecha = sumarDias(hoy, k - 6);
    const distintas = new Set(registros.filter((r) => r.annulment === null && r.localDate === fecha).map((r) => (r.meal ? `comida:${sinAdornos(r.meal.label)}` : `registro:${r.recordId}`)));
    const dia = new Date(`${fecha}T00:00:00Z`);
    return {
      fecha,
      letra: LETRAS_DE_LOS_DIAS[dia.getUTCDay()],
      numero: dia.getUTCDate(),
      esHoy: fecha === hoy,
      comidas: distintas.size,
      conSesion: sesiones.some((s) => s.date === fecha && s.realizada),
    };
  });
}

/** Lo que el lector dice de un día de la semana: «Lunes 21 de diciembre: 3 comidas registradas, con sesión». */
export function paraLeerElDia(dia: Pick<DiaDeLaSemana, 'comidas' | 'conSesion'>, fechaLarga: string): string {
  const comidas = dia.comidas === 0 ? 'sin comidas registradas' : dia.comidas === 1 ? '1 comida registrada' : `${dia.comidas} comidas registradas`;
  return `${fechaLarga}: ${comidas}${dia.conSesion ? ', con sesión' : ''}`;
}

// ─── Otra hora, otro día ─────────────────────────────────────────────────────────────────────────

/**
 * El instante de un registro que la persona carga para otra hora o para otro día: esa fecha civil y esa hora, en su zona.
 * Si el resultado quedara después de `ahora`, vale `ahora`: BE no registra en el futuro.
 */
export function instanteDe(fecha: string, hora: number, ahora: Date, desfaseEnMinutos: (instante: Date) => number): string {
  const minutos = Math.round(hora * 60);
  // La hora de pared de esa fecha, tomada como UTC, y corrida al desfase de la zona en ese momento.
  const comoUtc = Date.parse(`${fecha.slice(0, 10)}T00:00:00Z`) + minutos * 60_000;
  const instante = new Date(comoUtc + desfaseEnMinutos(new Date(comoUtc)) * 60_000);
  return (instante.getTime() > ahora.getTime() ? ahora : instante).toISOString();
}

/**
 * Con un plan sin días fijos: el lugar, en el plan, de la sesión que se hizo hoy (la última, si fueron dos), o `null` si
 * hoy no se entrenó o no se pudo leer.
 */
export function laQueSeHizoHoy(plan: readonly { readonly sessionId: string }[], registradas: readonly { readonly sessionId: string; readonly date: string; readonly occurredAt: string; readonly realizada: boolean }[] | null, hoy: string): number | null {
  let ultima: { readonly lugar: number; readonly cuando: string } | null = null;
  for (const s of registradas ?? []) {
    const lugar = plan.findIndex((p) => p.sessionId === s.sessionId);
    if (lugar >= 0 && s.realizada && s.date === hoy && (!ultima || s.occurredAt > ultima.cuando)) ultima = { lugar, cuando: s.occurredAt };
  }
  return ultima?.lugar ?? null;
}
