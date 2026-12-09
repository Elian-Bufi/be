/**
 * La sesión guardada en el teléfono (DL-012, decisión de Dirección del 2026-10-03).
 *
 * **Qué se guarda.** El token que entregó la API al iniciar sesión, con la identidad, su vencimiento (`expiresAt`) y
 * cuánto duraba la sesión, para poder decirlo si vence. Nada más:
 * - ni la contraseña;
 * - ni datos de salud;
 * - ni la pantalla en la que se estaba.
 * Va al almacenamiento seguro de la plataforma (`almacen-seguro.ts`; en Android, cifrado con una clave del Keystore),
 * nunca a un almacenamiento plano. Este módulo no importa ningún almacenamiento: recibe uno, y así se prueba sin
 * teléfono.
 *
 * **Un token guardado no es una sesión autorizada.** Al abrir la app se verifica con la API (API-ACC-05, `/me`) antes de
 * mostrar nada protegido:
 * - la API lo acepta: la sesión sigue, con la vigencia que la API informa en ese momento;
 * - la API dice que venció (`SESSION_EXPIRED`): se borra, y se va a Iniciar sesión con el aviso de vencimiento;
 * - la API dice que no sirve (revocada o inválida), o la identidad no coincide: se borra, y se va a Iniciar sesión;
 * - sin red, con un 429, un 5xx o cualquier otra falla, no se borra. La app dice que no pudo verificarla y deja
 *   reintentar.
 * No hay renovación: la sesión vence cuando la API dice, como siempre (12 h desde que se inició).
 *
 * **Las causas se distinguen** (WP-ENTRENAMIENTO-SERIES §7.6; encargo del 2026-10-06, §8): sin conexión (el pedido
 * falló sin respuesta), tiempo agotado (la API no respondió dentro de la espera máxima), servicio no disponible (un 5xx o
 * un 429 que siguió después de reintentar) y otra respuesta. Solo la credencial inválida vuelve a Iniciar sesión.
 *
 * **Esperar, agotar y fallar son tres cosas** (precierre del 2026-10-06, §5): a los 5 s (`UMBRAL_DE_DEMORA_MS`) la
 * pantalla dice que está tardando y que sigue esperando el mismo pedido, sin ofrecer otro; la espera llega hasta
 * `ESPERA_MAXIMA_DE_VERIFICACION_MS`, que alcanza para que la API de prueba termine de arrancar. «Reintentar» aparece
 * recién con el tiempo agotado o con un error, cuando ya no queda ningún pedido en curso: nunca hay dos a la vez.
 *
 * **Operaciones en fila.** Las operaciones sobre el almacén se hacen de a una, y cada pedido nuevo deja sin efecto a los
 * anteriores que todavía no empezaron. Así una escritura lenta no puede volver a dejar el token después de un cierre de
 * sesión o de un cambio de cuenta: el estado final es siempre el del último pedido.
 *
 * **DL-229 · la sesión renovable** (decisión de Dirección del 2026-12-07). Si la API la dio renovable, la credencial
 * guarda además el secreto de renovación vigente, hasta cuándo se puede presentar y, mientras una renovación no se sabe
 * si llegó, el siguiente que se propuso (`renovacion`). Va al mismo almacenamiento seguro, nunca a uno plano. Al abrir
 * la app, una credencial renovable no se verifica con `/me`: se renueva (`renovar`, de `renovacion-de-sesion.ts`), y eso
 * también la verifica. Las mismas reglas: solo una respuesta definitiva de la API la borra; la red, un 429 o un 5xx no.
 */
import { CODIGOS_DE_SESION_NO_VALIDA, type MeResponse, type Resultado } from '@be/domain';
import type { Sesion } from './sesion-en-memoria';

/** Lo mínimo que se le pide a un almacenamiento seguro. */
export interface AlmacenSeguro {
  leer(clave: string): Promise<string | null>;
  guardar(clave: string, valor: string): Promise<void>;
  borrar(clave: string): Promise<void>;
}

/** La clave de la credencial en el almacén (solo letras, números, puntos y guiones, como pide la plataforma). */
export const CLAVE_DE_LA_SESION = 'be.sesion';

/** El aviso de una credencial que la API rechazó sin decir que venció. */
export const AVISO_DE_SESION_NO_VALIDA = 'La sesión ya no es válida. Iniciá sesión para continuar.';

/**
 * DL-229: lo que hace falta para renovar la sesión. El secreto es de 256 bits en base64url; la API guarda solo su huella.
 */
export interface RenovacionGuardada {
  /** El secreto vigente: el último que la API aceptó. */
  readonly secreto: string;
  /** Hasta cuándo se lo puede presentar, según la API (7 días sin usar la app, sin pasar el tope). */
  readonly renovableHasta: string;
  /**
   * El siguiente que se propuso en una renovación cuya respuesta todavía no llegó (o se perdió). Se repite el mismo par
   * hasta saberlo: así un reintento nunca parece una copia. `null` sin renovación pendiente.
   */
  readonly siguiente: string | null;
}

export interface CredencialGuardada {
  readonly token: string;
  readonly identidadId: string;
  /** El vencimiento que informó la API al iniciar la sesión. */
  readonly expiresAt: string;
  /** Cuánto duraba la sesión según la API, para el aviso de vencimiento; `null` si no se supo. */
  readonly vigenciaMs: number | null;
  /** DL-229: la sesión es renovable. Ausente: la de siempre, que vence a las 12 h. */
  readonly renovacion?: RenovacionGuardada;
}

const VERSION = 1;

/** La forma de un secreto de renovación (`SecretoDeRenovacionSchema` del dominio). */
const FORMA_DEL_SECRETO = /^[A-Za-z0-9_-]{43}$/;

export function serializarCredencial(c: CredencialGuardada): string {
  return JSON.stringify({ v: VERSION, token: c.token, identidadId: c.identidadId, expiresAt: c.expiresAt, vigenciaMs: c.vigenciaMs, ...(c.renovacion ? { renovacion: c.renovacion } : {}) });
}

/** La renovación guardada, o `null` si no tiene la forma esperada: sin ella, la sesión es la de siempre. */
function leerRenovacion(v: unknown): RenovacionGuardada | null {
  if (!v || typeof v !== 'object') return null;
  const r = v as Record<string, unknown>;
  if (typeof r.secreto !== 'string' || !FORMA_DEL_SECRETO.test(r.secreto)) return null;
  if (typeof r.renovableHasta !== 'string' || !Number.isFinite(Date.parse(r.renovableHasta))) return null;
  if (r.siguiente !== null && (typeof r.siguiente !== 'string' || !FORMA_DEL_SECRETO.test(r.siguiente))) return null;
  return { secreto: r.secreto, renovableHasta: r.renovableHasta, siguiente: r.siguiente };
}

/** La credencial guardada, o `null` si no hay nada o lo que hay no tiene la forma esperada. */
export function leerCredencial(texto: string | null): CredencialGuardada | null {
  if (texto === null) return null;
  try {
    const o = JSON.parse(texto) as Record<string, unknown>;
    const vigenciaValida = o.vigenciaMs === null || (typeof o.vigenciaMs === 'number' && Number.isFinite(o.vigenciaMs) && o.vigenciaMs > 0);
    if (o.v !== VERSION || typeof o.token !== 'string' || o.token === '' || typeof o.identidadId !== 'string' || o.identidadId === '') return null;
    if (typeof o.expiresAt !== 'string' || !Number.isFinite(Date.parse(o.expiresAt)) || !vigenciaValida) return null;
    const renovacion = o.renovacion === undefined ? null : leerRenovacion(o.renovacion);
    // Una renovación con otra forma no se usa a medias: sin ella, la credencial sigue valiendo como la de siempre.
    return { token: o.token, identidadId: o.identidadId, expiresAt: o.expiresAt, vigenciaMs: o.vigenciaMs as number | null, ...(renovacion ? { renovacion } : {}) };
  } catch {
    return null;
  }
}

export type LecturaDeCredencial = { readonly tipo: 'ninguna' } | { readonly tipo: 'credencial'; readonly credencial: CredencialGuardada } | { readonly tipo: 'error' };

export interface GuardaDeSesion {
  /** Guarda la credencial. Devuelve si quedó guardada y sigue siendo la última pedida. */
  guardar(credencial: CredencialGuardada): Promise<boolean>;
  /** Borra la credencial. Devuelve si se pudo borrar. */
  borrar(): Promise<boolean>;
  /** Lee la credencial. Si el almacén no responde a tiempo o falla, devuelve `error`: la app no se queda esperando. */
  leer(): Promise<LecturaDeCredencial>;
  /** Si la sesión de este token quedó guardada en el teléfono: `true`, `false`, o `null` si todavía no se sabe. */
  recordada(token: string): boolean | null;
}

export function crearGuardaDeSesion(almacen: AlmacenSeguro, opciones: { readonly esperaMaximaDeLecturaMs?: number } = {}): GuardaDeSesion {
  const espera = opciones.esperaMaximaDeLecturaMs ?? 4000;
  let cola: Promise<unknown> = Promise.resolve();
  let ultimoPedido = 0;
  let estado: { readonly token: string; readonly guardada: boolean | null } | null = null;

  function enFila<T>(operacion: () => Promise<T>): Promise<T> {
    const resultado = cola.then(operacion);
    cola = resultado.catch(() => undefined);
    return resultado;
  }

  return {
    guardar(credencial) {
      const pedido = ++ultimoPedido;
      estado = { token: credencial.token, guardada: null };
      return enFila(async () => {
        // Si antes de su turno se pidió otra cosa (un borrado, otra cuenta), esta escritura ya no corresponde.
        if (pedido !== ultimoPedido) return false;
        try {
          await almacen.guardar(CLAVE_DE_LA_SESION, serializarCredencial(credencial));
        } catch {
          if (estado?.token === credencial.token) estado = { token: credencial.token, guardada: false };
          return false;
        }
        // Si mientras escribía se pidió un borrado, la fila lo hace a continuación: el estado final es el último pedido.
        const vigente = pedido === ultimoPedido;
        if (vigente) estado = { token: credencial.token, guardada: true };
        return vigente;
      });
    },
    borrar() {
      ++ultimoPedido;
      estado = null;
      return enFila(async () => {
        try {
          await almacen.borrar(CLAVE_DE_LA_SESION);
          return true;
        } catch {
          return false;
        }
      });
    },
    leer() {
      return enFila(async () => {
        let texto: string | null;
        try {
          texto = await conEspera(almacen.leer(CLAVE_DE_LA_SESION), espera);
        } catch {
          return { tipo: 'error' } as const;
        }
        const credencial = leerCredencial(texto);
        if (credencial) {
          estado = { token: credencial.token, guardada: true };
          return { tipo: 'credencial', credencial } as const;
        }
        // Algo que no es una credencial válida no sirve para nada: se borra, sin esperar.
        if (texto !== null) void almacen.borrar(CLAVE_DE_LA_SESION).catch(() => undefined);
        return { tipo: 'ninguna' } as const;
      });
    },
    recordada(token) {
      return estado?.token === token ? estado.guardada : null;
    },
  };
}

function conEspera<T>(promesa: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolver, rechazar) => {
    const reloj = setTimeout(() => rechazar(new Error('El almacenamiento seguro no respondió a tiempo.')), ms);
    promesa.then(
      (valor) => {
        clearTimeout(reloj);
        resolver(valor);
      },
      (error: unknown) => {
        clearTimeout(reloj);
        rechazar(error);
      },
    );
  });
}

export type Recuperacion =
  /** No hay credencial guardada, o no se pudo leer: la app arranca en la bienvenida. */
  | { readonly tipo: 'ninguna' }
  /**
   * La API aceptó la credencial: la sesión sigue. DL-229: `agotada`, la sesión renovable llegó al tope y ya no se renueva,
   * pero su último token todavía vale (se usa hasta que vence).
   */
  | { readonly tipo: 'recuperada'; readonly sesion: Sesion; readonly credencial: CredencialGuardada; readonly agotada?: boolean }
  /** La API dijo que venció: se borró. El aviso lo arma la raíz con `avisoDeVencimiento` y esta vigencia. */
  | { readonly tipo: 'vencida'; readonly vigenciaMs: number | null }
  /** La API la rechazó, o la identidad no coincide: se borró. */
  | { readonly tipo: 'no-valida'; readonly aviso: string }
  /**
   * No se pudo verificar (red, tiempo agotado, 429, 5xx u otra falla): sigue guardada y se puede reintentar. `causa` dice
   * cuál; `sinConexion` es lo mismo que `causa === 'sin-conexion'`.
   */
  | { readonly tipo: 'sin-verificar'; readonly credencial: CredencialGuardada; readonly sinConexion: boolean; readonly causa: CausaDeLaFalla };

/**
 * Por qué no se pudo verificar la credencial:
 * - `sin-conexion`: el pedido falló sin respuesta;
 * - `tiempo-agotado`: la API no respondió dentro de la espera máxima (`ESPERA_MAXIMA_DE_VERIFICACION_MS`);
 * - `servicio-no-disponible`: un 5xx o un 429 que siguió después de reintentar dentro de la espera;
 * - `otra`: cualquier otra respuesta que no prueba que la sesión no sirva (un 403, una respuesta que no se reconoce).
 * Ninguna borra la credencial.
 */
export type CausaDeLaFalla = 'sin-conexion' | 'tiempo-agotado' | 'servicio-no-disponible' | 'otra';

/** A los 5 s de comprobar, la pantalla dice que está tardando más de lo habitual. El pedido sigue. */
export const UMBRAL_DE_DEMORA_MS = 5_000;
/**
 * Cuánto se espera, como mucho, la verificación de la credencial al abrir la app (precierre del 2026-10-06, §5).
 * La API de prueba duerme cuando no se usa. Despertarla llevó 23 s en el primer despliegue (`docs/DESPLIEGUE.md`) y 43 s el
 * 2026-10-06 (EVIDENCIA/ENTRENAMIENTO-SERIES/resultados/10); Render dice que tarda alrededor de un minuto. Con el tope
 * anterior de 10 s, la app se rendía antes de que la API terminara de arrancar y el «Reintentar» lanzaba un segundo
 * pedido encima del primero. Ahora un mismo pedido se espera hasta 75 s: una demora de 25 a 60 s termina bien, sin que la
 * persona haga nada.
 */
export const ESPERA_MAXIMA_DE_VERIFICACION_MS = 75_000;
/**
 * Entre un 5xx o un 429 y el reintento automático, siempre de a un pedido y dentro de la espera máxima: un servicio que
 * está arrancando puede responder un error antes de quedar listo.
 */
export const ESPERAS_ENTRE_REINTENTOS_MS: readonly number[] = [2_000, 4_000, 8_000, 15_000];

/** Lo que vuelve de la verificación: la respuesta de la API, o el tope cumplido sin respuesta. */
export const TIEMPO_AGOTADO = { ok: false, tipo: 'TIEMPO_AGOTADO' } as const;
/** DL-229: la misma espera acotada sirve para `/me` y para la renovación; `T` es la respuesta que se espera. */
export type RespuestaDeVerificacion<T = MeResponse> = Resultado<T> | typeof TIEMPO_AGOTADO;

/** La causa de una falla que no invalida la credencial. */
export function causaDeLaFalla(r: Exclude<RespuestaDeVerificacion<unknown>, { readonly ok: true }>): CausaDeLaFalla {
  if (r.tipo === 'TIEMPO_AGOTADO') return 'tiempo-agotado';
  if (r.tipo === 'RED') return 'sin-conexion';
  if (r.status === 429 || r.status >= 500) return 'servicio-no-disponible';
  return 'otra';
}

/** Un temporizador inyectable: espera `ms` y llama; devuelve cómo cancelarlo. */
export interface TemporizadorDeDemora {
  esperar(ms: number, alCumplirse: () => void): () => void;
}

/**
 * Avisa una vez cuando una comprobación pasa el umbral de demora. `reiniciar` vuelve a contar (un reintento) y `parar`
 * lo cancela (llegó la respuesta). Con el temporizador inyectado, se prueba sin esperas reales.
 */
export function crearVigiaDeDemora(temporizador: TemporizadorDeDemora, alTardar: () => void, umbralMs = UMBRAL_DE_DEMORA_MS): { reiniciar(): void; parar(): void } {
  let cancelar: (() => void) | null = null;
  const parar = () => {
    cancelar?.();
    cancelar = null;
  };
  return {
    reiniciar() {
      parar();
      cancelar = temporizador.esperar(umbralMs, () => {
        cancelar = null;
        alTardar();
      });
    },
    parar,
  };
}

/**
 * La sesión en memoria a partir de lo que la API dice ahora. Le queda `expiresAt` menos la hora del servidor de esta
 * respuesta. La vigencia total, la del aviso, es la que se midió al iniciarla. Los relojes arrancan como si la sesión
 * hubiera empezado hace (total − restante), así `restanteMs` y `quizasVencida` siguen valiendo sin cambios.
 */
export function sesionRecuperada(credencial: CredencialGuardada, expiresAt: string, fechaDelServidor: string | null, ahoraMonotono: number, ahoraReloj: number): Sesion {
  const expira = Date.parse(expiresAt);
  const restante = expira - (fechaDelServidor ? Date.parse(fechaDelServidor) : Number.NaN);
  const total = credencial.vigenciaMs;
  if (total !== null && Number.isFinite(restante) && restante > 0 && restante <= total) {
    const transcurrido = total - restante;
    return { token: credencial.token, identidadId: credencial.identidadId, vigenciaMs: total, inicioMonotono: ahoraMonotono - transcurrido, inicioReloj: ahoraReloj - transcurrido, expiraEnReloj: expira };
  }
  // Sin la hora del servidor, o con valores que no cierran, se compara `expiresAt` con el reloj del teléfono, y el aviso
  // no dice cuánto duraba (como en `crearSesion`).
  return { token: credencial.token, identidadId: credencial.identidadId, vigenciaMs: null, inicioMonotono: ahoraMonotono, inicioReloj: ahoraReloj, expiraEnReloj: expira };
}

/** Lo que significa la respuesta de la API (o el tope cumplido) para una credencial guardada. */
export function decidirRecuperacion(credencial: CredencialGuardada, r: RespuestaDeVerificacion, ahoraMonotono: number, ahoraReloj: number): Exclude<Recuperacion, { tipo: 'ninguna' }> {
  if (r.ok) {
    if (r.datos.data.identityId !== credencial.identidadId) return { tipo: 'no-valida', aviso: AVISO_DE_SESION_NO_VALIDA };
    return { tipo: 'recuperada', credencial, sesion: sesionRecuperada(credencial, r.datos.data.session.expiresAt, r.fechaDelServidor ?? null, ahoraMonotono, ahoraReloj) };
  }
  if (r.tipo === 'API' && CODIGOS_DE_SESION_NO_VALIDA.has(r.codigo)) {
    return r.codigo === 'SESSION_EXPIRED' ? { tipo: 'vencida', vigenciaMs: credencial.vigenciaMs } : { tipo: 'no-valida', aviso: AVISO_DE_SESION_NO_VALIDA };
  }
  // Ni la red, ni el tiempo agotado, ni un 429 o un 5xx, ni un 403 prueban que la sesión no sirva: no se borra nada.
  const causa = causaDeLaFalla(r);
  return { tipo: 'sin-verificar', credencial, sinConexion: causa === 'sin-conexion', causa };
}

/** La verificación de la API: recibe la señal con la que se corta el pedido si se agota la espera. */
export type VerificarCredencial<T = MeResponse> = (token: string, senal: AbortSignal) => Promise<Resultado<T>>;

/**
 * DL-229: lo que da la renovación de una credencial renovable al abrir la app (`renovarUnaVez`, en
 * `renovacion-de-sesion.ts`). `pasajera` trae la credencial como quedó guardada (con el siguiente secreto que se propuso),
 * para reintentar con el mismo par.
 */
export type DesenlaceDeLaRenovacion =
  | { readonly tipo: 'renovada'; readonly credencial: CredencialGuardada; readonly fechaDelServidor: string | null }
  /** La API ya no la renueva (7 días sin uso o el tope). `fechaDelServidor`: la hora de esa respuesta, si llegó. */
  | { readonly tipo: 'vencida'; readonly fechaDelServidor?: string | null }
  | { readonly tipo: 'no-valida' }
  /** `sinGuardar`: no se pudo guardar el siguiente secreto, así que no se pidió nada. */
  | { readonly tipo: 'pasajera'; readonly causa: CausaDeLaFalla; readonly credencial: CredencialGuardada; readonly sinGuardar?: boolean };

export type RenovarCredencial = (
  credencial: CredencialGuardada,
  o: { readonly sigueVigente: () => boolean; readonly esperaMaximaMs: number; readonly temporizador: TemporizadorDeDemora; readonly ahoraMs: () => number },
) => Promise<DesenlaceDeLaRenovacion>;

/**
 * DL-229: la sesión en memoria de una credencial renovable recién renovada. No vence en el teléfono (`renovable`): la
 * vigencia se guarda solo para decir cuánto vale cada token.
 */
export function sesionRenovada(credencial: CredencialGuardada, fechaDelServidor: string | null, ahoraMonotono: number, ahoraReloj: number): Sesion {
  const expira = Date.parse(credencial.expiresAt);
  const vigencia = expira - (fechaDelServidor ? Date.parse(fechaDelServidor) : Number.NaN);
  const vigenciaMs = Number.isFinite(vigencia) && vigencia > 0 ? vigencia : null;
  return { token: credencial.token, identidadId: credencial.identidadId, vigenciaMs, inicioMonotono: ahoraMonotono, inicioReloj: ahoraReloj, expiraEnReloj: expira, renovable: true };
}

/** El temporizador por omisión, el de la plataforma. */
const TEMPORIZADOR_REAL: TemporizadorDeDemora = {
  esperar(ms, alCumplirse) {
    const t = setTimeout(alCumplirse, ms);
    return () => clearTimeout(t);
  },
};

/**
 * Al abrir la app: lee la credencial guardada y la verifica con la API antes de mostrar nada protegido. Borra la que la
 * API rechaza y conserva la que no se pudo verificar. Con `credencial`, reintenta sin volver a leer.
 *
 * Si mientras tanto la persona eligió otra cosa (`sigueVigente()` da `false`), devuelve `null` y no toca nada: una
 * respuesta tardía no restaura una sesión.
 *
 * La verificación es acotada (`verificarAcotado`): un solo pedido a la vez, esperado hasta
 * `ESPERA_MAXIMA_DE_VERIFICACION_MS`; un 5xx o un 429 se reintenta solo, de a uno, mientras quede tiempo. Sin respuesta
 * en la espera, el pedido se corta y la causa es «tiempo agotado», distinta de la falta de red: la credencial queda y se
 * puede reintentar. El borrado queda en la fila sin frenar la decisión, y la fila conserva el orden.
 */
export async function recuperarSesion(o: {
  readonly guarda: GuardaDeSesion;
  readonly verificar: VerificarCredencial;
  /** DL-229: cómo se renueva una credencial renovable. Sin esto, también esa se verifica con `/me`. */
  readonly renovar?: RenovarCredencial;
  readonly credencial?: CredencialGuardada;
  readonly ahora: () => { readonly monotono: number; readonly reloj: number };
  readonly sigueVigente: () => boolean;
  readonly esperaMaximaDeVerificacionMs?: number;
  readonly temporizador?: TemporizadorDeDemora;
  /** Un reloj monotónico en milisegundos, para medir la espera. Por omisión, `performance.now()`. */
  readonly ahoraMs?: () => number;
}): Promise<Recuperacion | null> {
  let credencial = o.credencial ?? null;
  if (!credencial) {
    const leida = await o.guarda.leer();
    if (!o.sigueVigente()) return null;
    if (leida.tipo !== 'credencial') return { tipo: 'ninguna' };
    credencial = leida.credencial;
  }
  // DL-229: una credencial renovable se renueva al abrir la app, y eso también la verifica.
  if (credencial.renovacion && o.renovar) {
    const d = await o.renovar(credencial, {
      sigueVigente: o.sigueVigente,
      esperaMaximaMs: o.esperaMaximaDeVerificacionMs ?? ESPERA_MAXIMA_DE_VERIFICACION_MS,
      temporizador: o.temporizador ?? TEMPORIZADOR_REAL,
      ahoraMs: o.ahoraMs ?? (() => performance.now()),
    });
    if (!o.sigueVigente()) return null;
    const { monotono, reloj } = o.ahora();
    switch (d.tipo) {
      case 'renovada':
        return { tipo: 'recuperada', credencial: d.credencial, sesion: sesionRenovada(d.credencial, d.fechaDelServidor, monotono, reloj) };
      case 'vencida':
        // Revisión del PR 378: pasado el tope ya no se renueva, pero el último token vale sus 12 h. Si según la hora del
        // servidor todavía no venció, la sesión sigue con él («agotada»): no se corta un entrenamiento al abrir la app.
        if (d.fechaDelServidor && Date.parse(credencial.expiresAt) > Date.parse(d.fechaDelServidor)) {
          return { tipo: 'recuperada', credencial, sesion: sesionRenovada(credencial, d.fechaDelServidor, monotono, reloj), agotada: true };
        }
        void o.guarda.borrar();
        return { tipo: 'vencida', vigenciaMs: null };
      case 'no-valida':
        void o.guarda.borrar();
        return { tipo: 'no-valida', aviso: AVISO_DE_SESION_NO_VALIDA };
      case 'pasajera':
        // Revisión del PR 378: si no se pudo guardar el siguiente secreto (el almacenamiento seguro falló), no se pidió
        // nada: se verifica con `/me`, como una sesión sin renovación, y la renovación se reintenta después.
        if (!d.sinGuardar) return { tipo: 'sin-verificar', credencial: d.credencial, sinConexion: d.causa === 'sin-conexion', causa: d.causa };
        credencial = d.credencial;
        break;
    }
  }
  const r = await verificarAcotado({
    verificar: o.verificar,
    token: credencial.token,
    esperaMaximaMs: o.esperaMaximaDeVerificacionMs ?? ESPERA_MAXIMA_DE_VERIFICACION_MS,
    temporizador: o.temporizador ?? TEMPORIZADOR_REAL,
    ahoraMs: o.ahoraMs ?? (() => performance.now()),
    sigueVigente: o.sigueVigente,
  });
  if (!o.sigueVigente()) return null;
  const { monotono, reloj } = o.ahora();
  const decision = decidirRecuperacion(credencial, r, monotono, reloj);
  if (decision.tipo === 'vencida' || decision.tipo === 'no-valida') void o.guarda.borrar();
  // Una credencial renovable verificada con `/me` sigue siendo renovable: la cuida el renovador.
  if (decision.tipo === 'recuperada' && credencial.renovacion) return { ...decision, sesion: { ...decision.sesion, renovable: true } };
  return decision;
}

/** Un 5xx o un 429: el servicio puede estar arrancando, y vale reintentar dentro de la espera. */
const esPasajero = (r: RespuestaDeVerificacion<unknown>): boolean => !r.ok && r.tipo === 'API' && (r.status >= 500 || r.status === 429);

/**
 * La verificación acotada (precierre del 2026-10-06, §5): llega a buen término con una API que tarda en despertar, y
 * nunca deja dos pedidos superpuestos.
 * - **Un pedido a la vez.** Se espera hasta lo que quede de la espera máxima. Si no responde, se corta con su señal
 *   (`AbortController`) y el resultado es `TIEMPO_AGOTADO`.
 * - **Un 5xx o un 429** se reintenta solo, después de `ESPERAS_ENTRE_REINTENTOS_MS`, si todavía entra en la espera. Si
 *   no entra, queda esa respuesta: «servicio no disponible».
 * - **Sin red** (el pedido falla sin respuesta) o cualquier otra respuesta: se devuelve enseguida. Sin red, esperar no
 *   arregla nada, y la pantalla lo dice.
 * - Si la persona eligió otra cosa (`sigueVigente`), se deja de reintentar.
 * DL-229: la renovación usa la misma espera; repetir el mismo pedido de renovación es idempotente.
 */
export async function verificarAcotado<T = MeResponse>(o: {
  readonly verificar: VerificarCredencial<T>;
  readonly token: string;
  readonly esperaMaximaMs: number;
  readonly temporizador: TemporizadorDeDemora;
  readonly ahoraMs: () => number;
  readonly sigueVigente: () => boolean;
}): Promise<RespuestaDeVerificacion<T>> {
  const limite = o.ahoraMs() + o.esperaMaximaMs;
  for (let intento = 0; ; intento++) {
    const restante = limite - o.ahoraMs();
    if (restante <= 0) return TIEMPO_AGOTADO;
    const r = await unPedido(o.verificar, o.token, restante, o.temporizador);
    if (!esPasajero(r) || !o.sigueVigente()) return r;
    const pausa = ESPERAS_ENTRE_REINTENTOS_MS[Math.min(intento, ESPERAS_ENTRE_REINTENTOS_MS.length - 1)]!;
    if (o.ahoraMs() + pausa >= limite) return r;
    await new Promise<void>((listo) => o.temporizador.esperar(pausa, listo));
    if (!o.sigueVigente()) return r;
  }
}

/** Un solo pedido, con su tope: si no responde a tiempo, se corta y es `TIEMPO_AGOTADO`; si falla sin respuesta, `RED`. */
function unPedido<T>(verificar: VerificarCredencial<T>, token: string, ms: number, temporizador: TemporizadorDeDemora): Promise<RespuestaDeVerificacion<T>> {
  const controlador = new AbortController();
  return new Promise((resolver) => {
    let terminado = false;
    const terminar = (r: RespuestaDeVerificacion<T>) => {
      if (terminado) return;
      terminado = true;
      cancelar();
      resolver(r);
    };
    const cancelar = temporizador.esperar(ms, () => {
      controlador.abort();
      terminar(TIEMPO_AGOTADO);
    });
    let pedido: Promise<Resultado<T>>;
    try {
      pedido = verificar(token, controlador.signal);
    } catch {
      return terminar({ ok: false, tipo: 'RED' });
    }
    pedido.then(terminar, () => terminar({ ok: false, tipo: 'RED' }));
  });
}
