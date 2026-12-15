/**
 * DL-214 (crítica E09 de la 0.33): «Ver rutina» con el plan por serie, lo registrado cuando difiere, el calentamiento en
 * un renglón y la barra de lo registrado. Se prueba la lógica pura (`rutina-en-la-sesion.ts`) y, leyendo el código, que
 * la hoja mide la barra sin porcentajes, que la fila del activo no se toca y que «Finalizar» está al pie.
 *
 * Uso: cd apps/mobile && npx jest src/rutina-en-la-sesion.test.ts --runInBand (después de construir @be/domain).
 */
import { describe, expect, test } from '@jest/globals';
import { terminosProhibidosDeEntrenamientoEn } from '@be/domain';
import { renglonDelPlan, renglonesDelEjercicio, TEXTOS_DE_LA_RUTINA } from './rutina-en-la-sesion';
import type { FilaDeLaTabla } from './series-de-la-sesion';

// El jest de la APK compila sin los tipos de Node: lo poco que usa la lectura del código se declara acá.
declare const require: (modulo: string) => { readFileSync(ruta: string, codificacion: string): string; join(...partes: string[]): string };
declare const __dirname: string;
const { readFileSync } = require('fs');
const { join } = require('path');

const objetivo = (repetitions: { value: number } | { min: number; max: number } | null, carga: number | null, rir: number | null): FilaDeLaTabla['objetivo'] =>
  ({ repetitions, suggestedLoad: carga === null ? null : { value: carga, unit: 'kg' }, rir, restSeconds: 90 }) as FilaDeLaTabla['objetivo'];
const registrada = (reps: number | null, carga: number | null, rir: number | null) =>
  ({ setIndex: 0, load: carga === null ? null : { value: carga, unit: 'kg' }, completedRepetitions: reps, rir, perceivedExertion: null, recordedAs: 'TYPED' }) as NonNullable<FilaDeLaTabla['registrada']>;
const fila = (setIndex: number, o: Partial<FilaDeLaTabla> = {}): FilaDeLaTabla => ({
  setIndex,
  objetivo: objetivo({ value: 3 }, 125, 2),
  nota: null,
  planificada: true,
  tipo: 'WORKING',
  numero: setIndex,
  estado: 'sin-registrar',
  proteccion: null,
  registrada: null,
  ...o,
});

describe('el plan de cada serie, en el orden reps · peso · esfuerzo', () => {
  test('lo indicado, y lo que falta se omite: un faltante no es un cero', () => {
    expect(renglonDelPlan(objetivo({ value: 3 }, 125, 2))).toEqual({ texto: '3 reps · 125 kg · RIR 2', paraLeer: '3 repeticiones, 125 kilos, RIR 2' });
    expect(renglonDelPlan(objetivo({ min: 8, max: 10 }, null, null)).texto).toBe('8–10 reps');
    expect(renglonDelPlan(objetivo({ min: 8, max: 10 }, null, null)).paraLeer).toBe('de 8 a 10 repeticiones');
    expect(renglonDelPlan(objetivo({ value: 10 }, 0, 0)).texto).toBe('10 reps · 0 kg · RIR 0');
    expect(renglonDelPlan(objetivo(null, null, null)).texto).toBe('Sin indicar');
    expect(renglonDelPlan(null).texto).toBe('Sin indicar');
  });

  test('en un plan en RPE, el esfuerzo se dice en RPE', () => {
    expect(renglonDelPlan(objetivo({ value: 3 }, 125, 2), 'RPE').texto).toMatch(/^3 reps · 125 kg · RPE /);
  });
});

describe('los renglones de un ejercicio', () => {
  test('el calentamiento en un renglón, las efectivas con su número y lo registrado solo si difiere', () => {
    const filas = [
      fila(1, { tipo: 'WARM_UP', numero: null, estado: 'guardada', registrada: registrada(12, 60, null) }),
      fila(2, { tipo: 'WARM_UP', numero: null, estado: 'pendiente-de-enviar', registrada: registrada(8, 80, null) }),
      fila(3, { numero: 1, estado: 'guardada', registrada: registrada(3, 125, 2) }),
      fila(4, { numero: 2, estado: 'pendiente-de-enviar', registrada: registrada(2, 125, 3) }),
      fila(5, { numero: 3 }),
      fila(6, { numero: 4, objetivo: objetivo({ value: 4 }, 125, 2) }),
    ];
    const r = renglonesDelEjercicio(filas);
    expect(r.calentamiento).toEqual({ registrado: true });
    expect(r.efectivas.map((s) => [s.numero, s.plan, s.registrada, s.registradaDistinta])).toEqual([
      [1, '3 reps · 125 kg · RIR 2', true, null],
      [2, '3 reps · 125 kg · RIR 2', true, 'Registrada: 2 reps · 125 kg · RIR 3'],
      [3, '3 reps · 125 kg · RIR 2', false, null],
      [4, '4 reps · 125 kg · RIR 2', false, null],
    ]);
    expect(r.efectivas[0]!.paraLeer).toBe('Serie 1: 3 repeticiones, 125 kilos, RIR 2. Registrada');
    expect(r.efectivas[1]!.paraLeer).toBe('Serie 2: 3 repeticiones, 125 kilos, RIR 2. Registrada: 2 repeticiones, 125 kilos, RIR 3');
    expect(r.efectivas[2]!.paraLeer).toBe('Serie 3: 3 repeticiones, 125 kilos, RIR 2');
    // El calentamiento no cuenta en la barra.
    expect(r.avance).toEqual({ registradas: 2, planificadas: 4, completo: false });
  });

  test('sin calentamiento no hay renglón; una de más se lista «sin planificar» y no cuenta; al 100 %, completo', () => {
    const r = renglonesDelEjercicio([
      fila(1, { estado: 'guardada', registrada: registrada(3, 125, 2) }),
      fila(2, { estado: 'guardada', registrada: registrada(3, 125, 2) }),
      fila(3, { planificada: false, objetivo: null, estado: 'pendiente-de-enviar', registrada: registrada(5, 100, null) }),
    ]);
    expect(r.calentamiento).toBeNull();
    expect(r.efectivas[2]).toMatchObject({ numero: 3, plan: 'sin planificar', registradaDistinta: 'Registrada: 5 reps · 100 kg' });
    expect(r.avance).toEqual({ registradas: 2, planificadas: 2, completo: true });
    expect(renglonesDelEjercicio([fila(1, { tipo: 'WARM_UP', numero: null })]).calentamiento).toEqual({ registrado: false });
    expect(renglonesDelEjercicio([]).avance.completo).toBe(false);
  });

  test('un cardio muestra lo que indica el plan, no «Sin indicar» (la Caminata, capturas del 14/12)', () => {
    const r = renglonesDelEjercicio([fila(1, { objetivo: objetivo(null, null, null) })], 'RIR', '15 min');
    expect(r.efectivas[0]).toMatchObject({ numero: 1, plan: '15 min' });
    expect(r.efectivas[0]!.paraLeer).toBe('Serie 1: 15 min');
    expect(renglonesDelEjercicio([fila(1, { objetivo: objetivo(null, null, null) })]).efectivas[0]!.plan).toBe('Sin indicar');
  });

  test('los textos no califican ni dicen porcentajes', () => {
    const t = TEXTOS_DE_LA_RUTINA;
    const textos = [...(Object.values(t).filter((x) => typeof x === 'string') as string[]), t.serie(2), t.registradaComo('2 reps'), t.avance(2, 4), t.avanceParaLeer(2, 4), t.pasarA('Zancadas')];
    expect(textos.flatMap((x) => terminosProhibidosDeEntrenamientoEn(x))).toEqual([]);
    for (const x of textos) expect(x).not.toMatch(/volumen|cumplimiento|%|bien|mal\b/i);
    expect(t.avanceParaLeer(2, 4)).toBe('2 de 4 series registradas');
  });
});

describe('leyendo el código de la hoja', () => {
  const hoja = readFileSync(join(__dirname, 'pantallas', 'rutina-de-la-sesion.tsx'), 'utf8');
  test('la barra se mide y se llena en dp, sin porcentajes ni el atajo flex', () => {
    expect(hoja).toMatch(/onLayout=\{\(e\) => setAncho\(e\.nativeEvent\.layout\.width\)\}/);
    expect(hoja).toMatch(/width: Math\.round\(ancho \* llenado\)/);
    expect(hoja).not.toMatch(/\d%|flex: llenado/);
  });

  test('imagen de 56, la fila del activo con «Ahora» y sin pasar, el halo con movimiento reducido y «Finalizar» al pie', () => {
    expect(hoja).toMatch(/TAMANO_DE_LA_IMAGEN_EN_LA_RUTINA = 56/);
    expect(hoja).toMatch(/<Insignia texto=\{t\.ahora\} \/>/);
    expect(hoja).toMatch(/useMovimientoReducido\(\)/);
    expect(hoja).toMatch(/<Boton texto=\{t\.finalizar\} tipo="secundario" onPress=\{onFinalizar\} \/>/);
    expect(hoja).toMatch(/etiqueta=\{t\.cerrar\}/);
  });
});
