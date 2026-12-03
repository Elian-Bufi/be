/**
 * WP-ADMINISTRACION (DL-155): el cliente HTTP de la consola de Administración del website (API-ADM-01 a 13; desde UF-04 de
 * WP-USO-FINAL, DL-169, también 14 y 15). Va aparte del
 * cliente común (`cliente-http.ts`) a propósito: la sesión administrativa es otra, con otro token y otra cookie, y ninguna
 * pantalla de la consola llama a una operación de profesionales o de personas (ni viceversa).
 * - El Bearer lo guarda quien llama, en memoria. La cookie de reanudación de Administración (HttpOnly, de la API) viaja
 *   solo con las operaciones de la sesión (`conCookies`).
 * - Toda respuesta exitosa se valida contra su schema; un `SECOND_FACTOR_INVALID` trae cuántos intentos le quedan a la
 *   sesión.
 */
import type { CambiarNombreProfesionalRequest, IncorporarProfesionalRequest } from './incorporacion-de-profesionales';
import {
  ListaDePedidosParaSerProfesionalResponseSchema,
  PedidoParaSerProfesionalAdministrativoResponseSchema,
  type ConsultarPedidosParaSerProfesionalRequest,
  type IncorporarDesdePedidoRequest,
  type NoHabilitarPedidoRequest,
} from './pedido-para-ser-profesional';
import { ListaAdministrativaDePedidosDeDerechoResponseSchema, PedidoDeDerechoAdministrativoResponseSchema, type ConsultarPedidosDeDerechoRequest, type ResolverPedidoDeDerechoRequest } from './derechos-del-titular';
import {
  CodigosDeRecuperacionResponseSchema,
  ConfiguracionConfirmadaResponseSchema,
  ConfiguracionDelAutenticadorResponseSchema,
  DecisionRegistradaResponseSchema,
  DetalleDeCodigoInvalidoSchema,
  EstadoDeSesionAdministrativaResponseSchema,
  FichaDeProfesionalResponseSchema,
  HistorialAdministrativoResponseSchema,
  ListaDeProfesionalesResponseSchema,
  CuentasPorAreaResponseSchema,
  SegundoFactorVerificadoResponseSchema,
  SesionAdministrativaResponseSchema,
  type ConsultarProfesionalesRequest,
  type DecidirSobreAreaRequest,
} from './contratos-administracion';
import { ErrorEnvelopeSchema, type EsquemaDeContrato, type SalidaDe, type ValidationIssue } from './contratos';
import { RecuperacionAsistidaResponseSchema, type EmitirRecuperacionAsistidaRequest } from './recuperacion-de-acceso';
import { DetalleDeIncidenciaResponseSchema, ListaAdministrativaDeIncidenciasResponseSchema, type CambiarEstadoDeIncidenciaRequest, type ConsultarIncidenciasRequest } from './incidencias';
import { SegundoFactorRestablecidoResponseSchema, type RestablecerSegundoFactorRequest } from './segundo-factor-del-profesional';
import type { Alcance } from './alcance';
import {
  ListaDePlantillasDeBeParaAdministrarResponseSchema,
  PlantillaDeBeParaAdministrarResponseSchema,
  type ConsultarPlantillasDeBeRequest,
  type CrearPlantillaDeBeRequest,
  type VersionarPlantillaDeBeRequest,
} from './contratos-plantillas-de-be';
import {
  EjercicioDeAdministracionResponseSchema,
  ListaDeEjerciciosDeTodosResponseSchema,
  type CambiarEjercicioDeTodosRequest,
  type ConsultarEjerciciosDeTodosRequest,
  type CrearEjercicioDeTodosRequest,
  type DisponibilidadDeEjercicioDeTodosRequest,
  type ImagenDeEjercicioDeTodosRequest,
  type IntencionDeImagenDeEjercicioDeTodosRequest,
} from './contratos-ejercicios-de-administracion';
import { AccesoAMedioResponseSchema, IntencionDeSubidaResponseSchema } from './contratos-medios';
import { FotosDePerfilResponseSchema } from './contratos-foto-de-perfil';
import {
  AlimentoDelCanonResponseSchema,
  AlimentoParaRevisarResponseSchema,
  ListaDeParecidosResponseSchema,
  type ConsultarParecidosRequest,
  type SumarAlCanonRequest,
  ListaDeAlimentosParaRevisarResponseSchema,
  ListaDeVerificadosResponseSchema,
  type BuscarVerificadosRequest,
  type ConsultarAlimentosParaRevisarRequest,
  type DecidirSobreAlimentoRequest,
} from './contratos-alimentos';
import {
  AlimentoDeBeAdministradoResponseSchema,
  ListaDelCatalogoDeAlimentosResponseSchema,
  type CambiarAlimentoDeBeRequest,
  type ConsultarCatalogoDeAlimentosRequest,
  type CrearAlimentoDeBeRequest,
  type DisponibilidadDeAlimentoDeBeRequest,
} from './contratos-catalogo-de-alimentos';
import {
  ListaDePropuestasParaRevisarResponseSchema,
  PropuestaParaRevisarResponseSchema,
  type ConsultarPropuestasAlRecetarioRequest,
  type DecidirPropuestaRequest,
  ListaDelRecetarioAdministradoResponseSchema,
  RecetaDelRecetarioAdministradaResponseSchema,
  type ConsultarRecetarioAdministradoRequest,
  type CrearRecetaDelRecetarioRequest,
  type DisponibilidadDeRecetaRequest,
  type FotoDeRecetaDelRecetarioRequest,
  type IntencionDeFotoDelRecetarioRequest,
  type QuitarFotoDeRecetaDelRecetarioRequest,
  type VersionarRecetaDelRecetarioRequest,
} from './contratos-recetario';
import { CalculoDeRecetaResponseSchema, type CalcularRecetaRequest } from './contratos-recetas';

export type ResultadoAdministrativo<T> =
  | { readonly ok: true; readonly datos: T }
  | {
      readonly ok: false;
      readonly tipo: 'API';
      readonly status: number;
      readonly codigo: string;
      readonly issues: readonly ValidationIssue[];
      /** Con `SECOND_FACTOR_INVALID` o `INCORPORATION_CODE_INVALID`: cuántos intentos le quedan a la sesión. */
      readonly intentosRestantes?: number;
    }
  | { readonly ok: false; readonly tipo: 'RED' };

/** Los códigos que significan que la sesión administrativa ya no sirve: hay que volver a entrar. */
export const CODIGOS_DE_SESION_ADMINISTRATIVA_NO_VALIDA: ReadonlySet<string> = new Set(['AUTHENTICATION_REQUIRED', 'SESSION_INVALID', 'SESSION_EXPIRED', 'SESSION_REVOKED', 'ACTION_FORBIDDEN']);

const leerJson = (texto: string): unknown => {
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
};

export function crearClienteAdministrativo(opciones: { readonly baseUrl: string; readonly fetch?: typeof fetch }) {
  const hacerFetch = opciones.fetch ?? ((...args: Parameters<typeof fetch>) => fetch(...args));

  async function llamar<S extends EsquemaDeContrato | null>(
    metodo: 'GET' | 'POST' | 'DELETE',
    ruta: string,
    extra: { token?: string; cuerpo?: unknown; claveDeIdempotencia?: string; esquema: S; conCookies?: boolean },
  ): Promise<ResultadoAdministrativo<S extends EsquemaDeContrato ? SalidaDe<S> : null>> {
    const encabezados: Record<string, string> = { Accept: 'application/json', 'X-BE-Surface': 'WEB' };
    if (extra.cuerpo !== undefined) encabezados['Content-Type'] = 'application/json';
    if (extra.token) encabezados.Authorization = `Bearer ${extra.token}`;
    if (extra.claveDeIdempotencia) encabezados['Idempotency-Key'] = extra.claveDeIdempotencia;
    let respuesta: Response;
    try {
      respuesta = await hacerFetch(`${opciones.baseUrl}${ruta}`, {
        method: metodo,
        headers: encabezados,
        body: extra.cuerpo === undefined ? undefined : JSON.stringify(extra.cuerpo),
        credentials: extra.conCookies ? 'include' : 'omit',
        cache: 'no-store',
      });
    } catch {
      return { ok: false, tipo: 'RED' };
    }
    const texto = await respuesta.text().catch(() => '');
    const json = texto ? leerJson(texto) : null;
    if (!respuesta.ok) {
      const error = ErrorEnvelopeSchema.safeParse(json);
      if (!error.success) return { ok: false, tipo: 'API', status: respuesta.status, codigo: 'RESPUESTA_NO_RECONOCIDA', issues: [] };
      const issues = (error.data.error.details as { issues?: ValidationIssue[] } | undefined)?.issues ?? [];
      const intentos = error.data.error.code === 'SECOND_FACTOR_INVALID' || error.data.error.code === 'INCORPORATION_CODE_INVALID' ? DetalleDeCodigoInvalidoSchema.safeParse(error.data.error.details) : null;
      return { ok: false, tipo: 'API', status: respuesta.status, codigo: error.data.error.code, issues, ...(intentos?.success ? { intentosRestantes: intentos.data.attemptsRemaining } : {}) };
    }
    if (extra.esquema === null) return { ok: true, datos: null as never };
    const datos = extra.esquema.safeParse(json);
    if (!datos.success) return { ok: false, tipo: 'API', status: respuesta.status, codigo: 'RESPUESTA_NO_RECONOCIDA', issues: [] };
    return { ok: true, datos: datos.data as never };
  }

  return {
    /** API-ADM-01 — el primer factor. Abre la sesión y su cookie de reanudación. */
    iniciarSesion(correo: string, contrasena: string) {
      return llamar('POST', '/admin/auth/sessions', { cuerpo: { identifier: correo, credential: contrasena }, esquema: SesionAdministrativaResponseSchema, conCookies: true });
    },
    /** API-ADM-02 — reanudar con la cookie, después de recargar. */
    reanudarSesion() {
      return llamar('POST', '/admin/auth/sessions/resume', { esquema: SesionAdministrativaResponseSchema, conCookies: true });
    },
    /** API-ADM-03 — cerrar la sesión y borrar la cookie. */
    cerrarSesion(token: string) {
      return llamar('DELETE', '/admin/auth/sessions/current', { token, esquema: null, conCookies: true });
    },
    /** API-ADM-04 — el estado de la propia sesión. */
    estadoDeLaSesion(token: string) {
      return llamar('GET', '/admin/auth/sessions/current', { token, esquema: EstadoDeSesionAdministrativaResponseSchema });
    },
    /** API-ADM-05 — el código del autenticador. */
    verificarCodigo(token: string, codigo: string) {
      return llamar('POST', '/admin/auth/sessions/current/second-factor', { token, cuerpo: { code: codigo }, esquema: SegundoFactorVerificadoResponseSchema });
    },
    /** API-ADM-06 — un código de recuperación. */
    usarCodigoDeRecuperacion(token: string, codigo: string) {
      return llamar('POST', '/admin/auth/sessions/current/recovery-code', { token, cuerpo: { recoveryCode: codigo }, esquema: SegundoFactorVerificadoResponseSchema });
    },
    /** API-ADM-07 — empezar la configuración: con el código de incorporación o, para reemplazar, con la contraseña. */
    iniciarConfiguracion(token: string, con: { readonly codigoDeIncorporacion: string } | { readonly contrasena: string }) {
      const cuerpo = 'codigoDeIncorporacion' in con ? { incorporationCode: con.codigoDeIncorporacion } : { credential: con.contrasena };
      return llamar('POST', '/admin/auth/second-factor/enrollment', { token, cuerpo, esquema: ConfiguracionDelAutenticadorResponseSchema });
    },
    /** API-ADM-08 — confirmar con un código del autenticador nuevo. */
    confirmarConfiguracion(token: string, codigo: string) {
      return llamar('POST', '/admin/auth/second-factor/enrollment/confirm', { token, cuerpo: { code: codigo }, esquema: ConfiguracionConfirmadaResponseSchema });
    },
    /** API-ADM-09 — códigos de recuperación nuevos, con la contraseña. */
    regenerarCodigos(token: string, contrasena: string) {
      return llamar('POST', '/admin/auth/recovery-codes', { token, cuerpo: { credential: contrasena }, esquema: CodigosDeRecuperacionResponseSchema });
    },
    /** API-ADM-10 — la lista de profesionales; la búsqueda viaja en el cuerpo. */
    consultarProfesionales(token: string, consulta: ConsultarProfesionalesRequest) {
      return llamar('POST', '/admin/professionals/query', { token, cuerpo: consulta, esquema: ListaDeProfesionalesResponseSchema });
    },
    /** API-ADM-20 — cuántas personas y cuántos profesionales hay en cada área (DL-222). */
    cuentasPorArea(token: string) {
      return llamar('GET', '/admin/scope-totals', { token, esquema: CuentasPorAreaResponseSchema });
    },
    /** API-ADM-11 — la ficha de un profesional. */
    fichaDeProfesional(token: string, profesionalId: string) {
      return llamar('GET', `/admin/professionals/${encodeURIComponent(profesionalId)}`, { token, esquema: FichaDeProfesionalResponseSchema });
    },
    /** API-ADM-12 — el historial administrativo, de a páginas. */
    historialDeProfesional(token: string, profesionalId: string, filtro: { readonly cursor?: string; readonly limit?: number; readonly scope?: Alcance } = {}) {
      const q = new URLSearchParams();
      if (filtro.cursor) q.set('cursor', filtro.cursor);
      if (filtro.limit) q.set('limit', String(filtro.limit));
      if (filtro.scope) q.set('scope', filtro.scope);
      const s = q.toString();
      return llamar('GET', `/admin/professionals/${encodeURIComponent(profesionalId)}/history${s ? `?${s}` : ''}`, { token, esquema: HistorialAdministrativoResponseSchema });
    },
    /** API-ADM-13 — una decisión sobre un área, con su clave de idempotencia (la misma en cada reintento del mismo intento). */
    decidir(token: string, profesionalId: string, alcance: Alcance, pedido: DecidirSobreAreaRequest, claveDeIdempotencia: string) {
      return llamar('POST', `/admin/professionals/${encodeURIComponent(profesionalId)}/scopes/${alcance}/decisions`, {
        token,
        cuerpo: pedido,
        claveDeIdempotencia,
        esquema: DecisionRegistradaResponseSchema,
      });
    },
    /** API-ADM-14 — incorporar a un profesional real (UF-04, DL-169), con su clave de idempotencia. */
    incorporarProfesional(token: string, pedido: IncorporarProfesionalRequest, claveDeIdempotencia: string) {
      return llamar('POST', '/admin/professionals', { token, cuerpo: pedido, claveDeIdempotencia, esquema: FichaDeProfesionalResponseSchema });
    },
    /** API-ADM-15 — cambiar el nombre profesional (UF-D7), contra el que se vio, con su clave de idempotencia. */
    cambiarNombreProfesional(token: string, profesionalId: string, pedido: CambiarNombreProfesionalRequest, claveDeIdempotencia: string) {
      return llamar('POST', `/admin/professionals/${encodeURIComponent(profesionalId)}/name`, { token, cuerpo: pedido, claveDeIdempotencia, esquema: FichaDeProfesionalResponseSchema });
    },
    /** API-FPF-04 — las fotos de perfil de profesionales o de quienes pidieron serlo, para la ficha y las listas (DL-219). */
    fotosDePerfil(token: string, identidades: readonly string[]) {
      return llamar('GET', `/admin/profile-photos?identityIds=${identidades.map(encodeURIComponent).join(',')}`, { token, esquema: FotosDePerfilResponseSchema });
    },
    /** API-SPR-03 — los pedidos para ser profesional que esperan, del más viejo al más nuevo (DL-210). */
    pedidosParaSerProfesional(token: string, consulta: ConsultarPedidosParaSerProfesionalRequest) {
      return llamar('POST', '/admin/professional-access-requests/query', { token, cuerpo: consulta, esquema: ListaDePedidosParaSerProfesionalResponseSchema });
    },
    /** API-SPR-04 — incorporar desde un pedido, con lo revisado y dónde se verificó; con su clave de idempotencia (DL-210). */
    incorporarDesdePedido(token: string, pedidoId: string, pedido: IncorporarDesdePedidoRequest, claveDeIdempotencia: string) {
      return llamar('POST', `/admin/professional-access-requests/${encodeURIComponent(pedidoId)}/incorporation`, { token, cuerpo: pedido, claveDeIdempotencia, esquema: FichaDeProfesionalResponseSchema });
    },
    /** API-SPR-05 — no habilitar un pedido, con el motivo que lee la cuenta; con su clave de idempotencia (DL-210). */
    noHabilitarPedido(token: string, pedidoId: string, pedido: NoHabilitarPedidoRequest, claveDeIdempotencia: string) {
      return llamar('POST', `/admin/professional-access-requests/${encodeURIComponent(pedidoId)}/rejection`, { token, cuerpo: pedido, claveDeIdempotencia, esquema: PedidoParaSerProfesionalAdministrativoResponseSchema });
    },
    /** API-SPR-07 — la ruta de lectura firmada del certificado de un pedido (DL-218); la lectura queda registrada. */
    accesoAlCertificadoDelPedido(token: string, pedidoId: string) {
      return llamar('POST', `/admin/professional-access-requests/${encodeURIComponent(pedidoId)}/certificate/access`, { token, cuerpo: {}, esquema: AccesoAMedioResponseSchema });
    },
    /** API-ADM-16 — los pedidos de derechos de las personas (UF-06, DL-169). */
    pedidosDeDerechos(token: string, consulta: ConsultarPedidosDeDerechoRequest) {
      return llamar('POST', '/admin/data-rights-requests/query', { token, cuerpo: consulta, esquema: ListaAdministrativaDePedidosDeDerechoResponseSchema });
    },
    /** API-INC-03 — las incidencias, con los filtros de estado y categoría (RF-068, DL-172). */
    incidencias(token: string, consulta: ConsultarIncidenciasRequest) {
      return llamar('POST', '/admin/incidents/query', { token, cuerpo: consulta, esquema: ListaAdministrativaDeIncidenciasResponseSchema });
    },
    /** API-INC-04 — el detalle de una incidencia, con su historia. */
    incidencia(token: string, incidenciaId: string) {
      return llamar('GET', `/admin/incidents/${encodeURIComponent(incidenciaId)}`, { token, esquema: DetalleDeIncidenciaResponseSchema });
    },
    /** API-INC-05 — cambiar el estado de una incidencia con su motivo, contra la versión vista, con su clave de idempotencia. */
    cambiarEstadoDeIncidencia(token: string, incidenciaId: string, pedido: CambiarEstadoDeIncidenciaRequest, claveDeIdempotencia: string) {
      return llamar('POST', `/admin/incidents/${encodeURIComponent(incidenciaId)}/updates`, { token, cuerpo: pedido, claveDeIdempotencia, esquema: DetalleDeIncidenciaResponseSchema });
    },
    /** API-ADM-17 — resolver un pedido, con su clave de idempotencia. */
    resolverPedidoDeDerecho(token: string, pedidoId: string, pedido: ResolverPedidoDeDerechoRequest, claveDeIdempotencia: string) {
      return llamar('POST', `/admin/data-rights-requests/${encodeURIComponent(pedidoId)}/resolution`, { token, cuerpo: pedido, claveDeIdempotencia, esquema: PedidoDeDerechoAdministrativoResponseSchema });
    },
    /**
     * API-ADM-18 — la recuperación asistida (UF-03, UF-D9): el código de un solo uso para la persona, con el fundamento.
     * Sin clave de idempotencia: cada pedido emite un código nuevo y anula el anterior.
     */
    emitirRecuperacionAsistida(token: string, pedido: EmitirRecuperacionAsistidaRequest) {
      return llamar('POST', '/admin/access-recoveries', { token, cuerpo: pedido, esquema: RecuperacionAsistidaResponseSchema });
    },
    /** API-ADM-19 — restablecer el segundo factor de un profesional (UF-T56), con el fundamento. */
    restablecerSegundoFactor(token: string, pedido: RestablecerSegundoFactorRequest) {
      return llamar('POST', '/admin/professional-second-factor-resets', { token, cuerpo: pedido, esquema: SegundoFactorRestablecidoResponseSchema });
    },
    /** API-ALI-05 — los alimentos cargados a mano para revisar (DL-180, NUA-04): el nombre y los valores, nada más. */
    alimentosParaRevisar(token: string, consulta: ConsultarAlimentosParaRevisarRequest) {
      return llamar('POST', '/admin/foods/query', { token, cuerpo: consulta, esquema: ListaDeAlimentosParaRevisarResponseSchema });
    },
    /** API-ALI-06 — certificar, marcar como equivalente o quitar lo decidido, contra la versión vista, con su clave de idempotencia. */
    decidirSobreAlimento(token: string, alimentoId: string, pedido: DecidirSobreAlimentoRequest, claveDeIdempotencia: string) {
      return llamar('POST', `/admin/foods/${encodeURIComponent(alimentoId)}/decisions`, { token, cuerpo: pedido, claveDeIdempotencia, esquema: AlimentoParaRevisarResponseSchema });
    },
    /** API-ALI-08 — las cargas a mano agrupadas por nombre parecido, con cuántos profesionales cargaron algo así. */
    alimentosParecidos(token: string, consulta: ConsultarParecidosRequest) {
      return llamar('POST', '/admin/foods/similar/query', { token, cuerpo: consulta, esquema: ListaDeParecidosResponseSchema });
    },
    /** API-ALI-09 — sumar al canon: un alimento verificado, con su fuente; con su clave de idempotencia. */
    sumarAlCanon(token: string, pedido: SumarAlCanonRequest, claveDeIdempotencia: string) {
      return llamar('POST', '/admin/foods/canon', { token, cuerpo: pedido, claveDeIdempotencia, esquema: AlimentoDelCanonResponseSchema });
    },
    /** API-ALI-07 — los verificados de la tabla oficial y del canon, para elegir el equivalente. */
    buscarVerificados(token: string, consulta: BuscarVerificadosRequest) {
      return llamar('POST', '/admin/foods/verified/query', { token, cuerpo: consulta, esquema: ListaDeVerificadosResponseSchema });
    },
    // ─── DL-215 · el catálogo de alimentos de BE (API-ALI-10 a 14) ─────────────────────────────────────────────
    /** API-ALI-10 — el catálogo de alimentos de BE, con la búsqueda y los filtros en el cuerpo. */
    catalogoDeAlimentos(token: string, consulta: ConsultarCatalogoDeAlimentosRequest) {
      return llamar('POST', '/admin/food-catalog/query', { token, cuerpo: consulta, esquema: ListaDelCatalogoDeAlimentosResponseSchema });
    },
    /** API-ALI-11 — un alimento del catálogo de BE, con su historia y lo que lo usa. */
    alimentoDeBe(token: string, catalogItemId: string) {
      return llamar('GET', `/admin/food-catalog/${encodeURIComponent(catalogItemId)}`, { token, esquema: AlimentoDeBeAdministradoResponseSchema });
    },
    /** API-ALI-12 — dar de alta un alimento en el canon, con su clave de idempotencia. */
    crearAlimentoDeBe(token: string, pedido: CrearAlimentoDeBeRequest, claveDeIdempotencia: string) {
      return llamar('POST', '/admin/food-catalog', { token, cuerpo: pedido, claveDeIdempotencia, esquema: AlimentoDeBeAdministradoResponseSchema });
    },
    /** API-ALI-13 — cambiar un alimento contra la versión que se vio, con su clave de idempotencia. */
    cambiarAlimentoDeBe(token: string, catalogItemId: string, pedido: CambiarAlimentoDeBeRequest, claveDeIdempotencia: string) {
      return llamar('POST', `/admin/food-catalog/${encodeURIComponent(catalogItemId)}/changes`, { token, cuerpo: pedido, claveDeIdempotencia, esquema: AlimentoDeBeAdministradoResponseSchema });
    },
    /** API-ALI-14 — dar de baja o volver a dar de alta un alimento, con su clave de idempotencia. */
    disponibilidadDeAlimentoDeBe(token: string, catalogItemId: string, pedido: DisponibilidadDeAlimentoDeBeRequest, claveDeIdempotencia: string) {
      return llamar('POST', `/admin/food-catalog/${encodeURIComponent(catalogItemId)}/availability`, { token, cuerpo: pedido, claveDeIdempotencia, esquema: AlimentoDeBeAdministradoResponseSchema });
    },
    /** API-RCT-04 — las propuestas al Recetario de BE, con su autor, la receta y las parecidas (DL-191). */
    propuestasAlRecetario(token: string, consulta: ConsultarPropuestasAlRecetarioRequest) {
      return llamar('POST', '/admin/recipe-proposals/query', { token, cuerpo: consulta, esquema: ListaDePropuestasParaRevisarResponseSchema });
    },
    /** API-RCT-05 — sumar o no sumar una propuesta, una sola vez, con su clave de idempotencia (DL-191). */
    decidirPropuesta(token: string, propuestaId: string, pedido: DecidirPropuestaRequest, claveDeIdempotencia: string) {
      return llamar('POST', `/admin/recipe-proposals/${encodeURIComponent(propuestaId)}/decisions`, { token, cuerpo: pedido, claveDeIdempotencia, esquema: PropuestaParaRevisarResponseSchema });
    },
    /** API-TPB-03 — las Plantillas de BE de Entrenamiento, con su estado y su historia (DL-199). */
    plantillasDeBe(token: string, consulta: ConsultarPlantillasDeBeRequest = {}) {
      return llamar('POST', '/admin/training-templates/query', { token, cuerpo: consulta, esquema: ListaDePlantillasDeBeParaAdministrarResponseSchema });
    },
    /** API-TPB-04 — ofrecer o retirar una Plantilla de BE, con su clave de idempotencia (DL-199). */
    decidirSobrePlantillaDeBe(token: string, clave: string, pedido: { decision: 'PUBLISH' | 'WITHDRAW'; reason?: string | null }, claveDeIdempotencia: string) {
      return llamar('POST', `/admin/training-templates/${encodeURIComponent(clave)}/decisions`, { token, cuerpo: pedido, claveDeIdempotencia, esquema: PlantillaDeBeParaAdministrarResponseSchema });
    },
    /** API-TPB-05 — dar de alta una Plantilla de BE, con su clave de idempotencia (DL-212). */
    crearPlantillaDeBe(token: string, pedido: CrearPlantillaDeBeRequest, claveDeIdempotencia: string) {
      return llamar('POST', '/admin/training-templates', { token, cuerpo: pedido, claveDeIdempotencia, esquema: PlantillaDeBeParaAdministrarResponseSchema });
    },
    /** API-TPB-06 — una versión nueva del contenido, contra la versión vista (DL-212). */
    versionarPlantillaDeBe(token: string, clave: string, pedido: VersionarPlantillaDeBeRequest, claveDeIdempotencia: string) {
      return llamar('POST', `/admin/training-templates/${encodeURIComponent(clave)}/versions`, { token, cuerpo: pedido, claveDeIdempotencia, esquema: PlantillaDeBeParaAdministrarResponseSchema });
    },
    /** API-CEJ-01 — el catálogo de ejercicios de todos, con la búsqueda y el filtro en el cuerpo (DL-207). */
    ejerciciosDeTodos(token: string, pedido: ConsultarEjerciciosDeTodosRequest) {
      return llamar('POST', '/admin/exercises/query', { token, cuerpo: pedido, esquema: ListaDeEjerciciosDeTodosResponseSchema });
    },
    /** API-CEJ-02 — un ejercicio del catálogo de todos, con su versión de hoy (DL-207). */
    ejercicioDeTodos(token: string, exerciseId: string) {
      return llamar('GET', `/admin/exercises/${encodeURIComponent(exerciseId)}`, { token, esquema: EjercicioDeAdministracionResponseSchema });
    },
    /** API-CEJ-03 — dar de alta un ejercicio, con su clave de idempotencia (DL-207). */
    crearEjercicioDeTodos(token: string, pedido: CrearEjercicioDeTodosRequest, claveDeIdempotencia: string) {
      return llamar('POST', '/admin/exercises', { token, cuerpo: pedido, claveDeIdempotencia, esquema: EjercicioDeAdministracionResponseSchema });
    },
    /** API-CEJ-04 — cambiar un ejercicio contra la versión que se vio (DL-207). */
    cambiarEjercicioDeTodos(token: string, exerciseId: string, pedido: CambiarEjercicioDeTodosRequest, claveDeIdempotencia: string) {
      return llamar('POST', `/admin/exercises/${encodeURIComponent(exerciseId)}/changes`, { token, cuerpo: pedido, claveDeIdempotencia, esquema: EjercicioDeAdministracionResponseSchema });
    },
    /** API-CEJ-05 — dar de baja o volver a dar de alta un ejercicio (DL-207). */
    disponibilidadDeEjercicioDeTodos(token: string, exerciseId: string, pedido: DisponibilidadDeEjercicioDeTodosRequest, claveDeIdempotencia: string) {
      return llamar('POST', `/admin/exercises/${encodeURIComponent(exerciseId)}/availability`, { token, cuerpo: pedido, claveDeIdempotencia, esquema: EjercicioDeAdministracionResponseSchema });
    },
    /** API-CEJ-06 — la intención de subir la imagen de un ejercicio de todos; los bytes van por API-MED-02 (DL-207). */
    intencionDeImagenDeEjercicioDeTodos(token: string, exerciseId: string, pedido: IntencionDeImagenDeEjercicioDeTodosRequest, claveDeIdempotencia: string) {
      return llamar('POST', `/admin/exercises/${encodeURIComponent(exerciseId)}/image-upload-intents`, { token, cuerpo: pedido, claveDeIdempotencia, esquema: IntencionDeSubidaResponseSchema });
    },
    /** API-CEJ-07 — asociar la imagen subida o retirarla (DL-207). */
    imagenDeEjercicioDeTodos(token: string, exerciseId: string, pedido: ImagenDeEjercicioDeTodosRequest, claveDeIdempotencia: string) {
      return llamar('POST', `/admin/exercises/${encodeURIComponent(exerciseId)}/image`, { token, cuerpo: pedido, claveDeIdempotencia, esquema: EjercicioDeAdministracionResponseSchema });
    },
    // ─── El ABM del Recetario de BE (pedido de Dirección del 2026-12-01) ─────────────────────────────────────────
    /** API-RCT-06 — las recetas del Recetario de BE, disponibles o dadas de baja, con la búsqueda en el cuerpo. */
    recetario(token: string, consulta: ConsultarRecetarioAdministradoRequest) {
      return llamar('POST', '/admin/recipe-book/query', { token, cuerpo: consulta, esquema: ListaDelRecetarioAdministradoResponseSchema });
    },
    /** API-RCT-07 — una receta nueva del recetario, con su clave de idempotencia. */
    crearRecetaDelRecetario(token: string, pedido: CrearRecetaDelRecetarioRequest, claveDeIdempotencia: string) {
      return llamar('POST', '/admin/recipe-book', { token, cuerpo: pedido, claveDeIdempotencia, esquema: RecetaDelRecetarioAdministradaResponseSchema });
    },
    /** API-RCT-08 — una versión nueva, contra la versión vista, con su clave de idempotencia. */
    versionarRecetaDelRecetario(token: string, recetaId: string, pedido: VersionarRecetaDelRecetarioRequest, claveDeIdempotencia: string) {
      return llamar('POST', `/admin/recipe-book/${encodeURIComponent(recetaId)}/versions`, { token, cuerpo: pedido, claveDeIdempotencia, esquema: RecetaDelRecetarioAdministradaResponseSchema });
    },
    /** API-RCT-09 — cargar o cambiar la foto, contra la versión vista, con su clave de idempotencia. */
    fotoDeRecetaDelRecetario(token: string, recetaId: string, pedido: FotoDeRecetaDelRecetarioRequest, claveDeIdempotencia: string) {
      return llamar('POST', `/admin/recipe-book/${encodeURIComponent(recetaId)}/image`, { token, cuerpo: pedido, claveDeIdempotencia, esquema: RecetaDelRecetarioAdministradaResponseSchema });
    },
    /** API-RCT-10 — dar de baja o volver a dar de alta, contra la versión vista, con su clave de idempotencia. */
    disponibilidadDeRecetaDelRecetario(token: string, recetaId: string, pedido: DisponibilidadDeRecetaRequest, claveDeIdempotencia: string) {
      return llamar('POST', `/admin/recipe-book/${encodeURIComponent(recetaId)}/availability`, { token, cuerpo: pedido, claveDeIdempotencia, esquema: RecetaDelRecetarioAdministradaResponseSchema });
    },
    /** API-RCT-11 — la intención de subida de la foto; los bytes van a la ruta firmada (API-MED-02). */
    intencionDeFotoDelRecetario(token: string, pedido: IntencionDeFotoDelRecetarioRequest, claveDeIdempotencia: string) {
      return llamar('POST', '/admin/recipe-book/image-upload-intents', { token, cuerpo: pedido, claveDeIdempotencia, esquema: IntencionDeSubidaResponseSchema });
    },
    /** API-RCT-12 — el cálculo sin guardar, mientras se edita. */
    calcularRecetaDelRecetario(token: string, pedido: CalcularRecetaRequest) {
      return llamar('POST', '/admin/recipe-book/calculations', { token, cuerpo: pedido, esquema: CalculoDeRecetaResponseSchema });
    },
    /** API-RCT-13 — quitar la foto, contra la versión vista, con su clave de idempotencia (DL-212). */
    quitarFotoDeRecetaDelRecetario(token: string, recetaId: string, pedido: QuitarFotoDeRecetaDelRecetarioRequest, claveDeIdempotencia: string) {
      return llamar('POST', `/admin/recipe-book/${encodeURIComponent(recetaId)}/image/removal`, { token, cuerpo: pedido, claveDeIdempotencia, esquema: RecetaDelRecetarioAdministradaResponseSchema });
    },
  };
}

export type ClienteAdministrativo = ReturnType<typeof crearClienteAdministrativo>;
