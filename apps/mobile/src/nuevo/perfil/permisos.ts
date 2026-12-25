/**
 * Los permisos de un vínculo, juntos y con una llave por cosa: qué dice cada llave y en qué grupo va. Lógica pura.
 *
 * Qué se ofrece, qué viene marcado, qué depende de qué y qué se manda lo decide el dominio (`permisos-del-vinculo.ts`), igual
 * que en la versión de siempre. Acá solo cambia cómo se lee: el nombre del profesional va una vez, arriba de su grupo, y cada
 * llave dice qué es y para qué. El texto completo que se acepta va siempre aparte, entero.
 */
import { COPY_COMPARTIR as C, ETIQUETA_DE_FINALIDAD, FINALIDAD_DE_ALCANCE, ETIQUETA_DE_ALCANCE, enumerarNombres, porQueNoSePuedeMarcar, sinEsto } from '@be/domain';
import { lineaDe, type Cosa } from '../../compartir-en-el-telefono';
import type { NombreDeIconoNuevo } from '../icono';
import { filaDe, iconoDeLaFila, paraQuien, tituloDe, unSoloPunto } from './quien-ve';

const SALUD = 'Tus datos de salud en BE';

export interface LlaveDePermiso {
  readonly cosa: Cosa;
  readonly titulo: string;
  readonly icono: NombreDeIconoNuevo;
  readonly marcada: boolean;
  /** Se puede tocar: está marcada, o tiene lo que necesita para marcarse. */
  readonly sePuede: boolean;
  /** Marcada, qué es y para qué. Sin marcar, qué pasa sin ella; si no se puede marcar, por qué. */
  readonly detalle: string;
  /** Para el lector de pantalla: la frase entera del dominio, con el nombre del profesional, y cómo queda. */
  readonly paraLeer: string;
}

export interface GrupoDePermisos {
  readonly id: string;
  /** El profesional; `null` en lo que es para BE entero (los datos de salud). */
  readonly nombre: string | null;
  readonly llaves: readonly LlaveDePermiso[];
}

/** Qué es y para qué, sin repetir el título ni el nombre de arriba. */
export function paraQue(cosa: Cosa): string {
  switch (cosa.kind) {
    case 'HEALTH_DATA':
      return 'Que BE los guarde y los use para acompañarte.';
    case 'AREA_CONSENT':
      return `Para ${ETIQUETA_DE_FINALIDAD[FINALIDAD_DE_ALCANCE[cosa.scope.code]].toLowerCase()}. Incluye responder los formularios que te mande.`;
    case 'SUMMARY':
      return `Lo que llevás con ${enumerarNombres(cosa.from.map((f) => f.displayName))}, para que lo tenga en cuenta.`;
    case 'PREVIOUS_HISTORY':
      return `Lo que pasó antes en ${ETIQUETA_DE_ALCANCE[cosa.area]} con otros profesionales.`;
    case 'HABITS':
      return 'Y tu registro diario: también lo que cargues más adelante.';
    case 'CHECK_IN_PHOTOS':
      return 'Para comparar cómo cambia tu cuerpo entre dos fechas.';
    case 'VISUAL_EVIDENCE':
      return 'Las que subas al registrar una comida, por ejemplo una diferente a la del plan.';
  }
}

function llaveDe(items: readonly Cosa[], marcadas: ReadonlySet<string>, cosa: Cosa): LlaveDePermiso {
  const marcada = marcadas.has(cosa.key);
  const motivo = marcada ? null : porQueNoSePuedeMarcar(items, marcadas, cosa.key);
  // La llave que falta está en esta misma pantalla: se nombra como se la ve, y no «tu consentimiento».
  const porQueNo = motivo === C.pideElA3 ? `Para compartir esto, prendé antes «${SALUD}».` : motivo;
  const fila = filaDe(cosa);
  return {
    cosa,
    titulo: cosa.kind === 'HEALTH_DATA' ? SALUD : tituloDe(cosa),
    icono: fila ? iconoDeLaFila(fila) : 'candado',
    marcada,
    sePuede: marcada || motivo === null,
    detalle: marcada ? paraQue(cosa) : unSoloPunto(porQueNo ?? sinEsto(cosa)),
    paraLeer: unSoloPunto(C.interruptorParaLeer(lineaDe(cosa), marcada)),
  };
}

/**
 * Lo que se ofrece, por profesional: primero los datos de salud (de eso depende lo demás), después el profesional de este
 * vínculo y al final los otros, en el orden en que los manda la API.
 */
export function gruposDePermisos(items: readonly Cosa[], marcadas: ReadonlySet<string>, principal: string | null): readonly GrupoDePermisos[] {
  const grupos = new Map<string, { nombre: string | null; llaves: LlaveDePermiso[] }>();
  for (const cosa of items) {
    if (!cosa.offered) continue;
    const quien = paraQuien(cosa);
    const id = quien?.identityId ?? '';
    const g = grupos.get(id) ?? { nombre: quien?.displayName ?? null, llaves: [] };
    g.llaves.push(llaveDe(items, marcadas, cosa));
    grupos.set(id, g);
  }
  const lugar = (id: string) => (id === '' ? 0 : id === principal ? 1 : 2);
  return [...grupos].map(([id, g]) => ({ id, ...g })).sort((a, b) => lugar(a.id) - lugar(b.id));
}

/** Lo que queda compartido con cada uno, después del toque: «Prof. Esteban I.: tus datos de Entrenamiento y tus hábitos». */
export function loQueQuedo(items: readonly Cosa[], marcadas: ReadonlySet<string>): readonly { readonly nombre: string; readonly que: string }[] {
  const porQuien = new Map<string, { nombre: string; que: string[] }>();
  for (const cosa of items) {
    const quien = paraQuien(cosa);
    if (!marcadas.has(cosa.key) || !quien) continue;
    const g = porQuien.get(quien.identityId) ?? { nombre: quien.displayName, que: [] };
    const t = tituloDe(cosa);
    g.que.push(t.charAt(0).toLowerCase() + t.slice(1));
    porQuien.set(quien.identityId, g);
  }
  // La última, con «y»; si alguna ya lleva una adentro («el resumen y el plan»), todas con comas.
  const enLista = (que: readonly string[]) => (que.length < 2 || que.some((q) => q.includes(' y ')) ? que.join(', ') : `${que.slice(0, -1).join(', ')} y ${que[que.length - 1]}`);
  return [...porQuien.values()].map((g) => ({ nombre: g.nombre, que: enLista(g.que) }));
}
