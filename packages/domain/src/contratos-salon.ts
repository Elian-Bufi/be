/**
 * DL-273 — El salón de un gimnasio en 3D, guardado en BE. Sigue la familia **API-MAQ** (DL-272): son las mismas máquinas, puestas en su lugar.
 * - API-MAQ-09 · `GET /gyms/{gymId}/floor-plan` — el salón de un gimnasio propio; `null` si todavía no lo armó.
 * - API-MAQ-10 · `PUT /gyms/{gymId}/floor-plan` — guardarlo entero, contra la versión que se vio.
 * - API-MAQ-11 · `GET /machines/{code}/floor-plan` — pública: dónde está la máquina escaneada, si el gimnasio eligió mostrarlo.
 *
 * El salón es un dato que viene de afuera: el motor 3D (`apps/web/public/gimnasio-3d`) dibuja y arma HTML con él. Por eso acá no pasa nada
 * suelto: cada texto sale de una lista cerrada, es un color `#rrggbb` o es el cartel, que tiene su regla; y cada número tiene su rango.
 * Los nombres cortos (`x`, `z`, `w`, `k`) son los del motor: las medidas van en metros, con el (0, 0) en el centro y el fondo hacia −z.
 */
import { z } from 'zod';
import { Instante } from './contratos';
import { CodigoDeMaquinaSchema, seLeeEnLaMaquina } from './contratos-maquinas';
import { TokenDeVersionSchema } from './contratos-vinculo';

/** `largo`: lo que pesa entero, escrito como JSON. El salón más grande de los que trae BE, con todas sus máquinas unidas, es la quinta parte. */
export const TOPES_DEL_SALON = { cartel: 28, equipos: 300, pisos: 3, paredes: 48, puntasDeZona: 48, escaleras: 12, columnas: 60, zonas: 40, muros: 80, porPared: 24, porMuro: 12, largo: 64_000 } as const;

/**
 * Lo que se puede poner en el salón, con su ancho y su fondo en metros. Sale de `d-equipos.js` del motor, y `apps/web/test/salon.test.mjs`
 * comprueba que sigan iguales. `mueble`: no se entrena en él, así que no lleva código.
 */
export const EQUIPOS_DEL_SALON = {
  rack: { w: 2.3, d: 1.7 },
  'press-banca': { w: 2.3, d: 1.9 },
  plataforma: { w: 2.4, d: 2.4 },
  banco: { w: 0.7, d: 1.3 },
  'banco-reg': { w: 0.7, d: 1.4 },
  'banco-dec': { w: 0.8, d: 1.6 },
  mancuernero: { w: 2.4, d: 0.75 },
  kettlebells: { w: 1.4, d: 0.55 },
  barras: { w: 1.5, d: 1 },
  scott: { w: 0.9, d: 1.2 },
  poleas: { w: 3.4, d: 1.1 },
  'poleas-dobles': { w: 1.6, d: 1.1 },
  jalon: { w: 1.3, d: 1.7 },
  'remo-bajo': { w: 1, d: 2.3 },
  prensa: { w: 1.6, d: 2.4 },
  'prensa-placas': { w: 1, d: 2.1 },
  cinturon: { w: 1.1, d: 1.6 },
  hack: { w: 1.5, d: 2.1 },
  pendulo: { w: 1.4, d: 2.2 },
  cuadriceps: { w: 1.1, d: 1.4 },
  'femoral-acostado': { w: 1, d: 1.8 },
  'femoral-sentado': { w: 1.1, d: 1.6 },
  'femoral-pie': { w: 1, d: 1.2 },
  aductores: { w: 1.6, d: 1.4 },
  'gemelos-sentado': { w: 0.8, d: 1.3 },
  'gemelos-pie': { w: 0.9, d: 1.2 },
  patada: { w: 1, d: 1.5 },
  hip: { w: 1.4, d: 1.8 },
  ghd: { w: 0.9, d: 1.9 },
  'hiper-inversa': { w: 0.9, d: 1.9 },
  smith: { w: 2.2, d: 1.5 },
  pecho: { w: 1.4, d: 1.5 },
  'pecho-inclinado': { w: 1.5, d: 1.6 },
  contractora: { w: 1.5, d: 1.4 },
  hombros: { w: 1.4, d: 1.4 },
  laterales: { w: 1.2, d: 1.2 },
  'remo-maquina': { w: 1.2, d: 1.5 },
  'remo-alto': { w: 1.3, d: 2.1 },
  pullover: { w: 1, d: 1.6 },
  'remo-t': { w: 1, d: 2 },
  biceps: { w: 1.1, d: 1.3 },
  triceps: { w: 1.1, d: 1.3 },
  asistidas: { w: 1.4, d: 1.5 },
  torre: { w: 1.2, d: 1.3 },
  abdominales: { w: 1.1, d: 1.3 },
  rotacion: { w: 0.9, d: 1.6 },
  hiper: { w: 0.8, d: 1.4 },
  cinta: { w: 0.9, d: 2 },
  'cinta-curva': { w: 0.85, d: 1.75 },
  bici: { w: 0.6, d: 1.2 },
  'bici-reclinada': { w: 0.7, d: 1.75 },
  'bici-aire': { w: 0.65, d: 1.35 },
  eliptico: { w: 0.75, d: 1.9 },
  escaladora: { w: 0.9, d: 1.5 },
  'remo-erg': { w: 0.6, d: 2.4 },
  esqui: { w: 0.7, d: 1.1 },
  piso: { w: 2.6, d: 2.2 },
  cajon: { w: 0.8, d: 0.65 },
  anillas: { w: 1.6, d: 1.2 },
  trineo: { w: 1.4, d: 6 },
  cuerdas: { w: 1.1, d: 4.2 },
  balones: { w: 1.4, d: 0.55 },
  recepcion: { w: 2.6, d: 0.95, mueble: true },
  'recepcion-chica': { w: 1.5, d: 0.95, mueble: true },
  molinete: { w: 1.1, d: 1.12, mueble: true },
  sillon: { w: 1.7, d: 0.85, mueble: true },
  mesita: { w: 0.7, d: 0.7, mueble: true },
  heladera: { w: 0.7, d: 0.7, mueble: true },
  agua: { w: 0.4, d: 0.45, mueble: true },
  planta: { w: 0.65, d: 0.65, mueble: true },
  tabique: { w: 2, d: 0.12, mueble: true },
  'tabique-corto': { w: 1, d: 0.12, mueble: true },
  'tabique-puerta': { w: 1.4, d: 0.12, mueble: true },
  lockers: { w: 1.2, d: 0.5, mueble: true },
  banca: { w: 1.4, d: 0.4, mueble: true },
  cabina: { w: 1, d: 1.5, mueble: true },
  'cabina-amplia': { w: 1.9, d: 1.9, mueble: true },
  lavatorio: { w: 1.5, d: 0.55, mueble: true },
  ducha: { w: 0.95, d: 1.05, mueble: true },
} as const satisfies Readonly<Record<string, { readonly w: number; readonly d: number; readonly mueble?: true }>>;
export type ClaseDeEquipo = keyof typeof EQUIPOS_DEL_SALON;
const CLASES = Object.keys(EQUIPOS_DEL_SALON) as [ClaseDeEquipo, ...ClaseDeEquipo[]];
export const esMuebleDelSalon = (k: ClaseDeEquipo): boolean => 'mueble' in EQUIPOS_DEL_SALON[k];

// ─── Las piezas ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Hasta la décima de milímetro, que es como redondea el motor. Sin esto, «1e-300» pesa seis letras en el pedido y trescientas en la base, que
 * escribe los números sin exponente: el tope de `largo` no la protegería.
 */
const hastaCuatroDecimales = (n: number): boolean => Math.round(n * 1e4) / 1e4 === n;
const Medida = z.number().refine(hastaCuatroDecimales, { message: 'Va con hasta cuatro decimales.' });
/** Un salón mide hasta 48 × 36: nada queda a más de 24 metros del centro, y se deja aire para lo que asoma. */
const Largo = (min: number, max: number) => Medida.min(min).max(max);
const Coordenada = Largo(-30, 30);
const Punto = z.tuple([Coordenada, Coordenada]);
const Contorno = (tope: number) => z.array(Punto).min(3).max(tope);
const Id = z.number().int().min(1).max(1_000_000);
const Piso = z.number().int().min(0).max(TOPES_DEL_SALON.pisos - 1);
const Giro = Medida.min(0).lt(360);
const Color = z.string().regex(/^#[0-9a-f]{6}$/);
const Si = z.literal(1);
const Material = z.enum(['caucho', 'negro', 'gris', 'roble', 'nogal', 'cemento', 'porcelanato', 'pasto', 'pastoazul', 'pista']);

const Colgado = z.strictObject({ id: Id, q: z.enum(['ventana', 'espejo']), k: Largo(-1, 60), w: Largo(0.3, 48), h: Largo(0.2, 6), y: Largo(0, 6), p: Piso });
const Pared = z.strictObject({
  t: z.enum(['listones', 'espejo', 'ventanal', 'liso', 'vidrio']),
  /** Lleva el cartel. */
  c: Si.optional(),
  /** Dónde está la entrada, de una punta a la otra. */
  e: Largo(0, 1).optional(),
  col: Color.optional(),
  v: z.array(Colgado).min(1).max(TOPES_DEL_SALON.porPared).optional(),
});
const Zona = z.strictObject({
  id: Id,
  p: Piso,
  x: Coordenada,
  z: Coordenada,
  w: Largo(0.1, 48),
  d: Largo(0.1, 48),
  h: Largo(0, 2),
  m: Material.optional(),
  acc: z.enum(['escalon', 'rampa']),
  l: z.number().int().min(0).max(3),
  dn: Si.optional(),
  f: Largo(0.1, 48).optional(),
  n: z.number().int().min(1).max(8).optional(),
  k: z.enum(['recta', 'esquina', 'curva', 'ele']).optional(),
  Q: Contorno(TOPES_DEL_SALON.puntasDeZona).optional(),
});
const Abertura = z.strictObject({ id: Id, q: z.enum(['paso', 'ventana']), k: Largo(0, 60), w: Largo(0.3, 48), h: Largo(0.2, 6), y: Largo(0, 6) });
const Muro = z.strictObject({
  id: Id,
  p: Piso,
  a: Punto,
  b: Punto,
  g: Largo(0.03, 0.5),
  h: Largo(0.2, 6).optional(),
  m: z.enum(['durlock', 'vidrio']),
  col: Color.optional(),
  pa: Si.optional(),
  pb: Si.optional(),
  v: z.array(Abertura).min(1).max(TOPES_DEL_SALON.porMuro).optional(),
});
const equipo = { id: Id, k: z.enum(CLASES), x: Coordenada, z: Coordenada, r: Giro, p: Piso };
/** `maq`: la máquina cargada en BE que es este equipo. Va en el equipo, así moverlo, acomodarlo o deshacer no la suelta. */
const Equipo = z.strictObject({ ...equipo, maq: z.uuid().optional() });

/** El cartel de la pared: lo mismo que se pide para el nombre de una máquina. */
const Cartel = z.string().trim().min(1).max(TOPES_DEL_SALON.cartel).refine(seLeeEnLaMaquina, { message: 'Va con letras o números, sin caracteres invisibles.' });

const forma = {
  /** De qué salón de BE se partió, si sigue siendo ese. */
  modelo: z.enum(['club', 'barrio', 'recepcion', 'fuerza', 'box', 'grande', 'casa', 'vacio']).nullable(),
  nombre: Cartel,
  ancho: Largo(3, 50),
  fondo: Largo(3, 40),
  alto: Largo(2.4, 6),
  acento: Color,
  marco: z.enum(['grafito', 'negro', 'blanco', 'champana']),
  color: Color.nullable(),
  P: Contorno(TOPES_DEL_SALON.paredes),
  T: z.array(Pared).min(3).max(TOPES_DEL_SALON.paredes),
  pisos: z.array(z.strictObject({ P: Contorno(TOPES_DEL_SALON.paredes).optional(), mat: Material.optional() })).min(1).max(TOPES_DEL_SALON.pisos),
  escaleras: z.array(z.strictObject({ id: Id, t: z.enum(['recta', 'vuelta', 'caracol']), x: Coordenada, z: Coordenada, r: Giro, p: Piso })).max(TOPES_DEL_SALON.escaleras),
  columnas: z.array(z.strictObject({ id: Id, f: z.enum(['redonda', 'cuadrada']), g: Largo(0.1, 1.2), x: Coordenada, z: Coordenada, p: Piso })).max(TOPES_DEL_SALON.columnas),
  zonas: z.array(Zona).max(TOPES_DEL_SALON.zonas),
  muros: z.array(Muro).max(TOPES_DEL_SALON.muros),
};

interface ParaRevisar {
  readonly P: readonly unknown[];
  readonly T: readonly { readonly v?: readonly { readonly id: number; readonly p: number }[] | undefined }[];
  readonly pisos: readonly { readonly P?: unknown }[];
  readonly escaleras: readonly { readonly id: number; readonly p: number }[];
  readonly columnas: readonly { readonly id: number; readonly p: number }[];
  readonly zonas: readonly { readonly id: number; readonly p: number }[];
  readonly muros: readonly { readonly id: number; readonly p: number }[];
  readonly eq: readonly { readonly id: number; readonly p: number; readonly maq?: string | undefined }[];
}
/** Lo que cada pieza por separado no puede saber: que las partes se correspondan. Devuelve qué está mal, o `null`. */
function loQueNoCierra(s: ParaRevisar): { readonly path: readonly (string | number)[]; readonly message: string } | null {
  if (s.T.length !== s.P.length) return { path: ['T'], message: 'Cada pared del contorno lleva su terminación.' };
  const sinContorno = s.pisos.findIndex((q, i) => (i === 0) !== (q.P === undefined));
  if (sinContorno >= 0) return { path: ['pisos', sinContorno], message: 'La planta baja usa el contorno del salón, y cada piso de arriba lleva el suyo.' };
  const colgados = s.T.flatMap((t) => t.v ?? []);
  for (const [que, lista] of Object.entries({ escaleras: s.escaleras, columnas: s.columnas, zonas: s.zonas, muros: s.muros, eq: s.eq, T: colgados })) {
    if (new Set(lista.map((q) => q.id)).size !== lista.length) return { path: [que], message: 'Hay dos con el mismo número.' };
    if (lista.some((q) => q.p >= s.pisos.length)) return { path: [que], message: 'Está en un piso que el salón no tiene.' };
  }
  const unidas = s.eq.flatMap((q) => (q.maq ? [q.maq.toLowerCase()] : []));
  if (new Set(unidas).size !== unidas.length) return { path: ['eq'], message: 'Una máquina está en un solo equipo.' };
  if (JSON.stringify(s).length > TOPES_DEL_SALON.largo) return { path: [], message: 'El salón es demasiado grande.' };
  return null;
}
const queCierre = (s: ParaRevisar, ctx: { addIssue: (i: { code: 'custom'; path: (string | number)[]; message: string }) => void }): void => {
  const mal = loQueNoCierra(s);
  if (mal) ctx.addIssue({ code: 'custom', path: [...mal.path], message: mal.message });
};

export const SalonSchema = z.strictObject({ ...forma, eq: z.array(Equipo).max(TOPES_DEL_SALON.equipos) }).superRefine(queCierre);
export type Salon = z.infer<typeof SalonSchema>;
export type EquipoDelSalon = Salon['eq'][number];

// ─── Lo que se guarda ────────────────────────────────────────────────────────────────────────────────────────────────────

/** Los metros cuadrados que tiene que tener un contorno. El editor pide más (6 la planta, 3 un piso), pero después deja achicar todo junto. */
const SUPERFICIE = { planta: 0.5, piso: 0.01 } as const;
type Puntas = readonly (readonly [number, number])[];

/**
 * Por qué un contorno no es el de un salón, o `null`. Son las cuentas del editor (`PLANTA.vale`, en `t-planta.js`): se recorre para un solo
 * lado, tiene superficie, no se cruza a sí mismo y dos paredes enfrentadas no están una encima de la otra. Las varas son más cortas que las
 * del editor, a propósito: lo que él deja armar tiene que poder guardarse (`apps/web/test/salon.test.mjs` los compara).
 */
function elContornoNoSirve(P: Puntas, minimo: number): string | null {
  const paredes = P.map((a, i) => {
    const b = P[(i + 1) % P.length]!;
    return { a, b, dx: b[0] - a[0], dz: b[1] - a[1], largo: Math.hypot(b[0] - a[0], b[1] - a[1]) };
  });
  if (paredes.reduce((s, { a, b }) => s + a[0] * b[1] - b[0] * a[1], 0) / 2 < minimo) return 'El contorno no encierra una superficie.';
  const lado = (a: Puntas[number], b: Puntas[number], c: Puntas[number]) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const CASI_NADA = 1e-6;
  const alTramo = ([x, z]: Puntas[number], { a, dx, dz, largo }: (typeof paredes)[number]) => {
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (largo * largo)));
    return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z);
  };
  for (const [i, v] of paredes.entries())
    for (const w of paredes.slice(i + 2, i === 0 ? -1 : undefined)) {
      if (lado(v.a, v.b, w.a) * lado(v.a, v.b, w.b) < -CASI_NADA && lado(w.a, w.b, v.a) * lado(w.a, w.b, v.b) < -CASI_NADA) return 'El contorno se cruza a sí mismo.';
      const enfrentadas = v.largo > 0.9 && w.largo > 0.9 && (v.dx * w.dx + v.dz * w.dz) / (v.largo * w.largo) < -0.5;
      if (enfrentadas && Math.min(alTramo(v.a, w), alTramo(v.b, w), alTramo(w.a, v), alTramo(w.b, v)) < 0.01) return 'Dos paredes del contorno están una encima de la otra.';
    }
  return null;
}

/**
 * Un salón para guardar: además de estar bien escrito, tiene que ser un lugar. Va solo al guardar y no al leer: uno que ya quedó se sigue
 * abriendo, para poder arreglarlo.
 *
 * Un equipo afuera de las paredes, o encima de otro, se guarda: el editor lo deja a propósito. Al achicar la planta avisa cuáles quedaron mal
 * ubicados y ofrece reubicarlos; si acá no se aceptara, en ese rato no se guardaría nada.
 */
export const SalonParaGuardarSchema = SalonSchema.superRefine((s, ctx) => {
  const contornos = [{ path: ['P'], P: s.P, minimo: SUPERFICIE.planta }, ...s.pisos.flatMap((q, i) => (q.P ? [{ path: ['pisos', i, 'P'], P: q.P, minimo: SUPERFICIE.piso }] : []))];
  for (const { path, P, minimo } of contornos) {
    const message = elContornoNoSirve(P, minimo);
    if (message) ctx.addIssue({ code: 'custom', path, message });
  }
});

// ─── Quien lo administra ─────────────────────────────────────────────────────────────────────────────────────────────────

/** Sin armar: `plan` en `null` y versión «v0». Es la que se manda al guardar por primera vez. */
export const SIN_SALON = 'v0';
export const VersionDelSalonSchema = z.union([z.literal(SIN_SALON), TokenDeVersionSchema]);
export const SalonGuardadoSchema = z.strictObject({ version: VersionDelSalonSchema, savedAt: Instante.nullable(), plan: SalonSchema.nullable() });
export type SalonGuardado = z.infer<typeof SalonGuardadoSchema>;
export const SalonGuardadoResponseSchema = z.strictObject({ data: SalonGuardadoSchema });
export const GuardarSalonRequestSchema = z.strictObject({ expectedVersion: VersionDelSalonSchema, plan: SalonParaGuardarSchema });
export type GuardarSalonRequest = z.infer<typeof GuardarSalonRequestSchema>;
/** Al guardar no vuelve el salón entero: es el que se mandó. */
export const SalonQuedoResponseSchema = z.strictObject({ data: z.strictObject({ version: TokenDeVersionSchema, savedAt: Instante }) });

// ─── Quien escanea ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** El mismo salón sin ninguna unión: de las demás máquinas se ve dónde hay un equipo, y no cuál es ni su código. */
export const SalonPublicoSchema = z.strictObject({ ...forma, eq: z.array(z.strictObject(equipo)).max(TOPES_DEL_SALON.equipos) }).superRefine(queCierre);
export type SalonPublico = z.infer<typeof SalonPublicoSchema>;
export const MaquinaEnElSalonSchema = z.strictObject({ code: CodigoDeMaquinaSchema, /** El equipo que es la máquina escaneada. */ equipmentId: Id, plan: SalonPublicoSchema });
export type MaquinaEnElSalon = z.infer<typeof MaquinaEnElSalonSchema>;
export const MaquinaEnElSalonResponseSchema = z.strictObject({ data: MaquinaEnElSalonSchema });
export type MaquinaEnElSalonResponse = z.infer<typeof MaquinaEnElSalonResponseSchema>;

/**
 * Un salón que ya estaba guardado. `null`: el contrato de hoy no lo entiende, porque se lo guardó con algo que después cambió (un equipo que ya
 * no está en la lista, un rango más corto). Se rompe solo por un error nuestro: la lista se agranda y no se achica (`contratos-salon.test.ts`).
 */
export function elSalonGuardado(contenido: unknown): Salon | null {
  const r = SalonSchema.safeParse(contenido);
  return r.success ? r.data : null;
}

/** Lo que ve quien escanea `machineId`. `null`: el gimnasio todavía no la puso en el salón. */
export function loQueVeQuienEscanea(salon: Salon, machineId: string): Pick<MaquinaEnElSalon, 'equipmentId' | 'plan'> | null {
  const suya = salon.eq.find((q) => q.maq?.toLowerCase() === machineId.toLowerCase());
  if (!suya) return null;
  return { equipmentId: suya.id, plan: { ...salon, eq: salon.eq.map(({ id, k, x, z: fondo, r, p }) => ({ id, k, x, z: fondo, r, p })) } };
}
