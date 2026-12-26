/**
 * Lo que respondió la persona, ordenado para leerlo de un vistazo, sin React (`test/nuevo-ficha-contexto.test.mjs`). Qué conviene tener
 * presente en cada área lo decide `loImportante`, del dominio; acá se separa lo que busca, que va primero y en sus palabras, se dice de
 * dónde sale cada cosa una sola vez y se compara un formulario con el anterior.
 */
import { loImportante, renglonesDelFormulario, type CuerpoDelContexto, type DatoImportante, type FormularioEnElContexto, type FuenteDelDato, type GrupoImportante, type HabitosCompartidosResponse } from '@be/domain';
import { AREA, AREAS, type Area } from '../../lectura';

type SusHabitos = HabitosCompartidosResponse['data'];

/** Lo de salud que no es de esa área va plegado, y un grupo con más de esto también: lo primero se ve sin correr nada. */
const PLEGADO = 'otros-salud';
const LO_QUE_BUSCA = 'busca';
const EN_SUS_PALABRAS = 'En sus palabras';

export interface ParaTenerPresente {
  /** Lo que escribió ella sobre lo que quiere. */
  readonly enSusPalabras: DatoImportante | null;
  readonly grupos: readonly (GrupoImportante & { readonly plegado: boolean })[];
  /** De dónde sale casi todo: se dice una vez, arriba. Lo que sale de otro lado lo dice en su renglón. */
  readonly fuente: FuenteDelDato | null;
}

const mismaFuente = (a: FuenteDelDato, b: FuenteDelDato): boolean => a.tipo === b.tipo && a.nombre === b.nombre && a.fecha === b.fecha;

function laQueMasSeRepite(datos: readonly DatoImportante[]): FuenteDelDato | null {
  let mejor: { readonly fuente: FuenteDelDato; readonly veces: number } | null = null;
  for (const { fuente } of datos) {
    const veces = datos.filter((d) => mismaFuente(d.fuente, fuente)).length;
    if (!mejor || veces > mejor.veces) mejor = { fuente, veces };
  }
  return mejor?.fuente ?? null;
}

export function paraTenerPresente(
  area: Area,
  lo: { readonly formularios: readonly FormularioEnElContexto[]; readonly habitos: SusHabitos | null; readonly cuerpo: CuerpoDelContexto | null },
  formato: Parameters<typeof loImportante>[2],
): ParaTenerPresente {
  const vigentes = lo.habitos?.current ?? null;
  const todos = loImportante(AREA[area].alcance, { formularios: lo.formularios, habitos: vigentes ? { answers: vigentes.answers, recordedAt: vigentes.recordedAt } : null, cuerpo: lo.cuerpo }, formato);
  const enSusPalabras = todos.find((g) => g.clave === LO_QUE_BUSCA)?.datos.find((d) => d.pregunta === EN_SUS_PALABRAS) ?? null;
  const sinLaCita = todos.flatMap((g) => {
    const datos = g.datos.filter((d) => d !== enSusPalabras);
    return datos.length > 0 ? [{ ...g, datos, plegado: g.clave === PLEGADO }] : [];
  });
  // Lo que busca, primero; lo demás, en el orden del dominio, que empieza por la seguridad.
  const grupos = [...sinLaCita.filter((g) => g.clave === LO_QUE_BUSCA), ...sinLaCita.filter((g) => g.clave !== LO_QUE_BUSCA)];
  return { enSusPalabras, grupos, fuente: laQueMasSeRepite([...(enSusPalabras ? [enSusPalabras] : []), ...grupos.flatMap((g) => g.datos)]) };
}

type Respondida = FormularioEnElContexto['sections'][number]['answers'][number];
/** El motivo de cada alimento, con el nombre que trae el texto. `null`: el texto no es el que se esperaba, y no se toca. */
function motivosDe({ answer, text }: Respondida): (string | null)[] | null {
  if (answer.type !== 'FOODS') return null;
  const nombres = answer.foods.map((a) => a.name.trim());
  const motivos: (string | null)[] = [];
  let i = 0;
  for (const [k, a] of answer.foods.entries()) {
    const sigue = k + 1 < nombres.length ? `, ${nombres[k + 1]}` : '';
    if (!text.startsWith(nombres[k]!, i)) return null;
    i += nombres[k]!.length;
    if (!a.reason) motivos.push(null);
    else {
      const fin = sigue ? text.indexOf(`)${sigue}`, i) : text.length - 1;
      if (!text.startsWith(' (', i) || fin < i + 2 || text[fin] !== ')') return null;
      motivos.push(text.slice(i + 2, fin));
      i = fin + 1;
    }
    if (sigue) i += 2;
  }
  return i === text.length ? motivos : null;
}
/** Después de los dos puntos va en minúscula, salvo que tenga otra mayúscula: puede ser una marca o una sigla. */
const enElRenglon = (nombre: string): string => (/\p{Lu}/u.test(nombre.slice(1)) ? nombre : nombre.charAt(0).toLocaleLowerCase('es') + nombre.slice(1));

/** «Por elección: carne vacuna, pollo, cerdo; Me cae mal: leche»: cada motivo se dice una vez, y no al lado de cada alimento. */
export function conCadaMotivoUnaVez(f: FormularioEnElContexto): FormularioEnElContexto {
  const una = (r: Respondida): Respondida => {
    const motivos = motivosDe(r);
    if (r.answer.type !== 'FOODS' || !motivos?.some((m) => m !== null)) return r;
    const { foods } = r.answer;
    const deCada = [...new Set(motivos)].sort((a, b) => Number(a !== null) - Number(b !== null)).map((m) => {
      const suyos = foods.flatMap((a, i) => (motivos[i] === m ? [a.name.trim()] : []));
      return m === null ? suyos.join(', ') : `${m}: ${suyos.map(enElRenglon).join(', ')}`;
    });
    return { ...r, text: deCada.join('; ') };
  };
  return { ...f, sections: f.sections.map((s) => ({ ...s, answers: s.answers.map(una) })) };
}

export const esDeLaFuente = (d: Pick<DatoImportante, 'fuente'>, fuente: FuenteDelDato | null): boolean => fuente !== null && mismaFuente(d.fuente, fuente);

/** «En «Cómo comés hoy», el 13 dic 2025». */
export function diceLaFuente(f: FuenteDelDato, dia: (iso: string) => string): string {
  const donde = f.tipo === 'FORMULARIO' ? `En «${f.nombre}»` : f.tipo === 'HABITOS' ? 'En sus hábitos' : 'De su última toma';
  return [`${donde}, el ${dia(f.fecha)}`, f.corregida ? 'lo corrigió después' : null, f.cargadaConElProfesional ? 'lo cargaron juntos y lo confirmó' : null].filter(Boolean).join('; ');
}

/** Desde qué área se mira: la de la pestaña; en General y en Revisiones, la primera que se ve. */
export const areaDeEntrada = (mirando: Area | null, areas: readonly Area[]): Area | null => (mirando !== null && areas.includes(mirando) ? mirando : (AREAS.find((a) => areas.includes(a)) ?? null));

// ─── Qué cambió ───────────────────────────────────────────────────────────────────────────────

export interface Cambio {
  readonly clave: string;
  readonly pregunta: string;
  /** `null`, no la había respondido. */
  readonly antes: string | null;
  readonly ahora: string | null;
}
export interface CambiosDeUnFormulario {
  readonly nombre: string;
  readonly de: string;
  readonly a: string;
  readonly cambios: readonly Cambio[];
}

const porCodigo = (f: FormularioEnElContexto) =>
  new Map(
    renglonesDelFormulario(f)
      .flatMap((s) => s.renglones)
      // Lo que se cuida al mostrar no se pone en una tabla de cambios.
      .filter((r) => !r.sensible)
      .map((r) => [r.clave.slice(r.clave.indexOf('#') + 1), r] as const),
  );

/** De cada formulario que respondió más de una vez, lo que cambió de la anterior a la última. Sin decir si es mejor o peor. */
export function queCambio(formularios: readonly FormularioEnElContexto[]): CambiosDeUnFormulario[] {
  const porPlantilla = new Map<string, FormularioEnElContexto[]>();
  for (const f of formularios) porPlantilla.set(f.templateKey, [...(porPlantilla.get(f.templateKey) ?? []), f]);
  return [...porPlantilla.values()].flatMap((suyos) => {
    const [ultimo, anterior] = [...suyos].sort((a, b) => b.answeredAt.localeCompare(a.answeredAt));
    if (!ultimo || !anterior) return [];
    const [ahora, antes] = [porCodigo(ultimo), porCodigo(anterior)];
    const cambios = [...new Set([...ahora.keys(), ...antes.keys()])].flatMap((clave): Cambio[] => {
      const [a, d] = [antes.get(clave), ahora.get(clave)];
      return a?.respuesta === d?.respuesta ? [] : [{ clave, pregunta: (d ?? a)!.pregunta, antes: a?.respuesta ?? null, ahora: d?.respuesta ?? null }];
    });
    return [{ nombre: ultimo.templateName, de: anterior.answeredAt, a: ultimo.answeredAt, cambios }];
  });
}

/** Los pedidos que se miran en «Pedidos». */
export const CUALES = ['todas', 'sin-responder', 'respondidas'] as const;
export type Cuales = (typeof CUALES)[number];
export const losQueSeMiran = <S extends { readonly status: 'PENDING' | 'RESPONDED' }>(solicitudes: readonly S[], cuales: Cuales): readonly S[] =>
  cuales === 'todas' ? solicitudes : solicitudes.filter((s) => (s.status === 'PENDING') === (cuales === 'sin-responder'));
