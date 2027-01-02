/**
 * Las fuentes de las mesas de trabajo de cada área. Misma regla que `fuentes.ts`: sin la cita leída en el documento, no entra.
 */
import type { FuenteClinica } from './fuentes';

const HTA = { quien: 'Ministerio de Salud de la Nación (Argentina)', anio: 2026, titulo: 'Guía de Práctica Clínica Nacional de Hipertensión Arterial, versión breve', url: 'https://www.argentina.gob.ar/sites/default/files/guia-breve-hta-2026-14-05.pdf', argentina: true } as const;
const HOMBRO = { quien: 'Gill y otros, BMC Musculoskeletal Disorders (Australia)', anio: 2020, titulo: 'Shoulder range of movement in the general population', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7549223/', argentina: false } as const;
const MEDLINE = { quien: 'MedlinePlus, Biblioteca Nacional de Medicina de Estados Unidos', anio: 2026, argentina: false } as const;
const OSTEOPOROSIS = { quien: 'Schurman y otros, Medicina (Buenos Aires)', anio: 2017, titulo: 'Guías argentinas para el diagnóstico, la prevención y el tratamiento de la osteoporosis 2015', url: 'https://www.scielo.org.ar/scielo.php?script=sci_arttext&pid=S0025-76802017000100010', argentina: true } as const;
const RESONANCIA = { quien: 'Yubran y otros, Insights into Imaging (España)', anio: 2024, titulo: 'Rotator cuff tear patterns: MRI appearance and its surgical relevance', url: 'https://www.ebi.ac.uk/europepmc/webservices/rest/PMC10899560/fullTextXML', argentina: false } as const;
const CRITICOS = { quien: 'Fundación Bioquímica Argentina', anio: 2026, titulo: 'Recomendaciones para la comunicación efectiva de resultados críticos en el laboratorio', url: 'https://www.fba.org.ar/wp-content/uploads/2026/05/Recomendacion-4-Final.pdf', argentina: true } as const;
const MUESTRA = { quien: 'Fundación Bioquímica Argentina', anio: 2026, titulo: 'Recomendaciones para preparar al paciente antes de la toma de sangre', url: 'https://www.fba.org.ar/wp-content/uploads/2026/02/AVANCE-3-GTFPYPA.pdf', argentina: true } as const;
const DROGA = (titulo: string, hoja: string) => ({ ...MEDLINE, titulo: `${titulo}, información para pacientes`, url: `https://medlineplus.gov/spanish/druginfo/meds/${hoja}-es.html` }) as const;
const METOTREXATO = { quien: 'AEMPS (España)', anio: 2026, titulo: 'Ficha técnica de metotrexato', url: 'https://cima.aemps.es/cima/dochtml/ft/40698/FT_40698.html', argentina: false } as const;
const LEY_26529 = { quien: 'Congreso de la Nación', anio: 2009, url: 'https://www.argentina.gob.ar/normativa/nacional/ley-26529-160432/actualizacion', argentina: true } as const;
const HERIDA = { ...MEDLINE, titulo: 'Infecciones de heridas quirúrgicas: tratamiento', url: 'https://medlineplus.gov/spanish/ency/article/007645.htm' } as const;
const QUIROFANO = { quien: 'Ministerio de Salud de la Nación (Argentina)', anio: 2012, titulo: 'Resolución 28/2012, lista de verificación para la seguridad de la cirugía', url: 'https://e-legis-ar.msal.gov.ar/htdocs/legisalud/migration/pdf/18959.pdf', argentina: true } as const;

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
  tshSemanas: { quien: 'ANMAT (Argentina)', anio: 2017, titulo: 'Prospecto de levotiroxina, Disposición 10647/17', url: 'https://boletin.anmat.gob.ar/octubre_2017/Dispo_10647-17.pdf', cita: 'Se realizarán controles de laboratorio a Intervalos de 6 a 8 semanas', argentina: true },
  tiroidesAvisa: { ...MEDLINE, titulo: 'Hipotiroidismo', url: 'https://medlineplus.gov/spanish/ency/article/000353.htm', cita: 'Presenta dolor torácico o latidos cardíacos acelerados' },
  noduloAvisa: { ...MEDLINE, titulo: 'Nódulo tiroideo', url: 'https://medlineplus.gov/spanish/ency/article/007265.htm', cita: 'si siente u observa una protuberancia o masa en el cuello' },
  valorT: { ...OSTEOPOROSIS, cita: 'es el número de desvíos estándar por arriba o por debajo de la media de DMO normal de la población adulta joven del mismo sexo' },
  densidadConCorticoides: { ...OSTEOPOROSIS, cita: 'En circunstancias excepcionales (por ejemplo, tratamiento con corticoides, trasplante): 6-12 meses' },
  pesoInvoluntario: { ...MEDLINE, titulo: 'Pérdida de peso involuntaria', url: 'https://medlineplus.gov/spanish/ency/article/003107.htm', cita: 'o el 5% de su peso corporal normal durante 6 a 12 meses o menos sin conocer la razón' },
  metotrexatoAvisa: { ...MEDLINE, titulo: 'Metotrexato, información para pacientes', url: 'https://medlineplus.gov/spanish/druginfo/meds/a682019-es.html', cita: 'dolor de garganta, escalofríos, fiebre u otras señales de infección; moretones o sangrado inusuales; cansancio excesivo' },
  consentimiento: { ...LEY_26529, titulo: 'Ley 26.529, derechos del paciente, art. 7', cita: 'en los que será por escrito y debidamente suscrito: a) Internación; b) Intervención quirúrgica' },
  historiaCopia: { ...LEY_26529, titulo: 'Ley 26.529, derechos del paciente, arts. 14 y 18', cita: 'La entrega se realizará dentro de las cuarenta y ocho (48) horas de solicitada' },
  historiaDiezAnios: { ...LEY_26529, titulo: 'Ley 26.529, derechos del paciente, arts. 14 y 18', cita: 'debe regir durante el plazo mínimo de DIEZ (10) años' },
  heridaPrednisona: { ...HERIDA, cita: 'Toma corticosteroides (por ejemplo, prednisona)' },
  heridaTreintaDias: { ...HERIDA, cita: 'se presentan en los primeros 30 días luego de la cirugía' },
  heridaAvisa: { ...HERIDA, cita: 'si su herida quirúrgica presenta cualquier signo de infección' },
  tendonGrasa: { ...RESONANCIA, cita: 'Fatty infiltration of the RC tendons is crucial in the prognosis and outcome' },
  tendonSinAcuerdo: { ...RESONANCIA, cita: 'There is no universally accepted classification for RC tears' },
  estudiosDelHombro: { ...MEDLINE, titulo: 'Problemas del manguito de los rotadores', url: 'https://medlineplus.gov/spanish/ency/article/000438.htm', cita: 'Puede mostrar un desgarro en el manguito de los rotadores' },
  coagulo: { ...MEDLINE, titulo: 'Trombosis venosa profunda', url: 'https://medlineplus.gov/spanish/ency/article/000156.htm', cita: 'Inflamación (edema) de una pierna o un brazo' },
  criticoSinLista: { ...CRITICOS, cita: 'No existe una lista única universal de resultados críticos' },
  criticoRepite: { ...CRITICOS, cita: 'confirma que la repetición es correcta' },
  criticoRegistro: { ...CRITICOS, cita: 'fecha, hora, paciente, prueba, valor, unidad, emisor y receptor de la comunicación' },
  muestraAyuno: { ...MUESTRA, cita: 'no ingerir alimentos ni bebidas por al menos 8 horas previas a la extracción' },
  muestraHora: { ...MUESTRA, cita: 'entre las 07:00 y las 09:00 h' },
  muestraReposo: { ...MUESTRA, cita: 'reposo en posición sentada durante 15 minutos previos' },
  muestraRemedios: { ...MUESTRA, cita: 'registrar esta condición y considerarla durante la interpretación de los resultados' },
  metotrexatoPorError: { ...DROGA('Metotrexato', 'a682019'), cita: 'tomaron metotrexato una vez al día en lugar de una vez a la semana por error' },
  metotrexatoElDia: { quien: 'AEMPS (España)', anio: 2019, titulo: 'Metotrexato: nuevas medidas para evitar reacciones adversas por errores en su administración', url: 'https://www.aemps.gob.es/informa/notasinformativas/medicamentosusohumano-3/seguridad-1/metotrexato-nuevas-medidas-para-evitar-reacciones-adversas-por-errores-en-su-administracion/', cita: 'recordando al paciente que el medicamento se debe administrar una vez por semana y comprobar que lo está tomando de forma correcta', argentina: false },
  folicoIndicado: { ...DROGA('Ácido fólico', 'a682591'), cita: 'no deje de tomar este medicamento hasta que su médico se lo indique' },
  losartanSal: { ...DROGA('Losartán', 'a695008'), cita: 'No use sustitutos de sal que contengan potasio sin hablar con su médico' },
  ibuprofenoDoble: { ...DROGA('Ibuprofeno', 'a682159'), cita: 'medicamento de venta libre que también contenga ibuprofeno' },
  levotiroxinaAyunas: { ...DROGA('Levotiroxina', 'a682461'), cita: 'con el estómago vacío, 30 minutos a 1 hora antes del desayuno' },
  prednisonaComida: { ...DROGA('Prednisona', 'a601102'), cita: 'la prednisona se toma con alimentos' },
  prednisonaTarjeta: { ...DROGA('Prednisona', 'a601102'), cita: 'Debe llevar una tarjeta o usar una pulsera con esta información' },
  presionReposo: { ...HTA, cita: 'Permanecer al menos 5 minutos en reposo, sentado tranquilo y en silencio' },
  presionPostura: { ...HTA, cita: 'Sentada, ambos pies apoyados en el piso y sin cruzar las piernas' },
  presionManguito: { ...HTA, cita: 'Colocar el borde inferior del manguito 2 cm por encima del pliegue del codo' },
  presionOtra: { ...HTA, cita: 'realizar al menos una medición adicional' },
  quirofanoConsentimiento: { ...QUIROFANO, cita: 'CONSENTIMIENTO INFORMADO FIRMADO' },
  quirofanoAlergias: { ...QUIROFANO, cita: 'El coordinador le preguntará si el paciente tiene alergias conocidas y, si es así, cuáles' },
  quirofanoUnias: { ...QUIROFANO, cita: 'Despintar, si fuese necesario las uñas' },
  quirofanoAire: { ...QUIROFANO, cita: 'usando un método válido es más importante que el método elegido' },
  anestesiaAlergias: { ...MEDLINE, titulo: 'Anestesia general', url: 'https://medlineplus.gov/spanish/ency/article/007410.htm', cita: 'Tiene alergias o un historial familiar de alergia a los medicamentos' },
  anestesiaFuma: { ...MEDLINE, titulo: 'Anestesia general', url: 'https://medlineplus.gov/spanish/ency/article/007410.htm', cita: 'Tiene problemas cardíacos, pulmonares o renales' },
  anestesiaAyuno: { ...MEDLINE, titulo: 'Anestesia general', url: 'https://medlineplus.gov/spanish/ency/article/007410.htm', cita: 'Siga las instrucciones acerca de cuándo dejar de comer y beber' },
  densidadPreparacion: { ...MEDLINE, titulo: 'Examen de densidad mineral ósea', url: 'https://medlineplus.gov/spanish/ency/article/007197.htm', cita: 'NO tome suplementos de calcio por 24 horas antes de la prueba' },
  densidadMetal: { ...MEDLINE, titulo: 'Examen de densidad mineral ósea', url: 'https://medlineplus.gov/spanish/ency/article/007197.htm', cita: 'quitarse todos los artículos de metal de su cuerpo, como las joyas y hebillas' },
  recuentoDe28: { quien: 'Revista Española de Reumatología', anio: 2002, titulo: 'Recuentos articulares en la artritis reumatoide', url: 'https://www.elsevier.es/es-revista-revista-espanola-reumatologia-29-pdf-download-13029548', cita: 'recoger por separado el número de articulaciones dolorosas y el número de articulaciones tumefactas y evaluar un mínimo de 28 articulaciones', argentina: false },
  recuentoSinPies: { quien: 'Revista Española de Reumatología', anio: 2002, titulo: 'Recuentos articulares en la artritis reumatoide', url: 'https://www.elsevier.es/es-revista-revista-espanola-reumatologia-29-pdf-download-13029548', cita: 'la falta de inclusión de las articulaciones de los tobillos y pies', argentina: false },
  metotrexatoCada: { ...METOTREXATO, cita: 'al menos una vez al mes durante los seis meses siguientes y al menos cada tres meses posteriormente' },
  metotrexatoSangre: { ...METOTREXATO, cita: 'Hemograma completo con fórmula leucocitaria y trombocitos' },
  metotrexatoHigado: { ...METOTREXATO, cita: 'Se debe prestar especial atención a la aparición de toxicidad hepática' },
  metotrexatoRinon: { ...METOTREXATO, cita: 'seguimiento de la función renal por medio de pruebas de función renal y análisis de orina' },
  artritisCuello: { ...MEDLINE, titulo: 'Artritis reumatoide', url: 'https://medlineplus.gov/spanish/ency/article/000431.htm', cita: 'Lesión en la columna cuando los huesos del cuello resultan dañados' },
  prednisonaDefensas: { ...DROGA('Prednisona', 'a601102'), cita: 'la prednisona puede disminuir su capacidad de combatir las infecciones' },
  neumococoDefensas: { quien: 'Ministerio de Salud de la Nación (Argentina)', anio: 2024, titulo: 'Lineamientos técnicos y manual de vacunación, neumococo de 20 serotipos', url: 'https://argentina.gob.ar/sites/default/files/2018/02/lineamiento_tecnico_vcn20_2024.pdf', cita: 'Inmunodepresión farmacológica o radioterapia', argentina: true },
  ecoTiroidesPreparacion: { ...MEDLINE, titulo: 'Ecografía de la tiroides', url: 'https://medlineplus.gov/spanish/ency/article/003776.htm', cita: 'No necesitan preparación especial para este examen' },
} as const satisfies Record<string, FuenteClinica>;
export type IdFuenteDeLasAreas = keyof typeof FUENTES_DE_LAS_AREAS;
