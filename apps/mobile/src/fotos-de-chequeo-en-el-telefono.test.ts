/**
 * DL-235 (ratificada por Dirección el 2026-12-10) · las fotos de chequeo en la APK: la lógica pura (`fotos-de-chequeo-en-el-telefono.ts`) y, leyendo
 * el código, que la pantalla y «Quién ve qué» la usan con TalkBack, botones grandes y los colores del tema.
 *
 * Mutaciones que estas pruebas ponen en rojo: mandar un chequeo con una foto sin subir, dejar elegir una fecha futura,
 * marcar las fotos en la pantalla única al aceptar el vínculo, no declarar la capacidad, perder el texto entero antes de
 * compartirlas.
 *
 * Uso: cd apps/mobile && npx jest src/fotos-de-chequeo-en-el-telefono.test.ts --runInBand (después de construir @be/domain).
 */
import { describe, expect, test } from '@jest/globals';
import { CAPACIDAD_FOTOS_DE_CHEQUEO, COPY_COMPARTIR, COPY_FOTOS_DE_CHEQUEO as C, LoQueSePuedeCompartirResponseSchema, VERSION_VIGENTE } from '@be/domain';
import { interruptoresDe, lineaDe, marcadasAlEntrar, pedidoDeUnaCosa } from './compartir-en-el-telefono';
import {
  chequeoEnInicio,
  cuantasFotos,
  diaAnterior,
  diaPosterior,
  etiquetaDeLaFoto,
  guiaDeLaPose,
  modoDeLaGuia,
  LIENZO_DE_LA_GUIA,
  pasoDeLaPose,
  pedidoDelChequeo,
  poseSiguiente,
  pospuestoDesdeHoy,
  quienesLasVen,
  sePuedeGuardar,
  sexoDeLaGuia,
  tamanoDeLaFigura,
} from './fotos-de-chequeo-en-el-telefono';
import { CONTORNO_DE_LA_POSE } from './contornos-de-la-pose';
import { anterior, moduloDe, textoDeVolverA } from './navegacion';

// Como en las demás pruebas de la APK: sin los tipos de Node en el tsconfig de Expo.
declare const require: (modulo: string) => { readFileSync(ruta: string, codificacion: string): string; join(...partes: string[]): string };
declare const __dirname: string;
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const leer = (r: string): string => readFileSync(join(__dirname, r), 'utf8');
const PAZ = '11111111-1111-4111-8111-111111111111';
const foto = (mediaId: string | null) => ({ uri: `file:///sintetica-${mediaId ?? 'x'}.jpg`, ancho: 600, alto: 900, mediaId });

describe('la captura, pose por pose', () => {
  test('frente, perfil y espalda, en ese orden, con su paso', () => {
    expect(poseSiguiente('FRONT')).toBe('SIDE');
    expect(poseSiguiente('SIDE')).toBe('BACK');
    expect(poseSiguiente('BACK')).toBeNull();
    expect(pasoDeLaPose('SIDE')).toBe('Perfil · foto 2 de 3');
  });

  test('se guarda con una foto al menos; el pedido va en el orden de las poses y solo con todas subidas', () => {
    expect(sePuedeGuardar({})).toBe(false);
    expect(cuantasFotos({ BACK: foto('m3'), FRONT: foto('m1') })).toBe(2);
    expect(pedidoDelChequeo('2026-12-07', { BACK: foto('m3'), FRONT: foto('m1') })).toEqual({ takenOn: '2026-12-07', photos: [{ pose: 'FRONT', mediaId: 'm1' }, { pose: 'BACK', mediaId: 'm3' }] });
    // Una foto todavía sin subir: no se manda nada.
    expect(pedidoDelChequeo('2026-12-07', { FRONT: foto('m1'), SIDE: foto(null) })).toBeNull();
    expect(pedidoDelChequeo('2026-12-07', {})).toBeNull();
  });

  test('la fecha va de hoy hasta un año atrás: nunca futura', () => {
    expect(diaPosterior('2026-12-07', '2026-12-07')).toBeNull();
    expect(diaPosterior('2026-12-06', '2026-12-07')).toBe('2026-12-07');
    expect(diaAnterior('2026-12-07', '2026-12-07')).toBe('2026-12-06');
    expect(diaAnterior('2025-12-08', '2026-12-07')).toBe('2025-12-07');
    expect(diaAnterior('2025-12-07', '2026-12-07')).toBeNull();
  });

  test('quién las ve se dice con nombres; sin nadie, también se dice; cada foto se lee con su pose y su día', () => {
    expect(quienesLasVen([])).toBe(C.noLasVeNadie);
    expect(quienesLasVen([{ professional: { identityId: PAZ, displayName: 'Lic. Paz' }, since: '2026-12-01T12:00:00.000Z' }])).toBe('Las ve: Lic. Paz.');
    expect(etiquetaDeLaFoto('BACK', '4/12/2026')).toBe('Foto de espalda, del 4/12/2026');
  });
});

describe('el cuerpo de BE como guía de la pose (pedidos del 21/12 y del 1/1)', () => {
  // Mutaciones que ponen esto en rojo: mostrar de frente a quien tiene que pararse de espalda, elegir un cuerpo cuando el
  // perfil no dice el sexo, o dibujar la figura encima de una foto de la galería (puede tener otro encuadre).
  test('cada pose tiene su figura, de mujer y de hombre', () => {
    for (const sexo of ['MUJER', 'HOMBRE'] as const) {
      expect(guiaDeLaPose('FRONT', sexo)).toEqual({ tipo: 'FIGURA', figura: `${sexo}_FRENTE`, sexo });
      expect(guiaDeLaPose('SIDE', sexo)).toEqual({ tipo: 'FIGURA', figura: `${sexo}_PERFIL`, sexo });
      expect(guiaDeLaPose('BACK', sexo)).toEqual({ tipo: 'FIGURA', figura: `${sexo}_ESPALDA`, sexo });
    }
  });

  test('los nueve contornos son curvas cerradas que entran en su lienzo, y el neutro no es ninguno de los dos', () => {
    for (const pose of ['FRONT', 'SIDE', 'BACK'] as const) {
      for (const quien of ['MUJER', 'HOMBRE', 'NEUTRA'] as const) {
        const d = CONTORNO_DE_LA_POSE[quien][pose];
        expect(d).toMatch(/^M[\d. CMZ-]+Z$/);
        const n = (d.match(/-?[\d.]+/g) ?? []).map(Number);
        const [x, y] = [n.filter((_, i) => i % 2 === 0), n.filter((_, i) => i % 2 === 1)];
        expect(Math.min(...x)).toBeGreaterThan(0);
        expect(Math.max(...x)).toBeLessThan(100);
        // El cuerpo ocupa el alto que dice el lienzo: así la figura y su contorno caen en el mismo lugar.
        expect((Math.max(...y) - Math.min(...y)) / 150).toBeCloseTo(LIENZO_DE_LA_GUIA.cuerpo, 1);
      }
      expect(new Set(Object.values(CONTORNO_DE_LA_POSE).map((c) => c[pose])).size).toBe(3);
    }
  });

  test('sin el sexo del perfil («Prefiero no decirlo», sin leer), el contorno en las tres poses', () => {
    expect(sexoDeLaGuia('FEMENINO')).toBe('MUJER');
    expect(sexoDeLaGuia('MASCULINO')).toBe('HOMBRE');
    expect(sexoDeLaGuia('NO_INDICA')).toBeNull();
    expect(sexoDeLaGuia(null)).toBeNull();
    expect(sexoDeLaGuia(undefined)).toBeNull();
    for (const pose of ['FRONT', 'SIDE', 'BACK'] as const) expect(guiaDeLaPose(pose, null)).toEqual({ tipo: 'CONTORNO' });
  });

  test('sola antes de sacar; encima de la foto de la cámara; de referencia con la de la galería; oculta si se pidió', () => {
    expect(modoDeLaGuia(null, true)).toBe('SOLA');
    expect(modoDeLaGuia({ origen: 'camara' }, true)).toBe('ENCIMA');
    expect(modoDeLaGuia({ origen: 'galeria' }, true)).toBe('REFERENCIA');
    expect(modoDeLaGuia(null, false)).toBe('OCULTA');
    expect(modoDeLaGuia({ origen: 'camara' }, false)).toBe('OCULTA');
    // Encima de la foto va el contorno sin relleno, nunca la figura: la foto se tiene que ver.
    const silueta = leer('silueta-de-la-pose.tsx');
    expect(silueta).toMatch(/guia\.tipo === 'FIGURA' && modo !== 'ENCIMA'/);
    expect(silueta).toMatch(/fill=\{encima \? 'none' : color\}/);
  });

  test('el dibujo entra en el visor (340 dp) y guarda su proporción', () => {
    const t = tamanoDeLaFigura(300);
    expect(t.alto).toBeLessThanOrEqual(340);
    expect(t.alto * LIENZO_DE_LA_GUIA.cuerpo).toBeCloseTo(300, 0);
    expect(t.ancho).toBe(Math.round((t.alto * 2) / 3));
  });

  test('la pantalla usa el cuerpo de BE, lee el perfil, explica la silueta y la oculta con un botón', () => {
    const pantalla = leer('pantallas/fotos-de-chequeo.tsx');
    const silueta = leer('silueta-de-la-pose.tsx');
    for (const quien of ['mujer', 'hombre']) for (const lado of ['frente', 'perfil', 'espalda']) expect(silueta).toContain(`require('../assets/figura/guia-${quien}-${lado}.webp')`);
    expect(pantalla).toMatch(/sexoDeLaGuia\(perfil\.r\?\.ok \? perfil\.r\.datos\.data\.sex : null\)/);
    expect(pantalla).toMatch(/<Parrafo tenue>\{modo === 'REFERENCIA' \? `\$\{C\.siluetaDeReferencia\} \$\{C\.paraQueLaSilueta\}` : C\.paraQueLaSilueta\}<\/Parrafo>/);
    // Regla del 14/12: ocultarla es una acción, así que es un botón (no un texto tocable).
    expect(pantalla).toMatch(/<Boton texto=\{conSilueta \? C\.ocultarLaSilueta : C\.mostrarLaSilueta\}/);
    // TalkBack: el visor dice qué guía se ve (la figura de mujer o de hombre, o un contorno).
    expect(pantalla).toMatch(/accessibilityLabel=\{etiquetaDelVisor\(pose, guia, modo, fase\.tipo === 'revisar'\)\}/);
    expect(C.guiaConFiguraParaLeer('Frente', 'mujer')).toBe('Guía de pose: frente. La silueta de una figura de mujer, para ubicarte en el mismo lugar cada vez.');
    expect(C.guiaConFiguraParaLeer('Perfil', null)).toBe('Guía de pose: perfil. Un contorno simple, para ubicarte en el mismo lugar cada vez.');
  });
});

describe('el permiso propio de las fotos en la app', () => {
  const propuesta = LoQueSePuedeCompartirResponseSchema.parse({
    data: {
      relationshipId: null,
      version: 'pabc',
      items: [
        { kind: 'HEALTH_DATA', key: 'HEALTH_DATA', given: true, since: '2026-11-01T12:00:00.000Z', offered: false, preselected: false, textId: 'a3' },
        { kind: 'HABITS', key: `HABITS:${PAZ}`, given: false, since: null, offered: true, preselected: true, textId: 'hbt', recipient: { identityId: PAZ, displayName: 'Lic. Paz' } },
        { kind: 'CHECK_IN_PHOTOS', key: `CHECK_IN_PHOTOS:${PAZ}`, given: false, since: null, offered: true, preselected: false, textId: VERSION_VIGENTE.FOTOS_DE_CHEQUEO_COMPARTIDAS.id, recipient: { identityId: PAZ, displayName: 'Lic. Paz' } },
      ],
      texts: [],
    },
  }).data;

  test('no viene marcado al entrar a la pantalla única («Aceptar y compartir»): lo demás que nunca decidió, sí', () => {
    const marcadas = marcadasAlEntrar(propuesta.items);
    expect(marcadas.has(`HABITS:${PAZ}`)).toBe(true);
    expect(marcadas.has(`CHECK_IN_PHOTOS:${PAZ}`)).toBe(false);
  });

  test('en «Quién ve qué» es un interruptor más de ese profesional, y prenderlo manda solo esa cosa con su texto', () => {
    const fotos = interruptoresDe(propuesta, PAZ, (iso) => iso).find((i) => i.cosa.kind === 'CHECK_IN_PHOTOS')!;
    expect(fotos.rotulo).toBe(COPY_COMPARTIR.interruptorDeFotos);
    expect(fotos.prendido).toBe(false);
    expect(lineaDe(fotos.cosa)).toBe(COPY_COMPARTIR.linea.CHECK_IN_PHOTOS('Lic. Paz'));
    expect(pedidoDeUnaCosa(propuesta, fotos.cosa)).toEqual({ relationshipId: null, expectedVersion: 'pabc', acceptedTextIds: [VERSION_VIGENTE.FOTOS_DE_CHEQUEO_COMPARTIDAS.id], choices: [`CHECK_IN_PHOTOS:${PAZ}`] });
  });

  test('la APK declara la capacidad: sin ella, la API no le lista las fotos', () => {
    const api = leer('api.ts');
    const lista = api.slice(api.indexOf('const CAPACIDADES = ['), api.indexOf('] as const;', api.indexOf('const CAPACIDADES = [')));
    expect(lista).toContain('CAPACIDAD_FOTOS_DE_CHEQUEO');
    expect(CAPACIDAD_FOTOS_DE_CHEQUEO).toBe('check-in-photos-1');
  });
});

describe('la pantalla', () => {
  const pantalla = leer('pantallas/fotos-de-chequeo.tsx');

  test('es de «Mi evolución», vuelve a ella y se abre desde su tarjeta', () => {
    expect(moduloDe({ nombre: 'fotos-de-chequeo' })).toBe('evolucion');
    expect(anterior({ nombre: 'fotos-de-chequeo' })).toEqual({ nombre: 'mi-evolucion' });
    expect(textoDeVolverA({ nombre: 'fotos-de-chequeo' })).toBe('Volver a Fotos de chequeo');
    expect(leer('pantallas/antropometria.tsx')).toMatch(/<EntradaDeFotosDeChequeo r=\{fotos\.r\} ir=\{ir\} \/>/);
    // Con la función apagada (404) la tarjeta no se dibuja: nada nuevo se ve.
    expect(pantalla).toMatch(/if \(!r\?\.ok\) return null;/);
  });

  test('DL-246 · en Inicio, debajo de «Tu día», la tarjeta del chequeo aparece solo cuando toca', () => {
    // Mutación: mostrarla siempre, o con menos de 14 días desde el último, la pone en rojo.
    const hoy = '2026-12-14';
    expect(chequeoEnInicio([], hoy, null)).toEqual({ ultimo: null, dias: null });
    expect(chequeoEnInicio([{ takenOn: '2026-12-01' }], hoy, null)).toBeNull(); // 13 días
    expect(chequeoEnInicio([{ takenOn: '2026-11-30' }], hoy, null)).toEqual({ ultimo: '2026-11-30', dias: 14 });
    // El último es el más nuevo, venga en el orden que venga.
    expect(chequeoEnInicio([{ takenOn: '2026-10-01' }, { takenOn: '2026-12-10' }], hoy, null)).toBeNull();
    // «Ahora no» la pospone 14 días; ese día vuelve.
    expect(pospuestoDesdeHoy(hoy)).toBe('2026-12-28');
    expect(chequeoEnInicio([], hoy, '2026-12-28')).toBeNull();
    expect(chequeoEnInicio([], '2026-12-28', '2026-12-28')).toEqual({ ultimo: null, dias: null });
    const inicio = leer('pantallas/inicio.tsx');
    expect(inicio.indexOf('<ChequeoEnInicio')).toBeGreaterThan(inicio.indexOf('<RegistroDiarioDeHoy'));
    expect(inicio.indexOf('<ChequeoEnInicio')).toBeLessThan(inicio.indexOf('<Pendientes'));
    expect(pantalla).toMatch(/useLecturaRecordada\(token, CLAVE_DE_LAS_FOTOS, pedir, sesionPerdida\)/);
  });

  test('la guía de la pose, el consejo del temporizador de la cámara del teléfono, la galería, y borrar con confirmación', () => {
    expect(pantalla).toMatch(/<SiluetaDeLaPose pose=\{pose\}/);
    // Decisión del 7/12: sin cuenta regresiva propia (no sirve con la cámara del sistema); se sugiere la del teléfono.
    expect(pantalla).toMatch(/C\.consejoDelTemporizador\(LIMITES_DE_FOTOS_DE_CHEQUEO\.temporizadorSegundos\)/);
    expect(pantalla).not.toMatch(/cuentaRegresiva/);
    expect(pantalla).toMatch(/launchImageLibraryAsync/);
    expect(pantalla).toMatch(/launchCameraAsync/);
    expect(pantalla).toMatch(/purpose: 'CHECK_IN_PHOTO'/);
    expect(pantalla).toMatch(/api\.borrarChequeo\(/);
    expect(pantalla).toMatch(/api\.borrarFotoDeChequeo\(/);
    expect(pantalla).toMatch(/<DialogoDeConfirmacion/);
    expect(pantalla).toMatch(/C\.explicarBorrar/);
  });

  test('TalkBack: cada foto dice su pose y su día; los botones son los de la app (48 dp); los colores, del tema', () => {
    expect(pantalla).toMatch(/accessibilityLabel=\{etiquetaDeLaFoto\(f\.pose, fecha\)\}/);
    expect(pantalla).toMatch(/accessibilityRole="imagebutton"/);
    expect(pantalla).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(pantalla).not.toMatch(/rgba?\(/);
    expect(pantalla).toMatch(/estilosPorTema\(\(COLOR\) =>/);
    // Nada de análisis de la imagen ni de IA: el teléfono solo la achica.
    expect(pantalla).not.toMatch(/FaceDetector|expo-face|openai|anthropic|@google\/generative/i);
  });
});
