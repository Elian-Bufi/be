/*
 * Lo que tiene un gimnasio además de los equipos: la recepción, el molinete, los sillones, las divisiones y los baños.
 * No se entrena en ellos: no tienen ejercicios ni gestos. El frente, como en los equipos, mira hacia +Z.
 */
(() => {
  const caja = (f, mat, w, h, d, x, y, z, o = {}) => f.bloque(mat, w, h, d, en(x, y, z, o.rx ?? 0, o.ry ?? 0, o.rz ?? 0), { r: o.r ?? 0.006, ...(o.div ? { div: o.div } : {}) });
  const bola = (f, mat, R, X, n = 10, lados = 16) => f.torno(mat, Array.from({ length: n + 1 }, (_, i) => { const a = -PI / 2 + (PI * i) / n; return [Math.max(0, R * Math.cos(a)), R * Math.sin(a)]; }), X, lados);
  const escala = (X, x, y, z) => X.multiply(new THREE.Matrix4().makeScale(x, y, z));

  /** Un mostrador de `W`: frente de listones con el nombre, tapa clara, luz abajo y el puesto de quien atiende detrás. */
  const mostrador = (W, puestos) => (p) => {
    const f = p.f; const w = W - 0.04; caja(f, 'panel', w - 0.1, 0.09, 0.5, 0, 0.045, 0.1); f.eje('luz', [-w / 2 + 0.08, 0.1, 0.385], [w / 2 - 0.08, 0.1, 0.385], 0.008, { lados: 8 });
    caja(f, 'panel', w, 0.96, 0.04, 0, 0.58, 0.36); const n = Math.round((w - 0.1) / 0.075); for (let i = 0; i < n; i++) { const x = -((n - 1) * 0.075) / 2 + i * 0.075; f.viga('madera', [[x, 0.13, 0.392], [x, 1.04, 0.392]], 0.05, 0.026, { up: [0, 0, 1], r: 0.004 }); }
    for (const s of [-1, 1]) { caja(f, 'madera', 0.045, 1.0, 0.62, s * (w / 2 - 0.022), 0.56, 0.09); }
    caja(f, 'blanco', W, 0.05, 0.36, 0, 1.085, 0.27, { r: 0.012 }); caja(f, 'blanco', w - 0.09, 0.035, 0.62, 0, 0.75, 0.03, { r: 0.008 });
    const cw = Math.min(1.5, w * 0.62); caja(f, 'panel', cw, 0.26, 0.018, 0, 0.72, 0.415, { r: 0.008 }); f.letra('gim-color', cw * 0.9, cw * 0.9 / 7, en(0, 0.72, 0.4255));
    for (const x of puestos) { caja(f, 'panel', 0.54, 0.33, 0.022, x, 1.03, 0.0, { rx: 0.1, r: 0.01 }); caja(f, 'pantalla', 0.5, 0.29, 0.004, x, 1.03, -0.0125, { rx: 0.1, r: 0.002 }); f.viga('panel', [[x, 0.77, 0.03], [x, 0.95, 0.02]], 0.05, 0.02, { up: [0, 0, 1] }); caja(f, 'panel', 0.2, 0.012, 0.16, x, 0.774, 0.03); caja(f, 'goma', 0.4, 0.016, 0.13, x, 0.776, -0.16); }
    caja(f, 'panel', 0.42, 0.62, 0.46, w / 2 - 0.27, 0.42, -0.02); for (const y of [0.24, 0.44, 0.64]) f.eje('acero', [w / 2 - 0.36, y, -0.262], [w / 2 - 0.18, y, -0.262], 0.006, { lados: 8 });
  };
  EQ3.recepcion = { arma: mostrador(2.6, [-0.55]) };
  EQ3['recepcion-chica'] = { arma: mostrador(1.5, [-0.2]) };

  EQ3.molinete = { arma(p) {
    const f = p.f; for (const s of [-1, 1]) { const x = s * 0.44; caja(f, 'panel', 0.2, 0.92, 1.06, x, 0.48, 0, { r: 0.03 }); caja(f, 'acero', 0.215, 0.035, 1.1, x, 0.955, 0, { r: 0.012 }); caja(f, 'goma', 0.17, 0.03, 1.0, x, 0.015, 0); for (const z of [-1, 1]) f.eje('luz', [x - 0.06, 0.8, z * 0.533], [x + 0.06, 0.8, z * 0.533], 0.007, { lados: 8 }); }
    caja(f, 'pantalla', 0.12, 0.006, 0.17, 0.44, 0.977, 0.36, { r: 0.002 }); f.letra('be-color', 0.09, 0.09, en(-0.44, 0.976, 0.36, -PI / 2));
    const c = [0.335, 0.82, 0]; H.cubo(f, [0.32, 0.82, 0], [-1, 0, 0], 0.06, 0.07); for (const [q, L] of [[[-1, 0, 0], 0.55], [[-0.42, -0.62, 0.66], 0.4], [[-0.42, -0.62, -0.66], 0.4]]) f.eje('cromo', [c[0] - 0.05, c[1], c[2]], [c[0] - 0.05 + q[0] * L, c[1] + q[1] * L, c[2] + q[2] * L], 0.017, { lados: 14, canto: 0.006 });
  } };

  EQ3.sillon = { arma(p) {
    const f = p.f; for (const x of [-0.72, 0.72]) for (const z of [-0.28, 0.28]) f.eje('madera', [x, 0, z], [x, 0.14, z], 0.02, { lados: 12 }); caja(f, 'panel', 1.6, 0.09, 0.72, 0, 0.17, 0, { r: 0.02 });
    for (const s of [-1, 1]) { f.cojin('tapiz', 0.68, 0.18, 0.62, en(s * 0.345, 0.3, 0.05)); f.cojin('tapiz', 0.68, 0.16, 0.46, en(s * 0.345, 0.56, -0.27, PI / 2 - 0.16)); f.cojin('tapiz', 0.13, 0.36, 0.76, en(s * 0.765, 0.39, 0), { r: 0.04 }); }
  } };

  EQ3.mesita = { arma(p) {
    const f = p.f; f.torno('madera', [[0, 0], [0.31, 0], [0.33, 0.01], [0.33, 0.025], [0.31, 0.035], [0, 0.035]], en(0, 0.38, 0), 40); for (let i = 0; i < 3; i++) { const a = (i * 2 * PI) / 3 + 0.5; f.eje('marco', [Math.cos(a) * 0.26, 0, Math.sin(a) * 0.26], [Math.cos(a) * 0.17, 0.38, Math.sin(a) * 0.17], 0.013, { lados: 12 }); }
    caja(f, 'blanco', 0.21, 0.012, 0.28, -0.08, 0.421, 0.03, { ry: 0.4 }); f.torno('acento', [[0, 0], [0.032, 0], [0.036, 0.08], [0.03, 0.08], [0.028, 0.01], [0, 0.01]], en(0.15, 0.415, -0.1), 20);
  } };

  EQ3.heladera = { arma(p) {
    const f = p.f; caja(f, 'panel', 0.68, 1.95, 0.04, 0, 0.985, -0.31); for (const s of [-1, 1]) caja(f, 'panel', 0.04, 1.95, 0.6, s * 0.32, 0.985, -0.02); caja(f, 'panel', 0.68, 0.2, 0.62, 0, 0.11, -0.02); caja(f, 'panel', 0.68, 0.22, 0.62, 0, 1.85, -0.02); f.letra('gim', 0.56, 0.08, en(0, 1.85, 0.2935));
    for (const s of [-1, 1]) f.eje('luz', [s * 0.285, 0.26, 0.24], [s * 0.285, 1.7, 0.24], 0.007, { lados: 8 }); const B = ['acento', 'blanco', 'cesped', 'tapiz'];
    for (let e = 0; e < 5; e++) { const y = 0.24 + e * 0.3; caja(f, 'acero', 0.59, 0.012, 0.48, 0, y, -0.02); for (let i = 0; i < 6; i++) for (const z of [0.12, -0.04]) { const x = -0.23 + i * 0.092; const m = B[(e + Math.floor(i / 2)) % 4]; f.torno(m, [[0, 0], [0.032, 0], [0.034, 0.006], [0.034, 0.13], [0.013, 0.175], [0.013, 0.19, 'panel'], [0.015, 0.192, 'panel'], [0.015, 0.21, 'panel'], [0, 0.21, 'panel']], en(x, y + 0.007, z), 12); } }
    for (const [a, b] of [[[-0.3, 0.24, 0.285], [-0.3, 1.72, 0.285]], [[0.3, 0.24, 0.285], [0.3, 1.72, 0.285]], [[-0.3, 0.24, 0.285], [0.3, 0.24, 0.285]], [[-0.3, 1.72, 0.285], [0.3, 1.72, 0.285]]]) f.viga('marco', [a, b], 0.035, 0.035); f.eje('cromo', [0.27, 0.8, 0.33], [0.27, 1.25, 0.33], 0.01, { lados: 12 });
  } };

  EQ3.agua = { arma(p) {
    const f = p.f; caja(f, 'blanco', 0.33, 0.98, 0.33, 0, 0.5, 0, { r: 0.03 }); caja(f, 'panel', 0.25, 0.27, 0.05, 0, 0.8, 0.146, { r: 0.012 }); for (const s of [-1, 1]) { f.eje(s < 0 ? 'acento' : 'acero', [s * 0.055, 0.86, 0.17], [s * 0.055, 0.86, 0.2], 0.016, { lados: 14 }); f.eje('panel', [s * 0.055, 0.86, 0.19], [s * 0.055, 0.81, 0.19], 0.009, { lados: 10 }); } caja(f, 'acero', 0.2, 0.012, 0.09, 0, 0.675, 0.2);
    f.torno('acento', [[0, 0], [0.05, 0], [0.06, 0.03], [0.128, 0.09], [0.132, 0.13], [0.125, 0.18], [0.132, 0.23], [0.132, 0.31], [0.11, 0.35], [0, 0.35]], en(0, 0.985, 0), 28);
  } };

  EQ3.planta = { arma(p) {
    const f = p.f; f.torno('blanco', [[0, 0], [0.15, 0], [0.165, 0.012], [0.215, 0.4], [0.2, 0.41], [0.185, 0.36], [0, 0.36, 'goma']], en(0, 0, 0), 32);
    const N = 15; for (let i = 0; i < N; i++) { const a = i * 2.39996; const u = i / (N - 1); const alto = 0.62 + u * 0.92; const R = 0.27 * (1 - u * 0.72); const q = [Math.cos(a) * R, alto, Math.sin(a) * R]; f.tubo('cesped', [[Math.cos(a) * 0.03, 0.34, Math.sin(a) * 0.03], [Math.cos(a) * R * 0.45, alto * 0.72, Math.sin(a) * R * 0.45], q], 0.007, { curva: 0.12, lados: 6 }); const L = 0.17 - u * 0.03;
      const X = en(q[0], q[1], q[2], 0.95 - u * 0.75, PI / 2 - a, 0); bola(f, 'cesped', 1, escala(X.multiply(en(0, L * 0.7, 0)), 0.058, L, 0.012), 8, 12); }
  } };

  /** Una división: placa clara con zócalo oscuro, perfil arriba y sus cantos. */
  const placa = (f, x0, x1, y0, y1) => { const [w, h] = [x1 - x0, y1 - y0]; caja(f, 'blanco', w, h, 0.09, (x0 + x1) / 2, (y0 + y1) / 2, 0, { r: 0.004 }); };
  const pared = (W) => ({ arma(p) { const f = p.f; placa(f, -W / 2, W / 2, 0.1, 2.36); caja(f, 'panel', W, 0.1, 0.1, 0, 0.05, 0); caja(f, 'marco', W, 0.04, 0.11, 0, 2.38, 0); } }); EQ3.tabique = pared(2); EQ3['tabique-corto'] = pared(1);
  EQ3['tabique-puerta'] = { arma(p) {
    const f = p.f; for (const s of [-1, 1]) { const [a, b] = s < 0 ? [-0.7, -0.48] : [0.48, 0.7]; placa(f, a, b, 0.1, 2.36); caja(f, 'panel', 0.22, 0.1, 0.1, (a + b) / 2, 0.05, 0); caja(f, 'marco', 0.045, 2.1, 0.115, s * 0.47, 1.05, 0); } placa(f, -0.49, 0.49, 2.1, 2.36); caja(f, 'marco', 0.98, 0.045, 0.115, 0, 2.09, 0); caja(f, 'marco', 1.4, 0.04, 0.11, 0, 2.38, 0);
  } };

  EQ3.lockers = { arma(p) {
    const f = p.f; caja(f, 'panel', 1.2, 0.08, 0.44, 0, 0.04, 0); caja(f, 'marco', 1.2, 1.8, 0.45, 0, 0.98, -0.01, { r: 0.008 });
    for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) { const [x, y] = [-0.445 + c * 0.2967, 0.39 + r * 0.592]; caja(f, (c + r) % 4 === 1 ? 'tapiz' : 'blanco', 0.284, 0.578, 0.018, x, y, 0.224, { r: 0.005 }); for (let k = 0; k < 3; k++) caja(f, 'panel', 0.12, 0.008, 0.004, x, y + 0.225 - k * 0.022, 0.2335, { r: 0.001 }); f.eje('acero', [x + 0.095, y - 0.02, 0.232], [x + 0.095, y - 0.02, 0.25], 0.014, { lados: 14 }); f.eje('acento', [x + 0.095, y - 0.02, 0.249], [x + 0.095, y - 0.02, 0.2525], 0.008, { lados: 12 }); }
  } };
  EQ3.banca = { arma(p) {
    const f = p.f; for (const s of [-1, 1]) { f.viga('marco', [[s * 0.55, 0.02, -0.16], [s * 0.55, 0.41, -0.16], [s * 0.55, 0.41, 0.16], [s * 0.55, 0.02, 0.16]], 0.04, 0.04); for (const z of [-0.16, 0.16]) H.taco(f, s * 0.55, z, 0.028, 0.02); } f.viga('marco', [[-0.55, 0.2, 0], [0.55, 0.2, 0]], 0.03, 0.03); for (const s of [-1, 1]) f.viga('marco', [[s * 0.55, 0.2, -0.15], [s * 0.55, 0.2, 0.15]], 0.03, 0.03); for (const z of [-0.14, -0.047, 0.047, 0.14]) caja(f, 'madera', 1.4, 0.032, 0.08, 0, 0.446, z, { r: 0.008 });
  } };

  /** Un inodoro, con el depósito contra el fondo. */
  const inodoro = (f, x, z) => {
    const b = (h, y, perfil, k) => f.torno('blanco', perfil, escala(en(x, y, z + h), 0.86, 1, k), 30); caja(f, 'blanco', 0.38, 0.36, 0.17, x, 0.58, z - 0.27, { r: 0.03 }); caja(f, 'cromo', 0.05, 0.008, 0.03, x, 0.764, z - 0.27, { r: 0.002 });
    b(0.02, 0, [[0, 0], [0.13, 0], [0.135, 0.01], [0.115, 0.14], [0.15, 0.27], [0.205, 0.36], [0.208, 0.385], [0.16, 0.39], [0.13, 0.33], [0.05, 0.24], [0, 0.235]], 1.22); b(0.02, 0.392, [[0.145, 0], [0.208, 0], [0.213, 0.008], [0.213, 0.018], [0.205, 0.025], [0.15, 0.025], [0.145, 0.018]], 1.22); caja(f, 'blanco', 0.3, 0.17, 0.2, x, 0.2, z - 0.2, { r: 0.03 });
  };
  const rollo = (f, x, y, z, s) => { f.eje('cromo', [x, y, z], [x + s * 0.05, y, z], 0.008, { lados: 10 }); f.eje('blanco', [x + s * 0.055, y, z - 0.055], [x + s * 0.055, y, z + 0.055], 0.052, { lados: 22, canto: 0.004, hueco: 0.018 }); };
  /** Una cabina: dos costados levantados del piso, el frente con su puerta entornada y lo de adentro. */
  const cabina = (W, D, puerta, extra) => (p) => {
    const f = p.f; const [w, d] = [W / 2, D / 2]; for (const s of [-1, 1]) { caja(f, 'tapiz', 0.028, 1.82, D - 0.06, s * (w - 0.02), 1.06, 0, { r: 0.004 }); for (const z of [-d + 0.1, d - 0.05]) { f.eje('acero', [s * (w - 0.02), 0, z], [s * (w - 0.02), 0.16, z], 0.014, { lados: 12 }); } }
    const x0 = -w + 0.05; const fijo = W - puerta - 0.12; if (fijo > 0.04) caja(f, 'tapiz', fijo, 1.82, 0.028, w - 0.04 - fijo / 2, 1.06, d - 0.02, { r: 0.004 }); f.viga('acero', [[-w, 1.99, d - 0.02], [w, 1.99, d - 0.02]], 0.04, 0.03);
    const a = 1.2; const [cx, cz] = [x0 + (puerta / 2) * Math.cos(a), d - 0.02 - (puerta / 2) * Math.sin(a)]; caja(f, 'blanco', puerta, 1.76, 0.026, cx, 1.05, cz, { ry: a, r: 0.004 }); f.eje('cromo', [x0 + (puerta - 0.08) * Math.cos(a) + 0.03 * Math.sin(a), 1.02, d - 0.02 - (puerta - 0.08) * Math.sin(a) + 0.03 * Math.cos(a)], [x0 + (puerta - 0.08) * Math.cos(a), 1.02, d - 0.02 - (puerta - 0.08) * Math.sin(a)], 0.016, { lados: 14 });
    extra(f, w, d);
  };
  EQ3.cabina = { arma: cabina(1.0, 1.5, 0.66, (f, w, d) => { inodoro(f, 0.04, -d + 0.4); rollo(f, w - 0.034, 0.75, -d + 0.72, -1); }) };
  EQ3['cabina-amplia'] = { arma: cabina(1.9, 1.9, 0.92, (f, w, d) => {
    inodoro(f, w - 0.55, -d + 0.4); rollo(f, w - 0.034, 0.62, -d + 0.95, -1); f.tubo('cromo', [[w - 0.04, 0.78, -d + 0.2], [w - 0.12, 0.78, -d + 0.2], [w - 0.12, 0.78, -d + 0.98], [w - 0.04, 0.78, -d + 0.98]], 0.016, { curva: 0.04 }); f.tubo('cromo', [[w - 0.97, 0.78, -d + 0.06], [w - 0.97, 0.78, -d + 0.82], [w - 0.97, 0.62, -d + 0.82], [w - 0.97, 0.62, -d + 0.06]], 0.016, { curva: 0.06 });
    f.torno('blanco', [[0, 0], [0.09, 0], [0.2, 0.09], [0.215, 0.12], [0.2, 0.125], [0.12, 0.05], [0, 0.035]], en(-w + 0.4, 0.74, -d + 0.26), 28); f.tubo('cromo', [[-w + 0.4, 0.82, -d + 0.06], [-w + 0.4, 1.0, -d + 0.06], [-w + 0.4, 1.0, -d + 0.2], [-w + 0.4, 0.96, -d + 0.2]], 0.011, { curva: 0.04 });
  }) };
  EQ3.lavatorio = { arma(p) {
    const f = p.f; caja(f, 'madera', 1.44, 0.3, 0.44, 0, 0.62, -0.03, { r: 0.008 }); caja(f, 'blanco', 1.5, 0.05, 0.52, 0, 0.8, 0, { r: 0.012 }); for (const s of [-1, 1]) f.viga('marco', [[s * 0.68, 0, -0.2], [s * 0.68, 0.47, -0.2]], 0.04, 0.04); f.eje('acero', [-0.004, 0.62, 0.19], [0.004, 0.62, 0.19], 0.004, { lados: 6 });
    for (const x of [-0.37, 0.37]) { f.torno('blanco', [[0, 0], [0.13, 0], [0.19, 0.08], [0.205, 0.115], [0.19, 0.12], [0.115, 0.03], [0, 0.02]], en(x, 0.825, 0.02), 32); f.torno('cromo', [[0, 0], [0.022, 0], [0.022, 0.004], [0, 0.005]], en(x, 0.846, 0.02), 14); f.tubo('cromo', [[x, 0.82, -0.2], [x, 1.06, -0.2], [x, 1.06, -0.03], [x, 1.02, -0.03]], 0.012, { curva: 0.05 }); f.eje('cromo', [x + 0.08, 0.825, -0.2], [x + 0.08, 0.87, -0.2], 0.014, { lados: 14 }); }
    caja(f, 'panel', 1.44, 0.84, 0.03, 0, 1.52, -0.235, { r: 0.006 }); caja(f, 'cromo', 1.4, 0.8, 0.006, 0, 1.52, -0.218, { r: 0.002 }); f.eje('luz', [-0.68, 1.965, -0.2], [0.68, 1.965, -0.2], 0.012, { lados: 10 }); f.eje('blanco', [0, 0.825, 0.1], [0, 0.95, 0.1], 0.03, { lados: 18 }); f.eje('acento', [0, 0.95, 0.1], [0, 0.985, 0.1], 0.01, { lados: 12 });
  } };
  EQ3.ducha = { arma(p) {
    const f = p.f; const [w, d] = [0.475, 0.5]; caja(f, 'blanco', 0.95, 0.05, 1.0, 0, 0.025, 0, { r: 0.012 }); f.eje('acero', [0, 0.05, 0], [0, 0.054, 0], 0.05, { lados: 22 }); caja(f, 'blanco', 0.95, 2.05, 0.03, 0, 1.07, -d + 0.015); for (const s of [-1, 1]) caja(f, 'blanco', 0.03, 2.05, 0.97, s * (w - 0.015), 1.07, 0);
    for (let k = 1; k < 7; k++) { const y = 0.05 + k * 0.29; caja(f, 'acero', 0.89, 0.004, 0.003, 0, y, -d + 0.031, { r: 0.001 }); } f.eje('cromo', [-w, 2.0, d - 0.03], [w, 2.0, d - 0.03], 0.012, { lados: 12 });
    const N = 9; const l = []; for (let i = 0; i <= N; i++) l.push([-w + 0.04 + i * 0.045, 1.05, d - 0.03 + (i % 2 ? 0.022 : -0.022)]); for (let i = 0; i < N; i++) { const [a, b] = [l[i], l[i + 1]]; const L = Math.hypot(b[0] - a[0], b[2] - a[2]); caja(f, 'tapiz', L + 0.004, 1.84, 0.006, (a[0] + b[0]) / 2, 1.06, (a[2] + b[2]) / 2, { ry: -Math.atan2(b[2] - a[2], b[0] - a[0]), r: 0.002 }); }
    f.tubo('cromo', [[0, 1.1, -d + 0.06], [0, 2.02, -d + 0.06], [0, 2.02, -d + 0.36]], 0.011, { curva: 0.06 }); f.torno('cromo', [[0, 0], [0.09, 0], [0.095, 0.008], [0.03, 0.03], [0, 0.032]], en(0, 1.985, -d + 0.36), 26); f.eje('cromo', [0, 1.1, -d + 0.03], [0, 1.1, -d + 0.09], 0.035, { lados: 22 }); f.eje('acento', [0, 1.1, -d + 0.09], [0, 1.1, -d + 0.094], 0.018, { lados: 18 }); caja(f, 'acero', 0.2, 0.012, 0.09, -0.3, 1.2, -d + 0.08);
  } };
})();
