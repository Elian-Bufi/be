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

/** Si contestó una sola de las dos preguntas, cuál falta: una sin responder no es un «no». */
const loQueFalta = (faltan) => (faltan.length === 0 ? null : `${faltan.map((m) => COPY_LO_QUE_EVITA.faltaResponder[m]).join(' ')} Decíselo al profesional antes de proponer comidas.`);

/** `leido`: `{ evita, faltan }`, con `evita` en `null` si no respondió ninguna de las dos, o `undefined` si no se pudo leer. */
export function paraEvitar(leido) {
  if (leido === undefined) return { atencion: SIN_LEER };
  const { evita, faltan } = leido;
  if (evita === null) return { atencion: SIN_RESPONDER };
  const falta = loQueFalta(faltan);
  if (evita.length === 0) return { respondio: COPY_LO_QUE_EVITA.nada(faltan), ...(falta ? { atencion: falta } : {}) };
  const atencion = [evita.some((e) => e.sinGrupo) ? ESCRITO : null, falta].filter(Boolean).join(' ');
  const [alergia, condicion] = [grupos(evita, 'ALERGIA'), grupos(evita, 'CONDICION')];
  return {
    ...(alergia.length > 0 ? { por_alergia: alergia } : {}),
    ...(condicion.length > 0 ? { por_intolerancia_o_condicion: condicion } : {}),
    ...(atencion ? { atencion } : {}),
  };
}

/** Los avisos de un plan de comidas ya armado: cada alimento una sola vez, con las comidas donde está. */
export function avisosDelPlanDeComidas(lista, leido) {
  if (leido === undefined) return [`Atención: ${SIN_LEER}`];
  const { evita, faltan } = leido;
  if (evita === null) return [`Atención: ${SIN_RESPONDER}`];
  const falta = loQueFalta(faltan);
  if (evita.length === 0) return falta ? [`Atención: ${falta}`] : [];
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
    ...(falta ? [falta] : []),
    COPY_LO_QUE_EVITA.alcance,
  ];
}
