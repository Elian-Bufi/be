import { describe, expect, test } from '@jest/globals';
import type { ObjetivoDeSerie } from '@be/domain';
import { alTildarConRango, claveDeLaPreferencia, crearPreferenciasDelRango, MAXIMO_DE_OPCIONES_DEL_RANGO, opcionesDelRango, preferenciaDe, PREFERENCIA_DE_FABRICA, rangoParaPreguntar, TEXTOS_DEL_RANGO } from './repeticiones-en-rango';
import { FILA_VACIA, leerRepeticionesEscritas, serieAlTildar } from './series-de-la-sesion';

/**
 * DL-231 · «¿Cuántas hiciste?» al tildar una serie con un rango de repeticiones, sin teléfono: cuándo se pregunta, qué
 * botones ofrece, qué se registra con cada respuesta y con «No preguntar más», y la preferencia por cuenta.
 */
const objetivo = (repetitions: ObjetivoDeSerie['repetitions'], extra: Partial<ObjetivoDeSerie> = {}): ObjetivoDeSerie => ({ repetitions, rir: null, suggestedLoad: null, restSeconds: null, ...extra });

describe('DL-231 · cuándo se pregunta', () => {
  test('con las repeticiones vacías y un rango en el plan; no con un número, ni con las repeticiones escritas', () => {
    expect(rangoParaPreguntar(FILA_VACIA, objetivo({ min: 8, max: 12 }))).toEqual({ min: 8, max: 12 });
    // También con la carga escrita: lo que falta saber son las repeticiones.
    const conCarga = { ...FILA_VACIA, carga: '60' };
    expect(rangoParaPreguntar(conCarga, objetivo({ min: 8, max: 12 }))).toEqual({ min: 8, max: 12 });
    expect(rangoParaPreguntar({ ...FILA_VACIA, repeticiones: '10' }, objetivo({ min: 8, max: 12 }))).toBeNull();
    expect(rangoParaPreguntar(FILA_VACIA, objetivo({ value: 10 }))).toBeNull();
    expect(rangoParaPreguntar(FILA_VACIA, objetivo(null))).toBeNull();
    expect(rangoParaPreguntar(FILA_VACIA, null)).toBeNull();
  });

  test('hasta 10 valores, un botón por valor; con más, el campo numérico', () => {
    expect(MAXIMO_DE_OPCIONES_DEL_RANGO).toBe(10);
    expect(opcionesDelRango({ min: 8, max: 12 })).toEqual([8, 9, 10, 11, 12]);
    expect(opcionesDelRango({ min: 6, max: 15 })).toHaveLength(10);
    expect(opcionesDelRango({ min: 6, max: 16 })).toBeNull();
    expect(opcionesDelRango({ min: 10, max: 30 })).toBeNull();
  });

  test('con «No preguntar más», se anota el número menor sin preguntar', () => {
    expect(alTildarConRango({ min: 8, max: 12 }, true)).toEqual({ tipo: 'preguntar', rango: { min: 8, max: 12 }, opciones: [8, 9, 10, 11, 12] });
    expect(alTildarConRango({ min: 8, max: 12 }, false)).toEqual({ tipo: 'anotar-el-menor', repeticiones: 8 });
  });

  test('los textos son los de la decisión', () => {
    expect(TEXTOS_DEL_RANGO.pregunta).toBe('¿Cuántas hiciste?');
    expect(TEXTOS_DEL_RANGO.avisoNoPreguntarMas).toBe('Listo. Desde ahora, al tildar una serie con rango se anota el número menor (por ejemplo, 8 en «8 a 12»). Lo podés cambiar tocando el número.');
    expect(TEXTOS_DEL_RANGO.opcion(10)).toBe('10 repeticiones');
    expect(TEXTOS_DEL_RANGO.opcion(1)).toBe('1 repetición');
  });
});

describe('DL-231 · lo que se registra (la regla de siempre)', () => {
  const rango = objetivo({ min: 8, max: 12 }, { suggestedLoad: { value: 60, unit: 'kg' }, rir: 2 });

  test('lo elegido en el diálogo es de la persona: 10 escritas, la carga y el RIR del plan', () => {
    const r = serieAlTildar({ ...FILA_VACIA, repeticiones: '10' }, rango, 1, 'kg');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.serie).toMatchObject({ completedRepetitions: 10, load: { value: 60, unit: 'kg' }, rir: 2, recordedAs: 'TYPED', fieldOrigins: { completedRepetitions: 'PERSON', load: 'PLAN', rir: 'PLAN' } });
  });

  test('«No preguntar más»: el número menor sale del plan; sin nada escrito, la serie sigue siendo «como el plan»', () => {
    const r = serieAlTildar(FILA_VACIA, rango, 1, 'kg', 'WORKING', 'RIR', true, true);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.serie).toMatchObject({ completedRepetitions: 8, load: { value: 60, unit: 'kg' }, recordedAs: 'AS_PLANNED' });
    expect(r.serie.fieldOrigins).toBeUndefined();
    // Con la carga escrita, el 8 sigue saliendo del plan: nadie le atribuye a la persona un número que no dijo.
    const conCarga = serieAlTildar({ ...FILA_VACIA, carga: '62,5' }, rango, 1, 'kg', 'WORKING', 'RIR', true, true);
    expect(conCarga.ok && conCarga.serie).toMatchObject({ completedRepetitions: 8, load: { value: 62.5 }, recordedAs: 'TYPED', fieldOrigins: { completedRepetitions: 'PLAN', load: 'PERSON' } });
  });

  test('sin «No preguntar más», la regla no cambia: un rango no se convierte solo en un número', () => {
    const sinCarga = objetivo({ min: 8, max: 12 });
    const r = serieAlTildar(FILA_VACIA, sinCarga, 1, 'kg');
    expect(r.ok).toBe(false);
    const conCarga = serieAlTildar(FILA_VACIA, rango, 1, 'kg');
    expect(conCarga.ok && conCarga.serie.completedRepetitions).toBeNull();
  });

  test('el campo del diálogo se lee como el de la fila: un entero de 0 al máximo', () => {
    expect(leerRepeticionesEscritas('13')).toEqual({ ok: true, repeticiones: 13 });
    expect(leerRepeticionesEscritas('0')).toEqual({ ok: true, repeticiones: 0 });
    expect(leerRepeticionesEscritas('').ok).toBe(false);
    expect(leerRepeticionesEscritas('8,5')).toEqual({ ok: false, error: 'Las repeticiones van sin decimales.' });
    expect(leerRepeticionesEscritas('5000').ok).toBe(false);
    expect(leerRepeticionesEscritas('diez').ok).toBe(false);
  });
});

describe('DL-231 · la preferencia, por cuenta en este teléfono', () => {
  function almacen() {
    const datos = new Map<string, string>();
    return { datos, getItem: async (k: string) => datos.get(k) ?? null, setItem: async (k: string, v: string) => void datos.set(k, v) };
  }

  test('de fábrica se pregunta; «No preguntar más» se guarda por cuenta y avisa una sola vez', async () => {
    const a = almacen();
    const p = crearPreferenciasDelRango(a);
    expect(await p.leer('cuenta-a')).toEqual(PREFERENCIA_DE_FABRICA);
    expect(PREFERENCIA_DE_FABRICA.preguntar).toBe(true);
    expect(await p.noPreguntarMas('cuenta-a')).toEqual({ mostrarAviso: true });
    expect(p.actual('cuenta-a')).toEqual({ preguntar: false, avisoMostrado: true });
    expect(JSON.parse(a.datos.get(claveDeLaPreferencia('cuenta-a'))!)).toEqual({ preguntar: false, avisoMostrado: true });
    // Otra cuenta en el mismo teléfono sigue preguntando.
    expect(await p.leer('cuenta-b')).toEqual(PREFERENCIA_DE_FABRICA);
    // Volver a preguntar desde Perfil, y otra vez «No preguntar más»: el aviso ya se mostró.
    await p.cambiar('cuenta-a', true);
    expect(p.actual('cuenta-a')?.preguntar).toBe(true);
    expect(await p.noPreguntarMas('cuenta-a')).toEqual({ mostrarAviso: false });
  });

  test('se lee de lo guardado al volver a abrir la app; lo que no tiene la forma vale de fábrica', async () => {
    const a = almacen();
    await crearPreferenciasDelRango(a).noPreguntarMas('cuenta-a');
    expect(await crearPreferenciasDelRango(a).leer('cuenta-a')).toEqual({ preguntar: false, avisoMostrado: true });
    expect(preferenciaDe('no es json')).toEqual(PREFERENCIA_DE_FABRICA);
    expect(preferenciaDe('{"preguntar":"no"}')).toEqual(PREFERENCIA_DE_FABRICA);
  });

  test('si el teléfono no deja guardar, la elección vale igual mientras la app siga abierta', async () => {
    const p = crearPreferenciasDelRango({
      getItem: async () => {
        throw new Error('sin almacenamiento');
      },
      setItem: async () => {
        throw new Error('sin almacenamiento');
      },
    });
    expect(await p.leer('cuenta-a')).toEqual(PREFERENCIA_DE_FABRICA);
    expect(await p.cambiar('cuenta-a', false)).toBe(false);
    expect(p.actual('cuenta-a')?.preguntar).toBe(false);
  });

  test('revisión del PR 378: cambiar antes de terminar de leer espera lo guardado y no pisa el aviso ya mostrado', async () => {
    const a = almacen();
    a.datos.set(claveDeLaPreferencia('cuenta-a'), JSON.stringify({ preguntar: true, avisoMostrado: true }));
    let soltar: () => void = () => undefined;
    const lenta = { ...a, getItem: (k: string) => new Promise<string | null>((r) => (soltar = () => r(a.datos.get(k) ?? null))) };
    const p = crearPreferenciasDelRango(lenta);
    // Mientras se lee, no hay preferencia: la pantalla espera la lectura antes de decidir si pregunta.
    expect(p.actual('cuenta-a')).toBeNull();
    const noPreguntar = p.noPreguntarMas('cuenta-a');
    soltar();
    // El aviso ya se había mostrado: no se vuelve a mostrar, y queda guardado así.
    expect(await noPreguntar).toEqual({ mostrarAviso: false });
    expect(JSON.parse(a.datos.get(claveDeLaPreferencia('cuenta-a'))!)).toEqual({ preguntar: false, avisoMostrado: true });
    // Y volver a preguntar conserva el aviso mostrado.
    await p.cambiar('cuenta-a', true);
    expect(JSON.parse(a.datos.get(claveDeLaPreferencia('cuenta-a'))!)).toEqual({ preguntar: true, avisoMostrado: true });
  });
});