/**
 * El recorrido de un formulario: las preguntas de a una, desde dónde se sigue y lo que se compara para corregir. Se prueba
 * con las plantillas vigentes de BE, que son las que responde la gente.
 */
import { describe, expect, test } from '@jest/globals';
import { partesDelFormulario, PLANTILLA_ENTRENAMIENTO_V4, PLANTILLA_HABITOS_V2, PLANTILLA_NUTRICION_INICIO_V3, PLANTILLAS_VIGENTES_DE_INICIO, SOLICITUD_DE_MIS_HABITOS, camposEnOrden, type CampoDePlantillaV2, type RespuestaDeCampoV2Entrada, type SeccionDePlantillaV2, type SolicitudAValidar } from '@be/domain';
import { BORRADOR_VACIO, borradorDeRespuestas, camposQueSeVen, reducirBorrador, type Borrador } from '../../formulario-v2';
import {
  ayudaDeLosAlimentos,
  cambiosEntre,
  claveDelPaso,
  deDondeSale,
  diceLosLimites,
  dondeSeguir,
  erroresDeLaPregunta,
  filaSiguiente,
  gruposDeHoras,
  horaDePartida,
  lugarDelPaso,
  moverHora,
  moverNumero,
  numeroEscrito,
  numerosParaTocar,
  pasoDelNumero,
  pasosDelFormulario,
  enRenglones,
  faltaEnElRenglon,
  respuestasParaTocar,
  resumenDelRenglon,
  tramosDelAvance,
  vanEnFichas,
} from './recorrido';

const NUTRICION = PLANTILLA_NUTRICION_INICIO_V3.sections;
const ENTRENAMIENTO = PLANTILLA_ENTRENAMIENTO_V4.sections;
const HABITOS = PLANTILLA_HABITOS_V2.sections;
const todo = (secciones: readonly SeccionDePlantillaV2[], obligatorias: readonly string[] = []): SolicitudAValidar => ({ requestedFieldCodes: camposEnOrden(secciones).map((c) => c.fieldCode), requiredFieldCodes: [...obligatorias] });
const pasos = (secciones: readonly SeccionDePlantillaV2[], b: Borrador = BORRADOR_VACIO, cargada: string | null = null) => pasosDelFormulario(partesDelFormulario(secciones, todo(secciones)), camposQueSeVen(secciones, todo(secciones), b), cargada);
/** Un campo de un tipo dado, con sus propiedades. */
function campoDe<T extends CampoDePlantillaV2['dataType']>(secciones: readonly SeccionDePlantillaV2[], codigo: string, tipo: T): Extract<CampoDePlantillaV2, { dataType: T }> {
  const campo = camposEnOrden(secciones).find((x) => x.fieldCode === codigo);
  if (campo?.dataType !== tipo) throw new Error(`${codigo} no es ${tipo}`);
  return campo as Extract<CampoDePlantillaV2, { dataType: T }>;
}
const eleccion = (fieldCode: string, code: string): RespuestaDeCampoV2Entrada => ({ fieldCode, answer: { type: 'CHOICE', option: code, otherText: null } });
const siNo = (fieldCode: string, yes: boolean): RespuestaDeCampoV2Entrada => ({ fieldCode, answer: { type: 'BOOLEAN', yes } });
const numero = (fieldCode: string, number: number, unit: string): RespuestaDeCampoV2Entrada => ({ fieldCode, answer: { type: 'NUMBER', number, unit } });

describe('las preguntas, de a una', () => {
  test('cada pregunta visible es un paso, en el orden del formulario, y ninguna se pierde', () => {
    for (const p of PLANTILLAS_VIGENTES_DE_INICIO) {
      const visibles = camposQueSeVen(p.sections, todo(p.sections), BORRADOR_VACIO);
      const codigos = pasos(p.sections).map(claveDelPaso);
      expect(codigos).toEqual(camposEnOrden(p.sections).map((c) => c.fieldCode).filter((c) => visibles.has(c)));
      expect(new Set(codigos).size).toBe(codigos.length);
    }
  });

  test('una respuesta que abre otra pregunta suma su paso justo después, y el lugar se mantiene por la pregunta', () => {
    const antes = pasos(HABITOS);
    const con = pasos(HABITOS, borradorDeRespuestas(HABITOS, [siNo('habitos_hace_deporte', true)]));
    expect(con.length).toBe(antes.length + 1);
    const i = con.findIndex((p) => claveDelPaso(p) === 'habitos_hace_deporte');
    expect(claveDelPaso(con[i + 1]!)).toBe('habitos_deportes');
    expect(claveDelPaso(con[lugarDelPaso(con, 'habitos_estres')]!)).toBe('habitos_estres');
  });

  test('si la pregunta en la que estaba dejó de verse, el lugar es el principio', () => {
    expect(lugarDelPaso(pasos(HABITOS), 'habitos_deportes')).toBe(0);
  });

  test('«Tus hábitos» que ya vino respondida es un solo paso', () => {
    const lista = pasos(HABITOS, BORRADOR_VACIO, 'tus_habitos');
    expect(lista).toHaveLength(1);
    expect(claveDelPaso(lista[0]!)).toBe('parte:0');
  });

  test('el avance: un tramo por parte, y con una sola, uno por pregunta', () => {
    const n = pasos(NUTRICION);
    const inicio = tramosDelAvance(n, 0);
    expect(inicio).toHaveLength(6);
    expect(inicio.map((t) => t.donde)).toEqual(['aca', 'despues', 'despues', 'despues', 'despues', 'despues']);
    expect(inicio[0]!.lleno).toBeGreaterThan(0);
    expect(inicio[0]!.lleno).toBeLessThan(1);
    // Entrar directo a la última parte no da por hechas las anteriores: dice que quedan antes.
    expect(tramosDelAvance(n, n.length - 1).map((t) => t.donde)).toEqual(['antes', 'antes', 'antes', 'antes', 'antes', 'aca']);
    const h = pasos(HABITOS);
    expect(tramosDelAvance(h, 1).map((t) => t.donde)).toEqual(h.map((_, i) => (i < 1 ? 'antes' : i === 1 ? 'aca' : 'despues')));
  });

  test('se sigue en la primera sin responder; con todas respondidas, en el repaso', () => {
    const h = pasos(HABITOS);
    expect(dondeSeguir(h, new Set())).toBe('habitos_horarios');
    expect(dondeSeguir(h, new Set(['habitos_horarios', 'horas_de_sueno']))).toBe('nivel_de_actividad');
    expect(dondeSeguir(h, new Set(h.map(claveDelPaso)))).toBeNull();
  });
});

describe('lo que frena al pasar de pregunta', () => {
  const con = (fieldCode: string, texto: string) => reducirBorrador(BORRADOR_VACIO, { tipo: 'escribir', fieldCode, como: 'NUMBER', texto });

  test('sin responder no es un error, aunque sea obligatoria', () => {
    expect(erroresDeLaPregunta(HABITOS, todo(HABITOS, ['horas_de_sueno']), BORRADOR_VACIO, 'horas_de_sueno')).toEqual({});
  });

  test('un número fuera de los límites se dice en su pregunta, y no en las otras', () => {
    const b = con('horas_de_sueno', '40');
    expect(Object.keys(erroresDeLaPregunta(HABITOS, SOLICITUD_DE_MIS_HABITOS, b, 'horas_de_sueno'))).toEqual(['horas_de_sueno']);
    expect(erroresDeLaPregunta(HABITOS, SOLICITUD_DE_MIS_HABITOS, b, 'nivel_de_actividad')).toEqual({});
    expect(erroresDeLaPregunta(HABITOS, SOLICITUD_DE_MIS_HABITOS, con('horas_de_sueno', '7,5'), 'horas_de_sueno')).toEqual({});
  });
});

describe('una pregunta que sale de otra', () => {
  test('dice de cuál, con lo que se respondió', () => {
    const campo = campoDe(ENTRENAMIENTO, 'trn_zonas', 'MULTI_CHOICE');
    expect(deDondeSale(ENTRENAMIENTO, [siNo('dolor_o_lesiones', true)], campo)).toBe('¿Tenés dolor o alguna lesión hoy? Sí');
    expect(deDondeSale(ENTRENAMIENTO, [], campo)).toBeNull();
    expect(deDondeSale(ENTRENAMIENTO, [siNo('dolor_o_lesiones', true)], campoDe(ENTRENAMIENTO, 'dolor_o_lesiones', 'BOOLEAN'))).toBeNull();
  });

  test('en la historia se nombra con ella', () => {
    const texto = (text: string): RespuestaDeCampoV2Entrada[] => [siNo('medicacion_relevante', true), { fieldCode: 'trn_medicacion_cual', answer: { type: 'TEXT', text } }];
    expect(cambiosEntre(ENTRENAMIENTO, texto('Una'), texto('Otra')).map((c) => c.etiqueta)).toEqual(['¿Tomás medicación indicada para una enfermedad crónica? ¿Cuál?']);
  });
});

describe('leer, tocar y corregir', () => {
  const antes = [numero('horas_de_sueno', 7, 'h'), eleccion('habitos_estres', 'normal')];
  const ahora = [numero('horas_de_sueno', 6, 'h'), siNo('habitos_hace_deporte', false)];

  test('lo cambiado dice qué decía; lo que se quitó y lo que se sumó, también', () => {
    expect(cambiosEntre(HABITOS, antes, ahora)).toEqual([
      { fieldCode: 'horas_de_sueno', etiqueta: '¿Cuántas horas dormís habitualmente?', antes: '7 h', ahora: '6 h' },
      { fieldCode: 'habitos_hace_deporte', etiqueta: '¿Hacés ejercicio, deporte u otra actividad en la semana?', antes: null, ahora: 'No' },
      { fieldCode: 'habitos_estres', etiqueta: '¿Cómo viene tu semana, en estrés?', antes: 'Normal', ahora: null },
    ]);
    expect(cambiosEntre(HABITOS, antes, antes)).toEqual([]);
  });

  test('la lista marca lo cambiado y deja a la vista lo que está sin responder', () => {
    const [parte] = respuestasParaTocar(HABITOS, { ...SOLICITUD_DE_MIS_HABITOS, requiredFieldCodes: ['habitos_estres'] }, ahora, antes);
    const linea = (c: string) => parte!.lineas.find((l) => l.fieldCode === c)!;
    expect(linea('horas_de_sueno')).toMatchObject({ valor: '6 h', cambio: true, antes: '7 h' });
    expect(linea('habitos_estres')).toMatchObject({ valor: null, obligatoria: true, cambio: true, antes: 'Normal' });
    expect(linea('nivel_de_actividad')).toMatchObject({ valor: null, cambio: false, antes: null });
    // La pregunta que se abre con un «Sí» no aparece con un «No».
    expect(parte!.lineas.some((l) => l.fieldCode === 'habitos_deportes')).toBe(false);
  });

  test('sin nada con qué comparar, nada figura como cambiado', () => {
    expect(respuestasParaTocar(HABITOS, SOLICITUD_DE_MIS_HABITOS, ahora, null).flatMap((p) => p.lineas).some((l) => l.cambio)).toBe(false);
  });
});

describe('cómo se responde cada tipo', () => {
  test('los números enteros con pocos valores se tocan; los demás se escriben', () => {
    expect(numerosParaTocar({ minimum: 1, maximum: 7, integer: true })).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(numerosParaTocar({ minimum: 10, maximum: 240, integer: true })).toBeNull();
    expect(numerosParaTocar({ minimum: 3, maximum: 14 })).toBeNull();
    expect(numerosParaTocar(null)).toBeNull();
  });

  test('los límites se dicen una vez: si la ayuda ya los trae, no se repiten', () => {
    const minutos = campoDe(ENTRENAMIENTO, 'trn_minutos_por_sesion', 'NUMBER');
    expect(diceLosLimites(minutos.helpText, minutos.limits)).toBe(true);
    expect(diceLosLimites('En minutos', minutos.limits)).toBe(false);
    expect(diceLosLimites(null, minutos.limits)).toBe(false);
  });

  test('la ayuda de los alimentos no manda «abajo»: acá el buscador está arriba', () => {
    expect(ayudaDeLosAlimentos(campoDe(NUTRICION, 'nut_alimentos_si', 'FOODS').helpText)).toBe('Tocá todos los que quieras.');
    expect(ayudaDeLosAlimentos(campoDe(NUTRICION, 'nut_alimentos_no', 'FOODS').helpText)).toMatch(/^Para cada uno, contame por qué.*sin responder\.$/);
    expect(ayudaDeLosAlimentos(null)).toBeNull();
  });

  test('más y menos: arrancan en un valor razonable y no pasan los límites', () => {
    const horas = { minimum: 3, maximum: 14 };
    const paso = pasoDelNumero(horas, 'h');
    expect(moverNumero(null, 1, paso, horas)).toBe(8);
    expect(moverNumero(7.5, 1, paso, horas)).toBe(8);
    expect(moverNumero(3, -1, paso, horas)).toBe(3);
    expect(moverNumero(14, 1, paso, horas)).toBe(14);
    expect(numeroEscrito('7,5')).toBe(7.5);
    expect(numeroEscrito('siete')).toBeNull();
  });

  test('la hora se mueve de a un cuarto, cae en el cuarto justo y da la vuelta a la medianoche', () => {
    expect(moverHora('07:10', 1, 'me levanto')).toBe('07:15');
    expect(moverHora('07:10', -1, 'me levanto')).toBe('07:00');
    expect(moverHora('23:45', 1, 'me acuesto')).toBe('00:00');
    expect(moverHora('00:00', -1, 'me acuesto')).toBe('23:45');
    expect(moverHora('', 1, 'me acuesto')).toBe(horaDePartida('me acuesto'));
    expect(horaDePartida('me levanto')).toBe('07:00');
  });

  test('las horas de la semana y las del fin de semana van en dos grupos', () => {
    const campo = campoDe(HABITOS, 'habitos_horarios', 'TIMES');
    expect(gruposDeHoras(campo.parts).map((g) => [g.grupo, g.partes.map((p) => p.nombre)])).toEqual([
      ['Entre semana', ['me levanto', 'me acuesto']],
      ['Fin de semana', ['me levanto', 'me acuesto']],
    ]);
  });

  test('en una tabla, elegir una fila abre la próxima sin elegir', () => {
    const filas = [{ code: 'a' }, { code: 'b' }, { code: 'c' }];
    expect(filaSiguiente(filas, { a: 'x' }, 'a')).toBe('b');
    expect(filaSiguiente(filas, { b: 'x', c: 'x' }, 'c')).toBe('a');
    expect(filaSiguiente(filas, { a: 'x', b: 'x', c: 'x' }, 'b')).toBeNull();
  });

  test('un renglón cerrado se lee por lo que se escribió, y lo elegido va en palabras', () => {
    const campo = campoDe(HABITOS, 'habitos_deportes', 'LIST');
    const r = resumenDelRenglon(campo.itemFields, { cual: 'Fútbol', minutos: '60' });
    expect(r).toEqual({ titulo: 'Fútbol', detalle: '60 min' });
    expect(resumenDelRenglon(campo.itemFields, {})).toEqual({ titulo: null, detalle: null });
  });

  test('lo que junta varias cosas se lee en renglones; una tabla, por lo elegido', () => {
    const dias = campoDe(ENTRENAMIENTO, 'trn_dias_y_horario', 'MATRIX');
    const [lunes, martes, miercoles] = dias.rows;
    const [una, otra] = [dias.columns[3]!, dias.columns.at(-1)!];
    const cells = [
      { row: lunes!.code, column: una.code },
      { row: martes!.code, column: otra.code },
      { row: miercoles!.code, column: una.code },
    ];
    expect(enRenglones(dias, { type: 'MATRIX', cells })).toEqual([
      { titulo: `${una.label}: ${lunes!.label}, ${miercoles!.label}`, detalle: null },
      { titulo: `${otra.label}: ${martes!.label}`, detalle: null },
    ]);
    expect(enRenglones(dias, { type: 'MATRIX', cells: cells.slice(0, 1) })).toBeNull();
    const horas = campoDe(HABITOS, 'habitos_horarios', 'TIMES');
    expect(enRenglones(horas, { type: 'TIMES', times: horas.parts.slice(0, 2).map((p) => ({ part: p.code, time: '07:00' })) })).toHaveLength(2);
    expect(enRenglones(campoDe(HABITOS, 'horas_de_sueno', 'NUMBER'), { type: 'NUMBER', number: 7, unit: 'h' })).toBeNull();
  });

  test('un renglón dice qué dato le falta', () => {
    const campo = campoDe(HABITOS, 'habitos_deportes', 'LIST');
    const obligatorios = campo.itemFields.filter((s) => s.required);
    expect(faltaEnElRenglon(campo.itemFields, {})).toEqual(obligatorios.map((s) => s.label));
    expect(faltaEnElRenglon(campo.itemFields, Object.fromEntries(obligatorios.map((s) => [s.code, 'x'])))).toEqual([]);
  });

  test('las fichas son para muchas opciones cortas', () => {
    expect(vanEnFichas([{ label: 'Sí' }, { label: 'No' }])).toBe(false);
    expect(vanEnFichas(Array.from({ length: 7 }, (_, i) => ({ label: `Día ${i}` })))).toBe(true);
    // Ninguna plantilla vigente pone en fichas una opción que no entra en un renglón.
    for (const c of [...camposEnOrden(NUTRICION), ...camposEnOrden(ENTRENAMIENTO)]) if ('options' in c && vanEnFichas(c.options)) expect(Math.max(...c.options.map((o) => o.label.length))).toBeLessThanOrEqual(24);
  });
});
