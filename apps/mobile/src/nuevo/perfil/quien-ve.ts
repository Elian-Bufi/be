/**
 * Quién ve qué, como una tabla: los profesionales en las columnas y las cosas que se comparten en las filas. Es lógica pura
 * (con su prueba, `quien-ve.test.ts`) y la usan las tres pantallas de la versión nueva que hablan de esto: Perfil, la de un
 * profesional y «Quién ve qué».
 *
 * - **Sale de lo que la app ya lee:** lo que se puede compartir (API-CMP-01), los vínculos, los consentimientos y la historia
 *   anterior. No suma ninguna lectura nueva ni ninguna regla: qué se puede dar lo dice la propuesta de la API.
 * - **Compartido no es lo mismo que visto.** Con el vínculo en pausa, sin el permiso de datos de salud o sin el del área, lo
 *   compartido sigue compartido y hoy no se ve: se dice así, con el motivo. La API decide cada acceso; acá se usa lo que ella
 *   informa de cada vínculo (`accessMode`).
 * - **Un vínculo terminado no ve nada.** Queda aparte, sin nada para prender.
 * - **Lo que no corresponde no se inventa:** quien no lleva Nutrición no tiene la fila de las fotos de tus comidas.
 */
import { ALCANCES, COPY_COMPARTIR as C, ETIQUETA_DE_ALCANCE, porQueNoSePuedeMarcar, type Alcance, type ConsentimientoPropio, type HistoriaAnteriorDeUnArea, type Vinculo } from '@be/domain';
import type { Cosa, Propuesta } from '../../compartir-en-el-telefono';
import { estaCompartida, type MiHistoriaAnterior } from '../../historia-anterior-en-el-telefono';
import type { NombreDeIconoNuevo } from '../icono';

/** Una fila de la tabla: los datos de un área, los hábitos, la historia anterior de un área y las dos clases de fotos. */
export type FilaDeDatos = `AREA:${Alcance}` | 'HABITOS' | `HISTORIA:${Alcance}` | 'COMIDAS' | 'CHEQUEO';

/** Las filas, en el orden de todo BE: las áreas, los hábitos, lo de antes y, aparte, las fotos. */
export const FILAS: readonly FilaDeDatos[] = [...ALCANCES.map((a) => `AREA:${a}` as const), 'HABITOS', ...ALCANCES.map((a) => `HISTORIA:${a}` as const), 'COMIDAS', 'CHEQUEO'];

/** Cómo se deja de compartir una cosa: cada una con su operación de siempre. */
export type Retiro =
  | { readonly por: 'consentimiento'; readonly consentId: string }
  | { readonly por: 'clave'; readonly key: string }
  | { readonly por: 'historia'; readonly item: HistoriaAnteriorDeUnArea };

/** Por qué algo compartido hoy no se ve. `otro`: la API dice que no hay acceso y no dice por qué. */
export type PorQueNoSeVe = 'pausa' | 'salud' | 'area' | 'otro';

export interface LoQueVe {
  readonly fila: FilaDeDatos;
  readonly profesionalId: string;
  /** La cosa de la propuesta; `null` si hoy no hay nada para dar ni para retirar (un vínculo en pausa que nunca se autorizó). */
  readonly cosa: Cosa | null;
  /** «Tus datos de Nutrición», «El resumen y el plan de Entrenamiento», «Tus hábitos». */
  readonly titulo: string;
  /** Lo que ve en una palabra, para la tabla: «su área», «plan», «resumen». */
  readonly enCorto: string | null;
  readonly compartido: boolean;
  readonly loVe: boolean;
  readonly porQueNoSeVe: PorQueNoSeVe | null;
  /** Lo que se dice a la vista: desde cuándo lo ve, que no lo ve, o por qué no lo ve aunque esté compartido. */
  readonly estado: string;
  /** Lo que se puede hacer al tocarlo. */
  readonly accion: 'dar' | 'retirar' | null;
  /** Por qué no se puede compartir ahora, si no se puede. */
  readonly porQueNo: string | null;
  readonly retiro: Retiro | null;
  /** Ya se comparte y se puede sumar algo: el plan además del resumen, o el texto nuevo de un permiso. */
  readonly sumar: string | null;
}

export type EstadoDelVinculo = 'activo' | 'sin-autorizar' | 'en-pausa' | 'terminado';

export interface AreaQueAcompana {
  readonly vinculo: Vinculo;
  readonly area: Alcance;
  readonly nombre: string;
  readonly estado: EstadoDelVinculo;
}

export interface Profesional {
  readonly id: string;
  readonly nombre: string;
  /** Las áreas en las que acompaña, sin las terminadas (salvo que todas lo estén). */
  readonly areas: readonly AreaQueAcompana[];
  /** Todos los vínculos terminaron: ya no ve nada. */
  readonly terminado: boolean;
  /** Desde cuándo acompaña: el vínculo más viejo de los que siguen. */
  readonly desde: string;
  readonly cosas: readonly LoQueVe[];
}

export interface LecturasDeQuienVe {
  readonly propuesta: Propuesta;
  readonly vinculos: readonly Vinculo[];
  readonly consentimientos: readonly ConsentimientoPropio[];
  /** `null` si no se pudo leer: la historia anterior se ve, y no se puede retirar desde acá. */
  readonly historia: MiHistoriaAnterior | null;
}

export const TEXTOS_DE_QUIEN_VE = {
  sumarElPlan: 'Sumar el plan',
  textoNuevo: 'Ver el texto nuevo',
  /** El pronombre de cada cosa: «los ve» (tus datos), «la ve» (tu historia), «las ve» (tus fotos). */
  ve: (pronombre: Pronombre, dia: string | null) => (dia ? `${pronombre} ve desde el ${dia}` : `${pronombre} ve`),
  noVe: (pronombre: Pronombre) => `No ${pronombre.toLowerCase()} ve`,
  compartidoSinVer: {
    pausa: 'Compartido. Con el vínculo en pausa, hoy no ve esto.',
    salud: 'Compartido. Sin tu permiso de datos de salud, hoy no ve esto.',
    area: (area: string) => `Compartido. Hasta que compartas tus datos de ${area}, no ve esto.`,
    otro: 'Compartido. Hoy no tiene acceso.',
  },
  /** En toda esta parte se dice «tu permiso», nunca «tu consentimiento»: una sola palabra para una sola cosa. */
  faltaLaSalud: 'Falta tu permiso de datos de salud.',
  enPausa: 'En pausa: hoy no ve nada.',
  datosDe: (area: string) => `Tus datos de ${area}`,
  historiaDe: (area: string) => `Tu historia anterior de ${area}`,
} as const;
const T = TEXTOS_DE_QUIEN_VE;

/** Un nombre que termina en punto («Prof. Esteban I.») al final de una frase no lleva dos. */
export const unSoloPunto = (frase: string): string => frase.replace(/\.\.(?=\s|$)/g, '.');

type Pronombre = 'Lo' | 'Los' | 'La' | 'Las';
const PRONOMBRE: Readonly<Record<Cosa['kind'], Pronombre>> = { HEALTH_DATA: 'Los', AREA_CONSENT: 'Los', SUMMARY: 'Lo', PREVIOUS_HISTORY: 'La', HABITS: 'Los', CHECK_IN_PHOTOS: 'Las', VISUAL_EVIDENCE: 'Las' };

/** El nombre y el ícono de cada fila de la tabla. */
export function nombreDeLaFila(fila: FilaDeDatos): string {
  if (fila.startsWith('AREA:')) return ETIQUETA_DE_ALCANCE[fila.slice(5) as Alcance];
  if (fila.startsWith('HISTORIA:')) return `Historia anterior de ${ETIQUETA_DE_ALCANCE[fila.slice(9) as Alcance]}`;
  return fila === 'HABITOS' ? 'Hábitos' : fila === 'COMIDAS' ? 'Fotos de tus comidas' : 'Fotos de chequeo';
}

const ICONO_DEL_AREA: Readonly<Record<Alcance, NombreDeIconoNuevo>> = { NUTRICION: 'nutricion', ENTRENAMIENTO: 'entrenamiento', ANTROPOMETRIA: 'antropometria' };
export function iconoDeLaFila(fila: FilaDeDatos): NombreDeIconoNuevo {
  if (fila.startsWith('AREA:')) return ICONO_DEL_AREA[fila.slice(5) as Alcance];
  if (fila.startsWith('HISTORIA:')) return 'linea-de-tiempo';
  return fila === 'HABITOS' ? 'habitos' : fila === 'COMIDAS' ? 'imagen' : 'camara';
}

/** Si la persona dio el permiso de datos de salud (A3), del que depende casi todo lo demás. */
export const hayPermisoDeSalud = (p: Propuesta): boolean => p.items.some((i) => i.kind === 'HEALTH_DATA' && i.given);

export function filaDe(cosa: Cosa): FilaDeDatos | null {
  switch (cosa.kind) {
    case 'AREA_CONSENT':
      return `AREA:${cosa.scope.code}`;
    case 'SUMMARY':
      return `AREA:${cosa.area}`;
    case 'HABITS':
      return 'HABITOS';
    case 'PREVIOUS_HISTORY':
      return `HISTORIA:${cosa.area}`;
    case 'VISUAL_EVIDENCE':
      return 'COMIDAS';
    case 'CHECK_IN_PHOTOS':
      return 'CHEQUEO';
    default:
      return null;
  }
}

/** Para quién es una cosa. El permiso de datos de salud es para BE entero: no es de un profesional. */
export function paraQuien(cosa: Cosa): { readonly identityId: string; readonly displayName: string } | null {
  if (cosa.kind === 'HEALTH_DATA') return null;
  return 'recipient' in cosa ? cosa.recipient : cosa.professional;
}

export function estadoDelVinculo(v: Vinculo): EstadoDelVinculo {
  if (v.relationshipState === 'FINALIZADO') return 'terminado';
  if (v.relationshipState === 'PAUSADO') return 'en-pausa';
  return v.consentState === 'ACTIVE' ? 'activo' : 'sin-autorizar';
}

/** Los vínculos de los que depende una cosa: lo de su área pide ese; lo demás, alguno de los que tiene con la persona. */
const vinculosQueCuentan = (cosa: Cosa, vivos: readonly Vinculo[]): readonly Vinculo[] => ('relationshipId' in cosa ? vivos.filter((v) => v.relationshipId === cosa.relationshipId) : vivos);
const sinAutorizar = (v: Vinculo): boolean => v.relationshipState === 'ACEPTADO' && v.consentState !== 'ACTIVE';

/** Por qué hoy no se ve algo compartido; `null` si se ve. */
function porQueNoSeVe(queCuentan: readonly Vinculo[], conSalud: boolean): PorQueNoSeVe | null {
  if (queCuentan.some((v) => v.accessMode === 'CONTEXTUAL')) return null;
  if (queCuentan.length > 0 && queCuentan.every((v) => v.relationshipState === 'PAUSADO')) return 'pausa';
  if (!conSalud) return 'salud';
  return queCuentan.some(sinAutorizar) ? 'area' : 'otro';
}

export function tituloDe(cosa: Cosa): string {
  switch (cosa.kind) {
    case 'AREA_CONSENT':
      return T.datosDe(cosa.scope.label);
    case 'SUMMARY':
      // Compartido, lo que ve hoy (puede ser solo el resumen, aunque se le pueda dar el plan); sin compartir, lo que se le daría.
      return C.interruptorDeResumen(cosa.area, (cosa.given && cosa.givenLevel ? cosa.givenLevel : cosa.level) === 'SUMMARY_AND_PLAN');
    case 'PREVIOUS_HISTORY':
      return T.historiaDe(ETIQUETA_DE_ALCANCE[cosa.area]);
    case 'HABITS':
      return C.interruptorDeHabitos;
    case 'CHECK_IN_PHOTOS':
      return C.interruptorDeFotos;
    case 'VISUAL_EVIDENCE':
      return C.interruptorDeEvidencia;
    default:
      return '';
  }
}

function retiroDe(cosa: Cosa, l: LecturasDeQuienVe): Retiro | null {
  if (!cosa.given) return null;
  if (cosa.kind === 'AREA_CONSENT') {
    const c = l.consentimientos.find((x) => x.relationshipId === cosa.relationshipId && x.state === 'ACTIVE');
    return c ? { por: 'consentimiento', consentId: c.consentId } : null;
  }
  if (cosa.kind === 'PREVIOUS_HISTORY') {
    const item = l.historia?.items.find((i) => i.relationshipId === cosa.relationshipId && estaCompartida(i));
    return item ? { por: 'historia', item } : null;
  }
  return { por: 'clave', key: cosa.key };
}

function loQueVe(cosa: Cosa, fila: FilaDeDatos, vivos: readonly Vinculo[], l: LecturasDeQuienVe, dia: (iso: string) => string): LoQueVe {
  const queCuentan = vinculosQueCuentan(cosa, vivos);
  const freno = cosa.given ? porQueNoSeVe(queCuentan, hayPermisoDeSalud(l.propuesta)) : null;
  const pronombre = PRONOMBRE[cosa.kind];
  const retiro = retiroDe(cosa, l);
  const motivo = cosa.given ? null : porQueNoSePuedeMarcar(l.propuesta.items, new Set(), cosa.key);
  const porQueNo = motivo === C.pideElA3 ? T.faltaLaSalud : motivo && unSoloPunto(motivo);
  const areaQueFalta = queCuentan.find(sinAutorizar)?.scope.label ?? '';
  const nivel = cosa.kind === 'SUMMARY' && cosa.given ? (cosa.givenLevel ?? cosa.level) : null;
  return {
    fila,
    profesionalId: paraQuien(cosa)!.identityId,
    cosa,
    titulo: tituloDe(cosa),
    enCorto: cosa.kind === 'AREA_CONSENT' ? 'su área' : nivel ? (nivel === 'SUMMARY_AND_PLAN' ? 'plan' : 'resumen') : null,
    compartido: cosa.given,
    loVe: cosa.given && freno === null,
    porQueNoSeVe: freno,
    estado: !cosa.given ? T.noVe(pronombre) : freno === null ? T.ve(pronombre, cosa.since ? dia(cosa.since) : null) : freno === 'area' ? T.compartidoSinVer.area(areaQueFalta) : T.compartidoSinVer[freno],
    accion: cosa.given ? (retiro ? 'retirar' : null) : cosa.offered && porQueNo === null ? 'dar' : null,
    porQueNo,
    retiro,
    sumar: cosa.given && cosa.offered ? (cosa.kind === 'SUMMARY' ? T.sumarElPlan : T.textoNuevo) : null,
  };
}

/**
 * Los profesionales, con lo que ve cada uno. Primero los que acompañan hoy, por nombre; después, los que ya no. El orden no
 * dice nada de nadie.
 */
export function quienVe(l: LecturasDeQuienVe, dia: (iso: string) => string): Profesional[] {
  const deCadaUno = new Map<string, Vinculo[]>();
  for (const v of l.vinculos) deCadaUno.set(v.professional.identityId, [...(deCadaUno.get(v.professional.identityId) ?? []), v]);
  const lista = [...deCadaUno].map(([id, vinculos]): Profesional => {
    const vivos = vinculos.filter((v) => v.relationshipState !== 'FINALIZADO');
    const terminado = vivos.length === 0;
    const deEstos = terminado ? vinculos : vivos;
    const areas = [...deEstos]
      .sort((a, b) => ALCANCES.indexOf(a.scope.code) - ALCANCES.indexOf(b.scope.code) || b.acceptedAt.localeCompare(a.acceptedAt))
      .map((v): AreaQueAcompana => ({ vinculo: v, area: v.scope.code, nombre: ETIQUETA_DE_ALCANCE[v.scope.code], estado: estadoDelVinculo(v) }));
    const cosas: LoQueVe[] = [];
    if (!terminado) {
      for (const cosa of l.propuesta.items) {
        const fila = filaDe(cosa);
        if (fila && paraQuien(cosa)?.identityId === id) cosas.push(loQueVe(cosa, fila, vivos, l, dia));
      }
      // Su área en pausa y nunca autorizada no viene en la propuesta: no hay nada para dar, y se dice igual.
      for (const a of areas) {
        const fila = `AREA:${a.area}` as const;
        if (cosas.some((c) => c.fila === fila)) continue;
        cosas.push({ fila, profesionalId: id, cosa: null, titulo: T.datosDe(a.nombre), enCorto: null, compartido: false, loVe: false, porQueNoSeVe: null, estado: a.estado === 'en-pausa' ? T.enPausa : T.noVe('Los'), accion: null, porQueNo: null, retiro: null, sumar: null });
      }
    }
    cosas.sort((a, b) => FILAS.indexOf(a.fila) - FILAS.indexOf(b.fila));
    return { id, nombre: vinculos[0]!.professional.displayName, areas, terminado, desde: deEstos.map((v) => v.acceptedAt).sort()[0]!, cosas };
  });
  return lista.sort((a, b) => Number(a.terminado) - Number(b.terminado) || a.nombre.localeCompare(b.nombre, 'es') || a.id.localeCompare(b.id));
}

/** Las filas que tienen algo para algún profesional, en orden: las de la tabla. */
export function filasDeLaTabla(profesionales: readonly Profesional[]): FilaDeDatos[] {
  return FILAS.filter((f) => profesionales.some((p) => p.cosas.some((c) => c.fila === f)));
}

/** Las áreas de un profesional en una frase, con la que está en pausa dicha: «Nutrición y Entrenamiento (en pausa)». */
export function areasEnUnaFrase(p: Pick<Profesional, 'areas'>): string {
  const nombres = p.areas.map((a) => (a.estado === 'en-pausa' ? `${a.nombre} (en pausa)` : a.nombre));
  return nombres.length <= 1 ? (nombres[0] ?? '') : `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`;
}

/** Cuántas cosas ve hoy, de las que se le pueden compartir. */
export const cuantasVe = (p: Profesional): { readonly ve: number; readonly de: number } => ({ ve: p.cosas.filter((c) => c.loVe).length, de: p.cosas.length });

export interface LoQueFalta {
  /** Falta el permiso de datos de salud, del que depende todo. */
  readonly salud: boolean;
  /** Las áreas en las que acompaña y que todavía no se le compartieron. */
  readonly areas: readonly string[];
  /** Ya puede trabajar en alguna: lo que falta es de las otras. */
  readonly enParte: boolean;
  /** Los vínculos que abre «Compartir lo que falta»: todos en una sola pantalla de permisos. */
  readonly vinculos: readonly [string, ...string[]];
}

/** Lo que falta para que un profesional pueda acompañar; `null` si no falta nada. Un vínculo en pausa no cuenta acá. */
export function loQueFalta(p: Profesional, conSalud: boolean): LoQueFalta | null {
  const sinPermiso = p.areas.filter((a) => a.estado === 'sin-autorizar');
  const activas = p.areas.filter((a) => a.estado === 'activo');
  const [primero, ...resto] = (sinPermiso.length > 0 ? sinPermiso : conSalud ? [] : activas.slice(0, 1)).map((a) => a.vinculo.relationshipId);
  if (!primero) return null;
  return { salud: !conSalud, areas: sinPermiso.map((a) => a.nombre), enParte: conSalud && activas.length > 0, vinculos: [primero, ...resto] };
}

/** La ruta de «Compartir lo que falta»: con varios vínculos, una sola pantalla con todos. */
export const rutaDeLoQueFalta = (f: LoQueFalta): { readonly nombre: 'consentimiento'; readonly vinculoId: string; readonly vinculoIds?: readonly string[] } =>
  f.vinculos.length > 1 ? { nombre: 'consentimiento', vinculoId: f.vinculos[0], vinculoIds: f.vinculos } : { nombre: 'consentimiento', vinculoId: f.vinculos[0] };

/** Adónde ir para que se vea lo que hoy no se ve, o para poder compartir lo que hoy no se puede. */
export type Camino = { readonly a: 'salud' } | { readonly a: 'permisos'; readonly vinculoId: string } | { readonly a: 'vinculo' };
export function caminoPara(c: LoQueVe, p: Profesional, conSalud: boolean): Camino | null {
  if (c.loVe || c.accion === 'dar') return null;
  if (c.porQueNoSeVe === 'pausa' || (c.cosa === null && p.areas.some((a) => a.estado === 'en-pausa'))) return { a: 'vinculo' };
  if (!conSalud) return { a: 'salud' };
  const falta = p.areas.find((a) => a.estado === 'sin-autorizar');
  return falta && (c.porQueNoSeVe === 'area' || c.porQueNo !== null) ? { a: 'permisos', vinculoId: falta.vinculo.relationshipId } : null;
}

/** «Lic. Julieta Arce» → «Julieta»: sin el título profesional, para una columna angosta. */
export function nombreDePila(nombre: string): string {
  const partes = nombre.trim().split(/\s+/);
  const sinTitulo = partes.filter((x, i) => !(i < partes.length - 1 && /^\p{L}+\.$/u.test(x)));
  return sinTitulo[0] ?? nombre;
}

/** Los nombres de las columnas: el de pila y, si se repite, con la inicial del apellido. */
export function nombresDeLasColumnas(profesionales: readonly Pick<Profesional, 'nombre'>[]): string[] {
  const dePila = profesionales.map((p) => nombreDePila(p.nombre));
  return profesionales.map((p, i) => {
    const corto = dePila[i]!;
    if (dePila.filter((x) => x === corto).length === 1) return corto;
    const partes = p.nombre.trim().split(/\s+/);
    const apellido = partes[partes.indexOf(corto) + 1];
    return apellido ? `${corto} ${apellido[0]!.toUpperCase()}.` : corto;
  });
}

/** «Lic. Julieta Arce» → «JA»: las iniciales, para el círculo de quien no puso su foto. */
export function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter((x, i, todas) => !(i < todas.length - 1 && /^\p{L}+\.$/u.test(x)));
  const [primera = '', ...resto] = partes;
  const ultima = resto[resto.length - 1] ?? '';
  return `${primera.charAt(0)}${ultima.charAt(0)}`.toUpperCase();
}

/** De a cuántas columnas entra la tabla: más de cuatro profesionales van en otra tabla debajo, nunca detrás de un costado. */
export const COLUMNAS_POR_TABLA = 4;
export function deACuatro<X>(lista: readonly X[]): X[][] {
  const tandas: X[][] = [];
  for (let i = 0; i < lista.length; i += COLUMNAS_POR_TABLA) tandas.push(lista.slice(i, i + COLUMNAS_POR_TABLA));
  return tandas;
}
