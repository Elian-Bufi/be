/**
 * «Evolución» de Antropometría, la vista principal (propuesta de Antropometría del 2026-12-02, aprobada en su dirección):
 * una tabla con todas las medidas y todas las tomas del período que ya se lee (API-ANT-06), más dos columnas, contra la
 * anterior y contra la primera. Al elegir una fila se abre su gráfico (`todas-las-medidas-en-pantalla.tsx`).
 *
 * Reglas, las mismas de la evolución y de «Desde el inicio» (`desde-el-inicio.ts`):
 * - **Un grupo de comparabilidad por fila**: el de la observación más reciente de la medida (`grupoVigente`). Una toma
 *   con otro protocolo, método o unidad lleva su valor marcado y no entra en las restas (REG-06-162/164).
 * - **La diferencia es una resta** con su signo y su unidad; un % en puntos (`diferenciaEnPuntos`). Sin flechas, sin
 *   colores de juicio y sin «se mantiene»: decir que un cambio es ruido necesita el error de medición de quien mide, y
 *   eso es una decisión abierta de Dirección.
 * - **Lo que no hay no se completa**: una toma sin la medida es una celda vacía, nunca un cero.
 *
 * Es puro: lo prueba `apps/web/test/evolucion-y-registro-diario.test.mjs`.
 */
import { compararPorCatalogo, grupoVigente, nombreDeMetodo, nombreDeMetrica, prepararSerie, tomasDelPeriodo, type DiferenciaDesdeOtraToma, type EvolucionResponse, type TomaDelPeriodo } from '@be/domain';
import { FUERA_DE_LA_TABLA } from '../../anthropometry/diferencia-en-puntos';

type Datos = EvolucionResponse['data'];

export type CeldaDeLaTabla =
  | { readonly tipo: 'valor'; readonly valor: number }
  /** La toma no tiene la medida: una celda vacía, no un cero. */
  | { readonly tipo: 'sin' }
  /** La toma la tiene con otro protocolo, método o unidad: se ve, marcada, y no entra en las restas. */
  | { readonly tipo: 'otro-grupo'; readonly valor: number; readonly unidad: string };

export interface FilaDeTodasLasMedidas {
  readonly metrica: string;
  readonly nombre: string;
  /** El método de un resultado de fórmula, con su nombre del catálogo; `null` en una medición. */
  readonly metodo: string | null;
  readonly unidad: string;
  readonly derivada: boolean;
  /** Una celda por toma del período, en el orden de las tomas. */
  readonly celdas: readonly CeldaDeLaTabla[];
  /** La última del grupo contra la anterior del mismo grupo; `null` con una sola. */
  readonly contraLaAnterior: DiferenciaDesdeOtraToma | null;
  /** La última contra la primera del período, del mismo grupo; `null` con una sola. */
  readonly contraLaPrimera: DiferenciaDesdeOtraToma | null;
  /** Hay tomas con la medida en otro grupo: la fila lo dice. */
  readonly conOtroGrupo: boolean;
}

export interface TodasLasMedidas {
  readonly tomas: readonly TomaDelPeriodo[];
  readonly medidas: readonly FilaDeTodasLasMedidas[];
  readonly resultados: readonly FilaDeTodasLasMedidas[];
}

const restaEntre = (antes: { valor: number; fecha: string }, despues: { valor: number; fecha: string }, unidad: string): DiferenciaDesdeOtraToma => ({
  delta: Number((despues.valor - antes.valor).toPrecision(12)),
  unidad,
  desde: antes.fecha,
  dias: Math.round((Date.parse(`${despues.fecha}T12:00:00Z`) - Date.parse(`${antes.fecha}T12:00:00Z`)) / 86_400_000),
});

/** Todas las medidas del período, por toma, en el orden del catálogo: primero las mediciones, después los resultados. */
export function todasLasMedidas(datos: Datos): TodasLasMedidas {
  const tomas = tomasDelPeriodo(datos);
  const filas = [...datos.metrics]
    .filter((m) => !FUERA_DE_LA_TABLA.has(m.metricCode))
    .sort((a, b) => compararPorCatalogo(a.metricCode, b.metricCode))
    .flatMap((m): FilaDeTodasLasMedidas[] => {
      const serie = prepararSerie(m, datos.period.timeZone);
      const delPeriodo = serie.observaciones.filter((o) => o.fecha >= datos.period.start && o.fecha <= datos.period.end);
      const ultima = delPeriodo[delPeriodo.length - 1];
      const grupo = ultima ? grupoVigente(serie, ultima.punto.comparabilityGroup) : null;
      if (!ultima || grupo === null) return [];
      const unidad = ultima.grupo?.unit ?? ultima.punto.unit;
      let conOtroGrupo = false;
      const celdas = tomas.map((t): CeldaDeLaTabla => {
        // La vigente de esa toma: la última de su evaluación (en el grupo de la fila si la tiene).
        const deLaToma = delPeriodo.filter((o) => o.punto.sourceEvaluationId === t.evaluacionId);
        const delGrupo = deLaToma.filter((o) => o.punto.comparabilityGroup === grupo);
        const enElGrupo = delGrupo[delGrupo.length - 1];
        if (enElGrupo) return { tipo: 'valor', valor: enElGrupo.punto.value };
        const otra = deLaToma[deLaToma.length - 1];
        if (!otra) return { tipo: 'sin' };
        conOtroGrupo = true;
        return { tipo: 'otro-grupo', valor: otra.punto.value, unidad: otra.grupo?.unit ?? otra.punto.unit };
      });
      const conValor = celdas.flatMap((c, i) => (c.tipo === 'valor' ? [{ valor: c.valor, fecha: tomas[i]!.fecha }] : []));
      const ult = conValor[conValor.length - 1]!;
      const anterior = conValor[conValor.length - 2];
      const primera = conValor[0]!;
      const metodoId = ultima.grupo?.methodVersionId ?? null;
      return [
        {
          metrica: m.metricCode,
          nombre: nombreDeMetrica(m.metricCode),
          metodo: metodoId ? (nombreDeMetodo(metodoId) ?? null) : null,
          unidad,
          derivada: ultima.punto.dataClass === 'DERIVED',
          celdas,
          contraLaAnterior: anterior ? restaEntre(anterior, ult, unidad) : null,
          contraLaPrimera: conValor.length > 1 ? restaEntre(primera, ult, unidad) : null,
          conOtroGrupo,
        },
      ];
    });
  return { tomas, medidas: filas.filter((f) => !f.derivada), resultados: filas.filter((f) => f.derivada) };
}

/**
 * Lo que lee el lector de pantalla del botón de una fila: «Cintura, en cm: 81,5 el 14 mar, … 78,4 el 28 nov; sin medir el
 * 23 may. Contra la anterior, −0,6 cm; contra la primera, −3,1 cm.». Los números con la coma del país.
 */
export function lecturaDeLaFila(
  f: FilaDeTodasLasMedidas,
  tomas: readonly TomaDelPeriodo[],
  formato: { readonly numero: (v: number) => string; readonly fecha: (f: string) => string; readonly diferencia: (d: DiferenciaDesdeOtraToma) => string },
): string {
  const valores = f.celdas.flatMap((c, i) => (c.tipo === 'valor' ? [`${formato.numero(c.valor)} el ${formato.fecha(tomas[i]!.fecha)}`] : []));
  const sin = f.celdas.flatMap((c, i) => (c.tipo === 'sin' ? [formato.fecha(tomas[i]!.fecha)] : []));
  const otros = f.celdas.flatMap((c, i) => (c.tipo === 'otro-grupo' ? [formato.fecha(tomas[i]!.fecha)] : []));
  const partes = [
    `${f.nombre}${f.metodo ? `, ${f.metodo}` : ''}, en ${f.unidad}: ${valores.join(', ')}.`,
    sin.length > 0 ? `Sin medir el ${sin.join(', ')}.` : null,
    otros.length > 0 ? `Con otro protocolo o método el ${otros.join(', ')}: no se resta.` : null,
    f.contraLaAnterior && f.contraLaPrimera ? `Contra la anterior, ${formato.diferencia(f.contraLaAnterior)}; contra la primera, ${formato.diferencia(f.contraLaPrimera)}.` : 'Una sola toma con esta medida: no hay con qué restar.',
  ];
  return partes.filter(Boolean).join(' ');
}
