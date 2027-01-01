/**
 * El aro de una revisión, sin dibujo: una vuelta son los días que miró el profesional, uno al lado del otro. Empieza arriba y
 * sigue como un reloj; entre el último día y el primero queda un hueco, para que se lea dónde empieza y dónde termina.
 *
 * Los ángulos van en vueltas, como en los demás aros (`../aro/geometria.ts`).
 */
import { VUELTA, type Arco } from '../aro/geometria';
import { MARCA } from './aro-del-gesto';
import { diasDelPeriodo, fechasDelPeriodo, type MarcaDelProfesional, type Periodo } from './dibujo';

/** Lo que queda abierto arriba, en vueltas. */
export const ABERTURA = 0.036;
/** De lo que le toca a cada día, cuánto se deja sin pintar: con muchos días, casi nada. */
const aire = (dias: number): number => (dias > 62 ? 0.14 : 0.26);
/** Con pocos días cada uno es enorme: lo que se deja sin pintar a cada lado no pasa de esto, en vueltas. */
const AIRE_MAXIMO = 0.005;

const lugar = (i: number, dias: number): number => ABERTURA / 2 + (i / dias) * (1 - ABERTURA);

export interface DiaDelAro extends Arco {
  readonly fecha: string;
  readonly medio: number;
}

/** Cada día del período con su pedazo de aro. */
export function diasDelAro(p: Periodo): DiaDelAro[] {
  const n = diasDelPeriodo(p);
  const libre = Math.min((((1 - ABERTURA) / n) * aire(n)) / 2, AIRE_MAXIMO);
  return fechasDelPeriodo(p).map((fecha, i) => ({ fecha, desde: lugar(i, n) + libre, hasta: lugar(i + 1, n) - libre, medio: lugar(i + 0.5, n) }));
}

/** Desde cuántos días el período se parte en meses y ya no en semanas. */
const LARGO = 45;
const esLunes = (fecha: string): boolean => new Date(`${fecha}T00:00:00Z`).getUTCDay() === 1;
/** El día con el que empieza una parte del período: un lunes o, en uno largo, el primero del mes. */
const empiezaParte = (fecha: string, dias: number): boolean => (dias > LARGO ? fecha.endsWith('-01') : esLunes(fecha));

/** Las partes de la pista: las semanas del período o, en uno largo, los meses. Entre una y otra quedan, por lo menos, `hueco` vueltas. */
export function partesDelAro(p: Periodo, hueco = 0): Arco[] {
  const partes: { desde: number; hasta: number }[] = [];
  const dias = diasDelAro(p);
  for (const d of dias) {
    const ultima = partes[partes.length - 1];
    if (!ultima || empiezaParte(d.fecha, dias.length)) partes.push({ desde: d.desde, hasta: d.hasta });
    else ultima.hasta = d.hasta;
  }
  partes.slice(1).forEach((sigue, i) => {
    const falta = Math.max(0, hueco - (sigue.desde - partes[i]!.hasta)) / 2;
    partes[i]!.hasta -= falta;
    sigue.desde += falta;
  });
  return partes;
}

/** Los tramos que se encienden: los días con algo registrado. Los seguidos van unidos, menos donde empieza otra parte. */
export function encendidosDelAro(p: Periodo, registrados: ReadonlySet<string>, hueco = 0): Arco[] {
  const tramos: { desde: number; hasta: number }[] = [];
  const dias = diasDelAro(p);
  // El hueco entre partes también se ve en lo encendido, sin comerse más que una parte del día.
  const entre = dias.length > 1 ? dias[1]!.desde - dias[0]!.hasta : 0;
  const falta = Math.min(Math.max(0, hueco - entre) / 2, (dias[0]!.hasta - dias[0]!.desde) * 0.4);
  let venia = false;
  for (const [i, d] of dias.entries()) {
    const empieza = i > 0 && empiezaParte(d.fecha, dias.length);
    if (empieza && venia) tramos[tramos.length - 1]!.hasta -= falta;
    const hay = registrados.has(d.fecha);
    if (hay && venia && !empieza) tramos[tramos.length - 1]!.hasta = d.hasta;
    else if (hay) tramos.push({ desde: d.desde + (empieza ? falta : 0), hasta: d.hasta });
    venia = hay;
  }
  return tramos;
}

/** Desde cuántos días una marca por día ya no se distingue de la de al lado. */
const MUY_LARGO = 120;

/** La corona: una marca por día, más larga donde empieza una parte. En un período muy largo, una por semana. */
export function marcasDeLosDias(p: Periodo): { readonly vuelta: number; readonly mayor: boolean }[] {
  const dias = diasDelAro(p);
  return dias.map((d) => ({ vuelta: d.medio, mayor: empiezaParte(d.fecha, dias.length), fecha: d.fecha })).filter((m) => dias.length <= MUY_LARGO || m.mayor || esLunes(m.fecha)).map(({ vuelta, mayor }) => ({ vuelta, mayor }));
}

/** El pedazo de aro de una marca, con el lugar de su letra. */
export function marcaEnElAro(m: Pick<MarcaDelProfesional, 'desde' | 'hasta'>, p: Periodo): DiaDelAro {
  const dias = diasDelAro(p);
  const desde = dias.find((d) => d.fecha === m.desde) ?? dias[0]!;
  const hasta = dias.find((d) => d.fecha === m.hasta) ?? dias[dias.length - 1]!;
  return { fecha: m.desde, desde: desde.desde, hasta: hasta.hasta, medio: (desde.medio + hasta.medio) / 2 };
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const nombreDelMes = (f: string): string => MESES[Number(f.slice(5, 7)) - 1]!;

export interface FechaDelAro {
  readonly fecha: string;
  readonly texto: string;
  /** Dónde va escrita. */
  readonly medio: number;
}

/**
 * Lo que se escribe alrededor del aro, por fuera. En un mes, los lunes con su día, y el mes en el primero y donde cambia; en un período más
 * largo, cada mes al medio de lo suyo: con doce fechas alrededor no se lee ninguna. En unos pocos días sin un lunes, el primero y el último.
 */
export function fechasDelAro(p: Periodo, R: number, letra = 1): FechaDelAro[] {
  const dias = diasDelAro(p);
  const vuelta = 2 * Math.PI * R;
  if (dias.length > LARGO) {
    const meses = new Map<string, DiaDelAro[]>();
    for (const d of dias) meses.set(d.fecha.slice(0, 7), [...(meses.get(d.fecha.slice(0, 7)) ?? []), d]);
    return [...meses.values()].flatMap((suyos): FechaDelAro[] => {
      const [primero, ultimo] = [suyos[0]!, suyos[suyos.length - 1]!];
      if ((ultimo.hasta - primero.desde) * vuelta < 40 * letra) return [];
      return [{ fecha: primero.fecha, texto: nombreDelMes(primero.fecha), medio: (primero.medio + ultimo.medio) / 2 }];
    });
  }
  const lunes = dias.filter((d) => esLunes(d.fecha));
  const entre = lunes.length > 1 ? (lunes[1]!.medio - lunes[0]!.medio) * vuelta : Infinity;
  const cada = [1, 2, 4].find((n) => n * entre >= 48 * letra) ?? 8;
  const elegidos = lunes.filter((d, i) => i % cada === 0 && d.medio > 0.04 && d.medio < 0.96);
  if (elegidos.length === 0) return (dias.length === 1 ? dias : [dias[0]!, dias[dias.length - 1]!]).map((d) => ({ fecha: d.fecha, texto: `${Number(d.fecha.slice(8, 10))} ${nombreDelMes(d.fecha)}`, medio: d.medio }));
  return elegidos.map((d, i) => {
    const anterior = elegidos[i - 1];
    const conMes = !anterior || anterior.fecha.slice(5, 7) !== d.fecha.slice(5, 7);
    return { fecha: d.fecha, texto: `${Number(d.fecha.slice(8, 10))}${conMes ? ` ${nombreDelMes(d.fecha)}` : ''}`, medio: d.medio };
  });
}

/** Medio ancho de una fecha escrita, en puntos. */
const medioAncho = (texto: string, letra: number): number => texto.length * 3.7 * letra;

/** A cuánto de la punta de las marcas va el centro de una fecha: a los costados necesita su ancho; arriba y abajo, su alto. */
export function afueraDelAro(texto: string, medio: number, letra = 1): number {
  const angulo = medio * VUELTA;
  return Math.abs(Math.sin(angulo)) * medioAncho(texto, letra) + Math.abs(Math.cos(angulo)) * 8 * letra + 5 * letra;
}

/** El radio más grande, hasta `tope`, con el que todas las fechas entran en ese ancho. */
export function radioQueEntra(p: Periodo, ancho: number, tope: number, minimo: number, letra = 1): number {
  const entra = (R: number): boolean => fechasDelAro(p, R, letra).every((f) => Math.abs(Math.sin(f.medio * VUELTA)) * (R * MARCA.mayor + afueraDelAro(f.texto, f.medio, letra)) + medioAncho(f.texto, letra) <= ancho / 2);
  let R = Math.round(Math.min(tope, ancho / 2 - 12 * letra));
  while (R > minimo && !entra(R)) R -= 1;
  return Math.max(minimo, R);
}

/** Un tramo encendido hasta donde va el punto, o `null` si todavía no llegó. La punta redonda sale medio grosor de cada lado: se descuenta, sin que un día corto desaparezca. */
export function tramoEncendido(t: Arco, hasta: number, grosor: number, r: number): Arco | null {
  const punta = Math.min(grosor / 2 / (VUELTA * r), ((t.hasta - t.desde) / 2) * 0.96);
  const [desde, fin] = [t.desde + punta, Math.min(t.hasta, hasta) - punta];
  return fin > desde ? { desde, hasta: fin } : null;
}

/**
 * Corre las letras que quedarían encimadas alrededor del aro, en vueltas y sin cambiarles el orden. Un grupo se abre parejo para los dos
 * lados, así cada una queda lo más cerca posible de sus días, y ninguna entra en la abertura de arriba.
 */
export function separarEnElAro(medios: readonly number[], minimo: number): number[] {
  if (medios.length === 0) return [];
  const orden = medios.map((m, i) => ({ m, i })).sort((a, b) => a.m - b.m || a.i - b.i);
  const paso = Math.min(minimo, 1 / medios.length);
  // Sin el lugar que ocupan las de antes, el orden alcanza: los que se pisan se juntan en su promedio.
  const grupos: { suma: number; cuantas: number }[] = [];
  orden.forEach((o, k) => {
    grupos.push({ suma: o.m - k * paso, cuantas: 1 });
    for (let u = grupos.length - 1; u > 0 && grupos[u - 1]!.suma / grupos[u - 1]!.cuantas > grupos[u]!.suma / grupos[u]!.cuantas; u--) {
      grupos[u - 1]!.suma += grupos[u]!.suma;
      grupos[u - 1]!.cuantas += grupos[u]!.cuantas;
      grupos.pop();
    }
  });
  const [primero, ultimo] = [paso / 2, 1 - paso / 2 - (medios.length - 1) * paso];
  const final = new Array<number>(medios.length);
  let k = 0;
  for (const { suma, cuantas } of grupos) {
    const base = Math.min(Math.max(suma / cuantas, primero), ultimo);
    for (let n = 0; n < cuantas; n++, k++) final[orden[k]!.i] = base + k * paso;
  }
  return final;
}

/** El aro que espera la próxima revisión: de la última a la que viene, con lo que ya pasó y lo que falta. */
export function esperaEnElAro(desde: string, hasta: string, hoy: string): { readonly dias: readonly (DiaDelAro & { readonly paso: boolean; readonly esHoy: boolean })[] } {
  const p = desde < hasta ? { start: desde, end: hasta } : { start: hasta, end: hasta };
  return { dias: diasDelAro(p).map((d) => ({ ...d, paso: d.fecha < hoy, esHoy: d.fecha === hoy })) };
}
