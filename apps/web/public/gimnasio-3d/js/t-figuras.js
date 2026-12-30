/* Las figuras listas para dibujar: una geometría por parte, con su sombra propia horneada. Se arman una vez y se comparten. */
const FIGURA = (() => {
  const T = window.THREE; const guarda = new Map();
  const deB64 = (s) => { const b = atob(s); const r = new Uint8Array(b.length); for (let i = 0; i < r.length; i++) r[i] = b.charCodeAt(i); return r; };
  const conSombra = (g, a) => { const n = g.attributes.position.count; g.setAttribute('aA', new T.BufferAttribute(a && a.length === n ? a : new Uint8Array(n).fill(255), 1, true)); return g; };
  /** Junta los vértices de todas las partes y devuelve el equipo entero, en reposo. Con una sola parte, es esa. */
  const unir = (partes) => {
    const l = Object.entries(partes); if (l.length < 2) return l[0]?.[1] ?? null; const N = l.reduce((a, [, g]) => a + g.attributes.position.count, 0); const at = {};
    for (const [k, a0] of Object.entries(l[0][1].attributes)) { const A = new a0.array.constructor(N * a0.itemSize); let o = 0; for (const [, g] of l) { A.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } at[k] = new T.BufferAttribute(A, a0.itemSize, a0.normalized); }
    const Ix = N > 65535 ? Uint32Array : Uint16Array; const I = new Ix(l.reduce((a, [, g]) => a + g.index.count, 0)); let [v, i] = [0, 0]; const conVertices = (ix, rango) => { const g = new T.BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setIndex(new T.BufferAttribute(ix, 1)); g.userData.rango = rango; return g; };
    for (const [n, g] of l) { const x = g.index.array; const c = g.attributes.position.count; const p = new Ix(x.length); for (let j = 0; j < x.length; j++) p[j] = I[i + j] = x[j] + v; partes[n] = conVertices(p, [v, v + c]); v += c; i += x.length; g.dispose(); }
    return conVertices(I, [0, N]);
  };
  /** Un equipo: sus partes, su definición y la mancha de sombra que deja en el piso. */
  const de = (k) => {
    if (guarda.has(k)) return guarda.get(k);
    const D = EQ3[k]; const p = new Equipo(k); D.arma(p);
    const partes = {}; const S = window.SOMBRAS?.[k];
    for (const [n, f] of Object.entries(p.partes)) if (f.cuantos) partes[n] = conSombra(f.geo(), S?.[n] && deB64(S[n]));
    const todo = unir(partes); const r = { k, D, partes, todo, dato: p.dato, tri: Object.values(partes).reduce((a, g) => a + g.index.count / 3, 0) }; guarda.set(k, r); return r;
  };
  const cosa = (n) => { const c = 'cosa:' + n; if (!guarda.has(c)) guarda.set(c, conSombra(UTIL.de(n).geo(), window.SOMBRAS?.[c] && deB64(window.SOMBRAS[c].fijo))); return guarda.get(c); };

  /** El tamaño del detalle que pierde cada versión de lejos, en metros. Se usa cuando un punto de la pantalla ya mide más que eso. */
  const CELDAS = [0, 0.012, 0.024, 0.05];
  /**
   * La misma figura para verla de lejos: comparte los vértices y solo cambia el índice. Junta los que caen en la misma celda,
   * miran para el mismo lado y son del mismo material; los triángulos que quedan sin superficie (biseles, bulones) se van. Las letras, las luces y los
   * filos de color no se tocan: de lejos es lo que más se nota; los almohadones y los discos pierden menos que lo demás.
   * El último nivel, el del reflejo del piso, no hace esas diferencias: ahí se ve todo borroso.
   */
  const ENTERO = new Set([MT.letra, MT.pantalla, MT.luz, MT.acento, MT.blanco]); const FINO = new Set([MT.tapiz, MT.goma, MT.uretano, MT.hierro]);
  let tabla = new Int32Array(0); let claves = new Float64Array(0);
  const lejana = (g, nivel) => {
    const l = (g.userData.lejos ??= [g]); if (l[nivel]) return l[nivel];
    const p = g.attributes.position.array; const no = g.attributes.normal.array; const aM = g.attributes.aM.array; const n = aM.length; const de = new Uint32Array(n); const lugar = new Float64Array(n);
    let H = 1024; while (H < n * 2) H *= 2; if (tabla.length < H) { tabla = new Int32Array(H); claves = new Float64Array(H); } tabla.fill(-1, 0, H); const entero = []; const fino = []; for (let m = 0; m < 64; m++) { entero[m] = nivel < 3 ? ENTERO.has(m) : m === MT.luz || m === MT.letra || m === MT.pantalla; fino[m] = nivel < 3 && FINO.has(m); }
    const [v0, v1] = g.userData.rango ?? [0, n]; for (let i = v0; i < v1; i++) {
      const m = aM[i]; if (entero[m]) { de[i] = i; lugar[i] = -i - 1; continue; } const c = (fino[m] ? 2.5 : 1) / CELDAS[nivel]; const j = i * 3; const e = i * 4;
      const x = Math.abs(no[e]); const y = Math.abs(no[e + 1]); const z = Math.abs(no[e + 2]); const cara = x > y && x > z ? (no[e] > 0 ? 0 : 1) : y > z ? (no[e + 1] > 0 ? 2 : 3) : no[e + 2] > 0 ? 4 : 5; const a = Math.round(p[j] * c) + 1024; const b = Math.round(p[j + 1] * c) + 1024; const d = Math.round(p[j + 2] * c) + 1024;
      lugar[i] = ((a * 2048 + b) * 2048 + d) * 2 + (fino[m] ? 1 : 0); const k = lugar[i] * 128 + m * 6 + cara; let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(d, 83492791) ^ Math.imul(m * 6 + cara, 2654435761)) & (H - 1); while (tabla[h] !== -1 && claves[h] !== k) h = (h + 1) & (H - 1); if (tabla[h] === -1) { tabla[h] = i; claves[h] = k; } de[i] = tabla[h];
    }
    const v = g.index.array; const s = new v.constructor(v.length); let m = 0; for (let i = 0; i < v.length; i += 3) { const a = v[i]; const b = v[i + 1]; const d = v[i + 2]; if (lugar[a] !== lugar[b] && lugar[b] !== lugar[d] && lugar[a] !== lugar[d]) { s[m++] = de[a]; s[m++] = de[b]; s[m++] = de[d]; } }
    const q = new T.BufferGeometry(); for (const a in g.attributes) q.setAttribute(a, g.attributes[a]); q.setIndex(new T.BufferAttribute(s.slice(0, m), 1)); return (l[nivel] = q);
  };
  return { de, cosa, lejana, CELDAS };
})();
