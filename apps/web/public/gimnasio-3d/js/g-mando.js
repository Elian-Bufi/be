/*
 * El mando: girar, acercar, caminar, mover un equipo y girarlo con el dial. Traduce mouse, dedos y teclado; no decide qué significan.
 */
const montarMando = (ESC, MAR, AL) => {
  const lz = ESC.lz; const dedos = new Map(); const { Mt } = ESC; const M = { modo: 'orbita', edita: false, quieto: false, get arrastra() { return !!g && (!!g.va || g.t === 'dial'); } }; let g = null; let pin = null; const teclas = new Set(); let sigue = null; const PISO_OJO = 1.66;
  // La maqueta y el plano se miran desde lejos: en un teléfono, a más de cien metros.
  ESC.cam.far = 420;
  const topes = () => { const R = Math.max(GYM.ancho, GYM.fondo); if (M.modo === 'caminar') { Mt.ph = lim(Mt.ph, 0.75, 2.2); return; } Mt.r = lim(Mt.r, M.modo === 'plano' ? 6 : 1.5, M.modo === 'plano' ? 260 : Math.max(R * 2.1, (M.lejos ?? 0) * 1.15)); Mt.ph = M.modo === 'plano' ? 0.0012 : lim(Mt.ph, 0.16, 1.53); Mt.t.x = lim(Mt.t.x, -GYM.ancho / 2, GYM.ancho / 2); Mt.t.z = lim(Mt.t.z, -GYM.fondo / 2, GYM.fondo / 2); Mt.t.y = lim(Mt.t.y, 0, altoTotal() + ESC.sala.S.sep * (GYM.pisos.length - 1)); };
  const toca = () => { AL.toca?.(); sigue = null; };
  const girar = (dx, dy) => { const k = M.modo === 'caminar' ? -0.0042 : 0.0056; if (M.modo === 'plano') return correr(dx, dy); Mt.th -= dx * k; Mt.ph -= dy * k * (M.modo === 'caminar' ? 0.8 : 0.8); topes(); ESC.ir({ lento: 9 }); };
  const correr = (dx, dy) => { const h = lz.clientHeight || 1; const s = (2 * Mt.r * Math.tan((Mt.fov * PI) / 360)) / h; const [c, n] = [Math.cos(Mt.th), Math.sin(Mt.th)]; const f = M.modo === 'plano' ? 1 : 1 / Math.max(0.35, Math.cos(Mt.ph)); Mt.t.x += -dx * s * c - dy * s * f * n; Mt.t.z += dx * s * n - dy * s * f * c; topes(); ESC.ir({ lento: 10 }); };
  const acercar = (k, x = null, y = null) => { if (M.modo === 'caminar') { Mt.fov = lim(Mt.fov * k, 28, 74); return ESC.ir({ fov: Mt.fov, lento: 8 }); } const r0 = Mt.r; Mt.r *= k; topes(); const f = 1 - Mt.r / r0; const p = x === null ? null : ESC.enPiso(x, y); if (p && f > 0) { Mt.t.x += (lim(p.x, -GYM.ancho / 2, GYM.ancho / 2) - Mt.t.x) * f * 0.75; Mt.t.z += (lim(p.z, -GYM.fondo / 2, GYM.fondo / 2) - Mt.t.z) * f * 0.75; if (p.piso || Mt.t.y > 1.6) Mt.t.y += (p.y + 0.6 - Mt.t.y) * f * 0.75; topes(); } ESC.ir({ lento: 7 }); };
  lz.addEventListener('contextmenu', (e) => e.preventDefault());
  lz.addEventListener('pointerdown', (e) => {
    dedos.set(e.pointerId, [e.clientX, e.clientY]); try { lz.setPointerCapture(e.pointerId); } catch {} /* Con el dedo o el mouse, el marco del foco no va: es para el teclado. */ lz.toggleAttribute('data-tocado', true); lz.focus({ preventScroll: true }); if (M.quieto) return; ESC.cine.toca();
    if (dedos.size === 2) { if (g?.t === 'equipo' || g?.t === 'dial') AL.suelta?.(g, true); const [a, b] = [...dedos.values()]; pin = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; g = { t: 'dos', mov: 99 }; return; }
    g = { t: 'gira', x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, mov: 0, corre: e.button === 2 || e.button === 1 || e.shiftKey };
    if (M.edita && e.button === 0) { const p = ESC.enPiso(e.clientX, e.clientY); if (p && MAR.enDial(p)) { g.t = 'dial'; AL.empieza?.('dial', p); return; } const id = ESC.tocado(e.clientX, e.clientY); if (id !== null) { g.t = 'equipo'; g.id = id; g.p0 = p; } }
  });
  lz.addEventListener('pointermove', (e) => {
    const a = dedos.get(e.pointerId); if (!a) { if (e.pointerType !== 'touch') AL.encima?.(M.quieto ? null : ESC.tocado(e.clientX, e.clientY), e.clientX, e.clientY, M.edita && MAR.enDial(ESC.enPiso(e.clientX, e.clientY) ?? { x: 1e9, z: 0 })); return; }
    const [dx, dy] = [e.clientX - a[0], e.clientY - a[1]]; dedos.set(e.pointerId, [e.clientX, e.clientY]); if (!g) return;
    if (g.t === 'dos' && dedos.size >= 2) { const [p, q] = [...dedos.values()]; const d = Math.hypot(p[0] - q[0], p[1] - q[1]); const [x, y] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; toca(); acercar(lim(pin.d / Math.max(1, d), 0.9, 1.11), x, y); correr(x - pin.x, y - pin.y); pin = { d, x, y }; return; }
    g.mov += Math.abs(dx) + Math.abs(dy); const umbral = e.pointerType === 'touch' ? 12 : 5; if (g.mov < umbral) return;
    if (g.t === 'dial') return AL.gira?.(ESC.enPiso(e.clientX, e.clientY), e.shiftKey);
    if (g.t === 'equipo') { if (!g.va) { g.va = true; AL.empieza?.('equipo', g.id, g.p0); } return AL.mueve?.(ESC.enPiso(e.clientX, e.clientY)); }
    toca(); if (g.corre) correr(dx, dy); else girar(dx, dy);
  });
  const fin = (e) => {
    const tuvo = dedos.delete(e.pointerId); if (!tuvo) return; const q = g; if (dedos.size) { if (dedos.size === 1 && q?.t === 'dos') { const [a] = [...dedos.values()]; g = { t: 'gira', x: a[0], y: a[1], mov: 99 }; } return; } g = null; pin = null; if (!q || e.type === 'pointercancel') { if (q?.va || q?.t === 'dial') AL.suelta?.(q, true); return; }
    if (q.t === 'dial') return AL.suelta?.(q, false); if (q.va) return AL.suelta?.(q, false);
    if (q.mov < (e.pointerType === 'touch' ? 12 : 5)) { if (e.button === 2) return; const id = ESC.tocado(e.clientX, e.clientY); const p = ESC.enPiso(e.clientX, e.clientY); AL.toque?.(id, p, e); if (M.modo === 'caminar' && id === null && p) irCaminando(p); }
  };
  lz.addEventListener('pointerup', fin); lz.addEventListener('pointercancel', fin); lz.addEventListener('pointerleave', () => { if (!dedos.size) AL.encima?.(null); });
  lz.addEventListener('wheel', (e) => { e.preventDefault(); if (M.quieto) return; toca(); acercar(Math.exp(lim(e.deltaY, -160, 160) * (e.deltaMode ? 0.03 : 0.0013)), e.clientX, e.clientY); }, { passive: false });

  /* Caminar: con las teclas o tocando el piso. No se atraviesan los equipos, y las escaleras se suben y se bajan. */
  let red = null; const redes = () => (red ??= redesDe()); let yo = { p: 0, e: null, y: 0 };
  /** Lo que se sube por estar arriba de una tarima, de sus escalones o de su rampa; llega de a poco. */
  let sube = 0; const pisada = (dt) => (sube += ((yo.e ? 0 : altoZona(yo.p, Mt.t.x, Mt.t.z, true)) - sube) * Math.min(1, dt * 8));
  /** Da un paso hasta ahí, si se puede, y anota en qué piso o en qué escalera queda. En las puntas de una escalera se entra y se sale; en el medio, no. */
  const pisar = (x, z) => {
    if (yo.e) {
      const punta = Math.min(Math.abs(yo.y - alturaDe(yo.e.p)), Math.abs(yo.y - alturaDe(yo.e.p + 1))) < 0.5; const s = sobreEsc(yo.e, x, z, punta ? 0.34 : 0.05); if (s && Math.abs(s.y - yo.y) < 0.6) { yo = { ...yo, y: s.y }; return true; }
      for (const p of [yo.e.p, yo.e.p + 1]) if (Math.abs(yo.y - alturaDe(p)) < 0.5 && !chocaEn(redes()[p], x, z)) { yo = { p, e: null, y: alturaDe(p) }; return true; } return false;
    }
    for (const e of GYM.escaleras) { if (e.p !== yo.p && e.p !== yo.p - 1) continue; const s = sobreEsc(e, x, z, 0.3); if (s && Math.abs(s.y - yo.y) < 0.5) { yo = { p: yo.p, e, y: s.y }; return true; } }
    return !chocaEn(redes()[yo.p], x, z);
  };
  /** Camina hasta un punto; si está en otro piso, va por la escalera. */
  const irCaminando = (p) => {
    const n = p.piso ?? 0; const l = claroCerca(p.x, p.z, [], 0.26, n) ?? [p.x, p.z]; let antes = []; let de = [Mt.t.x, Mt.t.z, yo.p];
    if (yo.e) { const sube = n > yo.e.p; const C = ESCAL.camino(yo.e).filter((c) => (sube ? c[2] > yo.y : c[2] < yo.y)); if (!sube) C.reverse(); antes = [[Mt.t.x, Mt.t.z, yo.y], ...C]; de = sube ? [...ESCAL.tope(yo.e), yo.e.p + 1] : [...ESCAL.pie(yo.e), yo.e.p]; }
    const r = caminoPisos(redes(), de, [l[0], l[1], n]); if (r.corta) return AL.noLlega?.(n); sigue = { P: curvar([...antes, ...r.P], 0.1), l: 0, n, mira: p.mira }; ESC.pedir();
  };
  ESC.alPaso.add((dt) => {
    if (M.modo !== 'caminar') return false; let v = false; const f = [-Math.sin(Mt.th), -Math.cos(Mt.th)]; const q = (a, ...k) => (k.some((x) => teclas.has(x)) ? a : 0); const ad = q(1, 'w', 'arrowup') - q(1, 's', 'arrowdown'); const la = q(1, 'd') - q(1, 'a'); const gi = q(1, 'arrowright') - q(1, 'arrowleft');
    if (gi) { Mt.th -= gi * dt * 1.7; ESC.ir({ lento: 9 }); v = true; }
    if (ad || la) { sigue = null; const s = (teclas.has('shift') ? 3.6 : 1.9) * (yo.e ? 0.62 : 1) * dt; const [dx, dz] = [(f[0] * ad - f[1] * la) * s, (f[1] * ad + f[0] * la) * s]; if (pisar(Mt.t.x + dx, Mt.t.z)) Mt.t.x += dx; if (pisar(Mt.t.x, Mt.t.z + dz)) Mt.t.z += dz; Mt.t.y = yo.y + PISO_OJO + pisada(dt); ESC.ir({ lento: 9 }); v = true; }
    if (sigue) {
      const era = sigue.i ?? 0; sigue.l += dt * (yo.e ? 1.25 : 2); const i = (sigue.i = Math.min(sigue.P.length - 1, Math.floor(sigue.l / 0.1))); const p = sigue.P[i]; Mt.t.x = p[0]; Mt.t.z = p[1]; Mt.t.y = p[2] + PISO_OJO + pisada(dt); const k = GYM.pisos.findIndex((_, n) => Math.abs(alturaDe(n) - p[2]) < 0.04); yo = k >= 0 ? { p: k, e: null, y: p[2] } : { p: yo.p, e: GYM.escaleras.find((x) => sobreEsc(x, p[0], p[1], 0.4)) ?? null, y: p[2] };
      // La mirada va girando hacia donde se camina, sin apuro; en la escalera acompaña la subida.
      const q = sigue.P[Math.min(sigue.P.length - 1, i + 9)]; const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d > 0.25) { const g = Math.atan2(-(q[0] - p[0]), -(q[1] - p[1])); const f = ((((g - Mt.th) % (2 * PI)) + 3 * PI) % (2 * PI)) - PI; Mt.th += f * Math.min(1, dt * 1.5); const ph = PI / 2 + Math.atan2(q[2] - p[2], d) * 0.42; Mt.ph += (ph - Mt.ph) * Math.min(1, dt * 1.4); }
      ESC.ir({ th: Mt.th, ph: Mt.ph, fov: Mt.fov, lento: 6 }); v = true; if (i >= sigue.P.length - 1) { yo = { p: sigue.n, e: null, y: alturaDe(sigue.n) }; const m = sigue.mira; sigue = null; if (m) ESC.ir({ th: Math.atan2(p[0] - m[0], p[1] - m[1]), ph: 1.6, fov: Mt.fov, lento: 1.5 }); } if (era !== i) AL.camina?.(yo.p);
    }
    return v;
  });
  addEventListener('keydown', (e) => { if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return; if (M.modo === 'caminar') { const k = e.key.toLowerCase(); if (/^(w|a|s|d|arrow.*|shift)$/.test(k)) { teclas.add(k); if (k.startsWith('arrow')) e.preventDefault(); toca(); ESC.pedir(); } } }); 
  /* Con el salón enfocado, las flechas giran y + y − acercan. */
  lz.addEventListener('keydown', (e) => { if (M.modo === 'caminar' || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key; const f = { ArrowLeft: [42, 0], ArrowRight: [-42, 0], ArrowUp: [0, 32], ArrowDown: [0, -32] }[k]; if (f && M.flechas) { e.preventDefault(); toca(); girar(...f); } else if (/^[+=\-_]$/.test(k)) { e.preventDefault(); toca(); acercar(/[+=]/.test(k) ? 0.85 : 1.18); } });
  addEventListener('keydown', () => lz.removeAttribute('data-tocado'), true); addEventListener('keyup', (e) => teclas.delete(e.key.toLowerCase())); addEventListener('blur', () => teclas.clear());

  /** Cambia la forma de mirar. */
  const modo = (k, o = {}) => {
    const antes = M.modo; M.modo = k; red = null; sigue = null; teclas.clear();
    if (k === 'caminar') { const n = o.p ?? 0; const c0 = PLANTA.centro(contornoDe(n)); const p = claroCerca(...(o.en ?? entrada(1.1)).slice(0, 2), [], 0.26, n) ?? [c0.x, c0.z]; const a = o.a ?? [c0.x, c0.z]; yo = { p: n, e: null, y: alturaDe(n) }; const th = Math.atan2(p[0] - a[0], p[1] - a[1]); sube = altoZona(n, p[0], p[1], true); Mt.t.set(p[0], yo.y + PISO_OJO + sube, p[1]); ESC.ir({ th, ph: 1.6, r: 0.02, fov: 62, lento: 2.4 }); }
    else if (k === 'plano') { const w = lz.clientWidth || 1; const h = lz.clientHeight || 1; const an = o.libre ?? w; const f = 20; const alto = Math.max(((GYM.fondo + 1.6) * h) / (o.alto ?? h), ((GYM.ancho + 1.6) * h) / an); Mt.t.set(0, 0, 0); ESC.ir({ th: 0, ph: 0.0012, r: alto / 2 / Math.tan((f * PI) / 360), fov: f, lento: 3 }); }
    else if (antes === 'caminar' || antes === 'plano') Mt.fov = 46;
  };
  /** Suelta lo que se tiene en la mano, sin moverlo: con Escape, o porque el salón cambió. Lo que se apretó y todavía no se movió, también. */
  const cancela = () => { const q = g; if (q?.t !== 'equipo' && q?.t !== 'dial') return; g = null; if (q.va || q.t === 'dial') AL.suelta?.(q, true); };
  /** Sube o baja caminando hasta un piso, y se aleja unos pasos de la escalera. */
  const irAlPiso = (n) => { if (n === yo.p && !yo.e) return; const e = n > yo.p ? GYM.escaleras.find((x) => x.p === n - 1) : GYM.escaleras.find((x) => x.p === n); if (!e) return AL.noLlega?.(n); const s = ESCAL.sale(e); const q = n > yo.p ? [s.m[0] + s.hacia[0] * 2.4, s.m[1] + s.hacia[1] * 2.4] : ESCAL.pie(e); const c = PLANTA.centro(GYM.P, n > yo.p ? [contornoDe(n)] : []); irCaminando({ x: q[0], z: q[1], piso: n, mira: c.r ? [c.x, c.z] : [0, 0] }); };
  /** Queda parado donde estaba la cámara, mirando para el mismo lado: desde ahí se sigue a pie. `y`: la altura de los ojos. */
  const quedar = (x, y, z) => { M.modo = 'caminar'; red = null; sigue = null; teclas.clear(); const s = GYM.escaleras.map((e) => ({ e, s: sobreEsc(e, x, z, 0.1) })).find((q) => q.s && Math.abs(q.s.y + PISO_OJO - y) < 0.5); const n = GYM.pisos.findLastIndex((_, i) => alturaDe(i) < y - 0.9); yo = s ? { p: s.e.p, e: s.e, y: s.s.y } : { p: n, e: null, y: alturaDe(n) }; sube = y - PISO_OJO - yo.y; return yo.p; };
  return { irAlPiso, quedar, get piso() { return yo.p; }, cancela, M, modo, girar, acercar, correr, irCaminando, olvidar: () => { red = null; }, get camina() { return M.modo === 'caminar'; } };
};
