/**
 * Los números de las bandas que se miran, semana por semana o día por día, para la tabla de «Cómo se lee». Sin React ni red
 * (`test/nuevo-ficha-general.test.mjs`).
 * - **Cada celda sale de la misma cuenta que la banda** (`leer.ts`): con esas fechas a la vista, la banda diría lo mismo.
 * - **Lo que falta va con palabras,** nunca con un cero ni con un guion.
 */
import { fechasDelRango, numero, semanasDelPeriodo } from '@be/domain';
import type { Area } from '../../lectura';
import { NOMBRE_DE_LA_PARTE_DEL_PESO, pesoEnPartes, queMedida, sumaDePliegues, type Composicion, type Toma } from './antropometria';
import { ejerciciosDe, elDeSiempre, enEsasFechas, enSesiones, losNombres, realizada, type Sesion, type ZonasDeCadaUno } from './entrenamiento';
import { elTrabajo, leerElPeso, leerElTrabajo, leerLoComido, leerUnaMedida, queDelTrabajo, sinLeerEn, type IndicadasPorSemana, type Lectura } from './leer';
import type { Muestra, Rango } from './mirada';
import { estadoDelDia, medidasDe, NOMBRE_DE_LA_MEDIDA, resumenDe, unidadDe, type LoComido, type Medida } from './nutricion';
import { nombreDeLaBanda } from './vistas';

export interface LoQueSeLee {
  readonly comido: Readonly<Record<Medida, LoComido>>;
  readonly sesiones: readonly Sesion[];
  readonly zonas: ZonasDeCadaUno;
  readonly indicadas: IndicadasPorSemana;
  readonly tomas: readonly Toma[];
  /** De qué fechas falta leer cada cosa. */
  readonly sinLeer: LoSinLeer;
}
export interface LoSinLeer {
  readonly comido: Readonly<Record<Medida, readonly Rango[]>>;
  readonly sesiones: readonly Rango[];
  readonly tomas: readonly Rango[];
}
export interface Celda {
  readonly dice: string;
  /** No es un número: es lo que hay en su lugar. */
  readonly falta: boolean;
  /** Algo que cambia cómo se lee ese número: «subtotal». */
  readonly nota: string | null;
}
export interface Columna {
  readonly clave: string;
  readonly area: Area;
  readonly nombre: string;
  readonly unidad: string;
  readonly deLaSemana: (r: Rango) => Celda;
  readonly delDia: (dia: string) => Celda;
}
const conCifra = (dice: string, nota: string | null = null): Celda => ({ dice, falta: false, nota });
const queFalta = (dice: string): Celda => ({ dice, falta: true, nota: null });
export const SIN_LEER = 'Sin leer';
/** De las fechas que faltan leer no se dice que no haya nada, ni una cuenta a la que le falta una parte. */
function siSeLeyo(c: Columna, faltan: readonly Rango[]): Columna {
  if (faltan.length === 0) return c;
  return { ...c, deLaSemana: (r) => (sinLeerEn(faltan, r) ? queFalta(SIN_LEER) : c.deLaSemana(r)), delDia: (dia) => (sinLeerEn(faltan, { desde: dia, hasta: dia }) ? queFalta(SIN_LEER) : c.delDia(dia)) };
}
/** Si de lo que muestran esas bandas falta leer algo de esas fechas. */
export const faltaLeer = (area: Area, bandas: readonly Muestra[], { sinLeer }: Pick<LoQueSeLee, 'sinLeer'>, rango: Rango): boolean =>
  (area === 'nutricion' ? ['kcal' as const, ...bandas.flatMap((m) => (m.area === 'nutricion' ? medidasDe(m.que) : []))].map((m) => sinLeer.comido[m]) : [area === 'entrenamiento' ? sinLeer.sesiones : sinLeer.tomas]).some((faltan) => sinLeerEn(faltan, rango));
/** La unidad va arriba; si esa vez fue otra, con el número. */
const deLaLectura = (l: Lectura, unidad: string, nota: string | null = null): Celda => (l.esNumero ? conCifra((l.unidad === 'kg' || l.unidad === 'lb') && l.unidad !== unidad ? `${l.cifra} ${l.unidad}` : l.cifra, nota) : queFalta(l.cifra));

function deLoQueComio(lo: LoComido, medida: Medida, hoy: string): Columna {
  const unidad = unidadDe(medida);
  return {
    clave: `n.${medida}`,
    area: 'nutricion',
    nombre: NOMBRE_DE_LA_MEDIDA[medida],
    unidad,
    deLaSemana: (r) => deLaLectura(leerLoComido(lo, medida, r, hoy, null), unidad, r.desde === hoy ? 'hasta ahora' : null),
    delDia: (dia) => {
      const p = lo.porDia.get(dia);
      return deLaLectura(leerLoComido(lo, medida, { desde: dia, hasta: dia }, hoy, dia), unidad, dia === hoy ? 'hasta ahora' : p && estadoDelDia(p) === 'parte' ? 'subtotal' : null);
    },
  };
}
const deLasSesiones = (sesiones: readonly Sesion[]): Columna => ({
  clave: 'e.sesiones',
  area: 'entrenamiento',
  nombre: 'Sesiones',
  unidad: '',
  deLaSemana: (r) => {
    const suyas = enEsasFechas(sesiones, r);
    const sinHacer = suyas.length - suyas.filter(realizada).length;
    return suyas.length === 0 ? queFalta('Sin sesiones') : conCifra(numero(suyas.length - sinHacer), sinHacer > 0 ? `y ${numero(sinHacer)} sin realizar` : null);
  },
  delDia: (dia) => {
    const suyas = sesiones.filter((s) => s.dia === dia);
    const sinHacer = suyas.filter((s) => !realizada(s));
    const cual = sinHacer.length < suyas.length ? `${losNombres(sinHacer)}, sin realizar` : suyas.length === 1 ? 'no la realizó' : 'no las realizó';
    return suyas.length === 0 ? queFalta('Sin sesión') : conCifra(losNombres(suyas), sinHacer.length === 0 ? null : cual);
  },
});

function delPesoEnPartes(todas: readonly Toma[], partes: NonNullable<ReturnType<typeof pesoEnPartes>>, enPorcentaje: boolean, hoy: string): Columna[] {
  const de = (r: Rango): Composicion | null => leerElPeso(partes, enEsasFechas(todas, r), hoy, null).de;
  const columna = (clave: string, nombre: string, unidad: string, valor: (c: Composicion) => number | null): Columna => {
    const celda = (r: Rango): Celda => {
      const c = de(r);
      const v = c && valor(c);
      return !c ? queFalta('Sin toma') : v === null ? queFalta('Sin separar') : conCifra(numero(v, 1));
    };
    return { clave, area: 'antropometria', nombre, unidad, deLaSemana: celda, delDia: (dia) => celda({ desde: dia, hasta: dia }) };
  };
  const enSuUnidad = (v: number | null, c: Composicion): number | null => (v === null ? null : enPorcentaje ? (v / c.peso) * 100 : v);
  const unidad = enPorcentaje ? 'por ciento del peso' : 'kg';
  const sufijo = enPorcentaje ? '.de100' : '';
  return [
    columna('a.peso', 'Peso', 'kg', (c) => c.peso),
    columna(`a.grasa${sufijo}`, NOMBRE_DE_LA_PARTE_DEL_PESO.grasa, unidad, (c) => enSuUnidad(c.grasa, c)),
    ...(partes.musculo ? [columna(`a.musculo${sufijo}`, NOMBRE_DE_LA_PARTE_DEL_PESO.musculo, unidad, (c) => enSuUnidad(c.musculo, c))] : []),
  ];
}

const ORDEN: readonly Area[] = ['nutricion', 'entrenamiento', 'antropometria'];
/** Una por cada cosa que muestran las bandas, sin repetir, con las de una misma área juntas. */
export function columnasDe(bandas: readonly Muestra[], d: LoQueSeLee, rango: Rango, hoy: string): Columna[] {
  const suyos = ejerciciosDe(enEsasFechas(d.sesiones, rango));
  const deSiempre = elDeSiempre(d.sesiones, suyos, hoy);
  const nombres = new Map(ejerciciosDe(d.sesiones).map((e) => [e.id, e.nombre]));
  const partes = pesoEnPartes(d.tomas);
  const todas = bandas.flatMap((m): Columna[] => {
    if (m.area === 'nutricion') return medidasDe(m.que).map((medida) => siSeLeyo(deLoQueComio(d.comido[medida], medida, hoy), d.sinLeer.comido[medida]));
    if (m.area === 'antropometria') {
      const codigo = queMedida(m, d.tomas, partes, sumaDePliegues(d.tomas));
      if (codigo === null) return delPesoEnPartes(d.tomas, partes!, m.que === 'porcentaje', hoy);
      const unidad = d.tomas.flatMap((t) => t.medidas.get(codigo) ?? []).at(-1)?.unidad ?? '';
      const celda = (r: Rango): Celda => deLaLectura(leerUnaMedida(enEsasFechas(d.tomas, r), codigo, hoy, null).lectura, unidad);
      return [{ clave: `a.${codigo}`, area: 'antropometria', nombre: nombreDeLaBanda({ area: 'antropometria', que: 'medida', medida: codigo }, () => null), unidad, deLaSemana: celda, delDia: (dia) => celda({ desde: dia, hasta: dia }) }];
    }
    const { q } = queDelTrabajo(m, deSiempre, d.sesiones, rango);
    const entero = elTrabajo(d.sesiones, rango, q, d.zonas, d.indicadas);
    const unidad = entero.dibujo.forma === 'linea' ? (entero.dibujo.unidad ?? '') : '';
    const seMira: Muestra = 'ejercicio' in q ? { area: 'entrenamiento', que: q.que, ejercicio: q.ejercicio } : q.que === 'musculo' ? { area: 'entrenamiento', que: 'musculo', zona: q.zona } : { area: 'entrenamiento', que: 'todos' };
    return [
      {
        clave: `e.${JSON.stringify(q)}`,
        area: 'entrenamiento',
        nombre: q.que === 'todos' ? 'Series' : nombreDeLaBanda(seMira, (id) => nombres.get(id) ?? null),
        unidad,
        deLaSemana: (r) => deLaLectura(leerElTrabajo(q, elTrabajo(d.sesiones, r, q, d.zonas, d.indicadas), d.zonas, null), unidad),
        delDia: (dia) => {
          const l = leerElTrabajo(q, elTrabajo(d.sesiones, { desde: dia, hasta: dia }, q, d.zonas, d.indicadas), d.zonas, dia);
          // Sin ese ejercicio, la banda nombra la sesión de ese día. Acá la sesión ya tiene su columna.
          return !l.esNumero && d.sesiones.some((s) => s.dia === dia) ? queFalta('Sin registros') : deLaLectura(l, unidad);
        },
      },
    ];
  });
  const unaVez = [...new Map(todas.map((c) => [c.clave, c])).values()];
  return ORDEN.flatMap((area) => {
    const suyas = unaVez.filter((c) => c.area === area);
    if (area === 'nutricion') return suyas;
    const conSesiones = area === 'entrenamiento' && suyas.length > 0 ? [deLasSesiones(d.sesiones), ...suyas] : suyas;
    return conSesiones.map((c) => siSeLeyo(c, area === 'entrenamiento' ? d.sinLeer.sesiones : d.sinLeer.tomas));
  });
}

export interface Fila {
  readonly desde: string;
  readonly hasta: string;
  /** Sigue en curso. */
  readonly enCurso: boolean;
  /** Cuántos días registró comidas, de cuántos que ya pasaron. Solo por semana y si se mira lo que come. */
  readonly registro: string | null;
  readonly celdas: readonly Celda[];
}
/** De la más nueva a la más vieja. */
export function porSemana(columnas: readonly Columna[], d: LoQueSeLee, { desde, hasta }: Rango, hoy: string): Fila[] {
  const come = columnas.some((c) => c.area === 'nutricion');
  return semanasDelPeriodo(desde, hasta)
    .map((s): Fila => {
      const r = { desde: s.lunes < desde ? desde : s.lunes, hasta: s.domingo > hasta ? hasta : s.domingo };
      const lo = come ? resumenDe(d.comido.kcal, r, hoy) : null;
      return { ...r, enCurso: s.domingo >= hoy && r.desde <= hoy, registro: come && sinLeerEn(d.sinLeer.comido.kcal, r) ? SIN_LEER : lo && lo.dias > 0 ? `${numero(lo.conRegistro)} de ${numero(lo.dias)}` : null, celdas: columnas.map((c) => c.deLaSemana(r)) };
    })
    .reverse();
}
/** Los días con algo registrado, del más nuevo al más viejo: los vacíos no se escriben. */
export function porDia(columnas: readonly Columna[], d: LoQueSeLee, rango: Rango, hoy: string): Fila[] {
  const con = new Set([...(columnas.some((c) => c.area === 'nutricion') ? d.comido.kcal.porDia.keys() : []), ...(columnas.some((c) => c.area === 'entrenamiento') ? d.sesiones.map((s) => s.dia) : []), ...(columnas.some((c) => c.area === 'antropometria') ? d.tomas.map((t) => t.dia) : [])]);
  return fechasDelRango(rango.desde, rango.hasta)
    .filter((dia) => con.has(dia))
    .map((dia): Fila => ({ desde: dia, hasta: dia, enCurso: dia === hoy, registro: null, celdas: columnas.map((c) => c.delDia(dia)) }))
    .reverse();
}

/** Las celdas de un renglón. Si en dos o más seguidas de un área falta lo mismo, se dice una vez y ocupa el lugar de todas. */
export function juntarLoQueFalta(columnas: readonly Columna[], celdas: readonly Celda[]): { readonly clave: string; readonly celda: Celda; readonly cuantas: number }[] {
  const juntas: { clave: string; area: Area; celda: Celda; cuantas: number }[] = [];
  celdas.forEach((celda, i) => {
    const { clave, area } = columnas[i]!;
    const antes = juntas.at(-1);
    if (antes && celda.falta && antes.celda.falta && antes.area === area && antes.celda.dice === celda.dice) antes.cuantas += 1;
    else juntas.push({ clave, area, celda, cuantas: 1 });
  });
  return juntas;
}

/** Cuánto dato hay de cada área en esas fechas, en palabras. */
export function cuantoHay(area: Area, d: LoQueSeLee, rango: Rango, hoy: string): string {
  if (area === 'nutricion') {
    const { conRegistro, enteros, dias } = resumenDe(d.comido.kcal, rango, hoy);
    if (conRegistro === 0 && rango.desde <= hoy && hoy <= rango.hasta && d.comido.kcal.porDia.has(hoy)) return 'Registró comidas hoy, y el día sigue en curso.';
    return conRegistro === 0 ? 'No registró comidas en estas fechas.' : `Registró comidas ${numero(conRegistro)} de ${numero(dias)} días; ${enteros === 1 ? 'uno tiene' : `${numero(enteros)} tienen`} todas las cantidades.`;
  }
  if (area === 'entrenamiento') {
    const suyas = enEsasFechas(d.sesiones, rango);
    const hechas = suyas.filter(realizada).length;
    return suyas.length === 0 ? 'No registró sesiones en estas fechas.' : `Registró ${enSesiones(suyas.length)}${hechas < suyas.length ? `, ${numero(suyas.length - hechas)} sin realizar` : ''}.`;
  }
  const n = enEsasFechas(d.tomas, rango).length;
  return n === 0 ? 'No hay tomas en estas fechas.' : n === 1 ? 'Hay una sola toma: falta otra para ver un cambio.' : `Hay ${numero(n)} tomas.`;
}
