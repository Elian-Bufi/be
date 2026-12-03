/**
 * DL-210 (pedido de Dirección del 2026-12-02): el pedido para ser profesional. Elián creó una cuenta nueva en test y no tuvo
 * cómo pedir, dentro de BE, que Administración la acepte como profesional: «Incorporar un profesional» trabajaba sobre una
 * cuenta que ya existe y suponía un pedido por el canal de ayuda, que todavía no está publicado.
 *
 * La familia **API-SPR**, propia de BE (el 09 no la tiene):
 * - API-SPR-01 · `POST /me/professional-access-requests` — la cuenta pide entrar como profesional: el nombre profesional,
 *   el tipo, la matrícula de un sanitario, las áreas y un comentario. Un solo pedido abierto por cuenta: corregirlo es otro
 *   pedido que lo reemplaza (`replacesRequestId`); después de un «No se habilitó», se vuelve a pedir. Ya profesional: 409.
 * - API-SPR-02 · `GET /me/professional-access-request` — si ya es profesional y su último pedido, con su estado.
 * - API-SPR-03 · `POST /admin/professional-access-requests/query` — Administración, los pendientes, del más viejo al más
 *   nuevo, con el correo de la cuenta (lo ve solo Administración).
 * - API-SPR-04 · `POST /admin/professional-access-requests/{requestId}/incorporation` — incorporar desde el pedido, con lo
 *   revisado y dónde se verificó: la misma lógica de API-ADM-14, y el pedido resuelto en la misma transacción.
 * - API-SPR-05 · `POST /admin/professional-access-requests/{requestId}/rejection` — no habilitarlo, con el motivo que lee la
 *   cuenta.
 *
 * Las reglas de lo profesional (el nombre, el tipo, la matrícula y las áreas) son las de la incorporación
 * (`evaluarDatosProfesionales`), y los textos del formulario, los de «Incorporar un profesional».
 */
import { z } from 'zod';
import { AccountOperationalStateSchema, IdOpaco, Instante, type ValidationIssue } from './contratos';
import { SituacionDeAreaSchema, TipoDePerfilApiSchema } from './contratos-administracion';
import { AlcanceSchema, PaginaSchema } from './contratos-vinculo';
import { LIMITES_DE_MEDIO } from './contratos-medios';
import { evaluarDatosProfesionales, evaluarFundamento, MatriculaSchema, textoAcotado, type DatosProfesionalesEvaluados } from './incorporacion-de-profesionales';

/** El comentario de la cuenta: dónde trabaja, su formación o un teléfono, si quiere. Opcional. */
export const LARGO_MAXIMO_DEL_COMENTARIO_DEL_PEDIDO = 1000;
/** El motivo de «No habilitar»: lo lee la cuenta. */
export const LARGO_MAXIMO_DEL_MOTIVO_DE_NO_HABILITAR = 500;

/** Los códigos de `details.issues` propios del pedido (los de lo profesional son los de `ISSUE_DE_INCORPORACION`). */
export const ISSUE_DEL_PEDIDO_PARA_SER_PROFESIONAL = {
  COMENTARIO_LARGO: 'COMMENT_TOO_LONG',
  MOTIVO: 'REASON_REQUIRED',
  /** 409: la cuenta ya es profesional. */
  YA_ES_PROFESIONAL: 'ALREADY_PROFESSIONAL',
} as const;
const P = ISSUE_DEL_PEDIDO_PARA_SER_PROFESIONAL;

const DATOS_PROFESIONALES = {
  professionalName: z.string().max(200),
  profileType: TipoDePerfilApiSchema,
  license: MatriculaSchema.nullable(),
  scopes: z.array(AlcanceSchema).max(10),
};

// ─── API-SPR-01 y 02 — la cuenta ─────────────────────────────────────────────────────────────────

export const PedirSerProfesionalRequestSchema = z.strictObject({
  ...DATOS_PROFESIONALES,
  comment: z.string().max(4000).nullable(),
  /** El pedido abierto que se corrige, tal como se vio; `null` si no había ninguno abierto. Si cambió: 409. */
  replacesRequestId: IdOpaco.nullable(),
  /**
   * DL-218 · el certificado (opcional): un medio propio de finalidad PROFESSIONAL_CERTIFICATE, ya subido (API-SPR-06 y
   * API-MED-02). Sin el campo, o `null`, el pedido va sin certificado. Al corregir, el certificado que se deja de usar se
   * suprime (salvo que un pedido ya resuelto lo cite: queda en su historia).
   */
  certificateMediaId: IdOpaco.nullable().optional(),
});
export type PedirSerProfesionalRequest = z.infer<typeof PedirSerProfesionalRequestSchema>;

export const ESTADOS_DEL_PEDIDO_PARA_SER_PROFESIONAL = ['PENDING', 'ENABLED', 'NOT_ENABLED'] as const;
export type EstadoDelPedidoParaSerProfesional = (typeof ESTADOS_DEL_PEDIDO_PARA_SER_PROFESIONAL)[number];

/**
 * DL-218 · los tipos de un certificado: un PDF (se guarda tal cual, con el tipo real revisado) o una foto (se recodifica en
 * WebP, sin metadatos, como toda imagen de BE). Hasta 10 MB (`LIMITES_DE_MEDIO.bytesMaximos`).
 */
export const TIPOS_DE_CERTIFICADO = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] as const;
export const TipoDeCertificadoSchema = z.enum(TIPOS_DE_CERTIFICADO);
export type TipoDeCertificado = z.infer<typeof TipoDeCertificadoSchema>;

/** DL-218 · el certificado de un pedido, como lo ven la cuenta y Administración: qué es, cuánto pesa y si sigue guardado. */
export const CertificadoDelPedidoSchema = z.strictObject({
  mediaId: IdOpaco,
  /** Lo guardado: `application/pdf` o `image/webp`; `null` si se suprimió (la cuenta lo cambió o se suprimió su cuenta). */
  contentType: z.enum(['application/pdf', 'image/webp', 'image/jpeg']).nullable(),
  byteSize: z.number().int().positive().nullable(),
  uploadedAt: Instante.nullable(),
  /** Si se suprimió: queda en el historial del pedido, sin el archivo. */
  deleted: z.boolean(),
});
export type CertificadoDelPedido = z.infer<typeof CertificadoDelPedidoSchema>;

/** Un pedido como lo ve la cuenta: lo que pidió, su estado y, si no se habilitó, el motivo. Nunca quién lo resolvió. */
export const PedidoParaSerProfesionalSchema = z.strictObject({
  requestId: IdOpaco,
  professionalName: z.string(),
  profileType: TipoDePerfilApiSchema,
  license: MatriculaSchema.nullable(),
  scopes: z.array(AlcanceSchema),
  comment: z.string().nullable(),
  state: z.enum(ESTADOS_DEL_PEDIDO_PARA_SER_PROFESIONAL),
  createdAt: Instante,
  resolvedAt: Instante.nullable(),
  /** Solo NOT_ENABLED: lo que escribió Administración para la cuenta. */
  reason: z.string().nullable(),
  /** DL-218 · el certificado, si el pedido lo lleva. */
  certificate: CertificadoDelPedidoSchema.nullable().optional(),
});
export type PedidoParaSerProfesional = z.infer<typeof PedidoParaSerProfesionalSchema>;
export const PedidoParaSerProfesionalResponseSchema = z.strictObject({ data: PedidoParaSerProfesionalSchema });
export type PedidoParaSerProfesionalResponse = z.infer<typeof PedidoParaSerProfesionalResponseSchema>;

/**
 * API-SPR-06 (DL-218) · la intención de subida del certificado: el tipo y los bytes declarados. Crea un medio pendiente,
 * privado, de finalidad PROFESSIONAL_CERTIFICATE, y devuelve la ruta firmada de subida (API-MED-02), que vence a los 10
 * minutos. Lo pide una cuenta que no es profesional ni administrativa.
 */
export const IntencionDeCertificadoRequestSchema = z.strictObject({
  contentType: TipoDeCertificadoSchema,
  byteSize: z.number().int().positive().max(LIMITES_DE_MEDIO.bytesMaximos),
});
export type IntencionDeCertificadoRequest = z.infer<typeof IntencionDeCertificadoRequestSchema>;
export const IntencionDeCertificadoResponseSchema = z.strictObject({
  data: z.strictObject({
    mediaId: IdOpaco,
    uploadPath: z.string().regex(/^\/media\/uploads\/[A-Za-z0-9._-]+$/),
    method: z.literal('PUT'),
    contentType: TipoDeCertificadoSchema,
    maxBytes: z.number().int().positive(),
    expiresAt: Instante,
  }),
});
export type IntencionDeCertificadoResponse = z.infer<typeof IntencionDeCertificadoResponseSchema>;

/** DL-218 · el código de `details.issues` de un certificado que no se puede citar (ajeno, pendiente, suprimido o de otra finalidad). */
export const ISSUE_DEL_CERTIFICADO = { INVALIDO: 'CERTIFICATE_INVALID' } as const;

/** Lo que el cliente revisa antes de subir un certificado (el servidor repite todo y además mira el contenido). */
export type ProblemaDelCertificado = 'TIPO' | 'TAMANO' | 'VACIO';
export function problemaDelCertificado(archivo: { readonly type: string; readonly size: number }): ProblemaDelCertificado | null {
  if (!TipoDeCertificadoSchema.safeParse(archivo.type).success) return 'TIPO';
  if (archivo.size <= 0) return 'VACIO';
  if (archivo.size > LIMITES_DE_MEDIO.bytesMaximos) return 'TAMANO';
  return null;
}

/**
 * DL-218 · si los bytes son de verdad un PDF, no solo lo que se declaró: la cabecera `%PDF-1.x` o `%PDF-2.x` en el primer
 * kilobyte (la norma la admite ahí) y la marca de fin `%%EOF` en el último. Un PDF se guarda tal cual: esto es lo que se
 * revisa en lugar de decodificarlo.
 */
export function pareceUnPdf(bytes: Uint8Array): boolean {
  if (bytes.length < 16) return false;
  const texto = (desde: number, hasta: number) => String.fromCharCode(...bytes.subarray(Math.max(0, desde), Math.min(bytes.length, hasta)));
  const inicio = texto(0, 1024);
  const corte = inicio.indexOf('%PDF-');
  if (corte < 0 || !/^%PDF-[12]\.\d/.test(inicio.slice(corte))) return false;
  return texto(bytes.length - 1024, bytes.length).includes('%%EOF');
}

/** DL-218 · un área propia del profesional, con su situación: lo que ve en Cuenta, en «Como profesional». */
export const AreaPropiaDelProfesionalSchema = z.strictObject({ scope: AlcanceSchema, situation: SituacionDeAreaSchema });
export type AreaPropiaDelProfesional = z.infer<typeof AreaPropiaDelProfesionalSchema>;

export const MiPedidoParaSerProfesionalResponseSchema = z.strictObject({
  data: z.strictObject({
    /** Si la cuenta ya tiene su perfil profesional (por este pedido o por una incorporación directa). */
    isProfessional: z.boolean(),
    /** El último pedido (uno reemplazado al corregir no cuenta), o `null` si nunca pidió. */
    request: PedidoParaSerProfesionalSchema.nullable(),
    /** DL-218 · si es profesional, sus áreas presentadas con su situación; si no, ninguna. */
    areas: z.array(AreaPropiaDelProfesionalSchema).optional(),
  }),
});
export type MiPedidoParaSerProfesionalResponse = z.infer<typeof MiPedidoParaSerProfesionalResponseSchema>;

// ─── API-SPR-03 a 05 — Administración ────────────────────────────────────────────────────────────

/** Un pedido como lo ve Administración: con la cuenta (su correo de acceso y su estado), para revisarlo y contactarla. */
export const PedidoParaSerProfesionalAdministrativoSchema = PedidoParaSerProfesionalSchema.extend({
  account: z.strictObject({ identityId: IdOpaco, email: z.string().nullable(), accountState: AccountOperationalStateSchema }),
});
export type PedidoParaSerProfesionalAdministrativo = z.infer<typeof PedidoParaSerProfesionalAdministrativoSchema>;

export const ConsultarPedidosParaSerProfesionalRequestSchema = z.strictObject({
  limit: z.number().int().min(1).max(50).optional(),
  cursor: z.string().max(400).optional(),
});
export type ConsultarPedidosParaSerProfesionalRequest = z.infer<typeof ConsultarPedidosParaSerProfesionalRequestSchema>;
export const ListaDePedidosParaSerProfesionalResponseSchema = z.strictObject({ data: z.array(PedidoParaSerProfesionalAdministrativoSchema), page: PaginaSchema });
export type ListaDePedidosParaSerProfesionalResponse = z.infer<typeof ListaDePedidosParaSerProfesionalResponseSchema>;

/** API-SPR-04: lo revisado (Administración lo puede corregir) y dónde se verificó. El correo es el de la cuenta del pedido. */
export const IncorporarDesdePedidoRequestSchema = z.strictObject({
  ...DATOS_PROFESIONALES,
  rationale: z.string().max(2000),
});
export type IncorporarDesdePedidoRequest = z.infer<typeof IncorporarDesdePedidoRequestSchema>;

export const NoHabilitarPedidoRequestSchema = z.strictObject({ reason: z.string().max(2000) });
export type NoHabilitarPedidoRequest = z.infer<typeof NoHabilitarPedidoRequestSchema>;
export const PedidoParaSerProfesionalAdministrativoResponseSchema = z.strictObject({ data: PedidoParaSerProfesionalAdministrativoSchema });
export type PedidoParaSerProfesionalAdministrativoResponse = z.infer<typeof PedidoParaSerProfesionalAdministrativoResponseSchema>;

// ─── Las reglas ──────────────────────────────────────────────────────────────────────────────────

/** El comentario: los renglones se conservan; vacío es `null`. Sin caracteres de control (salvo el salto de línea) ni invisibles. */
function comentarioNormalizado(texto: string | null): { readonly ok: true; readonly valor: string | null } | { readonly ok: false } {
  const t = (texto ?? '').normalize('NFC').replace(/\r\n?/g, '\n').trim();
  if (!t) return { ok: true, valor: null };
  if ([...t].length > LARGO_MAXIMO_DEL_COMENTARIO_DEL_PEDIDO || /[\p{Cf}\p{Co}]|[^\P{Cc}\n\t]/u.test(t)) return { ok: false };
  return { ok: true, valor: t };
}

export type PedidoEvaluado =
  | ({ readonly ok: true; readonly comentario: string | null } & DatosProfesionalesEvaluados)
  | { readonly ok: false; readonly issues: readonly ValidationIssue[] };

/** El pedido de la cuenta: lo profesional con la regla de la incorporación, y el comentario de hasta 1000 caracteres. */
export function evaluarPedidoParaSerProfesional(p: Omit<PedirSerProfesionalRequest, 'replacesRequestId'>): PedidoEvaluado {
  const issues: ValidationIssue[] = [];
  const datos = evaluarDatosProfesionales(p, issues);
  const comentario = comentarioNormalizado(p.comment);
  if (!comentario.ok) issues.push({ code: P.COMENTARIO_LARGO, path: 'comment' });
  if (issues.length > 0 || !datos || !comentario.ok) return { ok: false, issues };
  return { ok: true, ...datos, comentario: comentario.valor };
}

export type IncorporacionDesdePedidoEvaluada =
  | ({ readonly ok: true; readonly fundamento: string } & DatosProfesionalesEvaluados)
  | { readonly ok: false; readonly issues: readonly ValidationIssue[] };

/** Incorporar desde un pedido: lo revisado, con la misma regla, y el fundamento (dónde se verificó). */
export function evaluarIncorporacionDesdePedido(p: IncorporarDesdePedidoRequest): IncorporacionDesdePedidoEvaluada {
  const issues: ValidationIssue[] = [];
  const datos = evaluarDatosProfesionales(p, issues);
  const fundamento = evaluarFundamento(p.rationale, issues);
  if (issues.length > 0 || !datos || !fundamento) return { ok: false, issues };
  return { ok: true, ...datos, fundamento };
}

/** El motivo de «No habilitar»: de 1 a 500 caracteres. `null` si no sirve. */
export function motivoDeNoHabilitar(texto: string): string | null {
  return textoAcotado(texto, LARGO_MAXIMO_DEL_MOTIVO_DE_NO_HABILITAR);
}

/** Lo que pidió la cuenta, como lo carga el formulario: para corregirlo, volver a pedirlo o revisarlo antes de incorporar. */
export function datosDelPedidoParaElFormulario(p: Pick<PedidoParaSerProfesional, 'professionalName' | 'profileType' | 'license' | 'scopes'>): {
  readonly nombre: string;
  readonly sanitario: boolean;
  readonly numero: string;
  readonly jurisdiccion: string;
  readonly areas: PedidoParaSerProfesional['scopes'];
} {
  return {
    nombre: p.professionalName,
    sanitario: p.profileType === 'HEALTH_PROFESSIONAL',
    numero: p.license?.number ?? '',
    jurisdiccion: p.license?.jurisdiction ?? '',
    areas: [...p.scopes],
  };
}

// ─── Los textos ──────────────────────────────────────────────────────────────────────────────────

/**
 * Lo que ve la cuenta en «¿Sos profesional?». Los rótulos del formulario (el nombre profesional, el tipo y la matrícula) y
 * los problemas de lo profesional son los de «Incorporar un profesional» (`COPY_ADMINISTRACION.incorporacion`).
 */
export const COPY_SER_PROFESIONAL = {
  titulo: '¿Sos profesional?',
  /** El título cuando la cuenta ya quedó habilitada: «¿Sos profesional?» ya no corresponde. */
  tituloHabilitado: 'Tu acceso como profesional',
  queEs: 'Pedí el acceso como profesional: Administración verifica tu matrícula o tu formación y te habilita las áreas.',
  abrir: 'Pedir el acceso como profesional',
  nombreAyuda: 'Como te van a ver las personas que acompañes. De 1 a 60 caracteres.',
  areas: 'Áreas que querés operar',
  comentario: 'Comentario (opcional)',
  comentarioAyuda: 'Dónde trabajás, tu formación o un teléfono, si querés. Lo lee solo Administración.',
  enviar: 'Enviar el pedido',
  guardarCorreccion: 'Enviar el pedido corregido',
  enviando: 'Enviando…',
  cancelar: 'Cancelar',
  enviado: 'Listo: tu pedido le llegó a Administración.',
  corregido: 'Listo: Administración ve tu pedido corregido.',
  pendiente: (fecha: string): string => `Pedido enviado el ${fecha} · Administración lo está revisando`,
  habilitado: 'Habilitado',
  habilitadoDetalle: (fecha: string): string => `Administración habilitó tu acceso como profesional el ${fecha}.`,
  /** El website relee los roles (DL-218): no hace falta cerrar la sesión. El enlace está en «Como profesional» y en el menú. */
  espacioListo: 'Tu Espacio profesional ya está disponible, también desde el menú «Cuenta»: no hace falta que vuelvas a entrar.',
  noHabilitado: (motivo: string): string => `No se habilitó: ${motivo}`,
  noHabilitadoEl: (fecha: string): string => `Administración lo revisó el ${fecha}. Podés corregir lo que pediste y volver a pedirlo.`,
  loQuePediste: 'Lo que pediste',
  areasPedidas: 'Áreas',
  sinComentario: 'Sin comentario',
  corregir: 'Corregir el pedido',
  volverAPedir: 'Volver a pedir',
  verSiSeResolvio: 'Ver si ya se resolvió',
  sigueEnRevision: 'Sigue en revisión.',
  noSePudoVer: 'No pudimos ver cómo está tu pedido. Probá de nuevo.',
  problema: {
    COMMENT_TOO_LONG: 'El comentario tiene hasta 1000 caracteres, sin caracteres invisibles.',
  } as Readonly<Record<string, string>>,
  yaEsProfesional: 'Tu cuenta ya es profesional en BE.',
  cambioMientrasTanto: 'Tu pedido cambió mientras tanto (se resolvió o lo corregiste en otra pestaña). Ya ves cómo está ahora.',
  noLeido: 'tu pedido para ser profesional',

  // ─── DL-218: la tarjeta del pedido, el formulario en su página y el certificado ───────────────
  /** La tarjeta del pedido pendiente, arriba del Inicio de la persona y en «Como profesional». */
  tarjeta: 'Tu pedido como profesional',
  loMandaste: (fecha: string): string => `Lo mandaste el ${fecha}`,
  enRevision: 'Administración lo está revisando',
  /** El aviso de «Ver si ya se resolvió» que encuentra el pedido resuelto. */
  seResolvio: 'Tu pedido ya se resolvió: ya ves cómo quedó.',
  /** La página del formulario (`/account/professional`). */
  volverACuenta: 'Volver a Cuenta',
  pasoNombre: 'Cómo te van a ver',
  pasoAreas: 'Qué áreas querés operar',
  areasAyuda: 'Elegí una o más. Administración verifica cada una por separado.',
  queEsElArea: {
    NUTRICION: 'Planes de alimentación, registros de comidas y revisiones.',
    ENTRENAMIENTO: 'Planes de entrenamiento, sesiones y progresión.',
    ANTROPOMETRIA: 'Tomas de medidas y su evolución.',
  } as Readonly<Record<string, string>>,
  pasoVerificacion: 'Con qué te verificamos',
  conMatricula: 'Con mi matrícula',
  conMatriculaAyuda: 'Sos profesional de la salud con matrícula (por ejemplo, licenciada en Nutrición o kinesiólogo).',
  conFormacion: 'Con mi formación',
  conFormacionAyuda: 'Sin matrícula sanitaria: tu título, tu certificación o tu experiencia (por ejemplo, profesor de educación física o antropometrista).',
  matriculaParaNutricion: 'Para Nutrición, Administración verifica la matrícula: elegí «Con mi matrícula» si la tenés.',
  formacionAyuda: 'Contá tu formación en el comentario y, si podés, subí tu título o tu certificación abajo.',
  pasoCertificado: 'Certificado (opcional)',
  certificadoAyuda: 'Un PDF o una foto (JPEG, PNG o WebP) de tu título, tu matrícula o tu certificación, de hasta 10 MB. Lo ve solo Administración.',
  elegirCertificado: 'Elegir el archivo',
  reemplazarCertificado: 'Reemplazar',
  quitarCertificado: 'Quitar',
  verCertificado: 'Ver el certificado',
  subiendoCertificado: 'Subiendo el certificado…',
  certificadoListo: (nombre: string): string => `Listo: «${nombre}» se va con el pedido.`,
  certificadoGuardado: 'Certificado cargado',
  certificadoQuitado: 'El certificado se quita al enviar el pedido.',
  sinCertificado: 'Sin certificado',
  problemaDelCertificado: {
    TIPO: 'El certificado tiene que ser un PDF o una foto en JPEG, PNG o WebP.',
    TAMANO: 'El certificado pesa más de 10 MB: probá con una foto o un PDF más liviano.',
    VACIO: 'El archivo está vacío.',
    SUBIDA: 'No pudimos subir el certificado. Probá de nuevo.',
    CONTENIDO: 'No pudimos leer el archivo como PDF o como imagen. Probá con otro.',
    CERTIFICATE_INVALID: 'El certificado ya no está disponible: elegí el archivo de nuevo.',
    /** El archivo se subió hace más de 24 horas sin pedido y venció; la web lo vuelve a subir al reenviar. */
    CERTIFICADO_VENCIDO: 'El archivo que subiste venció porque pasó más de un día sin enviar el pedido. Tocá «Enviar el pedido» otra vez y lo subimos de nuevo.',
  } as Readonly<Record<string, string>>,
  noSePudoAbrir: 'No pudimos abrir el certificado. Probá de nuevo.',
  pasoComentario: 'Algo más (opcional)',
  /** Lo que dice la página cuando la cuenta ya es profesional. */
  yaHabilitada: 'Tu cuenta ya es profesional en BE: tus áreas están en Cuenta, en «Como profesional».',
} as const;

/** Lo que ve Administración: la tarjeta de «Lo que espera una acción» y la lista de Profesionales. */
export const COPY_PEDIDOS_PARA_SER_PROFESIONAL = {
  titulo: 'Pedidos para ser profesional',
  tarjeta: 'Cuentas que pidieron entrar como profesional',
  queEs: 'Las cuentas que pidieron entrar como profesional desde su cuenta. Antes de incorporar, verificá la matrícula o la formación en el registro que corresponda.',
  vacio: 'No hay pedidos esperando.',
  hayMas: (n: number): string => `Hay más pedidos esperando: acá están los ${n} más antiguos. Al resolverlos, aparecen los que siguen.`,
  noLeida: 'los pedidos para ser profesional',
  pedidoEl: (fecha: string): string => `Pedido el ${fecha}`,
  comentario: 'Comentario',
  correo: 'Correo de la cuenta',
  sinCorreo: 'Sin correo de acceso',
  incorporar: 'Incorporar',
  noHabilitar: 'No habilitar',
  incorporarA: (nombre: string): string => `Incorporar a ${nombre}`,
  incorporarQueEs: 'Revisá lo que pidió y corregilo si hace falta. Al incorporar, el pedido queda resuelto y la cuenta ve su espacio profesional.',
  noHabilitarA: (nombre: string): string => `No habilitar a ${nombre}`,
  motivo: 'Motivo',
  motivoAyuda: 'Lo lee la persona en su cuenta: qué falta o por qué no se habilita. De 1 a 500 caracteres.',
  motivoRequerido: 'Escribí el motivo, de 1 a 500 caracteres.',
  confirmarNoHabilitar: 'No habilitar',
  guardando: 'Guardando…',
  cancelar: 'Cancelar',
  noHabilitado: (nombre: string): string => `El pedido de ${nombre} quedó como no habilitado. La persona ve el motivo en su cuenta.`,
  yaResuelto: 'Este pedido ya se resolvió o la persona lo corrigió. La lista ya muestra cómo está ahora.',
  // DL-218: el certificado, que ve solo Administración.
  certificado: 'Certificado',
  sinCertificado: 'Sin certificado',
  verCertificado: 'Ver el certificado',
  abreEnOtraPestana: '(se abre en una pestaña nueva; la lectura queda registrada)',
  abriendo: 'Abriendo…',
  certificadoNoDisponible: 'No pudimos abrir el certificado: probá de nuevo o actualizá la lista.',
  tipoDeCertificado: (tipo: string, kb = 0): string => `${tipo === 'application/pdf' ? 'PDF' : 'Imagen'} · ${kb.toLocaleString('es-AR')} kB`,
} as const;
