// WP-ENTORNO-DEL-TUTOR (DL-184) · lo que la carga crea además de la historia de cada persona: por la API, con la fecha del
// armado (TUT-D13), las recetas (y la receta como opción del plan), el plan con recetas del Recetario de BE (15/12), las comidas y sesiones habituales, las vistas de
// «Analizar» y la invitación a una persona nueva; por SQL, con su fecha en el pasado (TUT-D16), los formularios de inicio
// respondidos y el pedido de información a Silvia. Sin duplicar: antes de crear, se busca por nombre o por plantilla.
import { ALIMENTO } from './catalogo.mjs';
import { estructuraDeEntrenamiento } from './historia.mjs';
import { HERRAMIENTAS } from './herramientas.mjs';
import { pedidoPorOmision, respuestasV2 } from './formularios.mjs';
import { cantidadEnPorciones, elegirRecetas, energiaDelDia, esOvolactovegetariana, kcalDeLaPorcion, proteinaDeLaPorcion, proteinaDelDia, todasConReceta } from './recetario-en-el-plan.mjs';

/**
 * `c`: { pedir, sesion, ids, versionesDeAlimentos(claves) → (clave) → { catalogItemId, catalogItemVersionId }, dominio,
 * sql: { en, filas, insertar, id, PROC } }.
 */

export function extras(c) {
  const lista = async (ruta, token) => (await c.pedir('GET', ruta, { token })).data ?? [];
  const ingrediente = (version) => ([k, g]) => ({ ...version(k), quantity: { value: g, unit: 'g' }, preparationState: ALIMENTO[k].estado });

  async function crearReceta(token, nombre, porciones, items, pasos) {
    const ya = (await lista('/nutrition/recipes?limit=50', token)).find((x) => x.name === nombre);
    if (ya) return ya.recipeVersionId ?? (await c.pedir('GET', `/nutrition/recipes/${ya.recipeId}`, { token })).data.recipeVersionId;
    const version = await c.versionesDeAlimentos(items.map(([k]) => k));
    const r = await c.pedir('POST', '/nutrition/recipes', { token, cuerpo: { name: nombre, description: null, steps: pasos, servings: porciones, ingredients: items.map(ingrediente(version)) } });
    return r.data.recipeVersionId;
  }

  /** Si la base tiene el Recetario de BE (en test, sí; en una base local recién armada, no). Se pregunta una vez. */
  let hayRecetario = null;
  async function conRecetario(token) {
    if (hayRecetario === null) hayRecetario = (await lista('/nutrition/recipe-book?limit=1', token)).length > 0;
    return hayRecetario;
  }

  /** Todas las páginas de una lista de la API (`page.nextCursor`). */
  async function todas(ruta, token) {
    const salida = [];
    let cursor = null;
    do {
      const r = await c.pedir('GET', `${ruta}${ruta.includes('?') ? '&' : '?'}limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`, { token });
      salida.push(...(r.data ?? []));
      cursor = r.page?.nextCursor ?? null;
    } while (cursor);
    return salida;
  }

  /**
   * Mis recetas de Julieta, una vez por corrida: por la receta del recetario de la que se copiaron (DL-191) y por nombre.
   * (Hasta el 15/12 se buscaba en las primeras 50: con las copias del plan con recetas son más, y se habría copiado otra vez.)
   */
  let mias = null;
  async function misRecetas(token) {
    if (!mias) {
      mias = { porOrigen: new Map(), porNombre: new Map() };
      for (const x of await todas('/nutrition/recipes', token)) anotarMia(x);
    }
    return mias;
  }
  function anotarMia(x) {
    if (!mias) return;
    if (x.copiedFrom?.recipeId && !mias.porOrigen.has(x.copiedFrom.recipeId)) mias.porOrigen.set(x.copiedFrom.recipeId, x);
    if (!mias.porNombre.has(x.name)) mias.porNombre.set(x.name, x);
  }
  const versionDeLaMia = async (token, x) => x.recipeVersionId ?? (await c.pedir('GET', `/nutrition/recipes/${x.recipeId}`, { token })).data.recipeVersionId;

  /** La copia en Mis recetas de una receta del recetario (`origen`, como la lista API-RCT-01): la que ya está o una nueva. */
  async function copiaDe(token, origen) {
    const m = await misRecetas(token);
    const ya = m.porOrigen.get(origen.recipeId) ?? m.porNombre.get(origen.name);
    if (ya) return versionDeLaMia(token, ya);
    const r = await c.pedir('POST', `/nutrition/recipe-book/${origen.recipeId}/copies`, { token, cuerpo: {} });
    anotarMia(r.data);
    return r.data.recipeVersionId;
  }

  /**
   * Una receta del Recetario de BE copiada a Mis recetas de Julieta (API-RCT-02): con la misma foto, los mismos alimentos y
   * su tipo de comida. Sin duplicar: si ya hay una propia copiada de esa receta, o con ese nombre, es esa. Un nombre que el
   * recetario no tiene frena la carga con un error claro: se eligió por nombre, tal cual figura en el recetario.
   */
  async function copiaDelRecetario(token, nombre) {
    const ya = (await misRecetas(token)).porNombre.get(nombre);
    if (ya) return versionDeLaMia(token, ya);
    const origen = (await lista(`/nutrition/recipe-book?q=${encodeURIComponent(nombre)}&limit=20`, token)).find((x) => x.name === nombre);
    if (!origen) throw new Error(`El Recetario de BE no tiene la receta «${nombre}» (o está dada de baja): revisar HERRAMIENTAS.recetasDelRecetario.`);
    return copiaDe(token, origen);
  }

  /** El Recetario de BE entero (API-RCT-01, sin las dadas de baja) y el grupo de cada alimento que cita (API-ALI-04). */
  let recetario = null;
  async function recetarioCompleto(token) {
    if (recetario) return recetario;
    const recetas = await todas('/nutrition/recipe-book?sort=name', token);
    const ids = [...new Set(recetas.flatMap((r) => (r.ingredients ?? []).map((i) => i.catalogItemId)))];
    const grupos = new Map();
    for (let i = 0; i < ids.length; i += 200) {
      const r = await c.pedir('POST', '/nutrition/catalog-items/lookup', { token, cuerpo: { catalogItemIds: ids.slice(i, i + 200) }, clave: false });
      for (const x of r.data ?? []) grupos.set(x.catalogItemId, x.foodGroup ?? null);
    }
    recetario = { recetas, grupos };
    return recetario;
  }

  /** El plan nutricional de Julieta con la persona: la versión efectiva y su borrador, si hay (lectura por SQL). */
  const planDe = (aseId) =>
    c.sql.en(async (tx) => {
      const [plan] = await c.sql.filas(tx, `SELECT "id"::text AS id, "version_efectiva_id"::text AS efectiva FROM "plan_nutricional" WHERE "profesional_id" = $1::uuid AND "asesorado_id" = $2::uuid`, c.ids.julieta, aseId);
      if (!plan?.efectiva) return null;
      const [efectiva] = await c.sql.filas(tx, `SELECT "id"::text AS id, "version_de_objetivo_id"::text AS objetivo, "contenido" FROM "version_de_plan_nutricional" WHERE "id" = $1::uuid`, plan.efectiva);
      return { planId: plan.id, efectiva };
    });
  const contenidoDe = async (versionId) => (await c.sql.en((tx) => c.sql.filas(tx, `SELECT "contenido", "estado"::text AS estado, "version" FROM "version_de_plan_nutricional" WHERE "id" = $1::uuid`, versionId)))[0];

  /**
   * El plan con recetas del Recetario de BE (pedido de Elián, 15/12). Una versión nueva del plan, hecha hoy por Julieta por
   * la API, como la haría ella desde el editor: parte de la vigente (API-NUT-07 con `basedOnPlanId`, con los mismos días
   * tipo y comidas, el mismo objetivo y sus rangos), cada opción pasa a ser una receta del recetario copiada a Mis recetas
   * con su foto (API-RCT-02; la opción con `recipeVersionId`, API-NUT-10, en la porción adaptada que deja la energía del
   * día como la de la vigente, DL-228) y se activa (API-NUT-12). La historia
   * anterior no se toca. La receta de cada opción la elige `elegirRecetas`. Sin duplicar: si la versión vigente ya tiene
   * todas las opciones con receta, no hace nada. La versión del plan no tiene nota propia: el motivo queda en lo que se ve
   * (cada opción con el nombre de la receta).
   */
  async function planConRecetario(p) {
    if (p.areas.NUTRICION !== 'J' || !p.nut.versiones.length || p.fin) return 'no corresponde';
    const token = await c.sesion('julieta');
    if (!(await conRecetario(token))) return 'sin el Recetario de BE en la base';
    const aseId = c.ids[p.clave];
    const plan = await planDe(aseId);
    if (!plan) throw new Error(`${p.nombre}: sin versión vigente del plan nutricional`);
    if (todasConReceta(plan.efectiva.contenido)) return 'ya';
    // La energía de cada opción que se reemplaza, como la calcula el servidor (API-PLN-01).
    const estimacion = (await c.pedir('GET', `/nutrition/plans/${plan.efectiva.id}/option-estimates`, { token })).data;
    const dato = (o, campo) => (o.planned?.[campo]?.value == null ? null : Number(o.planned[campo].value));
    const opcion = (o) => ({ kcal: dato(o, 'energyKcal'), proteina: dato(o, 'proteinG') });
    const dias = estimacion.dayTypes.map((d) => ({ label: d.label, meals: d.meals.map((m) => ({ label: m.label, options: m.options.map(opcion) })) }));
    const { recetas, grupos } = await recetarioCompleto(token);
    const vegetariana = p.dieta === 'vegetariana';
    // Solo las que tienen foto: en test, una del recetario no tiene (y una opción sin foto se ve rota en Hoy).
    const aptas = recetas.filter((r) => r.image && (!vegetariana || esOvolactovegetariana(r, grupos))).map((r) => ({ id: r.recipeId, nombre: r.name, tipos: r.mealTypes ?? [], kcal: kcalDeLaPorcion(r), proteina: proteinaDeLaPorcion(r), receta: r }));
    const eleccion = elegirRecetas(dias, aptas);
    // Las copias en Mis recetas, una por receta elegida.
    const porId = new Map(aptas.map((r) => [r.id, r.receta]));
    const copia = new Map();
    for (const id of [...new Set(eleccion.flatMap((d) => d.meals.flatMap((m) => m.options.map((o) => o.id))))].sort()) copia.set(id, await copiaDe(token, porId.get(id)));
    // El borrador, desde la vigente. Si quedó uno de una corrida cortada, con las recetas ya puestas, se sigue con ese.
    const pedido = await c.pedir('POST', `/advisees/${aseId}/nutrition/plans`, { token, cuerpo: { objectiveVersionId: plan.efectiva.objetivo, basedOnPlanId: plan.efectiva.id }, esperado: [200, 201, 409] });
    let borradorId = pedido.data?.planId;
    if (pedido.status === 409) {
      borradorId = pedido.error?.details?.draftPlanId ?? pedido.details?.draftPlanId;
      const ajeno = borradorId ? await contenidoDe(borradorId) : null;
      if (!ajeno || !todasConReceta(ajeno.contenido)) throw new Error(`${p.nombre}: hay un borrador del plan que no es de esta carga; descartalo desde el editor y volvé a correr la carga.`);
    }
    const estructura = (contenido, opcion) => ({
      dayTypes: contenido.dayTypes.map((d, i) => ({
        dayTypeId: d.dayTypeId,
        label: d.label,
        meals: d.meals.map((m, j) => ({ mealId: m.mealId, label: m.label, prescriptionMode: m.prescriptionMode, options: eleccion[i].meals[j].options.map((o, k) => opcion(o, m.options[k])) })),
      })),
    });
    // Primero, cada opción con su receta: el servidor arma una porción (API-NUT-10).
    let actual = await contenidoDe(borradorId);
    if (!todasConReceta(actual.contenido)) {
      const changes = estructura(actual.contenido, (o) => ({ label: o.nombre, items: [], recipeVersionId: copia.get(o.id) }));
      await c.pedir('PATCH', `/nutrition/plans/${borradorId}`, { token, cuerpo: { expectedVersion: `v${actual.version}`, changes } });
      actual = await contenidoDe(borradorId);
    }
    // Después, la porción adaptada (DL-228): las opciones que no llevan una porción, con sus ingredientes en esa medida. La
    // receta no cambia; el servidor anota la opción como adaptada para la persona.
    const faltaAdaptar = eleccion.some((d, i) => d.meals.some((m, j) => m.options.some((o, k) => o.porciones !== 1 && actual.contenido.dayTypes[i].meals[j].options[k]?.recipeAdapted !== true)));
    if (actual.estado !== 'ACTIVADA' && faltaAdaptar) {
      const item = (it) => ({ itemId: it.itemId, catalogItemId: it.catalogItemId, quantity: it.quantity, preparationState: it.preparationState ?? null, ...(it.note ? { note: it.note } : {}) });
      const changes = estructura(actual.contenido, (o, g) => ({
        optionId: g.optionId,
        label: o.nombre,
        recipeVersionId: copia.get(o.id),
        items: o.porciones === 1 ? [] : g.items.map((it) => ({ ...item(it), quantity: cantidadEnPorciones(it.quantity, o.porciones) })),
      }));
      await c.pedir('PATCH', `/nutrition/plans/${borradorId}`, { token, cuerpo: { expectedVersion: `v${actual.version}`, changes } });
    }
    const listo = await contenidoDe(borradorId);
    if (listo.estado !== 'ACTIVADA') await c.pedir('POST', `/nutrition/plans/${borradorId}/activate`, { token, cuerpo: { expectedVersion: `v${listo.version}` } });
    // La energía y la proteína de cada día, antes y ahora, como las calcula el servidor (API-PLN-01) con las cantidades
    // redondeadas.
    const nueva = (await c.pedir('GET', `/nutrition/plans/${borradorId}/option-estimates`, { token })).data;
    const dia = (d) => ({ meals: d.meals.map((m) => ({ options: m.options.map(opcion) })) });
    const energia = estimacion.dayTypes
      .map((d, i) => `${d.label}: ${Math.round(energiaDelDia(dia(d)))} → ${Math.round(energiaDelDia(dia(nueva.dayTypes[i])))} kcal, ${Math.round(proteinaDelDia(dia(d)))} → ${Math.round(proteinaDelDia(dia(nueva.dayTypes[i])))} g de proteína`)
      .join('; ');
    const adaptadas = eleccion.reduce((s, d) => s + d.meals.reduce((x, m) => x + m.options.filter((o) => o.porciones !== 1).length, 0), 0);
    return `${eleccion.reduce((s, d) => s + d.meals.reduce((x, m) => x + m.options.length, 0), 0)} opciones con ${copia.size} recetas, ${adaptadas} con la porción adaptada (${energia})`;
  }

  async function recetas() {
    const token = await c.sesion('julieta');
    if (await conRecetario(token)) {
      for (const nombre of HERRAMIENTAS.recetasDelRecetario) await copiaDelRecetario(token, nombre);
      return HERRAMIENTAS.recetasDelRecetario.length;
    }
    for (const [nombre, porciones, items, pasos] of HERRAMIENTAS.recetas) await crearReceta(token, nombre, porciones, items, pasos);
    return HERRAMIENTAS.recetas.length;
  }

  /**
   * La receta que va como opción en la última versión del plan (REQ-TUT-34): con el Recetario de BE, la copia de la receta
   * elegida para esa persona; sin recetario, una receta con los ítems de esa opción, en una porción.
   */
  async function recetaParaElPlan(p) {
    const donde = HERRAMIENTAS.recetasEnElPlan[p.clave];
    if (!donde || !p.nut.versiones.length) return null;
    const [comida, opcion, delRecetario] = donde;
    const token = await c.sesion('julieta');
    if (delRecetario && (await conRecetario(token))) return { comida, opcion, recipeVersionId: await copiaDelRecetario(token, delRecetario), nombre: delRecetario };
    const o = p.nut.versiones[p.nut.versiones.length - 1].plan[0].comidas.find((x) => x.rotulo === comida).opciones[opcion];
    const recipeVersionId = await crearReceta(token, o.rotulo, 1, o.items, ['Preparar en el momento.']);
    return { comida, opcion, recipeVersionId };
  }

  async function habituales() {
    const token = await c.sesion('julieta');
    const comidas = await lista('/nutrition/meal-presets?limit=50', token);
    for (const [nombre, comida, items] of HERRAMIENTAS.comidasHabituales) {
      if (comidas.some((x) => x.name === nombre)) continue;
      const it = items.map(([k, g]) => ({ catalogItemId: ALIMENTO[k].id, quantity: { value: g, unit: 'g' }, preparationState: ALIMENTO[k].estado }));
      await c.pedir('POST', '/nutrition/meal-presets', { token, cuerpo: { name: nombre, structure: { label: comida, prescriptionMode: 'DISH_OPTIONS', options: [{ label: nombre, items: it }] }, copyQuantities: true } });
    }
    const sesiones = await lista('/training/session-presets?limit=50', token);
    for (const x of HERRAMIENTAS.sesionesHabituales) {
      if (sesiones.some((y) => y.name === x.nombre)) continue;
      const estructura = estructuraDeEntrenamiento({ liviana: true }, { nombre: x.nombre, sesiones: [x.sesion] }).blocks[0].sessions[0];
      await c.pedir('POST', '/training/session-presets', { token, cuerpo: { name: x.nombre, structure: estructura } });
    }
    return HERRAMIENTAS.comidasHabituales.length + HERRAMIENTAS.sesionesHabituales.length;
  }

  async function vistas() {
    const token = await c.sesion('julieta');
    const ya = await lista('/me/analysis-views', token);
    const m = (metricId) => ({ metricId, exerciseKey: null, setIndex: null, unit: null });
    const config = (metricas) => ({ schemaVersion: 1, metrics: metricas.map(m), mode: 'PANELS', grain: 'WEEK', period: { kind: 'LAST_DAYS', days: 365 }, layers: { planBands: true, events: true }, reference: { kind: 'FIRST_DAYS', days: 7 }, comparison: null });
    const METRICAS = { 'Fuerza de los básicos': ['entrenamiento.series-registradas', 'entrenamiento.volumen-carga-externa'], 'Peso y cintura': ['antropometria.peso'], 'Energía y peso por etapa': ['nutricion.energia', 'antropometria.peso'], 'Proteína por semana': ['nutricion.proteinas'] };
    for (const nombre of HERRAMIENTAS.vistasDeAnalizar) {
      if (ya.some((x) => x.name === nombre)) continue;
      await c.pedir('POST', '/me/analysis-views', { token, cuerpo: { usage: 'ANALYSIS', name: nombre, configuration: config(METRICAS[nombre]) } });
    }
    return HERRAMIENTAS.vistasDeAnalizar.length;
  }

  // ─── Los formularios de inicio, en el pasado (TUT-D16) ────────────────────────────────────────────────────────
  // La API no deja fechar un pedido ni una respuesta en el pasado, y sus tablas son de solo agregar (no se corrigen
  // después): se escriben por SQL con su fecha, como el resto de lo que pasó (TUT-D04), con las mismas filas que dejan
  // API-FRM-03 y API-FRI-04: la Solicitud, su hecho, la Respuesta en el formato de su versión (V2, cada valor en su forma
  // canónica y con su procedencia) y su hecho. Las respuestas se validan antes con el dominio, contra la versión de la base.

  /** La versión vigente de una plantilla en la base, con su contenido; tiene que ser la misma que la del dominio. */
  async function versionDeLaBase(tx, plantilla) {
    const [v] = await c.sql.filas(
      tx,
      `SELECT v."id"::text AS id, v."contenido" FROM "version_de_plantilla_de_formulario" v JOIN "plantilla_de_formulario" p ON p."id" = v."plantilla_id"
        WHERE p."clave" = $1 AND v."version"::text = $2 AND NOT EXISTS (SELECT 1 FROM "version_de_plantilla_de_formulario" s WHERE s."predecesora_id" = v."id")`,
      plantilla.clave,
      String(plantilla.version),
    );
    if (!v) throw new Error(`la base no tiene ${plantilla.clave} v${plantilla.version} como versión vigente`);
    const delDominio = c.dominio.PLANTILLAS_VIGENTES_DE_INICIO.find((x) => x.clave === plantilla.clave && x.version === plantilla.version);
    const canon = (x) => JSON.stringify(x, (k, y) => (y && typeof y === 'object' && !Array.isArray(y) ? Object.fromEntries(Object.entries(y).sort(([a], [b]) => a.localeCompare(b))) : y));
    if (!delDominio || canon(v.contenido) !== canon(c.dominio.contenidoDePlantillaDeInicio(delDominio))) throw new Error(`${plantilla.clave} v${plantilla.version}: la de la base no es la del dominio compilado`);
    return { id: v.id, secciones: v.contenido.sections };
  }

  /** Si ya hay un pedido de esa plantilla para la persona (de esta carga o de una anterior, por la API): no se pide otro. */
  const yaPedido = async (tx, proId, aseId, clave) =>
    (
      await c.sql.filas(
        tx,
        `SELECT 1 FROM "solicitud_de_formulario" s JOIN "version_de_plantilla_de_formulario" v ON v."id" = s."template_version_id" JOIN "plantilla_de_formulario" p ON p."id" = v."plantilla_id"
          WHERE s."profesional_id" = $1::uuid AND s."asesorado_id" = $2::uuid AND p."clave" = $3 LIMIT 1`,
        proId,
        aseId,
        clave,
      )
    ).length > 0;

  async function pedirEnElPasado(tx, { clave, proId, aseId, area, version, proposito, pedido, momento }) {
    const [vinculo] = await c.sql.filas(tx, `SELECT "id"::text AS id FROM "vinculo" WHERE "profesional_id" = $1::uuid AND "asesorado_id" = $2::uuid`, proId, aseId);
    const solicitudId = c.sql.id(clave);
    await c.sql.insertar(tx, 'solicitud_de_formulario', [{ id: solicitudId, profesional_id: proId, asesorado_id: aseId, vinculo_id: vinculo.id, template_version_id: version.id, proposito, alcance: area, campos_solicitados: pedido.requestedFieldCodes, campos_requeridos: pedido.requiredFieldCodes, momento_de_registro: momento }], { soloNuevas: false });
    await c.sql.insertar(tx, 'evento_de_formulario', [{ tipo: 'SolicitudDeFormularioCreada', profesional_id: proId, asesorado_id: aseId, recurso_tipo: 'SolicitudDeFormulario', recurso_id: solicitudId, estado_previo: null, estado_posterior: 'PENDING', actor_id: proId, procedencia: c.sql.PROC, momento_de_ocurrencia: momento, momento_de_registro: momento }], { soloNuevas: false });
    return solicitudId;
  }

  /** Los formularios de inicio de las áreas con Julieta: pedidos al empezar y respondidos antes de la primera consulta (REQ-TUT-17). */
  async function formularios(p) {
    const proId = c.ids.julieta;
    const aseId = c.ids[p.clave];
    let n = 0;
    for (const f of p.formularios) {
      const hecho = await c.sql.en(async (tx) => {
        if (await yaPedido(tx, proId, aseId, f.plantilla.clave)) return false;
        const version = await versionDeLaBase(tx, f.plantilla);
        if (c.dominio.traeLaParteDeHabitos(version.secciones)) throw new Error(`${f.plantilla.clave}: trae «Tus hábitos», que esta carga no escribe`);
        const pedido = pedidoPorOmision(version.secciones);
        const respuestas = respuestasV2(version.secciones, f.respuestas);
        const problemas = c.dominio.validarRespuestasV2(version.secciones, pedido, respuestas);
        if (problemas.length) throw new Error(`${p.nombre}, ${f.area}: ${problemas.map((x) => `${x.fieldCode} ${x.code}`).join(', ')}`);
        const solicitudId = await pedirEnElPasado(tx, { clave: f.clave, proId, aseId, area: f.area, version, proposito: c.dominio.propositoSugerido(f.plantilla.clave) ?? 'Formulario de inicio.', pedido, momento: new Date(f.pedido) });
        const campos = new Map(version.secciones.flatMap((s) => s.fields).map((x) => [x.fieldCode, x]));
        const contenido = { format: 2, answers: respuestas.map((r) => ({ fieldCode: r.fieldCode, answer: c.dominio.normalizarValor(campos.get(r.fieldCode), r.answer), provenance: 'SELF_REPORTED' })) };
        const respuestaId = c.sql.id(`${f.clave}|respuesta`);
        const respondido = new Date(f.respondido);
        await c.sql.insertar(tx, 'respuesta_de_formulario', [{ id: respuestaId, solicitud_id: solicitudId, asesorado_id: aseId, template_version_id: version.id, contenido, procedencia: c.sql.PROC, version: 1, momento_de_registro: respondido }], { soloNuevas: false });
        await c.sql.insertar(tx, 'evento_de_formulario', [{ tipo: 'RespuestaDeFormularioRegistrada', profesional_id: proId, asesorado_id: aseId, recurso_tipo: 'RespuestaDeFormulario', recurso_id: respuestaId, estado_previo: 'PENDING', estado_posterior: 'RESPONDED', actor_id: aseId, procedencia: c.sql.PROC, momento_de_ocurrencia: respondido, momento_de_registro: respondido }], { soloNuevas: false });
        return true;
      });
      if (hecho) n++;
    }
    return n;
  }

  /** El pedido de información a Silvia (REQ-TUT-14): «Tus hábitos», para preparar el plan 2, que espera su respuesta. */
  async function pedidoDeInformacion(p) {
    const x = p.pedidoPendiente;
    if (!x) return 'no hay';
    const proId = c.ids.julieta;
    const aseId = c.ids[p.clave];
    return c.sql.en(async (tx) => {
      // De una carga anterior (por la API) puede haber otro pedido sin responder: con uno alcanza.
      const pendientes = await c.sql.filas(tx, `SELECT 1 FROM "solicitud_de_formulario" s WHERE s."profesional_id" = $1::uuid AND s."asesorado_id" = $2::uuid AND NOT EXISTS (SELECT 1 FROM "respuesta_de_formulario" r WHERE r."solicitud_id" = s."id") LIMIT 1`, proId, aseId);
      if (pendientes.length || (await yaPedido(tx, proId, aseId, x.plantilla.clave))) return 'ya';
      const version = await versionDeLaBase(tx, x.plantilla);
      await pedirEnElPasado(tx, { clave: x.clave, proId, aseId, area: x.area, version, proposito: x.proposito, pedido: pedidoPorOmision(version.secciones), momento: new Date(x.pedido) });
      return 'hecho';
    });
  }

  /** Una invitación a una persona nueva, que espera (REQ-TUT-14). */
  async function invitacion() {
    const token = await c.sesion('julieta');
    const ya = await lista('/relationship-invitations?limit=50', token);
    if (ya.some((x) => ['PENDING', 'ACTIVE'].includes(x.state))) return 'ya';
    await c.pedir('POST', '/relationship-invitations', { token, cuerpo: { scope: { code: 'NUTRICION' }, purpose: c.dominio.FINALIDAD_DE_ALCANCE.NUTRICION } });
    return 'hecho';
  }

  return { recetas, recetaParaElPlan, planConRecetario, habituales, vistas, formularios, pedidoDeInformacion, invitacion };
}
