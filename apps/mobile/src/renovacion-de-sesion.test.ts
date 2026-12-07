import { describe, expect, test } from '@jest/globals';
import type { RenovarSesionResponse, Resultado } from '@be/domain';
import { ANTICIPO_DE_LA_RENOVACION_MS, crearRenovador, desenlaceDeLaRespuesta, ESPERA_MINIMA_AL_VOLVER_MS, ESPERAS_TRAS_UNA_FALLA_MS, renovarUnaVez, secretoDesdeBytes, type DependenciasDeLaRenovacion } from './renovacion-de-sesion';
import { crearGuardaDeSesion, leerCredencial, recuperarSesion, serializarCredencial, type AlmacenSeguro, type CredencialGuardada, type TemporizadorDeDemora } from './sesion-persistente';
import { avisoDeVencimiento, quizasVencida, restanteMs } from './sesion-en-memoria';

/**
 * DL-229 · la sesión renovable de la APK, sin teléfono: la rotación con el siguiente secreto guardado antes de mandarlo,
 * un reintento con el mismo par, lo que termina la sesión (solo una respuesta definitiva de la API) y lo que no (la red,
 * un 429, un 5xx), la renovación antes de vencer y al volver al frente, y el token vigente para las pantallas.
 */
const HORA = 3_600_000;
const T0 = Date.parse('2026-12-07T10:00:00.000Z');
const S1 = 'a'.repeat(43);
const S2 = 'b'.repeat(43);
const S3 = 'c'.repeat(43);
const IDENTIDAD = '6f1c1a4e-0000-4000-8000-0000000000a1';
const SESION = '6f1c1a4e-0000-4000-8000-0000000000b1';

const credencial = (o: Partial<CredencialGuardada> = {}): CredencialGuardada => ({
  token: 'token-1',
  identidadId: IDENTIDAD,
  expiresAt: new Date(T0 + 12 * HORA).toISOString(),
  vigenciaMs: 12 * HORA,
  renovacion: { secreto: S1, renovableHasta: new Date(T0 + 7 * 24 * HORA).toISOString(), siguiente: null },
  ...o,
});

const aceptada = (token: string, ahora: number, identityId = IDENTIDAD): Resultado<RenovarSesionResponse> => ({
  ok: true,
  datos: {
    data: {
      session: { id: SESION, expiresAt: new Date(ahora + 12 * HORA).toISOString(), renewable: true, accessToken: token, tokenType: 'Bearer', renewableUntil: new Date(ahora + 7 * 24 * HORA).toISOString() },
      actor: { identityId, accountOperationalState: 'OPERATIVA' },
    },
  },
  fechaDelServidor: new Date(ahora).toUTCString(),
});
const rechazo = (status: number, codigo: string): Resultado<never> => ({ ok: false, tipo: 'API', status, codigo, issues: [] });
const SIN_RED: Resultado<never> = { ok: false, tipo: 'RED' };

/** Un temporizador que no corre solo: la prueba decide cuándo. */
function temporizadorManual() {
  const tareas: { ms: number; hacer: () => void; cancelada: boolean }[] = [];
  const t: TemporizadorDeDemora & { tareas: typeof tareas; correrLaUltima(): void } = {
    tareas,
    esperar(ms, hacer) {
      const tarea = { ms, hacer, cancelada: false };
      tareas.push(tarea);
      return () => {
        tarea.cancelada = true;
      };
    },
    correrLaUltima() {
      const vigentes = tareas.filter((x) => !x.cancelada);
      vigentes[vigentes.length - 1]!.hacer();
    },
  };
  return t;
}

/** Un temporizador inmediato para la espera acotada de cada pedido (los pedidos de prueba responden solos). */
const SIN_ESPERA: TemporizadorDeDemora = { esperar: () => () => undefined };

function dependencias(respuestas: ((secreto: string, siguiente: string) => Resultado<RenovarSesionResponse>)[], o: { guardarFalla?: boolean } = {}) {
  const pedidos: { secreto: string; siguiente: string }[] = [];
  const guardadas: CredencialGuardada[] = [];
  const secretos = [S2, S3, 'd'.repeat(43), 'e'.repeat(43)];
  const deps: DependenciasDeLaRenovacion = {
    async pedir(secreto, siguiente) {
      pedidos.push({ secreto, siguiente });
      const r = respuestas.shift();
      if (!r) throw new Error('un pedido de más');
      return r(secreto, siguiente);
    },
    async guardar(c) {
      if (o.guardarFalla) return false;
      guardadas.push(c);
      return true;
    },
    nuevoSecreto: () => secretos.shift()!,
  };
  return { deps, pedidos, guardadas };
}

const opciones = { sigueVigente: () => true, esperaMaximaMs: 20_000, temporizador: SIN_ESPERA, ahoraMs: () => 0 };

/** Deja correr las promesas pendientes hasta que se cumpla la condición (sin esperas reales). */
async function hasta(condicion: () => boolean): Promise<void> {
  for (let i = 0; i < 100 && !condicion(); i++) await Promise.resolve();
  expect(condicion()).toBe(true);
}

describe('DL-229 · el secreto y la respuesta', () => {
  test('el secreto del teléfono tiene la forma de los del servidor: 32 bytes en base64url, 43 caracteres', () => {
    // Los vectores conocidos de base64 (sin relleno, y con «-» y «_» en lugar de «+» y «/»).
    expect(secretoDesdeBytes(Uint8Array.from({ length: 32 }, (_, i) => i))).toBe('AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8');
    expect(secretoDesdeBytes(new Uint8Array(32).fill(255))).toBe(`${'_'.repeat(42)}8`);
    expect(secretoDesdeBytes(new Uint8Array(32).fill(0xfb))).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(() => secretoDesdeBytes(new Uint8Array(16))).toThrow();
  });

  test('aceptada: el siguiente pasa a ser el vigente, con el token y la ventana nuevos', () => {
    const c = credencial({ renovacion: { secreto: S1, renovableHasta: 'x', siguiente: S2 } });
    const d = desenlaceDeLaRespuesta(c, aceptada('token-2', T0 + HORA));
    expect(d.tipo).toBe('renovada');
    if (d.tipo !== 'renovada') return;
    expect(d.credencial).toMatchObject({ token: 'token-2', identidadId: IDENTIDAD, vigenciaMs: 12 * HORA, renovacion: { secreto: S2, siguiente: null } });
  });

  test('solo una respuesta definitiva termina la sesión; la red, un 429 o un 5xx, no', () => {
    const c = credencial({ renovacion: { secreto: S1, renovableHasta: 'x', siguiente: S2 } });
    expect(desenlaceDeLaRespuesta(c, rechazo(401, 'SESSION_EXPIRED')).tipo).toBe('vencida');
    expect(desenlaceDeLaRespuesta(c, rechazo(401, 'SESSION_INVALID')).tipo).toBe('no-valida');
    expect(desenlaceDeLaRespuesta(c, rechazo(401, 'SESSION_REVOKED')).tipo).toBe('no-valida');
    expect(desenlaceDeLaRespuesta(c, SIN_RED)).toEqual({ tipo: 'pasajera', causa: 'sin-conexion', credencial: c });
    expect(desenlaceDeLaRespuesta(c, rechazo(429, 'RATE_LIMITED'))).toMatchObject({ tipo: 'pasajera', causa: 'servicio-no-disponible' });
    expect(desenlaceDeLaRespuesta(c, rechazo(503, 'DB_UNAVAILABLE'))).toMatchObject({ tipo: 'pasajera', causa: 'servicio-no-disponible' });
    expect(desenlaceDeLaRespuesta(c, { ok: false, tipo: 'TIEMPO_AGOTADO' })).toMatchObject({ tipo: 'pasajera', causa: 'tiempo-agotado' });
    // Una respuesta por otra identidad no es esta sesión.
    expect(desenlaceDeLaRespuesta(c, aceptada('token-2', T0, '6f1c1a4e-0000-4000-8000-0000000000ff')).tipo).toBe('no-valida');
  });
});

describe('DL-229 · una renovación, segura ante un corte', () => {
  test('revisión del PR 378: «renovada» con un token que ya venció según el servidor renueva otra vez, una sola, desde el siguiente', async () => {
    const ahora = T0 + 13 * HORA;
    // La API repitió el acceso de la renovación perdida (vencido hace una hora); la segunda da uno nuevo.
    const vencida = (): Resultado<RenovarSesionResponse> => {
      const r = aceptada('token-viejo', T0) as Extract<Resultado<RenovarSesionResponse>, { ok: true }>;
      return { ...r, fechaDelServidor: new Date(ahora).toUTCString() };
    };
    const { deps, pedidos, guardadas } = dependencias([vencida, () => aceptada('token-nuevo', ahora)]);
    const d = await renovarUnaVez(credencial(), deps, opciones);
    expect(pedidos).toEqual([
      { secreto: S1, siguiente: S2 },
      { secreto: S2, siguiente: S3 },
    ]);
    // El par nuevo se guardó antes de mandarlo, y queda la credencial con el token que vale.
    expect(guardadas[0]!.renovacion).toMatchObject({ secreto: S1, siguiente: S2 });
    expect(guardadas[1]!.renovacion).toMatchObject({ secreto: S2, siguiente: S3 });
    expect(d).toMatchObject({ tipo: 'renovada', credencial: { token: 'token-nuevo', renovacion: { secreto: S3, siguiente: null } } });
    // Si la segunda también viniera vencida, no se insiste: el renovador la vuelve a programar.
    const otra = dependencias([vencida, vencida]);
    expect((await renovarUnaVez(credencial(), otra.deps, opciones)).tipo).toBe('renovada');
    expect(otra.pedidos).toHaveLength(2);
  });

  test('el siguiente se guarda antes de mandarlo, y con la respuesta se guarda la credencial nueva', async () => {
    const { deps, pedidos, guardadas } = dependencias([() => aceptada('token-2', T0)]);
    const d = await renovarUnaVez(credencial(), deps, opciones);
    expect(pedidos).toEqual([{ secreto: S1, siguiente: S2 }]);
    expect(guardadas[0]!.renovacion).toMatchObject({ secreto: S1, siguiente: S2 });
    expect(d.tipo).toBe('renovada');
    await Promise.resolve();
    expect(guardadas[1]).toMatchObject({ token: 'token-2', renovacion: { secreto: S2, siguiente: null } });
  });

  test('si no se puede guardar el siguiente, no se manda nada: un corte después no podría repetir el par', async () => {
    const { deps, pedidos } = dependencias([], { guardarFalla: true });
    const d = await renovarUnaVez(credencial(), deps, opciones);
    expect(pedidos).toHaveLength(0);
    expect(d).toMatchObject({ tipo: 'pasajera', causa: 'otra' });
  });

  test('la respuesta se perdió: el próximo intento repite el MISMO par, que la API acepta sin tomarlo por una copia', async () => {
    const { deps, pedidos } = dependencias([() => SIN_RED, () => aceptada('token-2', T0)]);
    const primera = await renovarUnaVez(credencial(), deps, opciones);
    expect(primera.tipo).toBe('pasajera');
    if (primera.tipo !== 'pasajera') return;
    // Lo guardado quedó con el siguiente: se repite ese.
    const segunda = await renovarUnaVez(primera.credencial, deps, opciones);
    expect(pedidos).toEqual([
      { secreto: S1, siguiente: S2 },
      { secreto: S1, siguiente: S2 },
    ]);
    expect(segunda.tipo).toBe('renovada');
  });
});

describe('DL-229 · el renovador', () => {
  function renovador(respuestas: ((secreto: string, siguiente: string) => Resultado<RenovarSesionResponse>)[], o: { guardarFalla?: boolean; pedir?: DependenciasDeLaRenovacion['pedir'] } = {}) {
    const reloj = { ahora: T0 };
    const temporizador = temporizadorManual();
    const perdidas: string[] = [];
    const d = dependencias(respuestas, o);
    const r = crearRenovador({ ...d.deps, ...(o.pedir ? { pedir: o.pedir } : {}), temporizador, ahora: () => reloj.ahora, ahoraMs: () => 0, alPerder: (m) => perdidas.push(m) });
    return { r, reloj, temporizador, perdidas, ...d };
  }

  test('las pantallas siguen con su token: cada pedido sale con el vigente, también después de varias renovaciones', async () => {
    const x = renovador([() => aceptada('token-2', T0), () => aceptada('token-3', T0)]);
    x.r.empezar(credencial());
    expect(x.r.tokenVigente('token-1')).toBe('token-1');
    expect(await x.r.renovar('al-volver')).toBe('renovada');
    expect(await x.r.renovar('al-volver')).toBe('renovada');
    expect(x.r.tokenVigente('token-1')).toBe('token-3');
    expect(x.r.tokenVigente('token-2')).toBe('token-3');
    expect(x.r.tokenVigente('otro')).toBeNull();
    expect(x.pedidos.map((p) => p.secreto)).toEqual([S1, S2]);
  });

  test('una sola renovación a la vez: quien llega mientras corre, espera esa', async () => {
    let soltar: (r: Resultado<RenovarSesionResponse>) => void = () => undefined;
    let pedidos = 0;
    const x = renovador([], {
      pedir: () => {
        pedidos++;
        return new Promise((r) => (soltar = r));
      },
    });
    x.r.empezar(credencial());
    const a = x.r.renovar('vencido');
    const b = x.r.renovar('al-volver');
    await hasta(() => pedidos === 1);
    soltar(aceptada('token-2', T0));
    expect(await a).toBe('renovada');
    expect(await b).toBe('renovada');
    expect(pedidos).toBe(1);
  });

  test('programa la renovación un rato antes de que venza el token', () => {
    const x = renovador([]);
    x.r.empezar(credencial());
    const vigentes = x.temporizador.tareas.filter((t) => !t.cancelada);
    expect(vigentes).toHaveLength(1);
    expect(vigentes[0]!.ms).toBe(12 * HORA - ANTICIPO_DE_LA_RENOVACION_MS);
  });

  test('sin red, la sesión sigue: se reintenta más tarde con el mismo par, y nunca se pierde', async () => {
    const x = renovador([() => SIN_RED, () => SIN_RED, () => aceptada('token-2', T0)]);
    x.r.empezar(credencial());
    expect(await x.r.renovar('antes-de-vencer')).toBe('pasajera');
    expect(x.perdidas).toEqual([]);
    expect(x.r.tokenVigente('token-1')).toBe('token-1');
    const reintento = x.temporizador.tareas.filter((t) => !t.cancelada).at(-1)!;
    expect(reintento.ms).toBe(ESPERAS_TRAS_UNA_FALLA_MS[0]);
    expect(await x.r.renovar('reintento')).toBe('pasajera');
    expect(x.temporizador.tareas.filter((t) => !t.cancelada).at(-1)!.ms).toBe(ESPERAS_TRAS_UNA_FALLA_MS[1]);
    expect(await x.r.renovar('reintento')).toBe('renovada');
    expect(x.pedidos).toEqual([
      { secreto: S1, siguiente: S2 },
      { secreto: S1, siguiente: S2 },
      { secreto: S1, siguiente: S2 },
    ]);
    expect(x.r.tokenVigente('token-1')).toBe('token-2');
  });

  test('una respuesta definitiva la termina una vez, con su motivo, y deja de cuidar la sesión', async () => {
    const vencida = renovador([() => rechazo(401, 'SESSION_EXPIRED')]);
    vencida.r.empezar(credencial());
    // El token ya venció (la app estuvo atrás más de 7 días): no queda nada que usar.
    vencida.reloj.ahora = T0 + 8 * 24 * HORA;
    expect(await vencida.r.renovar('vencido')).toBe('perdida');
    expect(vencida.perdidas).toEqual(['sesion-vencida']);
    expect(vencida.r.codigoDeLaPerdida()).toBe('SESSION_EXPIRED');
    expect(vencida.r.tokenVigente('token-1')).toBeNull();
    expect(await vencida.r.renovar('al-volver')).toBe('sin-sesion');
    const revocada = renovador([() => rechazo(401, 'SESSION_INVALID')]);
    revocada.r.empezar(credencial());
    expect(await revocada.r.renovar('al-volver')).toBe('perdida');
    expect(revocada.perdidas).toEqual(['sesion-no-valida']);
    expect(revocada.r.codigoDeLaPerdida()).toBe('SESSION_INVALID');
  });

  test('al tope (la API ya no la renueva) con el token todavía vigente: se usa hasta que vence, sin cortar un entrenamiento', async () => {
    const x = renovador([() => rechazo(401, 'SESSION_EXPIRED')]);
    x.r.empezar(credencial());
    x.reloj.ahora = T0 + 11 * HORA;
    expect(await x.r.renovar('antes-de-vencer')).toBe('agotada');
    expect(x.perdidas).toEqual([]);
    expect(x.r.tokenVigente('token-1')).toBe('token-1');
    // No se vuelve a pedir: la respuesta ya la dio la API.
    expect(await x.r.renovar('al-volver')).toBe('agotada');
    expect(x.pedidos).toHaveLength(1);
    // Lo programado es el fin, cuando vence el token de ahora.
    const fin = x.temporizador.tareas.filter((t) => !t.cancelada).at(-1)!;
    expect(fin.ms).toBe(HORA);
    x.reloj.ahora = T0 + 12 * HORA;
    x.temporizador.correrLaUltima();
    expect(x.perdidas).toEqual(['sesion-vencida']);
    expect(x.r.tokenVigente('token-1')).toBeNull();
  });

  test('al volver al frente: renueva si pasó un rato desde la última, o si el token está por vencer', async () => {
    const x = renovador([() => aceptada('token-2', T0 + 20 * 60_000)]);
    x.r.empezar(credencial());
    x.r.alVolverAlFrente();
    expect(x.pedidos).toHaveLength(0);
    x.reloj.ahora = T0 + ESPERA_MINIMA_AL_VOLVER_MS;
    x.r.alVolverAlFrente();
    await hasta(() => x.pedidos.length === 1);
    const porVencer = renovador([() => aceptada('token-2', T0)]);
    porVencer.r.empezar(credencial({ expiresAt: new Date(T0 + 5 * 60_000).toISOString() }));
    porVencer.r.alVolverAlFrente();
    await hasta(() => porVencer.pedidos.length === 1);
  });

  test('terminar (cerrar sesión) deja de cuidarla: una respuesta tardía no cambia nada', async () => {
    let soltar: ((r: Resultado<RenovarSesionResponse>) => void) | null = null;
    const x = renovador([], { pedir: () => new Promise((r) => (soltar = r)) });
    x.r.empezar(credencial());
    const enVuelo = x.r.renovar('al-volver');
    await hasta(() => soltar !== null);
    x.r.terminar();
    (soltar as unknown as (r: Resultado<RenovarSesionResponse>) => void)(aceptada('token-2', T0));
    expect(await enVuelo).toBe('sin-sesion');
    expect(x.r.tokenVigente('token-1')).toBeNull();
    expect(x.perdidas).toEqual([]);
  });
});

describe('DL-229 · la credencial en el teléfono y al abrir la app', () => {
  function almacenEnMemoria(): AlmacenSeguro & { datos: Map<string, string> } {
    const datos = new Map<string, string>();
    return { datos, leer: async (k) => datos.get(k) ?? null, guardar: async (k, v) => void datos.set(k, v), borrar: async (k) => void datos.delete(k) };
  }

  test('la renovación se guarda con la credencial y se lee igual; una con otra forma no se usa a medias', () => {
    const c = credencial({ renovacion: { secreto: S1, renovableHasta: new Date(T0).toISOString(), siguiente: S2 } });
    expect(leerCredencial(serializarCredencial(c))).toEqual(c);
    const sinRenovacion = credencial({ renovacion: undefined });
    expect(Object.keys(JSON.parse(serializarCredencial(sinRenovacion)))).toEqual(['v', 'token', 'identidadId', 'expiresAt', 'vigenciaMs']);
    const rota = JSON.parse(serializarCredencial(c)) as Record<string, unknown>;
    rota.renovacion = { secreto: 'corto', renovableHasta: 'x', siguiente: null };
    expect(leerCredencial(JSON.stringify(rota))).toEqual(sinRenovacion);
  });

  test('al abrir la app, una credencial renovable se renueva (no se pide /me) y la sesión no vence en el teléfono', async () => {
    const almacen = almacenEnMemoria();
    const guarda = crearGuardaDeSesion(almacen);
    await guarda.guardar(credencial());
    const { deps, pedidos } = dependencias([() => aceptada('token-2', T0)]);
    const r = await recuperarSesion({
      guarda,
      verificar: async () => {
        throw new Error('una credencial renovable no se verifica con /me');
      },
      renovar: (c, o) => renovarUnaVez(c, { ...deps, guardar: (x) => guarda.guardar(x) }, o),
      ahora: () => ({ monotono: 0, reloj: T0 }),
      sigueVigente: () => true,
      temporizador: SIN_ESPERA,
      ahoraMs: () => 0,
    });
    expect(pedidos).toEqual([{ secreto: S1, siguiente: S2 }]);
    expect(r?.tipo).toBe('recuperada');
    if (r?.tipo !== 'recuperada') return;
    expect(r.sesion).toMatchObject({ token: 'token-2', renovable: true });
    expect(restanteMs(r.sesion, 100 * HORA, T0 + 100 * HORA)).toBe(Number.POSITIVE_INFINITY);
    expect(quizasVencida(r.sesion, T0 + 100 * HORA)).toBe(false);
    expect(avisoDeVencimiento(r.sesion)).toBe('Tu sesión venció. Iniciá sesión para continuar.');
  });

  test('al abrir la app: vencida o no válida se borra; sin red queda guardada, con el siguiente para repetir el par', async () => {
    for (const [respuesta, tipo, queda] of [
      [rechazo(401, 'SESSION_EXPIRED'), 'vencida', false],
      [rechazo(401, 'SESSION_REVOKED'), 'no-valida', false],
      [SIN_RED, 'sin-verificar', true],
    ] as const) {
      const almacen = almacenEnMemoria();
      const guarda = crearGuardaDeSesion(almacen);
      await guarda.guardar(credencial());
      const { deps } = dependencias([() => respuesta]);
      const r = await recuperarSesion({
        guarda,
        verificar: async () => SIN_RED,
        renovar: (c, o) => renovarUnaVez(c, { ...deps, guardar: (x) => guarda.guardar(x) }, o),
        ahora: () => ({ monotono: 0, reloj: T0 }),
        sigueVigente: () => true,
        temporizador: SIN_ESPERA,
        ahoraMs: () => 0,
      });
      expect(r?.tipo).toBe(tipo);
      await guarda.leer();
      const guardada = leerCredencial(almacen.datos.get('be.sesion') ?? null);
      if (queda) {
        expect(guardada?.renovacion).toMatchObject({ secreto: S1, siguiente: S2 });
        if (r?.tipo === 'sin-verificar') expect(r.credencial.renovacion?.siguiente).toBe(S2);
      } else expect(guardada).toBeNull();
    }
  });
});
