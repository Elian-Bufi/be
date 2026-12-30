/* Torso: máquinas de empuje y de tracción, brazos, tronco y las torres de peso corporal. */

EQ3.smith = {
  arma(p) {
    const f = p.f; const X = 0.86; const A = 2.2;
    for (const s of [-1, 1]) {
      H.larguero(f, s * X, -0.72, 0.72, { h: 0.065, w: 0.085 }); f.viga('marco', [[s * X, 0.07, -0.46], [s * X, A, -0.46], [s * X, A, 0.22], [s * X, 0.07, 0.22]], 0.065, 0.1, { curva: 0.1, up: [1, 0, 0], r: 0.016, pasos: 7 });
      const xr = s * (X - 0.09); f.eje('cromo', [xr, 0.1, 0.0], [xr, A - 0.03, 0.0], 0.0155, { lados: 18 }); f.eje('cromo', [xr, 0.1, -0.09], [xr, A - 0.03, -0.09], 0.0155, { lados: 18 }); for (const y of [0.085, A - 0.045]) f.bloque('panel', 0.09, 0.04, 0.16, en(xr, y, -0.045), { r: 0.008 });
      f.viga('calado', [[s * (X - 0.0), 0.3, -0.18], [s * (X - 0.0), A - 0.16, -0.18]], 0.03, 0.055, { up: [0, 0, 1], r: 0.005 }); for (const y of [0.3, A - 0.16]) f.viga('marco', [[s * X, y, -0.44], [s * X, y, 0.2]], 0.03, 0.05);
      f.bloque('acento', 0.05, 0.05, 0.07, en(xr, 0.5, 0.0), { r: 0.01 }); H.cartela(f, 0.15, en(s * X, 0.08, -0.41, 0, -PI / 2));
      for (const [y, l] of [[0.52, [20, 20]], [1.05, [10, 10]]]) { H.porta(f, [s * X, y, -0.51], [0, 0, -1], 0.17); H.carga(f, l, [s * X, y, -0.526], [0, 0, -1], { lados: 32 }); }
    }
    f.viga('marco', [[-X, A - 0.05, -0.46], [X, A - 0.05, -0.46]], 0.07, 0.09); f.viga('marco', [[-X, 0.28, -0.46], [X, 0.28, -0.46]], 0.06, 0.07); f.viga('marco', [[-X, A - 0.02, 0.22], [X, A - 0.02, 0.22]], 0.055, 0.07);
    f.chapa('panel', [[-0.46, -0.085], [0.46, -0.085], [0.46, 0.085], [-0.46, 0.085]], 0.012, en(0, A - 0.06, -0.405), { r: 0.03 }); f.letra('gim', 0.76, 0.1086, en(0, A - 0.06, -0.3982)); f.viga('luz', [[-0.42, A - 0.158, -0.406], [0.42, A - 0.158, -0.406]], 0.008, 0.005, { r: 0.001 });
    const b = p.parte('barra'); H.barra(b, { y: 1.34, z: 0, L: 2.16, discos: [20, 10] });
    for (const s of [-1, 1]) { b.bloque('panel', 0.07, 0.13, 0.17, en(s * (X - 0.09), 1.34, -0.045), { r: 0.014 }); b.chapa('marco', [[0, -0.02], [0.09, -0.035], [0.1, 0.01], [0.075, 0.02], [0.06, 0], [0, 0.02]], 0.012, en(s * (X - 0.16), 1.34, 0, 0, PI / 2), { r: 0.006 }); b.eje('acento', [s * (X - 0.17), 1.34, 0], [s * (X - 0.15), 1.34, 0], 0.024); }
  },
  gestos: [
    { n: 'Sentadilla en máquina Smith', quien: 'mujer', ve: [2.6, 1.25, 2.3], ritmo: [1.9, 0.35, 1.3, 0.5], fuerza: 'vuelta', pose(k, t, m) {
      // La barra va por el riel; los pies, un poco adelante, dejan bajar con la espalda más derecha.
      const inc = mez(0.05, 0.44, k); const zt = 0.15; const [a, h] = [m.hs + 0.05, -m.espalda * 0.9 - 0.012]; const y = mez(m.tob + pierna(m, 0.2) * 0.994, m.tob + m.canilla * 0.94, k); const by = y + Math.cos(inc) * a - Math.sin(inc) * h;
      return { pel: [0, y, -Math.sin(inc) * a - Math.cos(inc) * h], libre: true, inc, cab: 0.45, manos: par(m.hx + 0.2, by, 0), pies: PISO(m.cx + 0.06, zt), punta: [0.3, 0, 1], rod: [0.34, 0.1, 1], antebrazo: [0.06, 1, mez(0.15, 0.3, k)], piezas: { barra: corre(0, by - 1.34, 0) } };
    } },
    { n: 'Press de hombros en máquina Smith', quien: 'hombre', ve: [2.6, 1.6, 2.3], ritmo: [1.2, 0.3, 1.8, 0.4], fuerza: 'ida', cosas: ['banco-alto'], pose(k, t, m) {
      // Sentado, con el banco ubicado para que la barra pase justo por delante de la cara.
      const p = sentado(m, 0.46, 0.5, -0.17, 0.14); const S = enTronco([p.pel[1], p.pel[2]], p.inc, m.hs, m.hz); const dz = -m.cara - 0.03 - S[1]; p.pel[2] += dz; const w = m.hx + 0.1; const y = mez(S[0] + 0.125, llega(m, p, w, 0), k);
      return { ...p, cab: 0, manos: par(w, y, 0), pies: par(0.24, 0, p.pel[2] + m.muslo * 0.98), rod: [0.35, 1, 0.6], punta: [0.25, 0, 1], antebrazo: [0, 1, -0.06], piezas: { barra: corre(0, y - 1.34, 0) }, cosas: [[0, 0, dz]] };
    } },
  ],
};

/** Asiento, respaldo y base de las máquinas de empuje; la torre queda atrás. */
const sillaTorso = (p, { y = 0.46, z = 0.0, inc = 0.1, alto = 0.82, h = 1.78, zt = -0.62, placas = 18, elige = 7, frente = 0.62 } = {}) => {
  const f = p.f; H.torre(p, { z: zt, h, placas, elige }); H.larguero(f, 0, zt + 0.08, frente, { h: 0.06, w: 0.085 }); H.pie(f, frente - 0.02, 0.66); H.asiento(f, { y, z: z - 0.035, w: 0.42, d: 0.32, zp: z }); const X = H.respaldo(f, { y: y + 0.06, z: z - 0.255, alto, w: 0.34, inc });
  f.viga('marco', [[0, 0.07, z - 0.4], [0, y + 0.7, z - 0.44]], 0.07, 0.09, { up: [0, 0, 1] }); f.viga('marco', [[0, y + 0.5, z - 0.44], [0, y + 0.5, zt]], 0.05, 0.06); return X;
};
/** Dónde está el eje de cada máquina y dónde arranca su agarre: [alto, adelante]. */
const PECHO = { P: [1.78, 0.17], h: [0.93, 0.085] };
const CONTRACTORA = { z: 0.06, r: 0.52, y: 0.95 };
const HOMBROS = { P: [1.3, -0.6], h: [1.12, -0.03] };
const LATERALES = { x: 0.235, y: 0.995 };
const REMO_M = { P: [1.72, 0.2], h: [0.95, 0.44] };
const BICEPS = { P: [0.894, 0.143], r: 0.332, a0: -0.44 };
const TRICEPS = { P: [0.57, -0.6], h: [0.715, -0.14] };
const ABDOMEN = { P: [0.8, -0.13], h: [1.325, -0.1] };
/** El banco de hiperextensiones: la inclinación de las piernas, el tobillo y el largo de pierna con el que se dibujó. */
const HIPER = { a: 0.725, to: [0.305, -0.636], l0: 0.871 };
/** Quien se sostiene de las manos: el tronco inclinado `inc` y el hombro donde pide `donde`. */
const colgado = (m, inc, mano, donde, mas = {}) => { let c = [0, 0]; const p = { pel: [0, 1, 0], inc, libre: true, ...mas }; let S = [m.hx, 1.4, 0]; for (let i = 0; i < 6; i++) { const T = donde(S); const n = enTronco([0, 0], inc, m.hs, m.hz); p.pel = [0, T[0] - n[0] - c[0], T[1] - n[1] - c[1]]; S = m.hombro(p, 1, mano); const q = enTronco([p.pel[1], p.pel[2]], inc, m.hs, m.hz); c = [S[1] - q[0], S[2] - q[1]]; } return p; };
/** Las piernas juntas en el aire: la rodilla doblada `g` y el tobillo corrido `b` radianes hacia atrás (negativo) de la cadera. */
const piernasJuntas = (m, pel, g, b) => { const R = pierna(m, g); return { pies: null, tobillos: [[-0.075, pel[1] - Math.cos(b) * R, pel[2] + Math.sin(b) * R], [0.075, pel[1] - Math.cos(b) * R + 0.02, pel[2] + Math.sin(b) * R - 0.03]], suela: [0, 0.5, 0.86], punta: [0, -0.86, 0.5], rod: [0.05, 0, 1] }; };
/** La dominada: del brazo estirado a la pera por encima de la barra, con la cara siempre por detrás. */
const dominada = (m, k, { by, bz, w }) => { const p = colgado(m, mez(-0.04, -0.2, k), [w, by, bz], (S) => { const z = bz - mez(0.015, m.cara + 0.035, suave(k / 0.32)); return [mez(by - Math.sqrt((m.brazo * 0.985) ** 2 - (w - S[0]) ** 2), by - m.coronilla * 0.25, k), z]; }); return { ...p, cab: 0.1, manos: par(w, by, bz), codosEn: null, antebrazo: [0.05, 1, 0.1] }; };

EQ3.pecho = {
  arma(p) {
    const f = p.f; const b = p.parte('brazos'); sillaTorso(p); const { P, h } = PECHO;
    f.viga('marco', [[0, 1.2, -0.44], [0, P[0], -0.38], [0, P[0], P[1]]], 0.07, 0.08, { curva: 0.08, up: [1, 0, 0] }); f.eje('acero', [-0.42, ...P], [0.42, ...P], 0.026); H.cubo(f, [0, ...P], [1, 0, 0], 0.06, 0.13);
    for (const s of [-1, 1]) { H.cubo(b, [s * 0.4, ...P], [s, 0, 0], 0.058, 0.07); b.viga('marco', [[s * 0.4, P[0], P[1]], [s * 0.44, 1.34, h[1] + 0.09], [s * 0.42, h[0] + 0.02, h[1] + 0.01]], 0.05, 0.075, { curva: 0.16, up: [1, 0, 0], r: 0.014 }); b.tubo('acero', [[s * 0.42, h[0] + 0.03, h[1] + 0.01], [s * 0.4, h[0] + 0.004, h[1]], [s * 0.2, h[0], h[1]]], 0.015, { curva: 0.03 }); H.agarre(b, [s * 0.355, h[0], h[1]], [s * 0.2, h[0], h[1]]); }
  },
  gestos: [{ n: 'Press de pecho en máquina', quien: 'hombre', ve: [2.1, 1.35, 2.1], ritmo: [1.1, 0.35, 1.7, 0.3], fuerza: 'ida', pose(k, t, m) {
    // Las manos salen de la altura del pecho y van derecho hacia adelante, casi sin subir.
    const { P, h } = PECHO; const p = { ...sentado(m, 0.46, 0.52, -0.255, 0.1), adelanta: mez(-0.1, 0.06, k) }; const x = 0.275; const L = Math.hypot(P[0] - h[0], h[1] - P[1]); const S = m.hombro(p, 1, [x, h[0], 0.3]); const z1 = S[2] + Math.sqrt((m.brazo * 0.975) ** 2 - (x - S[0]) ** 2 - (S[1] - h[0]) ** 2); const f0 = Math.asin((h[1] - P[1]) / L); const a = mez(0, Math.asin(lim((z1 - P[1]) / L, -0.9, 0.9)) - f0, k); const q = giraYZ(h, -a, P);
    return { ...p, cab: 0.1, manos: par(x, ...q), pies: par(0.2, 0, p.pel[2] + m.muslo * 0.98), rod: [0.25, 1, 0.6], punta: [0.2, 0, 1], antebrazo: [-0.3, 0.1, 1], piezas: { brazos: gira('x', -a, [0, ...P]), pila: corre(0, 0.05 + 0.27 * k, 0) } };
  } }],
};

EQ3.contractora = {
  arma(p) {
    const f = p.f; sillaTorso(p, { h: 1.95, z: 0.18, alto: 0.64, inc: 0.04, placas: 18, frente: 0.66 }); const yp = 1.86; const { z, r, y } = CONTRACTORA;
    f.viga('marco', [[0, 1.88, -0.62], [0, 1.94, z]], 0.1, 0.07); f.viga('marco', [[-0.26, 1.94, z], [0.26, 1.94, z]], 0.09, 0.06, { r: 0.016 }); f.viga('luz', [[-0.2, 1.94, z + 0.047], [0.2, 1.94, z + 0.047]], 0.006, 0.008, { r: 0.001 });
    for (const s of [-1, 1]) {
      H.cubo(f, [s * 0.2, 1.9, z], [0, 1, 0], 0.055, 0.05); const b = p.parte(s < 0 ? 'brazoD' : 'brazoI');
      b.torno('panel', [[0, 0], [0.056, 0], [0.06, 0.006], [0.06, 0.03], [0, 0.034]], en(s * 0.2, 1.842, z), 26); b.viga('marco', [[s * 0.2, yp - 0.005, z], [s * 0.2, yp - 0.005, z + r - 0.03], [s * 0.2, y + 0.2, z + r]], 0.05, 0.06, { curva: 0.12, up: [1, 0, 0], r: 0.014 });
      b.tubo('acero', [[s * 0.2, y + 0.21, z + r], [s * 0.2, y - 0.1, z + r]], 0.016); H.agarre(b, [s * 0.2, y + 0.085, z + r], [s * 0.2, y - 0.09, z + r], 0.019);
    }
  },
  gestos: [
    { n: 'Aperturas en máquina', quien: 'mujer', ve: [1.4, 1.5, 2.6], ritmo: [1.2, 0.4, 1.8, 0.3], fuerza: 'ida', pose(k, t, m) {
      // Los codos quedan apenas doblados y a la misma altura: se mueve solo el hombro, hasta que las manos se juntan adelante.
      const { z, r, y } = CONTRACTORA; const a = mez(1.3, -0.29, k); const p = { ...sentado(m, 0.46, 0.52, -0.075, 0.04), adelanta: mez(-0.12, 0.1, k) };
      return { ...p, cab: 0.1, manos: par(0.2 + Math.sin(a) * r, y, z + Math.cos(a) * r), dorso: [Math.cos(a), 0, -Math.sin(a)], pies: par(0.2, 0, Math.min(p.pel[2] + m.muslo * 0.9, 0.62 - m.puntera)), rod: [0.25, 1, 0.6], punta: [0.2, 0, 1], codo: [Math.cos(a), -0.16, -Math.sin(a)], piezas: { brazoD: gira('y', -a, [-0.2, 0, z]), brazoI: gira('y', a, [0.2, 0, z]), pila: corre(0, 0.03 + 0.3 * k, 0) } };
    } },
    { n: 'Vuelos posteriores en máquina', quien: 'hombre', ve: [1.4, 1.5, 2.6], mira: PI, lugar: [0, 0], ritmo: [1.2, 0.4, 1.8, 0.3], fuerza: 'ida', pose(k, t, m) {
      // De frente a la máquina, con el pecho en el respaldo: las manos arrancan adelante y se abren hasta la línea de los hombros.
      const { z, r, y } = CONTRACTORA; const a = mez(0.02, 1.48, k); const pel = [0, 0.46 + m.atras, 0.066 - m.torax];
      return { pel, libre: true, inc: 0.02, cab: 0.1, adelanta: mez(0.1, -0.14, k), manos: par(0.2 + Math.sin(a) * r, y, -z + Math.cos(a) * r), dorso: [Math.cos(a), 0, -Math.sin(a)], pies: par(0.38, 0, pel[2] + m.muslo * 0.5), rod: [1, 0.5, 0.55], punta: [0.5, 0, 1], codo: [Math.cos(a), -0.12, -Math.sin(a)], piezas: { brazoD: gira('y', PI + a, [-0.2, 0, z]), brazoI: gira('y', PI - a, [0.2, 0, z]), pila: corre(0, 0.03 + 0.24 * k, 0) } };
    } },
  ],
};

EQ3.hombros = {
  arma(p) {
    const f = p.f; const b = p.parte('brazos'); sillaTorso(p, { h: 1.72, alto: 0.84, inc: 0.08, zt: -0.6 }); const { P, h } = HOMBROS;
    for (const s of [-1, 1]) { f.viga('marco', [[s * 0.25, P[0], P[1]], [s * 0.36, P[0], P[1]]], 0.08, 0.08); H.cubo(f, [s * 0.36, ...P], [s, 0, 0], 0.062, 0.07); b.viga('marco', [[s * 0.42, ...P], [s * 0.46, P[0] - 0.06, -0.28], [s * 0.44, h[0] + 0.005, h[1] - 0.01]], 0.05, 0.08, { curva: 0.14, r: 0.014 }); b.tubo('acero', [[s * 0.44, h[0], h[1] - 0.03], [s * 0.42, h[0], h[1]], [s * 0.24, h[0], h[1]]], 0.015, { curva: 0.03 }); H.agarre(b, [s * 0.4, h[0], h[1]], [s * 0.24, h[0], h[1]]); }
  },
  gestos: [{ n: 'Press de hombros en máquina', quien: 'mujer', ve: [2, 1.5, 2.2], ritmo: [1.1, 0.35, 1.7, 0.3], fuerza: 'ida', pose(k, t, m) {
    const { P, h } = HOMBROS; const p = sentado(m, 0.46, 0.52, -0.255, 0.08); const L = Math.hypot(h[0] - P[0], h[1] - P[1]); const x = 0.32; const S = enTronco([p.pel[1], p.pel[2]], p.inc, m.hs, m.hz); const de = (y) => Math.asin(lim((y - P[0]) / L, -0.95, 0.95)); const a = mez(de(S[0] + 0.105), de(llega(m, p, x, -0.14, 1, 0.985)), k) - de(h[0]); const q = giraYZ(h, -a, P);
    return { ...p, cab: 0.1, manos: par(x, ...q), pies: par(0.2, 0, p.pel[2] + m.muslo * 0.98), rod: [0.25, 1, 0.6], punta: [0.2, 0, 1], antebrazo: [0, 1, 0], piezas: { brazos: gira('x', -a, [0, ...P]), pila: corre(0, 0.05 + 0.26 * k, 0) } };
  } }],
};

EQ3.laterales = {
  arma(p) {
    const f = p.f; sillaTorso(p, { h: 1.58, alto: 0.66, inc: 0.04, placas: 14, elige: 5, zt: -0.56, frente: 0.6 }); const { y } = LATERALES;
    for (const s of [-1, 1]) { const b = p.parte(s < 0 ? 'brazoD' : 'brazoI'); f.viga('marco', [[s * 0.1, y, -0.5], [s * 0.235, y, -0.46], [s * 0.235, y, -0.35]], 0.05, 0.06, { curva: 0.05 }); H.cubo(f, [s * 0.235, y, -0.325], [0, 0, 1], 0.055, 0.06); b.viga('marco', [[s * 0.235, y, -0.275], [s * 0.37, y - 0.3, -0.275], [s * 0.37, y - 0.33, -0.05]], 0.045, 0.055, { curva: 0.07, up: [0, 0, 1] }); b.cojin('tapiz', 0.13, 0.075, 0.3, en(s * 0.375, y - 0.24, -0.0, 0, 0, s * (PI / 2 + 0.32) * -1 + (s > 0 ? PI : -PI)), { r: 0.05, blando: 0.032 }); b.viga('marco', [[s * 0.37, y - 0.33, -0.08], [s * 0.42, y - 0.26, -0.0]], 0.04, 0.05); b.tubo('acero', [[s * 0.37, y - 0.33, -0.05], [s * 0.36, y - 0.335, 0.15], [s * 0.285, y - 0.33, 0.19], [s * 0.285, y - 0.16, 0.19]], 0.014, { curva: 0.035 }); H.agarre(b, [s * 0.285, y - 0.3, 0.19], [s * 0.285, y - 0.165, 0.19]); }
  },
  gestos: [{ n: 'Elevación lateral en máquina', quien: 'hombre', ve: [1.4, 1.4, 2.6], ritmo: [1.1, 0.4, 1.7, 0.3], fuerza: 'ida', pose(k, t, m) {
    // El eje de cada brazo de la máquina va en línea con el hombro; el codo queda en ángulo recto y empuja la almohadilla.
    const { x, y } = LATERALES; const p = sentado(m, 0.46, 0.52, -0.255, 0.04); const a = mez(0.3, 1.46, k); const g = a - 0.3; const baja = mez(0.06, mez(0.1, 0.2, lim((m.hx - 0.156) / 0.04)), k); /* el brazo empuja la almohadilla desde abajo, sin meterse */ const r = m.brazos(p, [Math.sin(a - baja), -Math.cos(a - baja), 0.08], [0, 0, 1], [Math.cos(a), Math.sin(a), 0]); const [dx, dy] = [0.05, -0.235]; const h = [x + dx * Math.cos(g) - dy * Math.sin(g), y + dx * Math.sin(g) + dy * Math.cos(g), Math.min(0.19, r.manos[1][2])];
    return { ...p, manos: par(...h), codosEn: r.codosEn, dorsos: r.dorsos, cab: 0.1, pies: par(0.2, 0, p.pel[2] + m.muslo * 0.98), rod: [0.25, 1, 0.6], punta: [0.2, 0, 1], piezas: { brazoD: gira('z', -g, [-x, y, 0]), brazoI: gira('z', g, [x, y, 0]), pila: corre(0, 0.03 + 0.22 * k, 0) } };
  } }],
};

EQ3['remo-maquina'] = {
  vuelta: true,
  arma(p) {
    const f = p.f; const b = p.parte('brazos'); H.torre(p, { z: 0.8, h: 1.8, cara: -1, placas: 16, elige: 6 }); H.larguero(f, 0, -0.56, 0.72, { h: 0.06, w: 0.085 }); H.pie(f, -0.52, 0.62); H.asiento(f, { y: 0.52, z: -0.24, w: 0.38, d: 0.36 });
    f.viga('marco', [[0, 0.06, 0.16], [0, 1.0, 0.13]], 0.07, 0.08, { up: [0, 0, 1] }); f.cojin('tapiz', 0.28, 0.09, 0.44, en(0, 1.0, 0.035, -PI / 2 + 0.03), { r: 0.06 }); f.bloque('panel', 0.18, 0.016, 0.32, en(0, 1.0, 0.09, -PI / 2 + 0.03), { r: 0.005 }); const { P, h } = REMO_M;
    f.eje('acero', [-0.36, ...P], [0.36, ...P], 0.024); f.viga('marco', [[0, 1.62, 0.78], [0, P[0], 0.66], [0, ...P]], 0.07, 0.08, { curva: 0.08, up: [1, 0, 0] }); H.cubo(f, [0, ...P], [1, 0, 0], 0.06, 0.13); for (const s of [-1, 1]) { H.plataforma(f, 0.16, 0.2, en(s * 0.18, 0.1, 0.3, -0.5), 0.016); H.cubo(b, [s * 0.34, ...P], [s, 0, 0], 0.055, 0.07); b.viga('marco', [[s * 0.34, ...P], [s * 0.37, 1.32, h[1] + 0.02], [s * 0.36, h[0] + 0.1, h[1] + 0.03]], 0.045, 0.07, { curva: 0.16, up: [1, 0, 0], r: 0.013 }); b.tubo('acero', [[s * 0.36, h[0] + 0.11, h[1] + 0.03], [s * 0.3, h[0] + 0.085, h[1]], [s * 0.3, h[0] - 0.085, h[1]]], 0.015, { curva: 0.03 }); H.agarre(b, [s * 0.3, h[0] + 0.065, h[1]], [s * 0.3, h[0] - 0.085, h[1]]); }
  },
  gestos: [{ n: 'Remo en máquina', quien: 'mujer', ve: [2.2, 1.35, -1.7], ritmo: [1.1, 0.4, 1.6, 0.3], fuerza: 'ida', pose(k, t, m) {
    // El pecho no se despega del apoyo; los codos van hacia atrás hasta que las manos llegan al costado de las costillas.
    const { P, h } = REMO_M; const p = { pel: [0, 0.52 + m.atras, -0.012 - m.torax], libre: true, inc: 0.02, adelanta: mez(0.2, -0.16, k) }; const L = Math.hypot(P[0] - h[0], h[1] - P[1]); const S = m.hombro(p, 1, [0.3, h[0], h[1]]); const z0 = Math.min(h[1], S[2] + Math.sqrt((m.brazo * 0.98) ** 2 - (0.3 - S[0]) ** 2 - (S[1] - h[0]) ** 2)); const de = (z) => Math.asin(lim((z - P[1]) / L, -0.9, 0.9)); const a = de(h[1]) - mez(de(z0), de(p.pel[2] + 0.16), k); const q = giraYZ(h, a, P);
    return { ...p, cab: 0.2, manos: par(0.3, ...q), dorso: [1, 0, 0], pies: par(0.18, 0.118, 0.26), suela: [0, 0.88, -0.47], punta: [0.1, 0.47, 0.88], rod: [0.3, 1, 0.5], antebrazo: [-0.12, 0, 1], piezas: { brazos: gira('x', a, [0, ...P]), pila: corre(0, 0.04 + 0.26 * k, 0) } };
  } }],
};

/** El remo en T: la palanca nace atrás, los agarres van sobre una torreta y los discos quedan adelante, abajo del pecho. */
const REMO_T = { P: [0.17, -1.0], h: [0.53, 0.14] };
EQ3['remo-t'] = {
  arma(p) {
    const f = p.f; const b = p.parte('barra'); const { P, h } = REMO_T; f.viga('marco', [[-0.34, 0.045, -1.0], [0.34, 0.045, -1.0]], 0.09, 0.055); for (const s of [-1, 1]) { H.larguero(f, s * 0.34, -1.04, 0.3, { h: 0.055, w: 0.075 }); H.cartela(f, 0.12, en(s * 0.1, 0.07, -0.965, 0, -PI / 2)); }
    H.plataforma(f, 0.72, 0.5, en(0, 0.115, -0.2, -0.06), 0.022); f.viga('marco', [[-0.34, 0.075, -0.4], [0.34, 0.075, -0.4]], 0.05, 0.05); f.viga('marco', [[-0.34, 0.08, 0.0], [0.34, 0.08, 0.0]], 0.05, 0.05); H.pie(f, 0.62, 0.5); f.viga('marco', [[0, 0.045, 0.28], [0, 0.045, 0.62]], 0.08, 0.055); f.viga('marco', [[-0.34, 0.045, 0.28], [0.34, 0.045, 0.28]], 0.08, 0.055); f.viga('marco', [[0, 0.06, 0.6], [0, 0.2, 0.6]], 0.05, 0.06, { up: [0, 0, 1] }); f.bloque('goma', 0.09, 0.03, 0.08, en(0, 0.215, 0.6), { r: 0.008 });
    H.cubo(f, [0, ...P], [1, 0, 0], 0.055, 0.12); b.viga('marco', [[0, ...P], [0, 0.29, 0.72]], 0.055, 0.075, { r: 0.014 }); b.viga('marco', [[0, 0.25, h[1] - 0.02], [0, h[0] - 0.02, h[1]]], 0.05, 0.06, { up: [0, 0, 1] }); H.cartela(b, 0.1, en(0, 0.3, h[1] + 0.02, 0, -PI / 2));
    b.tubo('acero', [[-0.36, h[0] + 0.03, h[1] - 0.02], [-0.22, h[0], h[1]], [0.22, h[0], h[1]], [0.36, h[0] + 0.03, h[1] - 0.02]], 0.0145, { curva: 0.04 }); for (const s of [-1, 1]) { H.agarre(b, [s * 0.36, h[0] + 0.03, h[1] - 0.02], [s * 0.235, h[0] + 0.004, h[1] - 0.003]); b.tubo('acero', [[s * 0.1, h[0], h[1]], [s * 0.1, h[0] + 0.012, h[1] + 0.13]], 0.0145); H.agarre(b, [s * 0.1, h[0] + 0.002, h[1] + 0.02], [s * 0.1, h[0] + 0.012, h[1] + 0.14]); }
    b.eje('cromo', [0, 0.27, 0.56], [0, 0.56, 0.52], 0.0245); H.carga(b, [20, 20, 10], [0, 0.322, 0.553], [0, 0.99, -0.137], { lados: 40 });
  },
  gestos: [{ n: 'Remo en T', quien: 'hombre', ve: [2.5, 1.2, 1.7], ritmo: [1.1, 0.4, 1.6, 0.3], fuerza: 'ida', pose(k, t, m) {
    // El tronco queda quieto, inclinado desde la cadera; el agarre viene hasta el pecho bajo.
    const { P, h } = REMO_T; const inc = 1.1; const pel = [0.126 + m.tob + pierna(m, 0.72) * 0.985, -0.36]; const p = { pel: [0, ...pel], inc, libre: true, adelanta: mez(0.14, -0.14, k) }; const x = 0.29; const h0 = [h[0] + 0.02, h[1] - 0.012]; const f = [-Math.sin(inc), Math.cos(inc)]; const S = m.hombro({ ...p, adelanta: 0.14 }, 1, [x, 0.6, 0.12]);
    const sube = (fin) => { let g = 0; for (let i = 0; i < 90; i++) { const q = giraYZ(h0, -g, P); if (fin ? (q[0] - pel[0]) * f[0] + (q[1] - pel[1]) * f[1] <= m.torax + 0.035 : Math.hypot(q[0] - S[1], q[1] - S[2], x - S[0]) <= m.brazo * 0.985) break; g += 0.006; } return g; }; const g = mez(sube(false), sube(true), k); const q = giraYZ(h0, -g, P);
    return { ...p, cab: 0.8, manos: par(x, ...q), pies: par(0.17, 0.13, -0.24), suela: [0, 0.998, -0.06], punta: [0.14, 0.06, 0.99], rod: [0.2, 0, 1], antebrazo: [0, -1, 0.05], piezas: { barra: gira('x', -g, [0, ...P]) } };
  } }],
};

EQ3.biceps = {
  vuelta: true,
  arma(p) {
    const f = p.f; const b = p.parte('brazo'); H.torre(p, { z: 0.72, h: 1.5, cara: -1, placas: 14, elige: 5 }); H.larguero(f, 0, -0.52, 0.64, { h: 0.06, w: 0.085 }); H.pie(f, -0.48, 0.6); H.asiento(f, { y: 0.57, z: -0.24, w: 0.36, d: 0.32 }); f.viga('marco', [[0, 0.06, 0.24], [0, 0.71, 0.14]], 0.08, 0.08, { up: [0, 0, 1] }); f.cojin('tapiz', 0.6, PUPITRE.g, PUPITRE.d, en(0, ...PUPITRE.c, PUPITRE.a), { r: 0.06 }); f.bloque('panel', 0.5, 0.014, 0.27, en(0, ...PUPITRE.c, PUPITRE.a).multiply(en(0, -0.05, 0)), { r: 0.005 });
    const { P, r, a0 } = BICEPS; const g = (q, l = r) => [P[0] + Math.sin(a0 + q) * l, P[1] + Math.cos(a0 + q) * l]; for (const s of [-1, 1]) { f.viga('marco', [[s * 0.2, 0.68, 0.17], [s * 0.36, 0.7, 0.16], [s * 0.36, ...P]], 0.04, 0.06, { curva: 0.04, up: [0, 0, 1] }); H.cubo(f, [s * 0.365, ...P], [s, 0, 0], 0.052, 0.05); b.viga('marco', [[s * 0.4, ...P], [s * 0.4, ...g(0)]], 0.026, 0.055, { r: 0.008 }); } b.tubo('acero', [[-0.4, ...g(0)], [-0.29, ...g(0)], [0.29, ...g(0)], [0.4, ...g(0)]], 0.0145); for (const s of [-1, 1]) H.agarre(b, [s * 0.29, ...g(0)], [s * 0.14, ...g(0)]);
  },
  gestos: [{ n: 'Curl de bíceps en máquina', quien: 'mujer', ve: [2, 1.4, -1.7], ritmo: [1.1, 0.35, 1.7, 0.3], fuerza: 'ida', pose(k, t, m) {
    // El codo va en línea con el eje y el brazo no se despega de la almohadilla.
    const { P, a0 } = BICEPS; const { p, hum } = enPupitre(m, 0.57); const w = 0.21; const an = mez(a0, 1.2, k); const b = m.brazos(p, hum, conX([0, Math.sin(an), Math.cos(an)], m.antebrazo, w - m.hx), [0, -Math.cos(an), Math.sin(an)]); const h = b.manos[1].slice(1); const a = Math.atan2(h[0] - P[0], h[1] - P[1]); const e = Math.hypot(h[0] - P[0], h[1] - P[1]) / BICEPS.r - 1; const [dy, dz] = [Math.sin(a0), Math.cos(a0)]; const q = P[0] * dy + P[1] * dz; const largo = new THREE.Matrix4().set(1, 0, 0, 0, 0, 1 + e * dy * dy, e * dy * dz, -e * q * dy, 0, e * dy * dz, 1 + e * dz * dz, -e * q * dz, 0, 0, 0, 1);
    return { ...p, cab: 0.5, manos: par(w, ...h), codosEn: b.codosEn, palma: true, ...pieAlto(m, 0.3, p.pel[2] + m.muslo * 0.62, p.pel[1]), rod: [0.75, 0.5, 1], piezas: { brazo: gira('x', a0 - a, [0, ...P]).multiply(largo), pila: corre(0, 0.03 + 0.27 * k, 0) } };
  } }],
};
EQ3.triceps = {
  arma(p) {
    const f = p.f; const b = p.parte('brazos'); sillaTorso(p, { h: 1.55, alto: 0.7, inc: 0.1, placas: 15, elige: 6, zt: -0.6, frente: 0.6 }); const { P, h } = TRICEPS; f.eje('acero', [-0.4, ...P], [0.4, ...P], 0.024); f.viga('marco', [[-0.4, P[0], -0.6], [0.4, P[0], -0.6]], 0.06, 0.06);
    for (const s of [-1, 1]) { H.cubo(b, [s * 0.42, ...P], [s, 0, 0], 0.056, 0.07); b.viga('marco', [[s * 0.42, ...P], [s * 0.45, mez(P[0], h[0], 0.5), -0.38], [s * 0.45, h[0], h[1] + 0.09]], 0.045, 0.07, { curva: 0.1, r: 0.013 }); b.tubo('acero', [[s * 0.45, h[0], h[1] + 0.08], [s * 0.33, h[0], h[1] + 0.09], [s * 0.33, h[0], h[1] - 0.08]], 0.015, { curva: 0.03 }); H.agarre(b, [s * 0.33, h[0], h[1] + 0.06], [s * 0.33, h[0], h[1] - 0.08], 0.019); }
  },
  gestos: [{ n: 'Tríceps en máquina', quien: 'hombre', ve: [2.1, 1.4, 1.9], ritmo: [1, 0.4, 1.6, 0.3], fuerza: 'ida', pose(k, t, m) {
    // Los codos arrancan atrás, cerca del cuerpo, y las manos bajan por el costado hasta estirar los brazos.
    const { P, h } = TRICEPS; const p = sentado(m, 0.46, 0.52, -0.255, 0.1); const L = Math.hypot(h[0] - P[0], h[1] - P[1]); const de = (y) => Math.asin(lim((y - P[0]) / L, -0.95, 0.95)); const S = enTronco([p.pel[1], p.pel[2]], p.inc, m.hs, m.hz); const a = de(h[0]) - mez(de(S[0] - m.humero * 0.5 - m.antebrazo * 0.55), de(llega(m, p, 0.33, -0.14, -1, 0.985)), k); const q = giraYZ(h, a, P);
    return { ...p, cab: 0.2, manos: par(0.33, ...q), dorso: [1, 0.1, 0], pies: par(0.2, 0, p.pel[2] + m.muslo * 0.98), rod: [0.25, 1, 0.6], punta: [0.2, 0, 1], antebrazo: mez3([0, -0.55, 0.83], [0, -1, 0.05], k), piezas: { brazos: gira('x', a, [0, ...P]), pila: corre(0, 0.03 + 0.26 * k, 0) } };
  } }],
};

EQ3.asistidas = {
  vuelta: true,
  arma(p) {
    const f = p.f; const b = p.parte('apoyo'); H.torre(p, { z: 0.56, h: 2.24, w: 0.56, cara: -1, placas: 18, elige: 9 });
    for (const s of [-1, 1]) { H.larguero(f, s * 0.46, -0.6, 0.64, { h: 0.06, w: 0.08 }); f.viga('marco', [[s * 0.46, 0.06, 0.4], [s * 0.46, 2.22, 0.4], [s * 0.46, 2.26, -0.06]], 0.065, 0.09, { curva: 0.12, up: [1, 0, 0], r: 0.016 }); f.tubo('acero', [[s * 0.46, 2.25, -0.02], [s * 0.56, 2.22, -0.06], [s * 0.7, 2.12, -0.06]], 0.0155, { curva: 0.04 }); H.agarre(f, [s * 0.57, 2.212, -0.06], [s * 0.7, 2.12, -0.06]); f.tubo('acero', [[s * 0.2, 2.25, 0.0], [s * 0.2, 2.25, -0.2]], 0.0155); H.agarre(f, [s * 0.2, 2.25, -0.06], [s * 0.2, 2.25, -0.2]);
      f.viga('marco', [[s * 0.46, 1.2, 0.4], [s * 0.4, 1.22, 0.16]], 0.05, 0.06); f.tubo('acero', [[s * 0.4, 1.22, 0.18], [s * 0.3, 1.24, -0.16]], 0.0175); H.agarre(f, [s * 0.38, 1.224, 0.1], [s * 0.3, 1.24, -0.16], 0.021); H.plataforma(f, 0.16, 0.26, en(s * 0.36, 0.42, -0.24), 0.02); f.viga('marco', [[s * 0.46, 0.06, -0.24], [s * 0.42, 0.41, -0.24]], 0.05, 0.05); }
    f.tubo('acero', [[-0.46, 2.25, -0.0], [0.46, 2.25, -0.0]], 0.0155); for (const s of [-1, 1]) H.agarre(f, [s * 0.265, 2.25, 0], [s * 0.4, 2.25, 0]); f.viga('marco', [[-0.46, 0.3, 0.4], [0.46, 0.3, 0.4]], 0.06, 0.06);
    b.cojin('tapiz', 0.5, 0.09, 0.3, en(0, 0.62, -0.08), { r: 0.06 }); b.bloque('panel', 0.36, 0.02, 0.24, en(0, 0.567, -0.08), { r: 0.006 }); b.viga('marco', [[0, 0.55, -0.02], [0, 0.55, 0.44]], 0.07, 0.05); for (const s of [-1, 1]) f.eje('cromo', [s * 0.12, 0.08, 0.44], [s * 0.12, 1.5, 0.44], 0.013); b.bloque('panel', 0.32, 0.09, 0.07, en(0, 0.55, 0.44), { r: 0.012 });
  },
  gestos: [{ n: 'Dominadas asistidas en máquina', quien: 'mujer', ve: [2.3, 1.5, -2.4], ritmo: [1.3, 0.35, 1.9, 0.4], fuerza: 'ida', pose(k, t, m) {
    const p = dominada(m, k, { by: 2.25, bz: 0, w: 0.33 }); const kn = [p.pel[1] - m.muslo * 0.985, p.pel[2] + m.muslo * 0.15]; const y0 = dominada(m, 0, { by: 2.25, bz: 0, w: 0.33 }).pel[1];
    return { ...p, tobillos: par(0.12, kn[0] + 0.028, kn[1] - m.canilla * 0.995), suela: [0, -0.8, 0.6], punta: [0, -0.6, -0.8], rod: [0.06, -0.4, 1], piezas: { apoyo: corre(0, kn[0] - m.fRodilla - 0.66, 0), pila: corre(0, Math.max(0.02, 0.42 - (p.pel[1] - y0) * 0.8), 0) } };
  } }],
};

EQ3.torre = {
  arma(p) {
    const f = p.f; for (const s of [-1, 1]) { H.larguero(f, s * 0.42, -0.6, 0.6, { h: 0.06, w: 0.08 }); f.viga('marco', [[s * 0.42, 0.06, -0.36], [s * 0.42, 2.2, -0.36], [s * 0.42, 2.26, 0.1]], 0.065, 0.1, { curva: 0.12, up: [1, 0, 0], r: 0.016 }); H.cartela(f, 0.16, en(s * 0.42, 0.074, -0.31, 0, -PI / 2)); f.tubo('acero', [[s * 0.42, 2.255, 0.06], [s * 0.52, 2.23, 0.1], [s * 0.66, 2.13, 0.1]], 0.0155, { curva: 0.04 }); H.agarre(f, [s * 0.53, 2.222, 0.1], [s * 0.66, 2.13, 0.1]); f.tubo('acero', [[s * 0.18, 2.255, 0.06], [s * 0.18, 2.255, 0.26]], 0.0155); H.agarre(f, [s * 0.18, 2.255, 0.12], [s * 0.18, 2.255, 0.26]);
      f.viga('marco', [[s * 0.42, 1.12, -0.36], [s * 0.34, 1.14, -0.1], [s * 0.31, 1.15, 0.16]], 0.055, 0.07, { curva: 0.1 }); f.cojin('tapiz', 0.12, 0.075, 0.32, en(s * 0.325, 1.222, -0.06), { r: 0.045 }); f.tubo('acero', [[s * 0.31, 1.15, 0.14], [s * 0.31, 1.2, 0.2], [s * 0.31, 1.24, 0.34]], 0.017, { curva: 0.04 }); H.agarre(f, [s * 0.31, 1.215, 0.25], [s * 0.31, 1.25, 0.375], 0.02); H.agarre(f, [s * 0.31, 1.15, 0.16], [s * 0.3, 1.15, 0.36], 0.021); }
    f.tubo('acero', [[-0.42, 2.255, 0.06], [0.42, 2.255, 0.06]], 0.0155); for (const s of [-1, 1]) H.agarre(f, [s * 0.255, 2.255, 0.06], [s * 0.385, 2.255, 0.06]); f.viga('marco', [[-0.42, 0.42, -0.36], [0.42, 0.42, -0.36]], 0.06, 0.07); f.viga('marco', [[-0.42, 1.42, -0.36], [0.42, 1.42, -0.36]], 0.06, 0.07); f.cojin('tapiz', 0.32, 0.08, 0.66, en(0, 1.38, -0.28, PI / 2 - 0.04)); f.letra('gim', 0.42, 0.06, en(0, 0.42, -0.3292)); for (const s of [-1, 1]) H.plataforma(f, 0.14, 0.2, en(s * 0.33, 0.36, 0.0), 0.018), f.viga('marco', [[s * 0.42, 0.06, 0.0], [s * 0.38, 0.35, 0.0]], 0.045, 0.05);
  },
  gestos: [
    { n: 'Fondos en paralelas', quien: 'hombre', ve: [2.3, 1.5, 2.1], ritmo: [1.5, 0.3, 1.1, 0.4], fuerza: 'vuelta', pose(k, t, m) {
      // Baja hasta que el brazo queda paralelo al piso, con el tronco un poco adelante y los codos cerca del cuerpo.
      const [hx, hy, hz] = [0.305, 1.172, 0.28]; const p = colgado(m, mez(0.08, 0.36, k), [hx, hy, hz], (S) => [mez(hy + Math.sqrt((m.brazo * 0.985) ** 2 - (hx - S[0]) ** 2), hy + m.antebrazo * 0.97, k), mez(hz - 0.01, hz + 0.05, k)]);
      return { ...p, cab: 0.5, manos: par(hx, hy, hz), dorso: [1, 0, 0], ...piernasJuntas(m, p.pel, 1.1, -0.42), antebrazo: [0, -1, mez(0, 0.16, k)] };
    } },
    { n: 'Dominadas', quien: 'hombre', ve: [2.3, 1.7, 2.3], ritmo: [1.2, 0.3, 1.8, 0.4], fuerza: 'ida', pose(k, t, m) {
      const p = dominada(m, k, { by: 2.255, bz: 0.06, w: 0.33 }); return { ...p, ...piernasJuntas(m, p.pel, 0.5, -0.06) };
    } },
    { n: 'Elevación de rodillas en paralelas', quien: 'mujer', ve: [2.3, 1.4, 2.1], ritmo: [1, 0.3, 1.5, 0.3], fuerza: 'ida', pose(k, t, m) {
      // Los antebrazos en los apoyos y la espalda en el respaldo; arriba, la pelvis se enrolla un poco.
      const p0 = { inc: 0, libre: true }; const ey = 1.331; const hz = lim(m.antebrazo - 0.03, 0.27, 0.35); const ez = hz - m.antebrazo * 0.995; const pz = -0.238 + m.espalda; const dx = 0.315 - m.hx; const dz = ez - pz - m.hz; const sh = ey + Math.sqrt(Math.max(0.02, m.humero ** 2 - dx * dx - dz * dz)); const cu = mez(0, 0.26, k); const pel = [0, sh - m.hs - 0.004, pz + cu * 0.07]; const a = mez(0.05, 1.72, k); const ro = [pel[1] - Math.cos(a) * m.muslo, pel[2] + Math.sin(a) * m.muslo]; const b = mez(0.12, 0.12, k);
      return { ...p0, pel, inc: -cu * 0.55, curva: cu, cab: 0.8, manos: par(0.31, 1.235, hz), dorso: [1, 0.05, 0], codosEn: par(0.315, ey, ez), tobillos: par(0.1, ro[0] - Math.cos(b) * m.canilla, ro[1] - Math.sin(b) * m.canilla), suela: [0, 0.94, 0.34], punta: [0.04, -0.34, 0.94], rod: [0.04, 0.6, 1] };
    } },
  ],
};

EQ3.abdominales = {
  arma(p) {
    const f = p.f; const b = p.parte('brazo'); sillaTorso(p, { h: 1.58, alto: 0.5, inc: 0.1, placas: 15, elige: 6, zt: -0.6, frente: 0.56 }); const { P } = ABDOMEN; for (const s of [-1, 1]) { f.viga('marco', [[s * 0.06, 0.76, -0.42], [s * 0.33, 0.78, -0.36], [s * 0.33, ...P]], 0.045, 0.06, { curva: 0.06 }); H.cubo(f, [s * 0.335, ...P], [s, 0, 0], 0.055, 0.05); b.viga('marco', [[s * 0.375, ...P], [s * 0.375, 1.31, -0.28], [s * 0.3, 1.41, -0.24]], 0.03, 0.055, { curva: 0.08, up: [0, 0, 1], r: 0.01 }); b.tubo('acero', [[s * 0.3, 1.41, -0.25], [s * 0.21, 1.41, -0.2], [s * 0.21, 1.28, -0.05]], 0.0145, { curva: 0.04 }); H.agarre(b, [s * 0.21, 1.37, -0.155], [s * 0.21, 1.28, -0.05]); } b.eje('acero', [-0.3, 1.41, -0.25], [0.3, 1.41, -0.25], 0.013); f.viga('marco', [[0, 0.06, 0.32], [0, 0.26, 0.36]], 0.05, 0.05); H.rodillo(f, [-0.22, 0.27, 0.36], [0.22, 0.27, 0.36], 0.05);
  },
  gestos: [{ n: 'Abdominales en máquina', quien: 'mujer', ve: [2.2, 1.35, 1.6], ritmo: [1.1, 0.4, 1.6, 0.3], fuerza: 'ida', pose(k, t, m) {
    // La cadera no se mueve: es la columna la que se enrolla, acercando las costillas a la pelvis.
    const { P, h } = ABDOMEN; const a = mez(0, 0.76, k); const p = sentado(m, 0.46, 0.52, -0.255, 0.1); const q = giraYZ(h, a, P);
    return { ...p, inc: mez(-0.1, 0.06, k), curva: mez(0, 0.76, k), cab: 0.85, manos: par(0.21, ...q), dorso: [0.9, 0, -0.5], pies: par(0.14, 0, Math.min(p.pel[2] + m.muslo * 1.02, 0.5 - m.puntera)), rod: [0.2, 1, 0.4], punta: [0.1, 0, 1], codo: [0.7, -0.7, 0.6], piezas: { brazo: gira('x', a, [0, ...P]), pila: corre(0, 0.03 + 0.24 * k, 0) } };
  } }],
};

EQ3.hiper = {
  arma(p) {
    const f = p.f; const b = p.parte('apoyo'); const { a, to, l0 } = HIPER; const u = [Math.cos(a), Math.sin(a)]; const n = [Math.sin(a), -Math.cos(a)]; const q = (l, h) => [to[0] + u[0] * l + n[0] * h, to[1] + u[1] * l + n[1] * h];
    H.larguero(f, 0, -0.78, 0.42, { h: 0.055, w: 0.08 }); H.pie(f, -0.74, 0.6); H.pie(f, 0.38, 0.6); f.viga('marco', [[0, ...q(-0.02, -0.31)], [0, ...q(0.72, -0.31)]], 0.07, 0.08); f.viga('marco', [[0, 0.06, 0.34], [0, ...q(0.5, -0.32)]], 0.06, 0.07); f.viga('marco', [[0, 0.05, -0.36], [0, ...q(0.12, -0.29)]], 0.06, 0.07, { up: [0, 0, 1] });
    // Donde van los pies: la plataforma y los rodillos que traban los talones.
    H.plataforma(f, 0.48, 0.26, en(0, ...q(-0.084, -0.06), a), 0.02); f.viga('marco', [[0, 0.05, -0.7], [0, ...q(-0.1, -0.05)]], 0.06, 0.06, { up: [0, 0, 1] }); f.viga('marco', [[0, 0.05, -0.76], [0, ...q(0.05, 0.125)]], 0.045, 0.045, { up: [0, 0, 1] }); for (const s of [-1, 1]) H.rodillo(f, s > 0 ? [0.03, ...q(0.05, 0.125)] : [-0.25, ...q(0.05, 0.125)], s > 0 ? [0.25, ...q(0.05, 0.125)] : [-0.03, ...q(0.05, 0.125)], 0.05);
    // El apoyo se corre a lo largo del caño, según el largo de las piernas.
    const l = l0 - 0.17; b.bloque('panel', 0.12, 0.13, 0.14, en(0, ...q(l, -0.29), a), { r: 0.012 }); b.viga('marco', [[0, ...q(l, -0.27)], [0, ...q(l, -0.21)]], 0.09, 0.09); b.bloque('marco', 0.42, 0.02, 0.16, en(0, ...q(l, -0.21), a - PI / 2), { r: 0.005 }); for (const s of [-1, 1]) { b.cojin('tapiz', 0.18, 0.08, 0.22, en(s * 0.115, ...q(l, -0.18), a - PI / 2), { r: 0.05, blando: 0.034 }); b.tubo('acero', [[s * 0.19, ...q(l - 0.03, -0.215)], [s * 0.33, ...q(l, -0.215)], [s * 0.33, ...q(l + 0.12, -0.21)]], 0.0145, { curva: 0.045 }); H.agarre(b, [s * 0.33, ...q(l + 0.02, -0.2145)], [s * 0.33, ...q(l + 0.12, -0.21)]); }
  },
  gestos: [{ n: 'Hiperextensiones lumbares', quien: 'hombre', ve: [2.4, 1.2, 0.9], ritmo: [1.2, 0.4, 1.6, 0.3], fuerza: 'ida', pose(k, t, m) {
    // El apoyo queda debajo del pliegue de la cadera; sube hasta quedar en línea con las piernas, sin pasarse.
    const { a, l0 } = HIPER; const u = [Math.cos(a), Math.sin(a)]; const to = HIPER.to.map((x, i) => x + u[i] * (m.tob - 0.072)); const L = m.pierna * 0.9975; const f = m.fMuslo - 0.14; const pel = [to[0] + u[0] * L + u[1] * f, to[1] + u[1] * L - u[0] * f]; const p = { pel: [0, ...pel], libre: true, inc: mez(a + 1.18, a + 0.03, k), curva: mez(0.14, 0, k) };
    return { ...p, cab: 0.97, ...cruzados(m, p), pies: par(0.12, 0, 0), tobillos: par(0.12, ...to), suela: [0, ...u], punta: [0.06, -u[1], u[0]], rod: [0.04, -u[1], u[0]], piezas: { apoyo: corre(0, u[0] * (L - l0), u[1] * (L - l0)) } };
  } }],
};
