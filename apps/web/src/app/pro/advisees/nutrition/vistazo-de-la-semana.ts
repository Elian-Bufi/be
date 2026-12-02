/**
 * C06 (pedido de Elián del 2/12, mirando a Carolina R. y a Nicolás H.): «Registros, últimos 7 días» del Resumen de
 * Nutrición como un vistazo de la semana, sin React (lo prueba `apps/web/test/resumen-y-revisiones.test.mjs`). Una fila
 * por comida del plan, en el orden del plan (simula el día), y una columna por cada uno de los 7 días. En cada cruce:
 * - `REGISTRADA`: la opción del plan, con las cantidades confirmadas o informadas (círculo lleno);
 * - `SIN_CANTIDADES`: la opción del plan registrada sin decir cuánto se comió (medio círculo);
 * - `COMIDA_DIFERENTE`: en esa comida la persona registró algo que no es una opción del plan (círculo con una raya). Tiene
 *   registro, pero no marca la comida como registrada (DL-121);
 * - `SIN_REGISTRO`: ningún registro en esa comida ese día (círculo vacío). No es un cero ni un incumplimiento;
 * - `SIN_PLAN` y `SIN_DIA_TIPO`: ese día no había un plan vigente, o el plan tiene más de un día tipo y ese día no hay
 *   registros que digan cuál correspondía (ninguno, o solo comidas diferentes, y lo dice cuál de los dos). No se sabe qué
 *   comidas indicaba: no se inventan (un punto);
 * - `NO_INDICADA`: esa comida no estaba en el plan de ese día (otro día tipo u otra versión): sin marca.
 *
 * Sale de una lectura que el Resumen ya hace, sin otra operación: el contexto de revisión (API-NUT-17), que sin período
 * trae los últimos 7 días (de hoy menos 6 a hoy, en la zona de BE), los mismos de «Ver en la ficha» (`p=7`). Las comidas
 * de cada día, en el orden del plan, y su estado salen de `descriptiveContrast`; las cantidades, de `registeredIntakes`:
 * un registro de la opción del plan sin ningún ítem consumido conocido es «sin cantidades».
 *
 * La línea de abajo cuenta como la ficha y Analizar (DL-153, `comidasDelPlanDelDia`): las comidas del plan de los días
 * con registros, sin hoy, que sigue en curso; con registro es la opción del plan o una comida diferente registrada en ella.
 * Ubica, no califica: sin porcentajes ni colores de juicio.
 */
import { COPY_NUTRICION, comidasDelPlanDelDia, comidasDelPlanSumadas, numero, type ContextoDeRevisionResponse } from '@be/domain';

type Contexto = Pick<ContextoDeRevisionResponse['data'], 'period' | 'descriptiveContrast' | 'registeredIntakes'>;
type DiaDelContraste = Contexto['descriptiveContrast']['days'][number];

export type MarcaDelVistazo = 'REGISTRADA' | 'SIN_CANTIDADES' | 'COMIDA_DIFERENTE' | 'SIN_REGISTRO' | 'SIN_PLAN' | 'SIN_DIA_TIPO' | 'NO_INDICADA';

export interface DiaDelVistazo {
  readonly fecha: string;
  /** «lun» */
  readonly corto: string;
  /** «30» */
  readonly numero: string;
  /** «lunes 30», para el lector de pantalla. */
  readonly largo: string;
  /** Hoy: sigue en curso y todavía se puede registrar. */
  readonly hoy: boolean;
}

export interface CeldaDelVistazo {
  readonly fecha: string;
  readonly marca: MarcaDelVistazo;
  /** Lo que dice el lector de pantalla después de la comida y el día: «registrado», «sin registro»… */
  readonly estado: string;
}

export interface FilaDelVistazo {
  readonly clave: string;
  readonly comida: string;
  readonly celdas: readonly CeldaDelVistazo[];
}

export interface VistazoDeLaSemana {
  readonly dias: readonly DiaDelVistazo[];
  readonly filas: readonly FilaDelVistazo[];
  /** Las marcas que aparecen, en el orden de siempre, con su texto: la leyenda de abajo, en una línea. */
  readonly leyenda: readonly { readonly marca: MarcaDelVistazo; readonly texto: string }[];
  /** La línea de abajo: «7 de 8 comidas del plan con registro en los 2 días con registros.» */
  readonly resumen: string;
}

const DIA_CORTO = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'] as const;
const DIA_LARGO = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'] as const;

/** Las palabras de cada marca: en la leyenda y, con la comida y el día, para el lector de pantalla. */
export const TEXTO_DE_LA_MARCA: Readonly<Record<Exclude<MarcaDelVistazo, 'NO_INDICADA'>, { readonly leyenda: string; readonly estado: string }>> = {
  REGISTRADA: { leyenda: 'registrado', estado: 'registrado' },
  // En la leyenda, al lado de «registrado», alcanza con lo que cambia: así entra en una línea.
  SIN_CANTIDADES: { leyenda: 'sin cantidades', estado: 'registrado sin cantidades' },
  COMIDA_DIFERENTE: { leyenda: 'comida diferente', estado: 'comida diferente, fuera del plan' },
  SIN_REGISTRO: { leyenda: 'sin registro', estado: 'sin registro' },
  SIN_PLAN: { leyenda: 'sin plan vigente', estado: 'sin plan vigente ese día' },
  SIN_DIA_TIPO: { leyenda: 'sin saber el día tipo', estado: 'sin saber qué comidas indicaba el plan: tiene más de un día tipo y ese día no hay registros' },
};

/**
 * Sin saber el día tipo con registros: solo comidas diferentes, que no dicen qué día tipo correspondía. «No hay registros»
 * va solo con `NO_DATA`; decirlo de un día con registros sería esconderlos.
 */
const SIN_DIA_TIPO_CON_DIFERENTES = 'sin saber qué comidas indicaba el plan: tiene más de un día tipo y ese día solo hay comidas diferentes';

const ORDEN_DE_LA_LEYENDA: readonly Exclude<MarcaDelVistazo, 'NO_INDICADA'>[] = ['REGISTRADA', 'SIN_CANTIDADES', 'COMIDA_DIFERENTE', 'SIN_REGISTRO', 'SIN_PLAN', 'SIN_DIA_TIPO'];

/** Un día del período, como va en la cabecera de su columna. */
export function diaDelVistazo(fecha: string, hoy: string): DiaDelVistazo {
  const semana = new Date(`${fecha}T12:00:00Z`).getUTCDay();
  const n = String(Number(fecha.slice(8, 10)));
  return { fecha, corto: DIA_CORTO[semana] as string, numero: n, largo: `${DIA_LARGO[semana] as string} ${n}`, hoy: fecha === hoy };
}

/**
 * Las comidas de un día con su clave de fila: el nombre y, si el plan repite un nombre ese día («Colación» dos veces),
 * cuál de ellas es. Así dos colaciones no se pisan en una sola fila.
 */
function comidasConClave(d: DiaDelContraste): { readonly clave: string; readonly nombre: string; readonly comida: DiaDelContraste['meals'][number] }[] {
  const vistas = new Map<string, number>();
  return d.meals.map((m) => {
    const vez = (vistas.get(m.label) ?? 0) + 1;
    vistas.set(m.label, vez);
    return { clave: `${m.label}\u0000${vez}`, nombre: vez === 1 ? m.label : `${m.label} (${vez})`, comida: m };
  });
}

/**
 * El orden de las filas: el del plan. Manda el día más nuevo (el plan que rige hoy); una comida de otro día tipo o de otra
 * versión se intercala después de la que la precede en su día (o antes de la que la sigue).
 */
function ordenDeLasFilas(dias: readonly DiaDelContraste[]): { readonly clave: string; readonly nombre: string }[] {
  const orden: { clave: string; nombre: string }[] = [];
  const esta = (clave: string) => orden.findIndex((x) => x.clave === clave);
  for (const d of [...dias].sort((a, b) => b.date.localeCompare(a.date))) {
    const delDia = comidasConClave(d);
    delDia.forEach((c, i) => {
      if (esta(c.clave) >= 0) return;
      const anterior = delDia.slice(0, i).reverse().find((x) => esta(x.clave) >= 0);
      const siguiente = delDia.slice(i + 1).find((x) => esta(x.clave) >= 0);
      const en = anterior ? esta(anterior.clave) + 1 : siguiente ? esta(siguiente.clave) : orden.length;
      orden.splice(en, 0, { clave: c.clave, nombre: c.nombre });
    });
  }
  return orden;
}

/** La línea de abajo, con la misma cuenta que la ficha y Analizar. Un faltante no es un cero: sin porcentajes. */
export function lineaDeLaSemana(dias: readonly DiaDelContraste[], hoy: string): string {
  const conRegistros = dias.filter((d) => d.dataState === 'HAS_DATA');
  if (conRegistros.length === 0) return 'Sin registros en los últimos 7 días.';
  const terminados = conRegistros.filter((d) => d.date !== hoy);
  if (terminados.length === 0) return 'Solo hay registros de hoy, que sigue en curso.';
  const c = comidasDelPlanSumadas(terminados.map(comidasDelPlanDelDia));
  if (c.expected === 0) return 'En los días con registros no se sabe qué comidas indicaba el plan.';
  const conRegistro = c.expected - c.withoutRecord;
  const enDias = c.daysKnown === 1 ? 'en el día con registros' : `en los ${numero(c.daysKnown)} días con registros`;
  const sinHoy = conRegistros.length > terminados.length ? ', sin contar hoy' : '';
  return `${numero(conRegistro)} de ${numero(c.expected)} comidas del plan con registro ${enDias}${sinHoy}.`;
}

/** El vistazo de la semana. `hoy`: el último día del período (la API lo fija en hoy, en la zona de BE). */
export function vistazoDeLaSemana(contexto: Contexto, hoy: string = contexto.period.end): VistazoDeLaSemana {
  const dias = [...contexto.descriptiveContrast.days].sort((a, b) => a.date.localeCompare(b.date));
  // Un registro de la opción del plan sin ningún ítem consumido conocido: la opción registrada sin decir cuánto se comió.
  const sinCantidades = new Set(contexto.registeredIntakes.filter((i) => i.origin === 'PRESCRIBED' && i.consumedItems.length === 0).map((i) => i.executionId));
  const celda = (d: DiaDelContraste, clave: string): CeldaDelVistazo => {
    const enCurso = d.date === hoy;
    if (d.meals.length === 0) {
      const marca = d.planId ? 'SIN_DIA_TIPO' : 'SIN_PLAN';
      const estado = marca === 'SIN_DIA_TIPO' && d.dataState === 'HAS_DATA' ? SIN_DIA_TIPO_CON_DIFERENTES : TEXTO_DE_LA_MARCA[marca].estado;
      return { fecha: d.date, marca, estado };
    }
    const m = comidasConClave(d).find((x) => x.clave === clave)?.comida;
    if (!m) return { fecha: d.date, marca: 'NO_INDICADA', estado: 'no estaba en el plan de ese día' };
    const diferente = m.differentMealExecutionIds.length > 0;
    if (m.state === 'REGISTERED') {
      const marca = m.executionId && sinCantidades.has(m.executionId) ? 'SIN_CANTIDADES' : 'REGISTRADA';
      return { fecha: d.date, marca, estado: `${TEXTO_DE_LA_MARCA[marca].estado}${diferente ? ', y además una comida diferente' : ''}` };
    }
    if (diferente) return { fecha: d.date, marca: 'COMIDA_DIFERENTE', estado: TEXTO_DE_LA_MARCA.COMIDA_DIFERENTE.estado };
    return { fecha: d.date, marca: 'SIN_REGISTRO', estado: enCurso ? 'todavía sin registro' : TEXTO_DE_LA_MARCA.SIN_REGISTRO.estado };
  };
  const filas: FilaDelVistazo[] = ordenDeLasFilas(dias).map((f) => ({ clave: f.clave, comida: f.nombre, celdas: dias.map((d) => celda(d, f.clave)) }));
  // Una comida diferente que no se registró en ninguna comida del plan: su propia fila, «Fuera del plan», solo si la hay.
  const fuera = dias.map((d) => {
    const enUnaComida = new Set(d.meals.flatMap((m) => m.differentMealExecutionIds));
    return d.outsidePrescription.filter((o) => !enUnaComida.has(o.executionId)).length;
  });
  if (fuera.some((n) => n > 0)) {
    filas.push({
      clave: 'fuera-del-plan',
      comida: COPY_NUTRICION.fueraDelPlan,
      celdas: dias.map((d, i): CeldaDelVistazo => ((fuera[i] ?? 0) > 0 ? { fecha: d.date, marca: 'COMIDA_DIFERENTE', estado: (fuera[i] ?? 0) === 1 ? 'una comida diferente' : `${numero(fuera[i] ?? 0)} comidas diferentes` } : { fecha: d.date, marca: 'NO_INDICADA', estado: 'nada fuera de las comidas del plan' })),
    });
  }
  // Sin ninguna comida del plan conocida en la semana (sin plan, o varios días tipo y ningún registro) no hay filas: tampoco
  // hay registros, y la línea de abajo lo dice sola.
  const presentes = new Set(filas.flatMap((f) => f.celdas.map((c) => c.marca)));
  return {
    dias: dias.map((d) => diaDelVistazo(d.date, hoy)),
    filas,
    leyenda: ORDEN_DE_LA_LEYENDA.filter((m) => presentes.has(m)).map((m) => ({ marca: m, texto: TEXTO_DE_LA_MARCA[m].leyenda })),
    resumen: lineaDeLaSemana(dias, hoy),
  };
}
