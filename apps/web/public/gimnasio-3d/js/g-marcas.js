/*
 * Lo que se dibuja sobre el piso: la cuadrícula, el dial de giro, el recorrido de una sesión, el uso de cada equipo y las medidas.
 */
const montarMarcas = (ESC) => {
  const T = window.THREE; const g = new T.Group(); ESC.esc.add(g); const M = {}; const uT = { value: 0 }; const uC = { value: new T.Color('#27d5f9') }; const uS = { value: 0 }; const yP = (p = 0) => ESC.sala.yDe(p ?? 0); const seVe = (p = 0) => ESC.sala.S.nivel === null || (p ?? 0) <= ESC.sala.S.nivel; const ULT = { red: null, dial: null, aros: [] };
  const plano = (w, h, m, y) => { const q = new T.Mesh(new T.PlaneGeometry(w, h), m); q.rotation.x = -PI / 2; q.position.y = y; q.renderOrder = 6; q.visible = false; g.add(q); return q; };
  /* Todo esto va a milímetros del piso, y en el plano se lo mira de tan lejos que la placa no distingue tan poco: sin `ENCIMA`, la cuadrícula se borraba de a pedazos. */
  const ENCIMA = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetUnits: -2 };
  const mat = (fs, un, extra = {}) => new T.ShaderMaterial({ ...ENCIMA, uniforms: { t: uT, c: uC, ...un }, vertexShader: 'varying vec2 u; varying vec3 w; void main() { u = uv; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: 'varying vec2 u; varying vec3 w; uniform float t; uniform vec3 c;' + fs, ...extra });

  /* La cuadrícula: un metro, y medio metro más tenue. */
  M.red = plano(1, 1, mat('uniform float a; float l(vec2 p, float s) { vec2 q = p / s; vec2 f = abs(fract(q - .5) - .5) / fwidth(q); return 1. - min(min(f.x, f.y), 1.); } void main() { float v = l(w.xz, 1.) * .5 + l(w.xz, .5) * .16; gl_FragColor = vec4(c, v * a); }', { a: { value: 0.2 } }), 0.005);
  /* El dial: las marcas de la portada, alrededor del equipo elegido. */
  const dialC = document.createElement('canvas'); dialC.width = dialC.height = 1024; const texD = new T.CanvasTexture(dialC); texD.anisotropy = 8;
  const pintarDial = () => { const x = dialC.getContext('2d'); x.clearRect(0, 0, 1024, 1024); x.translate(512, 512); x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.lineCap = 'round'; x.globalAlpha = 0.35; x.lineWidth = 2; x.beginPath(); x.arc(0, 0, 440, 0, 7); x.stroke(); x.beginPath(); x.arc(0, 0, 404, 0, 7); x.stroke(); for (let i = 0; i < 72; i++) { const l = i % 9 === 0 ? 34 : i % 3 === 0 ? 22 : 11; x.globalAlpha = i % 9 === 0 ? 1 : i % 3 === 0 ? 0.75 : 0.45; x.lineWidth = i % 9 === 0 ? 5 : 3; x.save(); x.rotate((i * 5 * PI) / 180); x.beginPath(); x.moveTo(0, -440); x.lineTo(0, -440 + l); x.stroke(); x.restore(); } x.globalAlpha = 0.9; x.font = '500 27px "IBM Plex Mono", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (const a of [0, 90, 180, 270]) { x.save(); x.rotate((-a * PI) / 180); x.translate(0, 476); x.fillText(a + '°', 0, 0); x.restore(); } x.setTransform(1, 0, 0, 1, 0, 0); texD.needsUpdate = true; };
  pintarDial(); document.fonts?.load('500 27px "IBM Plex Mono"').then(pintarDial).catch(() => {});
  M.dial = plano(1, 1, mat('uniform sampler2D m; uniform float r, v; void main() { vec2 p = u - .5; float d = length(p) * 2.; float a = texture2D(m, u).a; float ang = atan(p.x, -p.y); float dif = abs(mod(ang - r + 3.14159, 6.28318) - 3.14159); float ag = smoothstep(.035, .02, dif * d) * smoothstep(.73, .76, d) * smoothstep(.87, .84, d); float giro = smoothstep(.5, .0, dif) * smoothstep(.78, .8, d) * smoothstep(.87, .85, d) * .35; gl_FragColor = vec4(c * 2.4 + ag * 2., max(max(a, ag), giro) * v); }', { m: { value: texD }, r: { value: 0 }, v: { value: 1 } }), 0.007);
  /* El recorrido: una cinta con pulsos que avanzan. */
  const cinta = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({ ...ENCIMA, side: T.DoubleSide, uniforms: { t: uT, c: uC, s: uS, L: { value: 1 }, k: { value: 1 } }, vertexShader: 'varying vec2 u; uniform float s; void main() { u = uv; vec3 p = position; p.y += max(0., p.y - .02) * s; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }', fragmentShader: 'varying vec2 u; uniform float t, L, k; uniform vec3 c; void main() { float b = 1. - abs(u.y * 2. - 1.); float p = fract(u.x / 1.5 - t * .55); float pulso = smoothstep(.0, .55, p) * smoothstep(1., .92, p); float e = step(u.x, L * k); float bor = smoothstep(0., .25, b); gl_FragColor = vec4(c * (.75 + 2.6 * pulso), e * bor * (.4 + .6 * pulso)); }' })); cinta.visible = false; cinta.renderOrder = 7; cinta.frustumCulled = false; g.add(cinta);
  const ruta = (P) => { // P: puntos [x, z, altura]
    if (!P || P.length < 2) { cinta.visible = false; ESC.pedir(); return 0; }
    const n = P.length; const pos = []; const uv = []; const ix = []; let L = 0; const w = 0.055; for (let i = 0; i < n; i++) { const y = (P[i][2] ?? 0) + 0.012; if (i) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], (P[i][2] ?? 0) - (P[i - 1][2] ?? 0)); const a = P[Math.max(0, i - 1)]; const b = P[Math.min(n - 1, i + 1)]; const [dx, dz] = [b[0] - a[0], b[1] - a[1]]; const h = Math.hypot(dx, dz) || 1; const [nx, nz] = [-dz / h, dx / h]; pos.push(P[i][0] + nx * w, y, P[i][1] + nz * w, P[i][0] - nx * w, y, P[i][1] - nz * w); uv.push(L, 0, L, 1); if (i) { const q = i * 2; ix.push(q - 2, q - 1, q, q - 1, q + 1, q); } }
    cinta.geometry.dispose(); const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); G.setIndex(ix); cinta.geometry = G; cinta.material.uniforms.L.value = L; cinta.material.uniforms.k.value = 0; cinta.visible = true; nace = 0; ESC.pedir(); return L;
  };
  let nace = 1;
  /* Aros en el piso: el uso de cada equipo, la gente que espera, la zona que se mira. */
  const aros = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), new T.ShaderMaterial({ ...ENCIMA, uniforms: { t: uT }, vertexShader: 'attribute vec4 col; varying vec2 u; varying vec4 q; void main() { u = uv * 2. - 1.; q = col; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; varying vec4 q; uniform float t; void main() { float d = length(u); float lleno = (1. - smoothstep(.0, 1., d)); float aro = smoothstep(.86, .9, d) * smoothstep(1., .96, d); float late = .75 + .25 * sin(t * 4.); float a = lleno * lleno * .75 * abs(q.a) + (q.a < 0. ? aro * late : 0.); gl_FragColor = vec4(q.rgb * (1. + aro), a); }' }), 180); aros.geometry.setAttribute('col', new T.InstancedBufferAttribute(new Float32Array(180 * 4), 4)); aros.count = 0; aros.frustumCulled = false; aros.renderOrder = 5; g.add(aros);
  /** Cada aro: { x, z, r, c: color, a: cuánto; negativo, además el borde que late }. */
  const poneAros = (todos) => { ULT.aros = todos; const l = todos.filter((q) => seVe(q.p)); l.slice(0, 180).forEach((q, i) => { aros.setMatrixAt(i, new T.Matrix4().makeScale(q.r * 2, 1, q.r * 2).setPosition(q.x, yP(q.p) + altoZona(q.p ?? 0, q.x, q.z) + 0.014, q.z)); const c = new T.Color(q.c); aros.geometry.attributes.col.setXYZW(i, c.r, c.g, c.b, q.a); }); aros.count = Math.min(180, l.length); aros.instanceMatrix.needsUpdate = true; aros.geometry.attributes.col.needsUpdate = true; ESC.pedir(); };
  /* Medidas: líneas finas hasta lo primero que hay a cada lado. */
  const lin = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ transparent: true, opacity: 0.9, depthTest: false })); lin.frustumCulled = false; lin.renderOrder = 9; lin.visible = false; g.add(lin);
  const lineas = (l, p = 0) => { lin.visible = !!l?.length; if (!l?.length) { ESC.pedir(); return; } lin.geometry.dispose(); const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(l.flatMap(([a, b]) => { const y = yP(p) + altoZona(p, a[0], a[1]) + 0.02; return [a[0], y, a[1], b[0], y, b[1]]; }), 3)); lin.geometry = G; lin.material.color.copy(uC.value).multiplyScalar(1.6); ESC.pedir(); };

  ESC.alPaso.add((dt) => { /* Con menos movimiento, el camino aparece entero y quieto. */ const quieta = ESC.cine.quieta; if (!quieta) uT.value += dt; let v = false; if (cinta.visible) { if (nace < 1) { nace = quieta ? 1 : Math.min(1, nace + dt * 0.8); cinta.material.uniforms.k.value = suave(nace); v = true; } if (!quieta) v = true; } if (aros.count) v = true; return v; });
  return {
    red: (v, p = 0) => {
      ULT.red = v ? { p } : null; M.red.visible = v && seVe(p); if (M.red.visible) { const [P, H] = [contornoDe(p), huecosDe(p)]; const f = JSON.stringify([P, H]); if (f !== ULT.firma) { ULT.firma = f; const v2 = (l) => l.map(([x, z]) => new T.Vector2(x, -z)); const s = new T.Shape(v2(P)); for (const h of H) s.holes.push(new T.Path(v2(h))); M.red.geometry.dispose(); M.red.geometry = new T.ShapeGeometry(s); } M.red.position.y = yP(p) + 0.012; } ESC.pedir();
    },
    /** Cuando los pisos se separan o se esconden, las marcas los siguen. */
    alturas: () => { uS.value = ESC.sala.S.sep / altoPiso(); if (ULT.red) M.red.position.y = yP(ULT.red.p) + 0.012; if (ULT.dial) { M.dial.visible = seVe(ULT.dial.p); M.dial.position.y = yP(ULT.dial.p) + altoZona(ULT.dial.p ?? 0, ULT.dial.x, ULT.dial.z) + 0.015; } if (ULT.aros.length) poneAros(ULT.aros); },
    dial: (q) => { ULT.dial = q; M.dial.visible = !!q && seVe(q.p); if (q) { const m = EQ.get(q.k); const R = Math.hypot(m.w, m.d) / 2 + 0.34; const D = R / 0.86; M.dial.scale.set(D * 2, D * 2, 1); M.dial.position.set(q.x, yP(q.p) + altoZona(q.p ?? 0, q.x, q.z) + 0.015, q.z); M.dial.material.uniforms.r.value = rad(q.r); M.R = R; } ESC.pedir(); },
    /** Si un punto del piso cae sobre el dial. */
    enDial: (p) => M.dial.visible && (p.piso ?? 0) === pisoDe(ULT.dial ?? {}) && (() => { const d = Math.hypot(p.x - M.dial.position.x, p.z - M.dial.position.z); return d > M.R * 0.9 && d < M.R * 1.14; })(),
    /** Dónde caería un equipo que se trae desde la lista: su aro, celeste si entra ahí y rojo si no. */
    sombra: (q, bien) => poneAros(q ? [{ x: q.x, z: q.z, p: q.p, r: Math.hypot(EQ.get(q.k).w, EQ.get(q.k).d) / 2 + 0.2, c: bien ? '#' + uC.value.getHexString(T.SRGBColorSpace) : '#ff5a5f', a: -0.8 }] : []),
    ruta, poneAros, lineas, color: (c) => { uC.value.set(c); ESC.pedir(); }, get radio() { return M.R; },
  };
};

/* ─── La gente de pie ─── */

/** El claro más cercano a un punto donde alguien puede quedarse de pie, sin pisar un equipo ni a `otros`. */
const claroCerca = (x, z, otros = [], aire = 0.26, p = 0) => {
  const P = contornoDe(p); const E = estorbos(p); const aca = GYM.eq.filter((q) => pisoDe(q) === p); const cerca = otros.filter((o) => (o[2] ?? 0) === p);
  const toca = (a, b) => !PLANTA.dentro(P, a, b) || PLANTA.alBorde(P, a, b) < 0.35 || E.some((F) => PLANTA.dentro(F, a, b) || PLANTA.alBorde(F, a, b) < 0.2) || cerca.some((o) => Math.hypot(o[0] - a, o[1] - b) < 0.62) || aca.some((q) => { const m = EQ.get(q.k); const [c, s] = [Math.cos(rad(q.r)), Math.sin(rad(q.r))]; const [dx, dz] = [a - q.x, b - q.z]; return Math.abs(dx * c - dz * s) < m.w / 2 + aire && Math.abs(dx * s + dz * c) < m.d / 2 + aire; });
  for (let r = 0; r < Math.hypot(GYM.ancho, GYM.fondo); r += 0.3) { const n = r ? Math.max(8, Math.round(r * 12)) : 1; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI + r; const l = [x + Math.sin(a) * r, z + Math.cos(a) * r]; if (!toca(...l)) return [...l, p]; } }
  return null;
};

/* ─── La gente de la hora pico ─── */
/*
 * En la hora pico puede haber ochenta personas a la vez, y tienen que verse todas las que dice el cartel. Las que más cerca están se
 * mueven con el cuerpo articulado; el resto son el mismo cuerpo, quieto en su pose, dibujado de a muchos.
 */
const montarGentio = (ESC) => {
  const T = window.THREE; const g = new T.Group(); ESC.esc.add(g); const moldes = {}; const hechas = new Map(); const TOPE = 96;
  /** Copia el cuerpo en una pose y deja solo los puntos que se dibujan. */
  const hornear = (k, pose) => {
    const P = (moldes[k] ??= CUERPO3D.persona(k)); P.detalle(P.mallas.length - 1); P.poner(pose(P.med)); P.g.updateMatrixWorld(true); P.huesos();
    const G = P.malla.geometry; const { bones, boneInverses } = P.malla.skeleton; const M = bones.map((b, i) => new T.Matrix4().multiplyMatrices(b.matrixWorld, boneInverses[i]).elements); const ix = G.index.array; const van = new Map(); const nx = new Uint16Array(ix.length); ix.forEach((v, i) => { if (!van.has(v)) van.set(v, van.size); nx[i] = van.get(v); });
    const n = van.size; const r = new T.BufferGeometry(); const [pos, nor] = [new Float32Array(n * 3), new Float32Array(n * 3)]; const [ap, an, si, sw] = ['position', 'normal', 'skinIndex', 'skinWeight'].map((q) => G.attributes[q]);
    for (const [v, j] of van) { const p = [ap.getX(v), ap.getY(v), ap.getZ(v)]; const q = [an.getX(v), an.getY(v), an.getZ(v)]; for (let c = 0; c < 4; c++) { const w = sw.getComponent(v, c); if (!w) continue; const e = M[si.getComponent(v, c)]; for (let f = 0; f < 3; f++) { pos[j * 3 + f] += w * (e[f] * p[0] + e[4 + f] * p[1] + e[8 + f] * p[2] + e[12 + f]); nor[j * 3 + f] += w * (e[f] * q[0] + e[4 + f] * q[1] + e[8 + f] * q[2]); } } }
    r.setAttribute('position', new T.BufferAttribute(pos, 3)); r.setAttribute('normal', new T.BufferAttribute(nor, 3)); r.setIndex(new T.BufferAttribute(nx, 1));
    for (const [a, at] of Object.entries(G.attributes)) if (!/^(position|normal|skin)/.test(a)) { const A = new at.array.constructor(n * at.itemSize); for (const [v, j] of van) for (let c = 0; c < at.itemSize; c++) A[j * at.itemSize + c] = at.array[v * at.itemSize + c]; r.setAttribute(a, new T.BufferAttribute(A, at.itemSize, at.normalized)); }
    return r;
  };
  const malla = (de, quien, pose, mueve) => { const k = CUERPO3D.hay?.(quien) ?? quien; const clave = de + '|' + k; if (!hechas.has(clave)) { const G = hornear(k, pose); const m = new T.InstancedMesh(G, moldes[k].malla.material, TOPE); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; if (mueve) m.layers.enable(1); g.add(m); hechas.set(clave, m); } return hechas.get(clave); };
  /* De pie, esperando: con los brazos sueltos o en jarra. Caminando: ocho momentos del paso de la cinta, bajados al piso. */
  const QUIETO = [(m) => ({ pel: [0, m.pie, 0], inc: 0.01, manos: par(m.hx + 0.07, m.pie + m.hs - m.brazo * 0.985, 0.05), mano: 'gancho', dorso: [1, 0, 0], pies: [[-0.1, 0, 0.02], [0.13, 0, -0.03]], punta: [0.25, 0, 1], codo: [0.2, -0.2, -1] }), (m) => ({ pel: [0.02, m.pie - 0.004, 0], inc: 0, manos: par(m.cx + 0.115, m.pie + 0.1, 0.03), mano: 'gancho', dorso: [1, 0.4, 0.2], pies: [[-0.13, 0, 0], [0.15, 0, 0.05]], punta: [0.3, 0, 1], codo: [1, 0, -0.35] })];
  const CICLO = 1.1; const camina = EQ3.cinta.gestos.find((q) => q.n === 'Caminata');
  const listas = { quietos: [], andan: [] };
  const poner = (l) => { for (const [m, lugar] of l) { const M = m.count < TOPE && lugar(); if (M) { m.setMatrixAt(m.count++, M); m.instanceMatrix.needsUpdate = true; } } }; const arriba = (y) => y + (y / altoPiso()) * ESC.sala.S.sep; const tapado = (y) => ESC.sala.S.nivel !== null && y > alturaDe(ESC.sala.S.nivel) + 0.4;
  const pinta = () => { for (const m of hechas.values()) m.count = 0; poner(listas.quietos); poner(listas.andan); for (const m of hechas.values()) m.visible = m.count > 0; ESC.pedir(); };
  return {
    /** Los que no se mueven: `{ k, x, z, mira }` de pie, o `{ q, gesto }` en un equipo. */
    quietos: (l) => {
      listas.quietos = l.map((p) => {
        if (p.q) { const G = EQ3[p.q.k].gestos[p.gesto]; const o = ESC.equipos.get(p.q.id); if (!o) return null; const L0 = G.lugar ?? [0, 0]; const L = p.corrido ? [L0[0] + p.corrido[0], L0[1] + p.corrido[1], L0[2]] : L0; return [malla(`${p.q.k}|${p.gesto}`, G.quien, (m) => G.pose(G.seguido ? 0.5 : 0, 0, m)), () => (tapado(alturaDe(o.p ?? 0)) ? null : o.mm.clone().multiply(new T.Matrix4().makeRotationY(G.mira ?? 0).setPosition(L[0], L[2] ?? 0, L[1])))]; }
        const v = p.i % 2; return [malla(`quieto|${v}`, p.k, QUIETO[v]), () => (tapado(alturaDe(p.p ?? 0)) ? null : new T.Matrix4().makeRotationY(p.mira).setPosition(p.x, arriba(alturaDe(p.p ?? 0)) + altoZona(p.p ?? 0, p.x, p.z, true), p.z))];
      }).filter(Boolean);
    },
    /** Los que van de un equipo a otro: `{ k, x, z, mira, lleva }`; `lleva` son los metros que ya caminó. */
    andan: (l) => { listas.andan = l.map((p) => { const f = Math.floor((p.lleva / CICLO) * 8) % 8; return [malla(`anda|${f}`, p.k, (m) => { const q = camina.pose(0, (f / 8) * CICLO, m); return { ...q, piezas: null }; }, true), () => (tapado(p.y ?? 0) ? null : new T.Matrix4().makeRotationY(p.mira).setPosition(p.x, arriba(p.y ?? 0) - 0.207, p.z))]; }); pinta(); },
    pinta, vaciar: () => { if (!listas.quietos.length && !listas.andan.length) return; listas.quietos = []; listas.andan = []; pinta(); },
    get cuantos() { return listas.quietos.length + listas.andan.length; },
  };
};
