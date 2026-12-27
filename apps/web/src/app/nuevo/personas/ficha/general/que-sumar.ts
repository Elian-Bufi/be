/**
 * Lo que se puede sumar como banda, con cuánto hay de cada cosa en las fechas que se miran. Sin React ni red
 * (`test/nuevo-ficha-general.test.mjs`).
 * - **Se ofrece lo que esa persona tiene:** los ejercicios que hizo y las medidas que alguna toma trae. Si en esas fechas no hay, se dice.
 * - **De un ejercicio se suma una cosa por vez** (su carga, sus repeticiones, el RIR…): la primera que todavía no se esté mirando.
 */
import { nombreDeZona, numero, ordenDeZona, ZONAS_MUSCULARES } from '@be/domain';
import { loBuscado, loDice } from '../../../piezas/como-se-busca';
import type { Area } from '../../lectura';
import { medidasDe, pesoEnPartes, sumaDePliegues, type Toma } from './antropometria';
import { ejerciciosDe, enEsasFechas, enSesiones, quePuedeVerse, semanaPromedio, semanasDe, vecesDe, type Sesion, type ZonasDeCadaUno } from './entrenamiento';
import { claveDe, MACROS, type Muestra, type Rango } from './mirada';
import { NOMBRE_DE_LA_MEDIDA, type LoComido } from './nutricion';

export interface LoQueSeSuma {
  /** Una por renglón: la de un ejercicio no cambia aunque se mire otra cosa de él. */
  readonly clave: string;
  readonly nombre: string;
  readonly detalle: string;
  readonly muestra: Muestra;
  /** Lleva su foto. */
  readonly ejercicio: string | null;
  /** Ya hay una banda igual. */
  readonly esta: boolean;
}
export interface GrupoParaSumar {
  readonly clave: string;
  readonly area: Area;
  readonly titulo: string;
  readonly hay: readonly LoQueSeSuma[];
}
export interface DeDondeSeSuma {
  readonly areas: readonly Area[];
  readonly rango: Rango;
  readonly comido: LoComido;
  readonly sesiones: readonly Sesion[];
  readonly tomas: readonly Toma[];
  readonly zonas: ZonasDeCadaUno;
  /** Las que ya se miran, cada una con su ejercicio dicho (`conSuEjercicio`). */
  readonly bandas: readonly Muestra[];
}

/** El renglón de una banda en la lista. */
export const claveDelRenglon = (m: Muestra): string => ('ejercicio' in m ? `e.ej.${m.ejercicio ?? ''}` : claveDe(m));
const enTomas = (n: number): string => (n === 0 ? 'ninguna toma en estas fechas' : n === 1 ? '1 toma' : `${numero(n)} tomas`);

export function loQueSePuedeSumar({ areas, rango, comido, sesiones, tomas, zonas, bandas }: DeDondeSeSuma): GrupoParaSumar[] {
  const puestas = new Set(bandas.map(claveDe));
  const renglon = (muestra: Muestra, nombre: string, detalle: string, ejercicio: string | null = null): LoQueSeSuma => ({ clave: claveDelRenglon(muestra), nombre, detalle, muestra, ejercicio, esta: puestas.has(claveDe(muestra)) });
  const grupos: GrupoParaSumar[] = [];

  if (areas.includes('nutricion')) {
    const dias = comido.puntos.filter((p) => p.date >= rango.desde && p.date <= rango.hasta).length;
    grupos.push({
      clave: 'nutricion',
      area: 'nutricion',
      titulo: 'Lo que come',
      hay: [
        renglon({ area: 'nutricion', que: 'kcal' }, 'Calorías', dias === 0 ? 'ningún día registrado en estas fechas' : dias === 1 ? '1 día registrado' : `${numero(dias)} días registrados`),
        renglon({ area: 'nutricion', que: 'macros' }, 'Los tres macros', 'proteínas, carbohidratos y grasas, juntos'),
        ...MACROS.map((m) => renglon({ area: 'nutricion', que: m }, NOMBRE_DE_LA_MEDIDA[m], 'con su objetivo')),
      ],
    });
  }

  if (areas.includes('entrenamiento')) {
    const deEsasFechas = enEsasFechas(sesiones, rango);
    const enElRango = new Map(ejerciciosDe(deEsasFechas).map((e) => [e.id, e.sesiones]));
    const deUno = (id: string): Muestra => {
      const veces = vecesDe(deEsasFechas, id);
      const seVen = quePuedeVerse(veces.length > 0 ? veces : vecesDe(sesiones, id));
      const que = seVen.find((q) => !puestas.has(claveDe({ area: 'entrenamiento', que: q, ejercicio: id }))) ?? seVen[0]!;
      return { area: 'entrenamiento', que, ejercicio: id };
    };
    // Primero los de estas fechas; después, los que hizo antes.
    const suyos = ejerciciosDe(sesiones).sort((a, b) => (enElRango.get(b.id) ?? 0) - (enElRango.get(a.id) ?? 0));
    grupos.push({
      clave: 'ejercicios',
      area: 'entrenamiento',
      titulo: 'Ejercicios',
      hay: [
        renglon({ area: 'entrenamiento', que: 'todos' }, 'Todos los ejercicios', 'las series de cada semana'),
        ...suyos.map((e) => renglon(deUno(e.id), e.nombre, enElRango.has(e.id) ? enSesiones(enElRango.get(e.id)!) : 'ninguna sesión en estas fechas', e.id)),
      ],
    });
    if (zonas.size > 0) {
      const { series } = semanaPromedio(semanasDe(sesiones, rango), zonas);
      grupos.push({
        clave: 'musculos',
        area: 'entrenamiento',
        titulo: 'Series de un músculo',
        hay: [...ZONAS_MUSCULARES]
          .sort((a, b) => ordenDeZona(a.zoneId) - ordenDeZona(b.zoneId))
          .map(({ zoneId }) => {
            const n = series.get(zoneId) ?? 0;
            return renglon({ area: 'entrenamiento', que: 'musculo', zona: zoneId }, nombreDeZona(zoneId) ?? zoneId, n === 0 ? 'sin series en estas fechas' : `${numero(n, 1)} por semana, en promedio`);
          }),
      });
    }
  }

  if (areas.includes('antropometria') && tomas.length > 0) {
    const deEsasFechas = enEsasFechas(tomas, rango);
    const cuantas = new Map(medidasDe(deEsasFechas).map((m) => [m.codigo, m.tomas]));
    const pliegues = sumaDePliegues(tomas);
    grupos.push({
      clave: 'medidas',
      area: 'antropometria',
      titulo: 'Lo que se mide',
      hay: [
        ...(pesoEnPartes(tomas) ? [renglon({ area: 'antropometria', que: 'kilos' }, 'El peso, en partes', 'grasa, músculo y resto, en kilos'), renglon({ area: 'antropometria', que: 'porcentaje' }, 'El peso, de cada 100', 'grasa, músculo y resto, en porcentaje')] : []),
        ...(pliegues ? [renglon({ area: 'antropometria', que: 'pliegues' }, 'Suma de pliegues', enTomas(cuantas.get(pliegues) ?? 0))] : []),
        ...medidasDe(tomas)
          .filter((m) => m.codigo !== pliegues)
          .map((m) => renglon({ area: 'antropometria', que: 'medida', medida: m.codigo }, m.nombre, enTomas(cuantas.get(m.codigo) ?? 0))),
      ],
    });
  }
  return grupos;
}

/** Los renglones que dicen lo buscado, en su grupo; con el nombre del grupo también se encuentran los suyos. */
export function buscarQueSumar(grupos: readonly GrupoParaSumar[], texto: string): GrupoParaSumar[] {
  const buscado = loBuscado(texto);
  return buscado.length === 0 ? [...grupos] : grupos.map((g) => ({ ...g, hay: g.hay.filter((r) => loDice(`${r.nombre} ${g.titulo}`, buscado)) })).filter((g) => g.hay.length > 0);
}

/** Con qué se abre: el ejercicio que más hizo de los que todavía no se miran; si no entrena, la primera medida que falte. */
export function conQueSeEmpieza(grupos: readonly GrupoParaSumar[], bandas: readonly Muestra[]): Muestra | null {
  const libres = grupos.flatMap((g) => g.hay).filter((r) => !r.esta);
  const mirados = new Set(bandas.map(claveDelRenglon));
  return (libres.find((r) => r.ejercicio !== null && !mirados.has(r.clave)) ?? libres.find((r) => r.muestra.area === 'antropometria') ?? libres[0])?.muestra ?? null;
}

const DE_UN_EJERCICIO = {
  carga: 'La serie de más carga de cada sesión.',
  rm: 'Lo que BE estima con la serie de más carga, solo en los básicos con barra. No es una prueba de máxima.',
  reps: 'Cada punto es una serie. La franja, lo que indicaba el plan; hueco, lo que quedó afuera.',
  rir: 'Cada punto es una serie. La línea, el RIR que indicaba el plan; hueco, lo que quedó afuera.',
  series: 'Cada columna es una sesión: el contorno es lo que indicaba y el relleno, lo que hizo.',
} as const;
/** Qué es cada cosa del dibujo, en un renglón. `lejos`: con tantos días que cada cosa se dibuja de su semana. */
export function comoSeDibuja(m: Muestra, lejos: boolean): string {
  if (m.area === 'nutricion') return m.que === 'macros' || lejos ? 'La media de cada semana con cuatro días o más. Punteado, el objetivo.' : 'Cada punto es un día; hueco, si falta alguna cantidad. La raya es la media de una semana con cuatro días o más.';
  if (m.area === 'antropometria') return m.que === 'kilos' || m.que === 'porcentaje' ? 'De qué está hecho el peso de cada toma, según las ecuaciones elegidas.' : 'Lo que dio cada toma. Entre una y otra no se sabe.';
  if (m.que === 'todos') return 'Las series de cada semana: el contorno es lo que indicaban las sesiones y el relleno, lo que hizo.';
  if (m.que === 'musculo') return 'Las series de cada semana: una si el músculo es el principal del ejercicio y media si acompaña. El contorno, lo que indica el plan.';
  return DE_UN_EJERCICIO[m.que];
}
