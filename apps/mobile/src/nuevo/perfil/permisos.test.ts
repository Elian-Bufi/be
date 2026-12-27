/**
 * Los permisos juntos: cada llave dice qué es, para qué o qué pasa sin ella, y va con su profesional. Las reglas de qué se
 * puede marcar son del dominio; acá se comprueba que la pantalla las respete y las cuente bien.
 */
import { describe, expect, test } from '@jest/globals';
import { alternar, marcadasAlEntrar, type Cosa } from '../../compartir-en-el-telefono';
import { gruposDePermisos, loQueQuedo } from './permisos';

const JULIETA = { identityId: 'p1', displayName: 'Lic. Julieta Arce' };
const ESTEBAN = { identityId: 'p2', displayName: 'Prof. Esteban I.' };
const base = { given: false, since: null, offered: true, preselected: true, textId: 'T' };
const SALUD = { ...base, key: 'HEALTH_DATA', kind: 'HEALTH_DATA' } as unknown as Cosa;
const AREA = { ...base, key: 'AREA_CONSENT:v2', kind: 'AREA_CONSENT', relationshipId: 'v2', professional: ESTEBAN, scope: { code: 'ENTRENAMIENTO', label: 'Entrenamiento' }, profileNotice: 'Aviso.' } as unknown as Cosa;
const RESUMEN = { ...base, key: 'SUMMARY:p2:NUTRICION', kind: 'SUMMARY', recipient: ESTEBAN, area: 'NUTRICION', from: [JULIETA], level: 'SUMMARY_AND_PLAN', givenLevel: null } as unknown as Cosa;
const HABITOS = { ...base, key: 'HABITS:p2', kind: 'HABITS', recipient: ESTEBAN } as unknown as Cosa;
const FOTOS = { ...base, key: 'CHECK_IN_PHOTOS:p2', kind: 'CHECK_IN_PHOTOS', recipient: ESTEBAN, preselected: false } as unknown as Cosa;
const DE_JULIETA = { ...base, key: 'SUMMARY:p1:ENTRENAMIENTO', kind: 'SUMMARY', recipient: JULIETA, area: 'ENTRENAMIENTO', from: [ESTEBAN], level: 'SUMMARY_AND_PLAN', givenLevel: null } as unknown as Cosa;
const TODO = [DE_JULIETA, AREA, RESUMEN, HABITOS, FOTOS, SALUD];

describe('las llaves de los permisos', () => {
  test('van por profesional: los datos de salud primero, después el del vínculo y al final los otros', () => {
    const grupos = gruposDePermisos(TODO, marcadasAlEntrar(TODO), 'p2');
    expect(grupos.map((g) => g.nombre)).toEqual([null, 'Prof. Esteban I.', 'Lic. Julieta Arce']);
    expect(grupos[1]!.llaves.map((l) => l.titulo)).toEqual(['Tus datos de Entrenamiento', 'El resumen y el plan de Nutrición', 'Tus hábitos', 'Tus fotos de chequeo']);
  });

  test('las fotos nunca vienen marcadas, y dicen qué pasa sin ellas', () => {
    const fotos = gruposDePermisos(TODO, marcadasAlEntrar(TODO), 'p2')[1]!.llaves.find((l) => l.cosa.kind === 'CHECK_IN_PHOTOS')!;
    expect(fotos.marcada).toBe(false);
    expect(fotos.sePuede).toBe(true);
    expect(fotos.detalle).toBe('Sin esto, Prof. Esteban I. no puede comparar tus fotos de chequeo.');
  });

  test('sin los datos de salud solo se puede autorizar el área, y la pantalla dice cuál es la llave que falta', () => {
    const sinSalud = alternar(TODO, marcadasAlEntrar(TODO), 'HEALTH_DATA');
    const llaves = gruposDePermisos(TODO, sinSalud, 'p2').flatMap((g) => g.llaves);
    expect(llaves.filter((l) => l.marcada).map((l) => l.cosa.kind)).toEqual(['AREA_CONSENT']);
    expect(llaves.filter((l) => l.sePuede).map((l) => l.cosa.kind)).toEqual(['HEALTH_DATA', 'AREA_CONSENT']);
    expect(llaves.find((l) => l.cosa.kind === 'HABITS')!.detalle).toBe('Para compartir esto, prendé antes «Tus datos de salud en BE».');
    expect(llaves.map((l) => l.detalle).join(' ')).not.toMatch(/consentimiento/);
  });

  test('el lector oye la frase entera, con el nombre, y cómo queda', () => {
    const [, esteban] = gruposDePermisos(TODO, marcadasAlEntrar(TODO), 'p2');
    expect(esteban!.llaves[2]!.paraLeer).toBe('Tus hábitos y tu registro diario, para Prof. Esteban I.: también lo que cargues más adelante. Se comparte.');
    expect(esteban!.llaves[0]!.paraLeer).toContain('que te mande Prof. Esteban I. Se comparte.');
  });

  test('lo ya compartido no aparece como llave, y al final se dice lo que quedó con cada uno', () => {
    const conAlgoDado = TODO.map((c) => (c === HABITOS ? ({ ...c, given: true, offered: false } as Cosa) : c));
    const marcadas = marcadasAlEntrar(conAlgoDado);
    expect(gruposDePermisos(conAlgoDado, marcadas, 'p2').flatMap((g) => g.llaves).some((l) => l.cosa.kind === 'HABITS')).toBe(false);
    expect(loQueQuedo(conAlgoDado, marcadas)).toEqual([
      { nombre: 'Lic. Julieta Arce', que: 'el resumen y el plan de Entrenamiento' },
      { nombre: 'Prof. Esteban I.', que: 'tus datos de Entrenamiento, el resumen y el plan de Nutrición' },
    ]);
    // Sin ninguna «y» adentro, la última va con «y».
    expect(loQueQuedo([AREA, HABITOS], new Set([AREA.key, HABITOS.key]))[0]!.que).toBe('tus datos de Entrenamiento y tus hábitos');
  });
});
