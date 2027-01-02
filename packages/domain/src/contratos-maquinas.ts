/**
 * DL-272 — Las máquinas de un gimnasio, cada una con su código: la familia **API-MAQ**, propia de BE. El 09 no la tiene.
 * El código va en una dirección (`/abrir/maquina?c=…`), y esa dirección va dibujada en un QR o grabada en una etiqueta NFC: es la
 * misma para las dos, y para la app y la web.
 * - API-MAQ-01 · `GET /gyms` — los gimnasios de quien pregunta.
 * - API-MAQ-02 · `POST /gyms` — crear uno.
 * - API-MAQ-03 · `GET /gyms/{gymId}` — sus máquinas, con cuántas veces se abrió cada una.
 * - API-MAQ-04 · `PATCH /gyms/{gymId}` — cambiarle el nombre, o si quien escanea ve el plano del salón.
 * - API-MAQ-05 · `POST /gyms/{gymId}/machines` — sumar máquinas, de a una o varias.
 * - API-MAQ-06 · `PATCH /gyms/{gymId}/machines/{machineId}` — corregir una, sacarla o volver a ponerla. Su código no cambia nunca.
 * - API-MAQ-07 · `GET /machines/{code}` — pública: qué se hace en esa máquina.
 * - API-MAQ-08 · `POST /machines/{code}/openings` — pública: suma uno a su cuenta del día. No se guarda quién fue.
 * - API-MAQ-09 a 11: el salón en 3D, con cada máquina en su lugar (`contratos-salon.ts`, DL-273).
 */
import { z } from 'zod';
import { IdOpaco, Instante } from './contratos';
import { RelacionConZonaSchema } from './contratos-entrenamiento';

export const TOPES_DE_LAS_MAQUINAS = { nombreDelGimnasio: 80, nombre: 80, lugar: 40, ejercicios: 12, deUnaVez: 60, porGimnasio: 400, gimnasios: 20 } as const;

// ─── El código y su dirección ────────────────────────────────────────────────────────────────────────────────────────────

/** Sin 0, 1, I, L, O ni U: impreso, se puede leer en voz alta y escribir a mano. */
export const LETRAS_DEL_CODIGO_DE_MAQUINA = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
export const LARGO_DEL_CODIGO_DE_MAQUINA = 8;
export const CodigoDeMaquinaSchema = z.string().regex(new RegExp(`^[${LETRAS_DEL_CODIGO_DE_MAQUINA}]{${LARGO_DEL_CODIGO_DE_MAQUINA}}$`));

/** Lo que se escribió o vino en la dirección, como código; `null` si no lo es. Acepta minúsculas, espacios y guiones. */
export function codigoDeMaquina(texto: string | null | undefined): string | null {
  const c = (texto ?? '').toUpperCase().replace(/[\s-]/g, '');
  return CodigoDeMaquinaSchema.safeParse(c).success ? c : null;
}

/** Para leerlo: «K7QM 2XWP». */
export const codigoALaVista = (codigo: string): string => `${codigo.slice(0, 4)} ${codigo.slice(4)}`;

/** Empieza con `/abrir`: es lo que la app instalada ya reconoce como suyo. */
export const RUTA_DE_LA_MAQUINA = '/abrir/maquina';
export const enlaceDeLaMaquina = (origen: string, codigo: string): string => `${origen.replace(/\/+$/, '')}${RUTA_DE_LA_MAQUINA}?c=${codigo}`;

// ─── Lo que ve quien la administra ───────────────────────────────────────────────────────────────────────────────────────

/** Que se pueda leer: con alguna letra o número, y sin caracteres de control, invisibles ni partidos. Va impreso y en una página pública. */
export const seLeeEnLaMaquina = (texto: string): boolean => /[\p{L}\p{N}]/u.test(texto) && !/[\p{Cc}\p{Cs}\p{Co}]|(?!\u200d)\p{Cf}/u.test(texto);
const queSeLea = (tope: number) => z.string().trim().min(1).max(tope).refine(seLeeEnLaMaquina, { message: 'Va con letras o números, sin caracteres invisibles.' });
const Nombre = queSeLea(TOPES_DE_LAS_MAQUINAS.nombre);
const NombreDelGimnasio = queSeLea(TOPES_DE_LAS_MAQUINAS.nombreDelGimnasio);
const Lugar = queSeLea(TOPES_DE_LAS_MAQUINAS.lugar).nullable();
const Ejercicios = z.array(z.uuid()).min(1).max(TOPES_DE_LAS_MAQUINAS.ejercicios);

/** Si quien escanea una máquina ve el plano del salón y dónde está. Al empezar, no: lo elige cada gimnasio (DL-273). */
export const PlanoParaQuienEscaneaSchema = z.enum(['HIDDEN', 'VISIBLE']);
export type PlanoParaQuienEscanea = z.infer<typeof PlanoParaQuienEscaneaSchema>;
export const GimnasioSchema = z.strictObject({ gymId: z.uuid(), name: z.string(), machines: z.number().int().min(0), floorPlanForScanners: PlanoParaQuienEscaneaSchema, createdAt: Instante });
export type Gimnasio = z.infer<typeof GimnasioSchema>;
export const GimnasiosResponseSchema = z.strictObject({ data: z.array(GimnasioSchema) });
export const GimnasioResponseSchema = z.strictObject({ data: GimnasioSchema });

export const EstadoDeMaquinaSchema = z.enum(['ACTIVE', 'RETIRED']);
export const MaquinaSchema = z.strictObject({
  machineId: z.uuid(),
  code: CodigoDeMaquinaSchema,
  name: z.string(),
  /** El número que tiene pegado o dónde está: «12», «Al lado de las poleas». */
  spot: z.string().nullable(),
  state: EstadoDeMaquinaSchema,
  exercises: z.array(z.strictObject({ exerciseId: IdOpaco, name: z.string() })),
  /** Cuántas veces se abrió su página. Es un contador: no dice quién, ni si fueron personas distintas. */
  openings: z.strictObject({ last7Days: z.number().int().min(0), last30Days: z.number().int().min(0), total: z.number().int().min(0) }),
  createdAt: Instante,
});
export type Maquina = z.infer<typeof MaquinaSchema>;
export const MaquinasDelGimnasioSchema = GimnasioSchema.extend({ items: z.array(MaquinaSchema) });
export type MaquinasDelGimnasio = z.infer<typeof MaquinasDelGimnasioSchema>;
export const MaquinasDelGimnasioResponseSchema = z.strictObject({ data: MaquinasDelGimnasioSchema });
export const MaquinasResponseSchema = z.strictObject({ data: z.array(MaquinaSchema) });
export const MaquinaResponseSchema = z.strictObject({ data: MaquinaSchema });

export const NombrarGimnasioRequestSchema = z.strictObject({ name: NombreDelGimnasio });
export type NombrarGimnasioRequest = z.infer<typeof NombrarGimnasioRequestSchema>;
/** Solo lo que cambia: corregir el nombre no toca lo que se eligió del plano. */
export const CambiarGimnasioRequestSchema = z
  .strictObject({ name: NombreDelGimnasio, floorPlanForScanners: PlanoParaQuienEscaneaSchema })
  .partial()
  .refine((g) => Object.values(g).some((v) => v !== undefined), { message: 'Tiene que cambiar algo.' });
export type CambiarGimnasioRequest = z.infer<typeof CambiarGimnasioRequestSchema>;
const sinRepetir = ({ exerciseIds = [] }: { readonly exerciseIds?: readonly string[] | undefined }): boolean => new Set(exerciseIds.map((id) => id.toLowerCase())).size === exerciseIds.length;
const REPETIDO = { path: ['exerciseIds'], message: 'Cada ejercicio va una sola vez.' };
const maquina = { name: Nombre, spot: Lugar, exerciseIds: Ejercicios };
export const MaquinaNuevaSchema = z.strictObject(maquina).refine(sinRepetir, REPETIDO);
export type MaquinaNueva = z.infer<typeof MaquinaNuevaSchema>;
export const SumarMaquinasRequestSchema = z.strictObject({ machines: z.array(MaquinaNuevaSchema).min(1).max(TOPES_DE_LAS_MAQUINAS.deUnaVez) });
export type SumarMaquinasRequest = z.infer<typeof SumarMaquinasRequestSchema>;
/** Solo lo que cambia: lo que no va queda como está, así quien corrige el nombre no revive una máquina que otro acaba de retirar. */
export const CambiarMaquinaRequestSchema = z
  .strictObject({ ...maquina, state: EstadoDeMaquinaSchema })
  .partial()
  .refine((m) => Object.values(m).some((v) => v !== undefined), { message: 'Tiene que cambiar algo.' })
  .refine(sinRepetir, REPETIDO);
export type CambiarMaquinaRequest = z.infer<typeof CambiarMaquinaRequestSchema>;

// ─── Lo que ve cualquiera que la escanea ─────────────────────────────────────────────────────────────────────────────────

export const MaquinaPublicaSchema = z.strictObject({
  code: CodigoDeMaquinaSchema,
  name: z.string(),
  spot: z.string().nullable(),
  gym: z.strictObject({ name: z.string() }),
  /** El gimnasio armó su salón, puso ahí esta máquina y eligió mostrarlo: se puede pedir dónde está (API-MAQ-11). */
  onFloorPlan: z.boolean(),
  exercises: z.array(
    z.strictObject({
      /** Con este identificador, la app busca la máquina en la sesión de hoy de la persona. El cruce lo hace la app: BE no lo ve. */
      exerciseId: IdOpaco,
      name: z.string(),
      muscleZones: z.array(RelacionConZonaSchema),
      /** La foto de BE, con sus rutas ya firmadas (sin sesión). */
      image: z.strictObject({ altText: z.string(), authorship: z.string(), thumbnail: z.string(), large: z.string() }).nullable(),
    }),
  ),
});
export type MaquinaPublica = z.infer<typeof MaquinaPublicaSchema>;
export const MaquinaPublicaResponseSchema = z.strictObject({ data: MaquinaPublicaSchema });
export type MaquinaPublicaResponse = z.infer<typeof MaquinaPublicaResponseSchema>;
