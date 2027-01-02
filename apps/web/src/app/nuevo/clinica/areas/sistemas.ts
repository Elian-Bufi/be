/**
 * Los sistemas del cuerpo y los profesionales de un centro de salud, alrededor de una sola persona.
 * - Cada sistema dice qué piezas del cuerpo son suyas y de dónde sale la línea que lo nombra.
 * - Cada profesional dice para qué está, qué mira y en qué sistemas trabaja. **Si la atiende o no, y qué ve, lo contesta `queVe`.**
 * - De un sistema sin nada cargado se dice eso, y nada más.
 */
import type { QuienMira } from '@be/domain/dist/clinica';
import { EQUIPO, PERSONA } from '../caso';
import { TAMBIEN_LA_ATIENDEN } from './caso-areas';

export const IDS_DE_SISTEMA = ['nervios', 'movimiento', 'aire', 'rinon', 'hormonas', 'corazon', 'sangre', 'digestivo'] as const;
export type IdDeSistema = (typeof IDS_DE_SISTEMA)[number];
export interface Sistema {
  readonly id: IdDeSistema;
  readonly nombre: string;
  readonly es: string;
  readonly luz: readonly string[];
  /** De qué pieza sale la línea y, si va en par, de qué lado: -1 es la derecha de ella, que se ve a la izquierda. */
  readonly ancla: readonly [pieza: string, lado?: 1 | -1];
  readonly lado: 'izquierda' | 'derecha';
}
const ARTERIAS = ['aorta', 'art_cabeza', 'art_brazos', 'art_tronco', 'art_piernas'];
/** De arriba abajo, y cada uno del lado en que está: así las líneas no se cruzan. */
export const SISTEMAS: readonly Sistema[] = [
  { id: 'nervios', nombre: 'Nervios', es: 'El cerebro, la médula y los nervios. También el ánimo, el sueño y los sentidos.', luz: ['cerebro', 'cerebelo', 'tronco_enc', 'medula', 'nervios', 'opticos'], ancla: ['cerebro'], lado: 'izquierda' },
  { id: 'movimiento', nombre: 'Movimiento', es: 'Huesos, articulaciones, músculos y tendones.', luz: ['h_humero', 'h_radio', 'h_cubito', 'h_escapula', 'h_clavicula', 'h_coxal', 'h_femur', 'h_tibia', 'h_perone', 'h_rotula', 'LUMBAR', 'm_supraes', 'm_delant', 'm_dellat'], ancla: ['h_humero-'], lado: 'izquierda' },
  { id: 'aire', nombre: 'Aire', es: 'De la nariz a los pulmones: por donde entra el oxígeno.', luz: ['nariz', 'laringe', 'traquea', 'bronquios', 'pulmon_d', 'pulmon_i', 'diafragma'], ancla: ['pulmon_d'], lado: 'izquierda' },
  { id: 'rinon', nombre: 'Riñón y agua', es: 'Los riñones, que limpian la sangre y manejan el agua y las sales, y la vejiga.', luz: ['rinones', 'ureteres', 'vejiga'], ancla: ['rinones', -1], lado: 'izquierda' },
  { id: 'hormonas', nombre: 'Hormonas', es: 'Las glándulas que mandan mensajes por la sangre: tiroides, hipófisis, suprarrenales, páncreas y ovarios.', luz: ['tiroides', 'hipotalamo', 'hipofisis', 'suprarrenales', 'pancreas', 'ovarios'], ancla: ['tiroides'], lado: 'derecha' },
  { id: 'corazon', nombre: 'Corazón y arterias', es: 'El corazón, que empuja la sangre, y las arterias que la llevan.', luz: ['corazon_d', 'corazon_i', ...ARTERIAS], ancla: ['corazon_i'], lado: 'derecha' },
  { id: 'sangre', nombre: 'Sangre y defensas', es: 'Lo que viaja por las venas, el bazo y el timo.', luz: ['bazo', 'timo', 'cavas', 'venas', 'porta'], ancla: ['bazo'], lado: 'derecha' },
  { id: 'digestivo', nombre: 'Digestivo', es: 'De la boca al recto, con el hígado y el páncreas.', luz: ['esofago', 'estomago', 'higado', 'pancreas', 'duodeno', 'yeyuno', 'ileon', 'colon', 'recto'], ancla: ['colon', 1], lado: 'derecha' },
];

export type IdDeMesa = 'clinica' | 'cardiologia' | 'traumatologia' | 'endocrinologia' | 'kinesiologia' | 'nutricion' | 'laboratorio' | 'farmacia' | 'enfermeria' | 'anestesia' | 'imagenes' | 'reumatologia' | 'cirugia' | 'entrenador';
export const MESAS: readonly { readonly valor: IdDeMesa }[] = [{ valor: 'clinica' }, { valor: 'cardiologia' }, { valor: 'traumatologia' }, { valor: 'cirugia' }, { valor: 'endocrinologia' }, { valor: 'reumatologia' }, { valor: 'kinesiologia' }, { valor: 'nutricion' }, { valor: 'entrenador' }, { valor: 'laboratorio' }, { valor: 'farmacia' }, { valor: 'enfermeria' }, { valor: 'anestesia' }, { valor: 'imagenes' }];
export interface Profesional {
  readonly id: string;
  readonly nombre: string;
  readonly persona?: string;
  /** Para qué está, en una línea. */
  readonly hace: string;
  /** Lo que mira del cuerpo. */
  readonly luz: readonly string[];
  readonly sistemas: readonly IdDeSistema[];
  readonly quien: QuienMira;
  readonly mesa?: IdDeMesa;
}
/** Trabaja en el centro y hoy no la atiende: con eso no ve nada, sea quien sea. */
const NO_LA_ATIENDE: QuienMira = { rol: 'clinica', laAtiende: false };
const S = Object.fromEntries(SISTEMAS.map((s) => [s.id, s.luz])) as Readonly<Record<IdDeSistema, readonly string[]>>;
const CORAZON_Y_AIRE = ['corazon_d', 'corazon_i', 'pulmon_d', 'pulmon_i'];
type Lo = Omit<Profesional, 'id' | 'nombre' | 'hace' | 'quien' | 'sistemas'>;
const atiende = (id: string, rol: QuienMira['rol'], nombre: string, hace: string, sistemas: readonly IdDeSistema[], lo: Lo): Profesional => ({ id, nombre, hace, sistemas, quien: { rol, laAtiende: true }, ...lo });
const esta = (id: string, nombre: string, hace: string, sistemas: readonly IdDeSistema[], luz: readonly string[] = sistemas.flatMap((s) => S[s])): Profesional => ({ id, nombre, hace, sistemas, luz, quien: NO_LA_ATIENDE });

export const GRUPOS: readonly { readonly titulo: string; readonly quienes: readonly Profesional[] }[] = [
  {
    titulo: `La atienden`,
    quienes: [
      atiende('clinica', 'clinica', 'Clínica médica', 'Junta todo y la sigue en el tiempo.', ['corazon', 'aire', 'sangre', 'rinon', 'digestivo', 'hormonas', 'nervios'], { persona: EQUIPO.clinica, luz: [...CORAZON_Y_AIRE, 'higado', 'estomago', 'rinones'], mesa: 'clinica' }),
      atiende('cardiologia', 'cardiologia', 'Cardiología', 'El corazón, las arterias y la presión.', ['corazon'], { persona: EQUIPO.cardiologia, luz: S.corazon, mesa: 'cardiologia' }),
      atiende('traumatologia', 'traumatologia', 'Traumatología', 'Huesos, articulaciones y tendones.', ['movimiento'], { persona: EQUIPO.traumatologia, luz: S.movimiento, mesa: 'traumatologia' }),
      atiende('reumatologia', 'reumatologia', 'Reumatología', 'Las articulaciones inflamadas y las defensas.', ['movimiento', 'sangre'], { persona: EQUIPO.reumatologia, luz: ['h_palma', 'MANOS', 'h_radio', 'h_cubito'], mesa: 'reumatologia' }),
      atiende('endocrinologia', 'endocrinologia', 'Endocrinología', 'Tiroides, azúcar, huesos y hormonas.', ['hormonas'], { persona: EQUIPO.endocrinologia, luz: S.hormonas, mesa: 'endocrinologia' }),
      atiende('cirugia', 'cirugia', 'Cirugía', 'Opera, y sigue cómo cicatriza.', ['digestivo', 'movimiento'], { persona: EQUIPO.cirugia, luz: [...S.digestivo, 'm_supraes-'], mesa: 'cirugia' }),
      atiende('anestesia', 'anestesia', 'Anestesia', 'La duerme, la cuida mientras la operan y le calma el dolor.', ['corazon', 'aire', 'nervios', 'rinon'], { persona: TAMBIEN_LA_ATIENDEN.anestesia, luz: [...CORAZON_Y_AIRE, 'laringe', 'traquea', 'rinones'], mesa: 'anestesia' }),
      atiende('enfermeria', 'enfermeria', 'Enfermería', 'Está al lado de ella y nota primero lo que cambia.', IDS_DE_SISTEMA, { persona: TAMBIEN_LA_ATIENDEN.enfermeria, luz: CORAZON_Y_AIRE, mesa: 'enfermeria' }),
      atiende('farmacia', 'farmacia', 'Farmacia', 'Una sola lista de remedios, y lo que se cruza.', ['rinon', 'digestivo', 'sangre'], { persona: TAMBIEN_LA_ATIENDEN.farmacia, luz: ['estomago', 'higado', 'rinones'], mesa: 'farmacia' }),
      atiende('laboratorio', 'laboratorio', 'Laboratorio', 'Que el número sea bueno, llegue y alguien lo lea.', ['sangre', 'rinon', 'hormonas'], { persona: TAMBIEN_LA_ATIENDEN.laboratorio, luz: S.sangre, mesa: 'laboratorio' }),
      atiende('imagenes', 'imagenes', 'Imágenes', 'El estudio nuevo, al lado del anterior.', IDS_DE_SISTEMA, { persona: TAMBIEN_LA_ATIENDEN.imagenes, luz: ['h_humero', 'h_escapula', 'h_clavicula', 'LUMBAR', 'tiroides'], mesa: 'imagenes' }),
      atiende('kinesiologia', 'kinesiologia', 'Kinesiología', 'Volver a moverse, por etapas y con medidas.', ['movimiento'], { persona: TAMBIEN_LA_ATIENDEN.kinesiologia, luz: ['HOMBRO', 'm_delant-', 'm_dellat-', 'm_delpos-'], mesa: 'kinesiologia' }),
      atiende('nutricion', 'nutricion', 'Nutrición', 'Qué come, y cómo sostenerlo.', ['digestivo'], { persona: TAMBIEN_LA_ATIENDEN.nutricion, luz: ['estomago', 'yeyuno', 'ileon'], mesa: 'nutricion' }),
      atiende('entrenador', 'entrenador', 'Entrenamiento', 'La fuerza y el movimiento de todos los días.', ['movimiento'], { persona: TAMBIEN_LA_ATIENDEN.entrenador, luz: ['m_recto', 'm_vastoext', 'm_vastomed', 'm_glmayor', 'm_pecest', 'm_dellat', 'm_bicepsl', 'm_gemint'], mesa: 'entrenador' }),
    ],
  },
  {
    titulo: 'También trabajan acá. Hoy no la atienden',
    quienes: [
      esta('guardia', 'Guardia', 'Decide rápido, muchas veces sin conocer a la persona.', IDS_DE_SISTEMA, CORAZON_Y_AIRE),
      esta('internacion', 'Internación', 'Los días en la sala y la vuelta a casa.', IDS_DE_SISTEMA, CORAZON_Y_AIRE),
      esta('neumonologia', 'Neumonología', 'Los pulmones y el aire.', ['aire']),
      esta('nefrologia', 'Nefrología', 'Los riñones.', ['rinon'], ['rinones']),
      esta('urologia', 'Urología', 'La vejiga y las vías de la orina.', ['rinon'], ['rinones', 'ureteres', 'vejiga']),
      esta('gastroenterologia', 'Gastroenterología', 'Del esófago al colon, con el hígado y el páncreas.', ['digestivo']),
      esta('hematologia', 'Hematología', 'La sangre y la coagulación.', ['sangre']),
      esta('infectologia', 'Infectología', 'Infecciones y vacunas.', ['sangre', 'aire'], ['timo', 'bazo', 'pulmon_d', 'pulmon_i']),
      esta('neurologia', 'Neurología', 'El cerebro, la médula y los nervios.', ['nervios']),
      esta('salud-mental', 'Salud mental', 'El ánimo, la ansiedad, el sueño y los vínculos.', ['nervios'], ['cerebro']),
      esta('oftalmologia', 'Oftalmología', 'Los ojos y la vista.', ['nervios'], ['h_ojo', 'opticos']),
      esta('otorrino', 'Otorrinolaringología', 'Oídos, nariz y garganta.', ['aire', 'nervios'], ['nariz', 'laringe', 'lengua']),
      esta('fonoaudiologia', 'Fonoaudiología', 'La voz, el habla y tragar bien.', ['aire', 'digestivo', 'nervios'], ['lengua', 'laringe']),
      esta('odontologia', 'Odontología', 'La boca y los dientes.', ['digestivo'], ['h_dientes', 'h_mandibula', 'salivales']),
      esta('ginecologia', 'Ginecología', 'Controles, embarazo y menopausia.', ['hormonas'], ['utero', 'ovarios']),
      esta('dermatologia', 'Dermatología', 'La piel, el pelo y las uñas.', ['sangre'], ['PIEL']),
      esta('oncologia', 'Oncología', 'Tratamiento y controles del cáncer.', IDS_DE_SISTEMA, ['timo', 'bazo', 'higado', 'pulmon_d', 'pulmon_i']),
      esta('deporte', 'Medicina del deporte', 'Entrenar con una lesión o después de una operación.', ['movimiento', 'corazon'], ['h_femur', 'h_tibia', 'h_rotula', 'm_recto', 'corazon_d', 'corazon_i']),
      esta('ocupacional', 'Terapia ocupacional', 'Volver a vestirse, cocinar y trabajar.', ['movimiento', 'nervios'], ['h_palma', 'MANOS', 'h_radio', 'h_cubito']),
      esta('patologia', 'Patología', 'Mira el tejido y dice qué es.', IDS_DE_SISTEMA, ['tiroides', 'colon', 'utero']),
      esta('pediatria', 'Pediatría', `Chicas y chicos: crecer, con sus vacunas.`, IDS_DE_SISTEMA, ['h_femur', 'h_tibia', 'h_humero', 'h_craneo']),
      esta('social', 'Trabajo social', 'La casa, la familia y los trámites.', [], []),
    ],
  },
];
export const PROFESIONALES: readonly Profesional[] = GRUPOS.flatMap((g) => g.quienes);
export const profesional = (id: string): Profesional => PROFESIONALES.find((p) => p.id === id)!;
/** Ella: ve su historia entera. La entrada le saca lo que es para una sola área (`loQueSeMuestra`). */
export const ELLA: QuienMira = { rol: 'persona', laAtiende: true };
export const NOMBRE_DE_ELLA: string = PERSONA.nombre;
