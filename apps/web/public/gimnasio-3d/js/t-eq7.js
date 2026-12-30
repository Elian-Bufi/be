/*
 * Los ejercicios que se hacen en casa o con poco, y los parientes de los que ya estaban. Mismo idioma que los del gimnasio
 * (t-eq1.js): un gesto es una función de k, de 0 (posición inicial) a 1 (la otra punta), y las medidas salen del cuerpo.
 */
const EN_CASA = (() => {
  const nuevos = []; const sin = (g) => { const { cosas, ...r } = g; return r; };
  const agrega = (eq, g, toma, ...iguales) => { suma(eq, g); const i = EQ3[eq].gestos.length - 1; for (const n of [g.n, ...iguales]) { if (GESTO_DE.has(n)) continue; GESTO_DE.set(n, [[eq, i]]); nuevos.push(n); } (window.TOMAS ??= {})[g.n] = { a: toma[0], m: toma[0], e: toma[1], z: {} }; };
  const S = 0.03; // el alto de la colchoneta
  const parado = (m, x = 0.13) => ({ pel: [0, m.pie, 0], inc: 0.02, pies: PISO(x), punta: [0.16, 0, 1] });
  /** La cadera va atrás con la espalda derecha: `z` cuánto va atrás, `g` cuánto dobla la rodilla. */
  const bisagra = (m, inc, z, g, x = 0.13) => ({ pel: [0, m.tob + Math.sqrt((pierna(m, g) * 0.995) ** 2 - z * z), z], inc, pies: PISO(x), punta: [0.16, 0, 1], rod: [0.12, 0, 1] });
  /** Cada brazo con lo suyo: el izquierdo de una pose y el derecho de otra. */
  const mitades = (a, b) => Object.fromEntries(Object.keys(a).map((k) => [k, Array.isArray(a[k]) && a[k].length === 2 ? [a[k][0], b[k][1]] : a[k]]));
  const colgando = (m, p, abre = 0.24) => m.brazos(p, [abre, -1, 0.02], [0.05, -1, 0.08], [1, 0, 0]);
  /** Las manos en la cintura, con los codos hacia los costados. */
  const enCintura = (m, p) => ({ manos: [-1, 1].map((s) => m.enPecho(p, [s * 0.165, 0.1, 0.07])), codosEn: [-1, 1].map((s) => m.enPecho(p, [s * 0.4, 0.2, -0.09])), mano: 'abierta', dorsos: [[-0.5, 0.2, 1], [0.5, 0.2, 1]] });
  /** Las manos detrás de la cabeza: acompañan, no tiran. */
  const trasLaCabeza = (m, p) => ({ manos: [-1, 1].map((s) => m.enPecho(p, [s * 0.075, m.hs + 0.17, -0.075])), codosEn: [-1, 1].map((s) => m.enPecho(p, [s * 0.4, m.hs + 0.17, 0.03])), mano: 'abierta', dorsos: [-1, 1].map((s) => { const [a, b] = [m.enPecho(p, [0, 0, 0]), m.enPecho(p, [s * 0.3, 0, -1])]; return b.map((v, i) => v - a[i]); }) });
  const manual = 'mancuernero'; const par2 = (kg) => [`mancuerna-${kg}`, `mancuerna-${kg}`];
  const lento = { ritmo: [1.8, 0.35, 1.2, 0.5], fuerza: 'vuelta' }; const sube = { ritmo: [1.2, 0.35, 1.7, 0.4], fuerza: 'ida' };

  // ─── De pie, con el propio peso ───
  agrega(manual, { n: 'Sentadilla con peso corporal', quien: 'mujer', lugar: [0, 0.95], ve: [2.3, 1.2, 2], ...lento, pose(k, t, m) {
    const u = suave(k * 1.3); const p = { pel: [0, mez(m.pie, m.tob + m.canilla * 0.84, k), mez(0, -m.muslo * 0.62, k)], inc: mez(0.02, 0.52, k), pies: PISO(m.cx + 0.07) };
    return { ...p, ...m.brazos(p, mez3([0.22, -1, 0.03], [0.03, -0.04, 1], u), mez3([0.05, -1, 0.1], [-0.08, 0.02, 1], u), mez3([1, 0, 0], [0.55, 1, 0], u)), mano: 'abierta', cab: 0.42, punta: [0.36, 0, 1], rod: [0.42, 0, 1] };
  } }, [38, 0.2], 'Sentadilla');
  agrega(manual, { n: 'Sentadilla sumo', quien: 'mujer', lugar: [0, 0.95], ve: [2.3, 1.2, 2], ...lento, pose(k, t, m) {
    const x = 0.37; const z = mez(0, -0.15, k); const inc = mez(0.02, 0.2, k); const y = mez(m.tob + Math.sqrt((m.pierna * 0.992) ** 2 - (x - m.cx) ** 2), m.tob + m.canilla * 0.94, k); const c = enTronco([y, z], inc, m.hs - 0.13, m.torax + 0.1);
    return { pel: [0, y, z], inc, cab: 0.2, manos: par(0.032, ...c), mano: 'abierta', dorso: [1, 0, 0.25], antebrazo: [-0.55, 0.75, 0.35], pies: PISO(x), punta: [0.8, 0, 1], rod: [1, 0, 0.7] };
  } }, [18, 0.16]);
  const enElLugar = sin(gestoDe(manual, 'Zancadas con mancuernas'));
  agrega(manual, { ...enElLugar, n: 'Zancadas con peso corporal', quien: 'mujer', pose: (k, t, m) => { const { cosas, ejes, dorsos, codosEn, mangos, ...p } = enElLugar.pose(k, t, m); return { ...p, ...enCintura(m, p) }; } }, [60, 0.16], 'Zancadas');
  agrega(manual, { n: 'Zancadas hacia atrás', quien: 'hombre', lugar: [-0.2, 0.95], ve: [2.4, 1.3, 1.6], ritmo: [1.7, 0.3, 1.4, 0.5], fuerza: 'vuelta', pose(k, t, m) {
    // El pie de adelante no se mueve: el otro va atrás, apoya la punta y la rodilla baja derecho.
    const g1 = 1.12; const z1 = -m.muslo * 0.985; const y1 = m.tob + m.canilla + 0.012; const bola = z1 - 0.05 - m.canilla * 0.985 + Math.cos(g1) * m.planta - Math.sin(g1) * m.tob; const paso = suave(k / 0.55); const baja = suave((k - 0.25) / 0.75); const z = mez(0, z1, suave(k / 0.85)); const at = enBola(m, m.cx, 0.09 * Math.sin(PI * paso), mez(m.planta, bola, paso), g1 * suave(k / 0.6));
    const p = { pel: [0, mez(m.pie, y1, baja), z], libre: true, inc: mez(0.02, 0.1, k) }; for (const [py, pz] of [[at.pie[1] + at.suela[1] * m.tob, at.pie[2] + at.suela[2] * m.tob], [m.tob, 0]]) p.pel[1] = Math.min(p.pel[1], py + Math.sqrt(Math.max(0.01, (m.pierna * 0.99) ** 2 - (z - pz) ** 2)));
    return { ...p, ...enCintura(m, p), cab: 0.3, pies: [[-m.cx, 0, 0], at.pie], suelas: [[0, 1, 0], at.suela], puntas: [[-0.04, 0, 1], at.punta], dedos: [0, at.dedos], rod: [0.05, 0, 1] };
  } }, [60, 0.16]);
  const estocada = (m, k) => {
    const g1 = 1.12; const y1 = m.tob + m.canilla + 0.012; const bola = -0.05 - m.canilla * 0.985 + Math.cos(g1) * m.planta - Math.sin(g1) * m.tob; const zf = m.muslo * 0.985; const at = enBola(m, m.cx, 0, bola, g1 * mez(0.66, 1, k)); const at0 = enBola(m, m.cx, 0, bola, g1 * 0.66); const zm = (bola + zf) * 0.42; const alto = Math.min(...[[at0.pie[1] + at0.suela[1] * m.tob, at0.pie[2] + at0.suela[2] * m.tob], [m.tob, zf]].map(([py, pz]) => py + Math.sqrt((m.pierna * 0.985) ** 2 - (zm - pz) ** 2)));
    return { pel: [0, mez(alto, y1, k), mez(zm, 0, k)], libre: true, inc: mez(0.03, 0.09, k), cab: 0.3, pies: [[-m.cx, 0, zf], at.pie], suelas: [[0, 1, 0], at.suela], puntas: [[-0.04, 0, 1], at.punta], dedos: [0, at.dedos], rod: [0.05, 0, 1] };
  };
  agrega(manual, { n: 'Estocada fija con mancuernas', quien: 'mujer', lugar: [-0.2, 0.95], ve: [2.4, 1.3, 1.6], ...lento, cosas: par2(12), pose(k, t, m) { const p = estocada(m, k); const r = colgando(m, p, 0.34); return { ...p, ...r, cosas: enLasManos(r) }; } }, [60, 0.16]);
  agrega(manual, { n: 'Buenos días con peso corporal', quien: 'mujer', lugar: [0, 0.95], ve: [2.6, 1.15, 0.9], ...lento, pose(k, t, m) { const p = bisagra(m, mez(0.03, 1.2, k), mez(0, -0.24, k), mez(0.08, 0.45, k)); return { ...p, ...trasLaCabeza(m, p), cab: 0.25 }; } }, [120, 0.16]);
  agrega(manual, { n: 'Saltos de tijera', quien: 'mujer', lugar: [0, 0.95], ve: [1.4, 1.3, 2.7], ritmo: [0.34, 0.06, 0.34, 0.06], fuerza: 'siempre', pose(k, t, m) {
    const x = mez(m.cx * 0.8, 0.36, k); const aire = 0.07 * Math.sin(PI * lim(k)); const p = { pel: [0, aire + m.tob + Math.sqrt((m.pierna * 0.985) ** 2 - (x - m.cx) ** 2), 0], inc: 0.03, pies: par(x, aire, 0) }; const a = mez(0.18, 2.86, k);
    return { ...p, ...m.brazos(p, [Math.sin(a), -Math.cos(a), 0.08], [Math.sin(a + 0.12), -Math.cos(a + 0.12), 0.1], [Math.cos(a), Math.sin(a), -0.2]), mano: 'abierta', cab: 0.1, punta: [0.25, 0, 1], rod: [0.2, 0, 1] };
  } }, [18, 0.12]);
  agrega(manual, { n: 'Rodillas arriba', quien: 'hombre', lugar: [0, 0.95], ve: [2.3, 1.3, 1.8], ritmo: [0.3, 0.05, 0.3, 0.05], fuerza: 'siempre', pose(k, t, m) {
    // Una rodilla por vez hasta la altura de la cadera, con el brazo contrario adelante.
    const izq = Math.floor(t / 0.7) % 2 === 0; const u = suave(k); const y = m.pie + 0.015 * u; const p = { pel: [0, y, 0], libre: true, inc: 0.04 }; const b = mez(0, 1.5, u); const ro = [y - Math.cos(b) * m.muslo, Math.sin(b) * m.muslo]; const c = 0.5 * Math.sin(PI * lim(u * 0.9)); const to = (s) => { const w = suave(u * 3); return [s * m.cx, mez(m.tob, ro[0] - Math.cos(c) * m.canilla, w), mez(0, ro[1] - Math.sin(c) * m.canilla, w)]; };
    const br = (v) => m.brazos(p, [0.16, -1, mez(0.0, 0.85, v) - 0.25], [-0.08, mez(0.05, 0.85, v), 1], [1, 0, 0]); const [A, B] = [br(0.15 + 0.8 * u), br(0.15 - 0.3 * u)]; const pisa = [0, 1, 0]; const g = 0.35 * suave(u * 3); const el = [0, Math.cos(g), -Math.sin(g)]; const va = [0.05 + 0.05 * (1 - suave(u * 3)), 0.3 * suave(u * 3), 1];
    return { ...p, ...(izq ? mitades(B, A) : mitades(A, B)), cab: 0.1, pies: izq ? [null, [m.cx, 0.015 * u, 0]] : [[-m.cx, 0.015 * u, 0], null], tobillos: izq ? [to(-1), null] : [null, to(1)], suelas: izq ? [el, pisa] : [pisa, el], puntas: izq ? [[-va[0], va[1], 1], [0.1, 0, 1]] : [[-0.1, 0, 1], va], rod: [0.03, 0.2, 1] };
  } }, [50, 0.14]);

  // ─── En el piso ───
  const FE = (m) => { const F = enBola(m, m.cx * 0.75, S + 0.004, 0.02, 1.36, 0); return { F, A: [F.pie[1] + F.suela[1] * m.tob, F.pie[2] + F.suela[2] * m.tob], L: m.pierna * 0.998, pies: { pies: [[-F.pie[0], F.pie[1], F.pie[2]], F.pie], suela: F.suela, punta: [0, F.punta[1], F.punta[2]], dedos: [F.dedos, F.dedos], rod: [0.02, -1, 0.1] } }; };
  const DE_RODILLAS = (m) => { const y = S + m.fRodilla * 0.72; return { A: [y, 0], L: m.muslo * 0.998, pies: { pies: [null, null], tobillos: par(m.cx * 0.85, y, -m.canilla * 0.999), suela: [0, -1, 0], punta: [0, -0.1, -1], rod: [0.02, -1, 0.35] } }; };
  /** Las manos no se mueven: el cuerpo entero gira sobre los pies (o las rodillas), derecho como una tabla. */
  const flexion = (m, k, apoya, x, codo, hondo = 0.17) => {
    const { A, L } = apoya; const nudo = m.antebrazo - m.radio - 0.004; const tabla = (alto) => { let e = 0; let p; let h; for (let i = 0; i < 5; i++) { const a = Math.asin(lim((alto - e - A[0]) / (L + m.hs), -0.5, 0.9)); p = { pel: [0, A[0] + Math.sin(a) * L, A[1] + Math.cos(a) * L], libre: true, inc: PI / 2 - a }; h = m.hombro(p, 1, [x, S, p.pel[2] + m.hs]); e += h[1] - alto; } return { p, h }; };
    const arriba = S + 0.035 + Math.sqrt(((m.humero + m.radio) * 0.99) ** 2 - (x - m.hx) ** 2); const z = tabla(arriba).h[2] + nudo * 0.75; const { p } = tabla(mez(arriba, S + hondo, k));
    return { ...p, cab: 0.98, manos: par(x, S, z), mano: 'apoyada', codo, ...apoya.pies };
  };
  const flexa = { ritmo: [1.5, 0.25, 1, 0.4], fuerza: 'vuelta', lugar: [-0.72, -0.66], ve: [2.3, 0.85, 1.6] };
  agrega('piso', { n: 'Flexiones de brazos', quien: 'hombre', ...flexa, pose: (k, t, m) => flexion(m, k, FE(m), m.hx + 0.09, [0.9, 0.3, -1]) }, [60, 0.2]);
  agrega('piso', { n: 'Flexiones de brazos con rodillas apoyadas', quien: 'mujer', ...flexa, lugar: [-0.72, -0.36], pose: (k, t, m) => flexion(m, k, DE_RODILLAS(m), m.hx + 0.09, [0.9, 0.3, -1], m.fMuslo + 0.1) }, [52, 0.2]);
  agrega('piso', { n: 'Flexiones diamante', quien: 'hombre', ...flexa, pose: (k, t, m) => ({ ...flexion(m, k, FE(m), 0.055, [0.75, 0.3, -1], 0.2), dedosA: [-0.45, 0, 1] }) }, [60, 0.24]);
  agrega('piso', { n: 'Plancha alta', quien: 'mujer', ...flexa, quieto: true, ritmo: [2, 1, 2, 1], fuerza: 'siempre', pose: (k, t, m) => flexion(m, 0.012 + 0.012 * Math.sin(t * 1.7), FE(m), m.hx, [0.6, -0.3, -0.6]) }, [62, 0.16]);
  agrega('piso', { n: 'Escaladores', quien: 'hombre', ...flexa, ritmo: [0.3, 0.06, 0.3, 0.06], fuerza: 'siempre', pose(k, t, m) {
    const ap = FE(m); const p = flexion(m, 0, ap, m.hx, [0.6, -0.3, -0.6]); const izq = Math.floor(t / 0.72) % 2 === 0; const u = suave(k); const [hy, hz] = [p.pel[1], p.pel[2]]; const to = (s) => [s * m.cx * 0.85, mez(ap.A[0], hy - m.muslo * 0.42 - 0.06, u) + 0.1 * Math.sin(PI * u), mez(ap.A[1], hz + m.muslo * 0.86 - m.canilla * 0.93, suave(u * 1.1))]; const F = ap.F; const su = mez3(F.suela, [0, -0.1, 1], u); const pu = mez3([0, F.punta[1], F.punta[2]], [0, -1, 0.1], u);
    return { ...p, pies: izq ? [null, F.pie] : [[-F.pie[0], F.pie[1], F.pie[2]], null], tobillos: izq ? [to(-1), null] : [null, to(1)], suela: undefined, punta: undefined, suelas: izq ? [su, F.suela] : [F.suela, su], puntas: izq ? [pu, F.punta] : [[0, F.punta[1], F.punta[2]], pu], dedos: izq ? [mez(F.dedos, 0, u), F.dedos] : [F.dedos, mez(F.dedos, 0, u)], rods: [-1, 1].map((s) => ((s < 0) === izq ? [s * (0.05 + 0.6 * Math.sin(PI * u)), 0.2, 1] : [s * 0.02, -1, 0.1])), rod: undefined };
  } }, [62, 0.18]);
  const tendida = (m, k) => ({ pel: [0, S + Math.max(m.cola, m.espalda) - 0.014, 0], libre: true, inc: -PI / 2 - 0.02 });
  agrega('piso', { n: 'Elevación de piernas acostado', quien: 'mujer', lugar: [-0.72, 0.1], ve: [2.3, 0.95, 1.7], ritmo: [1.3, 0.3, 1.8, 0.3], fuerza: 'ida', pose(k, t, m) {
    const p = tendida(m); const b = mez(0.07, 1.48, k); const R = m.pierna * 0.99; const [y, z] = [p.pel[1], p.pel[2]]; const to = [y + Math.sin(b) * R, z + Math.cos(b) * R];
    return { ...p, cab: 0.97, manos: par(m.hx + 0.1, S, z - m.hs + m.brazo * 0.92), mano: 'apoyada', dedosA: [0.05, 0, 1], codo: [1, 0.2, 0], pies: [null, null], tobillos: par(m.cx * 0.8, ...to), suela: [0, -Math.sin(b + 0.35), -Math.cos(b + 0.35)], punta: [0.05, Math.cos(b + 0.35), -Math.sin(b + 0.35)], rod: [0.02, Math.cos(b), -Math.sin(b)] };
  } }, [62, 0.2]);
  agrega('piso', { n: 'Abdominales completos', quien: 'hombre', lugar: [-0.72, 0.2], ve: [2.3, 0.95, 1.7], ritmo: [1.4, 0.3, 1.7, 0.3], fuerza: 'ida', pose(k, t, m) {
    // Primero se despegan los hombros y después la cintura: la espalda se enrolla y arriba se endereza.
    const y0 = S + Math.max(m.cola, m.espalda) - 0.014; const p = { pel: [0, mez(y0, S + m.atras, suave(k * 1.3)), 0], libre: true, inc: mez(-PI / 2 - 0.02, -0.16, suave((k - 0.12) / 0.88)), curva: 0.62 * Math.sin(PI * lim(k * 0.86 + 0.04)) };
    return { ...p, cab: mez(0.97, 0.2, k), ...cruzados(m, p), pies: par(m.cx + 0.01, S, m.muslo * 1.04), punta: [0.1, 0, 1], rod: [0.1, 1, 0.2] };
  } }, [62, 0.18]);
  agrega('piso', { n: 'Press de pecho en el piso con mancuernas', quien: 'hombre', lugar: [-0.72, 0.2], ve: [2.1, 1.1, 1.9], ritmo: [1.6, 0.3, 1.1, 0.4], fuerza: 'vuelta', cosas: par2(16), pose(k, t, m) {
    const p = tendida(m); const a = mez(1.46, 0.02, k); const r = m.brazos(p, [Math.cos(a) * 0.86, Math.sin(a), Math.cos(a) * 0.52], [mez(-0.1, 0, k), 1, 0], [0.35, 0, -1]);
    return { ...p, ...r, cab: 0.97, pies: par(m.cx + 0.05, S, m.muslo * 1.04), punta: [0.12, 0, 1], rod: [0.12, 1, 0.2], cosas: enLasManos(r) };
  } }, [150, 0.42]);

  // ─── Con mancuernas ───
  agrega(manual, { n: 'Peso muerto con mancuernas', quien: 'hombre', lugar: [0, 0.95], ve: [2.6, 1.15, 0.9], ...lento, cosas: par2(20), pose(k, t, m) {
    const u = suave(k * 1.05); const x = 0.27; const p0 = { pel: [0, m.tob + pierna(m, 0.12) - 0.002, -0.02], inc: 0, libre: true }; const z0 = 0.02; const by = mez(llega(m, p0, x, z0, -1), m.tob + m.canilla * 0.42, k); const bz = mez(z0, 0.1, u); const r = conBarra(m, { x, y: by, z: bz, tobillo: [m.tob, 0], D: pierna(m, mez(0.12, 1.3, u)), lleva: mez(0, 0.02, u) });
    return { ...r, libre: true, cab: 0.75, manos: par(x, by, bz), dorso: [1, 0, 0], pies: PISO(m.cx + 0.02), punta: [0.12, 0, 1], rod: [0.14, 0, 1], codo: [1, 0, -0.35], cosas: par(x, by, bz).map((h) => [...h, { eje: [0, 0, 1] }]) };
  } }, [125, 0.16]);
  agrega(manual, { n: 'Elevaciones frontales', quien: 'mujer', lugar: [0, 0.95], ve: [1.9, 1.35, 2.2], ...sube, cosas: par2(6), pose(k, t, m) { const p = { ...parado(m), inc: -0.01 }; const a = mez(0.32, 1.55, k); const r = m.brazos(p, [0.08, -Math.cos(a), Math.sin(a)], [-0.02, -Math.cos(a - 0.05), Math.sin(a - 0.05)], [0, Math.sin(a), Math.cos(a)]); return { ...p, ...r, cosas: enLasManos(r) }; } }, [40, 0.18]);
  agrega(manual, { n: 'Press Arnold', quien: 'hombre', lugar: [0, 0.95], ve: [2.1, 2.05, 2], ...sube, cosas: [...par2(12), 'banco-alto'], pose(k, t, m) {
    // Sentado. Arranca con las palmas hacia la cara y los codos adelante; al subir se abren y las palmas giran hacia el frente.
    const p = sentado(m, 0.46, 0.5, -0.17, 0.14); const g = suave(k * 1.5) * PI; const u = suave(k); const med = [0.95, 0.05, 0.3]; const hum = u < 0.5 ? mez3([0.1, -0.72, 0.72], med, u * 2) : mez3(med, [0.24, 0.97, 0.06], u * 2 - 1); const r = m.brazos(p, hum, [mez(0.02, -0.1, u), 1, 0.02], [Math.sin(g) * 0.9 + 0.05, 0, Math.cos(g)]);
    return { ...p, ...r, cab: 0.2, pies: par(0.24, 0, p.pel[2] + m.muslo * 0.98), rod: [0.35, 1, 0.6], punta: [0.25, 0, 1], cosas: [...enLasManos(r), [0, 0, 0]] };
  } }, [30, 0.16]);
  const curl = (m, p, k) => { const a = mez(0.16, 2.3, k); return m.brazos(p, [0.24, -1, mez(0.02, 0.08, k)], [mez(0.2, 0.1, k), -Math.cos(a), Math.sin(a)], [0, -Math.sin(a), -Math.cos(a)]); };
  agrega(manual, { n: 'Curl de bíceps alternado con mancuernas', quien: 'hombre', lugar: [0, 0.95], ve: [1.9, 1.35, 2.2], ritmo: [1.1, 0.25, 1.4, 0.25], fuerza: 'ida', cosas: par2(12), pose(k, t, m) { const p = parado(m); const [A, B] = [curl(m, p, k), curl(m, p, 0)]; const r = Math.floor(t / 3) % 2 ? mitades(A, B) : mitades(B, A); return { ...p, ...r, cosas: enLasManos(r) }; } }, [24, 0.2]);
  agrega(manual, { n: 'Extensión de tríceps sobre la cabeza con mancuerna', quien: 'mujer', lugar: [0, 0.95], ve: [2.1, 1.7, -1.6], ...sube, cosas: ['mancuerna-6'], pose(k, t, m) {
    // El codo queda alto y quieto, al lado de la cabeza; la otra mano va en la cintura.
    const p = { ...parado(m), inc: -0.02 }; const hum = [0.14, 1, mez(0.04, 0.0, k)]; const r = m.brazos(p, hum, mez3([-0.34, -0.5, -0.8], [0.02, 1, -0.03], suave(k)), [1, 0, 0.2]); const c = enCintura(m, p);
    return { ...p, manos: [c.manos[0], r.manos[1]], codosEn: [c.codosEn[0], r.codosEn[1]], dorsos: [c.dorsos[0], r.dorsos?.[1] ?? null], ejes: [null, r.mangos[1]], mano: ['abierta', 'puño'], cab: 0, cosas: [enLasManos(r)[1]] };
  } }, [150, 0.12]);
  const aUnBrazo = gestoDe('banco', 'Remo con mancuerna a un brazo');
  agrega('banco', { ...aUnBrazo, n: 'Patada de tríceps con mancuerna', quien: 'mujer', ...sube, cosas: ['mancuerna-6'], pose(k, t, m) {
    // Mano y rodilla en el banco. El codo queda alto, pegado al cuerpo, y lo único que se mueve es el antebrazo.
    const q = aUnBrazo.pose(1, t, m); const p = { pel: q.pel, inc: q.inc, libre: true }; const i = q.inc; const a = mez(-0.12, 1.5, k); const r = m.brazos(p, [0.2, -Math.cos(i) + 0.2, -Math.sin(i)], [mez(0.12, 0.02, k), -Math.cos(a), -Math.sin(a)], [1, 0, 0]);
    return { ...q, torsion: 0, manos: [q.manos[0], r.manos[1]], codosEn: [q.codosEn[0], r.codosEn[1]], dorsos: [q.dorsos[0], r.dorsos?.[1] ?? null], cosas: [enLasManos(r)[1]] };
  } }, [60, 0.2]);
  agrega(manual, { n: 'Remo al mentón con mancuernas', quien: 'mujer', lugar: [0, 0.95], ve: [1.9, 1.35, 2.2], ...sube, cosas: par2(8), pose(k, t, m) { const p = parado(m); const r = m.brazos(p, mez3([0.1, -1, 0.32], [0.9, 0.16, 0.36], suave(k)), mez3([-0.12, -1, 0.36], [-0.92, -0.42, 0.42], suave(k)), [0.1, 0, 1]); return { ...p, ...r, cosas: enLasManos(r) }; } }, [30, 0.16]);
  agrega(manual, { n: 'Encogimientos de hombros con mancuernas', quien: 'hombre', lugar: [0, 0.95], ve: [2.1, 1.7, -1.6], ...sube, cosas: par2(24), pose(k, t, m) { const p = { ...parado(m), encoge: mez(-0.05, 0.42, k) }; const r = colgando(m, p, 0.2); return { ...p, ...r, cosas: enLasManos(r) }; } }, [150, 0.18]);
  agrega('banco', { n: 'Aperturas con mancuernas', quien: 'hombre', ve: [2.1, 1.5, 1.9], ritmo: [1.8, 0.3, 1.3, 0.4], fuerza: 'vuelta', cosas: par2(10), pose(k, t, m) {
    const p = { ...acostado(m, 0.46, 0.32), adelanta: -0.1 }; const a = mez(1.42, -0.08, k); const r = m.brazos(p, [Math.cos(a), Math.sin(a), 0.12], [Math.cos(a + 0.34), Math.sin(a + 0.34), 0.1], [Math.sin(a + 0.34), -Math.cos(a + 0.34), 0]);
    return { ...p, ...r, cab: 1, pies: par(0.27, 0, 0.32 + m.muslo * 0.86), rod: [0.3, 1, 0.7], punta: [0.25, 0, 1], cosas: enLasManos(r) };
  } }, [150, 0.4]);

  // ─── Con barra ───
  const alHombro = (m, y, z, inc) => { const [a, h] = [m.hs + 0.05, -m.espalda * 0.9 - 0.012]; return enTronco([y, z], inc, a, h); };
  const barra = (by, bz) => ({ barra: corre(0, by - 1.352, bz - 0.59) });
  agrega('rack', { n: 'Buenos días con barra', quien: 'hombre', ve: [2.6, 1.15, 0.9], ...lento, pose(k, t, m) { const inc = mez(0.06, 1.15, k); const p = bisagra(m, inc, mez(-0.02, -0.25, k), mez(0.08, 0.45, k), m.cx + 0.05); const [by, bz] = alHombro(m, p.pel[1], p.pel[2], inc); return { ...p, cab: 0.65, manos: par(m.hx + 0.2, by, bz), antebrazo: [0.06, Math.cos(inc - 0.15), Math.sin(inc - 0.15)], piezas: barra(by, bz) }; } }, [130, 0.2]);
  agrega('rack', { n: 'Sentadilla frontal con barra', quien: 'mujer', ve: [2.7, 1.25, 2.3], ritmo: [2, 0.35, 1.3, 0.5], fuerza: 'vuelta', pose(k, t, m) {
    // La barra descansa adelante, sobre los hombros, con los codos altos; por eso la espalda va más derecha.
    const inc = mez(0.02, 0.36, k); const y = mez(m.pie, m.tob + m.canilla * 0.84, k); const z = mez(-0.02, -m.muslo * 0.56, k); const [by, bz] = enTronco([y, z], inc, m.hs + 0.02, m.hz + 0.085); return { pel: [0, y, z], inc, cab: 0.3, manos: par(m.hx + 0.05, by, bz), mano: 'gancho', antebrazo: [-0.05, 0.6, -0.85], codo: [0.25, -0.4, 1], dorso: [0, -0.8, -0.5], pies: PISO(m.cx + 0.07), punta: [0.36, 0, 1], rod: [0.4, 0, 1], piezas: barra(by, bz) };
  } }, [36, 0.2]);
  agrega('rack', { n: 'Zancadas con barra', quien: 'hombre', ve: [2.4, 1.3, 1.6], ...lento, pose(k, t, m) { const p = estocada(m, k); const [by, bz] = alHombro(m, p.pel[1], p.pel[2], p.inc); return { ...p, manos: par(m.hx + 0.2, by, bz), antebrazo: [0.06, 1, 0.22], piezas: barra(by, bz) }; } }, [52, 0.18]);

  // ─── Más de pie ───
  agrega(manual, { n: 'Sentadilla con salto', quien: 'hombre', lugar: [0, 0.95], ve: [2.3, 1.3, 2], ritmo: [0.75, 0.15, 0.42, 0.06], fuerza: 'vuelta', pose(k, t, m) {
    // Arranca en el aire: cae con la punta del pie, frena doblando las rodillas y vuelve a salir.
    const aire = 0.26 * (1 - lim(k / 0.4)) ** 1.6; const u = suave((k - 0.12) / 0.88); const g = 0.75 * lim(aire / 0.16); const F = enBola(m, m.cx + 0.06, aire, m.planta, g, 0.3); const p = { pel: [0, aire + m.planta * Math.sin(g) + mez(m.pie, m.tob + m.canilla * 0.95, u), mez(0, -m.muslo * 0.56, u)], inc: mez(0.02, 0.66, u) };
    return { ...p, ...m.brazos(p, mez3([0.2, -0.95, -0.42], [0.06, -0.3, 1], u), mez3([0, -1, 0.05], [-0.12, 0.35, 1], u), mez3([1, 0, 0], [1, 0.3, 0], u)), mano: 'abierta', cab: 0.4, pies: [[-F.pie[0], F.pie[1], F.pie[2]], F.pie], suela: F.suela, punta: F.punta, dedos: [F.dedos, F.dedos], rod: [0.36, 0, 1] };
  } }, [46, 0.14]);
  agrega(manual, { n: 'Trote en el lugar', quien: 'mujer', lugar: [0, 0.95], ve: [2.3, 1.3, 1.8], ritmo: [0.22, 0.04, 0.22, 0.02], fuerza: 'siempre', pose(k, t, m) {
    const izq = Math.floor(t / 0.5) % 2 === 0; const u = suave(k); const y = m.pie - 0.02 + 0.045 * u; const p = { pel: [0, y, 0], libre: true, inc: 0.06 }; const b = 0.72 * u; const ro = [y - Math.cos(b) * m.muslo, Math.sin(b) * m.muslo]; const c = 1.15 * u; const to = (s) => { const w = suave(u * 2.5); return [s * m.cx, mez(m.tob, ro[0] - Math.cos(c) * m.canilla, w), mez(0, ro[1] - Math.sin(c) * m.canilla, w)]; };
    const br = (v) => m.brazos(p, [0.18, -1, 0.75 * v], [-0.12, 0.35 * v + 0.1, 1], [1, 0, 0]); const [A, B] = [br(u), br(-u * 0.8)]; const F = enBola(m, m.cx, 0.02 * u, m.planta, 0.22 * u); const g = c + 0.1 * suave(u * 3); const el = [0, Math.cos(g), Math.sin(g)]; const pu = [0.05, -Math.sin(g), Math.cos(g)];
    return { ...p, ...(izq ? mitades(B, A) : mitades(A, B)), cab: 0.1, pies: izq ? [null, F.pie] : [[-F.pie[0], F.pie[1], F.pie[2]], null], tobillos: izq ? [to(-1), null] : [null, to(1)], suelas: izq ? [el, F.suela] : [F.suela, el], puntas: izq ? [[-pu[0], pu[1], pu[2]], F.punta] : [[-F.punta[0], F.punta[1], F.punta[2]], pu], dedos: izq ? [0, F.dedos] : [F.dedos, 0], rod: [0.03, 0.1, 1] };
  } }, [46, 0.14]);
  /** Los pies bien separados: la cadera va hacia un costado y la otra pierna queda estirada. Un lado por vez. */
  const alCostado = (m, k, t, ciclo, x, hondo) => { const s = Math.floor(t / ciclo) % 2 ? -1 : 1; const z = mez(0, -m.muslo * 0.4, k); const alto = m.tob + Math.sqrt((m.pierna * 0.99) ** 2 - (x - m.cx) ** 2); const y = mez(alto, m.tob + m.canilla * hondo, k); /* la cadera se corre hasta donde llega la pierna estirada */ const llegaA = Math.sqrt(Math.max(0, (m.pierna * 0.985) ** 2 - (y - m.tob) ** 2 - z * z)) + m.cx - x; const px = Math.max(0, Math.min(mez(0, x - m.cx * 0.75, k), llegaA)) * s; return { s, p: { pel: [px, y, z], inc: mez(0.03, 0.62, k), pies: PISO(x), punta: [0.22, 0, 1], rod: [0.35, 0, 1], cab: 0.45 } }; };
  agrega(manual, { n: 'Estocada lateral', quien: 'mujer', lugar: [0, 0.95], ve: [1.4, 1.3, 2.6], ritmo: [1.5, 0.3, 1.2, 0.4], fuerza: 'vuelta', pose(k, t, m) { const { p } = alCostado(m, k, t, 3.4, 0.46, 1.02); const c = m.enPecho(p, [0, m.hs - 0.12, m.torax + 0.11]); return { ...p, manos: [-1, 1].map((s) => [c[0] + s * 0.032, c[1], c[2]]), mano: 'abierta', dorso: [1, 0, 0.25], antebrazo: [-0.55, 0.75, 0.35] }; } }, [14, 0.14]);
  agrega(manual, { n: 'Sentadilla cosaca', quien: 'hombre', lugar: [0, 0.95], ve: [1.4, 1.3, 2.6], ritmo: [1.9, 0.4, 1.5, 0.4], fuerza: 'vuelta', pose(k, t, m) { const { p } = alCostado(m, k, t, 4.2, 0.5, 0.78); const u = suave(k * 1.3); return { ...p, ...m.brazos(p, mez3([0.22, -1, 0.03], [0.03, -0.04, 1], u), mez3([0.05, -1, 0.1], [-0.12, 0.02, 1], u), mez3([1, 0, 0], [0.55, 1, 0], u)), mano: 'abierta' }; } }, [14, 0.14]);
  agrega(manual, { n: 'Peso muerto a una pierna con mancuerna', quien: 'hombre', lugar: [0, 0.95], ve: [2.6, 1.2, 1], ...lento, cosas: ['mancuerna-14'], pose(k, t, m) {
    // La pierna de atrás y la espalda se mueven juntas, como una sola tabla; la mancuerna baja del lado de esa pierna.
    const inc = mez(0.02, 1.36, k); const z = mez(0, -0.12, k); const p = { pel: [mez(0, m.cx * 0.55, k), m.tob + Math.sqrt((pierna(m, mez(0.06, 0.42, k)) * 0.995) ** 2 - z * z), z], inc, libre: true }; const a = mez(0.0, 1.32, suave(k * 1.05)); const R = m.pierna * mez(0.985, 0.97, k); const to = [p.pel[0] - m.cx, p.pel[1] - Math.cos(a) * R + (1 - Math.cos(a * 0.5)) * 0.02, p.pel[2] - Math.sin(a) * R]; const r = m.brazos(p, [0.16, -1, 0.02], [0.03, -1, 0.05], [1, 0, 0]); const w = m.brazos(p, [mez(0.2, 0.7, k), -1, 0], [0.05, -1, 0.1], [1, 0, 0]);
    return { ...p, ...mitades(r, w), cab: 0.75, pies: [null, [m.cx, 0, 0]], tobillos: [to, null], suelas: [[0, Math.cos(a), Math.sin(a)], [0, 1, 0]], puntas: [[-0.05, -Math.sin(a), Math.cos(a)], [0.1, 0, 1]], rod: [0.05, mez(0, -0.8, k), 1], mano: ['puño', 'abierta'], cosas: [enLasManos(r)[0]] };
  } }, [118, 0.14]);
  agrega(manual, { n: 'Flexión lateral de tronco con mancuerna', quien: 'mujer', lugar: [0, 0.95], ve: [1.4, 1.35, 2.6], ritmo: [1.4, 0.3, 1.2, 0.3], fuerza: 'vuelta', cosas: ['mancuerna-12'], pose(k, t, m) {
    const p = { ...parado(m), inc: 0, ladeo: mez(-0.1, 0.56, k) }; const c = trasLaCabeza(m, p); const r = m.brazos(p, [0.14, -1, 0.02], [0.03, -1, 0.05], [1, 0, 0]);
    return { ...p, manos: [r.manos[0], c.manos[1]], codosEn: [r.codosEn[0], c.codosEn[1]], dorsos: [r.dorsos?.[0] ?? null, c.dorsos[1]], ejes: [r.mangos[0], null], mano: ['puño', 'abierta'], cab: 0.3, cosas: [enLasManos(r)[0]] };
  } }, [12, 0.14]);
  agrega(manual, { n: 'Elevación de puntas de pie', quien: 'hombre', lugar: [0, 0.95], ve: [2.3, 0.9, 1.8], ritmo: [0.8, 0.4, 0.9, 0.3], fuerza: 'ida', pose(k, t, m) {
    // Apoyado en los talones, sube las puntas hacia la canilla.
    const g = 0.42 * suave(k); const x = m.cx + 0.03; const pie = [x, Math.sin(g) * m.talon, (Math.cos(g) - 1) * m.talon]; const p = { pel: [0, pie[1] + m.tob * Math.cos(g) + m.pierna * 0.992, -0.02 - 0.02 * k], libre: true, inc: mez(0.03, 0.1, k) };
    return { ...p, ...colgando(m, p, 0.22), mano: 'abierta', cab: 0.3, pies: [[-pie[0], pie[1], pie[2]], pie], suela: [0, Math.cos(g), -Math.sin(g)], punta: [0.16, Math.sin(g), Math.cos(g)], rod: [0.12, 0, 1] };
  } }, [48, 0.12]);

  // ─── Más en el piso ───
  const boca = { lugar: [-0.72, 0.1], ve: [2.3, 0.95, 1.7] };
  agrega('piso', { n: 'Crunch inverso', quien: 'mujer', ...boca, ritmo: [1.1, 0.35, 1.5, 0.3], fuerza: 'ida', pose(k, t, m) {
    // Las rodillas van hacia el pecho y la cola se despega: los hombros no se mueven del piso.
    const zs = -0.45; const cu = mez(0, 0.46, k); const mano = [m.hx + 0.12, S + 0.014, zs + m.brazo * 0.86]; const p = colgado(m, -PI / 2 - cu, mano, () => [S + m.espalda - 0.018 + 0.03 * k, zs], { curva: cu }); const b = mez(1.5, 2.45, k); const [y, z] = [p.pel[1], p.pel[2]]; const ro = [y + Math.sin(b) * m.muslo, z + Math.cos(b) * m.muslo]; const c = mez(0.05, 0.45, k);
    return { ...p, cab: PI / 2 / (PI / 2), manos: [[-mano[0], mano[1], mano[2]], mano], mano: 'apoyada', dedosA: [0.08, 0, 1], codosEn: par(m.hx + 0.1, S + 0.07, zs + m.humero * 0.95), pies: [null, null], tobillos: par(m.cx * 0.8, ro[0] + Math.sin(c) * m.canilla, ro[1] + Math.cos(c) * m.canilla), suela: [0, -Math.sin(c + 0.3), -Math.cos(c + 0.3)], punta: [0.04, Math.cos(c + 0.3), -Math.sin(c + 0.3)], rod: [0.06, Math.sin(b), Math.cos(b)] };
  } }, [64, 0.18]);
  /** Una pierna de quien está boca arriba: `b`, cuánto sube el muslo desde el piso; `c`, hacia dónde va la canilla. */
  const alAire = (m, p, s, b, c) => { const [y, z] = [p.pel[1], p.pel[2]]; const ro = [y + Math.sin(b) * m.muslo * 0.995, z + Math.cos(b) * m.muslo * 0.995]; const f = c + 0.3; return { to: [s * m.cx * 0.85, ro[0] + Math.sin(c) * m.canilla * 0.995, ro[1] + Math.cos(c) * m.canilla * 0.995], su: [0, -Math.sin(f), -Math.cos(f)], pu: [0.03 * s, Math.cos(f), -Math.sin(f)], rod: [0.04 * s, Math.cos(b), -Math.sin(b) + 0.2] }; };
  const dosAlAire = (a, b) => ({ pies: [null, null], tobillos: [a.to, b.to], suelas: [a.su, b.su], puntas: [a.pu, b.pu], rods: [a.rod, b.rod] });
  agrega('piso', { n: 'Bicho muerto', quien: 'hombre', ...boca, ritmo: [1.4, 0.4, 1.4, 0.4], fuerza: 'siempre', pose(k, t, m) {
    // Brazo y pierna contrarios bajan juntos, sin que la cintura se despegue; un lado por vez.
    const p = tendida(m); const otro = Math.floor(t / 3.6) % 2; const u = suave(k); const pi = (s, v) => alAire(m, p, s, mez(1.5, 0.2, v), mez(0.05, 0.14, v)); const br = (v) => { const a = mez(0.02, 1.36, v); return m.brazos(p, [0.05, Math.cos(a), -Math.sin(a)], [0.02, Math.cos(a + 0.03), -Math.sin(a + 0.03)], [1, 0, 0]); }; const [A, B] = [br(u), br(0)];
    return { ...p, ...(otro ? mitades(A, B) : mitades(B, A)), mano: 'abierta', cab: 0.97, ...dosAlAire(pi(-1, otro ? 0 : u), pi(1, otro ? u : 0)) };
  } }, [66, 0.16]);
  agrega('piso', { n: 'Abdominales en bicicleta', quien: 'mujer', ...boca, ritmo: [0.55, 0.1, 0.55, 0.1], fuerza: 'siempre', pose(k, t, m) {
    // El codo va hacia la rodilla contraria mientras la otra pierna se estira.
    const s = 1 - 2 * suave(k); const p = { ...tendida(m), curva: 0.56, torsion: -0.42 * s }; const pi = (l, v) => alAire(m, p, l, mez(0.34, 1.85, v), mez(0.26, 0.02, v)); return { ...p, ...trasLaCabeza(m, p), cab: 0.94, ...dosAlAire(pi(-1, (1 + s) / 2), pi(1, (1 - s) / 2)) };
  } }, [58, 0.2]);
  agrega('piso', { n: 'Tijeras', quien: 'mujer', ...boca, ritmo: [0.5, 0.05, 0.5, 0.05], fuerza: 'siempre', pose(k, t, m) {
    const p = { ...tendida(m), curva: 0.3 }; const [a, b] = [mez(0.62, 0.14, k), mez(0.14, 0.62, k)]; return { ...p, cab: 0.96, manos: par(m.hx + 0.08, S, p.pel[2] - m.hs + m.brazo * 0.95), mano: 'apoyada', dedosA: [0.05, 0, 1], codo: [1, 0.2, 0], ...dosAlAire(alAire(m, p, -1, a, a), alAire(m, p, 1, b, b)) };
  } }, [64, 0.18]);
  agrega('piso', { n: 'Hollow', quien: 'hombre', ...boca, quieto: true, ritmo: [2, 1, 2, 1], fuerza: 'siempre', pose(k, t, m) {
    // La cintura pegada al piso; los hombros y las piernas, apenas despegados.
    const v = 0.012 * Math.sin(t * 1.7); const p = { ...tendida(m), curva: 0.5 + v }; const a = 1.18; const r = m.brazos(p, [0.1, Math.cos(a), -Math.sin(a)], [-0.05, Math.cos(a + 0.02), -Math.sin(a + 0.02)], [1, 0, 0]); const b = 0.3 + v; return { ...p, ...r, mano: 'abierta', cab: 0.92, ...dosAlAire(alAire(m, p, -1, b, b), alAire(m, p, 1, b, b)) };
  } }, [66, 0.12]);
  agrega('piso', { n: 'Abdominales en V', quien: 'mujer', ...boca, ritmo: [1.4, 0.35, 1.8, 0.3], fuerza: 'ida', pose(k, t, m) {
    // El tronco y las piernas suben a la vez y se encuentran arriba.
    const y0 = S + Math.max(m.cola, m.espalda) - 0.014; const p = { pel: [0, mez(y0, S + m.atras * 0.98, k), 0], libre: true, inc: mez(-PI / 2 - 0.02, -0.78, k), curva: 0.3 * Math.sin(PI * lim(k * 0.8 + 0.1)) }; const b = mez(0.1, 0.86, k); const a = mez(3.0, 0.55, k); const r = m.brazos(p, [0.05, Math.sin(a), Math.cos(a)], [-0.04, Math.sin(a + 0.02), Math.cos(a + 0.02)], [1, 0, 0]);
    return { ...p, ...r, mano: 'abierta', cab: mez(0.97, 0.6, k), ...dosAlAire(alAire(m, p, -1, b, b), alAire(m, p, 1, b, b)) };
  } }, [68, 0.14]);
  agrega('piso', { n: 'Superman', quien: 'mujer', lugar: [-0.72, 0.05], ve: [2.3, 0.85, 1.6], ritmo: [1, 0.6, 1.2, 0.4], fuerza: 'ida', pose(k, t, m) {
    // Boca abajo: el pecho y las piernas se despegan juntos, con el cuello largo.
    const p = { pel: [0, S + m.pubis + 0.018, 0], libre: true, inc: PI / 2 - 0.05, curva: mez(0, -0.42, k) }; const a = mez(0.0, 0.42, k); const r = m.brazos(p, [0.16, Math.sin(a) - 0.02, 1], [-0.1, Math.sin(a) + 0.02, 1], [1, 0.4, 0]); const b = mez(-0.03, 0.24, k); const R = m.pierna * 0.992; const to = (s) => [s * m.cx, p.pel[1] + Math.sin(b) * R, p.pel[2] - Math.cos(b) * R];
    return { ...p, ...r, mano: 'abierta', cab: 0.72, pies: [null, null], tobillos: [to(-1), to(1)], suela: [0, -Math.cos(b - 0.12), Math.sin(b - 0.12)], punta: [0.05, Math.sin(b - 0.12), -Math.cos(b - 0.12)], rod: [0.03, -1, 0.05] };
  } }, [66, 0.14]);
  /** En cuatro apoyos: las manos debajo de los hombros y las rodillas debajo de la cadera. `curva` arquea o redondea la espalda. */
  const enCuatro = (m, curva = 0) => { const ry = S + m.fRodilla * 0.72; const hy = ry + m.muslo * 0.998; const z0 = -0.2; const Sy = S + 0.035 + (m.humero + m.radio) * 0.985; const p = { pel: [0, hy, z0], libre: true, inc: PI / 2 - curva * 0.5, curva }; for (let i = 0; i < 6; i++) p.inc -= (Sy - m.hombro(p, 1, [m.hx, S, z0 + m.hs])[1]) / m.hs; const h = m.hombro(p, 1, [m.hx, S, z0 + m.hs]); const nudo = m.antebrazo - m.radio - 0.004; return { p, z0, hy, ry, brazos: { manos: par(h[0], S, h[2] + nudo * 0.75), mano: 'apoyada', codo: [0.6, -0.3, -0.6] }, rodilla: (s) => ({ to: [s * m.cx * 0.85, ry, z0 - m.canilla * 0.999], su: [0, -1, 0], pu: [0, -0.1, -1], rod: [0.02, -1, 0.35] }) }; };
  agrega('piso', { n: 'Patada de glúteo en cuadrupedia', quien: 'mujer', lugar: [-0.72, 0], ve: [2.4, 0.95, 1.4], ritmo: [1, 0.45, 1.2, 0.3], fuerza: 'ida', pose(k, t, m) {
    // La rodilla queda doblada y la planta del pie va hacia el techo, sin arquear la cintura.
    const q = enCuatro(m); const b = suave(k) * 1.6; const c = lim(k * 1.4) * PI / 2; const ro = [q.hy - Math.cos(b) * m.muslo, q.z0 - Math.sin(b) * m.muslo]; const al = { to: [m.cx * 0.85, ro[0] + Math.sin(c) * m.canilla, ro[1] - Math.cos(c) * m.canilla], su: [0, -1, 0], pu: [0, -0.1, -1], rod: [0.02, -Math.cos(b * 0.6), 0.3] };
    return { ...q.p, ...q.brazos, cab: 0.98, ...dosAlAire(q.rodilla(-1), al) };
  } }, [74, 0.16]);
  agrega('piso', { n: 'Gato-vaca (movilidad de la columna)', quien: 'mujer', lugar: [-0.72, 0], ve: [2.4, 0.95, 1.4], ritmo: [1.8, 0.5, 1.8, 0.5], fuerza: 'siempre', pose(k, t, m) { const q = enCuatro(m, mez(-0.42, 0.72, k)); return { ...q.p, ...q.brazos, cab: mez(0.6, 1.06, k), ...dosAlAire(q.rodilla(-1), q.rodilla(1)) }; } }, [80, 0.12]);

  // ─── Con un banco ───
  agrega('banco', { n: 'Fondos entre bancos', quien: 'hombre', lugar: [0.24, 0], mira: PI / 2, ve: [2.3, 1.15, 2], ritmo: [1.5, 0.3, 1.1, 0.4], fuerza: 'vuelta', pose(k, t, m) {
    // Las manos en el borde, las piernas estiradas; baja hasta que el brazo queda paralelo al piso, con la cola cerca del banco.
    const mano = [m.hx + 0.02, 0.462, -0.12]; const en = (u) => colgado(m, mez(-0.28, 0.08, u), mano, (s) => [mez(mano[1] + Math.sqrt((m.brazo * 0.985) ** 2 - (mano[0] - s[0]) ** 2 - 0.0064), mano[1] + m.antebrazo * 0.98, u), mez(-0.05, 0.065, u)]); const p = en(k); const arriba = en(0).pel; const g = 0.5; const ty = Math.cos(g) * m.tob + Math.sin(g) * m.talon; const ta = [m.cx * 0.8, ty, arriba[2] + Math.sqrt((m.pierna * 0.988) ** 2 - (arriba[1] - ty) ** 2)];
    return { ...p, cab: 0.3, manos: [[-mano[0], mano[1], mano[2]], mano], mano: 'apoyada', dedosA: [0.1, -0.3, 1], codo: [0.25, 0.2, -1], pies: [null, null], tobillos: [[-ta[0], ta[1], ta[2]], ta], suela: [0, Math.cos(g), -Math.sin(g)], punta: [0.08, Math.sin(g), Math.cos(g)], rod: [0.06, 1, 0.2] };
  } }, [62, 0.16]);
  const enElBanco = (m) => ({ ...acostado(m, 0.46, 0.32) }); const alPiso = (m) => ({ cab: 1, pies: par(0.27, 0, 0.32 + m.muslo * 0.86), rod: [0.3, 1, 0.7], punta: [0.25, 0, 1] });
  agrega('banco', { n: 'Press francés con mancuernas', quien: 'mujer', ve: [2.2, 1.45, 1.6], ritmo: [1.5, 0.3, 1.1, 0.4], fuerza: 'vuelta', cosas: par2(8), pose(k, t, m) { const p = enElBanco(m); const a = mez(0.06, 1.95, k); const r = m.brazos(p, [0.04, 1, -0.08], [0, Math.cos(a), -Math.sin(a)], [1, 0, 0]); return { ...p, ...r, ...alPiso(m), cosas: enLasManos(r) }; } }, [70, 0.22]);
  agrega('banco', { n: 'Pullover con mancuerna', quien: 'hombre', ve: [2.2, 1.45, 1.6], ritmo: [1.7, 0.3, 1.3, 0.4], fuerza: 'vuelta', cosas: ['mancuerna-16'], pose(k, t, m) {
    const p = enElBanco(m); const a = mez(0.04, 1.72, k); const dir = [0, Math.cos(a), -Math.sin(a)]; const e = a + 0.22; const w = 0.04; const hum = conX([0, dir[1], dir[2]], m.humero, -(m.hx - w) * 0.5); const r = m.brazos(p, hum, conX([0, Math.cos(e), -Math.sin(e)], m.antebrazo, -(m.hx - w) * 0.5), [1, 0, 0]); const c = r.manos[0].map((v, i) => (v + r.manos[1][i]) / 2); const f = [0, Math.cos(e), -Math.sin(e)];
    return { ...p, ...r, mano: 'abierta', ...alPiso(m), cosas: [[c[0], c[1] + f[1] * 0.05, c[2] + f[2] * 0.05, { eje: f }]] };
  } }, [70, 0.2]);

  // ─── Más con barra ───
  agrega('rack', { n: 'Thruster con barra', quien: 'mujer', ve: [2.6, 1.6, 2.4], ritmo: [1.3, 0.3, 1.6, 0.3], fuerza: 'ida', pose(k, t, m) {
    // De la sentadilla con la barra adelante al brazo estirado, en un solo envión.
    const d = 1 - suave(k / 0.58); const e = suave((k - 0.42) / 0.58); const inc = mez(0.0, 0.34, d); const y = mez(m.pie, m.tob + m.canilla * 0.86, d); const z = mez(-0.06, -m.muslo * 0.56, d); const p = { pel: [0, y, z], inc, pies: PISO(m.cx + 0.07) }; const w = m.hx + 0.09; const h = enTronco([y, z], inc, m.hs + 0.02, m.hz + 0.085); const alto = llega(m, p, w, z + m.hz); const by = mez(h[0], alto, e); const bz = mez(h[1], z + m.hz - 0.01, suave((e - 0.35) / 0.65));
    return { ...p, cab: 0.2, cabeza: -0.14 * Math.sin(PI * e), manos: par(w, by, bz), antebrazo: [0.02, 1, mez(-0.5, 0, e)], codo: [0.5, -0.6, mez(1, 0.2, e)], punta: [0.36, 0, 1], rod: [0.4, 0, 1], piezas: barra(by, bz) };
  } }, [40, 0.14]);
  agrega('rack', { n: 'Sentadilla overhead', quien: 'hombre', ve: [2.6, 1.6, 2.4], ritmo: [2, 0.35, 1.3, 0.5], fuerza: 'vuelta', pose(k, t, m) {
    const inc = mez(0.02, 0.42, k); const y = mez(m.pie, m.tob + m.canilla * 0.86, k); const z = mez(-0.03, -m.muslo * 0.6, k); const p = { pel: [0, y, z], inc, pies: PISO(m.cx + 0.08) }; const w = m.hx + 0.34; const bz = 0.06; const by = llega(m, p, w, bz); return { ...p, cab: 0.4, manos: par(w, by, bz), antebrazo: [0.25, 1, 0], codo: [1, -0.2, -0.3], punta: [0.4, 0, 1], rod: [0.44, 0, 1], piezas: barra(by, bz) };
  } }, [40, 0.14]);
  const TARIMA = 0.042; const enTarima = (by, bz) => ({ barra: corre(0, by - 0.268, bz - 0.02) });
  agrega('plataforma', { n: 'Encogimientos de hombros con barra', quien: 'hombre', ve: [2.6, 1.3, 1.7], ...sube, pose(k, t, m) {
    const p = { pel: [0, TARIMA + m.pie, -0.08], inc: 0.05, libre: true, encoge: mez(-0.05, 0.42, k) }; const x = m.hx + 0.07; const bz = -0.08 + m.fMuslo + 0.03; const by = llega(m, p, x, bz, -1); return { ...p, cab: 0.2, manos: par(x, by, bz), codo: [1, 0, -0.35], pies: par(0.13, TARIMA, -0.08), punta: [0.14, 0, 1], rod: [0.1, 0, 1], piezas: enTarima(by, bz) };
  } }, [150, 0.18]);
  const levanta = (m, k, { x, ancho, g0, g1, abajo, lleva }) => {
    // Con los pies separados `ancho`, la pierna que se ve de costado es más corta.
    const zt = -0.09; const lado = ancho - m.cx; const D = (g) => Math.sqrt((pierna(m, g) * 0.995) ** 2 - lado * lado); const u = suave(k); const p1 = { pel: [0, TARIMA + m.tob + D(g0), zt], inc: 0, libre: true }; const z1 = zt + m.fMuslo + 0.03; const by = mez(llega(m, p1, x, z1, -1), abajo, k); const bz = mez(z1, zt + m.fCanilla + 0.05, u); const r = conBarra(m, { x, y: by, z: bz, tobillo: [TARIMA + m.tob, zt], D: D(mez(g0, g1, u)), lleva: mez(m.hz - m.fMuslo - 0.03, lleva, u) });
    return { ...r, libre: true, cab: 0.75, manos: par(x, by, bz), pies: par(ancho, TARIMA, zt), codo: [1, 0, -0.35], bar: [by, bz] };
  };
  agrega('plataforma', { n: 'Peso muerto sumo', quien: 'hombre', ve: [2.2, 1.2, 2.6], ritmo: [1.4, 0.4, 1.7, 0.5], fuerza: 'ida', pose(k, t, m) { const { bar, ...r } = levanta(m, 1 - k, { x: 0.17, ancho: 0.44, g0: 0.06, g1: 1.62, abajo: 0.268, lleva: 0.03 }); return { ...r, punta: [0.75, 0, 1], rod: [1, 0, 0.6], piezas: enTarima(...bar) }; } }, [36, 0.14]);
  agrega('plataforma', { n: 'Peso muerto con piernas rígidas', quien: 'mujer', ve: [2.8, 1.15, 0.6], ...lento, pose(k, t, m) { const { bar, ...r } = levanta(m, k, { x: m.hx + 0.07, ancho: m.cx + 0.01, g0: 0.08, g1: 0.24, abajo: TARIMA + m.tob + m.canilla * 0.52, lleva: 0.05 }); return { ...r, punta: [0.12, 0, 1], rod: [0.1, 0, 1], piezas: enTarima(...bar) }; } }, [122, 0.14]);
  const remo = gestoDe('plataforma', 'Remo inclinado con barra, agarre prono');
  agrega('plataforma', { ...remo, n: 'Remo inclinado con barra, agarre supino', quien: 'hombre', pose(k, t, m) { const q = remo.pose(k, t, m); return { ...q, manos: q.manos.map(([x, y, z]) => [Math.sign(x) * (m.hx + 0.03), y, z]), palma: true, codo: [0.35, 0, -1] }; } }, [145, 0.34]);
  agrega('press-banca', { n: 'Press de banca con agarre cerrado', quien: 'hombre', ve: [2.4, 1.55, 2], ritmo: [1.7, 0.3, 1.1, 0.4], fuerza: 'vuelta', pose(k, t, m) {
    const pz = 0.13; const w = m.hx * 0.92; const p = { ...acostado(m, 0.46, pz), adelanta: -0.08 }; const zh = pz - m.hs; const alto = llega(m, p, w, zh + 0.01); const y = mez(alto, enTronco(p.pel.slice(1), p.inc, m.hs - 0.16, m.torax + 0.016)[0], k); const z = mez(zh + 0.01, zh + 0.16, k ** 1.2);
    return { ...p, cab: 1, manos: par(w, y, z), pies: par(0.37, 0, pz + m.muslo * 0.66), rod: [0.5, 1, 0.6], punta: [0.3, 0, 1], codo: [0.45, -0.6, 0.9], piezas: { barra: corre(0, y - 0.976, z + 0.64) } };
  } }, [162, 0.44]);
  const conRecta = gestoDe('barras', 'Curl de bíceps con barra');
  agrega('barras', { ...conRecta, n: 'Curl invertido', quien: 'mujer', pose: (k, t, m) => { const { palma, ...q } = conRecta.pose(k * 0.94, t, m); return q; } }, [30, 0.2]);
  agrega('kettlebells', { n: 'Peso muerto con kettlebell', quien: 'mujer', lugar: [0, 0.95], ve: [2.3, 1.2, 2], ritmo: [1.3, 0.3, 1.6, 0.4], fuerza: 'ida', cosas: ['kettlebell-20'], pose(k, t, m) {
    const x = 0.045; const ancho = m.cx + 0.14; const D = (g) => Math.sqrt((pierna(m, g) * 0.995) ** 2 - 0.0196); const u = suave(1 - k); const p1 = { pel: [0, m.tob + D(0.06), 0], inc: 0, libre: true }; const z1 = m.fMuslo + 0.02; const by = mez(llega(m, p1, x, z1, -1), 0.27, 1 - k); const bz = mez(z1, 0.07, u); const r = conBarra(m, { x, y: by, z: bz, tobillo: [m.tob, 0], D: D(mez(0.06, 1.42, u)), lleva: mez(m.hz - m.fMuslo - 0.02, 0.05, u) });
    return { ...r, libre: true, cab: 0.72, manos: par(x, by, bz), pies: PISO(ancho), punta: [0.36, 0, 1], rod: [0.5, 0, 1], codo: [1, 0, -0.35], cosas: [[0, by, bz, 'brazo', 0]] };
  } }, [42, 0.16]);

  // ─── En la barra de dominadas ───
  agrega('torre', { ...gestoDe('torre', 'Dominadas'), n: 'Dominadas con agarre supino', quien: 'mujer', pose(k, t, m) { const p = dominada(m, k, { by: 2.255, bz: 0.06, w: m.hx + 0.01 }); return { ...p, palma: true, antebrazo: [0.02, 1, -0.05], codo: [0.2, -0.6, 1], ...piernasJuntas(m, p.pel, 0.5, -0.06) }; } }, [150, 0.1]);
  const colgada = (m, b, c, cu) => { const w = m.hx + 0.12; const p0 = dominada(m, 0, { by: 2.255, bz: 0.06, w }); const p = { ...p0, inc: p0.inc - cu * 0.7, curva: cu }; const q = colgado(m, p.inc, [w, 2.255, 0.06], (s) => [2.255 - Math.sqrt((m.brazo * 0.985) ** 2 - (w - s[0]) ** 2 - 0.0025), 0.02], { curva: cu }); p.pel = q.pel; const [y, z] = [p.pel[1], p.pel[2]]; const ro = [y - Math.cos(b) * m.muslo * 0.995, z + Math.sin(b) * m.muslo * 0.995]; const f = c - 0.5; return { ...p, cab: 0.5, pies: [null, null], tobillos: par(m.cx * 0.8, ro[0] - Math.cos(c) * m.canilla * 0.995, ro[1] + Math.sin(c) * m.canilla * 0.995), suela: [0, Math.cos(f), -Math.sin(f)], punta: [0.03, Math.sin(f), Math.cos(f)], rod: [0.04, Math.sin(b), Math.cos(b) + 0.1] }; };
  const enBarra = { ve: [2.3, 1.7, 2.1], ritmo: [1.1, 0.3, 1.6, 0.35], fuerza: 'ida' };
  agrega('torre', { n: 'Elevación de rodillas en barra', quien: 'mujer', ...enBarra, pose: (k, t, m) => colgada(m, mez(0.04, 1.78, k), mez(-0.02, 0.0, k), mez(0, 0.36, k)) }, [60, 0.06]);
  agrega('torre', { n: 'Elevación de piernas colgado', quien: 'hombre', ...enBarra, pose: (k, t, m) => colgada(m, mez(0.04, 1.56, k), mez(0.04, 1.54, k), mez(0, 0.26, k)) }, [66, 0.06]);
  agrega('torre', { n: 'Pies a la barra', quien: 'hombre', ...enBarra, ritmo: [1.6, 0.3, 2, 0.35], pose: (k, t, m) => colgada(m, mez(0.04, 2.62, k), mez(0.04, 2.74, k), mez(0, 0.7, k)) }, [70, 0.08]);

  // ─── En la polea ───
  {
    /* La torre de la derecha del equipo: el carro sube o baja hasta `y`, y la persona se para a `d` metros, de frente, de espaldas o de costado. */
    const X0 = -0.97; const carro = (y) => corre(0, y + 0.045 - 1.92, 0); const NADA = new THREE.Matrix4().makeScale(0, 0, 0);
    const frente = (d) => ({ lugar: [X0 + d, 0.08], mira: -PI / 2 }); const espalda = (d) => ({ lugar: [X0 + d, 0.08], mira: PI / 2 });
    /** Un solo cable: `fin(u)` es dónde termina; las placas suben lo que el cable sale. */
    const uno = (P, k, fin) => { const q = fin(k); return { piezas: { pilaD: corre(0, Math.max(0, 0.05 + distan(q, P) - distan(fin(0), P)), 0), carroD: carro(P[1]) }, cables: [[P, q]] }; };
    /** Lo mismo con la manija en una mano: el cable llega al ojal, y la manija mira a la polea. */
    const deUna = (P, k, brazo, i) => { const r = brazo(k); const t = rodea(resta(P, r.manos[i]), resta(r.codosEn[i], r.manos[i]), 0.2); const de = (u) => { const q = brazo(u).manos[i]; const v = resta(P, q); const l = Math.hypot(...v); return q.map((x, j) => x + (v[j] / l) * 0.19); }; const c = uno(P, k, de); const l = Math.hypot(...t); return { ...c, cables: [[P, r.manos[i].map((x, j) => x + (t[j] / l) * 0.195)]], cosas: [[...r.manos[i], { tira: t, eje: r.mangos[i] }]] }; };
    const firme = (m, inc = 0.04) => ({ pel: [0, m.tob + pierna(m, 0.22) * 0.99, 0], inc, pies: PISO(m.cx + 0.05), punta: [0.2, 0, 1], rod: [0.2, 0, 1] });
    const enPaso = (m, inc, z = 0) => ({ pel: [0, m.pie * 0.985, z], inc, pies: [[-0.13, 0, z + 0.17], [0.13, 0, z - 0.22]], punta: [0.12, 0, 1], rod: [0.06, 0, 1] });
    /** Un brazo trabaja y el otro queda en la cintura. `i`: 1, el de la izquierda. */
    const conElOtroEnLaCintura = (m, p, r) => { const c = enCintura(m, p); return { manos: [c.manos[0], r.manos[1]], codosEn: [c.codosEn[0], r.codosEn[1]], dorsos: [c.dorsos[0], r.dorsos[1]], mano: ['abierta', 'puño'] }; };
    const deLado = { ritmo: [1.3, 0.35, 1.8, 0.4], fuerza: 'ida' };

    const curl = gestoDe('barras', 'Curl de bíceps con barra');
    agrega('poleas', { n: 'Curl de bíceps en polea', quien: 'hombre', ...frente(0.5), ve: [0.9, 1.35, 2.6], ...deLado, cosas: ['barrita'], pose(k, t, m) {
      const P = [0, 0.24, 0.5]; const { piezas, ...q } = curl.pose(k, t, m); const de = (u) => { const [, y, z] = curl.pose(u, t, m).manos[1]; return [0, y - 0.05, z + 0.02]; }; const [, y, z] = q.manos[1]; const c = uno(P, k, de); const v = resta(P, [0, y, z]);
      return { ...q, manos: par(0.15, y, z), ...c, cables: [[P, [0, ...[y, z].map((x, i) => x + (v[i + 1] / Math.hypot(...v)) * 0.06)]]], cosas: [[0, y, z, { tira: [0, v[2], -v[1]], eje: [1, 0, 0] }]] };
    } }, [30, 0.2]);

    agrega('poleas', { n: 'Extensión de tríceps sobre la cabeza en polea', quien: 'mujer', ...espalda(0.62), ve: [1.4, 1.45, 2.3], ...deLado, cosas: ['cabo', 'cabo'], pose(k, t, m) {
      // De espaldas a la torre, con la polea abajo: los codos quedan altos y quietos, y solo se abre el antebrazo.
      const P = [0, 0.5, -0.62]; const p = enPaso(m, 0.12, 0.05); const br = (u) => { const e = mez(2.2, 0.12, u); return m.brazos(p, [0.1, 1, 0.24], conX([0, Math.cos(e), -Math.sin(e)], m.antebrazo, mez(0.05, 0.13, u) - m.hx - m.humero * 0.1), [1, 0, 0]); }; const r = br(k); const s = soga(r.manos, P);
      return { ...p, ...r, cab: 0.4, ...uno(P, k, (u) => soga(br(u).manos, P).punta), cosas: s.cosas };
    } }, [22, 0.14]);

    agrega('poleas', { n: 'Jalón con brazos rectos en polea', quien: 'hombre', ...frente(0.98), ve: [0.9, 1.4, 2.8], ...deLado, cosas: ['barrita'], pose(k, t, m) {
      // El codo casi no se dobla: la barra baja en arco, de la altura de los ojos a los muslos.
      const P = [0, 1.875, 0.98]; const y0 = m.tob + pierna(m, 0.2) * 0.985; const p = { pel: [0, y0, -0.12], inc: mez(0.42, 0.24, k), pies: PISO(m.cx + 0.05), punta: [0.16, 0, 1], rod: [0.16, 0, 1] };
      const br = (u) => { const a = mez(1.9, 0.2, u); return m.brazos({ ...p, inc: mez(0.42, 0.24, u) }, [0.06, -Math.cos(a), Math.sin(a)], conX([0, -Math.cos(a + 0.24), Math.sin(a + 0.24)], m.antebrazo, 0.15 - m.hx - m.humero * 0.06), [0, Math.sin(a), Math.cos(a)]); };
      const r = br(k); const [, y, z] = r.manos[1]; const v = resta(P, [0, y, z]); const l = Math.hypot(...v); const ojal = (y1, z1) => { const w = resta(P, [0, y1, z1]); const n = Math.hypot(...w); return [0, y1 + (w[1] / n) * 0.06, z1 + (w[2] / n) * 0.06]; };
      return { ...p, ...r, manos: par(0.15, y, z), cab: 0.5, ...uno(P, k, (u) => ojal(...br(u).manos[1].slice(1))), cosas: [[0, y, z, { tira: [0, v[2] / l, -v[1] / l].map((x) => -x), eje: [1, 0, 0] }]] };
    } }, [-8, 0.14]);

    agrega('poleas', { n: 'Elevación lateral en polea a un brazo', quien: 'mujer', lugar: [X0 + 0.42, -0.1], ve: [0.9, 1.35, 2.8], ...deLado, ritmo: [1.2, 0.35, 1.8, 0.4], cosas: ['manija'], pose(k, t, m) {
      // El cable cruza por delante del cuerpo: trabaja el brazo más lejano a la torre.
      const P = [-0.42, 0.2, 0.18]; const p = firme(m, 0.05); const br = (u) => m.brazos(p, [[-0.3, -1, 0], mez3([0.03, -1, 0.17], [1, -0.02, 0.24], suave(u) * 0.4 + u * 0.6)], [[0, -1, 0.2], mez3([-0.42, -1, 0.34], [1, -0.05, 0.34], u)], [[1, 0, 0], mez3([0.8, 0, 1], [0.05, 1, 0.1], u)]); const r = br(k);
      return { ...p, ...conElOtroEnLaCintura(m, p, r), cab: 0.2, ...deUna(P, k, br, 1) };
    } }, [10, 0.16]);

    agrega('poleas', { n: 'Rotación externa de hombro en polea', quien: 'hombre', lugar: [X0 + 0.75, -0.12], ve: [1.1, 1.45, 2.4], ritmo: [1.4, 0.4, 1.8, 0.4], fuerza: 'ida', cosas: ['manija'], pose(k, t, m) {
      // El codo no se despega del costado: lo que gira es el antebrazo, que va de la panza hacia afuera.
      const p = firme(m, 0.03); const br = (u) => { const a = mez(-0.92, 0.78, u); const w = [Math.sin(a), 0.02, Math.cos(a)]; return m.brazos(p, [[-0.3, -1, 0], [0.14, -1, 0.03]], [[0, -1, 0.2], w], [[1, 0, 0], [w[2], 0, -w[0]]]); }; const r = br(k); const P = [-0.75, r.manos[1][1], 0.2];
      return { ...p, ...conElOtroEnLaCintura(m, p, r), cab: 0.2, ...deUna(P, k, br, 1) };
    } }, [14, 0.14]);

    agrega('poleas', { n: 'Leñador en polea', quien: 'hombre', lugar: [X0 + 0.95, -0.14], ve: [1, 1.4, 2.9], ritmo: [1.1, 0.35, 1.7, 0.4], fuerza: 'ida', cosas: ['manija'], pose(k, t, m) {
      // De arriba, del lado de la torre, a la cadera contraria. Giran el pecho y la cadera juntos; los brazos acompañan casi estirados.
      const P = [-0.95, 1.875, 0.22]; const cuerpo = (u) => ({ pel: [mez(-0.05, 0.06, u), m.tob + pierna(m, mez(0.2, 0.55, u)) * 0.975, 0], inc: mez(0, 0.3, u), torsion: mez(-0.55, 0.55, u), pies: PISO(m.cx + 0.15), punta: [0.3, 0, 1], rod: [0.3, 0, 1] });
      const mano = (u) => { const a = mez(-0.95, 0.8, u); const h = m.enPecho({ ...cuerpo(u), torsion: 0 }, [0, m.hs, 0]); const l = m.brazo * 0.86; const e = mez(0.42, -0.86, suave(u)); return [h[0] + Math.sin(a) * Math.cos(e) * l, h[1] + Math.sin(e) * l, h[2] + Math.cos(a) * Math.cos(e) * l]; };
      const p = cuerpo(k); const q = mano(k); const v = resta(P, q); const l = Math.hypot(...v); const eje = [v[1] / l, -v[0] / l, 0]; const c = uno(P, k, (u) => { const a = mano(u); const w = resta(P, a); const n = Math.hypot(...w); return a.map((x, j) => x + (w[j] / n) * 0.195); });
      return { ...p, cab: 0.5, manos: [q.map((x, j) => x - eje[j] * 0.004), q.map((x, j) => x + (j === 2 ? 0.03 : 0.004))], mano: ['puño', 'gancho'], dorsos: [[-0.4, 0.5, 0.8], [0.4, 0.5, 0.9]], codo: [0.6, -0.8, -0.1], ...c, cosas: [[...q, { tira: v, eje }]] };
    } }, [6, 0.14]);

    const dos = (m, k, pol, br) => { const r = br(k); const l = (q) => (distan(q.manos[0], pol[0]) + distan(q.manos[1], pol[1])) / 2; const ti = r.manos.map((q, i) => rodea(resta(pol[i], q), resta(r.codosEn[i], q))); const sube = Math.max(0, 0.05 + l(r) - l(br(0))); return { ...r, piezas: { pilaD: corre(0, sube, 0), pilaI: corre(0, sube, 0), carroD: carro(pol[0][1]), carroI: carro(pol[0][1]) }, cables: r.manos.map((q, i) => [pol[i], q.map((x, j) => x + ti[i][j] * 0.195)]), cosas: r.manos.map((q, i) => [...q, { tira: ti[i], eje: r.mangos[i] }]) }; };
    agrega('poleas', { n: 'Aperturas en polea baja', quien: 'mujer', lugar: [0, 0.36], ve: [0.9, 1.35, 3], ritmo: [1.2, 0.35, 1.8, 0.3], fuerza: 'ida', cosas: ['manija', 'manija'], pose(k, t, m) {
      // De abajo hacia arriba: las manos salen de los costados de la cadera y se juntan a la altura del pecho, con la palma hacia arriba.
      const p = enPaso(m, 0.06); const pol = [[-0.97, 0.22, -0.28], [0.97, 0.22, -0.28]];
      return { ...p, cab: 0.3, ...dos(m, k, pol, (u) => m.brazos(p, mez3([0.66, -0.78, -0.12], [0.12, -0.12, 1], u), conX(mez3([0.6, -0.7, 0.2], [-0.6, 0.3, 0.72], u), m.antebrazo, mez(m.antebrazo * 0.56, 0.05 - m.hx - m.humero * 0.12, u ** 1.4)), mez3([0.5, 0.1, -1], [0.35, -1, 0.3], u))) };
    } }, [12, 0.14]);

    agrega('poleas', { n: 'Aperturas posteriores en polea', quien: 'hombre', lugar: [0, -0.5], ve: [0.9, 1.4, 3], ritmo: [1.2, 0.4, 1.8, 0.3], fuerza: 'ida', cosas: ['manija', 'manija'], pose(k, t, m) {
      // Cada mano toma el cable del otro lado: se cruzan por delante y los brazos se abren sin que se doble más el codo.
      const p = firme(m, 0.06); const pol = [[0.97, 1.62, 0.58], [-0.97, 1.62, 0.58]];
      return { ...p, cab: 0.2, adelanta: mez(0.1, -0.12, k), ...dos(m, k, pol, (u) => m.brazos({ ...p, adelanta: mez(0.1, -0.12, u) }, mez3([-0.1, 0.02, 1], [1, 0.02, 0.06], u), mez3([-0.34, 0.06, 1], [1, 0.06, 0.4], u), mez3([1, 0.2, 0.3], [0.3, 0.2, -1], u))) };
    } }, [16, 0.14]);

    /* De rodillas, con el empeine apoyado: `z`, dónde van las rodillas. */
    const rodillas = (m, z, abre = 0) => { const ry = 0.004 + m.fRodilla * 0.72; const to = (s) => [s * (m.cx + abre), ry, z - m.canilla * 0.999]; return { ry, piernas: { pies: [null, null], tobillos: [to(-1), to(1)], suelas: [[0, -1, 0], [0, -1, 0]], puntas: [[0, -0.1, -1], [0, -0.1, -1]], rods: [[0, -0.3, 1], [0, -0.3, 1]] } }; };
    agrega('poleas', { n: 'Crunch en polea', quien: 'mujer', ...frente(0.62), ve: [1, 1.1, 2.7], ritmo: [1.3, 0.4, 1.9, 0.3], fuerza: 'ida', cosas: ['cabo', 'cabo'], pose(k, t, m) {
      // La cadera se queda quieta y la espalda se enrolla: las manos van pegadas a la cabeza, no tiran de la soga.
      const P = [0, 1.875, 0.62]; const de = (u) => { const { ry, piernas } = rodillas(m, 0.02, 0.03); const a = 0.3; const p = { pel: [0, ry + m.muslo * Math.cos(a), 0.02 - m.muslo * Math.sin(a)], libre: true, inc: mez(0.3, 0.58, u), curva: mez(0, 0.95, u), cab: 1, ...piernas }; const en = (v) => m.enPecho(p, v); const [o, f] = [en([0, 0, 0]), en([0.4, 0, 1])]; const manos = [-1, 1].map((s) => en([s * 0.15, m.hs + 0.16, 0.06])); return { ...p, manos, codosEn: [-1, 1].map((s) => en([s * 0.24, m.hs - 0.12, 0.2])), dorsos: [-1, 1].map((s) => [s * Math.abs(f[0] - o[0]), f[1] - o[1], f[2] - o[2]]) }; };
      const q = de(k); const s = soga(q.manos, P); return { ...q, ...uno(P, k, (u) => soga(de(u).manos, P).punta), cosas: s.cosas };
    } }, [-10, 0.12]);

    /* La tobillera, que no estaba: una faja con su argolla. */
    const _de3 = UTIL.de; UTIL.de = (n) => { if (n !== 'tobillera') return _de3(n); const f = new TALLER.Forma(); f.torno('goma', [[0.044, -0.03], [0.052, -0.028], [0.052, 0.028], [0.044, 0.03]], null, 26); f.torno('acento', [[0.0525, -0.006], [0.0535, -0.006], [0.0535, 0.006], [0.0525, 0.006]], null, 26); f.eje('acero', [0, 0, -0.05], [0, 0, -0.085], 0.009, { lados: 12 }); return f; };
    /** La pierna de la izquierda se mueve colgada de la cadera; la otra sostiene. `dir`: hacia dónde va. */
    const pierna1 = (m, p, dir, g) => { const l = pierna(m, g) * 0.995; const n = Math.hypot(...dir); const c = [p.pel[0] + m.cx, p.pel[1], p.pel[2]]; return c.map((x, i) => x + (dir[i] / n) * l); };
    const conTobillera = (P, k, to) => { const a = to(k); const v = resta(P, a); const l = Math.hypot(...v); return { ...uno(P, k, (u) => { const q = to(u); const w = resta(P, q); const n = Math.hypot(...w); return q.map((x, j) => x + (w[j] / n) * 0.085); }), cables: [[P, a.map((x, j) => x + (v[j] / l) * 0.085 + (j === 1 ? 0.045 : 0))]], cosas: [[a[0], a[1] + 0.045, a[2], { tira: v, eje: [0, 0, 1] }]] }; };
    agrega('poleas', { n: 'Patada de glúteo en polea', quien: 'mujer', ...frente(0.56), ve: [0.9, 1.2, 2.7], ...deLado, cosas: ['tobillera'], pose(k, t, m) {
      // Las manos en la torre y el tronco apenas inclinado: la pierna va para atrás sin que se arquee la cintura.
      const P = [0, 0.2, 0.56]; const x = -0.03; const p = { pel: [x, m.tob + pierna(m, 0.16) * 0.985, -0.03], inc: 0.34, libre: true }; const to = (u) => pierna1(m, p, [0.02, -1, mez(0.2, -0.62, u)], mez(0.3, 0.12, u)); const a = to(k); const g = mez(0.05, 0.4, k);
      return { ...p, cab: 0.4, manos: [[-0.02, 1.17, 0.625], [0.02, 1.27, 0.625]], mano: 'abierta', dorso: [0.15, 0.25, -1], codo: [0.5, -1, -0.2], pies: [[x - m.cx, 0, 0], null], tobillos: [null, a], suelas: [null, [0, Math.cos(g), Math.sin(g)]], puntas: [null, [0.05, -Math.sin(g), Math.cos(g)]], rod: [0.05, 0, 1], punta: [0.1, 0, 1], ...conTobillera(P, k, to) };
    } }, [-12, 0.14]);
    agrega('poleas', { n: 'Abducción de cadera en polea', quien: 'mujer', lugar: [X0 + 0.72, -0.12], ve: [0.9, 1.2, 2.9], ...deLado, cosas: ['tobillera'], pose(k, t, m) {
      // De costado a la torre: se abre la pierna más lejana y el tronco no acompaña.
      const P = [-0.72, 0.2, 0.2]; const p = { pel: [-0.05, m.tob + pierna(m, 0.08) * 0.99, 0], inc: 0.02, libre: true }; const to = (u) => pierna1(m, p, [mez(-0.1, 0.62, u), -1, mez(0.12, 0.02, u)], 0.08); const a = to(k); const g = mez(0, 0.4, k); const c = enCintura(m, p);
      return { ...p, ...c, cab: 0.2, pies: [[-0.05 - m.cx, 0, 0], null], tobillos: [null, a], suelas: [null, [-Math.sin(g), Math.cos(g), 0]], puntas: [null, [0.08, 0, 1]], rod: [0.05, 0, 1], punta: [0.1, 0, 1], ...conTobillera(P, k, to) };
    } }, [8, 0.14]);

    /* El jalón con dos manijas enganchadas al mismo mosquetón, o con una sola. */
    const conManijas = (m, k, o, cuales) => { const q = jalon(m, k, o); const P = [0, 2.06, 0.06]; const manos = q.manos; const s = cuales.map((i) => { const v = resta(P, manos[i]); return { h: manos[i], v, l: Math.hypot(...v) }; }); return { ...q, piezas: { ...q.piezas, maneral: NADA }, dorso: [1, 0, 0], cables: s.map(({ h, v, l }) => [P, h.map((x, j) => x + (v[j] / l) * 0.195)]), cosas: s.map(({ h, v }) => [...h, { tira: v, eje: [0, 0, 1] }]) }; };
    const alJalon = { ve: [2.1, 1.5, -2.2], ritmo: [1.2, 0.35, 1.8, 0.3], fuerza: 'ida' };
    agrega('jalon', { n: 'Jalón al pecho con agarre neutro', quien: 'hombre', ...alJalon, cosas: ['manija', 'manija'], pose: (k, t, m) => conManijas(m, k, { w: m.hx * 0.8, inc: -0.26, a: 0.05, baja: 0, antebrazo: [0, 1, 0.1] }, [0, 1]) }, [150, 0.12]);
    agrega('jalon', { n: 'Jalón al pecho con agarre cerrado', quien: 'mujer', ...alJalon, cosas: ['manija', 'manija'], pose: (k, t, m) => conManijas(m, k, { w: 0.055, inc: -0.28, a: 0.07, baja: 0, antebrazo: [-0.25, 1, 0.1] }, [0, 1]) }, [150, 0.12]);
    agrega('jalon', { n: 'Jalón al pecho a un brazo', quien: 'hombre', ...alJalon, cosas: ['manija'], pose(k, t, m) {
      const q = conManijas(m, k, { w: m.hx * 0.95, inc: -0.16, a: 0.05, baja: 0, antebrazo: [0, 1, 0.08] }, [1]); const muslo = [-0.2, q.pel[1] + m.fMuslo + 0.012, q.pel[2] + m.muslo * 0.55];
      return { ...q, manos: [muslo, q.manos[1]], mano: ['abierta', 'puño'], dorsos: [[0, 1, 0.1], [1, 0, 0]], antebrazo: undefined, codo: [0.3, -0.5, -0.8] };
    } }, [150, 0.12]);
    const remoBajo = gestoDe('remo-bajo', 'Remo sentado en polea baja');
    agrega('remo-bajo', { ...remoBajo, n: 'Remo unilateral en polea', quien: 'mujer', cosas: ['manija'], pose(k, t, m) {
      const q = remoBajo.pose(k, t, m); const P = [0, 0.5, 0.75]; const h = [mez(0.09, 0.15, k), q.manos[1][1], q.manos[1][2]]; const v = resta(P, h); const l = Math.hypot(...v); const muslo = [-0.18, q.pel[1] + m.fMuslo + 0.05, q.pel[2] + m.muslo * 0.5];
      return { ...q, torsion: mez(-0.1, 0.12, k), manos: [muslo, h], mano: ['abierta', 'puño'], dorsos: [[0, 1, 0.1], [1, 0, 0]], dorso: undefined, piezas: { ...q.piezas, maneral: NADA }, cables: [[P, h.map((x, j) => x + (v[j] / l) * 0.195)]], cosas: [[...h, { tira: v, eje: [0, 1, 0] }]] };
    } }, [70, 0.16]);
  }

  // ─── Segunda tanda: con el propio peso, con mancuernas y con barra ───
  {
    const pared = { lugar: [0, 0.95] }; const quieta = { quieto: true, ritmo: [2, 1, 2, 1], fuerza: 'siempre' }; const aire = (t, a = 0.012) => a * Math.sin(t * 1.05);
    /** Una pierna que se sostiene en el aire: cadera, rodilla y tobillo, con el muslo hacia `u` y la canilla hacia `c`. */
    const suelta = (m, p, s, u, c, pie) => { const n = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }; const [a, b] = [n(u), n(c)]; const cad = [p.pel[0] + s * m.cx, p.pel[1], p.pel[2]]; const ro = cad.map((x, i) => x + a[i] * m.muslo * 0.995); const su = n(pie ?? [-b[0], -b[1], -b[2]]); const pu = n(resta(a, a.map(() => 0)).map((x, i) => x - su[i] * (a[0] * su[0] + a[1] * su[1] + a[2] * su[2]) + 0.001)); return { ro, to: ro.map((x, i) => x + b[i] * m.canilla * 0.995), su, pu, rod: resta(ro, cad.map((x, i) => (x + ro[i] + b[i] * m.canilla) / 2)) }; };
    const enElPiso = (m, x, z = 0) => ({ to: [x, m.tob, z], su: [0, 1, 0], pu: [0.12 * Math.sign(x), 0, 1], rod: [0.12 * Math.sign(x), 0, 1] });

    agrega(manual, { n: 'Círculos de brazos', quien: 'mujer', ...pared, ve: [0.9, 1.4, 2.8], seguido: true, fuerza: 'siempre', pose(k, t, m) {
      const p = { ...parado(m, 0.13) }; const w = (t / 1.2) * PI * 2; const d = [1, 0.06 + 0.26 * Math.sin(w), 0.26 * Math.cos(w)]; return { ...p, ...m.brazos(p, d, d, [0, 1, 0]), mano: 'abierta', cab: 0.1 };
    } }, [14, 0.14]);
    agrega(manual, { n: 'Estiramiento de cuádriceps', quien: 'mujer', ...pared, ve: [2.2, 1.3, 1.4], ...quieta, pose(k, t, m) {
      // De pie en una pierna: el talón va a la cola y las rodillas quedan juntas.
      const y = m.tob + pierna(m, 0.1) * 0.99; const p = { pel: [-m.cx * 0.7, y, 0], inc: 0.02, libre: true }; const a = 0.62 + aire(t); const L = suelta(m, p, 1, [0, -1, -0.02], [0, Math.sin(a), -Math.cos(a)], [0, -Math.sin(a) * 0.3 - 0.2, 0.9]); const mano = [L.to[0] + 0.03, L.to[1] - 0.02, L.to[2] - 0.055];
      const r = m.brazos(p, [[-0.75, -0.6, 0.25], [0.2, -1, -0.3]], [[-0.85, -0.1, 0.4], [0, -1, 0]], [[0, 1, 0], [1, 0, 0]]);
      return { ...p, cab: 0.1, manos: [r.manos[0], mano], codosEn: [r.codosEn[0], null], dorsos: [r.dorsos[0], [0.3, -0.2, -1]], mano: ['abierta', 'gancho'], codo: [0.4, 0.1, -1], ...dosAlAire(enElPiso(m, p.pel[0] - m.cx), L) };
    } }, [60, 0.14]);
    agrega(manual, { n: 'Estiramiento de isquiotibiales a una pierna', quien: 'hombre', ...pared, ve: [2.6, 1.15, 0.9], ...quieta, pose(k, t, m) {
      // La pierna de adelante queda estirada con el talón apoyado; el tronco baja desde la cadera, con la espalda larga.
      const z = -0.2; const zp = 0.34; const y = m.tob + pierna(m, 0.62) * 0.985; const p = { pel: [0, y, z], libre: true, inc: 0.86 + aire(t) }; const g = 0.42;
      const lej = Math.hypot(y - m.tob, zp - z); const zf = z + Math.sqrt((m.pierna * 0.992) ** 2 - (y - m.tob - 0.02) ** 2);
      const h = (s, f) => { const u = (zf - z) / m.pierna; const w = (y - m.tob) / m.pierna; const [a, b] = [m.pierna * f, m.fMuslo * 0.95 + 0.012]; return [m.cx + s * 0.045, y - w * a + u * b, z + u * a + w * b]; };
      return { ...p, cab: 0.8, manos: [h(-1, 0.36), h(1, 0.31)], mano: 'abierta', dorso: [0.1, 0.55, 0.85], codo: [1, 0.3, -0.6], pies: [null, null], tobillos: [[-m.cx, m.tob, z - 0.02], [m.cx, m.tob + 0.02, zf]], suelas: [[0, 1, 0], [0, Math.cos(g), -Math.sin(g)]], puntas: [[-0.15, 0, 1], [0.03, Math.sin(g), Math.cos(g)]], rod: [0.12, 0.2, 1] };
    } }, [62, 0.16]);
    agrega(manual, { n: 'Sentadilla a una pierna (pistol)', quien: 'hombre', ...pared, ve: [2.5, 1.15, 1.6], ritmo: [2.1, 0.35, 1.6, 0.5], fuerza: 'vuelta', pose(k, t, m) {
      // Baja en una sola pierna con la otra estirada adelante; los brazos van al frente para no caerse.
      const y = mez(m.tob + pierna(m, 0.08) * 0.995, m.tob + m.canilla * 0.5, k); const z = mez(0, -0.2, suave(k)); const p = { pel: [m.cx * 0.72, y, z], libre: true, inc: mez(0.03, 0.78, k), curva: 0.12 * k }; const b = mez(0.5, 1.5, suave(k * 1.25)); const L = suelta(m, p, 1, [0.03, -Math.cos(b), Math.sin(b)], [0.03, -Math.cos(b - 0.06), Math.sin(b - 0.06)], [0, Math.cos(b * 0.8), -Math.sin(b * 0.8)]);
      return { ...p, ...m.brazos(p, mez3([0.14, -0.5, 0.8], [0.04, 0.04, 1], k), mez3([0, -0.35, 1], [-0.1, 0.04, 1], k), [0.4, 1, 0]), mano: 'abierta', cab: 0.6, ...dosAlAire(enElPiso(m, p.pel[0] - m.cx), L) };
    } }, [48, 0.14]);
    agrega(manual, { n: 'Elevaciones posteriores con mancuernas', quien: 'mujer', ...pared, ve: [1.9, 1.3, 2.1], ...sube, cosas: par2(6), pose(k, t, m) {
      // Con el tronco inclinado y quieto, los brazos se abren hacia los costados sin que cambie el codo.
      const p = bisagra(m, 1.12, -0.23, 0.45); const r = m.brazos(p, mez3([0.05, -1, 0.02], [1, 0.05, 0.14], k), mez3([-0.12, -1, 0.14], [1, -0.16, 0.32], k), mez3([1, 0, 0.1], [0.12, 1, 0.1], k)); return { ...p, ...r, cab: 0.7, cosas: enLasManos(r) };
    } }, [30, 0.16]);
    const baja = (q) => { const h = CINTA(q.pel[2]); const de = (l) => l.map(([x, y, z]) => [x, y - h, z]); const { piezas, ...r } = q; return { ...r, pel: [q.pel[0], q.pel[1] - h, q.pel[2]], manos: de(q.manos), codosEn: q.codosEn && de(q.codosEn), pies: q.pies.map(([x, y, z]) => [x, y - CINTA(z), z]) }; };
    const camina = gestoDe('cinta', 'Caminata'); const corre_ = gestoDe('cinta', 'Correr en cinta');
    agrega(manual, { ...corre_, n: 'Correr', quien: 'mujer', ...pared, ve: [2.4, 1.3, 1.2], pose: (k, t, m) => baja(corre_.pose(k, t, m)) }, [64, 0.14]);
    agrega(manual, { ...camina, n: 'Caminata del granjero', quien: 'hombre', ...pared, ve: [2.2, 1.3, 1.6], cosas: par2(24), pose(k, t, m) {
      // El peso cuelga y casi no se balancea: lo que camina son las piernas.
      const q = baja(camina.pose(k, t, m)); const r = m.brazos(q, [0.26, -1, 0.02], [0.06, -1, 0.08], [1, 0, 0]); return { ...q, ...r, torsion: 0, mano: 'puño', cosas: enLasManos(r) };
    } }, [48, 0.16]);

    // ─ En la colchoneta ─
    const sola = { lugar: [-0.72, 0], ve: [2.4, 0.9, 1.5] };
    agrega('piso', { n: 'Postura del niño', quien: 'mujer', ...sola, ritmo: [2.4, 1.6, 2, 0.4], fuerza: 'siempre', pose(k, t, m) {
      // De cuatro apoyos, la cola va hacia los talones y los brazos quedan largos adelante.
      const q = enCuatro(m); const a = mez(PI / 2, 0.36, k); const zr = q.z0; const pel = [0, q.ry + Math.sin(a) * m.muslo * 0.998, zr - Math.cos(a) * m.muslo * 0.998]; const p = { ...q.p, pel, inc: mez(q.p.inc, PI / 2 - 0.12, k), curva: 0.34 * k }; const mano = q.brazos.manos[1]; const z = mano[2] + 0.03;
      return { ...p, manos: par(mano[0] + 0.02 * k, S, z), mano: 'apoyada', codo: [0.7, 0.3, -0.5], cab: mez(0.98, 1, k), pies: [null, null], tobillos: par(m.cx * 0.85, q.ry, zr - m.canilla * 0.999), suela: [0, -1, 0], punta: [0, -0.1, -1], rod: [mez(0.02, 0.25, k), -1, 0.9] };
    } }, [64, 0.14]);
    agrega('piso', { n: 'Postura de la cobra', quien: 'hombre', ...sola, lugar: [-0.72, 0.05], ritmo: [2, 1.4, 2, 0.5], fuerza: 'siempre', pose(k, t, m) {
      // La cadera no se despega: sube el pecho y los brazos ayudan, con los hombros lejos de las orejas.
      const de = (u) => ({ pel: [0, S + m.pubis + 0.02, 0], libre: true, inc: mez(PI / 2 - 0.05, PI / 2 - 0.26, u), curva: mez(0, -0.72, u) }); const p = de(k); const h1 = m.hombro(de(1), 1, [m.hx, S, m.hs]); const R = m.pierna * 0.992; const to = (s) => [s * m.cx * 0.9, S + m.tob * 0.5 + 0.01, -R];
      return { ...p, cab: mez(0.9, 0.62, k), manos: par(m.hx + 0.05, S, h1[2] + 0.09), mano: 'apoyada', codo: [0.45, 0.4, -1], pies: [null, null], tobillos: [to(-1), to(1)], suela: [0, -1, 0.12], punta: [0, -0.12, -1], rod: [0.03, -1, 0.05] };
    } }, [66, 0.12]);
    agrega('piso', { n: 'Estiramiento de rodilla al pecho', quien: 'mujer', ...boca, ...quieta, pose(k, t, m) {
      const p = tendida(m); const b = 2.12 + aire(t, 0.03); const L = alAire(m, p, 1, b, 0.3); const D = alAire(m, p, -1, 0.05, 0.0); const [y, z] = [p.pel[1] + Math.sin(b) * m.muslo, p.pel[2] + Math.cos(b) * m.muslo]; const can = (f, x) => [m.cx * 0.85 + x, y + Math.sin(0.3) * m.canilla * f + m.fRodilla * 0.7, z + Math.cos(0.3) * m.canilla * f];
      return { ...p, cab: 0.97, manos: [can(0.2, -0.025), can(0.32, 0.02)], mano: 'abierta', dorsos: [[-0.2, 0.7, 0.7], [0.2, 0.7, 0.7]], codo: [0.9, 0.1, -0.4], ...dosAlAire(D, L) };
    } }, [62, 0.18]);
    const enElSuelo = (m, inc, z = -0.2) => ({ pel: [0, S + m.atras * 0.98, z], libre: true, inc });
    agrega('piso', { n: 'Estiramiento de mariposa', quien: 'mujer', ...sola, ve: [1.4, 0.95, 2.3], ...quieta, pose(k, t, m) {
      // Las plantas juntas y las rodillas hacia afuera, sin empujarlas; la espalda queda larga.
      const p = enElSuelo(m, 0.16 + aire(t)); const z = p.pel[2] + 0.36; const y = S + 0.045; const tob = (s) => [s * 0.062, y, z];
      return { ...p, cab: 0.3, pies: [null, null], tobillos: [tob(-1), tob(1)], suelas: [[-1, 0.12, 0], [1, 0.12, 0]], puntas: [[0, 0.1, 1], [0, 0.1, 1]], rod: [1, 0.42, 0.25], manos: [[-0.05, y + 0.07, z + 0.1], [0.05, y + 0.07, z + 0.1]], mano: 'gancho', dorso: [0.4, 1, 0.3], codo: [1, 0.1, -0.3] };
    } }, [16, 0.16]);
    agrega('piso', { n: 'Giro ruso', quien: 'hombre', ...sola, ve: [1.5, 0.95, 2.2], ritmo: [0.75, 0.15, 0.75, 0.15], fuerza: 'siempre', cosas: ['mancuerna-8'], pose(k, t, m) {
      // Gira el pecho entero, con las manos siempre delante del esternón: no son los brazos los que van de lado a lado.
      const s = 1 - 2 * suave(k); const p = { ...enElSuelo(m, -0.62, -0.25), curva: 0.22, torsion: 0.72 * s }; const c = m.enPecho(p, [0.05 * s, m.hs * 0.62, m.torax + 0.2]); const o = m.enPecho(p, [0, 0, 0]); const f = resta(m.enPecho(p, [1, 0, 0]), o); const z = p.pel[2] + m.muslo * 0.98; const y = S + 0.02;
      return { ...p, cab: 0.45, manos: [-1, 1].map((q) => c.map((x, i) => x + f[i] * q * 0.045)), dorsos: [-1, 1].map((q) => f.map((x) => x * q)), codo: [0.8, -0.7, -0.2], pies: par(m.cx, y, z), suela: [0, 0.94, -0.34], punta: [0.06, 0.34, 0.94], rod: [0.08, 1, 0.3], cosas: [[...c, { eje: f }]] };
    } }, [36, 0.2]);
    agrega('piso', { n: 'Flexiones en pica', quien: 'hombre', ...flexa, lugar: [-0.72, -0.3], ve: [2.5, 0.95, 1.2], pose(k, t, m) {
      // La cadera alta y la cabeza que baja entre las manos: empuja el hombro, no el pecho.
      const zh = 0.62; const x = m.hx + 0.09; const f0 = 0.92; const br = Math.sqrt(((m.humero + m.radio) * 0.985) ** 2 - 0.0081); const y0 = S + 0.035; const h0 = [y0 + Math.sin(f0) * br, zh - 0.1 - Math.cos(f0) * br]; const pel0 = [h0[0] + Math.sin(f0) * m.hs, h0[1] - Math.cos(f0) * m.hs]; const h1 = [S + 0.235, zh - 0.02]; const pel1 = [pel0[0] - 0.13, pel0[1] + 0.07]; const pel = [mez(pel0[0], pel1[0], k), mez(pel0[1], pel1[1], k)]; const h = [mez(h0[0], h1[0], k), mez(h0[1], h1[1], k)];
      const inc = Math.atan2(h[1] - pel[1], h[0] - pel[0]); const F = enBola(m, m.cx * 0.9, S + 0.004, 0, 0.75, 0); const alt = F.pie[1] + F.suela[1] * m.tob; const largo = Math.sqrt(Math.max(0.01, (m.pierna * 0.99) ** 2 - (pel0[0] - alt) ** 2)); const dz = pel0[1] - largo - (F.pie[2] + F.suela[2] * m.tob); const pie = [F.pie[0], F.pie[1], F.pie[2] + dz];
      return { pel: [0, ...pel], libre: true, inc, cab: 1.02, manos: par(x, S, zh), mano: 'apoyada', codo: [0.8, 0.5, -1], pies: [[-pie[0], pie[1], pie[2]], pie], suela: F.suela, punta: [0, F.punta[1], F.punta[2]], dedos: [F.dedos, F.dedos], rod: [0.02, -0.4, 1] };
    } }, [66, 0.14]);
    agrega('piso', { n: 'Plancha con toque de hombros', quien: 'mujer', ...flexa, ritmo: [0.7, 0.25, 0.7, 0.35], fuerza: 'siempre', pose(k, t, m) {
      // Una mano por vez va al hombro contrario; la cadera no se mueve.
      const F = FE(m); F.pies.pies = F.pies.pies.map(([x, y, z]) => [x * 2.2, y, z]); const q = flexion(m, 0.01, F, m.hx * 0.92, [0.6, -0.3, -0.6]); const s = Math.floor(t / 2) % 2 ? 1 : -1; const i = s > 0 ? 1 : 0; const u = suave(k); const p = { ...q, pel: [-s * 0.035 * u, q.pel[1], q.pel[2]] }; const meta = m.enPecho(p, [-s * m.hx * 0.86, m.hs * 0.93, m.pectoral * 0.7 + 0.03]); const de = q.manos[i]; const m1 = de.map((x, j) => mez(x, meta[j], u) + (j === 1 ? 0 : 0) + (j === 2 ? -0.1 * Math.sin(PI * u) : 0));
      const manos = [...q.manos]; manos[i] = m1; const apoya = [null, null]; apoya[i] = 1 - suave(u / 0.4); const dorsos = [undefined, undefined]; dorsos[i] = mez3([0, 0.3, 1], [0, -1, 0.15], u); return { ...p, manos, mano: 'apoyada', apoya, codoA: [0.6, -0.3, -0.6], dorsos };
    } }, [40, 0.16]);

    /* De costado, con el cuerpo acostado sobre el lado derecho: `vuelco` lo gira entero. */
    agrega('piso', { n: 'Plancha lateral', quien: 'mujer', ...sola, mira: PI / 2, ve: [2.6, 0.85, 1], ...quieta, pose(k, t, m) {
      // Apoya el antebrazo y el costado del pie: de los tobillos a la cabeza, una sola línea.
      const v = aire(t, 0.006); const L = m.pierna * 0.996; const pie = [0.62, S + 0.045, 0]; const alto = S + 0.05 + m.humero * 0.99; let [a, cs, sn, pel, p, h] = [0.3]; for (let i = 0; i < 7; i++) { [cs, sn] = [Math.cos(a), Math.sin(a)]; pel = [pie[0] - cs * L, pie[1] + sn * L + v, 0]; p = { pel, libre: true, inc: 0, vuelco: PI / 2 - a }; h = m.hombro(p, 0, [pel[0] - 0.4, S, 0.05]); a += (alto - h[1]) / (L + m.hs); } const n = [sn, cs]; const to = (s) => [pie[0] + s * m.cx * 0.5 * n[0] * 0.6, pie[1] + (s + 1) * 0.034, s * 0.02];
      const b = m.brazos(p, [[0, -1, 0], [-0.06, 1, 0.02]], [[0, 0, 1], [-0.04, 1, 0.03]], [[1, 0, 0], [1, 0, 0]]); return { ...p, cab: 1, manos: [[h[0] + 0.02, S + 0.05, 0.27], b.manos[1]], codosEn: [[h[0], S + 0.05, 0.0], b.codosEn[1]], mano: ['puño', 'abierta'], dorsos: [[1, 0.1, 0], b.dorsos[1]], pies: [null, null], tobillos: [to(-1), to(1)], suelas: [[-cs, sn, 0], [-cs, sn, 0]], puntas: [[0, 0, 1], [0, 0, 1]], rod: [0, 0, 1] };
    } }, [80, 0.12]);
    const deLado = (m) => { const p = { pel: [-0.12, S + m.cx + 0.1, 0], libre: true, inc: 0, vuelco: PI / 2 - 0.12 }; for (let i = 0; i < 5; i++) p.vuelco -= Math.max(0, S + 0.062 + (m.hx > 0.17 ? 0.05 : 0.01) - m.hombro(p, 0, [p.pel[0] - 0.8, S + 0.03, 0.02])[1]) / m.hs; return p; }; const cabezaEnElBrazo = (m, p) => { const h = m.hombro(p, 0, [p.pel[0] - 0.8, S + 0.03, 0.02]); return { m0: [h[0] - m.brazo * 0.8, S + 0.05, 0.16], c0: [h[0] - m.humero * 0.95, S + (m.hx > 0.17 ? 0.09 : 0.045), -0.02] }; };
    const alCostadoYEnElPiso = (m, p) => { const b = cabezaEnElBrazo(m, p); return { manos: [b.m0, [p.pel[0] - m.hs * 0.62, S + 0.012, m.torax + 0.17]], codosEn: [b.c0, [p.pel[0] - m.hs * 0.5, S + 0.33, m.torax + 0.1]], mano: ['abierta', 'apoyada'], dorsos: [[0, 1, 0.2], undefined], dedosA: [-1, 0, 0.35], cab: 1 }; };
    agrega('piso', { n: 'Abducción de cadera acostado de lado', quien: 'mujer', ...sola, mira: PI / 2, ve: [2.6, 0.9, 1], ...sube, pose(k, t, m) {
      // La pierna de arriba sube estirada, con la punta mirando adelante; la cadera no se va para atrás.
      const p = deLado(m); const R = m.pierna * 0.992; const a = mez(0.02, 0.72, k); const to = (s, g) => [p.pel[0] + Math.cos(g) * R, p.pel[1] + s * m.cx + Math.sin(g) * R, 0]; const y0 = S + 0.05; const g0 = Math.asin(lim((y0 - (p.pel[1] - m.cx)) / R, -0.3, 0.3));
      return { ...p, ...alCostadoYEnElPiso(m, p), pies: [null, null], tobillos: [to(-1, g0), to(1, a)], suelas: [[-1, 0, 0], [-Math.cos(a), -Math.sin(a), 0]], puntas: [[0, 0, 1], [0, 0, 1]], rod: [0, 0, 1] };
    } }, [78, 0.14]);
    agrega('piso', { n: 'Almeja (clamshell)', quien: 'mujer', ...sola, mira: PI / 2, ve: [2.4, 0.95, 1.1], ...sube, pose(k, t, m) {
      // Los talones quedan juntos y se abre la rodilla de arriba, sin que la cadera ruede.
      const p = deLado(m); const y0 = S + 0.055; const b = 0.78; const c = 0.62; const abajo = [p.pel[0] + Math.sin(b) * m.muslo * 0.98, y0, Math.cos(b) * m.muslo * 0.98]; const pie = [abajo[0] + Math.sin(c) * m.canilla, y0, abajo[2] - Math.cos(c) * m.canilla]; const g = mez(0.12, 0.98, k);
      return { ...p, ...alCostadoYEnElPiso(m, p), pies: [null, null], tobillos: [pie, [pie[0], y0 + 0.075, pie[2]]], suelas: [[-Math.sin(c), 0, Math.cos(c)], [-Math.sin(c), 0, Math.cos(c)]], puntas: [[Math.cos(c), 0, Math.sin(c)], [Math.cos(c), 0, Math.sin(c)]], rods: [[0.35, -0.15, 1], [0.35 * Math.cos(g), Math.sin(g) * 1.25, Math.cos(g)]] };
    } }, [70, 0.2]);

    // ─ Con barra, en la torre y en el banco ─
    const pressB = gestoDe('rack', 'Press de hombros con barra');
    agrega('rack', { ...pressB, n: 'Push press', quien: 'mujer', ritmo: [1.1, 0.35, 1.6, 0.45], pose(k, t, m) {
      // Un envión corto de piernas que empuja la barra, y los brazos terminan.
      const e = suave((k - 0.34) / 0.6); const d = k < 0.42 ? Math.sin(PI * lim(k / 0.42)) : 0; const q = pressB.pose(e, t, m); const h = 0.11 * d; const y = q.manos[1][1] - h; const z = q.manos[1][2]; return { ...q, libre: true, pel: [0, q.pel[1] - h - 0.004, q.pel[2] - 0.05 * d], manos: q.manos.map(([x, , w]) => [x, y, w]), rod: [0.35, 0, 1], piezas: { barra: corre(0, y - 1.352, z - 0.59) } };
    } }, [30, 0.14]);
    agrega('plataforma', { n: 'Remo Pendlay', quien: 'hombre', ve: [2.6, 1.15, 1.4], ritmo: [0.9, 0.25, 1.3, 0.5], fuerza: 'ida', pose(k, t, m) {
      // Cada repetición sale del piso, con el tronco casi paralelo y quieto.
      const s = TARIMA; const zt = -0.08; const inc = 1.36; const x = m.hx + 0.1; const pel = [0, s + m.tob + pierna(m, 0.85) * 0.985, zt - 0.23]; const p = { pel, inc, libre: true }; const z0 = enTronco(pel.slice(1), inc, m.hs, m.hz)[1] - 0.01; const falta = llega(m, p, x, z0, -1) - 0.268; if (falta > 0) pel[1] -= falta; const h = enTronco(pel.slice(1), inc, m.hs * 0.56, m.torax + 0.02); const by = mez(Math.max(0.268, llega(m, p, x, z0, -1)), h[0], k); /* la barra sube por delante de la canilla y del muslo */ const tb = [s + m.tob, zt]; const ro = cruce([pel[1], pel[2]], m.muslo, tb, m.canilla, 1); const roce = ro[1] + m.fRodilla + 0.02; const libreEn = (y) => { const [q0, q1, R] = y > ro[0] ? [ro, [pel[1], pel[2]], m.aMuslo + 0.03] : [tb, ro, m.fCanilla + 0.024]; const d = [q1[0] - q0[0], q1[1] - q0[1]]; return Math.min(roce, q0[1] + (d[1] * (y - q0[0])) / d[0] + (R * Math.hypot(...d)) / Math.abs(d[0])); }; let libre = 0; for (let i = 0; i < 24; i++) libre += libreEn(by + (i - 11.5) * 0.009) / 24; const bz = Math.max(mez(z0, h[1], suave(k)), libre + 0.012);
      return { ...p, cab: 0.82, manos: par(x, by, bz), pies: par(m.cx + 0.04, s, zt), punta: [0.16, 0, 1], rod: [0.2, 0, 1], codo: [0.75, 0.35, -1], piezas: { barra: corre(0, by - 0.268, bz - 0.02) } };
    } }, [44, 0.16]);
    agrega('torre', { ...gestoDe('torre', 'Dominadas'), n: 'Dominadas con agarre neutro', quien: 'hombre', pose(k, t, m) { const [by, bz, w] = [2.255, 0.2, 0.18]; /* el cuerpo sube por delante de la barra larga: la cabeza pasa entre los agarres */ const p = { ...colgado(m, mez(-0.02, -0.03, k), [w, by, bz], (S) => [mez(by - Math.sqrt((m.brazo * 0.985) ** 2 - (w - S[0]) ** 2), by - m.coronilla * 0.25, k), bz + mez(0, 0.02, k)]), cab: 0.1, manos: par(w, by, bz), codosEn: null }; return { ...p, ...piernasJuntas(m, p.pel, 1.1, -0.42), dorso: [1, 0, 0], codo: [0.45, -1, 0.3] }; } }, [40, 0.12]);
    const reclina = (m) => ({ ...sentado(m, 0.465, 0.46, 0.13, PI / 2 - 0.62), adelanta: -0.08 }); const alPisoR = (m, p) => ({ pies: par(0.26, 0, p.pel[2] + m.muslo * 0.94), rod: [0.3, 1, 0.8], punta: [0.25, 0, 1] });
    agrega('banco-reg', { n: 'Aperturas con mancuernas en banco inclinado', quien: 'mujer', ve: [2.1, 1.5, 1.9], ritmo: [1.7, 0.3, 1.2, 0.4], fuerza: 'vuelta', cosas: par2(8), pose(k, t, m) {
      const p = reclina(m); const a = mez(1.44, -0.12, k); const f = mez(0.16, 0.5, k); const r = m.brazos(p, [Math.cos(a) * 0.95, Math.sin(a), 0.16 * Math.cos(a) + 0.06], [Math.cos(a + f) * 0.95, Math.sin(a + f), 0.1], [Math.sin(a) + 0.2, -Math.cos(a), 0]); return { ...p, ...r, cab: 0.92, ...alPisoR(m, p), cosas: enLasManos(r) };
    } }, [28, 0.2]);
    agrega('banco-reg', { n: 'Curl inclinado con mancuernas', quien: 'hombre', ve: [2.3, 1.45, 1.6], ritmo: [1.3, 0.35, 1.8, 0.4], fuerza: 'ida', cosas: par2(10), pose(k, t, m) {
      // El brazo cuelga por detrás del cuerpo y no se mueve: solo se dobla el codo.
      const p = reclina(m); const a = mez(0.06, 2.2, k); const r = m.brazos(p, [0.2, -1, -0.06], [0.06, -Math.cos(a), Math.sin(a)], mez3([0.55, 0, -1], [0.1, Math.sin(a) * -1, -Math.cos(a) * 1], 1).map((x, i) => (i === 0 ? 0.1 : -[0, Math.sin(a), Math.cos(a)][i]))); return { ...p, ...r, cab: 0.92, ...alPisoR(m, p), cosas: enLasManos(r) };
    } }, [58, 0.18]);
  }

  // ─── Tercera tanda: con bancos, de costado y con lo que faltaba dibujar ───
  {
    const _de4 = UTIL.de; UTIL.de = (n) => {
      if (n === 'banco-plano') { const f = new TALLER.Forma(); bancoPlano(f); return f; }
      if (n === 'rueda') { const f = new TALLER.Forma(); f.torno('goma', [[0.03, -0.03], [0.078, -0.03], [0.085, -0.02], [0.085, 0.02], [0.078, 0.03], [0.03, 0.03]], en(0, 0, 0, 0, 0, PI / 2), 34); f.torno('acento', [[0.028, -0.032], [0.05, -0.032], [0.05, 0.032], [0.028, 0.032]], en(0, 0, 0, 0, 0, PI / 2), 28); for (const s of [-1, 1]) { f.eje('acero', [s * 0.03, 0, 0], [s * 0.075, 0, 0], 0.012); H.agarre(f, [s * 0.07, 0, 0], [s * 0.2, 0, 0], 0.017); } return f; }
      if (n === 'hexagonal') { const f = new TALLER.Forma(); f.tubo('acero', [[-0.2, 0, 0.3], [0.2, 0, 0.3], [0.44, 0, 0], [0.2, 0, -0.3], [-0.2, 0, -0.3], [-0.44, 0, 0], [-0.2, 0, 0.3]], 0.0155, { curva: 0.02 }); for (const s of [-1, 1]) { f.tubo('acero', [[s * 0.31, 0, 0.17], [s * 0.31, 0, -0.17]], 0.0155); H.agarre(f, [s * 0.31, 0, -0.065], [s * 0.31, 0, 0.065], 0.0175); f.eje('cromo', [s * 0.44, 0, 0], [s * 0.86, 0, 0], 0.025, { lados: 20 }); H.carga(f, [20, 10], [s * 0.5, 0, 0], [s, 0, 0], { lados: 32 }); } return f; }
      return _de4(n);
    };
    /* Boca abajo en el banco inclinado: el pecho apoyado y los brazos colgando. */
    const pechoEnElBanco = (m) => { const a = 0.62; const d = [Math.sin(a), Math.cos(a)]; const n = [Math.cos(a), -Math.sin(a)]; const e = m.pubis + 0.012; const pel = [0, 0.46 + d[0] * 0.16 + n[0] * e, -0.13 + d[1] * 0.16 + n[1] * e]; const p = { pel, libre: true, inc: PI / 2 - a }; const F = enBola(m, 0.2, 0.004, 0, 1.0, 0.1); const alt = F.pie[1] + F.suela[1] * m.tob; const largo = Math.sqrt((m.pierna * 0.97) ** 2 - (pel[1] - alt) ** 2 - 0.012); const pie = [0.2, F.pie[1], pel[2] - largo - F.suela[2] * m.tob]; return { ...p, cab: 0.75, pies: [[-0.2, pie[1], pie[2]], pie], suela: F.suela, punta: F.punta, dedos: [F.dedos, F.dedos], rod: [0.2, -1, 0.6] }; };
    agrega('banco-reg', { n: 'Remo con mancuernas en banco inclinado', quien: 'hombre', mira: PI, ve: [2.3, 1.4, -1.4], ...sube, cosas: par2(14), pose(k, t, m) {
      // El banco sostiene el pecho: solo van los codos, hacia atrás y cerca del cuerpo.
      const p = pechoEnElBanco(m); const r = m.brazos(p, mez3([0.08, -1, 0.06], [0.42, 0.02, -1], k), mez3([-0.02, -1, 0.02], [-0.05, -1, 0.05], k), [1, 0, 0.12]); return { ...p, ...r, cosas: enLasManos(r) };
    } }, [122, 0.18]);
    agrega('banco-reg', { n: 'Curl araña', quien: 'hombre', mira: PI, ve: [2.3, 1.4, -1.4], ritmo: [1.2, 0.35, 1.8, 0.4], fuerza: 'ida', cosas: par2(8), pose(k, t, m) {
      // El brazo cuelga derecho y no se mueve: sube solo la mano.
      const p = pechoEnElBanco(m); const a = mez(0.08, 2.1, k); const r = m.brazos(p, [0.06, -1, 0.05], [0.02, -Math.cos(a), Math.sin(a)], [0.1, -Math.sin(a), -Math.cos(a)]); return { ...p, ...r, cosas: enLasManos(r) };
    } }, [122, 0.18]);

    /* Una tabla con las manos a la altura `hy`: gira sobre la punta de los pies. */
    const enTabla = (m, k, hy, hondo, x, abre = 0.75) => { const F = enBola(m, m.cx * abre, 0.004, 0.02, 1.3, 0); const A = [F.pie[1] + F.suela[1] * m.tob, F.pie[2] + F.suela[2] * m.tob]; const L = m.pierna * 0.998; const tabla = (alto) => { let e = 0; let p; let h; for (let i = 0; i < 6; i++) { const a = Math.asin(lim((alto - e - A[0]) / (L + m.hs), -0.5, 0.9)); p = { pel: [0, A[0] + Math.sin(a) * L, A[1] + Math.cos(a) * L], libre: true, inc: PI / 2 - a }; h = m.hombro(p, 1, [x, hy, p.pel[2] + m.hs]); e += h[1] - alto; } return { p, h }; }; const alto = hy + Math.sqrt(((m.humero + m.radio) * 0.985) ** 2 - (x - m.hx) ** 2); const z = tabla(alto).h[2]; return { z, ...tabla(mez(alto, hy + hondo, k)).p, cab: 0.98, pies: [[-F.pie[0], F.pie[1], F.pie[2]], F.pie], suela: F.suela, punta: [0, F.punta[1], F.punta[2]], dedos: [F.dedos, F.dedos], rod: [0.02, -1, 0.1] }; };
    agrega('banco', { n: 'Flexiones inclinadas', quien: 'mujer', lugar: [-1.18, 0], mira: PI / 2, ve: [1, 1.1, 2.6], ritmo: [1.5, 0.25, 1, 0.4], fuerza: 'vuelta', pose(k, t, m) {
      // Las manos en el banco: el cuerpo baja derecho, en una sola línea, hasta que el pecho queda cerca del borde.
      const { z, ...q } = enTabla(m, k, 0.495, 0.19, m.hx + 0.08); return { ...q, manos: par(m.hx + 0.08, 0.46, z + 0.06), mano: 'apoyada', codo: [0.9, 0.3, -1] };
    } }, [16, 0.16]);
    agrega(manual, { n: 'Remo renegado', quien: 'hombre', lugar: [-0.55, 0.95], mira: PI / 2, ve: [1.1, 1, 2.5], ritmo: [0.9, 0.3, 1.1, 0.4], fuerza: 'ida', cosas: par2(14), pose(k, t, m) {
      // En plancha sobre las mancuernas: sube un codo por vez y la cadera no gira.
      const { z, ...q } = enTabla(m, 0, 0.075 + 0.075, 0, m.hx, 2.1); const s = Math.floor(t / 2.7) % 2 ? -1 : 1; const i = s > 0 ? 1 : 0; const u = suave(k); const abajo = (l) => [l * m.hx, 0.075, z]; const manos = [abajo(-1), abajo(1)]; manos[i] = [s * (m.hx - 0.02), mez(0.075, q.pel[1] - 0.05 + 0.05, u), z - 0.2 * u]; const ejes = [[0, 0, 1], [0, 0, 1]];
      return { ...q, manos, dorso: [1, 0, 0], codo: [0.15, 0.3, -1], cosas: manos.map((h, j) => [...h, { eje: ejes[j] }]) };
    } }, [20, 0.16]);

    /* De costado. El cuerpo va a lo largo de la colchoneta, con la cabeza sobre el brazo de abajo. */
    const deCostado = { lugar: [-0.72, 0], mira: PI / 2 };
    const acostadoDeLado = (m) => { const p = { pel: [-0.12, S + m.cx + 0.1, 0], libre: true, inc: 0, vuelco: PI / 2 - 0.12 }; for (let i = 0; i < 5; i++) p.vuelco -= Math.max(0, S + 0.062 + (m.hx > 0.17 ? 0.05 : 0.01) - m.hombro(p, 0, [p.pel[0] - 0.8, S + 0.03, 0.02])[1]) / m.hs; return p; };
    const rodillasJuntas = (m, p, b, c) => { const y0 = S + 0.055; const ro = [p.pel[0] + Math.sin(b) * m.muslo * 0.98, y0, Math.cos(b) * m.muslo * 0.98]; const pie = [ro[0] + Math.sin(c) * m.canilla, y0, ro[2] - Math.cos(c) * m.canilla]; const su = [-Math.sin(c), 0, Math.cos(c)]; const pu = [Math.cos(c), 0, Math.sin(c)]; return { pies: [null, null], tobillos: [pie, [pie[0], y0 + 0.12, pie[2]]], suelas: [su, su], puntas: [pu, pu], rod: [0.35, 0, 1] }; };
    agrega('piso', { n: 'Rotación externa de hombro con mancuerna', quien: 'mujer', ...deCostado, ve: [2.5, 0.95, 1], ritmo: [1.4, 0.35, 1.9, 0.4], fuerza: 'ida', cosas: ['mancuerna-6'], pose(k, t, m) {
      // El codo queda pegado a las costillas y la mano sube en arco: gira el hombro, no la espalda.
      const p = acostadoDeLado(m); const h = m.hombro(p, 0, [p.pel[0] - 0.8, S + 0.03, 0.02]); const a = mez(-0.62, 0.95, k); const w = [0.05, Math.sin(a), Math.cos(a)]; const r = m.brazos(p, [[0, -1, 0], [1, 0.12, 0.05]], [[0, 0, 1], w], [[1, 0, 0], [0, w[2], -w[1]]]);
      return { ...p, cab: 1, manos: [[h[0] - m.brazo * 0.55, S + 0.045, 0.24], r.manos[1]], codosEn: [[h[0] - m.humero * 0.95, S + (m.hx > 0.17 ? 0.09 : 0.045), 0.05], r.codosEn[1]], dorsos: [[0, 1, 0.2], r.dorsos[1]], mano: ['abierta', 'puño'], ...rodillasJuntas(m, p, 0.85, 0.65), cosas: [[...r.manos[1], { eje: r.mangos[1] }]] };
    } }, [72, 0.18]);
    agrega('piso', { n: 'Libro abierto', quien: 'mujer', ...deCostado, ve: [2.5, 1, 1], ritmo: [2.4, 0.9, 2, 0.6], fuerza: 'siempre', pose(k, t, m) {
      // Las rodillas quedan juntas y quietas; el brazo de arriba abre como la tapa de un libro y el pecho lo acompaña.
      const p = { ...acostadoDeLado(m), torsion: mez(0, 1.0, k) }; const h = m.hombro(p, 0, [p.pel[0] - m.hs, S + 0.03, 0.5]); const a = mez(-0.12, 2.75, k); const v = [-0.12, Math.sin(a), Math.cos(a)]; const r = m.brazos(p, [[0, -0.1, 1], v], [[0, -0.1, 1], v], [[0, 1, 0], [0, Math.cos(a), -Math.sin(a)]]);
      return { ...p, cab: 1, manos: [[h[0], S + 0.05, h[2] + m.brazo * 0.96], r.manos[1]], codosEn: [[h[0] - 0.02, S + 0.08, h[2] + m.humero], r.codosEn[1]], dorsos: [[0, -1, 0], r.dorsos[1]], mano: 'abierta', ...rodillasJuntas(m, p, 0.1, 1.2) };
    } }, [72, 0.18]);

    /* Los empujes con barra que faltaban. */
    agrega('smith', { n: 'Press de banca en máquina Smith', quien: 'hombre', ve: [2.5, 1.45, 2.1], ritmo: [1.7, 0.3, 1.1, 0.4], fuerza: 'vuelta', cosas: ['banco-plano'], pose(k, t, m) {
      // La barra va por su riel: el banco se ubica para que baje a la parte baja del pecho.
      const pz = m.hs - 0.1; const w = m.hx + 0.17; const p = { ...acostado(m, 0.46, pz), adelanta: -0.12 }; const y = mez(llega(m, p, w, 0), enTronco(p.pel.slice(1), p.inc, m.hs - 0.115, m.torax + 0.016)[0], k);
      return { ...p, cab: 1, manos: par(w, y, 0), pies: par(0.37, 0, pz + m.muslo * 0.66), rod: [0.5, 1, 0.6], punta: [0.3, 0, 1], antebrazo: [0.05, 1, 0], piezas: { barra: corre(0, y - 1.34, 0) }, cosas: [[0, 0, pz - 0.13]] };
    } }, [40, 0.3]);
    const conBarraLarga = (m, p, k, w, baja) => { const S0 = m.hombro(p, 1, [w, 2, 0]); const [cy, cz] = enTronco(p.pel.slice(1), p.inc, m.hs - baja, m.torax + 0.016); const z0 = S0[2] + 0.01; const y = mez(llega(m, p, w, z0), cy, k); const z = mez(z0, cz, k ** 1.2); return { manos: par(w, y, z), antebrazo: [0.05, 1, 0], cosas: [[0, y, z]] }; };
    agrega('banco-reg', { n: 'Press de banca inclinado con barra', quien: 'hombre', ve: [2.3, 1.6, 2.1], ritmo: [1.7, 0.3, 1.1, 0.4], fuerza: 'vuelta', cosas: ['barra-larga'], pose(k, t, m) {
      const p = { ...sentado(m, 0.465, 0.46, 0.13, PI / 2 - 0.62), adelanta: -0.1 }; return { ...p, cab: 0.95, ...conBarraLarga(m, p, k, m.hx + 0.16, 0.03), pies: par(0.26, 0, p.pel[2] + m.muslo * 0.94), rod: [0.3, 1, 0.8], punta: [0.25, 0, 1] };
    } }, [34, 0.24]);
    const enDeclive = gestoDe('banco-dec', 'Abdominales en banco inclinado');
    const declinado = (m, t) => { const { manos, codosEn, dorsos, mano, ...q } = enDeclive.pose(0, t, m); return { ...q, inc: -(PI / 2 + 0.3), curva: 0, adelanta: -0.1, cab: 1 }; };
    agrega('banco-dec', { n: 'Press de banca declinado con barra', quien: 'hombre', ve: [2.4, 1.5, 1.7], ritmo: [1.7, 0.3, 1.1, 0.4], fuerza: 'vuelta', cosas: ['barra-larga'], pose(k, t, m) { const p = declinado(m, t); return { ...p, ...conBarraLarga(m, p, k, m.hx + 0.16, 0.15) }; } }, [54, 0.24]);
    agrega('banco-dec', { n: 'Press de banca declinado con mancuernas', quien: 'mujer', ve: [2.4, 1.5, 1.7], ritmo: [1.7, 0.3, 1.1, 0.4], fuerza: 'vuelta', cosas: par2(12), pose(k, t, m) { const p = declinado(m, t); const a = mez(1.45, -0.25, k); const r = m.brazos(p, [Math.cos(a) * 0.86, Math.sin(a), Math.cos(a) * 0.52], [mez(-0.1, 0, k), 1, 0], [0.35, 0, -1]); return { ...p, ...r, cosas: enLasManos(r) }; } }, [54, 0.24]);

    agrega('banco', { n: 'Curl concentrado con mancuerna', quien: 'hombre', mira: PI / 2, ve: [2.5, 1.2, 0.9], ritmo: [1.2, 0.4, 1.8, 0.4], fuerza: 'ida', cosas: ['mancuerna-12'], pose(k, t, m) {
      // Sentado, con el codo apoyado en la cara interna del muslo: no se mueve en todo el recorrido.
      const pel = [0, 0.46 + m.atras, 0.0]; const p = { pel, libre: true, inc: 0.98, torsion: 0.12 }; const ro = [0.3, m.tob + m.canilla * 0.99, 0.4]; const c = [m.cx, pel[1], pel[2]].map((x, i) => mez(x, ro[i], 0.72)); const codo = [c[0] - m.fMuslo * 0.75, c[1] + 0.045, c[2]]; const h = m.hombro(p, 1, [codo[0], codo[1] - 0.3, codo[2]]); const hum = resta(codo, h); const a = mez(0.06, 2.15, k);
      const r = m.brazos(p, [[-0.3, -1, 0], hum], [[0, -1, 0], [-0.55 * Math.sin(a), -Math.cos(a), 0.75 * Math.sin(a)]], [[1, 0, 0], [0.5 * Math.cos(a) + 0.02, -Math.sin(a), -Math.cos(a)]]); const muslo = [-0.25, m.tob + m.canilla + m.fRodilla + 0.03, 0.33];
      return { ...p, cab: 0.75, manos: [muslo, r.manos[1]], codosEn: [[-0.7, 0.62, 0.45], r.codosEn[1]], dorsos: [[0, 1, 0.1], r.dorsos[1]], mano: ['abierta', 'puño'], pies: par(0.32, 0, 0.4), rod: [0.5, 0.6, 1], punta: [0.4, 0, 1], cosas: [[...r.manos[1], { eje: r.mangos[1] }]] };
    } }, [100, 0.2]);
    agrega('barras', { n: 'Remo al mentón con barra Z', quien: 'mujer', lugar: [0, 0.85], ve: [1.9, 1.35, 2.2], ...sube, cosas: ['barra-corta'], pose(k, t, m) {
      // La barra sube pegada al cuerpo y los codos van primero, siempre más altos que las manos.
      const p = { pel: [0, m.pie, 0], inc: 0.02, pies: PISO(0.13), punta: [0.16, 0, 1] }; const w = 0.13; const y0 = llega(m, p, w, m.fMuslo + 0.04, -1); const y = mez(y0, m.pie + m.hs - 0.05, k); const z = mez(m.fMuslo + 0.04, m.torax + 0.075, suave(k)); return { ...p, cab: 0.1, manos: par(w, y, z), codo: [1, mez(-0.2, 0.75, suave(k * 1.6)), 0.25], cosas: [[0, y, z]] };
    } }, [30, 0.16]);
    agrega('torre', { n: 'L-sit', quien: 'hombre', ve: [2.4, 1.5, 1.8], ...{ quieto: true, ritmo: [2, 1, 2, 1], fuerza: 'siempre' }, pose(k, t, m) {
      // Los brazos estirados y los hombros abajo; las piernas quedan al frente, paralelas al piso.
      const [hx, hy, hz] = [0.305, 1.172, 0.28]; const p = colgado(m, 0.02, [hx, hy, hz], (S1) => [hy + Math.sqrt((m.brazo * 0.985) ** 2 - (hx - S1[0]) ** 2), hz - 0.02]); const v = 0.012 * Math.sin(t * 1.05); return { ...p, cab: 0.3, manos: par(hx, hy, hz), dorso: [1, 0, 0], antebrazo: [0, -1, 0], ...piernasJuntas(m, p.pel, 0.05, 1.5 + v), suela: [0, 1, 0.3], punta: [0, -0.3, 1], rod: [0.02, 1, 0.1] };
    } }, [62, 0.12]);
    agrega(manual, { n: 'Peso muerto con barra hexagonal', quien: 'hombre', lugar: [0, 0.95], ve: [2.4, 1.2, 1.9], ritmo: [1.4, 0.4, 1.7, 0.5], fuerza: 'ida', cosas: ['hexagonal'], pose(k, t, m) {
      // Parado adentro de la barra: el peso queda al costado del cuerpo y sube derecho.
      const de = (g, inc) => { const p = { pel: [0, m.tob + pierna(m, g) * 0.985, -Math.sin(inc) * m.hs * 0.92], libre: true, inc }; return { p, y: llega(m, p, 0.31, 0.02, -1) }; }; let [a, b] = [0.3, 2.2]; for (let i = 0; i < 14; i++) { const g = (a + b) / 2; if (de(g, 0.74).y > 0.232) a = g; else b = g; } const g0 = (a + b) / 2; const { p, y } = de(mez(g0, 0.06, k), mez(0.74, 0.02, k ** 1.15));
      return { ...p, cab: 0.6, manos: par(0.31, Math.max(0.2, y), 0.02), dorso: [1, 0, 0], pies: PISO(m.cx + 0.03), punta: [0.16, 0, 1], rod: [0.2, 0, 1], codo: [1, 0, -0.35], cosas: [[0, Math.max(0.2, y), 0.02]] };
    } }, [46, 0.18]);
    agrega('piso', { n: 'Rueda abdominal', quien: 'hombre', lugar: [-0.72, -0.35], ve: [2.5, 0.9, 1.3], ritmo: [1.9, 0.3, 1.5, 0.4], fuerza: 'siempre', cosas: ['rueda'], pose(k, t, m) {
      // Rueda hacia adelante hasta donde la cintura no se hunde, y vuelve con la panza.
      const ry = S + m.fRodilla * 0.72; const q = mez(0.12, 1.02, k); const p = { pel: [0, ry + Math.cos(q) * m.muslo * 0.998, Math.sin(q) * m.muslo * 0.998], libre: true, inc: mez(1.12, 1.5, k), curva: mez(0.5, 0.06, k) }; const y = S + 0.087; const h = m.hombro(p, 1, [0.13, y, p.pel[2] + m.hs + 0.2]); const l = Math.sqrt(Math.max(0.01, (m.brazo * mez(0.93, 0.985, k)) ** 2 - (h[1] - y) ** 2 - (h[0] - 0.13) ** 2)); const z = h[2] + l;
      return { ...p, cab: 0.95, manos: par(0.13, y, z), codo: [0.8, 0.4, -0.3], pies: [null, null], tobillos: par(m.cx * 0.85, ry, -m.canilla * 0.999), suela: [0, -1, 0], punta: [0, -0.1, -1], rod: [0.02, -1, 0.6], cosas: [[0, y, z]] };
    } }, [66, 0.14]);
  }

  // ─── Cuarta tanda: contra la pared, con banda elástica y con lo que faltaba dibujar ───
  {
    const _de5 = UTIL.de; UTIL.de = (n) => {
      const f = new TALLER.Forma();
      if (n === 'pared') { f.bloque('marco', 1.5, 2.15, 0.05, en(0, 1.075, 0), { r: 0.01 }); f.bloque('acento', 1.5, 0.012, 0.054, en(0, 2.1, 0), { r: 0.002 }); return f; }
      if (n === 'marcopuerta') { for (const s of [-1, 1]) f.bloque('marco', 0.13, 2.12, 0.13, en(s * 0.55, 1.06, 0), { r: 0.008 }); f.bloque('marco', 1.23, 0.13, 0.13, en(0, 2.18, 0), { r: 0.008 }); f.bloque('acento', 0.97, 0.01, 0.134, en(0, 2.118, 0), { r: 0.002 }); return f; }
      if (n === 'cajonbajo') { f.bloque('madera', 0.5, 0.42, 0.42, en(0, 0.21, 0), { r: 0.006, div: 0.26 }); f.bloque('goma', 0.45, 0.006, 0.37, en(0, 0.422, 0), { r: 0.002 }); return f; }
      if (n === 'landmine') { f.eje('moleta', [0.1, 0, 0], [1.95, 0, 0], 0.014, { lados: 14 }); f.eje('acero', [-0.12, 0, 0], [0.3, 0, 0], 0.025, { lados: 20 }); f.eje('acero', [0.3, 0, 0], [0.315, 0, 0], 0.034, { lados: 20 }); H.carga(f, [10, 5], [0.285, 0, 0], [-1, 0, 0], { lados: 34 }); f.eje('marco', [1.9, 0, 0], [2.02, 0, 0], 0.034, { lados: 18 }); return f; }
      if (n === 'bolsa') { f.torno('uretano', [[0, -0.36], [0.07, -0.355], [0.1, -0.32], [0.108, -0.16], [0.112, 0], [0.108, 0.16], [0.1, 0.32], [0.07, 0.355], [0, 0.36]], en(0, 0, 0, 0, 0, PI / 2), 28); for (const s of [-1, 1]) f.torno('acento', [[0.109, -0.012], [0.113, -0.012], [0.113, 0.012], [0.109, 0.012]], en(s * 0.2, 0, 0, 0, 0, PI / 2), 28); return f; }
      if (n === 'traba') { f.bloque('marco', 0.6, 0.03, 0.12, en(0, 0.015, 0), { r: 0.006 }); for (const s of [-1, 1]) f.bloque('marco', 0.03, 0.2, 0.05, en(s * 0.27, 0.1, 0), { r: 0.005 }); H.rodillo(f, [-0.25, 0.185, 0], [0.25, 0.185, 0], 0.042); return f; }
      return _de5(n);
    };
    const pared = { lugar: [0, 0.95] }; const quieta = { quieto: true, ritmo: [2, 1, 2, 1], fuerza: 'siempre' }; const aire = (t, a = 0.012) => a * Math.sin(t * 1.05); const colchon = { lugar: [-0.72, 0] };
    const lomo = (m) => -Math.max(m.espalda, m.cola) - 0.03;

    // ─ Contra la pared ─
    agrega(manual, { n: 'Sentadilla isométrica contra la pared', quien: 'mujer', ...pared, ve: [2.4, 1.1, 1.5], ...quieta, cosas: ['pared'], pose(k, t, m) {
      // La espalda entera apoyada y las rodillas en ángulo recto, justo arriba de los tobillos.
      const p = { pel: [0, m.tob + m.canilla * 1.0 + aire(t, 0.003), 0], libre: true, inc: 0 }; return { ...p, ...cruzados(m, p), cab: 0.1, pies: PISO(m.cx + 0.03, m.muslo * 0.985), punta: [0.12, 0, 1], rod: [0.06, 0.5, 1], cosas: [[0, 0, lomo(m)]] };
    } }, [58, 0.14]);
    agrega(manual, { n: 'Ángeles en la pared', quien: 'mujer', ...pared, ve: [1.3, 1.3, 2.6], ritmo: [2, 0.4, 2, 0.4], fuerza: 'siempre', cosas: ['pared'], pose(k, t, m) {
      // Los codos y las muñecas no se despegan de la pared mientras los brazos suben y bajan.
      const zf = 0.12; const p = { pel: [0, m.tob + Math.sqrt((m.pierna * 0.985) ** 2 - zf * zf), 0], libre: true, inc: 0 }; const u = suave(k); const r = m.brazos(p, mez3([1, -0.42, -0.12], [0.5, 1, -0.1], u), mez3([0.12, 1, -0.02], [0.16, 1, -0.02], u), [0, 0, -1]); return { ...p, ...r, mano: 'abierta', cab: 0, pies: PISO(m.cx + 0.03, zf), punta: [0.12, 0, 1], rod: [0.08, 0, 1], cosas: [[0, 0, lomo(m)]] };
    } }, [26, 0.12]);
    agrega(manual, { n: 'Estiramiento de gemelos de pie', quien: 'hombre', ...pared, ve: [2.6, 1.15, 0.6], ...quieta, cosas: ['pared'], pose(k, t, m) {
      // La pierna de atrás estirada, con el talón apoyado y la punta mirando a la pared.
      const za = -0.5 - aire(t); const y = m.tob + Math.sqrt((m.pierna * 0.992) ** 2 - za * za); const p = { pel: [0, y, 0], libre: true, inc: 0.3 }; const h = m.hombro(p, 1, [m.hx, 1.3, 0.6]); const w = h[2] + m.humero + m.antebrazo * 0.62; const manos = par(m.hx * 0.95, h[1] + 0.02, w);
      return { ...p, cab: 0.4, manos, mano: 'apoyada', apoyo: [0, 0, -1], dedosA: [0, 1, 0], codo: [0.35, -1, -0.1], pies: [[-m.cx, 0, 0.26], [m.cx, 0, za]], punta: [0.02, 0, 1], rod: [0.05, 0, 1], cosas: [[0, 0, w + 0.027]] };
    } }, [104, 0.14]);
    agrega(manual, { n: 'Estiramiento de pectoral en el marco de la puerta', quien: 'mujer', ...pared, ve: [1.5, 1.3, 2.4], ...quieta, cosas: ['marcopuerta'], pose(k, t, m) {
      // Los antebrazos quedan en el marco y el cuerpo pasa un poco adelante: abre el pecho, no la cintura.
      const p = { pel: [0, m.tob + pierna(m, 0.3) * 0.985, 0.02], libre: true, inc: 0.08 + aire(t) }; const r = m.brazos(p, [1, 0.02, -0.42], [0.06, 1, 0.02], [0, 0, -1]); const c = r.codosEn[1]; return { ...p, ...r, mano: 'abierta', cab: 0.05, pies: [[-m.cx, 0, 0.28], [m.cx, 0, -0.26]], punta: [0.05, 0, 1], rod: [0.05, 0, 1], cosas: [[0, 0, c[2] + 0.045 + 0.065]] };
    } }, [12, 0.14]);
    agrega(manual, { n: 'Flexiones en parada de manos', quien: 'hombre', ...pared, ve: [2.4, 1.1, 1.6], ritmo: [1.7, 0.3, 1.2, 0.5], fuerza: 'vuelta', cosas: ['pared'], pose(k, t, m) {
      // De cabeza, con los talones en la pared: el cuerpo baja derecho y vuelve a empujar.
      const x = m.hx + 0.1; const alto = 0.035 + Math.sqrt(((m.humero + m.radio) * 0.985) ** 2 - 0.01) + m.hs; const y = mez(alto, m.hs + 0.33, k); const p = { pel: [0, y, 0], libre: true, inc: PI }; const R = m.pierna * 0.994; const zt = 0.11; const to = (s) => [s * m.cx * 0.6, y + Math.sqrt(R * R - zt * zt), zt];
      return { ...p, cab: 1, manos: par(x, 0, -0.02), mano: 'apoyada', dedosA: [0, 0, 1], codo: [0.9, 0.2, -0.8], pies: [null, null], tobillos: [to(-1), to(1)], suela: [0, -1, 0.1], punta: [0, 0.35, -1], rod: [0.03, 0, -1], cosas: [[0, 0, zt + 0.095]] };
    } }, [128, 0.12]);
    agrega(manual, { n: 'Sentadilla al cajón', quien: 'mujer', ...pared, ve: [2.4, 1.15, 1.6], ...lento, cosas: ['cajonbajo'], pose(k, t, m) {
      // La cola va atrás, apoya un instante en el cajón y vuelve sin dejarse caer.
      const u = suave(k * 1.3); const zf = -m.muslo * 0.9; const p = { pel: [0, mez(m.pie, 0.425 + m.atras, k), mez(0, zf, suave(k * 1.05))], libre: true, inc: mez(0.02, 0.62, Math.sin(lim(k * 1.05) * PI / 2)), pies: PISO(m.cx + 0.07) };
      return { ...p, ...m.brazos(p, mez3([0.22, -1, 0.03], [0.03, -0.04, 1], u), mez3([0.05, -1, 0.1], [-0.08, 0.02, 1], u), mez3([1, 0, 0], [0.55, 1, 0], u)), mano: 'abierta', cab: 0.42, punta: [0.36, 0, 1], rod: [0.42, 0, 1], cosas: [[0, 0, zf - 0.09]] };
    } }, [58, 0.16]);

    // ─ Con banco ─
    agrega('banco', { n: 'Estiramiento del piriforme sentado', quien: 'mujer', mira: PI / 2, ve: [2.2, 1.15, 1.5], ...quieta, pose(k, t, m) {
      // El tobillo cruza sobre la otra rodilla y el tronco se inclina largo, desde la cadera.
      const p = { pel: [0, 0.46 + m.atras, 0], libre: true, inc: 0.42 + aire(t) }; const zr = m.muslo * 0.985; const yr = m.tob + m.canilla * 0.99; const to = [-m.cx - 0.06, yr + m.fMuslo + 0.03, zr * 0.86];
      return { ...p, cab: 0.55, pies: [null, null], tobillos: [[-m.cx, m.tob, zr + 0.02], to], suelas: [[0, 1, 0], [1, 0.12, 0]], puntas: [[-0.05, 0, 1], [0.05, 0.1, 1]], rods: [[-0.05, 0.4, 1], [1, 0.25, 0.7]], manos: [[to[0] + 0.02, to[1] + 0.055, to[2] + 0.01], [0.24, to[1] + 0.05, 0.3]], mano: 'abierta', dorso: [0.1, 1, 0], codo: [1, 0.1, -0.5] };
    } }, [112, 0.18]);
    agrega('banco', { n: 'Estiramiento del flexor de cadera con pie trasero elevado', quien: 'hombre', lugar: [0.24, 0], mira: PI / 2, ve: [1.2, 1.1, 2.4], ...quieta, pose(k, t, m) {
      // La rodilla en el piso, el empeine en el banco y la cadera adelante, con la cola apretada.
      const yk = m.fRodilla * 0.8; const a = 0.2 + aire(t); const pel = [0, yk + Math.cos(a) * m.muslo * 0.998, Math.sin(a) * m.muslo * 0.998]; const p = { pel, libre: true, inc: 0.0 }; const ty = Math.min(0.46 + 0.055, yk + m.canilla * 0.985); const tz = -Math.sqrt(Math.max(0.0001, (m.canilla * 0.999) ** 2 - (ty - yk) ** 2));
      return { ...p, ...enCintura(m, p), cab: 0.1, pies: [null, null], tobillos: [[-m.cx, m.tob, pel[2] + m.muslo * 0.93], [m.cx, ty, tz]], suelas: [[0, 1, 0], [0, -1, -0.4]], puntas: [[-0.06, 0, 1], [0, 0.4, -1]], rods: [[-0.05, 0.4, 1], [0.02, -1, 0.1]] };
    } }, [22, 0.14]);
    agrega('banco', { n: 'Plancha copenhague', quien: 'hombre', lugar: [-0.72, 0], ve: [0.6, 1, 2.6], ...quieta, pose(k, t, m) {
      // El pie de arriba se apoya en el banco y sostiene la cadera: trabaja la parte de adentro del muslo.
      const v = aire(t, 0.005); const L = m.pierna * 0.996; const pie = [0.72, 0.46 + 0.045, 0]; const alto = 0.05 + m.humero * 0.99; let [a, cs, sn, pel, p, h] = [-0.1]; for (let i = 0; i < 9; i++) { [cs, sn] = [Math.cos(a), Math.sin(a)]; pel = [pie[0] - cs * L - sn * m.cx, pie[1] + sn * L - cs * m.cx + v, 0]; p = { pel, libre: true, inc: 0, vuelco: PI / 2 - a }; h = m.hombro(p, 0, [pel[0] - 0.4, 0, 0.05]); a += (alto - h[1]) / (L + m.hs); }
      const ba = [pel[0] - sn * m.cx, pel[1] - cs * m.cx]; const g = 0.05; const lo = [ba[0] + Math.cos(g) * L, ba[1] - Math.sin(g) * L, 0.0]; const b = m.brazos(p, [[0, -1, 0], [0.9, 0.1, 0.12]], [[0, 0, 1], [1, -0.1, 0.05]], [[1, 0, 0], [0, 1, 0.3]]);
      return { ...p, cab: 1, manos: [[h[0] + 0.02, 0.05, 0.27], b.manos[1]], codosEn: [[h[0], 0.05, 0], b.codosEn[1]], mano: ['puño', 'abierta'], dorsos: [[1, 0.1, 0], b.dorsos[1]], pies: [null, null], tobillos: [lo, [pie[0], pie[1] + v * 0, 0]], suelas: [[-1, 0, 0], [-cs, sn, 0]], puntas: [[0, 0, 1], [0, 0, 1]], rod: [0, 0, 1] };
    } }, [8, 0.12]);

    // ─ En la colchoneta ─
    agrega('piso', { n: 'Rotación torácica en media rodilla', quien: 'mujer', ...colchon, ve: [1.9, 1.1, 2], ritmo: [1.7, 0.6, 1.7, 0.4], fuerza: 'siempre', pose(k, t, m) {
      // La cadera queda mirando al frente: lo que gira es la espalda alta, con los codos abiertos.
      const yk = S + m.fRodilla * 0.72; const pel = [0, yk + m.muslo * 0.995, -0.02]; const p = { pel, libre: true, inc: 0.05, torsion: mez(0, 0.85, suave(k)) }; return { ...p, ...trasLaCabeza(m, p), cab: 0.1, pies: [null, null], tobillos: [[-m.cx, S + m.tob, pel[2] + m.muslo * 0.96], [m.cx, yk, pel[2] - 0.03 - m.canilla * 0.99]], suelas: [[0, 1, 0], [0, -1, 0]], puntas: [[-0.05, 0, 1], [0, -0.1, -1]], rods: [[-0.05, 0.4, 1], [0.02, -1, 0.7]] };
    } }, [30, 0.14]);
    agrega('piso', { n: 'Curl nórdico', quien: 'hombre', ...colchon, lugar: [-0.72, -0.15], ve: [2.5, 1, 1.2], ritmo: [2.6, 0.2, 1.4, 0.4], fuerza: 'ida', cosas: ['traba'], pose(k, t, m) {
      // De las rodillas a la cabeza, una sola línea: frenan los isquios y las manos esperan el piso.
      const yk = S + m.fRodilla * 0.72; const a = mez(0.03, 1.12, k); const p = { pel: [0, yk + Math.cos(a) * m.muslo * 0.998, Math.sin(a) * m.muslo * 0.998], libre: true, inc: a }; const u = suave(k); const r = m.brazos(p, mez3([0.25, -1, 0.12], [0.3, -0.75, 0.55], u), mez3([-0.1, 0.45, 1], [0.05, -0.55, 1], u), mez3([0.6, 0.8, 0], [0.1, 0.9, 0.5], u));
      return { ...p, ...r, mano: 'abierta', cab: mez(0.2, 0.92, k), pies: [null, null], tobillos: par(m.cx * 0.85, yk, -m.canilla * 0.998), suela: [0, -1, 0], punta: [0, -0.1, -1], rod: [0.02, -1, 0.7], cosas: [[0, S - 0.004, -m.canilla * 0.86]] };
    } }, [66, 0.14]);

    // ─ Con banda elástica: la banda se estira con el gesto ─
    agrega(manual, { n: 'Aperturas con banda elástica', quien: 'mujer', ...pared, ve: [1.5, 1.35, 2.5], ritmo: [1.1, 0.4, 1.7, 0.4], fuerza: 'ida', pose(k, t, m) {
      // Los brazos casi estirados abren hasta quedar en línea con los hombros; el cuello no se tensa.
      const p = parado(m); const u = suave(k); const d = mez3([0.02, -0.02, 1], [1, -0.02, 0.3], u); const r = m.brazos(p, d, mez3([0.05, 0.02, 1], [1, 0.02, 0.42], u), [0, 1, 0]); const [a, b] = r.manos; const cables = [[-0.012, 0.008], [0, 0], [0.012, -0.008]].map(([dy]) => [[a[0], a[1] + dy, a[2]], [b[0], b[1] + dy, b[2]], 0.0065, 'acento']); return { ...p, ...r, cab: 0.1, cables };
    } }, [30, 0.14]);
    agrega(manual, { n: 'Caminata lateral con banda', quien: 'mujer', ...pared, ve: [1.0, 1.1, 2.7], seguido: true, fuerza: 'siempre', pose(k, t, m) {
      // Dos pasos para un lado y dos para el otro, siempre semiagachada y sin juntar del todo los pies.
      const c = ((t / 0.6) % 4 + 4) % 4; const i = Math.floor(c); const u = suave(c - i); const lev = 0.05 * Math.sin(PI * u); const d = 0.26; const [a, b] = [[0, d * u, d, d * (1 - u)][i === 0 ? 0 : i === 1 ? 1 : i === 2 ? 3 : 0], [d * u, d, d, d * (1 - u)][i]]; const x0 = 0.15; const L = [-x0 + a - d / 2, i === 1 || i === 2 ? lev : 0, 0]; const R = [x0 + b - d / 2, i === 0 || i === 3 ? lev : 0, 0];
      const p = { pel: [(L[0] + R[0]) / 2, m.tob + pierna(m, 0.95) * 0.985, -0.16], libre: true, inc: 0.38 }; const alto = m.tob + 0.09; const f = (q, z) => [q[0], q[1] + alto, z]; return { ...p, ...enCintura(m, p), cab: 0.4, pies: [L, R], punta: [0.08, 0, 1], rod: [0.2, 0, 1], cables: [[f(L, 0.05), f(R, 0.05), 0.009, 'acento'], [f(L, -0.05), f(R, -0.05), 0.009, 'acento']] };
    } }, [18, 0.14]);
    const domi = gestoDe('torre', 'Dominadas');
    agrega('torre', { ...domi, n: 'Dominadas asistidas con banda elástica', quien: 'mujer', pose(k, t, m) {
      // Las rodillas van apoyadas en la banda, que baja por delante del cuerpo: ayuda más abajo, que es donde más cuesta.
      const p = domi.pose(k, t, m); const [, y, z] = p.manos[1]; const a = 0.92; const c = 1.0; const ro = [p.pel[1] - Math.cos(a) * m.muslo, p.pel[2] + Math.sin(a) * m.muslo]; const to = (s) => [s * 0.07, ro[0] - Math.cos(c) * m.canilla * 0.99, ro[1] - Math.sin(c) * m.canilla * 0.99]; const g = c + 0.45; const q = [ro[0] - 0.062, ro[1] - 0.055]; const X = 0.135; return { ...p, pies: null, tobillos: [to(-1), to(1)], suela: [0, Math.cos(g), Math.sin(g)], punta: [0.03, -Math.sin(g), Math.cos(g)], rod: [0.03, 0.4, 1], cables: [[[-X, y, z + 0.02], [-X, q[0], q[1]], 0.008, 'acento'], [[X, y, z + 0.02], [X, q[0], q[1]], 0.008, 'acento'], [[-X, y, z + 0.02], [X, y, z + 0.02], 0.008, 'acento'], [[-X, q[0], q[1]], [X, q[0], q[1]], 0.008, 'acento']] };
    } }, [48, 0.12]);

    // ─ De pie, con carga ─
    agrega(manual, { n: 'Press landmine', quien: 'hombre', ...pared, ve: [2.5, 1.35, 1.2], ritmo: [1.1, 0.3, 1.6, 0.4], fuerza: 'ida', cosas: ['landmine'], pose(k, t, m) {
      // La barra gira sobre su punta, así que sube y se aleja a la vez: el cuerpo la acompaña inclinándose un poco.
      const p = { pel: [0, m.tob + pierna(m, 0.28) * 0.985, -0.03], libre: true, inc: mez(0.06, 0.2, k), pies: [[-m.cx - 0.03, 0, 0.12], [m.cx + 0.03, 0, -0.2]], punta: [0.1, 0, 1], rod: [0.08, 0, 1] }; const y0 = p.pel[1] + m.hs * 0.82; const R = 2; const za = m.torax + 0.13 + Math.sqrt(R * R - (y0 - 0.035) ** 2); const y = mez(y0, y0 + 0.36, k); const z = za - Math.sqrt(R * R - (y - 0.035) ** 2); const c = [0, y, z]; const e = resta([0, 0.035, za], c);
      return { ...p, cab: 0.1, manos: [[-0.034, y + 0.01, z], [0.034, y - 0.02, z]], mano: 'gancho', dorso: [1, 0, -0.35], codo: [0.45, -1, -0.1], cosas: [[...c, { eje: e }]] };
    } }, [70, 0.16]);
    const atras = gestoDe(manual, 'Zancadas hacia atrás');
    agrega(manual, { ...atras, n: 'Zancada con bolsa de arena', quien: 'hombre', cosas: ['bolsa'], pose(k, t, m) {
      // La bolsa descansa en la espalda alta, sostenida con las dos manos; no aprieta el cuello.
      const q = atras.pose(k, t, m); const { manos, codosEn, dorsos, mano, mangos, ejes, ...p } = q; const c = m.enPecho(p, [0, m.hs + 0.045, -m.espalda * 0.55 - 0.1]); return { ...p, cab: 0.1, manos: [-1, 1].map((s) => m.enPecho(p, [s * 0.3, m.hs + 0.05, -m.espalda * 0.55 + 0.012])), mano: 'gancho', dorso: [0.1, 0.1, 1], codo: [0.6, -1, -0.1], cosas: [c] };
    } }, [60, 0.16]);
    agrega(manual, { n: 'Saltar la soga', quien: 'mujer', ...pared, ve: [1.7, 1.2, 2.4], seguido: true, fuerza: 'siempre', pose(k, t, m) {
      // Saltos cortos sobre la punta del pie: la soga la giran las muñecas, no los brazos.
      const w = (t / 0.62) * PI * 2; const s = Math.max(0, Math.cos(w)); const v = 0.07 * s; const g = mez(0.35, 0.85, s); const F = enBola(m, m.cx * 0.7, v, 0.1, g); const y = F.pie[1] + F.suela[1] * m.tob + pierna(m, mez(0.42, 0.12, s)) * 0.985; const zt = F.pie[2] + F.suela[2] * m.tob; const p = { pel: [0, y, zt - 0.03], libre: true, inc: 0.05 }; const r = m.brazos(p, [0.32, -1, -0.12], [0.85, -0.3, 0.75], [0.2, 0.6, 0.6]); const [a, b] = r.manos;
      const N = 22; const R = a[1] - 0.02; const pt = (i) => { const u = i / N; const q = Math.sin(PI * u) ** 0.62; const f = w; return [mez(a[0], b[0], u) * (1 + 0.12 * Math.sin(PI * u)), Math.max(0.012, a[1] - R * q * Math.cos(f)), a[2] + R * q * Math.sin(f) * 0.92]; }; const cables = []; for (let i = 0; i < N; i++) cables.push([pt(i), pt(i + 1), 0.006, 'acento']);
      return { ...p, ...r, cab: 0.1, pies: [[-F.pie[0], F.pie[1], F.pie[2]], F.pie], suela: F.suela, punta: F.punta, dedos: [F.dedos, F.dedos], rod: [0.05, 0, 1], cables };
    } }, [28, 0.12]);
  }

  // ─── Quinta tanda: los de corrido ───
  {
    agrega('bici', { ...gestoDe('bici', 'Bicicleta fija'), n: 'Ciclismo', quien: 'hombre' }, [64, 0.14]);
    /* La plancha con las manos en el piso, corrida hasta que las manos quedan en `zh`. */
    const plancha = (m, k, x, zh) => { const F = enBola(m, m.cx * 0.9, 0.004, 0, 1.3, 0); const A = [F.pie[1] + F.suela[1] * m.tob, F.pie[2] + F.suela[2] * m.tob]; const L = m.pierna * 0.998; const de = (alto) => { let e = 0; let p; let h; for (let i = 0; i < 6; i++) { const a = Math.asin(lim((alto - e - A[0]) / (L + m.hs), -0.5, 0.9)); p = { pel: [0, A[0] + Math.sin(a) * L, A[1] + Math.cos(a) * L], libre: true, inc: PI / 2 - a }; h = m.hombro(p, 1, [x, 0, p.pel[2] + m.hs]); e += h[1] - alto; } return { p, h }; }; const alto = 0.035 + Math.sqrt(((m.humero + m.radio) * 0.985) ** 2 - (x - m.hx) ** 2); const d = zh - de(alto).h[2]; const p = de(mez(alto, 0.24, k)).p; return { y: p.pel[1], z: p.pel[2] + d, inc: p.inc, b: d, g: 1.3 }; };
    agrega(manual, { n: 'Burpees', quien: 'mujer', lugar: [0, 0.95], ve: [2.5, 1.15, 1.4], seguido: true, fuerza: 'siempre', pose(k, t, m) {
      // Seis momentos encadenados: baja, apoya las manos, lleva los pies atrás, flexiona, vuelve y salta.
      const c = (((t / 2.4) % 1) + 1) % 1; const x = m.hx + 0.05; const zh = 0.36; const b0 = m.planta; const parada = { y: m.pie, z: 0, inc: 0.02, b: b0, g: 0, v: 0 }; const agachada = { y: m.tob + m.canilla * 0.72, z: -0.2, inc: 1.2, b: b0, g: 0.5, v: 0 }; const arriba = { ...plancha(m, 0, x, zh), v: 0 }; const abajo = { ...plancha(m, 1, x, zh), v: 0 }; const empuja = { y: m.tob + pierna(m, 0.95) * 0.985, z: -0.14, inc: 0.45, b: b0, g: 0.12, v: 0 }; const aire1 = { y: 0, z: 0, inc: 0.0, b: b0, g: 0.9, v: 0.16 };
      const Fa = enBola(m, m.cx, aire1.v, b0, aire1.g); aire1.y = Fa.pie[1] + Fa.suela[1] * m.tob + m.pierna * 0.985; aire1.z = Fa.pie[2] + Fa.suela[2] * m.tob; const pto = { ...aire1, v: 0 }; { const q = enBola(m, m.cx, 0, b0, 0.9); pto.y = q.pie[1] + q.suela[1] * m.tob + m.pierna * 0.985; pto.z = q.pie[2] + q.suela[2] * m.tob; }
      const L = [[0, parada], [0.15, agachada], [0.28, arriba], [0.39, abajo], [0.5, arriba], [0.62, agachada], [0.72, empuja], [0.79, pto], [0.87, aire1], [0.95, pto], [1, parada]]; let i = 0; while (i < L.length - 2 && c >= L[i + 1][0]) i++; const u = suave((c - L[i][0]) / (L[i + 1][0] - L[i][0])); const q = Object.fromEntries(['y', 'z', 'inc', 'b', 'g', 'v'].map((n) => [n, mez(L[i][1][n], L[i + 1][1][n], u)]));
      const salta = i === 1 || i === 4 ? 0.1 * Math.sin(PI * u) : 0; const F = enBola(m, m.cx, q.v + salta, q.b, q.g); const p = { pel: [0, q.y + salta * 1.1, q.z], libre: true, inc: q.inc }; const tob = [F.pie[1] + F.suela[1] * m.tob, F.pie[2] + F.suela[2] * m.tob]; const max = m.pierna * 0.995; const dz = q.z - tob[1]; if (Math.hypot(q.y - tob[0], dz) > max && Math.abs(dz) < max && q.inc < 1.1) p.pel[1] = tob[0] + Math.sqrt(max * max - dz * dz);
      const alza = suave((c - 0.64) / 0.22) * (1 - suave((c - 0.86) / 0.18)) + (c < 0.05 ? 1 - suave((c + 0.14) / 0.18) : 0); const th = alza * 3.02; const r = m.brazos(p, [0.2, -Math.cos(th), 0.12 * Math.cos(th) + Math.sin(th)], [0.05, -Math.cos(th + 0.22 * (1 - alza)), Math.sin(th + 0.22 * (1 - alza))], [mez(1, 0.6, alza), Math.sin(th) * 0.6, -0.9 * alza]); const w = suave((c - 0.06) / 0.09) * (1 - suave((c - 0.62) / 0.08)); const piso = par(x, 0, zh); const manos = r.manos.map((h, j) => h.map((v, n) => mez(v, piso[j][n], w)));
      const wa = suave((w - 0.25) / 0.75); return { ...p, manos, codosEn: r.codosEn.map((h, j) => h.map((v, n) => v + (manos[j][n] - r.manos[j][n]) * 0.5)), codoA: [0.6, 0.3, -1], apoya: [wa, wa], dorsos: r.dorsos, mano: 'abierta', cab: mez(0.2, 0.95, lim(q.inc / 1.3)), pies: [[-F.pie[0], F.pie[1], F.pie[2]], F.pie], suela: F.suela, punta: F.punta, dedos: [F.dedos, F.dedos], rod: [0.12, q.inc > 1.25 ? -0.6 : 0, 1] };
    } }, [70, 0.14]);
  }

  // ─── Sexta tanda: la muñeca, el cuello, los que avanzan, la pelota contra la pared y el agua ───
  {
    const _de6 = UTIL.de; UTIL.de = (n) => {
      const f = new TALLER.Forma();
      if (n === 'paredalta') { f.bloque('marco', 1.0, 2.95, 0.05, en(0, 1.475, 0), { r: 0.01 }); f.bloque('acento', 0.62, 0.012, 0.056, en(0, 2.62, 0), { r: 0.002 }); return f; }
      if (n === 'andarivel') { f.eje('cable', [0, 0, -1.55], [0, 0, 1.55], 0.008); for (let i = -10; i <= 10; i++) f.torno(i % 2 ? 'acento' : 'blanco', [[0.01, -0.055], [0.036, -0.055], [0.046, -0.03], [0.046, 0.03], [0.036, 0.055], [0.01, 0.055]], en(0, 0, i * 0.15, PI / 2), 18); return f; }
      if (n === 'pinza') { f.eje('goma', [-0.055, 0, 0], [0.055, 0, 0], 0.0125, { lados: 16, canto: 0.004 }); f.eje('acero', [0.05, 0, 0], [0.085, 0, 0], 0.0045); return f; }
      if (n === 'muelle') { f.tubo('acento', Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * PI * 4; return [mez(-0.008, 0.008, i / 32), Math.cos(a) * 0.016, Math.sin(a) * 0.016]; }), 0.0036, { curva: 0.001 }); return f; }
      if (n === 'rollo') { f.tubo('cable', Array.from({ length: 65 }, (_, i) => { const a = (i / 64) * PI * 6; const r = 0.1 + 0.03 * (i / 64); return [Math.cos(a) * r, 0.02 + 0.022 * Math.floor(i / 22), Math.sin(a) * r]; }), 0.0165, { curva: 0.001 }); return f; }
      return _de6(n);
    };
    /** Un pie sobre su bola, girado `a` hacia afuera del costado que sea y con el talón levantado `g`. */
    const pivota = (m, x, z, g, a) => { const [c, s, C2, S2] = [Math.cos(g), Math.sin(g), Math.cos(a), Math.sin(a)]; return { pie: [x - S2 * c * m.planta, s * m.planta, z - C2 * c * m.planta], suela: [s * S2, c, s * C2], punta: [c * S2, -s, c * C2], dedos: Math.max(0, g) }; };
    const tobilloDe = (m, F) => [F.pie[1] + F.suela[1] * m.tob, F.pie[2] + F.suela[2] * m.tob];
    /** La cadera no queda más lejos del tobillo que lo que da la pierna. */
    const alcanza = (m, y, z, F, f = 0.992) => { const [ty, tz] = tobilloDe(m, F); return Math.min(y, ty + Math.sqrt(Math.max(0.01, (m.pierna * f) ** 2 - (z - tz) ** 2))); };

    agrega('banco', { n: 'Curl de muñeca con barra', quien: 'hombre', mira: PI / 2, ve: [2.3, 1.2, 1.5], ritmo: [1.1, 0.4, 1.5, 0.4], fuerza: 'ida', cosas: ['barra-corta'], pose(k, t, m) {
      // Los antebrazos quedan apoyados en los muslos, con la palma para arriba: solo se mueve la muñeca.
      const x = 0.15; const pel = [0, 0.46 + m.atras, 0]; const ry = m.tob + m.canilla * 0.995; const rz = Math.sqrt((m.muslo * 0.995) ** 2 - (pel[1] - ry) ** 2); const sobre = (q) => [x, mez(pel[1], ry, q) + mez(m.fMuslo, m.fRodilla, q) * 0.92 + 0.036, rz * q]; const largo = m.antebrazo - 0.09; const c0 = sobre(1.02 - (largo / m.muslo)); const w0 = sobre(1.02); const u = resta(w0, c0); const L = Math.hypot(...u); const w = c0.map((v, i) => v + (u[i] / L) * largo);
      let [a, b] = [0.2, 1.25]; const de = (inc) => ({ pel, libre: true, inc, adelanta: 0.12 }); for (let i = 0; i < 16; i++) { const q = (a + b) / 2; const h = m.hombro(de(q), 1, c0); if (Math.hypot(...resta(c0, h)) > m.humero * 0.998) a = q; else b = q; } const p = de((a + b) / 2);
      const g = mez(-0.85, 0.72, k); const y1 = [0, Math.sin(g), Math.cos(g)]; const dz = [0, -Math.cos(g), Math.sin(g)]; const nud = m.antebrazo - largo; const y = w[1] + y1[1] * 0.092 - dz[1] * 0.029; const z = w[2] + y1[2] * 0.092 - dz[2] * 0.029;
      return { ...p, cab: 0.72, manos: par(x, y, z), quiebre: y1, dorso: dz, codosEn: [[-c0[0], c0[1], c0[2]], c0], pies: par(x, 0, rz - 0.01), rod: [0.12, 1, 0.6], punta: [0.12, 0, 1], cosas: [[0, y, z]], nud };
    } }, [62, 0.24]);

    agrega(manual, { n: 'Fortalecedor de agarre', quien: 'mujer', lugar: [0, 0.95], ve: [1.7, 1.3, 2.4], ritmo: [0.7, 0.6, 1, 0.4], fuerza: 'ida', cosas: ['pinza', 'pinza', 'muelle'], pose(k, t, m) {
      // El codo al costado, a noventa grados, y la muñeca derecha: aprieta solo la mano.
      const p = parado(m); const r = m.brazos(p, [[-0.1, -1, 0.12], [0.16, -1, 0.02]], [[0.16, 0.22, 1], [0.05, -1, 0.1]], [[-1, 0.1, 0.12], [1, 0, 0]]); const h = r.manos[0]; const g = r.mangos[0]; const uni = (v) => { const L = Math.hypot(...v); return v.map((q) => q / L); }; const w = uni([0.16, 0.22, 1]); const s = g[1] > 0 ? 1 : -1; const abre = mez(0.34, 0.1, k); const P = h.map((v, i) => v + s * g[i] * 0.078 + w[i] * 0.006);
      const barra = (q) => { const d = uni(g.map((v, i) => -s * v * Math.cos(q) + w[i] * Math.sin(q))); return [...P.map((v, i) => v + d[i] * 0.085), { eje: d.map((v) => -v) }]; }; const e = (i) => mez([0.4, 1.45, 2.1][i], [0.42, 1.95, 3.0][i], k);
      return { ...p, ...r, cab: 0.1, cabeza: 0.3, mano: ['puño', 'abierta'], cierra: [[e(0), e(1), e(2)], null], cosas: [barra(-abre * 0.35), barra(abre), [...P, { eje: r.dorsos[0] }]] };
    } }, [-52, 0.16]);

    agrega('banco', { n: 'Retracción cervical', quien: 'mujer', mira: PI / 2, ve: [2.7, 1.2, 0.5], ritmo: [1.3, 0.9, 1.3, 0.5], fuerza: 'ida', pose(k, t, m) {
      // El mentón va hacia atrás, como si se deslizara por un estante: la mirada no sube ni baja.
      const pel = [0, 0.46 + m.atras, 0]; const p = { pel, libre: true, inc: 0.03 }; const ry = m.tob + m.canilla * 0.995; const rz = Math.sqrt((m.muslo * 0.995) ** 2 - (pel[1] - ry) ** 2); const mano = [0.155, mez(pel[1], ry, 0.72) + m.fRodilla + 0.012, rz * 0.74];
      return { ...p, cab: 0, cuello: mez(0.42, -0.2, k), cabeza: mez(-0.03, 0.05, k), manos: [[-mano[0], mano[1], mano[2]], mano], codo: [0.7, -0.6, -0.5], dorso: [0, 1, 0.1], mano: 'abierta', pies: par(0.14, 0, rz - 0.01), rod: [0.1, 1, 0.6], punta: [0.12, 0, 1] };
    } }, [14, 0.12]);

    agrega(manual, { n: 'Zancadas caminando con mancuernas', quien: 'mujer', lugar: [0, 0.95], ve: [2.5, 1.3, 1.4], seguido: true, sigue: true, fuerza: 'siempre', cosas: par2(10), pose(k, t, m) {
      // Un paso largo atrás de otro: la rodilla de atrás baja derecho y el pie que estaba atrás pasa directo adelante.
      const T1 = 1.45; const q = t / T1; const n = Math.floor(q); const c = q - n; const s = n % 2 ? -1 : 1; const u = suave(lim((c - 0.1) / 0.9)); const g1 = 1.12; const y1 = m.tob + m.canilla + 0.012; const bola = -0.05 - m.canilla * 0.985 + Math.cos(g1) * m.planta - Math.sin(g1) * m.tob; const zf = m.muslo * 0.985; const D = zf + m.planta - bola; const H0 = (n % 2) * D; const z = H0 + D * u;
      const F = enBola(m, -s * m.cx, 0, H0 + zf + m.planta, g1 * suave(lim((u - 0.45) / 0.55))); const w = suave(lim((u - 0.04) / 0.86)); const V2 = enBola(m, s * m.cx, 0.1 * Math.sin(PI * w), mez(H0 + bola, H0 + D + zf + m.planta, w), g1 * (1 - suave(lim(w * 1.25)))); let y = y1 + (m.pie - 0.015 - y1) * Math.sin(PI * u) ** 0.85; y = alcanza(m, alcanza(m, y, z, F), z, V2);
      const p = { pel: [0, y, z], libre: true, inc: 0.07 }; const r = colgando(m, p, 0.32); const L = s > 0 ? [F, V2] : [V2, F]; return { ...p, ...r, cab: 0.2, pies: L.map((f) => f.pie), suelas: L.map((f) => f.suela), puntas: L.map((f) => f.punta), dedos: L.map((f) => f.dedos), rod: [0.05, 0, 1], cosas: enLasManos(r), en: z };
    } }, [58, 0.16]);

    agrega(manual, { n: 'Salto horizontal', quien: 'hombre', lugar: [0, 0.95], ve: [2.7, 1.2, 0.9], seguido: true, sigue: true, fuerza: 'siempre', pose(k, t, m) {
      // Los brazos van atrás, el cuerpo se carga en las piernas y sale para adelante; cae con los dos pies y frena doblando las rodillas.
      const c = (((t / 2.4) % 1) + 1) % 1; const D = 1.25; const b = m.planta; const L = m.pierna; const sale = enBola(m, m.cx, 0, b, 0.95); const [ty, tz] = tobilloDe(m, sale); const yS = ty + L * 0.985 * Math.cos(0.52); const zS = tz + L * 0.985 * Math.sin(0.52); const y9 = m.tob + pierna(m, 1.0) * 0.99;
      const [y0, z, inc, bz, fy, g, a] = cuadros(c, [[0, m.pie, 0, 0.02, b, 0, 0, 0.2], [0.1, m.pie, 0.01, 0, b, 0, 0.04, 1.5], [0.3, m.tob + m.canilla * 1.08, -0.2, 0.92, b, 0, 0, -0.95], [0.41, yS, zS, 0.5, b, 0, 0.95, 1.7], [0.5, yS + 0.09, mez(zS, D - 0.3, 0.52), 0.36, b + D * 0.42, 0.2, 0.75, 2.5], [0.6, y9, D - 0.3, 0.5, b + D, 0.0, -0.12, 1.7], [0.7, m.tob + m.canilla * 1.02, D - 0.2, 0.95, b + D, 0, 0, 0.9], [0.9, m.pie, D, 0.03, b + D, 0, 0, 0.25], [1, m.pie, D, 0.02, b + D, 0, 0, 0.2]]);
      const F = enBola(m, m.cx + 0.03, Math.max(0, fy) + Math.max(0, -g) * 0.12, bz, g, 0.12); const p = { pel: [0, alcanza(m, y0, z, F), z], libre: true, inc }; const r = m.brazos(p, [0.2, -Math.cos(a), Math.sin(a)], [0.02, -Math.cos(a + 0.3), Math.sin(a + 0.3)], [1, 0, 0]); const linea = (j) => [[-0.42, 0.006, j * D + b + 0.1], [0.42, 0.006, j * D + b + 0.1], 0.007, 'acento'];
      return { ...p, ...r, mano: 'abierta', cab: 0.35, pies: [[-F.pie[0], F.pie[1], F.pie[2]], F.pie], suela: F.suela, punta: F.punta, dedos: [F.dedos, F.dedos], rod: [0.14, 0, 1], cables: [-2, -1, 0, 1, 2, 3].map(linea), en: mez(mez(0, D, suave(lim((c - 0.24) / 0.4))), z, 0.7) };
    } }, [74, 0.14]);

    agrega(manual, { n: 'Wall ball', quien: 'mujer', lugar: [0, 0.75], ve: [2.4, 1.4, -1.1], seguido: true, fuerza: 'siempre', cosas: ['paredalta', 'balon'], pose(k, t, m) {
      // La recibe arriba, baja con la pelota en el pecho y la vuelve a tirar con el envión de las piernas.
      const c = (((t / 2.4) % 1) + 1) % 1; const R = 0.165; const zp = 0.74; const [d, h] = cuadros(c, [[0, 0.03, 0.93], [0.16, 0.4, 0.12], [0.36, 1, 0], [0.43, 0.93, 0], [0.57, 0.12, 0.3], [0.68, 0, 1], [0.84, 0, 0.97], [1, 0.03, 0.93]]); const e = lim(h); const p = { pel: [0, mez(m.pie, m.tob + m.canilla * 0.88, d), mez(0, -m.muslo * 0.58, d)], inc: mez(0.0, 0.36, d), pies: PISO(m.cx + 0.08) }; const w = R * 0.97; const pe = enTronco([p.pel[1], p.pel[2]], p.inc, m.hs - 0.05, m.torax + R + 0.015); const za = 0.24; const ya = llega(m, p, w, za, 1, 0.985); const by = mez(pe[0], ya, e); const bz = mez(pe[1], za, suave(e));
      let bola = [0, by + 0.02, bz + 0.03]; if (c > 0.68) { const v = (c - 0.68) / 0.32; const Tv = 0.32 * 2.4; const y0 = m.vuelo ??= bola[1]; const y1 = y0 - 0.05; bola = [0, mez(y0, y1, v) + 4.905 * Tv * Tv * v * (1 - v), v < 0.5 ? mez(za + 0.03, zp - 0.03 - R, v * 2) : mez(zp - 0.03 - R, za + 0.03, v * 2 - 1)]; }
      return { ...p, cab: 0.2, cabeza: -0.5 * e, manos: par(w, by, bz), mano: 'apoyada', apoyo: [1, 0, -0.35], dedosA: [0.1, mez(0.5, 0.9, e), mez(1, 0.35, e)], codo: [mez(0.5, 0.7, e), -1, 0.25], punta: [0.36, 0, 1], rod: [0.42, 0, 1], cosas: [[0, 0, zp], bola] };
    } }, [112, 0.12]);

    agrega(manual, { n: 'Lanzamiento rotacional de balón medicinal contra la pared', quien: 'hombre', lugar: [-0.3, 0.95], ve: [-1, 1.3, 2.6], seguido: true, fuerza: 'siempre', cosas: ['pared', 'balon'], pose(k, t, m) {
      // De costado a la pared: carga atrás, gira primero la cadera y después el pecho, y la pelota sale a la altura del ombligo.
      const c = (((t / 2.4) % 1) + 1) % 1; const R = 0.165; const xp = 1.35; const [cad, tor, est, dob] = cuadros(c, [[0, 0.8, 0.78, 0.9, 0.35], [0.16, 0.35, 0.2, 0.45, 0.5], [0.36, -0.42, -0.72, 0.12, 0.8], [0.45, -0.38, -0.78, 0.1, 0.85], [0.58, 0.42, -0.25, 0.35, 0.6], [0.7, 0.85, 0.72, 0.98, 0.35], [0.85, 0.86, 0.82, 0.92, 0.33], [1, 0.8, 0.78, 0.9, 0.35]]); const f = lim((cad + 0.42) / 1.27);
      const giro = mez(-0.05, 1.0, f); const A = pivota(m, -0.31, 0.02 + m.planta, 0.75 * suave(lim((f - 0.35) / 0.65)), giro); const p = { pel: [mez(-0.09, 0.12, f), m.tob + pierna(m, dob) * 0.95, 0.0], mira: cad, torsion: tor, inc: mez(0.3, 0.1, f), cab: 0.3 }; const lugar = [mez(-0.02, 0, est), mez(0.12, 0.3, est), mez(0.33, 0.56, est)]; const manos = [-1, 1].map((s) => m.enPecho(p, [lugar[0] + s * R * 0.985, lugar[1], lugar[2]])); const o = m.enPecho(p, [0, 0, 0]); const dedos = resta(m.enPecho(p, [0, 0.35, 1]), o); const b0 = manos[0].map((v, i) => (v + manos[1][i]) / 2); const lat = resta(manos[1], manos[0]); let bola = b0;
      if (c > 0.7) { const v = (c - 0.7) / 0.3; const x1 = xp - 0.03 - R; const pega = [x1, b0[1] + 0.06, b0[2] * 0.6]; bola = v < 0.5 ? b0.map((q, i) => mez(q, pega[i], v * 2)) : b0.map((q, i) => mez(pega[i], q, v * 2 - 1)); bola[1] += 0.12 * 4 * v * (1 - v); }
      return { ...p, manos, mano: 'apoyada', apoyos: [lat.map((v) => -v), lat], dedosAs: [dedos, dedos], codo: [0.7, -1, -0.2], pies: [A.pie, [0.33, 0, 0.02]], suelas: [A.suela, [0, 1, 0]], puntas: [A.punta, [0.5, 0, 1]], dedos: [A.dedos, 0], rods: [[Math.sin(giro) - 0.25, 0, Math.cos(giro)], [0.5, 0, 1]], cosas: [[xp, 0, 0, 'z'], bola] };
    } }, [-18, 0.16]);

    agrega('trineo', { n: 'Arrastre de trineo con soga', quien: 'hombre', ve: [3, 1.3, 0.9], seguido: true, fuerza: 'siempre', cosas: ['rollo'], pose(k, t, m) {
      // Firme sobre los talones, trae la soga mano a mano. El trineo avanza lo mismo que la mano que tira; al final, la soga vuelve a salir.
      const T1 = 1.3; const N = 2; const tira = T1 * N; const suelta1 = 1.2; const c = (((t % (tira + suelta1)) + tira + suelta1) % (tira + suelta1)); const jala = c < tira; const paso1 = 0.27; const zs = jala ? mez(0.95, 0.95 - paso1 * 2 * N, c / tira) : mez(0.95 - paso1 * 2 * N, 0.95, suave((c - tira) / suelta1)); const z0 = -1.3; const w = (jala ? c / T1 : 0) * PI * 2; const vivo = jala ? Math.min(1, c / 0.25, (tira - c) / 0.25) : 0;
      const p = { pel: [0, m.tob + pierna(m, 1.15) * 0.99, z0 - 0.2], libre: true, inc: 0.2, torsion: 0.3 * vivo * Math.sin(w) }; const A = [0, 0.2, zs - 0.52]; const punto = (z) => { const B = [0, 1.02, z0 + 0.16]; const v = (z - B[2]) / (A[2] - B[2]); return [0, mez(B[1], A[1], v), z]; };
      const mano = (f) => { const q = ((c / T1 + f) % 1 + 1) % 1; const cerca = z0 + 0.17; const z = q < 0.5 ? cerca + paso1 * 2 * (0.5 - q) + 0.06 : cerca + 0.06 + paso1 * suave((q - 0.5) / 0.5); const alza = q < 0.5 ? 0 : 0.1 * Math.sin(PI * (q - 0.5) * 2); const medio = cerca + 0.06 + paso1 * (f ? 0.25 : 0.75); const g = punto(mez(medio, z, vivo)); g[1] += alza * vivo; return g; };
      const manos = [mano(0), mano(0.5)].map((q, i) => [q[0] + (i ? 1 : -1) * 0.012, q[1], q[2]]); const cerca = punto(z0 + 0.14); const v = resta(A, cerca); const cae = [0.03, 0.06, z0 + 0.38]; /* la parte floja sigue un poco la línea de la soga y después cae */ const lv = Math.hypot(...v); const pasa = cerca.map((q, i) => q - (v[i] / lv) * 0.1); const baja = [0.02, 0.55, z0 + 0.1]; const caida = Array.from({ length: 9 }, (_, i) => { const u = i / 8; const n = 1 - u; return cerca.map((q, j) => n * n * n * q + 3 * n * n * u * pasa[j] + 3 * n * u * u * baja[j] + u * u * u * cae[j]); });
      return { ...p, cab: 0.4, manos, ejes: [v, v], dorsos: [[-1, 0.5, 0], [1, 0.5, 0]], codo: [0.75, -0.7, -0.5], pies: PISO(m.cx + 0.13, z0 + 0.12), punta: [0.25, 0, 1], rod: [0.3, 0, 1], cables: [[A, cerca, 0.0165], ...caida.slice(1).map((q, i) => [caida[i], q, 0.0165])], cosas: [[0, 0, z0 + 0.5]], piezas: { trineo: corre(0, 0, zs) } };
    } }, [128, 0.2]);

    agrega(manual, { n: 'Natación continua a ritmo suave', quien: 'mujer', lugar: [0, 0.95], ve: [2.6, 1.7, 1.1], seguido: true, fuerza: 'siempre', cosas: ['andarivel'], pose(k, t, m) {
      // Crol: el cuerpo largo y a flote gira con cada brazada; la patada es corta y sale de la cadera.
      const T1 = 2.4; const w = (t / T1) * PI * 2; const y = 0.66; const vuelco = 0.42 * Math.sin(w); const p = { pel: [0, y, -0.25], libre: true, inc: PI / 2 - 0.02, vuelco, curva: -0.05, cab: 0.94 };
      /* La brazada en momentos: entra adelante, agarra el agua, empuja hasta la cadera y vuelve con el codo alto. */
      const L = [[0, [0.1, 0.06, 1], [0, 0.02, 1], [0, 1, 0]], [0.16, [0.12, -0.12, 1], [0.0, -0.3, 1], [0, 1, 0.25]], [0.34, [0.42, -0.62, 0.62], [-0.22, -1, 0.1], [0.1, 0.1, 1]], [0.5, [0.35, -0.55, -0.55], [-0.12, -0.75, -0.5], [0.3, -0.4, 0.9]], [0.62, [0.2, 0.05, -1], [0.05, -0.15, -1], [0.8, -0.5, 0.2]], [0.76, [0.75, 0.7, -0.35], [0.25, -0.75, 0.1], [0.7, 0.2, 0.7]], [0.88, [0.55, 0.6, 0.7], [0.0, -0.35, 1], [0.3, 0.9, 0.3]]];
      const deBrazo = (q) => { q = ((q % 1) + 1) % 1; let i = L.length - 1; while (L[i][0] > q) i--; const at = (j) => L[((j % L.length) + L.length) % L.length]; const [a, b] = [L[i][0], i + 1 < L.length ? L[i + 1][0] : 1]; const u = (q - a) / (b - a); return [1, 2, 3].map((n) => { const [P0, P1, P2, P3] = [at(i - 1)[n], at(i)[n], at(i + 1)[n], at(i + 2)[n]]; return P1.map((_, x) => 0.5 * (2 * P1[x] + (P2[x] - P0[x]) * u + (2 * P0[x] - 5 * P1[x] + 4 * P2[x] - P3[x]) * u * u + (3 * P1[x] - P0[x] - 3 * P2[x] + P3[x]) * u ** 3)); }); };
      const fase = t / T1; const [D, I] = [deBrazo(fase - 0.06), deBrazo(fase + 0.44)]; const esp = (v) => [-v[0], v[1], v[2]]; const r = m.brazos(p, [esp(D[0]), I[0]], [esp(D[1]), I[1]], [esp(D[2]), I[2]]);
      const pata = [0, PI].map((f) => 0.17 * Math.sin(w * 3 + f)); const [cv, sv] = [Math.cos(vuelco * 0.7), Math.sin(vuelco * 0.7)]; const tobillos = pata.map((a, i) => { const x = (i ? 1 : -1) * m.cx * 0.8; return [x * cv, y + x * sv + Math.sin(a) * m.pierna * 0.97 - 0.02, -0.25 - Math.cos(a) * m.pierna * 0.975]; }); const corre1 = ((t * 0.75) % 0.3);
      return { ...p, ...r, mano: 'abierta', pies: [null, null], tobillos, suelas: pata.map((a) => [0, -Math.cos(a), -0.25]), puntas: pata.map((a) => [0, -0.25 + Math.sin(a), -1]), rod: [0.02, -1, 0.1], cosas: [[-0.72, y + 0.05, -corre1 - 0.1]] };
    } }, [66, 0.34]);
  }

  // ─── Séptima tanda: los levantamientos olímpicos y los muscle-ups ───
  {
    const _de7 = UTIL.de; UTIL.de = (n) => { if (n === 'barra-olimpica') { const f = new TALLER.Forma(); H.barra(f, { discos: [20], lados: 40 }); return f; } return _de7(n); };
    const guarda7 = new Map(); const unaVez = (n, m, f) => { const c = guarda7.get(n) ?? new WeakMap(); guarda7.set(n, c); if (!c.has(m)) c.set(m, f()); return c.get(m); };
    /* Los momentos de una barra que sale del piso. Cada uno: la cadera, la espalda, los pies y dónde está la barra. */
    const momentosDe = (m, w) => {
      const T = m.tob; const de = (y, z, inc) => ({ pel: [0, y, z], inc, libre: true }); const abajo = (y, z, inc, bz) => llega(m, de(y, z, inc), w, bz, -1);
      let [a, b] = [0.4, 1.4]; const y0 = T + m.canilla * 1.32; const z0 = -0.27; for (let i = 0; i < 16; i++) { const q = (a + b) / 2; if (abajo(y0, z0, q, 0.075) > 0.225) a = q; else b = q; } const inc0 = (a + b) / 2;
      const F = enBola(m, m.cx, 0, m.planta, 0.6); const [ty, tz] = [F.pie[1] + F.suela[1] * m.tob, F.pie[2] + F.suela[2] * m.tob]; const yR = T + pierna(m, 0.72) * 0.985; const zR = -0.25; const yP = T + pierna(m, 0.5) * 0.985; const zP = -0.05; const yE = ty + m.pierna * 0.985; const zE = tz + 0.03;
      /*        cadera      inc    pies: abre, talón  barra */
      const q = (y, z, inc, ab, g, by, bz) => ({ y, z, inc, ab, g, by, bz });
      return { piso: q(y0, z0, inc0, 0.05, 0, 0.225, 0.075), rodilla: q(yR, zR, inc0 * 0.96, 0.05, 0, abajo(yR, zR, inc0 * 0.96, 0.08), 0.08), cadera: q(yP, zP, 0.2, 0.05, 0.03, abajo(yP, zP, 0.2, zP + m.fMuslo + 0.05), zP + m.fMuslo + 0.05), punta: q(yE, zE, -0.08, 0.05, 0.6, abajo(yE, zE, -0.08, zE + m.fMuslo + 0.06) + 0.13, zE + m.fMuslo + 0.075), q, de };
    };
    /* Fila para `cuadros`: tiempo, cadera, espalda, pies (abre, z y talón de cada uno), barra, codo y mano.
     * La mano va dando la vuelta con la barra: 0 apunta al piso, 90 adelante, 180 al techo y más de 180 hacia los hombros. */
    const fila = (t, o, { codo = [1, 0.25, -0.25], gira = 0, zi = 0, zd = 0, gi, gd } = {}) => [t, o.y, o.z, o.inc, o.ab, zi, gi ?? o.g, zd, gd ?? o.g, o.by, o.bz, ...codo, gira];
    const posa = (m, w, L, t, mas = {}) => {
      const [y, z, inc, ab, zi, gi, zd, gd, by0, bz, cx, cy, cz, gira] = cuadros(t, L); const th = (gira * PI) / 180; const lado = ((w - m.hx) / m.brazo) * 0.8; const x = m.cx + ab; const I = enBola(m, x, 0, zi + m.planta, gi, 0.3); const D = enBola(m, -x, 0, zd + m.planta, gd, 0.3); const p = { pel: [0, y, z], inc, libre: true };
      for (const f of [I, D]) { const [ty, tz] = [f.pie[1] + f.suela[1] * m.tob, f.pie[2] + f.suela[2] * m.tob]; p.pel[1] = Math.min(p.pel[1], ty + Math.sqrt(Math.max(0.01, (m.pierna * 0.994) ** 2 - (z - tz) ** 2 - (x - m.cx) ** 2))); }
      const by = Math.min(Math.max(by0, llega(m, p, w, bz, -1), 0.225), llega(m, p, w, bz, 1));
      return { ...p, cab: mez(0.15, 0.6, lim(inc)), cabeza: -0.12, manos: par(w, by, bz), codo: [cx, cy, cz], quiebre: [lado, -Math.cos(th), Math.sin(th)], dorso: [0, Math.sin(th), Math.cos(th)], pies: [D.pie, I.pie], suelas: [D.suela, I.suela], puntas: [D.punta, I.punta], dedos: [D.dedos, I.dedos], rod: [0.38, 0, 1], cosas: [[0, by, bz]], ...mas };
    };
    const suba = { quien: 'hombre', lugar: [0, 0.75], ve: [2.5, 1.4, 1.9], seguido: true, fuerza: 'siempre', cosas: ['barra-olimpica'] };
    const RACK = { codo: [0.45, -1, 0.1], gira: 205 }; const PASA = { codo: [1, -0.45, 0], gira: 105 };
    /** A mitad de camino entre dos momentos. */
    const medio = (a, b, u, mas = {}) => ({ ...Object.fromEntries(Object.keys(a).map((n) => [n, mez(a[n], b[n], u)])), ...mas });

    agrega(manual, { ...suba, n: 'Arranque', ciclo: 5, momentos: [[0, 'Salida'], [0.72, 'Tirón'], [1.16, 'Recibo'], [1.75, 'Arriba'], [2.95, 'Vuelta']], pose(k, t, m) {
      // Del piso arriba de la cabeza de una sola vez: la barra sube pegada al cuerpo y el cuerpo se mete abajo.
      const w = m.hx + 0.31; const L = unaVez('arranque', m, () => { const o = momentosDe(m, w); const { q, de } = o; const arriba = (y, z, inc, bz) => llega(m, de(y, z, inc), w, bz, 1); const sen = [m.tob + m.canilla * 0.74, -0.17, 0.4]; const alto = q(m.pie - 0.09, -0.02, 0.08, 0.08, 0.2, m.pie + m.hs * 0.72, 0.17); const C2 = { codo: [1, -0.15, -0.35], gira: 180 };
        return [fila(0, o.piso), fila(0.25, o.piso), fila(0.72, o.rodilla), fila(0.96, o.cadera), fila(1.08, o.punta, { codo: [1, 0.5, -0.2] }), fila(1.24, alto, { codo: [1, 0.5, -0.1], gira: 12 }), fila(1.37, medio(alto, q(...sen, 0.13, 0, arriba(...sen, 0.03), 0.03), 0.55, { bz: 0.14 }), { codo: [1, -0.1, -0.2], gira: 95 }), fila(1.5, q(...sen, 0.13, 0, arriba(...sen, 0.03), 0.03), C2), fila(1.75, q(sen[0] + 0.015, ...sen.slice(1), 0.13, 0, arriba(sen[0] + 0.015, sen[1], sen[2], 0.03), 0.03), C2), fila(2.45, q(m.pie, 0, 0.03, 0.13, 0, arriba(m.pie, 0, 0.03, -0.0), -0.0), C2), fila(2.95, q(m.pie, 0, 0.03, 0.13, 0, arriba(m.pie, 0, 0.03, -0.0), -0.0), C2), fila(3.16, q(m.pie, -0.01, 0.02, 0.12, 0, m.pie + m.hs + 0.12, 0.2), { codo: [1, -0.1, -0.1], gira: 100 }), fila(3.34, q(m.pie - 0.03, -0.02, 0.02, 0.1, 0, m.pie + m.hs * 0.68, 0.2), { codo: [1, 0.3, -0.1], gira: 15 }), fila(3.65, { ...o.cadera, g: 0 }), fila(4.35, o.piso), fila(5, o.piso)]; });
      return posa(m, w, L, ((t % 5) + 5) % 5);
    } }, [40, 0.14]);

    agrega(manual, { ...suba, quien: 'mujer', n: 'Cargada de potencia', ciclo: 4.6, momentos: [[0, 'Salida'], [0.72, 'Tirón'], [1.16, 'Recibo'], [1.6, 'Arriba'], [2.5, 'Vuelta']], pose(k, t, m) {
      // La barra va del piso a los hombros; la recibe con las rodillas apenas dobladas y los codos que pasan rápido por abajo.
      const w = m.hx + 0.075; const L = unaVez('cargada', m, () => { const o = momentosDe(m, w); const { q } = o; const hombros = (y, z, inc, ab) => { const [by, bz] = enTronco([y, z], inc, m.hs + 0.02, m.hz + 0.085); return q(y, z, inc, ab, 0, by, bz); }; const cu = hombros(m.tob + pierna(m, 1.05) * 0.98, -0.13, 0.12, 0.1); const de = hombros(m.pie, -0.02, 0.0, 0.1);
        return [fila(0, o.piso), fila(0.25, o.piso), fila(0.72, o.rodilla), fila(0.96, o.cadera), fila(1.08, o.punta, { codo: [1, 0.5, -0.2] }), fila(1.2, q(m.pie - 0.06, -0.03, 0.02, 0.07, 0.25, m.pie + m.hs * 0.62, 0.2), { codo: [1, 0.35, 0.05], gira: 18 }), fila(1.3, medio(q(m.pie - 0.06, -0.03, 0.02, 0.07, 0.25, m.pie + m.hs * 0.62, 0.2), cu, 0.6, { bz: 0.19 }), PASA), fila(1.42, cu, RACK), fila(1.6, cu, RACK), fila(2.05, de, RACK), fila(2.45, de, RACK), fila(2.66, medio(de, q(m.pie - 0.04, -0.04, 0.04, 0.08, 0, m.pie + m.hs * 0.55, 0.21), 0.5, { bz: 0.2 }), PASA), fila(2.84, q(m.pie - 0.04, -0.04, 0.04, 0.08, 0, m.pie + m.hs * 0.55, 0.21), { codo: [1, 0.1, 0], gira: 18 }), fila(3.15, { ...o.cadera, g: 0 }), fila(3.9, o.piso), fila(4.6, o.piso)]; });
      return posa(m, w, L, ((t % 4.6) + 4.6) % 4.6);
    } }, [40, 0.14]);

    agrega(manual, { ...suba, n: 'Envión', ciclo: 6.4, momentos: [[0, 'Salida'], [0.72, 'Tirón'], [1.16, 'Recibo'], [2.35, 'Envión'], [3.05, 'Arriba'], [4.35, 'Vuelta']], pose(k, t, m) {
      // Dos tiempos: primero a los hombros; después una flexión corta, el empuje de las piernas y la barra arriba con los pies en tijera.
      const w = m.hx + 0.1; const L = unaVez('envion', m, () => { const o = momentosDe(m, w); const { q, de } = o; const arriba = (y, z, inc, bz) => llega(m, de(y, z, inc), w, bz, 1); const hombros = (y, z, inc, ab) => { const [by, bz] = enTronco([y, z], inc, m.hs + 0.02, m.hz + 0.085); return q(y, z, inc, ab, 0, by, bz); }; const cu = hombros(m.tob + m.canilla * 0.9, -m.muslo * 0.5, 0.33, 0.1); const pa = hombros(m.pie, -0.02, 0.0, 0.08); const dip = hombros(m.tob + pierna(m, 0.95) * 0.99, -0.03, 0.0, 0.08); const F = enBola(m, m.cx, 0, m.planta, 0.45); const yE = F.pie[1] + F.suela[1] * m.tob + m.pierna * 0.985; const zE = F.pie[2] + F.suela[2] * m.tob; const salta = { ...hombros(yE, zE, 0, 0.08), g: 0.45 }; salta.by += 0.1;
        const yT = m.tob + pierna(m, 1.0) * 0.93; const C2 = { codo: [1, -0.3, 0.1], gira: 180 }; const TIJ = { ...C2, zi: 0.36, gi: 0, zd: -0.52, gd: 0.75 }; const fin = (z) => q(m.pie, z, 0.02, 0.08, 0, arriba(m.pie, z, 0.02, z), z); const tij = q(yT, -0.02, 0.0, 0.08, 0, arriba(yT, -0.02, 0, -0.01), -0.01);
        return [fila(0, o.piso), fila(0.25, o.piso), fila(0.72, o.rodilla), fila(0.96, o.cadera), fila(1.08, o.punta, { codo: [1, 0.5, -0.2] }), fila(1.2, q(m.pie - 0.09, -0.05, 0.05, 0.08, 0.2, m.pie + m.hs * 0.55, 0.2), { codo: [1, 0.35, 0.05], gira: 18 }), fila(1.32, medio(q(m.pie - 0.09, -0.05, 0.05, 0.08, 0.2, m.pie + m.hs * 0.55, 0.2), cu, 0.6, { bz: 0.17 }), PASA), fila(1.45, cu, RACK), fila(1.6, cu, RACK), fila(2.1, pa, RACK), fila(2.35, pa, RACK), fila(2.6, dip, RACK), fila(2.76, salta, { codo: [0.7, -0.9, 0.2], gira: 192 }), fila(2.95, tij, TIJ), fila(3.3, tij, TIJ), fila(3.62, q(m.pie - 0.03, 0, 0.02, 0.08, 0, arriba(m.pie - 0.03, 0, 0.02, 0), 0), { ...C2, zi: 0.06, gi: 0, zd: -0.3, gd: 0.5 }), fila(3.95, fin(0), C2), fila(4.35, fin(0), C2), fila(4.6, q(m.pie, -0.02, 0.02, 0.08, 0, m.pie + m.hs + 0.08, 0.2), { codo: [1, -0.4, 0.1], gira: 125 }), fila(4.82, q(m.pie - 0.03, -0.03, 0.02, 0.08, 0, m.pie + m.hs * 0.55, 0.21), { codo: [1, 0.1, 0], gira: 18 }), fila(5.15, { ...o.cadera, g: 0 }), fila(5.75, o.piso), fila(6.4, o.piso)]; });
      return posa(m, w, L, ((t % 6.4) + 6.4) % 6.4);
    } }, [40, 0.14]);

    /* Del colgado al apoyo: dónde queda el hombro respecto de las manos en cada momento. `s` es [alto, adelante]. */
    const alApoyo = (m, k, w, hy, hz, L) => { const [sy, sz, inc, cx, cy, cz, g, b] = cuadros(k, L); const p = colgado(m, inc, [w, hy, hz], (S1) => { const f = Math.hypot(sy, sz); const lado = Math.sqrt(Math.max(0.02, (m.brazo * 0.988) ** 2 - (w - S1[0]) ** 2)); const r = Math.min(1, lado / Math.max(0.01, f)); return [hy + sy * r, hz + sz * r]; }); return { p, codo: [cx, cy, cz], piernas: piernasJuntas(m, p.pel, g, b) }; };
    agrega('torre', { n: 'Muscle-up en barra', quien: 'hombre', ve: [2.6, 1.9, 1.6], ritmo: [2, 0.5, 2, 0.5], fuerza: 'ida', pose(k, t, m) {
      // Tira alto, hasta el pecho; el tronco pasa por encima de la barra y termina con los brazos estirados.
      const w = 0.27; const [hy, hz] = [2.255, 0.06]; const B = m.brazo; const L = [[0, -B, -0.015, -0.04, 0.35, -1, 0.3, 0.45, -0.04], [0.3, -B * 0.55, -0.16, -0.26, 0.45, -1, -0.2, 0.5, 0.18], [0.5, -0.08, -0.25, -0.16, 0.5, -0.7, -0.9, 0.55, 0.3], [0.62, 0.13, -0.17, 0.28, 0.4, 0.1, -1, 0.5, 0.5], [0.74, 0.27, -0.04, 0.46, 0.3, 0.3, -1, 0.35, 0.42], [1, B, 0.0, 0.3, 0.3, 0.2, -1, 0.08, 0.1]];
      const { p, codo, piernas } = alApoyo(m, k, w, hy, hz, L); return { ...p, ...piernas, cab: 0.2, manos: par(w, hy, hz), codo };
    } }, [62, 0.1]);
    /* El mismo pórtico, más alto: al final del gesto el cuerpo entero queda por encima de las anillas. */
    EQ3['anillas-altas'] ??= { gestos: [], arma(p) { const f = p.f; const Y = 3.32; for (const s of [-1, 1]) { H.larguero(f, s * 0.72, -0.56, 0.56, { h: 0.06, w: 0.085 }); f.viga('calado', [[s * 0.72, 0.075, 0], [s * 0.72, Y, 0]], 0.075, 0.075, { up: [0, 0, 1] }); for (const q of [-1, 1]) f.viga('marco', [[s * 0.72, 0.08, q * 0.46], [s * 0.72, 0.74, q * 0.03]], 0.04, 0.05); f.bloque('acento', 0.045, 0.1, 0.095, en(s * 0.24, Y - 0.005, 0), { r: 0.008 }); } f.viga('marco', [[-0.72, Y, 0], [0.72, Y, 0]], 0.075, 0.08); f.letra('gim', 0.5, 0.0714, en(0, Y, 0.0385)); } };
    agrega('anillas-altas', { n: 'Muscle-up en anillas', quien: 'hombre', ve: [2.4, 1.8, 1.9], ritmo: [2.1, 0.5, 2.1, 0.5], fuerza: 'ida', cosas: ['anilla', 'anilla'], pose(k, t, m) {
      // Las anillas van pegadas al cuerpo todo el camino: al pecho, a las costillas y a la cadera.
      const B = m.brazo; const hy = 2.0; const w = mez(mez(0.2, 0.16, suave(k * 2)), 0.27, suave((k - 0.5) / 0.4)); const L = [[0, -B, -0.02, -0.03, 0.4, -1, 0.3, 1.5, -0.35], [0.32, -B * 0.5, -0.14, -0.3, 0.6, -1, -0.2, 1.5, -0.2], [0.52, -0.06, -0.2, -0.12, 0.5, -0.8, -0.9, 1.4, -0.1], [0.64, 0.15, -0.12, 0.3, 0.3, 0.1, -1, 1.2, -0.25], [0.76, 0.28, 0.0, 0.4, 0.25, 0.3, -1, 0.9, -0.35], [1, B, 0.0, 0.04, 0.3, 0.2, -1, 0.15, -0.04]];
      const { p, codo, piernas } = alApoyo(m, k, w, hy, 0, L); const manos = par(w, hy, 0); const g = mez(0, 1.15, suave((k - 0.45) / 0.45)); const eje = (s) => [Math.cos(g), 0, -s * Math.sin(g)]; return { ...p, ...piernas, cab: 0.15, manos, codo, ejes: [eje(-1), eje(1)], cosas: manos.map((q, i) => { const e = eje(i ? 1 : -1); return [...q, { eje: e, tira: [e[2], 0, -e[0]] }]; }), cables: manos.map((q, i) => [[i ? 0.24 : -0.24, 3.27, 0], [q[0], q[1] + 0.21, q[2]], 0.011]) };
    } }, [48, 0.1]);

    agrega(manual, { n: "Levantada turca", quien: "hombre", lugar: [0, 0.75], ve: [-2.4, 1.3, 1.6], ritmo: [6, 0.8, 6, 0.8], recta: true, fuerza: "siempre", cosas: ["kettlebell-16"], pose(k, t, m) {
      // De acostado a parado sin bajar la pesa: codo, mano, puente, la pierna que pasa por abajo, rodilla y arriba.
      const y0 = Math.max(m.cola, m.espalda) - 0.01; const U = m.muslo; const zp = 0.42; const yk = m.fRodilla * 0.8; const F = enBola(m, m.cx, 0, 0, 1.12); const alto = F.pie[1] + F.suela[1] * m.tob; const atras = -(m.canilla * 0.99) * Math.sqrt(1 - ((alto - yk) / m.canilla) ** 2); const xr = -m.cx - 0.02; const x0 = -m.hx;
      /*  k     cadera                    inc    vuelco ladeo tors  mano libre                 tobillo libre               suela    punta    rodilla       codo          cab */
      const P0 = [
        [0, 0, y0, 0, -1.58, 0, 0, 0, x0 - 0.42, 0, -0.18, -0.24, 0.05, m.pierna * 0.97, 0, -1, 1, 0.1, 0, 1, 0.1, -0.4, 0.5, -0.6, 1],
        [0.2, -0.01, y0 + 0.01, 0, -0.98, 0.1, 0.3, -0.12, x0 - 0.17, 0, -0.1, -0.24, 0.05, m.pierna * 0.97, 0, -1, 1, 0.1, 0, 1, 0.1, -0.35, -0.8, -1, 0.75],
        [0.34, -0.01, y0 + 0.02, 0, -0.66, 0.12, 0.3, -0.1, x0 - 0.24, 0, -0.44, -0.24, 0.05, m.pierna * 0.97, 0, -1, 1, 0.1, 0, 1, 0.1, -0.6, 0, -1, 0.6],
        [0.46, -0.02, 0.38, 0.03, -0.78, 0.2, 0.3, -0.05, x0 - 0.24, 0, -0.44, -0.22, 0.06, m.pierna * 0.9, 0.05, -1, 1, 0.1, 0, 1, 0.2, -0.6, 0, -1, 0.7],
        [0.55, -0.03, 0.45, 0.02, -0.6, 0.4, 0.35, 0, x0 - 0.24, 0, -0.44, xr - 0.05, 0.15, 0.12, 1, 0, 0, 1, -0.7, 0.2, 0.7, -0.6, 0, -1, 0.6],
        [0.66, -0.02, yk + U * 0.95, 0.0, -0.32, 0.55, 0.55, 0, x0 - 0.24, 0, -0.4, xr, alto, atras, 0.43, 0.9, -0.9, 0.43, -0.05, 0, 1, -0.6, 0, -1, 0.5],
        [0.8, 0, yk + U * 0.995, 0, 0.02, 0, 0, 0, x0 - 0.28, yk + U + m.hs - m.brazo * 0.86, 0.05, xr, alto, atras, 0.43, 0.9, -0.9, 0.43, 0, 0, 1, -0.7, -0.3, -1, 0.1],
        [0.91, 0, mez(yk + U, m.pie, 0.72), zp * 0.66, 0.14, 0, 0, 0, x0 - 0.25, m.pie * 0.88 + m.hs - m.brazo * 0.9, zp * 0.75, xr, m.tob + 0.1, zp * 0.42, 0.9, 0.3, -0.3, 0.9, 0, 0, 1, -0.7, -0.3, -1, 0.1],
        [1, 0, m.pie, zp, 0.02, 0, 0, 0, x0 - 0.2, m.pie + m.hs - m.brazo * 0.95, zp + 0.03, xr, m.tob, zp, 1, 0, 0, 1, 0, 0, 1, -0.7, -0.3, -1, 0]];
      const L = unaVez("turca", m, () => P0.flatMap((f, i) => ([0.2, 0.34, 0.66, 0.8].includes(f[0]) ? [f, [f[0] + 0.028, ...f.slice(1)]] : [f])));
      const [px, py, pz, inc, vuelco, ladeo, torsion, hx, hy, hz, ax, ay, az, sy, sz, uy, uz, rx, ry, rz, cx, cy, cz, cab] = cuadros(k, L); const p = { pel: [px, py + 0.045 * Math.exp(-(((k - 0.7) / 0.06) ** 2)), pz], libre: true, inc, vuelco, ladeo, torsion }; let h = m.hombro(p, 1, [m.hx, 3, pz]); h = m.hombro(p, 1, [h[0], h[1] + 1, h[2]]); const arriba = [h[0] - 0.01, h[1] + m.brazo * 0.985, h[2]];
      const libre = suave((k - 0.67) / 0.09); return { ...p, cab, manos: [[hx, hy, hz], arriba], mano: ["abierta", "puño"], apoya: [1 - libre, null], codosA: [[-cx, cy, cz], null], dedosA: [0.6, 0, 1], apoyo: [0, 1, 0], dorsos: [[-1, 0.1, 0], [0, 0, -1]], codosEn: undefined, codo: [-cx, cy, cz], pies: [null, [m.cx + 0.06, 0, zp]], tobillos: [[ax, ay, az], null], suelas: [[0, sy, sz], [0, 1, 0]], puntas: [[0, uy, uz], [0.2, 0, 1]], dedos: [k > 0.6 && k < 0.99 ? 1.12 * lim((1 - k) / 0.12) * lim((k - 0.6) / 0.05) : 0, 0], rods: [[rx, ry, rz], [0.12, 0.6, 1]], cosas: [[...arriba, "brazo", -0.8]] };
    } }, [-62, 0.18]);
  }

  /* ─── Costuras: donde un gesto pega un corte, el tramo que sigue arranca desde la pose anterior y se le va la diferencia de a poco ─── */
  {

    const suma2 = (p, a, b, w) => { if (w <= 0) return p; const r = { ...p }; for (const c of ['pel', 'inc', 'curva', 'cab', 'manos', 'codosEn', 'dorsos', 'pies', 'suelas', 'puntas', 'dedos', 'rod']) if (p[c] != null && a[c] != null && b[c] != null) { const d = (x, y, z) => (typeof x === 'number' ? x + (y - z) * w : x.map((v, i) => (v == null ? v : d(v, y[i], z[i])))); r[c] = d(p[c], a[c], b[c]); } return r; };
    const porLado = (p) => { const r = { ...p }; for (const c of ['suela', 'punta']) if (p[c]) { r[c + 's'] = [[-p[c][0], p[c][1], p[c][2]], p[c]]; delete r[c]; } return r; };
    const de = (n) => { const [[eq, i]] = GESTO_DE.get(n); return EQ3[eq].gestos[i]; };
    const SC = de('Saltos al cajón'); if (SC && !SC.cosido) { const P0 = SC.pose; SC.cosido = true; SC.pose = (k, t, m) => { const p = porLado(P0(k, t, m)); if (!vuelve(SC.ritmo, t)) return p; const [ida, vta] = [0.01, SC.ritmo[0] + SC.ritmo[1] + 0.05]; const u = 1 - k; const w1 = 1 - suave(u / 0.3); const w0 = suave((u - 0.74) / 0.26); let q = p; if (w1 > 0) q = suma2(q, porLado(P0(1, ida, m)), porLado(P0(1, vta, m)), w1); if (w0 > 0) q = suma2(q, porLado(P0(0, ida, m)), porLado(P0(0, vta, m)), w0); return q; }; }
    const SU = de('Subidas al cajón'); if (SU && !SU.cosido) { const P0 = SU.pose; SU.cosido = true; const donde = new WeakMap(); const corte = (m) => { if (donde.has(m)) return donde.get(m); let [a, b] = [0.1, 0.62]; let mejor = [0, 0.1]; for (let k = a; k < b; k += 0.004) { const [x, y] = [P0(k, 0, m).pies[1], P0(k + 0.004, 0, m).pies[1]]; const d = Math.hypot(...x.map((v, i) => v - y[i])); if (d > mejor[0]) mejor = [d, k]; } [a, b] = [mejor[1], mejor[1] + 0.004]; const x = P0(a, 0, m).pies[1]; for (let i = 0; i < 12; i++) { const c = (a + b) / 2; const y = P0(c, 0, m).pies[1]; const z = P0(b, 0, m).pies[1]; if (Math.hypot(...x.map((v, j) => v - y[j])) < Math.hypot(...z.map((v, j) => v - y[j]))) a = c; else b = c; } const r = { k: b, a: P0(a, 0, m), b: P0(b, 0, m) }; donde.set(m, r); return r; };
      SU.pose = (k, t, m) => { const p = P0(k, t, m); const c = corte(m); return k < c.k ? p : suma2(p, c.a, c.b, 1 - suave((k - c.k) / 0.3)); }; }
  }
  if (GESTO_DE.has('Extensión de tríceps en polea') && !GESTO_DE.has('Extensión de tríceps')) { GESTO_DE.set('Extensión de tríceps', GESTO_DE.get('Extensión de tríceps en polea')); nuevos.push('Extensión de tríceps'); }
  return nuevos;
})();
