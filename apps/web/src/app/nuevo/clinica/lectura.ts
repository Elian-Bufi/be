/**
 * Lo que dicen las pantallas de Clínica, armado con las reglas del dominio. Acá no se decide nada de salud: se elige qué regla
 * corresponde y con qué palabras se cuenta.
 */
import { ANALISIS, cambioDelFiltrado, cambioDePeso, cambioReal, conComa, diasEntre, edadEn, esViejo, filtrado, loQueQuedoAbierto, serieDe, type AreaMedica, type Hecho, type Historia, type IdDeValor, type PuntoDeLaSerie } from '@be/domain/dist/clinica';
import { diaCivil } from '../../../lib/formato';
import { ANOTADO, COMO_SE_CUENTA, HOY, PERSONA, TOMA } from './caso';

export const NOMBRE_DEL_AREA: Readonly<Record<AreaMedica | 'persona', string>> = {
  clinica: 'Clínica médica',
  cardiologia: 'Cardiología',
  traumatologia: 'Traumatología',
  endocrinologia: 'Endocrinología',
  reumatologia: 'Reumatología',
  anestesia: 'Anestesia',
  cirugia: 'Cirugía',
  guardia: 'Guardia',
  persona: PERSONA.nombre,
};
export const NOMBRE_DE_LA_CLASE: Readonly<Record<Hecho['clase'], string>> = { consulta: 'Consulta', laboratorio: 'Laboratorio', imagen: 'Imagen', funcion: 'Estudio', cirugia: 'Operación', kinesiologia: 'Kinesiología', anotacion: 'Anotación' };
/** De dónde salió, dicho entero. Lo que contó la persona se dice que lo contó ella. */
export const NOMBRE_DEL_ORIGEN: Readonly<Record<Hecho['origen'], string>> = { papel: 'De un papel', laboratorio: 'Del informe del laboratorio', consulta: 'De la consulta', 'lo-conto': `Lo contó ${PERSONA.nombre}`, 'lo-anoto': `Lo anotó ${PERSONA.nombre}`, aparato: 'De un aparato' };

/** «24 nov 2026», o solo el año si es lo único que se sabe. */
export const cuando = (fecha: string): string => (fecha.length === 4 ? fecha : diaCivil(fecha));
/** Con más de un año, todo dato lleva este aviso. De un año suelto no se sabe el día: se avisa. */
export const pasoMasDeUnAnio = (fecha: string, hoy: string = HOY): boolean => esViejo(fecha, hoy);

export interface ComoSeEscribe {
  readonly nombre: string;
  readonly unidad: string;
  readonly decimales: number;
  /** Qué es, en una línea. */
  readonly es: string;
}
export const VALORES = {
  creatinina: { ...ANALISIS.creatinina, es: 'Es un resto que dejan los músculos y sacan los riñones.' },
  hemoglobina: { ...ANALISIS.hemoglobina, es: 'Es lo que lleva el oxígeno en la sangre.' },
  tsh: { ...ANALISIS.tsh, es: 'Es la orden que le llega a la tiroides.' },
  potasio: { ...ANALISIS.potasio, es: 'Es una sal que usan el corazón y los músculos.' },
  pcr: { ...ANALISIS.pcr, nombre: 'PCR', es: 'La proteína C reactiva sube cuando hay inflamación en el cuerpo.' },
  peso: { nombre: 'Peso', unidad: 'kg', decimales: 1, es: 'Cada consultorio la pesó en su balanza.' },
} as const satisfies Partial<Record<IdDeValor, ComoSeEscribe>>;
export type ValorQueSeMira = keyof typeof VALORES;
export const LOS_VALORES = Object.keys(VALORES) as readonly ValorQueSeMira[];
export const escrito = (id: ValorQueSeMira, valor: number): string => conComa(valor, VALORES[id].decimales);

/** El filtrado de ese análisis, con la edad que tenía ese día. */
export function filtradoDe(p: PuntoDeLaSerie): { readonly numero: number; readonly noDice: string } | null {
  const edad = edadEn(PERSONA.nacimiento, p.fecha);
  const f = edad === null ? null : filtrado({ creatinina: p.valor, edad, sexo: PERSONA.sexo, trazable: p.trazable ?? null });
  return f?.ok ? { numero: f.filtrado, noDice: f.noDice } : null;
}

/** La serie entera en pocas frases: lo que cambió y si es más de lo que ese valor se mueve solo. Sin decir por qué. */
export function comoCambio(historia: Historia, id: ValorQueSeMira): readonly string[] {
  const serie = serieDe(historia, id);
  const [antes, ahora] = [serie[0], serie.at(-1)];
  if (!antes || !ahora || antes === ahora) return ['Hay un solo valor: no se puede comparar.'];
  if (id === 'peso') {
    const c = cambioDePeso(serie.map((p) => ({ fecha: p.fecha, kg: p.valor })));
    return c.ok ? [`De ${escrito(id, antes.valor)} a ${escrito(id, ahora.valor)} kg: ${conComa(Math.abs(c.kg), 1)} kg ${c.kg < 0 ? 'menos' : 'más'}.`, c.noDice] : [c.motivo];
  }
  const dicho = [`De ${escrito(id, antes.valor)} a ${escrito(id, ahora.valor)} ${VALORES[id].unidad}, entre el ${cuando(antes.fecha)} y el ${cuando(ahora.fecha)}.`];
  const r = cambioReal({ analisis: id, antes: antes.valor, ahora: ahora.valor });
  dicho.push(r.ok ? (r.esMasDeLoQueVariaSolo ? 'Es más de lo que este análisis se mueve solo en una misma persona.' : 'Entra en lo que este análisis se mueve solo en una misma persona.') : r.motivo);
  if (id === 'creatinina') {
    const f = cambioDelFiltrado({ nacimiento: PERSONA.nacimiento, sexo: PERSONA.sexo, antes: { fecha: antes.fecha, creatinina: antes.valor, trazable: antes.trazable ?? null }, ahora: { fecha: ahora.fecha, creatinina: ahora.valor, trazable: ahora.trazable ?? null } });
    if (f.ok) dicho.push(`El filtrado estimado pasó de ${f.antes} a ${f.ahora} ml por minuto.`);
  }
  return dicho;
}

/** Lo que tomaba un día, según los papeles. */
export const loQueTomaba = (fecha: string) => TOMA.filter((t) => t.desde <= fecha).map((t) => ({ nombre: t.nombre, dosis: t.cambia && t.cambia.fecha <= fecha ? t.cambia.dosis : t.dosis }));

export interface LoAbierto {
  readonly id: string;
  readonly titulo: string;
  readonly dice: string;
  readonly toca: AreaMedica;
  readonly de: readonly string[];
  /** Lo encontró BE en la lista, o lo anotó una persona. */
  readonly encontrado: 'solo' | 'anotado';
}
/** Todo lo que quedó abierto: primero lo que sale solo de la historia y después lo anotado. */
export function loAbierto(historia: Historia, hoy: string = HOY): readonly LoAbierto[] {
  const solo = loQueQuedoAbierto(historia, hoy).map((a): LoAbierto => {
    const id = a.clase === 'pedido' ? a.pedido.id : a.valor;
    const c = COMO_SE_CUENTA[id];
    if (a.clase === 'pedido')
      return {
        id,
        titulo: c?.titulo ?? `${a.pedido.que}: falta el resultado`,
        dice: `${NOMBRE_DEL_AREA[a.hecho.autor.area]} lo dejó pedido el ${cuando(a.hecho.fecha)}, ${a.pedido.antesDe ? `para antes del ${cuando(a.pedido.antesDe)}` : 'sin decir para cuándo'}. No hay un resultado cargado${a.vencido ? ' y la fecha ya pasó' : ''}.`,
        toca: c?.toca ?? (a.hecho.autor.area === 'persona' ? 'clinica' : a.hecho.autor.area),
        de: c?.de ?? [a.hecho.id],
        encontrado: 'solo',
      };
    const analisis = ANALISIS[a.valor as keyof typeof ANALISIS];
    const lado = a.punto.lugar === 'por-encima' ? 'por encima' : 'por debajo';
    return {
      id,
      titulo: c?.titulo ?? `${analisis.nombre}: fuera del rango y sin mirar`,
      dice: `${a.cuantos === 1 ? 'El último análisis quedó' : `Los últimos ${a.cuantos} análisis quedaron`} ${lado} del rango del informe, y ninguna consulta ${a.cuantos === 1 ? 'lo' : 'los'} nombra. El más nuevo dio ${conComa(a.punto.valor, analisis.decimales)} ${analisis.unidad}, el ${cuando(a.punto.fecha)}.`,
      toca: c?.toca ?? 'clinica',
      de: c?.de ?? [a.punto.hecho.id],
      encontrado: 'solo',
    };
  });
  return [...solo, ...ANOTADO.map((a): LoAbierto => ({ ...a, encontrado: 'anotado' }))];
}

/** Dónde va cada punto y qué alto tiene la escala: de 0 a 1. */
export interface Trazado {
  readonly desde: string;
  readonly hasta: string;
  readonly x: (fecha: string) => number;
  readonly y: (valor: number) => number;
  readonly anios: readonly string[];
}
export function trazado(serie: readonly PuntoDeLaSerie[], hoy: string = HOY): Trazado | null {
  const primero = serie[0];
  if (!primero) return null;
  const desde = `${primero.fecha.slice(0, 7)}-01`;
  const total = Math.max(1, diasEntre(desde, hoy) ?? 1);
  const todos = serie.flatMap((p) => [p.valor, ...[p.rango?.desde, p.rango?.hasta].filter((v): v is number => typeof v === 'number')]);
  const [min, max] = [Math.min(...todos), Math.max(...todos)];
  const aire = (max - min || Math.abs(max) || 1) * 0.14;
  const abajo = Math.max(0, min - aire);
  const arriba = max + aire;
  const anios: string[] = [];
  for (let a = Number(desde.slice(0, 4)) + 1; `${a}-01-01` <= hoy; a++) anios.push(`${a}-01-01`);
  return { desde, hasta: hoy, x: (f) => Math.min(1, Math.max(0, (diasEntre(desde, f) ?? 0) / total)), y: (v) => (v - abajo) / (arriba - abajo), anios };
}

/** Las piezas del cuerpo que se encienden. Los nombres son los de `public/clinica-3d/cuerpo.json`. */
export interface EnElCuerpo {
  readonly luz: readonly string[];
  /** A qué se acerca. Sin eso, se ve el cuerpo entero. */
  readonly foco?: readonly string[];
  /** Cuánto se ve, en metros. */
  readonly alto?: number;
  readonly giro?: number;
  readonly arriba?: number;
  /** Los huesos, llenos y no de vidrio. */
  readonly huesos?: boolean;
  /** Cómo se llama lo encendido, para decirlo. */
  readonly dicho: string;
}
const SANGRE = ['corazon_d', 'corazon_i', 'aorta', 'art_brazos', 'art_piernas', 'art_tronco', 'art_cabeza'];
const TIROIDES: EnElCuerpo = { luz: ['tiroides'], foco: ['tiroides'], alto: 0.7, dicho: 'La tiroides' };
const MANOS: EnElCuerpo = { luz: ['h_palma', 'MANOS'], dicho: 'Las manos y las muñecas' };
export const ENTERO: EnElCuerpo = { luz: [], dicho: 'El cuerpo entero' };
/** Dónde se mira cada cosa: un valor, un renglón de la hoja o algo que quedó abierto. */
export const DONDE: Readonly<Record<string, EnElCuerpo>> = {
  creatinina: { luz: ['rinones'], foco: ['rinones'], alto: 1.15, dicho: 'Los riñones' },
  hemoglobina: { luz: SANGRE, dicho: 'El corazón y las arterias' },
  tsh: TIROIDES,
  potasio: { luz: ['corazon_d', 'corazon_i', 'rinones'], foco: ['corazon_d', 'rinones'], alto: 1.15, dicho: 'El corazón y los riñones' },
  pcr: MANOS,
  peso: { luz: ['PIEL'], dicho: 'El cuerpo entero' },
  'repetir-tsh': TIROIDES,
  'repetir-eco': TIROIDES,
  'repetir-densitometria': { luz: ['LUMBAR', 'h_femur'], foco: ['h_femur', 'LUMBAR'], alto: 1.25, dicho: 'La columna lumbar y los fémures' },
  ibuprofeno: { luz: ['estomago', 'rinones'], foco: ['estomago', 'rinones'], alto: 1.15, dicho: 'El estómago y los riñones' },
  levotiroxina: TIROIDES,
  'papel-del-94': { luz: ['higado'], foco: ['higado'], alto: 1.15, dicho: 'El hígado: la vesícula va debajo' },
  'Tendón roto en el hombro derecho': { luz: ['m_supraes-'], foco: ['HOMBRO'], alto: 0.6, giro: -2.5, arriba: 0.35, huesos: true, dicho: 'El supraespinoso derecho, desde atrás' },
  'Artritis reumatoidea': MANOS,
  Hipertensión: { luz: ['corazon_d', 'corazon_i', 'aorta'], foco: ['corazon_d'], alto: 1.1, dicho: 'El corazón y la aorta' },
  Hipotiroidismo: TIROIDES,
};
