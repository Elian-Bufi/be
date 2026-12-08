/**
 * RR-30 (WP-RESUMEN-Y-REVISIONES): la silueta de las últimas tomas, para los resúmenes. Es lógica pura, sin interfaz: la
 * dibuja `silueta-de-las-tomas-en-pantalla.tsx` y la prueba `apps/web/test/silueta-del-resumen.test.mjs`.
 *
 * - **La anatomía y los números son los de la lámina.** Los sitios, cuál va a cada lado y la diferencia salen de
 *   `componerSerie` (`packages/domain/src/lamina.ts`) con dos tomas, la anterior y la última; el texto de la diferencia,
 *   de `textoDeLaDiferenciaDeLaSerie`, el mismo de la tarjeta de Serie. Si mañana cambia la lámina, cambia la silueta.
 * - **No es la lámina escalada.** El lienzo de la lámina mide 1080 × 1920: a un tercio de una pantalla de 1536 su letra
 *   queda en unos 8,5 px (la auditoría del 30/11). Acá el cuerpo va recortado a su caja y los valores van en HTML, al
 *   costado, con la letra de la página; una guía une cada valor con su sitio.
 * - **Solo la última toma y la anterior,** y solo los sitios que la última midió: la silueta responde «¿cómo está hoy y
 *   qué cambió desde la toma anterior?». Lo demás está en Evolución y en la lámina.
 * - **Un solo color** (lo que significa depende del objetivo de la persona): para todos los sitios; la diferencia, con su signo y su unidad. Solo se restan
 *   valores del mismo protocolo, método y unidad (REG-06-162); si no, «No comparables».
 * - La figura (hombre o mujer) la elige el profesional y no se guarda (RR-D1; DL-111): nada de este módulo la deduce.
 *
 * Tres lecturas llegan acá, cada una con su adaptador: la de la tarjeta de la ficha (API-ANT-06, la misma de TB-50), la
 * del detalle de una toma (API-ANT-04, la de la lámina) y la del cuerpo del contexto (API-CTX-02, la del Resumen de
 * Nutrición, que decide el acceso en el servidor).
 */
import {
  apilarTarjetas,
  clavesDelEncuadre,
  componerSerie,
  entraEnElCuerpoCompartido,
  ETIQUETA_DE_CLASE_DE_DATO,
  nombreDeMetrica,
  numeroConPrecision,
  ROTULO_EN_LA_LAMINA,
  serieDeValores,
  textoDeLaDiferenciaDeLaSerie,
  textoDelValor,
  unidadVisible,
  type CuerpoDelContextoResponse,
  type EncuadreEnSerie,
  type FamiliaDeLaLamina,
  type RectanguloEnLaLamina,
  type SexoDeLaLamina,
  type ValorDeLaLamina,
} from '@be/domain';
// Solo el tipo: este módulo se prueba sin compilar, y una importación relativa no llegaría al navegador de la prueba.
import type { TomaDeLaComposicion } from '../seguimiento/composicion';

export type LadoDeLaSilueta = 'IZQUIERDA' | 'DERECHA';

/** Las medidas que tienen un sitio en la figura: los perímetros y los pliegues de la lámina, de los dos trenes. */
export const CLAVES_CON_SITIO: readonly string[] = [...new Set([...clavesDelEncuadre('PERIMETROS', 'ENTERO').flat(), ...clavesDelEncuadre('PLIEGUES', 'ENTERO').flat()])];
const CON_SITIO = new Set(CLAVES_CON_SITIO);

/** Una toma, como la usa la silueta: su id, su día civil, cómo se escribe ese día y sus valores con sitio. */
export interface TomaDeLaSilueta {
  readonly evaluacionId: string;
  /** El día civil de la toma (`AAAA-MM-DD`): con él se arma el período de la evolución. */
  readonly fecha: string;
  /** El día como se lee en la pantalla («28 nov»). */
  readonly texto: string;
  readonly valores: ReadonlyMap<string, ValorDeLaLamina>;
}

// ─── Los adaptadores de cada lectura ────────────────────────────────────────────────────────────────────────────

/** Solo lo que tiene un sitio en la figura. */
const conSitio = (valores: Iterable<readonly [string, ValorDeLaLamina]>): Map<string, ValorDeLaLamina> => new Map([...valores].filter(([clave]) => CON_SITIO.has(clave)));

/**
 * La tarjeta de la ficha (API-ANT-06, la lectura de TB-50): la última toma con alguna medida con sitio y la anterior
 * con alguna. El grupo de comparabilidad es el mismo de la lámina (protocolo, método y unidad). `null` si ninguna toma de
 * la ventana midió un sitio.
 */
export function tomasDeLaComposicion(tomas: readonly TomaDeLaComposicion[], texto: (fecha: string) => string): { readonly ultima: TomaDeLaSilueta; readonly anterior: TomaDeLaSilueta | null } | null {
  const conMedidas = [...tomas]
    .sort((a, b) => a.instante.localeCompare(b.instante) || a.evaluacionId.localeCompare(b.evaluacionId))
    .map((t) => ({ t, valores: conSitio([...t.datos].map(([clave, d]) => [clave, { valor: d.valor, unidad: d.unidad, grupo: d.comparable, clase: d.clase }] as const)) }))
    .filter((x) => x.valores.size > 0);
  const de = (x: (typeof conMedidas)[number] | undefined): TomaDeLaSilueta | null => (x ? { evaluacionId: x.t.evaluacionId, fecha: x.t.fecha, texto: texto(x.t.fecha), valores: x.valores } : null);
  const ultima = de(conMedidas[conMedidas.length - 1]);
  return ultima ? { ultima, anterior: de(conMedidas[conMedidas.length - 2]) } : null;
}

/** El detalle de una toma (API-ANT-04, la lectura de la lámina), ya pasado por `valoresDeLaToma` del dominio. */
export const valoresConSitio = (porClave: ReadonlyMap<string, ValorDeLaLamina>): Map<string, ValorDeLaLamina> => conSitio(porClave);

type DatosDelCuerpo = CuerpoDelContextoResponse['data'];

/**
 * El cuerpo del contexto (API-CTX-02): la última toma y la anterior, con cada métrica en las dos. El servidor ya decidió
 * si se comparan (`change`, con el mismo protocolo, método y unidad): el grupo de la anterior es el de la última solo si
 * él las comparó. Así la silueta no resta nada que el servidor no haya restado.
 */
export function tomasDelCuerpo(d: DatosDelCuerpo, dia: (instante: string) => string, texto: (instante: string) => string): { readonly ultima: TomaDeLaSilueta; readonly anterior: TomaDeLaSilueta | null } | null {
  if (!d.latest) return null;
  const valor = (v: NonNullable<DatosDelCuerpo['metrics'][number]['latest']>, grupo: string): ValorDeLaLamina => ({ valor: v.value, unidad: v.unit, grupo, clase: v.dataClass });
  const ultimos = conSitio(d.metrics.flatMap((m) => (m.latest ? [[m.metricCode, valor(m.latest, `${m.metricCode}|ultima`)] as const] : [])));
  if (ultimos.size === 0) return null;
  const anteriores = conSitio(d.metrics.flatMap((m) => (m.previous ? [[m.metricCode, valor(m.previous, m.change ? `${m.metricCode}|ultima` : `${m.metricCode}|anterior`)] as const] : [])));
  return {
    ultima: { evaluacionId: d.latest.evaluationId, fecha: dia(d.latest.occurredAt), texto: texto(d.latest.occurredAt), valores: ultimos },
    anterior: d.previous ? { evaluacionId: d.previous.evaluationId, fecha: dia(d.previous.occurredAt), texto: texto(d.previous.occurredAt), valores: anteriores } : null,
  };
}

/** Un dato del renglón del peso y las masas: el nombre (con su método, si es un cálculo), el valor y la clase del dato. */
export interface ParteDelRenglon {
  readonly clave: string;
  readonly nombre: string;
  readonly valor: string;
  /** «Calculado» o «Informado»; `null` si es una medición. */
  readonly clase: string | null;
}

/**
 * RR-07: el peso y las masas de la última toma, en un renglón. Es lo que entra en el resumen compartido (DL-176): «de
 * Antropometría, el peso y la composición en kilos, con su método» (`entraEnElCuerpoCompartido`). Con acceso al área,
 * el mismo renglón acompaña la silueta: las masas no tienen un sitio en el cuerpo.
 */
export function renglonDelPesoYLasMasas(d: DatosDelCuerpo): readonly ParteDelRenglon[] {
  return d.metrics
    .flatMap((m) => (m.latest && entraEnElCuerpoCompartido(m.metricCode, m.latest.unit) ? [{ m, v: m.latest }] : []))
    .sort((a, b) => Number(b.m.metricCode === 'peso') - Number(a.m.metricCode === 'peso'))
    .map(({ m, v }) => ({
      clave: m.metricCode,
      nombre: nombreDeMetrica(m.metricCode),
      valor: `${numeroConPrecision(v.value, 1)} ${v.unit}`,
      clase: v.dataClass === 'MEASURED' ? null : ETIQUETA_DE_CLASE_DE_DATO[v.dataClass],
    }));
}

// ─── Qué se muestra ─────────────────────────────────────────────────────────────────────────────────────────────

/** Una medida de la última toma, con su valor, el de la anterior y la diferencia, sin geometría. */
export interface FilaDeLaSilueta {
  readonly clave: string;
  /** El rótulo corto de la lámina («Brazo contraído»). */
  readonly rotulo: string;
  /** El nombre completo del catálogo, para el lector de pantalla. */
  readonly nombre: string;
  /** «38,5 cm». */
  readonly valor: string;
  /** El de la toma anterior, si lo tiene. */
  readonly anterior: string | null;
  /** «+0,5 cm», «No comparables» o `null` (la anterior no la midió, o no hay anterior). */
  readonly diferencia: string | null;
  /** Si la diferencia es una resta (y no «No comparables»). */
  readonly resta: boolean;
}

const conUnidad = (v: ValorDeLaLamina): string => [textoDelValor(v), unidadVisible(v.unidad)].filter(Boolean).join(' ');

/** La fila de una medida: con las dos tomas, la serie de la lámina; la diferencia, con su texto. */
export function filaDeLaMedida(clave: string, ultima: ReadonlyMap<string, ValorDeLaLamina>, anterior: ReadonlyMap<string, ValorDeLaLamina> | null): FilaDeLaSilueta | null {
  const u = ultima.get(clave);
  if (!u) return null;
  const a = anterior?.get(clave) ?? null;
  const serie = serieDeValores([a, u]);
  return {
    clave,
    rotulo: ROTULO_EN_LA_LAMINA[clave as keyof typeof ROTULO_EN_LA_LAMINA] ?? nombreDeMetrica(clave),
    nombre: nombreDeMetrica(clave),
    valor: conUnidad(u),
    anterior: a ? conUnidad(a) : null,
    diferencia: textoDeLaDiferenciaDeLaSerie(serie),
    resta: serie.resta !== null,
  };
}

/** Las claves de una familia en un encuadre, en el orden de las tarjetas de la lámina, sin repetir. */
const clavesDe = (familia: FamiliaDeLaLamina, encuadre: EncuadreEnSerie): readonly string[] => [...new Set(clavesDelEncuadre(familia, encuadre).flat())];

/**
 * Las filas que la última toma midió en una familia y un encuadre, en el orden de la lámina. Es lo que se ve antes de
 * elegir la figura (RR-D1: los pares de valores, sin el cuerpo) y lo que se ve en una ventana angosta.
 */
export function filasDelEncuadre(encuadre: EncuadreEnSerie, familia: FamiliaDeLaLamina, ultima: ReadonlyMap<string, ValorDeLaLamina>, anterior: ReadonlyMap<string, ValorDeLaLamina> | null): FilaDeLaSilueta[] {
  return clavesDe(familia, encuadre).flatMap((clave) => {
    const f = filaDeLaMedida(clave, ultima, anterior);
    return f ? [f] : [];
  });
}

/** Cuántas medidas tiene la última toma en cada familia y en cada encuadre: para ofrecer solo lo que hay. */
export function cuantasHay(ultima: ReadonlyMap<string, ValorDeLaLamina>): Readonly<Record<FamiliaDeLaLamina, Readonly<Record<EncuadreEnSerie, number>>>> {
  const cuenta = (familia: FamiliaDeLaLamina, encuadre: EncuadreEnSerie) => clavesDe(familia, encuadre).filter((c) => ultima.has(c)).length;
  return {
    PERIMETROS: { TREN_SUPERIOR: cuenta('PERIMETROS', 'TREN_SUPERIOR'), TREN_INFERIOR: cuenta('PERIMETROS', 'TREN_INFERIOR') },
    PLIEGUES: { TREN_SUPERIOR: cuenta('PLIEGUES', 'TREN_SUPERIOR'), TREN_INFERIOR: cuenta('PLIEGUES', 'TREN_INFERIOR') },
  };
}

/**
 * Con qué abre la silueta: el tren superior (RR-31), salvo que la última toma no tenga nada ahí; y los perímetros, salvo
 * que no tenga ninguno en ese tren.
 */
export function vistaInicial(ultima: ReadonlyMap<string, ValorDeLaLamina>): { readonly encuadre: EncuadreEnSerie; readonly familia: FamiliaDeLaLamina } {
  const n = cuantasHay(ultima);
  const encuadre: EncuadreEnSerie = n.PERIMETROS.TREN_SUPERIOR + n.PLIEGUES.TREN_SUPERIOR > 0 ? 'TREN_SUPERIOR' : 'TREN_INFERIOR';
  return { encuadre, familia: n.PERIMETROS[encuadre] > 0 ? 'PERIMETROS' : 'PLIEGUES' };
}

/** Las medidas de la familia que la última toma tiene en el otro tren y no en este: se nombran, para ir a verlas. */
export function enElOtroTren(encuadre: EncuadreEnSerie, familia: FamiliaDeLaLamina, ultima: ReadonlyMap<string, ValorDeLaLamina>): readonly string[] {
  const aca = new Set(clavesDe(familia, encuadre));
  return clavesDe(familia, encuadre === 'TREN_SUPERIOR' ? 'TREN_INFERIOR' : 'TREN_SUPERIOR')
    .filter((c) => ultima.has(c) && !aca.has(c))
    .map((c) => ROTULO_EN_LA_LAMINA[c as keyof typeof ROTULO_EN_LA_LAMINA] ?? nombreDeMetrica(c));
}

// ─── La figura ──────────────────────────────────────────────────────────────────────────────────────────────────

/** Un sitio de la figura con su fila: dónde está (en px de la lámina) y de qué lado va su valor. */
export interface SitioDeLaSilueta extends FilaDeLaSilueta {
  readonly lado: LadoDeLaSilueta;
  /** Un pliegue de la cara de atrás: la figura está de frente. */
  readonly posterior: boolean;
  readonly forma: 'ANILLO' | 'PUNTO';
  readonly cx: number;
  readonly cy: number;
  /** Los semiejes del anillo de un perímetro; en un pliegue, 0 (el radio del punto lo pone la escena). */
  readonly rx: number;
  readonly ry: number;
}

export interface SiluetaDeLasTomas {
  readonly archivo: string;
  /** Dónde va la imagen entera, en px de la lámina. */
  readonly imagen: RectanguloEnLaLamina;
  /** La caja que se muestra, en px de la lámina: el cuerpo, con un margen, y todos sus sitios adentro. */
  readonly recorte: RectanguloEnLaLamina;
  /** De arriba abajo, primero los de la izquierda y después los de la derecha: el orden de la lectura. */
  readonly sitios: readonly SitioDeLaSilueta[];
}

/** El aire alrededor del cuerpo, en proporción de su alto. */
const MARGEN_DEL_RECORTE = 0.03;

/**
 * La silueta de la última toma frente a la anterior, con la figura elegida. La composición es la de Serie de la lámina,
 * con dos tomas: la anterior, reducida a lo que la última midió, y la última.
 */
export function siluetaDeLasTomas(sexo: SexoDeLaLamina, encuadre: EncuadreEnSerie, familia: FamiliaDeLaLamina, ultima: ReadonlyMap<string, ValorDeLaLamina>, anterior: ReadonlyMap<string, ValorDeLaLamina> | null): SiluetaDeLasTomas {
  const previa = anterior ? new Map([...anterior].filter(([clave]) => ultima.has(clave))) : null;
  const comp = componerSerie(sexo, encuadre, familia, previa ? [previa, ultima] : [ultima]);
  const sitios = comp.tarjetas
    .map((t): SitioDeLaSilueta | null => {
      const fila = filaDeLaMedida(t.sitio.clave, ultima, previa);
      if (!fila) return null;
      return {
        ...fila,
        lado: t.lado,
        posterior: t.sitio.posterior,
        forma: t.sitio.anillo ? 'ANILLO' : 'PUNTO',
        cx: t.sitio.cx,
        cy: t.sitio.cy,
        rx: t.sitio.anillo?.rx ?? 0,
        ry: t.sitio.anillo?.ry ?? 0,
      };
    })
    .filter((s): s is SitioDeLaSilueta => s !== null)
    .sort((a, b) => (a.lado === b.lado ? a.cy - b.cy : a.lado === 'IZQUIERDA' ? -1 : 1));

  const { imagen } = comp;
  const c = comp.figura.cuerpo;
  const cuerpo = { x: imagen.x + (imagen.ancho * (c.centroX - c.ancho / 2)) / 100, y: imagen.y + (imagen.alto * c.arriba) / 100, ancho: (imagen.ancho * c.ancho) / 100, alto: (imagen.alto * c.alto) / 100 };
  const m = cuerpo.alto * MARGEN_DEL_RECORTE;
  const x0 = Math.min(cuerpo.x - m, ...sitios.map((s) => s.cx - s.rx - m));
  const x1 = Math.max(cuerpo.x + cuerpo.ancho + m, ...sitios.map((s) => s.cx + s.rx + m));
  const y0 = Math.max(imagen.y, cuerpo.y - m);
  const y1 = Math.min(imagen.y + imagen.alto, cuerpo.y + cuerpo.alto + m);
  return { archivo: comp.figura.archivo, imagen, recorte: { x: x0, y: y0, ancho: x1 - x0, alto: y1 - y0 }, sitios };
}

// ─── La escena, en px de la pantalla ────────────────────────────────────────────────────────────────────────────

/** Las medidas de la escena, en px. */
export const ESCENA_DE_LA_SILUETA = {
  /** El alto del cuerpo, entre estos dos: con menos, los valores van en lista debajo de la figura. */
  altoMaximo: 380,
  altoMinimo: 240,
  /** El alto del cuerpo cuando los valores van en lista. */
  altoEnLista: 220,
  /** Cada valor al costado: su ancho y el alto de siempre (crece si el texto baja de renglón). */
  etiqueta: { ancho: 128, alto: 42 },
  /** Entre los valores y el cuerpo. */
  hueco: 16,
  /** Entre dos valores de la misma columna. */
  separacion: 6,
  /** El tramo horizontal con que la guía sale de su valor. */
  quiebre: 8,
  radioDelPunto: 5,
  margenAlSitio: 3,
} as const;

export interface EtiquetaEnLaEscena {
  readonly clave: string;
  readonly lado: LadoDeLaSilueta;
  readonly arriba: number;
  readonly alto: number;
}

export interface SitioEnLaEscena {
  readonly clave: string;
  readonly forma: 'ANILLO' | 'PUNTO';
  readonly posterior: boolean;
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
}

export interface GuiaEnLaEscena {
  readonly clave: string;
  readonly posterior: boolean;
  /** El trazo SVG: sale del borde del valor, corre un tramo horizontal y va recta hasta el borde del sitio. */
  readonly trazo: string;
  readonly desde: { readonly x: number; readonly y: number };
}

export interface EscenaDeLaSilueta {
  /** Sin lugar a los costados: la figura sola, y los valores en una lista debajo. */
  readonly enLista: boolean;
  readonly ancho: number;
  readonly alto: number;
  /** La ventana del cuerpo (el recorte), en px de la escena. */
  readonly ventana: RectanguloEnLaLamina;
  /** La imagen entera, en px de la ventana: se corre para que el recorte caiga adentro. */
  readonly imagen: RectanguloEnLaLamina;
  readonly sitios: readonly SitioEnLaEscena[];
  readonly etiquetas: readonly EtiquetaEnLaEscena[];
  readonly guias: readonly GuiaEnLaEscena[];
}

const f1 = (x: number) => x.toFixed(1);

/**
 * La escena para un ancho: el cuerpo centrado, tan alto como entre (entre `altoMinimo` y `altoMaximo`), y los valores a
 * los dos costados, cada uno a la altura de su sitio sin pisarse (`apilarTarjetas`, ordenados por su centro, como la
 * figura del teléfono). Los sitios no se mueven nunca (DL-113). `altos`: el alto real de un valor que bajó de renglón.
 */
export function escenaDeLaSilueta(s: SiluetaDeLasTomas, ancho: number, altos: Readonly<Record<string, number>> = {}): EscenaDeLaSilueta {
  const E = ESCENA_DE_LA_SILUETA;
  const proporcion = s.recorte.ancho / s.recorte.alto;
  const costados = 2 * (E.etiqueta.ancho + E.hueco);
  const cabe = Math.min(E.altoMaximo, (ancho - costados) / proporcion);
  const enLista = cabe < E.altoMinimo;
  const altoDelCuerpo = enLista ? E.altoEnLista : cabe;
  const k = altoDelCuerpo / s.recorte.alto;
  const ventana = { x: (ancho - s.recorte.ancho * k) / 2, y: 0, ancho: s.recorte.ancho * k, alto: altoDelCuerpo };
  const imagen = { x: (s.imagen.x - s.recorte.x) * k, y: (s.imagen.y - s.recorte.y) * k, ancho: s.imagen.ancho * k, alto: s.imagen.alto * k };
  const sitios: SitioEnLaEscena[] = s.sitios.map((x) => ({
    clave: x.clave,
    forma: x.forma,
    posterior: x.posterior,
    cx: ventana.x + (x.cx - s.recorte.x) * k,
    cy: (x.cy - s.recorte.y) * k,
    rx: x.forma === 'ANILLO' ? x.rx * k : E.radioDelPunto,
    ry: x.forma === 'ANILLO' ? Math.max(x.ry * k, 1.6) : E.radioDelPunto,
  }));
  if (enLista) return { enLista, ancho, alto: altoDelCuerpo, ventana, imagen, sitios, etiquetas: [], guias: [] };

  const porClave = new Map(sitios.map((x) => [x.clave, x]));
  const altoDe = (clave: string) => Math.max(E.etiqueta.alto, altos[clave] ?? 0);
  // Si una columna tiene más valores de los que entran al lado del cuerpo, la escena crece hacia abajo.
  const necesario = (lado: LadoDeLaSilueta) => {
    const de = s.sitios.filter((x) => x.lado === lado);
    return de.reduce((t, x) => t + altoDe(x.clave), 0) + Math.max(0, de.length - 1) * E.separacion;
  };
  const alto = Math.max(altoDelCuerpo, necesario('IZQUIERDA'), necesario('DERECHA'));
  const etiquetas: EtiquetaEnLaEscena[] = [];
  const guias: GuiaEnLaEscena[] = [];
  for (const lado of ['IZQUIERDA', 'DERECHA'] as const) {
    const de = s.sitios.filter((x) => x.lado === lado);
    const bordes = apilarTarjetas(
      de.map((x) => ({ alto: altoDe(x.clave), centroDeseado: porClave.get(x.clave)!.cy })),
      { tope: 0, piso: alto, separacion: E.separacion },
      'CENTRO',
    );
    de.forEach((x, i) => {
      const arriba = bordes[i]!;
      const a = altoDe(x.clave);
      etiquetas.push({ clave: x.clave, lado, arriba, alto: a });
      const sitio = porClave.get(x.clave)!;
      const borde = lado === 'IZQUIERDA' ? E.etiqueta.ancho : ancho - E.etiqueta.ancho;
      const quiebre = lado === 'IZQUIERDA' ? borde + E.quiebre : borde - E.quiebre;
      const y = arriba + Math.min(a, E.etiqueta.alto) / 2;
      const hasta = lado === 'IZQUIERDA' ? sitio.cx - sitio.rx - E.margenAlSitio : sitio.cx + sitio.rx + E.margenAlSitio;
      guias.push({ clave: x.clave, posterior: x.posterior, desde: { x: borde, y }, trazo: `M${f1(borde)} ${f1(y)}H${f1(quiebre)}L${f1(hasta)} ${f1(sitio.cy)}` });
    });
  }
  return { enLista, ancho, alto, ventana, imagen, sitios, etiquetas, guias };
}

// ─── El período de la evolución y los textos ────────────────────────────────────────────────────────────────────

/** API-ANT-06 lee hasta 92 días contando los dos extremos: el período de Evolución no puede ser más largo. */
const DIAS_DEL_PERIODO = 92;
const restarDias = (dia: string, n: number): string => new Date(Date.parse(`${dia}T12:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);

/**
 * RR-32: el período con que se abre Evolución desde la silueta: el que va de la toma anterior a la última, para que las
 * dos estén en el gráfico. Sin anterior, o si queda más lejos que lo que lee la API, los 92 días que terminan en la última.
 */
export function periodoDeLaEvolucion(ultima: Pick<TomaDeLaSilueta, 'fecha'>, anterior: Pick<TomaDeLaSilueta, 'fecha'> | null): { readonly desde: string; readonly hasta: string } {
  const tope = restarDias(ultima.fecha, DIAS_DEL_PERIODO - 1);
  const desde = anterior && anterior.fecha >= tope && anterior.fecha <= ultima.fecha ? anterior.fecha : tope;
  return { desde, hasta: ultima.fecha };
}

/** Lo que oye el lector de pantalla después del valor: la diferencia y desde cuándo, o por qué no hay. */
export function diferenciaEnPalabras(f: FilaDeLaSilueta, anterior: Pick<TomaDeLaSilueta, 'texto'> | null): string {
  if (!anterior) return 'sin una toma anterior';
  if (f.resta && f.diferencia) return `${f.diferencia} desde la toma del ${anterior.texto} (${f.anterior})`;
  if (f.diferencia) return `no se compara con la toma del ${anterior.texto}: cambia el protocolo, el método o la unidad`;
  return `la toma del ${anterior.texto} no la midió`;
}
