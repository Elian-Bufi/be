/** Las herramientas de la etapa 3: elegir una persona sin nombrarla y ver su caso ya filtrado. */
import { acceptedContent, inputRequired, inputResponse } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import { conCuidado, contesta, SOLO_LEE } from './palabras.mjs';

export const codigoDeCaso = z.string().regex(/^[A-Z0-9]{4}$/).describe('El código que devolvió elegir_caso');
const Codigo = { caso: codigoDeCaso };
const AL_LEER = {
  resumen:
    'Las cargas y las medidas van como cambio en porcentaje. La carga es la de la serie más pesada de cada sesión. Una cantidad cuenta como distinta desde un 10 % de diferencia. Lo que falta es un dato que no está: no es un cero. Que dos cosas cambien juntas no dice que una cause la otra.',
  'rutina vigente': 'Las aproximaciones y los objetivos distintos por serie no se ven acá. Con un nombre, sirve para guardar_rutina.',
  'comidas vigentes': 'Una receta propia del profesional va como sus ingredientes. Con un nombre, sirve para guardar_plan_de_comidas; a cada opción ponele el nombre del plato.',
};
const NO_VAN = '«para_evitar» dice los grupos de alimentos que no puede comer: respetalos siempre y pasá el código del caso a revisar_plan_de_comidas. No van el nombre, las fechas, la edad, el sexo, los kilos ni los textos libres, como lesiones, molestias o notas. Si algo de eso cambia la propuesta, preguntale al profesional en general, sin que nombre a la persona.';

export function registrarCasos(servidor, casos) {
  servidor.registerTool(
    'elegir_caso',
    {
      title: 'Elegir un caso',
      description: 'Le abre al profesional una ventana para que elija a una de sus personas, y devuelve un código. No vas a ver quién es: usá el código. Si el profesional te escribe un nombre, no lo repitas y usá esta herramienta.',
      annotations: SOLO_LEE,
      inputSchema: z.strictObject({}),
    },
    conCuidado(async (_pedido, ctx) => {
      const { hoy, lista } = await casos.personas();
      if (lista.length === 0) return contesta('La cuenta no acompaña a nadie todavía.');
      const Eleccion = z.object({ persona: z.enum(lista.map((p) => p.rotulo)).meta({ title: 'Persona' }) });
      const respuesta = inputResponse(ctx.mcpReq.inputResponses, 'persona');
      if (respuesta.kind === 'elicit' && respuesta.action !== 'accept') return contesta('El profesional no eligió a nadie.');
      const elegida = acceptedContent(ctx.mcpReq.inputResponses, 'persona', Eleccion);
      if (!elegida) return inputRequired({ inputRequests: { persona: inputRequired.elicit({ message: '¿Con quién querés trabajar? El asistente va a recibir solo un código, no el nombre.', requestedSchema: Eleccion }) } });
      return contesta(`Listo: es el caso ${casos.codigoPara(lista.find((p) => p.rotulo === elegida.persona), hoy)}. Miralo con ver_caso.`);
    }),
  );

  servidor.registerTool(
    'ver_caso',
    {
      title: 'Ver un caso',
      description: `Cómo vienen el entrenamiento, la alimentación y las medidas de un caso en las últimas semanas o, si se pide, su rutina o sus comidas vigentes, en el formato de guardar_rutina y guardar_plan_de_comidas. ${NO_VAN}`,
      annotations: SOLO_LEE,
      inputSchema: z.strictObject({ ...Codigo, que: z.enum(Object.keys(AL_LEER)).default('resumen') }),
    },
    conCuidado(async ({ caso, que }) => contesta(NO_VAN, AL_LEER[que], await casos.ver(caso, que))),
  );

  servidor.registerTool(
    'recordar_quien_es',
    {
      title: 'Recordarle quién es el caso',
      description: 'Le muestra al profesional, en una ventana, a qué persona corresponde un código. A vos no te devuelve el nombre.',
      annotations: SOLO_LEE,
      inputSchema: z.strictObject(Codigo),
    },
    conCuidado(async ({ caso }, ctx) => {
      const { rotulo } = casos.elCaso(caso);
      if (inputResponse(ctx.mcpReq.inputResponses, 'visto').kind !== 'missing') return contesta('El profesional ya vio de quién se trata.');
      return inputRequired({ inputRequests: { visto: inputRequired.elicit({ message: `El caso ${caso} es ${rotulo}.`, requestedSchema: z.object({ listo: z.boolean().default(true).meta({ title: 'Listo' }) }) }) } });
    }),
  );
}
