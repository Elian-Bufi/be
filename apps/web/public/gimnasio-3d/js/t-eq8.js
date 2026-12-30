/*
 * Dónde se hace cada ejercicio adentro del gimnasio. Los gestos de t-eq7.js vienen de la app, que muestra a la persona sola: muchos quedaron
 * enganchados al mancuernero solo para tener dónde pararse. Acá cada uno va al lugar donde se hace de verdad, y se rehace el índice.
 * `lugar` es [x, z, alto]: parado sobre la colchoneta o sobre la tarima de la plataforma, y no hundido en ella.
 */
(() => {
  const [PISO_X, ALTO, TARIMA] = [-0.72, 0.03, 0.042]; const enPiso = (x = PISO_X, z = 0) => ({ k: 'piso', lugar: [x, z, ALTO] });
  const VA = {
    'Press landmine': { k: 'barras', lugar: [0, 1.15] }, 'Peso muerto con barra hexagonal': { k: 'barras', lugar: [0, 1.15] },
    'Levantada turca': { k: 'kettlebells', lugar: [0, 0.95] }, 'Sentadilla al cajón': { k: 'cajon', lugar: [0, 1.25] },
    'Lanzamiento rotacional de balón medicinal contra la pared': { k: 'balones', lugar: [-0.3, 0.95] }, 'Wall ball': { k: 'balones', lugar: [0, 0.85] }, 'Zancada con bolsa de arena': { k: 'balones', lugar: [-0.2, 0.95] },
    'Muscle-up en anillas': { k: 'anillas', lugar: [0, 0] },
  };
  /**
   * Los que avanzan. En la app se mueve el piso; acá el piso es el del salón: la persona va, gira y vuelve. `va` dice dónde quedó parado el
   * gesto entero: { x, z, g }, con g el giro. La vuelta termina justo donde empezó la ida.
   */
  const gira = (A, [x, z], g) => { const [c, s] = [Math.cos(g), Math.sin(g)]; return compone(A, { x: x - x * c - z * s, z: z + x * s - z * c, g }); };
  const compone = (A, B) => { const [c, s] = [Math.cos(A.g), Math.sin(A.g)]; return { x: A.x + B.x * c + B.z * s, z: A.z - B.x * s + B.z * c, g: A.g + B.g }; }; const QUIETA = { x: 0, z: 0, g: 0 };
  /** Las zancadas: dos pasos y media vuelta sobre el pie que quedó adelante, mientras pasa la otra pierna. */
  const vaYVuelve = (P0) => (k, t, m) => {
    const T1 = 1.45; const q = P0(k, t, m); const n = (((Math.floor(t / T1) % 4) + 4) % 4); const c = t / T1 - Math.floor(t / T1); const D = P0(k, T1 * 0.999999, m).en; const pivote = (i) => [m.cx, i * D + P0(k, 0, m).pies[0][2] + m.planta];
    const th = PI * suave(lim((c - 0.26) / 0.56)); let A = QUIETA; if (n >= 1) A = gira(A, pivote(1), n === 1 ? th : PI); if (n === 3) A = gira(A, pivote(3), th); return { ...q, va: compone(A, { x: 0, z: n >= 2 ? 2 * D : 0, g: 0 }) };
  };
  /** El salto: cae, se acomoda, da la vuelta en dos pasitos y salta para el otro lado. */
  const saltaYVuelve = (P0) => (k, t, m) => {
    const [TS, TG, D] = [2.4, 1.7, 1.25]; const T = TS + TG; const n = ((Math.floor(t / T) % 2) + 2) % 2; const s = t - Math.floor(t / T) * T; const { cables, ...q } = P0(k, Math.min(s, TS * 0.99999), m); void cables; let A = n ? gira(QUIETA, [0, D / 2], PI) : QUIETA; const w = lim((s - TS - 0.15) / (TG - 0.4));
    if (w > 0) { A = gira(A, [0, D], PI * w); const sube = (i) => 0.045 * Math.max(0, Math.sin(4 * PI * w + (i ? PI : 0))); q.pies = q.pies.map((f, i) => [f[0], f[1] + sube(i), f[2]]); } return { ...q, va: A };
  };
  const ANDA = { 'Zancadas caminando con mancuernas': [vaYVuelve, { mira: PI / 2, lugar: [-0.5, 0.95] }], 'Salto horizontal': [saltaYVuelve, { lugar: [PISO_X, -0.6, ALTO] }] };
  const OJO = { 'Flexiones en parada de manos': { ve: [2.4, 1.1, -1.6] } };
  for (const n of ['Arranque', 'Envión', 'Cargada de potencia']) VA[n] = { k: 'plataforma', lugar: [0, -0.1, TARIMA], guarda: 'barra' };
  const FUERA = new Set(['Natación continua a ritmo suave']); const nuevoPar = new Map(); const clave = (k, i) => `${k}|${i}`;
  const nombres = new Map(); for (const [n, l] of GESTO_DE) for (const [k, i] of l) { const c = clave(k, i); if (!nombres.has(c)) nombres.set(c, []); nombres.get(c).push(n); }
  /** Con el cuerpo y un poco de piso, o con lo que está en el rincón: la banda, la soga, el aparato para la mano. */
  const esDePiso = (n) => NECESITA_DE.get(n)?.some((q) => !q.length || ['banda', 'soga', 'grip'].includes(q[0]));
  const listas = new Map(Object.keys(EQ3).filter((k) => EQ.has(k)).map((k) => [k, []])); const mudados = [];
  for (const [k, q] of Object.entries(EQ3)) (q.gestos ?? []).forEach((g, i) => {
    const suyos = nombres.get(clave(k, i)) ?? [g.n]; if (suyos.every((n) => FUERA.has(n))) return;
    let va = VA[g.n]; if (!va && k === 'mancuernero' && suyos.some(esDePiso)) va = g.cosas?.some((c) => c.startsWith('pared') || c === 'marcopuerta') ? enPiso(-0.6, 0.1) : enPiso(PISO_X, g.mira ? 0.05 : 0);
    const [camina, sitio] = ANDA[g.n] ?? []; const extra = { ...(camina ? { pose: camina(g.pose), ...sitio } : {}), ...OJO[g.n] };
    if (!va) return mudados.push([k, i, k, { ...g, ...extra }]);
    const { guarda } = va; const P0 = g.pose; mudados.push([k, i, va.k, { ...g, lugar: va.lugar, ...extra, ...(guarda ? { pose: (a, t, m) => { const p = P0(a, t, m); return { ...p, piezas: { ...p.piezas, [guarda]: corre(0, -9, 0) } }; } } : {}) }]);
  });
  /* Primero los de siempre, en su orden; lo mudado, al final de cada equipo. */
  for (const quedan of [true, false]) for (const [k, i, a, g] of mudados) if ((a === k) === quedan) { listas.get(a).push(g); nuevoPar.set(clave(k, i), [a, listas.get(a).length - 1]); }
  for (const [k, l] of listas) EQ3[k].gestos = l; delete EQ3['anillas-altas'];
  for (const [n, l] of [...GESTO_DE]) { const v = l.map(([k, i]) => nuevoPar.get(clave(k, i))).filter(Boolean); if (v.length) GESTO_DE.set(n, v); else GESTO_DE.delete(n); }
})();
