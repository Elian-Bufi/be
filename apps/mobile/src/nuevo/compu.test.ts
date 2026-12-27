import { describe, expect, test } from '@jest/globals';
import { aireAlCostado, AIRE_DE_LA_APP, COMPU, costadosDeInicio, entraLaFraseGrande, entranTresColumnas, esCompu, formaDe, lugarEnLaCompu } from './compu';
import { medidasDelMarco } from './medidas-del-marco';
import { crearPestanasEnLaCabecera } from './pestanas-en-la-cabecera';

describe('la app en una computadora', () => {
  test('empieza a los 1000 puntos de ancho: un teléfono, aun acostado, y una tableta parada siguen como siempre', () => {
    for (const ancho of [360, 412, 768, 915, 999]) expect(esCompu(ancho)).toBe(false);
    for (const ancho of [1000, 1024, 1480, 1920]) expect(esCompu(ancho)).toBe(true);
  });

  test('las tres columnas de Inicio entran recién a los 1240', () => {
    expect(entranTresColumnas(1024)).toBe(false);
    expect(entranTresColumnas(1239)).toBe(false);
    expect(entranTresColumnas(1240)).toBe(true);
  });

  test('en el teléfono el contenido no cambia de lugar', () => {
    for (const forma of ['escena', 'ancha', 'una'] as const) expect(lugarEnLaCompu({ ancho: 412, conCostado: false, forma })).toBeNull();
  });

  test('con los destinos al costado, el contenido empieza después de ellos y con el mismo aire a los dos lados', () => {
    const lugar = lugarEnLaCompu({ ancho: 1480, conCostado: true, forma: 'escena' });
    expect(lugar).toEqual({ marginLeft: COMPU.costado + COMPU.margen - AIRE_DE_LA_APP, marginRight: COMPU.margen - AIRE_DE_LA_APP });
    // El aire que ya trae la app completa el margen: nunca queda un margen negativo, que metería el contenido abajo del costado.
    expect(COMPU.margen).toBeGreaterThanOrEqual(AIRE_DE_LA_APP);
  });

  test('sin los destinos (la sesión), empieza en el borde', () => {
    expect(lugarEnLaCompu({ ancho: 1480, conCostado: false, forma: 'escena' })?.marginLeft).toBe(COMPU.margen - AIRE_DE_LA_APP);
  });

  test('una pantalla sin lugar propio va en una sola columna: ningún renglón cruza la ventana', () => {
    expect(formaDe('inicio')).toBe('escena');
    expect(formaDe('cuenta')).toBe('una');
    expect(lugarEnLaCompu({ ancho: 1920, conCostado: true, forma: formaDe('cuenta') })?.maxWidth).toBe(COMPU.una);
    expect(lugarEnLaCompu({ ancho: 1920, conCostado: true, forma: 'ancha' })?.maxWidth).toBe(COMPU.ancha);
  });

  test('en una ventana muy ancha el contenido queda al medio, y el título y el pie empiezan en la misma línea', () => {
    const aire = aireAlCostado({ ancho: 1920, conCostado: true, forma: 'ancha' });
    const izquierda = COMPU.costado + COMPU.margen + aire;
    expect(izquierda - COMPU.costado).toBe(1920 - (izquierda + COMPU.ancha));
    expect(lugarEnLaCompu({ ancho: 1920, conCostado: true, forma: 'ancha' })!.marginLeft + AIRE_DE_LA_APP).toBe(izquierda);
    // Una sola columna empieza donde empiezan las demás: al pasar de una pantalla a otra, el título no salta.
    expect(aireAlCostado({ ancho: 1920, conCostado: true, forma: 'una' })).toBe(aire);
  });

  test('una escena usa el ancho entero, y donde no sobra lugar no se corre nada', () => {
    expect(aireAlCostado({ ancho: 1920, conCostado: true, forma: 'escena' })).toBe(0);
    for (const ancho of [412, 1000, 1024, 1366, 1440]) expect(aireAlCostado({ ancho, conCostado: true, forma: 'ancha' })).toBe(0);
  });

  test('el aro de Inicio conserva su lugar en la ventana más angosta de tres columnas y en la más chica de dos', () => {
    const libre = (ancho: number): number => ancho - COMPU.costado - 2 * COMPU.margen;
    const tres = costadosDeInicio(COMPU.tresColumnas);
    expect(libre(COMPU.tresColumnas) - tres.izquierda - tres.derecha).toBeGreaterThanOrEqual(440);
    expect(libre(COMPU.desde) - costadosDeInicio(COMPU.desde).izquierda).toBeGreaterThanOrEqual(440);
  });

  test('una comida va en la letra grande; un nombre largo, en la mediana', () => {
    expect(entraLaFraseGrande({ antes: 'Ahora,', realce: 'el almuerzo', ancho: 340 })).toBe(true);
    expect(entraLaFraseGrande({ antes: 'Ahora,', realce: 'la media mañana', ancho: 340 })).toBe(true);
    expect(entraLaFraseGrande({ antes: 'Las', realce: 'milanesas de pollo con ensalada', ancho: 340 })).toBe(false);
    // Una palabra que no entra en el renglón se cortaría: tampoco.
    expect(entraLaFraseGrande({ antes: 'Miércoles,', realce: 'cena', ancho: 300 })).toBe(false);
  });

  test('con los destinos al costado la barra de abajo no ocupa lugar, aunque antes hubiera estado', () => {
    medidasDelMarco.medirLaBarra(72);
    expect(medidasDelMarco.leer().barra).toBe(72);
    medidasDelMarco.sinLaBarra();
    expect(medidasDelMarco.leer().barra).toBe(0);
  });
});

describe('las pestañas en la cabecera', () => {
  const HOY = { etiqueta: 'Qué ver', opciones: [{ valor: 'hoy', texto: 'Hoy' }, { valor: 'plan', texto: 'Plan' }], valor: 'hoy' };

  test('avisa si cambia lo que se ve, y no en cada dibujo de la pantalla', () => {
    const cabecera = crearPestanasEnLaCabecera();
    let avisos = 0;
    cabecera.suscribir(() => (avisos += 1));
    const elegir = { current: () => {} };
    cabecera.poner({ pestanas: HOY, elegir });
    cabecera.poner({ pestanas: { ...HOY }, elegir });
    expect(avisos).toBe(1);
    cabecera.poner({ pestanas: { ...HOY, valor: 'plan' }, elegir });
    expect(avisos).toBe(2);
  });

  test('una pantalla que se va retira las suyas, no las de la que acaba de entrar', () => {
    const cabecera = crearPestanasEnLaCabecera();
    const laQueSeVa = { current: () => {} };
    const laQueEntra = { current: () => {} };
    cabecera.poner({ pestanas: HOY, elegir: laQueSeVa });
    cabecera.poner({ pestanas: { ...HOY, etiqueta: 'Evolución' }, elegir: laQueEntra });
    cabecera.retirar(laQueSeVa);
    expect(cabecera.leer()?.pestanas.etiqueta).toBe('Evolución');
    cabecera.retirar(laQueEntra);
    expect(cabecera.leer()).toBeNull();
  });
});
