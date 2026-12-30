/** Las herramientas de la etapa 2: revisar y guardar una rutina o un plan de comidas como plantilla del profesional. */
import * as z from 'zod/v4';
import { ESTADOS, loQueFalta, rangoDelDia } from './comidas.mjs';
import { ErrorDeBe } from './be.mjs';
import { avisosDelPlanDeComidas } from './evitar.mjs';
import { ZONAS } from './nombres.mjs';
import { conCuidado, contesta, cuentaEnPalabras, decimales, enteros, SOLO_LEE } from './palabras.mjs';
import { codigoDeCaso } from './personas.mjs';
import { LOS_KILOS_SON, minutosDe, PROGRESIONES, seriesPorMusculo, tieneKilos } from './rutina.mjs';

const GUARDA = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };

const id = z.string().min(1).max(100);
const nombre = (max) => z.string().trim().min(1).max(max);
const entero = (min, max) => z.number().int().min(min).max(max);
const rango = z.strictObject({ desde: entero(1, 100), hasta: entero(1, 100) }).refine((r) => r.hasta >= r.desde, { message: '«hasta» no puede ser menor que «desde».' });

const kilos = z.number().positive().max(1000);

const Ejercicio = z.strictObject({
  id: id.describe('El id que devolvió buscar_ejercicios'),
  nombre: z.string().max(200).optional().describe('No hace falta: el ejercicio es el del id'),
  series: entero(1, 20).optional().describe('Series de trabajo. En cardio no va'),
  repeticiones: rango.optional().describe('Para 10 justas, desde 10 hasta 10'),
  segundos: entero(5, 3600).optional().describe('Para lo que se sostiene, como una plancha: cuánto dura cada serie'),
  minutos: z.number().min(0.5).max(600).optional().describe('Solo para cardio'),
  intensidad: nombre(60).optional().describe('Solo para cardio: «Zona 2», «Esfuerzo 6 de 10» o unas palabras'),
  rir: z.number().min(0).max(10).multipleOf(0.5).optional().describe('Repeticiones en reserva. Si hablan de RPE, es 10 menos el RPE'),
  porcentaje_rm: z.number().min(1).max(100).optional(),
  kilos: z
    .union([kilos, z.array(kilos).min(1).max(20)])
    .optional()
    .describe('Solo los que el profesional dictó, tal cual: uno para todas las series, o uno por serie. Nunca los propongas, los calcules ni los saques de un caso. Si no los dijo, no va'),
  los_kilos_son: z.enum(LOS_KILOS_SON).optional().describe('Con mancuernas, preguntalo si no lo dijo: no es lo mismo 20 cada una que 20 en total'),
  descanso_segundos: entero(0, 3600).optional().describe('Después de cada serie'),
  por_lado: z.boolean().optional().describe('Las repeticiones son de cada lado'),
  vueltas: nombre(60).optional().describe('El mismo nombre en dos o más ejercicios seguidos los alterna en vueltas (superserie o circuito); las series son las vueltas'),
  nota: nombre(1000).optional().describe('La lee la persona: una indicación de técnica, corta'),
});
const Rutina = {
  nombre: nombre(120).describe('Sin nombres de personas: «Torso y pierna, 4 días»'),
  descripcion: nombre(1000).optional().describe('Para qué caso sirve. Sin datos de una persona'),
  fases: z
    .array(
      z.strictObject({
        nombre: nombre(120),
        proposito: nombre(1000).optional(),
        semanas: entero(1, 52).optional(),
        progresion: z
          .strictObject({
            modelo: z.enum(PROGRESIONES),
            aumento_de_carga: z.number().min(0).max(50).optional().describe('Cuánto sube la carga en cada paso, en la unidad del ejercicio'),
            aumento_de_repeticiones: entero(0, 5).optional().describe('Solo en la lineal: repeticiones más por semana'),
            repeticiones: rango.optional().describe('Solo en la doble progresión: entre cuáles se mueven'),
            ondas: z.array(entero(40, 100)).length(3).optional().describe('Solo en la ondulante: % de la carga de trabajo de cada semana'),
          })
          .optional()
          .describe('Cómo cambia semana a semana; la sesión se escribe una sola vez'),
        descarga: z
          .strictObject({ semana: entero(1, 52), porcentaje_de_la_carga: entero(40, 95).optional(), series_menos: entero(1, 10).optional() })
          .optional()
          .describe('La semana más liviana: con menos carga o con menos series'),
        sesiones: z.array(z.strictObject({ nombre: nombre(120), indicaciones: nombre(2000).optional(), ejercicios: z.array(Ejercicio).min(1).max(40) })).min(1).max(14),
      }),
    )
    .min(1)
    .max(12),
};

const Plan = {
  nombre: nombre(120).describe('Sin nombres de personas: «Definición, 2.000 kcal»'),
  descripcion: nombre(1000).optional().describe('Para qué caso sirve. Sin datos de una persona'),
  dias: z
    .array(
      z.strictObject({
        nombre: nombre(80).describe('El tipo de día: «Todos los días», «Día de entrenamiento»'),
        comidas: z
          .array(
            z.strictObject({
              nombre: nombre(80).describe('«Desayuno», «Almuerzo»'),
              opciones: z
                .array(
                  z
                    .strictObject({
                      nombre: nombre(120).describe('El plato, como lo va a leer la persona'),
                      alimentos: z
                        .array(
                          z.strictObject({
                            id: id.describe('El id que devolvió buscar_alimentos'),
                            nombre: z.string().max(200).optional().describe('No hace falta: el alimento es el del id'),
                            cantidad: z.number().positive().max(5000).describe('En gramos, o mililitros si se mide así'),
                            estado: z.enum(Object.keys(ESTADOS)).optional().describe('Si no va, sale del nombre del alimento'),
                            nota: nombre(300).optional(),
                          }),
                        )
                        .max(40)
                        .optional(),
                      recetas: z
                        .array(z.strictObject({ id: id.describe('El id que devolvió buscar_recetas'), nombre: z.string().max(200).optional().describe('No hace falta: la receta es la del id'), porciones: z.number().positive().max(20) }))
                        .max(5)
                        .optional()
                        .describe('Con una sola, la opción queda en BE como esa receta, con sus pasos y su foto. Con más de una entran como ingredientes. Los alimentos se suman'),
                      adapta_receta: id.optional().describe('La opción es esta receta con otras cantidades: los alimentos van completos y reemplazan a los suyos'),
                    })
                    .refine((o) => !o.adapta_receta || (o.alimentos?.length > 0 && !o.recetas?.length), { message: '«adapta_receta» va con todos los alimentos de la opción y sin «recetas».' }),
                )
                .max(6)
                .describe('Cada opción, con al menos un alimento o una receta. Vacía solo si el plan queda a medias'),
            }),
          )
          .max(10),
      }),
    )
    .min(1)
    .max(7),
};
const OPCIONES_MAXIMAS = 60;

const version = z.string().regex(/^v\d{1,9}$/).describe('La versión que mostró ver_mis_plantillas');

const enTiempo = (s) => (s < 60 ? `${s} s` : s % 60 === 0 ? `${s / 60} min` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} min`);
const deA = (r) => (r.desde === r.hasta ? `${r.desde}` : `${r.desde}–${r.hasta}`);
const enKilos = (k) => `${[k].flat().map((n) => decimales.format(n)).join(' · ')} kg`;
function ejercicioEnPalabras(e) {
  const cuanto = e.minutos !== undefined ? `${decimales.format(e.minutos)} min` : e.segundos !== undefined ? `${e.series} × ${enTiempo(e.segundos)}` : `${e.series} × ${deA(e.repeticiones)}`;
  return `  - ${e.nombre}: ${[
    `${cuanto}${e.por_lado ? ' por lado' : ''}`,
    e.intensidad,
    e.rir !== undefined ? `RIR ${decimales.format(e.rir)}` : null,
    e.porcentaje_rm !== undefined ? `${decimales.format(e.porcentaje_rm)} % RM` : null,
    e.kilos !== undefined ? `kilos: ${enKilos(e.kilos)}${e.los_kilos_son ? ` ${e.los_kilos_son}` : ''}` : null,
    e.descanso_segundos !== undefined ? `descanso ${enTiempo(e.descanso_segundos)}` : null,
    e.vueltas ? `en vueltas «${e.vueltas}»` : null,
    e.nota,
  ]
    .filter(Boolean)
    .join(' · ')}`;
}
function progresionEnPalabras({ progresion: p, descarga: d }) {
  const partes = [];
  if (p) {
    const carga = p.aumento_de_carga ? ` ${decimales.format(p.aumento_de_carga)} más de carga` : '';
    if (p.modelo === 'Lineal') partes.push(`progresión lineal:${carga || ' sin aumento de carga indicado'}${p.aumento_de_repeticiones ? ` y ${p.aumento_de_repeticiones} repeticiones más` : ''} por semana`);
    if (p.modelo === 'Doble progresión') partes.push(`doble progresión: de ${p.repeticiones.desde} a ${p.repeticiones.hasta} repeticiones y después${carga || ' más carga'}`);
    if (p.modelo === 'Ondulante') partes.push(`ondulante: ${p.ondas.join(', ')} % de la carga de trabajo`);
  }
  if (d) partes.push(`descarga en la semana ${d.semana}, con ${d.series_menos ? `${d.series_menos} ${d.series_menos === 1 ? 'serie' : 'series'} menos` : `${d.porcentaje_de_la_carga ?? 80} % de la carga`}`);
  return partes.length > 0 ? `  Semana a semana: ${partes.join('; ')}.` : null;
}

export function rutinaEnPalabras(lista) {
  return [
    lista.nombre,
    ...lista.fases.flatMap((f) => {
      const { series, sinMusculos } = seriesPorMusculo(f.sesiones);
      const porMusculo = [...series].sort((a, b) => b[1] - a[1]).map(([zona, n]) => `${ZONAS[zona] ?? zona} ${decimales.format(n)}`);
      return [
        `Fase «${f.nombre}»${f.semanas ? `, ${f.semanas} ${f.semanas === 1 ? 'semana' : 'semanas'}` : ', sin duración indicada'}`,
        progresionEnPalabras(f),
        ...f.sesiones.flatMap((s) => [`  ${s.nombre} · unos ${minutosDe(s)} min`, ...s.ejercicios.map(ejercicioEnPalabras)]),
        porMusculo.length > 0 ? `  Series por semana de cada músculo, con cada sesión una vez (principal 1, secundario ½): ${porMusculo.join(' · ')}.` : null,
        sinMusculos.length > 0 ? `  BE no tiene cargados los músculos de ${sinMusculos.join(', ')}: no están en esa cuenta.` : null,
      ];
    }),
    'Los minutos son una estimación de BE: descansos, 5 segundos por repetición, lo que dura cada serie por tiempo y cardio. No incluyen la entrada en calor.',
  ];
}

const extremos = (r, unidad) => {
  if (r.min === null) return 'sin dato';
  const [a, b] = [enteros.format(r.min), enteros.format(r.max)];
  return `${a === b ? a : `${a} a ${b}`} ${unidad}${r.incompleto ? ' (incompleto)' : ''}`;
};
export function comidasEnPalabras(lista, cuentaDe) {
  const sinReceta = lista.dias.some((d) => d.comidas.some((c) => c.opciones.some((o) => o.sinCitar.length > 0)));
  return [
    lista.nombre,
    ...lista.dias.flatMap((d) => {
      const r = rangoDelDia(d.comidas.map((c) => c.opciones.map(cuentaDe)));
      return [
        `${d.nombre} · según la opción que se elija: ${extremos(r.kcal, 'kcal')} · proteínas ${extremos(r.proteinas, 'g')} · carbohidratos ${extremos(r.carbohidratos, 'g')} · grasas ${extremos(r.grasas, 'g')}`,
        ...d.comidas.flatMap((c) => [
          `  ${c.nombre}`,
          ...(c.opciones.length === 0 ? ['  - Sin opciones todavía'] : []),
          ...c.opciones.flatMap((o) => (o.items.length === 0 ? [`  - ${o.nombre}: sin alimentos todavía`] : [
            `  - ${o.nombre}: ${cuentaEnPalabras(cuentaDe(o))}${o.receta ? ` · receta «${o.receta.nombre}»${o.receta.tal_cual ? '' : ', adaptada'}` : ''}`,
            `    ${o.items.map((x) => `${x.alimento.nombre} ${decimales.format(x.cantidad)} ${x.alimento.unidad}`).join(' · ')}`,
          ])),
        ]),
      ];
    }),
    sinReceta ? 'BE guarda una receta por opción: donde hay más de una, entran como sus ingredientes, sin la receta ni su foto.' : null,
  ];
}

const DE_LA_REVISION = {
  TEMPLATE_NAME_TAKEN: 'ya tenés una plantilla con ese nombre: cambiáselo antes de guardarla',
  TEMPLATE_UNCHANGED: 'quedó igual que la versión anterior, así que no hay nada nuevo para guardar',
  EXERCISE_NOT_AVAILABLE: 'hay un ejercicio que ya no está disponible en BE',
  CATALOG_REFERENCE_INVALID: 'hay un alimento que ya no está disponible en BE',
  TEMPLATE_MEAL_REQUIRED: 'le falta al menos una comida',
};
function revisionEnPalabras(revision) {
  if (!revision) return 'BE no contestó la revisión: se ve al abrirla.';
  const codigos = [...new Set([...revision.issues, ...revision.toComplete].map((x) => x.code))];
  if (codigos.length === 0) return 'BE la revisó: está lista para guardar.';
  return `BE la revisó. Falta resolver: ${codigos.map((c) => DE_LA_REVISION[c] ?? 'algo que se ve al abrirla en BE').join('; ')}.`;
}

const TIPOS = { borrador: 'rutina en preparación', rutina: 'plantilla de entrenamiento', comidas: 'plantilla de comidas', comidas_a_medias: 'plan de comidas a medias' };
const EN_PREPARACION = new Set(['borrador', 'comidas_a_medias']);
const renglon = (tipo, p, detalle) => `- ${p.name || 'Sin nombre'} · ${detalle} · versión ${p.version} [${tipo} ${EN_PREPARACION.has(tipo) ? p.draftId : p.templateId}]`;
const LO_QUE_NO_SE_VE = {
  comidas: 'alimentos sin cantidad, medidas caseras o una receta propia',
  rutinas: 'cargas en libras, aproximaciones o series distintas entre sí',
};
const faltantes = (plan) => loQueFalta(plan).map((x) => `- ${x}`);

export function registrarGuardado(servidor, catalogo, plantillas, casos = null) {
  const ParaUnCaso = casos ? { caso: codigoDeCaso.optional().describe('Si el plan es para un caso, su código: avisa si algo es de lo que tiene que evitar. No se guarda en el plan') } : {};
  const avisosPara = async (lista, caso) => {
    if (caso) return avisosDelPlanDeComidas(lista, await casos.loQueEvita(caso));
    return casos?.hayAbiertos() ? ['No se miró si alguien tiene que evitar algo de este plan. Si es para un caso, volvé a pedirlo con su código.'] : [];
  };
  const reemplazaRutina = z
    .strictObject({ tipo: z.enum(['borrador', 'rutina']), id, version })
    .optional()
    .describe('Solo para cambiar una que ya existe: lo que mostró ver_mis_plantillas. Reemplaza el contenido entero');

  servidor.registerTool(
    'ver_mis_plantillas',
    {
      title: 'Ver mis plantillas',
      description: 'Las plantillas que guardó el profesional en BE, y las rutinas y los planes de comidas que tiene en preparación. Sin datos, la lista; con el tipo y el id de una, todo su contenido, listo para cambiarle algo y volver a guardarla.',
      annotations: SOLO_LEE,
      inputSchema: z.strictObject({ una: z.strictObject({ tipo: z.enum(Object.keys(TIPOS)), id }).optional() }),
    },
    conCuidado(async ({ una }) => {
      if (una) {
        const { version: v, completa, contenido } = await plantillas.ver(una.tipo, una.id);
        return contesta(
          `${contenido.nombre || 'Sin nombre'} · ${TIPOS[una.tipo]} · versión ${v}`,
          completa ? null : `Atención: en BE tiene cosas que acá no se ven, como ${LO_QUE_NO_SE_VE[una.tipo.startsWith('comidas') ? 'comidas' : 'rutinas']}.`,
          ...(una.tipo === 'comidas_a_medias' && loQueFalta(contenido).length > 0 ? ['Le falta:', ...faltantes(contenido)] : []),
          JSON.stringify(contenido),
        );
      }
      const { rutinas, borradores, comidas, comidasAMedias } = await plantillas.listar();
      const grupo = (titulo, filas, hacer) => (filas === null ? [`${titulo}: la cuenta no tiene esa área.`] : filas.length === 0 ? [`${titulo}: ninguna.`] : [`${titulo}:`, ...filas.map(hacer)]);
      const sesiones = (p) => `${p.sessionCount} ${p.sessionCount === 1 ? 'sesión' : 'sesiones'}`;
      const cuantasComidas = (p) => `${p.mealCount} ${p.mealCount === 1 ? 'comida' : 'comidas'}`;
      const deOtra = (p) => (p.templateId ? ', cambios de una plantilla que ya existe' : '');
      return contesta(
        ...grupo('Rutinas en preparación', borradores, (p) => renglon('borrador', p, `${sesiones(p)}${deOtra(p)}`)),
        ...grupo('Plantillas de entrenamiento', rutinas, (p) => renglon('rutina', p, sesiones(p))),
        ...(comidasAMedias ? grupo('Planes de comidas a medias', comidasAMedias, (p) => renglon('comidas_a_medias', p, `${cuantasComidas(p)}${deOtra(p)}`)) : []),
        ...grupo('Plantillas de comidas', comidas, (p) => renglon('comidas', p, cuantasComidas(p))),
      );
    }),
  );

  servidor.registerTool(
    'revisar_rutina',
    {
      title: 'Revisar una rutina',
      description: 'Muestra cómo quedaría una rutina, con las series por semana de cada músculo y los minutos de cada sesión, y avisa si algo no se puede guardar. No guarda nada. Usala antes de proponer una rutina, y corregí lo que no cierre.',
      annotations: SOLO_LEE,
      inputSchema: z.strictObject(Rutina),
    },
    conCuidado(async (rutina) => contesta(...rutinaEnPalabras(await plantillas.armarRutina(rutina)))),
  );

  servidor.registerTool(
    'guardar_rutina',
    {
      title: 'Guardar una rutina en BE',
      description: 'Deja una rutina en preparación en «Mis plantillas» del profesional. No la guarda como plantilla ni la asigna a nadie: eso lo hace el profesional desde BE. Usala solo cuando te pida guardarla, después de mostrarle cómo queda. Los kilos van solo si los dictó.',
      annotations: GUARDA,
      inputSchema: z.strictObject({ ...Rutina, reemplaza: reemplazaRutina }),
    },
    conCuidado(async ({ reemplaza, ...rutina }) => {
      const { lista, guardado, revision, deUnaExistente } = await plantillas.guardarRutina(rutina, reemplaza);
      return contesta(
        `Quedó en preparación en BE: «${guardado.name || rutina.nombre}» [borrador ${guardado.draftId}, versión ${guardado.version}].`,
        deUnaExistente ? 'Son cambios sobre una plantilla que ya existe: la versión anterior sigue como estaba hasta que el profesional los guarde.' : null,
        deUnaExistente && guardado.name !== rutina.nombre ? 'El nombre y la descripción de una plantilla que ya existe se cambian en BE: esos no se tocaron.' : null,
        revisionEnPalabras(revision),
        'Para terminar, el profesional la busca en «Mis plantillas» de BE, toca «Retomar», la corrige si hace falta y la guarda con «Revisar y guardar…».',
        tieneKilos(lista) ? 'Lleva kilos fijos: son los mismos para cualquiera que la reciba. Confirmale los que quedaron, y que los revise al llevarla a cada persona.' : 'No lleva kilos: se ponen al llevarla a cada persona.',
        ...rutinaEnPalabras(lista),
      );
    }),
  );

  const conTope = (plan) => {
    const cuantas = plan.dias.reduce((n, d) => n + d.comidas.reduce((m, c) => m + c.opciones.length, 0), 0);
    if (cuantas > OPCIONES_MAXIMAS) throw new ErrorDeBe(`Son ${cuantas} opciones y el máximo es ${OPCIONES_MAXIMAS}: hacelo en dos planes.`);
  };
  servidor.registerTool(
    'revisar_plan_de_comidas',
    {
      title: 'Revisar un plan de comidas',
      description: 'Muestra cómo quedaría un plan de comidas, con lo que aporta cada opción y entre qué valores se mueve cada día según lo que se elija. No guarda nada. Usala antes de proponer un plan, y ajustá las cantidades hasta que cierre.',
      annotations: SOLO_LEE,
      inputSchema: z.strictObject({ ...Plan, ...ParaUnCaso }),
    },
    conCuidado(async ({ caso, ...plan }) => {
      conTope(plan);
      const lista = await plantillas.armarComidas(plan);
      const falta = faltantes(plan);
      return contesta(...(await avisosPara(lista, caso)), ...(falta.length > 0 ? ['Está a medias. Le falta:', ...falta] : []), ...comidasEnPalabras(lista, await catalogo.calcularOpciones(lista)));
    }),
  );

  servidor.registerTool(
    'guardar_plan_de_comidas',
    {
      title: 'Guardar un plan de comidas en BE',
      description:
        'Guarda un plan de comidas como plantilla del profesional, con sus cantidades. Con a_medias queda en preparación, para seguirlo otro día, aunque le falten opciones o alimentos. No lo asigna a nadie. Usala solo cuando te pida guardarlo, después de mostrarle cómo queda.',
      annotations: GUARDA,
      inputSchema: z.strictObject({
        ...Plan,
        ...ParaUnCaso,
        a_medias: z.boolean().optional().describe('Dejarlo en preparación para seguirlo después. Sin esto, se guarda como plantilla y no le puede faltar nada'),
        reemplaza: z
          .strictObject({ tipo: z.enum(['comidas', 'comidas_a_medias']).default('comidas'), id, version })
          .optional()
          .describe('Solo para cambiar uno que ya existe: lo que mostró ver_mis_plantillas. Una plantilla queda como una versión nueva. Uno a medias se sigue con a_medias; sin eso, se termina y pasa a ser plantilla'),
      }),
    },
    conCuidado(async ({ reemplaza, caso, a_medias: aMedias, ...plan }) => {
      conTope(plan);
      const falta = faltantes(plan);
      if (!aMedias && falta.length > 0) throw new ErrorDeBe(`A este plan le falta:\n${falta.join('\n')}\nCompletalo, o guardalo con a_medias si el profesional quiere seguirlo después.`);
      // Un código vencido se dice antes de guardar, no después.
      if (caso) casos.elCaso(caso);
      const { lista, guardado, revision, deUnaExistente, quedoElDeAMedias } = await (aMedias ? plantillas.dejarComidasAMedias(plan, reemplaza) : plantillas.guardarComidas(plan, reemplaza));
      // Ya está guardada: si la cuenta no sale, se avisa eso y no que falló.
      const cuentas = await catalogo.calcularOpciones(lista).then(
        (cuentaDe) => comidasEnPalabras(lista, cuentaDe),
        () => ['BE no contestó la cuenta de las calorías: pedila con revisar_plan_de_comidas.'],
      );
      if (aMedias) {
        return contesta(
          `Quedó a medias en BE: «${guardado.name || plan.nombre}» [comidas_a_medias ${guardado.draftId}, versión ${guardado.version}].`,
          deUnaExistente ? 'Son cambios sobre una plantilla que ya existe: esa sigue como estaba.' : null,
          deUnaExistente && guardado.name !== plan.nombre ? 'El nombre y la descripción de una plantilla que ya existe se cambian en BE: esos no se tocaron.' : null,
          ...(falta.length > 0 ? ['Le falta:', ...falta] : []),
          // Lo que falta completar ya está dicho por su nombre: de BE va solo lo que impide guardarla.
          revision?.issues.length > 0 ? revisionEnPalabras({ ...revision, toComplete: [] }) : falta.length === 0 ? 'No le falta nada: ya se puede guardar como plantilla.' : null,
          ...(await avisosPara(lista, caso)),
          'Para seguirlo, pedilo con ver_mis_plantillas y volvé a guardarlo. Cuando el profesional diga que está listo, se guarda sin a_medias y pasa a ser plantilla.',
          ...cuentas,
        );
      }
      return contesta(
        `Quedó guardada en BE: «${guardado.name}», versión ${guardado.versionNumber} [comidas ${guardado.templateId}, versión ${guardado.version}].`,
        quedoElDeAMedias ? 'El plan a medias del que salió no se pudo cerrar y sigue en la lista: es el mismo, no hace falta seguirlo.' : null,
        reemplaza && guardado.name !== plan.nombre ? 'El nombre y la descripción de una plantilla que ya existe se cambian en BE: esos no se tocaron.' : null,
        ...(await avisosPara(lista, caso)),
        'Está en «Mis plantillas» de BE. Las cantidades son un punto de partida: se ajustan al llevarla a cada persona.',
        ...cuentas,
      );
    }),
  );
}
