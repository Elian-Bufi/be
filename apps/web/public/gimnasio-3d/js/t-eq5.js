/* Más gestos, para que los planes se vean enteros. Cada uno se suma al equipo donde se hace. */
const suma = (k, ...l) => EQ3[k].gestos.push(...l);
const gestoDe = (k, n) => EQ3[k].gestos.find((g) => g.n === n);

suma('banco', { n: 'Hip thrust con barra', quien: 'mujer', lugar: [0.31, 0], mira: PI / 2, ve: [2.3, 1.15, 2.3], ritmo: [1, 0.5, 1.5, 0.35], fuerza: 'ida', cosas: ['barra-larga'], pose(k, t, m) {
  // El borde del banco queda debajo de los omóplatos y el cuerpo gira ahí; arriba, el muslo queda paralelo y la canilla, vertical.
  const C = [0.452, -0.175]; const a = m.hs * 0.72; const inc = mez(-0.86, -1.56, k); const pel = apoyada(m, C, inc, a); const tob = [m.tob, C[1] + a + m.muslo * 0.96]; const b = pliegue(m, pel, inc, tob, 0.056);
  return { pel: [0, ...pel], libre: true, inc, cab: mez(0.4, 0.62, k), manos: par(m.hx + 0.13, ...b), pies: par(m.cx + 0.05, 0, tob[1]), punta: [0.2, 0, 1], rod: [0.18, 1, 0.3], codo: [0.7, -0.1, -0.7], cosas: [[0, ...b]] };
} }, { n: 'Sentadilla búlgara con mancuernas', quien: 'hombre', lugar: [0, 1.02], ve: [2.6, 1.2, 1.2], ritmo: [1.6, 0.3, 1.2, 0.5], fuerza: 'vuelta', cosas: ['mancuerna-14', 'mancuerna-14'], pose(k, t, m) {
  // El empeine de atrás descansa en el banco; baja derecho hasta que el muslo de adelante queda paralelo al piso.
  const zf = m.muslo * 0.9 - 0.04; const z = mez(0.03, -0.03, k); const y0 = m.tob + Math.sqrt(pierna(m, 0.2) ** 2 - (zf - 0.03) ** 2); const p = { pel: [0, mez(y0, m.tob + m.canilla * 0.985 + 0.01, k), z], libre: true, inc: mez(0.08, 0.26, k) }; const r = m.brazos(p, [0.35, -1, mez(0.02, 0.1, k)], [0.09, -1, 0.06], [1, 0, 0]);
  return { ...p, ...r, cab: 0.35, pies: [[-m.cx, 0, zf], null], tobillos: [null, [m.cx * 0.9, 0.468 + m.tob * 0.38, -0.43 - m.tob * 0.3]], suelas: [[0, 1, 0], [0, -0.89, 0.45]], puntas: [[-0.05, 0, 1], [0, -0.45, -0.89]], rod: [0.06, -0.15, 1], cosas: enLasManos(r) };
} }, { n: 'Press francés con barra Z', quien: 'hombre', ve: [2.2, 1.45, 1.6], ritmo: [1.5, 0.3, 1.1, 0.4], fuerza: 'vuelta', cosas: ['barra-corta'], pose(k, t, m) {
  // Los brazos quedan quietos y verticales; se dobla solo el codo y la barra pasa justo por encima de la frente.
  const p = acostado(m, 0.46, 0.32); const w = 0.13; const a = mez(0.2, Math.acos(lim((m.cara + 0.05 - m.humero) / m.antebrazo, -1, 1)), k); const r = m.brazos(p, [-0.06, 1, -0.04], conX([0, Math.cos(a), -Math.sin(a)], m.antebrazo, w - m.hx + 0.012), [0, -Math.sin(a), -Math.cos(a)]); const [, y, z] = r.manos[1];
  return { ...p, cab: 1, manos: par(w, y, z), codosEn: r.codosEn, dorsos: r.dorsos, pies: par(0.27, 0, 0.32 + m.muslo * 0.86), rod: [0.3, 1, 0.7], punta: [0.25, 0, 1], cosas: [[0, y, z]] };
} });

suma('plataforma', { n: 'Remo inclinado con barra, agarre prono', quien: 'hombre', ve: [2.6, 1.2, 1.7], ritmo: [1.1, 0.35, 1.6, 0.4], fuerza: 'ida', pose(k, t, m) {
  // El tronco no se mueve; la barra va del aire, debajo de los hombros, al abdomen.
  const s = 0.042; const zt = -0.08; const inc = 1.1; const pel = [s + m.tob + pierna(m, 0.62) * 0.985, zt - 0.16]; const x = m.hx + 0.1; const p = { pel: [0, ...pel], inc, libre: true }; const h = enTronco(pel, inc, m.hs * 0.4, m.panza + 0.03); const z0 = enTronco(pel, inc, m.hs, m.hz)[1] - 0.03; const y0 = llega(m, p, x, z0, -1); const u = suave(k); const [by, bz] = [mez(y0, h[0], k), mez(z0, h[1], u)];
  return { ...p, cab: 0.8, manos: par(x, by, bz), pies: par(m.cx + 0.03, s, zt), punta: [0.14, 0, 1], rod: [0.15, 0, 1], antebrazo: [0, -1, 0], piezas: { barra: corre(0, by - 0.268, bz - 0.02) } };
} });

suma('poleas', { n: 'Extensión de tríceps en polea', quien: 'hombre', lugar: [-0.5, 0.08], mira: -PI / 2, ve: [0.9, 1.35, 2.6], ritmo: [1, 0.35, 1.5, 0.3], fuerza: 'ida', cosas: ['barrita'], pose(k, t, m) {
  const { p, r, sube, P } = tricepsPolea(m, k, () => 0.135, (a) => [0, Math.sin(a), Math.cos(a)]); const [, y, z] = r.manos[1];
  return { ...p, ...r, manos: par(0.135, y, z), cab: 0.4, piezas: { pilaD: corre(0, sube, 0) }, cables: [[P, [0, y + 0.06, z]]], cosas: [[0, y, z]] };
} }, { n: 'Face pull en polea', quien: 'mujer', lugar: [0.14, 0.08], mira: -PI / 2, ve: [1.1, 1.45, 2.5], ritmo: [1.1, 0.45, 1.6, 0.3], fuerza: 'ida', cosas: ['cabo', 'cabo'], pose(k, t, m) {
  // La soga viene a la cara: los codos quedan altos y las manos terminan a los costados de la cabeza, por delante.
  const p = { pel: [0, m.pie * 0.985, -0.03], inc: mez(0.05, -0.05, k), pies: [[-0.13, 0, 0.13], [0.13, 0, -0.19]], adelanta: mez(0.12, -0.14, k) }; const alto = m.pie * 0.985 + m.hs + m.coronilla * 0.42; const P = [0, alto, 1.06]; const xm = m.hx * 1.22;
  const br = (u) => m.brazos({ ...p, inc: mez(0.05, -0.05, u) }, mez3([0.06, 0.12, 1], [0.92, 0.02, 0.32], u), conX(mez3([-0.4, 0.1, 1], [-0.6, 0.4, 0.62], u), m.antebrazo, mez(0.05 - m.hx - m.humero * 0.06, xm - m.hx - m.humero * 0.944, u)), mez3([1, 0.1, 0], [0.9, 0.2, 0.5], u)); const r = br(k); const s = soga(r.manos, P); const sube = 0.05 + distan(s.punta, P); const s0 = soga(br(0).manos, P);
  return { ...p, ...r, cab: 0.1, punta: [0.12, 0, 1], piezas: { pilaD: corre(0, sube - distan(s0.punta, P), 0), carroD: corre(0, alto + 0.045 - 1.92, 0) }, cables: [[P, s.punta]], cosas: s.cosas };
} }, { n: 'Press Pallof', quien: 'mujer', lugar: [0.1, -0.1], ve: [1.5, 1.4, 2.5], ritmo: [1.2, 0.5, 1.2, 0.4], fuerza: 'ida', cosas: ['manija'], pose(k, t, m) {
  // De costado a la polea: las manos salen derecho desde el pecho y el tronco no gira, aunque el cable tire.
  const y0 = m.tob + pierna(m, 0.5) * 0.99; const p = { pel: [0, y0, 0], inc: 0.04, pies: PISO(m.cx + 0.09), adelanta: mez(0, 0.14, k) }; const S = enTronco([y0, 0], 0.04, m.hs, m.hz); const y = S[0] - 0.11; const z = mez(m.torax + 0.055, S[1] + Math.sqrt((m.brazo * 0.97) ** 2 - m.hx ** 2 - 0.0121), k); const P = [-1.07, y, 0.18]; const l = (q) => Math.hypot(P[0], P[2] - q);
  return { ...p, cab: 0.2, manos: [[-0.005, y, z], [-0.004, y + 0.004, z + 0.03]], mano: ['puño', 'gancho'], dorsos: [[-0.55, 0.1, 0.8], [0.3, 0.1, 1]], punta: [0.25, 0, 1], rod: [0.25, 0, 1], codo: [1, -0.75, -0.2], piezas: { pilaD: corre(0, 0.05 + l(z) - l(m.torax + 0.055), 0), carroD: corre(0, y + 0.045 - 1.92, 0) }, cables: [[P, [-0.2, y, z + (P[2] - z) * 0.17]]], cosas: [[-0.005, y, z, { tira: [P[0], 0, P[2] - z], eje: [0, 1, 0] }]] };
} });

suma('torre', { ...gestoDe('torre', 'Dominadas'), n: 'Dominadas con agarre prono' });
suma('mancuernero', { ...gestoDe('mancuernero', 'Curl de bíceps con mancuernas'), n: 'Curl martillo con mancuernas', quien: 'mujer', cosas: ['mancuerna-8', 'mancuerna-8'], pose(k, t, m) {
  const p = { pel: [0, m.pie, 0], inc: 0.01, pies: PISO(0.13), punta: [0.16, 0, 1] }; const a = mez(0.16, 2.25, k); const r = m.brazos(p, [0.24, -1, mez(0.04, 0.08, k)], [mez(0.17, 0.02, k), -Math.cos(a), Math.sin(a)], [1, 0, 0]); return { ...p, ...r, cosas: enLasManos(r) };
} });

suma('piso', { n: 'Bird dog', quien: 'mujer', lugar: [-0.72, 0.0], ve: [2.4, 0.95, 1.4], ritmo: [1.3, 0.6, 1.3, 0.5], fuerza: 'ida', pose(k, t, m) {
  // Brazo y pierna contrarios, con la cadera quieta; cambia de lado en cada repetición.
  const otro = Math.floor(t / 3.7) % 2 === 1; const s = 0.03; const ry = s + m.fRodilla * 0.72; const hy = ry + m.muslo * 0.998; const z0 = -0.16; const Sy = s + 0.035 + (m.humero + m.radio) * 0.994; const p = { pel: [0, hy, z0], libre: true, inc: PI / 2 }; for (let i = 0; i < 4; i++) p.inc -= (Sy - m.hombro(p, 1, [m.hx, s, z0 + m.hs])[1]) / m.hs; const a0 = PI / 2 - p.inc; const e = suave(k); const alza = otro ? [0, e, e, 0] : [e, 0, 0, e]; const S = m.hombro(p, 1, [m.hx, s, z0 + m.hs]);
  const nudo = m.antebrazo - m.radio - 0.004; const apoyo = [0, 1].map((i) => [(i ? 1 : -1) * alza[i], mez(1, 0.25, alza[i]), 0]); const mano = (i) => { const u = alza[i]; const th = mez(0, 1.7, u); const R = (m.humero + m.radio) * (0.994 - 0.13 * Math.sin(PI * u)); const n = Math.hypot(...apoyo[i]); let h = [0, s, S[2]]; for (let j = 0; j < 4; j++) { const H = u > 0 ? m.hombro(p, i, h) : [(i ? 1 : -1) * S[0], S[1], S[2]]; h = [H[0] - (apoyo[i][0] / n) * 0.035, H[1] - Math.cos(th) * R - (apoyo[i][1] / n) * 0.035, H[2] + Math.sin(th) * R + nudo * 0.75]; } return h; };
  const pierna1 = (i) => { const u = alza[2 + i]; const b = mez(0, PI / 2 + a0 * 0.4 + 0.02, u); const ro = [hy - Math.cos(b) * m.muslo, z0 - Math.sin(b) * m.muslo]; const c = mez(0.0, 0.02, u); const g = u * (PI / 2); return { to: [(i ? 1 : -1) * m.cx * 0.85, ro[0] + Math.sin(c) * m.canilla, ro[1] - Math.cos(c) * m.canilla * 0.999], su: [0, -Math.cos(g), Math.sin(g)], pu: [0, -Math.sin(g) - 0.1 * (1 - u), -Math.cos(g)] }; }; const [A, B] = [pierna1(0), pierna1(1)];
  return { ...p, cab: 0.98, manos: [mano(0), mano(1)], mano: 'apoyada', apoyos: apoyo, pies: [null, null], tobillos: [A.to, B.to], suelas: [A.su, B.su], puntas: [A.pu, B.pu], rod: [0.02, -1, 0.35], codo: [0.6, -0.3, -0.6] };
} });

/** Los que se ven igual: la misma figura sirve para los dos nombres. */
const IGUAL_A = { 'Press de banca': 'Press de banca plano con barra', 'Hip thrust': 'Hip thrust con barra', 'Peso muerto': 'Peso muerto convencional', 'Curl de bíceps': 'Curl de bíceps con mancuernas', 'Press con mancuernas': 'Press de banca con mancuernas', 'Jalón al pecho con agarre ancho': 'Jalón al pecho', 'Remo con barra': 'Remo inclinado con barra, agarre prono', 'Press militar': 'Press de hombros con barra', Plancha: 'Plancha sobre antebrazos', 'Remo sentado con agarre en V': 'Remo sentado en polea baja', 'Sentadilla al cajón': null };
/** Cada ejercicio, con los equipos donde se puede ver en movimiento: nombre → [[equipo, número de gesto]]. */
const GESTO_DE = new Map(); for (const [k, q] of Object.entries(EQ3)) (q.gestos ?? []).forEach((g, i) => { if (!GESTO_DE.has(g.n)) GESTO_DE.set(g.n, []); GESTO_DE.get(g.n).push([k, i]); });
for (const [a, b] of Object.entries(IGUAL_A)) if (b && GESTO_DE.has(b) && !GESTO_DE.has(a)) GESTO_DE.set(a, GESTO_DE.get(b));

const _de2 = UTIL.de;
UTIL.de = (n) => {
  // Una punta de la soga: la mano la toma en el origen y el resto va hacia donde tira (-Z).
  if (n === 'cabo') { const f = new TALLER.Forma(); f.eje('cable', [0, 0, 0.058], [0, 0, -0.275], 0.0135, { lados: 12 }); f.torno('goma', [[0, 0], [0.019, 0], [0.024, 0.006], [0.024, 0.018], [0.0135, 0.034]], entre([0, 0, 0.082], [0, 0, -1]), 16); f.eje('acero', [0, 0, -0.262], [0, 0, -0.285], 0.016, { lados: 12 }); return f; }
  if (n === 'barra-larga') { const f = new TALLER.Forma(); H.barra(f, { discos: [20], lados: 32 }); f.eje('panel', [-0.2, 0, 0], [0.2, 0, 0], 0.044, { lados: 24, canto: 0.008 }); return f; }
  // El banco con respaldo alto, para los empujes sobre la cabeza.
  if (n === 'banco-alto') { const f = new TALLER.Forma(); H.larguero(f, 0, -0.42, 0.3, { h: 0.055, w: 0.07 }); H.pie(f, 0.26, 0.3, { h: 0.05, d: 0.07 }); H.pie(f, -0.4, 0.46, { h: 0.05, d: 0.07 }); f.cojin('tapiz', 0.34, 0.08, 0.36, en(0, 0.42, 0.02)); f.bloque('panel', 0.25, 0.014, 0.27, en(0, 0.374, 0.02), { r: 0.004 }); f.viga('marco', [[0, 0.06, 0.04], [0, 0.37, 0.04]], 0.07, 0.07); H.respaldo(f, { y: 0.5, z: -0.17, alto: 0.68, w: 0.32, g: 0.075, inc: 0.14 }); f.viga('marco', [[0, 0.06, -0.33], [0, 0.44, -0.29], [0, 0.98, -0.366]], 0.05, 0.07, { curva: 0.08, up: [1, 0, 0] }); return f; }
  if (n === 'barrita') { const f = new TALLER.Forma(); H.agarre(f, [-0.2, 0, 0], [-0.07, 0, 0], 0.016); H.agarre(f, [0.07, 0, 0], [0.2, 0, 0], 0.016); f.eje('acero', [-0.08, 0, 0], [0.08, 0, 0], 0.012); f.eje('acero', [0, 0, 0], [0, 0.06, 0], 0.009); return f; }
  return _de2(n);
};
