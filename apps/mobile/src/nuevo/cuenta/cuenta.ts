/**
 * Lo que las pantallas de la cuenta deciden sin dibujar: qué se dice al cerrarla, cómo se agrupan las novedades y cómo se
 * lee una constancia. Es lógica pura; la prueba es `cuenta.test.ts`.
 */
import { esNovedadImportante, type ConsentimientoPropio, type Novedad } from '@be/domain';
import { fechaCivilDeUnInstante, fechaLarga, fecha, hora } from '../../formato';
import type { Ruta } from '../../navegacion';
import { rutaDeNovedad } from '../../novedades-en-el-telefono';
import type { NombreDeIconoNuevo } from '../icono';

// ─── Cerrar la cuenta ───────────────────────────────────────────────────────────────────────────

/** Lo que hay que escribir para cerrar la cuenta. No distingue mayúsculas ni espacios al borde. */
export const PALABRA_PARA_CERRAR = 'CERRAR';
export const escribioCerrar = (texto: string): boolean => texto.trim().toUpperCase() === PALABRA_PARA_CERRAR;

export interface LoQuePasaAlCerrar {
  readonly titulo: string;
  readonly icono: NombreDeIconoNuevo;
  readonly texto: string;
}

/**
 * Qué pasa al cerrar la cuenta, en tres renglones. Es lo que hace el servidor hoy (`cierre.service.ts`): finaliza los
 * vínculos, borra la foto de perfil, las de chequeo y lo que nadie confirmó, y deja lo registrado. Por eso no promete que se
 * borre todo: eso se pide aparte, y conviene pedirlo antes, porque después no se puede entrar a leer la respuesta.
 */
export function loQuePasaAlCerrar(profesionales: readonly string[] | null): readonly LoQuePasaAlCerrar[] {
  const quienes = profesionales ?? [];
  const dejan =
    quienes.length === 0
      ? 'No vas a poder volver a entrar con esta cuenta, y se terminan los vínculos que tengas.'
      : `No vas a poder volver a entrar con esta cuenta. ${enumerar(quienes)} ${quienes.length === 1 ? 'deja' : 'dejan'} de acompañarte y de ver tus datos.`;
  return [
    { titulo: 'Se termina', icono: 'cerrar', texto: dejan },
    { titulo: 'Se borra', icono: 'oculto', texto: 'Tu foto de perfil, tus fotos de chequeo y lo que un profesional cargó por vos y no confirmaste.' },
    { titulo: 'Queda guardado', icono: 'candado', texto: 'Lo que registraste, tus medidas, tus planes y la constancia de lo que autorizaste. Si querés que también se borre, pedilo antes de cerrar.' },
  ];
}

const enumerar = (l: readonly string[]): string => (l.length < 2 ? (l[0] ?? '') : `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}`);

// ─── Las novedades ──────────────────────────────────────────────────────────────────────────────

const ICONO_POR_VISTA: Readonly<Record<string, NombreDeIconoNuevo>> = {
  NUTRITION: 'nutricion',
  TRAINING: 'entrenamiento',
  RELATIONSHIPS: 'seguimiento',
  NUTRITION_REVIEW: 'resumen',
  TRAINING_REVIEW: 'resumen',
  FORMS: 'informacion',
  MY_HABITS: 'habitos',
};
/**
 * A dónde lleva una novedad. «Te piden ver tu plan» llega sin pantalla (el servidor manda el centro, TB-56): acá se responde
 * en «Quién ve qué», que es donde se comparte cada cosa.
 */
export const rutaDeLaNovedad = (n: Novedad): Ruta | null => (n.kind === 'PLAN_ACCESS_REQUESTED' ? { nombre: 'quien-ve-que' } : rutaDeNovedad(n));

/** El ícono dice a dónde lleva. Una vista que esta versión no conoce lleva la campana. */
export const iconoDeNovedad = (n: Pick<Novedad, 'open' | 'kind'>): NombreDeIconoNuevo => (n.kind === 'PLAN_ACCESS_REQUESTED' ? 'ver' : (ICONO_POR_VISTA[n.open.view] ?? 'novedades'));

/** Lo que pide otra persona va en ámbar; lo demás, sin color. */
export const pideAlgo = (n: Pick<Novedad, 'kind'>): boolean => esNovedadImportante(n.kind);

export interface DiaDeNovedades<N> {
  readonly dia: string;
  readonly titulo: string;
  readonly items: readonly N[];
}

const diaAnterior = (civil: string): string => new Date(Date.parse(`${civil}T12:00:00.000Z`) - 86_400_000).toISOString().slice(0, 10);

/**
 * Las novedades por día, en el orden en que llegan (de la más nueva a la más vieja). El día es el de cuando quedó registrada:
 * es el orden de la lista, y así un día nunca aparece dos veces.
 */
export function novedadesPorDia<N extends Pick<Novedad, 'recordedAt'>>(items: readonly N[], hoy: string): readonly DiaDeNovedades<N>[] {
  const dias: { dia: string; titulo: string; items: N[] }[] = [];
  for (const n of items) {
    const dia = fechaCivilDeUnInstante(n.recordedAt);
    const ultimo = dias[dias.length - 1];
    if (ultimo?.dia === dia) ultimo.items.push(n);
    else dias.push({ dia, titulo: dia === hoy ? 'Hoy' : dia === diaAnterior(hoy) ? 'Ayer' : fechaLarga(dia), items: [n] });
  }
  return dias;
}

/** Cuándo pasó: la hora sola si fue el mismo día del título; si no, con su fecha. */
export function cuandoFue(n: Pick<Novedad, 'recordedAt' | 'occurredAt'>): string {
  const cuando = n.occurredAt ?? n.recordedAt;
  return fechaCivilDeUnInstante(cuando) === fechaCivilDeUnInstante(n.recordedAt) ? hora(cuando) : fecha(cuando);
}

// ─── Las constancias ────────────────────────────────────────────────────────────────────────────

/** Los permisos de cada profesional, juntos y con su nombre una sola vez, en el orden en que llegan. */
export function porProfesional<C extends Pick<ConsentimientoPropio, 'professional'>>(items: readonly C[]): readonly { readonly identidad: string; readonly nombre: string; readonly items: readonly C[] }[] {
  const quienes = new Map<string, { identidad: string; nombre: string; items: C[] }>();
  for (const c of items) {
    const { identityId, displayName } = c.professional;
    const suyo = quienes.get(identityId);
    if (suyo) suyo.items.push(c);
    else quienes.set(identityId, { identidad: identityId, nombre: displayName, items: [c] });
  }
  return [...quienes.values()];
}

/**
 * Cómo está hoy un permiso que se dio a un profesional. «Dado» no alcanza: con el vínculo en pausa o sin el permiso de datos
 * de salud, el profesional no ve nada, y eso se dice.
 */
export function estadoDeLaConstancia(c: Pick<ConsentimientoPropio, 'state' | 'accessMode' | 'relationshipState'>): string {
  if (c.state !== 'ACTIVE') return 'Retirado';
  if (c.accessMode === 'CONTEXTUAL') return 'Vigente';
  if (c.relationshipState === 'PAUSADO') return 'En pausa: hoy no los ve';
  if (c.relationshipState === 'FINALIZADO') return 'Terminado: ya no los ve';
  return 'Hoy no los ve: falta tu permiso de datos de salud';
}
