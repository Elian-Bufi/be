/**
 * Cómo se dice lo de tu cuenta, sin React ni red, con su prueba (`test/nuevo-cuenta.test.mjs`).
 */
import {
  BYTES_MAXIMOS_DE_CREDENCIAL,
  cierreDeLaSesion,
  COPY_ADMINISTRACION,
  enumerarNombres,
  ETIQUETA_DE_ALCANCE,
  LARGO_MAXIMO_DE_LA_DESCRIPCION_DE_INCIDENCIA,
  LARGO_MINIMO_DE_CREDENCIAL,
  problemaDeCredencialLocal,
  type AreaPropiaDelProfesional,
  type IncidenciaPropia,
  type PedidoDeDerecho,
} from '@be/domain';
import { diaCivil } from '../../../lib/formato';

export const RUTA_DE_LA_CUENTA = '/nuevo/cuenta';

// ─── Lo que está abierto ──────────────────────────────────────────────────────────────────────

/** Lo que solo se mira va en la dirección: se puede guardar y «atrás» lo cierra. Lo que se escribe, no. */
export const PARA_MIRAR = ['pedidos', 'avisos', 'textos', 'fuentes'] as const;
export type ParaMirar = (typeof PARA_MIRAR)[number];
export const esParaMirar = (v: string | null): v is ParaMirar => (PARA_MIRAR as readonly string[]).includes(v ?? '');
/** Un valor inventado no abre nada. */
export const hrefDeLaCuenta = (abierto: string | null): string => (esParaMirar(abierto) ? `${RUTA_DE_LA_CUENTA}?ver=${abierto}` : RUTA_DE_LA_CUENTA);

// ─── Cómo te ven ──────────────────────────────────────────────────────────────────────────────

/**
 * Hay dos nombres: el que ven las personas que acompañás es el profesional, que cambia Administración; el tuyo lo ven quienes te
 * acompañan a vos, y lo cambiás vos. Si son iguales se dice uno solo.
 */
export function comoTeVen(tuyo: string | null, profesional: string | null): { readonly nombre: string | null; readonly otro: string | null } {
  if (!profesional || !tuyo || profesional === tuyo) return { nombre: profesional ?? tuyo, otro: null };
  return { nombre: profesional, otro: tuyo };
}

/** «Nutrición, Entrenamiento y Antropometría». Una que todavía no se puede usar dice por qué. */
export function tusAreas(areas: readonly AreaPropiaDelProfesional[]): string | null {
  const andan = areas.filter((a) => a.situation === 'CAN_OPERATE').map((a) => ETIQUETA_DE_ALCANCE[a.scope]);
  const no = areas.filter((a) => a.situation !== 'CAN_OPERATE').map((a) => `${ETIQUETA_DE_ALCANCE[a.scope]}: ${COPY_ADMINISTRACION.situacion[a.situation].toLowerCase()}`);
  return [andan.length > 0 ? enumerarNombres(andan) : null, ...no].filter(Boolean).join(' · ') || null;
}

// ─── Con qué entrás ───────────────────────────────────────────────────────────────────────────

/** «Se cierra sola hoy a las 21:57»: lo mismo que dice BE, sin repetir de qué se habla. */
export function cuandoSeCierraSola(vence: string, ahora: Date = new Date(), zona?: string): string {
  const dice = /^Tu sesión se cierra sola (.+); después volvés a entrar\.$/.exec(cierreDeLaSesion(vence, ahora, zona));
  return dice ? `Se cierra sola ${dice[1]}` : 'Se cierra sola a las doce horas de haber entrado';
}

/** Qué le falta a una contraseña que se está escribiendo. */
export function cuantoFalta(clave: string): { readonly alcanza: boolean; readonly dice: string } {
  const largo = [...clave].length;
  const problema = problemaDeCredencialLocal(clave);
  if (!problema) return { alcanza: true, dice: 'Alcanza.' };
  if (problema === 'CREDENCIAL_DEMASIADO_LARGA') return { alcanza: false, dice: `Es demasiado larga: entran hasta ${BYTES_MAXIMOS_DE_CREDENCIAL} letras o números, y menos si llevan tilde.` };
  if (largo === 0) return { alcanza: false, dice: `Tiene que tener ${LARGO_MINIMO_DE_CREDENCIAL} letras, números o signos, o más.` };
  const faltan = LARGO_MINIMO_DE_CREDENCIAL - largo;
  return { alcanza: false, dice: faltan === 1 ? 'Falta 1.' : `Faltan ${faltan}.` };
}

// ─── Lo que pediste y lo que avisaste ─────────────────────────────────────────────────────────

/** Lo que espera respuesta y, si no espera nada, cuántos hubo. */
export function comoVanLosPedidos(pedidos: readonly PedidoDeDerecho[]): string {
  const esperan = pedidos.filter((p) => p.state === 'RECEIVED');
  if (esperan.length === 0) return pedidos.length === 1 ? 'Tiene su respuesta' : `Los ${pedidos.length} tienen su respuesta`;
  const primero = esperan.map((p) => p.deadline).sort()[0]!;
  return esperan.length === 1 ? `1 espera respuesta, a más tardar el ${diaCivil(primero)}` : `${esperan.length} esperan respuesta; el primero, a más tardar el ${diaCivil(primero)}`;
}

export function comoVanLosAvisos(avisos: readonly IncidenciaPropia[]): string {
  const abiertos = avisos.filter((a) => a.state !== 'RESOLVED').length;
  if (abiertos === 0) return avisos.length === 1 ? 'Está resuelto' : `Los ${avisos.length} están resueltos`;
  return abiertos === 1 ? '1 sin resolver' : `${abiertos} sin resolver`;
}

// ─── La pantalla donde estabas ────────────────────────────────────────────────────────────────

const PANTALLAS: readonly (readonly [string, string])[] = [
  ['/nuevo/personas/ficha/nutricion', 'la ficha, en Nutrición'],
  ['/nuevo/personas/ficha/entrenamiento', 'la ficha, en Entrenamiento'],
  ['/nuevo/personas/ficha/antropometria', 'la ficha, en Antropometría'],
  ['/nuevo/personas/ficha/revisiones', 'la ficha, en Revisiones'],
  ['/nuevo/personas/ficha', 'la ficha de una persona'],
  ['/nuevo/personas', 'Personas'],
  ['/nuevo/mesa/comidas', 'la mesa de comidas'],
  ['/nuevo/mesa/entrenamiento', 'la mesa de entrenamiento'],
  ['/nuevo/plantillas', 'Plantillas'],
  ['/nuevo/recetas', 'Recetas'],
  ['/nuevo/ejercicios', 'Ejercicios'],
  ['/nuevo/alimentos', 'Alimentos'],
  ['/nuevo/semana', 'Tu semana'],
];
/** Cómo se llama una pantalla para quien la mira. Una que no está en la lista se dice con su dirección. */
export const comoSeLlama = (ruta: string): string => PANTALLAS.find(([de]) => ruta === de || ruta.startsWith(`${de}/`))?.[1] ?? ruta;

const DONDE = (ruta: string): string => `\n\n(Estaba en ${ruta})`;
/** Lo que se puede escribir, dejando lugar para decir dónde se estaba. */
export const LARGO_DEL_AVISO = LARGO_MAXIMO_DE_LA_DESCRIPCION_DE_INCIDENCIA - 120;
/** Va la dirección de la pantalla y nada más: ni de quién era la ficha ni qué se estaba buscando. */
export const conLaPantalla = (texto: string, ruta: string | null): string => `${texto.trim()}${ruta ? DONDE(ruta.split(/[?#]/)[0]!.slice(0, 100)) : ''}`;
/** Lo que se escribió y, aparte, dónde se estaba. */
export function loAvisado(descripcion: string): { readonly texto: string; readonly estabas: string | null } {
  const dice = /^([\s\S]*)\n\n\(Estaba en (\/[^\s)]*)\)$/.exec(descripcion);
  return dice ? { texto: dice[1]!, estabas: dice[2]! } : { texto: descripcion, estabas: null };
}

// ─── Cerrar la cuenta ─────────────────────────────────────────────────────────────────────────

export const PARA_CERRARLA = 'cerrar mi cuenta';
/** Da igual con mayúsculas o con espacios de más. */
export const loEscribio = (texto: string): boolean => texto.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase() === PARA_CERRARLA;
