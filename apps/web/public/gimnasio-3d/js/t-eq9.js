/*
 * Las variantes: máquinas parecidas a las de siempre, que cambian el ángulo, el apoyo o de dónde sale la carga.
 * Las que hacen un ejercicio que BE ya tiene usan ese nombre; las otras traen el suyo, que está en EJERCICIOS_NUEVOS (d-equipos.js).
 */
/** El valor entre `a` y `b` donde `f`, que crece, llega a `v`. */
const donde0 = (f, v, a, b) => { for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (f(m) < v) a = m; else b = m; } return (a + b) / 2; };
/** Cuánto hay del hombro a la mano, con la mano en [x, alto, adelante]. */
const alcanza = (m, p, q) => { const S = m.hombro(p, 1, q); return Math.hypot(S[0] - q[0], S[1] - q[1], S[2] - q[2]); };

/** El press inclinado: los brazos cuelgan de arriba y atrás, así las manos suben en diagonal. */
const INCLINADO = { P: [1.76, -0.56], h: [0.985, -0.05], x: 0.3 };
EQ3['pecho-inclinado'] = {
  arma(p) {
    const f = p.f; const { P, h, x } = INCLINADO;
    for (const s of [-1, 1]) { H.larguero(f, s * 0.4, -0.78, 0.5, { h: 0.06, w: 0.08 }); f.viga('marco', [[s * 0.4, 0.06, -0.72], [s * 0.4, P[0] + 0.03, P[1]]], 0.065, 0.1, { up: [0, 0, 1], r: 0.016 }); f.viga('marco', [[s * 0.4, 0.06, -0.2], [s * 0.4, 0.86, -0.63]], 0.05, 0.07, { up: [0, 0, 1] }); H.porta(f, [s * 0.44, 0.46, -0.7], [s, 0, 0], 0.17); H.carga(f, [10, 10], [s * 0.455, 0.46, -0.7], [s, 0, 0], { lados: 32 }); }
    f.viga('marco', [[-0.4, P[0], P[1]], [0.4, P[0], P[1]]], 0.07, 0.08); f.viga('marco', [[-0.4, 0.045, 0.42], [0.4, 0.045, 0.42]], 0.08, 0.05); f.viga('marco', [[-0.4, 0.62, -0.7], [0.4, 0.62, -0.7]], 0.06, 0.06); f.viga('marco', [[-0.4, 0.045, -0.7], [0.4, 0.045, -0.7]], 0.08, 0.05); f.letra('gim-color', 0.5, 0.0714, en(0, P[0], P[1] + 0.0405));
    f.viga('marco', [[0, 0.045, -0.7], [0, 0.045, 0.42]], 0.08, 0.05); H.asiento(f, { y: 0.44, z: 0.06, w: 0.42, d: 0.36, inc: -0.12, zp: 0.06 }); H.respaldo(f, { y: 0.5, z: -0.16, alto: 0.84, w: 0.34, inc: 0.52 }); f.viga('marco', [[0, 0.06, -0.24], [0, 0.72, -0.44]], 0.06, 0.08, { up: [0, 0, 1] }); f.viga('marco', [[0, 0.62, -0.7], [0, 0.72, -0.44]], 0.05, 0.06);
    for (const [s, n] of [[-1, 'brazoD'], [1, 'brazoI']]) { const b = p.parte(n); H.cubo(b, [s * 0.47, ...P], [s, 0, 0], 0.06, 0.08); b.viga('marco', [[s * 0.49, ...P], [s * 0.52, 1.3, -0.16], [s * 0.5, h[0] + 0.01, h[1]]], 0.05, 0.075, { curva: 0.16, up: [1, 0, 0], r: 0.014 }); b.tubo('acero', [[s * 0.5, h[0] + 0.02, h[1]], [s * 0.4, h[0] + 0.012, h[1]], [s * (x - 0.09), h[0] - 0.012, h[1]]], 0.0155, { curva: 0.02 }); H.agarre(b, [s * (x + 0.075), h[0] + 0.007, h[1]], [s * (x - 0.09), h[0] - 0.012, h[1]], 0.018); H.porta(b, [s * 0.545, 1.24, -0.13], [s, 0, 0], 0.17); H.carga(b, [20], [s * 0.56, 1.24, -0.13], [s, 0, 0], { lados: 40 }); }
  },
  gestos: [{ n: 'Press inclinado en máquina', quien: 'hombre', ve: [2.2, 1.45, 2], ritmo: [1.1, 0.35, 1.7, 0.3], fuerza: 'ida', pose(k, t, m) {
    // La espalda queda recostada y las manos van de la parte alta del pecho hacia arriba y adelante.
    const { P, h, x } = INCLINADO; const p = { ...sentado(m, 0.446, 0.5, -0.155, 0.52), adelanta: mez(-0.1, 0.05, k) }; const f = { ...p, adelanta: 0.05 }; const a = k * donde0((g) => alcanza(m, f, [x, ...giraYZ(h, -g, P)]), m.brazo * 0.975, 0.15, 1.15); const q = giraYZ(h, -a, P); const g = gira('x', -a, [0, ...P]);
    return { ...p, cab: 0.45, manos: par(x, ...q), pies: par(0.22, 0, p.pel[2] + m.muslo * 0.98), rod: [0.28, 1, 0.6], punta: [0.2, 0, 1], antebrazo: [-0.1, 0.75, 0.65], piezas: { brazoD: g, brazoI: g } };
  } }],
};

/** El remo alto: la palanca nace adelante y abajo; los agarres están arriba y vienen hacia el pecho. */
const REMO_A = { P: [0.6, 0.84], h: [1.5, 0.44], x: 0.31 };
EQ3['remo-alto'] = {
  vuelta: true,
  arma(p) {
    const f = p.f; const { P, h, x } = REMO_A;
    H.larguero(f, 0, -0.66, 0.98, { h: 0.06, w: 0.085 }); H.pie(f, -0.62, 0.64); H.pie(f, 0.94, 0.86); H.asiento(f, { y: 0.52, z: -0.26, w: 0.4, d: 0.38 });
    f.viga('marco', [[0, 0.06, 0.24], [0, 1.02, 0.14]], 0.07, 0.08, { up: [0, 0, 1] }); f.cojin('tapiz', 0.28, 0.09, 0.36, en(0, 0.99, 0.035, -PI / 2 + 0.03), { r: 0.06 }); f.bloque('panel', 0.18, 0.016, 0.26, en(0, 0.99, 0.09, -PI / 2 + 0.03), { r: 0.005 });
    f.viga('marco', [[0, 0.74, 0.17], [0, 0.735, 0.06]], 0.045, 0.045); H.rodillo(f, [-0.26, 0.745, 0.03], [-0.03, 0.745, 0.03], 0.055); H.rodillo(f, [0.03, 0.745, 0.03], [0.26, 0.745, 0.03], 0.055);
    for (const s of [-1, 1]) { f.viga('marco', [[s * 0.3, 0.05, 0.94], [s * 0.3, P[0] + 0.03, P[1]]], 0.06, 0.09, { up: [0, 0, 1], r: 0.016 }); f.viga('marco', [[s * 0.3, P[0] - 0.05, P[1]], [0, 0.62, 0.2]], 0.045, 0.055); H.plataforma(f, 0.15, 0.2, en(s * 0.18, 0.11, 0.34, -0.5), 0.016); }
    f.viga('marco', [[-0.3, P[0] - 0.02, P[1]], [0.3, P[0] - 0.02, P[1]]], 0.06, 0.07); f.letra('gim-color', 0.4, 0.0571, en(0, P[0] - 0.02, P[1] - 0.0305, 0, PI));
    for (const [s, n] of [[-1, 'brazoD'], [1, 'brazoI']]) { const b = p.parte(n); H.cubo(b, [s * 0.37, ...P], [s, 0, 0], 0.06, 0.08); b.viga('marco', [[s * 0.39, P[0] - 0.08, P[1] + 0.3], [s * 0.39, ...P], [s * 0.42, 1.16, 0.72], [s * 0.4, h[0] + 0.1, h[1] + 0.03]], 0.05, 0.075, { curva: 0.12, up: [1, 0, 0], r: 0.014 }); b.tubo('acero', [[s * 0.4, h[0] + 0.1, h[1] + 0.03], [s * x, h[0] + 0.075, h[1]], [s * x, h[0] - 0.085, h[1]]], 0.0155, { curva: 0.03 }); H.agarre(b, [s * x, h[0] + 0.06, h[1]], [s * x, h[0] - 0.085, h[1]], 0.018); H.porta(b, [s * 0.415, P[0] - 0.065, P[1] + 0.24], [s, 0, 0], 0.17); H.carga(b, [20, 5], [s * 0.43, P[0] - 0.065, P[1] + 0.24], [s, 0, 0], { lados: 40 }); }
  },
  gestos: [{ n: 'Remo alto en máquina', quien: 'mujer', ve: [2.2, 1.5, -1.9], ritmo: [1.1, 0.4, 1.7, 0.3], fuerza: 'ida', pose(k, t, m) {
    // El pecho en el apoyo; las manos bajan en diagonal, de arriba y adelante al costado del pecho.
    const { P, h, x } = REMO_A; const p = { pel: [0, 0.525 + m.atras, -0.02 - m.torax], libre: true, inc: 0.02, adelanta: mez(0.14, -0.14, k) }; const q0 = { ...p, adelanta: 0.14 }; const lejos = (g) => -alcanza(m, q0, [x, ...giraYZ(h, -g, P)]); const a0 = donde0(lejos, -m.brazo * 0.98, -0.1, 0.62); const z1 = p.pel[2] + 0.2; const a1 = donde0((g) => -giraYZ(h, -g, P)[1], -z1, a0, 1.2); const a = mez(a0, Math.max(a0 + 0.2, a1), k); const q = giraYZ(h, -a, P); const g = gira('x', -a, [0, ...P]);
    return { ...p, cab: 0.1, manos: par(x, ...q), dorso: [1, 0, 0], pies: par(0.18, 0.128, 0.3), suela: [0, 0.88, -0.47], punta: [0.1, 0.47, 0.88], rod: [0.3, 1, 0.5], antebrazo: mez3([0, 0.55, 0.8], [-0.05, 0.6, 0.8], k), piezas: { brazoD: g, brazoI: g } };
  } }],
};

/** El pullover: el eje de la palanca queda en línea con los hombros. */
const PULL = { P: [1.075, -0.27], r: 0.5, x: 0.21 };
EQ3.pullover = {
  arma(p) {
    const f = p.f; const b = p.parte('brazo'); sillaTorso(p, { h: 1.72, alto: 0.74, inc: 0.1, zt: -0.66, placas: 16, elige: 6 }); const { P, r, x } = PULL; const X = 0.4;
    for (const s of [-1, 1]) { f.viga('marco', [[s * 0.2, P[0], -0.6], [s * X, P[0], -0.54], [s * X, ...P]], 0.055, 0.08, { curva: 0.07 }); H.cubo(f, [s * (X + 0.005), ...P], [s, 0, 0], 0.07, 0.07); b.torno('panel', [[0, 0], [0.1, 0], [0.105, 0.004], [0.105, 0.018], [0, 0.022]], entre([s * 0.33, ...P], [s * 0.36, ...P]), 30); b.viga('marco', [[s * 0.345, ...P], [s * 0.345, P[0], P[1] + r - 0.04]], 0.03, 0.06, { r: 0.01 }); }
    b.tubo('acero', [[-0.345, P[0], P[1] + r - 0.06], [-0.32, P[0], P[1] + r], [0.32, P[0], P[1] + r], [0.345, P[0], P[1] + r - 0.06]], 0.0155, { curva: 0.03 }); for (const s of [-1, 1]) H.agarre(b, [s * (x + 0.075), P[0], P[1] + r], [s * (x - 0.075), P[0], P[1] + r], 0.0185);
    f.viga('marco', [[-0.2, P[0], -0.6], [0.2, P[0], -0.6]], 0.055, 0.08);
  },
  gestos: [{ n: 'Pullover en máquina', quien: 'hombre', ve: [2.4, 1.4, 1.3], ritmo: [1.2, 0.35, 1.8, 0.3], fuerza: 'ida', pose(k, t, m) {
    // Los codos quedan apenas doblados: el arco sale del hombro, de arriba de la cabeza a delante del abdomen.
    const { P, r, x } = PULL; const p = { ...sentado(m, 0.468, 0.52, -0.255, 0.1), adelanta: mez(0.02, -0.06, k) }; const a = mez(-1.18, 0.72, k); const q = [P[0] - Math.sin(a) * r, P[1] + Math.cos(a) * r];
    return { ...p, cab: 0.1, manos: par(x, ...q), pies: par(0.2, 0, p.pel[2] + m.muslo * 0.98), rod: [0.25, 1, 0.6], punta: [0.2, 0, 1], codo: [0.8, -Math.cos(a) * 0.5, -Math.sin(a) * 0.5], piezas: { brazo: gira('x', a, [0, ...P]), pila: corre(0, 0.03 + 0.28 * k, 0) } };
  } }],
};

/** La sentadilla con cinturón: la carga sale del piso, entre los pies, y tira de la cadera. */
const CINTO = { y: 0.16, z: 0.02, m: [1.16, 0.44] };
EQ3.cinturon = {
  vuelta: true,
  arma(p) {
    const f = p.f; const { y, z, m: [ym, zm] } = CINTO; H.torre(p, { z: 0.72, h: 1.62, cara: -1, placas: 18, elige: 9 });
    for (const s of [-1, 1]) { H.larguero(f, s * 0.44, -0.62, 0.7, { h: 0.06, w: 0.075 }); H.plataforma(f, 0.4, 0.86, en(s * 0.265, y - 0.012, -0.14), 0.024); f.bloque('acento', 0.012, 0.01, 0.86, en(s * 0.07, y - 0.004, -0.14), { r: 0.002 }); f.viga('marco', [[s * 0.44, 0.07, 0.34], [s * 0.44, 0.96, 0.5], [s * 0.3, ym, zm]], 0.05, 0.065, { curva: 0.12, up: [1, 0, 0] }); H.agarre(f, [s * 0.3, ym, zm], [s * 0.13, ym, zm], 0.018); }
    for (const q of [-0.54, 0.24]) f.viga('marco', [[-0.44, 0.105, q], [0.44, 0.105, q]], 0.06, 0.05); f.tubo('acero', [[-0.3, ym, zm], [0.3, ym, zm]], 0.0155); f.viga('marco', [[-0.44, 0.045, 0.62], [0.44, 0.045, 0.62]], 0.08, 0.05);
    H.polea(f, [0, 0.105, z], [1, 0, 0], 0.045); H.polea(f, [0, 0.105, 0.6], [1, 0, 0], 0.045); H.cable(f, [[0, 0.06, z], [0, 0.06, 0.6]]);
    const c = p.parte('cinto'); const o = (a, r) => [Math.sin(a) * r[0], Math.cos(a) * r[1]]; for (const [h, e] of [[-0.03, 0.013], [0, 0.016], [0.03, 0.013]]) c.tubo('goma', Array.from({ length: 25 }, (_, i) => { const [a, b] = o((i / 24) * PI * 2, [1, 1]); return [a * 0.2, h, b * 0.15]; }), e, { lados: 8, tapas: false }); for (const s of [-1, 1]) { c.tubo('acero', [[s * 0.1, -0.03, 0.135], [s * 0.06, -0.16, 0.09], [0, -0.24, 0.03]], 0.006, { lados: 8 }); } c.eje('acero', [0, -0.225, 0.03], [0, -0.265, 0.03], 0.014, { lados: 14 });
  },
  gestos: [{ n: 'Sentadilla con cinturón', quien: 'mujer', ve: [2.4, 1.3, -1.9], ritmo: [1.8, 0.35, 1.3, 0.5], fuerza: 'vuelta', pose(k, t, m) {
    // La espalda queda libre de carga; las manos solo acompañan, sin tirar.
    const { y, z, m: [ym, zm] } = CINTO; const h = y + mez(m.tob + pierna(m, 0.2) * 0.994, m.tob + m.canilla * 0.96, k); const inc = mez(0.04, 0.42, k); const pz = mez(-0.05, -0.34, k); const esc = new THREE.Matrix4().makeTranslation(0, h + 0.05, pz + (m.panza - m.espalda) * 0.4).multiply(new THREE.Matrix4().makeScale((m.cx + 0.115) / 0.2, 1, (m.panza + m.espalda) * 0.58 / 0.15)); const ab = [0, h - 0.21, pz + 0.03];
    return { pel: [0, h, pz], libre: true, inc, cab: 0.35, manos: par(0.215, ym, zm), pies: par(m.cx + 0.09, y, -0.1), punta: [0.3, 0, 1], rod: [0.36, 0.1, 1], codo: [0.7, -1, -0.2], piezas: { cinto: esc, pila: corre(0, 0.05 + 0.42 * (1 - k), 0) }, cables: [[[0, 0.15, z], ab]] };
  } }],
};

/** La prensa horizontal: se empuja hacia adelante, con pila de placas. */
const PRENSA_H = { d: [0.17, 0.985], y: 0.7, z0: 0.42 };
EQ3['prensa-placas'] = {
  arma(p) {
    const f = p.f; const c = p.parte('plato'); const { d, y, z0 } = PRENSA_H; H.torre(p, { z: -0.92, h: 1.7, placas: 20, elige: 11 }); const X = 0.3;
    for (const s of [-1, 1]) { H.larguero(f, s * X, -0.86, 0.96, { h: 0.06, w: 0.08 }); f.eje('cromo', [s * X, 0.2, -0.02], [s * X, 0.2, 0.92], 0.02, { lados: 20 }); for (const q of [-0.03, 0.92]) f.viga('marco', [[s * X, 0.06, q], [s * X, 0.23, q]], 0.06, 0.07, { up: [0, 0, 1] }); c.bloque('panel', 0.1, 0.09, 0.2, en(s * X, 0.2, z0 + 0.06), { r: 0.014 }); c.viga('marco', [[s * X, 0.22, z0 + 0.1], [s * 0.24, 0.5, z0 + 0.1], [s * 0.22, y, z0 + 0.06]], 0.05, 0.07, { curva: 0.1, up: [1, 0, 0] }); f.tubo('acero', [[s * 0.26, 0.34, -0.36], [s * 0.32, 0.4, -0.36], [s * 0.32, 0.47, -0.34], [s * 0.32, 0.49, -0.18]], 0.0145, { curva: 0.04 }); H.agarre(f, [s * 0.32, 0.478, -0.29], [s * 0.32, 0.49, -0.18]); }
    for (const q of [-0.8, -0.1, 0.92]) f.viga('marco', [[-X, 0.045, q], [X, 0.045, q]], 0.08, 0.05); c.viga('marco', [[-X, 0.2, z0 + 0.1], [X, 0.2, z0 + 0.1]], 0.05, 0.06); const al = Math.atan2(d[1], d[0]); H.plataforma(c, 0.7, 0.5, en(0, y + d[0] * 0.012, z0 + d[1] * 0.012, al).multiply(en(0, 0, 0, PI)), 0.024); c.letra('be-color', 0.12, 0.12, en(0, y - d[0] * 0.0045, z0 - d[1] * 0.0045, al - PI / 2, PI));
    f.viga('marco', [[0, 0.06, -0.42], [0, 0.31, -0.42]], 0.08, 0.1, { up: [0, 0, 1] }); f.viga('marco', [[-0.26, 0.32, -0.38], [0.26, 0.32, -0.38]], 0.05, 0.06); f.cojin('tapiz', 0.46, 0.09, 0.42, en(0, 0.375, -0.34, -0.16)); H.respaldo(f, { y: 0.46, z: -0.56, alto: 0.78, w: 0.42, g: 0.09, inc: 0.42 }); f.viga('marco', [[0, 0.3, -0.5], [0, 0.9, -0.86]], 0.06, 0.08, { up: [0, 0, 1] });
  },
  gestos: [{ n: 'Prensa de piernas', quien: 'hombre', ve: [2.5, 1.2, 1.5], ritmo: [1.3, 0.35, 1.8, 0.4], fuerza: 'ida', pose(k, t, m) {
    // La espalda y la cola no se despegan; la plataforma va hacia adelante hasta casi estirar las rodillas, sin trabarlas.
    const { d, y, z0 } = PRENSA_H; const e = [d[1], -d[0]]; const s = sentado(m, 0.42, 0.46, -0.56, 0.42); const pel = [s.pel[1], s.pel[2]]; const a = [y - 0.02, z0].map((v, i) => v + e[i] * -0.08); const l = alPlato(a, d, pel, pierna(m, mez(1.72, 0.22, k))); const w = a.map((v, i) => v + d[i] * (l + m.tob)); const b = l + m.tob;
    return { ...s, cab: 0.7, manos: par(0.32, 0.484, -0.235), ejes: [[0, 0.12, 1], [0, -0.12, -1]], pies: par(m.cx + 0.05, ...w), suela: [0, -d[0], -d[1]], punta: [0.18, e[0], e[1]], rod: [0.36, 1, -0.2], codo: [0.7, -0.3, -0.8], piezas: { plato: corre(0, d[0] * b, d[1] * b).setPosition(0, 0, d[1] * b), pila: corre(0, 0.04 + 0.34 * k, 0) } };
  } }],
};

/** La rotación de tronco: la cadera fija y el pecho gira con la máquina. */
EQ3.rotacion = {
  arma(p) {
    const f = p.f; const g = p.parte('giro'); H.torre(p, { z: -0.74, h: 1.62, placas: 15, elige: 5 }); H.larguero(f, 0, -0.66, 0.6, { h: 0.06, w: 0.085 }); H.pie(f, 0.56, 0.66); H.asiento(f, { y: 0.56, z: 0.02, w: 0.42, d: 0.4 });
    f.viga('marco', [[0, 1.6, -0.74], [0, 1.78, -0.66], [0, 1.78, 0]], 0.08, 0.08, { curva: 0.12, up: [1, 0, 0] }); H.cubo(f, [0, 1.745, 0], [0, -1, 0], 0.075, 0.07); f.viga('marco', [[0, 0.06, 0.38], [0, 0.4, 0.42]], 0.06, 0.07, { up: [0, 0, 1] }); f.eje('acero', [-0.24, 0.42, 0.42], [0.24, 0.42, 0.42], 0.014); for (const s of [-1, 1]) { f.cojin('tapiz', 0.07, 0.16, 0.24, en(s * 0.27, 0.62, 0.3), { r: 0.045, blando: 0.03 }); f.viga('marco', [[s * 0.24, 0.42, 0.42], [s * 0.31, 0.5, 0.38], [s * 0.31, 0.62, 0.34]], 0.035, 0.045, { curva: 0.05 }); H.plataforma(f, 0.16, 0.24, en(s * 0.18, 0.1, 0.46, -0.3), 0.016); f.viga('marco', [[s * 0.18, 0.04, 0.55], [s * 0.18, 0.09, 0.5]], 0.04, 0.04); }
    g.torno('panel', [[0, 0], [0.09, 0], [0.095, 0.006], [0.095, 0.03], [0, 0.034]], en(0, 1.672, 0), 28); for (const s of [-1, 1]) { g.viga('marco', [[s * 0.06, 1.685, 0], [s * 0.36, 1.66, 0.06], [s * 0.36, 1.2, 0.36], [s * 0.18, 1.06, 0.38]], 0.04, 0.055, { curva: 0.1 }); g.tubo('acero', [[s * 0.3, 1.13, 0.37], [s * 0.3, 1.13, 0.31], [s * 0.3, 0.98, 0.31]], 0.0145, { curva: 0.025 }); H.agarre(g, [s * 0.3, 1.115, 0.31], [s * 0.3, 0.97, 0.31], 0.018); } g.viga('marco', [[-0.19, 1.06, 0.38], [0.19, 1.06, 0.38]], 0.04, 0.05); g.cojin('tapiz', 0.3, 0.085, 0.24, en(0, 1.06, 0.315, PI / 2), { r: 0.05 });
  },
  gestos: [{ n: 'Rotación de tronco en máquina', quien: 'mujer', ve: [1.9, 1.7, 2.1], ritmo: [1.5, 0.35, 1.5, 0.35], fuerza: 'ida', pose(k, t, m) {
    // Las rodillas quedan quietas, trabadas al costado: lo que gira es el tronco, de un lado al otro y sin envión.
    const a = mez(-0.62, 0.62, k); const pel = [0, 0.56 + m.atras, 0]; const [c, s] = [Math.cos(a), Math.sin(a)]; const manos = [-1, 1].map((l) => [l * 0.3 * c + 0.31 * s, 1.04, -l * 0.3 * s + 0.31 * c]);
    return { pel, libre: true, inc: 0.02, torsion: a, cab: 0, manos, dorsos: [[-c, 0, s], [c, 0, -s]], pies: par(0.18, 0.116, 0.42), suela: [0, 0.955, -0.296], punta: [0.05, 0.296, 0.955], rod: [0.12, 1, 0.5], codo: [0.9, -0.9, -0.2], piezas: { giro: gira('y', a, [0, 0, 0]), pila: corre(0, 0.03 + 0.2 * k, 0) } };
  } }],
};

/** El GHD: el cuerpo acostado boca abajo, con los pies trabados y la cadera libre. */
const GHD = { a: 1.5, to: [0.93, -0.72], l0: 0.871 };
EQ3.ghd = {
  arma(p) {
    const f = p.f; const b = p.parte('apoyo'); const { a, to, l0 } = GHD; const u = [Math.cos(a), Math.sin(a)]; const n = [Math.sin(a), -Math.cos(a)]; const q = (l, h) => [to[0] + u[0] * l + n[0] * h, to[1] + u[1] * l + n[1] * h];
    for (const s of [-1, 1]) { H.larguero(f, s * 0.32, -0.86, 0.5, { h: 0.06, w: 0.08 }); f.viga('marco', [[s * 0.32, 0.06, -0.7], [s * 0.1, 0.72, -0.62]], 0.055, 0.075, { up: [0, 0, 1] }); f.viga('marco', [[s * 0.32, 0.06, 0.4], [s * 0.1, 0.72, 0.16]], 0.055, 0.075, { up: [0, 0, 1] }); } for (const z of [-0.8, 0.44]) f.viga('marco', [[-0.32, 0.045, z], [0.32, 0.045, z]], 0.08, 0.05); f.viga('marco', [[0, 0.72, -0.86], [0, 0.72, 0.3]], 0.08, 0.09, { r: 0.016 }); f.letra('gim', 0.62, 0.0886, en(0.0405, 0.72, -0.3, 0, PI / 2)); f.letra('gim', 0.62, 0.0886, en(-0.0405, 0.72, -0.3, 0, -PI / 2));
    // Donde se traban los pies: la chapa y los dos pares de rodillos.
    H.plataforma(f, 0.46, 0.36, en(0, 0.9, to[1] - 0.1, -PI / 2), 0.022); f.viga('marco', [[0, 0.72, to[1] - 0.12], [0, 1.03, to[1] - 0.12]], 0.06, 0.05, { up: [0, 0, 1] }); f.viga('marco', [[0, 0.74, to[1] + 0.06], [0, 1.06, to[1] + 0.06]], 0.035, 0.035, { up: [0, 0, 1] }); for (const h of [0.125, -0.115]) for (const s of [-1, 1]) H.rodillo(f, [s > 0 ? 0.025 : -0.24, ...q(0.05, h)], [s > 0 ? 0.24 : -0.025, ...q(0.05, h)], 0.05);
    // El apoyo de los muslos, partido al medio; se corre según el largo de las piernas.
    const l = l0 - 0.2; b.bloque('panel', 0.13, 0.13, 0.15, en(0, 0.72, q(l, 0)[1]), { r: 0.012 }); b.viga('marco', [[0, 0.77, q(l, 0)[1]], [0, q(l, -0.24)[0], q(l, 0)[1]]], 0.08, 0.08, { up: [0, 0, 1] }); b.bloque('marco', 0.44, 0.02, 0.2, en(0, q(l, -0.255)[0], q(l, 0)[1]), { r: 0.005 }); for (const s of [-1, 1]) b.torno('tapiz', [[0, 0], [0.09, 0], [0.108, 0.012], [0.112, 0.04], [0.112, 0.17], [0.108, 0.198], [0.09, 0.21], [0, 0.21]], entre([s > 0 ? 0.015 : -0.225, ...q(l, -0.222)], [s > 0 ? 0.225 : -0.015, ...q(l, -0.222)]), 30);
    f.viga('marco', [[0, 0.72, 0.28], [0, 0.8, 0.44]], 0.05, 0.06); f.tubo('goma', [[-0.24, 0.82, 0.45], [0.24, 0.82, 0.45]], 0.017);
  },
  gestos: [{ n: 'Hiperextensiones lumbares', quien: 'mujer', ve: [2.5, 1.35, 0.8], ritmo: [1.2, 0.4, 1.7, 0.3], fuerza: 'ida', pose(k, t, m) {
    // Baja desde la cadera y sube hasta quedar en línea con las piernas, sin pasarse.
    const { a, l0 } = GHD; const u = [Math.cos(a), Math.sin(a)]; const to = GHD.to; const L = m.pierna * 0.9975; const f = m.fMuslo - 0.14; const pel = [to[0] + u[0] * L + u[1] * f, to[1] + u[1] * L - u[0] * f]; const p = { pel: [0, ...pel], libre: true, inc: mez(a + 1.05, a + 0.05, k), curva: mez(0.14, 0, k) };
    return { ...p, cab: 0.97, ...cruzados(m, p), pies: par(0.12, 0, 0), tobillos: par(0.12, ...to), suela: [0, ...u], punta: [0.06, -u[1], u[0]], rod: [0.04, -u[1], u[0]], piezas: { apoyo: corre(0, 0, L - l0) } };
  } }],
};

/** La hiperextensión inversa: el tronco apoyado y las piernas suben desde la cadera. */
const INVERSA = { y: 1.0, z: 0.02, P: [0.9, 0.04] };
EQ3['hiper-inversa'] = {
  arma(p) {
    const f = p.f; const b = p.parte('pendulo'); const { y, z, P } = INVERSA;
    for (const s of [-1, 1]) { H.larguero(f, s * 0.36, -0.5, 0.86, { h: 0.06, w: 0.08 }); f.viga('marco', [[s * 0.36, 0.06, -0.12], [s * 0.36, 0.88, 0.06]], 0.06, 0.09, { up: [0, 0, 1], r: 0.016 }); f.viga('marco', [[s * 0.36, 0.06, 0.8], [s * 0.36, 0.88, 0.7]], 0.06, 0.09, { up: [0, 0, 1], r: 0.016 }); f.viga('marco', [[s * 0.36, 0.875, 0.0], [s * 0.36, 0.875, 0.78]], 0.05, 0.06); H.cubo(f, [s * 0.325, ...P], [-s, 0, 0], 0.045, 0.05); f.tubo('acero', [[s * 0.36, 0.86, 0.74], [s * 0.36, 0.86, 0.86], [s * 0.27, 0.9, 0.9], [s * 0.27, 1.03, 0.9]], 0.0155, { curva: 0.04 }); H.agarre(f, [s * 0.27, 0.92, 0.9], [s * 0.27, 1.04, 0.9], 0.019); }
    for (const q of [-0.44, 0.8]) f.viga('marco', [[-0.36, 0.045, q], [0.36, 0.045, q]], 0.08, 0.05); f.viga('marco', [[-0.36, 0.875, 0.72], [0.36, 0.875, 0.72]], 0.05, 0.06); f.viga('marco', [[-0.36, 0.875, 0.2], [0.36, 0.875, 0.2]], 0.05, 0.06); f.bloque('panel', 0.44, 0.02, 0.6, en(0, y - 0.095, 0.42), { r: 0.006 }); f.cojin('tapiz', 0.46, 0.085, 0.68, en(0, y - 0.0425, z + 0.38), { r: 0.06 });
    b.eje('acero', [-0.31, ...P], [0.31, ...P], 0.02); b.viga('marco', [[0, ...P], [0, 0.2, -0.05]], 0.05, 0.07, { up: [0, 0, 1] }); b.viga('marco', [[-0.02, 0.24, -0.05], [0.02, 0.24, -0.05]], 0.05, 0.07); b.viga('marco', [[0, 0.21, -0.03], [0, 0.21, -0.13]], 0.04, 0.05); for (const s of [-1, 1]) { H.rodillo(b, [s > 0 ? 0.03 : -0.23, 0.21, -0.125], [s > 0 ? 0.23 : -0.03, 0.21, -0.125], 0.045); H.porta(b, [s * 0.026, 0.42, -0.02], [s, 0, 0], 0.13); H.carga(b, [10], [s * 0.042, 0.42, -0.02], [s, 0, 0], { lados: 36 }); }
  },
  gestos: [{ n: 'Hiperextensión inversa', quien: 'hombre', ve: [2.5, 1.35, -1], ritmo: [1.2, 0.35, 1.7, 0.3], fuerza: 'ida', pose(k, t, m) {
    // El pecho y el abdomen no se despegan; las piernas suben juntas hasta la línea del tronco, sin arquear la cintura.
    const { y, z, P } = INVERSA; const pel = [y + m.panza * 0.96 + 0.02, z - 0.035]; const b = mez(-0.06, 1.4, k); const R = pierna(m, mez(0.14, 0.1, k)); const to = [pel[0] - Math.cos(b) * R, pel[1] - Math.sin(b) * R]; const su = [Math.cos(b), Math.sin(b)]; const a = Math.atan2(P[1] - to[1], P[0] - to[0]) - Math.atan2(P[1] + 0.03, P[0] - 0.2);
    return { pel: [0, ...pel], libre: true, inc: PI / 2 - 0.02, cab: 0.55, manos: par(0.27, 0.985, 0.9), dorso: [1, 0, 0], pies: null, tobillos: par(0.12, ...to), suela: [0, ...su], punta: [0.05, -su[1] * 0.9 - 0.1, su[0]], rod: [0.02, -su[1], su[0]], codo: [1, -0.1, -0.3], piezas: { pendulo: gira('x', a, [0, ...P]) } };
  } }],
};

/** Las poleas dobles: dos carros que suben y bajan, en la mitad del ancho de la torre grande. */
const DOBLES = { x: 0.66, z: 0.16 };
EQ3['poleas-dobles'] = {
  arma(p) {
    const f = p.f; const { x: X, z: Z } = DOBLES;
    for (const s of [-1, 1]) {
      H.torre(p, { x: s * 0.34, z: -0.34, h: 2.14, w: 0.42, placas: 18, elige: 5, parte: s < 0 ? 'pilaD' : 'pilaI', cartel: s < 0 }); f.viga('calado', [[s * X, 0.07, Z], [s * X, 2.16, Z]], 0.065, 0.065, { up: [0, 0, 1] }); H.larguero(f, s * X, -0.46, 0.5, { h: 0.06, w: 0.08 }); H.cartela(f, 0.15, en(s * X, 0.074, Z + 0.0325, 0, -PI / 2)); f.viga('marco', [[s * X, 2.18, -0.36], [s * X, 2.18, Z + 0.04]], 0.065, 0.075); f.viga('marco', [[s * 0.55, 0.045, -0.34], [s * X, 0.045, -0.34]], 0.08, 0.05);
      H.polea(f, [s * X, 2.09, Z - 0.09], [1, 0, 0], 0.05); H.cable(f, [[s * X, 2.09, Z - 0.05], [s * X, 0.2, Z - 0.05]]); H.cable(f, [[s * 0.34, 2.06, -0.336], [s * X, 2.135, Z - 0.1]]);
      const c = p.parte(s < 0 ? 'carroD' : 'carroI'); const y = 1.92; c.bloque('panel', 0.1, 0.17, 0.1, en(s * X, y, Z), { r: 0.012 }); c.bloque('acento', 0.102, 0.012, 0.102, en(s * X, y + 0.06, Z), { r: 0.004 }); c.torno('acento', [[0, 0], [0.016, 0], [0.02, 0.006], [0.02, 0.014], [0.012, 0.022], [0, 0.024]], entre([s * (X + 0.05), y - 0.02, Z], [s * (X + 0.2), y - 0.02, Z]), 16); for (const q of [-1, 1]) c.chapa('marco', [[0, -0.05], [0.12, -0.03], [0.12, 0.03], [0, 0.05]], 0.006, en(s * X + q * 0.021, y, Z + 0.05, 0, -PI / 2), { r: 0.012 }); H.polea(c, [s * X, y, Z + 0.12], [1, 0, 0], 0.045);
    }
    f.viga('marco', [[-X, 2.18, -0.34], [X, 2.18, -0.34]], 0.08, 0.09, { r: 0.016 }); f.viga('marco', [[-X, 2.18, Z], [X, 2.18, Z]], 0.055, 0.06); f.letra('gim', 0.5, 0.0714, en(0, 2.18, Z + 0.0305)); f.viga('luz', [[-0.5, 2.143, Z], [0.5, 2.143, Z]], 0.014, 0.006, { r: 0.002 }); for (const s of [-1, 1]) { f.tubo('acero', [[s * 0.22, 2.17, Z], [s * 0.22, 2.17, Z + 0.26]], 0.0155); H.agarre(f, [s * 0.22, 2.17, Z + 0.08], [s * 0.22, 2.17, Z + 0.26]); }
  },
  gestos: [{ n: 'Cruce de poleas', quien: 'mujer', lugar: [0, 0.62], ve: [0.9, 1.35, 3], ritmo: [1.2, 0.35, 1.8, 0.3], fuerza: 'ida', cosas: ['manija', 'manija'], pose(k, t, m) {
    // El mismo abrazo que en la torre grande, con los cables saliendo de más cerca.
    const p = { pel: [0, m.pie * 0.985, -0.02], inc: 0.16, pies: [[-0.13, 0, 0.2], [0.13, 0, -0.24]] }; const pol = [[-DOBLES.x, 1.88, -0.32], [DOBLES.x, 1.88, -0.32]]; const br = (u) => m.brazos(p, mez3([0.93, -0.02, -0.06], [0.13, -0.78, 0.56], u), conX(mez3([0.72, 0.16, 0.5], [-0.6, -0.72, 0.62], u), m.antebrazo, mez(m.antebrazo * 0.74, 0.045 - m.hx - m.humero * 0.134, u ** 1.6)), mez3([0.1, 0.75, -0.6], [1, 0.15, 0.3], u)); const r = br(k); const lz = (q) => distan(q.manos[1], pol[1]); const sube = 0.05 + lz(r) - lz(br(0)); const ti = r.manos.map((q, i) => rodea(resta(pol[i], q), resta(r.codosEn[i], q)));
    return { ...p, ...r, cab: 0.4, rod: [0.06, 0, 1], punta: [0.12, 0, 1], piezas: { pilaD: corre(0, sube, 0), pilaI: corre(0, sube, 0) }, cables: r.manos.map((q, i) => [pol[i], q.map((x, j) => x + ti[i][j] * 0.195)]), cosas: r.manos.map((q, i) => [...q, { tira: ti[i], eje: r.mangos[i] }]) };
  } }],
};

/** Los pedales de una bicicleta: bielas y dos pedales que quedan derechos. */
const bielas = (p, c, r, gira0 = 0) => { const b = p.parte('bielas'); b.eje('acero', [-0.1, ...c], [0.1, ...c], 0.016); for (const s of [-1, 1]) { const y = c[0] - s * r; b.chapa('acero', [[-0.018, -0.02], [0.018, -0.02], [0.014, r + 0.016], [-0.014, r + 0.016]], 0.014, en(s * 0.115, c[0], c[1], 0, PI / 2, s > 0 ? PI : 0), { r: 0.012 }); b.eje('acero', [s * 0.12, y, c[1]], [s * 0.15, y, c[1]], 0.009); const q = p.parte(s < 0 ? 'pedalD' : 'pedalI'); q.bloque('panel', 0.1, 0.022, 0.1, en(s * 0.195, y, c[1], gira0), { r: 0.006 }); } };
/** Los dos pies en los pedales, con la vuelta en `w`. `g`: cuánto se inclina el pie. */
const pedalea = (m, c, r, w, g) => { const pie = (s, a) => { const [y, z] = [c[0] - Math.cos(a) * r, c[1] + Math.sin(a) * r]; const G = g(a); return { y, z, ...enBola(m, s * 0.185, y + Math.cos(G) * 0.013, z + Math.sin(G) * 0.013, G, 0.02) }; }; const [R, L] = [pie(-1, w + PI), pie(1, w)]; return { pie, pose: { pies: [R.pie, L.pie], suelas: [R.suela, L.suela], puntas: [R.punta, L.punta] }, piezas: { bielas: gira('x', -w, [0, ...c]), pedalD: corre(0, R.y - (c[0] + r), R.z - c[1]), pedalI: corre(0, L.y - (c[0] - r), L.z - c[1]) } }; };

const RECLINADA = { c: [0.44, 0.4], r: 0.165, y: 0.5, z: -0.62 };
EQ3['bici-reclinada'] = {
  vuelta: true,
  arma(p) {
    const f = p.f; const { c, r, y, z } = RECLINADA; const a = p.parte('sillin'); H.pie(f, 0.7, 0.54, { h: 0.05, d: 0.08 }); H.pie(f, -0.74, 0.54, { h: 0.05, d: 0.08 }); f.viga('marco', [[0, 0.1, -0.74], [0, 0.22, -0.5], [0, 0.2, 0.2], [0, 0.1, 0.7]], 0.08, 0.1, { curva: 0.14, r: 0.02 }); f.eje('cromo', [0, 0.285, -0.72], [0, 0.285, 0.02], 0.018); f.viga('acero', [[0, 0.262, -0.74], [0, 0.262, 0.04]], 0.09, 0.02);
    a.bloque('panel', 0.16, 0.08, 0.24, en(0, 0.31, -0.42), { r: 0.014 }); a.viga('marco', [[0, 0.33, -0.42], [0, y - 0.09, -0.42]], 0.09, 0.1, { up: [0, 0, 1] }); a.cojin('tapiz', 0.44, 0.085, 0.42, en(0, y - 0.0425, -0.41, -0.05), { r: 0.09 }); H.respaldo(a, { y: y + 0.07, z, alto: 0.6, w: 0.4, g: 0.075, inc: 0.34 }); a.viga('marco', [[0, y - 0.1, -0.5], [0, y - 0.02, -0.74], [0, y + 0.34, -0.85]], 0.05, 0.07, { curva: 0.1, up: [1, 0, 0] }); for (const s of [-1, 1]) { a.tubo('marco', [[s * 0.1, y - 0.11, -0.44], [s * 0.29, y - 0.09, -0.44], [s * 0.29, y + 0.14, -0.42], [s * 0.29, y + 0.16, -0.22]], 0.0155, { curva: 0.06 }); H.agarre(a, [s * 0.29, y + 0.153, -0.35], [s * 0.29, y + 0.16, -0.21], 0.019); }
    // La carcasa, con el volante adentro, y la consola.
    f.chapa('panel', [[0.1, 0.12], [0.62, 0.12], [0.74, 0.3], [0.7, 0.62], [0.5, 0.72], [0.24, 0.62], [0.08, 0.4]], 0.15, en(0, 0, 0, 0, -PI / 2), { r: 0.08, canto: 0.016 }); for (const s of [-1, 1]) { f.torno('acento', [[0.15, 0], [0.155, 0.003], [0.162, 0.003], [0.167, 0]], en(s * 0.0752, 0.4, 0.52, 0, 0, s > 0 ? -PI / 2 : PI / 2), 40); f.letra('be', 0.12, 0.12, en(s * 0.0766, 0.4, 0.55, 0, (s * PI) / 2)); } f.viga('marco', [[0, 0.62, 0.56], [0, 1.1, 0.46]], 0.06, 0.08, { up: [0, 0, 1], r: 0.016 }); f.chapa('panel', [[-0.17, -0.04], [0.17, -0.04], [0.19, 0.1], [0.14, 0.2], [-0.14, 0.2], [-0.19, 0.1]], 0.032, en(0, 1.12, 0.45, -0.3, PI), { r: 0.045, canto: 0.008 }); f.letra('p-bici', 0.2, 0.167, en(0, 1.12, 0.45, -0.3, PI).multiply(en(0, 0.082, 0.0168)), 'pantalla');
    bielas(p, c, r, -1.1);
  },
  gestos: [{ n: 'Bicicleta fija', quien: 'mujer', ve: [2.3, 1.2, 1], seguido: true, fuerza: 'siempre', pose(k, t, m) {
    // Sentada con la espalda apoyada: el asiento se corre hasta que la pierna de adelante queda apenas doblada.
    const { c, r, y, z } = RECLINADA; const w = -vueltaDe(t, 0.82); const P = pedalea(m, c, r, w, (a) => -1.02 + 0.13 * Math.cos(a) - 0.1 * Math.sin(a)); const s = sentado(m, y, y + 0.07, z, 0.34); const lejos = (h) => { let d = 0; for (let i = 0; i < 24; i++) { const q = P.pie(1, (i / 24) * PI * 2); d = Math.max(d, Math.hypot(q.pie[1] + q.suela[1] * m.tob - s.pel[1], q.pie[2] + q.suela[2] * m.tob - h)); } return d; }; const h = -donde0((v) => lejos(-v), pierna(m, 0.5), 0.1, 0.9); const dz = h - s.pel[2];
    return { ...s, pel: [0, s.pel[1], h], cab: 0.5, manos: par(0.29, y + 0.157, -0.28 + dz), ejes: [[0, 0.05, 1], [0, -0.05, -1]], ...P.pose, rod: [0.04, 1, 0.5], codo: [0.5, -0.6, -1], piezas: { ...P.piezas, sillin: corre(0, 0, dz) } };
  } }],
};

const AIRE = { c: [0.34, 0.0], r: 0.165, as: [0.95, -0.32], v: [0.45, 0.36], p: [0.47, 0.1], x: 0.235 };
EQ3['bici-aire'] = {
  vuelta: true,
  arma(p) {
    const f = p.f; const { c, r, as, v, p: P, x } = AIRE; H.pie(f, 0.56, 0.6, { h: 0.05, d: 0.08 }); H.pie(f, -0.56, 0.6, { h: 0.05, d: 0.08 }); f.viga('marco', [[0, 0.06, -0.56], [0, 0.26, -0.2], [0, 0.3, 0.02]], 0.07, 0.09, { curva: 0.12, r: 0.018 }); f.viga('marco', [[0, 0.28, -0.16], [0, 0.68, -0.27]], 0.06, 0.085, { up: [0, 0, 1], r: 0.016 });
    const sl = p.parte('sillin'); sl.viga('cromo', [[0, 0.5, -0.222], [0, as[0] - 0.07, as[1]]], 0.04, 0.06, { up: [0, 0, 1], r: 0.012 }); f.torno('acento', [[0, 0], [0.018, 0], [0.022, 0.006], [0.022, 0.014], [0.014, 0.024], [0, 0.026]], entre([0.032, 0.63, -0.256], [0.3, 0.63, -0.256]), 16); sl.cojin('tapiz', 0.24, 0.075, 0.27, en(0, as[0] - 0.0375, as[1]), { r: 0.1, blando: 0.032, cuerpo: (a, b, d) => { const q = lim((d + 0.07) / 0.13); return [a * (1 - 0.66 * q * q * (3 - 2 * q)), b - 0.014 * q, d * 1.06]; } });
    // El ventilador: cuanto más fuerte se pedalea, más aire mueve y más frena.
    for (const s of [-1, 1]) { f.viga('marco', [[s * 0.075, 0.07, 0.54], [s * 0.075, ...v]], 0.018, 0.06, { up: [0, 0, 1], r: 0.005 }); f.viga('marco', [[s * 0.075, 0.3, 0.0], [s * 0.075, ...v]], 0.018, 0.06, { r: 0.005 }); for (const R of [0.335, 0.27, 0.2, 0.13]) f.tubo('hierro', Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * PI * 2; return [s * (R > 0.3 ? 0.055 : 0.068), v[0] + Math.cos(a) * R, v[1] + Math.sin(a) * R]; }), R > 0.3 ? 0.009 : 0.0045, { lados: 7, tapas: false }); for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; f.tubo('hierro', [[s * 0.07, v[0] + Math.cos(a) * 0.06, v[1] + Math.sin(a) * 0.06], [s * 0.055, v[0] + Math.cos(a) * 0.335, v[1] + Math.sin(a) * 0.335]], 0.004, { lados: 6 }); } f.torno('panel', [[0, 0], [0.075, 0], [0.08, 0.005], [0.075, 0.014], [0, 0.016]], entre([s * 0.066, ...v], [s, ...v]), 28); f.letra('be', 0.09, 0.09, en(s * 0.0828, ...v, 0, (s * PI) / 2)); }
    const a = p.parte('volante'); a.eje('acero', [-0.06, ...v], [0.06, ...v], 0.03); for (let i = 0; i < 8; i++) { const g = (i / 8) * PI * 2; a.bloque(i % 4 ? 'panel' : 'acento', 0.075, 0.2, 0.006, en(0, v[0] + Math.cos(g) * 0.2, v[1] + Math.sin(g) * 0.2, g), { r: 0.002 }); a.eje('acero', [0, ...v], [0, v[0] + Math.cos(g) * 0.12, v[1] + Math.sin(g) * 0.12], 0.007); }
    f.chapa('panel', [[-0.08, -0.09], [0.36, -0.03], [0.4, 0.05], [0.36, 0.13], [-0.08, 0.09], [-0.12, 0]], 0.02, en(0.092, 0.335, 0.0, 0, -PI / 2), { r: 0.045, canto: 0.006 }); f.viga('marco', [[0, 0.8, 0.36], [0, 1.16, 0.4]], 0.05, 0.06, { up: [0, 0, 1] }); f.viga('marco', [[-0.07, 0.79, 0.36], [0.07, 0.79, 0.36]], 0.04, 0.05); f.chapa('panel', [[-0.1, -0.02], [0.1, -0.02], [0.1, 0.15], [-0.1, 0.15]], 0.02, en(0, 1.17, 0.4, -0.4, PI), { r: 0.025, canto: 0.005 }); f.letra('p-bici', 0.17, 0.142, en(0, 1.17, 0.4, -0.4, PI).multiply(en(0, 0.065, 0.0108)), 'pantalla');
    // Las palancas de los brazos: van con los pedales.
    f.eje('acero', [-x, ...P], [x, ...P], 0.014); for (const s of [-1, 1]) { const b = p.parte(s < 0 ? 'palancaD' : 'palancaI'); H.cubo(b, [s * x, ...P], [s, 0, 0], 0.036, 0.045); b.tubo('marco', [[s * x, ...P], [s * (x + 0.012), 0.86, 0.24], [s * (x + 0.012), 1.16, 0.2], [s * (x + 0.012), 1.2, 0.12]], 0.019, { curva: 0.08 }); b.tubo('acero', [[s * (x + 0.012), 1.195, 0.13], [s * (x - 0.07), 1.2, 0.12]], 0.014); H.agarre(b, [s * (x + 0.03), 1.2, 0.12], [s * (x - 0.09), 1.2, 0.12], 0.0195); }
    bielas(p, c, r);
  },
  gestos: [{ n: 'Bicicleta fija', quien: 'hombre', ve: [2.2, 1.35, 1.1], seguido: true, fuerza: 'siempre', pose(k, t, m) {
    // Brazos y piernas a la vez: empuja una mano mientras baja el pedal del otro lado.
    const { c, r, as, p: P, x } = AIRE; const w = -vueltaDe(t, 0.78); const Q = pedalea(m, c, r, w, (a) => 0.24 - 0.16 * Math.sin(a) + 0.07 * Math.cos(a)); const zh = as[1] - 0.02; const ab = Q.pie(1, 0); const [ty, tz] = [ab.pie[1] + ab.suela[1] * m.tob, ab.pie[2] + ab.suela[2] * m.tob]; const y = ty + Math.sqrt(pierna(m, 0.56) ** 2 - (tz - zh) ** 2 - (0.185 - m.cx) ** 2); const sube = lim(y - (m.atras + 0.03) - as[0], -0.11, 0.2);
    const an = 0.17 * Math.sin(w); const mano = (g) => giraYZ([1.2, 0.12], g, P); const X = x - 0.03;
    return { pel: [0, as[0] + sube + m.atras + 0.03, zh], libre: true, inc: 0.2, torsion: an * 0.6, cab: 0.1, manos: [[-X, ...mano(an)], [X, ...mano(-an)]], ...Q.pose, rod: [0.02, 0.6, 1], codo: [0.7, -1, -0.3], piezas: { ...Q.piezas, sillin: corre(0, sube, 0), volante: gira('x', -w * 3, [0, ...AIRE.v]), palancaD: gira('x', an, [0, ...P]), palancaI: gira('x', -an, [0, ...P]) } };
  } }],
};

/** La cinta curva: la mueve quien corre. La banda es un arco, así que gira alrededor de su centro. */
const CURVA = { R: 1.95, y: 0.2, paso: 0.0324 };
const enCurva = (z) => CURVA.y + CURVA.R - Math.sqrt(CURVA.R ** 2 - z * z);
EQ3['cinta-curva'] = {
  vuelta: true,
  arma(p) {
    const f = p.f; const b = p.parte('banda'); const { R, y, paso: an } = CURVA; const q = (a, r = R) => [y + R - Math.cos(a) * r, Math.sin(a) * r]; const lado = (h) => Array.from({ length: 15 }, (_, i) => { const a = -0.44 + (i / 14) * 0.88; const [yy, zz] = q(a, R + h); return [zz, yy]; });
    for (const s of [-1, 1]) { f.chapa('panel', [...lado(0.1), ...lado(-0.035).reverse()], 0.045, en(s * 0.345, 0, 0, 0, -PI / 2), { canto: 0.008 }); f.tubo('luz', lado(-0.012).map(([z, h]) => [s * 0.3695, h, z]), 0.003, { lados: 6 }); for (const z of [-0.62, 0.62]) { f.viga('marco', [[s * 0.345, 0.02, z * 1.12], [s * 0.345, enCurva(z) - 0.05, z]], 0.05, 0.1, { up: [0, 0, 1], r: 0.014 }); H.taco(f, s * 0.345, z * 1.12, 0.034, 0.02); } f.viga('marco', [[s * 0.38, enCurva(0.5) - 0.02, 0.5], [s * 0.39, 0.96, 0.62], [s * 0.36, 1.2, 0.68]], 0.045, 0.09, { curva: 0.18, up: [0, 0, 1], r: 0.016 }); f.tubo('goma', [[s * 0.385, 0.98, 0.62], [s * 0.385, 1.0, 0.36], [s * 0.385, 0.96, 0.08]], 0.021, { curva: 0.14, lados: 16 }); f.eje('acento', [s * 0.385, 0.962, 0.092], [s * 0.385, 0.958, 0.076], 0.0225); }
    for (const z of [-0.69, 0.69]) f.viga('marco', [[-0.345, 0.05, z], [0.345, 0.05, z]], 0.07, 0.05); for (let i = -13; i <= 13; i++) { const a = i * an; b.bloque('goma', 0.6, 0.024, R * an - 0.008, en(0, ...q(a, R + 0.012), -a), { r: 0.005 }); } f.chapa('hierro', [...lado(0.09), ...lado(0.03).reverse()], 0.6, en(0, 0, 0, 0, -PI / 2), { canto: 0.002 }); for (const s of [-1, 1]) { const [yy, zz] = q(s * 0.425, R + 0.05); f.eje('panel', [-0.32, yy, zz], [0.32, yy, zz], 0.055, { lados: 26 }); }
    f.chapa('panel', [[-0.28, -0.04], [0.28, -0.04], [0.31, 0.13], [0.24, 0.24], [-0.24, 0.24], [-0.31, 0.13]], 0.035, en(0, 1.18, 0.68, -0.34, PI), { r: 0.06, canto: 0.01 }); f.letra('p-cinta', 0.36, 0.2057, en(0, 1.18, 0.68, -0.34, PI).multiply(en(0, 0.1, 0.0183)), 'pantalla'); f.tubo('goma', [[-0.36, 1.1, 0.66], [-0.3, 1.1, 0.52], [0.3, 1.1, 0.52], [0.36, 1.1, 0.66]], 0.017, { curva: 0.06 });
  },
  gestos: [{ n: 'Correr en cinta', quien: 'hombre', ve: [2.4, 1.35, 1.1], seguido: true, fuerza: 'siempre', pose(k, t, m) {
    // La banda no tiene motor: se corre un poco adelante del centro y el pie, al caer, la trae hacia atrás.
    const dura = 0.72; const c = t / dura; const w = c * PI * 2; const o = { largo: 0.58, llega: 0.15, alto: 0.3, apoyo: 0.36, punta: 0.95, talon: 0, pico: 0.72 }; const z0 = 0.1; const pies = [0, 0.5].map((f) => paso(c + f, m, o)); const y = enCurva(0.05) + m.tob + pierna(m, 0.8) + 0.055 * (0.5 - 0.5 * Math.cos(2 * (w - PI * 0.36))); const G = pies.map((q) => q.g - Math.asin((z0 + q.z) / CURVA.R) * 0.7);
    const p = { pel: [0, y, z0], libre: true, inc: 0.14, torsion: -0.16 * Math.cos(w) }; const br = [-1, 1].map((s) => -0.2 + s * 0.6 * Math.cos(w)); const ad = br.map((a) => lim((a + 0.8) / 1.2)); const r = m.brazos(p, br.map((a, i) => [(i ? 1 : -1) * mez(0.4, 0.26, ad[i]), -Math.cos(a), Math.sin(a)]), br.map((a, i) => [(i ? 1 : -1) * mez(0.06, -0.34, ad[i]), -Math.cos(a + 1.62), Math.sin(a + 1.62)]), [1, 0.15, 0]);
    return { ...p, ...r, cab: 0.1, mano: 'gancho', pies: pies.map((q, i) => [(i ? 1 : -1) * 0.065, enCurva(z0 + q.z) + q.y + 0.004, z0 + q.z]), suelas: G.map((g) => [0, Math.cos(g), Math.sin(g)]), puntas: G.map((g, i) => [(i ? 1 : -1) * 0.06, -Math.sin(g), Math.cos(g)]), dedos: pies.map((q) => q.dedos), rod: [0.03, 0.1, 1], piezas: { banda: gira('x', ((t * (o.largo / (dura * o.apoyo))) / CURVA.R) % CURVA.paso, [0, CURVA.y + CURVA.R, 0]) } };
  } }],
};
