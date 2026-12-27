/**
 * Cargar un formulario con la persona, sin React (`test/nuevo-ficha-cargar.test.mjs`): qué preguntas van en cada tema, cuáles hacen falta
 * para planificar, qué había contestado la vez pasada y cómo se lee una hora escrita de cualquier forma.
 *
 * Lo que todavía no se puede leer («7,», «25 hs») se guarda como se escribió, aparte de las respuestas: no se manda, no se pierde al
 * cambiar de tema y se dice al salir del campo.
 */
import {
  camposCriticos,
  camposEnOrden,
  camposVisibles,
  partesDelFormulario,
  problemasDeValor,
  renglonesDelFormulario,
  type CampoDePlantillaV2,
  type FormularioEnElContexto,
  type RespuestaDeCampoV2Entrada,
  type SeccionDePlantillaV2,
  type SolicitudAValidar,
  type ValorDeRespuestaV2,
  type VersionDePlantillaV2,
} from '@be/domain';

type Respuestas = readonly RespuestaDeCampoV2Entrada[];
type Version = Pick<VersionDePlantillaV2, 'key' | 'sections'>;

// ─── Qué va en cada tema ──────────────────────────────────────────────────────────────────────

export interface Tema {
  readonly codigo: string;
  readonly titulo: string;
  readonly bajada: string | null;
  /** Las que se ven ahora, en orden. */
  readonly preguntas: readonly string[];
}

/** Las que hacen falta para planificar y las que se marcaron obligatorias. Si el formulario no distingue ninguna, todas. */
export function lasNecesarias({ key, sections }: Version, solicitud: SolicitudAValidar, respuestas: Respuestas): ReadonlySet<string> {
  const visibles = camposVisibles(sections, respuestas);
  const pedidas = solicitud.requestedFieldCodes.filter((c) => visibles.has(c));
  const suyas = new Set([...camposCriticos(key, sections, solicitud, respuestas), ...solicitud.requiredFieldCodes.filter((c) => pedidas.includes(c))]);
  return suyas.size > 0 ? suyas : new Set(pedidas);
}

/** Los temas con alguna pregunta a la vista. `solo`: las necesarias; `null`, todas. */
export function losTemas(secciones: readonly SeccionDePlantillaV2[], solicitud: SolicitudAValidar, respuestas: Respuestas, solo: ReadonlySet<string> | null): Tema[] {
  const visibles = camposVisibles(secciones, respuestas);
  return partesDelFormulario(secciones, solicitud)
    .map((p) => ({ codigo: p.sectionCode, titulo: p.titulo, bajada: p.intro, preguntas: p.pedidas.filter((c) => visibles.has(c) && (solo === null || solo.has(c))) }))
    .filter((t) => t.preguntas.length > 0);
}

export const cuantasFaltan = (codigos: Iterable<string>, respuestas: Respuestas): number => [...codigos].filter((c) => !respuestas.some((r) => r.fieldCode === c)).length;

/** El que sigue después de `actual`; si es el último, el primero con algo sin responder. `null`: no queda ninguno. */
export function elQueSigue(temas: readonly Tema[], actual: string, respuestas: Respuestas): Tema | null {
  const i = temas.findIndex((t) => t.codigo === actual);
  return temas[i + 1] ?? temas.find((t) => t.codigo !== actual && cuantasFaltan(t.preguntas, respuestas) > 0) ?? null;
}

// ─── La vez pasada ────────────────────────────────────────────────────────────────────────────

export interface LoDeAntes {
  readonly valor: ValorDeRespuestaV2;
  readonly dia: string;
}

/**
 * Lo último que contestó en cada pregunta, en cualquier formulario que se pueda ver, si todavía es una respuesta posible: una opción que
 * ya no está no se ofrece. Lo que se cuida al mostrar no se recuerda acá: se pregunta de nuevo.
 */
export function loDeLaVezPasada(formularios: readonly FormularioEnElContexto[], secciones: readonly SeccionDePlantillaV2[]): ReadonlyMap<string, LoDeAntes> {
  const campos = new Map(camposEnOrden(secciones).map((c) => [c.fieldCode, c] as const));
  const antes = new Map<string, LoDeAntes>();
  for (const f of [...formularios].sort((a, b) => b.answeredAt.localeCompare(a.answeredAt))) {
    const secretas = new Set(
      renglonesDelFormulario(f)
        .flatMap((s) => s.renglones)
        .filter((r) => r.sensible)
        .map((r) => r.clave.slice(r.clave.indexOf('#') + 1)),
    );
    for (const { fieldCode, answer } of f.sections.flatMap((s) => s.answers)) {
      const campo = campos.get(fieldCode);
      if (!campo || antes.has(fieldCode) || secretas.has(fieldCode) || problemasDeValor(campo, answer, '').length > 0) continue;
      antes.set(fieldCode, { valor: answer, dia: f.answeredAt });
    }
  }
  return antes;
}

/** El día de lo de antes, si es el mismo en todo lo que se ve. */
export function unSoloDia(antes: ReadonlyMap<string, LoDeAntes>, preguntas: readonly string[], dia: (iso: string) => string): string | null {
  const dias = new Set(preguntas.flatMap((c) => (antes.has(c) ? [dia(antes.get(c)!.dia)] : [])));
  return dias.size === 1 ? [...dias][0]! : null;
}

/**
 * Cómo se recuerda lo de antes: con un punto en la opción si es de un toque; en una tabla y en los alimentos, que son varios, también con
 * «Sigue igual»; en lo demás, escrito al lado y con «Sigue igual».
 */
export const comoSeRecuerda = ({ dataType }: Pick<CampoDePlantillaV2, 'dataType'>): 'punto' | 'puntos' | 'escrito' =>
  dataType === 'BOOLEAN' || dataType === 'CHOICE' || dataType === 'MULTI_CHOICE' ? 'punto' : dataType === 'MATRIX' || dataType === 'FOODS' ? 'puntos' : 'escrito';

/** De lo que se marca con puntos, lo que un punto no llega a decir: un alimento que no está entre las opciones, o por qué no lo come. */
export function loQueNoDiceElPunto(campo: CampoDePlantillaV2, valor: ValorDeRespuestaV2): ValorDeRespuestaV2 | null {
  if (campo.dataType !== 'FOODS' || valor.type !== 'FOODS') return null;
  const foods = valor.foods.filter((a) => a.reason !== null || !campo.suggestions.includes(a.name));
  return foods.length > 0 ? { type: 'FOODS', foods } : null;
}

const ENTRAN_AL_COSTADO = 16;
/** Si las opciones entran al lado de la pregunta: «Sí», «No», «No sé». */
export const vaAlCostado = (campo: CampoDePlantillaV2): boolean =>
  campo.dataType === 'BOOLEAN' || campo.dataType === 'NUMBER' || (campo.dataType === 'CHOICE' && campo.options.length <= 3 && campo.options.reduce((n, o) => n + o.label.length, 0) <= ENTRAN_AL_COSTADO);

// ─── Lo que se escribe ────────────────────────────────────────────────────────────────────────

/** Lo escrito que todavía no se entiende: por pregunta y, en una lista o en los horarios, por renglón. */
export type Escritos = Readonly<Record<string, string>>;
export const claveDeLoEscrito = (pregunta: string, donde = ''): string => (donde ? `${pregunta}#${donde}` : pregunta);
const deQue = (clave: string): string => clave.split('#')[0]!;

export function conLoEscrito(escritos: Escritos, clave: string, texto: string | null): Escritos {
  const { [clave]: _, ...otros } = escritos;
  return texto === null ? otros : { ...otros, [clave]: texto };
}

/** Se quitó un renglón de una lista: lo suyo se va y lo de los de abajo sube con ellos. */
export function sinElRenglon(escritos: Escritos, pregunta: string, renglon: number): Escritos {
  return Object.fromEntries(
    Object.entries(escritos).flatMap(([clave, texto]) => {
      const [de, donde = ''] = clave.split('#');
      const [i, ...sub] = donde.split('.');
      if (de !== pregunta || sub.length === 0) return [[clave, texto]];
      if (Number(i) === renglon) return [];
      return [[Number(i) > renglon ? `${de}#${Number(i) - 1}.${sub.join('.')}` : clave, texto]];
    }),
  );
}

/** Las preguntas a la vista con algo escrito que no se entiende. */
export function lasQueNoSeEntienden(escritos: Escritos, secciones: readonly SeccionDePlantillaV2[], respuestas: Respuestas): string[] {
  const visibles = camposVisibles(secciones, respuestas);
  return [...new Set(Object.keys(escritos).map(deQue))].filter((c) => visibles.has(c));
}

/** «7», «7:30», «7.30», «0730», «7 y media» no: `null` si no es una hora. Siempre de 0 a 23. */
export function leerHora(texto: string): string | null {
  const limpio = texto
    .trim()
    .toLowerCase()
    .replace(/\s*(horas|hora|hs|h)\.?$/, '')
    .trim();
  const partes = /^(\d{1,2})(?:[:.,h ](\d{2}))?$/.exec(limpio) ?? /^(\d{1,2})(\d{2})$/.exec(limpio);
  if (!partes) return null;
  const [hora, minutos] = [Number(partes[1]), Number(partes[2] ?? 0)];
  return hora > 23 || minutos > 59 ? null : `${String(hora).padStart(2, '0')}:${String(minutos).padStart(2, '0')}`;
}
