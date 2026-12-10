/**
 * DL-237 · el informe de la revisión en la APK (el lado de la persona, RF-INF-18), sin React: lo que se dibuja y se dice
 * del informe registrado (API-INF-07) y las pantallas de su recap. Lo prueba `informe-en-la-app.test.ts`.
 *
 * - **El gráfico compacto** de un hallazgo es la cinta del período con los tramos y los puntos que marcó el profesional
 *   (RD-01: el tramo que cruza los gráficos), cada uno con su letra. Los valores de cada día los dibujan el website y el
 *   PDF; acá no se inventa ninguno, y un día sin registro nunca se dibuja como cero.
 * - **El recap** son las pantallas que configuró el profesional (RD-05: una idea por pantalla): la portada, una por cada
 *   hallazgo elegido con su frase y «lo que sigue». Sin fotos ni medidas del cuerpo salvo que las haya marcado.
 */
import {
  ETIQUETA_DE_RESULTADO,
  nombreCortoDeMetrica,
  type EvidenciaLeida,
  type HallazgoLeido,
  type InformeParaLasSalidas,
  type SenalLeida,
} from '@be/domain';

const DIA_MS = 86_400_000;
const diaDe = (fecha: string): number => Date.parse(`${fecha}T12:00:00Z`);

/** Una marca de la cinta: dónde empieza y termina (0 a 1 sobre el período) y su letra. */
export interface MarcaDeLaCinta {
  readonly letra: string;
  readonly tipo: 'tramo' | 'punto';
  readonly desde: number;
  readonly hasta: number;
}

/** Las marcas de un hallazgo sobre su período: los tramos y los puntos con fecha. Lo que no tiene fecha (una sesión, una toma) va solo en la lista. */
export function marcasDeLaCinta(periodo: { readonly start: string; readonly end: string }, senales: readonly SenalLeida[]): MarcaDeLaCinta[] {
  const inicio = diaDe(periodo.start);
  const largo = Math.max(DIA_MS, diaDe(periodo.end) - inicio + DIA_MS);
  const lugar = (fecha: string) => Math.min(1, Math.max(0, (diaDe(fecha) - inicio) / largo));
  const marcas: MarcaDeLaCinta[] = [];
  for (const s of senales) {
    if (s.kind === 'RANGE') marcas.push({ letra: s.letter, tipo: 'tramo', desde: lugar(s.start), hasta: Math.min(1, lugar(s.end) + DIA_MS / largo) });
    else if (s.at.kind === 'DAY') {
      // Un punto fuera del período no se dibuja; adentro, al medio de su día y nunca fuera de la cinta.
      if (s.at.date < periodo.start || s.at.date > periodo.end) continue;
      const x = Math.min(1, lugar(s.at.date) + DIA_MS / largo / 2);
      marcas.push({ letra: s.letter, tipo: 'punto', desde: x, hasta: x });
    }
  }
  return marcas;
}

const fechaCorta = (fecha: string): string => new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(diaDe(fecha)));

/** Lo que dice una señal, con su letra: «A · del 1 al 4 dic: semana de exámenes». */
export function textoDeLaSenal(s: SenalLeida): string {
  const nombre = s.label ? `: ${s.label}` : '';
  if (s.kind === 'RANGE') return `${s.letter} · del ${fechaCorta(s.start)} al ${fechaCorta(s.end)}${nombre}`;
  const cuando = s.at.kind === 'DAY' ? `el ${fechaCorta(s.at.date)}` : s.at.kind === 'SESSION' ? 'una sesión' : 'una toma';
  const sitio = s.siteKey ? ` (${nombreCortoDeMetrica(s.siteKey)})` : '';
  return `${s.letter} · ${cuando}${sitio}${nombre}`;
}

/** La descripción del gráfico compacto para TalkBack: el período y cada marca. */
export function descripcionDeLaCinta(periodo: { readonly start: string; readonly end: string }, senales: readonly SenalLeida[]): string {
  const base = `Período del ${fechaCorta(periodo.start)} al ${fechaCorta(periodo.end)}`;
  return senales.length === 0 ? `${base}, sin marcas.` : `${base}. Marcas: ${senales.map(textoDeLaSenal).join('; ')}.`;
}

/** El período de un hallazgo: el de sus gráficos o, si no tiene, el del informe. */
export const periodoDelHallazgo = (h: HallazgoLeido, informe: InformeParaLasSalidas): { start: string; end: string } =>
  h.evidence.kind === 'CHARTS' ? h.evidence.period : { start: informe.period.start, end: informe.period.end };

/** Una línea por cosa que muestra la evidencia, para el texto y para «Ver como tabla». */
export function lineasDeLaEvidencia(e: EvidenciaLeida): string[] {
  if (e.kind === 'CHARTS') {
    const no = e.charts.filter((c) => c.availability === 'UNAVAILABLE').length;
    return [`${e.charts.length === 1 ? 'Un gráfico' : `${e.charts.length} gráficos alineados`}`, ...(no > 0 ? [`${no === 1 ? 'Uno no está disponible' : `${no} no están disponibles`} con el acceso de hoy`] : [])];
  }
  if (e.kind === 'FIGURE') {
    return e.measures.map((m) => {
      const valor = (v: { value: number; unit: string } | null) => (v ? `${String(v.value).replace('.', ',')} ${v.unit}` : 'sin dato');
      return `${nombreCortoDeMetrica(m.key)}: ${valor(m.current)} (antes, ${valor(m.compared)})`;
    });
  }
  const estado = (f: { state: 'AVAILABLE' | 'WITHDRAWN' | 'UNAVAILABLE'; date: string | null }) =>
    f.state === 'WITHDRAWN' ? 'Foto retirada' : f.state === 'UNAVAILABLE' ? 'Foto no disponible' : `Foto del ${f.date ? fechaCorta(f.date) : 'chequeo'}`;
  return [estado(e.checkA), estado(e.checkB)];
}

// ─── El recap ─────────────────────────────────────────────────────────────────────────────────

/** Un cambio con su signo y su unidad, como en la web: «−1,2 kg»; sin uno de los dos valores o con otra unidad, `null`. */
export function diferencia(actual: { readonly value: number; readonly unit: string } | null, comparada: { readonly value: number; readonly unit: string } | null): string | null {
  if (!actual || !comparada || actual.unit !== comparada.unit) return null;
  const d = Math.round((actual.value - comparada.value) * 10) / 10;
  if (d === 0) return `0 ${actual.unit}`.trim();
  return `${d > 0 ? '+' : '−'}${String(Math.abs(d)).replace('.', ',')} ${actual.unit}`.trim();
}

const valorConUnidad = (v: { readonly value: number; readonly unit: string } | null): string => (v ? `${String(v.value).replace('.', ',')} ${v.unit}` : '—');

/** La base de un cambio del cuerpo: «frente a tu toma del 24 nov.». */
export const baseDeLaToma = (fecha: string | null, contra: 'PREVIOUS' | 'FIRST'): string =>
  fecha ? `frente a tu toma del ${fechaCorta(fecha)}` : contra === 'FIRST' ? 'frente a tu primera toma del período' : 'frente a tu toma anterior';

/** «12 de 14 días con registro», siempre con su base. */
export const textoDeLaConstancia = (c: { readonly count: number; readonly base: number; readonly unit: 'SESSIONS' | 'DAYS' }): string =>
  `${c.count} de ${c.base} ${c.unit === 'SESSIONS' ? 'sesiones de la agenda' : 'días con registro'}`;

/** Un renglón de antes → después con su cambio. */
export interface RenglonDelCambio {
  readonly nombre: string;
  readonly antesYDespues: string;
  readonly cambio: string | null;
}

export type PantallaDelRecap =
  | { readonly tipo: 'portada'; readonly area: string; readonly profesional: string; readonly periodo: string; readonly decision: string }
  | {
      readonly tipo: 'hallazgo';
      readonly numero: number;
      readonly frase: string;
      readonly marcas: readonly MarcaDeLaCinta[];
      readonly letras: readonly string[];
      /** Una figura no se dibuja en el teléfono: va su cambio principal como número enorme, si hay uno a favor. */
      readonly cambioPrincipal: { readonly cambio: string; readonly medida: string; readonly base: string } | null;
      /** Las medidas de la figura, solo si el profesional las marcó. */
      readonly medidas: readonly RenglonDelCambio[];
    }
  | { readonly tipo: 'fisico'; readonly cambio: string; readonly medida: string; readonly base: string; readonly renglones: readonly RenglonDelCambio[] }
  | { readonly tipo: 'fuerza'; readonly renglones: readonly RenglonDelCambio[]; readonly nota: string }
  | { readonly tipo: 'constancia'; readonly cuenta: number; readonly base: number; readonly texto: string; readonly antes: string | null }
  | { readonly tipo: 'lo-que-sigue'; readonly fecha: string | null; readonly texto: string };

/** El tamaño real de cada imagen (RD-05): historia 9:16 o carrusel 4:5. */
export const TAMANO_DEL_RECAP = { STORY_9_16: { ancho: 1080, alto: 1920 }, CAROUSEL_4_5: { ancho: 1080, alto: 1350 } } as const;

/** El cambio principal del progreso físico: el primero que va a favor, con su base. Sin eso, `null`. */
export function cambioPrincipal(informe: InformeParaLasSalidas): { readonly cambio: string; readonly medida: string; readonly base: string } | null {
  const f = informe.progress.physical;
  if (!f || f.availability !== 'AVAILABLE') return null;
  const m = f.measures.find((x) => x.achievement && diferencia(x.current, x.compared) !== null);
  if (!m) return null;
  return { cambio: diferencia(m.current, m.compared)!, medida: nombreCortoDeMetrica(m.key), base: baseDeLaToma(f.comparedTake?.date ?? null, f.against) };
}

/**
 * Las pantallas del recap, en el orden de RD-05 y de la web: la portada, hasta tres hallazgos elegidos (con su frase o su
 * título), las pantallas de progreso que marcó el profesional (solo con lo que va a favor del objetivo: lo demás no se
 * ofrece como logro) y lo que sigue. Sin hallazgos ni progreso, no hay recap.
 */
export function pantallasDelRecap(informe: InformeParaLasSalidas): PantallaDelRecap[] {
  const area = informe.area === 'NUTRITION' ? 'Nutrición' : 'Entrenamiento';
  const principal = cambioPrincipal(informe);
  const hallazgos: PantallaDelRecap[] = [];
  for (const item of informe.recap.items.slice(0, 3)) {
    const h = informe.findings.find((f) => f.number === item.finding);
    if (!h) continue;
    const e = h.evidence;
    hallazgos.push({
      tipo: 'hallazgo',
      numero: h.number,
      frase: item.phrase?.trim() || h.title,
      marcas: marcasDeLaCinta(periodoDelHallazgo(h, informe), h.signals),
      letras: h.signals.map((s) => s.letter),
      cambioPrincipal: e.kind === 'FIGURE' ? principal : null,
      medidas: e.kind === 'FIGURE' && informe.recap.includeMeasures ? e.measures.map((m) => ({ nombre: nombreCortoDeMetrica(m.key), antesYDespues: `${valorConUnidad(m.compared)} → ${valorConUnidad(m.current)}`, cambio: diferencia(m.current, m.compared) })) : [],
    });
  }
  const progreso: PantallaDelRecap[] = [];
  const p = informe.progress;
  const fisicas = p.physical?.availability === 'AVAILABLE' ? p.physical.measures.filter((m) => m.achievement && diferencia(m.current, m.compared) !== null) : [];
  if (p.physical && fisicas.length > 0) {
    const [m] = fisicas;
    progreso.push({
      tipo: 'fisico',
      cambio: diferencia(m!.current, m!.compared)!,
      medida: nombreCortoDeMetrica(m!.key),
      base: baseDeLaToma(p.physical.comparedTake?.date ?? null, p.physical.against),
      renglones: fisicas.slice(0, 3).map((x) => ({ nombre: nombreCortoDeMetrica(x.key), antesYDespues: `${valorConUnidad(x.compared)} → ${valorConUnidad(x.current)}`, cambio: diferencia(x.current, x.compared) })),
    });
  }
  const fuerza = p.strength?.availability === 'AVAILABLE' ? p.strength.exercises.filter((x) => x.achievement) : [];
  if (p.strength && fuerza.length > 0) {
    const metrica = p.strength.metric;
    const valor = (s: (typeof fuerza)[number]['first']) => (s ? `${String(metrica === 'LOAD' ? s.load : (s.estimated1rm ?? s.load)).replace('.', ',')} ${s.unit}` : '—');
    progreso.push({
      tipo: 'fuerza',
      renglones: fuerza.slice(0, 4).map((x) => ({ nombre: x.name ?? 'Ejercicio', antesYDespues: `${valor(x.first)} → ${valor(x.last)}`, cambio: null })),
      nota: metrica === 'LOAD' ? 'La mejor serie de la primera y de la última sesión.' : 'El máximo estimado de la primera y de la última sesión.',
    });
  }
  const c = p.consistency;
  if (c && c.availability === 'AVAILABLE' && c.achievement) {
    progreso.push({ tipo: 'constancia', cuenta: c.count, base: c.base, texto: textoDeLaConstancia(c), antes: c.previous ? `Antes, ${c.previous.count} de ${c.previous.base}.` : null });
  }
  if (hallazgos.length === 0 && progreso.length === 0) return [];
  return [
    { tipo: 'portada', area, profesional: informe.author.name, periodo: `Del ${fechaCorta(informe.period.start)} al ${fechaCorta(informe.period.end)}`, decision: ETIQUETA_DE_RESULTADO[informe.decision.result] },
    ...hallazgos,
    ...progreso,
    { tipo: 'lo-que-sigue', fecha: informe.decision.nextAction.nextReviewAt ? fechaCorta(informe.decision.nextAction.nextReviewAt) : null, texto: informe.decision.nextAction.description },
  ];
}