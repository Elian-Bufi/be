/* Cardio y funcional. En cardio el gesto es continuo: usa el tiempo `t`, no `k`. */
const vueltaDe = (t, dura) => ((t / dura) % 1) * PI * 2;

/**
 * El paso de quien camina o corre, en el ciclo `p` (0 a 1): dónde va el pie, cuánto levanta el talón (`g`) y cuánto doblan los dedos.
 * Cae `llega` adelante de la cadera, retrocede `largo` pegado al piso, empuja con la bola del pie y vuelve por el aire.
 */
const paso = (p, m, { largo = 0.6, llega: ad = 0.27, alto = 0.1, apoyo = 0.6, punta = 0.6, talon = 0.25, pico = 1, desde = 0 } = {}) => {
  p = ((p % 1) + 1) % 1; const enBolaZ = (zb, g) => ({ z: zb - Math.cos(g) * m.planta, y: Math.sin(g) * m.planta, g, dedos: Math.max(0, g) });
  if (p < apoyo) { const s = p / apoyo; const z = ad - largo * s; if (s < 0.16 && talon > 0) { const g = -talon * (1 - s / 0.16); return { z, y: Math.sin(-g) * m.talon, g, dedos: 0 }; } return enBolaZ(z + m.planta, mez(desde, punta, lim((s - 0.5) / 0.5) ** 1.5)); }
  const s = (p - apoyo) / (1 - apoyo); const A = enBolaZ(ad - largo + m.planta, punta); const B = desde ? enBolaZ(ad + m.planta, desde) : { z: ad, y: Math.sin(talon) * m.talon }; const g1 = desde || -talon; const e = suave(s);
  return { z: mez(A.z, B.z, mez(s, e, 0.6)), y: mez(A.y, B.y, e) + alto * Math.sin(PI * s ** pico) ** 1.25, g: mez(punta, g1, suave(s * 1.15)) + 0.3 * Math.sin(PI * Math.min(1, s * 1.6)) * (1 - s), dedos: Math.max(0, punta * (1 - s * 3)) };
};
/** La altura de la banda de la cinta en `z`: sube apenas hacia adelante. */
const CINTA = (z) => 0.2055 - (z + 0.2) * 0.018;
/** Los dos pies del paso, puestos sobre la banda. */
const enLaCinta = (pies, z0, x) => ({ pies: pies.map((q, i) => [(i ? 1 : -1) * x, CINTA(z0 + q.z) + q.y, z0 + q.z]), suelas: pies.map((q) => [0, Math.cos(q.g), Math.sin(q.g)]), puntas: pies.map((q, i) => [(i ? 1 : -1) * 0.06, -Math.sin(q.g), Math.cos(q.g)]), dedos: pies.map((q) => q.dedos) });
/** Si un gesto está volviendo: sirve para los que no se deshacen igual que se hacen, como bajar de un cajón. */
const vuelve = ([a, b, c, d], t) => { t %= a + b + c + d; return t >= a + b && t < a + b + c; };
/** Una serie de posturas clave, [momento, …valores]: pasa por todas sin frenar en el medio ni pasarse. */
const cuadros = (k, L) => {
  let i = 0; while (i < L.length - 2 && k > L[i + 1][0]) i++; const [A, B] = [L[i], L[i + 1]]; const h = B[0] - A[0]; const u = lim((k - A[0]) / h); const pend = (j, c) => { if (j <= 0 || j >= L.length - 1) return 0; const [p, q] = [(L[j][c] - L[j - 1][c]) / (L[j][0] - L[j - 1][0]), (L[j + 1][c] - L[j][c]) / (L[j + 1][0] - L[j][0])]; return p * q <= 0 ? 0 : (2 * p * q) / (p + q); };
  return A.slice(1).map((x, n) => { const c = n + 1; const [m0, m1] = [pend(i, c) * h, pend(i + 1, c) * h]; const [u2, u3] = [u * u, u * u * u]; return x * (2 * u3 - 3 * u2 + 1) + m0 * (u3 - 2 * u2 + u) + B[c] * (3 * u2 - 2 * u3) + m1 * (u3 - u2); });
};

EQ3.cinta = {
  vuelta: true,
  arma(p) {
    const f = p.f; const b = p.parte('banda');
    // El chasis: faldones, tapa del motor y banda.
    for (const s of [-1, 1]) { f.chapa('panel', [[-0.98, 0.05], [0.9, 0.05], [0.98, 0.12], [0.9, 0.29], [0.52, 0.24], [-0.94, 0.2], [-1.0, 0.13]], 0.035, en(s * 0.4, 0, 0, 0, -PI / 2), { r: [0.03, 0.03, 0.05, 0.05, 0.12, 0.03, 0.03], canto: 0.008 }); f.bloque('marco', 0.1, 0.022, 1.5, en(s * 0.345, 0.214, -0.2, 0.018), { r: 0.006 }); f.viga('luz', [[s * 0.4185, 0.155, -0.9], [s * 0.4185, 0.18, 0.44]], 0.004, 0.01, { r: 0.0015 }); }
    f.bloque('goma', 0.6, 0.02, 1.52, en(0, 0.195, -0.2, 0.018), { r: 0.004 }); f.eje('acero', [-0.3, 0.178, -0.95], [0.3, 0.178, -0.95], 0.03, { lados: 20 }); f.eje('goma', [-0.29, 0.178, -0.95], [0.29, 0.178, -0.95], 0.033, { lados: 20 });
    f.cojin('panel', 0.78, 0.13, 0.44, en(0, 0.255, 0.74, 0.1), { r: 0.12, blando: 0.05, panza: 0.02 }); f.letra('be', 0.09, 0.09, en(0, 0.338, 0.76, -PI / 2 + 0.1, PI));
    for (let i = 0; i < 4; i++) b.bloque('hierro', 0.56, 0.0015, 0.012, en(0, 0.2065 + (-0.36 + i * 0.36) * -0.018, -0.56 + i * 0.36), { r: 0.0005 });
    // Los montantes, la consola y las barandas.
    for (const s of [-1, 1]) { f.viga('marco', [[s * 0.39, 0.16, 0.66], [s * 0.39, 0.9, 0.78], [s * 0.36, 1.18, 0.84]], 0.045, 0.1, { curva: 0.2, up: [0, 0, 1], r: 0.016 }); f.tubo('goma', [[s * 0.385, 0.94, 0.78], [s * 0.38, 0.97, 0.5], [s * 0.38, 0.93, 0.2]], 0.022, { curva: 0.15, lados: 16 }); f.eje('acento', [s * 0.38, 0.932, 0.212], [s * 0.38, 0.928, 0.196], 0.0235); }
    f.chapa('panel', [[-0.4, -0.05], [0.4, -0.05], [0.43, 0.2], [0.34, 0.36], [-0.34, 0.36], [-0.43, 0.2]], 0.045, en(0, 1.12, 0.84, -0.34, PI), { r: [0.05, 0.05, 0.08, 0.08, 0.08, 0.08], canto: 0.012 }); f.letra('p-cinta', 0.5, 0.2857, en(0, 1.12, 0.84, -0.34, PI).multiply(en(0, 0.185, 0.0235)), 'pantalla'); f.tubo('goma', [[-0.34, 1.06, 0.72], [-0.3, 1.06, 0.62], [0.3, 1.06, 0.62], [0.34, 1.06, 0.72]], 0.017, { curva: 0.06 }); f.bloque('panel', 0.6, 0.05, 0.14, en(0, 1.075, 0.78, 0.2), { r: 0.016 });
    for (const [x, z] of [[-0.34, -0.86], [0.34, -0.86], [-0.34, 0.86], [0.34, 0.86]]) H.taco(f, x, z, 0.03, 0.05);
  },
  gestos: [
    { n: 'Correr en cinta', quien: 'mujer', ve: [2.4, 1.35, 1.1], seguido: true, fuerza: 'siempre', pose(k, t, m) {
      // Pasos cortos y livianos: el pie cae casi debajo de la cadera, con la rodilla doblada, y hay un instante en el aire.
      const dura = 0.74; const c = t / dura; const w = c * PI * 2; const o = { largo: 0.6, llega: 0.13, alto: 0.3, apoyo: 0.36, punta: 0.95, talon: 0.05, pico: 0.72 }; const z0 = -0.1; const pies = [0, 0.5].map((f) => paso(c + f, m, o)); const y = CINTA(z0) + m.tob + pierna(m, 0.8) + 0.055 * (0.5 - 0.5 * Math.cos(2 * (w - PI * 0.36)));
      const p = { pel: [0, y, z0], libre: true, inc: 0.12, torsion: -0.16 * Math.cos(w) }; const br = [-1, 1].map((s) => -0.2 + s * 0.6 * Math.cos(w)); const ad = br.map((a) => lim((a + 0.8) / 1.2)); const r = m.brazos(p, br.map((a, i) => [(i ? 1 : -1) * mez(0.4, 0.26, ad[i]), -Math.cos(a), Math.sin(a)]), br.map((a, i) => [(i ? 1 : -1) * mez(0.06, -0.34, ad[i]), -Math.cos(a + 1.62), Math.sin(a + 1.62)]), [1, 0.15, 0]);
      return { ...p, ...r, cab: 0.1, mano: 'gancho', ...enLaCinta(pies, z0, 0.065), rod: [0.03, 0.1, 1], piezas: { banda: corre(0, 0, -((t * (o.largo / (dura * o.apoyo))) % 0.36)) } };
    } },
    { n: 'Caminata', quien: 'hombre', ve: [2.4, 1.35, 1.1], seguido: true, fuerza: 'siempre', pose(k, t, m) {
      // Apoya el talón, pasa el peso y empuja con la punta; los brazos cuelgan sueltos y van con la pierna contraria.
      const dura = 1.1; const c = t / dura; const w = c * PI * 2; const o = { largo: m.pierna * 0.62, llega: m.pierna * 0.27, alto: 0.055, apoyo: 0.6, punta: 0.62, talon: 0.3, pico: 0.8 }; const z0 = -0.06; const pies = [0, 0.5].map((f) => paso(c + f, m, o)); const y = CINTA(z0) + m.tob + Math.sqrt((m.pierna * 0.984) ** 2 - o.llega ** 2) + 0.014 + 0.028 * (0.5 - 0.5 * Math.cos(2 * (w - 0.35)));
      const p = { pel: [0, y, z0], libre: true, inc: 0.03, torsion: -0.09 * Math.cos(w) }; const br = [-1, 1].map((s) => 0.02 + s * 0.36 * Math.cos(w)); const r = m.brazos(p, br.map((a, i) => [(i ? 1 : -1) * 0.2, -Math.cos(a), Math.sin(a)]), br.map((a, i) => { const e = a + 0.3 + 0.22 * Math.max(0, a); return [(i ? 1 : -1) * 0.06, -Math.cos(e), Math.sin(e)]; }), [1, 0, 0]);
      return { ...p, ...r, cab: 0, mano: 'gancho', ...enLaCinta(pies, z0, 0.08), rod: [0.03, 0.1, 1], piezas: { banda: corre(0, 0, -((t * (o.largo / (dura * o.apoyo))) % 0.36)) } };
    } },
  ],
};

const BICI = { c: [0.34, -0.02], r: 0.17, as: [0.97, -0.3] };
EQ3.bici = {
  vuelta: true,
  arma(p) {
    const f = p.f; const b = p.parte('bielas'); const { c, r, as } = BICI;
    H.pie(f, 0.5, 0.52, { h: 0.05, d: 0.075 }); H.pie(f, -0.52, 0.52, { h: 0.05, d: 0.075 }); f.viga('marco', [[0, 0.06, -0.52], [0, 0.3, -0.12], [0, 0.32, 0.22], [0, 0.06, 0.5]], 0.07, 0.09, { curva: 0.14, r: 0.018 });
    f.viga('marco', [[0, 0.28, -0.12], [0, 0.68, -0.24]], 0.06, 0.085, { up: [0, 0, 1], r: 0.016 }); const sl = p.parte('sillin'); sl.viga('cromo', [[0, 0.5, -0.198], [0, as[0] - 0.07, as[1]]], 0.04, 0.06, { up: [0, 0, 1], r: 0.012 }); f.torno('acento', [[0, 0], [0.018, 0], [0.022, 0.006], [0.022, 0.014], [0.014, 0.024], [0, 0.026]], entre([0.032, 0.63, -0.225], [0.3, 0.63, -0.225]), 16);
    sl.cojin('tapiz', 0.21, 0.07, 0.26, en(0, as[0] - 0.035, as[1]), { r: 0.09, blando: 0.03, cuerpo: (x, y, z) => { const q = lim((z + 0.07) / 0.13); return [x * (1 - 0.72 * q * q * (3 - 2 * q)), y - 0.014 * q, z * 1.06]; } });
    f.viga('marco', [[0, 0.3, 0.24], [0, 0.86, 0.38]], 0.06, 0.085, { up: [0, 0, 1], r: 0.016 }); f.viga('cromo', [[0, 0.8, 0.366], [0, 1.04, 0.42]], 0.04, 0.06, { up: [0, 0, 1], r: 0.012 });
    f.tubo('goma', [[-0.24, 1.06, 0.3], [-0.24, 1.08, 0.46], [-0.12, 1.07, 0.5], [0.12, 1.07, 0.5], [0.24, 1.08, 0.46], [0.24, 1.06, 0.3]], 0.0165, { curva: 0.06, lados: 14 }); f.tubo('goma', [[-0.24, 1.075, 0.42], [0.24, 1.075, 0.42]], 0.0165, { lados: 14 }); f.chapa('panel', [[-0.1, -0.02], [0.1, -0.02], [0.1, 0.15], [-0.1, 0.15]], 0.02, en(0, 1.1, 0.48, -0.4, PI), { r: 0.025, canto: 0.005 }); f.letra('p-bici', 0.17, 0.142, en(0, 1.1, 0.48, -0.4, PI).multiply(en(0, 0.065, 0.0108)), 'pantalla');
    // La rueda de inercia, con su guarda y el freno.
    const v = p.parte('volante'); v.torno('acero', [[0.03, -0.012], [0.09, -0.012], [0.1, -0.008], [0.18, -0.008], [0.19, -0.015], [0.225, -0.015], [0.23, -0.01], [0.23, 0.01], [0.225, 0.015], [0.19, 0.015], [0.18, 0.008], [0.1, 0.008], [0.09, 0.012], [0.03, 0.012]], en(0, 0.33, 0.44, 0, 0, PI / 2), 44); for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; v.eje('acento', [-0.0095, 0.33 + Math.cos(a) * 0.14, 0.44 + Math.sin(a) * 0.14], [0.0095, 0.33 + Math.cos(a) * 0.14, 0.44 + Math.sin(a) * 0.14], 0.016, { lados: 16 }); } H.cubo(f, [0, 0.33, 0.44], [1, 0, 0], 0.03, 0.09); for (const s of [-1, 1]) f.viga('marco', [[s * 0.035, 0.32, 0.22], [s * 0.04, 0.33, 0.46]], 0.014, 0.05, { r: 0.004 });
    f.chapa('panel', [[-0.1, -0.1], [0.44, -0.07], [0.48, 0], [0.44, 0.06], [-0.1, 0.1], [-0.14, 0]], 0.03, en(0.075, 0.335, 0.0, 0, -PI / 2), { r: 0.05, canto: 0.007 }); f.letra('be', 0.09, 0.09, en(0.0912, 0.335, 0.16, 0, PI / 2));
    b.eje('acero', [-0.1, ...c], [0.13, ...c], 0.016); for (const s of [-1, 1]) { const y = c[0] - s * r; b.chapa('acero', [[-0.018, -0.02], [0.018, -0.02], [0.014, r + 0.016], [-0.014, r + 0.016]], 0.014, en(s * 0.115, c[0], c[1], 0, PI / 2, s > 0 ? PI : 0), { r: 0.012 }); b.eje('acero', [s * 0.12, y, c[1]], [s * 0.15, y, c[1]], 0.009); }
    for (const s of [-1, 1]) { const q = p.parte(s < 0 ? 'pedalD' : 'pedalI'); q.bloque('panel', 0.1, 0.022, 0.1, en(s * 0.195, c[0] - s * r, c[1]), { r: 0.006 }); q.tubo('goma', [[s * 0.15, c[0] - s * r, c[1] + 0.05], [s * 0.15, c[0] - s * r + 0.085, c[1] + 0.06], [s * 0.24, c[0] - s * r + 0.085, c[1] + 0.06], [s * 0.24, c[0] - s * r, c[1] + 0.05]], 0.006, { curva: 0.03, lados: 8 }); }
  },
  gestos: [{ n: 'Bicicleta fija', quien: 'hombre', ve: [2.1, 1.25, 1.2], seguido: true, fuerza: 'siempre', pose(k, t, m) {
    // El asiento sube hasta que, con el pedal abajo, la rodilla queda apenas doblada.
    const { c, r, as } = BICI; const w = -vueltaDe(t, 0.72); const pie = (s, a) => { const g = 0.24 - 0.16 * Math.sin(a) + 0.07 * Math.cos(a); const [y, z] = [c[0] - Math.cos(a) * r, c[1] + Math.sin(a) * r]; return { y, z, ...enBola(m, s * 0.185, y + 0.013, z, g, 0.02) }; }; const [R, L] = [pie(-1, w + PI), pie(1, w)]; const zh = as[1] - 0.02;
    const ab = pie(1, 0); const [ty, tz] = [ab.pie[1] + ab.suela[1] * m.tob, ab.pie[2] + ab.suela[2] * m.tob]; const y = ty + Math.sqrt(pierna(m, 0.56) ** 2 - (tz - zh) ** 2 - (0.185 - m.cx) ** 2); const sube = lim(y - (m.atras + 0.021) - as[0], -0.11, 0.2);
    return { pel: [0, as[0] + sube + (m.atras + 0.021), zh], libre: true, inc: 0.6, curva: 0.08, cab: 0.2, manos: par(0.24, 1.082, 0.375), ejes: [[0, 0, 1], [0, 0, -1]], dorso: [0.5, 1, 0], pies: [R.pie, L.pie], suelas: [R.suela, L.suela], puntas: [R.punta, L.punta], rod: [0.02, 0.6, 1], codo: [0.6, -1, -0.2], piezas: { sillin: corre(0, sube, 0), bielas: gira('x', -w, [0, ...c]), volante: gira('x', -w * 3, [0, 0.33, 0.44]), pedalD: corre(0, R.y - (c[0] + r), R.z - c[1]), pedalI: corre(0, L.y - (c[0] - r), L.z - c[1]) } };
  } }],
};

/** Dónde se toman las palancas del elíptico: [alto, adelante]. */
const ELIPTICO = [1.31, 0.24];
EQ3.eliptico = {
  vuelta: true,
  arma(p) {
    const f = p.f; H.pie(f, 0.86, 0.58, { h: 0.05, d: 0.08 }); H.pie(f, -0.88, 0.56, { h: 0.05, d: 0.08 }); f.viga('marco', [[0, 0.075, -0.88], [0, 0.075, 0.86]], 0.1, 0.07, { r: 0.018 });
    // La carcasa redonda del volante.
    f.torno('panel', [[0, -0.09], [0.2, -0.09], [0.32, -0.075], [0.345, -0.05], [0.35, 0], [0.345, 0.05], [0.32, 0.075], [0.2, 0.09], [0, 0.09]], en(0, 0.42, 0.56, 0, 0, PI / 2), 40); for (const s of [-1, 1]) f.torno('acento', [[0.216, 0], [0.222, 0.003], [0.23, 0.003], [0.236, 0]], en(s * 0.0885, 0.42, 0.56, 0, 0, s > 0 ? -PI / 2 : PI / 2), 40); f.letra('be', 0.17, 0.17, en(0.0915, 0.42, 0.56, 0, PI / 2)); f.letra('be', 0.17, 0.17, en(-0.0915, 0.42, 0.56, 0, -PI / 2));
    f.viga('marco', [[0, 0.7, 0.62], [0, 1.4, 0.72]], 0.08, 0.1, { up: [0, 0, 1], r: 0.02 }); f.chapa('panel', [[-0.2, -0.04], [0.2, -0.04], [0.22, 0.12], [0.16, 0.24], [-0.16, 0.24], [-0.22, 0.12]], 0.035, en(0, 1.42, 0.72, -0.35, PI), { r: 0.05, canto: 0.008 }); f.letra('p-eliptico', 0.29, 0.181, en(0, 1.42, 0.72, -0.35, PI).multiply(en(0, 0.105, 0.0183)), 'pantalla'); f.tubo('goma', [[-0.24, 1.2, 0.5], [-0.12, 1.22, 0.62], [0.12, 1.22, 0.62], [0.24, 1.2, 0.5]], 0.0165, { curva: 0.06 }); f.eje('cromo', [-0.2, 0.86, 0.66], [0.2, 0.86, 0.66], 0.018); for (const s of [-1, 1]) f.eje('cromo', [s * 0.13, 0.13, -0.86], [s * 0.13, 0.19, -0.2], 0.014);
    for (const s of [-1, 1]) { const b = p.parte(s < 0 ? 'pedalD' : 'pedalI'); b.viga('marco', [[s * 0.15, 0.36, 0.5], [s * 0.15, 0.24, -0.1], [s * 0.15, 0.2, -0.72]], 0.045, 0.06, { curva: 0.2, r: 0.014 }); b.bloque('panel', 0.17, 0.035, 0.4, en(s * 0.19, 0.29, -0.16), { r: 0.012 }); b.bloque('labrada', 0.15, 0.004, 0.36, en(s * 0.19, 0.309, -0.16), { r: 0.001 }); b.eje('goma', [s * 0.11, 0.18, -0.72], [s * 0.15, 0.18, -0.72], 0.034); const a = p.parte(s < 0 ? 'palancaD' : 'palancaI'); H.cubo(a, [s * 0.23, 0.86, 0.66], [s, 0, 0], 0.045, 0.05); a.tubo('marco', [[s * 0.25, 0.36, 0.54], [s * 0.25, 0.86, 0.66], [s * 0.26, 1.13, 0.31], [s * 0.26, 1.45, 0.185]], 0.02, { curva: 0.16 }); H.agarre(a, [s * 0.26, 1.2, 0.283], [s * 0.26, 1.46, 0.181], 0.0225); }
  },
  gestos: [{ n: 'Elíptico', quien: 'mujer', ve: [2.4, 1.35, 1.2], seguido: true, fuerza: 'siempre', pose(k, t, m) {
    // Brazo y pierna contrarios van juntos; la cadera casi no sube ni baja y el pie no se despega.
    const pd = (a) => { const q = [Math.cos(a) * 0.09, Math.sin(a) * 0.22]; const g = 0.06 + 0.3 * Math.max(0, -Math.sin(a - 0.3)); return { q, ...enBola(m, 0.19, 0.311 + q[0], -0.06 + q[1], g, 0.02) }; }; const zh = -0.2; const alto = (a) => { const p = pd(a); return p.pie[1] + p.suela[1] * m.tob + Math.sqrt((m.pierna * 0.985) ** 2 - (p.pie[2] + p.suela[2] * m.tob - zh) ** 2 - (0.19 - m.cx) ** 2); }; let y = 9; for (let i = 0; i < 16; i++) y = Math.min(y, alto((i / 16) * PI * 2));
    const w = vueltaDe(t, 1.15); const [R, L] = [pd(w + PI), pd(w)]; const giro = (q) => -q[1] * 0.68; const mano = (q) => giraYZ(ELIPTICO, -giro(q), [0.86, 0.66]);
    return { pel: [0, y + 0.004 * Math.cos(2 * w), zh], libre: true, inc: 0.09, torsion: 0.1 * Math.sin(w), cab: 0, manos: [[-0.26, ...mano(R.q)], [0.26, ...mano(L.q)]], dorso: [1, 0.1, 0], pies: [[-R.pie[0], R.pie[1], R.pie[2]], L.pie], suelas: [R.suela, L.suela], puntas: [R.punta, L.punta], dedos: [R.dedos, L.dedos], rod: [0.02, 0.1, 1], codo: [0.45, -1, -0.45], piezas: { pedalD: corre(0, ...R.q), pedalI: corre(0, ...L.q), palancaD: gira('x', -giro(R.q), [0, 0.86, 0.66]), palancaI: gira('x', -giro(L.q), [0, 0.86, 0.66]) } };
  } }],
};

EQ3.escaladora = {
  vuelta: true,
  arma(p) {
    const f = p.f; const e = p.parte('escalones');
    for (const s of [-1, 1]) { f.chapa('panel', [[-0.7, 0.03], [0.62, 0.03], [0.7, 0.12], [0.7, 1.0], [0.5, 1.05], [0.3, 0.98], [-0.62, 0.32], [-0.72, 0.2]], 0.05, en(s * 0.38, 0, 0, 0, -PI / 2), { r: [0.05, 0.05, 0.05, 0.08, 0.08, 0.1, 0.1, 0.06], canto: 0.01 }); f.viga('luz', [[s * 0.4065, 0.25, -0.62], [s * 0.4065, 0.95, 0.34]], 0.004, 0.012, { r: 0.0015 }); f.tubo('goma', [[s * 0.37, 0.42, -0.6], [s * 0.37, 1.1, -0.42], [s * 0.37, 1.55, 0.3], [s * 0.35, 1.62, 0.52]], 0.021, { curva: 0.2, lados: 14 }); f.viga('marco', [[s * 0.37, 0.98, 0.54], [s * 0.36, 1.72, 0.6]], 0.05, 0.08, { up: [0, 0, 1], r: 0.014 }); }
    f.bloque('panel', 0.72, 1.0, 0.06, en(0, 0.53, 0.66), { r: 0.02 }); f.chapa('panel', [[-0.36, 0], [0.36, 0], [0.38, 0.18], [0.28, 0.32], [-0.28, 0.32], [-0.38, 0.18]], 0.045, en(0, 1.64, 0.6, -0.3, PI), { r: 0.07, canto: 0.01 }); f.letra('p-escalera', 0.38, 0.2375, en(0, 1.64, 0.6, -0.3, PI).multiply(en(0, 0.165, 0.0233)), 'pantalla');
    for (let i = -1; i < 5; i++) { e.bloque('marco', 0.69, 0.03, 0.25, en(0, 0.28 + i * 0.2, -0.46 + i * 0.22), { r: 0.006 }); e.bloque('labrada', 0.66, 0.004, 0.23, en(0, 0.2965 + i * 0.2, -0.46 + i * 0.22), { r: 0.001 }); e.bloque('acento', 0.69, 0.012, 0.008, en(0, 0.286 + i * 0.2, -0.588 + i * 0.22), { r: 0.002 }); e.bloque('panel', 0.68, 0.17, 0.012, en(0, 0.385 + i * 0.2, -0.345 + i * 0.22), { r: 0.003 }); }
  },
  gestos: [{ n: 'Escaladora', quien: 'mujer', ve: [2.6, 1.4, -1.5], seguido: true, fuerza: 'siempre', pose(k, t, m) {
    // Los escalones bajan sin parar y la cadera queda a la misma altura: cada pie pisa entero, baja estirando la pierna y salta dos más arriba.
    const D = 0.78; const c = t / D; const baja = c % 1; const [y0, z0] = [0.6985, -0.075]; const x = m.cx * 0.95;
    const pie = (s) => { const q = ((c + (s > 0 ? 1 : 0)) / 2) % 1; if (q < 0.62) { const u = q * 2; return enBola(m, s * x, y0 - u * 0.2, z0 + m.planta - u * 0.22, 0.75 * lim((q - 0.46) / 0.16) ** 1.5); } const u = (q - 0.62) / 0.38; const e = suave(u); return enBola(m, s * x, mez(y0 - 0.248, y0, suave(u * 1.25)) + 0.13 * Math.sin(PI * u), mez(z0 - 0.273, z0, suave((u - 0.2) / 0.8)) - 0.09 * Math.sin(PI * lim(u * 2)) + m.planta, 0.75 * (1 - e)); }; const [R, L] = [pie(-1), pie(1)];
    const y = y0 - 0.248 + m.tob + Math.sqrt((m.pierna * 0.985) ** 2 - 0.02) + 0.045 + 0.008 * Math.cos(c * PI * 2); return { pel: [0.02 * Math.sin(c * PI), y, -0.21], libre: true, inc: 0.16, cab: 0.2, manos: par(0.37, 1.31, -0.08), ejes: [[0, 0.62, 1], [0, -0.62, -1]], pies: [R.pie, L.pie], suelas: [R.suela, L.suela], puntas: [R.punta, L.punta], dedos: [R.dedos, L.dedos], rod: [0.03, 0.2, 1], codo: [0.6, -0.4, -0.9], piezas: { escalones: corre(0, -baja * 0.2, -baja * 0.22) } };
  } }],
};

EQ3['remo-erg'] = {
  vuelta: true,
  arma(p) {
    const f = p.f; const a = p.parte('asiento'); const g = p.parte('maneral'); f.viga('acero', [[0, 0.3, -1.12], [0, 0.24, 0.42]], 0.07, 0.085, { r: 0.012 }); f.viga('marco', [[0, 0.24, 0.42], [0, 0.42, 0.96]], 0.07, 0.09, { r: 0.016 }); H.pie(f, -1.08, 0.46, { h: 0.045, d: 0.06 }); f.viga('marco', [[0, 0.05, -1.08], [0, 0.27, -1.08]], 0.05, 0.07, { up: [0, 0, 1] }); H.pie(f, 0.92, 0.56, { h: 0.045, d: 0.06 }); f.viga('marco', [[0, 0.05, 0.92], [0, 0.4, 0.9]], 0.06, 0.08, { up: [0, 0, 1] });
    f.torno('panel', [[0, -0.07], [0.15, -0.07], [0.27, -0.055], [0.285, -0.03], [0.285, 0.03], [0.27, 0.055], [0.15, 0.07], [0, 0.07]], en(0, 0.52, 0.86, 0, 0, PI / 2), 40); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) f.torno('goma', [[0.12 + i * 0.03, 0], [0.122 + i * 0.03, 0.002], [0.132 + i * 0.03, 0.002], [0.134 + i * 0.03, 0]], en(s * (0.0705 - Math.max(0, i - 0.8) * 0.0034), 0.52, 0.86, 0, 0, s > 0 ? -PI / 2 : PI / 2), 36); for (const s of [-1, 1]) f.torno('acento', [[0.262, 0], [0.265, 0.003], [0.274, 0.003], [0.277, 0]], en(s * 0.054, 0.52, 0.86, 0, 0, s > 0 ? -PI / 2 : PI / 2), 40);
    f.viga('marco', [[0, 0.76, 0.86], [0, 1.0, 0.62]], 0.03, 0.045); f.chapa('panel', [[-0.085, 0], [0.085, 0], [0.085, 0.17], [-0.085, 0.17]], 0.03, en(0, 0.96, 0.6, -0.15, PI), { r: 0.02, canto: 0.006 }); f.letra('p-remo', 0.145, 0.145, en(0, 0.96, 0.6, -0.15, PI).multiply(en(0, 0.085, 0.0158)), 'pantalla');
    for (const s of [-1, 1]) { H.plataforma(f, 0.13, 0.31, en(s * 0.14, 0.34, 0.5, -0.82), 0.016); f.bloque('goma', 0.14, 0.012, 0.045, en(s * 0.14, 0.34, 0.5, -0.82).multiply(en(0, 0.03, 0.02)), { r: 0.005 }); } f.viga('marco', [[-0.2, 0.28, 0.53], [0.2, 0.28, 0.53]], 0.05, 0.04);
    a.cojin('tapiz', 0.32, 0.055, 0.25, en(0, 0.395, 0), { r: 0.09, blando: 0.022 }); a.bloque('panel', 0.13, 0.06, 0.16, en(0, 0.345, 0), { r: 0.012 }); for (const s of [-1, 1]) for (const z of [-0.06, 0.06]) a.eje('goma', [s * 0.036, 0.315, z], [s * 0.056, 0.315, z], 0.019);
    H.agarre(g, [-0.25, 0, 0], [-0.06, 0, 0.0], 0.0155); H.agarre(g, [0.06, 0, 0], [0.25, 0, 0], 0.0155); g.bloque('panel', 0.13, 0.032, 0.05, en(0, 0, 0.01), { r: 0.01 }); g.eje('acero', [0, 0, 0.03], [0, 0, 0.055], 0.01);
  },
  gestos: [{ n: 'Remo ergómetro', quien: 'hombre', ve: [2.8, 1.1, -0.6], seguido: true, fuerza: 'siempre', reposa: { asiento: corre(0, 0, -0.1), maneral: corre(0, 0.62, 0.36) }, pose(k, t, m) {
    // Piernas, tronco y brazos, en ese orden; al volver, al revés.
    const D = 2.4; const q = (t % D) / D; const ida = q < 0.38 ? q / 0.38 : 1 - (q - 0.38) / 0.62; const tr = (a, b) => suave((ida - a) / (b - a)); const [pi, ta, br] = [tr(0, 0.68), tr(0.42, 0.86), tr(0.6, 1)]; const an = [0.2955 + 0.682 * m.tob, 0.449 - 0.73 * m.tob]; const L = mez(pierna(m, 1.88), m.pierna * 0.978, pi); const hy = 0.42 + m.atras - 0.004 * (1 - pi); const hz = an[1] - Math.sqrt(L * L - (hy - an[0]) ** 2); const inc = mez(0.34, -0.32, ta); const p = { pel: [0, hy, hz], libre: true, inc, curva: mez(0.1, 0, ta), adelanta: mez(0.2, -0.12, br) };
    const S = m.hombro(p, 1, [0.16, hy + 0.2, hz + 0.6]); const dy = S[1] - (hy + 0.2); const [y0, z0] = [hy + 0.2, S[2] + Math.sqrt((m.brazo * 0.985) ** 2 - dy * dy - (S[0] - 0.16) ** 2)]; const fin = enTronco([hy, hz], inc, m.hs * 0.48, m.torax * 0.9 + 0.045); const [y, z] = [mez(y0, fin[0], br), mez(z0, fin[1], br)];
    return { ...p, cab: 0.25, manos: par(0.16, y, z), pies: par(0.14, 0, 0), tobillos: par(0.14, ...an), suela: [0, 0.682, -0.73], punta: [0, 0.73, 0.682], rod: [0.12, 1, 0.2], antebrazo: [-0.22, 0.02, 1], piezas: { asiento: corre(0, 0, hz + 0.02), maneral: corre(0, y, z) }, cables: [[[0, 0.62, 0.62], [0, y, z + 0.05]]] };
  } }],
};

EQ3.esqui = {
  vuelta: true,
  arma(p) {
    const f = p.f; f.bloque('panel', 0.58, 0.05, 1.02, en(0, 0.035, 0.0), { r: 0.016 }); f.bloque('labrada', 0.5, 0.004, 0.76, en(0, 0.062, -0.08), { r: 0.0015 }); f.viga('marco', [[0, 0.06, 0.42], [0, 2.02, 0.42]], 0.13, 0.09, { up: [0, 0, 1], r: 0.02 }); f.torno('panel', [[0, -0.07], [0.15, -0.07], [0.24, -0.055], [0.255, -0.03], [0.255, 0.03], [0.24, 0.055], [0.15, 0.07], [0, 0.07]], en(0, 1.74, 0.4, PI / 2), 40); f.torno('acento', [[0.226, 0], [0.23, 0.003], [0.238, 0.003], [0.242, 0]], en(0, 1.74, 0.345, -PI / 2), 40); for (let i = 0; i < 4; i++) f.torno('goma', [[0.09 + i * 0.03, 0], [0.092 + i * 0.03, 0.002], [0.102 + i * 0.03, 0.002], [0.104 + i * 0.03, 0]], en(0, 1.74, 0.3295 + i * 0.001, -PI / 2), 36);
    f.viga('marco', [[-0.26, 2.06, 0.26], [0.26, 2.06, 0.26]], 0.07, 0.05, { r: 0.014 }); f.viga('marco', [[0, 2.04, 0.44], [0, 2.06, 0.26]], 0.1, 0.05); for (const s of [-1, 1]) H.polea(f, [s * 0.22, 2.02, 0.23], [1, 0, 0], 0.035); f.chapa('panel', [[-0.085, 0], [0.085, 0], [0.085, 0.17], [-0.085, 0.17]], 0.03, en(0, 1.2, 0.35, -0.15, PI), { r: 0.02, canto: 0.006 }); f.letra('p-remo', 0.145, 0.145, en(0, 1.2, 0.35, -0.15, PI).multiply(en(0, 0.085, 0.0158)), 'pantalla');
  },
  gestos: [{ n: 'Máquina de esquí', quien: 'mujer', ve: [2.4, 1.4, -1.3], seguido: true, fuerza: 'siempre', cosas: ['agarre', 'agarre'], reposo: [[-0.22, 1.86, 0.2], [0.22, 1.86, 0.2]], pose(k, t, m) {
    // Todo el cuerpo cae sobre las manos: el tronco se dobla desde la cadera y las manos terminan al costado de los muslos.
    const D = 1.7; const q = (t % D) / D; const a = q < 0.42 ? suave(q / 0.42) : 1 - suave((q - 0.42) / 0.58); const s = 0.064; const inc = mez(0.0, 0.78, a); const p = { pel: [0, s + m.tob + pierna(m, mez(0.2, 0.78, a)) * 0.997, mez(-0.15, -0.36, a)], inc, libre: true, curva: mez(0, 0.12, a) }; const th = mez(2.55, -0.38, a); const el = mez(0.5, 0.3, a) + 0.85 * Math.sin(PI * a) ** 1.4; const r = m.brazos(p, [mez(0.1, 0.42, a), -Math.cos(th), Math.sin(th)], [mez(0, 0.12, a), -Math.cos(th + el), Math.sin(th + el)], [1, 0, 0]);
    return { ...p, ...r, cab: 0.45, pies: par(m.cx, s, -0.13), punta: [0.08, 0, 1], rod: [0.12, 0, 1], cosas: enLasManos(r), cables: r.manos.map((h, i) => [[i ? 0.22 : -0.22, 1.99, 0.21], h]) };
  } }],
};

EQ3.piso = {
  arma(p) {
    const f = p.f; for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) f.bloque('goma', 0.515, 0.016, 0.545, en(-1.04 + i * 0.52, 0.008, -0.825 + j * 0.55), { r: 0.003 }); for (const x of [-0.72, 0.1]) { f.bloque('tapiz', 0.62, 0.014, 1.74, en(x, 0.023, 0.14), { r: 0.005 }); f.letra('be', 0.12, 0.12, en(x, 0.0305, 0.86, -PI / 2)); }
    f.torno('acento', Array.from({ length: 21 }, (_, i) => { const a = -PI / 2 + (PI * i) / 20; return [Math.max(0, 0.32 * Math.cos(a)), 0.335 + 0.32 * Math.sin(a), i % 5 === 2 ? 'panel' : 'acento']; }), en(0.95, 0, -0.66, 0.1), 40); H.rodillo(f, [0.72, 0.09, 0.1], [0.72, 0.09, 0.56], 0.073); f.torno('panel', [[0.03, -0.02], [0.08, -0.024], [0.088, -0.014], [0.088, 0.014], [0.08, 0.024], [0.03, 0.02]], en(1.02, 0.105, 0.3, 0, 0, PI / 2), 28); H.agarre(f, [0.88, 0.105, 0.3], [0.99, 0.105, 0.3], 0.017); H.agarre(f, [1.05, 0.105, 0.3], [1.16, 0.105, 0.3], 0.017);
    f.tubo('acento', [[0.8, 0.026, 0.8], [0.95, 0.026, 0.72], [1.12, 0.026, 0.82], [1.1, 0.026, 1.0], [0.9, 0.026, 1.02], [0.8, 0.026, 0.8]], 0.007, { curva: 0.07, lados: 8 });
  },
  gestos: [
    { n: 'Plancha sobre antebrazos', quien: 'mujer', lugar: [-0.72, -0.44], ve: [2.3, 0.85, 1.6], quieto: true, ritmo: [2, 1, 2, 1], fuerza: 'siempre', pose(k, t, m) {
      // Codos debajo de los hombros; de los talones a la cabeza, una sola línea.
      const s = 0.03; const F = enBola(m, m.cx * 0.75, s + 0.004, 0.02, 1.36, 0); const A = [F.pie[1] + F.suela[1] * m.tob, F.pie[2] + F.suela[2] * m.tob]; const r = 0.006 * Math.sin(t * 1.7); const L = m.pierna * 0.998; let e = 0; let p; for (let i = 0; i < 4; i++) { const a = Math.asin((s + 0.04 + m.humero * 0.998 - e - A[0]) / (L + m.hs)); p = { pel: [0, A[0] + Math.sin(a) * L + 0.012 + r, A[1] + Math.cos(a) * L], libre: true, inc: PI / 2 - a * 0.9 }; const h = m.hombro(p, 1, [m.hx, s, p.pel[2] + m.hs + 0.2]); e += h[1] - (s + 0.04 + m.humero * 0.998); }
      const b = m.brazos(p, [0.02, -1, 0], [-0.16, 0.02, 1], [1, 0.3, 0]); return { ...p, ...b, cab: 0.98, pies: [[-F.pie[0], F.pie[1], F.pie[2]], F.pie], suela: F.suela, punta: [0, F.punta[1], F.punta[2]], dedos: [F.dedos, F.dedos], rod: [0.02, -1, 0.1] };
    } },
    { n: 'Puente de glúteos', quien: 'hombre', lugar: [-0.72, 0.3], ve: [2.3, 0.95, 1.7], ritmo: [1, 0.45, 1.5, 0.3], fuerza: 'ida', pose(k, t, m) {
      // Los hombros y la cabeza no se despegan de la colchoneta; arriba, hombros, cadera y rodillas quedan en línea.
      const s = 0.03; const zs = -0.45; const inc = -PI / 2 - mez(0, 0.6, k); const curva = mez(0, 0.3, k); const mano = [m.hx + 0.1, s + 0.014, zs + m.brazo * 0.8]; const p = colgado(m, inc, mano, () => [s + m.espalda - 0.018 + 0.03 * k, zs], { curva }); const zt = zs + m.hs * 0.93 + m.muslo * 0.96;
      return { ...p, cab: PI / 2 / (PI / 2 + mez(0, 0.3, k)), manos: [[-mano[0], mano[1], mano[2]], mano], mano: 'apoyada', dedosA: [0.08, 0, 1], codosEn: par(m.hx + 0.09, s + 0.085, zs + m.humero * 0.95), pies: par(m.cx + 0.02, s, zt), punta: [0.14, 0, 1], rod: [0.12, 1, 0.2] };
    } },
    { n: 'Abdominales crunch', quien: 'mujer', lugar: [-0.72, 0.2], ve: [2.3, 0.95, 1.7], ritmo: [1, 0.35, 1.4, 0.3], fuerza: 'ida', pose(k, t, m) {
      // Se despegan solo los omóplatos: la cintura queda en el piso y la cabeza acompaña, sin que las manos tiren del cuello.
      const s = 0.03; const p = { pel: [0, s + Math.max(m.cola, m.espalda) - 0.014, 0], libre: true, inc: -PI / 2 - 0.02, curva: mez(0, 0.66, k) }; return { ...p, cab: mez(0.97, 0.93, k), ...cruzados(m, p), pies: par(m.cx + 0.01, s, m.muslo * 1.04), punta: [0.1, 0, 1], rod: [0.1, 1, 0.2] };
    } },
  ],
};

/** El tiempo del salto: ida, arriba, bajada y piso. */
const SALTO = [1.5, 0.5, 2.1, 0.5];
EQ3.cajon = {
  arma(p) {
    const f = p.f; f.bloque('madera', 0.76, 0.6, 0.52, en(0, 0.3, 0), { r: 0.006, div: 0.26 }); f.bloque('goma', 0.7, 0.006, 0.46, en(0, 0.602, 0), { r: 0.002 }); for (const s of [-1, 1]) { f.letra('cajon', 0.3, 0.15, en(0, 0.3, s * 0.2612, 0, s > 0 ? 0 : PI)); f.eje('hierro', [s * 0.379, 0.42, 0], [s * 0.3815, 0.42, 0], 0.055, { lados: 26 }); for (const x of [-0.33, 0.33]) for (const y of [0.05, 0.3, 0.55]) H.bulon(f, [x, y, s * 0.2602], [0, 0, s], 0.006); } f.letra('gim-oscuro', 0.42, 0.06, en(0, 0.13, 0.2612));
  },
  gestos: [
    { n: 'Subidas al cajón', quien: 'mujer', lugar: [0, 0], mira: PI, ve: [2.5, 1.25, 1.5], ritmo: [1.2, 0.25, 1.4, 0.3], fuerza: 'ida', pose(k, t, m) {
      // El pie de adelante queda entero sobre el cajón y hace todo el trabajo; el de atrás solo acompaña.
      const Y = 0.606; const zt = -0.52; const x = m.cx * 0.9; const z = mez(-0.4, -0.015, suave(k / 0.8)); const y0 = m.tob + Math.sqrt((m.pierna * 0.985) ** 2 - (zt + 0.4) ** 2); const d0 = Math.hypot(y0 - Y - m.tob, 0.4 - 0.015); const cadera = (q) => { const zq = mez(-0.4, -0.015, suave(q / 0.8)); const d = mez(d0, m.pierna * 0.994, suave((q - 0.1) / 0.85)); return [Y + m.tob + Math.sqrt(Math.max(0.0001, d * d - (zq + 0.015) ** 2)), zq]; }; const [y] = cadera(k); const pu = enBola(m, x, 0, zt + m.planta, 1.1); let suelta = 0.1; while (suelta < 0.6) { const c = cadera(suelta + 0.01); if (Math.hypot(pu.pie[1] + pu.suela[1] * m.tob - c[0], pu.pie[2] + pu.suela[2] * m.tob - c[1]) > m.pierna * 0.975) break; suelta += 0.01; }
      let F; if (k <= suelta) { for (let g = 0; g < 1.15; g += 0.03) { F = enBola(m, x, 0, zt + m.planta, g); if (Math.hypot(F.pie[1] + F.suela[1] * m.tob - y, F.pie[2] + F.suela[2] * m.tob - z) <= m.pierna * 0.99) break; } } else { const u = (k - suelta) / (1 - suelta); const uy = suave(u / 0.7); const g = mez(1.1, 0, suave(u / 0.85)); const q = enBola(m, x, 0, zt + m.planta, 1.1); F = enBola(m, x, 0, 0, g); F.pie = [x, mez(q.pie[1], Y, uy) + 0.2 * Math.sin(PI * uy), mez(q.pie[2], -0.015, suave((u - 0.44) / 0.56)) - 0.09 * Math.sin(PI * lim(u / 0.62))]; }
      const p = { pel: [0, y, z], libre: true, inc: mez(0.16, 0.02, k) + 0.24 * Math.sin(PI * Math.min(1, k * 1.15)) }; const an = [mez(-0.45, 0, k), mez(0.45, 0, k)]; const r = m.brazos(p, an.map((a, i) => [(i ? 1 : -1) * 0.22, -Math.cos(a), Math.sin(a)]), an.map((a, i) => { const e = a + mez(1.15, 0.3, k); return [(i ? 1 : -1) * 0.02, -Math.cos(e), Math.sin(e)]; }), [1, 0, 0]);
      return { ...p, ...r, cab: 0.25, mano: 'gancho', pies: [[-x, Y, -0.015], F.pie], suelas: [[0, 1, 0], F.suela], puntas: [[-0.06, 0, 1], F.punta], dedos: [0, F.dedos], rod: [0.05, 0.1, 1] };
    } },
    { n: 'Saltos al cajón', quien: 'hombre', lugar: [0, 0], mira: PI, ve: [2.5, 1.35, 1.5], ritmo: SALTO, recta: true, fuerza: 'ida', pose(k, t, m) {
      // Carga, salta con los brazos, cae suave con los dos pies enteros y se endereza. Para volver, baja de a un pie, sin saltar.
      const Y = 0.606; const x = m.cx + 0.02;
      if (vuelve(SALTO, t)) {
        const u = 1 - k; const z = cuadros(u, [[0, 0], [0.5, -0.38], [1, -0.7]])[0]; const de = (a, b) => suave((u - a) / (b - a)); const y = cuadros(u, [[0, Y + m.tob + pierna(m, 0.18)], [0.5, m.tob + m.pierna * 0.93], [0.72, m.tob + m.pierna * 0.965], [1, m.tob + pierna(m, 0.18)]])[0];
        const pie = (q, a) => { const f = enBola(m, q * x, mez(Y, 0, de(a + 0.17, a + 0.48)) + 0.07 * Math.sin(PI * de(a, a + 0.45)), mez(0, -0.7, de(a, a + 0.36)) + m.planta, 0.85 * Math.sin(PI * lim((u - a - 0.05) / 0.62)) ** 1.5); const v = [f.pie[1] + f.suela[1] * m.tob - y, f.pie[2] + f.suela[2] * m.tob - z]; const l = Math.hypot(...v); const c = Math.max(0, l - m.pierna * 0.992) / l; f.pie[1] -= v[0] * c; f.pie[2] -= v[1] * c; return f; }; const [A, B] = [pie(-1, 0.46), pie(1, 0)];
        const p = { pel: [0, y, z], libre: true, inc: 0.04 + 0.3 * Math.sin(PI * lim(u / 0.95)) }; const r = m.brazos(p, [0.3, -1, 0.12], [0.05, -1, 0.45], [1, 0, 0]); return { ...p, ...r, cab: 0.6, mano: 'gancho', pies: [A.pie, B.pie], suelas: [A.suela, B.suela], puntas: [A.punta, B.punta], dedos: [A.dedos, B.dedos], rod: [0.12, 0.1, 1] };
      }
      const [fy, fz, rod, dz, inc, arm, el, g] = cuadros(k, [[0, 0, -0.7, 0.18, 0, 0.04, 0.05, 0.25, 0], [0.25, 0, -0.7, 1.72, -0.16, 0.82, -0.7, 0.2, 0], [0.41, 0.02, -0.68, 0.14, 0.1, 0.1, 1.45, 0.35, 0.95], [0.55, 0.6, -0.42, 1.55, 0.02, 0.5, 1.7, 0.5, 0.35], [0.7, Y, 0, 1.2, -0.1, 0.5, 1.25, 0.6, 0], [0.8, Y, 0, 1.62, -0.16, 0.72, 0.9, 0.6, 0], [1, Y, 0, 0.18, 0, 0.04, 0.05, 0.25, 0]]); const F = enBola(m, x, fy, fz + m.planta, g); const ty = F.pie[1] + F.suela[1] * m.tob; const tz = F.pie[2] + F.suela[2] * m.tob;
      const p = { pel: [0, ty + Math.sqrt(Math.max(0.01, pierna(m, rod) ** 2 - dz * dz)), tz + dz], libre: true, inc }; const r = m.brazos(p, [0.28, -Math.cos(arm), Math.sin(arm)], [0, -Math.cos(arm + el), Math.sin(arm + el)], [1, 0, 0]);
      return { ...p, ...r, cab: 0.35, mano: 'gancho', pies: [[-F.pie[0], F.pie[1], F.pie[2]], F.pie], suela: F.suela, punta: [0.12, F.punta[1], F.punta[2]], dedos: [F.dedos, F.dedos], rod: [0.16, 0.2, 1] };
    } },
  ],
};

EQ3.anillas = {
  arma(p) {
    const f = p.f; const Y = 3.32; for (const s of [-1, 1]) { H.larguero(f, s * 0.72, -0.56, 0.56, { h: 0.06, w: 0.085 }); f.viga('calado', [[s * 0.72, 0.075, 0], [s * 0.72, Y, 0]], 0.075, 0.075, { up: [0, 0, 1] }); for (const q of [-1, 1]) f.viga('marco', [[s * 0.72, 0.08, q * 0.46], [s * 0.72, 0.74, q * 0.03]], 0.04, 0.05); f.bloque('acento', 0.045, 0.1, 0.095, en(s * 0.24, Y - 0.005, 0), { r: 0.008 }); } f.viga('marco', [[-0.72, Y, 0], [0.72, Y, 0]], 0.075, 0.08); f.letra('gim', 0.5, 0.0714, en(0, Y, 0.0385));
  },
  gestos: [{ n: 'Remo invertido', quien: 'hombre', lugar: [0, 0.0], ve: [2.7, 1.25, 1.3], ritmo: [1.1, 0.35, 1.6, 0.3], fuerza: 'ida', cosas: ['anilla', 'anilla'], reposo: [[-0.24, 1.35, 0], [0.24, 1.35, 0]], pose(k, t, m) {
    // El cuerpo es una tabla que gira en los talones; las anillas llegan al costado de las costillas.
    const hy = 1.0; const x = mez(0.22, 0.26, k); const L = m.pierna * 0.997; const ay = 0.1; const de = (f) => { let e = 0; let q; for (let i = 0; i < 5; i++) { const a = Math.asin(lim((f(q?.S) - e - ay) / (L + m.hs), 0.02, 0.9)); const p = { pel: [0, ay + Math.sin(a) * L, -Math.cos(a) * L], libre: true, inc: a - PI / 2, adelanta: mez(0.14, -0.16, k) }; const S = m.hombro(p, 1, [x, hy, p.pel[2] - m.hs]); e += S[1] - f(S); q = { a, p, S }; } return q; };
    const q0 = de((S) => hy - Math.sqrt((m.brazo * 0.985) ** 2 - (S ? (x - S[0]) ** 2 + 0.0036 : 0))); const q1 = de(() => hy - m.antebrazo * 0.8); const y = mez(q0.S[1], q1.S[1], k); const q = de(() => y); const az = Math.cos((q0.a + q1.a) / 2) * (L + m.hs) - 0.05; q.p.pel[2] += az; const z = q.S[2] + az + mez(0.06, 0.1, k); const h = par(x, hy, z);
    return { ...q.p, cab: 0.97, manos: h, dorso: [mez(0.5, 1, k), 0, mez(-1, 0, k)], pies: par(0.09, 0, 0), tobillos: par(0.09, ay, az), suela: [0, 0.2, -0.98], punta: [0.08, 0.98, 0.2], rod: [0.03, 1, 0.1], antebrazo: [mez(0, 0.05, k), 1, 0.05], codo: [0.7, -1, 0], cosas: h.map((w, i) => { const [a, b] = [mez(-1, 0, k), mez(0.5, 1, k) * (i ? -1 : 1)]; return [...w, { eje: [a, 0, b], tira: [b, 0, -a] }]; }), cables: h.map((w, i) => [[i ? 0.24 : -0.24, 3.27, 0], [w[0], w[1] + 0.2, w[2] * 0.86], 0.011]) };
  } }],
};

EQ3.trineo = {
  arma(p) {
    const f = p.f; const t = p.parte('trineo'); f.bloque('cesped', 1.4, 0.024, 6.0, en(0, 0.012, 0), { r: 0.004, div: 0.5 }); for (const s of [-1, 1]) f.bloque('blanco', 0.04, 0.0255, 5.9, en(s * 0.62, 0.0128, 0), { r: 0.002 }); for (let i = -2; i <= 2; i++) f.bloque('blanco', 1.2, 0.0255, 0.035, en(0, 0.0128, i * 1.25), { r: 0.002 }); [5, 10].forEach((n, i) => f.letra('m-' + n, 0.42, 0.28, en(0, 0.0262, 1.0 - i * 2.5, -PI / 2)));
    for (const s of [-1, 1]) { t.viga('marco', [[s * 0.3, 0.085, -0.56], [s * 0.3, 0.04, -0.48], [s * 0.3, 0.04, 0.48], [s * 0.3, 0.085, 0.56]], 0.07, 0.03, { curva: 0.08, r: 0.006 }); t.eje('acero', [s * 0.3, 0.05, -0.36], [s * 0.3, 1.0, -0.42], 0.0215); H.agarre(t, [s * 0.3, 0.62, -0.396], [s * 0.3, 0.98, -0.419], 0.0245); t.eje('acero', [s * 0.3, 0.05, 0.36], [s * 0.3, 0.6, 0.36], 0.0215); t.viga('marco', [[s * 0.3, 0.09, -0.36], [s * 0.3, 0.09, 0.36]], 0.05, 0.05); } for (const z of [-0.36, 0.36]) t.viga('marco', [[-0.3, 0.1, z], [0.3, 0.1, z]], 0.06, 0.05); t.bloque('marco', 0.5, 0.012, 0.56, en(0, 0.13, 0), { r: 0.004 }); t.eje('acero', [0, 0.13, 0], [0, 0.52, 0], 0.0245); H.carga(t, [20, 20, 20, 10], [0, 0.137, 0], [0, 1, 0], { goma: true, lados: 40 }); t.letra('gim', 0.42, 0.06, en(0, 0.1, 0.3912));
  },
  gestos: [{ n: 'Empuje de trineo', quien: 'hombre', ve: [3.2, 1.35, 1.6], seguido: true, sigue: true, fuerza: 'siempre', pose(k, t, m) {
    // El cuerpo inclinado, los brazos casi estirados y pasos cortos sobre la punta del pie. Los pies no patinan: van a la velocidad del trineo.
    const D = 9; const q = (t % D) / D; const va = q < 0.55 ? q / 0.55 : 1; const Z = q < 0.55 ? mez(-1.5, 2.2, suave(va) * 0.35 + va * 0.65) : mez(2.2, -1.5, suave((q - 0.55) / 0.45)); const o = { largo: 0.56, llega: 0.02, alto: 0.12, apoyo: 0.58, punta: 0.95, talon: 0, pico: 0.8, desde: 0.32 }; const c = (Z + 1.5) / (o.largo / o.apoyo); const s = 0.027; const inc = 0.92; const y = s + m.tob + pierna(m, 0.95) * 0.985; const hz = Z - 0.41; const hy = 0.84; const S = [y + Math.cos(inc) * m.hs, Math.sin(inc) * m.hs]; const z0 = hz - S[1] - Math.sqrt((m.brazo * 0.95) ** 2 - (S[0] - hy) ** 2 - 0.01);
    const [A, B] = [0, 0.5].map((f, i) => { const w = paso(c + f, m, o); return { ...w, p: [(i ? 1 : -1) * m.cx * 0.85, s + w.y, z0 + w.z], su: [0, Math.cos(w.g), Math.sin(w.g)], pu: [0, -Math.sin(w.g), Math.cos(w.g)] }; });
    return { pel: [0, y + 0.012 * Math.cos(c * 4 * PI), z0], libre: true, inc, cab: 0.55, manos: par(0.3, hy, hz), dorso: [1, 0, 0], pies: [A.p, B.p], suelas: [A.su, B.su], puntas: [A.pu, B.pu], dedos: [A.dedos, B.dedos], rod: [0.04, 0.1, 1], codo: [0.5, -1, -0.1], piezas: { trineo: corre(0, 0, Z) }, en: Z };
  } }],
};

EQ3.cuerdas = {
  arma(p) { const f = p.f; f.bloque('marco', 0.34, 0.02, 0.24, en(0, 0.012, 1.94), { r: 0.005 }); f.tubo('acero', [[-0.09, 0.02, 1.94], [-0.09, 0.14, 1.94], [0.09, 0.14, 1.94], [0.09, 0.02, 1.94]], 0.014, { curva: 0.06 }); for (const [x, z] of [[-0.13, 1.86], [0.13, 1.86], [-0.13, 2.02], [0.13, 2.02]]) H.bulon(f, [x, 0.022, z], [0, 1, 0], 0.009); f.bloque('cesped', 1.1, 0.016, 4.1, en(0, 0.004, 0), { r: 0.003, div: 0.5 }); const g = p.parte('sogas'); for (const s of [-1, 1]) { const l = Array.from({ length: 13 }, (_, i) => { const u = i / 12; return [s * (0.07 + 0.2 * u) + Math.sin(u * 9 + s) * 0.07 * u, 0.034 + (i === 0 ? 0.03 : 0), 1.9 - u * 3.5]; }); g.tubo('cable', l, 0.019, { curva: 0.12, lados: 10, pasos: 3 }); g.eje('goma', l[12], [l[12][0], 0.034, l[12][2] - 0.2], 0.0225, { lados: 14 }); g.eje('acento', [l[12][0], 0.034, l[12][2] - 0.2], [l[12][0], 0.034, l[12][2] - 0.215], 0.024, { lados: 14 }); } },
  gestos: [{ n: 'Cuerdas de batalla', quien: 'hombre', lugar: [0, 0], ve: [2.7, 1.35, -1.0], mira: 0, seguido: true, fuerza: 'siempre', reposoCables: true, pose(k, t, m) {
    // Media sentadilla quieta y las manos que suben y bajan de a una, desde los hombros.
    const z = -1.55; const w = t * 9.6; const inc = 0.42; const p = { pel: [0, m.tob + pierna(m, 1.2) + 0.012 * Math.sin(w * 2), z - 0.16], inc, libre: true, torsion: 0.07 * Math.sin(w) }; const th = [0, PI].map((f) => 0.78 + 0.36 * Math.sin(w + f)); const el = [0, PI].map((f) => 0.62 + 0.24 * Math.sin(w + f - 0.7)); const br = m.brazos(p, th.map((a, i) => [(i ? 1 : -1) * 0.25, -Math.cos(a), Math.sin(a)]), th.map((a, i) => [(i ? -1 : 1) * 0.06, -Math.cos(a + el[i]), Math.sin(a + el[i])]), [0.75, 0.75, 0]); const cab = [];
    for (const [s, h, f] of [[-1, br.manos[0], 0], [1, br.manos[1], PI]]) { let a = h; const N = 58; const fin = [s * 0.07, 0.07, 1.92]; for (let i = 1; i <= N; i++) { const u = i / N; const amp = 0.24 * (1 - u) ** 1.25 * Math.min(1, u * 9); const base = mez(h[1] - 0.05, 0.055, Math.min(1, u * 3.2) ** 0.7); const b = [mez(h[0], fin[0], u ** 1.4), Math.max(0.03, base + Math.sin(w + f - u * 15) * amp), mez(h[2], fin[2], u)]; cab.push([a, b, 0.019]); a = b; } }
    return { ...p, ...br, cab: 0.3, pies: PISO(m.cx + 0.12, z - 0.02), punta: [0.3, 0, 1], rod: [0.36, 0, 1], cables: cab, piezas: { sogas: new THREE.Matrix4().makeScale(0, 0, 0) } };
  } }],
};

EQ3.balones = {
  arma(p) {
    const f = p.f; for (const s of [-1, 1]) { f.viga('marco', [[s * 0.64, 0.05, 0.1], [s * 0.64, 1.12, -0.06]], 0.055, 0.09, { up: [0, 0, 1], r: 0.016 }); H.larguero(f, s * 0.64, -0.24, 0.26, { h: 0.05, w: 0.065 }); }
    const bola = (R, x, y, z, c) => f.torno(c, Array.from({ length: 17 }, (_, i) => { const a = -PI / 2 + (PI * i) / 16; return [Math.max(0, R * Math.cos(a)), R * Math.sin(a), i === 8 ? 'panel' : c]; }), en(x, y, z, 0.3, x * 3, 0.5), 26); [[0.24, 0.07, 0.165, ['uretano', 'acento', 'uretano']], [0.6, 0.02, 0.145, ['tapiz', 'uretano', 'tapiz', 'uretano']], [0.95, -0.035, 0.115, ['uretano', 'acento', 'uretano', 'tapiz']]].forEach(([y, z, R, l]) => { for (const q of [-0.1, 0.1]) f.eje('acero', [-0.63, y, z + q], [0.63, y, z + q], 0.0145); l.forEach((c, i) => { const x = -0.5 + (i + 0.5) * (1 / l.length) * 1.0; bola(R, x * 1.12, y + Math.sqrt(Math.max(0, (R + 0.0145) ** 2 - 0.01)), z, c); }); }); f.letra('gim', 0.42, 0.06, en(0, 1.1, -0.02)); f.viga('marco', [[-0.62, 1.1, -0.055], [0.62, 1.1, -0.055]], 0.05, 0.065);
  },
  gestos: [{ n: 'Lanzamiento de balón medicinal al piso', quien: 'mujer', lugar: [0, 0.95], ve: [2.5, 1.4, 1.6], ritmo: [1.1, 0.35, 1.5, 0.35], recta: true, fuerza: 'ida', cosas: ['balon'], pose(k, t, m) {
    // De puntas y estirado, a tirarlo con todo el cuerpo; después baja con la cadera, lo agarra y lo sube pegado al cuerpo.
    const levanta = vuelve([1.1, 0.35, 1.5, 0.35], t); const [rod, dz, inc, arm, el, g] = cuadros(k, levanta ? [[0, 0.16, 0.02, -0.06, 2.75, 0.4, 0.45], [0.35, 0.3, 0, 0.12, 0.7, 1.35, 0], [0.7, 1.35, -0.2, 0.75, 0.42, 0.55, 0], [1, 2.0, -0.2, 0.86, 0.6, 0.2, 0]] : [[0, 0.16, 0.02, -0.06, 2.75, 0.4, 0.45], [0.36, 0.5, -0.06, 0.35, 1.9, 0.35, 0.1], [0.62, 1.15, -0.2, 0.92, 0.95, 0.2, 0], [1, 2.0, -0.2, 0.86, 0.6, 0.2, 0]]); const F = enBola(m, m.cx + 0.05, 0, m.planta, g); const ty = F.pie[1] + F.suela[1] * m.tob; const tz = F.pie[2] + F.suela[2] * m.tob;
    const p = { pel: [0, ty + Math.sqrt(Math.max(0.01, pierna(m, rod) ** 2 - dz * dz)), tz + dz], libre: true, inc }; const w = 0.185; const S = m.hombro(p, 1, [w, p.pel[1] - Math.cos(arm), p.pel[2] + Math.sin(arm)]); const L = Math.sqrt(m.humero ** 2 + m.antebrazo ** 2 + 2 * m.humero * m.antebrazo * Math.cos(el)); const R = Math.sqrt(Math.max(0.01, (L * 0.98) ** 2 - (w - S[0]) ** 2)); let [by, bz] = [S[1] - Math.cos(arm) * R, S[2] + Math.sin(arm) * R]; const h = [Math.max(0.17, by), bz]; if (!levanta && k > 0.62) by = mez(by, 0.17, lim((k - 0.62) / 0.16) ** 1.6); by = Math.max(0.172, by);
    return { ...p, cab: 0.55, manos: par(w, ...h), mano: 'abierta', dorso: [1, 0, 0], pies: [[-F.pie[0], F.pie[1], F.pie[2]], F.pie], suela: F.suela, punta: [0.25, F.punta[1], F.punta[2]], dedos: [F.dedos, F.dedos], rod: [0.34, 0, 1], codo: [0.8, -0.2, 0.2], cosas: [[0, by, bz]] };
  } }],
};

const _de = UTIL.de;
UTIL.de = (n) => {
  if (n === 'agarre') { const f = new TALLER.Forma(); H.agarre(f, [-0.062, 0, 0], [0.062, 0, 0], 0.0155); f.eje('acero', [0, 0, 0], [0, 0.03, 0], 0.008); return f; }
  if (n === 'anilla') { const f = new TALLER.Forma(); const R = 0.105; const l = Array.from({ length: 27 }, (_, i) => { const a = (i / 26) * PI * 2 - PI / 2; return [Math.cos(a) * R, R + Math.sin(a) * R, 0]; }); f.tubo('madera', l, 0.0145, { lados: 12, tapas: false, curva: 0.001 }); f.bloque('hierro', 0.045, 0.03, 0.03, en(0, 2 * R + 0.012, 0), { r: 0.004 }); return f; }
  return _de(n);
};
