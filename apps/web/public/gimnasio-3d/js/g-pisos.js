/*
 * Mirar un edificio de varios pisos: cuál se ve, abrir la maqueta para que se vean todos, y desde dónde se mira cada uno.
 * El control son las plantas apiladas, con su forma de verdad y desde el mismo ángulo que la maqueta.
 */
const ANGULO_MAQUETA = -0.46;
/** Un piso dibujado como una placa, a la escala de todo el edificio. */
const placa = (P, huecos = [], w = 58) => {
  const c = PLANTA.caja(GYM.P); const [co, se] = [Math.cos(ANGULO_MAQUETA), Math.sin(ANGULO_MAQUETA)]; const f = ([x, z]) => [x * co - z * se, (x * se + z * co) * 0.44];
  const B = [[c.x0, c.z0], [c.x1, c.z0], [c.x1, c.z1], [c.x0, c.z1]].map(f); const k = (w - 4) / (Math.max(...B.map((q) => q[0])) - Math.min(...B.map((q) => q[0]))); const h = Math.ceil((Math.max(...B.map((q) => q[1])) - Math.min(...B.map((q) => q[1]))) * k) + 8;
  const d = (Q) => `M${Q.map(f).map(([x, y]) => `${(x * k + w / 2).toFixed(1)} ${(y * k + h / 2 - 1.5).toFixed(1)}`).join('L')}Z`;
  return `<svg class="placa" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path class="placa__c" d="${d(P)}" transform="translate(0 3)"/><path class="placa__t" fill-rule="evenodd" d="${d(P)}${huecos.map(d).join('')}"/></svg>`;
};

/** Con doble altura: desde el aire, en el rincón del vacío más lejos de lo que hay para ver, a la altura del último piso. Se ven todos los pisos a la vez. `null`: no hay vacío. */
const desdeElAire = () => {
  const arriba = GYM.pisos.slice(1).map((q) => q.P); const c = PLANTA.caja(GYM.P); const medio = (P) => { const w = PLANTA.paredes(P); const L = w.reduce((a, q) => a + q.L, 0); return w.reduce((a, q) => [a[0] + ((q.a[0] + q.b[0]) / 2) * (q.L / L), a[1] + ((q.a[1] + q.b[1]) / 2) * (q.L / L)], [0, 0]); };
  const a = medio(arriba[0]); const b = GYM.eq.length ? [GYM.eq.reduce((t, q) => t + q.x, 0) / GYM.eq.length, GYM.eq.reduce((t, q) => t + q.z, 0) / GYM.eq.length] : medio(GYM.P); const [tx, tz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let m = null;
  for (let x = c.x0 + 0.9; x <= c.x1 - 0.9; x += 0.5) for (let z = c.z0 + 0.9; z <= c.z1 - 0.9; z += 0.5) { if (!PLANTA.dentro(GYM.P, x, z) || PLANTA.alBorde(GYM.P, x, z) < 0.85 || arriba.some((P) => PLANTA.dentro(P, x, z) || PLANTA.alBorde(P, x, z) < 0.7)) continue; const d = Math.hypot(x - tx, z - tz) - (PLANTA.dentro(GYM.P, (x + tx) / 2, (z + tz) / 2) ? 0 : 6); if (!m || d > m.d) m = { d, x, z }; }
  if (!m || m.d < 4) return null; const y = Math.min(alturaDe(GYM.pisos.length - 1) + 1.9, altoTotal() - 0.9); const l = Math.max(7, m.d * 1.05) / m.d; return { de: [m.x, y, m.z], a: [m.x + (tx - m.x) * l, alturaDe(1) * 0.48, m.z + (tz - m.z) * l], fov: 56 };
};

/** Desde dónde se ve mejor un piso, parado en una de sus esquinas: donde más equipos entran en la mirada y nada queda pegado a los ojos. */
const miradorDe = (p) => {
  if (p === 0 && GYM.pisos.length > 1) { const v = desdeElAire(); if (v) return v; }
  const P = contornoDe(p); const y = alturaDe(p); const todo = GYM.eq.filter((q) => pisoDe(q) === p); const eq = todo.some((q) => !esMueble(q.k)) ? todo.filter((q) => !esMueble(q.k)) : todo; const tapan = todo.filter((q) => esMueble(q.k) && EQ.get(q.k).h > 1.7).map((q) => puntasDe(q)).concat(murosEn(p).filter((m) => !m.h || m.h > 1.5).flatMap((m) => solidosMuro(m))); const c = eq.length ? { x: eq.reduce((a, q) => a + q.x, 0) / eq.length, z: eq.reduce((a, q) => a + q.z, 0) / eq.length } : PLANTA.centro(P); const W = PLANTA.paredes(P); const n = W.length; let m = null;
  const E = estorbos(p); const suyas = GYM.columnas.filter((q) => q.p === p); const medios = E.map((F, i) => suyas[i] ?? PLANTA.centro(F)); const alto = todo.filter((q) => EQ.get(q.k).h > 1.1);
  /** Si entre dos puntos hay una pared divisoria o un mueble alto. */
  const tapado = (x, z, q) => { const d = Math.hypot(q.x - x, q.z - z); const n = Math.ceil(d / 0.12); for (let i = 1; i < n; i++) { const [a, b] = [x + ((q.x - x) * i) / n, z + ((q.z - z) * i) / n]; if (tapan.some((T) => PLANTA.dentro(T, a, b))) return true; } return false; };
  W.forEach((b, i) => {
    const a = W[(i + n - 1) % n]; if (a.n[0] * b.u[0] + a.n[1] * b.u[1] < 0.1) return; // Solo las esquinas que dan hacia afuera.
    // Con paredes divisorias, una esquina puede quedar encerrada: también se prueba a lo largo de las paredes.
    const l = [0.8, 1.3, 1.9].map((s) => [b.a[0] + (a.n[0] + b.n[0]) * s, b.a[1] + (a.n[1] + b.n[1]) * s, s]); if (tapan.length) for (let t = 2.5; t < b.L - 1.5; t += 1) for (const s of [1.3, 2.3]) l.push([b.a[0] + b.u[0] * t + b.n[0] * s, b.a[1] + b.u[1] * t + b.n[1] * s, s]);
    for (const [x, z, s] of l) {
      if (!PLANTA.dentro(P, x, z) || PLANTA.alBorde(P, x, z) < 0.45 || E.some((F) => PLANTA.dentro(F, x, z)) || alto.some((q) => PLANTA.dentro(puntasDe(q, 0.35), x, z))) continue;
      const th = Math.atan2(c.x - x, c.z - z); const giro = (qx, qz) => Math.abs(((Math.atan2(qx - x, qz - z) - th + 9.42478) % 6.28318) - 3.14159); let v = -Math.abs(s - 1.3) * 0.4;
      for (const q of eq) { const d = Math.hypot(q.x - x, q.z - z); if (giro(q.x, q.z) > 0.6) continue; v += d < 1.9 && EQ.get(q.k).h > 1.1 ? -2.4 : tapan.length && tapado(x, z, q) ? 0 : d < 14 ? 1 : 0.5; } for (const T of tapan) { const o = PLANTA.centro(T); if (Math.hypot(o.x - x, o.z - z) < 2.6 && giro(o.x, o.z) < 0.8) v -= 3; } for (const g of medios) if (Math.hypot(g.x - x, g.z - z) < 2.6 && giro(g.x, g.z) < 0.7) v -= 3;
      if (!m || v > m.v) m = { v, x, z, th, d: Math.hypot(c.x - x, c.z - z) };
    }
  });
  if (!m) { const q = PLANTA.centro(P); m = { x: q.x, z: q.z, th: PI, d: 4 }; } const l = Math.max(4.5, m.d * 1.1); return { de: [m.x, y + 1.88, m.z], a: [m.x + Math.sin(m.th) * l, y + (GYM.pisos.length > p + 1 ? 1.7 : 1.05), m.z + Math.cos(m.th) * l], fov: GYM.pisos.length > 1 ? 58 : 52 };
};

/** `vista`: cómo se está mirando. `alElegir`: qué hacer cuando se toca un piso. */
const montarPisos = ({ ESC, MAR, raiz, S, vista, alElegir, alAbrir }) => {
  const caja = document.createElement('div'); caja.className = 'gy-pisos'; caja.setAttribute('role', 'group'); caja.setAttribute('aria-label', 'Qué piso'); caja.hidden = true; $('.gy-vistas', raiz).before(caja); let firma = ''; let va = null; let sep = 0; const ABRE = 3.3;
  const varios = () => GYM.pisos.length > 1;
  /** Deja a la vista hasta el piso `n` (null: todos), con los pisos separados o en su lugar. */
  const pone = ({ nivel = null, abierta = false, ya = false } = {}) => {
    const n = nivel !== null && nivel >= GYM.pisos.length - 1 ? null : nivel; const cambia = ESC.sala.S.nivel !== n; ESC.sala.S.nivel = n; const meta = abierta && varios() ? ABRE : 0; if (cambia) { ESC.reubicar(); MAR.alturas(); }
    if (Math.abs(meta - sep) < 0.005) return; sep = meta; if (ya) { va = null; ESC.sala.ponerSep(sep); ESC.reubicar(); MAR.alturas(); return; } va = { a: ESC.sala.S.sep, b: sep, t: 0 }; ESC.pedir();
  };
  ESC.alPaso.add((dt) => { if (!va) return false; va.t = Math.min(1, va.t + dt / 1.05); const k = va.t < 0.5 ? 4 * va.t ** 3 : 1 - (-2 * va.t + 2) ** 3 / 2; ESC.sala.ponerSep(va.a + (va.b - va.a) * k); ESC.reubicar(); MAR.alturas(); if (va.t >= 1) va = null; return true; });
  /** Los pisos según cómo se mira: de a uno en el plano, todos en la maqueta. */
  const mira = (k = vista(), ya = false) => { const edita = S.modo === 'armar' && S.sub === 'edificio'; if (k === 'plano') return pone({ nivel: edita ? S.pl.p : S.enPlano, ya }); if (k === 'arriba') return edita ? pone({ nivel: S.pl.p, ya }) : pone({ nivel: S.nivel, abierta: S.nivel === null && S.abierta, ya }); return pone({ ya }); };
  const pintar = () => {
    const k = vista(); const edita = S.modo === 'armar' && S.sub === 'edificio'; const ve = varios() && (k === 'arriba' || k === 'plano' || k === 'adentro' || k === 'caminar') && !edita && S.modo !== 'oferta' && !(S.modo === 'recorrer' && S.sel !== null); caja.hidden = !ve; if (!ve) { firma = ''; return; }
    const cual = k === 'plano' ? S.enPlano : k === 'arriba' ? S.nivel : k === 'caminar' ? S.camina : S.desde; const f = JSON.stringify([k, cual, S.abierta, GYM.pisos, GYM.P, GYM.escaleras.length]); if (f === firma) return; firma = f;
    caja.innerHTML = `${k === 'arriba' ? `<button type="button" class="gy-pisos__a" data-piso-abre aria-label="${S.abierta && S.nivel === null ? 'Cerrar la maqueta' : 'Abrir la maqueta'}" aria-pressed="${S.abierta && S.nivel === null}">${IP('abrir', 18)}<span>${S.abierta && S.nivel === null ? 'Cerrar la maqueta' : 'Abrir la maqueta'}</span></button>` : ''}${GYM.pisos.map((_, p) => `<button type="button" data-piso="${p}" aria-label="${nombrePiso(p)}" aria-pressed="${cual === p}">${placa(contornoDe(p), huecosDe(p))}<span>${nombrePiso(p)}</span></button>`).reverse().join('')}`;
  };
  caja.addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) return; ev.stopPropagation(); if (b.dataset.pisoAbre !== undefined) { if (S.nivel !== null) { S.nivel = null; S.abierta = true; } else S.abierta = !S.abierta; mira(); pintar(); return alAbrir(); } const p = +b.dataset.piso; const k = vista(); if (k === 'arriba') { S.nivel = S.nivel === p ? null : p; mira(); pintar(); return alAbrir(); } if (k === 'plano') { S.enPlano = p; mira(); } alElegir(p, k); pintar(); });
  return { pone, mira, pintar, get sep() { return sep; }, get abriendo() { return !!va; }, varios, tope: () => ESC.sala.S.nivel ?? GYM.pisos.length - 1, olvidar: () => { S.nivel = null; S.abierta = true; S.enPlano = 0; S.desde = 0; S.camina = 0; } };
};
