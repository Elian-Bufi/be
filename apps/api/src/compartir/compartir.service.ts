import { Inject, Injectable } from '@nestjs/common';
import {
  CAPACIDAD_EVIDENCIA_AL_COMPARTIR,
  CAPACIDAD_FOTOS_DE_CHEQUEO,
  CodigoDeError,
  CompartirLoElegidoRequestSchema,
  DejarDeCompartirUnaCosaRequestSchema,
  PIDEN_EL_A3,
  SE_RETIRAN_CON_CMP,
  VERSION_VIGENTE,
  habitosAlCompartir,
  habitosSinElProfesional,
  leerClave,
  loQueSePuedeCompartir,
  renglonesAlCompartir,
  renglonesSinElPar,
  renglonesVigentes,
  revisarLaEleccion,
  textosDeLaVersion,
  textosDeLosResumenesElegidos,
  ultimaVersion,
  versionDeLoQueSeComparte,
  type Alcance,
  type LoQueSeComparte,
  type LoQueSePuedeCompartirResponse,
  type Procedencia,
} from '@be/domain';
import type { Prisma } from '@prisma/client';
import { fotosDeChequeoDe, type Entorno } from '../config/entorno';
import { ENTORNO } from '../config/tokens';
import { tieneA3Vigente } from '../consentimiento/a3-del-titular';
import { agregarVersionDelPermiso, permisosDeLaPersona, RECURSO_DEL_PERMISO, retirarElPermiso, tomarLasFotos } from '../fotos-de-chequeo/persistencia';
import { otorgarA3EnTransaccion } from '../consentimiento/consentimiento-de-salud.service';
import { registrarEvidenciaVisual, revocarEvidenciaVisual, versionDeEvidenciaVisual } from '../consentimiento/evidencia-visual-del-alcance';
import { otorgarB2EnTransaccion } from '../consentimiento/consentimiento-profesional.service';
import {
  aceptarLosPedidosDeQuienesLosReciben,
  agregarVersionDeAutorizacion,
  autorizacionVigente as autorizacionDeHabitosVigente,
  profesionalesDeLaPersona,
  tomarLaAutorizacion as tomarLaAutorizacionDeHabitos,
  tomarLosPedidos as tomarLosPedidosDeHabitos,
} from '../formularios/habitos-de-la-persona';
import { agregarVersion as agregarVersionDeLaHistoria, tomarLaHistoriaAnterior, versionesDelComponente } from '../historia-anterior/autorizaciones';
import type { ContextoDeSolicitud } from '../http/contexto';
import { ErrorDeApi, errores } from '../http/errores';
import { AuditoriaService } from '../plataforma/auditoria.service';
import type { ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { momentoDeLaBase, sinDuplicar } from '../prisma/concurrencia';
import {
  aceptarLosPedidosDeQuienesVenElPlan,
  agregarVersionDeAutorizacionDeResumenes,
  autorizacionDeResumenesVigente,
  componentesDeLaPersona as componentesParaResumenes,
  tomarLaAutorizacionDeResumenes,
  tomarLosPedidosDePlan,
} from '../resumenes/resumenes-de-la-persona';
import type { ActorAutenticado } from '../sesion/sesion.guard';
import { EjecutorDeCompartir, esUuid } from './ejecutor';
import { itemsApi, leerLoQueSeComparte, textosApi, TEXTOS_PARA_COMPARTIR, type FotosEnLaLectura } from './lectura';

type Tx = Prisma.TransactionClient;

/** Todo es de la persona sobre lo suyo (como API-RES-02, API-HBT-03 y API-HIA-02: UC-P33). */
const DE_LA_PERSONA = 'UC-P33';

/** El recurso con que queda cada toque en la auditoría: lo que la persona comparte. */
const RECURSO = 'LoQueSeComparte';

const noDisponible = (issues: readonly { readonly code: string; readonly path: string }[]): ErrorDeApi =>
  new ErrorDeApi(422, CodigoDeError.SHARING_CHOICE_NOT_AVAILABLE, 'Algo de lo que elegiste ya no se puede compartir así. Actualizá la vista y probá de nuevo.', { issues });
const sinElTexto = (issues: readonly { readonly code: string; readonly path: string }[]): ErrorDeApi =>
  new ErrorDeApi(422, CodigoDeError.SHARING_TEXT_REQUIRED, 'Para compartir eso, falta aceptar su texto.', { issues });

/**
 * API-CMP-01 a 03 — compartir casi por omisión (WP-COMPARTIR; DL-176; decisión de Dirección del 2026-11-15). Lo que garantiza
 * este servicio:
 * - **un toque escribe todo o nada** (API-CMP-02): el A3, el B2 de cada área, las fotos de tus comidas (DL-239), lo de
 *   otras áreas, los hábitos, la historia anterior y las fotos de chequeo, en una sola transacción. Cada acto queda como lo dejaría su operación de siempre (su versión, su texto con su
 *   hash, su hecho) y con su propia fila de auditoría, con esta operación. Si algo falla, no queda nada;
 * - **la mostrada es la aceptada** (08 §12.2): la versión de lo que se vio y los textos que se mostraron se comparan con los
 *   cerrojos tomados; si algo cambió, 409 y la app vuelve a leer;
 * - **retirar siempre es posible y corta hacia adelante** (API-CMP-03, sin el A3): lo de un área con un profesional, o los
 *   hábitos con uno, en una versión nueva que no lo nombra; nunca se borra nada;
 * - **lo ajeno o lo inexistente** responde lo mismo: el 404 de siempre para un componente o un profesional que no es suyo, y
 *   el mismo 422 para una cosa que no se puede dar, exista o no.
 *
 * Los cerrojos, en el orden único (prisma/concurrencia.ts): la identidad (si se da el A3), los componentes que se tocan (en
 * orden de id), el acto A3 y, al final, los de las autorizaciones, en el orden del cierre de cuenta: hábitos, lo de otras
 * áreas, la historia anterior.
 */
@Injectable()
export class CompartirService {
  constructor(
    private readonly ejecutor: EjecutorDeCompartir,
    private readonly auditoria: AuditoriaService,
    @Inject(ENTORNO) private readonly entorno: Entorno,
  ) {}

  // ─── API-CMP-01 · lo que puedo compartir y lo que ya comparto ────────────────────────────────
  /** Sin el A3: la persona tiene que poder ver lo que comparte para poder retirarlo (como API-HIA-01). */
  propuesta(actor: ActorAutenticado, relationshipId: string | readonly string[] | null, ctx: ContextoDeSolicitud): Promise<LoQueSePuedeCompartirResponse> {
    const primero = typeof relationshipId === 'string' ? relationshipId : (relationshipId?.[0] ?? null);
    const recurso = primero ? { tipo: 'AlcanceDeVinculo', id: primero } : null;
    return this.ejecutor.leer({
      operacion: 'API-CMP-01',
      casoDeUso: DE_LA_PERSONA,
      actor,
      ctx,
      recursoIntentado: recurso,
      lectura: async (tx) => {
        const personaId = actor.identidadId;
        const alAceptar = await this.componentesDeLaPantalla(tx, personaId, relationshipId, 'API-CMP-01', ctx);
        const leido = await leerLoQueSeComparte(tx, personaId, this.fotosEnLaLectura(ctx), this.evidenciaEnLaLectura(ctx));
        const items = loQueSePuedeCompartir(leido.estado, alAceptar);
        const componentes = Array.isArray(alAceptar) ? { relationshipId: null, relationshipIds: [...alAceptar] } : { relationshipId: alAceptar as string | null };
        return { data: { ...componentes, version: versionDeLoQueSeComparte(leido.estado), items: itemsApi(items, leido), texts: textosApi(items, leido.textosDeB2, leido.textoDeEvidencia) } };
      },
    });
  }

  // ─── API-CMP-02 · un toque escribe todo lo elegido ───────────────────────────────────────────
  compartir(actor: ActorAutenticado, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-CMP-02',
      casoDeUso: DE_LA_PERSONA,
      actor,
      ctx,
      recursoIntentado: null,
      clave,
      esquema: CompartirLoElegidoRequestSchema,
      cuerpo,
      huellaExtra: {},
      efecto: async (tx, pedido, procedencia) => {
        const personaId = actor.identidadId;
        // El componente de la pantalla (o, DL-243, los componentes) tiene que ser suyo: ajeno o inexistente, el mismo 404.
        const alAceptar = await this.componentesDeLaPantalla(tx, personaId, pedido.relationshipIds ?? pedido.relationshipId ?? null, 'API-CMP-02', ctx);
        const claves = pedido.choices.map((k) => leerClave(k));
        const tipos = new Set(claves.map((k) => k?.tipo));

        // 1) Los cerrojos, en el orden único, antes de leer: así lo que se compara es lo que se escribe.
        const daElA3 = tipos.has('HEALTH_DATA');
        if (daElA3) await tx.$queryRaw`SELECT 1 FROM "identidad" WHERE "id" = ${personaId}::uuid FOR NO KEY UPDATE`;
        // DL-239: las fotos de tus comidas toman su componente como API-EVI-02 (exclusivo), con su B2.
        const exclusivos = new Set(claves.flatMap((k) => (k?.tipo === 'AREA_CONSENT' || k?.tipo === 'VISUAL_EVIDENCE' ? [k.componenteId] : [])));
        const compartidos = new Set(claves.flatMap((k) => (k?.tipo === 'PREVIOUS_HISTORY' ? [k.componenteId] : [])));
        for (const id of [...new Set([...exclusivos, ...compartidos])].sort()) {
          // Uno ajeno no se toma: después no está entre lo que se ofrece (422, lo mismo que uno que no existe).
          if (exclusivos.has(id)) await tx.$queryRaw`SELECT av."id" FROM "alcance_de_vinculo" av JOIN "vinculo" v ON v."id" = av."vinculo_id" WHERE av."id" = ${id}::uuid AND v."asesorado_id" = ${personaId}::uuid FOR NO KEY UPDATE OF av`;
          else await tx.$queryRaw`SELECT av."id" FROM "alcance_de_vinculo" av JOIN "vinculo" v ON v."id" = av."vinculo_id" WHERE av."id" = ${id}::uuid AND v."asesorado_id" = ${personaId}::uuid FOR SHARE OF av`;
        }
        // El A3, con el acto tomado (DL-115), si se da algo que lo pide y no se lo da en este mismo toque.
        if (!daElA3 && [...tipos].some((t) => t !== undefined && PIDEN_EL_A3.has(t))) await tieneA3Vigente(tx, personaId, { bloquear: true });
        if (tipos.has('HABITS')) {
          await tomarLaAutorizacionDeHabitos(tx, personaId, 'escribir');
          await tomarLosPedidosDeHabitos(tx, personaId);
        }
        if (tipos.has('SUMMARY')) {
          await tomarLaAutorizacionDeResumenes(tx, personaId, 'escribir');
          await tomarLosPedidosDePlan(tx, personaId);
        }
        if (tipos.has('PREVIOUS_HISTORY')) await tomarLaHistoriaAnterior(tx, personaId, 'escribir');
        // DL-235: el de las fotos de chequeo, al final: una lectura del profesional en curso termina antes.
        if (tipos.has('CHECK_IN_PHOTOS')) await tomarLasFotos(tx, personaId, 'escribir');

        // 2) Lo de ahora, con los cerrojos tomados: tiene que ser lo que se vio.
        const leido = await leerLoQueSeComparte(tx, personaId, this.fotosEnLaLectura(ctx), this.evidenciaEnLaLectura(ctx));
        if (versionDeLoQueSeComparte(leido.estado) !== pedido.expectedVersion) throw errores.conflictoDeVersion();
        const items = loQueSePuedeCompartir(leido.estado, alAceptar);
        const revision = revisarLaEleccion(items, pedido.choices, pedido.acceptedTextIds);
        if (!revision.ok) {
          if (revision.motivo === 'NO_DISPONIBLE') throw noDisponible(revision.issues);
          if (revision.motivo === 'SIN_EL_A3') throw errores.accionNoPermitida();
          if (revision.motivo === 'SIN_EL_B2') throw errores.vinculoNoListoParaConsentir();
          if (revision.motivo === 'TEXTO_VIEJO') throw errores.versionDeConsentimientoVieja();
          throw sinElTexto(revision.issues);
        }
        const elegidos = revision.elegidos;
        const momento = await momentoDeLaBase(tx);
        const auditar = (recursoTipo: string, recursoId: string) =>
          this.auditoria.registrar(
            { operacion: 'API-CMP-02', resultado: 'EXITO', actorId: personaId, sujetoId: personaId, recursoTipo, recursoId, superficie: ctx.superficie, requestId: ctx.requestId, momentoDeOcurrencia: ctx.momentoDeRecepcion },
            tx,
          );

        // 3) Cada acto, en el orden de los cerrojos: el A3, el B2 de cada área, los hábitos, lo de otras áreas y la historia.
        for (const i of elegidos) {
          if (i.tipo !== 'HEALTH_DATA') continue;
          await sinDuplicar(otorgarA3EnTransaccion(tx, { actorId: personaId, consentVersionId: i.textoId, ctx, procedencia, auditar: (id) => auditar('ActoRegistrable', id) }), () => errores.conflictoConcurrente());
        }
        for (const i of elegidos) {
          if (i.tipo !== 'AREA_CONSENT') continue;
          await otorgarB2EnTransaccion(tx, { actorId: personaId, vinculoId: i.componenteId, consentVersionId: i.textoId, ctx, procedencia, auditar: (id) => auditar('Consentimiento', id) });
        }
        // DL-239: las fotos de tus comidas, después de su B2 (que puede haberse dado recién, en este mismo toque).
        for (const i of elegidos) {
          if (i.tipo !== 'VISUAL_EVIDENCE') continue;
          const id = await this.darLaEvidenciaVisual(tx, { personaId, componenteId: i.componenteId, textoId: i.textoId, procedencia, ctx });
          await auditar('ActoRegistrable', id);
        }
        await this.darLosHabitos(tx, { personaId, elegidos, procedencia, momento, auditar });
        await this.darLoDeOtrasAreas(tx, { personaId, elegidos, procedencia, momento, auditar });
        for (const i of elegidos) {
          if (i.tipo !== 'PREVIOUS_HISTORY') continue;
          const ultima = ultimaVersion(await versionesDelComponente(tx, i.componenteId));
          if (ultima?.estado === 'VIGENTE') continue;
          const fila = await agregarVersionDeLaHistoria(tx, { componente: { id: i.componenteId, profesionalId: i.profesionalId, alcance: i.area }, personaId, anterior: ultima, estado: 'VIGENTE', procedencia, momento });
          await auditar('AutorizacionDeHistoriaAnterior', fila.id);
        }
        // DL-235: el permiso propio de las fotos de chequeo, una versión ACTIVA por profesional elegido, con su texto.
        const fotos = elegidos.filter((i) => i.tipo === 'CHECK_IN_PHOTOS');
        if (fotos.length > 0) {
          const permisos = await permisosDeLaPersona(tx, personaId);
          const texto = VERSION_VIGENTE.FOTOS_DE_CHEQUEO_COMPARTIDAS;
          for (const i of fotos) {
            const anterior = permisos.get(i.profesionalId)?.fila ?? null;
            const fila = await agregarVersionDelPermiso(tx, { personaId, profesionalId: i.profesionalId, anterior, estado: 'ACTIVA', texto: { id: texto.id, hash: texto.hash }, procedencia, momento });
            await auditar(RECURSO_DEL_PERMISO, fila.id);
          }
        }
        return {
          estadoHttp: 200,
          cuerpo: { data: { recordedAt: momento.toISOString(), given: elegidos.map((i) => ({ key: i.clave, kind: i.tipo })) } },
          sujetoId: personaId,
          recurso: { tipo: RECURSO, id: personaId },
        };
      },
    });
  }

  /**
   * Los hábitos elegidos: los que hoy los reciben siguen y se suman los elegidos (CMP-D7). Lo no elegido queda como estaba:
   * el toque no sabe qué vio la persona (un interruptor de «Quién ve qué» da una sola cosa), así que no dice «no» por ella.
   */
  private async darLosHabitos(tx: Tx, p: { personaId: string; elegidos: readonly LoQueSeComparte[]; procedencia: Procedencia; momento: Date; auditar: (tipo: string, id: string) => Promise<void> }): Promise<void> {
    const elegidos = p.elegidos.flatMap((i) => (i.tipo === 'HABITS' ? [i.profesionalId] : []));
    if (elegidos.length === 0) return;
    const [vigente, profesionales] = await Promise.all([autorizacionDeHabitosVigente(tx, p.personaId), profesionalesDeLaPersona(tx, p.personaId)]);
    const renglones = habitosAlCompartir({ profesionales, anteriores: vigente?.fila.estado === 'ACTIVA' ? vigente.renglones : null, elegidos, declinados: [], ahora: p.momento.toISOString() });
    const texto = VERSION_VIGENTE.HABITOS_COMPARTIDOS;
    const fila = await agregarVersionDeAutorizacion(tx, { personaId: p.personaId, anterior: vigente?.fila ?? null, estado: 'ACTIVA', texto: { id: texto.id, hash: texto.hash }, renglones, procedencia: p.procedencia, momento: p.momento });
    // Quien había pedido verlos y ahora los recibe: su pedido queda aceptado (D-25), como en API-HBT-03.
    await aceptarLosPedidosDeQuienesLosReciben(tx, { personaId: p.personaId, renglones, procedencia: p.procedencia, momento: p.momento });
    await p.auditar('AutorizacionDeHabitos', fila.id);
  }

  /** Lo de otras áreas elegido: solo esos pares, sin extender en silencio lo que ya estaba (CMP-D7). */
  private async darLoDeOtrasAreas(tx: Tx, p: { personaId: string; elegidos: readonly LoQueSeComparte[]; procedencia: Procedencia; momento: Date; auditar: (tipo: string, id: string) => Promise<void> }): Promise<void> {
    const pares = p.elegidos.flatMap((i) => (i.tipo === 'SUMMARY' ? [{ profesionalId: i.profesionalId, area: i.area, nivel: i.nivel }] : []));
    if (pares.length === 0) return;
    const [vigente, { componentes }] = await Promise.all([autorizacionDeResumenesVigente(tx, p.personaId), componentesParaResumenes(tx, p.personaId)]);
    const activa = vigente !== null && vigente.fila.estado === 'ACTIVA' ? vigente : null;
    const anteriores = activa ? renglonesVigentes(activa.renglones, componentes) : [];
    const renglones = renglonesAlCompartir({ componentes, anteriores, elegidos: pares, ahora: p.momento.toISOString() });
    const textos = textosDeLaVersion(activa ? activa.aceptados : null, textosDeLosResumenesElegidos(pares, TEXTOS_PARA_COMPARTIR));
    const fila = await agregarVersionDeAutorizacionDeResumenes(tx, { personaId: p.personaId, anterior: vigente?.fila ?? null, estado: 'ACTIVA', textos, renglones, procedencia: p.procedencia, momento: p.momento });
    // Compartir el plan de un área con quien lo había pedido acepta su pedido (TB-56), como en API-RES-02.
    await aceptarLosPedidosDeQuienesVenElPlan(tx, { personaId: p.personaId, renglones, procedencia: p.procedencia, momento: p.momento });
    await p.auditar('AutorizacionDeResumenes', fila.id);
  }

  // ─── API-CMP-03 · dejar de compartir una cosa ────────────────────────────────────────────────
  /** Sin el A3 y sin la versión de lo que se vio: retirar siempre se puede (RNF-PRI-002). Dos veces, lo mismo. */
  retirar(actor: ActorAutenticado, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-CMP-03',
      casoDeUso: DE_LA_PERSONA,
      actor,
      ctx,
      recursoIntentado: null,
      clave,
      esquema: DejarDeCompartirUnaCosaRequestSchema,
      cuerpo,
      huellaExtra: {},
      efecto: async (tx, pedido, procedencia) => {
        const personaId = actor.identidadId;
        const k = leerClave(pedido.key);
        if (k === null || !SE_RETIRAN_CON_CMP.has(k.tipo)) throw errores.solicitudInvalida([{ code: 'INVALID_VALUE', path: 'key' }]);
        // DL-239: las fotos de tus comidas, por componente: uno ajeno o inexistente, el mismo 404.
        if (k.tipo === 'VISUAL_EVIDENCE') {
          const recursoDelComponente = { tipo: 'AlcanceDeVinculo', id: k.componenteId };
          if (!(await esDeLaPersona(tx, personaId, k.componenteId))) throw this.ejecutor.noRevelable({ operacion: 'API-CMP-03', actorId: personaId, recurso: recursoDelComponente }, ctx);
          const retirada = await revocarEvidenciaVisual(tx, { asesoradoId: personaId, alcanceDeVinculoId: k.componenteId, procedencia, fundamento: 'DL-239: retirada desde «Quién ve qué» (API-CMP-03)' });
          return {
            estadoHttp: 200,
            cuerpo: { data: { key: pedido.key, withdrawn: retirada !== null, withdrawnAt: retirada?.momento.toISOString() ?? null } },
            sujetoId: personaId,
            recurso: retirada ? { tipo: 'ActoRegistrable', id: retirada.id } : { tipo: RECURSO, id: personaId },
          };
        }
        if (k.tipo !== 'SUMMARY' && k.tipo !== 'HABITS' && k.tipo !== 'CHECK_IN_PHOTOS') throw errores.solicitudInvalida([{ code: 'INVALID_VALUE', path: 'key' }]);
        // Un profesional que nunca la acompañó (ajeno o inexistente): el mismo 404.
        const recurso = { tipo: 'Identidad', id: k.profesionalId };
        const conVinculo = await tx.vinculo.findFirst({ where: { profesionalId: k.profesionalId, asesoradoId: personaId }, select: { id: true } });
        if (!conVinculo) throw this.ejecutor.noRevelable({ operacion: 'API-CMP-03', actorId: personaId, recurso }, ctx);
        const retirado =
          k.tipo === 'SUMMARY'
            ? await this.retirarLoDeUnArea(tx, personaId, k.profesionalId, k.area, procedencia)
            : k.tipo === 'HABITS'
              ? await this.retirarLosHabitos(tx, personaId, k.profesionalId, procedencia)
              : await this.retirarLasFotos(tx, personaId, k.profesionalId, procedencia);
        return {
          estadoHttp: 200,
          cuerpo: { data: { key: pedido.key, withdrawn: retirado !== null, withdrawnAt: retirado?.momento.toISOString() ?? null } },
          sujetoId: personaId,
          recurso: retirado ? { tipo: retirado.tipo, id: retirado.id } : { tipo: RECURSO, id: personaId },
        };
      },
    });
  }

  /** Lo de un área con un profesional: una versión nueva sin ese par; si no queda nada, retirada. `null` si no se compartía. */
  private async retirarLoDeUnArea(tx: Tx, personaId: string, profesionalId: string, area: Alcance, procedencia: Procedencia): Promise<{ tipo: string; id: string; momento: Date } | null> {
    await tomarLaAutorizacionDeResumenes(tx, personaId, 'escribir');
    const [vigente, { componentes }] = await Promise.all([autorizacionDeResumenesVigente(tx, personaId), componentesParaResumenes(tx, personaId)]);
    if (!vigente || vigente.fila.estado !== 'ACTIVA' || !vigente.aceptados) return null;
    const antes = renglonesVigentes(vigente.renglones, componentes);
    if (!antes.some((r) => r.profesionalId === profesionalId && r.area === area)) return null;
    // La hora de la base con el cerrojo tomado: una lectura que estaba en curso terminó antes.
    const momento = await momentoDeLaBase(tx);
    const quedan = renglonesSinElPar(antes, componentes, profesionalId, area);
    const fila =
      quedan.length === 0
        ? await agregarVersionDeAutorizacionDeResumenes(tx, { personaId, anterior: vigente.fila, estado: 'RETIRADA', textos: null, renglones: [], procedencia, momento })
        : await agregarVersionDeAutorizacionDeResumenes(tx, { personaId, anterior: vigente.fila, estado: 'ACTIVA', textos: vigente.aceptados, renglones: quedan, procedencia, momento });
    return { tipo: 'AutorizacionDeResumenes', id: fila.id, momento };
  }

  /** Los hábitos con un profesional: los demás siguen; si no queda nadie, retirada. `null` si no los recibía. */
  private async retirarLosHabitos(tx: Tx, personaId: string, profesionalId: string, procedencia: Procedencia): Promise<{ tipo: string; id: string; momento: Date } | null> {
    await tomarLaAutorizacionDeHabitos(tx, personaId, 'escribir');
    const [vigente, profesionales] = await Promise.all([autorizacionDeHabitosVigente(tx, personaId), profesionalesDeLaPersona(tx, personaId)]);
    if (!vigente || vigente.fila.estado !== 'ACTIVA' || !vigente.renglones) return null;
    const vivos = new Set(profesionales.flatMap((p) => p.componentes.map((c) => c.alcanceDeVinculoId)));
    if (!vigente.renglones.some((r) => r.profesionalId === profesionalId && r.incluido && vivos.has(r.alcanceDeVinculoId))) return null;
    const momento = await momentoDeLaBase(tx);
    const renglones = habitosSinElProfesional({ profesionales, anteriores: vigente.renglones, profesionalId, ahora: momento.toISOString() });
    const texto = vigente.fila.versionDeTextoId && vigente.fila.hashDelTexto ? { id: vigente.fila.versionDeTextoId, hash: vigente.fila.hashDelTexto } : null;
    const fila =
      renglones === null || texto === null
        ? await agregarVersionDeAutorizacion(tx, { personaId, anterior: vigente.fila, estado: 'RETIRADA', texto: null, renglones: [], procedencia, momento })
        : await agregarVersionDeAutorizacion(tx, { personaId, anterior: vigente.fila, estado: 'ACTIVA', texto, renglones, procedencia, momento });
    return { tipo: 'AutorizacionDeHabitos', id: fila.id, momento };
  }

  /**
   * DL-235 · las fotos de chequeo con un profesional: una versión RETIRADA de su permiso, con el cerrojo de las fotos. Desde
   * que confirma, ese profesional no ve ninguna (API-FCH-05 y 06 responden el 404) y las rutas que ya tenía vencen a los
   * 15 minutos como máximo. Retirar siempre se puede, con la función prendida o no. `null` si no se las compartía.
   */
  private async retirarLasFotos(tx: Tx, personaId: string, profesionalId: string, procedencia: Procedencia): Promise<{ tipo: string; id: string; momento: Date } | null> {
    await tomarLasFotos(tx, personaId, 'escribir');
    const momento = await momentoDeLaBase(tx);
    const fila = await retirarElPermiso(tx, { personaId, profesionalId, procedencia, momento });
    return fila ? { tipo: RECURSO_DEL_PERMISO, id: fila.id, momento } : null;
  }

  /**
   * DL-239 · las fotos de tus comidas (la evidencia visual), como las registra API-EVI-02: con el componente tomado, el
   * vínculo aceptado y su B2 vigente, y la versión aplicable del texto, que tiene que ser la que se mostró. Si ya hay un
   * acto vigente, no se ofrecía (422 antes de llegar acá).
   */
  private async darLaEvidenciaVisual(tx: Tx, p: { personaId: string; componenteId: string; textoId: string; procedencia: Procedencia; ctx: ContextoDeSolicitud }): Promise<string> {
    const [alcance, b2, version] = await Promise.all([
      tx.alcanceDeVinculo.findUnique({ where: { id: p.componenteId }, select: { estado: true, finalidad: true } }),
      tx.consentimiento.findFirst({ where: { alcanceDeVinculoId: p.componenteId, situacion: 'VIGENTE' }, select: { id: true } }),
      versionDeEvidenciaVisual(tx),
    ]);
    if (!alcance || alcance.estado !== 'ACEPTADO' || !b2) throw errores.vinculoNoListoParaConsentir();
    if (!version) throw errores.interno();
    if (version.id !== p.textoId) throw errores.versionDeConsentimientoVieja();
    const acto = await registrarEvidenciaVisual(tx, { asesoradoId: p.personaId, alcanceDeVinculoId: p.componenteId, finalidad: alcance.finalidad, version, procedencia: p.procedencia, ctx: p.ctx });
    return acto.id;
  }

  /** DL-239 · las fotos de tus comidas se listan a un cliente que las sabe mostrar en esta pantalla. */
  private evidenciaEnLaLectura(ctx: ContextoDeSolicitud): boolean {
    return ctx.capacidades.has(CAPACIDAD_EVIDENCIA_AL_COMPARTIR);
  }

  /**
   * El componente de la pantalla al aceptar, o (DL-243) los componentes de un grupo de invitaciones, en minúsculas. Cada
   * uno tiene que ser de la persona (ajeno o inexistente: el mismo 404) y, si son varios, del mismo profesional (si no,
   * 400 INVALID_REQUEST: la pantalla de un grupo es de un profesional).
   */
  private async componentesDeLaPantalla(
    tx: Tx,
    personaId: string,
    pedidos: string | readonly string[] | null,
    operacion: 'API-CMP-01' | 'API-CMP-02',
    ctx: ContextoDeSolicitud,
  ): Promise<string | readonly string[] | null> {
    if (pedidos === null) return null;
    const ids = (typeof pedidos === 'string' ? [pedidos] : pedidos).map((id) => id.toLowerCase());
    for (const id of ids) {
      if (!(esUuid(id) && (await esDeLaPersona(tx, personaId, id)))) throw this.ejecutor.noRevelable({ operacion, actorId: personaId, recurso: { tipo: 'AlcanceDeVinculo', id } }, ctx);
    }
    if (typeof pedidos === 'string') return ids[0]!;
    const vinculos = await tx.alcanceDeVinculo.findMany({ where: { id: { in: ids } }, select: { vinculoId: true } });
    if (new Set(vinculos.map((v) => v.vinculoId)).size > 1) throw errores.solicitudInvalida([{ code: 'RELATIONSHIPS_OF_DIFFERENT_PROFESSIONALS', path: 'relationshipIds' }]);
    return ids;
  }

  /** DL-235 · las fotos de chequeo se ofrecen con la función prendida y a un cliente que las sabe mostrar. */
  private fotosEnLaLectura(ctx: ContextoDeSolicitud): FotosEnLaLectura {
    const f = fotosDeChequeoDe(this.entorno);
    return { ofrecidas: f.activas && ctx.capacidades.has(CAPACIDAD_FOTOS_DE_CHEQUEO), profesionales: f.profesionales };
  }
}

/** Si el componente de vínculo es de la persona (cualquiera sea su estado). */
async function esDeLaPersona(tx: Tx, personaId: string, componenteId: string): Promise<boolean> {
  const fila = await tx.alcanceDeVinculo.findFirst({ where: { id: componenteId, vinculo: { asesoradoId: personaId } }, select: { id: true } });
  return fila !== null;
}
