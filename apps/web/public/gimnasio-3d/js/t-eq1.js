/*
 * Peso libre: racks, bancos, plataforma, mancuernas, kettlebells y barras. Cada equipo trae cómo se arma y sus gestos.
 *
 * Un gesto es una función de k (0: posición inicial, 1: la otra punta del recorrido). Devuelve dónde van la cadera, las manos y los
 * pies, y qué se mueve del equipo. Las medidas salen del cuerpo (`m`): si cambia el cuerpo, el gesto se acomoda solo.
 */
const par = (x, y, z) => [[-x, y, z], [x, y, z]];
const PISO = (x, z = 0) => par(x, 0, z);
/* Cuentas del plano que mira la persona: los puntos van como [alto, adelante]. */
/** Un punto del tronco inclinado `inc`: `a` a lo largo de la espalda y `h` hacia adelante, desde la cadera. */
const enTronco = ([y, z], inc, a, h = 0) => [y + Math.cos(inc) * a - Math.sin(inc) * h, z + Math.sin(inc) * a + Math.cos(inc) * h];
/** La cadera de quien apoya la espalda en `c`, a la altura `a` de su tronco. */
const apoyada = (m, c, inc, a) => enTronco(c, inc, -a, m.espalda);
/** Dónde se cruzan dos círculos: la articulación que está a `r` de `p` y a `s` de `q`. `lado`: 1 la de adelante, -1 la de atrás. */
const cruce = ([y0, z0], r, [y1, z1], s, lado = -1) => { const [dy, dz] = [y1 - y0, z1 - z0]; const d = lim(Math.hypot(dy, dz), Math.abs(r - s) + 1e-4, r + s - 1e-4); const L = Math.hypot(dy, dz) || 1; const e = (r * r - s * s + d * d) / (2 * d); const h = Math.sqrt(Math.max(0, r * r - e * e)); const [u, v] = [dy / L, dz / L]; const g = u >= 0 ? lado : -lado; return [y0 + u * e - v * h * g, z0 + v * e + u * h * g]; };
/** El largo de la pierna con la rodilla doblada `g` radianes. */
const pierna = (m, g) => Math.sqrt(m.muslo ** 2 + m.canilla ** 2 + 2 * m.muslo * m.canilla * Math.cos(g));
/** De un vector a otro. */
const mez3 = (a, b, k) => a.map((x, i) => mez(x, b[i], k));
/** La dirección `d`, corregida para que en el largo `L` se corra justo `x` hacia el costado. */
const conX = ([, y, z], L, x) => { const q = lim(x / L, -0.98, 0.98); const h = Math.hypot(y, z) || 1; const r = Math.sqrt(1 - q * q) / h; return [q, y * r, z * r]; };
/** Hasta dónde llega la mano para arriba (`s` 1) o para abajo (-1), con el brazo estirado y la mano en `x` y `z`. */
const llega = (m, p, x, z, s = 1, f = 0.99) => { let y = p.pel[1] + s * m.brazo; for (let i = 0; i < 5; i++) { const h = m.hombro(p, 1, [x, y, z]); y = h[1] + s * Math.sqrt(Math.max(0.01, (m.brazo * f) ** 2 - (x - h[0]) ** 2 - (z - h[2]) ** 2)); } return y; };
/** Un pie que apoya en la bola del pie, con el talón levantado `g` radianes. `z` es donde apoya. */
const enBola = (m, x, y, z, g, abre = 0.05) => { const [c, s] = [Math.cos(g), Math.sin(g)]; return { pie: [x, y + s * m.planta, z - c * m.planta], suela: [0, c, s], punta: [abre * Math.sign(x), -s, c], dedos: Math.max(0, g) }; };
/** Lo que se lleva en cada mano, con el mango como lo agarra la mano. */
const enLasManos = (r) => r.manos.map((h, i) => [...h, { eje: r.mangos[i] }]);
/** Dónde se apoya una barra o un rodillo de radio `r` en el pliegue de la cadera, con el tobillo en `tob`. */
const pliegue = (m, pel, inc, tob, r) => { const ro = cruce(pel, m.muslo, tob, m.canilla, 1); const [ty, tz] = [(ro[0] - pel[0]) / m.muslo, (ro[1] - pel[1]) / m.muslo]; const f = [-Math.sin(inc), Math.cos(inc)]; const g = [tz, -ty]; const n = [f[0] + g[0], f[1] + g[1]]; const l = Math.hypot(...n); const d = (m.pubis * 0.92 + r) / Math.max(0.62, l / 2); return [pel[0] + (n[0] / l) * d, pel[1] + (n[1] / l) * d]; };
/** El pupitre donde se apoyan los brazos: su centro, cuánto baja, y dónde va el codo a lo largo (desde el centro). */
const PUPITRE = { c: [0.775, 0.155], a: 0.82, g: 0.085, d: 0.38, codo: -0.095 };
/** Quien se sienta con los brazos en el pupitre: el pecho contra el borde, los codos sobre la almohadilla. */
const enPupitre = (m, asiento, baja = 0) => {
  const { c, a, g, codo } = PUPITRE; const n = [Math.cos(a), Math.sin(a)]; const d = [-Math.sin(a), Math.cos(a)]; const co = [0, 1].map((i) => c[i] + n[i] * (g / 2 + 0.03) + d[i] * (codo + baja)); const f = lim((0.46 - m.hs) / 0.035); const hum = [0, mez(-0.7, -0.62, f), mez(0.714, 0.785, f)]; const y = asiento + m.atras + 0.004; let [cy, cz, pel, inc] = [0, 0]; const p = {};
  for (let i = 0; i < 5; i++) { const S = [co[0] - hum[1] * m.humero - cy, co[1] - hum[2] * m.humero - cz]; inc = Math.acos(lim((S[0] - y) / m.hs, 0.8, 0.995)); pel = [0, y, S[1] - Math.sin(inc) * m.hs - Math.cos(inc) * m.hz]; Object.assign(p, { pel, inc, libre: true, adelanta: 0.3 }); const h = m.hombro(p, 1, [m.hx, ...co]); const q = enTronco([y, pel[2]], inc, m.hs, m.hz); [cy, cz] = [h[1] - q[0], h[2] - q[1]]; }
  return { p, hum };
};
/** Los pies de quien se sienta alto: si la pierna no alcanza, apoya la punta y levanta el talón, y el muslo no se clava en el borde del asiento. */
const pieAlto = (m, x, z, cadera, baja = 0.125) => { const g = Math.asin(lim(cadera - baja - m.canilla * 0.97 - m.tob, 0, 0.075) / m.planta); const F = enBola(m, x, 0, z + m.planta, g, 0.35); return { pies: [[-F.pie[0], F.pie[1], F.pie[2]], F.pie], suela: F.suela, punta: F.punta, dedos: [F.dedos, F.dedos] }; };
/** Sentado con la espalda en un respaldo recostado `inc`, cuya cara arranca en `z` a la altura `y`: apoyan la cola y los omóplatos. */
const sentado = (m, asiento, y, z, inc) => { const h = asiento + m.atras; const t = (h - y - Math.sin(inc) * m.tumba) / Math.cos(inc); return { pel: [0, h, z + Math.cos(inc) * m.tumba - Math.sin(inc) * t], inc: -inc - m.cae, libre: true }; };
/** Boca arriba en algo plano que está a la altura `y`, con la cadera en `z`. */
const acostado = (m, y, z) => ({ pel: [0, y + m.tumba, z], inc: -PI / 2 - m.cae, libre: true });
/** Los brazos cruzados sobre el pecho, cada mano cerca del hombro contrario. */
const cruzados = (m, p) => { /* medido en su propio pecho: la mano derecha descansa en el pectoral izquierdo y la izquierda pasa por encima; los codos, contra las costillas */ const en = (a, l, h) => m.enPecho(p, [m.hx * a, m.hs * l, m.pectoral + h]); const o = en(0, 0, 0); const mira = (a) => en(a / m.hx, 0, 1).map((v, i) => v - o[i]); return { manos: [en(0.5, 0.82, 0.006), en(-0.52, 0.65, 0.018)], codosEn: [en(-1.65, 0.43, -0.03), en(1.65, 0.45, -0.015)], mano: 'abierta', dorsos: [mira(0.29), mira(-0.6)] }; };
/**
 * Quien levanta una barra del piso: con la barra en [y, z], los brazos estirados y la pierna de largo `D`, dónde queda la cadera y
 * cuánto se inclina la espalda. `lleva` es cuánto pasa el hombro por delante de la barra.
 */
const conBarra = (m, { x, y, z, tobillo, D, lleva }) => {
  let [cy, cz, hx] = [0, 0, m.hx]; let pel; let inc = 0.5; const R = Math.hypot(m.hs, m.hz);
  for (let i = 0; i < 5; i++) { const N = [y + Math.sqrt((m.brazo * 0.992) ** 2 - (x - hx) ** 2 - lleva ** 2) - cy, z + lleva - cz]; pel = cruce(tobillo, D, N, R, -1); inc = Math.atan2(N[1] - pel[1], N[0] - pel[0]) - Math.atan2(m.hz, m.hs); const h = m.hombro({ pel: [0, ...pel], inc, libre: true }, 1, [x, y, z]); const n = enTronco(pel, inc, m.hs, m.hz); [hx, cy, cz] = [h[0], h[1] - n[0], h[2] - n[1]]; }
  return { pel: [0, ...pel], inc };
};

EQ3.rack = {
  arma(p) {
    const f = p.f; const [X, Z0, Z1, A] = [0.6, -0.6, 0.5, 2.3];
    for (const x of [-X, X]) {
      for (const z of [Z0, Z1]) { f.viga('calado', [[x, 0.088, z], [x, A, z]], 0.075, 0.075, { up: [0, 0, 1], r: 0.009 }); f.bloque('marco', 0.13, 0.01, 0.15, en(x, 0.093, z), { r: 0.002 }); for (const s of [-1, 1]) H.bulon(f, [x, 0.098, z + s * 0.058], [0, 1, 0], 0.008); }
      H.larguero(f, x, -0.82, 0.82, { h: 0.072, w: 0.075 });
      f.viga('marco', [[x, A - 0.0375, Z0 + 0.0375], [x, A - 0.0375, Z1 - 0.0375]], 0.075, 0.075);
      for (const [z, s] of [[Z0, 1], [Z1, -1]]) H.cartela(f, 0.13, en(x, A - 0.075, z + s * 0.0375, 0, (-s * PI) / 2, -PI / 2));
      // Los apoyos de seguridad y los ganchos de la barra.
      const xi = x - Math.sign(x) * 0.052;
      f.eje('acero', [xi, 0.62, Z0], [xi, 0.62, Z1 + 0.06], 0.022, { lados: 18 }); for (const z of [Z0, Z1]) { f.bloque('marco', 0.012, 0.09, 0.09, en(xi - Math.sign(x) * 0.006, 0.62, z), { r: 0.004 }); }
      f.eje('acento', [xi, 0.62, Z1 + 0.058], [xi, 0.62, Z1 + 0.07], 0.027, { lados: 18 });
      f.chapa('marco', [[-0.05, 0], [0.095, 0], [0.095, 0.075], [0.08, 0.08], [0.07, 0.03], [0.03, 0.02], [0.0, 0.03], [0, 0.16], [-0.05, 0.16]], 0.05, en(x, 1.3, Z1 + 0.05, 0, -PI / 2), { r: [0, 0.012, 0, 0, 0.012, 0, 0.012, 0, 0], canto: 0.005 }); f.bloque('acento', 0.052, 0.006, 0.05, en(x, 1.325, Z1 + 0.1), { r: 0.002 });
      // Discos guardados atrás.
      for (const [y, l] of [[0.42, [20, 20]], [0.98, [20, 10]], [1.5, [10, 5]]]) { H.porta(f, [x, y, Z0 - 0.036], [0, 0, -1], 0.19); H.carga(f, l, [x, y, Z0 - 0.052], [0, 0, -1], { lados: 32 }); }
    }
    f.viga('marco', [[-X + 0.0375, A - 0.0375, Z0], [X - 0.0375, A - 0.0375, Z0]], 0.075, 0.075); f.viga('marco', [[-X, 0.3, Z0 + 0.0], [X, 0.3, Z0 + 0.0]], 0.06, 0.06);
    // La barra de dominadas, con agarres a tres anchos.
    f.eje('acero', [-X, A - 0.05, Z1], [X, A - 0.05, Z1], 0.0165, { lados: 18 }); for (const s of [-1, 1]) { f.tubo('acero', [[s * 0.12, A - 0.05, Z1], [s * 0.12, A - 0.05, Z1 + 0.16]], 0.015); f.tubo('acero', [[s * 0.42, A - 0.05, Z1], [s * 0.47, A - 0.05, Z1 + 0.17]], 0.015); H.agarre(f, [s * 0.12, A - 0.05, Z1 + 0.04], [s * 0.12, A - 0.05, Z1 + 0.16]); H.agarre(f, [s * 0.432, A - 0.05, Z1 + 0.04], [s * 0.47, A - 0.05, Z1 + 0.17]); }
    f.chapa('panel', [[-0.44, -0.085], [0.44, -0.085], [0.44, 0.085], [-0.44, 0.085]], 0.012, en(0, A - 0.16, Z0 + 0.044), { r: 0.03 }); f.letra('gim', 0.72, 0.103, en(0, A - 0.16, Z0 + 0.0512));
    f.viga('luz', [[-0.4, A - 0.258, Z0 + 0.045], [0.4, A - 0.258, Z0 + 0.045]], 0.008, 0.005, { r: 0.001 });
    H.barra(p.parte('barra'), { y: 1.352, z: Z1 + 0.09, discos: [20, 10] });
  },
  gestos: [
    { n: 'Sentadilla trasera con barra', quien: 'hombre', ve: [2.7, 1.25, 2.3], ritmo: [2, 0.35, 1.3, 0.5], fuerza: 'vuelta', pose(k, t, m) {
      // La barra baja derecho, siempre sobre el medio del pie; abajo el muslo queda paralelo al piso.
      const zt = -0.13; const inc = mez(0.08, 0.66, k); const y = mez(m.pie, m.tob + m.canilla * 0.86 + 0.015, k); const [a, h] = [m.hs + 0.05, -m.espalda * 0.9 - 0.012]; const bz = zt + m.planta * 0.5; const by = y + Math.cos(inc) * a - Math.sin(inc) * h;
      return { pel: [0, y, bz - Math.sin(inc) * a - Math.cos(inc) * h], inc, cab: 0.45, manos: par(m.hx + 0.2, by, bz), pies: PISO(m.cx + 0.07, zt), punta: [0.36, 0, 1], rod: [0.4, 0.1, 1], antebrazo: [0.06, 1, mez(0.2, 0.42, k)], piezas: { barra: corre(0, by - 1.352, bz - 0.59) } };
    } },
    { n: 'Press de hombros con barra', quien: 'hombre', ve: [2.6, 1.6, 2.4], ritmo: [1.2, 0.3, 1.8, 0.4], fuerza: 'ida', pose(k, t, m) {
      // Sube pegada a la cara y, recién cuando pasa la cabeza, se acomoda sobre el centro del cuerpo.
      const p = { pel: [0, m.pie, -0.08], inc: mez(-0.07, 0, k), pies: PISO(0.15, -0.08) }; const w = m.hx + 0.09; const S = enTronco([m.pie, -0.08], p.inc, m.hs, m.hz); const alto = llega(m, p, w, S[1] - 0.02); const y = mez(S[0] + 0.125, alto, k); const pasa = S[0] + m.coronilla + 0.03; const atras = suave((y - pasa) / (alto - pasa)); const z = mez(S[1] + m.cara + 0.034, S[1] - 0.02, atras);
      return { ...p, cab: 0, cabeza: -0.16 * (1 - atras), manos: par(w, y, z), punta: [0.2, 0, 1], antebrazo: [0, 1, mez(-0.12, 0, k)], piezas: { barra: corre(0, y - 1.352, z - 0.59) } };
    } },
  ],
};

EQ3['press-banca'] = {
  arma(p) {
    const f = p.f; const z0 = -0.74;
    H.larguero(f, 0, z0 - 0.02, 0.5, { h: 0.06, w: 0.08 }); H.pie(f, 0.46, 0.56); H.pie(f, z0, 1.28, { d: 0.09 });
    f.viga('marco', [[0, 0.05, 0.36], [0, 0.34, 0.36]], 0.07, 0.07, { up: [0, 0, 1] }); f.viga('marco', [[0, 0.05, z0 + 0.12], [0, 0.34, z0 + 0.12]], 0.07, 0.07, { up: [0, 0, 1] }); f.viga('marco', [[0, 0.355, z0 + 0.02], [0, 0.355, 0.42]], 0.07, 0.05);
    f.cojin('tapiz', 0.3, 0.085, 1.22, en(0, 0.4175, -0.2), { r: 0.05 });
    for (const s of [-1, 1]) {
      f.viga('marco', [[s * 0.55, 0.07, z0], [s * 0.55, 1.12, z0]], 0.08, 0.1, { up: [0, 0, 1], r: 0.016 }); f.bloque('goma', 0.084, 0.014, 0.104, en(s * 0.55, 1.125, z0), { r: 0.005 });
      for (const y of [0.86, 0.96, 1.06]) { f.chapa('marco', [[0, -0.03], [0.09, -0.03], [0.105, 0.045], [0.09, 0.05], [0.075, 0.0], [0.03, -0.004], [0, 0.02]], 0.03, en(s * 0.55, y, z0 + 0.05, 0, -PI / 2), { r: 0.006, canto: 0.004 }); f.bloque('acento', 0.031, 0.005, 0.045, en(s * 0.55, y - 0.0015, z0 + 0.102), { r: 0.0015 }); }
      H.cartela(f, 0.16, en(s * 0.51, 0.074, z0, 0, s > 0 ? PI : 0));
      for (const y of [0.3, 0.62]) { H.porta(f, [s * 0.592, y, z0], [s, 0, 0], 0.17); H.carga(f, y < 0.5 ? [20, 20] : [10, 5], [s * 0.606, y, z0], [s, 0, 0], { lados: 32 }); }
    }
    f.viga('marco', [[-0.51, 0.24, z0], [0.51, 0.24, z0]], 0.06, 0.06); f.letra('gim', 0.42, 0.06, en(0, 0.24, z0 - 0.0312, 0, PI));
    H.plataforma(f, 0.5, 0.26, en(0, 0.16, z0 - 0.12)); for (const s of [-1, 1]) f.viga('marco', [[s * 0.2, 0.05, z0 - 0.05], [s * 0.2, 0.15, z0 - 0.14]], 0.04, 0.04);
    H.barra(p.parte('barra'), { y: 0.976, z: z0 + 0.1, discos: [20, 10] });
  },
  gestos: [{ n: 'Press de banca plano con barra', quien: 'hombre', ve: [2.4, 1.55, 2], ritmo: [1.7, 0.3, 1.1, 0.4], fuerza: 'vuelta', pose(k, t, m) {
    // Omóplatos juntos; la barra baja a la parte baja del pecho y sube un poco hacia atrás, hasta quedar sobre los hombros.
    const pz = 0.13; const w = m.hx + 0.17; const p = { ...acostado(m, 0.46, pz), adelanta: -0.12 }; const zh = pz - m.hs; const alto = llega(m, p, w, zh + 0.01); const y = mez(alto, enTronco(p.pel.slice(1), p.inc, m.hs - 0.115, m.torax + 0.016)[0], k); const z = mez(zh + 0.01, zh + 0.115, k ** 1.2);
    return { ...p, cab: 1, manos: par(w, y, z), pies: par(0.37, 0, pz + m.muslo * 0.66), rod: [0.5, 1, 0.6], punta: [0.3, 0, 1], antebrazo: [0.05, 1, 0], piezas: { barra: corre(0, y - 0.976, z + 0.64) } };
  } }],
};

EQ3.plataforma = {
  arma(p) {
    const f = p.f;
    f.bloque('madera', 1.2, 0.038, 2.36, en(0, 0.02, 0), { r: 0.003, div: 0.4 }); for (const s of [-1, 1]) f.bloque('goma', 0.56, 0.042, 2.36, en(s * 0.885, 0.021, 0), { r: 0.004, div: 0.3 });
    for (const s of [-1, 1]) { f.viga('marco', [[s * 1.18, 0.022, -1.2], [s * 1.18, 0.022, 1.2]], 0.04, 0.044); f.viga('marco', [[-1.2, 0.022, s * 1.19], [1.2, 0.022, s * 1.19]], 0.04, 0.044); }
    f.letra('be-color', 0.46, 0.46, en(0, 0.0395, 0.55, -PI / 2)); f.letra('gim-oscuro', 0.8, 0.115, en(0, 0.0395, 0.93, -PI / 2));
    H.barra(p.parte('barra'), { y: 0.268, z: 0.02, discos: [20, 10], goma: true });
  },
  gestos: [
    { n: 'Peso muerto convencional', quien: 'hombre', ve: [2.6, 1.2, 2.2], ritmo: [1.4, 0.4, 1.7, 0.5], fuerza: 'ida', pose(k, t, m) {
      // Primero empujan las piernas, con la espalda quieta; cuando la barra pasa la rodilla, la cadera va hacia adelante.
      const s = 0.042; const zt = 0.002 - m.planta * 0.68; const tobillo = [s + m.tob, zt]; const x = m.hx + 0.075; const u = suave((k - 0.4) / 0.6); const arriba = s + m.tob + m.pierna * 0.99 + m.hs + 0.006; const p1 = { pel: [0, arriba - m.hs, zt], inc: 0, libre: true }; const zt1 = zt + m.fMuslo + 0.02; const by = mez(0.268, llega(m, p1, x, zt1, -1), k); let bz = mez(0.02, zt1, u);
      /* Las piernas estiran desde el arranque, al ritmo de la barra; y la barra sube pegada a la canilla, por delante. */
      const D = mez(pierna(m, 1.66), m.pierna * 0.99, Math.sin((PI / 2) * lim(k / 0.62))); const pone = () => conBarra(m, { x, y: by, z: bz, tobillo, D, lleva: mez(0.035, m.hz - m.fMuslo - 0.02, u) }); let r = pone();
      for (let i = 0; i < 2; i++) { const ro = cruce([r.pel[1], r.pel[2]], m.muslo, tobillo, m.canilla, 1); if (by > ro[0]) break; bz = Math.max(bz, zt + ((ro[1] - zt) * (by - tobillo[0])) / (ro[0] - tobillo[0]) + m.fCanilla * 1.12 + 0.014); r = pone(); }
      return { ...r, libre: true, cab: 0.72, manos: par(x, by, bz), pies: par(m.cx + 0.01, s, zt), punta: [0.16, 0, 1], rod: [0.2, 0, 1], codo: [1, 0, -0.35], piezas: { barra: corre(0, by - 0.268, bz - 0.02) } };
    } },
    { n: 'Peso muerto rumano con barra', quien: 'mujer', ve: [2.8, 1.15, 0.6], ritmo: [1.8, 0.3, 1.2, 0.4], fuerza: 'vuelta', pose(k, t, m) {
      // Rodillas apenas dobladas y quietas: la que viaja es la cadera, hacia atrás, y la barra baja rozando las piernas.
      const s = 0.042; const zt = -0.06; const x = m.hx + 0.06; const u = suave(k * 1.1); const p0 = { pel: [0, s + m.tob + pierna(m, 0.16) - 0.002, zt - 0.02], inc: 0, libre: true }; const z0 = zt - 0.02 + m.fMuslo + 0.02; const by = mez(llega(m, p0, x, z0, -1), s + m.tob + m.canilla * 0.78, k); const bz = mez(z0, zt + m.fCanilla + 0.062, u);
      const r = conBarra(m, { x, y: by, z: bz, tobillo: [s + m.tob, zt], D: pierna(m, mez(0.16, 0.5, u)), lleva: mez(m.hz - m.fMuslo - 0.02, 0.05, u) });
      return { ...r, libre: true, cab: 0.8, manos: par(x, by, bz), pies: par(m.cx, s, zt), punta: [0.12, 0, 1], rod: [0.1, 0, 1], codo: [1, 0, -0.35], piezas: { barra: corre(0, by - 0.268, bz - 0.02) } };
    } },
  ],
};

const bancoPlano = (f, z0 = 0) => {
  f.cojin('tapiz', 0.29, 0.085, 1.18, en(0, 0.4175, z0)); f.viga('marco', [[0, 0.355, z0 - 0.52], [0, 0.355, z0 + 0.52]], 0.07, 0.05);
  for (const s of [-1, 1]) { f.viga('marco', [[0, 0.33, z0 + s * 0.4], [0, 0.05, z0 + s * 0.46]], 0.06, 0.07, { up: [0, 0, 1] }); H.pie(f, z0 + s * 0.46, 0.56, { h: 0.05, d: 0.07 }); }
};
EQ3.banco = {
  arma(p) { bancoPlano(p.f); H.cartela(p.f, 0.12, en(0, 0.33, 0.37, 0, -PI / 2, PI)); H.cartela(p.f, 0.12, en(0, 0.33, -0.37, 0, PI / 2, PI)); p.f.letra('be', 0.045, 0.045, en(0.0355, 0.355, 0.2, 0, PI / 2)); },
  gestos: [
    { n: 'Press de banca con mancuernas', quien: 'mujer', ve: [2.1, 1.5, 1.9], ritmo: [1.7, 0.3, 1.1, 0.4], fuerza: 'vuelta', cosas: ['mancuerna-14', 'mancuerna-14'], pose(k, t, m) {
      const p = { ...acostado(m, 0.46, 0.32), adelanta: -0.1 }; const a = mez(1.45, -0.28, k); const r = m.brazos(p, [Math.cos(a) * 0.86, Math.sin(a), Math.cos(a) * 0.52], [mez(-0.1, 0, k), 1, 0], [0.35, 0, -1]);
      return { ...p, ...r, cab: 1, pies: par(0.27, 0, 0.32 + m.muslo * 0.86), rod: [0.3, 1, 0.7], punta: [0.25, 0, 1], cosas: enLasManos(r) };
    } },
    { n: 'Remo con mancuerna a un brazo', quien: 'hombre', ve: [2.2, 1.3, 1.5], ritmo: [1.1, 0.35, 1.5, 0.4], fuerza: 'ida', cosas: ['mancuerna-24'], pose(k, t, m) {
      // Mano y rodilla derechas en el banco; la espalda queda larga y pareja, y el codo sube hacia la cadera.
      const y = Math.min(0.512 + m.muslo * 0.985, m.tob + Math.sqrt((m.pierna * 0.996) ** 2 - 0.0085)); const ro = Math.sqrt(m.muslo ** 2 - (y - 0.512) ** 2) * 0.98; const z = -0.3; const hombro = 0.495 + (m.humero + m.radio) * 0.985; const inc = Math.acos(lim((hombro - y) / m.hs, 0.05, 0.6)); const p = { pel: [m.cx - 0.02, y, z], inc, libre: true, torsion: mez(-0.03, 0.05, k) }; const a = mez(-1.5, 0.3, k); const r = m.brazos(p, [mez(0.05, 0.5, suave(k * 1.5)), Math.sin(a), -Math.cos(a) * 0.95 + mez(0.12, 0, k)], [0.06, -1, mez(0.2, 0.06, k)], [1, 0, 0]); const zh = z + Math.sin(inc) * m.hs;
      return { ...p, cab: 0.88, manos: [[-m.hx + m.cx - 0.02, 0.46, zh + 0.035], r.manos[1]], mano: ['apoyada', 'puño'], codosEn: [[-m.hx - 0.02, 0.8, zh - 0.12], r.codosEn[1]], dorsos: [null, r.dorsos[1]], tobillos: [[-0.02, 0.52, z + ro - m.canilla * 0.99], null], pies: [null, [m.cx * 2 + 0.07, 0, z - 0.02]], suelas: [[0, -1, 0], [0, 1, 0]], puntas: [[0, -0.05, -1], [0.14, 0, 1]], rods: [[0, -1, 0.3], [0.15, 0, 1]], cosas: [enLasManos(r)[1]] };
    } },
  ],
};

/** El banco regulable: el respaldo gira sobre su bisagra. */
EQ3['banco-reg'] = {
  arma(p) {
    const f = p.f; H.larguero(f, 0, -0.62, 0.52, { h: 0.055, w: 0.07 }); H.pie(f, -0.62, 0.52, { h: 0.05, d: 0.07 }); H.pie(f, 0.5, 0.42, { h: 0.05, d: 0.07 });
    f.viga('marco', [[0, 0.05, 0.42], [0, 0.35, 0.34]], 0.06, 0.07, { up: [0, 0, 1] }); f.cojin('tapiz', 0.3, 0.08, 0.34, en(0, 0.425, 0.32, -0.1)); f.viga('marco', [[0, 0.36, 0.45], [0, 0.35, 0.12]], 0.06, 0.05);
    for (const s of [-1, 1]) f.chapa('marco', [[-0.16, -0.05], [0.1, -0.05], [0.1, 0.04], [-0.05, 0.05], [-0.16, 0.0]], 0.008, en(s * 0.036, 0.35, 0.13, 0, -PI / 2), { r: 0.02 });
    H.cubo(f, [0, 0.35, 0.115], [1, 0, 0], 0.03, 0.1);
    // La escalera de posiciones.
    for (const s of [-1, 1]) f.chapa('marco', [[0, 0], [0.42, 0], [0.42, 0.02], [0.02, 0.09], [0, 0.09]], 0.008, en(s * 0.03, 0.068, -0.05, 0, PI / 2), { r: 0.006 }); for (let i = 0; i < 6; i++) f.eje('acero', [-0.034, 0.142 - i * 0.012, -0.09 - i * 0.06], [0.034, 0.142 - i * 0.012, -0.09 - i * 0.06], 0.006, { lados: 10 });
    for (const s of [-1, 1]) { f.eje('goma', [s * 0.2, 0.035, -0.66], [s * 0.232, 0.035, -0.66], 0.035, { lados: 20 }); }
    const b = p.parte('respaldo'); const inc = 0.62; const X = H.respaldo(b, { y: 0.46, z: 0.13, alto: 0.84, w: 0.3, g: 0.08, inc: PI / 2 - inc * 1.0 - 0.0 });
    b.viga('marco', [[0, 0.36, 0.1], [0, 0.36 + Math.sin(inc) * 0.62, 0.1 - Math.cos(inc) * 0.62]], 0.06, 0.05); b.tubo('acero', [[0, 0.36 + Math.sin(inc) * 0.42, 0.1 - Math.cos(inc) * 0.42], [0, 0.12, -0.28]], 0.017); b.torno('acento', [[0, 0], [0.018, 0], [0.022, 0.006], [0.022, 0.014], [0.014, 0.024], [0, 0.026]], entre([0.03, 0.42, 0.02], [0.2, 0.42, 0.02]), 16); p.dato.X = X;
  },
  gestos: [
    { n: 'Press inclinado con mancuernas', quien: 'hombre', ve: [2.1, 1.5, 1.9], ritmo: [1.7, 0.3, 1.1, 0.4], fuerza: 'vuelta', cosas: ['mancuerna-24', 'mancuerna-24'], pose(k, t, m) {
      const p = { ...sentado(m, 0.465, 0.46, 0.13, PI / 2 - 0.62), adelanta: -0.08 }; const a = mez(1.42, -0.42, k); const r = m.brazos(p, [Math.cos(a) * 0.9, Math.sin(a), Math.cos(a) * 0.3 + 0.06], [mez(-0.1, 0, k), 1, 0], [0.3, 0, -1]);
      return { ...p, ...r, cab: 0.92, pies: par(0.26, 0, p.pel[2] + m.muslo * 0.94), rod: [0.3, 1, 0.8], punta: [0.25, 0, 1], cosas: enLasManos(r) };
    } },
  ],
};

EQ3['banco-dec'] = {
  arma(p) {
    const f = p.f; const inc = 0.3; const X = en(0, 0.56, -0.06, -inc);
    f.cojin('tapiz', 0.32, 0.08, 1.12, X); f.viga('marco', [[0, 0.657, 0.48], [0, 0.335, -0.56]], 0.07, 0.05);
    f.viga('marco', [[0, 0.05, 0.56], [0, 0.78, 0.5]], 0.07, 0.07, { up: [0, 0, 1] }); f.viga('marco', [[0, 0.05, -0.62], [0, 0.36, -0.5]], 0.07, 0.07, { up: [0, 0, 1] }); H.larguero(f, 0, -0.66, 0.6, { h: 0.055, w: 0.07 }); H.pie(f, 0.58, 0.6); H.pie(f, -0.64, 0.5);
    H.rodillo(f, [-0.24, 0.8, 0.5], [0.24, 0.8, 0.5], 0.052); f.tubo('marco', [[0, 0.77, 0.5], [0, 0.72, 0.72], [0, 0.5, 0.8]], 0.022, { curva: 0.07 }); H.rodillo(f, [-0.24, 0.5, 0.8], [0.24, 0.5, 0.8], 0.052);
  },
  gestos: [{ n: 'Abdominales en banco inclinado', quien: 'hombre', ve: [2.3, 1.35, 1.2], ritmo: [1.3, 0.3, 1.6, 0.3], fuerza: 'ida', pose(k, t, m) {
    // La rodilla pasa por encima del rodillo de arriba y el empeine queda trabado bajo el de abajo; la cola no se mueve del banco.
    const a = 0.3; const [n, d] = [[Math.cos(a), -Math.sin(a)], [Math.sin(a), Math.cos(a)]]; const ro = [0.8 + 0.11, 0.5 + 0.072]; const g = Math.atan2(0.8 - ro[1], ro[0] - 0.5) - Math.asin((0.094 + (m.tob - 0.081) * 1.55) / Math.hypot(0.8 - ro[1], ro[0] - 0.5)); const c = [-Math.cos(g), Math.sin(g)]; const to = [ro[0] + c[0] * m.canilla, ro[1] + c[1] * m.canilla];
    const b = [0, 1].map((i) => [0.598, -0.072][i] + n[i] * (m.cola - 0.003) - ro[i]); const bd = b[0] * d[0] + b[1] * d[1]; const l = -bd - Math.sqrt(Math.max(0, bd * bd - (b[0] ** 2 + b[1] ** 2 - m.muslo ** 2))); const pel = [0, ro[0] + b[0] + d[0] * l, ro[1] + b[1] + d[1] * l]; const p = { pel, libre: true, inc: mez(-(PI / 2 + a) + 0.1, -0.78, k), curva: mez(0.06, 0.72, k) };
    return { ...p, cab: mez(0.95, 0.9, k), ...cruzados(m, p), pies: par(0.12, 0, 0), tobillos: par(0.12, ...to), suela: [0, -c[0], -c[1]], punta: [0, c[1], -c[0]], rod: [0.06, 1, 0.3] };
  } }],
};

EQ3.mancuernero = {
  arma(p) {
    const f = p.f; const filas = [[0.27, 0.13, [28, 30, 32, 34, 36, 40], 0.186], [0.58, 0.01, [16, 18, 20, 22, 24, 26], 0.176], [0.89, -0.11, [2, 4, 6, 8, 10, 12, 14], 0.152]];
    for (const s of [-1, 1]) { f.viga('marco', [[s * 1.14, 0.05, 0.27], [s * 1.14, 1.02, -0.2]], 0.06, 0.11, { up: [0, 0, 1], r: 0.018 }); H.larguero(f, s * 1.14, -0.32, 0.34, { h: 0.055, w: 0.07 }); f.bloque('goma', 0.066, 0.016, 0.12, en(s * 1.14, 1.03, -0.205, 0.45), { r: 0.006 }); }
    f.viga('marco', [[-1.12, 0.12, -0.2], [1.12, 0.12, -0.2]], 0.05, 0.05);
    for (const [y, z, l, paso] of filas) {
      const X = en(0, y, z, 0.3);
      const b = f.cuantos;
      for (const q of [-0.115, 0.115]) f.viga('marco', [[-1.12, 0, q], [1.12, 0, q]], 0.045, 0.05); f.viga('luz', [[-1.05, -0.004, 0.1405], [1.05, -0.004, 0.1405]], 0.005, 0.006, { r: 0.001 });
      const n = l.length * 2; const x0 = -((n - 1) * paso) / 2;
      for (let i = 0; i < n; i++) { const kg = l[Math.floor(i / 2)]; const x = x0 + i * paso; const R = 0.038 + 0.00806 * Math.sqrt(kg); for (const q of [-0.115, 0.115]) f.bloque('goma', paso * 0.8, 0.02, 0.07, en(x, 0.034, q), { r: 0.006 }); H.mancuerna(f, kg, en(x, 0.044 + R * 0.93, 0, PI / 2), { lados: 14, letras: true }); }
      f.lleva(b, X);
    }
    f.chapa('panel', [[-0.42, -0.06], [0.42, -0.06], [0.42, 0.06], [-0.42, 0.06]], 0.01, en(0, 1.12, -0.24, -0.12), { r: 0.025 }); f.letra('gim', 0.7, 0.1, en(0, 1.12, -0.2345, -0.12)); for (const s of [-1, 1]) f.viga('marco', [[s * 0.3, 0.9, -0.23], [s * 0.3, 1.12, -0.247]], 0.03, 0.012);
  },
  gestos: [
    { n: 'Curl de bíceps con mancuernas', quien: 'hombre', lugar: [0, 0.95], ve: [1.9, 1.35, 2.2], ritmo: [1.2, 0.3, 1.7, 0.4], fuerza: 'ida', cosas: ['mancuerna-14', 'mancuerna-14'], pose(k, t, m) {
      // El brazo no se mueve: solo se dobla el codo, con la palma hacia adelante.
      const p = { pel: [0, m.pie, 0], inc: 0.01, pies: PISO(0.13) }; const a = mez(0.16, 2.3, k); const r = m.brazos(p, [0.24, -1, mez(0.02, 0.08, k)], [mez(0.2, 0.1, k), -Math.cos(a), Math.sin(a)], [0, -Math.sin(a), -Math.cos(a)]);
      return { ...p, ...r, punta: [0.16, 0, 1], cosas: enLasManos(r) };
    } },
    { n: 'Elevaciones laterales con mancuernas', quien: 'mujer', lugar: [0, 0.95], ve: [1.7, 1.4, 2.4], ritmo: [1.2, 0.35, 1.7, 0.4], fuerza: 'ida', cosas: ['mancuerna-6', 'mancuerna-6'], pose(k, t, m) {
      // Hacia el costado y un poco adelante, con los codos apenas doblados, hasta la altura de los hombros.
      const p = { pel: [0, m.pie, 0], inc: 0.05, pies: PISO(0.13) }; const a = mez(0.3, 1.5, k); const r = m.brazos(p, [Math.sin(a), -Math.cos(a), 0.2], [Math.sin(a - 0.04), -Math.cos(a - 0.04), mez(0.24, 0.42, k)], [Math.cos(a), Math.sin(a), 0]);
      return { ...p, ...r, punta: [0.16, 0, 1], cosas: enLasManos(r) };
    } },
    { n: 'Press de hombros con mancuernas', quien: 'mujer', lugar: [0, 0.95], ve: [2.1, 2.05, 2], ritmo: [1.2, 0.3, 1.7, 0.4], fuerza: 'ida', cosas: ['mancuerna-8', 'mancuerna-8', 'banco-alto'], pose(k, t, m) {
      const p = sentado(m, 0.46, 0.5, -0.17, 0.14); const a = mez(-0.72, 1.32, k); const r = m.brazos(p, [Math.cos(a), Math.sin(a), Math.cos(a) * 0.36], [mez(0.02, -0.12, k), 1, 0], [0.12, 0, -1]);
      return { ...p, ...r, cab: 0.2, pies: par(0.24, 0, p.pel[2] + m.muslo * 0.98), rod: [0.35, 1, 0.6], punta: [0.25, 0, 1], cosas: [...enLasManos(r), [0, 0, 0]] };
    } },
    { n: 'Peso muerto rumano con mancuernas', quien: 'mujer', lugar: [0, 0.95], ve: [2.6, 1.15, 0.9], ritmo: [1.8, 0.3, 1.2, 0.4], fuerza: 'vuelta', cosas: ['mancuerna-16', 'mancuerna-16'], pose(k, t, m) {
      const zt = 0; const x = 0.17; const u = suave(k * 1.1); const p0 = { pel: [0, m.tob + pierna(m, 0.16) - 0.002, zt - 0.02], inc: 0, libre: true }; const z0 = zt - 0.02 + m.fMuslo + 0.082; const by = mez(llega(m, p0, x, z0, -1), m.tob + m.canilla * 0.78, k); const bz = mez(z0, zt + m.fCanilla + 0.125, u);
      const r = conBarra(m, { x, y: by, z: bz, tobillo: [m.tob, zt], D: pierna(m, mez(0.16, 0.5, u)), lleva: mez(m.hz - m.fMuslo - 0.082, 0.02, u) });
      return { ...r, libre: true, cab: 0.8, manos: par(x, by, bz), pies: PISO(m.cx, zt), punta: [0.1, 0, 1], rod: [0.1, 0, 1], codo: [1, 0, -0.35], cosas: par(x, by, bz) };
    } },
    { n: 'Zancadas con mancuernas', quien: 'hombre', lugar: [-0.2, 0.95], mira: PI / 2, ve: [0.8, 2.05, 2.8], ritmo: [1.7, 0.3, 1.4, 0.5], fuerza: 'vuelta', cosas: ['mancuerna-18', 'mancuerna-18'], pose(k, t, m) {
      // A lo largo del mancuernero, para no invadir el paso. Da el paso, baja derecho hasta que las dos rodillas quedan en ángulo recto, y vuelve empujando con el pie de adelante.
      const z1 = 0.24; const y1 = m.tob + m.canilla + 0.012; const g1 = 1.12; const bola = z1 - 0.05 - m.canilla * 0.985 + Math.cos(g1) * m.planta - Math.sin(g1) * m.tob; const z0 = bola - m.planta; const zf = z1 + m.muslo * 0.985; const paso = suave(k / 0.5); const baja = suave((k - 0.3) / 0.7); const z = mez(z0, z1, suave(k / 0.74)); const pisa = -0.42 * Math.sin(PI * lim(k / 0.62)); const at = enBola(m, m.cx, 0, bola, g1 * suave((k - 0.12) / 0.88)); const ad = [mez(z0, zf, paso), 0.1 * Math.sin(PI * paso) - Math.sin(pisa) * m.talon];
      const p = { pel: [0, mez(m.pie, y1, baja), z], libre: true, inc: mez(0.02, 0.08, k) }; for (const [py, pz] of [[at.pie[1] + at.suela[1] * m.tob, at.pie[2] + at.suela[2] * m.tob], [ad[1] + m.tob, ad[0]]]) p.pel[1] = Math.min(p.pel[1], py + Math.sqrt(Math.max(0.01, (m.pierna * 0.99) ** 2 - (z - pz) ** 2)));
      const r = m.brazos(p, [0.36, -1, 0.02], [0.06, -1, 0.06], [1, 0, 0]);
      return { ...p, ...r, cab: 0.3, pies: [[-m.cx, ad[1], ad[0]], at.pie], suelas: [[0, Math.cos(pisa), Math.sin(pisa)], at.suela], puntas: [[-0.04, -Math.sin(pisa), Math.cos(pisa)], at.punta], dedos: [0, at.dedos], rod: [0.05, 0, 1], cosas: enLasManos(r) };
    } },
    { n: 'Sentadilla goblet con mancuerna', quien: 'mujer', lugar: [0, 0.95], ve: [2.3, 1.2, 2], ritmo: [1.8, 0.35, 1.2, 0.5], fuerza: 'vuelta', cosas: ['mancuerna-18'], pose(k, t, m) {
      // La mancuerna parada contra el pecho, sostenida por la pesa de arriba; los codos bajan por adentro de las rodillas.
      const inc = mez(0.02, 0.4, k); const y = mez(m.pie, m.tob + m.canilla * 0.82, k); const z = mez(0, -m.muslo * 0.6, k); const c = enTronco([y, z], inc, m.hs - 0.13, m.torax + 0.082); const h = enTronco(c, inc, 0.075, -0.012); const f = [-Math.sin(inc), Math.cos(inc)];
      return { pel: [0, y, z], inc, cab: 0.4, manos: par(0.052, ...h), mano: 'abierta', dorso: [1, f[0] * 0.25, f[1] * 0.25], pies: PISO(m.cx + 0.08, 0), punta: [0.42, 0, 1], rod: [0.52, 0, 1], antebrazo: [-0.32, 1, 0.12], cosas: [[0, ...c, { eje: [0, Math.cos(inc), Math.sin(inc)] }]] };
    } },
  ],
};

EQ3.kettlebells = {
  arma(p) {
    const f = p.f; for (const s of [-1, 1]) { f.viga('marco', [[s * 0.64, 0.05, 0.16], [s * 0.64, 0.8, -0.12]], 0.055, 0.1, { up: [0, 0, 1], r: 0.016 }); H.larguero(f, s * 0.64, -0.25, 0.25, { h: 0.05, w: 0.065 }); }
    f.viga('marco', [[-0.62, 0.12, -0.14], [0.62, 0.12, -0.14]], 0.045, 0.045);
    [[0.3, 0.06, [16, 20, 24, 24]], [0.68, -0.09, [8, 8, 12, 12, 16]]].forEach(([y, z, l]) => { f.bloque('marco', 1.24, 0.022, 0.3, en(0, y, z), { r: 0.006 }); f.bloque('goma', 1.18, 0.008, 0.26, en(0, y + 0.0145, z), { r: 0.003 }); f.viga('luz', [[-0.56, y, z + 0.151], [0.56, y, z + 0.151]], 0.004, 0.006, { r: 0.001 }); const paso = 1.12 / l.length; l.forEach((kg, i) => UTIL.kettlebell(f, kg, en(-0.56 + paso * (i + 0.5), y + 0.0185, z))); });
  },
  gestos: [{ n: 'Swing con kettlebell', quien: 'mujer', lugar: [0, 0.95], ve: [2.7, 1.2, 1], ritmo: [0.62, 0.05, 0.75, 0.05], fuerza: 'ida', cosas: ['kettlebell-16'], pose(k, t, m) {
    // Es un golpe de cadera: los brazos quedan pegados al cuerpo hasta que la cadera se estira, y recién ahí la pesa flota hasta el pecho.
    const inc = mez(1.05, -0.03, suave(k * 1.25)); const u = suave(k * 1.25); const p = { pel: [0, mez(m.tob + pierna(m, 0.95) * 0.99, m.pie, u), mez(-0.25, 0.01, u)], inc, pies: PISO(m.cx + 0.212) }; const a = mez(-0.28, 1.46, k ** 1.3); const x = 0.045; const S = m.hombro(p, 1, [x, p.pel[1], 0.2]); const L = Math.sqrt((m.brazo * 0.985) ** 2 - (S[0] - x) ** 2); const [hy, hz] = [S[1] - Math.cos(a) * L, S[2] + Math.sin(a) * L];
    return { ...p, cab: 0.55, manos: par(x, hy, hz), punta: [0.4, 0, 1], rod: [0.55, 0, 1], codo: [1, -0.2, -0.5], cosas: [[0, hy, hz, 'brazo', a]] };
  } }],
};

EQ3.barras = {
  arma(p) {
    const f = p.f; for (const s of [-1, 1]) { f.viga('marco', [[s * 0.7, 0.05, -0.3], [s * 0.7, 1.28, -0.3]], 0.06, 0.09, { up: [0, 0, 1], r: 0.016 }); H.larguero(f, s * 0.7, -0.42, 0.3, { h: 0.055, w: 0.07 }); H.cartela(f, 0.16, en(s * 0.7, 0.07, -0.255, 0, -PI / 2)); }
    f.viga('marco', [[-0.68, 1.24, -0.3], [0.68, 1.24, -0.3]], 0.07, 0.07); f.viga('marco', [[-0.68, 0.24, -0.3], [0.68, 0.24, -0.3]], 0.06, 0.06); f.letra('gim', 0.5, 0.071, en(0, 1.24, -0.2645));
    const corta = (y, z, kg, ez) => { if (ez) { const q = [[-0.64, 0], [-0.34, 0], [-0.24, 0.045], [-0.13, -0.015], [0.13, -0.015], [0.24, 0.045], [0.34, 0], [0.64, 0]].map(([x, d]) => [x, y + d * 0.35, z + d]); f.tubo('moleta', q, 0.0135, { curva: 0.02, lados: 12 }); } else f.eje('moleta', [-0.64, y, z], [0.64, y, z], 0.0145, { lados: 14 }); for (const s of [-1, 1]) { const R = 0.055 + kg * 0.0016; f.torno('uretano', [[0.015, 0, 'acero'], [R * 0.4, 0, 'acero'], [R * 0.44, 0.004], [R * 0.92, 0.004], [R, 0.012], [R, 0.05], [R * 0.92, 0.058], [R * 0.7, 0.058, 'acento'], [R * 0.66, 0.0565, 'acento'], [R * 0.6, 0.056], [0, 0.056]], entre([s * 0.52, y, z], [s * 0.9, y, z]), 24); f.letra('kg-' + kg, R, R, en(s * 0.5768, y, z, 0, (s * PI) / 2)); } };
    [[0.46, 30, 0], [0.7, 20, 1], [0.92, 16, 1], [1.12, 10, 0]].forEach(([y, kg, ez]) => { for (const s of [-1, 1]) f.chapa('marco', [[0, -0.02], [0.1, -0.02], [0.115, 0.03], [0.1, 0.034], [0.085, 0], [0.04, -0.002], [0, 0.03]], 0.02, en(s * 0.7, y, -0.255, 0, -PI / 2), { r: 0.005 }); corta(y + 0.013, -0.193, kg, ez); });
    // La barra hexagonal, apoyada, y el landmine al pie.
    f.tubo('acero', [[-0.3, 0.05, 0.02], [0.3, 0.05, 0.02], [0.56, 0.05, 0.28], [0.3, 0.05, 0.54], [-0.3, 0.05, 0.54], [-0.56, 0.05, 0.28], [-0.3, 0.05, 0.02]].map(([x, y, z]) => [x, 0.055, z * 0.8 + 0.02]), 0.0145, { curva: 0.02 });
  },
  gestos: [{ n: 'Curl de bíceps con barra', quien: 'hombre', lugar: [0, 0.85], ve: [1.9, 1.35, 2.2], ritmo: [1.2, 0.3, 1.7, 0.4], fuerza: 'ida', cosas: ['barra-recta'], pose(k, t, m) {
    const p = { pel: [0, m.pie, 0], inc: 0, pies: PISO(0.13) }; const w = m.hx + 0.045; const a0 = Math.asin(lim((m.fMuslo + 0.037 - m.hz) / m.antebrazo)); const a = mez(a0, 2.3, k); const r = m.brazos(p, [0.1, -1, mez(0.0, 0.1, k)], conX([0, -Math.cos(a), Math.sin(a)], m.antebrazo, w - m.hx - m.humero * 0.1), [0, -Math.sin(a), -Math.cos(a)]); const [, y, z] = r.manos[1];
    return { ...p, manos: par(w, y, z), codosEn: r.codosEn, punta: [0.16, 0, 1], palma: true, cosas: [[0, y, z]] };
  } }],
};

EQ3.scott = {
  arma(p) {
    const f = p.f; H.larguero(f, 0, -0.5, 0.5, { h: 0.06, w: 0.08 }); H.pie(f, 0.48, 0.66); H.pie(f, -0.48, 0.5);
    H.asiento(f, { y: 0.57, z: -0.24, w: 0.36, d: 0.32 });
    const Y = en(0, ...PUPITRE.c, PUPITRE.a); f.viga('marco', [[0, 0.06, 0.24], [0, 0.71, 0.14]], 0.08, 0.08, { up: [0, 0, 1] }); f.cojin('tapiz', 0.62, PUPITRE.g, PUPITRE.d, Y, { r: 0.06 }); f.bloque('panel', 0.56, 0.014, 0.27, Y.clone().multiply(en(0, -0.05, 0)), { r: 0.005 });
    for (const s of [-1, 1]) { f.viga('marco', [[s * 0.24, 0.65, 0.23], [s * 0.33, 0.675, 0.34], [s * 0.33, 0.755, 0.515]], 0.03, 0.045, { curva: 0.05 }); f.chapa('marco', [[-0.03, -0.02], [0.05, -0.02], [0.05, 0.05], [0.036, 0.05], [0.03, 0], [-0.01, 0], [-0.016, 0.05], [-0.03, 0.05]], 0.03, en(s * 0.33, 0.762, 0.52, 0, PI / 2), { r: 0.004 }); }
    p.parte('nada');
  },
  gestos: [{ n: 'Curl en banco Scott', quien: 'hombre', ve: [2, 1.35, 1.5], ritmo: [1.2, 0.3, 1.8, 0.3], fuerza: 'ida', cosas: ['barra-corta'], reposo: [[0, 0.776, 0.52]], pose(k, t, m) {
    // Los brazos no se despegan de la almohadilla; arriba, el antebrazo no llega a la vertical, para que el bíceps siga trabajando.
    const { p, hum } = enPupitre(m, 0.57); const w = 0.18; const a = mez(-0.36, 1.2, k); const dor = [0, -Math.cos(a), Math.sin(a)]; const r = m.brazos(p, hum, conX([0, Math.sin(a), Math.cos(a)], m.antebrazo, w - m.hx), dor); const [, y, z] = r.manos[1];
    return { ...p, cab: 0.5, manos: par(w, y, z), codosEn: r.codosEn, palma: true, ...pieAlto(m, 0.3, p.pel[2] + m.muslo * 0.62, p.pel[1]), rod: [0.75, 0.5, 1], cosas: [[0, y, z]] };
  } }],
};
