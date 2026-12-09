/**
 * DL-229 — La sesión de la APK se renueva sola mientras se usa (decisión de Dirección del 2026-12-07): pide entrar de nuevo
 * recién después de 7 días sin abrir la app, y nunca se corta en medio de un entrenamiento.
 *
 * **Cuándo renueva.** Al abrir la app (`recuperarSesion` con `renovarAlAbrir`), al volver al frente (como mucho una vez
 * cada 15 minutos) y un rato antes de que venza el token (`ANTICIPO_DE_LA_RENOVACION_MS`). Además, si un pedido vuelve
 * con `SESSION_EXPIRED`, `api.ts` renueva y repite ese pedido con el token nuevo: la pantalla ni se entera.
 *
 * **Qué la termina.** Solo una respuesta definitiva de la API: vencida (7 días sin uso o el tope), revocada o no válida.
 * Una falla de red, un 429 o un 5xx no: la sesión sigue con lo que tiene, y se reintenta más tarde (`ESPERAS_TRAS_UNA_FALLA_MS`).
 * Si el token vence sin red, los pedidos fallan como sin conexión y la sesión sigue ahí: nada se pierde, y apenas vuelva
 * la red se renueva. La APK anterior, que no la conoce, sigue con su sesión de 12 h.
 *
 * **La rotación, sin cerrar la sesión por un reintento.** Cada renovación presenta el secreto vigente y el siguiente, que
 * elige el teléfono. Antes de mandarlo, el siguiente se guarda en el almacenamiento seguro junto con el vigente: si la
 * respuesta se pierde o la app se cierra en el medio, la próxima vez se repite el MISMO par, y la API lo reconoce
 * (idempotente) en lugar de tomarlo por una copia. Si no se puede guardar el siguiente, no se manda. Lo prueba
 * `renovacion-de-sesion.test.ts`.
 *
 * **Un solo camino** (revisión del PR 378). Toda renovación pasa por el renovador, también la de la apertura: con el mismo
 * secreto nunca salen dos pedidos con «siguientes» distintos (la API tomaría el segundo por una copia), y las escrituras
 * de la credencial van de a una, en orden. Lo que le queda a un token se mide con la vigencia que dio el servidor, no con
 * el reloj del teléfono, y entre dos pedidos pasa al menos `SEPARACION_MINIMA_ENTRE_RENOVACIONES_MS`.
 *
 * **El token de la pantalla no cambia.** Las pantallas siguen con el token que recibieron al entrar: `tokenVigente` dice,
 * para cualquier token de esta sesión, cuál es el de ahora, y `api.ts` lo cambia en cada pedido. Así una renovación no
 * vuelve a montar nada ni olvida lo leído.
 *
 * Es lógica pura: el pedido, el almacenamiento, el reloj y el temporizador se inyectan.
 */
import { CODIGOS_DE_SESION_NO_VALIDA, type RenovarSesionResponse, type Resultado } from '@be/domain';
import {
  causaDeLaFalla,
  verificarAcotado,
  type CredencialGuardada,
  type DesenlaceDeLaRenovacion,
  type RespuestaDeVerificacion,
  type TemporizadorDeDemora,
} from './sesion-persistente';

/** Un rato antes de que venza el token, se renueva. */
export const ANTICIPO_DE_LA_RENOVACION_MS = 15 * 60_000;
/** Al volver al frente se renueva como mucho una vez cada tanto: cada renovación ya corre la ventana de 7 días. */
export const ESPERA_MINIMA_AL_VOLVER_MS = 15 * 60_000;
/** Cuánto se espera una renovación en segundo plano (la del inicio usa la espera de la verificación, más larga). */
export const ESPERA_MAXIMA_DE_UNA_RENOVACION_MS = 20_000;
/** Después de una falla pasajera (sin red, 429, 5xx), cuándo se vuelve a intentar: cada vez un poco más, hasta 10 minutos. */
export const ESPERAS_TRAS_UNA_FALLA_MS: readonly number[] = [60_000, 2 * 60_000, 5 * 60_000, 10 * 60_000];

const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** Un secreto de renovación desde 32 bytes al azar: base64url sin relleno, 43 caracteres (como los del servidor). */
export function secretoDesdeBytes(bytes: Uint8Array): string {
  if (bytes.length !== 32) throw new Error('Un secreto de renovación lleva 32 bytes.');
  let texto = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i]! << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    const quedan = Math.min(3, bytes.length - i);
    texto += ALFABETO[(n >> 18) & 63]! + ALFABETO[(n >> 12) & 63]!;
    if (quedan > 1) texto += ALFABETO[(n >> 6) & 63]!;
    if (quedan > 2) texto += ALFABETO[n & 63]!;
  }
  return texto;
}

/** Cuánto vale un token según la API, medido con la hora del servidor; `null` si no se puede saber. */
function vigenciaDe(expiresAt: string, fechaDelServidor: string | null): number | null {
  const v = Date.parse(expiresAt) - (fechaDelServidor ? Date.parse(fechaDelServidor) : Number.NaN);
  return Number.isFinite(v) && v > 0 ? v : null;
}

/**
 * Lo que significa la respuesta de la API a una renovación. `credencial` es la que se usó para pedirla, con su siguiente:
 * si la API la aceptó, el siguiente pasa a ser el vigente.
 */
export function desenlaceDeLaRespuesta(credencial: CredencialGuardada, r: RespuestaDeVerificacion<RenovarSesionResponse>): DesenlaceDeLaRenovacion {
  const renovacion = credencial.renovacion;
  if (r.ok) {
    const { session, actor } = r.datos.data;
    // La API respondió por otra identidad: esa sesión no es la de esta credencial.
    if (actor.identityId !== credencial.identidadId || !renovacion?.siguiente) return { tipo: 'no-valida' };
    const fechaDelServidor = r.fechaDelServidor ?? null;
    return {
      tipo: 'renovada',
      fechaDelServidor,
      credencial: {
        token: session.accessToken,
        identidadId: credencial.identidadId,
        expiresAt: session.expiresAt,
        vigenciaMs: vigenciaDe(session.expiresAt, fechaDelServidor),
        renovacion: { secreto: renovacion.siguiente, renovableHasta: session.renewableUntil, siguiente: null },
      },
    };
  }
  if (r.tipo === 'API' && CODIGOS_DE_SESION_NO_VALIDA.has(r.codigo)) return r.codigo === 'SESSION_EXPIRED' ? { tipo: 'vencida', fechaDelServidor: r.fechaDelServidor ?? null } : { tipo: 'no-valida' };
  return { tipo: 'pasajera', causa: causaDeLaFalla(r), credencial };
}

/**
 * Revisión del PR 378: la API respondió que otra renovación con el mismo secreto acaba de rotar la cadena (dos pedidos a
 * la vez). No revoca: es un conflicto que se resuelve tomando lo que esa otra renovación ya guardó.
 */
const esRenovacionSimultanea = (r: RespuestaDeVerificacion<RenovarSesionResponse>): boolean => !r.ok && r.tipo === 'API' && r.status === 409 && r.codigo === 'RESOURCE_CONFLICT';

/** Lo que la renovación necesita de afuera. */
export interface DependenciasDeLaRenovacion {
  /** API-ACC-02-RENOVACION, con la señal para cortarla si se agota la espera. */
  pedir(secreto: string, siguiente: string, senal: AbortSignal): Promise<Resultado<RenovarSesionResponse>>;
  /** Guarda la credencial entera en el almacenamiento seguro. `false` si no quedó guardada. */
  guardar(credencial: CredencialGuardada): Promise<boolean>;
  /** Un secreto nuevo, con el generador criptográfico del teléfono. */
  nuevoSecreto(): string;
  /** Lee la credencial guardada (para tomar la que dejó otra renovación simultánea); sin esto, no se lee. */
  leer?(): Promise<CredencialGuardada | null>;
  /** Espera `ms` (entre lecturas, tras un conflicto). Por omisión, `setTimeout`; las pruebas pasan una que no espera. */
  esperar?(ms: number): Promise<void>;
}

/** Tras un conflicto, cuántas veces se lee lo guardado esperando lo de la renovación que ganó, y cada cuánto. */
const LECTURAS_TRAS_UN_CONFLICTO = 5;
const ENTRE_LECTURAS_TRAS_UN_CONFLICTO_MS = 1_000;

/**
 * Una renovación, con el protocolo que la hace segura ante un corte: primero se guarda el siguiente secreto (si no se
 * puede, no se manda nada), después se pide, y con la respuesta se guarda la credencial nueva. Si esa última escritura
 * falla, lo guardado sigue con el par anterior, que la API acepta de nuevo sin rotar: nunca se pierde la sesión por eso.
 */
export async function renovarUnaVez(
  credencial: CredencialGuardada,
  deps: DependenciasDeLaRenovacion,
  o: {
    /**
     * Si la sesión de esta credencial sigue siendo la del teléfono (no se cerró ni entró otra cuenta). Con `false` no se
     * manda nada ni se guarda lo que llegue tarde. En el renovador, es la del almacenamiento, no la de quien pidió.
     */
    readonly sigueVigente: () => boolean;
    readonly esperaMaximaMs: number;
    readonly temporizador: TemporizadorDeDemora;
    readonly ahoraMs: () => number;
    readonly yaRepetida?: boolean;
    /**
     * Revisión del PR 378: los secretos que este teléfono ya dejó atrás en esta ejecución (rotados por él, o por otro
     * pedido que ganó con un 409). Nunca sale un pedido desde uno de ellos.
     */
    readonly superados?: Set<string>;
  },
): Promise<DesenlaceDeLaRenovacion> {
  const r = credencial.renovacion;
  if (!r) return { tipo: 'no-valida' };
  // Un secreto que ya quedó atrás no se presenta: se toma lo que haya guardado de nuevo, o se espera al próximo ciclo.
  if (o.superados?.has(r.secreto)) return adoptarLoGuardado(credencial, deps, o);
  let conSiguiente = credencial;
  if (!r.siguiente) {
    conSiguiente = { ...credencial, renovacion: { ...r, siguiente: deps.nuevoSecreto() } };
    if (!o.sigueVigente()) return { tipo: 'pasajera', causa: 'otra', credencial };
    if (!(await deps.guardar(conSiguiente).catch(() => false))) return { tipo: 'pasajera', causa: 'otra', credencial, sinGuardar: true };
  }
  // Si la sesión se cerró mientras se guardaba el par, no se manda nada.
  if (!o.sigueVigente()) return { tipo: 'pasajera', causa: 'otra', credencial: conSiguiente };
  const { secreto, siguiente } = conSiguiente.renovacion!;
  const respuesta = await verificarAcotado<RenovarSesionResponse>({
    verificar: (_token, senal) => deps.pedir(secreto, siguiente!, senal),
    token: '',
    esperaMaximaMs: o.esperaMaximaMs,
    temporizador: o.temporizador,
    ahoraMs: o.ahoraMs,
    sigueVigente: o.sigueVigente,
  });
  if (esRenovacionSimultanea(respuesta)) {
    o.superados?.add(secreto);
    return adoptarLoGuardado(credencial, deps, o);
  }
  const d = desenlaceDeLaRespuesta(conSiguiente, respuesta);
  // El secreto presentado quedó atrás: el siguiente pasa a ser el vigente.
  if (d.tipo === 'renovada') o.superados?.add(secreto);
  // Revisión del PR 378: «renovada», pero con un token que según la hora del servidor ya venció (una API anterior repetía
  // el acceso de la renovación perdida). No sirve para nada: se renueva otra vez, una sola, desde el secreto que acaba de
  // quedar vigente. Esa renovación guarda su propio par antes de mandarlo.
  if (d.tipo === 'renovada' && !o.yaRepetida && o.sigueVigente() && yaVencio(d.credencial.expiresAt, d.fechaDelServidor)) {
    return renovarUnaVez(d.credencial, deps, { ...o, yaRepetida: true });
  }
  // Si mientras tanto se cerró la sesión (o entró otra cuenta), lo que llega tarde no vuelve a dejar la credencial.
  if (d.tipo === 'renovada' && o.sigueVigente()) void deps.guardar(d.credencial).catch(() => false);
  return d;
}

/**
 * Revisión del PR 378: otra renovación del mismo secreto ganó (409), o el secreto en memoria ya quedó atrás. Se lee lo
 * guardado y se adopta la credencial si su secreto no es uno que este teléfono ya dejó atrás (`superados`): ese es el
 * ganador, un sucesor que no conocíamos. Si es uno de ellos (un almacenamiento atrasado) o no hay nada, no se renueva en
 * este ciclo y no sale ningún pedido: el próximo vuelve a leer lo guardado, que para entonces puede tener al ganador.
 */
async function adoptarLoGuardado(credencial: CredencialGuardada, deps: DependenciasDeLaRenovacion, o: Parameters<typeof renovarUnaVez>[2]): Promise<DesenlaceDeLaRenovacion> {
  const esperar = deps.esperar ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const superados = o.superados ?? new Set<string>([credencial.renovacion?.secreto ?? '']);
  for (let i = 0; i < LECTURAS_TRAS_UN_CONFLICTO; i++) {
    const guardada = deps.leer ? await deps.leer().catch(() => null) : null;
    if (guardada?.identidadId === credencial.identidadId && guardada.renovacion && !superados.has(guardada.renovacion.secreto)) {
      return { tipo: 'renovada', credencial: guardada, fechaDelServidor: null };
    }
    await esperar(ENTRE_LECTURAS_TRAS_UN_CONFLICTO_MS);
  }
  return { tipo: 'pasajera', causa: 'otra', credencial };
}
/** Si un token ya venció según la hora del servidor (la cabecera `Date` de la respuesta). Sin ella, no se afirma. */
function yaVencio(expiresAt: string, fechaDelServidor: string | null | undefined): boolean {
  const fin = Date.parse(expiresAt);
  const ahora = fechaDelServidor ? Date.parse(fechaDelServidor) : Number.NaN;
  return Number.isFinite(fin) && Number.isFinite(ahora) && fin <= ahora;
}

/** Por qué se renueva: para decidir el anticipo y para las pruebas. */
export type MotivoDeRenovacion = 'al-volver' | 'antes-de-vencer' | 'vencido' | 'reintento';
/**
 * - `renovada`: hay un token nuevo;
 * - `pasajera`: no se pudo llegar a la API (o respondió un 429 o un 5xx): la sesión sigue igual y se reintenta;
 * - `agotada`: la API ya no la renueva (llegó al tope), pero el token de ahora sigue valiendo y se usa hasta que venza;
 * - `perdida`: la API dijo que la sesión ya no sirve: se vuelve a Iniciar sesión;
 * - `sin-sesion`: no hay una sesión renovable que cuidar.
 */
export type ResultadoDeRenovar = 'renovada' | 'pasajera' | 'agotada' | 'perdida' | 'sin-sesion';
export type MotivoDePerdida = 'sesion-vencida' | 'sesion-no-valida';

/**
 * Revisión del PR 378: entre dos pedidos de renovación pasa al menos esto, salvo que la API haya dicho que el token venció.
 * Así un reloj del teléfono muy adelantado nunca hace renovar sin parar.
 */
export const SEPARACION_MINIMA_ENTRE_RENOVACIONES_MS = 60_000;

/** Las opciones de una renovación al abrir la app (las de `recuperarSesion`). */
type OpcionesDeUnaRenovacion = Parameters<typeof renovarUnaVez>[2];

export interface Renovador {
  /**
   * Empieza a cuidar esta sesión renovable (al entrar, o al recuperarla al abrir la app). `recien`: la credencial acaba de
   * llegar de la API, así su vigencia (medida con la hora del servidor) cuenta desde ahora. `agotada`: la API ya no la
   * renueva (el tope), y se usa hasta que venza su token.
   */
  empezar(credencial: CredencialGuardada, o?: { readonly recien?: boolean; readonly agotada?: boolean }): void;
  /** Deja de cuidarla (entró otra cuenta, o la sesión no es renovable). */
  terminar(): void;
  /** Cerrar sesión: deja de cuidarla y borra la credencial guardada por la misma fila que las escrituras. */
  borrar(): Promise<void>;
  /** El token de ahora para cualquier token de esta sesión; `null` si el token no es de la sesión que se cuida. */
  tokenVigente(token: string): string | null;
  /** La credencial de ahora, con el último token y el secreto vigente. */
  credencial(): CredencialGuardada | null;
  /** Renueva ya. Una sola renovación a la vez: quien llega mientras otra corre, espera esa. */
  renovar(motivo: MotivoDeRenovacion): Promise<ResultadoDeRenovar>;
  /**
   * La renovación al abrir la app (`recuperarSesion`), por el mismo camino que las demás: si ya hay una de ese secreto en
   * curso, se espera esa; si ya se hizo, se devuelve lo que dio. Nunca dos «siguientes» para el mismo secreto.
   */
  renovarAlAbrir(credencial: CredencialGuardada, o: OpcionesDeUnaRenovacion): Promise<DesenlaceDeLaRenovacion>;
  /** Guarda la credencial en el almacenamiento seguro en orden con las de las renovaciones (la de entrar, por ejemplo). */
  guardar(credencial: CredencialGuardada): Promise<boolean>;
  /** La app volvió al frente: renueva si pasó un rato desde la última, o si el token está por vencer. */
  alVolverAlFrente(): void;
  /** El código de sesión de la última respuesta definitiva, para que el pedido que la causó diga lo mismo. */
  codigoDeLaPerdida(): 'SESSION_EXPIRED' | 'SESSION_INVALID' | null;
}

export function crearRenovador(
  deps: DependenciasDeLaRenovacion & {
    readonly temporizador: TemporizadorDeDemora;
    /** El reloj del teléfono (ms): solo si no se sabe la hora del servidor. */
    readonly ahora: () => number;
    /** Un reloj monotónico (ms), para medir la espera de cada pedido y lo que le queda a un token recién llegado. */
    readonly ahoraMs: () => number;
    /** La hora del servidor (ms) estimada en el teléfono, o `null` si todavía no se sabe. */
    readonly horaDelServidor?: () => number | null;
    /** Borra la credencial guardada (al cerrar sesión). */
    readonly borrar: () => Promise<void>;
    /** La API dijo que la sesión ya no sirve: la raíz vuelve a Iniciar sesión con el aviso de ese motivo. */
    readonly alPerder: (motivo: MotivoDePerdida) => void;
  },
): Renovador {
  let estado: { credencial: CredencialGuardada; tokens: Set<string>; fallas: number; agotada: boolean } | null = null;
  let enCurso: Promise<ResultadoDeRenovar> | null = null;
  let cancelarProgramada: (() => void) | null = null;
  let generacion = 0;
  let ultimaPerdida: 'SESSION_EXPIRED' | 'SESSION_INVALID' | null = null;

  // ─── Un solo camino para pedir (revisión del PR 378) ───
  /** Las escrituras de la credencial, de a una y en el orden en que se pidieron: la de entrar nunca pisa a una renovación. */
  let cola: Promise<unknown> = Promise.resolve();
  /**
   * Cambia al borrar la credencial (cerrar sesión): lo que se había encolado antes ya no se escribe, y una renovación en
   * curso no guarda lo que le llegue.
   */
  let delAlmacen = 0;
  function guardarEnOrden(credencial: CredencialGuardada): Promise<boolean> {
    const generacionDelAlmacen = delAlmacen;
    const escritura = cola.then(() => (generacionDelAlmacen === delAlmacen ? deps.guardar(credencial) : false)).catch(() => false);
    cola = escritura;
    return escritura;
  }
  const depsEnOrden: DependenciasDeLaRenovacion = { ...deps, guardar: guardarEnOrden };
  /** La renovación en curso, por el secreto que presenta. */
  let vuelo: { readonly secreto: string; readonly desenlace: Promise<DesenlaceDeLaRenovacion> } | null = null;
  /** La última que salió bien, por el secreto que presentó: quien llegue tarde con ese secreto recibe lo mismo. */
  let ultima: { readonly secreto: string; readonly desenlace: DesenlaceDeLaRenovacion } | null = null;
  /** Cuándo salió el último pedido (reloj monotónico). */
  let ultimoPedido = Number.NEGATIVE_INFINITY;
  /** Los secretos que este teléfono ya dejó atrás en esta ejecución: nunca sale un pedido desde ellos. */
  const superados = new Set<string>();
  /** Cuándo vence cada token que llegó en este proceso, en el reloj monotónico (con la vigencia del servidor). */
  const vencimientos = new Map<string, number>();

  function anotarVencimiento(credencial: CredencialGuardada): void {
    if (credencial.vigenciaMs !== null) vencimientos.set(credencial.token, deps.ahoraMs() + credencial.vigenciaMs);
  }

  /**
   * Revisión del PR 378: el vuelo es del renovador, no de quien lo pidió. Corre hasta el final aunque ese ya no esté (un
   * «Reintentar» no corta sus reintentos) y una rotación exitosa siempre se guarda: la credencial nueva es la buena. Solo
   * cerrar sesión (`borrar`) lo frena. Quien pidió decide con su propia vigencia si usa el resultado.
   */
  function pedir(credencial: CredencialGuardada, o: OpcionesDeUnaRenovacion): Promise<DesenlaceDeLaRenovacion> {
    const secreto = credencial.renovacion?.secreto;
    if (!secreto) return Promise.resolve({ tipo: 'no-valida' });
    if (vuelo?.secreto === secreto) return vuelo.desenlace;
    if (ultima?.secreto === secreto) return Promise.resolve(ultima.desenlace);
    ultimoPedido = deps.ahoraMs();
    const generacionDelAlmacen = delAlmacen;
    const desenlace = renovarUnaVez(credencial, depsEnOrden, { ...o, sigueVigente: () => generacionDelAlmacen === delAlmacen, superados })
      .then((d) => {
        if (d.tipo === 'renovada') {
          ultima = { secreto, desenlace: d };
          if (d.fechaDelServidor !== null) anotarVencimiento(d.credencial);
        }
        return d;
      })
      .finally(() => {
        if (vuelo?.desenlace === desenlace) vuelo = null;
      });
    vuelo = { secreto, desenlace };
    return desenlace;
  }

  const cancelar = () => {
    cancelarProgramada?.();
    cancelarProgramada = null;
  };

  /**
   * Lo que le queda al token de ahora. Revisión del PR 378: nunca contra el reloj del teléfono si se puede evitar (uno
   * adelantado lo da por vencido): con la vigencia que midió el servidor, desde que llegó; si no, con la hora del servidor.
   */
  const restanteDelToken = (): number => {
    if (!estado) return 0;
    const vence = vencimientos.get(estado.credencial.token);
    if (vence !== undefined) return vence - deps.ahoraMs();
    const hora = deps.horaDelServidor?.() ?? null;
    return Date.parse(estado.credencial.expiresAt) - (hora ?? deps.ahora());
  };
  const desdeElUltimoPedido = (): number => deps.ahoraMs() - ultimoPedido;

  /** La API dijo que la sesión ya no sirve: se deja de cuidar y la raíz vuelve a Iniciar sesión, una sola vez. */
  function perder(codigo: 'SESSION_EXPIRED' | 'SESSION_INVALID'): ResultadoDeRenovar {
    ultimaPerdida = codigo;
    terminar();
    deps.alPerder(codigo === 'SESSION_EXPIRED' ? 'sesion-vencida' : 'sesion-no-valida');
    return 'perdida';
  }

  /**
   * La próxima renovación: un rato antes de que venza el token, o tras una falla, la espera que corresponda; nunca antes de
   * la separación mínima desde el último pedido. Agotada (la API ya no la renueva), lo que se programa es el fin: cuando
   * vence el token de ahora.
   */
  function programar(): void {
    cancelar();
    if (!estado) return;
    const agotada = estado.agotada;
    const espera = agotada
      ? Math.max(0, restanteDelToken())
      : Math.max(
          estado.fallas > 0 ? ESPERAS_TRAS_UNA_FALLA_MS[Math.min(estado.fallas - 1, ESPERAS_TRAS_UNA_FALLA_MS.length - 1)]! : restanteDelToken() - ANTICIPO_DE_LA_RENOVACION_MS,
          SEPARACION_MINIMA_ENTRE_RENOVACIONES_MS - desdeElUltimoPedido(),
          0,
        );
    // Un temporizador de más de 24 días no se puede programar; antes de eso, la app se habrá vuelto a abrir.
    cancelarProgramada = deps.temporizador.esperar(Math.min(espera, 2_147_000_000), () => {
      cancelarProgramada = null;
      if (agotada) {
        if (estado && restanteDelToken() <= 0) perder('SESSION_EXPIRED');
        else programar();
        return;
      }
      void renovar(estado && estado.fallas > 0 ? 'reintento' : 'antes-de-vencer');
    });
  }

  function renovar(motivo: MotivoDeRenovacion): Promise<ResultadoDeRenovar> {
    if (!estado) return Promise.resolve('sin-sesion');
    if (estado.agotada) return Promise.resolve(restanteDelToken() > 0 ? 'agotada' : perder('SESSION_EXPIRED'));
    if (enCurso) return enCurso;
    // Salvo que la API haya dicho que el token venció, no se pide de nuevo antes de la separación mínima.
    if (motivo !== 'vencido' && desdeElUltimoPedido() < SEPARACION_MINIMA_ENTRE_RENOVACIONES_MS) {
      programar();
      return Promise.resolve(estado.fallas > 0 ? 'pasajera' : 'renovada');
    }
    const gen = generacion;
    const vigente = () => gen === generacion;
    enCurso = (async (): Promise<ResultadoDeRenovar> => {
      const d = await pedir(estado!.credencial, { sigueVigente: vigente, esperaMaximaMs: ESPERA_MAXIMA_DE_UNA_RENOVACION_MS, temporizador: deps.temporizador, ahoraMs: deps.ahoraMs });
      if (!vigente() || !estado) return 'sin-sesion';
      switch (d.tipo) {
        case 'renovada':
          estado.credencial = d.credencial;
          estado.tokens.add(d.credencial.token);
          estado.fallas = 0;
          programar();
          return 'renovada';
        case 'pasajera':
          // La sesión sigue con lo que tiene; el siguiente secreto, si quedó guardado, se repite en el próximo intento.
          estado.credencial = d.credencial;
          estado.fallas += 1;
          programar();
          return 'pasajera';
        case 'vencida':
          // Llegó al tope (o pasaron 7 días): no se renueva más. Si el token de ahora todavía vale, se usa hasta que
          // venza: un entrenamiento en curso no se corta en el medio.
          if (restanteDelToken() > 0) {
            estado.agotada = true;
            programar();
            return 'agotada';
          }
          return perder('SESSION_EXPIRED');
        case 'no-valida':
          return perder('SESSION_INVALID');
      }
    })().finally(() => {
      if (vigente()) enCurso = null;
    });
    return enCurso;
  }

  /** Deja de cuidar la sesión de ahora (los temporizadores y lo que llegue tarde), sin olvidar lo ya renovado. */
  function detener(): void {
    generacion++;
    cancelar();
    estado = null;
    enCurso = null;
  }

  function terminar(): void {
    detener();
    vuelo = null;
    ultima = null;
    vencimientos.clear();
    superados.clear();
  }

  /**
   * Revisión del PR 378: cerrar sesión. Deja de cuidarla, descarta lo encolado que todavía no se escribió y borra la
   * credencial por la misma fila, después de lo que se estuviera escribiendo: nada la vuelve a dejar guardada.
   */
  function borrar(): Promise<void> {
    delAlmacen++;
    terminar();
    const borrado = cola.then(() => deps.borrar()).catch(() => undefined);
    cola = borrado;
    return borrado;
  }

  return {
    empezar(credencial, o = {}) {
      detener();
      if (!credencial.renovacion) return;
      ultimaPerdida = null;
      // Recién llegada de la API, cuenta como una renovación: no se pide otra enseguida al volver al frente.
      if (o.recien) {
        anotarVencimiento(credencial);
        ultimoPedido = Math.max(ultimoPedido, deps.ahoraMs());
      }
      estado = { credencial, tokens: new Set([credencial.token]), fallas: 0, agotada: o.agotada === true };
      programar();
    },
    terminar,
    borrar,
    tokenVigente: (token) => (estado && estado.tokens.has(token) ? estado.credencial.token : null),
    credencial: () => estado?.credencial ?? null,
    renovar,
    renovarAlAbrir: pedir,
    guardar: guardarEnOrden,
    alVolverAlFrente() {
      if (!estado) return;
      const porVencer = restanteDelToken() <= ANTICIPO_DE_LA_RENOVACION_MS;
      if (porVencer || desdeElUltimoPedido() >= ESPERA_MINIMA_AL_VOLVER_MS) void renovar('al-volver');
    },
    codigoDeLaPerdida: () => ultimaPerdida,
  };
}
