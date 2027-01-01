/*
 * «Llevame»: el camino de la puerta a una máquina (`caminoHasta`, en g-camino.js), a la altura de los ojos. Acá se decide dónde está la cámara
 * en cada momento; no dibuja ni mueve nada.
 * - Va a velocidad pareja: arranca y llega despacio. Dura entre 6 y 12 segundos, según la distancia.
 * - La mirada va adonde se camina y gira antes de doblar, sin pasar nunca de `GIRO` grados por segundo: lo que marea es el giro de golpe.
 * - Al llegar no se mete adentro de la máquina: da la vuelta alrededor de quien la usa hasta el lugar que eligió la cámara de cine.
 */
const LLEVAR = (() => {
  const OJO = 1.62; const HZ = 60; const GIRO = 80; const CADA = 0.05; const DURA = [6, 12]; const R = Math.PI / 180;
  const ease = (k) => { const x = lim(k, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); }; const mezcla = (a, b, k) => a + (b - a) * k; const corto = (d) => ((((d + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
  /** Promedia cada valor con sus vecinos, dos veces. Más allá de las puntas sigue derecho, así la primera y la última no se mueven. */
  const suaviza = (l, n) => { const k = Math.min(n, l.length - 1); let r = l; for (let v = 0; v < 2 && k > 0; v++) { const u = r.length - 1; const x = [...Array.from({ length: k }, (_, i) => 2 * r[0] - r[k - i]), ...r, ...Array.from({ length: k }, (_, i) => 2 * r[u] - r[u - 1 - i])]; const s = [0]; for (const q of x) s.push(s.at(-1) + q); r = r.map((_, i) => (s[i + 2 * k + 1] - s[i]) / (2 * k + 1)); } return r; };
  /** El camino, con un punto cada cinco centímetros: [x, z, altura del piso]. `ultimo`: desde cuál empieza el piso de la máquina. */
  const hilo = (T) => {
    const P = []; let ultimo = 0; const r = []; const pone = (q) => { const u = P.at(-1); if (!u || Math.hypot(q[0] - u[0], q[1] - u[1], q[2] - u[2]) > 0.005) P.push(q); };
    T.forEach((t, k) => { if (k && k === T.length - 1) ultimo = P.length - 1; for (const [x, z, y] of t.P) pone([x, z, y ?? alturaDe(t.p)]); }); let desde = 0; const m = []; let va = 0;
    for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]); if (i - 1 === ultimo) desde = r.length; for (; va < d; va += CADA) m.push(r.push([0, 1, 2].map((c) => mezcla(P[i - 1][c], P[i][c], va / d)))); va -= d; } r.push(P.at(-1)); const t = conTarimas(r); const n = Math.round(0.4 / CADA); const [x, z, y] = [0, 1, 2].map((c) => suaviza(t.map((q) => q[c]), n)); return { P: x.map((_, i) => [x[i], z[i], y[i]]), desde };
  };
  /**
   * Un cuadro por cada sesentavo de segundo: `{ dura, desde: cuándo empieza a dar la vuelta, C: [[x, y, z, th, ph, fov, r], …] }`. `toma`: dónde
   * termina (`{ a, th, ph, r, fov }`, de la cámara de cine). Los ángulos son los de la escena: la cámara está en `a + r` y mira para adentro.
   */
  const paseo = (T, toma, fov = 62) => {
    const { P, desde } = hilo(T); const [ax, ay, az] = toma.a; const ancho = toma.r * Math.sin(toma.ph); const lejos = (i) => Math.hypot(P[i][0] - ax, P[i][1] - az); let fin = desde; while (fin < P.length - 1 && lejos(fin) > Math.max(1.9, ancho * 1.05)) fin++; const S = fin * CADA;
    const en = (s) => { const k = lim(s / CADA, 0, P.length - 1); const i = Math.min(P.length - 2, Math.floor(k)); return i < 0 ? P[0] : P[i].map((v, c) => mezcla(v, P[i + 1][c], k - i)); };
    const angulo = (q) => Math.atan2(q[0] - ax, q[1] - az); const llega = corto(toma.th - angulo(P[fin])); const vuelta = lim(Math.abs(llega) / R / 46, 1.7, 3.6); const dura = lim(S / 2.1 + vuelta * 0.75, ...DURA); const camina = dura - vuelta * 0.5; const [sube, baja] = [Math.min(0.8, camina / 3), Math.min(1.5, camina / 3)]; const v = S / (camina - sube / 2 - baja / 2);
    const s = (t) => (t <= 0 ? 0 : t < sube ? (v * t * t) / (2 * sube) : t < camina - baja ? v * (t - sube / 2) : t < camina ? S - (v * (camina - t) ** 2) / (2 * baja) : S);
    const n = Math.round(dura * HZ); const E = []; let th = []; let ph = []; let antes = null; let al = null; let dif = null; const final = corto(toma.th - angulo(P[fin]));
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * dura; const q = en(s(t)); const w = ease((t - (dura - vuelta)) / vuelta); const k = ease((t - (dura - vuelta)) / (vuelta * 0.75));
      // La vuelta alrededor de la máquina: el ángulo, la distancia y la altura van de donde se viene a donde se termina.
      const a0 = angulo(q); al = al === null ? a0 : al + corto(a0 - al); const a = mezcla(al, al + final + corto(angulo(P[fin]) - a0), w); const d = mezcla(Math.hypot(q[0] - ax, q[1] - az), ancho, w); const o = w > 0 ? [ax + Math.sin(a) * d, az + Math.cos(a) * d] : [q[0], q[1]]; const y = mezcla(q[2] + OJO, ay + toma.r * Math.cos(toma.ph), w);
      // Adonde se va: un par de metros más adelante. Al final del camino, la máquina.
      const mas = s(t) + 2.1; let m = en(mas); if (mas > S) m = [mezcla(m[0], ax, lim((mas - S) / 1.6, 0, 1)), mezcla(m[1], az, lim((mas - S) / 1.6, 0, 1)), m[2]]; const [dx, dz] = [m[0] - q[0], m[1] - q[1]]; const h = Math.hypot(dx, dz); if (h > 0.3 || antes === null) antes = Math.atan2(-dx, -dz);
      const mira = Math.atan2(o[0] - ax, o[1] - az); if (k > 0) dif = dif === null ? corto(mira - antes) : dif + corto(mira - antes - dif); const giro = antes + (dif ?? 0) * k; th.push(th.length ? th.at(-1) + corto(giro - th.at(-1)) : giro); ph.push(mezcla(Math.PI / 2 - 0.05 + Math.atan2(m[2] - q[2], Math.max(0.8, h)) * 0.5, Math.acos(lim((y - ay) / Math.hypot(d, y - ay), -1, 1)), k)); E.push([o[0], y, o[1], mezcla(fov, toma.fov, w), k > 0 ? Math.hypot(d, y - ay) : 0.02]);
    }
    const pico = (l) => l.reduce((x, q, i) => (i ? Math.max(x, (Math.abs(q - l[i - 1]) * HZ) / R) : 0), 0); let g = th; for (let w = 0.3; w < 1.7; w *= 1.25) { g = suaviza(th, Math.round(w * HZ)); if (pico(g) <= GIRO) break; } const f = suaviza(ph, Math.round(0.35 * HZ)); return { dura, desde: dura - vuelta, S, C: E.map(([x, y, z, fo, r], i) => [x, y, z, g[i], f[i], fo, r]) };
  };
  /** Dónde está la cámara a los `t` segundos. */
  const cuando = (q, t) => { const k = lim((t / q.dura) * (q.C.length - 1), 0, q.C.length - 1); const i = Math.min(q.C.length - 2, Math.floor(k)); return q.C[i].map((v, c) => mezcla(v, q.C[i + 1][c], k - i)); };
  /** Los equipos que quedan entre la cámara y la máquina mientras da la vuelta: se los ve transparentes. */
  const tapan = (q, toma, p, suya) => { const r = new Set(); const altos = GYM.eq.filter((o) => o.id !== suya && pisoDe(o) === p && EQ.get(o.k).h > 0.9 && Math.hypot(o.x - toma.a[0], o.z - toma.a[2]) < toma.r + 2.5).map((o) => [o.id, puntasDe(o, 0.15)]); for (let i = Math.floor((q.desde / q.dura) * q.C.length); i < q.C.length; i += 6) { const [x, , z] = q.C[i]; for (const [id, F] of altos) if (!r.has(id)) for (let k = 0; k < 0.75; k += 0.06) if (PLANTA.dentro(F, mezcla(x, toma.a[0], k), mezcla(z, toma.a[2], k))) { r.add(id); break; } } return [...r]; };
  return { paseo, cuando, tapan, OJO, GIRO, DURA };
})();
