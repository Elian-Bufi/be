import { Inject, Injectable } from '@nestjs/common';
import {
  CuerpoVacioSchema,
  FINALIDAD_DE_ALCANCE,
  IntencionDeSubidaRequestSchema,
  LIMITES_DE_FOTOS_DE_CHEQUEO,
  LIMITES_DE_MEDIO,
  pareceUnPdf,
  TipoDeImagenSchema,
  VarianteDeMedioSchema,
  type AccesoAMedioResponse,
  type Alcance,
  type IntencionDeCertificadoResponse,
  type TipoDeCertificado,
  type FinalidadDeMedio as FinalidadApi,
  type IntencionDeSubidaResponse,
  type Medio,
  type RutasDeLaImagen,
  type VarianteDeMedio,
} from '@be/domain';
import type { FinalidadDeMedio, Medio as FilaDeMedio, Prisma, VarianteDeMedio as VarianteEnLaBase } from '@prisma/client';
import type { IncomingMessage } from 'node:http';
import { DenegacionDelPdp, PdpService } from '../autorizacion/pdp.service';
import { fotosDeChequeoDe, type Entorno } from '../config/entorno';
import { ENTORNO } from '../config/tokens';
import { exigirA3Vigente, tieneA3Vigente } from '../consentimiento/a3-del-titular';
import { RECURSO_DE_LA_FOTO, suprimirMediosSueltos, suprimirTodasLasFotos, type QuienSuprime } from '../fotos-de-chequeo/persistencia';
import { alcanceDeNutricion, alcancesDeLosPlanesVigentes, tieneEvidenciaVisualVigente, versionDeEvidenciaVisual } from '../consentimiento/evidencia-visual-del-alcance';
import { esProfesionalDeEntrenamiento } from '../entrenamiento/profesional-de-entrenamiento';
import type { ContextoDeSolicitud } from '../http/contexto';
import { ErrorDeApi, errores } from '../http/errores';
import { sinParametrosDeQuery } from '../http/validacion';
import { planesQueNombranLaFotoDelRecetario } from '../nutricion/piezas-del-recetario';
import { esProfesionalDeNutricion } from '../nutricion/profesional-de-nutricion';
import { AuditoriaService } from '../plataforma/auditoria.service';
import { esUuid } from '../plataforma/ejecutor';
import type { ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { conReintento, momentoDeLaBase } from '../prisma/concurrencia';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorAutenticado } from '../sesion/sesion.guard';
import { ALMACEN_DE_MEDIOS, type AlmacenDeMedios } from './almacen-de-medios';
import { leerCuerpoCrudo } from './cuerpo-crudo';
import { bloquearCertificados, cuentaCerrada, subidaDeUnaCuentaCerrada } from './cerrojos-de-la-cuenta';
import { EjecutorDeMedios } from './ejecutor';
import { bloquearFotoDePerfil, fotosVisiblesPara, suprimirFotoDePerfil } from './fotos-de-perfil';
import { miniaturaDesdeLoGuardado, procesarImagen, sha256, tipoAdmitido, variantesDesdeLoGuardado, type ImagenGuardable } from './procesamiento-de-imagen';
import { RutasFirmadas } from './rutas-firmadas';

/** Lo que genera una lectura perezosa: la grande (solo de la imagen de una receta) y la miniatura. */
type VariantesGeneradas = { readonly grande: ImagenGuardable<'image/webp'> | null; readonly miniatura: ImagenGuardable<'image/webp'> };

/** DL-191: la variante del contrato y la de la base. */
const VARIANTE_EN_LA_BASE: Readonly<Record<VarianteDeMedio, VarianteEnLaBase>> = { thumbnail: 'MINIATURA', large: 'GRANDE' };

/** DL-191 · cuántas generaciones perezosas de variantes corren a la vez en el proceso. */
const GENERACIONES_A_LA_VEZ = 2;

/** Un límite de tareas a la vez: las que pasan esperan en orden. */
export class Turnos {
  private libres: number;
  private readonly cola: (() => void)[] = [];
  constructor(cuantas: number) {
    this.libres = cuantas;
  }
  async con<T>(tarea: () => Promise<T>): Promise<T> {
    if (this.libres > 0) this.libres--;
    else await new Promise<void>((seguir) => this.cola.push(seguir));
    try {
      return await tarea();
    } finally {
      const siguiente = this.cola.shift();
      if (siguiente) siguiente();
      else this.libres++;
    }
  }
}
const turnosDeGeneracion = new Turnos(GENERACIONES_A_LA_VEZ);

/** Lo que sirve API-MED-04: los bytes, su tipo y, si se pueden guardar en el navegador, hasta cuándo. */
export interface ContenidoDeMedio {
  readonly bytes: Buffer;
  /** DL-218: el PDF de un certificado se sirve tal cual. */
  readonly tipo: 'image/jpeg' | 'image/webp' | 'application/pdf';
  readonly guardableHasta: Date | null;
}

/** DL-218 · el tipo que se guarda tal cual: el PDF de un certificado. */
const PDF = 'application/pdf';
/** DL-218: cuánto se guarda un certificado subido que ningún pedido cita (las pruebas lo acortan para no esperar un día). */
export const PLAZO_DEL_CERTIFICADO_SIN_PEDIDO = { ms: 24 * 60 * 60 * 1000 };
/** DL-218 · el `Content-Type` de una subida, sin parámetros y en minúsculas. */
const tipoDeLaSubida = (contentType: string | undefined): string => (contentType ?? '').split(';')[0]!.trim().toLowerCase();

/**
 * DL-191 (REC-05, REC-D10) · si el medio es la imagen de una receta del Recetario de BE (vigente o de antes): lo lee
 * cualquier profesional de Nutrición y su ruta se puede guardar en el navegador. La foto de una comida nunca entra acá:
 * la base solo deja asociar medios RECETA_REFERENCIA a una receta.
 */
export async function esImagenDelRecetario(tx: Tx, medioId: string): Promise<boolean> {
  const [fila] = await tx.$queryRaw<{ existe: boolean }[]>`
    SELECT EXISTS (
      SELECT 1 FROM "asociacion_de_imagen_de_receta" a JOIN "receta_del_recetario" rr ON rr."receta_id" = a."receta_id"
       WHERE a."medio_id" = ${medioId}::uuid) AS "existe"`;
  return fila?.existe === true;
}

type Tx = Prisma.TransactionClient;
/** El medio con la ingesta a la que está unido, si es la foto de una comida: lo que lee el acceso (API-MED-03). */
type MedioConIngesta = FilaDeMedio & { evidenciaVisual: { ingesta: { asesoradoId: string; versionDePlan: { plan: { profesionalId: string } } } } | null };

export const FINALIDAD_HACIA_API = {
  RECETA_REFERENCIA: 'RECIPE_REFERENCE',
  EVIDENCIA_DE_INGESTA: 'MEAL_EVIDENCE',
  // DL-123 (WP-ENTRENAMIENTO-SERIES): la imagen de un ejercicio propio de un profesional de Entrenamiento.
  REFERENCIA_DE_EJERCICIO: 'EXERCISE_REFERENCE',
  // DL-218: el certificado de un pedido para ser profesional. Su intención es API-SPR-06, no API-MED-01.
  CERTIFICADO_PROFESIONAL: 'PROFESSIONAL_CERTIFICATE',
  // DL-219: la foto de perfil de una cuenta, una por identidad.
  FOTO_DE_PERFIL: 'PROFILE_PHOTO',
  // DL-235 (ratificada por Dirección el 2026-12-10): una foto de chequeo de la persona.
  FOTO_DE_CHEQUEO: 'CHECK_IN_PHOTO',
} as const satisfies Readonly<Record<FinalidadDeMedio, FinalidadApi>>;
const FINALIDAD_DESDE_API = Object.fromEntries(Object.entries(FINALIDAD_HACIA_API).map(([b, a]) => [a, b])) as Readonly<Record<FinalidadApi, FinalidadDeMedio>>;
export const PROCEDENCIA_HACIA_API = { GENERADA_POR_IA: 'AI_GENERATED', APORTADA_POR_LA_PERSONA: 'PERSON_PROVIDED' } as const;
const ESTADO_HACIA_API = { PENDIENTE: 'PENDING', DISPONIBLE: 'AVAILABLE', SUPRIMIDO: 'DELETED' } as const;

/**
 * El Alcance de cada finalidad, para auditar una denegación con su metadata real: la imagen de un ejercicio es de
 * Entrenamiento; las otras dos, de Nutrición (el Alcance fijo del ejecutor de medios). Cada regla de acceso decide con el
 * PDP en el suyo.
 */
const ALCANCE_DE_FINALIDAD: Readonly<Record<FinalidadDeMedio, Alcance | null>> = {
  RECETA_REFERENCIA: 'NUTRICION',
  EVIDENCIA_DE_INGESTA: 'NUTRICION',
  REFERENCIA_DE_EJERCICIO: 'ENTRENAMIENTO',
  // DL-218: el certificado de un pedido no es de ningún área.
  CERTIFICADO_PROFESIONAL: null,
  // DL-219: la foto de perfil tampoco es de ningún área (revisión de código de #363). La decisión denegada lleva siempre un
  // Alcance (la columna no admite NULL): sin el suyo, el ejecutor de medios pone su Alcance fijo, como con el certificado.
  FOTO_DE_PERFIL: null,
  // DL-235: la foto del cuerpo es de Antropometría, para la metadata de una denegación (quién la ve lo decide su permiso).
  FOTO_DE_CHEQUEO: 'ANTROPOMETRIA',
};

/** Cómo se audita un acceso: la foto de una comida es evidencia visual (08:395); la imagen de una receta, un medio. */
const RECURSO_DE_FOTO = 'EVIDENCIA_VISUAL';
const RECURSO_DE_MEDIO = 'Medio';
/** DL-218: el certificado de un pedido para ser profesional se audita como tal. */
export const RECURSO_DE_CERTIFICADO = 'CertificadoProfesional';

/** Cómo se audita un medio según su finalidad: la evidencia visual, el certificado, la foto de chequeo o un medio. */
function recursoDeAuditoria(finalidad: FinalidadDeMedio): string {
  if (finalidad === 'EVIDENCIA_DE_INGESTA') return RECURSO_DE_FOTO;
  if (finalidad === 'CERTIFICADO_PROFESIONAL') return RECURSO_DE_CERTIFICADO;
  if (finalidad === 'FOTO_DE_CHEQUEO') return RECURSO_DE_LA_FOTO;
  return RECURSO_DE_MEDIO;
}

/** Las finalidades que son un dato de su dueño: su auditoría lleva al dueño como sujeto. */
const ES_DATO_DEL_DUENO: ReadonlySet<FinalidadDeMedio> = new Set(['EVIDENCIA_DE_INGESTA', 'CERTIFICADO_PROFESIONAL', 'FOTO_DE_CHEQUEO']);

/** El medio en la forma del contrato. Lo guardado solo se informa mientras está disponible. */
export function medioApi(m: FilaDeMedio): Medio {
  const disponible = m.estado === 'DISPONIBLE';
  // DL-218: el PDF de un certificado se guarda tal cual y no tiene medidas.
  const pdf = m.tipoProcesado === PDF;
  return {
    mediaId: m.id,
    purpose: FINALIDAD_HACIA_API[m.finalidad],
    status: ESTADO_HACIA_API[m.estado],
    // Todo lo subido desde el 2026-12-02 (y la imagen de una receta desde DL-191) está en WebP; un medio de antes que no
    // pasó a WebP con el comando `a-webp` (o que volvió a su original con `a-webp-deshacer`), en JPEG.
    contentType: disponible ? (pdf ? PDF : m.tipoProcesado === 'image/webp' ? 'image/webp' : 'image/jpeg') : null,
    byteSize: disponible ? m.bytesProcesados : null,
    width: disponible && !pdf ? m.anchoProcesado : null,
    height: disponible && !pdf ? m.altoProcesado : null,
    provenance: PROCEDENCIA_HACIA_API[m.procedenciaDeImagen],
    authorship: m.autoria,
    createdAt: m.momentoDeRegistro.toISOString(),
  };
}

/**
 * API-MED-01 declara 422 para un tipo o un tamaño no admitidos (los del 09v8 API-PRO-04). El esquema estricto los
 * rechazaría como 400: se reconocen antes, por los dos campos, y lo demás sigue al esquema.
 */
/**
 * DL-191 · el único parámetro de API-MED-03: `variant`, `thumbnail` o `large`. Otro parámetro, o otro valor, es 400 como
 * cualquier parámetro desconocido (09 §3.1).
 */
function leerVariante(query: Record<string, unknown>): VarianteDeMedio | null {
  const { variant, ...resto } = query ?? {};
  sinParametrosDeQuery(resto);
  if (variant === undefined) return null;
  const v = VarianteDeMedioSchema.safeParse(variant);
  if (!v.success) throw errores.solicitudInvalida([{ code: 'INVALID_VARIANT', path: 'variant' }]);
  return v.data;
}

function rechazarTipoOTamanoNoAdmitido(cuerpo: unknown): void {
  if (!cuerpo || typeof cuerpo !== 'object') return;
  const { contentType, byteSize } = cuerpo as Record<string, unknown>;
  if (typeof contentType === 'string' && !TipoDeImagenSchema.safeParse(contentType).success) {
    throw errores.tipoDeArchivoNoAdmitido([{ code: 'FILE_TYPE_NOT_ALLOWED', path: 'contentType' }]);
  }
  if (typeof byteSize === 'number' && Number.isFinite(byteSize) && byteSize > LIMITES_DE_MEDIO.bytesMaximos) throw errores.tamanoDeArchivoNoAdmitido();
}

/**
 * DL-120 · medios privados (API-MED-01 a 05; 09v12 §24; 08 §21).
 * - **Subir** es intención (MED-01, con sesión) más bytes (MED-02, con la ruta firmada de 10 minutos). El servidor valida
 *   tipo, tamaño, medidas y decodificación, y guarda un WebP recodificado sin metadatos, con su miniatura (2026-12-02;
 *   antes, un JPEG).
 * - **Leer** es acceso (MED-03, con sesión: decide el PDP y se audita cada acceso) más bytes (MED-04, con la ruta firmada
 *   de 15 minutos, sin caché).
 * - **Quién lee qué** (§6): la imagen de una receta, su profesional y el asesorado con un plan (vigente o histórico) que
 *   ofrece esa receta; la foto de una comida, su titular y el profesional del plan de esa ingesta, con vínculo, B2 y A3
 *   vigentes; un medio sin asociar, solo quien lo subió. Lo demás es el mismo 404 que lo inexistente.
 * - **La imagen de un ejercicio** (DL-123, WP-ENTRENAMIENTO-SERIES): la sube un profesional de Entrenamiento con su
 *   autoría declarada, y la leen él y el asesorado con un plan activado suyo que incluye ese ejercicio, con el acceso de
 *   Entrenamiento vigente: el criterio con el que ese asesorado ve el catálogo del profesional. Las reglas de las otras
 *   dos finalidades no cambian.
 * - **Suprimir** (MED-05) es un derecho del titular sobre la foto de su comida (08:451): se borran los bytes y queda el
 *   registro, en el registro de supresiones.
 * - **El acto `EVIDENCIA_VISUAL`** (08 §12.4, «obligatorio para subir y ver fotos»; DL-125): con la exigencia activa
 *   (`BE_EVIDENCIA_VISUAL_EXIGIDA`), subir la foto de una comida pide el acto vigente del vínculo de Nutrición de cada plan
 *   vigente del titular, y el profesional ve una foto solo con el acto vigente de su vínculo. El titular ve las suyas
 *   siempre, con su A3. Sin la exigencia, todo queda como en DL-120: la información se muestra al subir y cada acceso se
 *   audita con ese recurso.
 * Ninguna foto se manda a una IA ni agrega cantidades (09v9 §28).
 */
@Injectable()
export class MediosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ejecutor: EjecutorDeMedios,
    private readonly pdp: PdpService,
    private readonly auditoria: AuditoriaService,
    private readonly rutas: RutasFirmadas,
    @Inject(ALMACEN_DE_MEDIOS) private readonly almacen: AlmacenDeMedios,
    @Inject(ENTORNO) private readonly entorno: Entorno,
  ) {}

  /** DL-191 · las variantes perezosas que se están generando, por medio: dos lecturas a la vez esperan la misma. */
  private readonly generando = new Map<string, Promise<VariantesGeneradas>>();

  /**
   * DL-191 (REC-D02) · genera las variantes de un medio de antes, de a {@link GENERACIONES_A_LA_VEZ} por proceso: una lista
   * con muchas fotos viejas que se abre por primera vez no decodifica todas a la vez (memoria y CPU acotadas), y la misma
   * imagen pedida dos veces se genera una sola. La imagen de una receta, las dos; las demás (2026-12-02), la miniatura.
   */
  private variantesDe(medioId: string, guardado: Buffer, deReceta: boolean): Promise<VariantesGeneradas> {
    const ya = this.generando.get(medioId);
    if (ya) return ya;
    const generar = (): Promise<VariantesGeneradas> =>
      deReceta ? variantesDesdeLoGuardado(guardado) : miniaturaDesdeLoGuardado(guardado).then((miniatura) => ({ grande: null, miniatura }));
    const pedido = turnosDeGeneracion.con(generar).finally(() => this.generando.delete(medioId));
    this.generando.set(medioId, pedido);
    return pedido;
  }

  // ─── API-MED-01 ────────────────────────────────────────────────────────────────────────────
  crearIntencion(actor: ActorAutenticado, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    rechazarTipoOTamanoNoAdmitido(cuerpo);
    const declarada = (cuerpo as { purpose?: unknown } | null)?.purpose;
    // DL-235: con la función apagada, una foto de chequeo es una finalidad que no existe: el mismo 400 que cualquier otra.
    if (declarada === 'CHECK_IN_PHOTO' && !fotosDeChequeoDe(this.entorno).activas) throw errores.solicitudInvalida([{ code: 'INVALID_VALUE', path: 'purpose' }]);
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-MED-01',
      // La receta es UC-P10, la comida UC-P12 y el ejercicio, que se prescribe en el plan, UC-P15.
      // DL-219: la foto de perfil es del perfil propio (UC-P25). DL-235: la foto de chequeo es de la persona, como su comida.
      casoDeUso: declarada === 'MEAL_EVIDENCE' || declarada === 'CHECK_IN_PHOTO' ? 'UC-P12' : declarada === 'EXERCISE_REFERENCE' ? 'UC-P15' : declarada === 'PROFILE_PHOTO' ? 'UC-P25' : 'UC-P10',
      actor,
      ctx,
      recursoIntentado: null,
      clave,
      esquema: IntencionDeSubidaRequestSchema,
      cuerpo,
      huellaExtra: {},
      efecto: async (tx, pedido, procedencia) => {
        const finalidad = FINALIDAD_DESDE_API[pedido.purpose];
        const foto = finalidad === 'EVIDENCIA_DE_INGESTA';
        if (foto) {
          // La foto de una comida es un dato de salud del titular: sin A3 vigente no se sube (08:406). Antes que cualquier
          // otra regla (09 §36).
          await exigirA3Vigente(tx, actor.identidadId, { bloquear: true });
          if (pedido.provenance !== 'PERSON_PROVIDED') {
            throw errores.validacionFallida([{ code: 'MEAL_EVIDENCE_IS_PERSON_PROVIDED', path: 'provenance' }]);
          }
          if (this.entorno.evidenciaVisualExigida) await this.exigirEvidenciaVisual(tx, actor.identidadId);
        } else if (finalidad === 'REFERENCIA_DE_EJERCICIO') {
          // DL-123: la imagen de un ejercicio propio, de un profesional de Entrenamiento verificado y habilitado (RF-037), con
          // su autoría declarada: un recurso didáctico sin autoría no se acepta (REG-06-134). La base también lo exige.
          if (!(await esProfesionalDeEntrenamiento(tx, actor.identidadId))) throw errores.accionNoPermitida();
          if (pedido.authorship === null) throw errores.validacionFallida([{ code: 'EXERCISE_REFERENCE_AUTHORSHIP_REQUIRED', path: 'authorship' }]);
        } else if (finalidad === 'FOTO_DE_PERFIL') {
          // DL-219: la foto de perfil propia, de cualquier cuenta. La aporta la persona y no lleva autoría (la base también lo
          // exige). Reemplazar la que hay pasa al subir los bytes (API-MED-02), no acá: crear la intención no es subir.
          if (pedido.provenance !== 'PERSON_PROVIDED') throw errores.validacionFallida([{ code: 'PROFILE_PHOTO_IS_PERSON_PROVIDED', path: 'provenance' }]);
          if (pedido.authorship !== null) throw errores.validacionFallida([{ code: 'PROFILE_PHOTO_WITHOUT_AUTHORSHIP', path: 'authorship' }]);
        } else if (finalidad === 'FOTO_DE_CHEQUEO') {
          // DL-235: una foto del cuerpo de la persona es un dato de salud: sin A3 vigente no se sube (08:406), antes que
          // cualquier otra regla. La aporta ella y no lleva autoría (la base también lo exige). Subirla no la comparte con
          // nadie: eso es el permiso propio de las fotos (API-CMP-02).
          await exigirA3Vigente(tx, actor.identidadId, { bloquear: true });
          if (pedido.provenance !== 'PERSON_PROVIDED') throw errores.validacionFallida([{ code: 'CHECK_IN_PHOTO_IS_PERSON_PROVIDED', path: 'provenance' }]);
          if (pedido.authorship !== null) throw errores.validacionFallida([{ code: 'CHECK_IN_PHOTO_WITHOUT_AUTHORSHIP', path: 'authorship' }]);
        } else if (!(await esProfesionalDeNutricion(tx, actor.identidadId))) {
          throw errores.accionNoPermitida();
        }
        const medio = await tx.medio.create({
          data: {
            propietarioId: actor.identidadId,
            finalidad,
            procedenciaDeImagen: pedido.provenance === 'AI_GENERATED' ? 'GENERADA_POR_IA' : 'APORTADA_POR_LA_PERSONA',
            autoria: pedido.authorship,
            tipoDeclarado: pedido.contentType,
            bytesDeclarados: pedido.byteSize,
            procedencia: procedencia as unknown as Prisma.InputJsonValue,
          },
        });
        const vence = this.rutas.vencimiento('SUBIDA');
        const data: IntencionDeSubidaResponse['data'] = {
          mediaId: medio.id,
          uploadPath: `/media/uploads/${this.rutas.firmar(medio.id, 'SUBIDA', vence)}`,
          method: 'PUT',
          contentType: pedido.contentType,
          maxBytes: LIMITES_DE_MEDIO.bytesMaximos,
          expiresAt: vence.toISOString(),
        };
        return { estadoHttp: 201, cuerpo: { data }, sujetoId: ES_DATO_DEL_DUENO.has(finalidad) ? actor.identidadId : null, recurso: { tipo: recursoDeAuditoria(finalidad), id: medio.id } };
      },
    });
  }

  /**
   * DL-125 · antes de subir la foto de una comida, el titular recibió la información destacada para el profesional que la
   * va a ver (08 §21.3): el de su plan vigente. Sin plan vigente no hay a quién informarle. Si falta el acto, el 403 dice el
   * vínculo y la versión a mostrar (API-EVI-01 y 02). El acto se toma en modo compartido: una revocación en curso espera.
   */
  private async exigirEvidenciaVisual(tx: Tx, asesoradoId: string): Promise<void> {
    const alcances = await alcancesDeLosPlanesVigentes(tx, asesoradoId);
    if (alcances.length === 0) throw errores.planDeNutricionRequerido();
    for (const alcanceId of alcances) {
      if (await tieneEvidenciaVisualVigente(tx, alcanceId, { bloquear: true })) continue;
      const version = await versionDeEvidenciaVisual(tx);
      if (!version) throw errores.interno();
      throw errores.evidenciaVisualRequerida({ relationshipId: alcanceId, consentVersionId: version.id });
    }
  }

  // ─── API-MED-02 ────────────────────────────────────────────────────────────────────────────
  /**
   * Sin sesión: la autoriza la ruta firmada. Vencida, alterada, de otro propósito o de un medio suprimido: 404. Repetir la
   * misma subida responde el mismo medio; otros bytes a un medio que ya los tiene, 409. El procesamiento (CPU) va fuera
   * de la transacción; guardar, cambiar el estado y auditar, dentro.
   */
  async subir(token: string, contentType: string | undefined, req: IncomingMessage, query: Record<string, unknown>, ctx: ContextoDeSolicitud): Promise<{ data: Medio }> {
    // El cuerpo se lee siempre, aun para rechazarlo: responder antes de terminar de recibirlo hace que Node cierre la
    // conexión, y el cliente vería un error de red en lugar del 404 o el 422 del contrato.
    const cuerpo = await leerCuerpoCrudo(req, LIMITES_DE_MEDIO.bytesMaximos);
    const ruta = this.rutas.verificar(token, 'SUBIDA');
    if (!ruta) throw errores.recursoNoEncontrado();
    try {
      sinParametrosDeQuery(query);
      // DL-218: el certificado de un pedido para ser profesional también puede ser un PDF (solo él: la base lo exige).
      const esPdf = tipoDeLaSubida(contentType) === PDF;
      const tipo = esPdf ? null : tipoAdmitido(contentType);
      if (!tipo && !esPdf) throw errores.tipoDeArchivoNoAdmitido([{ code: 'FILE_TYPE_NOT_ALLOWED', path: 'Content-Type' }]);
      if ('excedido' in cuerpo) throw errores.tamanoDeArchivoNoAdmitido();
      if (cuerpo.bytes.length === 0) throw errores.contenidoDeArchivoInvalido([{ code: 'EMPTY_BODY', path: '(body)' }]);
      const previo = await this.prisma.medio.findUnique({ where: { id: ruta.medioId } });
      if (!previo || previo.estado === 'SUPRIMIDO') throw errores.recursoNoEncontrado();
      if (previo.estado === 'DISPONIBLE') return { data: this.mismaSubida(previo, cuerpo.bytes) };
      if ((esPdf ? PDF : tipo) !== previo.tipoDeclarado) throw errores.tipoDeArchivoNoAdmitido([{ code: 'CONTENT_TYPE_DIFFERS_FROM_INTENT', path: 'Content-Type' }]);
      if (esPdf || !tipo) return await this.guardarPdf(previo, cuerpo.bytes, ctx);
      const deReceta = previo.finalidad === 'RECETA_REFERENCIA';
      if (deReceta) {
        // DL-191 (REC-04, REC-D04) · una sola copia por huella: si el mismo dueño ya tiene esta imagen de receta (el mismo
        // SHA-256 de lo recibido, la misma procedencia y la misma autoría), se responde ese medio y esta intención queda
        // sin usar. Solo del mismo dueño: nunca se mira ni se revela un medio de otro.
        const igual = await this.prisma.medio.findFirst({
          where: {
            propietarioId: previo.propietarioId,
            finalidad: 'RECETA_REFERENCIA',
            estado: 'DISPONIBLE',
            sha256Original: sha256(cuerpo.bytes),
            procedenciaDeImagen: previo.procedenciaDeImagen,
            autoria: previo.autoria,
            id: { not: previo.id },
          },
          orderBy: { momentoDeSubida: 'asc' },
        });
        if (igual) {
          await this.auditoria.registrar({
            operacion: 'API-MED-02',
            resultado: 'EXITO',
            motivo: 'MISMA_HUELLA',
            actorId: igual.propietarioId,
            sujetoId: null,
            recursoTipo: RECURSO_DE_MEDIO,
            recursoId: igual.id,
            superficie: ctx.superficie,
            requestId: ctx.requestId,
            momentoDeOcurrencia: ctx.momentoDeRecepcion,
          });
          return { data: medioApi(igual) };
        }
      }
      // Imágenes en WebP (2026-12-02): todo se guarda en WebP con su miniatura; la imagen de una receta, en sus variantes.
      // DL-219: la foto de perfil, cuadrada (640 px) con su miniatura de 256 px.
      const dePerfil = previo.finalidad === 'FOTO_DE_PERFIL';
      const imagen = await procesarImagen(cuerpo.bytes, tipo, deReceta ? 'VARIANTES_WEBP' : dePerfil ? 'PERFIL' : 'WEBP');
      return await conReintento(() =>
        this.prisma.$transaction(async (tx) => {
          const [medio] = await tx.$queryRaw<{ estado: FilaDeMedio['estado'] }[]>`SELECT "estado"::text AS "estado" FROM "medio" WHERE "id" = ${ruta.medioId}::uuid FOR NO KEY UPDATE`;
          if (!medio || medio.estado === 'SUPRIMIDO') throw errores.recursoNoEncontrado();
          // Dos subidas a la vez: la segunda encuentra lo de la primera y responde como un reintento.
          if (medio.estado === 'DISPONIBLE') return { data: this.mismaSubida(await tx.medio.findUniqueOrThrow({ where: { id: ruta.medioId } }), cuerpo.bytes) };
          if (dePerfil) {
            // DL-219: una foto de perfil por identidad. Con el cerrojo de su dueño, la que estaba se suprime en esta misma
            // transacción: dos subidas que terminan a la vez se ordenan, y la segunda reemplaza a la primera.
            await bloquearFotoDePerfil(tx, previo.propietarioId);
            // Revisión de código de #363: con el cerrojo tomado, una cuenta cerrada (o que terminó de cerrarse mientras se
            // esperaba) no sube una foto: el cierre ya suprimió lo suyo y esta quedaría disponible.
            if (await cuentaCerrada(tx, previo.propietarioId)) throw subidaDeUnaCuentaCerrada();
            await suprimirFotoDePerfil(
              tx,
              this.almacen,
              previo.propietarioId,
              { motivo: 'REEMPLAZADA', fundamento: 'DL-219 · la foto de perfil anterior, reemplazada por su titular', ejecutor: 'API-MED-02' },
              ruta.medioId,
            );
          }
          // Revisión de código de #365: un certificado en foto, como el PDF (guardarPdf).
          if (previo.finalidad === 'CERTIFICADO_PROFESIONAL') await this.exigirCuentaAbiertaParaElCertificado(tx, previo.propietarioId);
          await this.almacen.guardar(tx, ruta.medioId, imagen.procesada.contenido);
          // DL-191: la miniatura (desde el 2026-12-02, de toda imagen); la grande de una receta es lo guardado.
          await this.almacen.guardarVariante(tx, ruta.medioId, 'MINIATURA', imagen.miniatura);
          const actualizado = await tx.medio.update({
            where: { id: ruta.medioId },
            data: {
              estado: 'DISPONIBLE',
              tipoOriginal: imagen.original.tipo,
              bytesOriginales: imagen.original.bytes,
              anchoOriginal: imagen.original.ancho,
              altoOriginal: imagen.original.alto,
              sha256Original: imagen.original.sha256,
              tipoProcesado: imagen.procesada.tipo,
              bytesProcesados: imagen.procesada.bytes,
              anchoProcesado: imagen.procesada.ancho,
              altoProcesado: imagen.procesada.alto,
              sha256Procesado: imagen.procesada.sha256,
              momentoDeSubida: await momentoDeLaBase(tx),
            },
          });
          await this.auditoria.registrar(
            {
              operacion: 'API-MED-02',
              resultado: 'EXITO',
              actorId: actualizado.propietarioId,
              sujetoId: ES_DATO_DEL_DUENO.has(actualizado.finalidad) ? actualizado.propietarioId : null,
              recursoTipo: recursoDeAuditoria(actualizado.finalidad),
              recursoId: actualizado.id,
              superficie: ctx.superficie,
              requestId: ctx.requestId,
              momentoDeOcurrencia: ctx.momentoDeRecepcion,
            },
            tx,
          );
          return { data: medioApi(actualizado) };
        }),
      );
    } catch (e) {
      // El rechazo de una ruta válida queda auditado, con el medio que se intentó (reconstruir un intento).
      if (e instanceof ErrorDeApi) {
        await this.auditoria.registrar({
          operacion: 'API-MED-02',
          resultado: 'RECHAZO',
          motivo: e.motivoDeAuditoria ?? e.code,
          recursoTipo: RECURSO_DE_MEDIO,
          recursoId: ruta.medioId,
          superficie: ctx.superficie,
          requestId: ctx.requestId,
          momentoDeOcurrencia: ctx.momentoDeRecepcion,
        });
      }
      throw e;
    }
  }

  /** La misma subida, repetida, responde el mismo medio; otros bytes no reemplazan lo guardado. */
  private mismaSubida(medio: FilaDeMedio, bytes: Buffer): Medio {
    if (medio.sha256Original !== sha256(bytes)) throw errores.estadoEnConflicto('Esta imagen ya se subió. Para usar otra, empezá una subida nueva.');
    return medioApi(medio);
  }

  /**
   * DL-218 · el PDF de un certificado: se guarda tal cual, sin recodificar, si de verdad es un PDF (`pareceUnPdf`: la
   * cabecera y el final; un archivo con el tipo cambiado es FILE_CONTENT_INVALID). No tiene medidas (0 × 0) ni miniatura.
   * Guardar, cambiar el estado y auditar van en la misma transacción, como una imagen.
   */
  private async guardarPdf(previo: FilaDeMedio, bytes: Buffer, ctx: ContextoDeSolicitud): Promise<{ data: Medio }> {
    if (previo.finalidad !== 'CERTIFICADO_PROFESIONAL') throw errores.tipoDeArchivoNoAdmitido([{ code: 'FILE_TYPE_NOT_ALLOWED', path: 'Content-Type' }]);
    if (!pareceUnPdf(bytes)) throw errores.contenidoDeArchivoInvalido([{ code: 'NOT_A_PDF', path: '(body)' }]);
    const huella = sha256(bytes);
    return conReintento(() =>
      this.prisma.$transaction(async (tx) => {
        const [medio] = await tx.$queryRaw<{ estado: FilaDeMedio['estado'] }[]>`SELECT "estado"::text AS "estado" FROM "medio" WHERE "id" = ${previo.id}::uuid FOR NO KEY UPDATE`;
        if (!medio || medio.estado === 'SUPRIMIDO') throw errores.recursoNoEncontrado();
        if (medio.estado === 'DISPONIBLE') return { data: this.mismaSubida(await tx.medio.findUniqueOrThrow({ where: { id: previo.id } }), bytes) };
        await this.exigirCuentaAbiertaParaElCertificado(tx, previo.propietarioId);
        await this.almacen.guardar(tx, previo.id, bytes);
        const actualizado = await tx.medio.update({
          where: { id: previo.id },
          data: {
            estado: 'DISPONIBLE',
            tipoOriginal: PDF,
            bytesOriginales: bytes.length,
            anchoOriginal: 0,
            altoOriginal: 0,
            sha256Original: huella,
            tipoProcesado: PDF,
            bytesProcesados: bytes.length,
            anchoProcesado: 0,
            altoProcesado: 0,
            sha256Procesado: huella,
            momentoDeSubida: await momentoDeLaBase(tx),
          },
        });
        await this.auditoria.registrar(
          {
            operacion: 'API-MED-02',
            resultado: 'EXITO',
            actorId: actualizado.propietarioId,
            sujetoId: actualizado.propietarioId,
            recursoTipo: RECURSO_DE_CERTIFICADO,
            recursoId: actualizado.id,
            superficie: ctx.superficie,
            requestId: ctx.requestId,
            momentoDeOcurrencia: ctx.momentoDeRecepcion,
          },
          tx,
        );
        return { data: medioApi(actualizado) };
      }),
    );
  }

  /**
   * Revisión de código de #365 · el certificado de una cuenta cerrada no se guarda: con el cerrojo de sus certificados, el
   * mismo que toma el cierre antes de suprimirlos, se mira el estado de la cuenta. Un cierre que terminó antes deja la
   * subida en el 404 de un medio suprimido; uno que llega después encuentra el certificado disponible y lo suprime.
   */
  private async exigirCuentaAbiertaParaElCertificado(tx: Tx, propietarioId: string): Promise<void> {
    await bloquearCertificados(tx, propietarioId);
    if (await cuentaCerrada(tx, propietarioId)) throw subidaDeUnaCuentaCerrada();
  }

  // ─── API-MED-03 ────────────────────────────────────────────────────────────────────────────
  acceso(actor: ActorAutenticado, mediaId: string, query: Record<string, unknown>, ctx: ContextoDeSolicitud): Promise<AccesoAMedioResponse> {
    const variante = leerVariante(query);
    const recurso = { tipo: RECURSO_DE_MEDIO, id: mediaId };
    return this.ejecutor.leer({
      operacion: 'API-MED-03',
      casoDeUso: 'UC-P12',
      actor,
      ctx,
      recursoIntentado: recurso,
      lectura: async (tx) => {
        const medio = esUuid(mediaId)
          ? await tx.medio.findUnique({
              where: { id: mediaId },
              include: { evidenciaVisual: { include: { ingesta: { select: { asesoradoId: true, versionDePlan: { select: { plan: { select: { profesionalId: true } } } } } } } } },
            })
          : null;
        const alcanceDelMedio = medio ? ALCANCE_DE_FINALIDAD[medio.finalidad] : null;
        if (!medio || medio.estado !== 'DISPONIBLE') {
          throw this.ejecutor.noRevelable({ operacion: 'API-MED-03', actorId: actor.identidadId, recurso, ...(alcanceDelMedio ? { alcance: alcanceDelMedio } : {}) }, ctx);
        }
        const sujetoId = await this.decidirSegunFinalidad(tx, actor, medio, ctx);
        // DL-191: la variante va firmada en la ruta; desde el 2026-12-02, de cualquier finalidad (la miniatura de una foto
        // de comida o de un ejercicio; su grande es lo guardado). La de una receta del Recetario de BE no es un dato de
        // nadie: vale más y se puede guardar en el navegador (REC-D10).
        const deReceta = medio.finalidad === 'RECETA_REFERENCIA';
        const guardable = deReceta && (await esImagenDelRecetario(tx, medio.id));
        const vence = guardable ? this.rutas.vencimientoDelRecetario() : this.rutas.vencimiento('LECTURA');
        // 08 §21.5: el acceso a la evidencia visual es un acceso sensible auditable; queda con su acto (08:395).
        await this.auditoria.registrar(
          {
            operacion: 'API-MED-03',
            resultado: 'EXITO',
            actorId: actor.identidadId,
            sujetoId,
            recursoTipo: recursoDeAuditoria(medio.finalidad),
            recursoId: medio.id,
            superficie: ctx.superficie,
            requestId: ctx.requestId,
            momentoDeOcurrencia: ctx.momentoDeRecepcion,
          },
          tx,
        );
        const token = this.rutas.firmar(medio.id, 'LECTURA', vence, { variante, guardable });
        return { data: { mediaId: medio.id, path: `/media/content/${token}`, expiresAt: vence.toISOString() } };
      },
    });
  }

  /**
   * DL-191 (REC-D10) · las rutas ya firmadas de la imagen de una receta del Recetario de BE, para una lista: la miniatura y
   * la grande, guardables, con el vencimiento del recetario. No audita una por una: quien llama ya decidió que el lector es
   * un profesional de Nutrición y que el medio es del recetario, y la lista misma queda en la auditoría de su operación.
   */
  rutasDelRecetario(medioId: string): RutasDeLaImagen {
    const vence = this.rutas.vencimientoDelRecetario();
    return {
      thumbnail: `/media/content/${this.rutas.firmar(medioId, 'LECTURA', vence, { variante: 'thumbnail', guardable: true })}`,
      large: `/media/content/${this.rutas.firmar(medioId, 'LECTURA', vence, { variante: 'large', guardable: true })}`,
      expiresAt: vence.toISOString(),
    };
  }

  /**
   * DL-272 · las de la imagen de un ejercicio del catálogo de todos, para la página pública de una máquina. Como las del recetario: la
   * curó BE y no es un dato de nadie. Quien llama ya decidió que el ejercicio es del catálogo de todos.
   */
  rutasDelCatalogoDeTodos(medioId: string): RutasDeLaImagen {
    return this.rutasDelRecetario(medioId);
  }

  /**
   * DL-191 (REC-08) · las rutas de la imagen de una propuesta para Administración, que no tiene sesión de profesional: 15
   * minutos y sin caché, porque mientras no se suma, la imagen es de quien la propuso.
   */
  rutasParaRevisar(medioId: string): RutasDeLaImagen {
    return this.rutasPrivadas(medioId);
  }

  /** Las dos rutas privadas de la imagen de una receta: 15 minutos y sin caché, como las de API-MED-03. */
  private rutasPrivadas(medioId: string): RutasDeLaImagen {
    const vence = this.rutas.vencimiento('LECTURA');
    return {
      thumbnail: `/media/content/${this.rutas.firmar(medioId, 'LECTURA', vence, { variante: 'thumbnail' })}`,
      large: `/media/content/${this.rutas.firmar(medioId, 'LECTURA', vence, { variante: 'large' })}`,
      expiresAt: vence.toISOString(),
    };
  }

  /**
   * DL-191 · las rutas ya firmadas de las imágenes de una lista de recetas propias (API-REC-02: «Mis recetas» y el cajón
   * del editor del plan), para que la pantalla no pida un acceso por miniatura: un profesional con muchas fotos llegaba al
   * límite de consultas por minuto y la lista quedaba con las imágenes rotas.
   * - Se firma solo lo que este profesional ya puede leer por API-MED-03: una imagen de receta disponible que es suya, o
   *   una del Recetario de BE (la de una copia). Cualquier otra no lleva rutas, y la pantalla pide el acceso como siempre,
   *   que decide y responde el mismo 404.
   * - La propia sigue siendo privada: 15 minutos y sin caché, y cada ruta firmada queda en la auditoría como un acceso de
   *   API-MED-03 (motivo `RUTA_EN_LA_LISTA`), en la misma transacción. La del recetario, como en su lista (REC-D10).
   */
  async rutasDeLaListaPropia(tx: Tx, actor: ActorAutenticado, medioIds: readonly string[], ctx: ContextoDeSolicitud): Promise<Map<string, RutasDeLaImagen>> {
    const ids = [...new Set(medioIds)].filter((id) => esUuid(id));
    const rutas = new Map<string, RutasDeLaImagen>();
    if (ids.length === 0) return rutas;
    const filas = await tx.$queryRaw<{ id: string; propio: boolean; delRecetario: boolean }[]>`
      SELECT m."id"::text AS "id", m."propietario_id" = ${actor.identidadId}::uuid AS "propio",
             EXISTS (SELECT 1 FROM "asociacion_de_imagen_de_receta" a JOIN "receta_del_recetario" rr ON rr."receta_id" = a."receta_id"
                      WHERE a."medio_id" = m."id") AS "delRecetario"
        FROM "medio" m
       WHERE m."id" = ANY(${ids}::uuid[]) AND m."finalidad" = 'RECETA_REFERENCIA' AND m."estado" = 'DISPONIBLE'`;
    const propias: string[] = [];
    for (const f of filas) {
      if (f.delRecetario) rutas.set(f.id, this.rutasDelRecetario(f.id));
      else if (f.propio) propias.push(f.id);
    }
    if (propias.length === 0) return rutas;
    await this.auditoria.registrarVarias(
      propias.map((id) => ({
        operacion: 'API-MED-03',
        resultado: 'EXITO' as const,
        motivo: 'RUTA_EN_LA_LISTA',
        actorId: actor.identidadId,
        sujetoId: null,
        recursoTipo: RECURSO_DE_MEDIO,
        recursoId: id,
        superficie: ctx.superficie,
        requestId: ctx.requestId,
        momentoDeOcurrencia: ctx.momentoDeRecepcion,
      })),
      tx,
    );
    for (const id of propias) rutas.set(id, this.rutasPrivadas(id));
    return rutas;
  }

  /**
   * Cada finalidad tiene su regla, y ninguna cae en la de otra: la foto de una comida no es la regla por defecto. Devuelve
   * el sujeto de la auditoría: el titular de lo leído, o `null` si quien lee es el profesional dueño de la imagen.
   */
  private decidirSegunFinalidad(tx: Tx, actor: ActorAutenticado, medio: MedioConIngesta, ctx: ContextoDeSolicitud): Promise<string | null> {
    switch (medio.finalidad) {
      case 'RECETA_REFERENCIA':
        return this.decidirImagenDeReceta(tx, actor, medio.id, medio.propietarioId, ctx);
      case 'REFERENCIA_DE_EJERCICIO':
        return this.decidirImagenDeEjercicio(tx, actor, medio.id, medio.propietarioId, ctx);
      case 'EVIDENCIA_DE_INGESTA':
        return this.decidirFotoDeComida(tx, actor, medio, ctx);
      case 'CERTIFICADO_PROFESIONAL':
        return this.decidirCertificado(actor, medio, ctx);
      case 'FOTO_DE_PERFIL':
        return this.decidirFotoDePerfil(tx, actor, medio.id, medio.propietarioId, ctx);
      case 'FOTO_DE_CHEQUEO':
        return this.decidirFotoDeChequeo(tx, actor, medio, ctx);
    }
  }

  /**
   * DL-235 · una foto de chequeo, por API-MED-03: solo su titular, con su A3 vigente. Un profesional la ve solo por
   * API-FCH-06, con el permiso propio de las fotos y el PDP; por acá, como cualquier otra persona, el mismo 404 que lo
   * inexistente. Con la función apagada, tampoco su titular.
   */
  private async decidirFotoDeChequeo(tx: Tx, actor: ActorAutenticado, medio: FilaDeMedio, ctx: ContextoDeSolicitud): Promise<string> {
    const recurso = { tipo: RECURSO_DE_LA_FOTO, id: medio.id };
    const propia = medio.propietarioId === actor.identidadId;
    if (!propia || !fotosDeChequeoDe(this.entorno).activas || !(await tieneA3Vigente(tx, actor.identidadId))) {
      throw this.ejecutor.noRevelable({ operacion: 'API-MED-03', actorId: actor.identidadId, recurso, sujetoId: propia ? actor.identidadId : null, alcance: 'ANTROPOMETRIA' }, ctx);
    }
    return actor.identidadId;
  }

  /**
   * DL-218 · el certificado de un pedido para ser profesional: por esta ruta, solo quien lo subió. Administración lo abre
   * desde el pedido (API-SPR-07, con su sesión y su segundo factor). Cualquier otra persona, o un profesional, el mismo 404
   * que lo inexistente.
   */
  private async decidirCertificado(actor: ActorAutenticado, medio: FilaDeMedio, ctx: ContextoDeSolicitud): Promise<string> {
    if (medio.propietarioId !== actor.identidadId) {
      throw this.ejecutor.noRevelable({ operacion: 'API-MED-03', actorId: actor.identidadId, recurso: { tipo: RECURSO_DE_CERTIFICADO, id: medio.id } }, ctx);
    }
    return actor.identidadId;
  }

  /**
   * DL-219 · la foto de perfil, por API-MED-03: con la regla de API-FPF-01 (la propia, la de una persona o un profesional
   * con un vínculo activo). Lo demás, el mismo 404 que lo inexistente. El sujeto es su dueño.
   */
  private async decidirFotoDePerfil(tx: Tx, actor: ActorAutenticado, medioId: string, propietarioId: string, ctx: ContextoDeSolicitud): Promise<string> {
    const visibles = await fotosVisiblesPara(tx, actor.identidadId, [propietarioId]);
    if (!visibles.some((f) => f.mediaId === medioId)) {
      throw this.ejecutor.noRevelable({ operacion: 'API-MED-03', actorId: actor.identidadId, recurso: { tipo: RECURSO_DE_MEDIO, id: medioId }, sujetoId: propietarioId }, ctx);
    }
    return propietarioId;
  }

  /**
   * La imagen de un ejercicio (DL-123), con alcance ENTRENAMIENTO: su profesional, o el asesorado con un plan activado
   * (vigente o histórico) de ese profesional cuya instantánea incluye el ejercicio de este medio, en cualquiera de sus
   * asociaciones (la vigente o una pasada: lo registrado conserva la imagen de entonces), con el acceso de Entrenamiento
   * que decide el PDP. Es el criterio con el que ese asesorado ve el catálogo del profesional (RF-037) y el de la imagen
   * de una receta. Lo demás, el mismo 404 que lo inexistente.
   *
   * DL-162: la imagen que BE curó para un ejercicio del catálogo de todos (sembrado o importado) la ve cualquier
   * profesional de Entrenamiento verificado y habilitado (el website la muestra en el catálogo, que es de todos) y el
   * asesorado con un plan activado de cualquier profesional que cite ese ejercicio, con el PDP de ese profesional.
   *
   * DL-254: esa misma imagen curada la ve también el asesorado con un plan activado que no cite el ejercicio, con el PDP
   * del profesional de ese plan: ya encuentra el ejercicio en el catálogo cuando cambia uno por otro, y tiene que poder
   * reconocerlo. La de un ejercicio cargado por un profesional sigue pidiendo que el plan lo cite.
   *
   * Si varios profesionales tienen un plan activado que cita el ejercicio (la persona cambió de profesional y los dos
   * planes lo citan), se prueban del plan activado más reciente al más viejo y vale el primero que el PDP permite, como en
   * la imagen de una receta; si ninguno, decide el más reciente, que registra la denegación y responde el 404.
   */
  private async decidirImagenDeEjercicio(tx: Tx, actor: ActorAutenticado, medioId: string, propietarioId: string, ctx: ContextoDeSolicitud): Promise<string | null> {
    if (propietarioId === actor.identidadId) return null;
    const [curada] = await tx.$queryRaw<{ existe: boolean }[]>`
      SELECT EXISTS (
        SELECT 1 FROM "asociacion_de_imagen_de_ejercicio" a JOIN "ejercicio_de_catalogo" e ON e."id" = a."ejercicio_id"
         WHERE a."medio_id" = ${medioId}::uuid AND e."procedencia" <> 'PROFESSIONAL_MANUAL') AS "existe"`;
    if (curada?.existe && (await esProfesionalDeEntrenamiento(tx, actor.identidadId))) return null;
    // Los profesionales de los planes activados que citan el ejercicio de esta imagen, del más reciente al más viejo.
    const queLoCitan = await tx.$queryRaw<{ profesionalId: string }[]>`
      SELECT p."profesional_id"::text AS "profesionalId"
        FROM "asociacion_de_imagen_de_ejercicio" a
        JOIN "ejercicio_de_catalogo" e ON e."id" = a."ejercicio_id"
        JOIN "plan_de_entrenamiento" p ON (p."profesional_id" = e."creado_por_id" OR e."procedencia" <> 'PROFESSIONAL_MANUAL') AND p."asesorado_id" = ${actor.identidadId}::uuid
        JOIN "version_de_plan_de_entrenamiento" v ON v."plan_id" = p."id" AND v."estado" = 'ACTIVADA'
        JOIN "instantanea_de_plan_de_entrenamiento" i ON i."version_de_plan_id" = v."id"
       WHERE a."medio_id" = ${medioId}::uuid
         AND jsonb_path_exists(i."contenido", '$.ejercicios.* ? (@.exerciseId == $ejercicio)', jsonb_build_object('ejercicio', e."id"::text))
       GROUP BY p."profesional_id"
       ORDER BY max(v."momento_de_activacion") DESC NULLS LAST, p."profesional_id"`;
    // DL-254: si es la curada por BE, después los de cualquier plan activado de la persona.
    const losDemas = curada?.existe
      ? await tx.$queryRaw<{ profesionalId: string }[]>`
          SELECT p."profesional_id"::text AS "profesionalId"
            FROM "plan_de_entrenamiento" p
            JOIN "version_de_plan_de_entrenamiento" v ON v."plan_id" = p."id" AND v."estado" = 'ACTIVADA'
           WHERE p."asesorado_id" = ${actor.identidadId}::uuid
           GROUP BY p."profesional_id"
           ORDER BY max(v."momento_de_activacion") DESC NULLS LAST, p."profesional_id"`
      : [];
    const candidatos = [...queLoCitan, ...losDemas.filter((d) => !queLoCitan.some((c) => c.profesionalId === d.profesionalId))];
    const recurso = { tipo: RECURSO_DE_MEDIO, id: medioId };
    if (candidatos.length === 0) throw this.ejecutor.noRevelable({ operacion: 'API-MED-03', actorId: actor.identidadId, recurso, alcance: 'ENTRENAMIENTO' }, ctx);
    // Como en la imagen de una receta (auditoría del 4/12): el primero que el PDP permite (sin registrar al probar). Si
    // ninguno, se decide con el más reciente, que registra la denegación y responde el 404 de siempre.
    let elegido = candidatos[0]!.profesionalId;
    for (const { profesionalId } of candidatos) {
      if ((await this.pdp.evaluarSinRegistrar(tx, profesionalId, actor.identidadId, 'ENTRENAMIENTO')).permitida) {
        elegido = profesionalId;
        break;
      }
    }
    await this.pdp.decidirEnTransaccion(
      tx,
      { operacion: 'API-MED-03', actorDeLaDecision: actor.identidadId, profesionalId: elegido, titularId: actor.identidadId, alcance: 'ENTRENAMIENTO', recurso },
      ctx,
    );
    return actor.identidadId;
  }

  /**
   * La imagen de una receta: su profesional, o el asesorado con un plan activado (vigente o histórico) de ese profesional
   * que ofrece una receta a la que se asoció esta imagen, con el acceso que decide el PDP (como su plan, API-NUT-09).
   *
   * DL-191 (REC-05, REC-06): la imagen de una receta del Recetario de BE la lee cualquier profesional de Nutrición
   * verificado y habilitado (la cesión de la foto lo permite); una receta del recetario en un plan, o la copia de una, la
   * lee el asesorado de ese plan, con el PDP del profesional del plan. La imagen de la propuesta de otro profesional que
   * todavía no se sumó sigue siendo suya: el mismo 404.
   *
   * DL-224: la foto vigente de una receta disponible del recetario la lee también el asesorado con un plan activado que
   * tiene una opción sin receta con ese mismo nombre (la foto de referencia de la opción), con el PDP de ese plan.
   */
  private async decidirImagenDeReceta(tx: Tx, actor: ActorAutenticado, medioId: string, propietarioId: string, ctx: ContextoDeSolicitud): Promise<string | null> {
    if (propietarioId === actor.identidadId) return null;
    if ((await esImagenDelRecetario(tx, medioId)) && (await esProfesionalDeNutricion(tx, actor.identidadId))) return null;
    // Los profesionales de los planes activados que ofrecen esta imagen, del más reciente al más viejo: primero por la
    // receta de la opción y, DL-224, por el nombre de una opción sin receta.
    const porReceta = await tx.$queryRaw<{ profesionalId: string }[]>`
      SELECT p."profesional_id"::text AS "profesionalId"
        FROM "asociacion_de_imagen_de_receta" a
        JOIN "receta" r ON r."id" = a."receta_id"
        JOIN "plan_nutricional" p ON (p."profesional_id" = r."profesional_id" OR r."profesional_id" IS NULL) AND p."asesorado_id" = ${actor.identidadId}::uuid
        JOIN "version_de_plan_nutricional" v ON v."plan_id" = p."id" AND v."estado" = 'ACTIVADA'
        JOIN "instantanea_de_plan_nutricional" i ON i."version_de_plan_id" = v."id"
       WHERE a."medio_id" = ${medioId}::uuid
         AND jsonb_path_exists(i."contenido", '$.dayTypes[*].meals[*].options[*].recipe ? (@.recipeId == $receta)', jsonb_build_object('receta', r."id"::text))
       GROUP BY p."profesional_id"
       ORDER BY max(v."momento_de_activacion") DESC NULLS LAST, p."profesional_id"`;
    const recurso = { tipo: RECURSO_DE_MEDIO, id: medioId };
    const candidatos = [...new Set([...porReceta.map((f) => f.profesionalId), ...(await planesQueNombranLaFotoDelRecetario(tx, actor.identidadId, medioId))])];
    if (candidatos.length === 0) throw this.ejecutor.noRevelable({ operacion: 'API-MED-03', actorId: actor.identidadId, recurso }, ctx);
    // Auditoría del 4/12: el primero que el PDP permite (sin registrar al probar). Si ninguno, se decide con el más reciente,
    // que registra la denegación y responde el 404 de siempre.
    let elegido = candidatos[0]!;
    for (const profesionalId of candidatos) {
      if ((await this.pdp.evaluarSinRegistrar(tx, profesionalId, actor.identidadId, 'NUTRICION')).permitida) {
        elegido = profesionalId;
        break;
      }
    }
    await this.pdp.decidirEnTransaccion(
      tx,
      { operacion: 'API-MED-03', actorDeLaDecision: actor.identidadId, profesionalId: elegido, titularId: actor.identidadId, alcance: 'NUTRICION', recurso },
      ctx,
    );
    return actor.identidadId;
  }

  /**
   * La foto de una comida: unida a una ingesta, la leen su titular y el profesional del plan de esa ingesta, con el mismo
   * PDP que API-NUT-16 y, con la exigencia de DL-125, el acto EVIDENCIA_VISUAL vigente de su vínculo; sin asociar, solo
   * quien la subió y con su A3 vigente.
   */
  private async decidirFotoDeComida(tx: Tx, actor: ActorAutenticado, medio: MedioConIngesta, ctx: ContextoDeSolicitud): Promise<string> {
    const recurso = { tipo: RECURSO_DE_FOTO, id: medio.id };
    const ingesta = medio.evidenciaVisual?.ingesta;
    if (!ingesta) {
      const [a3] = await tx.$queryRaw<{ vigente: boolean }[]>`
        SELECT EXISTS (SELECT 1 FROM "acto_registrable" WHERE "identidad_id" = ${actor.identidadId}::uuid AND "tipo" = 'DATOS_SALUD_BE' AND "estado" = 'VIGENTE') AS "vigente"`;
      if (medio.propietarioId !== actor.identidadId || !a3?.vigente) {
        throw this.ejecutor.noRevelable({ operacion: 'API-MED-03', actorId: actor.identidadId, recurso, sujetoId: medio.propietarioId === actor.identidadId ? actor.identidadId : null }, ctx);
      }
      return actor.identidadId;
    }
    const esTitular = ingesta.asesoradoId === actor.identidadId;
    const profesionalDelPlan = ingesta.versionDePlan.plan.profesionalId;
    await this.pdp.decidirEnTransaccion(
      tx,
      { operacion: 'API-MED-03', actorDeLaDecision: actor.identidadId, profesionalId: esTitular ? profesionalDelPlan : actor.identidadId, titularId: ingesta.asesoradoId, alcance: 'NUTRICION', recurso },
      ctx,
    );
    if (!esTitular && profesionalDelPlan !== actor.identidadId) {
      throw this.ejecutor.noRevelable({ operacion: 'API-MED-03', actorId: actor.identidadId, recurso, sujetoId: ingesta.asesoradoId }, ctx);
    }
    if (!esTitular && this.entorno.evidenciaVisualExigida) {
      // DL-125 · el profesional ve la foto solo con el acto EVIDENCIA_VISUAL vigente de su vínculo (08 §12.4). Sin él, el
      // mismo 404, y la decisión denegada queda registrada en la dimensión del consentimiento (08:491: el titular puede
      // saber quién intentó acceder).
      const alcanceId = await alcanceDeNutricion(tx, actor.identidadId, ingesta.asesoradoId);
      if (!alcanceId || !(await tieneEvidenciaVisualVigente(tx, alcanceId, { bloquear: true }))) {
        throw new DenegacionDelPdp({
          operacion: 'API-MED-03',
          resultado: 'DENEGADA',
          actorId: actor.identidadId,
          sujetoId: ingesta.asesoradoId,
          alcance: 'NUTRICION',
          finalidad: FINALIDAD_DE_ALCANCE.NUTRICION,
          dimensionesDesfavorables: ['CONSENTIMIENTO'],
          recursoTipo: recurso.tipo,
          recursoId: medio.id,
          superficie: ctx.superficie,
          requestId: ctx.requestId,
          momentoDeOcurrencia: new Date(),
        });
      }
    }
    return ingesta.asesoradoId;
  }

  // ─── API-MED-04 ────────────────────────────────────────────────────────────────────────────
  /**
   * Los bytes de una ruta de lectura vigente, con su tipo. Vencida, alterada o de un medio suprimido: 404.
   * DL-191 (REC-02, REC-D02): con una variante, la de la imagen de una receta. La grande de una subida nueva es lo guardado;
   * la miniatura, su fila. En un medio de antes (un JPEG de 1600 px) las dos se generan la primera vez que se piden, desde lo
   * guardado, fuera de la transacción, y quedan guardadas: la generación es perezosa e idempotente (dos lecturas a la vez
   * generan lo mismo y la segunda no escribe). Si no se pudiera generar, se sirve lo guardado.
   * Imágenes en WebP (2026-12-02): la miniatura es de cualquier medio. En la foto de una comida o la imagen de un
   * ejercicio, `large` es lo guardado (el WebP de 1600 px, o el JPEG de antes) y `thumbnail` su miniatura, que en un medio
   * de antes se genera igual, perezosa, la primera vez.
   */
  async contenido(token: string, query: Record<string, unknown>): Promise<ContenidoDeMedio> {
    const ruta = this.rutas.verificar(token, 'LECTURA');
    if (!ruta) throw errores.recursoNoEncontrado();
    sinParametrosDeQuery(query);
    const guardableHasta = ruta.guardable ? ruta.vence : null;
    let deReceta = false;
    const leido = await this.prisma.$transaction(async (tx) => {
      const medio = await tx.medio.findUnique({ where: { id: ruta.medioId }, select: { estado: true, finalidad: true, tipoProcesado: true } });
      if (medio?.estado !== 'DISPONIBLE') return null;
      deReceta = medio.finalidad === 'RECETA_REFERENCIA';
      // DL-218: el PDF de un certificado, tal cual, con o sin variante (no tiene miniatura).
      if (medio.tipoProcesado === PDF) {
        const bytes = await this.almacen.leer(tx, ruta.medioId);
        return bytes ? { bytes, tipo: PDF as ContenidoDeMedio['tipo'], generar: false } : null;
      }
      const tipoGuardado: ContenidoDeMedio['tipo'] = medio.tipoProcesado === 'image/webp' ? 'image/webp' : 'image/jpeg';
      // Lo guardado: sin variante; la grande de un medio que no es de receta; la grande de una receta ya guardada en WebP.
      if (!ruta.variante || (ruta.variante === 'large' && (!deReceta || tipoGuardado === 'image/webp'))) {
        const bytes = await this.almacen.leer(tx, ruta.medioId);
        return bytes ? { bytes, tipo: tipoGuardado, generar: false } : null;
      }
      const variante = await this.almacen.leerVariante(tx, ruta.medioId, VARIANTE_EN_LA_BASE[ruta.variante]);
      if (variante) return { bytes: variante, tipo: 'image/webp' as const, generar: false };
      const bytes = await this.almacen.leer(tx, ruta.medioId);
      return bytes ? { bytes, tipo: tipoGuardado, generar: true } : null;
    });
    if (!leido) throw errores.recursoNoEncontrado();
    if (!leido.generar || !ruta.variante) return { bytes: leido.bytes, tipo: leido.tipo, guardableHasta };
    let variantes: VariantesGeneradas;
    try {
      variantes = await this.variantesDe(ruta.medioId, leido.bytes, deReceta);
    } catch {
      return { bytes: leido.bytes, tipo: leido.tipo, guardableHasta };
    }
    await this.prisma.$transaction(async (tx) => {
      // Se guarda si el medio sigue disponible: la base no deja escribir variantes de un medio suprimido.
      const [medio] = await tx.$queryRaw<{ estado: string }[]>`SELECT "estado"::text AS "estado" FROM "medio" WHERE "id" = ${ruta.medioId}::uuid FOR SHARE`;
      if (medio?.estado !== 'DISPONIBLE') return;
      if (variantes.grande) await this.almacen.guardarVariante(tx, ruta.medioId, 'GRANDE', variantes.grande);
      await this.almacen.guardarVariante(tx, ruta.medioId, 'MINIATURA', variantes.miniatura);
    });
    const servida = ruta.variante === 'large' && variantes.grande ? variantes.grande : variantes.miniatura;
    return { bytes: servida.contenido, tipo: 'image/webp', guardableHasta };
  }

  // ─── API-MED-05 ────────────────────────────────────────────────────────────────────────────
  suprimir(actor: ActorAutenticado, mediaId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const recurso = { tipo: RECURSO_DE_FOTO, id: mediaId };
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-MED-05',
      casoDeUso: 'UC-P12',
      actor,
      ctx,
      recursoIntentado: recurso,
      clave,
      esquema: CuerpoVacioSchema,
      cuerpo,
      huellaExtra: { mediaId },
      efecto: async (tx) => {
        const [fila] = esUuid(mediaId)
          ? await tx.$queryRaw<{ id: string }[]>`
              SELECT "id"::text AS "id" FROM "medio"
               WHERE "id" = ${mediaId}::uuid AND "propietario_id" = ${actor.identidadId}::uuid AND "finalidad" = 'EVIDENCIA_DE_INGESTA'
               FOR NO KEY UPDATE`
          : [];
        // Solo la foto propia de una comida: la imagen de una receta, un medio ajeno o uno inexistente son el mismo 404.
        if (!fila) throw this.ejecutor.noRevelable({ operacion: 'API-MED-05', actorId: actor.identidadId, recurso }, ctx);
        let medio = await tx.medio.findUniqueOrThrow({ where: { id: fila.id } });
        // Suprimir dos veces responde lo mismo: el derecho ya se ejerció.
        if (medio.estado !== 'SUPRIMIDO') {
          const momento = await momentoDeLaBase(tx);
          // 08 §18: la supresión queda en el registro de supresiones, con su fundamento y su ejecutor.
          await tx.registroDeSupresion.create({
            data: { categoria: RECURSO_DE_FOTO, sujetoId: actor.identidadId, fundamento: '08:451 · supresión individual a pedido del titular (DL-120)', ejecutor: 'API-MED-05', momentoDeOcurrencia: momento },
          });
          medio = await tx.medio.update({ where: { id: medio.id }, data: { estado: 'SUPRIMIDO', momentoDeSupresion: momento, motivoDeSupresion: 'PEDIDO_DEL_TITULAR' } });
          await this.almacen.suprimir(tx, medio.id);
        }
        return { estadoHttp: 200, cuerpo: { data: medioApi(medio) }, sujetoId: actor.identidadId, recurso };
      },
    });
  }

  // ─── Para recetas, registro e imágenes de ejercicio (REC-05, ING-02, EJE-02) ───────────────────

  /**
   * Los medios que un cuerpo cita, si cada uno es propio, está DISPONIBLE y es de esa finalidad. Devuelve las rutas de los
   * que no cumplen (quien llama responde MEDIA_REFERENCE_INVALID): nunca dice si un medio ajeno existe. La autoría de una
   * imagen de ejercicio no hace falta mirarla acá: sin ella no hay medio de esa finalidad (API-MED-01 y la base).
   */
  async problemasDeReferencia(tx: Tx, propietarioId: string, ids: readonly string[], finalidad: FilaDeMedio['finalidad'], ruta: (i: number) => string): Promise<{ code: string; path: string }[]> {
    const validos = ids.filter(esUuid);
    const propios = validos.length
      ? await tx.medio.findMany({ where: { id: { in: validos }, propietarioId, finalidad, estado: 'DISPONIBLE' }, select: { id: true } })
      : [];
    const ok = new Set(propios.map((m) => m.id));
    const vistos = new Set<string>();
    const problemas: { code: string; path: string }[] = [];
    ids.forEach((id, i) => {
      if (vistos.has(id)) problemas.push({ code: 'MEDIA_REFERENCE_REPEATED', path: ruta(i) });
      else if (!ok.has(id)) problemas.push({ code: 'MEDIA_REFERENCE_INVALID', path: ruta(i) });
      vistos.add(id);
    });
    return problemas;
  }

  // ─── DL-218: el certificado de un pedido para ser profesional ─────────────────────────────────

  /**
   * API-SPR-06 · el medio pendiente del certificado, de quien lo pide, y su ruta firmada de subida (API-MED-02). Quien llama
   * ya decidió que la cuenta puede pedir ser profesional y escribe en su transacción idempotente.
   */
  async intencionDeCertificado(
    tx: Tx,
    identidadId: string,
    pedido: { readonly contentType: TipoDeCertificado; readonly byteSize: number },
    procedencia: Record<string, unknown>,
  ): Promise<IntencionDeCertificadoResponse['data']> {
    const medio = await tx.medio.create({
      data: {
        propietarioId: identidadId,
        finalidad: 'CERTIFICADO_PROFESIONAL',
        procedenciaDeImagen: 'APORTADA_POR_LA_PERSONA',
        autoria: null,
        tipoDeclarado: pedido.contentType,
        bytesDeclarados: pedido.byteSize,
        procedencia: procedencia as unknown as Prisma.InputJsonValue,
      },
    });
    const vence = this.rutas.vencimiento('SUBIDA');
    return {
      mediaId: medio.id,
      uploadPath: `/media/uploads/${this.rutas.firmar(medio.id, 'SUBIDA', vence)}`,
      method: 'PUT',
      contentType: pedido.contentType,
      maxBytes: LIMITES_DE_MEDIO.bytesMaximos,
      expiresAt: vence.toISOString(),
    };
  }

  /** API-SPR-07 · la ruta de lectura del certificado para Administración: 15 minutos y sin caché. */
  rutaDelCertificado(medioId: string): { readonly path: string; readonly expiresAt: string } {
    const vence = this.rutas.vencimiento('LECTURA');
    return { path: `/media/content/${this.rutas.firmar(medioId, 'LECTURA', vence, { variante: null, guardable: false })}`, expiresAt: vence.toISOString() };
  }

  /**
   * DL-218 · suprime certificados (se borran los bytes y queda el registro, con su momento y su motivo), en la transacción
   * de quien llama: el que se deja de usar al corregir un pedido, o los de una cuenta cuya supresión se resolvió. Cada uno
   * queda en el registro de supresiones (08 §18) y en la auditoría. Los ya suprimidos no se tocan.
   */
  async suprimirCertificados(
    tx: Tx,
    medioIds: readonly string[],
    quien: { readonly sujetoId: string; readonly actorId: string | null; readonly motivo: string; readonly fundamento: string; readonly ejecutor: string },
    ctx: ContextoDeSolicitud,
  ): Promise<number> {
    const ids = [...new Set(medioIds)].filter(esUuid);
    if (ids.length === 0) return 0;
    const filas = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id"::text AS "id" FROM "medio"
       WHERE "id" = ANY(${ids}::uuid[]) AND "finalidad" = 'CERTIFICADO_PROFESIONAL' AND "estado" <> 'SUPRIMIDO'
       ORDER BY "id" FOR NO KEY UPDATE`;
    if (filas.length === 0) return 0;
    const momento = await momentoDeLaBase(tx);
    for (const { id } of filas) {
      await tx.registroDeSupresion.create({ data: { categoria: RECURSO_DE_CERTIFICADO, sujetoId: quien.sujetoId, fundamento: quien.fundamento, ejecutor: quien.ejecutor, momentoDeOcurrencia: momento } });
      await tx.medio.update({ where: { id }, data: { estado: 'SUPRIMIDO', momentoDeSupresion: momento, motivoDeSupresion: quien.motivo } });
      await this.almacen.suprimir(tx, id);
    }
    await this.auditoria.registrarVarias(
      filas.map(({ id }) => ({
        operacion: 'SUPRESION',
        resultado: 'EXITO' as const,
        motivo: `${RECURSO_DE_CERTIFICADO} · ${quien.motivo}`,
        actorId: quien.actorId,
        sujetoId: quien.sujetoId,
        recursoTipo: RECURSO_DE_CERTIFICADO,
        recursoId: id,
        superficie: ctx.superficie,
        requestId: ctx.requestId,
        momentoDeOcurrencia: ctx.momentoDeRecepcion,
      })),
      tx,
    );
    return filas.length;
  }

  /**
   * DL-218 · el plazo de un certificado que ningún pedido cita: se subió y la cuenta nunca mandó el pedido (o mandó otro
   * archivo). Pasadas 24 horas desde su subida se suprime como los demás. Con `propietarioId`, solo los de esa cuenta (al
   * pedir una subida nueva o al mandar un pedido); sin él, los de todas (la tarea programada de la plataforma). Devuelve
   * cuántos suprimió.
   */
  async suprimirCertificadosSinPedido(tx: Tx, propietarioId: string | null, ejecutor: string, ctx: ContextoDeSolicitud): Promise<number> {
    const momento = await momentoDeLaBase(tx);
    const limite = new Date(momento.getTime() - PLAZO_DEL_CERTIFICADO_SIN_PEDIDO.ms);
    const sueltos = await tx.medio.findMany({
      where: {
        finalidad: 'CERTIFICADO_PROFESIONAL',
        estado: 'DISPONIBLE',
        momentoDeSubida: { lt: limite },
        ...(propietarioId ? { propietarioId } : {}),
        pedidosQueLoCitan: { none: {} },
      },
      select: { id: true, propietarioId: true },
    });
    const porDueno = new Map<string, string[]>();
    for (const m of sueltos) porDueno.set(m.propietarioId, [...(porDueno.get(m.propietarioId) ?? []), m.id]);
    let total = 0;
    for (const [dueno, ids] of porDueno) {
      total += await this.suprimirCertificados(
        tx,
        ids,
        { sujetoId: dueno, actorId: null, motivo: 'SIN_PEDIDO_EN_PLAZO', fundamento: 'DL-218 · certificado subido que ningún pedido cita, suprimido a las 24 horas (08 §18)', ejecutor },
        ctx,
      );
    }
    return total;
  }

  /** DL-218 · el barrido de la tarea programada: los certificados sin pedido de todas las cuentas, en su transacción. */
  barrerCertificadosSinPedido(ctx: ContextoDeSolicitud): Promise<number> {
    return this.prisma.$transaction((tx) => this.suprimirCertificadosSinPedido(tx, null, 'TAREA-RECORDATORIOS', ctx));
  }

  // ─── DL-235: las fotos de chequeo ─────────────────────────────────────────────────────────────

  /**
   * DL-235 · el barrido de la tarea programada: las fotos de chequeo subidas que ningún chequeo usa pasadas 24 horas (la
   * persona salió de la captura sin guardar). Se borran los bytes y queda el registro, como cualquier supresión. Corre aunque
   * la función esté apagada: lo que se subió con ella prendida no queda para siempre.
   */
  async barrerFotosDeChequeoSueltas(ctx: ContextoDeSolicitud): Promise<number> {
    return this.prisma.$transaction(async (tx) => {
      const momento = await momentoDeLaBase(tx);
      const limite = new Date(momento.getTime() - LIMITES_DE_FOTOS_DE_CHEQUEO.horasDeUnaFotoSuelta * 60 * 60 * 1000);
      const n = await suprimirMediosSueltos(
        tx,
        this.almacen,
        { propietarioId: null, antesDe: limite },
        { motivo: 'SIN_CHEQUEO_EN_PLAZO', fundamento: 'DL-235 · foto de chequeo subida que ningún chequeo usa, suprimida a las 24 horas (08 §18)', ejecutor: 'TAREA-RECORDATORIOS' },
        momento,
      );
      if (n > 0) {
        await this.auditoria.registrar(
          { operacion: 'SUPRESION', resultado: 'EXITO', motivo: `${RECURSO_DE_LA_FOTO} · SIN_CHEQUEO_EN_PLAZO · ${n}`, superficie: ctx.superficie, requestId: ctx.requestId, momentoDeOcurrencia: ctx.momentoDeRecepcion },
          tx,
        );
      }
      return n;
    });
  }

  /**
   * DL-235 · todas las fotos de chequeo de una persona, suprimidas en la transacción de quien llama: el cierre de la cuenta
   * y la supresión resuelta por Administración (API-ADM-17). Se borran los bytes de verdad y queda el registro de cada una.
   */
  async suprimirFotosDeChequeoDeLaPersona(tx: Tx, personaId: string, quien: QuienSuprime): Promise<number> {
    return suprimirTodasLasFotos(tx, this.almacen, personaId, quien, await momentoDeLaBase(tx));
  }

  /**
   * ABM del Recetario de BE (2026-12-01; API-RCT-11) · la intención de subida de la foto de una receta del recetario, de un
   * administrador: el mismo medio pendiente que API-MED-01 crea para un profesional (finalidad RECETA_REFERENCIA, lo
   * declarado y la ruta firmada de subida de API-MED-02), con el administrador como dueño. Quien llama ya exigió la sesión
   * administrativa con el segundo factor y escribe en su transacción idempotente.
   */
  async intencionDeFotoDelRecetario(
    tx: Tx,
    administradorId: string,
    pedido: { readonly contentType: IntencionDeSubidaResponse['data']['contentType']; readonly byteSize: number; readonly provenance: 'AI_GENERATED' | 'PERSON_PROVIDED'; readonly authorship: string | null },
    procedencia: Record<string, unknown>,
  ): Promise<IntencionDeSubidaResponse['data']> {
    const medio = await tx.medio.create({
      data: {
        propietarioId: administradorId,
        finalidad: 'RECETA_REFERENCIA',
        procedenciaDeImagen: pedido.provenance === 'AI_GENERATED' ? 'GENERADA_POR_IA' : 'APORTADA_POR_LA_PERSONA',
        autoria: pedido.authorship,
        tipoDeclarado: pedido.contentType,
        bytesDeclarados: pedido.byteSize,
        procedencia: procedencia as unknown as Prisma.InputJsonValue,
      },
    });
    const vence = this.rutas.vencimiento('SUBIDA');
    return {
      mediaId: medio.id,
      uploadPath: `/media/uploads/${this.rutas.firmar(medio.id, 'SUBIDA', vence)}`,
      method: 'PUT',
      contentType: pedido.contentType,
      maxBytes: LIMITES_DE_MEDIO.bytesMaximos,
      expiresAt: vence.toISOString(),
    };
  }
}
