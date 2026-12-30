/** Las herramientas de la etapa 3: elegir una persona sin nombrarla y ver su caso ya filtrado. */
import { acceptedContent, inputRequired, inputResponse } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import { conCuidado, contesta, SOLO_LEE } from './palabras.mjs';
import { AREAS_DE_REVISION, LARGO_DE_LA_EXPLICACION, LARGO_DEL_TITULO, MAXIMO_DE_HALLAZGOS } from './revision.mjs';

export const codigoDeCaso = z.string().regex(/^[A-Z0-9]{4}$/).describe('El código que devolvió elegir_caso');
const Codigo = { caso: codigoDeCaso };
const AL_LEER = {
  resumen:
    'Las cargas y las medidas van como cambio en porcentaje. La carga es la de la serie más pesada de cada sesión. Una cantidad cuenta como distinta desde un 10 % de diferencia. Lo que falta es un dato que no está: no es un cero. Que dos cosas cambien juntas no dice que una cause la otra.',
  'rutina vigente': 'Las aproximaciones y los objetivos distintos por serie no se ven acá. Con un nombre, sirve para guardar_rutina.',
  'comidas vigentes': 'Una receta propia del profesional va como sus ingredientes. Con un nombre, sirve para guardar_plan_de_comidas; a cada opción ponele el nombre del plato.',
};
const NO_VAN = '«para_evitar» dice los grupos de alimentos que no puede comer: respetalos siempre y pasá el código del caso a revisar_plan_de_comidas. No van el nombre, las fechas, la edad, el sexo, los kilos ni los textos libres, como lesiones, molestias o notas. Si algo de eso cambia la propuesta, preguntale al profesional en general, sin que nombre a la persona.';

const area = z.enum(Object.keys(AREAS_DE_REVISION));
const COMO_SE_ESCRIBE =
  'Con estos datos escribí los hallazgos: un título corto y una explicación para la persona, en rioplatense, sin jerga y sin fórmulas. Cada hallazgo cita los códigos en que se apoya, uno por lo menos con gráfico, y usa solo números que estén en esos datos. Contá lo que se ve; si dos cosas pasaron a la vez, no digas que una causó la otra. Lo que no tiene registro es un dato que falta, no algo que no hizo. No van los kilos ni las fechas: están en los gráficos.';

/** La revisión en borrador (DL-267). Aparece solo si el conector puede guardar. */
export function registrarRevision(servidor, casos) {
  servidor.registerTool(
    'preparar_revision',
    {
      title: 'Preparar una revisión',
      description: 'Los datos numerados de un caso en las últimas seis semanas, de Entrenamiento o de Nutrición, para escribir su revisión. Cada uno dice si BE tiene un gráfico que lo muestra. Es el paso anterior a dejar_revision_en_borrador.',
      annotations: SOLO_LEE,
      inputSchema: z.strictObject({ ...Codigo, area }),
    },
    conCuidado(async ({ caso, area: cual }) => contesta(COMO_SE_ESCRIBE, await casos.datosParaRevisar(caso, cual))),
  );

  servidor.registerTool(
    'dejar_revision_en_borrador',
    {
      title: 'Dejar la revisión en borrador',
      description:
        'Deja en BE el borrador de la revisión de un caso, con hasta seis hallazgos y los gráficos de los datos que cita cada uno. La persona no lo ve: el profesional lo abre, lo corrige, toma la decisión y lo registra. No pisa un borrador que haya escrito el profesional. Antes le pide que confirme en una ventana. Usala solo cuando el profesional ya leyó la propuesta y pidió dejarla.',
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      inputSchema: z.strictObject({
        ...Codigo,
        area,
        hallazgos: z
          .array(
            z.strictObject({
              titulo: z.string().trim().min(1).max(LARGO_DEL_TITULO),
              explicacion: z.string().trim().min(1).max(LARGO_DE_LA_EXPLICACION).describe('Para la persona, hablándole de vos'),
              datos: z.array(z.string().regex(/^[ENM]\d{1,2}$/)).min(1).max(8).describe('Los códigos de preparar_revision en que se apoya'),
            }),
          )
          .min(1)
          .max(MAXIMO_DE_HALLAZGOS),
      }),
    },
    conCuidado(async ({ caso, area: cual, hallazgos }, ctx) => {
      const { problemas, findings, datos } = casos.revisar(caso, cual, hallazgos);
      if (problemas.length > 0) return contesta('No dejé nada en BE. Hay que corregir esto:', ...problemas.map((p) => `- ${p}`));
      const nombre = AREAS_DE_REVISION[cual].nombre;
      const respuesta = inputResponse(ctx.mcpReq.inputResponses, 'dejarlo');
      if (respuesta.kind === 'missing') {
        await casos.versionParaDejar(caso, cual);
        const titulos = hallazgos.map((h, n) => `${n + 1}. ${h.titulo}`).join('\n');
        return inputRequired({
          inputRequests: {
            dejarlo: inputRequired.elicit({
              message: `Voy a dejar en BE el borrador de la revisión de ${nombre} de ${casos.elCaso(caso).rotulo}:\n${titulos}\nLa persona no lo ve hasta que vos la registres.`,
              requestedSchema: z.object({ dejar: z.boolean().default(true).meta({ title: 'Dejarlo en borrador' }) }),
            }),
          },
        });
      }
      const contestado = acceptedContent(ctx.mcpReq.inputResponses, 'dejarlo', z.object({ dejar: z.boolean() }));
      if (!contestado?.dejar) return contesta('El profesional no quiso dejarlo. No guardé nada en BE.');
      await casos.dejar(caso, cual, findings);
      const texto = new Map(datos.map((d) => [d.codigo, d.texto]));
      return contesta(
        `Quedó en BE, en borrador, la revisión de ${nombre} del caso ${caso}. Falta lo del profesional: leerla, corregirla, tomar la decisión y registrarla.`,
        ...hallazgos.map((h, n) => `${n + 1}. ${h.titulo}\n${[...new Set(h.datos)].map((c) => `   ${c} · ${texto.get(c)}`).join('\n')}`),
      );
    }),
  );
}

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
