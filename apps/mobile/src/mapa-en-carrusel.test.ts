/**
 * El mapa corporal en carrusel y el recuadro de Progreso (maqueta de la app aprobada el 2026-12-03): el cambio contra la
 * primera toma (con «sin dato»), el reparto de las medidas en Miembros y Tronco, y la composición de las dos páginas sin
 * mover ningún sitio de la lámina.
 */
import { describe, expect, test } from '@jest/globals';
import { FIGURAS_DE_LA_LAMINA, type MedidaDeLaToma } from '@be/domain';
import {
  cambioContraLaPrimera,
  componerElCarrusel,
  diferenciaContraLaPrimera,
  flechaDelCambio,
  lecturaDeLaMedida,
  paginasConMedidas,
  repartirEnPaginas,
  sumaDePliegues,
  textoCortoDelCambio,
  textoLargoDelCambio,
  type PrimeraToma,
} from './mapa-en-carrusel';
import { baseDelPorcentaje, fechasQueEntran, nombreEnElSelector } from './medidas-en-el-mismo-tiempo';

/** Una medida de la toma, con lo que la lógica lee. */
function medida(metrica: string, value: number, unit = 'cm', grupo = `g-${metrica}`): MedidaDeLaToma {
  return {
    metrica,
    nombre: metrica,
    actual: { fecha: '2026-11-24', instante: 0, punto: { value, unit, comparabilityGroup: grupo, dataClass: 'MEASURED', correctionState: 'ORIGINAL' } },
    anterior: null,
    diferencia: null,
    motivoSinAnterior: 'SIN_PREVIA',
  } as unknown as MedidaDeLaToma;
}

const PRIMERA: PrimeraToma = {
  evaluacionId: 'ev-1',
  fecha: '2026-06-30',
  medidas: [medida('perimetro-brazo-flexionado', 28.9), medida('perimetro-cintura', 73.0), medida('pliegue-triceps', 15.1, 'mm'), medida('perimetro-cadera', 98.0, 'cm', 'otro-protocolo')],
  derivadas: [medida('suma-6-pliegues-isak', 89.6, 'mm'), medida('grasa-durnin-womersley-siri', 27.4, '%')],
};

describe('el cambio contra la primera toma', () => {
  test('resta contra la primera, con su signo y su unidad', () => {
    const c = cambioContraLaPrimera(medida('perimetro-brazo-flexionado', 30.1), 'ev-6', PRIMERA);
    expect(c).toEqual({ tipo: 'CAMBIO', delta: 1.2, unidad: 'cm', fecha: '2026-06-30' });
    expect(textoCortoDelCambio(c)).toBe('+1,2 cm');
    expect(flechaDelCambio(c)).toBe('sube');
    expect(textoCortoDelCambio(cambioContraLaPrimera(medida('perimetro-cintura', 70.4), 'ev-6', PRIMERA))).toBe('−2,6 cm');
    expect(flechaDelCambio(cambioContraLaPrimera(medida('perimetro-cintura', 70.4), 'ev-6', PRIMERA))).toBe('baja');
  });

  test('si la primera toma no tiene la medida, dice «sin dato» con su fecha: no resta contra un cero', () => {
    const c = cambioContraLaPrimera(medida('perimetro-tobillo', 21.2), 'ev-6', PRIMERA);
    expect(c).toEqual({ tipo: 'SIN_DATO', fecha: '2026-06-30' });
    expect(textoCortoDelCambio(c)).toBe('sin dato el 30 jun');
    expect(flechaDelCambio(c)).toBeNull();
    expect(textoLargoDelCambio(c)).toBe('La toma del 30 jun no tiene esta medida');
    expect(textoCortoDelCambio(c)).not.toMatch(/0,0|\+0|−0/);
  });

  test('con otro protocolo no se resta; la primera toma contra sí misma no tiene cambio', () => {
    expect(cambioContraLaPrimera(medida('perimetro-cadera', 98.5), 'ev-6', PRIMERA)).toEqual({ tipo: 'OTRO_GRUPO', fecha: '2026-06-30' });
    expect(textoCortoDelCambio(cambioContraLaPrimera(medida('perimetro-cadera', 98.5), 'ev-6', PRIMERA))).toBe('otro método el 30 jun');
    const misma = cambioContraLaPrimera(medida('perimetro-cintura', 73), 'ev-1', PRIMERA);
    expect(misma).toEqual({ tipo: 'ES_LA_PRIMERA' });
    expect(textoCortoDelCambio(misma)).toBe('primera toma');
  });

  test('sin cambio se dice con palabras, sin flecha; un % cambia en puntos', () => {
    const igual = cambioContraLaPrimera(medida('perimetro-cintura', 73.0), 'ev-6', PRIMERA);
    expect(textoCortoDelCambio(igual)).toBe('sin cambio');
    expect(flechaDelCambio(igual)).toBeNull();
    expect(diferenciaContraLaPrimera(-2.3, '%')).toBe('−2,3 puntos');
    expect(diferenciaContraLaPrimera(1, '%')).toBe('+1 punto');
    expect(lecturaDeLaMedida('Tríceps', '13,8 mm', cambioContraLaPrimera(medida('pliegue-triceps', 13.8, 'mm'), 'ev-6', PRIMERA), true)).toBe('Tríceps, posterior, 13,8 mm. −1,3 mm desde el 30 jun.');
  });

  test('la suma de 6 pliegues, con su cambio; sin la suma en la toma, nada', () => {
    const toma = { evaluacionId: 'ev-6', medidas: [], derivadas: [medida('suma-6-pliegues-isak', 77.4, 'mm')] };
    const suma = sumaDePliegues(toma, PRIMERA)!;
    expect(suma.valor).toBe('77,4 mm');
    expect(textoCortoDelCambio(suma.cambio)).toBe('−12,2 mm');
    expect(sumaDePliegues({ evaluacionId: 'ev-6', medidas: [], derivadas: [] }, PRIMERA)).toBeNull();
  });
});

describe('el reparto en Miembros y Tronco', () => {
  test('perímetros: brazo, antebrazo, muñeca, muslo, pantorrilla y tobillo en Miembros; el resto en Tronco', () => {
    const medidas = ['perimetro-cuello', 'perimetro-brazo-relajado', 'perimetro-brazo-flexionado', 'perimetro-cintura', 'perimetro-cadera', 'perimetro-muslo', 'perimetro-pantorrilla', 'perimetro-tobillo', 'peso'].map((m) => medida(m, 1));
    const r = repartirEnPaginas('PERIMETROS', medidas);
    expect([...r.MIEMBROS].sort()).toEqual(['perimetro-brazo-flexionado', 'perimetro-brazo-relajado', 'perimetro-muslo', 'perimetro-pantorrilla', 'perimetro-tobillo']);
    expect([...r.TRONCO].sort()).toEqual(['perimetro-cadera', 'perimetro-cintura', 'perimetro-cuello']);
    // El peso no tiene sitio en la figura: no va en ninguna página.
    expect([...r.MIEMBROS, ...r.TRONCO]).not.toContain('peso');
  });

  test('pliegues: tríceps, bíceps, muslo y pantorrilla en Miembros; subescapular, cresta ilíaca, supraespinal y abdominal en Tronco', () => {
    const medidas = ['pliegue-triceps', 'pliegue-biceps', 'pliegue-muslo-frontal', 'pliegue-pantorrilla', 'pliegue-subescapular', 'pliegue-cresta-iliaca', 'pliegue-supraespinal', 'pliegue-abdominal'].map((m) => medida(m, 1, 'mm'));
    const r = repartirEnPaginas('PLIEGUES', medidas);
    expect([...r.MIEMBROS].sort()).toEqual(['pliegue-biceps', 'pliegue-muslo-frontal', 'pliegue-pantorrilla', 'pliegue-triceps']);
    expect([...r.TRONCO].sort()).toEqual(['pliegue-abdominal', 'pliegue-cresta-iliaca', 'pliegue-subescapular', 'pliegue-supraespinal']);
    // Los perímetros no se cuelan en la familia de los pliegues.
    expect(repartirEnPaginas('PLIEGUES', [medida('perimetro-cintura', 70)])).toEqual({ MIEMBROS: [], TRONCO: [] });
  });

  test('sin miembros medidos, el carrusel tiene una sola página', () => {
    expect(paginasConMedidas(repartirEnPaginas('PERIMETROS', [medida('perimetro-cintura', 70)]))).toEqual(['TRONCO']);
  });
});

describe('la composición del carrusel', () => {
  const toma = {
    evaluacionId: 'ev-6',
    medidas: ['perimetro-brazo-relajado', 'perimetro-brazo-flexionado', 'perimetro-antebrazo', 'perimetro-muneca', 'perimetro-muslo', 'perimetro-pantorrilla', 'perimetro-tobillo', 'perimetro-cuello', 'perimetro-hombros', 'perimetro-pecho', 'perimetro-cintura', 'perimetro-abdomen', 'perimetro-cadera'].map((m) => medida(m, 30)),
  };
  const entrada = { ancho: 328, alto: 480, sexo: 'MUJER' as const, familia: 'PERIMETROS' as const, toma, primera: PRIMERA, escalaDeLetra: 1 };

  test('dos páginas: el cuerpo se corre y ningún sitio se mueve respecto de la figura', () => {
    const c = componerElCarrusel(entrada)!;
    expect(c.paginas.map((p) => p.pagina)).toEqual(['MIEMBROS', 'TRONCO']);
    const [miembros, tronco] = c.paginas;
    // El mismo cuerpo, del mismo tamaño, corrido a la izquierda en Tronco.
    expect(miembros!.imagen.ancho).toBe(tronco!.imagen.ancho);
    expect(tronco!.imagen.x).toBeLessThan(miembros!.imagen.x);
    const figura = FIGURAS_DE_LA_LAMINA.MUJER.ENTERO;
    for (const p of c.paginas) {
      for (const s of p.sitios) {
        const lugar = figura.perimetros[s.clave as keyof typeof figura.perimetros]!;
        expect((s.cx - p.imagen.x) / p.imagen.ancho).toBeCloseTo(0.5 + lugar.x / 100, 6);
        expect((s.cy - p.imagen.y) / p.imagen.alto).toBeCloseTo(lugar.y / 100, 6);
      }
    }
  });

  test('las tarjetas van de un lado, una debajo de la otra, sin pisarse y con 48 dp o más', () => {
    const c = componerElCarrusel(entrada)!;
    for (const p of c.paginas) {
      const ordenadas = [...p.tarjetas].sort((a, b) => a.y - b.y);
      ordenadas.forEach((t, i) => {
        expect(t.alto).toBeGreaterThanOrEqual(48);
        if (i > 0) expect(t.y).toBeGreaterThanOrEqual(ordenadas[i - 1]!.y + ordenadas[i - 1]!.alto);
        expect(t.y + t.alto).toBeLessThanOrEqual(c.alto);
      });
      const centroDelCuerpo = p.imagen.x + p.imagen.ancho / 2;
      for (const t of p.tarjetas) expect(p.pagina === 'MIEMBROS' ? t.x + t.ancho < centroDelCuerpo : t.x > centroDelCuerpo).toBe(true);
    }
    expect(c.paginas[0]!.tarjetas.map((t) => t.clave)).toContain('perimetro-brazo-flexionado');
    expect(c.paginas[1]!.tarjetas.map((t) => t.clave)).toContain('perimetro-cintura');
  });

  test('cada tarjeta trae su cambio contra la primera, y «sin dato» si la primera no tiene la medida', () => {
    const c = componerElCarrusel(entrada)!;
    const todas = c.paginas.flatMap((p) => p.tarjetas);
    expect(todas.find((t) => t.clave === 'perimetro-brazo-flexionado')!.textoDelCambio).toBe('+1,1 cm');
    expect(todas.find((t) => t.clave === 'perimetro-tobillo')!.textoDelCambio).toBe('sin dato el 30 jun');
  });

  test('en Pliegues, los de la cara posterior dicen «· posterior»', () => {
    const pliegues = { evaluacionId: 'ev-6', medidas: [medida('pliegue-triceps', 13.8, 'mm'), medida('pliegue-subescapular', 10.2, 'mm'), medida('pliegue-abdominal', 16.4, 'mm')] };
    const c = componerElCarrusel({ ...entrada, familia: 'PLIEGUES', toma: pliegues })!;
    const todas = c.paginas.flatMap((p) => p.tarjetas);
    expect(todas.find((t) => t.clave === 'pliegue-triceps')!.textoDelCambio).toBe('−1,3 mm · posterior');
    expect(todas.find((t) => t.clave === 'pliegue-subescapular')!.textoDelCambio).toBe('sin dato el 30 jun · posterior');
    expect(c.paginas.flatMap((p) => p.sitios).find((s) => s.clave === 'pliegue-subescapular')!.posterior).toBe(true);
    expect(c.paginas.flatMap((p) => p.sitios).every((s) => s.anillo === null)).toBe(true);
  });

  test('con la letra desde ×1,3 no hay carrusel: va la figura con números', () => {
    expect(componerElCarrusel({ ...entrada, escalaDeLetra: 1.3 })).toBeNull();
  });
});

describe('el recuadro de Progreso', () => {
  test('el selector nombra Peso, Cintura, Pliegues y el % de grasa; un % lleva su base', () => {
    expect(['peso', 'perimetro-cintura', 'suma-6-pliegues-isak', 'grasa-durnin-womersley-siri'].map(nombreEnElSelector)).toEqual(['Peso', 'Cintura', 'Pliegues', '% grasa']);
    expect(baseDelPorcentaje('%')).toBe('de la masa corporal');
    expect(baseDelPorcentaje('kg')).toBeNull();
  });

  test('las fechas del eje no se pisan: la primera y la última siempre', () => {
    expect(fechasQueEntran([0, 50, 100, 150, 200], 40)).toEqual([0, 1, 2, 3, 4]);
    expect(fechasQueEntran([0, 20, 40, 60, 200], 40)).toEqual([0, 2, 4]);
    expect(fechasQueEntran([0, 10], 40)).toEqual([1]);
    expect(fechasQueEntran([], 40)).toEqual([]);
  });
});
