// WP-ENTORNO-DEL-TUTOR (DL-184) · lo escrito de la muestra: las notas propias de la profesional, las notas de la sesión que
// escribe cada persona y el texto de cada revisión. Notas de trabajo, cortas y en tono neutro (REQ-TUT-11): qué se ve, en
// qué se funda y qué se hace; nunca un juicio sobre el cuerpo o la conducta, ni una causa (REQ-TUT-40), ni el signo de
// porcentaje en Nutrición (REQ-TUT-35). R-TXT-01 los recorre todos con la guardia de vocabulario de BE.
import { azar } from '../../EVIDENCIA/DASHBOARD-PROFESIONAL/herramientas/datos/cohorte/herramientas.mjs';
import { EJ } from './personas.mjs';
import { NOMBRE_CORTO, hastaLaProxima, hechosDeEntrenamiento, hechosDeNutricion, kg } from './periodo.mjs';

/**
 * Por persona: `propias` (semana de su historia, texto, ancla opcional y si está archivada) y `deSesion` (las que la
 * persona le deja en una sesión; `ayer`: la de ayer, sin leer, que va a «Lo nuevo»).
 */
export const NOTAS = {
  tomas: {
    propias: [
      { semana: 0, texto: 'Primera consulta: nunca entrenó con cargas. Arrancamos con técnica y tres días.' },
      { semana: 4, texto: 'En la sentadilla, la profundidad mejoró con la caja de referencia.', ancla: 'EJERCICIO', ejercicio: EJ.sentadilla },
      { semana: 12, texto: 'Pidió cambiar el día del entrenamiento de pierna por el turno nuevo del trabajo.' },
      { semana: 26, texto: 'Prefiere el almuerzo de oficina con arroz: dejar dos opciones con arroz.', ancla: 'COMIDA', comida: 'Almuerzo' },
      { semana: 36, texto: 'Consultó por suplementos: le expliqué que con la proteína del plan alcanza; lo retomamos si cambia algo.', archivada: true },
      { semana: 54, texto: 'Fase de fuerza: probar 4 series de 4 a 6 en banca y sentadilla, y revisar al terminar.' },
    ],
    deSesion: [
      { semana: 9, texto: 'Hoy la sentadilla salió más cómoda con la caja.' },
      { semana: 31, texto: 'Volví del viaje; arranqué con las mismas cargas.' },
      { semana: 47, texto: 'El peso muerto se sintió pesado en la última serie.' },
      { semana: 58, texto: 'Me quedé sin tiempo para los laterales.' },
    ],
  },
  valeria: {
    propias: [
      { semana: 0, texto: 'Viene de otro entrenador y autorizó ver su historia anterior. Toma levotiroxina, estable.' },
      { semana: 10, texto: 'Prefiere entrenar antes de la cena los días de escuela.' },
      { semana: 26, texto: 'Cambió el horario de la escuela: la merienda pasa a ser antes de entrenar.', ancla: 'COMIDA', comida: 'Merienda' },
      { semana: 45, texto: 'Press de banca: a igual carga, el RIR que anota bajó de 2 a 1 en las últimas semanas.', ancla: 'EJERCICIO', ejercicio: EJ.banca },
      { semana: 50, texto: 'Descarga de una semana y después otro rango de repeticiones. Revisar la energía de los días de entrenamiento.' },
      { semana: 58, texto: 'Pidió recetas de almuerzo para llevar a la escuela.', archivada: true },
    ],
    deSesion: [
      { semana: 6, texto: 'Llegué tarde y acorté los accesorios.' },
      { semana: 44, texto: 'El press se sintió pesado otra vez.' },
      { semana: 49, texto: 'Mucho cansancio esta semana.' },
      { semana: 60, texto: 'El press salió mejor con el rango nuevo.' },
      { ayer: true, texto: 'La última serie de press me molestó el hombro izquierdo.' },
    ],
  },
  gustavo: {
    propias: [
      { semana: 0, texto: 'Molestia lumbar vieja, sin tratamiento actual: empezar con peso muerto rumano y cargas bajas.', ancla: 'EJERCICIO', ejercicio: EJ.rumano },
      { semana: 8, texto: 'El asado de los domingos queda como comida diferente: no lo cambiamos.', ancla: 'COMIDA', comida: 'Almuerzo' },
      { semana: 28, texto: 'Volvió después de la mudanza. Plan nutricional con medidas caseras para registrar más fácil.' },
      { semana: 40, texto: 'Pidió pasar el entrenamiento a la mañana temprano.', archivada: true },
    ],
    deSesion: [
      { semana: 5, texto: 'Sin molestias en la espalda.' },
      { semana: 28, texto: 'Primera sesión después de la mudanza.' },
      { semana: 44, texto: 'Hoy me sentí más firme en la sentadilla.' },
    ],
  },
  carolina: {
    propias: [
      { semana: 0, texto: 'Ovolactovegetariana: ningún alimento con carne ni pescado en el plan.' },
      { semana: 6, texto: 'Los fines de semana registra algo más: lo dejamos así, el promedio de la semana alcanza.' },
      { semana: 16, texto: 'Pausa planificada de seis semanas en mantenimiento.' },
      { semana: 22, texto: 'Segundo déficit, más corto. Mantener la proteína en 125 g por día.' },
      { semana: 30, texto: 'Pidió más opciones de almuerzo con legumbres.', ancla: 'COMIDA', comida: 'Almuerzo', archivada: true },
      { semana: 40, texto: 'Hip thrust: subir de a 5 kg cuando complete las tres series con RIR 2.', ancla: 'EJERCICIO', ejercicio: EJ.hipThrust },
    ],
    deSesion: [
      { semana: 3, texto: 'Primera semana completa.' },
      { semana: 20, texto: 'Hoy tenía más energía.' },
      { semana: 36, texto: 'Me costó el último día de la semana.' },
      { semana: 48, texto: 'Las sentadillas salieron más fluidas.' },
    ],
  },
  silvia: {
    propias: [
      { semana: 0, texto: 'Indicación médica de fuerza por osteopenia. Su nutricionista es la Lic. Natalia Y.: coordinar por notas.' },
      { semana: 1, texto: 'Buena técnica en la prensa; mantener RIR 3 las primeras semanas.', ancla: 'EJERCICIO', ejercicio: EJ.prensa },
      { semana: 4, texto: 'Pedirle a su nutricionista el plan vigente para el próximo plan.' },
    ],
    deSesion: [{ semana: 1, texto: 'Me gustó la máquina de prensa.' }, { semana: 4, texto: 'Volví después de la gripe.' }],
  },
};

/**
 * Las notas de coordinación entre Julieta y la colega de Nutrición de Silvia (REQ-TUT-12): tres en cada sentido, en las
 * cinco semanas de Silvia, cada una con su finalidad, su texto y su momento (TUT-D21). `dia`: el día de la historia de
 * Silvia (0 es el del plan 1); `leida`: si quien la recibe ya la abrió (la última de Natalia, no: va a «Lo nuevo»).
 */
export const COORDINACION = [
  { de: 'julieta', para: 'natalia', dia: 1, hora: '18:20', finalidad: 'CHANGE_IN_MY_AREA', leida: true, texto: 'Hola, Natalia: Silvia empieza fuerza los lunes, miércoles y viernes a la mañana, con máquinas y mancuernas y cargas bajas. Te aviso por las colaciones de esos días.' },
  { de: 'natalia', para: 'julieta', dia: 3, hora: '12:40', finalidad: 'CONTEXT_FOR_YOUR_AREA', leida: true, texto: 'Gracias, Julieta. Los días de entrenamiento le dejé una colación con lácteo después de la sesión. Toma calcio y vitamina D por indicación de su médica.' },
  { de: 'julieta', para: 'natalia', dia: 16, hora: '09:35', finalidad: 'CHANGE_IN_MY_AREA', leida: true, texto: 'Esta semana Silvia no viene: está con gripe. La semana que viene retoma con las mismas cargas.' },
  { de: 'natalia', para: 'julieta', dia: 17, hora: '16:05', finalidad: 'CONTEXT_FOR_YOUR_AREA', leida: true, texto: 'Anotado. Mientras no entrena, saco la colación de después de la sesión y la vuelvo a poner cuando retome.' },
  { de: 'julieta', para: 'natalia', dia: 31, hora: '17:50', finalidad: 'COORDINATION_REQUEST', leida: true, texto: 'Estoy armando el plan 2: los mismos tres días, con tres sesiones distintas y una de equilibrio y tronco. ¿Te parece que veamos juntas la colación de ese día?' },
  { de: 'natalia', para: 'julieta', dia: 33, hora: '11:15', finalidad: 'CONTEXT_FOR_YOUR_AREA', leida: false, texto: 'Dale. La sesión de equilibrio es más corta: ese día le dejo la colación de media mañana como está. Las otras dos siguen igual.' },
];

// ─── Las revisiones (TUT-D18) ────────────────────────────────────────────────────────────────────────────────

const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const minuscula = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const conPunto = (s) => (/[.!?]$/.test(s) ? s : `${s}.`);
const entero = (v) => String(Math.round(v));
/** «de» + el nombre corto, con la contracción: «del press de banca», «de la prensa». */
const de = (n) => (n.startsWith('el ') ? `del ${n.slice(3)}` : `de ${n}`);
const nombreDe = (b) => NOMBRE_CORTO[b.ejercicio];

/**
 * Lo que pasó con la carga de un principal: «la sentadilla pasó de 80 a 85 kg», «el press de banca sigue en 41,25 kg» y,
 * si a igual carga subieron las repeticiones (la doble progresión), «sigue en 55 kg, de 10 a 12 repeticiones».
 */
function fraseDeUnBasico(b) {
  if (b.tendencia === 'SUBE') return `${nombreDe(b)} pasó de ${kg(b.desde.carga)} a ${kg(b.hasta.carga)} kg`;
  if (b.tendencia === 'BAJA') return `${nombreDe(b)} bajó de ${kg(b.desde.carga)} a ${kg(b.hasta.carga)} kg`;
  return `${nombreDe(b)} sigue en ${kg(b.desde.carga)} kg${b.hasta.reps > b.desde.reps ? `, de ${b.desde.reps} a ${b.hasta.reps} repeticiones` : ''}`;
}
const progresa = (b) => b.tendencia === 'SUBE' || (b.tendencia === 'IGUAL' && b.hasta.reps > b.desde.reps);

/**
 * La carga de los principales en una frase: lo que no progresó primero (es lo que hay que mirar) y, al lado, lo que más
 * subió. Si nada se movió, «Las cargas se mantienen».
 */
function fraseDeCargas(basicos, prefijo = '') {
  if (!basicos.length) return '';
  const quietos = basicos.filter((b) => !progresa(b));
  const suben = basicos.filter(progresa).sort((a, b) => b.hasta.carga / b.desde.carga - a.hasta.carga / a.desde.carga || b.hasta.reps - b.desde.reps - (a.hasta.reps - a.desde.reps));
  const elegidos = [...quietos.slice(0, 1), ...suben, ...quietos.slice(1)].slice(0, 2);
  const lista = elegidos.map(fraseDeUnBasico).join(' y ');
  if (!suben.length && quietos.every((b) => b.tendencia === 'IGUAL')) return `${prefijo}${prefijo ? 'las' : 'Las'} cargas se mantienen: ${lista}.`;
  return `${prefijo}${prefijo ? lista : capital(lista)}.`;
}

/** El RIR que anota contra el indicado, o la meseta (a igual carga, el RIR baja). */
function fraseDeRir(h, r) {
  const meseta = h.basicos.find((b) => b.tendencia === 'IGUAL' && b.rirInicio !== null && b.rirFin !== null && Math.round(b.rirInicio) - Math.round(b.rirFin) >= 1);
  if (meseta) return { tipo: 'MESETA', basico: meseta, texto: `En ${nombreDe(meseta)}, a igual carga, el RIR que anota bajó de ${entero(meseta.rirInicio)} a ${entero(meseta.rirFin)}.` };
  if (h.rirMedio === null || h.rirIndicado === null) return null;
  if (h.rirMedio >= h.rirIndicado + 1.5) return { tipo: 'ALTO', texto: `Anota RIR ${entero(h.rirMedio)} donde el plan indica ${h.rirIndicado}: hay margen para subir la carga.` };
  if (h.rirMedio <= h.rirIndicado - 1.5) return { tipo: 'BAJO', texto: `Anota RIR ${entero(h.rirMedio)} donde el plan indica ${h.rirIndicado}.` };
  return { tipo: 'CERCA', texto: r.uno([`El RIR que anota está cerca del ${h.rirIndicado} indicado.`, `Anota un RIR cerca del ${h.rirIndicado} indicado.`]) };
}

function fraseDeAsistencia(h, r, { antesDeLaPausa = false } = {}) {
  if (!h.indicadas) return 'No hubo sesiones indicadas en el período.';
  let t = antesDeLaPausa
    ? `Antes de la pausa, hizo ${h.registradas} de las ${h.indicadas} sesiones indicadas.`
    : r.uno([`Registró ${h.registradas} de las ${h.indicadas} sesiones indicadas del período.`, `Hizo ${h.registradas} de las ${h.indicadas} sesiones indicadas.`, `En el período, ${h.registradas} de las ${h.indicadas} sesiones indicadas, registradas en la app.`]);
  if (h.noRealizadas) t += ` Avisó que no pudo ir ${h.noRealizadas === 1 ? 'una vez' : `${h.noRealizadas} veces`}.`;
  for (const pa of h.pausas.filter((x) => x.dias < 21)) t += ` Hubo ${pa.diasAdentro} días sin entrenar (${minuscula(pa.motivo)}).`;
  return t;
}

const proximaRevision = (x) => (x.proxima ? ` Próxima revisión en ${hastaLaProxima(x.fecha, x.proxima).texto}.` : '');
const juntar = (...partes) => partes.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();

function revisionDeEntrenamiento(p, x, r) {
  const h = hechosDeEntrenamiento(p, x);
  const v = p.trn.versiones;
  const rir = fraseDeRir(h, r);
  const larga = h.pausas.find((pa) => pa.dias >= 21);
  const evidencia = { version: h.version, sesiones: h.sesiones };
  const fundamento = h.registradas
    ? r.uno([`Las ${h.registradas} sesiones registradas del período, serie por serie, y la versión «${h.nombre}» del plan.`, `Carga, repeticiones y RIR de las ${h.registradas} sesiones registradas del período, y el plan «${h.nombre}».`])
    : `El plan «${h.nombre}» y los días sin registro del período.`;
  if (x.version !== null) {
    const nueva = v[x.version];
    const anterior = v[x.version - 1];
    const semanas = Math.round((Date.parse(`${nueva.desde}T12:00:00Z`) - Date.parse(`${anterior.desde}T12:00:00Z`)) / (7 * 86_400_000));
    // La carga, en toda la fase que termina (desde que empezó la versión).
    const fase = hechosDeEntrenamiento(p, { ...x, periodo: { inicio: anterior.desde, fin: x.periodo.fin } });
    let interpretacion;
    if (larga) interpretacion = juntar(`Vuelve después de ${larga.dias} días sin entrenar (${minuscula(larga.motivo)}).`, fraseDeAsistencia(h, r, { antesDeLaPausa: true }));
    else if (anterior.descarga) interpretacion = juntar('Terminó la semana de descarga.', fraseDeAsistencia(h, r), rir?.texto);
    else interpretacion = juntar(nueva.descarga ? `${semanas} semanas de «${anterior.nombre}».` : `Terminó «${anterior.nombre}», de ${semanas} semanas.`, fraseDeAsistencia(h, r), fraseDeCargas(fase.basicos, 'En la fase, '), rir?.texto);
    const accion = `Pasar a «${nueva.nombre}»: ${minuscula(conPunto(nueva.proposito))}${proximaRevision(x)}`;
    return { resultado: 'AJUSTAR', interpretacion, fundamento, accion, evidencia };
  }
  const interpretacion = juntar(larga ? `Retomó después de ${larga.dias} días sin entrenar (${minuscula(larga.motivo)}).` : '', fraseDeAsistencia(h, r), fraseDeCargas(h.basicos), rir?.texto);
  const principal = h.basicos[0] ? nombreDe(h.basicos[0]) : null;
  let accion;
  if (rir?.tipo === 'MESETA') accion = `Sostener la carga ${de(nombreDe(rir.basico))} y mirar el RIR; si sigue igual, una semana de descarga.`;
  else if (rir?.tipo === 'ALTO') accion = `Subir un paso la carga ${de(h.basicos.slice(0, 2).map(nombreDe).join(' y ') || 'los principales')} en la próxima sesión.`;
  else if (larga || h.basicos.some((b) => b.tendencia === 'BAJA')) accion = `Seguir con «${h.nombre}» y volver a subir de a poco${principal ? `, empezando por ${principal}` : ''}.`;
  else if (h.pausas.length) accion = `Retomar con las mismas cargas y seguir con «${h.nombre}».`;
  else accion = r.uno([`Seguir con «${h.nombre}» y subir la carga cuando complete las series con el RIR indicado.`, `Seguir con «${h.nombre}», con la misma progresión.`, `Sin cambios en «${h.nombre}».`]);
  // El plan siguiente que ya está en preparación (Silvia): se dice en la última revisión.
  if (p.trn.borrador && x === p.ultimaRevision?.ENTRENAMIENTO) accion += ` Preparar el plan siguiente, «${p.trn.borrador.nombre}».`;
  return { resultado: 'MANTENER', interpretacion, fundamento, accion: `${accion}${proximaRevision(x)}`, evidencia };
}

const fraseDelPeso = (tomas, prefijo) => {
  if (tomas.length < 2) return '';
  const [a, b] = [tomas[0].peso, tomas.at(-1).peso];
  return a === b ? `${prefijo}, el peso de las tomas se mantuvo en ${kg(a)} kg.` : `${prefijo}, el peso de las tomas pasó de ${kg(a)} a ${kg(b)} kg.`;
};

function revisionDeNutricion(p, x, r) {
  const h = hechosDeNutricion(p, x);
  const v = p.nut.versiones;
  const registro = r.uno([`Registró comidas ${h.diasConRegistro} de los ${h.dias} días del período.`, `Hay comidas registradas ${h.diasConRegistro} de los ${h.dias} días del período.`, `En ${h.diasConRegistro} de los ${h.dias} días del período hay comidas registradas.`]);
  const diferentes = h.diferentes ? `${h.diferentes === 1 ? 'Una comida diferente' : `${h.diferentes} comidas diferentes`}${h.diferentesEnFinde && h.diferentes > 1 ? `, ${h.diferentesEnFinde} en fin de semana` : ''}.` : '';
  const articulo = (comida) => `${['Colación', 'Merienda', 'Cena'].includes(comida) ? 'la' : 'el'} ${comida.toLowerCase()}`;
  const eleccion = h.masElegida && h.masElegida.veces >= 3 ? `En ${articulo(h.masElegida.comida)}, la opción que más eligió fue «${h.masElegida.rotulo}» (${h.masElegida.veces} veces).` : '';
  const peso = h.tomas.length >= 2 ? fraseDelPeso(h.tomas, 'En el período') : h.tomas.length === 1 ? `En la toma del período, el peso es de ${kg(h.tomas[0].peso)} kg.` : '';
  const fundamento = r.uno([
    `Las comidas de los últimos ${h.diasDeEvidencia} días con registro${h.diferentes ? ' y las comidas diferentes del período' : ''}, y el plan «${h.nombre}».`,
    `Lo registrado en los últimos ${h.diasDeEvidencia} días con comidas${h.diferentes ? ', las comidas diferentes' : ''} y la versión «${h.nombre}» del plan.`,
  ]);
  const evidencia = { version: h.version, comidas: h.comidas, objetivo: h.version };
  if (x.version !== null) {
    const nueva = v[x.version];
    const anterior = v[x.version - 1];
    // El peso, en toda la etapa que termina (desde que empezó la versión).
    const etapa = hechosDeNutricion(p, { ...x, periodo: { inicio: anterior.desde, fin: x.periodo.fin } });
    const interpretacion = juntar(`Termina la etapa «${anterior.nombre}».`, registro, diferentes, fraseDelPeso(etapa.tomas, 'En la etapa') || peso);
    if (nueva.kcal !== anterior.kcal) return { resultado: 'CAMBIAR_OBJETIVO', interpretacion, fundamento, accion: `Nuevo objetivo de ${nueva.kcal} kcal por día y la versión del plan «${nueva.nombre}»: ${minuscula(conPunto(nueva.razon))}${proximaRevision(x)}`, evidencia };
    return { resultado: 'AJUSTAR', interpretacion, fundamento, accion: `Nueva versión del plan, «${nueva.nombre}», con la misma energía: ${minuscula(conPunto(nueva.razon))}${proximaRevision(x)}`, evidencia };
  }
  const extra = p.registra?.domingoDiferente && h.diferentes ? ' El asado del domingo sigue como comida diferente.' : '';
  const accion = r.uno([`Seguir con «${h.nombre}».`, `Sin cambios en «${h.nombre}».`, `Seguir con «${h.nombre}», con las mismas opciones.`]);
  return { resultado: 'MANTENER', interpretacion: juntar(registro, diferentes, eleccion, peso), fundamento, accion: `${accion}${extra}${proximaRevision(x)}`, evidencia };
}

/**
 * El texto de una revisión, en lenguaje de profesional, escrito con lo que pasó en su período (TUT-D18): interpretación,
 * fundamento y acción, la evidencia que se miró y la próxima revisión, que coincide con la fecha que fija. `p` es la
 * persona de la historia, con sus versiones, sus registros y sus tomas.
 */
export function textoDeRevision(p, x) {
  const r = azar(`BE-TUTOR-v1|${p.clave}|texto-revision|${x.clave}`);
  return x.area === 'ENTRENAMIENTO' ? revisionDeEntrenamiento(p, x, r) : revisionDeNutricion(p, x, r);
}
