/**
 * El cuerpo de BE Clínica: piel de vidrio, huesos, órganos y músculos. Es un módulo aparte, que se trae recién al entrar.
 * `BE_CUERPO_CLINICA.montar(caja, avisos)` dibuja adentro de `caja` y devuelve cómo manejarlo.
 * - Se dibuja solo cuando algo cambia: quieto, no gasta.
 * - Con «menos movimiento» pedido en el aparato, no viaja: aparece donde va.
 */
'use strict';
(() => {
  const LUGAR = '/clinica-3d/';
  const QUIEN = 'mujer';
  const DEDOS = ['thumb0', 'thumb1', 'thumb2', ...['index', 'middle', 'ring', 'pinky'].flatMap((d) => [1, 2, 3].map((i) => d + i))].map((x) => 'h_' + x);
  /** Nombres que juntan varias piezas. */
  const JUNTOS = { MANOS: DEDOS, LUMBAR: [1, 2, 3, 4, 5].map((i) => 'h_vL' + i), PIEL: [], HOMBRO: ['m_supraes-', 'm_infraes-', 'm_subesc-', 'm_redmenor-', 'h_humero-', 'h_escapula-', 'h_clavicula-'] };
  const LADO = { '-': -1, '+': 1 };

  let datos = null;
  /** Los números del cuerpo, una sola vez por visita. Si no llegan, el próximo intento los vuelve a pedir. */
  const traerDatos = () =>
    (datos ??= (async () => {
      const r = await fetch(LUGAR + 'cuerpo.json');
      if (!r.ok) throw new Error('cuerpo.json');
      const D = await r.json();
      const BUF = {};
      await Promise.all(
        ['comun', QUIEN].map(async (f) => {
          const b = await fetch(`${LUGAR}${f}.bin`);
          if (!b.ok) throw new Error(f);
          const junto = await new Response(b.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
          BUF[f] = desarmar(junto, ...D.arch[f]);
        }),
      );
      return { D, BUF };
    })().catch((e) => {
      datos = null;
      throw e;
    }));

  /** Cada número viene como la diferencia con el anterior y por columnas: así pesa la mitad. */
  function desarmar(buf, largo, partes) {
    const e = new Uint8Array(buf);
    const sale = new ArrayBuffer(largo);
    let q = 0;
    for (let k = 0; k < partes.length; k += 4) {
      const [p, bytes, paso, n] = partes.slice(k, k + 4);
      const N = paso * n;
      const o = bytes === 2 ? new Uint16Array(sale, p, N) : new Uint8Array(sale, p, N);
      for (let c = 0; c < paso; c++) {
        let a = 0;
        for (let i = 0; i < n; i++) {
          const j = q + c * n + i;
          const v = bytes === 2 ? e[j] | (e[j + N] << 8) : e[j];
          a += (v >>> 1) ^ -(v & 1);
          o[i * paso + c] = a;
        }
      }
      q += N * bytes;
    }
    return sale;
  }

  async function montar(caja, { alCortarse } = {}) {
    const T = window.THREE;
    const { D, BUF } = await traerDatos();
    const lz = document.createElement('canvas');
    lz.setAttribute('aria-hidden', 'true');
    const R = new T.WebGLRenderer({ canvas: lz, antialias: true, alpha: true });
    caja.append(lz);
    R.setPixelRatio(Math.min(devicePixelRatio, 2));
    R.toneMapping = T.ACESFilmicToneMapping;
    const quieto = matchMedia('(prefers-reduced-motion: reduce)');
    const oscuro = () => document.documentElement.dataset.tema === 'azul-noche';

    const E = new T.Scene();
    const cam = new T.PerspectiveCamera(24, 1, 0.02, 20);
    const ambiente = new T.HemisphereLight(0xffffff, 0x4a6078, 1.5);
    const sol = new T.DirectionalLight(0xffffff, 2.5);
    const canto = new T.DirectionalLight(0xbfe6ff, 1.5);
    const luces = new T.Group();
    sol.position.set(-1.2, 2.1, 2.6);
    canto.position.set(2.2, 0.8, -1.4);
    luces.add(sol, canto);
    E.add(ambiente, luces);

    const celeste = new T.Color();
    const loza = new T.Color();
    const aire = new T.Color();
    const vidrio = (t, k = 1) =>
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { c: { value: new T.Color() }, k: { value: k }, t: { value: t } },
        vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
        fragmentShader: 'uniform vec3 c;uniform float k,t;varying vec3 n,v;void main(){float f=1.-abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(c,(.035+.62*pow(f,2.6)+t*(.05+.10*pow(f,1.5)))*k);}',
      });
    const porcelana = () => new T.MeshPhysicalMaterial({ roughness: 0.54, clearcoat: 0.16, clearcoatRoughness: 0.46, transparent: true });
    const piel = vidrio(0);
    const ropa = vidrio(1);
    const huesoDeVidrio = vidrio(0.2, 0);
    const hueso = porcelana();
    hueso.opacity = 0;

    const fichas = Object.fromEntries(D.piezas.map((d) => [d.n, d]));
    const formas = {};
    const mallas = {};
    const G = new T.Group();
    E.add(G);

    function forma(clave) {
      if (formas[clave]) return formas[clave];
      const lado = LADO[clave.slice(-1)];
      const d = fichas[lado ? clave.slice(0, -1) : clave];
      if (!d) return null;
      // Lo que viene en par se guarda de un solo lado: el otro es su espejo.
      const s = lado === 1 ? -1 : 1;
      const a = new Int16Array(BUF[QUIEN], d[QUIEN], d.nv * 3);
      const pos = new Float32Array(d.nv * 3);
      for (let i = 0; i < pos.length; i++) pos[i] = (a[i] / 15000) * (i % 3 ? 1 : s);
      let caras = new Uint16Array(BUF.comun, d.f, d.ni);
      if (s < 0) {
        caras = caras.slice();
        for (let i = 0; i < caras.length; i += 3) {
          const x = caras[i];
          caras[i] = caras[i + 1];
          caras[i + 1] = x;
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      g.setIndex(new T.BufferAttribute(caras, 1));
      g.computeVertexNormals();
      g.computeBoundingBox();
      return (formas[clave] = g);
    }
    const abrir = (nombres) => [...new Set(nombres.flatMap((n) => JUNTOS[n] ?? [n]).flatMap((n) => (fichas[n]?.par ? [n + '-', n + '+'] : fichas[n] || fichas[n.slice(0, -1)] ? [n] : [])))];

    D.cuerpos[QUIEN].forEach((d, i) => {
      const a = new Int16Array(BUF[QUIEN], d.p, d.nv * 3);
      const pos = new Float32Array(a.length);
      for (let j = 0; j < pos.length; j++) pos[j] = a[j] / 15000;
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      g.setAttribute('normal', new T.BufferAttribute(new Int8Array(BUF[QUIEN], d.n, d.nv * 3), 3, true));
      g.setIndex(new T.BufferAttribute(new Uint16Array(BUF[QUIEN], d.f, d.ni), 1));
      const m = new T.Mesh(g, i ? ropa : piel);
      m.renderOrder = 8 + i;
      G.add(m);
    });
    // El esqueleto entero en una sola malla: sirve de fondo, de vidrio o de porcelana.
    const huesos = Object.keys(fichas)
      .filter((n) => /^h_/.test(n) && !/^h_ojo/.test(n))
      .flatMap((n) => (fichas[n].par ? [n + '-', n + '+'] : [n]))
      .map(forma);
    const P = new Float32Array(huesos.reduce((s, g) => s + g.attributes.position.count, 0) * 3);
    const N = new Float32Array(P.length);
    const F = new Uint32Array(huesos.reduce((s, g) => s + g.index.count, 0));
    let v = 0;
    let f = 0;
    for (const g of huesos) {
      P.set(g.attributes.position.array, v * 3);
      N.set(g.attributes.normal.array, v * 3);
      for (let i = 0; i < g.index.count; i++) F[f + i] = g.index.array[i] + v;
      v += g.attributes.position.count;
      f += g.index.count;
    }
    const esqueleto = new T.BufferGeometry();
    esqueleto.setAttribute('position', new T.BufferAttribute(P, 3));
    esqueleto.setAttribute('normal', new T.BufferAttribute(N, 3));
    esqueleto.setIndex(new T.BufferAttribute(F, 1));
    const lleno = new T.Mesh(esqueleto, hueso);
    const transparente = new T.Mesh(esqueleto, huesoDeVidrio);
    lleno.renderOrder = 1;
    transparente.renderOrder = 5;
    G.add(lleno, transparente);

    function pieza(clave) {
      if (mallas[clave]) return;
      const g = forma(clave);
      if (!g) return;
      const m = new T.Mesh(g, porcelana());
      Object.assign(m.material, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, opacity: 0 });
      m.renderOrder = 2;
      m.userData.luz = 0;
      G.add(m);
      mallas[clave] = m;
    }

    // ── La cámara: dónde está (V) y a dónde va (M)
    const V = { x: 0, y: 0.9, z: 0.02, d: 5, a: 0, e: 0.04 };
    const M = { ...V };
    let pide = { luz: [] };
    let encendidas = new Set();
    let conHuesos = 0;
    let marco = 0;
    let antes = 0;
    let vivo = true;
    let llego = false;

    function encuadrar() {
      const [w, h] = [caja.clientWidth, caja.clientHeight];
      if (!w || !h) return;
      const alto = pide.alto || 1.8;
      const c = new T.Vector3(0, D.alto[QUIEN] / 2, 0.02);
      if (pide.foco) {
        const b = new T.Box3();
        for (const k of abrir(pide.foco)) b.union(forma(k).boundingBox);
        if (!b.isEmpty()) b.getCenter(c);
      }
      Object.assign(M, { x: c.x, y: c.y, z: c.z, d: Math.max(alto / 2, (alto * 0.42) / (w / h)) / Math.tan((cam.fov * Math.PI) / 360) + 0.06 });
      // La primera vez aparece donde va: no llega viajando.
      if (!llego) Object.assign(V, M);
      llego = true;
    }
    function pon(p) {
      pide = p;
      encendidas = new Set(abrir(p.luz));
      encendidas.forEach(pieza);
      conHuesos = p.huesos ? 1 : 0;
      M.a = p.giro ?? 0;
      M.e = p.arriba ?? 0.04;
      // Por el lado más corto, aunque se lo haya dado vuelta varias veces.
      V.a = Math.atan2(Math.sin(V.a - M.a), Math.cos(V.a - M.a)) + M.a;
      encuadrar();
      despertar();
    }
    function colores() {
      const o = oscuro();
      celeste.set(o ? 0x26c4f0 : 0x1f7fd0);
      loza.set(o ? 0xc3cbd6 : 0xb9c7da);
      aire.set(o ? 0x9fd4f5 : 0x4d7096);
      for (const m of [piel, huesoDeVidrio]) m.uniforms.c.value.copy(aire);
      ropa.uniforms.c.value.set(o ? 0x6fa8d8 : 0x2f5583);
      hueso.color.copy(loza);
      ambiente.groundColor.set(o ? 0x33506b : 0x8fa3ba);
      R.toneMappingExposure = o ? 0.92 : 1.12;
      despertar();
    }

    /** Un cuadro. Si todo llegó a donde iba, no pide otro. */
    function cuadro(t) {
      marco = 0;
      if (!vivo) return;
      const dt = antes ? Math.min(0.05, (t - antes) / 1000) : 0.016;
      antes = t;
      const k = quieto.matches ? 1 : 1 - Math.exp(-dt * 5);
      let falta = 0;
      const ir = (a, b) => {
        falta += Math.abs(b - a);
        return a + (b - a) * k;
      };
      for (const q in V) V[q] = ir(V[q], M[q]);
      hueso.opacity = ir(hueso.opacity, conHuesos);
      hueso.depthWrite = hueso.opacity > 0.5;
      lleno.visible = hueso.opacity > 0.02;
      huesoDeVidrio.uniforms.k.value = ir(huesoDeVidrio.uniforms.k.value, conHuesos ? 0 : 0.5);
      transparente.visible = huesoDeVidrio.uniforms.k.value > 0.01;
      const enLaPiel = pide.luz.includes('PIEL');
      const cuantaPiel = enLaPiel ? 2.4 : conHuesos && pide.alto < 1 ? 0.55 : 1;
      piel.uniforms.k.value = ir(piel.uniforms.k.value, cuantaPiel);
      ropa.uniforms.k.value = ir(ropa.uniforms.k.value, Math.min(1, cuantaPiel));
      piel.uniforms.c.value.lerp(enLaPiel ? celeste : aire, k);
      for (const n in mallas) {
        const m = mallas[n];
        const luz = (m.userData.luz = ir(m.userData.luz, encendidas.has(n) ? 1 : 0));
        m.visible = luz > 0.02;
        m.material.opacity = luz;
        m.material.depthWrite = luz > 0.5;
        m.material.color.copy(loza).lerp(celeste, luz * 0.85);
        m.material.emissive.copy(celeste).multiplyScalar(luz * (oscuro() ? 0.16 : 0.08));
      }
      const ce = Math.cos(V.e);
      cam.position.set(V.x + Math.sin(V.a) * ce * V.d, V.y + Math.sin(V.e) * V.d, V.z + Math.cos(V.a) * ce * V.d);
      cam.lookAt(V.x, V.y, V.z);
      luces.rotation.y = V.a;
      R.render(E, cam);
      if (falta > 1e-4) despertar();
      else antes = 0;
    }
    function despertar() {
      if (vivo && !marco) marco = requestAnimationFrame(cuadro);
    }

    const girar = (a) => {
      M.a += a;
      despertar();
    };
    const acercar = (x) => {
      M.d = Math.min(7, Math.max(0.35, M.d * x));
      despertar();
    };
    const dedos = new Map();
    let pinza = 0;
    lz.onpointerdown = (e) => {
      dedos.set(e.pointerId, [e.clientX, e.clientY]);
      lz.setPointerCapture(e.pointerId);
    };
    lz.onpointermove = (e) => {
      const d = dedos.get(e.pointerId);
      if (!d) return;
      dedos.set(e.pointerId, [e.clientX, e.clientY]);
      if (dedos.size === 2) {
        const [a, b] = [...dedos.values()];
        const q = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinza) acercar(pinza / q);
        pinza = q;
        return;
      }
      if (e.pointerType === 'mouse') M.e = Math.min(1.2, Math.max(-0.5, M.e + (e.clientY - d[1]) * 0.005));
      girar((d[0] - e.clientX) * 0.008);
      V.a = M.a;
    };
    lz.onpointerup = lz.onpointercancel = (e) => {
      dedos.delete(e.pointerId);
      pinza = 0;
    };
    lz.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      if (vivo) alCortarse?.();
    });

    const medir = new ResizeObserver(() => {
      const [w, h] = [caja.clientWidth, caja.clientHeight];
      if (!w || !h || !vivo) return;
      R.setSize(w, h, false);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
      encuadrar();
      despertar();
    });
    medir.observe(caja);
    const tema = new MutationObserver(colores);
    tema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] });
    colores();

    return {
      pon,
      girar,
      acercar,
      fuera: () => {
        vivo = false;
        cancelAnimationFrame(marco);
        medir.disconnect();
        tema.disconnect();
        G.traverse((m) => {
          m.geometry?.dispose();
          m.material?.dispose();
        });
        R.dispose();
        R.forceContextLoss();
        lz.remove();
      },
    };
  }

  window.BE_CUERPO_CLINICA = { montar };
})();
