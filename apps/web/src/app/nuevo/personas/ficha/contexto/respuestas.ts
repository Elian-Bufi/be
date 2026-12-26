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
