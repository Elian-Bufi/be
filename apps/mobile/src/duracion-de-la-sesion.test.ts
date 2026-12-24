import { describe, expect, test } from '@jest/globals';
import { parametrosDelCardio } from '@be/domain';
import { textoDeLaDuracionEstimada } from './duracion-de-la-sesion';

declare const require: (modulo: string) => { readFileSync(ruta: string, codificacion: string): string; join(...partes: string[]): string };
declare const __dirname: string;
const leer = (...partes: string[]) => require('node:fs').readFileSync(require('node:path').join(__dirname, ...partes), 'utf8');

/** Crítica de Dirección del 2026-12-03 · la tarjeta de la sesión en Hoy, sin «No iniciada» y con la duración estimada. */
const serie = (reps: number | null, descanso: number | null) => ({ target: { repetitions: reps === null ? null : { value: reps }, restSeconds: descanso } });

describe('la duración estimada de la sesión, en su tarjeta de Hoy', () => {
  test('«≈ N min» con la cuenta del website: descansos, 5 s por repetición y el cardio', () => {
    // 4 × 8 con 120 s: 8 min de descansos y 160 s de series (3 min) → 11 min.
    expect(textoDeLaDuracionEstimada({ prescriptions: [{ sets: [serie(8, 120), serie(8, 120), serie(8, 120), serie(8, 120)] }] })).toBe('≈ 11 min');
    // El cardio suma su duración indicada.
    const cardio = { sets: [{ target: { repetitions: null, restSeconds: null } }], professionalParameters: parametrosDelCardio({ duracionMinutos: 30, distancia: null, intensidad: null }) };
    expect(textoDeLaDuracionEstimada({ prescriptions: [cardio] })).toBe('≈ 30 min');
  });

  test('en un bloque en vueltas suma el descanso al terminar cada una', () => {
    // 3 × 12 sin pausa: 180 s de series (3 min); 3 vueltas con 90 s: 270 s de descansos (5 min).
    const curl = { exerciseGroupId: 'g-1', sets: [serie(12, 0), serie(12, 0), serie(12, 0)] };
    const vueltas = { groupId: 'g-1', label: 'Brazos', kind: 'ROUNDS' as const, rounds: 3, restAfterRoundSeconds: 90 };
    expect(textoDeLaDuracionEstimada({ prescriptions: [curl], exerciseGroups: [vueltas] })).toBe('≈ 8 min');
  });

  test('sin datos para estimarla, nada: no se inventa un número', () => {
    expect(textoDeLaDuracionEstimada({ prescriptions: [] })).toBeNull();
    expect(textoDeLaDuracionEstimada({ prescriptions: [{ sets: [serie(null, null)] }] })).toBeNull();
    const cardioSinDuracion = { sets: [{ target: { repetitions: null, restSeconds: null } }], professionalParameters: parametrosDelCardio({ duracionMinutos: null, distancia: null, intensidad: null }) };
    expect(textoDeLaDuracionEstimada({ prescriptions: [cardioSinDuracion] })).toBeNull();
  });

  test('la tarjeta: sin «No iniciada» (el botón ya lo dice), con la duración; Entrenamiento sin la hora y con las pestañas finas', () => {
    const pantalla = leer('pantallas', 'entrenamiento.tsx');
    expect(pantalla).toContain('{vista.texto === COPY_ENTRENAMIENTO.noIniciada ? null : <Insignia texto={vista.texto}');
    // Crítica del 4/12: con los descansos de cada serie (API-SER-02), no con la sesión de «Hoy», que no los trae.
    expect(pantalla).toContain('const estimada = useDuracionEstimada(token, o, sesionPerdida);');
    expect(pantalla).not.toContain('textoDeLaDuracionEstimada(o.plannedSession)');
    expect(leer('pantallas', 'plan-por-serie.tsx')).toContain('const estimada = useDuracionEstimada(token, o, sesionPerdida);');
    const gancho = leer('duracion-estimada.ts');
    expect(gancho).toContain('`entrenamiento-sesion:${ocurrencia.occurrenceId}`');
    expect(gancho).toContain('r?.ok ? textoDeLaDuracionEstimada(r.datos.data.session) : null');
    expect(pantalla).toMatch(/<Pestanas etiqueta="Qué ver de tu entrenamiento" opciones=\{VISTAS\} valor=\{vista\} alElegir=\{setVista\} fina \/>/);
    const ui = leer('ui.tsx');
    // Finas, pero el área que se toca sigue en 48 dp.
    expect(ui).toContain("pestanaFina: { minHeight: 36, paddingTop: 4 },");
    expect(ui).toContain('hitSlop={fina ? { top: 6, bottom: 6 } : undefined}');
  });

  test('0.36 · B: la tarjeta de Inicio, sin «No iniciada» ni «En el orden que armó tu profesional.», y «Otra sesión» al lado del nombre', () => {
    const inicio = leer('pantallas', 'inicio-entrenamiento.tsx');
    expect(inicio).toContain('{vista.texto === COPY_ENTRENAMIENTO.noIniciada ? null : <Insignia texto={vista.texto}');
    expect(inicio).not.toContain('TP.deDondeSaleElOrden');
    const sesion = inicio.slice(inicio.indexOf('function SesionDeHoy('), inicio.indexOf('function LaQueSigue('));
    expect(sesion.indexOf('{alLadoDelNombre}')).toBeLessThan(sesion.indexOf('<Insignia'));
    expect(inicio).toMatch(/alLadoDelNombre=\{[\s\S]*?<Boton texto=\{TP\.otraSesion\}/);
  });
});
