/**
 * Lo que dice cada banda en palabras: las cifras de esas fechas o, con el cursor en un día, las de ese día. Es lo que se lee al
 * costado del dibujo y lo que oye quien lo recorre con el teclado. Sin React ni red (`test/nuevo-ficha-general.test.mjs`).
 * - **Una cifra dice con qué se hizo:** la media, de cuántos días; las series, de cuántas sesiones.
 * - **Lo que falta se dice con palabras,** nunca con un cero ni con un guion.
 */
import { cantidad, numero, type VigenciaDePlan } from '@be/domain';
import { diaDelAnioEnCurso } from '../../../../../lib/formato';
import { faltantesEnPalabras } from '../../../../pro/advisees/graficos/nutricion/dias-de-nutricion';
import { cambioDe, cambioEnPalabras, type Composicion, type PesoEnPartes, type Toma } from './antropometria';
import type { AlPie, Columna, QueSeDibuja } from './dibujo-de-entrenamiento';
import { cuantasSeries, enEsasFechas, enSeries, enSesiones, laConto, losNombres, puntosDe, quePuedeVerse, realizada, serieEnPalabras, seriesDe, seriesPorMusculo, semanasDe, unidadDe, vecesDe, type PuntoDeUnDia, type Sesion, type VezDelEjercicio, type ZonasDeCadaUno } from './entrenamiento';
import type { DelEjercicio, MuestraDe, Rango } from './mirada';
import { estadoDelDia, objetivoDe, resumenDe, unidadDe as unidadDeLaMedida, valorDe, type LoComido, type Medida } from './nutricion';

export interface Lectura {
  /** El número grande. Sin número, lo que hay en su lugar: «Sin comidas». */
  readonly cifra: string;
  readonly esNumero: boolean;
  readonly unidad: string;
  readonly nota: string;
}
const conNumero = (cifra: string, unidad: string, nota: string): Lectura => ({ cifra, esNumero: true, unidad, nota });
const sinNumero = (cifra: string, nota: string): Lectura => ({ cifra, esNumero: false, unidad: '', nota });
/** Si de esas fechas falta leer algo: ahí «no hay» no se puede decir. */
export const sinLeerEn = (sinLeer: readonly Rango[], { desde, hasta }: Rango): boolean => sinLeer.some((t) => t.desde <= hasta && t.hasta >= desde);
/** Lo que se dice en su lugar. Un número sí se dice, pero no de cuántos días es ni que sea el último: eso no se sabe. */
export function siSeLeyo(l: Lectura, falta: boolean, leyendo: boolean): Lectura {
  if (!falta) return l;
  if (l.esNumero) return { ...l, nota: leyendo ? 'leyendo el resto de estas fechas' : 'solo de lo que se pudo leer' };
  return sinNumero(leyendo ? 'Leyendo…' : 'Sin leer', 'falta una parte de estas fechas');
}
/** Todo seguido, para quien no ve la pantalla. */
export const dicha = (l: Lectura): string => [`${l.cifra}${l.unidad ? ` ${l.unidad}` : ''}`, l.nota].filter(Boolean).join(', ');

// ─── Nutrición ────────────────────────────────────────────────────────────────────────────────

export function leerLoComido(lo: LoComido, medida: Medida, rango: Rango, hoy: string, dia: string | null): Lectura {
  const unidad = unidadDeLaMedida(medida);
  if (dia !== null) {
    const p = lo.porDia.get(dia);
    const [objetivo, enCurso] = [objetivoDe(lo, dia), dia === hoy ? 'hoy, hasta ahora' : null];
    if (!p) return sinNumero('Sin comidas', enCurso ? 'hoy, por ahora' : 'ese día no registró ninguna');
    if (p.value === null) return sinNumero('Sin cantidades', enCurso ?? 'registró comidas sin decir cuánto');
    const conQue = enCurso === null && estadoDelDia(p) === 'parte' ? `subtotal: ${faltantesEnPalabras(p) || 'falta algo'}` : null;
    return conNumero(valorDe(medida, p.value), unidad, [enCurso, conQue, // De un macro, su objetivo ya está en su renglón.
      objetivo === null || medida !== 'kcal' ? null : `objetivo ${valorDe(medida, objetivo)}`].filter(Boolean).join('; '));
  }
  const { media, enteros, conRegistro, dias } = resumenDe(lo, rango, hoy);
  if (conRegistro === 0 && rango.desde <= hoy && hoy <= rango.hasta && lo.porDia.has(hoy)) return dias === 0 ? leerLoComido(lo, medida, rango, hoy, hoy) : sinNumero('Solo hoy', 'el día sigue en curso: todavía no entra en la media');
  if (conRegistro === 0) return sinNumero('Sin comidas', 'no hay registradas en estas fechas');
  const registro = `registró ${numero(conRegistro)} de ${numero(dias)}`;
  return media === null ? sinNumero('Sin media', `hacen falta 4 días completos; ${registro}`) : conNumero(valorDe(medida, media), `${unidad}/día`, `media de ${enteros === 1 ? '1 día completo' : `${numero(enteros)} días completos`}; ${registro}`);
}
/** Lo mismo, de un macro en un renglón: el valor y su objetivo. */
export function renglonDelMacro(lo: LoComido, medida: Medida, rango: Rango, hoy: string, dia: string | null): { readonly valor: string; readonly objetivo: string | null } {
  const l = leerLoComido(lo, medida, rango, hoy, dia);
  const objetivo = objetivoDe(lo, dia ?? rango.hasta);
  return { valor: l.esNumero ? `${l.cifra} g` : 'sin datos', objetivo: objetivo === null ? null : valorDe(medida, objetivo) };
}

// ─── Entrenamiento ────────────────────────────────────────────────────────────────────────────

/** Lo que indica por semana el plan de una fecha para un músculo; `null`, no se sabe. */
export type IndicadasPorSemana = (dia: string, zona: string) => number | null;
export interface UnPlanConSeries {
  readonly planVersions: readonly VigenciaDePlan[];
  readonly setsByZone: { readonly prescribed: { readonly planVersionId: string; readonly zones: readonly { readonly zoneId: string; readonly sets: number }[] } | null };
}
/** Las series por músculo se saben del plan que regía al final de cada trimestre leído: valen mientras rigió ese. */
export function indicadasPorSemana(agendas: readonly UnPlanConSeries[]): IndicadasPorSemana {
  const porPlan = new Map(agendas.flatMap((a) => (a.setsByZone.prescribed ? [[a.setsByZone.prescribed.planVersionId, new Map(a.setsByZone.prescribed.zones.map((z) => [z.zoneId, z.sets]))] as const] : [])));
  const planes = agendas.flatMap((a) => a.planVersions);
  return (dia, zona) => {
    const plan = planes.filter((p) => p.from <= dia && (p.to === null || dia <= p.to)).at(-1);
    const series = plan && porPlan.get(plan.planVersionId);
    return series ? (series.get(zona) ?? 0) : null;
  };
}

export type QueDelTrabajo = { readonly que: DelEjercicio; readonly ejercicio: string } | { readonly que: 'todos' } | { readonly que: 'musculo'; readonly zona: string };
/** Lo que muestra una banda de Entrenamiento. Sin elegir ejercicio, el de siempre; si de ese no anotó lo pedido, lo primero que anotó. */
export function queDelTrabajo(m: MuestraDe<'entrenamiento'>, elDeSiempre: string | null, sesiones: readonly Sesion[], rango: Rango): { readonly q: QueDelTrabajo; /** Lo que se puede mirar de ese ejercicio. */ readonly opciones: readonly DelEjercicio[] } {
  if (m.que === 'musculo') return { q: { que: 'musculo', zona: m.zona }, opciones: [] };
  const ejercicio = m.que === 'todos' ? null : (m.ejercicio ?? elDeSiempre);
  if (m.que === 'todos' || !ejercicio) return { q: { que: 'todos' }, opciones: [] };
  const veces = vecesDe(enEsasFechas(sesiones, rango), ejercicio);
  const seVen = veces.length === 0 ? [m.que] : quePuedeVerse(veces);
  return { q: { que: seVen.includes(m.que) ? m.que : seVen[0]!, ejercicio }, opciones: seVen };
}
export interface ElTrabajo {
  /** Las de esas fechas. */
  readonly sesiones: readonly Sesion[];
  readonly veces: readonly VezDelEjercicio[];
  readonly dibujo: QueSeDibuja;
}
export function elTrabajo(todas: readonly Sesion[], rango: Rango, q: QueDelTrabajo, zonas: ZonasDeCadaUno, indicadas: IndicadasPorSemana): ElTrabajo {
  const sesiones = enEsasFechas(todas, rango);
  if ('ejercicio' in q) {
    const veces = vecesDe(sesiones, q.ejercicio);
    if (q.que === 'carga' || q.que === 'rm') {
      const unidad = unidadDe(veces);
      return { sesiones, veces, dibujo: { forma: 'linea', puntos: puntosDe(veces, q.que, unidad), unidad } };
    }
    if (q.que === 'reps' || q.que === 'rir') return { sesiones, veces, dibujo: { forma: 'series', puntos: seriesDe(veces, q.que) } };
    return { sesiones, veces, dibujo: { forma: 'columnas', columnas: veces.map((v): Columna => ({ desde: v.dia, hasta: v.dia, hechas: v.hecho.series.length, indicadas: v.hecho.indicadas || null })) } };
  }
  const columnas = semanasDe(sesiones, rango).map((s): Columna => {
    if (q.que === 'musculo') return { desde: s.desde, hasta: s.hasta, hechas: seriesPorMusculo(s.sesiones, zonas).get(q.zona) ?? 0, indicadas: indicadas(s.hasta, q.zona) };
    const n = cuantasSeries(s.sesiones, null);
    return { desde: s.desde, hasta: s.hasta, hechas: n.hechas, indicadas: n.indicadas || null };
  });
  return { sesiones, veces: [], dibujo: { forma: 'columnas', columnas } };
}

/** Al pie de la banda: cada sesión registrada y, de las que preveía el plan y ya pasaron, las que no tienen registro. */
export function alPie(sesiones: readonly Sesion[], previstas: readonly { readonly date: string; readonly resolvedBy: unknown }[], { desde, hasta }: Rango, hoy: string): AlPie[] {
  const sinRegistro = [...new Set(previstas.filter((p) => p.resolvedBy === null && p.date >= desde && p.date <= hasta && p.date < hoy).map((p) => p.date))];
  return [...enEsasFechas(sesiones, { desde, hasta }).map((s): AlPie => ({ dia: s.dia, como: s.como })), ...sinRegistro.map((dia): AlPie => ({ dia, como: 'sin-registro' }))];
}

const franja = (valores: readonly number[]): string => {
  const [a, b] = [Math.min(...valores), Math.max(...valores)];
  return a === b ? numero(a, 1) : `${numero(a, 1)} a ${numero(b, 1)}`;
};
const kilos = (valor: number, unidad: string | null): string => `${numero(valor, 2)}${unidad ? ` ${unidad}` : ''}`;

export function leerElTrabajo(q: QueDelTrabajo, { sesiones, veces, dibujo }: ElTrabajo, zonas: ZonasDeCadaUno, dia: string | null): Lectura {
  return dia === null ? leerLasFechas(q, sesiones, veces, dibujo) : leerUnDia(q, sesiones, veces, dibujo, zonas, dia);
}

function leerLasFechas(q: QueDelTrabajo, sesiones: readonly Sesion[], veces: readonly VezDelEjercicio[], dibujo: QueSeDibuja): Lectura {
  const hechas = sesiones.filter(realizada);
  if (sesiones.length === 0) return sinNumero('Sin sesiones', 'no hay registradas en estas fechas');
  if (hechas.length === 0) return sinNumero('Ninguna hecha', `${enSesiones(sesiones.length)} sin realizar`);
  if ('ejercicio' in q && veces.length === 0) return sinNumero('Sin registros', `no anotó series de este ejercicio; ${enSesiones(hechas.length)} de otras cosas`);
  const conEl = `en ${enSesiones(veces.length)}`;
  if (dibujo.forma === 'linea') {
    const [primero, ultimo] = [dibujo.puntos[0], dibujo.puntos.at(-1)];
    if (!primero || !ultimo) return sinNumero(q.que === 'rm' ? 'Sin estimar' : 'Sin carga', `${q.que === 'rm' ? 'hacen falta series con RIR de 0 a 2' : 'no anotó con cuánto'}; ${conEl}`);
    const cambio = primero === ultimo ? null : primero.valor === ultimo.valor ? 'igual que al empezar' : `empezó en ${kilos(primero.valor, dibujo.unidad)}`;
    return conNumero(`${q.que === 'rm' ? '≈ ' : ''}${numero(ultimo.valor, 2)}`, dibujo.unidad ?? '', [q.que === 'rm' ? 'estimación de Epley, la última' : 'la última vez', cambio, conEl].filter(Boolean).join('; '));
  }
  if (dibujo.forma === 'series') {
    const [valores, indicados] = [dibujo.puntos.map((p) => p.valor), dibujo.puntos.flatMap((p) => (p.indicado ? [p.indicado.min, p.indicado.max] : []))];
    if (valores.length === 0) return sinNumero(q.que === 'rir' ? 'Sin RIR' : 'Sin repeticiones', `no las anotó; ${conEl}`);
    return conNumero(franja(valores), q.que === 'rir' ? 'de RIR' : 'repeticiones', [indicados.length > 0 ? `indicado, ${franja(indicados)}` : 'el plan no lo indica', enSeries(valores.length)].join('; '));
  }
  const total = dibujo.columnas.reduce((t, c) => t + c.hechas, 0);
  if (q.que === 'musculo') {
    const con = dibujo.columnas.filter((_, i) => semanaConSesiones(dibujo.columnas[i], hechas));
    const indica = dibujo.columnas.at(-1)?.indicadas ?? null;
    return conNumero(numero(total / Math.max(1, con.length), 1), 'series/semana', [`promedio de ${con.length === 1 ? 'una semana' : `${con.length} semanas`} con sesiones`, indica === null ? null : `el plan indica ${numero(indica, 1)}`].filter(Boolean).join('; '));
  }
  const indicadas = dibujo.columnas.reduce((t, c) => t + (c.indicadas ?? 0), 0);
  return conNumero(numero(total), total === 1 ? 'serie' : 'series', [indicadas > 0 ? `${numero(indicadas)} indicadas` : null, 'ejercicio' in q ? conEl : `en ${enSesiones(hechas.length)}`].filter(Boolean).join('; '));
}
const semanaConSesiones = (c: Columna, sesiones: readonly Sesion[]): boolean => sesiones.some((s) => s.dia >= c.desde && s.dia <= c.hasta);

function leerUnDia(q: QueDelTrabajo, sesiones: readonly Sesion[], veces: readonly VezDelEjercicio[], dibujo: QueSeDibuja, zonas: ZonasDeCadaUno, dia: string): Lectura {
  const deEseDia = sesiones.filter((s) => s.dia === dia);
  if (deEseDia.length === 0) return sinNumero('Sin sesión', 'ese día no registró ninguna');
  const hechas = deEseDia.filter(realizada);
  if (hechas.length === 0) return sinNumero(losNombres(deEseDia), deEseDia.length === 1 ? 'no la realizó' : 'no las realizó');
  const sinHacer = deEseDia.filter((s) => !realizada(s));
  const nombre = `${losNombres(hechas)}${sinHacer.length > 0 ? ` (${losNombres(sinHacer)}, sin realizar)` : ''}`;
  const n = cuantasSeries(hechas, null);
  if (q.que === 'musculo') {
    const suyas = seriesPorMusculo(hechas, zonas).get(q.zona) ?? 0;
    return suyas > 0 ? conNumero(numero(suyas, 1), suyas === 1 ? 'serie' : 'series', nombre) : sinNumero('Ninguna serie', `de ese músculo, en ${nombre}`);
  }
  if (q.que === 'todos') return n.hechas === 0 ? sinNumero(nombre, hechas.some(laConto) ? 'la contó con palabras, sin series' : 'sin series anotadas') : conNumero(numero(n.hechas), n.hechas === 1 ? 'serie' : 'series', [nombre, n.indicadas > 0 ? `${numero(n.indicadas)} indicadas` : null].filter(Boolean).join('; '));
  const vez = veces.filter((v) => v.dia === dia);
  if (vez.length === 0) return sinNumero(nombre, `sin este ejercicio; ${enSeries(n.hechas)} de otros`);
  const lasSeries = vez.flatMap((v) => v.hecho.series);
  const punto = dibujo.forma === 'linea' ? dibujo.puntos.filter((p) => p.dia === dia).at(-1) : null;
  if (punto && dibujo.forma === 'linea') return conNumero(`${q.que === 'rm' ? '≈ ' : ''}${numero(punto.valor, 2)}`, dibujo.unidad ?? '', [nombre, vez[0]?.mejor ? `la de más carga, ${serieEnPalabras(vez[0].mejor)}` : null, enSeries(lasSeries.length)].filter(Boolean).join('; '));
  if (q.que === 'series') return conNumero(numero(lasSeries.length), lasSeries.length === 1 ? 'serie' : 'series', `${nombre}; ${numero(vez.reduce((t, v) => t + v.hecho.indicadas, 0))} indicadas`);
  const suyos = dibujo.forma === 'series' ? dibujo.puntos.filter((p) => p.dia === dia) : [];
  if (suyos.length === 0) return sinNumero(q.que === 'rm' ? 'Sin estimar' : q.que === 'rir' ? 'Sin RIR' : q.que === 'carga' ? 'Sin carga' : 'Sin repeticiones', `${nombre}; ${enSeries(lasSeries.length)}`);
  const indicado = suyos.flatMap((p) => (p.indicado ? [p.indicado.min, p.indicado.max] : []));
  return conNumero(suyos.map((p) => numero(p.valor, 1)).join(' · '), q.que === 'rir' ? 'de RIR' : 'repeticiones', [nombre, indicado.length > 0 ? `indicado, ${franja(indicado)}` : null].filter(Boolean).join('; '));
}

// ─── Antropometría ────────────────────────────────────────────────────────────────────────────

/** Lo que cargó ella de su balanza: la última de esas fechas o la de ese día. Aparte de la toma: no se restan ni se promedian. */
export function leerSuBalanza(balanza: readonly PuntoDeUnDia[], hoy: string, dia: string | null): string {
  const suya = dia === null ? balanza.at(-1) : balanza.find((b) => b.dia === dia);
  return suya ? `${cantidad(suya.valor, 'kg', 1)} en su balanza ${dia === null ? `el ${diaDelAnioEnCurso(suya.dia, hoy)}` : 'ese día'}` : 'Sin dato de su balanza ese día';
}
/** La toma que vale para ese día: la última hasta ahí. */
export function leerElPeso(partes: PesoEnPartes, tomasDelRango: readonly Toma[], hoy: string, dia: string | null): { readonly lectura: Lectura; readonly de: Composicion | null } {
  const adentro = new Set(tomasDelRango.map((t) => t.id));
  const suyas = partes.tomas.filter((t) => adentro.has(t.toma.id));
  const de = (dia === null ? suyas : suyas.filter((t) => t.toma.dia <= dia)).at(-1) ?? null;
  if (!de) return { lectura: sinNumero('Sin toma', dia === null ? 'no hay ninguna en estas fechas' : 'hasta ese día, en estas fechas'), de: null };
  const antes = suyas[0];
  const cambio = antes && antes !== de ? `; ${cambioEnPalabras(de.peso - antes.peso, 'kg')} desde el ${diaDelAnioEnCurso(antes.toma.dia, hoy)}` : '';
  return { lectura: conNumero(numero(de.peso, 1), 'kg', `el ${diaDelAnioEnCurso(de.toma.dia, hoy)}${cambio}`), de };
}
export function leerUnaMedida(tomasDelRango: readonly Toma[], codigo: string, hoy: string, dia: string | null): { readonly lectura: Lectura; readonly de: Toma | null } {
  const suyas = tomasDelRango.filter((t) => t.medidas.has(codigo) && (dia === null || t.dia <= dia));
  const de = suyas.at(-1) ?? null;
  if (!de) return { lectura: sinNumero('Sin toma', dia === null ? 'no la midió en estas fechas' : 'hasta ese día, en estas fechas'), de: null };
  const o = de.medidas.get(codigo)!;
  const cambio = cambioDe(suyas, codigo);
  return {
    lectura: conNumero(numero(o.valor, 1), o.unidad, [`el ${diaDelAnioEnCurso(de.dia, hoy)}`, cambio ? `${cambioEnPalabras(cambio.cambio, o.unidad)} desde el ${diaDelAnioEnCurso(cambio.desde.fecha, hoy)}` : null].filter(Boolean).join('; ')),
    de,
  };
}
