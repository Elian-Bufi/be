/** Las fuentes del seguimiento: glucosa, presión en casa y electrocardiograma. Misma regla que `fuentes.ts`: sin la cita leída en el documento, no entra. */
import type { FuenteClinica } from './fuentes';

const DM2 = { quien: 'Ministerio de Salud de la Nación (Argentina)', anio: 2019, titulo: 'Guía de Práctica Clínica Nacional de Diabetes Tipo 2, versión breve', url: 'https://www.argentina.gob.ar/sites/default/files/bancos/2021-01/guia-nacional-practica-clinica-diabetes-mellitius-tipo2_version-abreviada.pdf', argentina: true } as const;
const HTA = { quien: 'Ministerio de Salud de la Nación (Argentina)', anio: 2026, titulo: 'Guía de Práctica Clínica Nacional de Hipertensión Arterial, versión breve', url: 'https://www.argentina.gob.ar/sites/default/files/guia-breve-hta-2026-14-05.pdf', argentina: true } as const;
const SENSOR = { quien: 'Consenso internacional sobre tiempo en rango, Diabetes Care', anio: 2019, titulo: 'Clinical Targets for Continuous Glucose Monitoring Data Interpretation (PMID 31177185)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6973648', argentina: false } as const;
const MSD = { quien: 'Manual MSD, versión para profesionales', anio: 2026, titulo: 'Electrocardiografía', url: 'https://www.msdmanuals.com/es/professional/trastornos-cardiovasculares/pruebas-y-procedimientos-cardiovasculares/electrocardiograf%C3%ADa', argentina: false } as const;
const UTAH = { quien: 'Universidad de Utah, ECG Learning Center', anio: 2026, titulo: 'Characteristics of the Normal ECG', url: 'https://ecg.utah.edu/lesson/3', argentina: false } as const;

export const FUENTES_DEL_SEGUIMIENTO = {
  dmDedo: { ...DM2, cita: 'AMG preprandial 90 a 130 mg/dl menor a 150 mg/dl' },
  dmDedoDespues: { ...DM2, cita: 'AMG postprandial (2 hs de iniciada la ingesta) menor a 180 mg/dl menor a 210 mg/dl' },
  dmDedoParaQuien: { ...DM2, cita: 'El automonitoreo glucémico tiene utilidad limitada en personas con DM2 reservándose para quienes reciben insulina' },
  dmCotejar: { ...DM2, cita: 'Cotejar los resultados con el registro alimentario' },
  dmTecnica: { ...DM2, cita: 'Restos de comida en los dedos' },
  sensorDias: { ...SENSOR, cita: 'recommend 70% of data from 14 days' },
  sensorMetas: { ...SENSOR, cita: '>70%; >16 h, 48 min 70–180 mg/dL' },
  sensorMayores: { ...SENSOR, cita: '>50%; >12 h 70–180 mg/dL' },
  sensorVaria: { ...SENSOR, cita: 'Glycemic variability (%CV) target ≤36%' },
  hta26Urgente: { ...HTA, cita: 'valores de PA mayores a 180 mmHg de sistólica y/o 120 mmHg de diastólica' },
  hta26Sintomas: { ...HTA, cita: 'Los síntomas de la emergencia hipertensiva incluyen, entre otros' },
  hta26Toma: { ...HTA, cita: 'Permanecer al menos 5 minutos en reposo, sentado tranquilo y en silencio' },
  ecgPartes: { ...MSD, cita: 'Onda P = activación (despolarización) de las aurículas' },
  ecgPr: { ...MSD, cita: 'En condiciones normales, es de 0,10 a 0,20 segundos' },
  ecgQrs: { ...MSD, cita: 'En condiciones normales, el complejo QRS dura entre 0,07 y 0,10 segundos' },
  ecgAncho: { ...MSD, cita: 'Un intervalo ≥ 0,12 seg se considera bloqueo de rama completo' },
  ecgSinP: { ...MSD, cita: 'Ondas P Ausente Fibrilación auricular' },
  ecgUtah: { ...UTAH, cita: 'PR Interval: 0.12 - 0.20 sec' },
  ecgLatidos: { quien: 'MedlinePlus, Biblioteca Nacional de Medicina de Estados Unidos', anio: 2026, titulo: 'Electrocardiograma', url: 'https://medlineplus.gov/spanish/ency/article/003868.htm', cita: 'Frecuencia cardíaca: 60 a 100 latidos por minuto', argentina: false },
  fibrilacion: { quien: 'MedlinePlus, Biblioteca Nacional de Medicina de Estados Unidos', anio: 2026, titulo: 'Fibrilación auricular', url: 'https://medlineplus.gov/spanish/atrialfibrillation.html', cita: 'su corazón late de manera irregular', argentina: false },
} as const satisfies Record<string, FuenteClinica>;
