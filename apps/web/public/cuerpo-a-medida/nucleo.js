/* El cuerpo a medida, en el navegador. Es la misma cuenta que atlas_medida.py: hueso, músculo y grasa por separado, y la cinta que manda.
   Acá no hay nada de pantalla: recibe números y devuelve puntos. Unidades: metros, salvo las medidas (cm) y los pliegues (mm). */
const NUCLEO = (() => {
  const sua = (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
  const lim = (v, a, b) => (v < a ? a : v > b ? b : v);
  const tabla = (X, Y) => (x) => { if (x <= X[0]) return Y[0]; for (let i = 1; i < X.length; i++) if (x <= X[i]) return Y[i - 1] + ((x - X[i - 1]) / (X[i] - X[i - 1])) * (Y[i] - Y[i - 1]); return Y.at(-1); };
  /* ── Armazón: los números son los de armazon.py ── */
  /* El de él. Cada cuerpo puede traer el suyo en F.arm (el de ella lo trae). Los anchos del esqueleto no salen de una tabla: se miden en el esqueleto (ver `referencias`). */
  const ARM = { z: [.44, .48, .52, .56, .60, .64, .66, .68, .70, .72, .76, .78, .80, .82, .85], x0: [.132, .123, .120, .113, .1035, .097, .094, .093, .0945, .0955, .0955, .097, .102, .108, .112], an: [.020, .018, .018, .018, .018, .016, .016, .014, .010, .012, .024, .030, .032, .032, .032], zy: [.44, .50, .56, .62, .70, .76, .80, .84], yc: [-.018, -.010, -.005, -.015, -.015, -.012, 0, .008], hombro: .110, cadera: .046 };
  let U = null;   // el cuerpo en uso: su armazón (U.arm) y dónde se mide cada ancho en su esqueleto (U.ref)
  const usar = (D) => (U = D);
  /* Lo que mide cada hueso en el cuerpo base y en un adulto promedio, en fracción de la talla. Los puntos son los del antropometrista (ISAK).
     Promedio: ANSUR II (Natick/TR-15/007), 4.082 hombres y 1.986 mujeres. La rodilla y el codo, del Phantom de Ross y Wilson (9,52 y 6,48 cm en 170,18; suman los 98,88 de Kerr).
     La muñeca sale del perímetro de muñeca de ANSUR (17,59 y 15,48 cm), no de un diámetro medido. Sin medir, las piernas quedan más largas que ese promedio (fémur + tibia: .5046 de la talla contra .4715): el cuerpo base las trae largas (.5124)
     y se eligió no acortarlas del todo. Es una elección estética, no un dato: si se miden fémur y tibia, van los medidos. */
  const LARGO = { h: { femur: [.2506, .2600, .2464], tibia: [.2618, .2446, .2251], pie: [.1422, .1544, .1544], humero: [.1675, .1909, .1909], antebrazo: [.1460, .1525, .1525], mano: [.0920, .1101, .1101] }, m: { femur: [.2504, .2600, .2503], tibia: [.2631, .2470, .2303], pie: [.1341, .1512, .1512], humero: [.1643, .1911, .1911], antebrazo: [.1283, .1482, .1482], mano: [.0958, .1112, .1112] } };   // ella: sus brazos y sus pies son cortos (figura de lámina); sin medir van al promedio
  /* Diámetros: [lo que mide el calibre en el cuerpo base, el promedio]. El cuerpo de ella tiene las articulaciones finas: su base sale de comparar su malla con la de él
     en cada articulación (rodilla × .825, codo × .853, tobillo × .91, muñeca × .96). Sin medir, se llevan al promedio. */
  const DIAM = { h: { rodilla: [.0559, .0559], codo: [.0381, .0381], tobillo: [.0426, .0426], muneca: [.0320, .0320] }, m: { rodilla: [.0461, .0559], codo: [.0325, .0381], tobillo: [.0388, .0411], muneca: [.0307, .0305] } };
  const SECO = { h: { rodilla: 1.12, tobillo: 1.12, codo: .90, muneca: 1.15 }, m: { rodilla: 1.03, tobillo: 1.115, codo: .93, muneca: 1.19 } };   // el esqueleto libre trae finas la rodilla, el tobillo y la muñeca, y grueso el codo. Solo toca el hueso: lo deja 3 a 8 mm más angosto que el calibre, que apoya sobre la piel
  const RADIO = { rodilla: [.0227, .030], codo: [.0190, .024], tobillo: [.0170, .020], muneca: [.0130, .019] };   // medio ancho del hueso, y hasta dónde llega el cambio a lo largo
  /* Lo que hay entre el hueso y las dos puntas del calibre cuando apoya (fracción de la talla): piel y lo que no se termina de apretar. El panel dice lo que marcaría el calibre; el hueso se dibuja esto más angosto.
     Son valores elegidos, no medidos: con ellos el esqueleto de una persona promedio da cerca de los promedios publicados. */
  const CUBRE = { hombros: .0040, torax: .0115, torax_fondo: .0045, pelvis: .0060, caderas: .0098, clavicula: 0 };
  const TROCANTER = { m: .178 };   // de trocánter a trocánter, sobre el hueso. El esqueleto de base de ella los traía casi 3 cm más juntos: quedaban más adentro que las crestas
  /** Cuánto acompaña un hueso al trocánter cuando se corre: nada en la rodilla, todo en el trocánter, y se apaga hacia las crestas. Con el signo del lado. */
  const cadera = (x, z) => { const X = Math.abs(x); return z < .315 || z > .605 ? 0 : (x < 0 ? -1 : 1) * Math.min(1, (z - .315) / .215) * sua((.605 - z) / .07) * sua(X / (.008 + .037 * sua((z - .45) / .06))); };
  /** Lo que se corre un punto en reposo (fracción de la talla): los coeficientes de cada hueso no dependen de la persona, así que se calculan una vez. */
  function coefArmazon(p, n, b) {
    const { X0, AN, YC, HOMBRO, CADERA, PASO } = U.arm, c = new Float32Array(n * 6); // por hombros, por tórax, por pelvis (ancho) · fondo del tórax, fondo de la pelvis · caderas (cada pierna hacia afuera)
    for (let i = 0; i < n; i++) {
      const x = p[i * 3], X = Math.abs(x), y = p[i * 3 + 1], z = p[i * 3 + 2], s = x < 0 ? -1 : 1;
      const A = Math.max(sua((X - X0(z)) / AN(z) + .5) * sua((.875 - z) / .02), b ? b[i] * sua((.80 - z) / .04) : 0), wP = 1 - sua((z - PASO[0]) / PASO[1]), wS = sua((z - .765) / .04), wR = lim(1 - wP - wS, 0, 1), L = sua((.50 - z) / .06), cu = sua((.885 - z) / .045), dy = y - YC(z);
      c[i * 6] = s * ((1 - A) * (1 - L) * X * wS * cu + A * HOMBRO); c[i * 6 + 1] = s * (1 - A) * (1 - L) * X * wR * cu; c[i * 6 + 2] = s * (1 - A) * ((1 - L) * X * wP * cu + L * CADERA * sua(X / .012)); c[i * 6 + 5] = s * (1 - A) * sua((.605 - z) / .07) * sua(X / (.008 + .037 * sua((z - .45) / .06)));
      c[i * 6 + 3] = dy * (1 - wP) * sua((.86 - z) / .05) * (1 - A); c[i * 6 + 4] = dy * wP * (1 - L) * (1 - A);
    }
    return c;
  }
  /** El músculo que se achica se apoya en el hueso y no lo atraviesa. `c`: lo que hay hasta el hueso. */
  const freno = (w, c) => { if (w >= 0) return w; const q = (w + c) / .001; return q > 12 ? w : Math.min(0, -c + .001 * Math.log1p(Math.exp(q))); };
  /** `cad`: la pelvis a la altura del trocánter. Si nadie midió las crestas es la misma cuenta; si las midieron, la sigue ajustando la cinta de la cadera.
      Si se midió de trocánter a trocánter, el fémur dibujado queda en esa medida: una parte la hace la pierna entera (r[5], hueso y piel) y el resto el hueso solo (r[6], ver `cadera`). */
  const escalas = (h) => { const cad = h.cad ?? h.pelvis, q = U.ref.caderas, r = [h.hombros - 1, h.torax - 1, h.pelvis - 1, (h.torax_fondo ?? h.torax) - 1, .8 * (cad - 1), .085 * (cad - h.pelvis)]; r[6] = 0; if (h.caderas) { const falta = -h.caderas / 2 - q.p[0] - q.c[0] * r[0] - q.c[1] * r[1] - q.c[2] * r[2]; r[5] = lim(.38 * falta / q.c[5], -.02, .02); r[6] = lim((falta - r[5] * q.c[5]) / q.q, -.035, .035); } return r; };
  /** Dónde se mide cada ancho en el esqueleto (lado derecho): el punto más salido de cada hueso, con lo que lo mueve cada parte del armazón. Así el panel dice lo que queda
      dibujado, y lo que se carga se dibuja con esa medida. El tórax, a la altura de su costilla más ancha (ahí van las dos ramas del calibre); el fondo, de las costillas de adelante a las espinosas. */
  function referencias(D) {
    const pt = (i) => ({ i, p: [D.hp[i * 3], D.hp[i * 3 + 1], D.hp[i * 3 + 2]], c: Array.from(D.ch.subarray(i * 6, i * 6 + 6)), q: D.qh[i] }), de = (nom, vale = () => true, k = 0, s = -1) => { let m = -1, r = -9; for (const q of D.F.huesos) if (q.n === nom) for (let i = q.v[0]; i < q.v[0] + q.v[1]; i++) { const v = s * D.hp[i * 3 + k]; if (v > r && vale(D.hp[i * 3 + 2])) { r = v; m = i; } } return pt(m); };
    const torax = de('rib'), aca = (z) => Math.abs(z - torax.p[2]) < .012, cl = D.F.huesos.find((q) => q.n === 'clavicle'); let a = null, b = null; for (let i = cl.v[0]; i < cl.v[0] + cl.v[1]; i++) { const p = [D.hp[i * 3], D.hp[i * 3 + 1], D.hp[i * 3 + 2]]; if (!a || p[0] > a[0]) a = p; if (!b || p[0] < b[0]) b = p; }
    return { hombros: de('scapula'), torax, pelvis: de('hip bone'), caderas: de('femur', (z) => z > .45), frente: de('rib', aca, 1, -1), atras: de('vertebra', aca, 1, 1), clavicula: Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) };
  }
  /** Los anchos del esqueleto dibujado con el armazón `hueso`, en fracción de la talla (el hueso, sin lo que suma el calibre). */
  function anchos(D, hueso) {
    usar(D); const h = escalas(hueso), R = D.ref, x = (q) => -2 * (q.p[0] + q.c[0] * h[0] + q.c[1] * h[1] + q.c[2] * h[2] + q.c[5] * h[5] + q.q * h[6]), y = (q) => q.p[1] + q.c[3] * h[3] + q.c[4] * h[4];
    return { hombros: x(R.hombros), torax: x(R.torax), torax_fondo: y(R.atras) - y(R.frente), pelvis: x(R.pelvis), caderas: x(R.caderas), clavicula: R.clavicula * (1 + .9 * (hueso.hombros - 1)) };
  }
  /** Lo que se estima cuando nadie midió nada: sirve de centro para las perillas. */
  function estimado(D) { const s = D.F.sexo, r = anchos(D, { hombros: 1, torax: 1, pelvis: 1 }); for (const q in r) r[q] += CUBRE[q]; for (const [k, v] of Object.entries(LARGO[s])) r[k] = v[1]; for (const [k, v] of Object.entries(DIAM[s])) r[k] = v[1]; return r; }

  /* ── Largos y diámetros: cada hueso crece en la caña y las puntas viajan enteras; lo que está más allá se corre entero ──
     Hueso, músculo y piel pasan por la misma cuenta, así ninguna inserción se despega. La talla no cambia: si las piernas crecen, el tronco cede. */
  const rampa = (t, a, b) => { const u = lim((t - a) / (b - a), 0, 1), s = .25; return (u < s ? u * u / 2 / s : u < 1 - s ? u - s / 2 : 1 - s - (1 - u) ** 2 / 2 / s) / (1 - s); };
  function ejes(a) { const q = {}; for (const [k, i, j] of [['femur', 'cadera', 'rodilla'], ['tibia', 'rodilla', 'tobillo'], ['humero', 'hombro', 'codo'], ['antebrazo', 'codo', 'muneca'], ['mano', 'muneca', 'punta_mano']]) { const d = a[j].map((v, m) => v - a[i][m]), L = Math.hypot(...d); q[k] = { o: a[i], d: d.map((v) => v / L), L }; } return q; }
  /** Cuánto se corre cada punto (fracción de la talla). `br`: cuánto es de brazo. `l`: lo que crece cada hueso; `k`: por cuánto se multiplica cada diámetro. */
  function desvio(art, P, n, br, l, k) {
    const r = new Float32Array(n * 3), E = ejes(art), sube = -(E.femur.d[2] * (l.femur ?? 0) + E.tibia.d[2] * (l.tibia ?? 0)), alto = (z) => 1 - rampa(z, .585, .865), up = sube * alto(art.hombro[2]), Lp = art.talon[1] - art.punta_pie[1], yT = art.tobillo[1], arts = Object.entries(RADIO).filter(([q]) => k[q] && Math.abs(k[q] - 1) > 1e-4).map(([q, [rb, s]]) => { const [u, v] = { rodilla: ['femur', 'tibia'], tobillo: ['tibia', 'tibia'], codo: ['humero', 'antebrazo'], muneca: ['antebrazo', 'mano'] }[q], d = E[u].d.map((w, j) => w + E[v].d[j]), m = Math.hypot(...d); return { c: art[q], d: d.map((w) => w / m), rb, s, f: k[q] - 1, brazo: q === 'codo' || q === 'muneca' }; });
    for (let i = 0; i < n; i++) {
      const s = P[i * 3] > 0 ? -1 : 1, x = s * P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], b = br[i]; let u = 0, v = 0, w = 0; const t = (e) => ((x - e.o[0]) * e.d[0] + (y - e.o[1]) * e.d[1] + (z - e.o[2]) * e.d[2]) / e.L, mas = (e, f) => { u += e.d[0] * f; v += e.d[1] * f; w += e.d[2] * f; };
      if (b < 1) { const p = 1 - b; w += p * sube * alto(z); if (z < .56) { if (l.femur) mas(E.femur, p * l.femur * rampa(t(E.femur), .22, .88)); if (l.tibia) mas(E.tibia, p * l.tibia * rampa(t(E.tibia), .12, .86)); if (l.pie) v += p * l.pie * (y - yT) / Lp * sua((.066 - z) / .028); } }
      if (b > 0) { w += b * up; if (l.humero) mas(E.humero, b * l.humero * rampa(t(E.humero), .18, .90)); if (l.antebrazo) mas(E.antebrazo, b * l.antebrazo * rampa(t(E.antebrazo), .12, .90)); if (l.mano) mas(E.mano, b * l.mano * lim(t(E.mano), 0, 1.1)); }
      for (const a of arts) { const p = a.brazo ? b : 1 - b; if (p <= 0) continue; const dx = x - a.c[0], dy = y - a.c[1], dz = z - a.c[2], h = dx * a.d[0] + dy * a.d[1] + dz * a.d[2]; if (Math.abs(h) > 3 * a.s) continue; const rx = dx - h * a.d[0], ry = dy - h * a.d[1], rz = dz - h * a.d[2], R = Math.hypot(rx, ry, rz) || 1e-9; if (R > .075) continue; const q = p * a.f * Math.min(1, a.rb / R) * Math.exp(-((h / a.s) ** 2)); u += rx * q; v += ry * q; w += rz * q; }
      r[i * 3] = s * u; r[i * 3 + 1] = v; r[i * 3 + 2] = w;
    }
    return r;
  }
  /** El brazo entero (hueso, músculo y piel) gira hacia afuera alrededor del hombro. `d`: los corrimientos ya calculados; vuelve una copia con el giro sumado. */
  function abrirBrazo(art, P, n, br, d, l, k, abre) {
    if (!(abre > 0)) return d; const J = art.hombro, dj = desvio(art, J, 1, [1], l, k), jx = J[0] + dj[0], jz = J[2] + dj[2], r = Float32Array.from(d);
    for (let i = 0; i < n; i++) { const b = br[i]; if (!(b > 0)) continue; const s = P[i * 3] > 0 ? -1 : 1, x = s * (P[i * 3] + d[i * 3]) - jx, z = P[i * 3 + 2] + d[i * 3 + 2] - jz, co = Math.cos(abre * b), se = Math.sin(abre * b); r[i * 3] += s * (x * co + z * se - x); r[i * 3 + 2] += z * co - x * se - z; }
    return r;
  }
  /** Deja en D los corrimientos de este esqueleto y la altura de cada cinta. Se rehace solo si cambió algún hueso. Los de los músculos y los huesos se calculan recién cuando hay que dibujarlos. */
  function desviar(D, h) {
    const l = h.l ?? {}, k = h.k ?? {}, abre = h.abre ?? 0, fijo = JSON.stringify([l, k]), key = fijo + abre; if (D.des?.key === key) return D.des; const { art } = D.F, E = ejes(art), kh = Object.fromEntries(Object.entries(SECO[D.F.sexo] ?? SECO.h).map(([q, v]) => [q, v * (k[q] ?? 1)]));
    const recto = D.recto?.key === fijo ? D.recto : (D.recto = { key: fijo }), de = (q, P, n, br, kk) => abrirBrazo(art, P, n, br, (recto[q] ??= desvio(art, P, n, br, l, kk)), l, k, abre); let m = null, hu = null;
    const des = { key, p: de('p', D.p, D.n, D.br, k), s: de('s', D.psua, D.n, D.br, k), get m() { return (m ??= de('m', D.mp, D.mp.length / 3, D.ba, k)); }, get h() { return (hu ??= de('h', D.hp, D.hp.length / 3, D.bh, kh)); }, alt: {} };
    for (const s of SITIOS) { const z = D.F.alt[s], e = { brazo: E.humero, antebrazo: E.antebrazo, muslo: E.femur, pantorrilla: E.tibia }[s], q = e ? (z - e.o[2]) / e.d[2] : 0, P = e ? e.o.map((v, j) => v + e.d[j] * q) : [-.03, 0, z], b = [BRAZO.has(s) ? 1 : 0]; des.alt[s] = z + abrirBrazo(art, P, 1, b, desvio(art, P, 1, b, l, k), l, k, abre)[2]; }
    return (D.des = des);
  }
  /** Cuánto hay que abrir los brazos para que no se metan en el costado (radianes). Mira de mitad del brazo para abajo: cerca de la axila el contacto es normal. */
  const ABRE = { tope: .15, aire: .004, z: [.66, .635, .61, .585, .56, .53, .50, .47] };
  function separar(D, est, hueso, H) {
    if (!D.lado) { const l = []; for (let i = 0; i < D.ed.length; i += 2) { const a = D.ed[i], b = D.ed[i + 1], z = D.p[a * 3 + 2]; if (z < .40 || z > .73) continue; const w = Math.min(D.br[a], D.br[b]), W = Math.max(D.br[a], D.br[b]); if (w > .8) l.push(a, b, 1); else if (W < .2 && D.nn[a * 3] < -.3) l.push(a, b, 0); } D.lado = Uint16Array.from(l); D.ladoI = Uint16Array.from(new Set(l.filter((_, i) => i % 3 < 2))); }
    const abre = hueso.abre ?? 0, zh = punto(D, { hueso, H }, D.F.art.hombro, 1)[2], S = (D.Sl ??= {}); let r = 0;
    for (const e of est) { cuerpo(D, e, hueso, H, D.ladoI, S); const V = S.P; for (const zk of ABRE.z) { const z = zk * H, br = [], tr = []; for (let i = 0; i < D.lado.length; i += 3) { const a = D.lado[i] * 3, b = D.lado[i + 1] * 3, za = V[a + 2] - z, zb = V[b + 2] - z; if (za * zb > 0 || za === zb) continue; const q = za / (za - zb); (D.lado[i + 2] ? br : tr).push([V[a] + q * (V[b] - V[a]), V[a + 1] + q * (V[b + 1] - V[a + 1])]); }
      if (br.length < 3 || tr.length < 3) continue; let peor = -9; for (const [x, y] of br) { let m = 9; for (const [u, v] of tr) if (Math.abs(v - y) < .010 && u < m) m = u; if (m < 9 && x - m > peor) peor = x - m; } if (peor > -9) r = Math.max(r, abre + (peor + ABRE.aire) / (zh - z)); } }
    return Math.min(r, ABRE.tope);
  }
  /** Dónde queda un punto del cuerpo en reposo (fracción de la talla) en esta persona, en metros. `b`: 1 si es del brazo. */
  function punto(D, A, p, b = 0) { usar(D); const l = A.hueso.l ?? {}, k = A.hueso.k ?? {}, d = abrirBrazo(D.F.art, p, 1, [b], desvio(D.F.art, p, 1, [b], l, k), l, k, A.hueso.abre ?? 0), c = coefArmazon(p, 1, [b]), h = escalas(A.hueso); return [(p[0] + c[0] * h[0] + c[1] * h[1] + c[2] * h[2] + c[5] * h[5] + d[0]) * A.H, (p[1] + c[3] * h[3] + c[4] * h[4] + d[1]) * A.H, (p[2] + d[2]) * A.H]; }
  const alturaDe = (D, s) => D.des?.alt[s] ?? D.F.alt[s];
  /** Lo que mide cada hueso de una persona ya ajustada, en cm. `medido`: lo cargó alguien; si no, es una estimación. */
  function huesos(D, A) {
    const c = A.H * 100, h = A.hueso, L = LARGO[A.sexo], K = DIAM[A.sexo], r = {}, an = anchos(D, h); for (const q in L) r[q] = (L[q][0] + (h.l?.[q] ?? 0)) * c; for (const q in an) r[q] = (an[q] + CUBRE[q]) * c;
    for (const q in K) r[q] = K[q][0] * (h.k?.[q] ?? 1) * c; return Object.fromEntries(Object.entries(r).map(([q, v]) => [q, { v, medido: A.medido[q] > 0 || (q === 'clavicula' && A.medido.hombros > 0) || (q === 'hombros' && A.medido.clavicula > 0) }]));
  }

  /* ── Lectura del archivo ── */
  async function abrir(b64) {
    const s = atob(b64), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    const q = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const nj = new DataView(q).getUint32(0, true), F = JSON.parse(new TextDecoder().decode(new Uint8Array(q, 4, nj))), base = 4 + nj + ((4 - (nj % 4)) % 4), T = { u1: Uint8Array, i1: Int8Array, u2: Uint16Array, i2: Int16Array };
    const crudo = (k) => { const [o, n, t] = F.ind[k]; return new T[t](q, base + o, n); }, num = (k) => { const a = crudo(k), e = F.ind[k][3], r = new Float32Array(a.length); for (let i = 0; i < r.length; i++) r[i] = a[i] * e; return r; };
    return armar(F, crudo, num);
  }
  function armar(F, crudo, num) {
    const n = F.n, nm = F.nm, D = { F, n, nm, p: num('p'), f: crudo('f'), nn: num('n'), br: num('br'), fr: num('fr'), rs: num('rs'), rel: num('rel'), pc: num('pc'), c: num('c'), mt: num('mt'), mb: num('mb'), wi: crudo('wi'), wv: num('wv'), g: {}, e: ['v0', 'v1', 'a0', 'a1', 'co'].map((k) => num('e_' + k)) };
    { const a = F.arm ?? ARM; D.arm = { X0: tabla(a.z, a.x0), AN: tabla(a.z, a.an), YC: tabla(a.zy, a.yc), HOMBRO: a.hombro, CADERA: a.cadera, PASO: a.paso ?? [.595, .06] /* dónde empieza y cuánto dura el paso de la pelvis al tórax */ }; usar(D); } if (F.ind.ma) D.ma = num('ma'); if (F.ind.ao) D.ao = num('ao'); if (F.ind.li) D.li = num('li'); if (F.ind.fi) D.fi = num('fi'); if (D.ma) { D.gm = new Float32Array(n); for (let i = 0; i < n; i++) D.gm[i] = Math.hypot(D.ma[i * 3], D.ma[i * 3 + 1], D.ma[i * 3 + 2]); }   // la mama: cuánto aparta la piel de la pared (solo en ella)
    D.kw = D.wi.length / n; for (const k of F.campos) D.g[k] = num('g_' + k); for (let i = 0; i < D.wv.length; i++) D.wv[i] *= F.tope[D.wi[i]];
    if (F.ind.ui) { D.ui = crudo('ui'); D.uv = num('uv'); D.ku = D.ui.length / n; for (let i = 0; i < D.uv.length; i++) D.uv[i] *= F.tope2[D.ui[i]]; }   // cuando un músculo se achica, la piel de afuera cede pareja: la grasa rellena los huecos y ningún hueso queda marcado como un escalón
    // los nombres de este archivo van con el signo de la mitad derecha (x negativa). Lo mismo para las piezas y los huesos
    Object.assign(D, { mp: num('mp'), mf: crudo('mf'), mn: num('mn'), mT: num('mt_'), me: num('me'), mc: num('mc'), mw: num('mw'), ba: num('ba'), hp: num('hp'), hf: crudo('hf'), he: num('he'), hn: num('hn') });
    D.bh = new Float32Array(D.hp.length / 3); for (const q of F.huesos) if (['humerus', 'radius', 'ulna', 'mano'].includes(q.n)) D.bh.fill(1, q.v[0], q.v[0] + q.v[1]);
    { /* qh y qm: cuánto acompañan al trocánter cada hueso y cada músculo (el músculo, según qué tan pegado esté al hueso: mq, de acomodar.cjs) */
      const nh = D.hp.length / 3, m = D.mp.length / 3, mq = F.ind.mq ? num('mq') : new Float32Array(m), pone = () => { D.qh = new Float32Array(nh); for (let i = 0; i < nh; i++) if (!D.bh[i]) D.qh[i] = cadera(D.hp[i * 3], D.hp[i * 3 + 2]); D.qm = new Float32Array(m); for (let i = 0; i < m; i++) D.qm[i] = (1 - D.ba[i]) * mq[i] * cadera(D.mp[i * 3], D.mp[i * 3 + 2]); }; pone();
      const va = TROCANTER[F.sexo]; if (va && F.ind.mq) { let x = 0; for (const q of F.huesos) if (q.n === 'femur') for (let i = q.v[0]; i < q.v[0] + q.v[1]; i++) if (D.hp[i * 3 + 2] > .45) x = Math.min(x, D.hp[i * 3]); const r = va / 2 + x;   // lo que falta de cada lado
        if (r > 0) { for (let i = 0; i < nh; i++) D.hp[i * 3] += r * D.qh[i]; for (let i = 0; i < m; i++) { const k = (1 - D.ba[i]) * cadera(D.mp[i * 3], D.mp[i * 3 + 2]); D.mc[i] = Math.max(.0012, D.mc[i] - r * Math.max(0, (k - D.qm[i]) * D.mn[i * 3])); D.mp[i * 3] += r * D.qm[i]; } for (let i = 0; i < n; i++) if (D.br[i] < .5) D.c[i] = Math.max(.0012, D.c[i] - r * Math.max(0, cadera(D.p[i * 3], D.p[i * 3 + 2]) * D.nn[i * 3])); pone(); } } }
    D.cp = coefArmazon(D.p, n, D.br); D.cm = coefArmazon(D.mp, D.mp.length / 3, D.ba); D.ch = coefArmazon(D.hp, D.hp.length / 3, D.bh); D.ref = referencias(D);
    { /* La panza abre las costillas de abajo (así la pared no se despega del hueso), pero de la altura donde se mide el tórax para arriba el hueso no se mueve: es el mismo en todas las fechas. */
      const zt = D.ref.torax.p[2], nh = D.hp.length / 3, k = D.he.length / nh; for (let i = 0; i < nh; i++) { const w = 1 - sua((D.hp[i * 3 + 2] - zt + .046) / .04); if (w < 1) for (let j = 0; j < k; j++) D.he[i * k + j] *= w; } }
    const q = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) q[i] = D.p[i] + D.rs[i]; D.crs = coefArmazon(q, n, D.br); D.psua = q;
    // zonas de los miembros, vecinos y bordes para la cinta
    D.kz = { brazo: new Float32Array(n), antebrazo: new Float32Array(n), muslo: new Float32Array(n), pantorrilla: new Float32Array(n), hombros: new Float32Array(n), pecho: new Float32Array(n) };
    for (let i = 0; i < n; i++) { const z = D.p[i * 3 + 2], b = D.br[i]; D.kz.hombros[i] = sua((z - .755) / .035) * sua((.865 - z) / .045); D.kz.pecho[i] = sua((.6 - b) / .4) * sua((z - .665) / .045) * sua((.80 - z) / .045); D.kz.brazo[i] = sua((b - .4) / .55) * sua((z - .65) / .03) * sua((.845 - z) / .07); if (b > .5) D.kz.antebrazo[i] = sua((.68 - z) / .03); else { const pi = sua((.5 - z) / .03); D.kz.muslo[i] = pi * sua((z - .27) / .03); D.kz.pantorrilla[i] = pi * sua((.30 - z) / .03); } }
    const vis = new Set(), ed = []; for (let i = 0; i < D.f.length; i += 4) for (let j = 0; j < 4; j++) { const a = D.f[i + j], b = D.f[i + ((j + 1) % 4)], k = a < b ? a * 65536 + b : b * 65536 + a; if (!vis.has(k)) { vis.add(k); ed.push(a, b); } }
    D.ed = Uint16Array.from(ed); D.gr = new Float32Array(n); for (const v of D.ed) D.gr[v]++;
    D.sitios = {}; const us = new Uint8Array(n);
    for (const s of SITIOS) { const z0 = F.alt[s], l = [], va = (i) => Math.abs(D.p[i * 3 + 2] - z0) < .036 && (s === 'hombros' || (BRAZO.has(s) ? D.br[i] > .5 : D.br[i] < .5)); for (let i = 0; i < D.ed.length; i += 2) if (va(D.ed[i]) && va(D.ed[i + 1])) { l.push(D.ed[i], D.ed[i + 1]); us[D.ed[i]] = us[D.ed[i + 1]] = 1; } D.sitios[s] = Uint16Array.from(l); }
    D.anillo = Object.fromEntries(['hombros', 'pecho'].map((s) => [s, [...new Set(D.sitios[s])]]));
    D.banda = Uint16Array.from(us.reduce((a, v, i) => (v ? (a.push(i), a) : a), [])); D.K = F.nombres.length; D.todos = Uint16Array.from({ length: n }, (_, i) => i);
    { let s = 0, k = 0; const w = D.g.cola0; for (let i = 0; i < n; i++) if (D.br[i] < .5 && Math.abs(D.p[i * 3 + 2] - F.alt.cadera) < .008) { s += w[i]; k++; } D.xCola = 200 * Math.PI * s / k; }
    D.pl = campoPliegue(D); D.banda = Uint16Array.from(new Set([...D.banda, ...D.pl.todos])); D.pz = campoPanza(D); D.esp = campoEspalda(D); D.mu = campoMuesca(D); D.cab = new Float32Array(n); for (let i = 0; i < n; i++) D.cab[i] = (1 - D.br[i]) * sua((D.p[i * 3 + 2] - .850) / .026); { const g = grasa(D, { p: F.pliegues ?? F.prueba.tomas.at(-1).p }); D.tcab = g.t0; }
    return D;
  }
  const SITIOS = ['hombros', 'pecho', 'brazo', 'antebrazo', 'cintura', 'abdomen', 'cadera', 'muslo', 'pantorrilla'], BRAZO = new Set(['brazo', 'antebrazo']), PIERNA = new Set(['muslo', 'pantorrilla']), PLIEGUE_DE = { brazo: 'triceps', antebrazo: 'antebrazo', muslo: 'muslo', pantorrilla: 'pantorrilla' }, ANCHO = { brazo: .036, antebrazo: .028, muslo: .055, pantorrilla: .036 };

  /* ── Lo que no se midió se estima con lo que sí ── */
  const RELACION = { h: { triceps: 1, biceps: .5, subescapular: 1.25, pectoral: .95, axilar: 1.15, supraespinal: 1.1, cresta: 1.5, abdominal: 1.8, antebrazo: .5, muslo: 1.3, pantorrilla: .8 }, m: { triceps: 1.15, biceps: .55, subescapular: .92, pectoral: .8, axilar: .85, supraespinal: .8, cresta: 1, abdominal: 1.25, antebrazo: .5, muslo: 1.58, pantorrilla: .88 } };
  /* El % de grasa, cuando no hay calibre: Yuhasz modificada por Carter (1982), la misma que usa BE. % = pendiente × suma de 6 pliegues + constante.
     Al revés, un % da la suma; se reparte entre los pliegues que faltan con la relación típica de cada sexo. Lo medido con el calibre siempre manda. */
  const YC = { h: [.1051, 2.585], m: [.1548, 3.58] }, SEIS = ['triceps', 'subescapular', 'supraespinal', 'abdominal', 'muslo', 'pantorrilla'];
  const grasaDe = (T, sexo) => YC[sexo][0] * SEIS.reduce((s, q) => s + T.p[q], 0) + YC[sexo][1];
  /* Las cintas que faltan: percentiles 1, 5, 25, 50, 75, 95 y 99 de ANSUR II (4.082 hombres y 1.986 mujeres), en cm, con la talla mediana de cada tabla. ANSUR mide el brazo y el
     antebrazo contraídos y el muslo pegado al glúteo: acá van 1,5, 0,8 y 4 cm menos. No trae la cintura mínima: 3 cm menos que en el ombligo en él y 6 en ella. Esas restas son elegidas. */
  const PZ = [-2.326, -1.645, -.674, 0, .674, 1.645, 2.326], GENTE = {
    h: { talla: 175.5, hombros: [103.9, 108, 113.5, 117.6, 122, 128.8, 134.1], pecho: [87.2, 92.2, 99.6, 105.6, 111.7, 120.7, 127.7], brazo: [26.5, 28.8, 32, 34.2, 36.5, 40.3, 43.3], antebrazo: [25.5, 26.7, 28.7, 30.2, 31.6, 34, 35.7], cintura: [69.4, 73.8, 82.7, 90.7, 98.6, 110.1, 118.4], abdomen: [72.4, 76.8, 85.7, 93.7, 101.6, 113.1, 121.4], cadera: [86.1, 89.9, 96.7, 101.7, 106.8, 114.9, 121.8], muslo: [45.7, 49.2, 54.6, 58.4, 62.2, 68.3, 73.4], pantorrilla: [32.9, 34.6, 37.2, 39.2, 41.2, 44.3, 46.7] },
    m: { talla: 162.6, hombros: [91.5, 94.4, 99.1, 102.7, 106.2, 111.9, 115.9], pecho: [78.4, 82.4, 88.9, 94, 99.9, 109.4, 116.1], brazo: [22.9, 24.4, 27, 28.9, 30.9, 34.5, 37.3], antebrazo: [21.7, 22.7, 24.3, 25.5, 26.8, 28.8, 30.5], cintura: [60.5, 65, 73, 79.2, 86.5, 98, 106.1], abdomen: [66.5, 71, 79, 85.2, 92.5, 104, 112.1], cadera: [86.7, 90.1, 96.9, 101.8, 106.9, 115.6, 120.8], muslo: [45.5, 48.7, 53.9, 57.3, 61.1, 67.1, 71.7], pantorrilla: [31.1, 32.8, 35.4, 37.2, 39.2, 42.3, 45.2] } };
  /* Cuánto acompaña cada cinta a las otras (de 0 a 1), en el orden de SITIOS. Son valores elegidos: ANSUR publica los percentiles, no estas relaciones en la misma tabla. */
  const JUNTO = [[1, .86, .80, .75, .70, .68, .68, .63, .58], [.86, 1, .75, .65, .84, .82, .76, .68, .58], [.80, .75, 1, .86, .66, .64, .70, .74, .66], [.75, .65, .86, 1, .56, .54, .60, .64, .64], [.70, .84, .66, .56, 1, .96, .82, .70, .60], [.68, .82, .64, .54, .96, 1, .84, .71, .61], [.68, .76, .70, .60, .82, .84, 1, .89, .74], [.63, .68, .74, .64, .70, .71, .89, 1, .78], [.58, .58, .66, .64, .60, .61, .74, .78, 1]];
  const recta = (X, Y, x) => { let i = 1; while (i < X.length - 1 && x > X[i]) i++; return Y[i - 1] + (x - X[i - 1]) / (X[i] - X[i - 1]) * (Y[i] - Y[i - 1]); }, puntaje = (s, v, H, x) => recta(GENTE[x][s], PZ, v * Math.sqrt(GENTE[x].talla / H)), delPuntaje = (s, z, H, x) => recta(PZ, GENTE[x][s], lim(z, -3.4, 4.6)) * Math.sqrt(H / GENTE[x].talla);
  /** Resuelve un sistema chico de ecuaciones. */
  const resuelve = (A, b) => { const n = b.length, M = A.map((f, i) => [...f, b[i]]); for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j; [M[i], M[p]] = [M[p], M[i]]; for (let j = i + 1; j < n; j++) { const q = M[j][i] / M[i][i]; for (let k = i; k <= n; k++) M[j][k] -= q * M[i][k]; } } const r = new Array(n); for (let i = n - 1; i >= 0; i--) { r[i] = M[i][n]; for (let k = i + 1; k < n; k++) r[i] -= M[i][k] * r[k]; r[i] /= M[i][i]; } return r; };
  /* La grasa sin calibre, de la cintura y la talla. Medianas y percentiles 5 a 95 de adultos (NHANES 2007–2010, Vital Health Stat 11(252), tablas 9, 11, 19, 20, 28, 29, 31 y 32): cada percentil de
     cintura/talla con el mismo percentil de los pliegues tríceps y subescapular, llevados a la escala de RELACION. NHANES mide la cintura sobre la cresta: es la del abdomen más que la mínima. */
  const DE_CINTURA = { h: [[.4424, .4645, .4850, .5139, .5645, .6218, .6593, .6860, .7274], [6.66, 7.87, 8.8, 10.63, 14.54, 19.38, 22.44, 24.35, 27.22]], m: [[.4442, .4658, .4830, .5133, .5743, .6502, .6946, .7255, .7705], [9.85, 11.68, 13.34, 15.71, 21.74, 27.88, 31.04, 33.08, 35.17]] };
  const porCintura = (C, sexo) => lim(recta(...DE_CINTURA[sexo], C.abdomen / C.talla), sexo === 'm' ? 6 : 4, sexo === 'm' ? 44 : 36);
  /** Una toma con todo lo que hace falta. Manda lo medido; lo que falta se estima con lo que sí se midió y, desde la segunda fecha, con la anterior (`previa`). `supuesta`: las cintas que no se midieron. */
  function completar(T, sexo, previa) {
    const r = RELACION[sexo], H = T.talla, C = { talla: H }, hay = SITIOS.filter((s) => T[s] > 0), falto = SITIOS.filter((s) => !(T[s] > 0)), supuesta = {};
    { const j = (s) => SITIOS.indexOf(s), z0 = (s) => (previa ? puntaje(s, previa[s], H, sexo) : 0), dz = hay.map((s) => puntaje(s, T[s], H, sexo) - z0(s)), M = hay.map((a) => hay.map((b) => JUNTO[j(a)][j(b)] + (a === b ? .08 : 0))); for (const s of hay) C[s] = T[s]; for (const s of falto) { const w = hay.length ? resuelve(M, hay.map((a) => JUNTO[j(a)][j(s)])) : []; C[s] = delPuntaje(s, z0(s) + w.reduce((a, q, i) => a + q * dz[i], 0), H, sexo); supuesta[s] = true; }
      if (supuesta.cintura && C.cintura > C.abdomen) C.cintura = C.abdomen; if (supuesta.abdomen && C.abdomen < C.cintura) C.abdomen = C.cintura; }
    const k = Object.keys(r).filter((q) => T.p?.[q] > 0), falta = SEIS.filter((q) => !(T.p?.[q] > 0)), p = {}, estimado = [], base = (q) => (previa ? previa.p[q] : r[q]), mc = previa ? porCintura(C, sexo) / porCintura(previa, sexo) : porCintura(C, sexo), mk = k.length ? k.reduce((a, q) => a + T.p[q] / base(q), 0) / k.length : 0;
    let m = mk || mc, deGrasa = false, choca = null;
    if (T.grasa > 0 && falta.length) { const pide = ((T.grasa - YC[sexo][1]) / YC[sexo][0] - SEIS.reduce((s, q) => s + (T.p?.[q] > 0 ? T.p[q] : 0), 0)) / falta.reduce((s, q) => s + base(q), 0), q = pide / m; if (mk && !(q > .45 && q < 2.2)) choca = 'pliegues'; else { m = Math.max(pide, (sexo === 'm' ? 5 : 3) * (previa ? 1 / (previa.p.triceps / r.triceps) : 1)); deGrasa = true; if (!mk && !(q > .4 && q < 2.5)) choca = 'cintura'; } }
    for (const q in r) if (T.p?.[q] > 0) p[q] = T.p[q]; else { p[q] = m * base(q); estimado.push(q); }
    return { ...T, ...C, p, estimado, supuesta, deGrasa, choca, deCinta: !k.length && !deGrasa };
  }

  /* ── De los números de una toma a la forma ── */
  function grasa(D, T) {
    const p = T.p, ca = lim((p.abdominal - 8) / 30, 0, 1.2), cf = lim((p.cresta - 7) / 25, 0, 1.2), L = (x) => [(x - 1) * (x - 2) / 2, x * (2 - x), x * (x - 1) / 2], a = L(ca / .6), b = L(cf / .6), n = D.n, g = D.g, t0 = new Float32Array(n), tc = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      t0[i] = Math.max(0, p.abdominal * (a[0] * g.abdominal0[i] + a[1] * g.abdominal1[i] + a[2] * g.abdominal2[i])) + Math.max(0, p.cresta * (b[0] * g.cresta0[i] + b[1] * g.cresta1[i] + b[2] * g.cresta2[i])) + Math.max(0, p.pectoral * (a[0] * g.pectoral0[i] + a[1] * g.pectoral1[i] + a[2] * g.pectoral2[i])) + p.subescapular * g.subescapular[i] + p.axilar * g.axilar[i] + p.muslo * g.muslo[i] + p.pantorrilla * g.pantorrilla[i] + p.biceps * g.biceps[i] + p.triceps * g.triceps[i] + p.antebrazo * g.antebrazo[i];
      tc[i] = Math.max(0, p.muslo * (b[0] * g.cola0[i] + b[1] * g.cola1[i] + b[2] * g.cola2[i]));
    }
    let tapa = new Float32Array(n); for (let i = 0; i < n; i++) tapa[i] = sua((t0[i] - .0055) / .008) * D.mt[i];
    for (let v = 0; v < 2; v++) { const m = new Float32Array(n); for (let i = 0; i < D.ed.length; i += 2) { m[D.ed[i]] += tapa[D.ed[i + 1]]; m[D.ed[i + 1]] += tapa[D.ed[i]]; } for (let i = 0; i < n; i++) m[i] = .5 * tapa[i] + .5 * m[i] / Math.max(D.gr[i], 1); tapa = m; }
    return { t0, tc, tapa, caida: ca };
  }
  /** Tamaño de cada músculo (1 = el del atleta), desde el de su zona y lo que se aparte cada uno. */
  function tamanos(D, f, rep, fijo) { const r = new Float32Array(D.K).fill(1); for (let k = 0; k < D.K; k++) { const z = D.F.zona[k], nom = D.F.nombres[k]; if (z) r[k] = lim(f[z] * (rep?.[nom] ?? 1), .25, 1.7); if (fijo && fijo[nom] !== undefined) r[k] = fijo[nom]; } return r; }
  /** El mayor de los dos, sin quiebre donde se cruzan. */
  const masde = (a, b, s = .0015) => { const d = (a - b) / s; return d > 12 ? a : d < -12 ? b : b + s * Math.log1p(Math.exp(d)); };
  /* La panza baja (del ombligo a la ingle). Con poca grasa es plana; cuando la panza sale y el pliegue es grueso, ahí se junta más y cae sobre la ingle. Es grasa: no mueve la pared ni los músculos.
     El calibre se toma al lado del ombligo y ahí no suma nada. Cuánto y dónde es una regla elegida. */
  const CAE = 1.1;   // cuánto baja la panza por cada centímetro que se junta
  const PANZA = { h: { ingle: .511, tope: .015 }, m: { ingle: .533, tope: .023 } };
  const panzaBaja = (e, sexo) => { const [a, b] = e.vi, s = Math.max(b, 0) + .3 * Math.max(a, 0) + .3 * (.008 + .030 * e.caida); return PANZA[sexo].tope * sua((s - .012) / .085); };
  function campoPanza(D) { const { ingle } = PANZA[D.F.sexo], r = new Float32Array(D.n); for (let i = 0; i < D.n; i++) { if (D.br[i] > .5) continue; const X = Math.abs(D.p[i * 3]), z = D.p[i * 3 + 2]; if (z < ingle || z > .64) continue; r[i] = sua((D.fr[i] - .40) / .55) * sua((z - ingle - .45 * Math.max(0, X - .02)) / .042) * (1 - sua((z - .582) / .046)); } return r; }
  /* El pliegue: con una panza grande, la parte de abajo quedaba como un estante, con dos esquinas vivas de cadera a cadera. Ahí se alisa lo que la panza agrega (no la forma de base, así el muslo y la ingle quedan como eran), más cuanto más grande es; sin panza no hace nada.
     Elián pidió suavizarlo (23/12/2026). Cuánto y hasta dónde es una regla elegida. */
  const PLIEGUE = { h: { vueltas: 14, fuerza: .55, sube: .120, borde: .070 }, m: { vueltas: 26, fuerza: .62, sube: .110, borde: .060 } };
  const pliegueDe = (e) => sua((Math.max(e.vi[1], 0) + .25 * Math.max(e.vi[0], 0) + .02 * Math.max(e.caida - .6, 0) - .030) / .045);
  /** La zona del pliegue: qué puntos se alisan, cuánto cada uno, y sus vecinos. */
  function campoPliegue(D) {
    const { ingle } = PANZA[D.F.sexo], { sube, borde } = PLIEGUE[D.F.sexo], w = new Float32Array(D.n), ve = new Map(); for (let i = 0; i < D.n; i++) { if (D.br[i] > .5) continue; const X = Math.abs(D.p[i * 3]), z = D.p[i * 3 + 2], zi = ingle + .30 * Math.max(0, X - .02); w[i] = sua((D.fr[i] - .10) / .35) * sua((z - zi + .040) / .030) * sua((zi + sube - z) / borde); }
    for (let i = 0; i < D.ed.length; i += 2) for (const [x, y] of [[D.ed[i], D.ed[i + 1]], [D.ed[i + 1], D.ed[i]]]) if (w[x] > .01) (ve.get(x) ?? ve.set(x, []).get(x)).push(y);
    const I = [...ve.keys()], d = [0], v = [], todos = new Set(I); for (const i of I) { for (const j of ve.get(i)) { v.push(j); todos.add(j); } d.push(v.length); } const b = new Float32Array(I.length * 3); I.forEach((i, q) => { const l = ve.get(i); for (let a = 0; a < 3; a++) b[q * 3 + a] = l.reduce((s, j) => s + D.p[j * 3 + a], 0) / l.length - D.p[i * 3 + a]; }); return { b, I: Uint16Array.from(I), w: Float32Array.from(I, (i) => w[i]), d: Uint32Array.from(d), v: Uint16Array.from(v), todos };
  }
  function alisarPliegue(D, P, cuanto, H) {
    const { I, w, d, v, b: B0 } = D.pl, m = I.length, A = (D.plA ??= new Float32Array(m * 3)), { vueltas, fuerza } = PLIEGUE[D.F.sexo], f = fuerza * cuanto; for (let k = 0; k < vueltas; k++) { for (let q = 0; q < m; q++) { let x = 0, y = 0, z = 0; const a = d[q], b = d[q + 1]; for (let j = a; j < b; j++) { const o = v[j] * 3; x += P[o]; y += P[o + 1]; z += P[o + 2]; } const g = 1 / (b - a), i = I[q] * 3, u = f * w[q]; A[q * 3] = P[i] + (x * g - P[i] - H * B0[q * 3]) * u; A[q * 3 + 1] = P[i + 1] + (y * g - P[i + 1] - H * B0[q * 3 + 1]) * u; A[q * 3 + 2] = P[i + 2] + (z * g - P[i + 2] - H * B0[q * 3 + 2]) * u; } for (let q = 0; q < m; q++) { const i = I[q] * 3; P[i] = I[q] < D.nm ? 0 : Math.min(A[q * 3], .3 * P[i]); P[i + 1] = A[q * 3 + 1]; P[i + 2] = A[q * 3 + 2]; } }
  }
  /* La espalda, debajo de los omóplatos: con poca grasa el escalón se ve; con mucha, ahí se junta y la espalda baja derecha. Amplitud y lugar elegidos. */
  const ESPALDA = .0135;
  function campoEspalda(D) { const r = new Float32Array(D.n); for (let i = 0; i < D.n; i++) { const z = D.p[i * 3 + 2]; if (z < .665 || z > .81 || D.br[i] > .6) continue; r[i] = sua((z - .668) / .062) * sua((.806 - z) / .050) * sua((.6 - D.br[i]) / .45) * sua((D.nn[i * 3 + 1] + .25) / .8) * (.6 + .4 * sua(Math.abs(D.p[i * 3]) / .035)); } return r; }
  /* La muesca entre la cresta y el trocánter, vista de frente. Crece con lo que la cresta se aparta de la que da la cinta de la cadera; no toca ni la cinta de la cadera ni la del abdomen. Cuánto se rellena es una regla elegida. */
  const MUESCA = { h: { z: [.518, .546, .592], k: .0270 }, m: { z: [.538, .557, .595], k: .0170 } };
  function campoMuesca(D) { const { z: [a, b, c] } = MUESCA[D.F.sexo], r = new Float32Array(D.n); for (let i = 0; i < D.n; i++) { const z = D.p[i * 3 + 2]; if (z <= a || z >= c || D.br[i] > .5) continue; r[i] = sua((z - a) / (b - a)) * sua((c - z) / (c - b)) * sua((-D.nn[i * 3] - .25) / .55); } return r; }
  const empuje = (e) => { const [a, b] = e.vi, p = Math.max(a, 0), q = Math.max(b, 0); return [p, q, .55 * p + Math.min(a, 0), .55 * q + Math.min(b, 0), .026 * e.caida]; };
  /** Superficies en los puntos `I`: L (sin piel ni grasa), M (con piel, sin grasa), P (la piel) y t (la grasa). */
  function cuerpo(D, e, hueso, H, I = D.todos, S = {}) {
    usar(D); const n = D.n, L = (S.L ??= new Float32Array(n * 3)), M = (S.M ??= new Float32Array(n * 3)), P = (S.P ??= new Float32Array(n * 3)), t = (S.t ??= new Float32Array(n)), ma = D.ma, km = H * (e.km ?? 1), h = escalas(hueso), x = empuje(e), kc = e.kc * (1 + e.ec), pb = panzaBaja(e, D.F.sexo), mu = H * lim(MUESCA[D.F.sexo].k * (hueso.pelvis - (hueso.cad ?? hueso.pelvis)) - .5 * h[6], 0, .0052), cm = .28 * (1 - Math.exp(-2 * Math.max(0, (e.km ?? 1) - 1.15))), g_ = lim(Object.values(e.f).reduce((a, v) => a + v, 0) / Object.keys(e.f).length, .5, 1.1), sc = sua(e.caida), { p, psua, nn, cp, crs, kw } = D, fk = e.fk, kz = D.kz, { p: op, s: os } = desviar(D, hueso);
    for (const i of I) {
      let w = 0; for (let j = i * kw, f = j + kw; j < f; j++) w += D.wv[j] * (e.tam[D.wi[j]] - 1); let ex = 0; for (let j = 0; j < 5; j++) ex += x[j] * D.e[j][i]; const ew = D.li ? ex * D.li[i] : ex;   // ew: lo que se mueve la pared con la panza (a los de la cadera no los toca)
      const cb = D.cab[i], ti = cb * D.tcab[i] + (1 - cb) * (e.t0[i] + kc * e.tc[i]) * (1 + (fk.brazo - 1) * kz.brazo[i] + (fk.antebrazo - 1) * kz.antebrazo[i] + (fk.muslo - 1) * kz.muslo[i] + (fk.pantorrilla - 1) * kz.pantorrilla[i] + ((fk.hombros ?? 1) - 1) * kz.hombros[i] + ((fk.pecho ?? 1) - 1) * kz.pecho[i]), re = D.rel[i] * H * g_, k = (1 - cb) * freno(w * H, D.c[i] * H) + ew, ta = e.tapa[i], c = i * 6; t[i] = ti + ex - ew; let kp = k; if (D.ui) { let w2 = 0; for (let j = i * D.ku, f = j + D.ku; j < f; j++) w2 += D.uv[j] * (e.tam[D.ui[j]] - 1); kp = (1 - cb) * w2 * H + ex; }
      const a0 = p[i * 3] + cp[c] * h[0] + cp[c + 1] * h[1] + cp[c + 2] * h[2] + cp[c + 5] * h[5] + op[i * 3], b0 = p[i * 3 + 1] + cp[c + 3] * h[3] + cp[c + 4] * h[4] + op[i * 3 + 1], c0 = p[i * 3 + 2] + op[i * 3 + 2], a1 = psua[i * 3] + crs[c] * h[0] + crs[c + 1] * h[1] + crs[c + 2] * h[2] + crs[c + 5] * h[5] + os[i * 3], b1 = psua[i * 3 + 1] + crs[c + 3] * h[3] + crs[c + 4] * h[4] + os[i * 3 + 1], c1 = psua[i * 3 + 2] + os[i * 3 + 2];
      const lx = (a0 + (a1 - a0) * ta) * H + nn[i * 3] * k, ly = (b0 + (b1 - b0) * ta) * H + nn[i * 3 + 1] * k, lz = (c0 + (c1 - c0) * ta) * H + nn[i * 3 + 2] * k, u0 = re * Math.exp(-(ti + (ma ? 1.2 * D.gm[i] * km : 0)) / D.F.filtro) + ti, u = D.ui && cb < 1 ? cb * u0 + (1 - cb) * (masde(kp + u0, k + re + .0012) - k) : u0, ba = (Math.max(ti - .006, 0) * (.75 + .45 * D.fr[i] * sc) + .28 * Math.max(ex, 0) * e.caida * D.fr[i]) * D.mb[i];
      L[i * 3] = lx; L[i * 3 + 1] = ly; L[i * 3 + 2] = lz; M[i * 3] = lx + nn[i * 3] * re; M[i * 3 + 1] = ly + nn[i * 3 + 1] * re; M[i * 3 + 2] = lz + nn[i * 3 + 2] * re; P[i * 3] = lx + nn[i * 3] * u; P[i * 3 + 1] = ly + nn[i * 3 + 1] * u; P[i * 3 + 2] = lz + nn[i * 3 + 2] * u - ba;
      if (pb > 0 && D.pz[i] > 0) { const q = D.pz[i] * pb; P[i * 3] += nn[i * 3] * q; P[i * 3 + 1] += nn[i * 3 + 1] * q; P[i * 3 + 2] += (nn[i * 3 + 2] - CAE) * q; t[i] += q; }
      if (mu > 0 && D.mu[i] > 0) { const q = D.mu[i] * mu; P[i * 3] += nn[i * 3] * q; P[i * 3 + 1] += nn[i * 3 + 1] * q; P[i * 3 + 2] += nn[i * 3 + 2] * q; t[i] += q; }
      if (D.esp[i] > 0 && ti > .007) { const q = D.esp[i] * ESPALDA * sua((ti - .007) / .014); P[i * 3] += nn[i * 3] * q; P[i * 3 + 1] += nn[i * 3 + 1] * q; P[i * 3 + 2] += nn[i * 3 + 2] * q; t[i] += q; }
      if (ma) { P[i * 3] += ma[i * 3] * km; P[i * 3 + 1] += ma[i * 3 + 1] * km; P[i * 3 + 2] += ma[i * 3 + 2] * km - D.gm[i] * km * cm; }
      if (S.xl) S.xl[i] = P[i * 3];   // la x sin el tope del medio: con ella el corte dibuja la pierna entera
      if (D.ui && i >= D.nm && P[i * 3] > -.006 && p[i * 3 + 2] < .56) { const q = P[i * 3]; P[i * 3] = -.0004 - .0009 * Math.log1p(Math.exp((-q - .0004) / .0009)); if (S.ap) S.ap[i] = lim((q - P[i * 3]) / .005, 0, 1); } else if (S.ap) S.ap[i] = 0;
    }
    for (let i = 0; i < D.nm; i++) L[i * 3] = M[i * 3] = P[i * 3] = 0;
    if (I === D.todos || I === D.banda) { const pl = pliegueDe(e); if (pl > .002) alisarPliegue(D, P, pl, H); }
    return S;
  }
  /* ── Solo para dibujar: la misma piel con cuatro veces más caras. Los puntos nuevos van sobre la curva que marcan las normales de sus vecinos, así el contorno
     queda redondo. Los puntos de siempre (los que mide la cinta) no se mueven. Todo es la mitad derecha: la otra es su espejo. ── */
  function finura(D) {
    if (D.fino) return D.fino; const n = D.n, kE = D.ed.length / 2, kF = D.f.length / 4, cl = (a, b) => (a < b ? a * 65536 + b : b * 65536 + a), id = new Map(); for (let i = 0; i < kE; i++) id.set(cl(D.ed[i * 2], D.ed[i * 2 + 1]), n + i);
    const ix = new Uint32Array(kF * 24); for (let q = 0; q < kF; q++) { const v = [0, 1, 2, 3].map((j) => D.f[q * 4 + j]), m = v.map((a, j) => id.get(cl(a, v[(j + 1) % 4]))), c = n + kE + q; for (let j = 0; j < 4; j++) ix.set([v[j], m[j], c, v[j], c, m[(j + 3) % 4]], q * 24 + j * 6); }
    return (D.fino = { n: n + kE + kF, kE, kF, ix });
  }
  /** Normales de la mitad derecha. En la línea del medio la otra mitad empuja igual del otro lado: queda sin componente de costado. */
  function normales(D, P, r = new Float32Array(D.n * 3)) {
    r.fill(0); const f = D.f; for (let i = 0; i < f.length; i += 4) { const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3, d = f[i + 3] * 3, ux = P[c] - P[a], uy = P[c + 1] - P[a + 1], uz = P[c + 2] - P[a + 2], vx = P[d] - P[b], vy = P[d + 1] - P[b + 1], vz = P[d + 2] - P[b + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; r[a] += x; r[a + 1] += y; r[a + 2] += z; r[b] += x; r[b + 1] += y; r[b + 2] += z; r[c] += x; r[c + 1] += y; r[c + 2] += z; r[d] += x; r[d + 1] += y; r[d + 2] += z; }
    for (let i = 0; i < D.nm; i++) r[i * 3] = 0; for (let i = 0; i < r.length; i += 3) { const l = Math.hypot(r[i], r[i + 1], r[i + 2]) || 1; r[i] /= l; r[i + 1] /= l; r[i + 2] /= l; } return r;
  }
  function afinar(D, P, N) {
    const { n: m, kE, kF } = finura(D), n = D.n, Q = new Float32Array(m * 3), R = new Float32Array(m * 3), e = D.ed, f = D.f; Q.set(P); R.set(N); const pon = (o, x, y, z, u, v, w) => { const l = Math.hypot(u, v, w) || 1; Q[o] = x; Q[o + 1] = y; Q[o + 2] = z; R[o] = u / l; R[o + 1] = v / l; R[o + 2] = w / l; };
    for (let i = 0; i < kE; i++) { const a = e[i * 2] * 3, b = e[i * 2 + 1] * 3, dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], s = (dx * N[a] + dy * N[a + 1] + dz * N[a + 2]) / 8, t = (dx * N[b] + dy * N[b + 1] + dz * N[b + 2]) / 8; pon((n + i) * 3, (P[a] + P[b]) / 2 - s * N[a] + t * N[b], (P[a + 1] + P[b + 1]) / 2 - s * N[a + 1] + t * N[b + 1], (P[a + 2] + P[b + 2]) / 2 - s * N[a + 2] + t * N[b + 2], N[a] + N[b], N[a + 1] + N[b + 1], N[a + 2] + N[b + 2]); }
    for (let q = 0; q < kF; q++) { let x = 0, y = 0, z = 0, u = 0, v = 0, w = 0, X = 0, Y = 0, Z = 0; for (let j = 0; j < 4; j++) { const a = f[q * 4 + j] * 3; x += P[a] / 4; y += P[a + 1] / 4; z += P[a + 2] / 4; u += N[a]; v += N[a + 1]; w += N[a + 2]; } for (let j = 0; j < 4; j++) { const a = f[q * 4 + j] * 3, s = ((x - P[a]) * N[a] + (y - P[a + 1]) * N[a + 1] + (z - P[a + 2]) * N[a + 2]) / 8; X += s * N[a]; Y += s * N[a + 1]; Z += s * N[a + 2]; } pon((n + kE + q) * 3, x - X, y - Y, z - Z, u, v, w); }
    return { P: Q, N: R };
  }
  /** Cuánta luz llega a cada punto, de 0 a 1. `ap`: cuánto está apretado contra el otro muslo. */
  function sombra(D, ap) { const n = D.n, r = new Float32Array(n).fill(1); let q = ap; if (q) for (let v = 0; v < 3; v++) { const m = new Float32Array(n); for (let i = 0; i < D.ed.length; i += 2) { m[D.ed[i]] += q[D.ed[i + 1]]; m[D.ed[i + 1]] += q[D.ed[i]]; } for (let i = 0; i < n; i++) m[i] = Math.max(.75 * q[i], .4 * q[i] + .6 * m[i] / Math.max(D.gr[i], 1)); q = m; } for (let i = 0; i < n; i++) r[i] = (D.ao ? D.ao[i] : 1) * (1 - .85 * (q ? Math.min(1, q[i]) : 0)); return r; }
  /** Un dato por punto (la grasa, la sombra), llevado a la malla fina. */
  function afinarDato(D, v) { const { n: m, kE, kF } = finura(D), n = D.n, r = new Float32Array(m); r.set(v); for (let i = 0; i < kE; i++) r[n + i] = (v[D.ed[i * 2]] + v[D.ed[i * 2 + 1]]) / 2; for (let q = 0; q < kF; q++) r[n + kE + q] = (v[D.f[q * 4]] + v[D.f[q * 4 + 1]] + v[D.f[q * 4 + 2]] + v[D.f[q * 4 + 3]]) / 4; return r; }

  /* ── La cinta: envolvente convexa del corte, como apoya una cinta de verdad ── */
  function envolvente(q) {
    q.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const media = (l) => { const r = []; for (const p of l) { while (r.length > 1 && (r.at(-1)[0] - r.at(-2)[0]) * (p[1] - r.at(-2)[1]) - (r.at(-1)[1] - r.at(-2)[1]) * (p[0] - r.at(-2)[0]) <= 0) r.pop(); r.push(p); } r.pop(); return r; };
    return [...media(q), ...media([...q].reverse())];
  }
  function vuelta(D, V, s, H) {
    const z = alturaDe(D, s) * H, e = D.sitios[s], q = [], doble = !BRAZO.has(s) && !PIERNA.has(s);
    for (let i = 0; i < e.length; i += 2) { const a = e[i] * 3, b = e[i + 1] * 3, za = V[a + 2] - z, zb = V[b + 2] - z; if (za * zb > 0 || za === zb) continue; const t = za / (za - zb), x = V[a] + t * (V[b] - V[a]), y = V[a + 1] + t * (V[b + 1] - V[a + 1]); q.push([x, y]); if (doble) q.push([-x, y]); }
    return q.length > 2 ? envolvente(q) : [];
  }
  const largo = (l) => l.reduce((a, p, i) => { const q = l[(i + 1) % l.length]; return a + Math.hypot(p[0] - q[0], p[1] - q[1]); }, 0) * 100;
  const cinta = (D, V, H) => Object.fromEntries(SITIOS.map((s) => [s, largo(vuelta(D, V, s, H))]));

  /* ── El ajuste: un hueso para toda la persona; músculo y grasa, de cada fecha ── */
  function minimos(A, b) { // dos incógnitas
    let a = 0, c = 0, d = 0, u = 0, v = 0; A.forEach(([x, y], i) => { a += x * x; c += x * y; d += y * y; u += x * b[i]; v += y * b[i]; }); const k = a * d - c * c || 1e-9; return [(d * u - c * v) / k, (a * v - c * u) / k];
  }
  const TRONCO = { h: { clavi: 74, claviP: 24, ancho: 40, fondo: 35, fondoH: 22, mus: { hombros: 10, pecho: 14 } }, m: { clavi: 56, claviP: 14, ancho: 32, fondo: 27, fondoH: 16, mus: { hombros: 10, pecho: 6 } } };
  const porCm = (s, sexo) => (ANCHO[s] ? 200 * Math.PI * ANCHO[s] : TRONCO[sexo].mus[s]);
  const VI = [-.05, .20, .09];   // lo más que entra y que sale la panza (m), y lo más que pueden diferir la cintura y el abdomen
  /** Cuánto cambia cada cinta (cm) por metro de empuje en la cintura y en el abdomen. Se mide moviendo apenas cada una. */
  function acople(D, e, hueso, H) {
    const I = (D.bandaV ??= Uint16Array.from(new Set([...D.sitios.cintura, ...D.sitios.abdomen]))), S = (D.Sv ??= {}), mide = () => { cuerpo(D, e, hueso, H, I, S); return [largo(vuelta(D, S.P, 'cintura', H)), largo(vuelta(D, S.P, 'abdomen', H))]; }, b = mide(), h = .004, J = [[0, 0], [0, 0]];
    for (let j = 0; j < 2; j++) { const g = e.vi[j]; e.vi[j] = g + h; const m = mide(); e.vi[j] = g; J[0][j] = (m[0] - b[0]) / h; J[1][j] = (m[1] - b[1]) / h; }
    return J;
  }
  /** `tomas`: las fechas de una persona. `rep`: {músculo: cuánto se aparta del resto de su zona}, uno por toma. */
  function ajustar(D, crudas, { rep = [], vueltas = 34, previo = null, base = false } = {}) {
    const sexo = D.F.sexo, tomas = crudas.reduce((l, T) => [...l, completar(T, sexo, l.at(-1))], []), H = tomas[0].talla / 100, di = Object.assign({}, ...tomas.map((T) => Object.fromEntries(Object.entries(T.d ?? {}).filter(([, v]) => v > 0)))), hueso = { hombros: .98, torax: .96, pelvis: 1 }; let kc = sexo === 'm' ? 1.6 : 1.5;
    usar(D); const R = D.ref, TR = TRONCO[sexo], deClavicula = di.clavicula > 0;
    /* Cada escala medida es la que deja el hueso dibujado en esa medida. Se repite en cada vuelta porque un hueso se mueve un poco con el de al lado (las crestas, con el tórax). */
    const fijar = () => { const an = (q, k, v) => { const h = escalas(hueso); let o = q.p[0] + q.q * h[6]; for (const j of [0, 1, 2, 5]) if (j !== k) o += q.c[j] * h[j]; return 1 + (-v / 2 - o) / q.c[k]; }, me = (q) => di[q] / H / 100 - CUBRE[q];
      if (di.torax) hueso.torax = an(R.torax, 1, me('torax')); if (di.hombros && !deClavicula) hueso.hombros = an(R.hombros, 0, me('hombros')); if (di.pelvis) hueso.pelvis = an(R.pelvis, 2, me('pelvis'));
      if (di.torax_fondo) { const h = escalas(hueso); hueso.torax_fondo = 1 + (me('torax_fondo') - (R.atras.p[1] - R.frente.p[1]) - (R.atras.c[4] - R.frente.c[4]) * h[4]) / (R.atras.c[3] - R.frente.c[3]); } };
    if (deClavicula) hueso.hombros = 1 + (di.clavicula / (R.clavicula * H * 100) - 1) / .9; fijar(); if (deClavicula) di.hombros = (anchos(D, hueso).hombros + CUBRE.hombros) * H * 100; if (di.caderas) hueso.caderas = di.caderas / H / 100 - CUBRE.caderas; const suelta = !di.pelvis && !di.caderas;   // nadie midió la pelvis: las crestas siguen a la cinta de la cadera
    if (di.caderas && !di.pelvis) hueso.pelvis = lim(1 + .6 * (hueso.caderas / (-2 * R.caderas.p[0]) - 1), .84, 1.18);   // con los trocánteres medidos, las crestas los acompañan a medias (regla elegida, no medida) en vez de achicarse para que cierre la cinta
    hueso.cad = suelta ? hueso.pelvis : 1; const chato = di.hombros > 0 && !di.torax && !di.torax_fondo; if ((di.torax && !di.torax_fondo) || chato) hueso.torax_fondo = .96; hueso.l = {}; hueso.k = {}; hueso.abre = 0;
    for (const [k, [b0, pr]] of Object.entries(LARGO[sexo])) hueso.l[k] = di[k] ? lim(di[k] / H / 100 - b0, -.28 * b0, .40 * b0) : base ? 0 : pr - b0; for (const [k, [b0, pr]] of Object.entries(DIAM[sexo])) hueso.k[k] = di[k] ? lim(di[k] / H / 100 / b0, .7, 1.5) : base ? 1 : pr / b0; { const z = hueso.l.femur + hueso.l.tibia, m = .075; if (Math.abs(z) > m) { const q = m / Math.abs(z); hueso.l.femur *= q; hueso.l.tibia *= q; } }
    const est = tomas.map((T, i) => { const e = { T, ...grasa(D, T), f: { hombros: .75, pecho: .75, brazo: .75, antebrazo: .75, cadera: .75, muslo: .75, pantorrilla: .75 }, de: { hombros: 0, pecho: 0, cadera: 0 }, vi: [0, 0], fk: { brazo: 1, antebrazo: 1, muslo: 1, pantorrilla: 1, hombros: 1, pecho: 1 }, jg: {}, kc, ec: 0, km: D.ma ? lim(.35 + .65 * .5 * (T.p.triceps / D.F.pliegues.triceps + T.p.subescapular / D.F.pliegues.subescapular), .5, 1.8) : 1, km0: 1, x: T.p.muslo * D.xCola, corr: {}, S: {}, rep: rep[i] }; /* km: la mama no se mide; crece y se achica con la grasa de arriba (regla elegida) */ for (const s in PLIEGUE_DE) if (T[s] > 0) e.corr[s] = T[s] - Math.PI * T.p[PLIEGUE_DE[s]] / 10; e.km0 = e.km; return e; }), hay = (s) => est.filter((e) => e.T[s] > 0);
    if (previo?.est.length === est.length) { const { l, k, caderas } = hueso, fijos = Object.fromEntries(['hombros', 'torax', 'torax_fondo', 'pelvis'].filter((q) => di[q] || (q === 'pelvis' && !suelta)).map((q) => [q, hueso[q]])); if (!di.torax_fondo) fijos.torax_fondo = di.torax || chato ? previo.hueso.torax_fondo ?? previo.hueso.torax : undefined; Object.assign(hueso, previo.hueso, { l, k, caderas }, fijos); if (suelta) hueso.cad = hueso.pelvis; est.forEach((e, i) => { const q = previo.est[i]; Object.assign(e, { f: { ...q.f }, de: { ...q.de }, vi: [...q.vi], fk: { ...q.fk }, kc: q.kc, ec: q.ec, km: q.km }); }); kc = previo.est[0].kc; }   // para mover una perilla: arranca de donde estaba
    for (let v = 0; v < vueltas; v++) {
      fijar(); for (const e of est) { e.tam = tamanos(D, e.f, e.rep); cuerpo(D, e, hueso, H, D.banda, e.S); e.mm = cinta(D, e.S.M, H); e.mp = cinta(D, e.S.P, H); e.r = {}; for (const s of SITIOS) e.r[s] = e.T[s] > 0 ? e.T[s] - e.mp[s] : 0; }
      if (v === vueltas - 1) break; if (!base && (previo ? v === 3 : v === 14 || v === 22 || v === 27)) hueso.abre = separar(D, est, hueso, H);
      { const c = hay('cadera'); if (c.length) { const A = [...c.map((e) => [di.caderas ? 45 : 95, e.x]), [10, 0], [0, 1.2]], b = [...c.map((e) => e.r.cadera), 10 * (1 - hueso.cad), 1.2 * ((sexo === 'm' ? 1.6 : 1.5) - kc)], s = minimos(A, b); hueso.cad = lim(hueso.cad + .7 * s[0], .84, 1.18); if (suelta) hueso.pelvis = hueso.cad; kc = lim(kc + .7 * s[1], .7, 2.6); for (const e of est) e.kc = kc; c.forEach((e, i) => { const res = b[i] - A[i][0] * s[0] - A[i][1] * s[1], q = e.ec + .6 * res / (e.x * kc); e.ec = lim(q, -.5, .6); if (q !== e.ec && v > 7) e.de.cadera = lim(e.de.cadera + 1.1 * res / 200 / Math.PI / .05, -.15, .15); }); } }
      { /* Primero el hueso que nadie midió (es el mismo en todas las fechas: mira el promedio), después el músculo de cada fecha, en ella la mama y, si todavía falta, la grasa de esa zona.
           TR: cuántos cm mueve cada uno en la cinta de los hombros y en la del pecho, medido sobre el modelo. */
        const n = est.length, med = (g) => est.reduce((a, e) => a + g(e), 0) / n, sup = (e) => .7 * e.f.brazo + .3 * e.f.antebrazo, pide = { hombros: (e) => e.r.hombros + TR.mus.hombros * (e.f.hombros - sup(e)) + e.jg.hombros * (e.fk.hombros - 1), pecho: (e) => e.r.pecho + TR.mus.pecho * (e.f.pecho - sup(e)) + (D.ma ? 7.3 * (e.km - e.km0) : 0) + e.jg.pecho * (e.fk.pecho - 1) };
        for (const e of est) for (const s of ['hombros', 'pecho']) { const l = D.anillo[s]; let g = 0; for (const i of l) g += e.S.t[i] * D.kz[s][i]; e.jg[s] = Math.max(1.5, 200 * Math.PI * g / l.length / e.fk[s]); }
        const da = est.map((e) => ({ hombros: pide.hombros(e), pecho: pide.pecho(e) })), Q = { hombros: da.reduce((a, q) => a + q.hombros, 0) / n, pecho: da.reduce((a, q) => a + q.pecho, 0) / n }; let uH = 0, uP = 0; const va = (k, d) => { const a = hueso[k], b = lim(a + d, .84, 1.18); hueso[k] = a + .8 * (b - a); return b - a; };
        if (chato) { // hombros medidos y tórax sin medir: el ancho y el fondo del tórax se buscan juntos, sin alejarse de lo común ni entre ellos; lo que no entra queda para el deltoides
          const T0 = .97, s1 = 2.5, s2 = .6, s3 = .13, s4 = .07, t = hueso.torax, f = hueso.torax_fondo, a11 = (TR.ancho / s2) ** 2 + s3 ** -2 + s4 ** -2, a12 = TR.ancho * TR.fondo / s2 ** 2 - s4 ** -2, a22 = (TR.fondoH / s1) ** 2 + (TR.fondo / s2) ** 2 + s3 ** -2 + s4 ** -2, b1 = TR.ancho * Q.pecho / s2 ** 2 - (t - T0) / s3 ** 2 - (t - f) / s4 ** 2, b2 = TR.fondoH * Q.hombros / s1 ** 2 + TR.fondo * Q.pecho / s2 ** 2 - (f - T0) / s3 ** 2 + (t - f) / s4 ** 2, k = a11 * a22 - a12 * a12, u = va('torax', (a22 * b1 - a12 * b2) / k), w = va('torax_fondo', (a11 * b2 - a12 * b1) / k); uP = TR.ancho * u + TR.fondo * w; uH = TR.fondoH * w;
        } else {
          if (!di.hombros) { const u = va('hombros', Q.hombros / TR.clavi); uH += TR.clavi * u; uP += TR.claviP * u; }
          if (!di.torax) { const c = di.torax_fondo ? TR.ancho : TR.ancho + TR.fondo, u = va('torax', (Q.pecho - uP) / c); uP += c * u; if (!di.torax_fondo) uH += TR.fondoH * u; } else if (!di.torax_fondo) { const u = va('torax_fondo', (Q.pecho - uP) / TR.fondo); uP += TR.fondo * u; uH += TR.fondoH * u; }
        }
        est.forEach((e, i) => { for (const [s, u] of [['hombros', uH], ['pecho', uP]]) { let x = da[i][s] - u; const b = sup(e), m = lim(x / TR.mus[s], Math.max(-.35, .3 - b), Math.min(.35, 1.5 - b)); e.de[s] += .7 * (m - e.de[s]); x -= TR.mus[s] * m; if (D.ma && s === 'pecho') { const k = lim(e.km0 + x / 7.3, .6 * e.km0, 1.7 * e.km0); e.km += .7 * (k - e.km); x -= 7.3 * (k - e.km0); } const g = lim(1 + x / e.jg[s], .6, 2.1); e.fk[s] += .6 * (g - e.fk[s]); } }); }
      for (const e of est) {
        const { f, T } = e; for (const s in ANCHO) if (T[s] > 0) { f[s] = lim(f[s] + .8 * (e.corr[s] - e.mm[s]) / 200 / Math.PI / ANCHO[s], .2, 1.8); e.fk[s] = lim(e.fk[s] + .7 * (e.r[s] - (e.corr[s] - e.mm[s])) / 200 / Math.PI / (T.p[PLIEGUE_DE[s]] / 2000), .4, 2.4); }
        if (!(T.antebrazo > 0)) f.antebrazo = f.brazo; if (!(T.pantorrilla > 0)) f.pantorrilla = f.muslo; if (!(T.brazo > 0)) f.brazo = T.antebrazo > 0 ? f.antebrazo : f.muslo;
        const sup = .7 * f.brazo + .3 * f.antebrazo; f.hombros = lim(sup + e.de.hombros, .3, 1.5); f.pecho = lim(sup + e.de.pecho, .3, 1.5); f.cadera = lim(f.muslo + e.de.cadera, .3, 1.5);
        { // la cintura y el abdomen están a un palmo: lo que empuja una mueve a la otra. Se resuelven juntas, con lo que de verdad cambia cada cinta, y con tope
          const hc = T.cintura > 0, ha = T.abdomen > 0; if (hc || ha) { const J = acople(D, e, hueso, H), [a, b] = [J[0][0], J[1][1]], k = a * b - J[0][1] * J[1][0]; let d0 = hc && a > 5 ? e.r.cintura / a : 0, d1 = ha && b > 5 ? e.r.abdomen / b : 0; if (hc && ha && a > 5 && b > 5 && k > .25 * a * b) { d0 = (b * e.r.cintura - J[0][1] * e.r.abdomen) / k; d1 = (a * e.r.abdomen - J[1][0] * e.r.cintura) / k; } e.vi[0] = lim(e.vi[0] + .8 * lim(d0, -.03, .03), VI[0], VI[1]); e.vi[1] = lim(e.vi[1] + .8 * lim(d1, -.03, .03), VI[0], VI[1]); }
          if (!ha && hc) e.vi[1] = .35 * e.vi[0]; else if (!hc && ha) e.vi[0] = .8 * e.vi[1]; else if (Math.abs(e.vi[0] - e.vi[1]) > VI[2]) { const m = (e.vi[0] + e.vi[1]) / 2, s = e.vi[0] > e.vi[1] ? VI[2] / 2 : -VI[2] / 2; e.vi[0] = m + s; e.vi[1] = m - s; } }
      }
    }
    return { H, hueso, est, medido: di, sexo };
  }
  /** Los puntos de las piezas (lado derecho) y de los huesos, para el estado `e`. */
  function piezas(D, e, hueso, H, out = {}) {
    usar(D); const h = escalas(hueso), x = empuje(e), { m: om, h: oh } = desviar(D, hueso), A = (out.m ??= new Float32Array(D.mp.length)), B = (out.h ??= new Float32Array(D.hp.length));
    for (const q of D.F.piezas) { const [i0, m] = q.v, c = q.c.length, d = q.c.map((k, j) => (e.tam[k] - 1) * q.s[j]); for (let i = 0; i < m; i++) { const v = i0 + i, k3 = v * 3, k5 = v * 5, k6 = v * 6; let w = 0; for (let j = 0, o = q.w[0] + i * c; j < c; j++) w += D.mw[o + j] * d[j]; let ex = 0; for (let j = 0; j < 5; j++) ex += x[j] * D.me[k5 + j]; const k = freno(w * H, Math.max(.0012, D.mc[v] - (h[6] > 0 ? h[6] * Math.max(0, (1 - D.ba[v]) * cadera(D.mp[k3], D.mp[k3 + 2]) - D.qm[v]) * D.mn[k3] : 0)) * H) + ex; A[k3] = (D.mp[k3] + D.cm[k6] * h[0] + D.cm[k6 + 1] * h[1] + D.cm[k6 + 2] * h[2] + D.cm[k6 + 5] * h[5] + D.qm[v] * h[6] + om[k3]) * H + D.mn[k3] * k; A[k3 + 1] = (D.mp[k3 + 1] + D.cm[k6 + 3] * h[3] + D.cm[k6 + 4] * h[4] + om[k3 + 1]) * H + D.mn[k3 + 1] * k; if (D.mp[k3] > -2e-5) A[k3] = 0; A[k3 + 2] = (D.mp[k3 + 2] + om[k3 + 2]) * H + D.mn[k3 + 2] * k; } }
    for (let v = 0, m = B.length / 3; v < m; v++) { const k3 = v * 3, k5 = v * 5, k6 = v * 6; let ex = 0; for (let j = 0; j < 5; j++) ex += x[j] * D.he[k5 + j]; B[k3] = (D.hp[k3] + D.ch[k6] * h[0] + D.ch[k6 + 1] * h[1] + D.ch[k6 + 2] * h[2] + D.ch[k6 + 5] * h[5] + D.qh[v] * h[6] + oh[k3]) * H + D.hn[k3] * ex; B[k3 + 1] = (D.hp[k3 + 1] + D.ch[k6 + 3] * h[3] + D.ch[k6 + 4] * h[4] + oh[k3 + 1]) * H + D.hn[k3 + 1] * ex; B[k3 + 2] = (D.hp[k3 + 2] + oh[k3 + 2]) * H + D.hn[k3 + 2] * ex; }
    return out;
  }
  /** Un estado entre dos fechas: `x` de 0 a 1. El hueso es el mismo, así que alcanza con mezclar los números. */
  function entre(D, a, b, x) {
    if (x <= 0) return a; if (x >= 1) return b; const m = (u, v) => u + (v - u) * x, arr = (u, v) => { const r = new Float32Array(u.length); for (let i = 0; i < r.length; i++) r[i] = u[i] + (v[i] - u[i]) * x; return r; }, obj = (u, v) => Object.fromEntries(Object.keys(u).map((k) => [k, m(u[k], v[k])]));
    return { t0: arr(a.t0, b.t0), tc: arr(a.tc, b.tc), tapa: arr(a.tapa, b.tapa), tam: arr(a.tam, b.tam), caida: m(a.caida, b.caida), f: obj(a.f, b.f), fk: obj(a.fk, b.fk), vi: [m(a.vi[0], b.vi[0]), m(a.vi[1], b.vi[1])], kc: m(a.kc, b.kc), ec: m(a.ec, b.ec), km: m(a.km ?? 1, b.km ?? 1) };
  }

  /* ── Cortes: el contorno de una malla a una altura ── */
  function rebanar(V, f, lados, z, desde = 0, hasta = f.length, quita = 0) {
    const P = new Map(), S = new Map(), une = (a, b) => { (S.get(a) ?? S.set(a, []).get(a)).push(b); };
    for (let i = desde; i < hasta; i += lados) {
      const k = []; for (let j = 0; j < lados; j++) { const a = f[i + j] + quita, b = f[i + ((j + 1) % lados)] + quita, da = V[a * 3 + 2] - z, db = V[b * 3 + 2] - z; if (da < 0 === db < 0) continue; const e = a < b ? a * 1e6 + b : b * 1e6 + a, t = da / (da - db); if (!P.has(e)) P.set(e, [V[a * 3] + t * (V[b * 3] - V[a * 3]), V[a * 3 + 1] + t * (V[b * 3 + 1] - V[a * 3 + 1])]); k.push(e); }
      for (let j = 0; j + 1 < k.length; j += 2) { une(k[j], k[j + 1]); une(k[j + 1], k[j]); }
    }
    const visto = new Set(), r = [], sigue = (e) => { const l = []; let a = e; while (a !== undefined && !visto.has(a)) { visto.add(a); l.push(P.get(a)); a = S.get(a).find((q) => !visto.has(q)); } return l; };
    for (const [e, v] of S) if (v.length === 1 && !visto.has(e)) r.push({ abierto: true, l: sigue(e) }); // primero los que terminan en el medio del cuerpo
    for (const e of S.keys()) if (!visto.has(e)) r.push({ abierto: false, l: sigue(e) });
    return r.filter((q) => q.l.length > 3);
  }

  /* ── El corte como en una lámina: los músculos llenan el lugar entre el hueso y la pared ── */
  /** Reparte el espacio: cada punto libre va al músculo más cercano (hasta `alcance`) y entre uno y otro queda una línea fina y pareja, como la fascia en un corte real.
      Todo en cm. `borde`: el contorno de la pared, o dos si es un anillo. `grupos`: listas de siluetas crudas, una por músculo o por grupo.
      Devuelve los contornos de cada grupo (los huecos, en el sentido contrario); en `resto`, lo que cruza el medio lejos de todo músculo;
      y en `en(x, y)`, qué hay en un punto: 0 afuera, 1 libre, 2 hueso, 3 + k el grupo k. */
  function repartir(borde, hue, grupos, { paso = .05, alcance = 1.5, linea = .1, sigma = .14, minimo = .12, suelto = .1, chico = .25, minResto = 8, cuello = .55, medio = 0, alisa = 0 } = {}) {
    const bordes = typeof borde[0][0] === 'number' ? [borde] : borde; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of bordes[0]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const m = Math.ceil(3 * sigma / paso) + 2, W = Math.ceil((x1 - x0) / paso) + 2 * m, H = Math.ceil((y1 - y0) / paso) + 2 * m, ox = x0 - m * paso, oy = y0 - m * paso, n = W * H, cel = paso * paso;
    const g = new Uint8Array(n), pinta = (listas, v, si) => { for (const l of listas) for (let j = 0; j < H; j++) { const y = oy + (j + .5) * paso, xs = []; for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length]; if (a[1] > y !== b[1] > y) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) { const i0 = Math.max(0, Math.ceil((xs[k] - ox) / paso - .5)), i1 = Math.min(W - 1, Math.floor((xs[k + 1] - ox) / paso - .5)); for (let i = i0; i <= i1; i++) { const q = j * W + i; if (!si || si(g[q])) g[q] = v; } } } };
    pinta([bordes[0]], 1); pinta(bordes.slice(1), 0); grupos.forEach((q, k) => pinta(q, 3 + k, (v) => v === 1)); pinta(hue, 2, (v) => v > 0);
    // de cada punto, el más cercano de los que cumplen y a cuánto está (distancia exacta: primero por columnas, después por filas)
    const INF = 1e12, N = Math.max(W, H), cv = new Int32Array(N), cz = new Float64Array(N + 1), ca = new Float64Array(N), cb = new Int32Array(N);
    const cercano = (si) => {
      const f = new Float64Array(n), de = new Int32Array(n); for (let i = 0; i < n; i++) if (si(i)) de[i] = i; else { f[i] = INF; de[i] = -1; }
      const una = (N, o, d) => { let k = -1; for (let q = 0; q < N; q++) { const r = o + q * d; ca[q] = f[r]; cb[q] = de[r]; if (ca[q] >= INF) continue; let s = -INF; while (k >= 0) { const p = cv[k]; s = ((ca[q] + q * q) - (ca[p] + p * p)) / (2 * (q - p)); if (s > cz[k]) break; k--; s = -INF; } k++; cv[k] = q; cz[k] = s; cz[k + 1] = INF; } if (k < 0) return; const K = k; k = 0; for (let q = 0; q < N; q++) { while (k < K && cz[k + 1] < q) k++; const p = cv[k], r = o + q * d; f[r] = ca[p] + (q - p) ** 2; de[r] = cb[p]; } };
      for (let i = 0; i < W; i++) una(H, i, W); for (let j = 0; j < H; j++) una(W, j * W, 1); return { f, de };
    };
    const reparte = (g, tope) => { const { f, de } = cercano((i) => g[i] > 2), l = (tope / paso) ** 2, L = new Uint8Array(g); for (let i = 0; i < n; i++) if (g[i] === 1 && de[i] >= 0 && f[i] <= l) L[i] = g[de[i]]; return L; };
    // las manchas: cada zona seguida de un mismo valor
    const manchas = (L, que) => { const v = new Uint8Array(n), r = [], pila = []; for (let i = 0; i < n; i++) { if (v[i] || !que(L[i])) continue; const c = [], a = L[i]; v[i] = 1; pila.push(i); while (pila.length) { const k = pila.pop(); c.push(k); for (const q of [k - 1, k + 1, k - W, k + W]) if (q >= 0 && q < n && !v[q] && L[q] === a) { v[q] = 1; pila.push(q); } } r.push({ a, c }); } return r; }, alMedio = (i) => Math.abs(ox + (i % W + .5) * paso);
    let L = reparte(g, alcance);
    // un pedacito de un músculo separado del resto confunde: ese lugar pasa al vecino
    { const mm = manchas(L, (a) => a > 2), mayor = {}, G = new Uint8Array(L); for (const q of mm) mayor[q.a] = Math.max(mayor[q.a] ?? 0, q.c.length); let va = false; for (const q of mm) if ((q.c.length < mayor[q.a] * suelto && q.c.length * cel < 1.5) || mayor[q.a] * cel < chico) { va = true; for (const i of q.c) G[i] = 1; } if (va) L = reparte(G, alcance); }
    // lo que quedó sin músculo también se reparte, salvo lo de adentro: lo que cruza el medio y es más ancho que dos `cuello`
    if (L.includes(1)) {
      const nu = (cuello / paso) ** 2, a = cercano((i) => L[i] !== 1).f, C = new Uint8Array(n); for (let i = 0; i < n; i++) if (L[i] === 1 && a[i] > nu) C[i] = 1;
      const queda = new Uint8Array(n), G = new Uint8Array(L), adentro = []; let hay = 0; for (const q of manchas(C, (v) => v === 1)) if (q.c.some((i) => alMedio(i) < paso)) for (const i of q.c) { queda[i] = 1; hay++; }
      if (hay * cel >= minResto) { const b = cercano((i) => queda[i] === 1).f; for (let i = 0; i < n; i++) if (L[i] === 1 && b[i] <= nu * 1.1) { adentro.push(i); G[i] = 0; } } L = reparte(G, 1e3); for (const i of adentro) L[i] = 1;
    }
    // entre el lado derecho y el izquierdo queda siempre una franja de lo de adentro: así todas las fechas se dibujan igual
    if (medio) { const T = new Uint8Array(L); for (let i = 0; i < n; i++) if (g[i] === 1 && alMedio(i) < medio) T[i] = 1; const q = manchas(T, (v) => v === 1).sort((a, b) => b.c.length - a.c.length)[0]; if (q && q.c.length * cel >= minResto) for (const i of q.c) L[i] = 1; }
    // cada músculo se trabaja en su recuadro, no en toda la grilla
    const cajas = () => { const r = new Map(); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const v = L[j * W + i]; if (!v || v === 2) continue; const b = r.get(v); if (!b) r.set(v, [i, j, i, j]); else { if (i < b[0]) b[0] = i; if (i > b[2]) b[2] = i; b[3] = j; } } return r; };
    const nube = (v, b, s) => { // tres pasadas de promedio: casi una campana de ancho `s`
      const rad = Math.max(1, Math.round((Math.sqrt(4 * (s / paso) ** 2 + 1) - 1) / 2)), e = 3 * rad + 2, k = 2 * rad + 1, i0 = Math.max(0, b[0] - e), j0 = Math.max(0, b[1] - e), w = Math.min(W, b[2] + e + 1) - i0, h = Math.min(H, b[3] + e + 1) - j0, u = new Float32Array(w * h), t = new Float32Array(w * h);
      for (let j = b[1]; j <= b[3]; j++) for (let i = b[0]; i <= b[2]; i++) if (L[j * W + i] === v) u[(j - j0) * w + i - i0] = 1;
      for (let p = 0; p < 3; p++) { for (let j = 0; j < h; j++) { let s = 0; const o = j * w; for (let i = -rad; i < w; i++) { if (i + rad < w) s += u[o + i + rad]; if (i - rad - 1 >= 0) s -= u[o + i - rad - 1]; if (i >= 0) t[o + i] = s / k; } } for (let i = 0; i < w; i++) { let s = 0; for (let j = -rad; j < h; j++) { if (j + rad < h) s += t[(j + rad) * w + i]; if (j - rad - 1 >= 0) s -= t[(j - rad - 1) * w + i]; if (j >= 0) u[j * w + i] = s / k; } } }
      return { u, i0, j0, w, h };
    };
    // los límites, sin los dientes de las siluetas crudas: cada punto queda con el que más pesa a su alrededor
    if (alisa) { const B = new Float32Array(n), Q = new Uint8Array(n); for (const [v, b] of cajas()) { const { u, i0, j0, w, h } = nube(v, b, alisa); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const p = u[j * w + i], k = (j + j0) * W + i + i0; if (p > B[k]) { B[k] = p; Q[k] = v; } } } for (let i = 0; i < n; i++) if ((L[i] === 1 || L[i] > 2) && Q[i]) L[i] = Q[i]; }
    const area = (l) => l.reduce((a, p, i) => { const q = l[(i + 1) % l.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
    const curva = ({ u, i0, j0, w, h }, c) => { // el contorno de u = c, con el cruce exacto sobre cada lado de la grilla
      const n = w * h, sig = new Map(), pts = new Map(), P = (a, b) => { const t = (c - u[a]) / (u[b] - u[a]), ax = a % w, ay = (a / w) | 0, bx = b % w, by = (b / w) | 0; return [ox + (i0 + ax + (bx - ax) * t + .5) * paso, oy + (j0 + ay + (by - ay) * t + .5) * paso]; }, cl = (a, b) => (a < b ? a * n + b : b * n + a), une = (a, b, d, e) => { const k1 = cl(a, b), k2 = cl(d, e); if (!pts.has(k1)) pts.set(k1, P(a, b)); if (!pts.has(k2)) pts.set(k2, P(d, e)); (sig.get(k1) ?? sig.set(k1, []).get(k1)).push(k2); };
      for (let j = 0; j + 1 < h; j++) for (let i = 0; i + 1 < w; i++) { const a = j * w + i, b = a + 1, d = a + w + 1, e = a + w, s = (u[a] >= c ? 1 : 0) | (u[b] >= c ? 2 : 0) | (u[d] >= c ? 4 : 0) | (u[e] >= c ? 8 : 0); if (!s || s === 15) continue; for (const q of { 1: [[e, a, a, b]], 2: [[a, b, b, d]], 3: [[e, a, b, d]], 4: [[b, d, d, e]], 5: [[e, a, a, b], [b, d, d, e]], 6: [[a, b, d, e]], 7: [[e, a, d, e]], 8: [[d, e, e, a]], 9: [[d, e, a, b]], 10: [[a, b, b, d], [d, e, e, a]], 11: [[d, e, b, d]], 12: [[b, d, e, a]], 13: [[b, d, a, b]], 14: [[a, b, e, a]] }[s]) une(...q); }
      const r = []; for (const ini of sig.keys()) while (sig.get(ini)?.length) { const l = []; let a = ini; for (;;) { const s = sig.get(a); if (!s?.length) break; l.push(pts.get(a)); a = s.pop(); if (a === ini) break; } if (l.length > 7 && Math.abs(area(l)) > minimo) r.push(l); } r.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a))); if (r.length && area(r[0]) < 0) r.forEach((l) => l.reverse()); return r;
    };
    // el contorno se saca apenas por encima de la mitad: eso deja la línea entre uno y otro
    const nivel = (h) => { const t = h / sigma, a = 1 / (1 + .2316419 * t); return 1 - Math.exp(-t * t / 2) / Math.sqrt(2 * Math.PI) * (((((1.330274429 * a - 1.821255978) * a + 1.781477937) * a - .356563782) * a + .31938153) * a); }, c = nivel(linea / 2), cj = cajas(), saca = (v) => (cj.has(v) ? curva(nube(v, cj.get(v), sigma), c) : []);
    return { grupos: grupos.map((_, k) => saca(3 + k)), resto: saca(1), en: (x, y) => { const i = Math.floor((x - ox) / paso), j = Math.floor((y - oy) / paso); return i < 0 || j < 0 || i >= W || j >= H ? 0 : L[j * W + i]; } };
  }
  /** Un contorno cerrado sin las facetas de la malla: se repasa a paso parejo y se alisa ida y vuelta, así no se achica. */
  function redondo(l, puntos = 300, vueltas = 30) {
    const q = [...l, l[0]], d = [0]; for (let i = 1; i < q.length; i++) d.push(d[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
    let r = [], i = 1; for (let k = 0; k < puntos; k++) { const u = k / puntos * d.at(-1); while (i < d.length - 1 && d[i] < u) i++; const f = (u - d[i - 1]) / (d[i] - d[i - 1] || 1); r.push([q[i - 1][0] + (q[i][0] - q[i - 1][0]) * f, q[i - 1][1] + (q[i][1] - q[i - 1][1]) * f]); }
    for (let v = 0; v < vueltas; v++) for (const k of [.6307, -.6732]) r = r.map((p, i) => { const a = r[(i || puntos) - 1], b = r[(i + 1) % puntos]; return [p[0] + k * ((a[0] + b[0]) / 2 - p[0]), p[1] + k * ((a[1] + b[1]) / 2 - p[1])]; });
    return r;
  }

  const area = (l) => Math.abs(l.reduce((a, p, i) => { const q = l[(i + 1) % l.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2) * 1e4; // cm²
  return { panza: (e) => pliegueDe(e), sombra, finura, normales, afinar, afinarDato, punto, alturaDe, huesos, desviar, LARGO, DIAM, CUBRE, abrir, armar, ajustar, cuerpo, piezas, entre, vuelta, largo, cinta, tamanos, completar, rebanar, repartir, redondo, area, grasa, anchos, estimado, grasaDe, porCm, SEIS, SITIOS, BRAZO, PIERNA, PLIEGUE_DE, sua, lim };
})();
if (typeof module !== 'undefined') module.exports = NUCLEO;
