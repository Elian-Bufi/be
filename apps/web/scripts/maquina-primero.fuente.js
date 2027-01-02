/*
 * Lo primero que se ve al escanear una máquina: su nombre y su foto, antes de que llegue el resto de la página (DL-273).
 * Con mala señal, el código de toda la web tarda varios segundos en bajar; esto pesa tres kilos y no espera a nadie. Pide la máquina, llena la
 * hoja que ya vino en la página (`primero.tsx`) y deja elegir otro ejercicio. Cuando la página entera está lista toma lo que ya llegó de
 * `BE_YA` (`ya.ts`) y sigue desde donde iba la persona: nada se pide dos veces.
 *
 * Lo que llega es un dato: entra como texto, y las fotos como `data:`. Acá no se guarda nada ni se cuenta nada.
 *
 * Esta es la que se lee y se cambia. La que baja el teléfono es `public/abrir/maquina-primero.js`, achicada y con el recorte de las fotos
 * adentro (`RECORTE`): se arma con `node apps/web/scripts/armar-maquina-primero.mjs`.
 */
(() => {
  const { api, codigo: forma, zonas } = document.currentScript.dataset;
  const esperando = () => document.querySelector('[data-primero]');
  const codigo = (new URLSearchParams(location.search).get('c') || '').toUpperCase().replace(/[\s-]/g, '');
  // Sin un código que sirva no hay nada que buscar: la página lo va a pedir.
  if (!new RegExp(forma).test(codigo)) return void esperando()?.remove();

  /** Sin cabeceras propias: así el navegador no pregunta antes si puede, y se ahorra un viaje. Si algo falla, `null`: lo vuelve a pedir la página. */
  const traer = (ruta, priority) => fetch(ruta, { credentials: 'omit', priority }).then((r) => (r.ok ? r : Promise.reject(new Error(String(r.status)))));
  const leer = (ruta, priority) =>
    traer(ruta, priority)
      .then((r) => r.json())
      .catch(() => null);
  const comoData = (b) =>
    new Promise((si, no) => {
      const l = new FileReader();
      l.onload = () => si(l.result);
      l.onerror = () => no(l.error);
      l.readAsDataURL(b);
    });
  const { sinFondo, sacarElFondoBlanco } = RECORTE;
  /** Hasta qué medida se abre cada una: la chica se ve enseguida y por un momento. Las mismas que usa la página (`la-maquina.tsx`). */
  const LADO = { chica: 400, grande: 800 };
  /**
   * Lo que el navegador corre por primera vez va mucho más lento. Mientras la máquina viene en camino el teléfono no tiene nada que hacer: se
   * ensaya el recorte con una mancha chica, y la foto no lo espera.
   */
  const ensaya = (veces) => {
    const lado = 80;
    const d = new Uint8ClampedArray(lado * lado * 4).fill(255);
    for (let i = 0; i < lado * lado; i++) {
      const r = Math.hypot((i % lado) - lado / 2, Math.floor(i / lado) - lado / 2);
      if (r < 27) d.fill(r < 24 ? 60 + ((i * 7) % 90) : 150 + Math.round((r - 24) * 30), i * 4, i * 4 + 3);
    }
    sacarElFondoBlanco(d, lado, lado);
    if (veces > 1) setTimeout(ensaya, 0, veces - 1);
  };
  const fotos = new Map();
  /** Cada foto se baja una vez, con la dirección ya firmada que vino con la máquina. `bajo`: ya está en el teléfono, falta recortarla. */
  const foto = (e, cual, priority, recien, bajo) => {
    const clave = cual === 'chica' ? `${e.exerciseId}|chica` : e.exerciseId;
    if (!e.image) return Promise.resolve(null);
    if (!fotos.has(clave))
      fotos.set(
        clave,
        traer(api + (cual === 'chica' ? e.image.thumbnail : e.image.large), priority)
          .then((r) => r.blob())
          .then((b) => {
            bajo?.();
            return comoData(b);
          })
          .then((tal) => sinFondo(tal, LADO[cual], recien))
          .then(({ src }) => {
            fotos.set(clave, src);
            return src;
          })
          .catch(() => null),
      );
    return Promise.resolve(fotos.get(clave));
  };

  const ya = { codigo, cuando: 0, leida: null, cuerpos: null, maquina: null, plano: Promise.resolve(null), fotos };
  window.BE_YA = ya;

  /** La hoja, con lo que se sabe. Si la página entera llegó antes, ya no está y no hay nada que hacer. */
  let hoja = null;
  let tocado = 0;
  const pon = (que, texto) => {
    const n = hoja.querySelector(`[data-va="${que}"]`);
    n.textContent = texto;
    n.hidden = !texto;
  };
  const muestra = (e) => {
    const esta = ++tocado;
    const lugar = hoja.querySelector('[data-va="foto"]');
    // La grande no vuelve a la chica, llegue cuando llegue.
    let puesta = 0;
    const entra = (n, cual) => {
      if (esta !== tocado || cual < puesta) return;
      puesta = cual;
      lugar.replaceChildren(n);
    };
    const pinta = (src, cual) => {
      if (!src || esta !== tocado) return;
      const img = Object.assign(new Image(), { alt: e.image.altText, src });
      // Ya abierta: la chica no se va hasta que la grande puede dibujarse.
      const ya = () => entra(img, cual);
      img.decode().then(ya, ya);
    };
    /** La primera vez, apenas está recortada: no espera a pasarse a dirección. */
    const recien = (cual) => (lienzo) => {
      lienzo.setAttribute('role', 'img');
      lienzo.setAttribute('aria-label', e.image.altText);
      entra(lienzo, cual);
    };
    const papel = (r) => {
      const suyas = e.muscleZones.filter((z) => z.role === r).map((z) => z.zoneId);
      const antes = r === 'SECONDARY' ? e.muscleZones.filter((z) => z.role === 'PRIMARY').map((z) => z.zoneId) : [];
      return JSON.parse(zonas)
        .filter(([id]) => suyas.includes(id) && !antes.includes(id))
        .map(([, nombre]) => nombre)
        .join(' · ');
    };
    const suyo = e.name.trim().toLowerCase() !== ya.leida.name.trim().toLowerCase();
    pon('ejercicio', ya.leida.exercises.length > 1 || suyo ? e.name : '');
    for (const [que, r] of [['trabajan', 'PRIMARY'], ['acompanan', 'SECONDARY']]) {
      const texto = papel(r);
      pon(que, texto);
      hoja.querySelector(`[data-va="${que}"]`).parentElement.hidden = !texto;
    }
    hoja.querySelector('.maq-guia').hidden = !papel('PRIMARY') || (ya.cuerpos !== null && !ya.cuerpos.includes(e.name));
    // La grande sale apenas bajó la chica: mientras una viaja, la otra se recorta.
    return new Promise((bajo) => {
      void foto(e, 'chica', 'high', recien(1), bajo).then((src) => {
        pinta(src, 1);
        bajo();
      });
    })
      .then(() => foto(e, 'grande', 'high', recien(2)))
      .then((src) => pinta(src, 2));
  };
  const arma = (m) => {
    const espera = esperando();
    if (!espera) return Promise.resolve();
    hoja = espera.querySelector('template').content.firstElementChild;
    hoja.querySelector('.maq-donde').prepend(m.gym.name);
    pon('lugar', m.spot ?? '');
    pon('nombre', m.name);
    if (!m.onFloorPlan) hoja.querySelector('.maq-lugar').remove();
    hoja.querySelector('[data-abrir-be]').href += m.code;
    const tira = hoja.querySelector('.maq-tira');
    const uno = tira.querySelector('label');
    const filas = m.exercises.map((e, i) => {
      const l = uno.cloneNode(true);
      l.querySelector('input').checked = i === 0;
      l.lastElementChild.textContent = e.name;
      tira.append(l);
      return l;
    });
    uno.remove();
    // Desde la ventana: mientras la web se termina de armar, React frena en el documento lo que se toca, y a la foto no le llega.
    window.addEventListener(
      'change',
      (ev) => {
        const i = filas.findIndex((l) => l.contains(ev.target));
        if (i >= 0) void muestra(m.exercises[i]);
      },
      true,
    );
    const varios = m.exercises.length > 1;
    if (!varios) tira.remove();
    espera.removeAttribute('role');
    espera.replaceChildren(hoja);
    const ultima = muestra(m.exercises[0]);
    /** Las de la tira, después de la grande y solo las que se ven: las demás las trae la página. */
    return ultima.then(() => {
      if (varios)
        for (const [i, e] of m.exercises.slice(0, 4).entries())
          void foto(e, 'chica', 'low').then((src) => {
            const caja = filas[i].querySelector('.maq-tira__foto');
            caja.classList.remove('be-espera');
            if (src) caja.replaceChildren(Object.assign(new Image(), { alt: '', src }));
          });
    });
  };

  void leer('/cuerpo-3d/indice.json', 'low').then((i) => {
    ya.cuerpos = i?.ejercicios ?? null;
  });
  ya.maquina = leer(`${api}/machines/${codigo}`, 'high').then((r) => {
    const m = r?.data;
    if (!m?.exercises?.length) return null;
    ya.cuando = Date.now();
    ya.leida = m;
    // La foto manda: el plano sale recién cuando la primera ya está. Va para la página, que es quien lo dibuja.
    void arma(m);
    ya.plano = foto(m.exercises[0], 'chica', 'high').then(() => (m.onFloorPlan ? leer(`${api}/machines/${codigo}/floor-plan`, 'low') : null));
    return m;
  });
  setTimeout(ensaya, 0, 4);
})();
