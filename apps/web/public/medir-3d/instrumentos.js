/**
 * Lo que se pone encima del cuerpo para enseñar a medir: el punto en el hueso, la marca en la piel, la cinta, el pliegue con los dedos
 * y el plicómetro, el calibre, el tallímetro y la balanza. Se trae recién al entrar a «Medir bien».
 * `BE_INSTRUMENTOS.armar(con)` recibe la escena del cuerpo y devuelve `pon`, `anda` y `pinta`. Todo en metros; x negativa es el lado derecho.
 */
'use strict';
(() => {
  // La mano izquierda del cuerpo de BE, en pinza. Ya viene armada en el marco del pliegue: puntos en centésimas de milímetro, cuánto se ve
  // cada uno (el antebrazo se pierde) y las caras. Se trae junto con este archivo.
  let crudo = null;
  const listo = fetch('/medir-3d/mano.bin').then(async (r) => {
    if (!r.ok) throw new Error('no llegó la mano');
    crudo = await r.arrayBuffer();
  });
  let mano = null;
  function laMano(T) {
    if (mano) return mano;
    const [puntos, indices] = new Uint32Array(crudo, 0, 2);
    const p = new Int16Array(crudo, 8, puntos * 3);
    const ve = new Uint16Array(crudo, 8 + puntos * 6, puntos);
    const color = new Float32Array(puntos * 4).fill(1);
    ve.forEach((x, i) => (color[4 * i + 3] = x / 255));
    mano = new T.BufferGeometry();
    mano.setAttribute('position', new T.BufferAttribute(Float32Array.from(p, (x) => x / 1e5), 3));
    mano.setAttribute('color', new T.BufferAttribute(color, 4));
    mano.setIndex(new T.BufferAttribute(new Uint16Array(crudo, 8 + puntos * 8, indices), 1));
    mano.computeVertexNormals();
    mano.userData.queda = true;
    return mano;
  }

  function armar({ T, G, celeste, loza, quieto }) {
    const v = (p) => new T.Vector3(...p);
    const puestos = new Map();
    const porcelana = (de, mas = {}) => Object.assign(new T.MeshPhysicalMaterial({ roughness: 0.54, clearcoat: 0.16, clearcoatRoughness: 0.46, transparent: true, ...mas }), { userData: { de } });
    const plano = (de, mas = {}) => Object.assign(new T.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, ...mas }), { userData: { de } });
    const malla = (g, m, orden = 9) => {
      const o = new T.Mesh(g, m);
      o.renderOrder = orden;
      return o;
    };
    /** Una varilla recta de `a` a `b`. */
    const varilla = (a, b, ancho, m, orden) => {
      const o = malla(new T.BoxGeometry(ancho, a.distanceTo(b) + ancho, ancho), m, orden);
      o.position.copy(a).add(b).multiplyScalar(0.5);
      o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      return o;
    };

    let dibujoDelPunto = null;
    const puntoYAnillo = () =>
      (dibujoDelPunto ??= (() => {
        const l = document.createElement('canvas');
        l.width = l.height = 128;
        const c = l.getContext('2d');
        c.fillStyle = c.strokeStyle = '#fff';
        c.lineWidth = 7;
        c.beginPath();
        c.arc(64, 64, 22, 0, 7);
        c.fill();
        c.beginPath();
        c.arc(64, 64, 52, 0, 7);
        c.stroke();
        return new T.CanvasTexture(l);
      })());
    let dibujoDeLaCinta = null;
    /** Cinco centímetros de cinta: una raya por centímetro y la primera, más larga. */
    const centimetros = () =>
      (dibujoDeLaCinta ??= (() => {
        const l = document.createElement('canvas');
        l.width = 320;
        l.height = 48;
        const c = l.getContext('2d');
        c.fillStyle = '#fff';
        c.fillRect(0, 0, 320, 48);
        c.fillStyle = '#0b2236';
        for (let i = 0; i < 5; i++) c.fillRect(i * 64 + 2, 0, 7, i ? 20 : 36);
        const t = new T.CanvasTexture(l);
        t.wrapS = T.RepeatWrapping;
        t.anisotropy = 8;
        t.colorSpace = T.SRGBColorSpace;
        return t;
      })());

    const HACE = {
      /** Un hueso que se busca con los dedos: se ve aunque esté adentro. */
      punto: ({ p, tam = 0.022 }) => {
        const s = new T.Sprite(Object.assign(new T.SpriteMaterial({ map: puntoYAnillo(), transparent: true, depthTest: false, depthWrite: false }), { userData: { de: 'celeste' } }));
        s.position.copy(v(p));
        s.renderOrder = 14;
        return { o: s, mueve: (va) => s.scale.setScalar(tam * (1.9 - 0.9 * va)) };
      },
      /** La cruz de lápiz sobre la piel. */
      marca: ({ p, n, d, tam = 0.018 }) => {
        const o = new T.Group();
        const [N, D] = [v(n).normalize(), v(d).normalize()];
        const L = N.clone().cross(D).normalize();
        const m = plano('tinta');
        const en = v(p).addScaledVector(N, 0.0015);
        for (const q of [D, L]) o.add(varilla(en.clone().addScaledVector(q, -tam / 2), en.clone().addScaledVector(q, tam / 2), tam * 0.11, m, 13));
        return { o };
      },
      /** La distancia entre dos huesos, punteada. Con `mitad`, la raya del medio. */
      linea: ({ a, b, mitad, n }) => {
        const o = new T.Group();
        const [A, B] = [v(a), v(b)];
        const largo = A.distanceTo(B);
        const cuantas = Math.max(3, Math.round(largo / 0.011));
        const m = plano('celeste');
        const e = new T.InstancedMesh(new T.BoxGeometry(largo * 0.0055 + 0.0006, (largo / cuantas) * 0.55, largo * 0.0055 + 0.0006), m, cuantas);
        e.renderOrder = 11;
        const gira = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize());
        const uno = new T.Vector3(1, 1, 1);
        for (let i = 0; i < cuantas; i++) e.setMatrixAt(i, new T.Matrix4().compose(A.clone().lerp(B, (i + 0.5) / cuantas), gira, uno));
        o.add(e);
        if (mitad) {
          const M = A.clone().lerp(B, 0.5);
          const L = v(n ?? [0, 0, 1]).cross(B.clone().sub(A)).normalize().multiplyScalar(0.014);
          o.add(varilla(M.clone().sub(L), M.clone().add(L), 0.0022, m, 12));
        }
        return { o, mueve: (va) => (e.count = Math.ceil(cuantas * va)) };
      },
      /** La cinta sale de la vuelta del cuerpo a esa altura. Arranca del lado derecho y el cero queda por debajo de la lectura. */
      cinta: ({ pts, suave, ancho = 0.0075 }) => {
        const o = new T.Group();
        let P = pts.map(v);
        const c = P.reduce((s, p) => s.add(p), new T.Vector3()).divideScalar(P.length);
        const eje = P[0].clone().sub(c).cross(P[Math.floor(P.length / 4)].clone().sub(c)).normalize();
        if (eje.y < 0) {
          P.reverse();
          eje.negate();
        }
        const lugar = new T.Vector3(-1, 0, 0.9);
        const desde = P.reduce((m, p, i) => (p.clone().sub(c).dot(lugar) > P[m].clone().sub(c).dot(lugar) ? i : m), 0);
        P = [...P.slice(desde), ...P.slice(0, desde)];
        const largo = P.reduce((s, p, i) => s + p.distanceTo(P[(i + 1) % P.length]), 0);
        const fila = [...P, P[0]];
        // La punta: los cuatro centímetros que se pisan, por debajo.
        const paso = largo / P.length;
        for (let i = 1; i * paso < 0.045; i++) fila.push(P[i]);
        const [pos, uv, caras] = [[], [], []];
        fila.forEach((p, i) => {
          const pisa = i > P.length ? 1 : 0;
          const fuera = p.clone().sub(c);
          fuera.addScaledVector(eje, -fuera.dot(eje)).normalize();
          const q = p.clone().addScaledVector(fuera, 0.0018 + 0.0012 * pisa).addScaledVector(eje, -pisa * ancho * 0.62);
          for (const s of [0.5, -0.5]) {
            const x = q.clone().addScaledVector(eje, s * ancho);
            pos.push(x.x, x.y, x.z);
            uv.push((i * paso) / 0.05, s + 0.5);
          }
          if (i) caras.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
        });
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
        g.setIndex(caras);
        g.computeVertexNormals();
        // La cara de afuera se ve entera; la de adentro, la que pasa por atrás, apenas.
        const afuera = porcelana('cinta', { map: centimetros(), side: T.FrontSide });
        const atras = porcelana('cinta', { side: T.BackSide, opacity: 0.3, depthWrite: false });
        const k = suave ? 0.5 : 1;
        afuera.userData.opaco = k;
        atras.userData.opaco = 0.3 * k;
        o.add(malla(g, atras, 6), malla(g, afuera, 10));
        return { o, tarda: 1100, sinFundir: true, mueve: (va) => g.setDrawRange(0, Math.ceil((caras.length / 6) * va) * 6) };
      },
      /** La piel levantada entre el pulgar y el índice, y el plicómetro. `dedos` (dónde queda el borde de los dedos) y `calibre`: cuántos metros a lo largo del pliegue, desde la marca. */
      pliegue: ({ p, n, d, dedos, calibre }) => {
        const o = new T.Group();
        const N = v(n).normalize();
        const D = v(d).normalize();
        const C = N.clone().cross(D).normalize();
        o.matrixAutoUpdate = false;
        o.matrix.makeBasis(C, N, D).setPosition(v(p));
        // Adentro del grupo: x cruza el pliegue, y sale de la piel, z va a lo largo.
        const piel = porcelana('celeste', { opacity: 0.62 });
        piel.userData.opaco = 0.62;
        const lomo = malla(new T.SphereGeometry(1, 40, 20), piel, 8);
        o.add(lomo);
        if (dedos !== undefined) {
          const q = malla(laMano(T), porcelana('loza', { vertexColors: true }), 9);
          q.position.z = dedos;
          o.add(q);
        }
        if (calibre !== undefined) {
          const m = porcelana('loza');
          const tinta = porcelana('tinta');
          for (const s of [1, -1]) {
            const boca = malla(new T.BoxGeometry(0.0018, 0.009, 0.008), tinta, 9);
            boca.position.set(s * 0.0078, 0.0095, calibre);
            const curva = new T.CatmullRomCurve3([new T.Vector3(s * 0.0086, 0.011, calibre), new T.Vector3(s * 0.021, 0.026, calibre), new T.Vector3(s * 0.025, 0.05, calibre), new T.Vector3(s * 0.008, 0.078, calibre)]);
            o.add(boca, malla(new T.TubeGeometry(curva, 28, 0.0017, 10), m, 9));
          }
          const reloj = malla(new T.CylinderGeometry(0.019, 0.019, 0.006, 48), m, 9);
          reloj.rotation.x = Math.PI / 2;
          reloj.position.set(0, 0.092, calibre);
          o.add(reloj);
          for (const s of [1, -1]) {
            const aro = malla(new T.TorusGeometry(0.0155, 0.0007, 8, 48), tinta, 9);
            aro.position.set(0, 0.092, calibre + s * 0.0032);
            o.add(aro, varilla(new T.Vector3(0, 0.092, calibre + s * 0.0034), new T.Vector3(0.008, 0.1005, calibre + s * 0.0034), 0.001, tinta, 9));
          }
        }
        return { o, mueve: (va) => lomo.scale.set(0.0068, 0.002 + 0.0155 * va, 0.031) };
      },
      /** El calibre: dos ramas que llegan a los bordes del hueso y la regla que las une, para el lado de `hacia`. */
      calibre: ({ a, b, hacia, largo = 0.1 }) => {
        const o = new T.Group();
        const [A, B, H] = [v(a), v(b), v(hacia)];
        const eje = B.clone().sub(A).normalize();
        H.addScaledVector(eje, -H.dot(eje)).normalize();
        const grosor = Math.min(0.009, 0.004 + A.distanceTo(B) * 0.014);
        const m = porcelana('loza');
        const tinta = porcelana('tinta');
        const ramas = [
          [A, -1],
          [B, 1],
        ].map(([p, s]) => {
          const r = new T.Group();
          const q = p.clone().addScaledVector(eje, s * grosor * 0.5);
          const punta = malla(new T.SphereGeometry(grosor * 0.62, 20, 14), tinta, 9);
          punta.position.copy(q);
          r.add(punta, varilla(q, q.clone().addScaledVector(H, largo), grosor, m, 9));
          o.add(r);
          return [r, s];
        });
        const fin = (p, s) => p.clone().addScaledVector(H, largo).addScaledVector(eje, s);
        o.add(varilla(fin(A, -0.03), fin(B, 0.03), grosor * 1.15, m, 9));
        return { o, mueve: (va) => ramas.forEach(([r, s]) => r.position.copy(eje).multiplyScalar(s * 0.028 * (1 - va))) };
      },
      tallimetro: ({ alto, tope }) => {
        const o = new T.Group();
        const vidrio = porcelana('loza', { opacity: 0.3, depthWrite: false });
        vidrio.userData.opaco = 0.3;
        const tabla = malla(new T.BoxGeometry(0.32, alto + 0.22, 0.012), vidrio, 1);
        tabla.position.set(0, (alto + 0.22) / 2, -0.141);
        o.add(tabla);
        const tinta = porcelana('tinta');
        for (let cm = 10; cm < (alto + 0.2) * 100; cm += 10) o.add(varilla(new T.Vector3(-0.155, cm / 100, -0.133), new T.Vector3(cm % 50 ? -0.135 : -0.115, cm / 100, -0.133), 0.0022, tinta, 2));
        if (!tope) return { o };
        const pieza = malla(new T.BoxGeometry(0.17, 0.016, 0.25), porcelana('celeste'), 9);
        pieza.position.z = -0.012;
        o.add(pieza);
        return { o, mueve: (va) => (pieza.position.y = alto + 0.008 + 0.12 * (1 - va)) };
      },
      balanza: () => {
        const o = new T.Group();
        const base = malla(new T.BoxGeometry(0.36, 0.03, 0.32), porcelana('loza'), 1);
        base.position.set(0, -0.016, -0.005);
        const visor = malla(new T.BoxGeometry(0.09, 0.002, 0.028), porcelana('celeste'), 2);
        visor.position.set(0, 0.0005, 0.13);
        o.add(base, visor);
        return { o };
      },
    };

    const tinta = new T.Color();
    const cinta = new T.Color();
    const deCada = (o, hace) => o.traverse((x) => x.material && hace(x.material));
    function pinta() {
      // La tinta contrasta con la porcelana en los dos temas; la cinta es el celeste, apenas más claro, para que se lean las rayas.
      const oscuro = document.documentElement.dataset.tema === 'azul-noche';
      tinta.set(oscuro ? 0xfbbf24 : 0xb45309);
      cinta.copy(celeste).lerp(new T.Color(0xffffff), oscuro ? 0.18 : 0);
      const color = { celeste, loza, tinta, cinta };
      for (const { o } of puestos.values()) deCada(o, (m) => m.color.copy(color[m.userData.de]));
    }
    const sacar = (clave) => {
      const { o } = puestos.get(clave);
      G.remove(o);
      o.traverse((x) => x.geometry?.userData.queda || x.geometry?.dispose());
      deCada(o, (m) => m.dispose());
      puestos.delete(clave);
    };
    /** Deja puesto exactamente lo que se pide. Lo que ya estaba no se vuelve a armar ni a animar. */
    function pon(lista) {
      const pide = new Map((lista ?? []).map((q) => [JSON.stringify(q), q]));
      for (const clave of [...puestos.keys()]) if (!pide.has(clave)) sacar(clave);
      let orden = 0;
      for (const [clave, q] of pide) {
        if (puestos.has(clave)) continue;
        const una = { tarda: 420, ...HACE[q.que](q), va: 0 };
        una.va = quieto.matches ? 1 : -0.12 * orden++;
        puestos.set(clave, una);
        G.add(una.o);
        mostrar(una);
      }
      pinta();
    }
    function mostrar({ o, va, mueve, sinFundir }) {
      const k = Math.max(0, va);
      const suave = 1 - (1 - k) ** 3;
      o.visible = k > 0;
      mueve?.(suave);
      deCada(o, (m) => (m.opacity = (m.userData.opaco ?? 1) * (sinFundir ? 1 : suave)));
    }
    /** Un cuadro: `true` si algo sigue moviéndose. */
    function anda(dt) {
      let sigue = false;
      for (const una of puestos.values()) {
        if (una.va >= 1) continue;
        una.va = Math.min(1, una.va + (dt * 1000) / una.tarda);
        mostrar(una);
        sigue ||= una.va < 1;
      }
      return sigue;
    }
    return { pon, anda, pinta };
  }
  window.BE_INSTRUMENTOS = { armar, listo };
})();
