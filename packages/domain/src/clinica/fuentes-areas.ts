/**
 * Las fuentes de las mesas de trabajo de cada área. Misma regla que `fuentes.ts`: sin la cita leída en el documento, no entra.
 */
import type { FuenteClinica } from './fuentes';

const HTA = { quien: 'Ministerio de Salud de la Nación (Argentina)', anio: 2026, titulo: 'Guía de Práctica Clínica Nacional de Hipertensión Arterial, versión breve', url: 'https://www.argentina.gob.ar/sites/default/files/guia-breve-hta-2026-14-05.pdf', argentina: true } as const;
const HOMBRO = { quien: 'Gill y otros, BMC Musculoskeletal Disorders (Australia)', anio: 2020, titulo: 'Shoulder range of movement in the general population', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7549223/', argentina: false } as const;
const MEDLINE = { quien: 'MedlinePlus, Biblioteca Nacional de Medicina de Estados Unidos', anio: 2026, argentina: false } as const;

export const FUENTES_DE_LAS_AREAS = {
  htaPecho: { ...HTA, cita: 'Las emergencias requieren evaluación inmediata en servicios de emergencias más allá de los valores de presión arterial.' },
  htaSintomas: { ...HTA, cita: 'Los síntomas de la emergencia hipertensiva incluyen, entre otros' },
  htaOrina: { ...HTA, cita: 'Repetir ECG, FGe, RACo en muestra de orina aislada 1 vez al año' },
  htaOrinaSinDanio: { ...HTA, cita: 'Repetir ECG, FGe y RACo en muestra de orina aislada, cada 1 a 3 años' },
  pmoSesiones: { quien: 'Ministerio de Salud de la Nación (Argentina)', anio: 2002, titulo: 'Programa Médico Obligatorio, Resolución 201/2002, anexo I', url: 'https://www.argentina.gob.ar/normativa/recurso/73649/texactres201-2002MS-anexoI/htm', cita: 'Kinesioterapia: hasta 25 sesiones por beneficiario por año calendario', argentina: true },
  hombroTabla: { ...HOMBRO, cita: 'active shoulder abduction in degrees for males and females' },
  hombroSinDolor: { ...HOMBRO, cita: 'population cohort aged 20 years and over without shoulder pain and/or stiffness' },
  etapasDelTendon: { quien: 'American Society of Shoulder and Elbow Therapists (Estados Unidos)', anio: 2016, titulo: 'Consensus statement on rehabilitation following arthroscopic rotator cuff repair (PMID 26995456)', url: 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=26995456&rettype=abstract&retmode=text', cita: '2-week period of strict immobilization and a staged introduction of protected, passive range of motion during weeks 2-6', argentina: false },
  articulacion: { ...MEDLINE, titulo: 'Artritis séptica', url: 'https://medlineplus.gov/spanish/ency/article/000430.htm', cita: 'Se presenta fiebre e inflamación articular que generalmente está en una sola articulación' },
  coagulo: { ...MEDLINE, titulo: 'Trombosis venosa profunda', url: 'https://medlineplus.gov/spanish/ency/article/000156.htm', cita: 'Inflamación (edema) de una pierna o un brazo' },
} as const satisfies Record<string, FuenteClinica>;
export type IdFuenteDeLasAreas = keyof typeof FUENTES_DE_LAS_AREAS;
