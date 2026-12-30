/* Poleas y piernas. `vuelta`: la persona mira hacia la torre, así que el equipo se da vuelta al ubicarlo (la torre queda contra la pared). */

/** Un maneral recto con puntas caídas, para tirar de arriba. */
const maneralLargo = (f, y, z, w = 0.6) => {
  f.tubo('acero', [[-w, y - 0.085, z], [-w * 0.7, y, z], [w * 0.7, y, z], [w, y - 0.085, z]], 0.0142, { curva: 0.05, lados: 14 });
  for (const s of [-1, 1]) H.agarre(f, [s * w * 0.74, y - 0.0115, z], [s * w * 1.005, y - 0.0865, z], 0.0175);
  f.eje('acero', [0, y + 0.01, z], [0, y + 0.075, z], 0.011, { lados: 12 }); f.torno('acento', [[0, 0], [0.018, 0], [0.018, 0.03], [0, 0.032]], entre([0, y - 0.006, z], [0, y + 1, z]), 16);
};

/* Cuentas de los cables: cuánto hay entre dos puntos, hacia dónde tira uno del otro, y la soga de dos puntas. */
const resta = (a, b) => a.map((x, i) => x - b[i]);
const distan = (a, b) => Math.hypot(...resta(a, b));
/** Hacia dónde queda la manija cuando el cable vuelve casi por arriba del antebrazo: lo rodea por afuera, girada lo justo. `t`, el cable; `f`, el antebrazo. */
const rodea = (t, f, abre = 0.33) => { const uno = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); }; const [a, b] = [uno(t), uno(f)]; const c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; if (Math.acos(lim(c, -1, 1)) >= abre) return a; const p = uno(a.map((x, i) => x - b[i] * c)); return b.map((x, i) => x * Math.cos(abre) + p[i] * Math.sin(abre)); };
const SOGA = 0.27;
/** Las dos puntas de la soga, de las manos a donde se juntan, camino a la polea `P`. */
const soga = (manos, P) => { const me = mez3(manos[0], manos[1], 0.5); const d = resta(P, me); const l = Math.hypot(...d); const h = Math.sqrt(Math.max(0.01, SOGA ** 2 - (distan(manos[0], manos[1]) / 2) ** 2)); const punta = me.map((x, i) => x + (d[i] / l) * h); return { punta, cosas: manos.map((q) => [...q, { tira: resta(punta, q), eje: [0, 1, 0.2] }]) }; };
/** La extensión de tríceps en la polea: los codos quietos al costado; `ancho(k)` es cuánto se separa cada mano del medio. */
const tricepsPolea = (m, k, ancho, dorso) => {
  const p = { pel: [0, m.pie * 0.99, -0.03], inc: 0.2, pies: PISO(0.13), punta: [0.16, 0, 1] }; const P = [0, 1.875, 0.47]; const S = enTronco([p.pel[1], p.pel[2]], p.inc, m.hs, m.hz); const a1 = Math.asin(lim((p.pel[2] + Math.max(m.fMuslo, m.pubis) + 0.115 - S[1] - m.humero * 0.15) / m.antebrazo, 0.05, 0.6));
  const br = (u) => { const a = mez(1.95, a1, u); return m.brazos(p, [0.14, -1, 0.155], conX([0, -Math.cos(a), Math.sin(a)], m.antebrazo, ancho(u) - m.hx - m.humero * 0.13), dorso(a)); }; const r = br(k); const l = (q) => distan([0, q.manos[1][1], q.manos[1][2]], P); return { p, r, P, sube: 0.05 + l(r) - l(br(0)) };
};
/** El jalón: la barra baja por delante de la cara hasta la parte alta del pecho; el tronco se recuesta apenas. */
const jalon = (m, k, { w, inc: i1, a, baja, antebrazo }) => {
  const s0 = 0.504 + m.atras; const pel = [0, s0, -0.06]; const p0 = { pel, inc: -0.04, libre: true }; const p = { pel, inc: mez(-0.04, i1, k), libre: true, adelanta: mez(0, -0.1, k) }; const alto = llega(m, p0, w, 0.06) + baja; const fin = enTronco([s0, pel[2]], i1, m.hs - a, m.torax + 0.028); const y = mez(alto, fin[0], k); const z = mez(0.06, fin[1], suave(k * 1.5));
  return { ...p, cab: 0.15, manos: par(w, y - baja, z), pies: par(0.2, 0, pel[2] + m.muslo * 0.96), rod: [0.2, 1, 1], antebrazo, piezas: { maneral: corre(0, y - 1.8, z - 0.06), pila: corre(0, distan([0, y, z], [0, 2.06, 0.06]) - distan([0, alto, 0.06], [0, 2.06, 0.06]), 0) }, cables: [[[0, 2.06, 0.06], [0, y + 0.07, z]]] };
};

EQ3.poleas = {
  arma(p) {
    const f = p.f;
    for (const s of [-1, 1]) {
      H.torre(p, { x: s * 1.43, z: -0.08, h: 2.16, w: 0.44, placas: 18, elige: 5, parte: s < 0 ? 'pilaD' : 'pilaI', cartel: s < 0 });
      f.viga('calado', [[s * 1.09, 0.07, 0.08], [s * 1.09, 2.17, 0.08]], 0.065, 0.065, { up: [0, 0, 1] }); H.larguero(f, s * 1.09, -0.42, 0.52, { h: 0.06, w: 0.08 }); H.cartela(f, 0.15, en(s * 1.09, 0.074, 0.1125, 0, -PI / 2));
      f.viga('marco', [[s * 1.09, 0.045, -0.08], [s * 1.24, 0.045, -0.08]], 0.08, 0.05);
      H.polea(f, [s * 1.14, 2.1, -0.02], [0, 0, 1], 0.05); H.cable(f, [[s * 1.43, 2.07, -0.076], [s * 1.15, 2.148, -0.02]]); H.cable(f, [[s * 1.095, 2.1, -0.02], [s * 1.095, 0.2, -0.02]]);
      const c = p.parte(s < 0 ? 'carroD' : 'carroI'); const y = 1.92;
      c.bloque('panel', 0.1, 0.17, 0.1, en(s * 1.09, y, 0.08), { r: 0.012 }); c.bloque('acento', 0.102, 0.012, 0.102, en(s * 1.09, y + 0.06, 0.08), { r: 0.004 }); c.torno('acento', [[0, 0], [0.016, 0], [0.02, 0.006], [0.02, 0.014], [0.012, 0.022], [0, 0.024]], entre([s * 1.09, y - 0.02, 0.13], [s * 1.09, y - 0.02, 0.3]), 16);
      for (const q of [-1, 1]) c.chapa('marco', [[0, -0.05], [0.12, -0.03], [0.12, 0.03], [0, 0.05]], 0.006, en(s * 1.04, y, 0.08 + q * 0.021, 0, s > 0 ? PI : 0), { r: 0.012 }); H.polea(c, [s * 0.97, y, 0.08], [0, 0, 1], 0.045);
    }
    f.viga('marco', [[-1.43, 2.2, -0.08], [1.43, 2.2, -0.08]], 0.08, 0.09, { r: 0.016 }); for (const s of [-1, 1]) f.viga('marco', [[s * 1.09, 2.2, -0.05], [s * 1.09, 2.2, 0.11]], 0.065, 0.07);
    f.viga('luz', [[-0.9, 2.152, -0.08], [0.9, 2.152, -0.08]], 0.02, 0.006, { r: 0.002 }); f.letra('gim', 0.62, 0.0886, en(0, 2.2, -0.0335));
    for (const s of [-1, 1]) { f.tubo('acero', [[s * 0.25, 2.18, -0.04], [s * 0.25, 2.18, 0.22]], 0.0155); H.agarre(f, [s * 0.25, 2.18, 0.05], [s * 0.25, 2.18, 0.22]); f.tubo('acero', [[s * 0.55, 2.18, -0.04], [s * 0.6, 2.13, 0.2]], 0.0155); H.agarre(f, [s * 0.562, 2.168, 0.03], [s * 0.6, 2.13, 0.2]); }
  },
  gestos: [
    { n: 'Cruce de poleas', quien: 'hombre', lugar: [0, 0.36], ve: [0.9, 1.35, 3], ritmo: [1.2, 0.35, 1.8, 0.3], fuerza: 'ida', cosas: ['manija', 'manija'], pose(k, t, m) {
      // Un abrazo grande: los codos quedan apenas doblados todo el camino y las manos se juntan frente a la cadera.
      const p = { pel: [0, m.pie * 0.985, -0.02], inc: 0.16, pies: [[-0.13, 0, 0.2], [0.13, 0, -0.24]] }; const pol = [[-0.97, 1.875, -0.28], [0.97, 1.875, -0.28]]; const br = (u) => m.brazos(p, mez3([0.97, 0.04, -0.1], [0.13, -0.78, 0.56], u), conX(mez3([0.88, 0.14, 0.4], [-0.6, -0.72, 0.62], u), m.antebrazo, mez(m.antebrazo * 0.9, 0.045 - m.hx - m.humero * 0.134, u ** 1.6)), mez3([0.1, 0.75, -0.6], [1, 0.15, 0.3], u)); const r = br(k); const lz = (q) => distan(q.manos[1], pol[1]); const sube = 0.05 + lz(r) - lz(br(0)); const ti = r.manos.map((q, i) => rodea(resta(pol[i], q), resta(r.codosEn[i], q)));
      return { ...p, ...r, cab: 0.4, rod: [0.06, 0, 1], punta: [0.12, 0, 1], piezas: { pilaD: corre(0, sube, 0), pilaI: corre(0, sube, 0) }, cables: r.manos.map((q, i) => [pol[i], q.map((x, j) => x + ti[i][j] * 0.195)]), cosas: r.manos.map((q, i) => [...q, { tira: ti[i], eje: r.mangos[i] }]) };
    } },
    { n: 'Extensión de tríceps en polea con soga', quien: 'mujer', lugar: [-0.5, 0.08], ve: [0.9, 1.35, 2.6], mira: -PI / 2, ritmo: [1, 0.35, 1.5, 0.3], fuerza: 'ida', cosas: ['cabo', 'cabo'], pose(k, t, m) {
      const { p, r, sube, P } = tricepsPolea(m, k, (u) => mez(0.045, 0.15, u), () => [1, 0, 0]); const s = soga(r.manos, P);
      return { ...p, ...r, cab: 0.4, piezas: { pilaD: corre(0, sube, 0) }, cables: [[P, s.punta]], cosas: s.cosas };
    } },
  ],
};

EQ3.jalon = {
  vuelta: true,
  arma(p) {
    const f = p.f; H.torre(p, { z: 0.78, h: 2.12, cara: -1, placas: 18, elige: 7 });
    f.viga('marco', [[0, 2.09, 0.78], [0, 2.2, 0.0]], 0.075, 0.1); f.bloque('goma', 0.08, 0.106, 0.02, en(0, 2.203, -0.012, 0.14), { r: 0.006 }); H.polea(f, [0, 2.1, 0.06], [1, 0, 0], 0.052); H.horquilla(f, [0, 2.1, 0.06], 0.07, 0.05); H.polea(f, [0, 2.09, 0.62], [1, 0, 0], 0.045); H.cable(f, [[0, 2.152, 0.06], [0, 2.135, 0.62]]);
    H.larguero(f, 0, -0.42, 0.72, { h: 0.06, w: 0.085 }); H.pie(f, -0.4, 0.62);
    H.asiento(f, { y: 0.5, z: -0.06, w: 0.42, d: 0.36 }); f.viga('marco', [[0, 0.06, 0.36], [0, 0.728, 0.36], [0, 0.728, 0.22]], 0.06, 0.06, { curva: 0.07, up: [1, 0, 0] }); H.rodillo(f, [-0.27, 0.728, 0.2], [-0.035, 0.728, 0.2], 0.062); H.rodillo(f, [0.035, 0.728, 0.2], [0.27, 0.728, 0.2], 0.062);
    maneralLargo(p.parte('maneral'), 1.8, 0.06);
  },
  gestos: [
    { n: 'Jalón al pecho', quien: 'mujer', ve: [2.1, 1.5, -2.2], ritmo: [1.2, 0.35, 1.8, 0.3], fuerza: 'ida', pose(k, t, m) {
      return jalon(m, k, { w: m.hx + 0.22, inc: -0.3, a: 0.02, baja: 0.012, antebrazo: [0.1, 1, 0.12] });
    } },
    { n: 'Jalón al pecho con agarre supino', quien: 'hombre', ve: [2.1, 1.5, -2.2], ritmo: [1.2, 0.35, 1.8, 0.3], fuerza: 'ida', pose(k, t, m) {
      return { ...jalon(m, k, { w: m.hx + 0.01, inc: -0.24, a: 0.075, baja: 0, antebrazo: [0, 1, 0.1] }), palma: true };
    } },
  ],
};

EQ3['remo-bajo'] = {
  vuelta: true,
  arma(p) {
    const f = p.f; H.torre(p, { z: 1.0, h: 1.6, cara: -1, placas: 16, elige: 7 });
    H.larguero(f, 0, -0.92, 0.92, { h: 0.065, w: 0.09 }); H.pie(f, -0.88, 0.56); H.pie(f, 0.34, 0.64);
    for (const z of [-0.78, -0.14]) f.viga('marco', [[0, 0.07, z], [0, 0.31, z]], 0.07, 0.08, { up: [0, 0, 1] }); f.viga('marco', [[0, 0.325, -0.9], [0, 0.325, 0.02]], 0.08, 0.05); f.cojin('tapiz', 0.36, 0.08, 0.92, en(0, 0.38, -0.45)); H.cartela(f, 0.12, en(0, 0.3, -0.18, 0, PI / 2, PI));
    for (const s of [-1, 1]) { H.plataforma(f, 0.2, 0.32, en(s * 0.17, 0.27, 0.56, -0.98)); f.viga('marco', [[s * 0.17, 0.07, 0.7], [s * 0.17, 0.27, 0.585]], 0.04, 0.05); } f.viga('marco', [[-0.2, 0.05, 0.7], [0.2, 0.05, 0.7]], 0.05, 0.05);
    f.viga('marco', [[0, 0.06, 0.84], [0, 0.5, 0.84]], 0.06, 0.07, { up: [0, 0, 1] }); H.polea(f, [0, 0.46, 0.77], [1, 0, 0], 0.048); H.horquilla(f, [0, 0.46, 0.77], 0.05, 0.045);
    const g = p.parte('maneral'); for (const s of [-1, 1]) { H.agarre(g, [s * 0.075, 0.49, 0.6], [s * 0.052, 0.62, 0.575], 0.0165); g.tubo('acero', [[s * 0.076, 0.485, 0.601], [s * 0.05, 0.505, 0.68], [0, 0.51, 0.71]], 0.009, { curva: 0.02 }); g.tubo('acero', [[s * 0.051, 0.625, 0.574], [s * 0.035, 0.6, 0.66], [0, 0.53, 0.71]], 0.009, { curva: 0.02 }); } g.eje('acero', [0, 0.515, 0.7], [0, 0.515, 0.74], 0.012);
  },
  gestos: [{ n: 'Remo sentado en polea baja', quien: 'hombre', ve: [2.6, 1.25, -1.1], ritmo: [1.1, 0.4, 1.6, 0.3], fuerza: 'ida', pose(k, t, m) {
    // El tronco casi no se mueve: van los hombros y los codos, y el agarre termina en el abdomen.
    const su = [0.556, -0.83]; const to = [0.27 + su[0] * m.tob, 0.535 + su[1] * m.tob]; const y = 0.42 + m.atras; const z = to[1] - Math.sqrt(pierna(m, 0.5) ** 2 - (y - to[0]) ** 2); const P = [0, 0.5, 0.75];
    const br = (u) => { const inc = mez(0.26, -0.07, u); const p = { pel: [0, y, z], libre: true, inc, adelanta: mez(0.22, -0.16, u) }; const S = m.hombro(p, 1, [0.07, y + 0.2, z + 0.6]); const l = Math.sqrt((m.brazo * 0.985) ** 2 - (S[0] - 0.07) ** 2); const a = [S[1] - 0.34 * l, S[2] + 0.94 * l]; const b = enTronco([y, z], inc, m.hs * 0.47, m.panza + 0.06); return { p, h: mez3(a, b, u) }; }; const { p, h } = br(k); const sube = 0.04 + distan([0, ...h], P) - distan([0, ...br(0).h], P);
    return { ...p, cab: 0.3, manos: par(0.07, ...h), dorso: [1, 0, 0], pies: par(0.17, 0.27, 0.535), suela: [0, ...su], punta: [0.06, 0.83, 0.556], rod: [0.12, 1, 0.1], antebrazo: [mez(-0.28, -0.38, k), mez(-0.3, -0.12, k), 1], piezas: { maneral: corre(0, h[0] - 0.555, h[1] - 0.585), pila: corre(0, sube, 0) }, cables: [[P, [0, h[0] - 0.04, h[1] + 0.15]]] };
  } }],
};

/** La prensa: el carro corre a 45 grados. `L0` es dónde queda trabado cuando no hay nadie. */
const PRENSA = { z: -0.6, y: 0.44, inc: -0.92, d: [Math.SQRT1_2, Math.SQRT1_2], L0: 0.88 };
/** A lo largo de la plataforma, hacia la punta de los pies. */
const PRENSA_P = [Math.SQRT1_2, -Math.SQRT1_2];
/** Cuánto más se recuesta la cabeza para tocar el apoyacabeza: con la espalda más gruesa, la nuca queda más adelante. */
const descansa = (m) => -Math.min(0.42, Math.max(0, m.hz + m.espalda - m.nuca - DESCANSA) * 5.2);
const DESCANSA = 0.02;
/** La cadera en la prensa, con la espalda apoyada. */
const enPrensa = (m) => [PRENSA.y - Math.sin(PRENSA.inc) * (m.tumba - 0.091), PRENSA.z + Math.cos(PRENSA.inc) * (m.tumba - 0.091)];
/** Cuánto hay que correr el punto `a` en la dirección `d` para que quede a `R` de `p`. */
const alPlato = (a, d, p, R) => { const w = [a[0] - p[0], a[1] - p[1]]; const b = w[0] * d[0] + w[1] * d[1]; return -b + Math.sqrt(Math.max(0, b * b - w[0] ** 2 - w[1] ** 2 + R * R)); };
EQ3.prensa = {
  vuelta: true,
  arma(p) {
    const f = p.f; const { z: z0, y: y0, inc, d } = PRENSA; const c = p.parte('carro'); const u = [Math.cos(inc), Math.sin(inc)]; const n = [-Math.sin(inc), Math.cos(inc)]; const X = 0.37;
    const en45 = (s, h) => [y0 + d[0] * s - 0.7071 * h, z0 + d[1] * s + 0.7071 * h]; // a lo largo del riel y hacia afuera
    for (const s of [-1, 1]) {
      const [a, b] = [en45(-0.06, 0.2), en45(1.72, 0.2)]; f.eje('cromo', [s * X, ...a], [s * X, ...b], 0.026, { lados: 22 });
      const [a2, b2] = [en45(-0.12, 0.31), en45(1.76, 0.31)]; f.viga('marco', [[s * X, ...a2], [s * X, ...b2]], 0.06, 0.09, { r: 0.016 });
      for (const q of [-0.06, 1.72]) { const e = en45(q, 0.255); f.bloque('marco', 0.075, 0.05, 0.13, en(s * X, ...e, -PI / 4 + PI / 2), { r: 0.008 }); }
      H.larguero(f, s * X, z0 - 0.42, 1.02, { h: 0.06, w: 0.08 }); f.viga('marco', [[s * X, 0.06, 0.97], [s * X, b2[0] - 0.02, b2[1] + 0.02]], 0.06, 0.09, { up: [0, 0, 1], r: 0.016 }); f.viga('marco', [[s * X, 0.06, 0.32], [s * X, 0.835, 0.32]], 0.05, 0.07, { up: [0, 0, 1] });
      // Las manijas y la traba.
      f.tubo('acero', [[s * 0.29, 0.3, z0 + 0.0], [s * 0.29, 0.5, z0 + 0.03], [s * 0.29, 0.52, z0 + 0.17]], 0.0145, { curva: 0.05 }); H.agarre(f, [s * 0.29, 0.507, z0 + 0.06], [s * 0.29, 0.521, z0 + 0.18]);
      f.eje('acento', [s * (X + 0.045), ...en45(0.42, 0.2)], [s * (X + 0.045), ...en45(0.6, 0.12)], 0.011);
      H.porta(f, [s * (X + 0.045), 0.62, 0.95], [s, 0, 0], 0.18); H.carga(f, [20, 10], [s * (X + 0.06), 0.62, 0.95], [s, 0, 0], { lados: 32 });
    }
    f.viga('marco', [[-X, en45(1.76, 0.31)[0], en45(1.76, 0.31)[1]], [X, en45(1.76, 0.31)[0], en45(1.76, 0.31)[1]]], 0.07, 0.08); f.viga('marco', [[-X, 0.045, z0 - 0.34], [X, 0.045, z0 - 0.34]], 0.08, 0.05); f.viga('marco', [[-X, 0.045, 0.92], [X, 0.045, 0.92]], 0.08, 0.05); f.viga('marco', [[-X, 0.045, 0.32], [X, 0.045, 0.32]], 0.08, 0.05);
    f.letra('gim-color', 0.5, 0.0714, en(0, ...en45(1.76, 0.31).map((q, i) => q + (i ? -0.0 : 0.0415)), -PI / 2, PI));
    // El asiento y el respaldo.
    const g = 0.1; const cen = (a, b) => [y0 + u[0] * a + n[0] * b, z0 + u[1] * a + n[1] * b];
    f.cojin('tapiz', 0.48, g, 0.74, en(0, ...cen(0.33, -0.092 - g / 2), PI / 2 + inc)); f.cojin('tapiz', 0.3, 0.08, 0.22, en(0, ...cen(0.82, -0.075 - 0.04), PI / 2 + inc - 0.12)); f.cojin('tapiz', 0.48, 0.09, 0.36, en(0, 0.33, z0 + 0.1, -0.36));
    f.bloque('panel', 0.34, 0.02, 0.86, en(0, ...cen(0.4, -0.092 - g - 0.012), PI / 2 + inc), { r: 0.006 }); f.viga('marco', [[0, 0.06, z0 - 0.34], [0, cen(0.5, -0.22)[0], cen(0.5, -0.22)[1]]], 0.06, 0.08, { up: [0, 0, 1] }); f.viga('marco', [[0, 0.05, z0 + 0.16], [0, 0.24, z0 + 0.12]], 0.07, 0.07, { up: [0, 0, 1] }); f.viga('marco', [[-X, 0.045, z0 + 0.16], [X, 0.045, z0 + 0.16]], 0.07, 0.05);
    // El carro: la plataforma, sus bujes y los brazos de carga.
    const L = PRENSA.L0; const P0 = en45(L, 0); const inclina = -0.75 * PI; H.plataforma(c, 0.76, 0.58, en(0, P0[0] + d[0] * 0.012, P0[1] + d[1] * 0.012, inclina), 0.024); c.letra('be-color', 0.13, 0.13, en(0, P0[0] - 0.0035, P0[1] - 0.0035, 0.25 * PI, PI).multiply(en(0, 0.0, 0.004)));
    const q = (s, h) => { const e = en45(L + s, h); return e; };
    for (const s of [-1, 1]) { c.eje('panel', [s * X, ...q(-0.02, 0.2)], [s * X, ...q(0.14, 0.2)], 0.044, { lados: 22 }); c.eje('panel', [s * X, ...q(0.3, 0.2)], [s * X, ...q(0.42, 0.2)], 0.044, { lados: 22 }); c.viga('marco', [[s * 0.3, ...q(0.05, -0.22)], [s * 0.3, ...q(0.05, 0.22)]], 0.05, 0.07); c.viga('marco', [[s * X, ...q(0.0, 0.14)], [s * X, ...q(0.42, 0.14)]], 0.055, 0.06); c.viga('marco', [[s * 0.3, ...q(0.05, -0.2)], [s * X, ...q(0.4, 0.14)]], 0.045, 0.05); H.porta(c, [s * (X + 0.03), ...q(0.2, 0.06)], [s, 0, 0], 0.27); H.carga(c, [20, 20, 10], [s * (X + 0.046), ...q(0.2, 0.06)], [s, 0, 0], { lados: 40 }); }
    c.viga('marco', [[-X, ...q(0.42, 0.14)], [X, ...q(0.42, 0.14)]], 0.055, 0.06); c.viga('marco', [[-0.3, ...q(0.06, 0.0)], [0.3, ...q(0.06, 0.0)]], 0.05, 0.07);
  },
  gestos: [
    { n: 'Prensa de piernas', quien: 'mujer', ve: [2.5, 1.35, -1.5], ritmo: [1.8, 0.35, 1.3, 0.4], fuerza: 'vuelta', pose(k, t, m) {
      // Baja hasta que la rodilla dobla un poco más del ángulo recto, con la cola apoyada; arriba no se traba.
      const { d, L0 } = PRENSA; const pel = enPrensa(m); const a = [0, 1].map((i) => [PRENSA.y, PRENSA.z][i] + PRENSA_P[i] * 0.05); const l = alPlato(a, d, pel, pierna(m, mez(0.24, 1.58, k))); const s = [0, 1].map((i) => a[i] + d[i] * (l + m.tob)); const b = l + m.tob - L0;
      return { pel: [0, ...pel], libre: true, inc: PRENSA.inc - m.cae, cab: 0.96, cabeza: descansa(m), manos: par(0.29, 0.514, PRENSA.z + 0.12), ejes: [[0, 0.1, 1], [0, -0.1, -1]], pies: par(m.cx + 0.05, ...s), suela: [0, -d[0], -d[1]], punta: [0.2, 0.7, -0.7], rod: [0.42, 1, -0.6], codo: [0.8, 0.1, -0.7], piezas: { carro: corre(0, d[0] * b, d[1] * b) } };
    } },
    { n: 'Gemelos en prensa', quien: 'hombre', ve: [2.5, 1.35, -1.5], ritmo: [0.9, 0.4, 1.3, 0.2], fuerza: 'ida', pose(k, t, m) {
      // Solo la parte de adelante del pie en el borde de la plataforma; las rodillas quedan quietas y trabaja el tobillo.
      const { d, L0 } = PRENSA; const e = PRENSA_P; const pel = enPrensa(m); const th = mez(0.14, 0.88, k); const [c, s] = [Math.cos(th), Math.sin(th)]; const su = [0, 1].map((i) => -d[i] * c + e[i] * s); const pu = [0, 1].map((i) => e[i] * c + d[i] * s); const a = [0, 1].map((i) => [PRENSA.y, PRENSA.z][i] + e[i] * -0.262 - pu[i] * m.planta); const l = alPlato([0, 1].map((i) => a[i] + su[i] * m.tob), d, pel, pierna(m, 0.2)); const pie = [0, 1].map((i) => a[i] + d[i] * l); const b = l - L0;
      return { pel: [0, ...pel], libre: true, inc: PRENSA.inc - m.cae, cab: 0.96, cabeza: descansa(m), manos: par(0.29, 0.514, PRENSA.z + 0.12), ejes: [[0, 0.1, 1], [0, -0.1, -1]], pies: par(m.cx, ...pie), suela: [0, ...su], punta: [0.05, ...pu], dedos: [Math.max(0, th), Math.max(0, th)], rod: [0.1, 1, -0.6], codo: [0.8, 0.1, -0.7], piezas: { carro: corre(0, d[0] * b, d[1] * b) } };
    } },
  ],
};

/** El hack: la espalda corre por un riel inclinado y los pies quedan adelante. */
const HACK = { d: [0.8, -0.6], n: [0.6, 0.8], pie: [0.27, 0.6], e: 0.17, L0: 0.86 };
EQ3.hack = {
  arma(p) {
    const f = p.f; const c = p.parte('carro'); const { d, n, pie, e, L0 } = HACK; const X = 0.36; const A = [pie[0] + 0.07, pie[1] - 0.03];
    const q = (l, h) => [A[0] - n[0] * (e - h) + d[0] * l, A[1] - n[1] * (e - h) + d[1] * l]; // cadera en el largo l; h, hacia adelante
    for (const s of [-1, 1]) {
      f.eje('cromo', [s * X, ...q(-0.02, -0.26)], [s * X, ...q(1.62, -0.26)], 0.025, { lados: 22 }); f.viga('marco', [[s * X, ...q(-0.08, -0.36)], [s * X, ...q(1.66, -0.36)]], 0.06, 0.09, { r: 0.016 });
      H.larguero(f, s * X, -0.98, 0.98, { h: 0.06, w: 0.08 }); f.viga('marco', [[s * X, 0.06, -0.92], [s * X, ...q(1.64, -0.38)]], 0.06, 0.09, { up: [0, 0, 1], r: 0.016 }); for (const l of [-0.03, 1.62]) f.bloque('marco', 0.075, 0.13, 0.05, en(s * X, ...q(l, -0.31), -0.6435), { r: 0.008 });
      f.viga('marco', [[s * 0.3, 0.06, 0.82], [s * 0.3, 0.33, 0.8]], 0.05, 0.06, { up: [0, 0, 1] }); f.viga('marco', [[s * 0.3, 0.06, 0.4], [s * 0.3, 0.16, 0.4]], 0.05, 0.06, { up: [0, 0, 1] }); H.porta(f, [s * (X + 0.045), 0.55, -0.88], [s, 0, 0], 0.17); H.carga(f, [20, 10], [s * (X + 0.06), 0.55, -0.88], [s, 0, 0], { lados: 32 });
    }
    f.viga('marco', [[-X, ...q(1.64, -0.36)], [X, ...q(1.64, -0.36)]], 0.07, 0.08); f.viga('marco', [[-X, 0.045, 0.8], [X, 0.045, 0.8]], 0.08, 0.05); f.viga('marco', [[-X, 0.045, -0.9], [X, 0.045, -0.9]], 0.08, 0.05); f.letra('gim-color', 0.5, 0.0714, en(0, q(1.64, -0.36)[0] + 0.0, q(1.64, -0.36)[1] + 0.0405));
    H.plataforma(f, 0.78, 0.6, en(0, pie[0] - 0.012, pie[1], -0.42), 0.024); f.viga('marco', [[-0.38, 0.1, 0.36], [0.38, 0.1, 0.36]], 0.06, 0.06);
    const X0 = (l, h, r = 0) => en(0, ...q(L0 + l, h), PI / 2 - 0.6435 + r);
    c.cojin('tapiz', 0.42, 0.09, 0.86, X0(0.27, -0.09 - 0.045)); c.cojin('tapiz', 0.26, 0.075, 0.2, X0(0.82, -0.08 - 0.0375)); c.bloque('panel', 0.3, 0.018, 1.0, X0(0.34, -0.09 - 0.1), { r: 0.006 });
    for (const s of [-1, 1]) { c.cojin('tapiz', 0.14, 0.12, 0.24, en(s * 0.17, ...q(L0 + 0.57, 0.02), -0.6435), { r: 0.05, blando: 0.04 }); c.viga('marco', [[s * 0.17, ...q(L0 + 0.64, 0.02)], [s * 0.17, ...q(L0 + 0.64, -0.2)]], 0.045, 0.05); c.tubo('acero', [[s * 0.25, ...q(L0 + 0.6, 0.0)], [s * 0.3, ...q(L0 + 0.6, 0.16)], [s * 0.3, ...q(L0 + 0.44, 0.22)]], 0.0145, { curva: 0.05 }); H.agarre(c, [s * 0.3, ...q(L0 + 0.57, 0.17)], [s * 0.3, ...q(L0 + 0.44, 0.22)]); c.eje('panel', [s * X, ...q(L0 - 0.02, -0.26)], [s * X, ...q(L0 + 0.13, -0.26)], 0.043, { lados: 22 }); c.eje('panel', [s * X, ...q(L0 + 0.5, -0.26)], [s * X, ...q(L0 + 0.64, -0.26)], 0.043, { lados: 22 }); c.viga('marco', [[s * X, ...q(L0 + 0.0, -0.2)], [s * X, ...q(L0 + 0.64, -0.2)]], 0.05, 0.05); H.porta(c, [s * (X + 0.025), ...q(L0 + 0.08, -0.2)], [s, 0, 0], 0.27); H.carga(c, [20, 20], [s * (X + 0.041), ...q(L0 + 0.08, -0.2)], [s, 0, 0], { lados: 40 }); }
    for (const l of [0.02, 0.62]) c.viga('marco', [[-X, ...q(L0 + l, -0.2)], [X, ...q(L0 + l, -0.2)]], 0.05, 0.05);
  },
  gestos: [{ n: 'Sentadilla hack en máquina', quien: 'hombre', ve: [2.6, 1.3, 1.5], ritmo: [1.9, 0.35, 1.3, 0.5], fuerza: 'vuelta', pose(k, t, m) {
    // Los hombros van contra las almohadillas y la espalda, apoyada; el carro sube y baja con el cuerpo.
    const { d, n, pie, e, L0 } = HACK; const A = [pie[0] + 0.07, pie[1] - 0.03]; const q = (l, h) => [A[0] - n[0] * (e - h) + d[0] * l, A[1] - n[1] * (e - h) + d[1] * l]; const su = [0.913, -0.408]; const suelo = [pie[0] + 0.005, pie[1] - 0.02]; const to = [suelo[0] + su[0] * m.tob, suelo[1] + su[1] * m.tob]; const h0 = m.tumba - 0.09; const l = alPlato(q(0, h0), d, to, pierna(m, mez(0.2, 2.02, k))); const b = l + m.hs + 0.086 - (L0 + 0.51); const H0 = (a, h) => q(L0 + b + a, h);
    return { pel: [0, ...q(l, h0)], libre: true, inc: -0.6435 - m.cae, cab: 0.98, cabeza: descansa(m), manos: par(0.3, ...H0(0.5, 0.198)), ejes: [[0, ...d], [0, -d[0], -d[1]]], pies: par(m.cx + 0.05, ...suelo), suela: [0, ...su], punta: [0.25, 0.408, 0.913], rod: [0.36, 0.4, 1], codo: [0.35, -1, 0.25], piezas: { carro: corre(0, d[0] * b, d[1] * b) } };
  } }],
};

/** El péndulo: el cuerpo cuelga de un brazo que gira atrás. */
const PENDULO = { P: [1.02, -1.0], r0: [-0.06, 0.93], inc0: -0.33, a: 0.52 };
EQ3.pendulo = {
  arma(p) {
    const f = p.f; const c = p.parte('brazo'); const { P, r0, inc0 } = PENDULO; const X = 0.4; const hip = [P[0] + r0[0], P[1] + r0[1]]; const u = [Math.cos(inc0), Math.sin(inc0)]; const n = [-Math.sin(inc0), Math.cos(inc0)]; const q = (a, h) => [hip[0] + u[0] * a + n[0] * h, hip[1] + u[1] * a + n[1] * h];
    for (const s of [-1, 1]) { H.larguero(f, s * X, -1.06, 1.0, { h: 0.06, w: 0.085 }); f.viga('marco', [[s * X, 0.06, P[1] - 0.02], [s * X, P[0] + 0.06, P[1]]], 0.07, 0.11, { up: [0, 0, 1], r: 0.018 }); f.viga('marco', [[s * X, 0.06, P[1] + 0.52], [s * X, P[0] - 0.12, P[1] + 0.03]], 0.05, 0.07, { up: [0, 0, 1] }); H.cubo(f, [s * (X + 0.01), ...P], [s, 0, 0], 0.075, 0.1); }
    f.viga('marco', [[-X, 0.045, -0.98], [X, 0.045, -0.98]], 0.08, 0.05); f.viga('marco', [[-X, 0.045, 0.92], [X, 0.045, 0.92]], 0.08, 0.05); H.plataforma(f, 0.8, 0.6, en(0, 0.19, 0.42, -0.26), 0.024); f.viga('marco', [[-X, 0.1, 0.2], [X, 0.1, 0.2]], 0.06, 0.06); f.viga('marco', [[-X, 0.12, 0.66], [X, 0.12, 0.66]], 0.06, 0.08);
    c.eje('acero', [-X, ...P], [X, ...P], 0.03, { lados: 20 });
    for (const s of [-1, 1]) { c.viga('marco', [[s * 0.27, ...P], [s * 0.27, ...q(0.12, -0.2)], [s * 0.27, ...q(0.62, -0.2)]], 0.055, 0.08, { curva: 0.12, up: [1, 0, 0] }); c.cojin('tapiz', 0.14, 0.12, 0.24, en(s * 0.17, ...q(0.57, 0.02), inc0), { r: 0.05, blando: 0.04 }); c.viga('marco', [[s * 0.17, ...q(0.64, 0.02)], [s * 0.2, ...q(0.62, -0.2)]], 0.045, 0.05); c.tubo('acero', [[s * 0.25, ...q(0.6, 0)], [s * 0.3, ...q(0.6, 0.16)], [s * 0.3, ...q(0.44, 0.22)]], 0.0145, { curva: 0.05 }); H.agarre(c, [s * 0.3, ...q(0.57, 0.17)], [s * 0.3, ...q(0.44, 0.22)]); H.porta(c, [s * 0.3, ...q(0.3, -0.24)], [s, 0, 0], 0.27); H.carga(c, [20, 10], [s * 0.317, ...q(0.3, -0.24)], [s, 0, 0], { lados: 40 }); }
    c.viga('marco', [[-0.27, ...q(0.62, -0.2)], [0.27, ...q(0.62, -0.2)]], 0.055, 0.06); c.viga('marco', [[-0.27, ...q(0.1, -0.2)], [0.27, ...q(0.1, -0.2)]], 0.055, 0.06);
    c.cojin('tapiz', 0.42, 0.09, 0.84, en(0, ...q(0.27, -0.09 - 0.045), PI / 2 + inc0)); c.cojin('tapiz', 0.26, 0.075, 0.2, en(0, ...q(0.81, -0.08 - 0.0375), PI / 2 + inc0)); c.bloque('panel', 0.3, 0.018, 1.0, en(0, ...q(0.34, -0.19), PI / 2 + inc0), { r: 0.006 });
  },
  gestos: [{ n: 'Sentadilla péndulo', quien: 'mujer', ve: [2.7, 1.35, 1.6], ritmo: [1.9, 0.35, 1.3, 0.5], fuerza: 'vuelta', pose(k, t, m) {
    // El brazo gira atrás: arriba el cuerpo queda recostado y abajo, casi derecho, con las rodillas bien dobladas.
    const { P, r0, inc0 } = PENDULO; const u0 = [Math.cos(inc0), Math.sin(inc0)]; const n0 = [-Math.sin(inc0), Math.cos(inc0)]; const [a0, h0] = [0.51 - m.hs - 0.086, m.tumba - 0.09]; const c0 = [0, 1].map((i) => P[i] + r0[i] + u0[i] * a0 + n0[i] * h0); const su = [0.966, -0.257]; const suelo = [0.17, 0.3]; const to = [suelo[0] + su[0] * m.tob, suelo[1] + su[1] * m.tob]; const lejos = (g) => { const c = giraYZ(c0, g, P); return Math.hypot(c[0] - to[0], c[1] - to[1]); }; const giro = (R) => { let g = -0.45; let l = lejos(g); while (l > R && g < 0.9) { const q = lejos(g + 0.01); if (q > l) break; g += 0.01; l = q; } return g - (l < R ? (0.01 * (R - l)) / Math.max(1e-4, lejos(g - 0.01) - l) : 0); };
    const g = mez(giro(pierna(m, 0.22)), giro(pierna(m, 1.98)), k); const pel = giraYZ(c0, g, P); const inc = inc0 + g; const man = giraYZ([0, 1].map((i) => P[i] + r0[i] + u0[i] * 0.5 + n0[i] * 0.198), g, P); const u = [Math.cos(inc), Math.sin(inc)];
    return { pel: [0, ...pel], libre: true, inc: inc - m.cae, cab: 0.6, manos: par(0.3, ...man), ejes: [[0, ...u], [0, -u[0], -u[1]]], pies: par(m.cx + 0.05, ...suelo), suela: [0, ...su], punta: [0.25, 0.257, 0.966], rod: [0.36, 0.3, 1], codo: [0.55, -1, 0.7], piezas: { brazo: gira('x', g, [0, ...P]) } };
  } }],
};

/* Las de rodilla: el eje de la máquina va alineado con la rodilla de la persona. */
const RODILLA = { y: 0.63, z: 0.22 };
/** Sentado con las rodillas en el eje: el respaldo se corre hasta la espalda, como se ajusta en la máquina. */
const enRodilla = (m, inc, atras = -0.27) => { const hy = 0.565 + m.atras + 0.006; const hz = RODILLA.z - Math.sqrt(m.muslo ** 2 - (hy - RODILLA.y) ** 2) + 0.004; const s = sentado(m, 0.571, 0.615, atras, inc); return { p: { pel: [0, hy, hz], inc: s.inc, libre: true }, dz: hz - s.pel[2] }; };
const sentada = (f, { y = 0.565, atras = -0.27, inc = 0.16, alto = 0.76, r = f, za = -0.085, d = 0.36 } = {}) => { H.asiento(f, { y, z: za, w: 0.46, d, zp: -0.06 }); H.respaldo(r, { y: y + 0.05, z: atras, alto, w: 0.36, inc }); r.viga('marco', [[0, y - 0.03, -0.44], [0, y + 0.45, atras - 0.105 - Math.sin(inc) * 0.4]], 0.045, 0.06, { up: [0, 0, 1] }); f.viga('marco', [[0, 0.07, -0.42], [0, y + 0.42, -0.46]], 0.06, 0.08, { up: [0, 0, 1] }); for (const s of [-1, 1]) { f.tubo('acero', [[s * 0.2, y - 0.1, -0.16], [s * 0.31, y - 0.02, -0.15], [s * 0.31, y + 0.05, -0.13], [s * 0.31, y + 0.13, 0.0]], 0.0145, { curva: 0.04 }); H.agarre(f, [s * 0.31, y + 0.062, -0.115], [s * 0.31, y + 0.13, 0.0]); } };
const palanca = (p, sg) => {
  const f = p.f; const b = p.parte('brazo'); const { y, z } = RODILLA;
  for (const s of [-1, 1]) { f.chapa('marco', sg > 0 ? [[-0.2, -0.13], [0.04, -0.13], [0.06, 0.05], [-0.04, 0.07], [-0.2, -0.04]] : [[-0.2, -0.15], [-0.03, -0.15], [0.045, -0.03], [0.045, 0.045], [-0.03, 0.045], [-0.05, -0.09], [-0.2, -0.1]], 0.01, en(s * 0.235, y, z, 0, -PI / 2), { r: sg > 0 ? 0.03 : 0.012 }); H.cubo(f, [s * 0.262, y, z], [s, 0, 0], 0.052, 0.045); b.viga('marco', [[s * 0.295, y, z], [s * 0.295, y - 0.36, z + sg * 0.03]], 0.024, 0.055, { up: [0, 0, 1], r: 0.008 }); }
  const zr = sg > 0 ? 0.105 : -0.105; b.eje('acero', [-0.305, y - 0.36, z + zr], [0.305, y - 0.36, z + zr], 0.012); for (const s of [-1, 1]) b.viga('marco', [[s * 0.295, y - 0.35, z + sg * 0.02], [s * 0.295, y - 0.365, z + zr + sg * 0.012]], 0.024, 0.04, { up: [0, 1, 0], r: 0.006 }); H.rodillo(b, [-0.27, y - 0.36, z + zr], [-0.02, y - 0.36, z + zr], 0.056); H.rodillo(b, [0.02, y - 0.36, z + zr], [0.27, y - 0.36, z + zr], 0.056);
  // La leva que tira del cable: en el femoral va del otro lado, para que se vea el músculo.
  const le = sg > 0 ? 1 : -1; b.chapa('panel', Array.from({ length: 22 }, (_, i) => { const a = (i / 21) * PI * 1.25 - 0.5; return [Math.cos(a) * 0.14, Math.sin(a) * 0.14]; }).concat([[-0.05, -0.05]]), 0.02, en(le * 0.325, y, z, 0, PI / 2, sg > 0 ? 0.6 : 2.4), { canto: 0.004 }); H.cubo(b, [le * 0.33, y, z], [le, 0, 0], 0.045, 0.04);
};
EQ3.cuadriceps = {
  arma(p) { const f = p.f; H.torre(p, { z: -0.62, h: 1.52, placas: 16, elige: 6 }); H.larguero(f, 0, -0.52, 0.42, { h: 0.06, w: 0.085 }); H.pie(f, 0.4, 0.66); sentada(f, { r: p.parte('respaldo') }); f.viga('marco', [[-0.23, 0.44, 0.06], [0.23, 0.44, 0.06]], 0.05, 0.05); f.viga('marco', [[0, 0.06, 0.1], [0, 0.42, 0.05]], 0.06, 0.07, { up: [0, 0, 1] }); palanca(p, 1); },
  gestos: [{ n: 'Extensión de cuádriceps en máquina', quien: 'mujer', ve: [2.2, 1.25, 1.7], ritmo: [1.1, 0.45, 1.7, 0.3], fuerza: 'ida', pose(k, t, m) {
    const { y, z } = RODILLA; const { p, dz } = enRodilla(m, 0.16); const a = mez(-0.02, 1.46, k); const s = [-Math.cos(a), Math.sin(a)]; const an = [y + s[0] * m.canilla, z + s[1] * m.canilla];
    return { ...p, cab: 0.2, manos: par(0.31, 0.664, -0.058), ejes: [[0, 0.5, 1], [0, -0.5, -1]], tobillos: par(0.13, ...an), suela: [0, -s[0], -s[1]], punta: [0.06, Math.sin(a) + 0.12 * Math.cos(a), Math.cos(a) - 0.12 * Math.sin(a)], rod: [0.02, 1, 0.6], codo: [0.45, 0.1, -1], piezas: { brazo: gira('x', -a, [0, y, z]), pila: corre(0, 0.27 * k, 0), respaldo: corre(0, 0, dz) } };
  } }],
};
EQ3['femoral-sentado'] = {
  arma(p) {
    const f = p.f; H.torre(p, { z: -0.66, h: 1.52, placas: 16, elige: 6 }); H.larguero(f, 0, -0.56, 0.5, { h: 0.06, w: 0.085 }); H.pie(f, 0.48, 0.66); sentada(f, { inc: 0.3, r: p.parte('respaldo'), za: -0.15, d: 0.24 }); f.viga('marco', [[-0.23, 0.44, 0.02], [0.23, 0.44, 0.02]], 0.05, 0.05); f.viga('marco', [[0, 0.06, 0.04], [0, 0.42, 0.02]], 0.06, 0.07, { up: [0, 0, 1] }); palanca(p, -1);
    // El rodillo que sostiene los muslos.
    f.tubo('marco', [[0.262, 0.6, 0.12], [0.29, 0.8, 0.1], [0, 0.8, 0.1], [-0.29, 0.8, 0.1], [-0.262, 0.6, 0.12]], 0.015, { curva: 0.07 }); H.rodillo(f, [-0.24, 0.8, 0.1], [0.24, 0.8, 0.1], 0.05);
  },
  gestos: [{ n: 'Curl femoral sentado', quien: 'mujer', ve: [2.35, 0.7, 0.75], ritmo: [1.1, 0.4, 1.7, 0.3], fuerza: 'ida', pose(k, t, m) {
    const { y, z } = RODILLA; const { p, dz } = enRodilla(m, 0.3); const a = mez(1.3, -0.2, k); const s = [-Math.cos(a), Math.sin(a)]; const an = [y + s[0] * m.canilla, z + s[1] * m.canilla];
    return { ...p, cab: 0.2, manos: par(0.31, 0.664, -0.058), ejes: [[0, 0.5, 1], [0, -0.5, -1]], pies: null, tobillos: par(0.13, ...an), suela: [0, -s[0], -s[1]], punta: [0.06, Math.sin(a) + 0.12 * Math.cos(a), Math.cos(a) - 0.12 * Math.sin(a)], rod: [0.02, 1, 0.6], codo: [0.45, 0.1, -1], piezas: { brazo: gira('x', -a, [0, y, z]), pila: corre(0, 0.27 * k, 0), respaldo: corre(0, 0, dz) } };
  } }],
};
EQ3['femoral-acostado'] = {
  vuelta: true,
  arma(p) {
    const f = p.f; const b = p.parte('brazo'); const [y, z] = [0.66, -0.46]; H.torre(p, { z: 0.92, h: 1.45, cara: -1, placas: 15, elige: 6 });
    H.larguero(f, 0, -0.78, 0.84, { h: 0.06, w: 0.085 }); H.pie(f, -0.74, 0.62); for (const q of [-0.24, 0.36]) f.viga('marco', [[0, 0.07, q], [0, 0.46, q]], 0.07, 0.08, { up: [0, 0, 1] }); f.viga('marco', [[0, 0.48, -0.4], [0, 0.47, 0.02], [0, 0.445, 0.56]], 0.07, 0.05);
    f.cojin('tapiz', 0.46, 0.085, 0.5, en(0, 0.572, -0.16, -0.12), { r: 0.07 }); f.cojin('tapiz', 0.4, 0.085, 0.48, en(0, 0.533, 0.345, 0.05), { r: 0.07 });
    for (const s of [-1, 1]) { f.chapa('marco', [[-0.18, -0.16], [0.04, -0.06], [0.05, 0.05], [-0.05, 0.05], [-0.22, -0.1]], 0.01, en(s * 0.25, y, z, 0, PI / 2), { r: 0.03 }); H.cubo(f, [s * 0.275, y, z], [s, 0, 0], 0.05, 0.045); b.viga('marco', [[s * 0.305, y, z], [s * 0.305, y + 0.0, z - 0.34]], 0.024, 0.055, { r: 0.008 }); f.tubo('acero', [[s * 0.02, 0.435, 0.52], [s * 0.29, 0.4, 0.54], [s * 0.29, 0.36, 0.4]], 0.0145, { curva: 0.04 }); H.agarre(f, [s * 0.29, 0.394, 0.517], [s * 0.29, 0.362, 0.408]); } f.viga('marco', [[-0.25, 0.5, -0.34], [0.25, 0.5, -0.34]], 0.05, 0.05);
    b.eje('acero', [-0.315, y + 0.09, z - 0.345], [0.315, y + 0.09, z - 0.345], 0.012); for (const s of [-1, 1]) b.viga('marco', [[s * 0.305, y - 0.01, z - 0.335], [s * 0.305, y + 0.1, z - 0.345]], 0.024, 0.045, { up: [0, 0, 1], r: 0.006 }); H.rodillo(b, [-0.27, y + 0.09, z - 0.345], [-0.02, y + 0.09, z - 0.345], 0.056); H.rodillo(b, [0.02, y + 0.09, z - 0.345], [0.27, y + 0.09, z - 0.345], 0.056);
  },
  gestos: [{ n: 'Curl femoral acostado', quien: 'hombre', ve: [2.4, 1.35, -1.7], ritmo: [1.1, 0.4, 1.7, 0.3], fuerza: 'ida', pose(k, t, m) {
    // La cadera queda apoyada en el quiebre del banco y las rodillas, apenas afuera, en línea con el eje.
    const [y, z] = [0.66, -0.46]; const a = mez(0.04, 1.8, k); const alza = 0.009 + lim(m.fMuslo - 0.124, 0, 0.012); const hy = 0.636 + alza + m.pubis * 0.9; const hz = z + Math.sqrt(m.muslo ** 2 - (hy - y - alza) ** 2); const l = alza * Math.sin(a) + Math.sqrt(m.canilla ** 2 - (alza * Math.cos(a)) ** 2); const an = [y + Math.sin(a - 0.012) * l, z - Math.cos(a - 0.012) * l];
    return { pel: [0, hy, hz], libre: true, inc: PI / 2 + 0.02, cab: 0.84, manos: par(0.29, 0.378, 0.462), ejes: [[0, 0.3, 1], [0, -0.3, -1]], tobillos: par(0.13, ...an), suela: [0, -Math.sin(a), Math.cos(a)], punta: [0.04, -Math.cos(a), -Math.sin(a)], rod: [0.04, -1, 0], codo: [1, 0.25, -0.25], piezas: { brazo: gira('x', a, [0, y, z]), pila: corre(0, 0.27 * k, 0) } };
  } }],
};
/** El eje de la rodilla en el femoral de pie: [alto, adelante]. */
const FEMORAL_PIE = [0.625, -0.02];
EQ3['femoral-pie'] = {
  vuelta: true,
  arma(p) {
    const f = p.f; const b = p.parte('brazo'); const [y, z] = FEMORAL_PIE; H.torre(p, { z: 0.44, h: 1.5, cara: -1, placas: 14, elige: 5 });
    H.larguero(f, 0.12, -0.44, 0.36, { h: 0.05, w: 0.08 }); H.plataforma(f, 0.3, 0.42, en(0.16, 0.075, -0.06), 0.022); H.pie(f, -0.42, 0.6);
    f.viga('marco', [[0, 0.06, 0.31], [0, 1.16, 0.31]], 0.07, 0.09, { up: [0, 0, 1] }); f.cojin('tapiz', 0.4, 0.075, 0.2, en(0, 0.79, 0.178, -PI / 2)); f.cojin('tapiz', 0.34, 0.075, 0.32, en(0, 1.2, 0.232, -PI / 2 + 0.22)); f.viga('marco', [[0, 0.79, 0.3], [0, 0.79, 0.22]], 0.1, 0.06);
    for (const s of [-1, 1]) { f.tubo('acero', [[s * 0.03, 1.0, 0.31], [s * 0.27, 1.0, 0.29], [s * 0.27, 1.05, 0.13]], 0.0145, { curva: 0.05 }); H.agarre(f, [s * 0.27, 1.018, 0.232], [s * 0.27, 1.05, 0.13]); }
    f.viga('marco', [[-0.05, y - 0.02, 0.31], [-0.27, y - 0.02, 0.25], [-0.27, y, z]], 0.05, 0.05, { curva: 0.05 }); H.cubo(f, [-0.275, y, z], [-1, 0, 0], 0.055, 0.05); b.viga('marco', [[-0.31, y, z], [-0.31, y - 0.36, z - 0.03]], 0.024, 0.055, { up: [0, 0, 1], r: 0.008 }); b.eje('acero', [-0.32, y - 0.36, z - 0.1], [-0.02, y - 0.36, z - 0.1], 0.012); b.viga('marco', [[-0.31, y - 0.35, z - 0.02], [-0.31, y - 0.365, z - 0.11]], 0.024, 0.04, { r: 0.006 }); H.rodillo(b, [-0.27, y - 0.36, z - 0.1], [-0.02, y - 0.36, z - 0.1], 0.056);
  },
  gestos: [{ n: 'Curl femoral de pie', quien: 'mujer', ve: [-2.2, 1.25, -1.5], ritmo: [1.1, 0.4, 1.6, 0.3], fuerza: 'ida', pose(k, t, m) {
    // El muslo que trabaja no se mueve del apoyo: gira solo la rodilla, en línea con el eje.
    const s = 0.09; const [y, z] = FEMORAL_PIE; const a = mez(0.05, 1.78, k); const hy = Math.min(s + m.tob + pierna(m, 0.2), y + m.muslo * 0.999); const an = [y - Math.cos(a) * m.canilla, z - Math.sin(a) * m.canilla];
    return { pel: [0, hy, z], libre: true, inc: 0.2, cab: 0.4, manos: par(0.27, 1.034, 0.18), ejes: [[0, -0.3, 1], [0, 0.3, -1]], pies: [[-0.1, 0, 0], [m.cx, s, z - 0.02]], tobillos: [[-m.cx, ...an], null], suelas: [[0, Math.cos(a), Math.sin(a)], [0, 1, 0]], puntas: [[0, -Math.sin(a), Math.cos(a)], [0.1, 0, 1]], rod: [0.03, 0, 1], codo: [0.7, -0.4, -0.7], piezas: { brazo: gira('x', a, [0, y, z]), pila: corre(0, 0.26 * k, 0) } };
  } }],
};
/** Las piernas de la aductora: el eje de cada una y cuánto se corre la almohadilla al pasar del lado de adentro al de afuera. */
const ADUCTORA = { x: 0.1, z: -0.22, y: 0.5, rep: 0.12 };
EQ3.aductores = {
  arma(p) {
    const f = p.f; const { x: ex, z: ez, y: ya } = ADUCTORA; H.torre(p, { z: -0.6, h: 1.52, placas: 15, elige: 6 }); H.larguero(f, 0, -0.5, 0.42, { h: 0.06, w: 0.085 }); H.pie(f, 0.4, 0.7); H.asiento(f, { y: ya, z: -0.12, w: 0.42, d: 0.36 }); H.respaldo(f, { y: ya + 0.04, z: -0.33, alto: 0.78, w: 0.36, inc: 0.24 }); f.viga('marco', [[0, 0.07, -0.42], [0, 0.96, -0.51]], 0.06, 0.08, { up: [0, 0, 1] });
    for (const s of [-1, 1]) {
      f.tubo('acero', [[s * 0.18, ya - 0.1, -0.26], [s * 0.37, ya - 0.08, -0.28], [s * 0.37, ya + 0.14, -0.28], [s * 0.37, ya + 0.18, -0.13]], 0.0145, { curva: 0.045 }); H.agarre(f, [s * 0.37, ya + 0.149, -0.245], [s * 0.37, ya + 0.179, -0.135]);
      const b = p.parte(s < 0 ? 'piernaD' : 'piernaI'); const px = s * ex; H.cubo(f, [px, ya - 0.13, ez], [0, 1, 0], 0.05, 0.05); f.viga('marco', [[0, ya - 0.17, ez], [px, ya - 0.17, ez]], 0.07, 0.04);
      b.viga('marco', [[px, ya - 0.13, ez], [px + s * 0.15, ya - 0.13, ez + 0.22], [px + s * 0.19, ya - 0.16, ez + 0.5], [px + s * 0.17, 0.12, ez + 0.58]], 0.045, 0.05, { curva: 0.09 }); H.plataforma(b, 0.2, 0.3, en(px + s * 0.07, 0.115, ez + 0.56, -0.1), 0.018); b.viga('marco', [[px + s * 0.17, 0.11, ez + 0.56], [px, 0.1, ez + 0.56]], 0.04, 0.03);
      const c = p.parte(s < 0 ? 'cojinD' : 'cojinI'); c.cojin('tapiz', 0.18, 0.07, 0.24, en(px + s * 0.135, ya + 0.1, ez + 0.32, 0, 0, -s * PI / 2).multiply(en(0, 0, 0, 0, PI / 2)), { r: 0.055 }); c.viga('marco', [[px + s * 0.15, ya - 0.115, ez + 0.27], [px + s * 0.175, ya + 0.02, ez + 0.31], [px + s * 0.175, ya + 0.12, ez + 0.32]], 0.03, 0.05, { curva: 0.05, up: [0, 0, 1] });
    }
  },
  gestos: [['Aducción de cadera en máquina', 0.78, 0.25, 'mujer'], ['Abducción de cadera en máquina', 0.1, 0.72, 'mujer']].map(([n, a0, a1, quien], i) => ({ n, quien, ve: [1.5, 1.5, 2.6], ritmo: [1.1, 0.4, 1.7, 0.3], fuerza: 'ida', pose(k, t, m) {
    // En la aducción las almohadillas van por adentro de las rodillas; en la abducción, por afuera.
    const { x: ex, z: ez, y: ya, rep } = ADUCTORA; const a = mez(a0, a1, k); const p = sentado(m, ya, ya + 0.04, -0.33, 0.24); const pel = p.pel; const [c, s] = [Math.cos(a), Math.sin(a)]; const ro = [m.cx + s * m.muslo, pel[2] + c * m.muslo]; const lado = i ? 0 : -0.235 + (m.cx - 0.12); const gi = (q, x, z) => [q * (ex + (x * Math.cos(a - rep) + z * Math.sin(a - rep))), ez + z * Math.cos(a - rep) - x * Math.sin(a - rep)];
    const zp = Math.hypot(ro[0] - ex, ro[1] - ez) + 0.05; const [px, pz] = gi(1, 0.04, zp); const giro = (q) => gira('y', q * (a - rep), [q * ex, 0, ez]);
    return { ...p, cab: 0.3, manos: par(0.37, ya + 0.165, -0.19), ejes: [[0, 0.25, 1], [0, -0.25, -1]], pies: par(px, 0.127 + (zp - 0.56) * 0.1, pz), suela: [0, 0.995, -0.1], punta: [s, 0.1, c], rod: [s, 0.7, c], codo: [0.6, 0, -1], piezas: { piernaD: giro(-1), piernaI: giro(1), cojinD: giro(-1).multiply(corre(-lado, 0, 0)), cojinI: giro(1).multiply(corre(lado, 0, 0)), pila: corre(0, 0.24 * k, 0) } };
  } })),
};

/** El talón sube y baja sobre la punta del pie: dónde queda el tobillo cuando la planta gira `th`. */
const enPuntas = (m, x, y, z, th) => { const [c, s] = [Math.cos(th), Math.sin(th)]; return { pies: par(x, y + s * m.planta, z - c * m.planta), suela: [0, c, s], punta: [0.06, -s, c], dedos: [th, th], alto: y + s * m.planta + c * m.tob, zt: z - c * m.planta + s * m.tob }; };
EQ3['gemelos-sentado'] = {
  arma(p) {
    const f = p.f; const b = p.parte('brazo'); H.larguero(f, 0, -0.56, 0.6, { h: 0.055, w: 0.08 }); H.pie(f, -0.52, 0.5); H.pie(f, 0.56, 0.6); H.asiento(f, { y: 0.52, z: -0.24, w: 0.36, d: 0.32 });
    f.bloque('marco', 0.52, 0.06, 0.12, en(0, 0.13, 0.36), { r: 0.012 }); f.eje('goma', [-0.26, 0.165, 0.36], [0.26, 0.165, 0.36], 0.034, { lados: 18 }); for (const s of [-1, 1]) f.viga('marco', [[s * 0.2, 0.06, 0.36], [s * 0.2, 0.12, 0.36]], 0.05, 0.06);
    f.viga('marco', [[0, 0.06, 0.56], [0, 0.66, 0.6]], 0.07, 0.08, { up: [0, 0, 1] }); H.cubo(f, [0.05, 0.68, 0.6], [1, 0, 0], 0.045, 0.05);
    b.viga('marco', [[0, 0.68, 0.6], [0, 0.72, 0.18]], 0.06, 0.06); b.cojin('tapiz', 0.46, 0.09, 0.17, en(0, 0.655, 0.16, PI), { r: 0.05 }); b.viga('marco', [[-0.17, 0.712, 0.16], [0.17, 0.712, 0.16]], 0.04, 0.03); b.tubo('acero', [[0, 0.72, 0.2], [0, 0.86, 0.14]], 0.0145); H.agarre(b, [-0.12, 0.87, 0.136], [0.12, 0.87, 0.136]);
    H.porta(b, [0, 0.74, 0.32], [0, 1, 0], 0.16); H.carga(b, [20, 10], [0, 0.755, 0.32], [0, 1, 0], { lados: 36 });
  },
  gestos: [{ n: 'Elevación de talones sentado', quien: 'mujer', ve: [2.2, 1.1, 1.4], ritmo: [0.9, 0.45, 1.4, 0.2], fuerza: 'ida', pose(k, t, m) {
    // El apoyo descansa sobre los muslos, casi en las rodillas, y sube con ellas.
    const th = mez(-0.32, 0.45, k); const T = enPuntas(m, 0.12, 0.198, 0.37, th); const pel = [0, 0.52 + m.atras, -0.2]; const ro = cruce(pel.slice(1), m.muslo, [T.alto, T.zt], m.canilla, 1); const g = Math.asin(lim((ro[0] + m.fRodilla * 1.09 - 0.61) / 0.44, -0.4, 0.6)); const h = giraYZ([0.87, 0.136], g, [0.68, 0.6]);
    return { pel, libre: true, inc: 0.05, cab: 0.4, manos: par(0.085, ...h), pies: T.pies, suela: T.suela, punta: T.punta, dedos: T.dedos, rod: [0.05, 1, 0.3], codo: [0.8, -0.8, -0.4], piezas: { brazo: gira('x', g, [0, 0.68, 0.6]) } };
  } }],
};
EQ3['gemelos-pie'] = {
  vuelta: true,
  arma(p) {
    const f = p.f; const b = p.parte('brazo'); H.torre(p, { z: 0.42, h: 1.95, cara: -1, placas: 18, elige: 8 }); H.larguero(f, 0, -0.42, 0.34, { h: 0.055, w: 0.085 }); H.pie(f, -0.4, 0.62); f.bloque('marco', 0.6, 0.08, 0.26, en(0, 0.105, 0.1), { r: 0.012 }); f.bloque('labrada', 0.58, 0.004, 0.24, en(0, 0.1462, 0.1), { r: 0.0015 }); f.eje('goma', [-0.29, 0.135, -0.035], [0.29, 0.135, -0.035], 0.018, { lados: 16 });
    for (const s of [-1, 1]) { f.tubo('acero', [[s * 0.2, 1.2, 0.36], [s * 0.2, 1.2, 0.2], [s * 0.2, 1.32, 0.16]], 0.0145, { curva: 0.04 }); H.agarre(f, [s * 0.2, 1.215, 0.19], [s * 0.2, 1.32, 0.16]); b.viga('marco', [[s * 0.2, 1.62, 0.36], [s * 0.2, 1.62, -0.1]], 0.05, 0.07); b.cojin('tapiz', 0.15, 0.085, 0.27, en(s * 0.18, 1.5675, -0.05, PI), { r: 0.055, blando: 0.034 }); } b.viga('marco', [[-0.225, 1.62, 0.34], [0.225, 1.62, 0.34]], 0.06, 0.07);
  },
  gestos: [{ n: 'Elevación de talones de pie', quien: 'hombre', ve: [2.3, 1.2, -1.8], ritmo: [0.9, 0.45, 1.4, 0.2], fuerza: 'ida', pose(k, t, m) {
    const th = mez(-0.3, 0.58, k); const T = enPuntas(m, m.cx * 0.9, 0.148, -0.018, th); const T0 = enPuntas(m, m.cx * 0.9, 0.148, -0.018, -0.3); const y = T.alto + pierna(m, 0.14); const sh = y + m.hs; return { pel: [0, y, T.zt], libre: true, inc: 0.0, cab: 0.2, manos: par(0.2, 1.268, 0.175), ejes: [[0, 1, -0.3], [0, -1, 0.3]], pies: T.pies, suela: T.suela, punta: T.punta, dedos: T.dedos, rod: [0.02, 0, 1], codo: [0.6, -1, -0.3], piezas: { brazo: corre(0, sh + 0.062 - 1.525, 0), pila: corre(0, 0.03 + T.alto - T0.alto, 0) } };
  } }],
};
/** La patada: el eje de la palanca, su largo hasta el tobillo, de dónde a dónde gira y cómo mira la plataforma. */
const PATADA = { P: [0.99, -0.36], L: 0.68, f0: -0.56, f1: 0.95, b: 0.63 };
EQ3.patada = {
  vuelta: true,
  arma(p) {
    const f = p.f; const b = p.parte('brazo'); H.torre(p, { z: 0.56, h: 1.5, cara: -1, placas: 15, elige: 5 }); H.larguero(f, 0.12, -0.62, 0.48, { h: 0.055, w: 0.085 }); H.pie(f, -0.58, 0.62); H.plataforma(f, 0.24, 0.46, en(0.14, 0.08, -0.2), 0.022);
    f.viga('marco', [[0, 0.06, 0.34], [0, 0.98, 0.3]], 0.07, 0.09, { up: [0, 0, 1] }); f.cojin('tapiz', 0.42, 0.08, 0.34, en(0, 1.03, 0.22, 0.12)); f.cojin('tapiz', 0.17, 0.07, 0.24, en(0.13, 0.82, 0.07, -PI / 2 + 0.1)); f.viga('marco', [[0, 0.82, 0.3], [0.13, 0.82, 0.24], [0.13, 0.82, 0.1]], 0.05, 0.05, { curva: 0.04 }); for (const s of [-1, 1]) { f.tubo('acero', [[s * 0.1, 1.0, 0.36], [s * 0.1, 1.16, 0.42]], 0.0145); H.agarre(f, [s * 0.1, 1.05, 0.38], [s * 0.1, 1.16, 0.42]); }
    const { P: [y, z], L, f0, b: g } = PATADA; const su = [Math.cos(f0 + g), Math.sin(f0 + g)]; const pie = [y - Math.cos(f0) * L - su[0] * 0.082 - su[1] * 0.06, z - Math.sin(f0) * L - su[1] * 0.082 + su[0] * 0.06];
    f.viga('marco', [[-0.03, 0.9, 0.29], [-0.36, 0.92, 0.22], [-0.36, y, z + 0.02]], 0.05, 0.07, { curva: 0.07 }); H.cubo(f, [-0.365, y, z], [-1, 0, 0], 0.058, 0.055); b.viga('marco', [[-0.4, y, z], [-0.4, mez(y, pie[0], 0.86), mez(z, pie[1], 0.86)], [-0.24, pie[0] - su[0] * 0.01, pie[1] - su[1] * 0.01]], 0.03, 0.06, { up: [0, 0, 1], r: 0.008, curva: 0.05 }); H.plataforma(b, 0.24, 0.3, en(-0.14, ...pie, f0 + g), 0.02);
  },
  gestos: [{ n: 'Patada de glúteo en máquina', quien: 'mujer', ve: [-2.5, 1.25, -1.2], ritmo: [1.1, 0.4, 1.6, 0.3], fuerza: 'ida', pose(k, t, m) {
    // La planta empuja la plataforma hacia atrás y arriba; la cadera y la espalda quedan quietas sobre los apoyos.
    const { P, L, f0, f1, b } = PATADA; const s = 0.092; const f = mez(f0, f1, k); const su = [Math.cos(f + b), Math.sin(f + b)]; const pu = [-su[1], su[0]]; const pie = [P[0] - Math.cos(f) * L - su[0] * 0.07, P[1] - Math.sin(f) * L - su[1] * 0.07]; const inc = 0.72;
    return { pel: [0, s + m.tob + pierna(m, 0.3), -0.25], libre: true, inc, cab: 0.6, manos: par(0.1, 1.107, 0.4), ejes: [[0, 1, 0.35], [0, -1, -0.35]], pies: [[-m.cx, ...pie], [m.cx, s, -0.23]], suelas: [[0, ...su], [0, 1, 0]], puntas: [[0, ...pu], [0.08, 0, 1]], rods: [[-0.02, 0.4, 1], [0.05, 0, 1]], codo: [0.45, -1, 0.15], piezas: { brazo: gira('x', f - f0, [0, ...P]), pila: corre(0, 0.26 * k, 0) } };
  } }],
};
EQ3.hip = {
  arma(p) {
    const f = p.f; const b = p.parte('brazo'); const X = 0.52;
    for (const s of [-1, 1]) { H.larguero(f, s * X, -0.84, 0.84, { h: 0.06, w: 0.085 }); f.viga('marco', [[s * X, 0.06, -0.72], [s * X, 0.46, -0.72]], 0.07, 0.09, { up: [0, 0, 1] }); H.cubo(f, [s * X, 0.47, -0.72], [s, 0, 0], 0.055, 0.09); H.cartela(f, 0.14, en(s * X, 0.074, -0.675, 0, -PI / 2)); H.porta(f, [s * (X + 0.045), 0.28, -0.72], [s, 0, 0], 0.14); H.carga(f, [10, 5], [s * (X + 0.06), 0.28, -0.72], [s, 0, 0], { lados: 30 }); }
    f.viga('marco', [[-X, 0.045, -0.78], [X, 0.045, -0.78]], 0.08, 0.05); f.viga('marco', [[-X, 0.045, 0.78], [X, 0.045, 0.78]], 0.08, 0.05); f.viga('marco', [[-X, 0.3, -0.6], [X, 0.3, -0.6]], 0.06, 0.06); f.viga('marco', [[-0.2, 0.3, -0.6], [-0.2, 0.36, -0.56]], 0.05, 0.05); f.viga('marco', [[0.2, 0.3, -0.6], [0.2, 0.36, -0.56]], 0.05, 0.05); f.cojin('tapiz', 0.86, 0.12, 0.3, en(0, 0.41, -0.53, -0.18), { r: 0.07, blando: 0.045, panza: 0.02 });
    H.plataforma(f, 0.96, 0.52, en(0, 0.085, 0.5, -0.1), 0.026); f.letra('gim-color', 0.46, 0.0657, en(0, 0.0465, 0.8225 - 0.0));
    for (const s of [-1, 1]) { b.viga('marco', [[s * (X - 0.1), 0.47, -0.72], [s * (X - 0.1), 0.5, 0.02], [s * (X - 0.1), 0.42, 0.22]], 0.055, 0.075, { curva: 0.1, up: [1, 0, 0] }); H.porta(b, [s * (X - 0.07), 0.45, 0.16], [s, 0, 0], 0.32); H.carga(b, [20, 20, 10], [s * (X + 0.0), 0.45, 0.16], [s, 0, 0], { lados: 40 }); } b.eje('acero', [-X + 0.1, 0.505, 0], [X - 0.1, 0.505, 0], 0.018); H.rodillo(b, [-0.3, 0.505, 0], [0.3, 0.505, 0], 0.07); b.eje('acero', [-X, 0.47, -0.72], [X, 0.47, -0.72], 0.022);
  },
  gestos: [{ n: 'Hip thrust en máquina', quien: 'mujer', ve: [2.6, 1.15, 1.2], ritmo: [1, 0.5, 1.5, 0.3], fuerza: 'ida', pose(k, t, m) {
    const C = [0.484, -0.4]; const a = m.hs * 0.72; const inc = mez(-0.86, -1.54, k); const pel = apoyada(m, C, inc, a); const zp = C[1] + a + m.muslo * 0.96; const yp = 0.1 + (zp - 0.5) * 0.1; const b = pliegue(m, pel, inc, [yp + m.tob, zp], 0.084); const g = Math.atan2(b[0] - 0.47, b[1] + 0.72) - Math.atan2(0.035, 0.72); const h = giraYZ([0.505, 0], -g, [0.47, -0.72]);
    return { pel: [0, ...pel], libre: true, inc, cab: mez(0.42, 0.62, k), manos: par(0.335, ...h), pies: par(m.cx + 0.05, yp, zp), suela: [0, 0.995, -0.1], punta: [0.18, 0.1, 1], rod: [0.16, 1, 0.3], codo: [0.45, 0.1, -0.7], piezas: { brazo: gira('x', -g, [0, 0.47, -0.72]) } };
  } }],
};
