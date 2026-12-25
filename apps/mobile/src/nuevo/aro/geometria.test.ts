/**
 * La geometría del aro (`geometria.ts`): dónde cae cada cosa, cuándo se apaga lo que llega arriba, cómo se abre la línea
 * donde va un plato y por dónde gira. Sin teléfono.
 *
 * Uso: cd apps/mobile && npx jest src/nuevo/aro/geometria.test.ts --runInBand.
 */
import { describe, expect, test } from '@jest/globals';
import {
  ALTO_MINIMO_DE_LA_ESCENA,
  arcosEntre,
  asoma,
  CORTES_DE_ASOMA,
  cuadroDeInicio,
  diametroDelPlato,
  enLaBanda,
  enUnHueco,
  escalaSegunAsoma,
  fraccion,
  frenado,
  giroDeLaHora,
  giroMasCorto,
  horaDeArriba,
  largoDeLaRaya,
  lejosDeArriba,
  lugarDeLaHora,
  medioHueco,
  paradaMasCercana,
  punto,
  radioDeLaMarca,
  rayas,
  separacionMinima,
  separar,
  tramosDeAsoma,
  trazoDelArco,
  vueltaDelPunto,
} from './geometria';

const cerca = (a: number, b: number, tolerancia = 1e-9) => expect(Math.abs(a - b)).toBeLessThan(tolerancia);

describe('los ángulos van en vueltas: 0 arriba, 0,25 a la derecha', () => {
  test('cada cuarto de vuelta cae donde tiene que caer', () => {
    const [arriba, derecha, abajo, izquierda] = [0, 0.25, 0.5, 0.75].map((a) => punto(100, 200, 50, a));
    cerca(arriba.x, 100); cerca(arriba.y, 150);
    cerca(derecha.x, 150); cerca(derecha.y, 200);
    cerca(abajo.x, 100); cerca(abajo.y, 250);
    cerca(izquierda.x, 50); cerca(izquierda.y, 200);
  });

  test('la fracción y la distancia a arriba valen también con vueltas negativas o de más', () => {
    cerca(fraccion(-0.25), 0.75);
    cerca(fraccion(2.1), 0.1);
    cerca(lejosDeArriba(0.9), 0.1);
    cerca(lejosDeArriba(-0.1), 0.1);
    cerca(lejosDeArriba(3.5), 0.5);
  });

  test('el ángulo de un toque es el inverso del punto', () => {
    for (const a of [0.05, 0.25, 0.4, 0.6, 0.9]) {
      const p = punto(206, 190, 148, a);
      cerca(fraccion(vueltaDelPunto(p.x, p.y, 206, 190)), a, 1e-9);
    }
  });
});

describe('lo que llega arriba se apaga, porque pasa al centro', () => {
  test('arriba no se ve, lejos se ve entero, y en el medio crece parejo', () => {
    expect(asoma(0)).toBe(0);
    cerca(asoma(CORTES_DE_ASOMA.apagado), 0);
    cerca(asoma(CORTES_DE_ASOMA.entero), 1);
    expect(asoma(0.25)).toBe(1);
    expect(asoma(0.5)).toBe(1);
    cerca(asoma((CORTES_DE_ASOMA.apagado + CORTES_DE_ASOMA.entero) / 2), 0.5);
    // Igual de un lado que del otro.
    cerca(asoma(0.04), asoma(-0.04));
    cerca(asoma(0.04), asoma(0.96));
  });

  test('achicarse nunca es desaparecer de golpe: de 60 % a 100 %', () => {
    expect(escalaSegunAsoma(0)).toBe(0.6);
    expect(escalaSegunAsoma(1)).toBe(1);
  });

  test('los tramos para animar dan lo mismo que la cuenta, en cualquier giro del rango', () => {
    const interpolar = (giros: number[], valores: number[], g: number) => {
      if (g <= giros[0]) return valores[0];
      for (let i = 1; i < giros.length; i++) {
        if (g <= giros[i]) return valores[i - 1] + ((valores[i] - valores[i - 1]) * (g - giros[i - 1])) / (giros[i] - giros[i - 1]);
      }
      return valores[valores.length - 1];
    };
    for (const a of [0, 0.13, 7.67 / 24, 0.5, 21 / 24, 0.999]) {
      const { giros, valores } = tramosDeAsoma(a, -4, 3);
      // La animación pide los puntos en orden creciente.
      for (let i = 1; i < giros.length; i++) expect(giros[i]).toBeGreaterThan(giros[i - 1]);
      for (let g = -4; g <= 3; g += 0.0137) cerca(interpolar(giros, valores, g), asoma(a + g), 1e-9);
    }
  });
});

describe('dónde va el aro en Inicio', () => {
  test('en el teléfono el radio es el 36 % del ancho, centrado, con lugar arriba para la hora', () => {
    const c = cuadroDeInicio(412, 420);
    cerca(c.R, 412 * 0.36);
    expect(c.cx).toBe(206);
    // Arriba del aro quedan al menos 36 para la marca y la hora.
    expect(c.cy - c.R).toBeGreaterThanOrEqual(36);
    expect(c.cy + c.R).toBeLessThanOrEqual(420);
  });

  test('con poco alto lo limita el alto, y nunca da un radio negativo', () => {
    const c = cuadroDeInicio(375, ALTO_MINIMO_DE_LA_ESCENA);
    cerca(c.R, (ALTO_MINIMO_DE_LA_ESCENA - 80) / 2);
    expect(c.cy + c.R).toBeLessThanOrEqual(ALTO_MINIMO_DE_LA_ESCENA);
    expect(cuadroDeInicio(320, 40).R).toBe(0);
  });

  test('en una pantalla ancha lo limitan el alto y un tope', () => {
    cerca(cuadroDeInicio(1280, 600).R, 600 * 0.375);
    expect(cuadroDeInicio(1920, 1200).R).toBe(330);
    expect(cuadroDeInicio(700, 900).R).toBeLessThan(900 * 0.375);
  });
});

describe('las rayas y la marca', () => {
  test('el día tiene 24 rayas, una por hora, y una mayor cada 6', () => {
    const r = rayas();
    expect(r).toHaveLength(24);
    expect(r.filter((x) => x.mayor).map((x) => x.vuelta * 24)).toEqual([0, 6, 12, 18]);
    expect(largoDeLaRaya(150, true)).toBeGreaterThan(largoDeLaRaya(150, false));
  });

  test('la marca de arriba no baja de 8, y la hora de arriba sale del giro, al minuto', () => {
    expect(radioDeLaMarca(100)).toBe(8);
    cerca(radioDeLaMarca(300), 15.6);
    expect(horaDeArriba(giroDeLaHora(13.25))).toBe(13.25);
    expect(horaDeArriba(giroDeLaHora(7 + 40 / 60))).toBe(Math.round((7 + 40 / 60) * 60) / 60);
    expect(horaDeArriba(0)).toBe(0);
    expect(horaDeArriba(giroDeLaHora(13.25) - 3)).toBe(13.25);
    // Casi medianoche se lee 0:00, no 24:00.
    expect(horaDeArriba(giroDeLaHora(23.9999))).toBe(0);
  });
});

describe('lo que va montado en el aro', () => {
  test('un plato nunca mide menos de 40, y la separación mínima alcanza para que dos no se pisen', () => {
    expect(diametroDelPlato(100)).toBe(40);
    cerca(diametroDelPlato(148), 148 * 0.342);
    for (const R of [86, 120, 148, 225, 330]) {
      const arco = separacionMinima(R) * 2 * Math.PI * R;
      expect(arco).toBeGreaterThanOrEqual(diametroDelPlato(R));
    }
  });

  test('dos cosas a la misma hora se corren lo justo, y la del centro no se mueve', () => {
    const lejos = 0.07;
    const m = [
      { clave: 'desayuno', vuelta: 8 / 24 },
      { clave: 'almuerzo', vuelta: 13 / 24 },
      { clave: 'sesion', vuelta: 13.2 / 24 },
      { clave: 'cena', vuelta: 21 / 24 },
    ];
    const conAlmuerzo = separar(m, 'almuerzo', lejos);
    expect(conAlmuerzo.map((x) => x.clave)).toEqual(['desayuno', 'almuerzo', 'sesion', 'cena']);
    cerca(conAlmuerzo[1].vuelta, 13 / 24);
    cerca(conAlmuerzo[2].vuelta, 13 / 24 + lejos);
    cerca(conAlmuerzo[0].vuelta, 8 / 24);
    cerca(conAlmuerzo[3].vuelta, 21 / 24);
    // Con la sesión en el centro, el que se corre es el almuerzo, para el otro lado.
    const conSesion = separar(m, 'sesion', lejos);
    cerca(conSesion[2].vuelta, 13.2 / 24);
    cerca(conSesion[1].vuelta, 13.2 / 24 - lejos);
    // Sin nada en el centro, se acomodan desde la primera.
    const sinCentro = separar(m, null, lejos);
    cerca(sinCentro[0].vuelta, 8 / 24);
    cerca(sinCentro[2].vuelta, 13 / 24 + lejos);
  });

  test('tres seguidas se empujan en cadena, y lo que ya está lejos no se toca', () => {
    const r = separar([{ clave: 'a', vuelta: 0.5 }, { clave: 'b', vuelta: 0.5 }, { clave: 'c', vuelta: 0.51 }, { clave: 'd', vuelta: 0.9 }], 'a', 0.07);
    cerca(r[0].vuelta, 0.5);
    cerca(r[1].vuelta, 0.57);
    cerca(r[2].vuelta, 0.64);
    cerca(r[3].vuelta, 0.9);
  });
});

describe('la línea se abre donde va un plato', () => {
  const R = 148;

  test('sin nada montado es la vuelta entera, y se dibuja en dos mitades', () => {
    expect(arcosEntre([], R)).toEqual([{ desde: 0, hasta: 1 }]);
    const trazo = trazoDelArco(206, 190, R, { desde: 0, hasta: 1 });
    expect(trazo.match(/A/g)).toHaveLength(2);
    expect(trazo.startsWith('M206 42')).toBe(true);
  });

  test('cada hueco ocupa lo que mide el plato con su margen, y los arcos van de uno al siguiente', () => {
    const huecos = [{ vuelta: 8 / 24, radio: 30 }, { vuelta: 17 / 24, radio: 30 }];
    const m = medioHueco(30, R);
    // La cuerda del medio hueco mide el radio del hueco.
    cerca(2 * R * Math.sin((m * 2 * Math.PI) / 2), 30, 1e-9);
    const arcos = arcosEntre(huecos, R);
    expect(arcos).toHaveLength(2);
    cerca(arcos[0].desde, 8 / 24 + m);
    cerca(arcos[0].hasta, 17 / 24 - m);
    cerca(arcos[1].desde, 17 / 24 + m);
    cerca(arcos[1].hasta, 1 + 8 / 24 - m);
    // Entre los arcos y los huecos suman la vuelta entera.
    cerca(arcos.reduce((t, a) => t + a.hasta - a.desde, 0) + 4 * m, 1);
  });

  test('dos huecos que se tocan se unen, también cuando uno da la vuelta por arriba', () => {
    const juntos = arcosEntre([{ vuelta: 0.5, radio: 30 }, { vuelta: 0.52, radio: 30 }], R);
    expect(juntos).toHaveLength(1);
    const m = medioHueco(30, R);
    cerca(juntos[0].desde, 0.52 + m);
    cerca(juntos[0].hasta, 1 + 0.5 - m);
    const porArriba = arcosEntre([{ vuelta: 0.99, radio: 30 }, { vuelta: 0.01, radio: 30 }], R);
    expect(porArriba).toHaveLength(1);
    cerca(porArriba[0].desde, 0.01 + m);
    cerca(porArriba[0].hasta, 0.99 - m);
  });

  test('una raya que cae en un hueco no se dibuja, y una que no, sí', () => {
    const huecos = [{ vuelta: 8 / 24, radio: 30 }];
    expect(enUnHueco(8 / 24, huecos, R)).toBe(true);
    expect(enUnHueco(8 / 24 + medioHueco(30, R) * 0.9, huecos, R)).toBe(true);
    expect(enUnHueco(9 / 24, huecos, R)).toBe(false);
    expect(enUnHueco(8 / 24 + 1, huecos, R)).toBe(true);
    expect(enUnHueco(0.999, [{ vuelta: 0.001, radio: 30 }], R)).toBe(true);
  });

  test('un arco de más de media vuelta se marca como arco largo', () => {
    expect(trazoDelArco(0, 0, 100, { desde: 0, hasta: 0.25 })).toBe('M0 -100A100 100 0 0 1 100 0');
    expect(trazoDelArco(0, 0, 100, { desde: 0, hasta: 0.75 })).toBe('M0 -100A100 100 0 1 1 -100 0');
  });
});

describe('girar', () => {
  test('va por el camino más corto: nunca más de media vuelta', () => {
    cerca(giroMasCorto(-0.1, -0.9), 0.1);
    cerca(giroMasCorto(0, -13 / 24), 11 / 24);
    cerca(giroMasCorto(2.3, 0.4), 2.4);
    for (const [d, h] of [[0, 0.3], [-1.7, 0.2], [5.2, -0.4]]) expect(Math.abs(giroMasCorto(d, h) - d)).toBeLessThanOrEqual(0.5 + 1e-9);
  });

  test('al soltar encaja en la parada más cercana a arriba', () => {
    const paradas = [8 / 24, 13 / 24, 17 / 24, 21 / 24];
    expect(paradaMasCercana(paradas, giroDeLaHora(13))).toBe(1);
    expect(paradaMasCercana(paradas, giroDeLaHora(14.9))).toBe(1);
    expect(paradaMasCercana(paradas, giroDeLaHora(15.1))).toBe(2);
    expect(paradaMasCercana(paradas, giroDeLaHora(1))).toBe(3);
    expect(paradaMasCercana(paradas, giroDeLaHora(13) + 2)).toBe(1);
  });

  test('el aro se agarra de su banda: ni del plato del centro ni de afuera', () => {
    const c = { cx: 206, cy: 190, R: 148 };
    expect(enLaBanda(206, 190, c)).toBe(false);
    expect(enLaBanda(206 + 148, 190, c)).toBe(true);
    expect(enLaBanda(206, 190 - 148 * 0.7, c)).toBe(true);
    expect(enLaBanda(206, 190 - 148 * 0.5, c)).toBe(false);
    expect(enLaBanda(206 + 148 * 1.4, 190, c)).toBe(false);
  });

  test('el frenado va de 0 a 1 sin pasarse, rápido al salir', () => {
    expect(frenado(0)).toBe(0);
    expect(frenado(1)).toBe(1);
    expect(frenado(0.5)).toBeGreaterThan(0.85);
    expect(frenado(2)).toBe(1);
    expect(frenado(-1)).toBe(0);
  });
});

describe('la hora al lado de cada plato', () => {
  test('en el teléfono no hay lugar al costado: va debajo del plato', () => {
    const cuadro = cuadroDeInicio(412, 420);
    const radio = diametroDelPlato(cuadro.R) / 2;
    const l = lugarDeLaHora({ vuelta: 8 / 24, radio, cuadro, ancho: 412, alto: 420 });
    expect(l).toEqual({ dx: 0, dy: radio + 12, debajo: true });
  });

  test('si debajo se saldría de la escena, va al costado, del lado de afuera', () => {
    // Con poco alto, el aro llega casi al borde de abajo de la escena: debajo del plato de más abajo no queda lugar.
    const cuadro = cuadroDeInicio(412, 360);
    const radio = diametroDelPlato(cuadro.R) / 2;
    const abajoALaDerecha = lugarDeLaHora({ vuelta: 0.49, radio, cuadro, ancho: 412, alto: 360 });
    expect(abajoALaDerecha).toEqual({ dx: radio + 28, dy: 0, debajo: false });
    expect(lugarDeLaHora({ vuelta: 0.51, radio, cuadro, ancho: 412, alto: 360 }).dx).toBe(-(radio + 28));
    // Un plato más arriba, en la misma escena, sí la lleva debajo.
    expect(lugarDeLaHora({ vuelta: 0.3, radio, cuadro, ancho: 412, alto: 360 }).debajo).toBe(true);
  });

  test('con lugar al costado, la hora va hacia afuera del aro', () => {
    const cuadro = cuadroDeInicio(1280, 640);
    const radio = diametroDelPlato(cuadro.R) / 2;
    const derecha = lugarDeLaHora({ vuelta: 0.25, radio, cuadro, ancho: 1280, alto: 640 });
    cerca(derecha.dx, radio + 33);
    cerca(derecha.dy, 0, 1e-9);
    expect(derecha.debajo).toBe(false);
    expect(lugarDeLaHora({ vuelta: 0.75, radio, cuadro, ancho: 1280, alto: 640 }).dx).toBeLessThan(0);
  });
});
