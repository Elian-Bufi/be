/**
 * Lo que un caso tiene que evitar (DL-259), dicho para el asistente. Sale el grupo de alimentos («leche») y nunca lo que
 * escribió la persona: sus palabras se usan acá adentro para comparar, y lo que BE no reconoce se manda a mirar a BE.
 */
import { avisosDelAlimento, COPY_LO_QUE_EVITA, nombreDeLaFamilia } from './lo-que-evita.mjs';

const DE_LA_PERSONA = 'algo que anotó la persona';
const unicos = (lista) => [...new Set(lista)];
const grupos = (evita, motivo) => unicos(evita.filter((e) => e.motivo === motivo).flatMap((e) => e.familias.map(nombreDeLaFamilia)));
const SIN_LEER = 'No se pudo leer si tiene alergias. Decíselo al profesional antes de proponer comidas.';
const SIN_RESPONDER = 'Todavía no respondió si tiene alergias. Decíselo al profesional antes de proponer comidas.';
const ESCRITO = 'Escribió algo que BE no reconoce como un grupo de alimentos. Pedile al profesional que lo mire en BE antes de proponer comidas.';

/** `evita`: lo que devuelve `loQueEvitaSegunElFormulario` (`null`, no respondió) o `undefined` si no se pudo leer. */
export function paraEvitar(evita) {
  if (evita === undefined) return { atencion: SIN_LEER };
  if (evita === null) return { atencion: SIN_RESPONDER };
  if (evita.length === 0) return { respondio: 'En lo que contestó no figura nada que evitar. No quiere decir que haya contestado todo.' };
  const [alergia, condicion] = [grupos(evita, 'ALERGIA'), grupos(evita, 'CONDICION')];
  return {
    ...(alergia.length > 0 ? { por_alergia: alergia } : {}),
    ...(condicion.length > 0 ? { por_intolerancia_o_condicion: condicion } : {}),
    ...(evita.some((e) => e.sinGrupo) ? { atencion: ESCRITO } : {}),
  };
}

/** Los avisos de un plan de comidas ya armado: cada alimento una sola vez, con las comidas donde está. */
export function avisosDelPlanDeComidas(lista, evita) {
  if (evita === undefined) return [`Atención: ${SIN_LEER}`];
  if (evita === null) return [`Atención: ${SIN_RESPONDER}`];
  if (evita.length === 0) return [];
  const conocidos = new Set(evita.flatMap((e) => e.familias.map(nombreDeLaFamilia)));
  // Varias palabras de la persona en un mismo alimento son un solo aviso.
  const publicos = (avisos) => [...avisos.filter((a) => conocidos.has(a.que)), ...avisos.filter((a) => !conocidos.has(a.que)).slice(0, 1).map((a) => ({ ...a, que: DE_LA_PERSONA }))].sort((a, b) => (a.grado === b.grado ? 0 : a.grado === 'TIENE' ? -1 : 1));
  const porAlimento = new Map();
  for (const d of lista.dias)
    for (const c of d.comidas)
      for (const o of c.opciones)
        for (const { alimento } of o.items) {
          const avisos = publicos(avisosDelAlimento({ name: alimento.nombre, group: alimento.grupo }, evita));
          if (avisos.length === 0) continue;
          const x = porAlimento.get(alimento.id) ?? { nombre: alimento.nombre, avisos, donde: [] };
          porAlimento.set(alimento.id, x);
          x.donde.push(`${lista.dias.length > 1 ? `${d.nombre}, ` : ''}${c.nombre}`);
        }
  const todos = [...porAlimento.values()];
  const primero = (a) => (a.avisos[0].grado === 'TIENE' ? 0 : 1);
  return [
    todos.length > 0
      ? 'Atención: este caso tiene que evitar algo de este plan. Cambiá lo que lo tiene y decile al profesional lo que puede tenerlo.'
      : 'Ningún nombre del plan coincide con lo que este caso tiene que evitar.',
    ...todos.sort((a, b) => primero(a) - primero(b)).map((x) => `- ${x.nombre}: ${COPY_LO_QUE_EVITA.enLaFila(x.avisos).toLowerCase()} (${unicos(x.donde).join('; ')})`),
    ...(evita.some((e) => e.sinGrupo) ? [ESCRITO] : []),
    COPY_LO_QUE_EVITA.alcance,
  ];
}
