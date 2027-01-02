/**
 * Lo que tiene que estar antes de operarla, y quién lo tiene en la mano. **Es una sola lista:** Cirugía la muestra entera, y cada mesa lee
 * de acá lo suyo y dice que es lo suyo.
 * - Lo que falta sale de la historia, de lo que quedó abierto y de lo que hoy marcaron las demás mesas. Acá no se agrega nada.
 * - Cada renglón se cierra por separado: si dos cosas se marcan en dos botones, son dos.
 */
import type { Historia, IdFuenteDeLasAreas } from '@be/domain/dist/clinica';
import { DEL_HOMBRO, HOY, VIENE } from '../caso';
import { cuando, loAbierto } from '../lectura';
import { sinMirar } from './lectura-areas';
import type { LoDeHoy } from './memoria';

export const [LA_CONSULTA_DE_ANESTESIA, LA_OPERACION] = [VIENE[0].fecha, VIENE[1].fecha];

export interface EnLaMano {
  readonly id: 'consulta-anestesia' | 'electro' | 'consulta-cardiologia' | 'analisis' | 'alergia' | 'metotrexato' | 'estudios' | 'consentimiento' | 'ibuprofeno' | 'papel-del-94' | 'ayuno' | 'banio' | 'levotiroxina';
  /** Como entra en su tarjeta. */
  readonly corto: string;
  readonly que: string;
  readonly dice: string;
  readonly esta: boolean;
  /** Los papeles que lo dicen. */
  readonly de?: readonly string[];
  readonly fuentes?: readonly IdFuenteDeLasAreas[];
  /** Qué cosas abiertas de la historia son, si son. */
  readonly abiertas?: readonly string[];
}
export interface AlLado {
  readonly id: 'anestesia' | 'cardiologia' | 'clinica' | 'reumatologia' | 'traumatologia' | 'cirugia' | 'enfermeria' | 'endocrinologia';
  readonly hace?: string;
  readonly tiene: readonly EnLaMano[];
}
/** Las ocho, en el lugar en que se paran: Anestesia en la cabeza y quien opera del lado del hombro. */
export function losQueLaPreparan(historia: Historia, hoy: Pick<LoDeHoy, 'listo' | 'contesto'>): readonly AlLado[] {
  const abiertas = loAbierto(historia);
  const cerrada = (id: string) => !abiertas.some((a) => a.id === id);
  const loQueDice = (id: string) => abiertas.find((a) => a.id === id)?.dice ?? 'Ya está.';
  const leido = !sinMirar(historia, 'creatinina') && !sinMirar(historia, 'hemoglobina');
  const marcado = (id: string, no: string) => ({ esta: hoy.listo.includes(id), dice: hoy.listo.includes(id) ? 'Enfermería lo marcó listo hoy.' : no });
  return [
    { id: 'anestesia', hace: 'La duerme y la cuida.', tiene: [{ id: 'consulta-anestesia', corto: 'Su consulta, 14\u00a0ene', que: 'Su consulta', dice: `Es el ${cuando(LA_CONSULTA_DE_ANESTESIA)}. Todavía no la vio.`, esta: HOY > LA_CONSULTA_DE_ANESTESIA }] },
    {
      id: 'cardiologia',
      tiene: [
        { id: 'electro', corto: 'El electro', que: 'El electrocardiograma', dice: 'Del 26 nov, sin alteraciones.', esta: true, de: ['electro'] },
        { id: 'consulta-cardiologia', corto: 'Su consulta, 3\u00a0dic', que: 'Su consulta', dice: 'El 3 dic anotó que puede operarse. No nombra el análisis.', esta: true, de: ['antes-de-operar'] },
      ],
    },
    {
      id: 'clinica',
      tiene: [
        { id: 'analisis', corto: 'Leer el análisis', que: 'Leer el análisis del 24 nov', dice: leido ? 'Lo miraron hoy.' : 'Creatinina y hemoglobina, fuera de su rango. Ninguna consulta las nombra.', esta: leido, de: ['l7'], abiertas: ['creatinina', 'hemoglobina'] },
        { id: 'alergia', corto: 'La alergia a la dipirona', que: 'Confirmar la alergia a la dipirona', dice: loQueDice('alergia'), esta: cerrada('alergia'), de: ['dipirona', 'guardia'], fuentes: ['quirofanoAlergias'], abiertas: ['alergia'] },
      ],
    },
    { id: 'reumatologia', tiene: [{ id: 'metotrexato', corto: 'Metotrexato y prednisona', que: 'Qué hacer ese día con el metotrexato y la prednisona', dice: 'Los indicó Reumatología. Ningún papel lo dice.', esta: false, de: ['control-25'], fuentes: ['prednisonaTarjeta'] }] },
    {
      id: 'traumatologia',
      hace: 'La opera.',
      tiene: [
        { id: 'estudios', corto: 'Los estudios', que: 'Los estudios del hombro', dice: `Radiografía, ecografía y resonancia. La última, del ${cuando(DEL_HOMBRO[1].fecha)}.`, esta: true, de: ['rx', 'eco-hombro', 'resonancia'] },
        { id: 'consentimiento', corto: 'El consentimiento', que: 'El consentimiento firmado', fuentes: ['quirofanoConsentimiento'], ...marcado('consentimiento', 'No hay ninguno cargado.') },
        { id: 'ibuprofeno', corto: 'El ibuprofeno', que: 'Revisar el ibuprofeno de la guardia', dice: loQueDice('ibuprofeno'), esta: cerrada('ibuprofeno'), de: ['guardia', 'kine-2'], abiertas: ['ibuprofeno'] },
      ],
    },
    { id: 'cirugia', tiene: [{ id: 'papel-del-94', corto: 'El papel de 1994', que: 'El papel de la operación de 1994', dice: 'Anestesia le va a preguntar cómo le fue esa vez, y solo está lo que contó ella.', esta: cerrada('papel-del-94'), de: ['vesicula'], abiertas: ['papel-del-94'] }] },
    {
      id: 'enfermeria',
      tiene: [
        { id: 'ayuno', corto: 'El ayuno', que: 'Explicarle el ayuno', ...marcado('ayuno', 'No está anotado. Desde qué hora, lo dice Anestesia.') },
        { id: 'banio', corto: 'El baño previo', que: 'Explicarle el baño previo', ...marcado('banio', 'No está anotado. Va según el protocolo del centro.') },
      ],
    },
    { id: 'endocrinologia', tiene: [{ id: 'levotiroxina', corto: 'La levotiroxina', que: 'Qué dosis de levotiroxina toma', dice: `${loQueDice('levotiroxina')}${hoy.contesto.caja ? ` La caja que usa dice ${hoy.contesto.caja}: lo vio Farmacia hoy.` : ''}`, esta: cerrada('levotiroxina'), de: ['tiroides-26', 'antes-de-operar'], abiertas: ['levotiroxina'] }] },
  ];
}
export const faltanDe = (a: AlLado): readonly EnLaMano[] => a.tiene.filter((t) => !t.esta);
export const unaDeEllas = (van: readonly AlLado[], id: EnLaMano['id']): EnLaMano => van.flatMap((a) => a.tiene).find((t) => t.id === id)!;
/** Cuántas de las que faltan son de esa área, dicho en su mesa. */
export function cuantasSonTuyas(van: readonly AlLado[], area: AlLado['id']): string {
  const todas = van.flatMap(faltanDe).length;
  const tuyas = faltanDe(van.find((a) => a.id === area)!).length;
  if (!todas) return 'Ya no falta nada.';
  if (!tuyas) return todas === 1 ? 'Lo tuyo ya está. Falta una cosa, de otra área.' : `Lo tuyo ya está. Faltan ${todas} cosas, de otras áreas.`;
  return todas === 1 ? 'Falta una sola cosa, y es tuya.' : `De las ${todas} cosas que faltan, ${tuyas === todas ? 'todas son tuyas' : tuyas === 1 ? 'una es tuya' : `${tuyas} son tuyas`}.`;
}
