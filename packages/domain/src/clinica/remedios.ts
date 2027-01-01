/**
 * Lo que toma: el mismo remedio dos veces, dos de la misma familia y los cruces que están en la tabla.
 *
 * **La tabla tiene solo cruces con su ficha y su cita.** Si dos remedios no están, se dice eso: nunca «sin cruces».
 * No sugiere una dosis, ni empezar, cambiar o dejar nada: dice qué hay que preguntarle a quien lo indicó.
 */
import { sinCuenta, type Cuenta } from './comun';
import type { IdFuenteClinica } from './fuentes';

const llano = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();

export const FAMILIAS = {
  antiinflamatorios: { nombre: 'Antiinflamatorios', drogas: ['ibuprofeno', 'diclofenac', 'naproxeno', 'ketorolac', 'meloxicam', 'piroxicam', 'indometacina', 'celecoxib', 'etoricoxib'] },
  antidepresivosIsrs: { nombre: 'Antidepresivos ISRS', drogas: ['sertralina', 'escitalopram', 'citalopram', 'fluoxetina', 'paroxetina', 'fluvoxamina'] },
  diureticosDeAsa: { nombre: 'Diuréticos de asa', drogas: ['furosemida', 'torasemida', 'bumetanida'] },
  ieca: { nombre: 'Inhibidores de la ECA', drogas: ['enalapril', 'lisinopril', 'ramipril', 'perindopril', 'captopril'] },
  ara2: { nombre: 'Bloqueantes de la angiotensina', drogas: ['losartan', 'valsartan', 'telmisartan', 'candesartan', 'irbesartan', 'olmesartan'] },
  anticoagulantes: { nombre: 'Anticoagulantes', drogas: ['acenocumarol', 'warfarina', 'apixaban', 'rivaroxaban', 'dabigatran', 'enoxaparina'] },
  antipsicoticos: { nombre: 'Antipsicóticos', drogas: ['quetiapina', 'risperidona', 'olanzapina', 'haloperidol', 'levomepromazina', 'aripiprazol', 'clozapina'] },
  opioides: { nombre: 'Opioides', drogas: ['tramadol', 'codeina', 'morfina', 'oxicodona', 'metadona', 'fentanilo', 'buprenorfina', 'tapentadol'] },
  benzodiacepinas: { nombre: 'Benzodiacepinas', drogas: ['clonazepam', 'alprazolam', 'lorazepam', 'diazepam', 'bromazepam', 'midazolam'] },
  prazoles: { nombre: 'Protectores del estómago', drogas: ['omeprazol', 'esomeprazol', 'pantoprazol', 'lansoprazol', 'rabeprazol'] },
  estatinas: { nombre: 'Estatinas', drogas: ['atorvastatina', 'rosuvastatina', 'simvastatina', 'pravastatina'] },
  betabloqueantes: { nombre: 'Betabloqueantes', drogas: ['atenolol', 'bisoprolol', 'carvedilol', 'nebivolol', 'metoprolol', 'propranolol'] },
} as const satisfies Record<string, { readonly nombre: string; readonly drogas: readonly string[] }>;

/** Lo que dice la ficha, no lo que hay que hacer. */
export type NivelDelCruce = 'contraindicado' | 'no-recomendado' | 'con-control';
export const DICHO_DEL_NIVEL: Readonly<Record<NivelDelCruce, string>> = {
  contraindicado: 'La ficha dice que no van juntos',
  'no-recomendado': 'La ficha desaconseja juntarlos',
  'con-control': 'La ficha pide control si van juntos',
};
export interface Cruce {
  readonly id: string;
  readonly a: readonly string[];
  readonly b: readonly string[];
  readonly nivel: NivelDelCruce;
  readonly pasa: string;
  readonly fuente: IdFuenteClinica;
  /** La ficha nombra uno de la familia, y la tabla la lleva a los demás. Se muestra. */
  readonly porFamilia?: string;
}
const { antiinflamatorios, antidepresivosIsrs, ieca, ara2, benzodiacepinas, betabloqueantes } = FAMILIAS;
export const CRUCES: readonly Cruce[] = [
  { id: 'acenocumarol-antiinflamatorio', a: ['acenocumarol'], b: antiinflamatorios.drogas, nivel: 'no-recomendado', pasa: 'Sube el riesgo de sangrado.', fuente: 'anmatAcenoAine' },
  { id: 'acenocumarol-amiodarona', a: ['acenocumarol'], b: ['amiodarona'], nivel: 'con-control', pasa: 'La amiodarona puede potenciar al anticoagulante.', fuente: 'anmatAcenoAmio' },
  { id: 'ieca-espironolactona', a: ieca.drogas, b: ['espironolactona', 'eplerenona', 'amilorida'], nivel: 'con-control', pasa: 'Puede subir mucho el potasio.', fuente: 'aempsEnaK', porFamilia: 'enalapril' },
  { id: 'ieca-antiinflamatorio', a: ieca.drogas, b: antiinflamatorios.drogas, nivel: 'con-control', pasa: 'Puede empeorar el riñón y subir el potasio.', fuente: 'aempsEnaAine', porFamilia: 'enalapril' },
  { id: 'ara-antiinflamatorio', a: ara2.drogas, b: antiinflamatorios.drogas, nivel: 'con-control', pasa: 'Puede empeorar el riñón, subir el potasio y restarle efecto al de la presión.', fuente: 'araAine' },
  { id: 'simvastatina-claritromicina', a: ['simvastatina'], b: ['claritromicina', 'eritromicina', 'itraconazol', 'ketoconazol'], nivel: 'contraindicado', pasa: 'Sube la simvastatina en sangre y puede dañar el músculo.', fuente: 'aempsSimva' },
  { id: 'isrs-tramadol', a: antidepresivosIsrs.drogas, b: ['tramadol'], nivel: 'con-control', pasa: 'Puede provocar un síndrome serotoninérgico.', fuente: 'aempsEsc', porFamilia: 'escitalopram' },
  { id: 'benzodiacepina-opioide', a: benzodiacepinas.drogas, b: ['tramadol', 'codeina', 'morfina', 'oxicodona', 'metadona', 'fentanilo'], nivel: 'no-recomendado', pasa: 'Puede dar mucho sueño y frenar la respiración.', fuente: 'aempsTram', porFamilia: 'tramadol' },
  { id: 'litio-antiinflamatorio', a: ['litio'], b: antiinflamatorios.drogas, nivel: 'con-control', pasa: 'Sube el litio en sangre y puede intoxicar.', fuente: 'aempsLitio', porFamilia: 'ibuprofeno y piroxicam' },
  { id: 'metotrexato-antiinflamatorio', a: ['metotrexato'], b: antiinflamatorios.drogas, nivel: 'con-control', pasa: 'Puede subir el metotrexato en sangre, más si el riñón anda justo.', fuente: 'mtxAine' },
  { id: 'metotrexato-trimetoprima', a: ['metotrexato'], b: ['trimetoprima-sulfametoxazol'], nivel: 'no-recomendado', pasa: 'Aumenta la toxicidad del metotrexato.', fuente: 'aempsMtx' },
  { id: 'digoxina-amiodarona', a: ['digoxina'], b: ['amiodarona', 'espironolactona', 'eritromicina', 'itraconazol'], nivel: 'con-control', pasa: 'Sube la digoxina en sangre.', fuente: 'aempsDig' },
  { id: 'clopidogrel-omeprazol', a: ['clopidogrel'], b: ['omeprazol', 'esomeprazol'], nivel: 'no-recomendado', pasa: 'Le resta efecto al clopidogrel.', fuente: 'aempsClop' },
  { id: 'sildenafil-nitrato', a: ['sildenafil', 'tadalafil'], b: ['dinitrato de isosorbide', 'mononitrato de isosorbide', 'nitroglicerina'], nivel: 'contraindicado', pasa: 'Puede desplomar la presión.', fuente: 'aempsSild', porFamilia: 'sildenafil' },
  { id: 'alopurinol-azatioprina', a: ['alopurinol'], b: ['azatioprina', 'mercaptopurina'], nivel: 'no-recomendado', pasa: 'La azatioprina se acumula. Se notificaron casos mortales.', fuente: 'aempsAlop' },
  { id: 'glibenclamida-claritromicina', a: ['glibenclamida'], b: ['claritromicina', 'fluconazol', 'miconazol'], nivel: 'con-control', pasa: 'Puede bajar el azúcar de más.', fuente: 'anmatGlib' },
  { id: 'colchicina-claritromicina', a: ['colchicina'], b: ['claritromicina', 'eritromicina'], nivel: 'no-recomendado', pasa: 'Puede intoxicar. Se informaron muertes.', fuente: 'aempsColch' },
  { id: 'betabloqueante-verapamilo', a: betabloqueantes.drogas, b: ['verapamilo', 'diltiazem'], nivel: 'no-recomendado', pasa: 'Puede bloquear el corazón.', fuente: 'stoppB3' },
  { id: 'apixaban-carbamazepina', a: ['apixaban'], b: ['carbamazepina', 'fenitoina', 'fenobarbital', 'hierba de san juan'], nivel: 'no-recomendado', pasa: 'Baja el anticoagulante en sangre.', fuente: 'aempsApix' },
  { id: 'ciprofloxacina-tizanidina', a: ['ciprofloxacina'], b: ['tizanidina'], nivel: 'contraindicado', pasa: 'Sube mucho la tizanidina en sangre.', fuente: 'aempsCipro' },
];

const CONOCIDAS: ReadonlySet<string> = new Set([...Object.values(FAMILIAS).flatMap((f) => f.drogas as readonly string[]), ...CRUCES.flatMap((c) => [...c.a, ...c.b])]);

export interface CruceEncontrado {
  readonly uno: string;
  readonly otro: string;
  readonly cruce: Cruce;
}
export interface LecturaDeRemedios {
  readonly cruces: readonly CruceEncontrado[];
  /** Pares que la tabla no tiene. No quiere decir que no haya un cruce. */
  readonly paresSinFila: number;
  /** Los que la tabla no nombra en ninguna fila. */
  readonly noLosConoce: readonly string[];
  readonly dicho: string;
}
export function crucesDeRemedios(remedios: readonly string[]): Cuenta<LecturaDeRemedios> {
  const lista = [...new Map(remedios.filter((r) => llano(r)).map((r) => [llano(r), r.trim()])).entries()];
  if (lista.length < 2) return sinCuenta('Hacen falta al menos dos remedios distintos.');
  const cruces: CruceEncontrado[] = [];
  let paresSinFila = 0;
  lista.forEach(([uno, nUno], i) =>
    lista.slice(i + 1).forEach(([otro, nOtro]) => {
      const van = CRUCES.filter((c) => (c.a.includes(uno) && c.b.includes(otro)) || (c.a.includes(otro) && c.b.includes(uno)));
      if (!van.length) paresSinFila++;
      for (const cruce of van) cruces.push({ uno: nUno, otro: nOtro, cruce });
    }),
  );
  const noLosConoce = lista.filter(([l]) => !CONOCIDAS.has(l)).map(([, n]) => n);
  const resto = paresSinFila === 0 ? '' : `${paresSinFila === 1 ? 'Un par no está' : `${paresSinFila} pares no están`} en la tabla: no quiere decir que no haya un cruce.`;
  return {
    ok: true,
    cruces,
    paresSinFila,
    noLosConoce,
    dicho: [cruces.length ? `${cruces.length === 1 ? 'Un cruce' : `${cruces.length} cruces`} en la tabla.` : 'Ningún par está en la tabla de cruces.', cruces.length ? resto : 'No quiere decir que no haya un cruce.'].filter(Boolean).join(' '),
    fuentes: [...new Set(cruces.map((c) => c.cruce.fuente))],
    noDice: 'No dice qué hacer. Nadie deja ni cambia un remedio por esto: se le pregunta a quien lo indicó.',
  };
}

export interface Envase {
  readonly nombre: string;
  readonly drogas: readonly string[];
}
export interface RemediosRepetidos {
  readonly mismaDroga: readonly { readonly droga: string; readonly en: readonly string[] }[];
  readonly mismaFamilia: readonly { readonly familia: string; readonly drogas: readonly string[] }[];
}
export function remediosRepetidos(envases: readonly Envase[]): Cuenta<RemediosRepetidos> {
  if (!envases.length) return sinCuenta('No hay remedios cargados.');
  const por = new Map<string, { droga: string; en: string[] }>();
  for (const e of envases)
    for (const d of new Map(e.drogas.map((x) => [llano(x), x])).entries()) {
      const fila = por.get(d[0]) ?? { droga: d[1], en: [] };
      fila.en.push(e.nombre);
      por.set(d[0], fila);
    }
  const mismaFamilia = Object.values(FAMILIAS)
    .map((f) => ({ familia: f.nombre, drogas: (f.drogas as readonly string[]).filter((d) => por.has(d)).map((d) => por.get(d)!.droga) }))
    .filter((f) => f.drogas.length > 1);
  return { ok: true, mismaDroga: [...por.values()].filter((d) => d.en.length > 1), mismaFamilia, fuentes: ['stoppA3'], noDice: 'A veces está indicado así. Se le pregunta a quien lo indicó o en la farmacia.' };
}
