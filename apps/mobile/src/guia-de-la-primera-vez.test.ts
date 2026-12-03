/**
 * La guía de la primera vez (maqueta de la app aprobada el 2026-12-03): se ve una sola vez por pantalla, guardada en el
 * teléfono; «Siguiente» y «Saltear»; el último paso señala el (?) de la cabecera; «Ver la guía de nuevo» la vuelve a
 * mostrar. Y lo que no debe decir.
 */
import { describe, expect, test } from '@jest/globals';
import {
  CLAVE_DE_LAS_GUIAS,
  controlesDeLaGuia,
  crearRegistroDeGuias,
  etiquetaDelPasoDeLaGuia,
  GUIA_AL_EMPEZAR,
  guiasVistasSegun,
  guiaTras,
  guiaVigente,
  lugarDelGlobo,
  OBJETIVO_DE_LA_AYUDA,
  pasosConElFinal,
  registrarGuiaDeLaPantalla,
  TEXTOS_DE_LA_GUIA,
} from './guia-de-la-primera-vez';

declare const require: (modulo: string) => { readFileSync(ruta: string, codificacion: string): string; join(...partes: string[]): string };
declare const __dirname: string;
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

/** Un almacén en memoria, como AsyncStorage. */
function almacen(inicial: Record<string, string> = {}) {
  const datos = new Map(Object.entries(inicial));
  return {
    datos,
    getItem: async (k: string) => datos.get(k) ?? null,
    setItem: async (k: string, v: string) => {
      datos.set(k, v);
    },
  };
}

const PASOS = [
  { objetivo: 'selector', titulo: 'Elegí qué mirar', texto: 'Tocá Peso o Cintura.' },
  { objetivo: 'zonas', titulo: 'Cada zona', texto: 'Tocala para ver su recorrido.' },
];

describe('se ve una sola vez por pantalla', () => {
  test('al principio está pendiente; terminada, queda guardada y no vuelve, tampoco al abrir la app de nuevo', async () => {
    const a = almacen();
    const registro = crearRegistroDeGuias(a);
    // Mientras no se leyó lo guardado, no se sabe: no se muestra.
    expect(registro.vista('mi-evolucion:progreso')).toBeNull();
    await registro.leer();
    expect(registro.vista('mi-evolucion:progreso')).toBe(false);
    expect(await registro.marcarVista('mi-evolucion:progreso')).toBe(true);
    expect(registro.vista('mi-evolucion:progreso')).toBe(true);
    // Otra pantalla sigue pendiente: es una por pantalla.
    expect(registro.vista('nutricion:hoy')).toBe(false);
    expect(JSON.parse(a.datos.get(CLAVE_DE_LAS_GUIAS)!)).toEqual(['mi-evolucion:progreso']);
    const otraVez = crearRegistroDeGuias(a);
    await otraVez.leer();
    expect(otraVez.vista('mi-evolucion:progreso')).toBe(true);
    expect(otraVez.vista('inicio')).toBe(false);
  });

  test('«Ver la guía de nuevo» la vuelve a mostrar en esa pantalla, y avisa a quien la mira', async () => {
    const registro = crearRegistroDeGuias(almacen({ [CLAVE_DE_LAS_GUIAS]: JSON.stringify(['inicio', 'nutricion:hoy']) }));
    await registro.leer();
    let avisos = 0;
    const soltar = registro.suscribir(() => (avisos += 1));
    await registro.olvidar('inicio');
    expect(registro.vista('inicio')).toBe(false);
    expect(registro.vista('nutricion:hoy')).toBe(true);
    expect(avisos).toBe(1);
    soltar();
  });

  test('si el teléfono no deja leer lo guardado, no aparece cada vez; lo guardado roto se lee como «ninguna»', async () => {
    const roto = { getItem: async () => Promise.reject(new Error('sin almacén')), setItem: async () => Promise.reject(new Error('sin almacén')) };
    const registro = crearRegistroDeGuias(roto);
    await registro.leer();
    expect(registro.vista('inicio')).toBe(true);
    // Guardar falla sin romper nada.
    expect(await registro.marcarVista('inicio')).toBe(false);
    expect([...guiasVistasSegun('{no es json')]).toEqual([]);
    expect([...guiasVistasSegun(JSON.stringify(['inicio', 3, null]))]).toEqual(['inicio']);
  });
});

describe('los pasos', () => {
  test('el último paso señala el (?) de la cabecera: «Siempre tenés esta ayuda acá»', () => {
    const pasos = pasosConElFinal(PASOS);
    expect(pasos).toHaveLength(3);
    expect(pasos[2]).toEqual({ objetivo: OBJETIVO_DE_LA_AYUDA, titulo: 'Siempre tenés esta ayuda acá', texto: TEXTOS_DE_LA_GUIA.final.texto });
  });

  test('«Siguiente» avanza y, en el último, «Entendido» termina; «Saltear» termina en cualquier paso', () => {
    const total = 3;
    const segundo = guiaTras(GUIA_AL_EMPEZAR, 'siguiente', total);
    expect(segundo).toEqual({ tipo: 'EN_CURSO', indice: 1 });
    expect(guiaTras(guiaTras(segundo, 'siguiente', total), 'siguiente', total)).toEqual({ tipo: 'TERMINADA' });
    expect(guiaTras(GUIA_AL_EMPEZAR, 'saltear', total)).toEqual({ tipo: 'TERMINADA' });
    expect(guiaTras({ tipo: 'TERMINADA' }, 'siguiente', total)).toEqual({ tipo: 'TERMINADA' });
  });

  test('el globo: «Paso 2 de 3», «Saltear» salvo en el último, y lo que lee TalkBack', () => {
    expect(controlesDeLaGuia(1, 3)).toEqual({ contador: 'Paso 2 de 3', avanzar: 'Siguiente', conSaltear: true, puntos: [false, true, false] });
    expect(controlesDeLaGuia(2, 3)).toMatchObject({ avanzar: 'Entendido', conSaltear: false });
    expect(etiquetaDelPasoDeLaGuia(0, pasosConElFinal(PASOS))).toBe('Paso 1 de 3: Elegí qué mirar. Tocá Peso o Cintura.');
  });

  test('el globo va debajo del sector si entra; si no, arriba; sin sector, al medio', () => {
    expect(lugarDelGlobo({ x: 0, y: 100, ancho: 300, alto: 80 }, 150, 800)).toBe(192);
    expect(lugarDelGlobo({ x: 0, y: 600, ancho: 300, alto: 150 }, 150, 800)).toBe(438);
    expect(lugarDelGlobo(null, 200, 800)).toBe(300);
  });

  test('la guía de la pantalla que se ve es la última montada', () => {
    const soltarA = registrarGuiaDeLaPantalla('mi-evolucion:mapa');
    const soltarB = registrarGuiaDeLaPantalla('nutricion:hoy');
    expect(guiaVigente()).toBe('nutricion:hoy');
    soltarB();
    expect(guiaVigente()).toBe('mi-evolucion:mapa');
    soltarA();
    expect(guiaVigente()).toBeNull();
  });
});

describe('lo que dicen las guías', () => {
  const leer = (archivo: string) => readFileSync(join(__dirname, archivo), 'utf8');
  test('el aviso del ejemplo y los botones, como en la maqueta; sin palabras que juzguen', () => {
    expect(TEXTOS_DE_LA_GUIA.aviso).toBe('Estos no son tus datos: así se trabaja en esta pantalla.');
    expect([TEXTOS_DE_LA_GUIA.saltear, TEXTOS_DE_LA_GUIA.siguiente, TEXTOS_DE_LA_GUIA.verDeNuevo]).toEqual(['Saltear', 'Siguiente', 'Ver la guía de nuevo']);
    for (const archivo of ['guia-de-la-primera-vez.ts', 'guia-en-la-pantalla.tsx', 'guias-de-mi-evolucion.tsx', 'guias-de-nutricion-e-inicio.tsx']) {
      const codigo = leer(archivo).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
      expect([archivo, /cumplimiento|adherencia|volumen|racha|puntaje/i.test(codigo)]).toEqual([archivo, false]);
    }
  });

  test('las pantallas principales montan su guía: Mi evolución (cada pestaña), Nutrición · Hoy, Inicio y Perfil', () => {
    expect(leer('pantallas/antropometria.tsx')).toContain('<GuiaDeLaPrimeraVez key={visible} guia={GUIAS_DE_MI_EVOLUCION[visible]} />');
    expect(leer('pantallas/nutricion.tsx')).toContain("{visible === 'HOY' ? <GuiaDeLaPrimeraVez guia={GUIA_DE_NUTRICION_HOY} /> : null}");
    expect(leer('pantallas/inicio.tsx')).toContain('<GuiaDeLaPrimeraVez guia={GUIA_DE_INICIO} />');
    expect(leer('pantallas/perfil.tsx')).toContain('<GuiaDeLaPrimeraVez guia={GUIA_DE_PERFIL} />');
    // La hoja del (?) ofrece volver a verla.
    expect(leer('cabecera.tsx')).toContain('verLaGuia={guia}');
  });
});
