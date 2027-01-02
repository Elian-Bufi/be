/**
 * El registro de las cuentas de BE Clínica: cuáles hay y cuáles quedaron afuera, con el motivo.
 *
 * La maqueta tenía 104 herramientas. Acá están las que se pudieron respaldar con su fuente y no deciden por nadie. Las
 * demás no se perdieron: cada una dice qué le falta para entrar.
 */
/** El nombre de la función y de qué herramienta de la maqueta salió. `cambió`: no da lo mismo que la maqueta, y por qué. */
export interface CuentaRegistrada {
  readonly nombre: string;
  readonly deLaMaqueta: string | null;
  readonly cambio?: string;
}
export const CUENTAS_CLINICAS = {
  filtrado: { nombre: 'Filtrado del riñón', deLaMaqueta: 'metabolico/filtrado', cambio: 'Da una sola fórmula, la que corresponde a esa creatinina, y la informa como manda el Ministerio: hasta 90 o «mayor a 90», y con MDRD-4 «mayor o igual a 60». Sin saber la fórmula o el sexo registrado, no calcula.' },
  filtradoHabitual: { nombre: 'Filtrado promedio a cada edad', deLaMaqueta: null },
  casilleroDelRinon: { nombre: 'Casillero del riñón', deLaMaqueta: 'metabolico/grilla_rinon' },
  cambioDelFiltrado: { nombre: 'Cómo cambió el filtrado', deLaMaqueta: 'metabolico/tendencia_rinon', cambio: 'Con menos de un año no lo lleva a un año, y no avisa si la creatinina se movió lo que se mueve sola. La edad sale del nacimiento y no se carga a mano.' },
  azucarEnAyunas: { nombre: 'Azúcar en ayunas', deLaMaqueta: 'metabolico/diagnostico_azucar', cambio: 'Dice qué pide la guía después, no si tiene diabetes. «Bajo» es solo para quien se trata, y empieza en 70, como dice la guía; la maqueta lo decía de cualquiera y desde 69.' },
  promedioDeLaGlicosilada: { nombre: 'Promedio de la glicosilada', deLaMaqueta: null },
  colesterolCalculado: { nombre: 'Colesterol LDL calculado', deLaMaqueta: 'metabolico/colesterol_calculado', cambio: 'Un LDL que da menos de 1 no se informa. Sampson llega hasta 900 de triglicéridos, como dice la fuente argentina.' },
  presionEnCasa: { nombre: 'Presión en casa', deLaMaqueta: 'clinica/presion_casa', cambio: 'La guía nacional de 2026 pide cuatro días y el consenso de 2025, tres: se dicen los dos. Solo cuentan los días de la misma semana con dos tomas a la mañana y dos a la noche.' },
  consultorioYCasa: { nombre: 'Consultorio y casa', deLaMaqueta: 'clinica/fenotipo_presion', cambio: 'Dice dónde está alta, sin ponerle nombre de enfermedad.' },
  alPararse: { nombre: 'Presión al pararse', deLaMaqueta: 'clinica/presion_al_pararse', cambio: 'Las dos fuentes argentinas no coinciden, y se muestran las dos: la guía pide que la baja se sostenga en las dos mediciones.' },
  qtCorregido: { nombre: 'QT corregido', deLaMaqueta: 'cardiologia/qt_corregido', cambio: 'En mujeres, el corte es más de 460: es el que trae la fuente. Sin el sexo registrado, no calcula.' },
  fraccionDeEyeccion: { nombre: 'Fracción de eyección', deLaMaqueta: 'cardiologia/fraccion_eyeccion', cambio: 'Sin «mejorada»: no había una cita que la respaldara.' },
  subidaDePeso: { nombre: 'Subida de peso en pocos días', deLaMaqueta: 'cardiologia/peso_insuficiencia' },
  cambioReal: { nombre: '¿Cambió de verdad?', deLaMaqueta: 'laboratorio/cambio-real', cambio: 'Dice con qué seguridad: 95 %, a dos lados.' },
  sirveElRango: { nombre: '¿Sirve el rango general?', deLaMaqueta: 'laboratorio/sirve-el-rango' },
  valorCritico: { nombre: 'Valor que obliga a llamar', deLaMaqueta: 'laboratorio/valor-critico', cambio: 'Si el laboratorio cargó sus cortes, mandan esos. Un número imposible no se descarta: se confirma con el laboratorio ya.' },
  cambiarDeUnidad: { nombre: 'Cambio de unidad', deLaMaqueta: 'laboratorio/unidades' },
  recibirResultado: { nombre: 'Entrada de un resultado', deLaMaqueta: 'conexiones/aduana-de-resultados', cambio: 'Acepta códigos LOINC de seis y siete dígitos, que ya existen, y frena un análisis que BE no conoce. Convierte las unidades equivalentes, con su rango, y guarda el original.' },
  lugarEnElRango: { nombre: 'Dónde cae en el rango', deLaMaqueta: 'paciente/resultado-en-la-recta' },
  news2: { nombre: 'NEWS2', deLaMaqueta: 'enfermeria/news2', cambio: 'No se calcula en menores de 16 ni en el embarazo.' },
  glasgow: { nombre: 'Glasgow', deLaMaqueta: 'enfermeria/glasgow' },
  crucesDeRemedios: { nombre: 'Cruces de remedios', deLaMaqueta: 'farmacia/cruces', cambio: 'Solo los cruces con ficha y cita. Los que la maqueta sumaba sin fuente propia quedaron afuera. Reconoce la droga aunque el renglón traiga la dosis.' },
  remediosRepetidos: { nombre: 'Remedios repetidos', deLaMaqueta: 'farmacia/duplicados' },
  plazoDelPedido: { nombre: 'Plazo de un pedido', deLaMaqueta: 'paciente/reloj-derechos' },
  veElCuidador: { nombre: 'Permiso de quien cuida', deLaMaqueta: 'paciente/permiso-cuidador' },
  comoSeCuentaLaMirada: { nombre: 'Quién miró', deLaMaqueta: 'paciente/quien-miro', cambio: 'Solo un profesional puede entrar por una emergencia. En la maqueta, también la administración.' },
  esLaMismaPersona: { nombre: '¿Es la misma persona?', deLaMaqueta: 'conexiones/misma-persona', cambio: 'El sexo registrado no decide. Sin fecha de nacimiento no une, y con otro nombre tampoco: lo mira una persona.' },
  cambioDePeso: { nombre: 'Cuánto cambió el peso', deLaMaqueta: 'nutricion/descenso', cambio: 'Solo la resta. Los avisos de proteína y calorías quedaron afuera.' },
  simetria: { nombre: 'Un lado contra el otro', deLaMaqueta: 'kinesiologia/simetria', cambio: 'Solo el porcentaje, sin decir si alcanza para el alta.' },
  glucosaDelDedo: { nombre: 'Glucosa por dedo', deLaMaqueta: null },
  tiempoDelSensor: { nombre: 'Tiempo en rango del sensor', deLaMaqueta: null },
  compararDias: { nombre: 'Unos días contra otros', deLaMaqueta: null },
  electro: { nombre: 'Medidas del electrocardiograma', deLaMaqueta: null },
} as const satisfies Record<string, CuentaRegistrada>;
export type IdCuentaClinica = keyof typeof CUENTAS_CLINICAS;

export const MOTIVOS_PARA_NO_PASAR = {
  diagnostica: 'Devuelve un diagnóstico o un grado de enfermedad. BE ordena y explica: eso lo firma un médico.',
  predice: 'Pone un porcentaje a lo que le puede pasar a la persona en unos años o después del alta.',
  trata: 'Lleva a indicar, calcular o sacar un tratamiento, una dosis o una dieta.',
  urgencia: 'Es un reloj de guardia: un error cuesta minutos. Necesita alguien del área y una prueba en el lugar.',
  decideEstudio: 'Dice si corresponde pedir un estudio o cómo prepararlo. Falta que la apruebe alguien del área.',
  decideElAlta: 'Dice si puede correr, entrenar o volver. Lo decide quien la atiende.',
  unSoloLugar: 'Los cortes son de un solo laboratorio o de una sola encuesta, y no valen para otro.',
  sinUso: 'No hace falta para estas pantallas. La fuente está; falta el lugar donde usarla.',
  incompleta: 'Encontramos una falla en la maqueta o una fuente que no alcanza.',
} as const satisfies Record<string, string>;
export type MotivoParaNoPasar = keyof typeof MOTIVOS_PARA_NO_PASAR;

export const CUENTAS_SIN_PASAR: Readonly<Record<MotivoParaNoPasar, readonly string[]>> = {
  diagnostica: ['traumatologia/manguito', 'traumatologia/artrosis', 'nutricion/glim', 'nutricion/sarcopenia', 'metabolico/pie_diabetico', 'internacion/delirium', 'imagenes/mamografia', 'patologia/grado-mama', 'patologia/grado-prostata', 'patologia/receptor-estrogeno', 'patologia/coincide', 'guardia/heart'],
  predice: ['clinica/riesgo_sin_laboratorio', 'cardiologia/riesgo_con_laboratorio', 'cardiologia/riesgo_hipertension', 'internacion/reingreso', 'internacion/padua'],
  trata: ['cardiologia/cha2ds2', 'enfermeria/goteo', 'nutricion/necesidades', 'nutricion/realimentacion', 'nutricion/nrs', 'nutricion/iddsi', 'farmacia/horario', 'farmacia/mayores', 'farmacia/anticolinergica', 'farmacia/receta', 'metabolico/remedios_rinon'],
  urgencia: ['guardia/turno', 'guardia/reloj_pecho', 'guardia/reloj_acv', 'guardia/sepsis', 'guardia/anafilaxia', 'clinica/crisis_presion'],
  decideEstudio: ['traumatologia/ottawa_rodilla', 'traumatologia/ottawa_tobillo', 'traumatologia/lumbar_imagen', 'imagenes/nodulo-crece', 'imagenes/nodulo-control', 'imagenes/contraste', 'imagenes/metales', 'clinica/controles_edad', 'laboratorio/preparacion'],
  decideElAlta: ['kinesiologia/puede_correr', 'kinesiologia/manguito_etapa', 'kinesiologia/semaforo_dolor', 'deporte/alta_lca', 'deporte/epic', 'deporte/antes_de_empezar', 'internacion/alta'],
  unSoloLugar: ['laboratorio/muestra-hemolizada'],
  sinUso: ['traumatologia/hallazgo', 'kinesiologia/movilidad', 'kinesiologia/cambio_real', 'kinesiologia/sesiones', 'deporte/fuerza_gimnasio', 'deporte/carga_semana', 'deporte/apto', 'deporte/silla30', 'enfermeria/dolor', 'enfermeria/piel', 'enfermeria/caidas', 'internacion/pase_guardia', 'internacion/conciliacion', 'laboratorio/diccionario', 'imagenes/dosis', 'patologia/formol', 'patologia/informe-completo', 'patologia/reloj-biopsia', 'paciente/lectura-facil', 'paciente/ayuda-para-leer', 'paciente/tres-preguntas', 'conexiones/cuir', 'conexiones/perfil-argentino', 'conexiones/clase-anmat', 'conexiones/que-registro-toca'],
  incompleta: ['conexiones/cuil'],
};