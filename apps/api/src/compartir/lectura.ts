/**
 * WP-COMPARTIR (DL-176) · lo que la propuesta necesita de la base, en una lectura: los componentes de vínculo de la persona
 * (también los terminados), el A3, el B2 de cada componente y su texto aplicable, las tres autorizaciones (lo de otras
 * áreas, los hábitos y la historia anterior), lo que la persona ya decidió antes (lo que retiró y los «Ahora no», CMP-D3) y
 * los nombres. Sin reglas: las decide `compartir.ts` de @be/domain.
 *
 * Lo usan API-CMP-01 (sin cerrojos: es una lectura) y API-CMP-02 (con los cerrojos ya tomados, para comparar la versión que
 * vio la persona con la de ahora y escribir sobre eso mismo).
 */
import {
  COPY_VINCULO,
  ETIQUETA_DE_ALCANCE,
  TEXTO_DE_LA_HISTORIA_ANTERIOR,
  VERSION_VIGENTE,
  VERSIONES_PROPUESTAS,
  ultimaVersion,
  type DecisionesAnteriores,
  type EstadoParaCompartir,
  type LoQueSeComparte,
  type LoQueSePuedeCompartirResponse,
  type NivelDeResumen,
  type TextoDeLoQueSeComparte,
} from '@be/domain';
import type { NivelDeResumenCompartido, Prisma, TipoDePerfilProfesional, VersionDeTexto } from '@prisma/client';
import { versionDeB2Aplicable } from '../consentimiento/consentimiento-profesional.service';
import { evidenciaVisualVigenteDeLaPersona, versionDeEvidenciaVisual } from '../consentimiento/evidencia-visual-del-alcance';
import { autorizacionVigente as autorizacionDeHabitosVigente, respuestasDeHabitos, ultimaVersionDeHabitos } from '../formularios/habitos-de-la-persona';
import { componentesDeLaPersona, nombresDe } from '../historia-anterior/autorizaciones';
import { autorizacionDeResumenesVigente } from '../resumenes/resumenes-de-la-persona';
import { permisosDeLaPersona } from '../fotos-de-chequeo/persistencia';
import { resumenDeCadena } from '../vinculo/lectura';

type Tx = Prisma.TransactionClient;

/** La versión de texto de las fotos de tus comidas, leída de la base (la cabeza de su cadena, como la usa API-EVI-02). */
export type TextoDeEvidencia = { readonly id: string; readonly titulo: string; readonly texto: string; readonly hash: string; readonly vigenteDesde: Date };

/** Lo leído: el estado para la propuesta, los nombres, el perfil de cada profesional y los textos de B2 por id. */
export interface LoLeido {
  readonly estado: EstadoParaCompartir;
  readonly nombres: ReadonlyMap<string, string>;
  readonly perfiles: ReadonlyMap<string, TipoDePerfilProfesional>;
  readonly textosDeB2: ReadonlyMap<string, VersionDeTexto>;
  /**
   * DL-239 (revisión del PR 396): el texto de las fotos de tus comidas, de la base y no del catálogo: el mismo que compara
   * `darLaEvidenciaVisual` (como el B2, `versionDeB2Aplicable`), para que una versión nueva no deje un 409 en bucle.
   */
  readonly textoDeEvidencia: TextoDeEvidencia | null;
}

/** Los ids de los textos vigentes de cada acto (el de B2, por componente, aparte). */
export const TEXTOS_PARA_COMPARTIR = {
  datosDeSalud: VERSION_VIGENTE.DATOS_SALUD_BE.id,
  resumen: VERSION_VIGENTE.RESUMENES_COMPARTIDOS.id,
  resumenYPlan: VERSION_VIGENTE.RESUMENES_Y_PLAN_COMPARTIDOS.id,
  historiaAnterior: TEXTO_DE_LA_HISTORIA_ANTERIOR.id,
  habitos: VERSION_VIGENTE.HABITOS_COMPARTIDOS.id,
  // DL-235: el permiso propio de las fotos de chequeo.
  fotosDeChequeo: VERSION_VIGENTE.FOTOS_DE_CHEQUEO_COMPARTIDAS.id,
} as const;

/**
 * DL-235 · si se ofrecen las fotos de chequeo en esta lectura: la función prendida y un cliente que las sabe mostrar. Sin
 * eso, el estado no las nombra y la versión es la de siempre (una APK anterior no recibe nada que no conozca).
 */
export interface FotosEnLaLectura {
  readonly ofrecidas: boolean;
  readonly profesionales: ReadonlySet<string> | null;
}

/**
 * DL-239: `evidenciaOfrecida`, si se listan las fotos de tus comidas: un cliente que las sabe mostrar en la pantalla de los
 * permisos (`sharing-visual-evidence-1`). Sin eso, el estado no las nombra y la versión es la de siempre.
 */
export async function leerLoQueSeComparte(tx: Tx, personaId: string, fotosEnLaLectura: FotosEnLaLectura = { ofrecidas: false, profesionales: null }, evidenciaOfrecida = false): Promise<LoLeido> {
  const componentes = await componentesDeLaPersona(tx, personaId);
  const ids = componentes.map((c) => c.id);
  const profesionales = [...new Set(componentes.map((c) => c.profesionalId))];
  const [a3Vigente, a3Alguno, consentimientos, resumenes, habitos, ultimosHabitos, historia, perfiles, nombres, decisiones] = await Promise.all([
    tx.actoRegistrable.findFirst({ where: { identidadId: personaId, tipo: 'DATOS_SALUD_BE', estado: 'VIGENTE' }, select: { momentoDeOcurrencia: true } }),
    tx.actoRegistrable.findFirst({ where: { identidadId: personaId, tipo: 'DATOS_SALUD_BE' }, select: { id: true } }),
    tx.consentimiento.findMany({ where: { alcanceDeVinculoId: { in: ids } }, include: { versiones: true } }),
    autorizacionDeResumenesVigente(tx, personaId),
    autorizacionDeHabitosVigente(tx, personaId),
    ultimaVersionDeHabitos(tx, personaId),
    tx.autorizacionDeHistoriaAnterior.findMany({ where: { asesoradoId: personaId, alcanceDeVinculoId: { in: ids } }, orderBy: { version: 'asc' } }),
    tx.perfilProfesional.findMany({ where: { identidadId: { in: profesionales } }, select: { identidadId: true, tipo: true } }),
    nombresDe(tx, profesionales),
    decisionesAnteriores(tx, personaId),
  ]);
  const tipoDe = new Map(perfiles.map((p) => [p.identidadId, p.tipo] as const));
  const textoDeEvidencia = evidenciaOfrecida ? await versionDeEvidenciaVisual(tx) : null;

  // El texto de B2 aplicable a cada componente sin terminar, por el perfil de su profesional (uno por tipo de perfil).
  const porTipo = new Map<TipoDePerfilProfesional, VersionDeTexto>();
  for (const tipo of new Set(componentes.filter((c) => c.estado !== 'FINALIZADO').flatMap((c) => (tipoDe.has(c.profesionalId) ? [tipoDe.get(c.profesionalId)!] : [])))) {
    porTipo.set(tipo, await versionDeB2Aplicable(tx, tipo));
  }
  const textoDeB2 = new Map<string, string>();
  for (const c of componentes) {
    const tipo = tipoDe.get(c.profesionalId);
    const v = tipo ? porTipo.get(tipo) : undefined;
    if (c.estado !== 'FINALIZADO' && v) textoDeB2.set(c.id, v.id);
  }

  const b2 = new Map<string, { vigente: boolean; textoId: string | null; desde: string }>();
  for (const f of consentimientos) {
    if (f.versiones.length === 0) continue;
    const cadena = resumenDeCadena(f.versiones);
    b2.set(f.alcanceDeVinculoId, { vigente: f.situacion === 'VIGENTE', textoId: cadena.ultimaAceptacion.versionDeTextoId, desde: cadena.ultimaAceptacion.momentoDeOcurrencia.toISOString() });
  }

  const ultimasDeLaHistoria = new Map<string, { estado: 'VIGENTE' | 'RETIRADA'; version: number; desde: string }>();
  for (const id of ids) {
    const u = ultimaVersion(historia.filter((h) => h.alcanceDeVinculoId === id));
    if (u) ultimasDeLaHistoria.set(id, { estado: u.estado, version: u.version, desde: u.momentoDeOcurrencia.toISOString() });
  }

  const estado: EstadoParaCompartir = {
    componentes: componentes.map((c) => ({ id: c.id, profesionalId: c.profesionalId, alcance: c.alcance, estado: c.estado, inicio: c.inicio.toISOString() })),
    a3: { estado: a3Vigente ? 'VIGENTE' : a3Alguno ? 'REVOCADO' : 'NUNCA', desde: a3Vigente?.momentoDeOcurrencia.toISOString() ?? null },
    b2,
    textoDeB2,
    resumenes: {
      estado: resumenes === null ? 'NUNCA' : resumenes.fila.estado === 'ACTIVA' ? 'ACTIVA' : 'RETIRADA',
      version: resumenes?.fila.version ?? null,
      renglones: resumenes?.renglones ?? [],
    },
    habitos: {
      estado: habitos === null ? 'NUNCA' : habitos.fila.estado === 'ACTIVA' ? 'ACTIVA' : 'RETIRADA',
      version: habitos?.fila.version ?? null,
      renglones: habitos?.renglones ?? null,
      hayHabitos: ultimosHabitos !== null && respuestasDeHabitos(ultimosHabitos).length > 0,
    },
    historia: ultimasDeLaHistoria,
    // DL-239: el de las fotos de tus comidas, el de la base (el mismo que API-EVI-01 y 02).
    textos: textoDeEvidencia ? { ...TEXTOS_PARA_COMPARTIR, evidenciaVisual: textoDeEvidencia.id } : TEXTOS_PARA_COMPARTIR,
    decisiones,
    ...(fotosEnLaLectura.ofrecidas
      ? {
          fotos: {
            ofrecidas: true,
            profesionales: fotosEnLaLectura.profesionales,
            porProfesional: new Map(
              [...(await permisosDeLaPersona(tx, personaId)).entries()].map(([id, p]) => [id, { estado: p.fila.estado, version: p.fila.version, desde: p.desde.toISOString() }] as const),
            ),
          },
        }
      : {}),
    ...(evidenciaOfrecida && textoDeEvidencia ? { evidencia: { ofrecida: true, porComponente: await evidenciaVisualVigenteDeLaPersona(tx, personaId) } } : {}),
  };
  return { estado, nombres, perfiles: tipoDe, textosDeB2: new Map([...porTipo.values()].map((v) => [v.id, v] as const)), textoDeEvidencia };
}

const NIVEL_API: Readonly<Record<NivelDeResumenCompartido, NivelDeResumen>> = { RESUMEN: 'SUMMARY', RESUMEN_Y_PLAN: 'SUMMARY_AND_PLAN' };

/**
 * Lo que la persona ya decidió antes (CMP-D3): cada renglón que tuvo alguna versión de lo de otras áreas y de los hábitos (la
 * vigente sola no dice qué retiró si quedan otras cosas compartidas, ni qué había antes de un retiro de todo) y el último
 * pedido de cada profesional, si quedó en «Ahora no». Solo para lo que va marcado: no cambia la versión ni lo que se escribe.
 */
async function decisionesAnteriores(tx: Tx, personaId: string): Promise<DecisionesAnteriores> {
  const [resumenes, habitos, pedidosDePlan, pedidosDeHabitos] = await Promise.all([
    tx.destinatarioDeResumenes.findMany({
      where: { autorizacion: { asesoradoId: personaId } },
      select: { profesionalId: true, alcanceDeVinculoId: true, origenId: true, area: true, nivel: true },
      distinct: ['profesionalId', 'alcanceDeVinculoId', 'origenId', 'area', 'nivel'],
    }),
    tx.destinatarioDeHabitos.findMany({ where: { autorizacion: { asesoradoId: personaId } }, select: { profesionalId: true, alcanceDeVinculoId: true }, distinct: ['profesionalId', 'alcanceDeVinculoId'] }),
    tx.pedidoDeAccesoAPlan.findMany({ where: { asesoradoId: personaId }, select: { profesionalId: true, area: true, estado: true }, orderBy: [{ pedidoEn: 'desc' }, { momentoDeRegistro: 'desc' }] }),
    tx.pedidoDeAccesoAHabitos.findMany({ where: { asesoradoId: personaId }, select: { profesionalId: true, estado: true }, orderBy: [{ pedidoEn: 'desc' }, { momentoDeRegistro: 'desc' }] }),
  ]);
  // El último pedido de cada profesional (y área): el primero en el orden, del más nuevo al más viejo.
  const ultimoDePlan = new Map<string, (typeof pedidosDePlan)[number]>();
  for (const p of pedidosDePlan) if (!ultimoDePlan.has(`${p.profesionalId}|${p.area}`)) ultimoDePlan.set(`${p.profesionalId}|${p.area}`, p);
  const ultimoDeHabitos = new Map<string, (typeof pedidosDeHabitos)[number]>();
  for (const p of pedidosDeHabitos) if (!ultimoDeHabitos.has(p.profesionalId)) ultimoDeHabitos.set(p.profesionalId, p);
  return {
    resumenes: resumenes.map((r) => ({ profesionalId: r.profesionalId, alcanceDeVinculoId: r.alcanceDeVinculoId, origenId: r.origenId, area: r.area, nivel: NIVEL_API[r.nivel] })),
    habitos,
    planesNoPorAhora: [...ultimoDePlan.values()].filter((p) => p.estado === 'NO_POR_AHORA').map((p) => ({ profesionalId: p.profesionalId, area: p.area })),
    habitosNoPorAhora: [...ultimoDeHabitos.values()].filter((p) => p.estado === 'NO_POR_AHORA').map((p) => p.profesionalId),
  };
}

const aprobacion = (id: string, propuesta: boolean): 'PENDING_APPROVAL' | 'APPROVED' => (propuesta || VERSIONES_PROPUESTAS.has(id) ? 'PENDING_APPROVAL' : 'APPROVED');

/** Los textos de lo que se lista, uno por id, en el orden en que aparecen. */
export function textosApi(items: readonly LoQueSeComparte[], textosDeB2: ReadonlyMap<string, VersionDeTexto>, textoDeEvidencia: TextoDeEvidencia | null = null): TextoDeLoQueSeComparte[] {
  const vistos = new Map<string, TextoDeLoQueSeComparte>();
  const delCatalogo = (v: (typeof VERSION_VIGENTE)[keyof typeof VERSION_VIGENTE], kind: TextoDeLoQueSeComparte['kind']): TextoDeLoQueSeComparte => ({
    id: v.id,
    kind,
    title: v.titulo,
    text: v.texto,
    textHash: v.hash,
    effectiveFrom: v.vigenteDesde,
    approval: aprobacion(v.id, false),
  });
  for (const i of items) {
    if (vistos.has(i.textoId)) continue;
    let t: TextoDeLoQueSeComparte | null = null;
    if (i.tipo === 'HEALTH_DATA') t = delCatalogo(VERSION_VIGENTE.DATOS_SALUD_BE, 'HEALTH_DATA');
    else if (i.tipo === 'SUMMARY') t = i.nivel === 'SUMMARY_AND_PLAN' ? delCatalogo(VERSION_VIGENTE.RESUMENES_Y_PLAN_COMPARTIDOS, 'SUMMARY_AND_PLAN') : delCatalogo(VERSION_VIGENTE.RESUMENES_COMPARTIDOS, 'SUMMARY');
    else if (i.tipo === 'HABITS') t = delCatalogo(VERSION_VIGENTE.HABITOS_COMPARTIDOS, 'HABITS');
    else if (i.tipo === 'CHECK_IN_PHOTOS') t = delCatalogo(VERSION_VIGENTE.FOTOS_DE_CHEQUEO_COMPARTIDAS, 'CHECK_IN_PHOTOS');
    else if (i.tipo === 'VISUAL_EVIDENCE') {
      // DL-239: el de la base, el mismo que compara API-CMP-02 al escribir.
      const v = textoDeEvidencia;
      if (v && v.id === i.textoId) t = { id: v.id, kind: 'VISUAL_EVIDENCE', title: v.titulo, text: v.texto, textHash: v.hash, effectiveFrom: v.vigenteDesde.toISOString(), approval: aprobacion(v.id, false) };
    }
    else if (i.tipo === 'PREVIOUS_HISTORY') {
      const h = TEXTO_DE_LA_HISTORIA_ANTERIOR;
      t = { id: h.id, kind: 'PREVIOUS_HISTORY', title: h.titulo, text: h.texto, textHash: h.hash, effectiveFrom: h.vigenteDesde, approval: aprobacion(h.id, h.propuesta) };
    } else {
      const v = textosDeB2.get(i.textoId);
      if (v) t = { id: v.id, kind: 'AREA_CONSENT', title: v.titulo, text: v.texto, textHash: v.hash, effectiveFrom: v.vigenteDesde.toISOString(), approval: aprobacion(v.id, false) };
    }
    if (t) vistos.set(t.id, t);
  }
  return [...vistos.values()];
}

/** Lo que dice API-CMP-01 de cada cosa, con los nombres y el aviso del perfil (08 §12.3). */
export function itemsApi(items: readonly LoQueSeComparte[], l: Pick<LoLeido, 'nombres' | 'perfiles'>): LoQueSePuedeCompartirResponse['data']['items'] {
  const actor = (id: string) => ({ identityId: id, displayName: l.nombres.get(id) ?? 'Profesional' });
  return items.map((i) => {
    const base = { key: i.clave, given: i.dado, since: i.desde, offered: i.ofrecido, preselected: i.ofrecido && i.preseleccionado, textId: i.textoId };
    switch (i.tipo) {
      case 'HEALTH_DATA':
        return { kind: 'HEALTH_DATA' as const, ...base };
      case 'AREA_CONSENT':
        return {
          kind: 'AREA_CONSENT' as const,
          ...base,
          relationshipId: i.componenteId,
          professional: actor(i.profesionalId),
          scope: { code: i.area, label: ETIQUETA_DE_ALCANCE[i.area] },
          profileNotice: COPY_VINCULO.avisoDePerfil[l.perfiles.get(i.profesionalId) ?? 'NO_SANITARIO'],
        };
      case 'SUMMARY':
        return { kind: 'SUMMARY' as const, ...base, recipient: actor(i.profesionalId), area: i.area, level: i.nivel, givenLevel: i.nivelDado, from: i.deQuienes.map(actor) };
      case 'PREVIOUS_HISTORY':
        return { kind: 'PREVIOUS_HISTORY' as const, ...base, relationshipId: i.componenteId, professional: actor(i.profesionalId), area: i.area };
      case 'HABITS':
        return { kind: 'HABITS' as const, ...base, recipient: actor(i.profesionalId) };
      case 'CHECK_IN_PHOTOS':
        return { kind: 'CHECK_IN_PHOTOS' as const, ...base, recipient: actor(i.profesionalId) };
      case 'VISUAL_EVIDENCE':
        return { kind: 'VISUAL_EVIDENCE' as const, ...base, relationshipId: i.componenteId, professional: actor(i.profesionalId), scope: { code: i.area, label: ETIQUETA_DE_ALCANCE[i.area] } };
    }
  });
}
