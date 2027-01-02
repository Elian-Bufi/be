/**
 * El cuerpo de BE Clínica: piel de vidrio, huesos, órganos y músculos. Es un módulo aparte, que se trae recién al entrar.
 * `BE_CUERPO_CLINICA.montar(caja, avisos)` dibuja adentro de `caja` y devuelve cómo manejarlo.
 * - Se dibuja solo cuando algo cambia: quieto, no gasta.
 * - Con «menos movimiento» pedido en el aparato, no viaja: aparece donde va.
 * - `esqueleto: true` pone todo el esqueleto de porcelana, de fondo: lo encendido se dibuja encima y no queda tapado.
 * - `brazo` mueve el derecho: `{ grados, cabeza }`, desde la cabeza del húmero.
 * - `alDibujar` avisa después de cada cuadro, con cuánto va del viaje: con `donde` se sabe en qué lugar de la caja quedó una pieza.
 * - De una pieza se puede nombrar un pedazo: `aorta@y:1.06:1.13` es lo que queda entre esas dos alturas.
 * - `piel` es cuánto se ve la piel, si tiene que verse más que de costumbre (1 es lo normal).
 * - `encima` es lo que se pone sobre el cuerpo (una cinta, un calibre). Lo arma `public/medir-3d/instrumentos.js`, si está traído.
 * - Una pieza puede estar encendida (`luz`), encendida suave (`suave`) o de porcelana (`loza`).
 */
'use strict';
(() => {
  const LUGAR = '/clinica-3d/';
  const QUIEN = 'mujer';
  const DEDOS = ['thumb0', 'thumb1', 'thumb2', ...['index', 'middle', 'ring', 'pinky'].flatMap((d) => [1, 2, 3].map((i) => d + i))].map((x) => 'h_' + x);
  /** Nombres que juntan varias piezas. */
  const JUNTOS = { MANOS: DEDOS, LUMBAR: [1, 2, 3, 4, 5].map((i) => 'h_vL' + i), PIEL: [], HOMBRO: ['m_supraes-', 'm_infraes-', 'm_subesc-', 'm_redmenor-', 'h_humero-', 'h_escapula-', 'h_clavicula-'] };
  const LADO = { '-': -1, '+': 1 };
  const PEDAZO = /^(.+)@([xyz]):(-?[\d.]+):(-?[\d.]+)$/;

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

  async function montar(caja, { alCortarse, alDibujar } = {}) {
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
    /** Hasta dónde llegó la onda que sale del corazón, en metros. Lejos, no se nota: la pieza se ve entera. */
    const SIN_ONDA = 9;
    const onda = { value: SIN_ONDA };
    /** Por dónde va el empuje del corazón, mientras se lo cuenta. */
    const empuje = { value: -1 };
    const porcelana = (conOnda) => {
      const m = new T.MeshPhysicalMaterial({ roughness: 0.54, clearcoat: 0.16, clearcoatRoughness: 0.46, transparent: true });
      if (!conOnda) return m;
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, { onda, empuje });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float lejos;').replace('#include <begin_vertex>', '#include <begin_vertex>\nlejos=distance(position,vec3(.015,1.27,.07));');
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float onda,empuje;varying float lejos;')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(lejos>onda)discard;totalEmissiveRadiance+=diffuse*.55*(smoothstep(.16,0.,onda-lejos)+exp(-pow((lejos-empuje)/.07,2.)));');
      };
      return m;
    };
    const piel = vidrio(0);
    const ropa = vidrio(1);
    const huesoDeVidrio = vidrio(0.2, 0);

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

    let laPiel = null;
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
      if (!i) laPiel = g;
    });
    // El esqueleto entero en una sola malla, de vidrio: es el fondo.
    // El brazo derecho va al final: cuando se mueve, el de fondo no se dibuja y queda uno solo.
    const BRAZO = abrir(['h_humero', 'h_radio', 'h_cubito', 'h_palma', ...DEDOS].map((n) => n + '-'));
    const claves = Object.keys(fichas)
      .filter((n) => /^h_/.test(n) && !/^h_ojo/.test(n))
      .flatMap((n) => (fichas[n].par ? [n + '-', n + '+'] : [n]))
      .filter((n) => !BRAZO.includes(n));
    const huesos = [...claves, ...BRAZO].map(forma);
    const sinElBrazo = claves.reduce((s, n) => s + forma(n).index.count, 0);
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
    const transparente = new T.Mesh(esqueleto, huesoDeVidrio);
    transparente.renderOrder = 5;
    G.add(transparente);
    // El mismo esqueleto, de porcelana. Al terminar borra lo lejos que está: así una costilla no tapa al corazón encendido.
    const deFondo = new T.Mesh(esqueleto, porcelana());
    deFondo.material.opacity = 0;
    deFondo.renderOrder = 1;
    deFondo.onAfterRender = () => pide.brazo || R.clearDepth();
    G.add(deFondo);
    /** Cuánto está abierto el brazo en la figura, en grados: desde la cabeza del húmero hasta el codo. */
    function enReposo(x, y) {
      const p = forma('h_humero-').attributes.position;
      const abajo = forma('h_humero-').boundingBox.min.y + 0.03;
      let [s, n] = [0, 0];
      for (let i = 0; i < p.count; i++) if (p.getY(i) < abajo) [s, n] = [s + p.getX(i), n + 1];
      return (Math.atan2(x - s / n, y - abajo) * 180) / Math.PI;
    }
    function moverElBrazo({ grados, cabeza } = {}) {
      const c = forma('h_humero-').boundingBox.getCenter(new T.Vector3());
      const [x, y] = cabeza ? [c.x + cabeza.adentro, c.y + cabeza.arriba] : [0, 0];
      const a = cabeza ? ((enReposo(x, y) - grados) * Math.PI) / 180 : 0;
      for (const n of BRAZO) {
        mallas[n]?.rotation.set(0, 0, a);
        mallas[n]?.position.set(x - x * Math.cos(a) + y * Math.sin(a), y - x * Math.sin(a) - y * Math.cos(a), 0);
      }
      esqueleto.setDrawRange(0, cabeza ? sinElBrazo : Infinity);
    }

    function pieza(clave) {
      if (mallas[clave]) return;
      const g = forma(clave);
      if (!g) return;
      const m = new T.Mesh(g, porcelana(/^(art_|aorta)/.test(clave)));
      Object.assign(m.material, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, opacity: 0 });
      m.renderOrder = 2;
      Object.assign(m.userData, { luz: 0, hay: 0 });
      G.add(m);
      mallas[clave] = m;
    }

    /**
     * El manguito del tensiómetro en el brazo izquierdo. Sale del mismo cuerpo: sigue al húmero, copia la forma de la piel y su borde de
     * abajo queda dos centímetros por encima del pliegue del codo.
     */
    let manguito = null;
    function ponerManguito(va) {
      if (manguito) manguito.visible = Boolean(va);
      if (!va || manguito) return;
      const hueso = ['h_humero-', 'h_humero+'].map(forma).find((g) => g.boundingBox.min.x + g.boundingBox.max.x > 0);
      const b = hueso.boundingBox;
      const largo = b.max.y - b.min.y;
      const punta = (sirve) => {
        const p = hueso.attributes.position.array;
        const c = new T.Vector3();
        let n = 0;
        for (let i = 0; i < p.length; i += 3) if (sirve(p[i + 1])) { c.x += p[i]; c.y += p[i + 1]; c.z += p[i + 2]; n++; }
        return c.divideScalar(n);
      };
      const abajo = punta((y) => y < b.min.y + largo * 0.12);
      const eje = punta((y) => y > b.max.y - largo * 0.12).sub(abajo).normalize();
      const u = new T.Vector3(0, 0, 1).addScaledVector(eje, -eje.z).normalize();
      const w = eje.clone().cross(u);
      // El pliegue está apenas por encima de donde termina el húmero. Alto: el de un manguito común.
      const [desde, alto] = [b.min.y + 0.035 - abajo.y, 0.125];
      const [pisos, lados] = [14, 56];
      // Solo la piel de alrededor del brazo: buscar en todo el cuerpo sería lento.
      const cerca = [];
      const [A, B, C] = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
      const { position, index } = { position: laPiel.attributes.position, index: laPiel.index };
      for (let i = 0; i < index.count; i += 3) {
        A.fromBufferAttribute(position, index.getX(i)).sub(abajo);
        const h = A.dot(eje);
        if (h > desde - 0.06 && h < desde + alto + 0.06 && A.lengthSq() - h * h < 0.0121) cerca.push(index.getX(i), index.getX(i + 1), index.getX(i + 2));
      }
      const rayo = new T.Ray();
      const toca = new T.Vector3();
      const radio = [];
      for (let p = 0; p <= pisos; p++) {
        rayo.origin.copy(abajo).addScaledVector(eje, desde + (alto * p) / pisos);
        const fila = [];
        for (let l = 0; l < lados; l++) {
          const g = (l / lados) * Math.PI * 2;
          rayo.direction.copy(u).multiplyScalar(Math.cos(g)).addScaledVector(w, Math.sin(g));
          let r = Infinity;
          for (let i = 0; i < cerca.length; i += 3) {
            A.fromBufferAttribute(position, cerca[i]);
            B.fromBufferAttribute(position, cerca[i + 1]);
            C.fromBufferAttribute(position, cerca[i + 2]);
            if (rayo.intersectTriangle(A, B, C, false, toca)) r = Math.min(r, toca.distanceTo(rayo.origin));
          }
          fila.push(r);
        }
        // Si un rayo se va hacia el tronco, vale lo que midieron los demás de su vuelta.
        const medio = [...fila].sort((x, y) => x - y)[lados >> 1];
        radio.push(fila.map((r) => Math.min(r, medio * 1.3)));
      }
      const parejo = (p, l) => {
        let s = 0;
        let n = 0;
        for (let i = -2; i <= 2; i++) for (let j = -3; j <= 3; j++) { const fila = radio[p + i]; if (fila) { s += fila[(l + j + lados) % lados]; n++; } }
        return s / n;
      };
      // Por afuera, el canto de arriba, por adentro y el de abajo: es una tela con espesor.
      const perfil = [...Array.from({ length: pisos + 1 }, (_, p) => [p, 0.0085]), [pisos, 0.0025], ...Array.from({ length: pisos + 1 }, (_, p) => [pisos - p, 0.0015]), [0, 0.0025], [0, 0.0085]];
      const pos = [];
      const caras = [];
      perfil.forEach(([p, aire], i) => {
        for (let l = 0; l < lados; l++) {
          const g = (l / lados) * Math.PI * 2;
          const r = parejo(p, l) + aire;
          A.copy(abajo).addScaledVector(eje, desde + (alto * p) / pisos).addScaledVector(u, Math.cos(g) * r).addScaledVector(w, Math.sin(g) * r);
          pos.push(A.x, A.y, A.z);
          if (!i) continue;
          const [x, y, x1, y1] = [(i - 1) * lados + l, i * lados + l, (i - 1) * lados + ((l + 1) % lados), i * lados + ((l + 1) % lados)];
          caras.push(x, x1, y, x1, y1, y);
        }
      });
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setIndex(caras);
      g.computeVertexNormals();
      const tela = new T.MeshPhysicalMaterial({ roughness: 0.54, clearcoat: 0.16, clearcoatRoughness: 0.46, side: T.DoubleSide });
      manguito = new T.Mesh(g, tela);
      manguito.renderOrder = 7;
      manguito.userData.pinta = () => tela.color.copy(loza);
      manguito.userData.pinta();
      G.add(manguito);
    }

    /** Los instrumentos de medir, si esa página los trajo. */
    let instrumentos = null;
    function ponerEncima(lista) {
      if (!instrumentos && lista && window.BE_INSTRUMENTOS) instrumentos = window.BE_INSTRUMENTOS.armar({ T, G, celeste, loza, quieto });
      instrumentos?.pon(lista);
    }

    // ── La cámara: dónde está (V) y a dónde va (M)
    const V = { x: 0, y: 0.9, z: 0.02, d: 5, a: 0, e: 0.04 };
    const M = { ...V };
    let pide = { luz: [] };
    let encendidas = new Set();
    let suaves = new Set();
    let deLoza = new Set();
    let marco = 0;
    let antes = 0;
    let vivo = true;
    let llego = false;
    let viaje = null;
    const mitades = {};

    /** La caja de una pieza. Con `lado`, la de una sola mitad: los dos riñones son una pieza sola. */
    function cajaDe(clave, lado) {
      const [, entera, eje, de, a] = PEDAZO.exec(clave) ?? [];
      if (!lado && !eje) return forma(clave).boundingBox;
      return (mitades[clave + lado] ??= (() => {
        const p = forma(entera ?? clave).attributes.position;
        const b = new T.Box3();
        const q = new T.Vector3();
        for (let i = 0; i < p.count; i++) {
          q.fromBufferAttribute(p, i);
          if (eje ? q[eje] >= de && q[eje] <= a : q.x * lado > 0) b.expandByPoint(q);
        }
        return b;
      })());
    }
    const TAN = Math.tan((cam.fov * Math.PI) / 360);

    function encuadrar() {
      const [w, h] = [caja.clientWidth, caja.clientHeight];
      if (!w || !h) return;
      const alto = pide.alto || 1.8;
      const c = new T.Vector3(0, D.alto[QUIEN] / 2, 0.02);
      const b = new T.Box3();
      if (pide.foco) {
        for (const k of pide.foco.flatMap((n) => (PEDAZO.test(n) ? [n] : abrir([n])))) b.union(cajaDe(k, pide.lado));
        if (!b.isEmpty()) b.getCenter(c);
      }
      if (pide.punto) c.fromArray(pide.punto);
      const P = pide.enPantalla;
      if (P) {
        // Cuánto mide un píxel a la distancia de la pieza. Con eso se corre la mirada hasta que la pieza cae donde se pidió.
        const px = 1 / P.porMetro;
        const [dx, dy] = [(P.x - w / 2) * px, (P.y - h / 2) * px];
        // Se corre de costado y para arriba como se ve, no como está parada: mirada desde arriba, subirla sería acercarla.
        const sube = Math.sin(M.e) * dy;
        Object.assign(M, { x: c.x - Math.cos(M.a) * dx - Math.sin(M.a) * sube, y: c.y + Math.cos(M.e) * dy, z: c.z + Math.sin(M.a) * dx - Math.cos(M.a) * sube, d: (px * h) / 2 / TAN });
      } else {
        if (pide.centro) c.y = pide.centro;
        // `medio`: a qué altura de la caja va el centro, si no es la mitad. Quien lo pide ya contó cuánto entra.
        const d = pide.medio === undefined ? Math.max(alto / 2, (alto * 0.42) / (w / h)) / TAN + 0.06 : alto / 2 / TAN;
        const baja = pide.medio === undefined ? 0 : ((pide.medio - h / 2) * 2 * TAN * d) / h;
        Object.assign(M, { x: c.x, y: c.y + baja, z: c.z, d });
      }
      // La primera vez aparece donde va: no llega viajando.
      if (!llego) Object.assign(V, M);
      llego = true;
    }
    /** Cambia lo que está encendido y deja la cámara donde está. */
    function encender(p) {
      pide = { ...pide, luz: p.luz, suave: p.suave, loza: p.loza, late: p.late, piel: p.piel, esqueleto: p.esqueleto, brazo: p.brazo };
      if (!p.late || quieto.matches) empuje.value = -1;
      encendidas = new Set(abrir(p.luz));
      suaves = new Set(abrir(p.suave ?? []));
      deLoza = new Set(abrir(p.loza ?? []));
      for (const n of [...encendidas, ...suaves, ...deLoza]) pieza(n);
      ponerEncima(p.encima);
      moverElBrazo(p.brazo);
      despertar();
    }
    function pon(p) {
      viaje = null;
      onda.value = SIN_ONDA;
      pide = p;
      encender(p);
      ponerManguito(p.manguito);
      M.a = p.giro ?? 0;
      M.e = p.arriba ?? 0.04;
      // Por el lado más corto, aunque se lo haya dado vuelta varias veces.
      V.a = Math.atan2(Math.sin(V.a - M.a), Math.cos(V.a - M.a)) + M.a;
      encuadrar();
    }
    /** De donde esté hasta `p`, en `ms`: sale despacio, llega despacio y avisa. */
    function viajar(p, ms, alLlegar) {
      const nueva = !llego;
      pon(p);
      viaje = { de: { ...V }, desde: 0, va: 0, ms: nueva || quieto.matches ? 0 : ms, alLlegar };
      if (p.recorre && viaje.ms) onda.value = 0.06;
    }
    const curva = (u) => u * u * u * (u * (u * 6 - 15) + 10);
    /** Un paso del viaje. Al acercarse, el lugar cambia junto con la distancia: así lo que se mira va derecho a su sitio. */
    function andar(t) {
      viaje.desde ||= t;
      const u = viaje.ms ? Math.min(1, (t - viaje.desde) / viaje.ms) : 1;
      const k = (viaje.va = curva(u));
      // La sangre sale del corazón y va llegando: las arterias aparecen a medida que pasa.
      if (pide.recorre && viaje.ms) onda.value = u < 1 ? 0.06 + 1.5 * u : SIN_ONDA;
      const { de } = viaje;
      V.d = de.d * (M.d / de.d) ** k;
      const falta = Math.abs(de.d - M.d) > 0.02 * M.d ? (V.d - M.d) / (de.d - M.d) : 1 - k;
      for (const q of ['x', 'y', 'z']) V[q] = M[q] + (de[q] - M[q]) * falta;
      for (const q of ['a', 'e']) V[q] = de[q] + (M[q] - de[q]) * k;
      return u === 1;
    }
    const lugar = new T.Vector3();
    /** En qué lugar de la caja se ve un punto del cuerpo, en píxeles. */
    function enPantalla(punto) {
      lugar.fromArray(punto).applyMatrix4(cam.matrixWorldInverse);
      const px = caja.clientHeight / (2 * TAN * -lugar.z);
      return { x: caja.clientWidth / 2 + lugar.x * px, y: caja.clientHeight / 2 - lugar.y * px, porMetro: px };
    }
    function donde(clave, lado) {
      const b = cajaDe(clave, lado);
      const [w, h] = [caja.clientWidth, caja.clientHeight];
      const metros = b.max.y - b.min.y;
      b.getCenter(lugar).applyMatrix4(cam.matrixWorldInverse);
      const lejos = -lugar.z;
      const px = h / (2 * TAN * lejos);
      return { x: w / 2 + lugar.x * px, y: h / 2 - lugar.y * px, porMetro: px, metros };
    }
    function colores() {
      const o = oscuro();
      celeste.set(o ? 0x26c4f0 : 0x1f7fd0);
      loza.set(o ? 0xc3cbd6 : 0xb9c7da);
      aire.set(o ? 0x9fd4f5 : 0x4d7096);
      for (const m of [piel, huesoDeVidrio]) m.uniforms.c.value.copy(aire);
      ropa.uniforms.c.value.set(o ? 0x6fa8d8 : 0x2f5583);
      ambiente.groundColor.set(o ? 0x33506b : 0x8fa3ba);
      R.toneMappingExposure = o ? 0.92 : 1.12;
      manguito?.userData.pinta();
      instrumentos?.pinta();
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
      let llegada = null;
      let va = 1;
      if (!viaje) for (const q in V) V[q] = ir(V[q], M[q]);
      else if (andar(t)) {
        Object.assign(V, M);
        llegada = viaje.alLlegar;
        viaje = null;
      } else {
        falta = 1;
        va = viaje.va;
      }
      if (pide.late && !quieto.matches) {
        empuje.value = ((t / 1000) % 1.3) * 1.25;
        falta = 1;
      }
      huesoDeVidrio.uniforms.k.value = ir(huesoDeVidrio.uniforms.k.value, pide.esqueleto || deLoza.size ? (oscuro() ? 0.28 : 0.1) : 0.5);
      const enLaPiel = pide.luz.includes('PIEL');
      const cuantaPiel = pide.piel ?? (enLaPiel ? 2.4 : pide.esqueleto || deLoza.size ? (oscuro() ? 0.45 : 0.3) : 1);
      piel.uniforms.k.value = ir(piel.uniforms.k.value, cuantaPiel);
      ropa.uniforms.k.value = ir(ropa.uniforms.k.value, Math.min(1, cuantaPiel));
      piel.uniforms.c.value.lerp(enLaPiel ? celeste : aire, k);
      const hueso = (deFondo.material.opacity = ir(deFondo.material.opacity, pide.esqueleto ? 1 : 0));
      deFondo.visible = hueso > 0.02;
      // Un poco más apagado que una pieza suelta: es el fondo.
      deFondo.material.color.copy(loza).multiplyScalar(oscuro() ? 0.72 : 1);
      for (const n in mallas) {
        const m = mallas[n];
        const luz = (m.userData.luz = ir(m.userData.luz, encendidas.has(n) ? 1 : suaves.has(n) ? 0.62 : 0));
        const hay = (m.userData.hay = ir(m.userData.hay, encendidas.has(n) || deLoza.has(n) ? 1 : suaves.has(n) ? 0.6 : 0));
        m.visible = hay > 0.02;
        m.material.opacity = hay;
        m.material.depthWrite = hay > 0.5;
        m.material.color.copy(loza).lerp(celeste, luz * 0.85);
        m.material.emissive.copy(celeste).multiplyScalar(luz * (oscuro() ? 0.16 : 0.08));
      }
      if (instrumentos?.anda(dt)) falta = 1;
      const ce = Math.cos(V.e);
      cam.position.set(V.x + Math.sin(V.a) * ce * V.d, V.y + Math.sin(V.e) * V.d, V.z + Math.cos(V.a) * ce * V.d);
      cam.lookAt(V.x, V.y, V.z);
      luces.rotation.y = V.a;
      R.render(E, cam);
      alDibujar?.(va);
      if (falta > 1e-4) despertar();
      else antes = 0;
      llegada?.();
    }
    function despertar() {
      if (vivo && !marco) marco = requestAnimationFrame(cuadro);
    }

    /** Lo que se va a encender más adelante: se arma ahora, para que después no haya que esperarlo. */
    function preparar(nombres) {
      for (const n of abrir(nombres)) pieza(n);
      for (const m of Object.values(mallas)) m.visible = true;
      R.compile(E, cam);
      R.render(E, cam);
      despertar();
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
      encender,
      preparar,
      viajar,
      donde,
      enPantalla,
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
