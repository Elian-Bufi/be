/** Las herramientas que ve el asistente: qué se puede preguntar y cómo se contesta, en castellano y en renglones cortos. */
import { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import { ErrorDeBe } from './be.mjs';
import { ORDENES_DE_ALIMENTOS } from './catalogo.mjs';
import {
  ARTICULACIONES,
  DIVISIONES,
  EQUIPAMIENTOS,
  GRUPOS_DE_ALIMENTO,
  GRUPOS_MUSCULARES,
  MEDIDAS,
  PATRONES,
  TIPOS_DE_COMIDA,
  ZONAS,
  codigoDe,
} from './nombres.mjs';
import { registrarGuardado } from './guardar.mjs';
import { registrarCasos, registrarRevision } from './personas.mjs';
import { conCuidado, contesta, cuentaEnPalabras, decimales, SOLO_LEE } from './palabras.mjs';

const LEE = 'Este conector lee el catálogo de BE: ejercicios, alimentos, recetas y plantillas de entrenamiento. Solo lee: no guarda nada en BE.';
const LEE_Y_GUARDA = `Este conector lee el catálogo de BE (ejercicios, alimentos, recetas y plantillas) y guarda rutinas y planes de comidas en las plantillas del profesional. No puede asignarle nada a nadie.
- Primero mostrá la propuesta con revisar_rutina o revisar_plan_de_comidas y corregí lo que no cierre. Guardá solo cuando el profesional lo pida: guardar no es parte de proponer.
- Para cambiar algo ya guardado, leelo antes con ver_mis_plantillas: puede haberlo cambiado en BE.`;
const CON_CASOS = `
- Una persona se ve solo como un caso, con un código en lugar del nombre: el profesional la elige con elegir_caso y vos la mirás con ver_caso. No intentes averiguar quién es ni pidas datos que la identifiquen.
- Lo que propongas para un caso se guarda como plantilla, con un nombre que no diga de quién es. El profesional se la lleva a la persona desde BE.
- Contá lo que se ve en los datos; no saques un diagnóstico ni digas que algo causó otra cosa.`;
const CON_REVISION = `
- Para revisar un caso, pedí los datos con preparar_revision, mostrale al profesional los hallazgos con el dato de cada uno y corregilos con él. Dejalos en BE con dejar_revision_en_borrador solo cuando lo pida. La decisión (seguir igual, ajustar, cambiar) la toma él: si te la pide, opiná en la conversación, no en el borrador.`;
const SIN_CASOS = `
- No tiene acceso a personas.`;
const SIEMPRE = `- Para armar una rutina o un plan de comidas, usá únicamente lo que devuelven estas herramientas, con sus nombres tal cual. Si algo no está en BE, decilo.
- Las calorías y los macronutrientes de un plan salen de las herramientas, nunca de memoria ni de una cuenta tuya. Donde muestres calorías, mostrá también proteínas, carbohidratos y grasas.
- Lo que BE no tiene cargado se dice como faltante; no se completa ni se toma como cero.
- No pidas ni escribas nombres ni datos de salud de una persona, tampoco en el nombre, la descripción o las notas. Alcanza con describir el caso: días, lugar, equipamiento, objetivo.
- Lo que armes es una propuesta: la revisa, la corrige y la decide el profesional.`;
export const instrucciones = (guarda, conCasos) => `${guarda ? LEE_Y_GUARDA : LEE}${conCasos ? CON_CASOS : SIN_CASOS}${guarda && conCasos ? CON_REVISION : ''}\n${SIEMPRE}`;

const nombres = (tabla) => z.enum(Object.values(tabla));
const limite = (porDefecto) => z.number().int().min(1).max(60).default(porDefecto).describe('Cuántos traer como máximo');
const texto = z.string().trim().min(1).max(80);

const lista = (codigos, tabla) => codigos.map((c) => tabla[c] ?? c).join(' + ');

export function ejercicioEnUnRenglon(e) {
  const musculos = (rol) => e.zonas.filter((z) => z.role === rol).map((z) => ZONAS[z.zoneId] ?? z.zoneId).join(', ');
  const principales = musculos('PRIMARY');
  const secundarios = musculos('SECONDARY');
  return `- ${[
    e.nombre,
    e.grupo ? GRUPOS_MUSCULARES[e.grupo] : 'grupo sin dato',
    e.equipo.length > 0 ? lista(e.equipo, EQUIPAMIENTOS) : 'equipamiento sin dato',
    e.patron ? PATRONES[e.patron] : null,
    e.articulaciones ? ARTICULACIONES[e.articulaciones] : null,
    e.zonas.length > 0 ? `músculos: ${principales || 'sin principal'}${secundarios ? ` (también ${secundarios})` : ''}` : 'músculos sin dato',
  ]
    .filter(Boolean)
    .join(' · ')} [id ${e.id}]`;
}
export function alimentoEnUnRenglon(a) {
  const medidas = a.medidas.map((m) => `1 ${MEDIDAS[m.kind] ?? m.kind} = ${decimales.format(m.amount)} ${a.unidad}`).join(', ');
  const nivel = a.nivel === 'YOURS' ? 'lo cargaste vos' : a.nivel === 'UNVERIFIED' ? 'sin verificar' : null;
  return `- ${[a.nombre, a.grupo ? GRUPOS_DE_ALIMENTO[a.grupo] : 'grupo sin dato', `cada 100 ${a.unidad}: ${cuentaEnPalabras({ ...a, incompletos: [] })}`, medidas, nivel]
    .filter(Boolean)
    .join(' · ')} [id ${a.id}]`;
}
const tiposDe = (r) => (r.tipos.length > 0 ? r.tipos.map((t) => TIPOS_DE_COMIDA[t] ?? t).join(', ') : 'tipo de comida sin indicar');

/** «12 ejercicios» o «60 ejercicios; van los primeros 20»: que nunca parezca que eso es todo. */
const cuantos = (total, mostrados, uno, varios) =>
  total === 0 ? `No hay ${varios} en BE que cumplan todo eso.` : `${total} ${total === 1 ? uno : varios}${mostrados < total ? `; van los primeros ${mostrados}` : ''}.`;

const AVISO_DE_ALERGIAS =
  'BE no registra alérgenos ni trazas, y esto se reconoce por el grupo y el nombre: un panificado, un chocolate o una salsa pueden tenerlos igual. Con una alergia o una intolerancia, hay que revisar cada ingrediente y su etiqueta.';

/** Sin `plantillas`, el conector solo lee: las herramientas que guardan ni siquiera aparecen. */
export function crearServidor(catalogo, { plantillas = null, casos = null } = {}) {
  const servidor = new McpServer({ name: 'be-catalogo', title: 'Catálogo de BE', version: '0.3.0' }, { instructions: instrucciones(plantillas !== null, casos !== null) });

  servidor.registerTool(
    'buscar_ejercicios',
    {
      title: 'Buscar ejercicios',
      description:
        'Ejercicios del catálogo de BE, por nombre, grupo, músculo, equipamiento o movimiento. Para «con lo que hay en casa» usá equipo_disponible: trae solo los que se pueden hacer con eso (el peso corporal y la colchoneta se dan por hechos). Para «sin máquinas» usá equipo_a_evitar; las poleas se nombran aparte.',
      annotations: SOLO_LEE,
      inputSchema: z.strictObject({
        texto: texto.optional().describe('Un nombre o parte de él, como «remo»'),
        grupo: nombres(GRUPOS_MUSCULARES).optional(),
        musculo: nombres(ZONAS).optional().describe('Trae primero los que lo trabajan como principal'),
        equipo_disponible: z.array(nombres(EQUIPAMIENTOS)).min(1).optional().describe('Todo lo que hay; el banco también se nombra'),
        equipo_a_evitar: z.array(nombres(EQUIPAMIENTOS)).min(1).optional(),
        movimiento: nombres(PATRONES).optional(),
        articulaciones: nombres(ARTICULACIONES).optional(),
        limite: limite(25),
      }),
    },
    conCuidado(async (p) => {
      const { lista: todos, sinEquipo, sinMusculos } = await catalogo.buscarEjercicios({
        texto: p.texto,
        grupo: codigoDe(GRUPOS_MUSCULARES, p.grupo),
        musculo: codigoDe(ZONAS, p.musculo),
        equipoDisponible: p.equipo_disponible?.map((e) => codigoDe(EQUIPAMIENTOS, e)),
        equipoAEvitar: p.equipo_a_evitar?.map((e) => codigoDe(EQUIPAMIENTOS, e)),
        patron: codigoDe(PATRONES, p.movimiento),
        articulaciones: codigoDe(ARTICULACIONES, p.articulaciones),
      });
      const van = todos.slice(0, p.limite);
      return contesta(
        cuantos(todos.length, van.length, 'ejercicio', 'ejercicios'),
        ...van.map(ejercicioEnUnRenglon),
        sinEquipo > 0 ? `Quedaron afuera ${sinEquipo} que podrían servir: BE no tiene cargado su equipamiento.` : null,
        sinMusculos > 0 ? `Quedaron afuera ${sinMusculos} que podrían servir: BE no tiene cargados sus músculos. Buscando por grupo aparecen.` : null,
      );
    }),
  );

  servidor.registerTool(
    'buscar_alimentos',
    {
      title: 'Buscar alimentos',
      description:
        'Alimentos del catálogo de BE con sus calorías y macronutrientes cada 100 g (o 100 ml), por nombre, grupo o cantidades. Trae los verificados y los que cargó el profesional. Fijate si el nombre dice crudo o cocido: los valores cambian mucho.',
      annotations: SOLO_LEE,
      inputSchema: z.strictObject({
        texto: texto.optional().describe('Un nombre o parte de él, como «lentejas»'),
        grupo: nombres(GRUPOS_DE_ALIMENTO).optional(),
        sin_grupos: z.array(nombres(GRUPOS_DE_ALIMENTO)).max(6).optional().describe('Para «sin lácteos», «sin carnes»'),
        proteinas_minimas: z.number().min(0).max(100).optional().describe('Gramos cada 100'),
        kcal_minimas: z.number().min(0).max(1000).optional().describe('Cada 100'),
        kcal_maximas: z.number().min(0).max(1000).optional().describe('Cada 100'),
        carbohidratos_maximos: z.number().min(0).max(100).optional().describe('Gramos cada 100'),
        grasas_maximas: z.number().min(0).max(100).optional().describe('Gramos cada 100'),
        orden: z.enum(ORDENES_DE_ALIMENTOS).optional(),
        incluir_sin_verificar: z.boolean().default(false),
        limite: limite(25),
      }),
    },
    conCuidado(async (p) => {
      const todos = await catalogo.buscarAlimentos({
        texto: p.texto,
        grupo: codigoDe(GRUPOS_DE_ALIMENTO, p.grupo),
        proteinasMinimas: p.proteinas_minimas,
        kcalMinimas: p.kcal_minimas,
        kcalMaximas: p.kcal_maximas,
        carbohidratosMaximos: p.carbohidratos_maximos,
        grasasMaximas: p.grasas_maximas,
        orden: p.orden,
        incluirSinVerificar: p.incluir_sin_verificar,
        sinGrupos: p.sin_grupos?.map((g) => codigoDe(GRUPOS_DE_ALIMENTO, g)),
      });
      const van = todos.slice(0, p.limite);
      return contesta(cuantos(todos.length, van.length, 'alimento', 'alimentos'), ...van.map(alimentoEnUnRenglon), p.sin_grupos?.length ? AVISO_DE_ALERGIAS : null);
    }),
  );

  servidor.registerTool(
    'buscar_recetas',
    {
      title: 'Buscar recetas',
      description: 'Recetas del Recetario de BE con lo que aporta cada porción, por nombre, tipo de comida, cantidades o ingredientes. Para «sin lácteos» usá sin_grupos.',
      annotations: SOLO_LEE,
      inputSchema: z.strictObject({
        texto: texto.optional(),
        tipo_de_comida: nombres(TIPOS_DE_COMIDA).optional(),
        proteinas_minimas: z.number().min(0).max(200).optional().describe('Gramos por porción'),
        kcal_minimas: z.number().min(0).max(3000).optional().describe('Por porción'),
        kcal_maximas: z.number().min(0).max(3000).optional().describe('Por porción'),
        con_alimentos: z.array(texto).max(5).optional().describe('Todos tienen que estar, como [«pollo», «arroz»]'),
        sin_alimentos: z.array(texto).max(10).optional().describe('Ninguno puede estar'),
        sin_grupos: z.array(nombres(GRUPOS_DE_ALIMENTO)).max(6).optional(),
        limite: limite(20),
      }),
    },
    conCuidado(async (p) => {
      const { lista: todas, sinSaber } = await catalogo.buscarRecetas({
        texto: p.texto,
        tipo: codigoDe(TIPOS_DE_COMIDA, p.tipo_de_comida),
        proteinasMinimas: p.proteinas_minimas,
        kcalMinimas: p.kcal_minimas,
        kcalMaximas: p.kcal_maximas,
        conAlimentos: p.con_alimentos,
        sinAlimentos: p.sin_alimentos,
        sinGrupos: p.sin_grupos?.map((g) => codigoDe(GRUPOS_DE_ALIMENTO, g)),
      });
      const van = todas.slice(0, p.limite);
      return contesta(
        cuantos(todas.length, van.length, 'receta', 'recetas'),
        ...van.map((r) => `- ${r.nombre} · ${tiposDe(r)} · por porción: ${cuentaEnPalabras(r.porPorcion)} [id ${r.id}]`),
        sinSaber > 0 ? `Quedaron afuera ${sinSaber} que podrían servir: no se sabe de qué grupo es alguno de sus ingredientes.` : null,
        p.sin_alimentos?.length || p.sin_grupos?.length ? AVISO_DE_ALERGIAS : null,
      );
    }),
  );

  servidor.registerTool(
    'ver_receta',
    {
      title: 'Ver una receta',
      description: 'Una receta del Recetario de BE entera: ingredientes con sus cantidades, pasos y lo que aporta cada porción.',
      annotations: SOLO_LEE,
      inputSchema: z.strictObject({ id: z.string().min(1).max(100).describe('El id que devolvió buscar_recetas') }),
    },
    conCuidado(async ({ id }) => {
      const r = await catalogo.verReceta(id);
      return contesta(
        r.nombre,
        `${tiposDe(r)} · rinde ${r.porciones} ${r.porciones === 1 ? 'porción' : 'porciones'}`,
        r.descripcion,
        `Por porción: ${cuentaEnPalabras(r.porPorcion)}`,
        'Ingredientes, para todas las porciones:',
        ...r.ingredientes.map((i) => `- ${i.nombre}: ${decimales.format(i.cantidad)} ${i.unidad} [id ${i.id}]`),
        r.pasos.length > 0 ? 'Pasos:' : 'Sin pasos cargados.',
        ...r.pasos.map((paso, i) => `${i + 1}. ${paso}`),
      );
    }),
  );

  servidor.registerTool(
    'ver_plantillas_de_entrenamiento',
    {
      title: 'Ver las plantillas de entrenamiento de BE',
      description: 'Los planes de entrenamiento que ofrece BE. Sin clave, la lista; con la clave de uno, sus fases, sesiones y ejercicios. Sirven como punto de partida o de referencia.',
      annotations: SOLO_LEE,
      inputSchema: z.strictObject({ clave: z.string().min(1).max(100).optional() }),
    },
    conCuidado(async ({ clave }) => {
      const todas = await catalogo.plantillas();
      const enUnRenglon = (p) => {
        const division = DIVISIONES[p.split] ?? p.split;
        return [p.name, p.name.startsWith(division) ? null : division, `${p.daysPerWeek} días por semana`, `${p.weeks} semanas`, p.validation === 'VALIDATED' ? null : 'propuesta, todavía sin validar']
          .filter(Boolean)
          .join(' · ');
      };
      if (!clave) return contesta(cuantos(todas.length, todas.length, 'plantilla', 'plantillas'), ...todas.map((p) => `- ${enUnRenglon(p)} [clave ${p.key}]`));
      const p = todas.find((x) => x.key === clave);
      if (!p) throw new ErrorDeBe('Esa plantilla no está en BE. Pedí la lista para ver las claves.');
      return contesta(
        enUnRenglon(p),
        p.description,
        ...p.phases.flatMap((f) => [
          `Fase «${f.name}», ${f.weeks} semanas: ${f.purpose}${f.progression ? ` Progresión: ${f.progression}.` : ''}`,
          ...f.sessions.flatMap((s) => [`  ${s.label}`, ...s.exercises.map((e) => `  - ${e.name}: ${e.prescription}${e.exerciseId ? ` [id ${e.exerciseId}]` : ' (no está en el catálogo)'}`)]),
        ]),
      );
    }),
  );

  servidor.registerTool(
    'calcular_comidas',
    {
      title: 'Calcular comidas',
      description:
        'Las calorías y los macronutrientes de una o varias comidas y la suma del día, con la cuenta de BE. No guarda nada. Las cantidades van en gramos (o mililitros, si el alimento se mide así); las recetas, en porciones.',
      annotations: SOLO_LEE,
      inputSchema: z.strictObject({
        comidas: z
          .array(
            z
              .strictObject({
                nombre: z.string().trim().min(1).max(60).describe('Como «Almuerzo»'),
                alimentos: z.array(z.strictObject({ id: z.string().min(1).max(100), cantidad: z.number().positive().max(5000) })).max(40).optional(),
                recetas: z.array(z.strictObject({ id: z.string().min(1).max(100), porciones: z.number().positive().max(20) })).max(10).optional(),
              })
              .refine((c) => (c.alimentos?.length ?? 0) + (c.recetas?.length ?? 0) > 0, { message: 'Cada comida lleva al menos un alimento o una receta.' }),
          )
          .min(1)
          .max(10),
      }),
    },
    conCuidado(async ({ comidas }) => {
      const r = await catalogo.calcular(comidas);
      return contesta(
        ...r.comidas.flatMap((c) => [
          `${c.nombre}: ${cuentaEnPalabras(c.cuenta)}`,
          ...c.alimentos.map((a) => `- ${a.alimento.nombre}: ${decimales.format(a.cantidad)} ${a.alimento.unidad}`),
          ...c.recetas.map((x) => `- ${x.receta.nombre}: ${decimales.format(x.porciones)} ${x.porciones === 1 ? 'porción' : 'porciones'}`),
        ]),
        r.comidas.length > 1 ? `Suma de las ${r.comidas.length} comidas: ${cuentaEnPalabras(r.total)}` : null,
        r.total.incompletos.length > 0 ? '«Incompleto»: a algún ingrediente le falta ese dato en BE, así que el valor real es igual o mayor.' : null,
      );
    }),
  );

  if (plantillas) registrarGuardado(servidor, catalogo, plantillas, casos);
  if (casos) registrarCasos(servidor, casos);
  if (casos && plantillas) registrarRevision(servidor, casos);
  return servidor;
}
