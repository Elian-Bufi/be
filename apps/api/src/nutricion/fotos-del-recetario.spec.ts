import { ErrorDelComando, opcionesDeFotos } from './comando-del-recetario';
import { codigoDelArchivo, planDeFotos, tipoDelArchivo } from './fotos-del-recetario';

const LOCAL = 'postgresql://be:clave@localhost:55442/be';
const REMOTA = 'postgresql://be:clave@dpg-sintetico.oregon-postgres.render.com/be';
const BASICAS = ['--carpeta', 'C:/fotos', '--administrador', 'admin@example.invalid', '--operador', 'Prueba'];

describe('ABM del Recetario de BE (2026-12-01) · el comando de fotos en lote', () => {
  it('TEST-RCT-FOTOS-01 · el archivo nombra la receta: R001-…, y las 16 originales también como 01-…; jpg, png o webp', () => {
    expect(codigoDelArchivo('R001-avena-cocida.jpg')).toBe('R001');
    expect(codigoDelArchivo('r066-tarta.WEBP')).toBe('R066');
    expect(codigoDelArchivo('R151-guiso.jpeg')).toBe('R151');
    expect(codigoDelArchivo('01-avena-cocida-con-banana-y-canela.jpg')).toBe('R001');
    expect(codigoDelArchivo('16-ultima.png')).toBe('R016');
    expect(codigoDelArchivo('17-tarta.jpg')).toBeNull();
    expect(codigoDelArchivo('R017-tarta.gif')).toBeNull();
    expect(codigoDelArchivo('R01-tarta.png')).toBeNull();
    expect(codigoDelArchivo('notas.txt')).toBeNull();
    expect([tipoDelArchivo('a.JPG'), tipoDelArchivo('a.jpeg'), tipoDelArchivo('a.png'), tipoDelArchivo('a.webp'), tipoDelArchivo('a.gif')]).toEqual(['image/jpeg', 'image/jpeg', 'image/png', 'image/webp', null]);
  });

  it('TEST-RCT-FOTOS-02 · el plan: un archivo por receta; lo que no nombra una receta se informa y un código repetido no se carga', () => {
    const plan = planDeFotos(['R002-b.png', 'R001-a.jpg', 'leeme.txt', 'R003-uno.png', 'R003-otro.webp', '02-tostadas.jpg']);
    expect([...plan.porCodigo]).toEqual([['R001', 'R001-a.jpg']]);
    expect(plan.ignorados).toEqual(['leeme.txt']);
    // R002 aparece dos veces (R002-… y 02-…), y R003 también: ninguno se carga.
    expect([...plan.repetidos].sort()).toEqual(['R002', 'R003']);
  });

  it('TEST-RCT-FOTOS-03 · en seco por omisión; solo una base local salvo --base-remota-autorizada; lo que falta, con la ayuda', () => {
    expect(opcionesDeFotos(BASICAS, LOCAL)).toMatchObject({ carpeta: 'C:/fotos', administrador: 'admin@example.invalid', operador: 'Prueba', procedencia: 'generada-por-ia', autoria: null, escribir: false, reemplazar: false });
    expect(opcionesDeFotos([...BASICAS, '--confirmo-escritura', '--reemplazar', '--procedencia', 'aportada', '--autoria', 'Cocina de BE'], LOCAL)).toMatchObject({ escribir: true, reemplazar: true, procedencia: 'aportada', autoria: 'Cocina de BE' });
    expect(() => opcionesDeFotos([...BASICAS, '--confirmo-escritura'], REMOTA)).toThrow(/--base-remota-autorizada/);
    expect(opcionesDeFotos([...BASICAS, '--base-remota-autorizada'], REMOTA).escribir).toBe(false);
    expect(() => opcionesDeFotos(['--administrador', 'a@example.invalid', '--operador', 'x'], LOCAL)).toThrow(/Falta --carpeta/);
    expect(() => opcionesDeFotos(['--carpeta', 'x', '--operador', 'x'], LOCAL)).toThrow(/Falta --administrador/);
    expect(() => opcionesDeFotos(['--carpeta', 'x', '--administrador', 'a@example.invalid'], LOCAL)).toThrow(/Falta --operador/);
    expect(() => opcionesDeFotos(['--carpeta', '--confirmo-escritura', '--administrador', 'a', '--operador', 'x'], LOCAL)).toThrow(/Falta --carpeta/);
    expect(() => opcionesDeFotos([...BASICAS, '--procedencia', 'robada'], LOCAL)).toThrow(/--procedencia/);
    expect(() => opcionesDeFotos([...BASICAS, '--borrar-todo'], LOCAL)).toThrow(ErrorDelComando);
    expect(() => opcionesDeFotos(BASICAS, '')).toThrow(/DATABASE_URL/);
    // El mensaje nunca repite la URL de la base.
    try {
      opcionesDeFotos(BASICAS, REMOTA);
    } catch (e) {
      expect((e as Error).message).not.toContain('render.com');
    }
  });
});
