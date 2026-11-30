// WP-ENTORNO-DEL-TUTOR (DL-184) · lo que pasó en el período de una revisión, leído de la historia generada y sin texto
// (TUT-D18): cuántas sesiones se indicaron y cuántas se registraron, cómo fue la carga de los ejercicios principales, el RIR
// que anotó contra el indicado, las comidas registradas y el peso de las tomas. De acá salen el texto de cada revisión
// (textos.mjs) y la regla que comprueba que el texto dice lo que pasó (R-TXT-02, reglas.mjs). Puro: sin base ni API.
import { ejercicio } from './catalogo.mjs';
import { EJ } from './personas.mjs';

const diasEntre = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
const masDias = (fecha, k) => new Date(Date.parse(`${fecha}T12:00:00Z`) + k * 86_400_000).toISOString().slice(0, 10);
const dds = (fecha) => (new Date(`${fecha}T12:00:00Z`).getUTCDay() + 6) % 7;
const mediana = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Cómo se nombra cada ejercicio en lo escrito (el nombre del catálogo es largo para una nota de trabajo). */
export const NOMBRE_CORTO = {
  [EJ.sentadilla]: 'la sentadilla',
  [EJ.banca]: 'el press de banca',
  [EJ.pesoMuerto]: 'el peso muerto',
  [EJ.militar]: 'el press de hombros con barra',
  [EJ.remo]: 'el remo con barra',
  [EJ.rumano]: 'el peso muerto rumano',
  [EJ.hipThrust]: 'el hip thrust',
  [EJ.bancaMancuernas]: 'el press con mancuernas',
  [EJ.prensa]: 'la prensa',
  [EJ.pechoMaquina]: 'el press de pecho en máquina',
  [EJ.goblet]: 'la sentadilla goblet',
  [EJ.remoPolea]: 'el remo en polea',
  [EJ.jalon]: 'el jalón al pecho',
  [EJ.hombrosMancuernas]: 'el press de hombros con mancuernas',
};

/** El instante de un registro, como número (los registros llevan `Date`; un clon de prueba, el texto ISO). */
const t = (x) => new Date(x).getTime();

/** La versión vigente un día: la última que empezó ese día o antes. */
export const versionDelDia = (versiones, fecha) => {
  let k = -1;
  for (let i = 0; i < versiones.length; i++) if (versiones[i].desde <= fecha) k = i;
  return k;
};

/** Las pausas que se cruzan con el período, con los días que caen adentro. */
function pausasDelPeriodo(pausas, inicio, fin) {
  return pausas
    .filter((pa) => pa.desde <= fin && pa.hasta > inicio)
    .map((pa) => ({ ...pa, diasAdentro: diasEntre(pa.desde < inicio ? inicio : pa.desde, pa.hasta > masDias(fin, 1) ? masDias(fin, 1) : pa.hasta) }));
}

/**
 * Los hechos de Entrenamiento del período de la revisión `x` (sus fechas, inclusive, y lo registrado hasta el momento de la
 * revisión). `p` es la persona de la historia (sus versiones, sus sesiones y sus pausas).
 */
export function hechosDeEntrenamiento(p, x) {
  const { inicio, fin } = x.periodo;
  const versiones = p.trn.versiones;
  const k = Math.max(0, versionDelDia(versiones, fin));
  const version = versiones[k];
  const delPeriodo = p.trn.sesiones.filter((s) => s.fecha >= inicio && s.fecha <= fin && t(s.registrado) <= t(x.momento));
  const realizadas = delPeriodo.filter((s) => s.condicion !== 'NO_REALIZADA');
  let indicadas = 0;
  for (let f = inicio; f <= fin; f = masDias(f, 1)) {
    const v = versionDelDia(versiones, f);
    if (v < 0 || !versiones[v].dias.includes(dds(f))) continue;
    if (p.pausas.some((pa) => f >= pa.desde && f < pa.hasta)) continue;
    indicadas++;
  }
  // Los principales: los que llevan calentamiento en el plan; si ninguno lo lleva, el primero con carga de cada sesión.
  const deLaVersion = realizadas.filter((s) => s.version === k && s.granularidad === 'SERIE');
  const conCalentamiento = new Set(deLaVersion.flatMap((s) => s.ejercicios.filter((e) => (e.sets ?? []).some((y) => y.setKind === 'WARM_UP')).map((e) => e.ejercicio)));
  const primeros = new Set(deLaVersion.map((s) => s.ejercicios.find((e) => !e.sustituido && (e.sets ?? []).some((y) => y.load))?.ejercicio).filter(Boolean));
  const principales = [...(conCalentamiento.size ? conCalentamiento : primeros)].filter((e) => NOMBRE_CORTO[e]);
  const basicos = principales.map((ej) => {
    const puntos = deLaVersion
      .map((s) => {
        const e = s.ejercicios.find((y) => y.ejercicio === ej && !y.sustituido && y.sets);
        const ef = (e?.sets ?? []).filter((y) => y.setKind !== 'WARM_UP' && y.load);
        if (!ef.length) return null;
        const carga = Math.max(...ef.map((y) => y.load.value));
        // Las repeticiones de la primera serie con esa carga: con la doble progresión, suben antes que la carga.
        return { fecha: s.fecha, carga, reps: ef.find((y) => y.load.value === carga).completedRepetitions, rir: ef[ef.length - 1].rir };
      })
      .filter(Boolean);
    if (puntos.length < 2) return null;
    const a = puntos[0];
    const b = puntos[puntos.length - 1];
    const tendencia = b.carga > a.carga ? 'SUBE' : b.carga < a.carga ? 'BAJA' : 'IGUAL';
    const rirInicio = mediana(puntos.slice(0, 3).map((y) => y.rir).filter((y) => y !== null));
    const rirFin = mediana(puntos.slice(-3).map((y) => y.rir).filter((y) => y !== null));
    return { ejercicio: ej, sesiones: puntos.length, desde: a, hasta: b, tendencia, rirInicio, rirFin };
  }).filter(Boolean);
  const rires = deLaVersion.flatMap((s) => s.ejercicios.filter((e) => principales.includes(e.ejercicio) && !e.sustituido).map((e) => (e.sets ?? []).filter((y) => y.setKind !== 'WARM_UP').at(-1)?.rir)).filter((y) => y !== null && y !== undefined);
  const ids = new Set(principales.map((e) => ejercicio(e).versionId));
  const indicado = mediana(version.estructura.blocks[0].sessions.flatMap((s) => s.prescriptions).filter((rx) => ids.has(rx.exerciseVersionId) && rx.intensity?.criterion === 'RIR').map((rx) => rx.intensity.target.value));
  return {
    version: k,
    nombre: version.nombre,
    descarga: !!version.descarga,
    indicadas,
    registradas: realizadas.length,
    noRealizadas: delPeriodo.length - realizadas.length,
    basicos,
    rirMedio: mediana(rires),
    rirIndicado: indicado,
    pausas: pausasDelPeriodo(p.pausas, inicio, fin),
    sesiones: realizadas.map((s) => s.clave),
  };
}

/** Los hechos de Nutrición del período de la revisión `x`: los días con comidas, las diferentes, las tomas y lo que va de evidencia. */
export function hechosDeNutricion(p, x) {
  const { inicio, fin } = x.periodo;
  const versiones = p.nut.versiones;
  const k = Math.max(0, versionDelDia(versiones, fin));
  const comidas = p.nut.comidas.filter((c) => c.fecha >= inicio && c.fecha <= fin && t(c.registrado) <= t(x.momento));
  const pausas = pausasDelPeriodo(p.pausas, inicio, fin).filter((pa) => pa.todo);
  const dias = diasEntre(inicio, fin) + 1 - pausas.reduce((s, pa) => s + pa.diasAdentro, 0);
  const conRegistro = [...new Set(comidas.map((c) => c.fecha))].sort();
  const diferentes = comidas.filter((c) => c.diferente);
  const tomas = p.tomas.filter((tm) => tm.fecha >= inicio && tm.fecha <= x.fecha && t(tm.registrado) <= t(x.momento));
  const peso = (tm) => tm.mediciones.find(([m]) => m === 'peso')[1];
  // La evidencia: las comidas de los últimos siete días con registro del período y las diferentes (hasta 40).
  const ultimos = new Set(conRegistro.slice(-7));
  const evidencia = [...new Set([...comidas.filter((c) => ultimos.has(c.fecha)), ...diferentes].map((c) => c.clave))].slice(0, 40);
  // La opción del plan que más eligió en el período en el almuerzo o la cena (las comidas con más opciones), y cuántas veces.
  const veces = new Map();
  for (const c of comidas.filter((y) => !y.diferente && y.version === k && ['Almuerzo', 'Cena'].includes(y.comida))) {
    const rotulo = versiones[k].plan[c.diaTipo].comidas.find((y) => y.rotulo === c.comida).opciones[c.opcion].rotulo;
    const clave = `${c.comida}|${rotulo}`;
    veces.set(clave, (veces.get(clave) ?? 0) + 1);
  }
  const [masElegida] = [...veces].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return {
    version: k,
    nombre: versiones[k].nombre,
    kcal: versiones[k].kcal,
    dias,
    diasConRegistro: conRegistro.length,
    diferentes: diferentes.length,
    diferentesEnFinde: diferentes.filter((c) => dds(c.fecha) >= 5).length,
    tomas: tomas.map((tm) => ({ fecha: tm.fecha, peso: peso(tm) })),
    pausas,
    comidas: evidencia,
    diasDeEvidencia: ultimos.size,
    masElegida: masElegida ? { comida: masElegida[0].split('|')[0], rotulo: masElegida[0].split('|')[1], veces: masElegida[1] } : null,
    eleccion: Object.fromEntries(veces),
  };
}

/** Cuántos días o semanas hasta la próxima revisión, como se escribe: «10 días», «4 semanas». */
export function hastaLaProxima(fecha, proxima) {
  const dias = diasEntre(fecha, proxima);
  if (dias <= 13) return { dias, texto: `${dias} ${dias === 1 ? 'día' : 'días'}` };
  const semanas = Math.round(dias / 7);
  return { dias, texto: `${semanas} semanas` };
}

/** Un número como se escribe en castellano: coma decimal, sin ceros de más. */
export const kg = (v) => String(Math.round(v * 100) / 100).replace('.', ',');
