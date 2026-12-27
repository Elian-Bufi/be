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
  cajaDeLaHora,
  CORTES_DE_ASOMA,
  cuadroDeInicio,
  diametroDelPlato,
  enLaBanda,
  enLaLinea,
  escalaSegunAsoma,
  fraccion,
  frenado,
  giroDeLaHora,
  giroMasCorto,
  horaDeArriba,
  huecoDeLaHora,
  LARGO_MINIMO_DEL_ARCO,
  largoDeLaRaya,
  lejosDeArriba,
  lugarDeLaHora,
  lugaresDeLasHoras,
  medioAnchoDeLaHora,
  medioHueco,
  paradaMasCercana,
  pisaElRedondel,
  punto,
  radioDeLaMarca,
  rayas,
  separacionMinima,
  separar,
  sePisan,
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
    const arcos = arcosEntre([{ vuelta: 8 / 24, radio: 30 }], R);
    expect(enLaLinea(8 / 24, arcos)).toBe(false);
    expect(enLaLinea(8 / 24 + medioHueco(30, R) * 0.9, arcos)).toBe(false);
    expect(enLaLinea(9 / 24, arcos)).toBe(true);
    expect(enLaLinea(8 / 24 + 1, arcos)).toBe(false);
    expect(enLaLinea(0.999, arcosEntre([{ vuelta: 0.001, radio: 30 }], R))).toBe(false);
    // Sin huecos hay línea en toda la vuelta; sin línea, en ninguna.
    expect(enLaLinea(0, arcosEntre([], R))).toBe(true);
    expect(enLaLinea(0.3, [])).toBe(false);
  });

  test('entre dos platos casi pegados no queda un pedacito de línea suelto, ni su raya', () => {
    const m = medioHueco(30, R);
    const separados = (puntos: number) => arcosEntre([{ vuelta: 0.3, radio: 30 }, { vuelta: 0.3 + 2 * m + puntos / (2 * Math.PI * R), radio: 30 }], R);
    expect(separados(LARGO_MINIMO_DEL_ARCO - 1)).toHaveLength(1);
    expect(separados(LARGO_MINIMO_DEL_ARCO + 1)).toHaveLength(2);
    expect(enLaLinea(0.3 + m + 4 / (2 * Math.PI * R), separados(LARGO_MINIMO_DEL_ARCO - 1))).toBe(false);
    expect(enLaLinea(0.3 + m + 4 / (2 * Math.PI * R), separados(LARGO_MINIMO_DEL_ARCO + 1))).toBe(true);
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

describe('la línea se abre debajo de la hora de un plato', () => {
  // Un teléfono de 412 de ancho: al costado no hay lugar, y la hora va debajo del plato.
  const cuadro = cuadroDeInicio(412, 377);
  const radio = diametroDelPlato(cuadro.R) / 2;
  const hora = (vuelta: number) => lugarDeLaHora({ vuelta, radio, cuadro, ancho: 412, alto: 377 });

  test('a la derecha del aro, la línea baja derecha y la hora queda encima: se abre ahí, un poco después del plato', () => {
    const lugar = hora(0.25);
    expect(lugar.debajo).toBe(true);
    const hueco = huecoDeLaHora({ vuelta: 0.25, lugar, cuadro });
    expect(hueco).not.toBeNull();
    expect(hueco?.vuelta).toBeGreaterThan(0.25);
    expect(hueco?.vuelta).toBeLessThan(0.32);
    // Alcanza para el alto de la hora (9 a cada lado, más el margen), no para su ancho.
    expect(hueco?.radio).toBeGreaterThanOrEqual(13);
    expect(hueco?.radio).toBeLessThan(20);
  });

  test('a la izquierda, lo mismo del otro lado: un poco antes del plato', () => {
    const hueco = huecoDeLaHora({ vuelta: 0.75, lugar: hora(0.75), cuadro });
    expect(hueco?.vuelta).toBeLessThan(0.75);
    expect(hueco?.vuelta).toBeGreaterThan(0.68);
  });

  test('el hueco de la hora corta el arco y esconde la raya que cae ahí', () => {
    const hueco = huecoDeLaHora({ vuelta: 0.25, lugar: hora(0.25), cuadro });
    if (!hueco) throw new Error('se esperaba un hueco');
    expect(enLaLinea(hueco.vuelta, arcosEntre([hueco], cuadro.R))).toBe(false);
    expect(enLaLinea(0.5, arcosEntre([hueco], cuadro.R))).toBe(true);
    const arcos = arcosEntre([hueco], cuadro.R);
    expect(arcos).toHaveLength(1);
    expect(arcos[0].desde).toBeGreaterThan(hueco.vuelta);
  });

  test('si la línea no la toca, no pide hueco', () => {
    expect(huecoDeLaHora({ vuelta: 0.25, lugar: { dx: 60, dy: 0, debajo: false }, cuadro })).toBeNull();
    // Abajo del todo, debajo del plato es afuera del aro: la línea queda lejos.
    expect(huecoDeLaHora({ vuelta: 0.5, lugar: { dx: 0, dy: radio + 30, debajo: true }, cuadro })).toBeNull();
  });
});

describe('ninguna hora pisa a otra, a un plato ni a las flechas', () => {
  // Un día de verdad: cuatro comidas y una sesión. Cada una pasa por el centro, en los tamaños de teléfono que usa BE.
  const dia = [
    { clave: 'desayuno', hora: 7.73, escala: 1 },
    { clave: 'almuerzo', hora: 13.25, escala: 1 },
    { clave: 'merienda', hora: 17.33, escala: 1 },
    { clave: 'sesion', hora: 18.7, escala: 0.7 },
    { clave: 'cena', hora: 20.97, escala: 1 },
  ];
  const flechas = (ancho: number, alto: number) => [20, ancho - 64].map((x) => ({ x, y: alto - 44, ancho: 44, alto: 44 }));

  const escena = (ancho: number, alto: number, centro: string, letra = 1) => {
    const cuadro = cuadroDeInicio(ancho, alto);
    const diametro = diametroDelPlato(cuadro.R);
    const montados = separar(dia.map((d) => ({ clave: d.clave, vuelta: d.hora / 24 })), centro, separacionMinima(cuadro.R));
    const giro = -(montados.find((m) => m.clave === centro)?.vuelta ?? 0);
    const platos = montados
      .map((m) => ({ clave: m.clave, vuelta: m.vuelta + giro, radio: (diametro * (dia.find((d) => d.clave === m.clave)?.escala ?? 1)) / 2, conHora: true }))
      .filter((p) => asoma(p.vuelta) >= 0.5);
    const q = radioDeLaMarca(cuadro.R);
    const arriba = [
      { x: cuadro.cx - q, y: cuadro.cy - cuadro.R - q, ancho: 2 * q, alto: 2 * q },
      { x: cuadro.cx - 23, y: cuadro.cy - cuadro.R - q - 24, ancho: 46, alto: 18 },
    ];
    const estorbos = [...arriba, ...flechas(ancho, alto)];
    const lugares = lugaresDeLasHoras({ platos, cuadro, ancho, alto, estorbos, letra });
    return { cuadro, platos, estorbos, lugares };
  };

  const TAMANOS: [number, number][] = [[360, 252], [375, 252], [375, 300], [393, 320], [412, 330], [412, 377], [430, 390]];

  test.each(TAMANOS)('en una escena de %i por %i, con cualquiera en el centro', (ancho, alto) => {
    for (const { clave: centro } of dia) {
      for (const letra of [1, 1.3]) {
        const { cuadro, platos, estorbos, lugares } = escena(ancho, alto, centro, letra);
        const cajas = [...lugares].map(([clave, lugar]) => {
          const plato = platos.find((p) => p.clave === clave);
          if (!plato) throw new Error('una hora sin plato');
          const p = punto(cuadro.cx, cuadro.cy, cuadro.R, plato.vuelta);
          return { clave, caja: cajaDeLaHora(p.x, p.y, lugar, letra) };
        });
        cajas.forEach(({ clave, caja }, i) => {
          expect(caja.x).toBeGreaterThanOrEqual(0);
          expect(caja.x + caja.ancho).toBeLessThanOrEqual(ancho);
          expect(caja.y + caja.alto).toBeLessThanOrEqual(alto);
          expect(estorbos.some((o) => sePisan(caja, o))).toBe(false);
          expect(cajas.some((o, j) => j !== i && sePisan(caja, o.caja))).toBe(false);
          for (const o of platos) {
            if (o.clave === clave) continue;
            const p = punto(cuadro.cx, cuadro.cy, cuadro.R, o.vuelta);
            expect(pisaElRedondel(caja, p.x, p.y, o.radio)).toBe(false);
          }
        });
        // Buscar lugar no es esconder: con la letra a su tamaño, todas lo encuentran.
        if (letra === 1) expect(lugares.size).toBe(platos.length);
      }
    }
  });

  test('«en curso» es más largo que una hora: se corre lo justo para no tocar su plato', () => {
    const cuadro = cuadroDeInicio(1280, 640);
    const radio = 26;
    expect(medioAnchoDeLaHora('13:09')).toBe(23);
    const medio = medioAnchoDeLaHora('en curso');
    expect(medio).toBeGreaterThan(33);
    for (const vuelta of [0.2, 0.25, 0.3, 0.7, 0.75, 0.8]) {
      const plato = { clave: 'a', vuelta, radio, conHora: true, medio };
      const lugar = lugaresDeLasHoras({ platos: [plato], cuadro, ancho: 1280, alto: 640 }).get('a')!;
      const { x, y } = punto(cuadro.cx, cuadro.cy, cuadro.R, vuelta);
      expect(pisaElRedondel(cajaDeLaHora(x, y, lugar, 1, medio), x, y, radio + 2)).toBe(false);
    }
  });

  test('con lugar de sobra, cada una va donde siempre', () => {
    const cuadro = cuadroDeInicio(1280, 640);
    const radio = diametroDelPlato(cuadro.R) / 2;
    const lugares = lugaresDeLasHoras({ platos: [{ clave: 'a', vuelta: 0.25, radio, conHora: true }], cuadro, ancho: 1280, alto: 640 });
    expect(lugares.get('a')).toEqual(lugarDeLaHora({ vuelta: 0.25, radio, cuadro, ancho: 1280, alto: 640 }));
  });

  test('un plato sin hora no la lleva, pero las otras lo esquivan', () => {
    const cuadro = cuadroDeInicio(412, 330);
    const radio = diametroDelPlato(cuadro.R) / 2;
    const platos = [
      { clave: 'a', vuelta: 0.5, radio, conHora: true },
      { clave: 'b', vuelta: 0.56, radio, conHora: false },
    ];
    const lugares = lugaresDeLasHoras({ platos, cuadro, ancho: 412, alto: 330 });
    expect(lugares.has('b')).toBe(false);
    const lugar = lugares.get('a');
    if (!lugar) throw new Error('se esperaba la hora de «a»');
    const a = punto(cuadro.cx, cuadro.cy, cuadro.R, 0.5);
    const b = punto(cuadro.cx, cuadro.cy, cuadro.R, 0.56);
    expect(pisaElRedondel(cajaDeLaHora(a.x, a.y, lugar), b.x, b.y, radio)).toBe(false);
  });

  test('si no hay ningún lugar libre, no se escribe', () => {
    const cuadro = cuadroDeInicio(412, 330);
    const lugares = lugaresDeLasHoras({ platos: [{ clave: 'a', vuelta: 0.25, radio: 21, conHora: true }], cuadro, ancho: 412, alto: 330, estorbos: [{ x: 0, y: 0, ancho: 412, alto: 330 }] });
    expect(lugares.size).toBe(0);
  });
});
