/*
 * El taller: con qué se arman los equipos. Tubos de canto redondeado, almohadones con costura, discos torneados y chapas.
 * Cada equipo termina en una sola malla por parte que se mueve; el material de cada pieza viaja en el vértice.
 */
const MT = Object.fromEntries(['marco', 'panel', 'tapiz', 'cromo', 'acero', 'goma', 'hierro', 'acento', 'luz', 'pantalla', 'madera', 'uretano', 'cesped', 'cable', 'letra', 'calado', 'moleta', 'labrada', 'blanco', 'ribete'].map((k, i) => [k, i]));

const TALLER = (() => {
  const T = globalThis.THREE ?? window.THREE;
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const v3 = (a) => (Array.isArray(a) ? V(...a) : a.clone());
  const EJE = { x: V(1, 0, 0), y: V(0, 1, 0), z: V(0, 0, 1) };
  /** Una ubicación: dónde va y cuánto gira (en radianes, en orden YXZ: primero para dónde mira). */
  const en = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), V(1, 1, 1));
  /** Una ubicación con el eje Y apuntando de `a` a `b`. */
  const entre = (a, b) => { const [A, B] = [v3(a), v3(b)]; const d = B.clone().sub(A).normalize(); return new T.Matrix4().compose(A, new T.Quaternion().setFromUnitVectors(EJE.y, d), V(1, 1, 1)); };

  /** El contorno de un rectángulo de puntas redondas, en sentido antihorario. `n`: pasos por punta. */
  const contorno = (w, d, r, n = 4) => {
    const l = [];
    r = Math.min(r, w / 2 - 1e-4, d / 2 - 1e-4);
    for (const [cx, cy, a0] of [[w / 2 - r, d / 2 - r, 0], [-w / 2 + r, d / 2 - r, 1], [-w / 2 + r, -d / 2 + r, 2], [w / 2 - r, -d / 2 + r, 3]]) for (let i = 0; i <= n; i++) { const a = ((a0 + i / n) * Math.PI) / 2; l.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
    return l;
  };

  /** El camino de un tubo: las esquinas se redondean con radio `curva`. */
  const camino = (pts, curva, pasos = 6) => {
    const P = pts.map(v3);
    if (!curva || P.length < 3) return P;
    const l = [P[0]];
    for (let i = 1; i < P.length - 1; i++) {
      const [a, b, c] = [P[i - 1], P[i], P[i + 1]];
      const [u, w] = [a.clone().sub(b), c.clone().sub(b)];
      const [lu, lw] = [u.length(), w.length()];
      u.normalize(); w.normalize();
      const ang = Math.acos(Math.max(-1, Math.min(1, u.dot(w))));
      if (ang > 3.1) { l.push(b); continue; }
      const t = Math.min(curva / Math.tan(ang / 2), lu * 0.49, lw * 0.49);
      const r = t * Math.tan(ang / 2);
      const bis = u.clone().add(w).normalize();
      const cen = b.clone().addScaledVector(bis, r / Math.sin(ang / 2));
      const [d0, d1] = [b.clone().addScaledVector(u, t).sub(cen), b.clone().addScaledVector(w, t).sub(cen)];
      const giro = Math.acos(Math.max(-1, Math.min(1, d0.clone().normalize().dot(d1.clone().normalize()))));
      const eje = d0.clone().cross(d1).normalize();
      for (let k = 0; k <= pasos; k++) l.push(d0.clone().applyAxisAngle(eje, (giro * k) / pasos).add(cen));
    }
    l.push(P[P.length - 1]);
    return l;
  };

  class Forma {
    constructor() { this.p = []; this.n = []; this.u = []; this.m = []; this.i = []; }
    get cuantos() { return this.m.length; }
    v(x, y, z, a, b, c, u, w, m) { this.p.push(x, y, z); this.n.push(a, b, c); this.u.push(u, w); this.m.push(m); return this.m.length - 1; }
    cara(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
    /** Lleva a su lugar todo lo agregado desde el vértice `desde`. */
    lleva(desde, X) {
      if (!X) return this;
      const e = X.elements;
      const { p, n } = this;
      for (let k = desde; k < this.m.length; k++) {
        const j = k * 3;
        const [x, y, z, a, b, c] = [p[j], p[j + 1], p[j + 2], n[j], n[j + 1], n[j + 2]];
        p[j] = e[0] * x + e[4] * y + e[8] * z + e[12]; p[j + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; p[j + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        const [q, r, s] = [e[0] * a + e[4] * b + e[8] * c, e[1] * a + e[5] * b + e[9] * c, e[2] * a + e[6] * b + e[10] * c];
        const h = Math.hypot(q, r, s) || 1;
        n[j] = q / h; n[j + 1] = r / h; n[j + 2] = s / h;
      }
      return this;
    }
    geo() {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.p), 3));
      const n = new Int8Array(this.m.length * 4);
      for (let k = 0; k < this.m.length; k++) for (let c = 0; c < 3; c++) n[k * 4 + c] = Math.round(Math.max(-1, Math.min(1, this.n[k * 3 + c])) * 127);
      g.setAttribute('normal', new T.BufferAttribute(n, 4, true));
      g.setAttribute('uv', new T.BufferAttribute(new Float32Array(this.u), 2));
      g.setAttribute('aM', new T.BufferAttribute(new Uint8Array(this.m), 1));
      g.setIndex(this.m.length > 65535 ? new T.BufferAttribute(new Uint32Array(this.i), 1) : new T.BufferAttribute(new Uint16Array(this.i), 1));
      return g;
    }

    /** Pasa un perfil cerrado por un camino. Sin curva, las esquinas van a inglete, con su filo. */
    barrer(mat, pts, perfil, { curva = 0, up = [0, 1, 0], tapas = true, paso = 0.2, canto = 0.004, pasos = 6 } = {}) {
      const m = MT[mat];
      const P = camino(pts, curva, pasos);
      const suave = curva > 0;
      const n = perfil.length;
      const tan = []; for (let i = 0; i < P.length - 1; i++) tan.push(P[i + 1].clone().sub(P[i]).normalize());
      let U = v3(up);
      if (Math.abs(U.dot(tan[0])) > 0.94) U = Math.abs(tan[0].z) > 0.94 ? V(0, 1, 0) : V(0, 0, 1);
      U.addScaledVector(tan[0], -U.dot(tan[0])).normalize();
      const cuadros = [U.clone()];
      for (let i = 1; i < tan.length; i++) cuadros.push(cuadros[i - 1].clone().applyQuaternion(new T.Quaternion().setFromUnitVectors(tan[i - 1], tan[i])).normalize());
      let largo = 0;
      const anillo = (c, u, t, corte) => {
        const r = u.clone().cross(t);
        const b0 = this.cuantos;
        for (const q of perfil) {
          const d = r.clone().multiplyScalar(q.x).addScaledVector(u, q.y);
          const nn = r.clone().multiplyScalar(q.a).addScaledVector(u, q.b);
          const s = corte ? -d.dot(corte) / t.dot(corte) : 0;
          const o = c.clone().add(d).addScaledVector(t, s);
          this.v(o.x, o.y, o.z, nn.x, nn.y, nn.z, q.u, largo + s, m);
        }
        return b0;
      };
      const cose = (a, b) => { for (let k = 0; k < n; k++) { const j = (k + 1) % n; this.cara(a + k, a + j, b + j, b + k); } };
      let [pri, ult] = [null, null];
      let antes = null;
      for (let i = 0; i < tan.length; i++) {
        const [a, b] = [P[i], P[i + 1]];
        const L = a.distanceTo(b);
        const d = Math.max(1, Math.ceil(L / paso));
        const c0 = i > 0 ? tan[i - 1].clone().add(tan[i]).normalize() : null;
        const c1 = i < tan.length - 1 ? tan[i].clone().add(tan[i + 1]).normalize() : null;
        for (let k = suave && i > 0 ? 1 : 0; k <= d; k++) {
          const c = a.clone().lerp(b, k / d);
          const l0 = largo;
          largo += (L * k) / d;
          let [u, t] = [cuadros[i], tan[i]];
          if (suave && k === d && i < tan.length - 1) { t = c1; u = cuadros[i].clone().addScaledVector(t, -cuadros[i].dot(t)).normalize(); }
          const r = anillo(c, u, t, suave ? null : k === 0 ? c0 : k === d ? c1 : null);
          largo = l0;
          if (antes !== null && (k > 0 || suave)) cose(antes, r);
          if (pri === null) pri = [r, a, cuadros[i], tan[i]];
          if (i === tan.length - 1 && k === d) ult = [r, b, cuadros[i], tan[i]];
          antes = r;
        }
        largo += L;
        if (!suave) antes = null;
      }
      if (tapas) for (const [[r, c, u, t], s] of [[pri, -1], [ult, 1]]) {
        const b0 = this.cuantos;
        const ri = u.clone().cross(t);
        const nn = t.clone().multiplyScalar(s);
        for (const q of perfil) { const h = Math.hypot(q.x, q.y); const f = Math.max(0.1, 1 - canto / h); const o = c.clone().addScaledVector(ri, q.x * f).addScaledVector(u, q.y * f).addScaledVector(nn, canto * 0.7); this.v(o.x, o.y, o.z, nn.x, nn.y, nn.z, 9, 9, m); }
        const o = c.clone().addScaledVector(nn, canto * 0.7);
        const ce = this.v(o.x, o.y, o.z, nn.x, nn.y, nn.z, 9, 9, m);
        for (let k = 0; k < n; k++) { const j = (k + 1) % n; if (s > 0) { this.cara(r + k, r + j, b0 + j, b0 + k); this.i.push(ce, b0 + k, b0 + j); } else { this.cara(r + j, r + k, b0 + k, b0 + j); this.i.push(ce, b0 + j, b0 + k); } }
      }
      return this;
    }
    /** Un caño rectangular de canto redondeado. `w` de ancho y `h` de alto, según hacia dónde es arriba. */
    viga(mat, pts, w = 0.06, h = w, o = {}) {
      const [a, b] = [w / 2, h / 2];
      const r = o.r ?? Math.min(0.012, Math.min(w, h) * 0.24);
      const f = [];
      f.push({ x: a, y: -b + r, a: 1, b: 0, u: -b + r }, { x: a, y: b - r, a: 1, b: 0, u: b - r }, { x: a - r, y: b, a: 0, b: 1, u: -a + r }, { x: -a + r, y: b, a: 0, b: 1, u: a - r });
      f.push({ x: -a, y: b - r, a: -1, b: 0, u: -b + r }, { x: -a, y: -b + r, a: -1, b: 0, u: b - r }, { x: -a + r, y: -b, a: 0, b: -1, u: -a + r }, { x: a - r, y: -b, a: 0, b: -1, u: a - r });
      return this.barrer(mat, pts, f, { canto: Math.min(0.006, r), ...o });
    }
    /** Un caño redondo (u ovalado, con `r2`). */
    tubo(mat, pts, r = 0.02, o = {}) {
      const n = o.lados ?? 14;
      const r2 = o.r2 ?? r;
      const f = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; const [c, s] = [Math.cos(a), Math.sin(a)]; const h = Math.hypot(c / r, s / r2); return { x: c * r, y: s * r2, a: c / r / h, b: s / r2 / h, u: a }; });
      return this.barrer(mat, pts, f, { canto: Math.min(0.004, r * 0.3), ...o });
    }
    /**
     * Una pieza torneada: el perfil va de [radio, altura] desde el centro de abajo, por afuera, hasta el centro de arriba.
     * Los cantos cortos toman la normal de la cara larga de al lado: con un bisel chico alcanza para que brillen.
     */
    torno(mat, perfil, X, lados = 28) {
      const b0 = this.cuantos;
      const n = perfil.length;
      const nor = perfil.map((q, i) => {
        let [a, b] = [0, 0];
        for (const j of [i - 1, i]) { if (j < 0 || j >= n - 1) continue; const [dr, dy] = [perfil[j + 1][0] - perfil[j][0], perfil[j + 1][1] - perfil[j][1]]; const l = Math.hypot(dr, dy); const w = l * l; a += (dy / (l || 1)) * w; b += (-dr / (l || 1)) * w; }
        const h = Math.hypot(a, b) || 1;
        return [a / h, b / h];
      });
      for (let i = 0; i < n; i++) {
        const mm = MT[perfil[i][2] ?? mat];
        for (let k = 0; k <= lados; k++) { const a = (k / lados) * Math.PI * 2; const [c, s] = [Math.cos(a), Math.sin(a)]; this.v(perfil[i][0] * c, perfil[i][1], perfil[i][0] * s, nor[i][0] * c, nor[i][1], nor[i][0] * s, a, perfil[i][1], mm); }
      }
      for (let i = 0; i < n - 1; i++) for (let k = 0; k < lados; k++) {
        const [a, b, c, d] = [b0 + i * (lados + 1) + k, b0 + i * (lados + 1) + k + 1, b0 + (i + 1) * (lados + 1) + k + 1, b0 + (i + 1) * (lados + 1) + k];
        if (perfil[i][0] > 1e-6) this.i.push(a, c, b);
        if (perfil[i + 1][0] > 1e-6) this.i.push(a, d, c);
      }
      return this.lleva(b0, X);
    }
    /** Un cilindro entre dos puntos, con el canto matado. */
    eje(mat, a, b, r, { lados = 18, canto = Math.min(0.003, r * 0.25), hueco = 0 } = {}) {
      const L = v3(a).distanceTo(v3(b));
      return this.torno(mat, [[hueco, 0], [r - canto, 0], [r, canto], [r, L - canto], [r - canto, L], [hueco, L]], entre(a, b), lados);
    }
    /** Una caja de cantos redondeados. */
    bloque(mat, w, h, d, X, { r = Math.min(0.006, w * 0.3, h * 0.3, d * 0.3), div = 0.3 } = {}) {
      const m = MT[mat];
      const b0 = this.cuantos;
      const c = [w / 2, h / 2, d / 2];
      const esq = {};
      for (let e = 0; e < 3; e++) for (const s of [-1, 1]) {
        const [f, g] = [(e + 1) % 3, (e + 2) % 3];
        const [nf, ng] = [Math.max(1, Math.round((2 * c[f]) / div)), Math.max(1, Math.round((2 * c[g]) / div))];
        const base = this.cuantos;
        for (let j = 0; j <= ng; j++) for (let i = 0; i <= nf; i++) {
          const q = [0, 0, 0];
          q[e] = s * c[e]; q[f] = (i / nf * 2 - 1) * (c[f] - r); q[g] = (j / ng * 2 - 1) * (c[g] - r);
          const no = [0, 0, 0]; no[e] = s;
          // En cada cara, u es la medida horizontal y v la vertical, desde el centro.
          const [uu, vv] = e === 1 ? [q[0], q[2]] : e === 0 ? [q[2], q[1]] : [q[0], q[1]];
          const k = this.v(...q, ...no, uu, vv, m);
          if ((i === 0 || i === nf) || (j === 0 || j === ng)) esq[`${e},${s},${i === 0 ? -1 : i === nf ? 1 : 0},${j === 0 ? -1 : j === ng ? 1 : 0},${i},${j}`] = k;
        }
        for (let j = 0; j < ng; j++) for (let i = 0; i < nf; i++) { const a = base + j * (nf + 1) + i; const l = [a, a + 1, a + nf + 2, a + nf + 1]; if (s < 0) l.reverse(); this.cara(...l); }
        esq[`${e},${s}`] = { base, nf, ng };
      }
      // Los cantos: una tira entre cada par de caras vecinas, y un triángulo en cada punta.
      const borde = (e, s, f, t) => { const { base, nf, ng } = esq[`${e},${s}`]; const l = []; if (f === (e + 1) % 3) { const i = t < 0 ? 0 : nf; for (let j = 0; j <= ng; j++) l.push(base + j * (nf + 1) + i); } else { const j = t < 0 ? 0 : ng; for (let i = 0; i <= nf; i++) l.push(base + j * (nf + 1) + i); } return l; };
      const pos = (k) => V(this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2]);
      const orienta = (a, b, cc) => { const [A, B, C] = [a, b, cc].map(pos); const nn = B.clone().sub(A).cross(C.clone().sub(A)); if (nn.dot(A.clone().add(B).add(C)) >= 0) this.i.push(a, b, cc); else this.i.push(a, cc, b); };
      for (let e = 0; e < 3; e++) for (let f = e + 1; f < 3; f++) for (const s of [-1, 1]) for (const t of [-1, 1]) { const [A, B] = [borde(e, s, f, t), borde(f, t, e, s)]; for (let i = 0; i < A.length - 1; i++) { orienta(A[i], A[i + 1], B[i + 1]); orienta(A[i], B[i + 1], B[i]); } }
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
        const s = [sx, sy, sz];
        const l = [0, 1, 2].map((e) => { const { base, nf, ng } = esq[`${e},${s[e]}`]; const i = s[(e + 1) % 3] < 0 ? 0 : nf; const j = s[(e + 2) % 3] < 0 ? 0 : ng; return base + j * (nf + 1) + i; });
        orienta(...l);
      }
      return this.lleva(b0, X);
    }
    /** Un almohadón tapizado: `w` de ancho, `h` de alto (el grosor) y `d` de fondo; la cara de arriba es la que apoya. */
    cojin(mat, w, h, d, X, { r = Math.min(0.055, w * 0.3, d * 0.3), blando = Math.min(0.026, h * 0.42), panza = Math.min(0.014, h * 0.2), n = 5, cuerpo = null } = {}) {
      const m = MT[mat];
      const b0 = this.cuantos;
      const base = contorno(w, d, r, n);
      // Los lados largos se parten, para que la panza y la sombra tengan de dónde agarrarse.
      const O = [];
      base.forEach((q, i) => { const s = base[(i + 1) % base.length]; O.push(q); const L = Math.hypot(s[0] - q[0], s[1] - q[1]); const k = Math.floor(L / 0.14); for (let j = 1; j <= k; j++) O.push([q[0] + ((s[0] - q[0]) * j) / (k + 1), q[1] + ((s[1] - q[1]) * j) / (k + 1)]); });
      const N = O.length;
      const niveles = [];
      const corre = (e) => { const [fx, fz] = [(w / 2 - e) / (w / 2), (d / 2 - e) / (d / 2)]; return [fx, fz]; };
      const pon = (e, y, s = 1) => { const [fx, fz] = corre(e); niveles.push([fx * s, fz * s, y]); };
      pon(blando, -h / 2, 0.02); pon(blando, -h / 2, 0.6); pon(blando, -h / 2);
      for (const a of [0.33, 0.67, 1]) { const t = (a * Math.PI) / 2; pon(blando * (1 - Math.sin(t)), -h / 2 + blando * (1 - Math.cos(t))); }
      if (h - 2 * blando > 0.02) pon(0, 0);
      for (const a of [0, 0.33, 0.67, 1]) { const t = (a * Math.PI) / 2; pon(blando * (1 - Math.cos(t)), h / 2 - blando + blando * Math.sin(t)); }
      for (const s of [0.86, 0.66, 0.42, 0.18, 0.02]) pon(blando, h / 2 + panza * (1 - s ** 2.4), s);
      const Lv = niveles.length;
      const pt = (l, k) => { const [fx, fz, y] = niveles[l]; const q = O[(k + N) % N]; let [x, yy, z] = [q[0] * fx, y, -q[1] * fz]; if (cuerpo) [x, yy, z] = cuerpo(x, yy, z); return V(x, yy, z); };
      let per = 0;
      const largo = O.map((q, k) => { const a = per; const s = O[(k + 1) % N]; per += Math.hypot(s[0] - q[0], s[1] - q[1]); return a; });
      for (let l = 0; l < Lv; l++) for (let k = 0; k < N; k++) {
        const p = pt(l, k);
        const du = pt(l, k + 1).sub(pt(l, k - 1));
        const dv = pt(Math.min(Lv - 1, l + 1), k).sub(pt(Math.max(0, l - 1), k));
        const no = du.cross(dv).normalize();
        if (l === 0 || l === 1) no.set(0, -1, 0); if (l === Lv - 1) no.set(0, 1, 0);
        this.v(p.x, p.y, p.z, no.x, no.y, no.z, largo[k], niveles[l][2], m);
      }
      for (let l = 0; l < Lv - 1; l++) for (let k = 0; k < N; k++) { const [a, b] = [b0 + l * N + k, b0 + l * N + ((k + 1) % N)]; this.cara(a, b, b + N, a + N); }
      return this.lleva(b0, X);
    }
    /** Una chapa recortada: el contorno en el plano XY, con `g` de grosor. */
    chapa(mat, pts, g, X, { r = 0, canto = Math.min(0.003, g * 0.4), agujeros = [] } = {}) {
      const m = MT[mat];
      const b0 = this.cuantos;
      let l = pts.map((q) => [...q]);
      const area = l.reduce((a, q, i) => { const s = l[(i + 1) % l.length]; return a + q[0] * s[1] - s[0] * q[1]; }, 0);
      if (area < 0) l.reverse();
      if (r) { const P = l.map((q) => V(q[0], q[1], 0)); const o = []; P.forEach((b, i) => { const [a, c] = [P[(i + P.length - 1) % P.length], P[(i + 1) % P.length]]; const rr = Array.isArray(r) ? r[i] : r; if (!rr) { o.push([b.x, b.y]); return; } const q = camino([a.clone().lerp(b, 0.5), b, c.clone().lerp(b, 0.5)], rr, 5); for (const x of q.slice(1, -1)) o.push([x.x, x.y]); }); l = o; }
      const n = l.length;
      const nor = l.map((q, i) => { const s = l[(i + 1) % n]; const [dx, dy] = [s[0] - q[0], s[1] - q[1]]; const h = Math.hypot(dx, dy) || 1; return [dy / h, -dx / h, h]; });
      const nv = l.map((_, i) => { const [a, b] = [nor[(i + n - 1) % n], nor[i]]; const h = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1; return [(a[0] + b[0]) / h, (a[1] + b[1]) / h]; });
      const dentro = l.map((q, i) => { const c = Math.max(0.4, nv[i][0] * nor[i][0] + nv[i][1] * nor[i][1]); return [q[0] - (nv[i][0] * canto) / c, q[1] - (nv[i][1] * canto) / c]; });
      const tri = T.ShapeUtils.triangulateShape(dentro.map((q) => new T.Vector2(...q)), agujeros.map((h) => h.map((q) => new T.Vector2(...q))));
      const tapa = [...dentro, ...agujeros.flat()];
      for (const s of [1, -1]) { const b = this.cuantos; for (const q of tapa) this.v(q[0], q[1], (s * g) / 2, 0, 0, s, q[0], q[1], m); for (const t of tri) this.i.push(...(s > 0 ? [b + t[0], b + t[1], b + t[2]] : [b + t[0], b + t[2], b + t[1]])); }
      // El costado: cada lado con su cara, y el canto que lo une a la tapa.
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const filo = (k, a) => { const o = nor[(k + n - 1) % n]; const p = nor[k]; return o[0] * p[0] + o[1] * p[1] > 0.6 ? nv[k] : a; };
        const [na, nb] = [filo(i, nor[i]), filo(j, nor[i])];
        const z = g / 2 - canto;
        const q = this.cuantos;
        for (const [k, no] of [[i, na], [j, nb]]) for (const s of [1, -1]) this.v(l[k][0], l[k][1], s * z, no[0], no[1], 0, l[k][0], l[k][1], m);
        this.cara(q + 1, q + 3, q + 2, q);
        const [f, d] = [b0 + i, b0 + j];
        this.cara(q, q + 2, d, f);
        const [f2, d2] = [b0 + tapa.length + i, b0 + tapa.length + j];
        this.cara(f2, d2, q + 3, q + 1);
      }
      for (const h of agujeros) { const a = h.reduce((x, q, i) => { const s = h[(i + 1) % h.length]; return x + q[0] * s[1] - s[0] * q[1]; }, 0); const H = a > 0 ? [...h].reverse() : h; H.forEach((q, i) => { const s = H[(i + 1) % H.length]; const [dx, dy] = [s[0] - q[0], s[1] - q[1]]; const k = Math.hypot(dx, dy) || 1; const b = this.cuantos; for (const w of [q, s]) for (const z of [1, -1]) this.v(w[0], w[1], (z * g) / 2, dy / k, -dx / k, 0, 0, 0, m); this.cara(b + 1, b + 3, b + 2, b); }); }
      return this.lleva(b0, X);
    }
    /** Un rectángulo con un dibujo de la lámina de letras; mira hacia +Z. */
    letra(celda, w, h, X, mat = 'letra') {
      const b0 = this.cuantos;
      const [a, b, c, d] = LETRAS.celda(celda);
      const m = MT[mat];
      for (const [x, y, u, v] of [[-1, -1, a, b], [1, -1, c, b], [1, 1, c, d], [-1, 1, a, d]]) this.v((x * w) / 2, (y * h) / 2, 0, 0, 0, 1, u, v, m);
      this.cara(b0, b0 + 1, b0 + 2, b0 + 3);
      return this.lleva(b0, X);
    }
  }

  /*
   * La lámina de letras: una sola imagen con todos los números, marcas y pantallas. Cada equipo pide celdas por nombre;
   * se dibujan una vez, cuando se sabe el nombre y el color del gimnasio.
   */
  const LETRAS = (() => {
    const lado = 2048;
    const G = 32; // 64 × 64 casilleros de 32 px
    const mapa = new Map();
    let [x, y, alto] = [0, 0, 0];
    const pedidos = [];
    const reserva = (k, w, h, dibuja) => {
      if (x + w > 64) { x = 0; y += alto; alto = 0; }
      mapa.set(k, [x, y, w, h]);
      pedidos.push([k, dibuja]);
      x += w;
      alto = Math.max(alto, h);
      if (y + alto > 64) throw new Error('no entra ' + k);
    };
    const celda = (k) => { const q = mapa.get(k); if (!q) throw new Error('falta la letra ' + k); const e = 0.02; return [(q[0] + e) / 64, 1 - (q[1] + q[3] - e) / 64, (q[0] + q[2] - e) / 64, 1 - (q[1] + e) / 64]; };
    const dibujar = (c, datos) => { c.width = c.height = lado; const g = c.getContext('2d'); g.clearRect(0, 0, lado, lado); for (const [k, f] of pedidos) { const q = mapa.get(k); g.save(); g.beginPath(); g.rect(q[0] * G, q[1] * G, q[2] * G, q[3] * G); g.clip(); g.translate(q[0] * G, q[1] * G); f(g, q[2] * G, q[3] * G, datos); g.restore(); } return c; };
    return { reserva, celda, dibujar, mapa, lado };
  })();

  return { V, v3, en, entre, EJE, Forma, contorno, camino, LETRAS };
})();
