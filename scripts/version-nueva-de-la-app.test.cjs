/**
 * La versión nueva de la app convive con la de siempre (Dirección, 2026-12-24: la de la tesis se guarda, con su acceso).
 * Estas reglas cuidan que una no se meta en la otra:
 *
 * - **La de siempre no depende de la nueva.** Lo nuevo vive en `apps/mobile/src/nuevo/`, y fuera de esa carpeta solo
 *   App.tsx lo importa, por una sola puerta (`nuevo/marco.ts`). Borrar la carpeta deja a la de siempre como estaba.
 * - **La nueva no se pinta con los colores de la de siempre.** Sus piezas no importan la paleta ni los estilos viejos. Todo
 *   lo que toman de un archivo de pantalla de la de siempre está listado acá, nombre por nombre, en una de dos listas: lo
 *   que todavía se dibuja con el aspecto de siempre (es lo que falta pasar) y lo que las dos versiones comparten a
 *   propósito (lecturas, escrituras y textos). Un nombre nuevo no entra sin que alguien decida en cuál va.
 * - **El marco es uno solo.** Las dos versiones entregan las mismas piezas, con los mismos nombres, y App.tsx elige un
 *   juego o el otro: la nueva, solo si es la que está a la vista. Las pantallas que ya se pasaron (Inicio)
 *   son piezas del mismo juego.
 * - **Arranca en la de siempre**, y la persona la cambia en Perfil.
 * - **Las piezas nuevas respetan las trampas ya conocidas de la app** (`para-el-lector`, `preguntas`, `fondo-dibujado`).
 *
 * Uso: node --test scripts/version-nueva-de-la-app.test.cjs
 */
const assert = require('node:assert/strict');
const { existsSync, readFileSync, readdirSync, statSync } = require('node:fs');
const { dirname, join, relative } = require('node:path');
const test = require('node:test');

const APK = join(__dirname, '..', 'apps/mobile');
const SRC = join(APK, 'src');
const NUEVO = join(SRC, 'nuevo');

const archivos = (dir) => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? archivos(join(dir, n)) : [join(dir, n)]));
const sinComentarios = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const codigo = (ruta) => sinComentarios(readFileSync(ruta, 'utf8'));
const corto = (ruta) => relative(APK, ruta).replaceAll('\\', '/');
const esFuente = (r) => /\.tsx?$/.test(r);
const DE_SIEMPRE = archivos(SRC).filter((r) => esFuente(r) && !r.startsWith(NUEVO));
const NUEVAS = archivos(NUEVO).filter((r) => esFuente(r) && !/\.test\.ts$/.test(r));
const APP = codigo(join(APK, 'App.tsx'));

/** Lo que importa un archivo: [de dónde, qué nombres]. */
function importaciones(t) {
  return [...t.matchAll(/import\s+(?:type\s+)?([\s\S]*?)\s+from\s+'([^']+)';/g)].map((m) => ({
    de: m[2],
    nombres: m[1].replace(/[{}]/g, ' ').split(',').map((n) => n.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0]).filter(Boolean),
  }));
}

test('fuera de src/nuevo, solo App.tsx importa lo nuevo, y por una sola puerta', () => {
  for (const ruta of DE_SIEMPRE) {
    for (const { de } of importaciones(codigo(ruta))) assert.doesNotMatch(de, /(^|\/)nuevo(\/|$)/, `${corto(ruta)} importa ${de}`);
    assert.doesNotMatch(codigo(ruta), /require\([^)]*\/nuevo\//, `${corto(ruta)} lee algo de src/nuevo`);
  }
  const deLoNuevo = importaciones(APP).filter((i) => /\/nuevo\//.test(i.de));
  assert.deepEqual(deLoNuevo, [{ de: './src/nuevo/marco', nombres: ['MARCO_NUEVO', 'useVersionALaVista'] }]);
});

/**
 * Lo que las piezas nuevas todavía DIBUJAN con el aspecto de siempre. Achicar esta lista es el trabajo: cada nombre es una
 * pieza que falta pasar.
 */
const PRESTADO = {
  '../estados': ['LineaDeActualizacion'],
  // Las imágenes de una revisión para compartir: son una foto de la pantalla, con su propio aspecto.
  '../recap-del-informe': ['RecapDelInforme'],
};

/**
 * Lo que toman de archivos de pantalla de la de siempre y no dibuja nada: lecturas, escrituras, marcas guardadas, textos y
 * tipos. Es a propósito: con las mismas lecturas y las mismas claves, cambiar de versión no vuelve a pedir lo ya leído, y
 * una comida se registra con el mismo comando en las dos.
 */
const COMPARTIDO = {
  '../apariencia': ['NOMBRE_DEL_TEMA', 'useApariencia'],
  '../barra-de-zonas': ['useTecladoAbierto'],
  '../cabecera': ['TEXTO_DE_LA_AYUDA'],
  '../compartir': ['marcaDeLaTarjeta'],
  '../dialogo-de-repeticiones': ['EstadoDelDialogoDeRepeticiones'],
  // Elegir, recortar y subir la foto es lo de siempre; la hoja la dibuja nuevo/cuenta/foto.tsx.
  '../foto-de-perfil': ['FotoParaDibujar', 'TEXTOS_DE_LA_FOTO', 'TuFotoDePerfil', 'useFotoDePerfil'],
  // Qué guías ya se vieron se guarda en un solo lugar; la guía la dibuja nuevo/guia/guia.tsx.
  '../guia-en-la-pantalla': ['registroDeGuias', 'useGuiaPendiente', 'useGuiaVigente'],
  // La familia de íconos es una sola: la nueva la dibuja con su propio componente (nuevo/icono.tsx).
  '../icono': ['DibujoDeIcono', 'NombreDeIcono'],
  '../cambios-sin-guardar': ['LAS_FOTOS_DEL_CHEQUEO', 'preguntarAntesDeSalir', 'useCambiosSinGuardar', 'useSePierdeAlRecargar'],
  '../dialogo': ['useAccionConfirmada'],
  '../ejemplo': ['preferenciaDeEjemplos', 'useEjemplosVisibles'],
  // El cuerpo de Medidas es la misma figura, elegida con la misma regla; la pinta nuevo/evolucion/lamina-dibujada.tsx.
  '../pantallas/figura-de-la-toma': ['CORRIMIENTOS_DEL_CONTORNO', 'IMAGEN', 'useSexoDeLaFigura'],
  // Cerrar la sesión o la cuenta retira antes los avisos de este teléfono, igual que siempre.
  '../pantallas/cuenta': ['retirarAvisos'],
  '../pantallas/barritas-del-dia': ['TEXTOS_DE_LAS_BARRITAS', 'textosDeLoQueNoSuma'],
  // La comida diferente es la de siempre, con sus reglas (la foto, la subida, el borrador): la nueva la dibuja.
  '../pantallas/comida-diferente': ['ComidaDiferenteParaDibujar', 'PantallaDeComidaDiferente'],
  // La sesión es la pantalla de siempre, con sus reglas: la nueva la envuelve y le pasa cómo se dibuja (nuevo/sesion/).
  '../pantallas/entrenamiento': ['MOTIVO_ANTES_DE_INICIAR', 'PantallaDeEjecucionDeEntrenamiento', 'PantallaDeSesion', 'saltearSesion', 'textoDePrescripcion', 'textoDeSerie', 'textoDelNivelDelRegistro', 'useAbrirOcurrencia', 'useDejarIncompleto'],
  '../pantallas/esfuerzo-de-la-sesion': ['EsfuerzoDeLaSesion'],
  // Sacar un chequeo —la cámara, achicar, subir y guardar— es lo de siempre; la dibuja nuevo/evolucion/nuevo-chequeo.tsx.
  '../pantallas/fotos-de-chequeo': ['ChequeoParaDibujar', 'IMAGEN_DE_LA_GUIA', 'NuevoChequeo', 'etiquetaDelVisor'],
  '../pantallas/inicio-datos-del-perfil': ['marcaDeCompletarTusDatos'],
  // «Tu día» es la misma lectura, con la misma clave: la dibujan nuevo/inicio/tu-dia.tsx y ultimos-dias.tsx.
  '../pantallas/inicio-registro-diario': ['useMiRegistroDiario'],
  // El cuerpo y sus músculos (DL-081) son las mismas capas; las pinta nuevo/sesion/musculos.tsx.
  // El formulario es la pantalla de siempre, con sus reglas (el borrador, el envío, la corrección): la nueva la dibuja.
  '../pantallas/formularios': ['PantallaDeMiSolicitud', 'SolicitudLista', 'SolicitudParaDibujar'],
  '../pantallas/miniaturas-de-la-sesion': ['CUERPO', 'MASCARAS', 'PROPORCION_DEL_CUERPO'],
  '../pantallas/nota-para-tu-profe': ['NotaParaTuProfe'],
  '../pantallas/nutricion-hoy': ['useLecturaDeHoyConOpciones'],
  // Antes de entrar, las reglas (validar, mandar, qué se dice) son una sola: las dos versiones entregan las piezas.
  '../piezas-del-acceso': ['DibujoDeGoogle', 'PiezasDelAcceso', 'ProveedorDePiezasDelAcceso', 'usePiezasDelAcceso'],
  '../pantallas/recuperacion': ['FaseDeLaRecuperacion', 'TEXTOS_DE_LA_RECUPERACION', 'TEXTO_DE_LA_CAUSA'],
  '../pantallas/presentacion': ['PantallaDePresentacion', 'PresentacionParaDibujar'],
  '../pantallas/registro-rapido': ['PantallaDeRegistroRapido', 'aRegistroRapido'],
  // La corrección y «Ya la hice» son las pantallas de siempre, con sus reglas: la nueva les pasa cómo se dibujan.
  '../pantallas/correccion-de-entrenamiento': ['PantallaDeCorreccion'],
  '../pantallas/sesion-enfocada': ['explicacionDelConflicto'],
  '../pantallas/sustituir-ejercicio': ['zonaPrincipalDe'],
  '../red-de-errores': ['ultimoProblema'],
  '../registro-de-comidas': ['ahoraEnElServidor', 'rectificarCantidades', 'registrarComida'],
  '../titulo-en-la-cabecera': ['TituloCompartido', 'useTituloDeLaCabecera', 'useTituloFijo'],
  // La versión y los colores se eligen también desde el Perfil nuevo, con la misma preferencia guardada.
  '../version-de-la-app': ['TEXTOS_DE_LA_VERSION', 'useVersion'],
};

test('las piezas nuevas no se pintan con la paleta ni los estilos de siempre', () => {
  assert.ok(NUEVAS.length >= 20, `se leyeron ${NUEVAS.length} piezas`);
  const tomado = {};
  for (const ruta of NUEVAS) {
    for (const { de, nombres } of importaciones(codigo(ruta))) {
      // Solo lo que sale de la carpeta nueva: '../tema' desde nuevo/aro/ es el tema nuevo, y desde nuevo/, el de siempre.
      if (!de.startsWith('.')) continue;
      const destino = join(dirname(ruta), de);
      if (destino.startsWith(NUEVO)) continue;
      const modulo = `../${relative(SRC, destino).replaceAll('\\', '/')}`;
      if (modulo === '../tema') {
        // De `tema.ts` se toman las paletas nuevas, sus tipos y el tema vigente: nunca `COLOR`, `PALETAS` ni los estilos viejos.
        for (const n of nombres) assert.match(n, /^(PALETAS_NUEVAS|PaletaNueva|Tema|temaVigente|TEMAS)$/, `${corto(ruta)} toma ${n} de tema.ts`);
      }
      // Las recetas de estilo de la de siempre no se usan: ni el vidrio ni el fondo.
      assert.doesNotMatch(modulo, /^\.\.\/(receta-de-vidrio|fondo-de-la-app)$/, `${corto(ruta)} toma estilos de ${modulo}`);
      // Todo lo que viene de un archivo de pantalla (.tsx) de la de siempre queda anotado, nombre por nombre.
      if (!existsSync(`${destino}.tsx`)) continue;
      for (const n of nombres) (tomado[modulo] ??= new Set()).add(n);
    }
  }
  const anotado = {};
  for (const lista of [PRESTADO, COMPARTIDO]) {
    for (const [modulo, nombres] of Object.entries(lista)) (anotado[modulo] ??= []).push(...nombres);
  }
  const enOrden = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)).map(([m, ns]) => [m, [...ns].sort()]));
  assert.deepEqual(enOrden(tomado), enOrden(anotado), 'lo que las piezas nuevas toman de la de siempre no coincide con las dos listas');
  for (const [modulo, nombres] of Object.entries(PRESTADO)) {
    for (const n of nombres) assert.ok(!(COMPARTIDO[modulo] ?? []).includes(n), `${modulo}: ${n} está en las dos listas`);
  }
});

test('el marco es uno solo: las dos versiones entregan las mismas piezas, y App.tsx elige el juego', () => {
  const piezas = (t, nombre) => {
    const m = new RegExp(`${nombre} = \\{([^}]*)\\}`).exec(t);
    assert.ok(m, `falta ${nombre}`);
    return m[1].split(',').map((p) => p.trim().split(':')[0].trim()).filter(Boolean).sort();
  };
  const deSiempre = piezas(APP, 'const MARCO_DE_SIEMPRE');
  assert.deepEqual(deSiempre, ['AnchoDeLaPantalla', 'AnfitrionDePreguntas', 'BarraDeZonas', 'Cabecera', 'DesvanecidoDeLaCabecera', 'FilaFijaDeLaSesion', 'FondoDeLaApp', 'FundidoSobreLaBarra', 'PantallaDeAyudaYContacto', 'PantallaDeBienvenida', 'PantallaDeComidaDiferente', 'PantallaDeConsentimiento', 'PantallaDeCorreccion', 'PantallaDeCuenta', 'PantallaDeEjecucionDeEntrenamiento', 'PantallaDeEntrenamiento', 'PantallaDeFormularios', 'PantallaDeFotosDeChequeo', 'PantallaDeHistorial', 'PantallaDeHoy', 'PantallaDeInicio', 'PantallaDeInvitacion', 'PantallaDeMiEvolucion', 'PantallaDeMiRegistroDiario', 'PantallaDeMiSolicitud', 'PantallaDeMisHabitos', 'PantallaDeNotasDeCoordinacion', 'PantallaDeNovedades', 'PantallaDeOpcionDeComida', 'PantallaDePerfil', 'PantallaDePlanActual', 'PantallaDePlanDeEntrenamiento', 'PantallaDePresentacion', 'PantallaDePrivacidad', 'PantallaDeQuienVeQue', 'PantallaDeRecuperacion', 'PantallaDeRegistroNutricional', 'PantallaDeRegistroRapido', 'PantallaDeRegistros', 'PantallaDeRevision', 'PantallaDeRevisiones', 'PantallaDeSesion', 'PantallaDeTusDatos', 'PantallaDeVinculo', 'PantallaDeVinculos', 'lugarDelContenido']);
  assert.deepEqual(piezas(codigo(join(NUEVO, 'marco.ts')), 'export const MARCO_NUEVO'), deSiempre);
  // El juego nuevo, solo con la versión nueva a la vista; también antes de entrar.
  assert.match(APP, /const marco: typeof MARCO_DE_SIEMPRE = versionALaVista === 'nueva' \? MARCO_NUEVO : MARCO_DE_SIEMPRE;/);
  assert.match(APP, /const \{ AnfitrionDePreguntas, Cabecera, DesvanecidoDeLaCabecera, FondoDeLaApp, BarraDeZonas, FundidoSobreLaBarra, FilaFijaDeLaSesion, lugarDelContenido, AnchoDeLaPantalla, PantallaDeInicio, PantallaDeSesion, PantallaDeEjecucionDeEntrenamiento, PantallaDeHoy, PantallaDePlanActual, PantallaDeRevisiones, PantallaDeRevision, PantallaDeRegistros, PantallaDeRegistroNutricional, PantallaDeOpcionDeComida, PantallaDeComidaDiferente, PantallaDeMiEvolucion, PantallaDeFotosDeChequeo, PantallaDePerfil, PantallaDeQuienVeQue, PantallaDeVinculo, PantallaDeVinculos, PantallaDeInvitacion, PantallaDeConsentimiento, PantallaDeFormularios, PantallaDeMiSolicitud, PantallaDeMisHabitos, PantallaDeCuenta, PantallaDePrivacidad, PantallaDeTusDatos, PantallaDeAyudaYContacto, PantallaDeNovedades, PantallaDeNotasDeCoordinacion, PantallaDeEntrenamiento, PantallaDeHistorial, PantallaDePlanDeEntrenamiento, PantallaDeCorreccion, PantallaDeRegistroRapido, PantallaDeMiRegistroDiario, PantallaDeBienvenida, PantallaDeRecuperacion, PantallaDePresentacion \} = marco;/);
  // Cada pantalla pasada se dibuja una sola vez, con la pieza del juego elegido.
  assert.equal((APP.match(/<PantallaDeInicio /g) ?? []).length, 1);
  for (const p of ['PantallaDeSesion', 'PantallaDeHoy', 'PantallaDePlanActual', 'PantallaDeRevisiones', 'PantallaDeRevision', 'PantallaDeRegistros', 'PantallaDeRegistroNutricional', 'PantallaDeOpcionDeComida', 'PantallaDeComidaDiferente', 'PantallaDeMiEvolucion', 'PantallaDeFotosDeChequeo', 'PantallaDePerfil', 'PantallaDeQuienVeQue', 'PantallaDeVinculo', 'PantallaDeVinculos', 'PantallaDeInvitacion', 'PantallaDeFormularios', 'PantallaDeMiSolicitud', 'PantallaDeMisHabitos', 'PantallaDeCuenta', 'PantallaDePrivacidad', 'PantallaDeTusDatos', 'PantallaDeAyudaYContacto', 'PantallaDeNovedades', 'PantallaDeNotasDeCoordinacion', 'PantallaDeEntrenamiento', 'PantallaDeHistorial', 'PantallaDePlanDeEntrenamiento', 'PantallaDeCorreccion', 'PantallaDeRegistroRapido', 'PantallaDeMiRegistroDiario']) {
    assert.equal((APP.match(new RegExp(`<${p}\\s`, 'g')) ?? []).length, 1, p);
  }
  // Los permisos tienen dos entradas: los de un vínculo y «Compartir todo con tus profesionales».
  assert.equal((APP.match(/<PantallaDeConsentimiento\s/g) ?? []).length, 2);
  // Las piezas se eligen antes de usarlas, y el armado no pregunta por la versión en ningún otro lado.
  assert.ok(APP.indexOf('} = marco;') < APP.indexOf('const lugar = lugarDelContenido('));
  assert.equal((APP.match(/versionALaVista === /g) ?? []).length, 1, 'App.tsx mira la versión en un solo lugar');
});

test('la app arranca en la versión de siempre, y la nueva espera a sus letras', () => {
  const version = codigo(join(SRC, 'version.ts'));
  assert.match(version, /export const VERSION_PREDETERMINADA: Version = 'tesis';/);
  assert.match(version, /export const VERSIONES = \['tesis', 'nueva'\] as const;/);
  assert.match(APP, /const eleccion = useVersionGuardada\(\);\s*const aLaVista = useVersionALaVista\(eleccion\.version, eleccion\.lista\);/);
  assert.match(APP, /if \(!apariencia\.lista \|\| !aLaVista\.lista\) return <View style=\{\[estilos\.raiz, estilos\.raizLisa\]\} \/>;/, 'hasta saber la versión y tener sus letras, solo el fondo');
  assert.match(APP, /<ProveedorDeVersion value=\{eleccion\}>/);
  assert.match(APP, /<Contenido versionALaVista=\{aLaVista\.version\} \/>/);
  const marco = codigo(join(NUEVO, 'marco.ts'));
  assert.match(marco, /version: versionALaVista\(elegida, letrasListas\)/, 'con la app abierta, la de siempre sigue a la vista hasta que estén las letras');
});

test('la versión se cambia en Perfil, al lado de la apariencia, y queda guardada en el teléfono', () => {
  const perfil = codigo(join(SRC, 'pantallas/perfil.tsx'));
  assert.match(perfil, /\{a === 'apariencia' \? <FilaDeLaVersion \/> : null\}/);
  assert.match(perfil, /function FilaDeLaVersion\(\)[\s\S]*?<SelectorDeVersion \/>/);
  const eleccion = codigo(join(SRC, 'version-de-la-app.tsx'));
  assert.match(eleccion, /AsyncStorage\.getItem\(CLAVE_DE_VERSION\)/);
  assert.match(eleccion, /AsyncStorage\.setItem\(CLAVE_DE_VERSION, nueva\)\.catch\(\(\) => undefined\)/, 'si el teléfono no deja guardar, el cambio vale igual mientras la app está abierta');
  assert.doesNotMatch(eleccion, /from '\.\/nuevo\//, 'el interruptor es de la app de siempre: no depende de lo nuevo');
});

test('las piezas nuevas respetan las trampas conocidas de la app', () => {
  for (const ruta of NUEVAS) {
    const t = codigo(ruta);
    const donde = corto(ruta);
    assert.doesNotMatch(t, /accessibilityState=/, `${donde}: el estado para el lector va con estadoParaElLector (en la web, accessibilityState no llega)`);
    assert.doesNotMatch(t, /\bAlert\b/, `${donde}: las preguntas van por src/preguntas.ts (Alert no hace nada en la web)`);
    assert.doesNotMatch(t, /experimental_background|elevation:/, `${donde}: los degradés van por fondoDibujado y las sombras por boxShadow`);
    assert.doesNotMatch(t, /from 'expo-haptics'/, `${donde}: los toques van por src/haptica.ts`);
    assert.doesNotMatch(t, /#[0-9a-fA-F]{6}\b|rgba?\(|hsla?\(/, `${donde}: los colores viven en tema.ts`);
  }
});

test('la capa que gira del aro no se queda con los toques de lo que tiene alrededor', () => {
  // Es un cuadrado más grande que el aro: girado, una esquina queda sobre la tira de la semana. Sin `box-none`, tocar
  // ese día no hacía nada (se vio probando en el navegador; con el dedo pasa igual).
  const aro = readFileSync(join(NUEVO, 'aro/aro.tsx'), 'utf8');
  const capas = aro.match(/<Animated\.View[^>]*transform: \[\{ rotate: rotacion \}\][^>]*>/g) ?? [];
  assert.equal(capas.length, 1, 'se esperaba una sola capa que gira');
  assert.match(capas[0], /pointerEvents="box-none"/);
});

test('el arrastre del aro mira dónde apoyó el dedo, no el punto del gesto ya tomado', () => {
  // `x0` e `y0` de un PanResponder valen cero hasta que el gesto se toma: preguntar por ellos antes hacía que el aro
  // nunca girara con el dedo.
  const aro = readFileSync(join(NUEVO, 'aro/aro.tsx'), 'utf8');
  const pregunta = /onMoveShouldSetPanResponder: \(_e, g\) => \{([\s\S]*?)\n      \},/.exec(aro);
  assert.ok(pregunta, 'no se encontró onMoveShouldSetPanResponder');
  const cuerpo = sinComentarios(pregunta[1]);
  assert.doesNotMatch(cuerpo, /g\.x0|g\.y0/);
  assert.match(cuerpo, /g\.moveX - g\.dx, g\.moveY - g\.dy/);
});
