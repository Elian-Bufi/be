/*
 * El cuerpo de porcelana: el del atlas de BE, fornido y con cada músculo definido. El esqueleto y la forma de ponerlo en pose nacen del
 * prototipo de PC-Mel: la cadera, las manos y los pies mandan, y rodillas, codos y muñecas se acomodan solos.
 * Cada punto sabe de qué músculo es; al hacer fuerza, el músculo se enciende.
 */
/** El número de cada músculo en la malla. */
const MUSCULOS = { hombros: 1, pecho: 2, biceps: 3, abdomen: 4, oblicuos: 5, antebrazos: 6, cuadriceps: 7, aductores: 8, tibial: 9, trapecio: 10, espalda: 11, dorsales: 12, triceps: 13, lumbares: 14, gluteos: 15, isquios: 16, pantorrillas: 17 };
const CUERPO3D = (() => {
  const T = window.THREE;
  const guarda = {};
  const uTono = { value: [new T.Color('#0a86ff'), new T.Color('#7cc6ff')] };
  /** Ya no hay dibujos que cargar: el relieve es de la malla. Queda para quien lo llame. */
  const texturas = async () => {};

  /**
   * Los espesores que hacen falta para que nada atraviese el cuerpo, medidos en su propia piel:
   * cuánto sobresalen el muslo y la canilla por delante, la panza y la cola desde la cadera, y la cara y la coronilla desde el hombro.
   */
  const espesores = (p, J, m) => {
    const extremo = (y0, y1, x0, x1, c, s) => { let r = -9; for (let i = 0; i < p.length; i += 3) if (p[i + 1] > y0 && p[i + 1] < y1 && p[i] > x0 && p[i] < x1 && s * p[i + c] > r) r = s * p[i + c]; return s * r; };
    const hueso = (a, b, f) => { const q = J[a].clone().lerp(J[b], f); return [extremo(q.y - 0.02, q.y + 0.02, q.x - 0.05, q.x + 0.05, 2, 1) - q.z, q.z - extremo(q.y - 0.02, q.y + 0.02, q.x - 0.05, q.x + 0.05, 2, -1)]; };
    const [c, h, k] = [J.thigh_l, J.upperarm_l, J.Head]; const [mu, ca, ro] = [hueso('thigh_l', 'calf_l', 0.45), hueso('calf_l', 'foot_l', 0.3), hueso('thigh_l', 'calf_l', 0.98)];
    return Object.assign(m, { hz: h.z - c.z, radio: J.lowerarm_l.distanceTo(J.hand_l), fMuslo: mu[0], aMuslo: mu[1], fCanilla: ca[0], aCanilla: ca[1], fRodilla: ro[0], panza: extremo(c.y + 0.02, c.y + 0.16, -0.06, 0.06, 2, 1) - c.z, pubis: extremo(c.y - 0.03, c.y + 0.03, -0.04, 0.04, 2, 1) - c.z, cola: c.z - extremo(c.y - 0.08, c.y + 0.05, 0.02, 0.12, 2, -1), torax: extremo(h.y - 0.16, h.y - 0.04, -0.12, 0.12, 2, 1) - c.z, pectoral: extremo(h.y - 0.1, h.y - 0.06, h.x * 0.5 - 0.02, h.x * 0.5 + 0.02, 2, 1) - c.z, espalda: c.z - extremo(h.y - 0.16, h.y, 0.03, 0.12, 2, -1), cara: extremo(k.y - 0.06, k.y + 0.12, -0.05, 0.05, 2, 1) - h.z, nuca: h.z - extremo(k.y, k.y + 0.12, -0.05, 0.05, 2, -1), coronilla: extremo(k.y, 3, -0.2, 0.2, 1, 1) - h.y, cuello: J.neck_01.y - h.y, talon: J.foot_l.z - extremo(-1, 0.05, 0.05, 0.3, 2, -1), puntera: extremo(-1, 0.05, 0.05, 0.3, 2, 1) - J.foot_l.z });
  };

  /**
   * Desarma los datos de un cuerpo: la malla en cuatro detalles, los huesos y sus medidas. Los datos traen la mitad izquierda (primero los puntos
   * del plano del medio, que son de los dos lados); la derecha es su espejo, con los huesos del otro lado.
   */
  const hay = (k) => (window.CUERPOS[k] ? k : 'hombre');
  const cuerpo = (q) => ((k) => guarda[k] ??= (() => {
    const d = window.CUERPOS[k], a = ABRIR(d), n = a.n, P = a.pos, D = a.dat, J = {}; d.huesos.forEach(([h, x, y, z]) => { J[h] = V(x, y, z); });
    /* aAx: cuánto se corre la axila con el brazo arriba y, en w, si es tela. La cuarta de aDat queda libre para la luz (LUZ.columnas y LUZ.velo). */
    const AX = new Float32Array(n * 4); for (let i = 0; i < n; i++) { for (let e = 0; e < 3; e++) AX[i * 4 + e] = a.axila[i * 3 + e]; AX[i * 4 + 3] = D[i * 4 + 3] ? 1 : 0; D[i * 4 + 3] = 0; }
    const at = { position: new T.BufferAttribute(P, 3), normal: new T.BufferAttribute(a.nor, 4, true), aNo2: new T.BufferAttribute(a.nor2, 4, true), aAx: new T.BufferAttribute(AX, 4), aDat: new T.BufferAttribute(D, 4), skinIndex: new T.BufferAttribute(a.ji, 4), skinWeight: new T.BufferAttribute(a.wi, 4, true) };
    LUZ.columnas(P, D, J); at.aFib = new T.BufferAttribute(LUZ.fibras(P, D, J), 4); LUZ.velo(k, P, D);
    const mallas = a.lods.map((l) => { const g = new T.BufferGeometry(); for (const q in at) g.setAttribute(q, at[q]); g.setIndex(new T.BufferAttribute(Uint16Array.from(l.idx), 1)); return g; });
    return { mallas, J, orden: d.orden, huesos: d.huesos, brazo: d.brazo, med: espesores(P, J, medir(J, d.med)) };
  })())(hay(q));

  /* Quién toca a quién en la malla: los puntos repetidos (la costura entre la piel y la tela) cuentan como uno. */
  const vecinos = (geo) => (geo.userData.vec ??= (() => {
    const p = geo.attributes.position; const ix = geo.index.array; const n = p.count; const de = new Int32Array(n); const m = new Map(); for (let i = 0; i < n; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((x) => Math.round(x * 8000)).join(); const q = m.get(k); de[i] = q ?? i; if (q === undefined) m.set(k, i); }
    const cu = new Int32Array(n + 1); for (let i = 0; i < ix.length; i++) cu[de[ix[i]] + 1] += 2; for (let i = 0; i < n; i++) cu[i + 1] += cu[i]; const l = new Int32Array(cu[n]); const o = cu.slice();
    for (let q = 0; q < ix.length; q += 3) { const [a, b, d] = [de[ix[q]], de[ix[q + 1]], de[ix[q + 2]]]; l[o[a]++] = b; l[o[a]++] = d; l[o[b]++] = d; l[o[b]++] = a; l[o[d]++] = a; l[o[d]++] = b; } return { de, cu, l, n };
  })());
  /**
   * Qué parte del cuerpo se enciende con estos músculos, emparejada entre vecinos para que el borde no siga los triángulos: aMu es cuánto está adentro
   * (medio justo en el borde) y aZe, de qué músculo toma la luz (los de afuera, del que tienen más cerca).
   */
  const manchas = {};
  const mancha = (k, zonas) => (manchas[k + zonas.join()] ??= (() => {
    const g = cuerpo(k).mallas[0]; const { de, cu, l, n } = vecinos(g); const d = g.attributes.aDat.array; const v = new Set(zonas); const a = new Float32Array(n); const ze = new Uint8Array(n * 2); const cola = [];
    for (let i = 0; i < n; i++) { ze[i * 2] = d[i * 4]; ze[i * 2 + 1] = d[i * 4 + 2]; if (v.has(d[i * 4]) || (v.has(11) && d[i * 4 + 2] === 11)) a[de[i]] = 1; }
    /* Un músculo es una sola mancha: los pedacitos sueltos se van. */
    const visto = new Uint8Array(n); for (let i = 0; i < n; i++) { if (de[i] !== i || visto[i] || cu[i] === cu[i + 1]) continue; const isla = [i]; visto[i] = 1; for (let q = 0; q < isla.length; q++) for (let j = cu[isla[q]]; j < cu[isla[q] + 1]; j++) { const w = l[j]; if (!visto[w] && a[w] === a[i]) { visto[w] = 1; isla.push(w); } } if (isla.length < 60) for (const q of isla) a[q] = 1 - a[i]; }
    const paso = new Uint8Array(n); for (let i = 0; i < n; i++) if (de[i] === i && a[i] && (v.has(ze[i * 2]) || v.has(ze[i * 2 + 1]))) { cola.push(i); paso[i] = 1; }
    for (let q = 0; q < cola.length; q++) { const i = cola[q]; if (paso[i] > 9) continue; for (let j = cu[i]; j < cu[i + 1]; j++) { const w = l[j]; if (paso[w]) continue; paso[w] = paso[i] + 1; ze[w * 2] = ze[i * 2]; ze[w * 2 + 1] = ze[i * 2 + 1]; cola.push(w); } }
    let s = a; for (let r = 0; r < 7; r++) { const b = new Float32Array(n); for (let i = 0; i < n; i++) { if (de[i] !== i) continue; const [q, w] = [cu[i], cu[i + 1]]; let x = 0; for (let j = q; j < w; j++) x += s[l[j]]; b[i] = w > q ? s[i] * 0.4 + (x / (w - q)) * 0.6 : s[i]; } s = b; }
    const mu = new Float32Array(n); for (let i = 0; i < n; i++) { const j = de[i]; mu[i] = s[j]; ze[i * 2] = ze[j * 2]; ze[i * 2 + 1] = ze[j * 2 + 1]; } return { mu, ze };
  })());

  /** La porcelana: blanca, con las sombras frías en los surcos, y el músculo que trabaja encendido desde adentro. */
  const porcelana = () => {
    // Donde la piel se pliega al moverse (la axila, la ingle), la que asoma lleva la normal de su propia cara: si no, brilla como si fuera el borde.
    const m = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, metalness: 0 });
    const u = { uTono, uInt: { value: new Float32Array(18) }, uFuerza: { value: new Float32Array(36).fill(1) }, uApaga: { value: 0 }, uPinta: { value: 1 }, uNace: { value: new T.Vector2(9, 0) }, uAx: { value: new T.Vector2() } }; /* uPinta: cuánto se le ve el color a sus músculos; la luz va aparte. */ m.userData.u = u; m.defines = { ...m.defines, CON_CAJA: '', ...PINTURA.DEF() };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u, PINTURA.CAJA, PINTURA.COMUN);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aDat; attribute vec4 aFib; attribute vec4 aAx; attribute vec3 aNo2; attribute float aMu; attribute vec2 aZe; uniform vec2 uAx; varying float vTe; uniform float uInt[18]; uniform vec2 uFuerza[18]; varying float vMu, vSe, vAo; varying vec3 vMundo; varying vec3 vLuz, vFib; varying float vVe;\nconst float HILOS[18] = float[18](' + LUZ.HILOS.map((x) => x.toFixed(1)).join(', ') + ');')
        .replace('#include <beginnormal_vertex>', 'float kAx = position.x < 0. ? uAx.x : uAx.y; vec3 objectNormal = normalize(mix(normal, aNo2, kAx));').replace('#include <begin_vertex>', 'vec3 transformed = position + aAx.xyz * kAx; vTe = aAx.w;')
        .replace('#include <project_vertex>', `int zo = int(aZe.x + .5), fo = int(aZe.y + .5), za = int(aDat.x + .5); vAo = aDat.y / 255.; vVe = za == 2 ? 1. - aDat.w / 255. : 1.; vMundo = (modelMatrix * vec4(transformed, 1.)).xyz;
          { /* La zona de la piel, el romboides que va debajo y los erectores, que son dos columnas aparte (LUZ.columnas): manda el que más trabaja. */
            float iz = max(uInt[zo], fo == 11 ? uInt[11] : 0.), er = za == 2 ? 0. : aDat.w / 255. * step(.02, uInt[14]); bool co = er > 0. && (uInt[14] > iz && er >= .5 || iz < .02); float i1 = co ? uInt[14] : iz, pe = max(aMu * step(.02, iz), er);
            vec2 vi = co ? uFuerza[14] : uInt[zo] >= iz ? uFuerza[zo] : uFuerza[11]; float ax = abs(position.x) / .16; vMu = pe; vSe = i1 * pe; vLuz = vec3(mix(vi.x, vi.y, aFib.w), 1., co ? HILOS[14] : HILOS[zo]) * pe; vFib = (co ? vec3(clamp((1.27 - position.y) / .29, 0., 1.), cos(ax), sin(ax)) : aFib.xyz) * pe; }
          #include <project_vertex>`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTono[2]; uniform float uApaga, uPinta; uniform vec2 uNace; varying float vMu, vSe, vAo, vVe, vTe; varying vec3 vLuz, vFib;')
        .replace('#include <color_fragment>', `float bo = fwidth(vMu) * .75; float mu = smoothstep(.5 - bo, .5 + bo, vMu) * vVe * uPinta; float se = vSe / max(vMu, .001); vec3 tono = mix(uTono[1], uTono[0], smoothstep(.45, .8, se)); float hueco = clamp(vAo * 1.12 - .06, 0., 1.); float te = step(.5, vTe); diffuseColor.rgb = mix(mix(vec3(.62, .65, .70), vec3(.020, .034, .080), te), tono * mix(.62, .30, te), mu * .96);
          /* La luz nace en la panza del músculo y se corre hasta las puntas cuando hace fuerza; al volver, se junta otra vez. */
          float pe = max(vLuz.y, .001), viva = vLuz.x / pe, fu = 0., luz = 1.; vec3 fi = vFib / pe; vec2 qf = fi.yz, df = vec2(qf.x * dFdx(qf.y) - qf.y * dFdx(qf.x), qf.x * dFdy(qf.y) - qf.y * dFdy(qf.x));
          if (mu > .003) {
            float lleno = clamp((viva - .3) / .75, 0., 1.); fu = mix(min(viva, .3), viva, 1. - smoothstep(lleno * 1.7 - .55, lleno * 1.7 + .02, abs(fi.x - .5) * 2.));
            /* Los hilos del músculo: se ven de cerca y se apagan solos antes de hacer ruido. */
            float hi = vLuz.z / pe, an = hi * length(df) / max(dot(qf, qf), 1e-4), fa = atan(qf.y, qf.x) * hi; vec3 cerca = 1. - smoothstep(vec3(.8), vec3(2.1), an * vec3(1., .5, .25));
            float hilo = dot(cerca, vec3(.5 * sin(fa + sin(fi.x * 11.) * .5), .6 * sin(fa * .5 + 1.7 + sin(fi.x * 7. + 1.) * .6), .35 * sin(fa * .25 + .6))) * mu; float vivo = smoothstep(.3, 1., fu);
            luz = (.10 + 1.9 * pow(fu, 1.8)) * (1. + hilo * .34); diffuseColor.rgb = mix(diffuseColor.rgb, mix(mix(vec3(.58, .70, .84), vec3(.045, .10, .26), te), tono * mix(.62, .30, te), .42), mu * (1. - vivo)) * (1. + hilo * .12); tono = mix(tono, tono * vec3(.35, .62, 1.06), vivo * .8);
          }`)
        .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
          { vec3 cara = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); float mala = 1. - smoothstep(-.16, -.02, dot(normal, normalize(vViewPosition))); normal = normalize(mix(normal, cara, mala)); hueco = mix(hueco, max(hueco, .72), mala); }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(roughness, .72, te), .36, mu);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = tono * mu * min(se, 1.3) * .5 * (.25 + .75 * hueco * hueco); totalEmissiveRadiance *= luz * (1. - te * .45);')
        .replace('#include <aomap_fragment>', `vec3 sombra = mix(vec3(.26, .38, .60), vec3(1.), hueco); reflectedLight.indirectDiffuse *= sombra; reflectedLight.indirectSpecular *= hueco * hueco; reflectedLight.directDiffuse *= mix(sombra, vec3(1.), .35); reflectedLight.directSpecular *= hueco;`)
        .replace('#include <opaque_fragment>', `{ float fr = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.); outgoingLight += mix(vec3(.40, .62, .82), tono, mu) * fr * mix(.26, .16 + .5 * fu, mu) * hueco * (1. - te * .55);
          /* Recién llega: por encima de la línea todavía es una figura de luz; por debajo, ya es de porcelana. */
          float al = vMundo.y - uNace.y - uNace.x; outgoingLight = mix(outgoingLight, vec3(.03, .17, .46) * (.2 + .8 * hueco * hueco) + vec3(.35, .74, 1.) * fr * 2.8, smoothstep(-.20, .02, al)) + vec3(.40, .80, 1.) * exp(-al * al * 900.) * 1.5; } outgoingLight *= 1. - uApaga * .8;
#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'porcelana11'; return m;
  };

  /** Una persona: se le da una pose y se acomoda entera. */
  const persona = (k) => {
    const C = cuerpo(k); const { J, orden, huesos, brazo, med } = C;
    /* Cada persona enciende lo suyo: comparte la malla y tiene su propia mancha. */
    const nt = C.mallas[0].attributes.position.count; const [aMu, aZe] = [new T.BufferAttribute(new Float32Array(nt), 1), new T.BufferAttribute(new Uint8Array(nt * 2), 2)]; let prendida = '';
    const mallas = C.mallas.map((m) => { const g1 = new T.BufferGeometry(); for (const q in m.attributes) g1.setAttribute(q, m.attributes[q]); g1.setAttribute('aMu', aMu); g1.setAttribute('aZe', aZe); g1.setIndex(m.index); return g1; }); const g = new T.Group(); const B = {};
    const lista = orden.map((h) => { const b = new T.Bone(); g.add(b); B[h] = b; return b; });
    const inv = orden.map((h) => new T.Matrix4().makeTranslation(-J[h].x, -J[h].y, -J[h].z));
    const mat = porcelana(); const malla = new T.SkinnedMesh(mallas[1], mat); malla.frustumCulled = false; malla.castShadow = malla.receiveShadow = true; malla.bind(new T.Skeleton(lista, inv), new T.Matrix4()); g.add(malla);
    const [X, Y, Z] = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)]; const q = new T.Matrix4();
    const cuadro = (y, f, d) => { const x = y.clone().cross(f).normalize(); return d.setFromRotationMatrix(q.makeBasis(x, y, x.clone().cross(y).normalize())); };
    const [qa, qb] = [new T.Quaternion(), new T.Quaternion()]; const giro = (y0, f0, y1, z1) => cuadro(y1, z1, qa).clone().multiply(cuadro(y0, f0, qb).invert());
    const pone = (n, p, d) => { B[n].position.copy(p); B[n].quaternion.copy(d); }; const P = (n) => J[n]; const dir = (a, b) => J[b].clone().sub(J[a]).normalize(); const dist = (a, b) => J[a].distanceTo(J[b]);
    const dosHuesos = (a, c, l1, l2, polo) => { const d = c.clone().sub(a); const n = Math.max(Math.abs(l1 - l2) + 0.01, Math.min(d.length(), (l1 + l2) * 0.9985)); const u = d.normalize(); const e = (l1 * l1 - l2 * l2 + n * n) / (2 * n); const h = Math.sqrt(Math.max(0, l1 * l1 - e * e)); const p = polo.clone().addScaledVector(u, -polo.dot(u)); if (p.lengthSq() < 1e-6) p.set(0, 0, 1).addScaledVector(u, -u.z); p.normalize(); return [a.clone().addScaledVector(u, e).addScaledVector(p, h), a.clone().addScaledVector(u, n), p]; };
    const CAD = V(0, J.thigh_l.y, J.thigh_l.z); const nud = dist('hand_l', 'middle_01_l');
    const DEDO = { 'puño': [0.42, 1.95, 3.1], abierta: [0.12, 0.26, 0.36], apoyada: [0.05, 0.1, 0.14], gancho: [0.2, 1.2, 2.3] };
    const PULGAR = [[0.74, -0.5, 0.34], [0.84, -0.54, -0.12], [0.7, -0.3, -0.66]].map((v) => V(...v).normalize());
    const MANO = {}; for (const [s, l] of [[1, '_l'], [-1, '_r']]) { const y = dir('hand' + l, 'middle_01' + l); const c = J['index_01' + l].clone().sub(J['pinky_01' + l]); c.addScaledVector(y, -c.dot(y)).normalize(); const d = c.clone().cross(y).multiplyScalar(s).normalize(); MANO[l] = { y, c, d }; }
    const DEDOS = {}; for (const l of ['_l', '_r']) for (const d of ['index', 'middle', 'ring', 'pinky']) { const { y, d: dz } = MANO[l]; DEDOS[d + l] = [1, 2, 3].map((f) => { const v = dir(`${d}_0${f}${l}`, `${d}_0${f + 1}${l}`); return Math.atan2(-v.dot(dz), v.dot(y)); }); }
    /**
     * Los huesos de ayuda: giran una parte de lo que gira la articulación (¼, ½ y ¾), para que la carne se reparta alrededor y no se aplaste al doblar.
     * `desvio` dice por qué lado va el camino cuando el giro es casi una media vuelta (el brazo, de colgado a bien arriba).
     */
    const DESVIO = { hombro: { _l: V(0.8, 0, 0.6), _r: V(-0.8, 0, 0.6) }, cadera: { _l: V(0.3, 0, 0.95), _r: V(-0.3, 0, 0.95) } };
    const arco = (a, b) => new T.Quaternion().setFromUnitVectors(a, b); const sobre = (e, a) => new T.Quaternion().setFromAxisAngle(e, a);
    const deEje = (S, R, eje) => { const t = S.clone().invert().multiply(R); const a = 2 * Math.atan2(t.x * eje.x + t.y * eje.y + t.z * eje.z, t.w); return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; };
    const partes = (Qp, Qh, eje, des) => {
      const R = Qp.clone().invert().multiply(Qh); const d1 = eje.clone().applyQuaternion(R); const me = eje.clone().add(d1); if (des) me.addScaledVector(des, (1 - eje.dot(d1)) * 0.175); me.normalize();
      const S1 = arco(eje, me); const an = deEje(arco(me, d1).multiply(S1), R, eje);
      return (f) => Qp.clone().multiply(f <= 0.5 ? arco(eje, eje.clone().lerp(me, f * 2).normalize()) : arco(me, me.clone().lerp(d1, f * 2 - 1).normalize()).multiply(S1)).multiply(sobre(eje, an * f));
    };
    const ayuda = (n, l, Qp, Qh, eje, donde, des) => { const c = B[`${n}_3${l}`] ? 3 : B[`${n}_1${l}`] ? 1 : 0; if (!c) return; const g2 = partes(Qp, Qh, eje, des); for (let i = 1; i <= c; i++) { const f = i / (c + 1); pone(`${n}_${i}${l}`, typeof donde === 'function' ? donde(f) : donde, g2(f)); } };
    /** El dato de un lado: `punta: [x, y, z]` se espeja; `puntas: [[…], […]]` va uno por lado (derecho, izquierdo). */
    const lado = (p, n, i, s, si) => { const l = p[n + 's']; const v = l?.[i] ?? p[n] ?? si; return l?.[i] ? V(...v) : V(v[0] * s, v[1], v[2]); };
    /** El tronco de una pose: cadera, columna y pecho. Cada tramo de la columna gira un poco más que el de abajo. */
    const troncoDe = (p) => {
      const pel = V(...p.pel); const giroX = (a) => new T.Quaternion().setFromAxisAngle(X, a); const tor = p.torsion ?? 0; const lad = p.ladeo ?? 0; const cur = p.curva ?? 0;
      const eje = new T.Quaternion().setFromAxisAngle(Y, p.mira ?? 0).multiply(new T.Quaternion().setFromAxisAngle(Z, p.vuelco ?? 0));
      const tronco = (f) => eje.clone().multiply(new T.Quaternion().setFromAxisAngle(Z, lad * f)).multiply(giroX(p.inc + cur * f)).multiply(new T.Quaternion().setFromAxisAngle(Y, tor * f));
      const Q = tronco(0);
      const suelas = [0, 1].map((i) => lado(p, 'suela', i, i ? 1 : -1, [0, 1, 0]).normalize());
      const pies = p.pies || p.tobillos ? [0, 1].map((i) => (p.tobillos?.[i] ? V(...p.tobillos[i]) : V(...p.pies[i]).addScaledVector(suelas[i], med.tob))) : null;
      // Si las piernas no llegan al piso, baja la cadera lo que haga falta.
      if (!p.libre && pies) for (const i of [0, 1]) { const s = i ? 1 : -1; const dx = pel.x + s * med.cx - pies[i].x; const dz = pel.z - pies[i].z; const m = med.pierna * 0.996; const tope = pies[i].y + Math.sqrt(Math.max(0.01, m * m - dx * dx - dz * dz)); if (pel.y > tope && pel.y < tope + 0.25) pel.y = tope; }
      const deCadera = (v) => v.clone().sub(CAD).applyQuaternion(Q).add(pel);
      let [ant, pos, qq] = ['pelvis', deCadera(P('pelvis')), Q]; const TR = [['pelvis', pos, Q]];
      for (const [n, f] of [['spine_01', 0.28], ['spine_02', 0.62], ['spine_03', 1]]) { pos = pos.clone().add(P(n).clone().sub(P(ant)).applyQuaternion(qq)); qq = tronco(f); TR.push([n, pos, qq]); ant = n; }
      const Qt3 = qq; const base3 = pos; const enPecho = (v) => v.clone().sub(P('spine_03')).applyQuaternion(Qt3).add(base3);
      return { pel, Q, Qt3, TR, eje, tronco, giroX, cur, suelas, pies, deCadera, enPecho };
    };
    /** El hombro acompaña cuando la mano sube: dónde quedan la clavícula y el hombro del lado `i` con la mano en `mano`. */
    const hombroDe = (A, p, i, mano) => {
      const s = i ? 1 : -1; const l = i ? '_l' : '_r'; const enc = Array.isArray(p.encoge) ? p.encoge[i] : p.encoge ?? 0; const ade = Array.isArray(p.adelanta) ? p.adelanta[i] : p.adelanta ?? 0;
      const cl = A.enPecho(P('clavicle' + l)); const h0 = A.enPecho(P('upperarm' + l)); const al = Math.acos(lim(mano.clone().sub(h0).normalize().dot(V(0, -1, 0).applyQuaternion(A.Qt3)), -1, 1));
      const Qk = A.Qt3.clone().multiply(new T.Quaternion().setFromAxisAngle(Z, s * (Math.max(0, al - 1) * 0.3 - 0.06 + enc))).multiply(new T.Quaternion().setFromAxisAngle(Y, s * -ade));
      return { cl, Qk, h: cl.clone().add(P('upperarm' + l).clone().sub(P('clavicle' + l)).applyQuaternion(Qk)) };
    };
    /** Para escribir gestos: el hombro ya acomodado, con la mano en `mano`. */
    med.hombro = (p, i, mano) => { const { h } = hombroDe(troncoDe(p), p, i, V(...mano)); return [h.x, h.y, h.z]; };
    /** Para escribir gestos: dónde queda en la pose un lugar del pecho. `v`: de costado, desde la cadera para arriba y para adelante, con el cuerpo de pie. */
    med.enPecho = (p, [x, y, z]) => { const v = troncoDe(p).enPecho(V(x, y + CAD.y, z + CAD.z)); return [v.x, v.y, v.z]; };
    /**
     * Para escribir gestos: los dos brazos por sus ángulos. `hum` es para dónde va el brazo y `ante` el antebrazo (se espejan);
     * `dorso`, hacia dónde mira el dorso de la mano. Con una lista de dos, va uno por lado. Devuelve las manos, los codos y los
     * dorsos listos para la pose, y en `mangos` para dónde queda el mango de lo que lleva en cada mano.
     */
    med.brazos = (p, hum, ante, dorso) => {
      const A = troncoDe(p); const r = { manos: [], codosEn: [], dorsos: [], mangos: [] }; const de = (v, i, s) => (Array.isArray(v[0]) ? V(...v[i]) : V(v[0] * s, v[1], v[2])).normalize();
      for (const i of [0, 1]) {
        const s = i ? 1 : -1; const [u, w, d] = [hum, ante, dorso].map((v) => de(v, i, s)); d.addScaledVector(w, -d.dot(w)).normalize();
        let ma = A.enPecho(P(i ? 'upperarm_l' : 'upperarm_r')).addScaledVector(u, med.humero).addScaledVector(w, 0.3); let co;
        for (let v = 0; v < 5; v++) { const { h } = hombroDe(A, p, i, ma); co = h.clone().addScaledVector(u, med.humero); ma = co.clone().addScaledVector(w, med.antebrazo).addScaledVector(d, -0.029); }
        r.manos.push([ma.x, ma.y, ma.z]); r.codosEn.push([co.x, co.y, co.z]); r.dorsos.push([d.x, d.y, d.z]); const g = w.clone().cross(d); r.mangos.push([g.x, g.y, g.z]);
      }
      return r;
    };
    /** Hacia dónde va el codo cuando se pide la línea del antebrazo; si queda justo sobre el brazo estirado, decide `si`. */
    const haciaCodo = (v, u, si) => { u.normalize(); return v.addScaledVector(u, -v.dot(u)).addScaledVector(si.normalize(), 0.035); };
    const poner = (p) => {
      const A = troncoDe(p); const { Qt3, eje, tronco, giroX, cur, suelas, pies, deCadera, enPecho } = A;
      for (const [n, pos, q] of A.TR) pone(n, pos, q);
      const Qc = p.miraA ? tronco(1).slerp(eje, 1 - (p.cab ?? 0.55)) : eje.clone().multiply(giroX((p.inc + cur) * (p.cab ?? 0.55) + (p.cabeza ?? 0))); const Qn = Qt3.clone().slerp(Qc, 0.5).multiply(giroX(p.cuello ?? 0)); const cu = enPecho(P('neck_01')); pone('neck_01', cu, Qn); pone('Head', cu.clone().add(P('Head').clone().sub(P('neck_01')).applyQuaternion(Qn)), Qc);
      for (const [i, s, l] of [[0, -1, '_r'], [1, 1, '_l']]) {
        const n = (a) => a + l; const c = deCadera(P(n('thigh'))); const su = suelas[i]; const pu = lado(p, 'punta', i, s, [0.2, 0, 1]).normalize();
        const [ro, to, pr] = dosHuesos(c, pies[i], med.muslo, med.canilla, lado(p, 'rod', i, s, [0.15, 0, 1]));
        pone(n('thigh'), c, giro(dir(n('thigh'), n('calf')), Z, ro.clone().sub(c).normalize(), pr)); pone(n('calf'), ro, giro(dir(n('calf'), n('foot')), Z, to.clone().sub(ro).normalize(), pr));
        const Qp = giro(Y, Z, su, pu); pone(n('foot'), to, Qp); ayuda('cadera', l, A.Q, B[n('thigh')].quaternion, dir(n('thigh'), n('calf')), c, DESVIO.cadera[l]); ayuda('rodilla', l, B[n('thigh')].quaternion, B[n('calf')].quaternion, dir(n('calf'), n('foot')), ro); ayuda('tobillo', l, B[n('calf')].quaternion, Qp, Y, to); const Qd = p.dedos?.[i] ? Qp.clone().multiply(giroX(-p.dedos[i])) : Qp; pone(n('ball'), to.clone().add(P(n('ball')).clone().sub(P(n('foot'))).applyQuaternion(Qp)), Qd);
        // El brazo: el hombro acompaña cuando la mano sube, y la muñeca deja el agarre adentro del puño.
        const mano = V(...p.manos[i]); const { cl, Qk, h } = hombroDe(A, p, i, mano); pone(n('clavicle'), cl, Qk);
        const modo = Array.isArray(p.mano) ? p.mano[i] : p.mano ?? 'puño'; const ej = p.ejes?.[i] ? V(...p.ejes[i]).normalize() : p.palma ? V(-1, 0, 0) : X.clone(); const [L1, L2] = [med.humero, dist(n('lowerarm'), n('hand'))]; const polo = p.codosEn?.[i] ? V(...p.codosEn[i]).sub(h) : p.antebrazo ? haciaCodo(mano.clone().addScaledVector(lado(p, 'antebrazo', i, s).normalize(), -med.antebrazo).sub(h), mano.clone().sub(h), lado(p, 'codo', i, s, [0.5, -0.7, -0.5])) : lado(p, 'codo', i, s, [0.3, -1, -0.4]); const dor = p.dorsos?.[i] || p.dorso ? lado(p, 'dorso', i, s) : null;
        let y1 = mano.clone().sub(h).normalize(); let [co, mu, pc, dz] = [];
        if (p.apoya?.[i] != null) { const w = p.apoya[i]; const nn = lado(p, 'apoyo', i, s, [0, 1, 0]).normalize(); const fr = lado(p, 'dedosA', i, s, [0, 0, 1]).normalize(); if (p.codosEn?.[i]) y1 = mano.clone().sub(V(...p.codosEn[i])).normalize(); const dl = dor ?? nn; for (let v = 0; v < 9; v++) { dz = dl.clone().addScaledVector(y1, -dl.dot(y1)).normalize(); [co, mu] = dosHuesos(h, mano.clone().addScaledVector(y1, -(nud + 0.004)).addScaledVector(dz, 0.029), L1, L2, polo); y1.multiplyScalar(0.35).add(mu.clone().sub(co).normalize().multiplyScalar(0.65)).normalize(); } mu.lerp(mano.clone().addScaledVector(nn, 0.035).addScaledVector(fr, -nud * 0.75), w); y1.lerp(fr, w).normalize(); dz.lerp(nn, w); dz.addScaledVector(y1, -dz.dot(y1)).normalize(); [co, mu, pc] = dosHuesos(h, mu, L1, L2, polo.clone().normalize().lerp(lado(p, 'codoA', i, s, [0.6, 0.3, -1]).normalize(), w)); } else if (p.quiebre) { y1 = lado(p, 'quiebre', i, s).normalize(); dz = dor.clone().addScaledVector(y1, -dor.dot(y1)).normalize(); [co, mu, pc] = dosHuesos(h, mano.clone().addScaledVector(y1, -(nud + 0.004)).addScaledVector(dz, 0.029), L1, L2, polo); } else if (modo === 'apoyada') { const nn = lado(p, 'apoyo', i, s, [0, 1, 0]).normalize(); const fr = lado(p, 'dedosA', i, s, [0, 0, 1]).normalize(); mu = mano.clone().addScaledVector(nn, 0.035).addScaledVector(fr, -nud * 0.75); [co, mu, pc] = dosHuesos(h, mu, L1, L2, polo); dz = nn; y1 = fr; } else for (let v = 0; v < 9; v++) { dz = dor ? dor.clone().addScaledVector(y1, -dor.dot(y1)).normalize() : y1.clone().cross(ej).normalize(); [co, mu, pc] = dosHuesos(h, mano.clone().addScaledVector(y1, -(nud + 0.004)).addScaledVector(dz, 0.029), L1, L2, polo); y1 = v < 8 ? y1.multiplyScalar(0.35).add(mu.clone().sub(co).normalize().multiplyScalar(0.65)).normalize() : mu.clone().sub(co).normalize(); }
        const at = pc.clone().negate(); const M = MANO[l]; const ya = mu.clone().sub(co).normalize(); const Qb = giro(dir(n('upperarm'), n('lowerarm')), Z, co.clone().sub(h).normalize(), at); const Qa = giro(dir(n('lowerarm'), n('hand')), Z, ya, at); const Qm = giro(M.y, M.d, y1, dz); pone(n('upperarm'), h, Qb);
        if (B[n('giro_1')]) { /* el antebrazo gira de a poco hasta la muñeca, y la muñeca solo se dobla */
          const ea = dir(n('lowerarm'), n('hand')); const R = Qa.clone().invert().multiply(Qm); const an = deEje(arco(ea, ea.clone().applyQuaternion(R)), R, ea); const ante = (b, f) => pone(n(b), co.clone().add(P(n(b)).clone().sub(P(n('lowerarm'))).applyQuaternion(Qa)), Qa.clone().multiply(sobre(ea, an * f)));
          ante('lowerarm', 0); ante('giro_1', 1 / 3); ante('twist', 2 / 3); ante('giro_3', 1); const gh = enPecho(P(n('upperarm')));
          ayuda('hombro', l, Qt3, Qb, dir(n('upperarm'), n('lowerarm')), (f) => gh.clone().lerp(h, f), DESVIO.hombro[l]); ayuda('codo', l, Qb, Qa, ea, co); ayuda('muneca', l, B[n('giro_3')].quaternion, Qm, ea, mu);
        } else { const Qf0 = Qa.clone().slerp(Qm, modo === 'apoyada' ? 0.12 : 0.3); pone(n('lowerarm'), co, Qf0); pone(n('twist'), co.clone().add(P(n('twist')).clone().sub(P(n('lowerarm'))).applyQuaternion(Qf0)), Qa.clone().slerp(Qm, modo === 'apoyada' ? 0.35 : 0.7)); }
        pone(n('hand'), mu, Qm);
        const cierra = p.cierra?.[i] ?? (p.apoya?.[i] != null ? DEDO.abierta.map((x, j) => x + (DEDO.apoyada[j] - x) * p.apoya[i]) : null) ?? DEDO[modo] ?? DEDO['puño']; const eg = M.y.clone().cross(M.d).multiplyScalar(-1).normalize();
        for (const d of ['index', 'middle', 'ring', 'pinky']) { let pos = mu.clone().add(P(n(d + '_01')).clone().sub(P(n('hand'))).applyQuaternion(Qm)); for (let f = 1; f <= 3; f++) { const b = n(`${d}_0${f}`); const Qf = Qm.clone().multiply(new T.Quaternion().setFromAxisAngle(eg, cierra[f - 1] - DEDOS[d + l][f - 1])); pone(b, pos, Qf); pos = pos.clone().add(P(n(`${d}_0${f + 1}`)).clone().sub(P(b)).applyQuaternion(Qf)); } }
        let pp = mu.clone().add(P(n('thumb_01')).clone().sub(P(n('hand'))).applyQuaternion(Qm)); for (let f = 1; f <= 3; f++) { const b = n(`thumb_0${f}`); let Qh = Qm; if (modo === 'puño' || modo === 'gancho') { const t = PULGAR[f - 1]; const meta = M.y.clone().multiplyScalar(t.x).addScaledVector(M.d, t.y).addScaledVector(M.c, t.z).normalize(); Qh = Qm.clone().multiply(new T.Quaternion().setFromUnitVectors(dir(b, n(`thumb_0${f + 1}`)), meta)); } pone(b, pp, Qh); pp = pp.clone().add(P(n(`thumb_0${f + 1}`)).clone().sub(P(b)).applyQuaternion(Qh)); }
      }
    };
    const u = mat.userData.u;
    /** Con el brazo arriba, la axila toma su otra forma: cuánto, de cada lado. */
    const [v1, v2] = [V(0, 0, 0), V(0, 0, 0)]; const sube = (l, s) => { v1.set(s * brazo.eje[0], brazo.eje[1], brazo.eje[2]); v2.copy(v1).applyQuaternion(B.spine_03.quaternion); v1.applyQuaternion(B['upperarm' + l].quaternion); return suave(lim((v1.angleTo(v2) - brazo.desde) / (brazo.lleno - brazo.desde))); };
    const R = REPARTO({ poner, malla }, huesos, T, orden); const acomoda = (p) => { R.poner(p); u.uAx.value.set(sube('_r', 1), sube('_l', -1)); };
    const esq = malla.skeleton; const actualiza = esq.update.bind(esq); esq.update = () => {};
    return { g, malla, mallas, poner: acomoda, huesos: actualiza, quien: k, med, u, detalle: (d) => { malla.geometry = mallas[d]; }, sombra: (v) => { malla.castShadow = v; },
      /** Qué músculos se encienden: { cuadriceps: 1, gluteos: 0.5 }. `f` es cuánta luz: un número para todos, o una función zona → [derecha, izquierda]. */
      musculos: (o, f = 1) => { const [I, L] = [u.uInt.value, u.uFuerza.value]; I.fill(0); const zs = Object.keys(o).filter((n) => MUSCULOS[n] && n !== 'lumbares').map((n) => MUSCULOS[n]).sort((a, b) => a - b); if (zs.join() !== prendida) { prendida = zs.join(); const m = zs.length ? mancha(k, zs) : null; if (m) { aMu.array.set(m.mu); aZe.array.set(m.ze); aZe.needsUpdate = true; } else aMu.array.fill(0); aMu.needsUpdate = true; } for (const [n, v] of Object.entries(o)) { const z = MUSCULOS[n]; if (!z) continue; const [d, i] = typeof f === 'function' ? f(n) : [f, f]; if (Math.max(d, i) < 0.02) continue; I[z] = v; L[z * 2] = d; L[z * 2 + 1] = i; } } };
  };
  return { cuerpo, persona, porcelana, texturas, uTono, hay, dos: () => !!(window.CUERPOS.mujer && window.CUERPOS.hombre) };
})();
