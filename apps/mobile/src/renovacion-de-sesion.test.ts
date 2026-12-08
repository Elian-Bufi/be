import { describe, expect, test } from '@jest/globals';
import type { RenovarSesionResponse, Resultado } from '@be/domain';
import { ANTICIPO_DE_LA_RENOVACION_MS, crearRenovador, desenlaceDeLaRespuesta, ESPERA_MINIMA_AL_VOLVER_MS, ESPERAS_TRAS_UNA_FALLA_MS, renovarUnaVez, SEPARACION_MINIMA_ENTRE_RENOVACIONES_MS, secretoDesdeBytes, type DependenciasDeLaRenovacion } from './renovacion-de-sesion';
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
  function renovador(
    respuestas: ((secreto: string, siguiente: string) => Resultado<RenovarSesionResponse>)[],
    o: { guardarFalla?: boolean; pedir?: DependenciasDeLaRenovacion['pedir']; horaDelServidor?: () => number | null } = {},
  ) {
    // `ahora`: el reloj del teléfono (se puede adelantar); `mono`: el monotónico. `pasar` corre los dos.
    const reloj = { ahora: T0, mono: 0 };
    const temporizador = temporizadorManual();
    const perdidas: string[] = [];
    const borrados: boolean[] = [];
    const d = dependencias(respuestas, o);
    const r = crearRenovador({
      ...d.deps,
      ...(o.pedir ? { pedir: o.pedir } : {}),
      ...(o.horaDelServidor ? { horaDelServidor: o.horaDelServidor } : {}),
      temporizador,
      ahora: () => reloj.ahora,
      ahoraMs: () => reloj.mono,
      borrar: async () => {
        borrados.push(true);
      },
      alPerder: (m) => perdidas.push(m),
    });
    const pasar = (ms: number) => {
      reloj.ahora += ms;
      reloj.mono += ms;
    };
    return { r, reloj, pasar, temporizador, perdidas, borrados, ...d };
  }
  const ultimaProgramada = (t: ReturnType<typeof temporizadorManual>) => t.tareas.filter((x) => !x.cancelada).at(-1)!;

  test('las pantallas siguen con su token: cada pedido sale con el vigente, también después de varias renovaciones', async () => {
    const x = renovador([() => aceptada('token-2', T0), () => aceptada('token-3', T0)]);
    x.r.empezar(credencial());
    expect(x.r.tokenVigente('token-1')).toBe('token-1');
    expect(await x.r.renovar('al-volver')).toBe('renovada');
    x.pasar(SEPARACION_MINIMA_ENTRE_RENOVACIONES_MS);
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
    x.pasar(ESPERAS_TRAS_UNA_FALLA_MS[0]!);
    expect(await x.r.renovar('reintento')).toBe('pasajera');
    expect(x.temporizador.tareas.filter((t) => !t.cancelada).at(-1)!.ms).toBe(ESPERAS_TRAS_UNA_FALLA_MS[1]);
    x.pasar(ESPERAS_TRAS_UNA_FALLA_MS[1]!);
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
    x.r.empezar(credencial(), { recien: true });
    x.r.alVolverAlFrente();
    expect(x.pedidos).toHaveLength(0);
    x.pasar(ESPERA_MINIMA_AL_VOLVER_MS);
    x.r.alVolverAlFrente();
    await hasta(() => x.pedidos.length === 1);
    const porVencer = renovador([() => aceptada('token-2', T0)]);
    porVencer.r.empezar(credencial({ expiresAt: new Date(T0 + 5 * 60_000).toISOString() }));
    porVencer.r.alVolverAlFrente();
    await hasta(() => porVencer.pedidos.length === 1);
  });

  test('revisión del PR 378: con el reloj del teléfono un día adelantado no renueva en bucle', async () => {
    // La hora del servidor se conoce: lo que le queda al token se mide con ella.
    const x = renovador([() => aceptada('token-2', T0)], { horaDelServidor: () => T0 });
    x.reloj.ahora = T0 + 24 * HORA;
    x.r.empezar(credencial());
    expect(ultimaProgramada(x.temporizador).ms).toBe(12 * HORA - ANTICIPO_DE_LA_RENOVACION_MS);
    // Una renovación con la cabecera Date: la vigencia que dio el servidor cuenta desde que llegó.
    expect(await x.r.renovar('vencido')).toBe('renovada');
    expect(ultimaProgramada(x.temporizador).ms).toBe(12 * HORA - ANTICIPO_DE_LA_RENOVACION_MS);
    expect(x.pedidos).toHaveLength(1);
    // Sin saber la hora del servidor ni la vigencia (una respuesta sin Date), el token parece vencido; aun así, entre un
    // pedido y otro pasa la separación mínima.
    const sinHora = renovador([() => ({ ...(aceptada('token-2', T0) as object), fechaDelServidor: undefined }) as Resultado<RenovarSesionResponse>, () => aceptada('token-3', T0)]);
    sinHora.reloj.ahora = T0 + 24 * HORA;
    sinHora.r.empezar(credencial());
    expect(ultimaProgramada(sinHora.temporizador).ms).toBe(0);
    sinHora.temporizador.correrLaUltima();
    await hasta(() => sinHora.pedidos.length === 1);
    await hasta(() => sinHora.r.tokenVigente('token-1') === 'token-2');
    expect(ultimaProgramada(sinHora.temporizador).ms).toBe(SEPARACION_MINIMA_ENTRE_RENOVACIONES_MS);
    // Lo que se pide antes de la separación, salvo que la API haya dicho que venció, no sale.
    expect(await sinHora.r.renovar('al-volver')).toBe('renovada');
    expect(sinHora.pedidos).toHaveLength(1);
  });

  test('revisión del PR 378: la renovación al abrir y la del renovador, a la vez, son un solo pedido', async () => {
    let soltar: (r: Resultado<RenovarSesionResponse>) => void = () => undefined;
    let pedidos = 0;
    const x = renovador([], {
      pedir: () => {
        pedidos++;
        return new Promise((r) => (soltar = r));
      },
    });
    const c = credencial();
    x.r.empezar(c);
    const alAbrir = x.r.renovarAlAbrir(c, opciones);
    const delRenovador = x.r.renovar('vencido');
    await hasta(() => pedidos === 1);
    soltar(aceptada('token-2', T0));
    const d = await alAbrir;
    expect(d).toMatchObject({ tipo: 'renovada', credencial: { token: 'token-2', renovacion: { secreto: S2 } } });
    expect(await delRenovador).toBe('renovada');
    // Quien llega después con el mismo secreto recibe lo mismo, sin otro «siguiente» para S1.
    expect(await x.r.renovarAlAbrir(c, opciones)).toBe(d);
    expect(pedidos).toBe(1);
    // Las escrituras van en orden: la del par (S1, S2) antes que la credencial nueva.
    await hasta(() => x.guardadas.length === 2);
    expect(x.guardadas.map((g) => g.renovacion?.secreto)).toEqual([S1, S2]);
  });

  test('revisión del PR 378: tras un 409 se adopta el ganador (un sucesor desconocido) y la siguiente renovación sale desde él', async () => {
    const sinEsperar = async () => undefined;
    const GANADOR = 'w'.repeat(43);
    const delGanador = credencial({ token: 'token-del-ganador', renovacion: { secreto: GANADOR, renovableHasta: 'x', siguiente: null } });
    const superados = new Set<string>();
    const x = dependencias([() => rechazo(409, 'RESOURCE_CONFLICT'), () => aceptada('token-nuevo', T0)]);
    const d = await renovarUnaVez(credencial(), { ...x.deps, leer: async () => delGanador, esperar: sinEsperar }, { ...opciones, superados });
    expect(d).toMatchObject({ tipo: 'renovada', credencial: { token: 'token-del-ganador' } });
    expect(superados.has(S1)).toBe(true);
    if (d.tipo !== 'renovada') return;
    await renovarUnaVez(d.credencial, { ...x.deps, esperar: sinEsperar }, { ...opciones, superados });
    expect(x.pedidos.map((p) => p.secreto)).toEqual([S1, GANADOR]);
  });

  test('revisión del PR 378: tras un 409 con el almacenamiento atrasado (A, B guardado y C en memoria) no se adopta ni sale ningún pedido desde un secreto superado', async () => {
    const sinEsperar = async () => undefined;
    const A = 'h'.repeat(43);
    const B = 'i'.repeat(43);
    const C = 'j'.repeat(43);
    const superados = new Set<string>([A, B]);
    const atrasada = credencial({ token: 'token-viejo', renovacion: { secreto: A, renovableHasta: 'x', siguiente: B } });
    const enMemoria = credencial({ token: 'token-de-c', renovacion: { secreto: C, renovableHasta: 'x', siguiente: null } });
    const x = dependencias([() => rechazo(409, 'RESOURCE_CONFLICT')]);
    const d = await renovarUnaVez(enMemoria, { ...x.deps, leer: async () => atrasada, esperar: sinEsperar }, { ...opciones, superados });
    expect(d).toMatchObject({ tipo: 'pasajera', credencial: { token: 'token-de-c' } });
    expect(superados.has(C)).toBe(true);
    // El próximo ciclo vuelve a leer lo guardado, sigue atrasado: no sale ningún pedido desde C (ni desde A).
    if (d.tipo !== 'pasajera') return;
    expect((await renovarUnaVez(d.credencial, { ...x.deps, leer: async () => atrasada, esperar: sinEsperar }, { ...opciones, superados })).tipo).toBe('pasajera');
    expect(x.pedidos).toEqual([{ secreto: C, siguiente: S2 }]);
  });
  test('revisión del PR 378: una rotación exitosa se guarda aunque quien la pidió ya no esté (un «Reintentar»)', async () => {
    let soltar: ((r: Resultado<RenovarSesionResponse>) => void) | null = null;
    const x = renovador([], { pedir: () => new Promise((r) => (soltar = r)) });
    let vigente = true;
    const alAbrir = x.r.renovarAlAbrir(credencial(), { ...opciones, sigueVigente: () => vigente });
    await hasta(() => x.guardadas.length === 1);
    // La persona tocó «Reintentar»: el intento viejo ya no cuenta, pero el vuelo sigue y su resultado se guarda.
    vigente = false;
    const reintento = x.r.renovarAlAbrir(credencial(), { ...opciones, sigueVigente: () => true });
    await hasta(() => soltar !== null);
    (soltar as unknown as (r: Resultado<RenovarSesionResponse>) => void)(aceptada('token-2', T0));
    expect((await alAbrir).tipo).toBe('renovada');
    expect(await reintento).toBe(await alAbrir);
    await hasta(() => x.guardadas.length === 2);
    expect(x.guardadas[1]).toMatchObject({ token: 'token-2', renovacion: { secreto: S2 } });
  });

  test('revisión del PR 378: cerrar sesión borra por la misma fila; lo encolado antes no vuelve a guardar la credencial ni sale otra renovación', async () => {
    let soltarEscritura: () => void = () => undefined;
    let escribiendo = false;
    let soltarPedido: (r: Resultado<RenovarSesionResponse>) => void = () => undefined;
    const escrituras: string[] = [];
    const x = renovador([], { pedir: () => new Promise((r) => (soltarPedido = r)) });
    const r = crearRenovador({
      ...x.deps,
      pedir: () => new Promise((res) => (soltarPedido = res)),
      guardar: (c) =>
        new Promise<boolean>((res) => {
          escribiendo = true;
          soltarEscritura = () => {
            escrituras.push(`guardar ${c.token} ${c.renovacion?.secreto ?? '-'}`);
            res(true);
          };
        }),
      borrar: async () => {
        escrituras.push('borrar');
      },
      temporizador: x.temporizador,
      ahora: () => T0,
      ahoraMs: () => 0,
      alPerder: () => undefined,
    });
    r.empezar(credencial(), { recien: true });
    const enVuelo = r.renovar('vencido');
    // La primera escritura (el par antes de mandarlo) está en curso; detrás se encola el cierre de sesión.
    await hasta(() => escribiendo);
    const cerrar = r.borrar();
    soltarEscritura();
    await cerrar;
    // El pedido ya no sale: la sesión se cerró antes de mandarlo.
    soltarPedido(aceptada('token-2', T0));
    expect(await enVuelo).toBe('sin-sesion');
    expect(escrituras).toEqual([`guardar token-1 ${S1}`, 'borrar']);
    expect(r.tokenVigente('token-1')).toBeNull();
    expect(await r.renovar('al-volver')).toBe('sin-sesion');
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

  test('revisión del PR 378: al abrir pasado el tope, con el último token vigente según el servidor, la sesión sigue «agotada»', async () => {
    const almacen = almacenEnMemoria();
    const guarda = crearGuardaDeSesion(almacen);
    await guarda.guardar(credencial());
    // El tope: la API ya no renueva, y su hora (T0 + 11 h) dice que al token le queda una hora.
    const alTope = (): Resultado<RenovarSesionResponse> => ({ ...(rechazo(401, 'SESSION_EXPIRED') as object), fechaDelServidor: new Date(T0 + 11 * HORA).toUTCString() }) as Resultado<RenovarSesionResponse>;
    const { deps } = dependencias([alTope]);
    const r = await recuperarSesion({
      guarda,
      verificar: async () => SIN_RED,
      renovar: (c, o) => renovarUnaVez(c, { ...deps, guardar: (x) => guarda.guardar(x) }, o),
      ahora: () => ({ monotono: 0, reloj: T0 + 11 * HORA }),
      sigueVigente: () => true,
      temporizador: SIN_ESPERA,
      ahoraMs: () => 0,
    });
    expect(r).toMatchObject({ tipo: 'recuperada', agotada: true, credencial: { token: 'token-1' } });
    // No se borró: el renovador la usa hasta que vence.
    expect(leerCredencial(almacen.datos.get('be.sesion') ?? null)?.token).toBe('token-1');
    // Con el token ya vencido según el servidor, sí se termina.
    const vencido = (): Resultado<RenovarSesionResponse> => ({ ...(rechazo(401, 'SESSION_EXPIRED') as object), fechaDelServidor: new Date(T0 + 13 * HORA).toUTCString() }) as Resultado<RenovarSesionResponse>;
    const otra = dependencias([vencido]);
    const r2 = await recuperarSesion({ guarda, verificar: async () => SIN_RED, renovar: (c, o) => renovarUnaVez(c, otra.deps, o), ahora: () => ({ monotono: 0, reloj: T0 }), sigueVigente: () => true, temporizador: SIN_ESPERA, ahoraMs: () => 0 });
    expect(r2?.tipo).toBe('vencida');
  });

  test('revisión del PR 378: si el almacenamiento seguro no se puede escribir, al abrir se verifica con /me y la sesión sigue', async () => {
    const almacen = almacenEnMemoria();
    const guarda = crearGuardaDeSesion(almacen);
    await guarda.guardar(credencial());
    const { deps, pedidos } = dependencias([], { guardarFalla: true });
    let consultas = 0;
    const r = await recuperarSesion({
      guarda,
      verificar: async () => {
        consultas++;
        return { ok: true, datos: { data: { identityId: IDENTIDAD, session: { id: SESION, expiresAt: new Date(T0 + 12 * HORA).toISOString() } } }, fechaDelServidor: new Date(T0).toUTCString() } as never;
      },
      renovar: (c, o) => renovarUnaVez(c, deps, o),
      ahora: () => ({ monotono: 0, reloj: T0 }),
      sigueVigente: () => true,
      temporizador: SIN_ESPERA,
      ahoraMs: () => 0,
    });
    expect(pedidos).toHaveLength(0);
    expect(consultas).toBe(1);
    expect(r).toMatchObject({ tipo: 'recuperada', sesion: { token: 'token-1', renovable: true } });
  });
});
