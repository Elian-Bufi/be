// WP-ENTORNO-DEL-TUTOR (DL-184) · lo que cada persona en profundidad contó en sus formularios de inicio (REQ-TUT-17.1),
// pregunta por pregunta, por el código exacto de cada campo de las plantillas vigentes de BE (TUT-D15): «Antes de
// entrenar» v4 y «Cómo comés hoy» v3, de formato 3 (`PLANTILLAS_DE_AREA_VIGENTES` del dominio, las mismas que siembra la
// migración). Lo escribe la persona, en primera persona y con sus palabras; lo que no se pensó para esa persona queda sin
// responder, como la gente.
//
// La forma corta de cada respuesta depende del tipo del campo: BOOLEAN `true`/`false`; CHOICE el código (o `{ opcion, otro }`
// con la opción «Otro»); MULTI_CHOICE la lista de códigos; TEXT el texto; NUMBER el número (la unidad es la del campo);
// MATRIX `{ fila: columna }`; LIST la lista de renglones `{ subcampo: valor }`; FOODS la lista de nombres (o `[nombre, motivo]`).
// `respuestasV2` la pasa a la forma del contrato V2 con la definición del campo; el verificador la valida con el dominio
// (R-FRM-01) y la carga, contra la versión de la base.
//
// `pedido` y `respondido`: [día respecto del primer día del plan, hora]. Se piden apenas la persona acepta el vínculo (tres
// días antes, a la noche) y los responde antes de la primera consulta (TUT-D16).

/** Las plantillas de inicio por área: la clave y la versión vigente. */
export const PLANTILLA_DEL_AREA = { ENTRENAMIENTO: { clave: 'FRM-ENTRENAMIENTO', version: '4' }, NUTRICION: { clave: 'FRM-NUTRICION-INICIO', version: '3' } };
/** El formulario que Julieta le pide a Silvia antes del plan 2, que espera su respuesta (REQ-TUT-14). */
export const PLANTILLA_DE_HABITOS = { clave: 'FRM-HABITOS', version: '2' };
/** Los pedidos que esperan respuesta: «Tus hábitos» a Silvia, dos días antes del armado (su día 33 de 35). */
export const PEDIDOS_PENDIENTES = { silvia: { area: 'ENTRENAMIENTO', plantilla: PLANTILLA_DE_HABITOS, dia: 33, hora: '10:25', proposito: 'Para preparar el plan 2.' } };

const semana = (dias, otros = {}) => ({ lun: dias[0], mar: dias[1], mie: dias[2], jue: dias[3], vie: dias[4], sab: dias[5], dom: dias[6], ...otros });

export const FORMULARIOS = {
  tomas: {
    ENTRENAMIENTO: {
      pedido: [-2, '10:40'],
      respondido: [-2, '21:35'],
      respuestas: {
        trn_salud_corazon: false,
        trn_salud_dolor_de_pecho: false,
        trn_salud_mareos: false,
        trn_salud_cronica: false,
        medicacion_relevante: false,
        trn_salud_huesos: false,
        trn_salud_supervision: false,
        trn_apto_medico: 'si',
        fuma: false,
        dolor_o_lesiones: false,
        trn_cirugias: false,
        trn_experiencia: 'Camino bastante y juego al fútbol con amigos cada tanto. Con pesas nunca entrené en serio: fui dos meses a un gimnasio en la facultad.',
        trn_experiencia_en_fuerza: 'nunca',
        trn_tecnica: { sentadilla: 'nunca', peso_muerto: 'nunca', press_de_banca: 'con_dudas', remo: 'nunca', estocadas: 'con_dudas' },
        trn_resistencia_hoy: 'camino_30',
        trn_rir: 'no',
        trn_objetivo_principal: 'ganar_fuerza',
        trn_objetivo_declarado: 'Hacer sentadilla y peso muerto con buena técnica y sentirme más fuerte.',
        trn_dias_y_horario: semana(['noche', 'noche', 'noche', 'noche', 'noche', 'noche', 'no_puedo']),
        trn_dias_por_semana: 4,
        trn_minutos_por_sesion: 75,
        trn_lugar_y_equipamiento: 'gimnasio_completo',
        trn_preferencias: 'Me gustan los ejercicios con barra. Prefiero evitar correr en la cinta.',
        trn_aerobico: ['caminar'],
        trn_algo_mas: 'Los martes salgo más tarde del trabajo: a veces llego 19.30.',
      },
    },
    NUTRICION: {
      pedido: [-2, '10:42'],
      respondido: [-1, '13:20'],
      respuestas: {
        nut_jornada: 'fuera_horario_fijo',
        nut_comida_en_jornada: ['llevo_vianda', 'compro_cerca'],
        nut_hora_de_entrenamiento: 'noche',
        nut_quien_cocina: 'yo',
        nut_tiempo_para_cocinar: '15_a_30',
        nut_equipamiento_cocina: ['horno', 'microondas', 'freezer'],
        nut_presupuesto: 'a_veces',
        nut_momentos: ['desayuno', 'almuerzo', 'merienda', 'cena'],
        nut_comidas_habituales: [
          { momento: 'desayuno', que: 'Café con leche y tostadas con queso', veces: 'todos_los_dias', porcion: '1 taza y 2 tostadas', preparacion: 'plancha_o_parrilla', donde: 'en_casa', gusto: 'por_costumbre' },
          { momento: 'almuerzo', que: 'Arroz con pollo y ensalada', veces: '4_a_6', porcion: '1 táper mediano', preparacion: 'plancha_o_parrilla', donde: 'vianda', gusto: 'me_encanta' },
          { momento: 'merienda', que: 'Yogur con una fruta', veces: '4_a_6', porcion: '1 pote y 1 manzana', preparacion: 'crudo', donde: 'vianda', gusto: 'me_da_igual' },
          { momento: 'cena', que: 'Milanesa al horno con ensalada', veces: '2_o_3', porcion: '1 milanesa grande y 1 plato de ensalada', preparacion: 'al_horno', donde: 'en_casa', gusto: 'me_encanta' },
        ],
        nut_mas_hambre: 'noche',
        nut_fin_de_semana: 'un_poco',
        nut_fin_de_semana_que_cambia: 'El sábado a la noche pido pizza o salgo a comer con amigos.',
        nut_afuera: '1_o_2',
        nut_afuera_que_elegis: 'Pizza o hamburguesa.',
        nut_picoteo: 'a_veces',
        nut_picoteo_que: 'Galletitas en la oficina, a media tarde.',
        nut_saltea: ['no'],
        nut_alimentos_si: ['Pollo', 'Arroz', 'Huevo', 'Carne vacuna', 'Banana', 'Avena', 'Papa y batata', 'Yogur'],
        nut_alimentos_no: [['Hígado y achuras', 'no_me_gusta']],
        nut_alergias: false,
        nut_intolerancias: ['ninguna'],
        nut_estilo: 'de_todo',
        nut_agua: '5_a_8',
        nut_mate: 'amargo',
        nut_mate_cuanto: 'un_termo',
        nut_cafe_te: '1_o_2',
        nut_cafe_te_como: ['con_leche'],
        nut_gaseosas: 'solo_sin_azucar',
        nut_alcohol: 'fines_de_semana',
        nut_alcohol_que: ['cerveza'],
        condiciones_declaradas: ['ninguna'],
        medicacion_relevante: false,
        nut_suplementos: ['no_tomo'],
        nut_digestion: 'casi_nunca',
        nut_peso_reciente: 'se_mantuvo',
        nut_tca: 'no',
        nut_objetivo: ['masa_muscular', 'acompanar_entrenamiento'],
        nut_objetivo_propio: 'Comer mejor para acompañar el gimnasio y ganar un poco de masa, sin vivir pesando la comida.',
        nut_planes_previos: false,
        nut_no_negociable: 'El mate de la mañana y la pizza del sábado.',
        nut_ritmo_de_cambio: 'de_a_uno',
      },
    },
  },
  valeria: {
    ENTRENAMIENTO: {
      pedido: [-2, '11:05'],
      respondido: [-2, '20:50'],
      respuestas: {
        trn_salud_corazon: false,
        trn_salud_dolor_de_pecho: false,
        trn_salud_mareos: false,
        trn_salud_cronica: true,
        trn_salud_cronica_cual: 'Hipotiroidismo, controlado.',
        medicacion_relevante: true,
        trn_medicacion_cual: 'Levotiroxina 75 mcg, en ayunas.',
        trn_salud_huesos: false,
        trn_salud_supervision: false,
        trn_apto_medico: 'si',
        fuma: false,
        dolor_o_lesiones: false,
        trn_cirugias: false,
        trn_experiencia: 'Entreno fuerza hace casi tres años, cuatro veces por semana; los últimos diez meses, con un entrenador. Antes hacía spinning.',
        trn_experiencia_en_fuerza: 'mas_de_2_anos',
        trn_tecnica: { sentadilla: 'con_confianza', peso_muerto: 'con_confianza', press_de_banca: 'con_confianza', remo: 'con_confianza', dominadas: 'con_dudas', press_de_hombros: 'con_confianza' },
        trn_resistencia_hoy: 'troto_20_a_30',
        trn_rir: 'lo_uso',
        trn_cargas: 'Sentadilla 55 kg por 8, press de banca 35 kg por 8 y remo 32,5 kg por 8, con dos en reserva.',
        trn_objetivo_principal: 'ganar_fuerza',
        trn_objetivo_declarado: 'Seguir subiendo en press de banca y en sentadilla, sin perder la técnica.',
        trn_dias_y_horario: semana(['tarde', 'tarde', 'no_puedo', 'tarde', 'tarde', 'manana', 'no_puedo']),
        trn_dias_por_semana: 4,
        trn_minutos_por_sesion: 75,
        trn_lugar_y_equipamiento: 'gimnasio_completo',
        trn_preferencias: 'Disfruto los básicos con barra. Prefiero evitar las clases grupales.',
        trn_aerobico: ['bicicleta', 'caminar'],
        trn_algo_mas: 'Soy docente: en las vacaciones de la escuela suelo viajar y no entreno.',
      },
    },
    NUTRICION: {
      pedido: [-2, '11:07'],
      respondido: [-1, '22:10'],
      respuestas: {
        nut_jornada: 'fuera_horario_fijo',
        nut_comida_en_jornada: ['llevo_vianda'],
        nut_hora_de_entrenamiento: 'tarde',
        nut_quien_cocina: 'compartido',
        nut_tiempo_para_cocinar: '30_a_60',
        nut_equipamiento_cocina: ['horno', 'microondas', 'freezer'],
        nut_presupuesto: 'no',
        nut_momentos: ['desayuno', 'almuerzo', 'merienda', 'cena'],
        nut_comidas_habituales: [
          { momento: 'desayuno', que: 'Yogur con granola y frutillas', veces: 'todos_los_dias', porcion: '1 pote y 3 cucharadas de granola', preparacion: 'crudo', donde: 'en_casa', gusto: 'me_encanta' },
          { momento: 'almuerzo', que: 'Fideos con atún y brócoli', veces: '2_o_3', porcion: '1 táper', preparacion: 'hervido_o_vapor', donde: 'vianda', gusto: 'me_da_igual' },
          { momento: 'merienda', que: 'Tostadas con ricota y miel', veces: '4_a_6', porcion: '2 tostadas', preparacion: 'plancha_o_parrilla', donde: 'vianda', gusto: 'me_encanta' },
          { momento: 'cena', que: 'Merluza al horno con batata', veces: '2_o_3', porcion: '1 filet y 1 batata mediana', preparacion: 'al_horno', donde: 'en_casa', gusto: 'me_encanta' },
        ],
        nut_mas_hambre: 'tarde',
        nut_fin_de_semana: 'casi_igual',
        nut_afuera: '1_o_2',
        nut_afuera_que_elegis: 'Sushi o empanadas.',
        nut_picoteo: 'casi_nunca',
        nut_saltea: ['no'],
        nut_alimentos_si: ['Pescado', 'Yogur', 'Frutillas y frutos rojos', 'Avena', 'Huevo', 'Pollo', 'Papa y batata', 'Arroz'],
        nut_alergias: false,
        nut_intolerancias: ['ninguna'],
        nut_estilo: 'de_todo',
        nut_agua: '5_a_8',
        nut_mate: 'no_tomo',
        nut_cafe_te: '3_o_4',
        nut_cafe_te_como: ['con_leche'],
        nut_gaseosas: 'no_tomo',
        nut_alcohol: 'de_vez_en_cuando',
        nut_alcohol_que: ['vino'],
        condiciones_declaradas: ['hipotiroidismo'],
        nut_condiciones_indicacion: 'me_la_dijo',
        medicacion_relevante: true,
        nut_medicacion_cual: 'Levotiroxina 75 mcg, en ayunas, media hora antes del desayuno.',
        nut_suplementos: ['no_tomo'],
        nut_digestion: 'casi_nunca',
        nut_peso_reciente: 'se_mantuvo',
        nut_tca: 'no',
        nut_objetivo: ['acompanar_entrenamiento', 'mas_energia'],
        nut_objetivo_propio: 'Sostener mi peso y llegar con energía a entrenar después de la escuela.',
        nut_planes_previos: true,
        nut_planes_previos_que: 'Un plan con muchas restricciones no me duró; me sirve tener opciones para elegir.',
        nut_no_negociable: 'El café con leche de la mañana.',
        nut_ritmo_de_cambio: 'varios',
      },
    },
  },
  gustavo: {
    ENTRENAMIENTO: {
      pedido: [-2, '09:50'],
      respondido: [-2, '22:05'],
      respuestas: {
        trn_salud_corazon: false,
        trn_salud_dolor_de_pecho: false,
        trn_salud_mareos: false,
        trn_salud_cronica: false,
        medicacion_relevante: false,
        trn_salud_huesos: true,
        trn_salud_supervision: false,
        trn_apto_medico: 'si',
        fuma: false,
        dolor_o_lesiones: true,
        trn_zonas: ['lumbar'],
        trn_dolor_cuando: 'al_esforzarme',
        trn_movimientos_que_molestan: 'Levantar cajas pesadas del piso en el local.',
        trn_dolor_tratamiento: 'con_alta',
        trn_cirugias: false,
        trn_experiencia: 'No hago actividad física desde hace años. Estoy todo el día en el local, de pie y cargando mercadería.',
        trn_experiencia_en_fuerza: 'nunca',
        trn_tecnica: { sentadilla: 'con_dudas', peso_muerto: 'nunca', press_de_banca: 'nunca' },
        trn_resistencia_hoy: 'camino_30',
        trn_rir: 'no',
        trn_objetivo_principal: 'bajar_grasa',
        trn_objetivo_declarado: 'Levantar las cajas del local sin que me moleste la espalda.',
        trn_dias_y_horario: semana(['temprano', 'temprano', 'temprano', 'temprano', 'temprano', 'no_puedo', 'no_puedo']),
        trn_dias_por_semana: 2,
        trn_minutos_por_sesion: 60,
        trn_lugar_y_equipamiento: 'gimnasio_chico',
        trn_equipamiento: ['mancuernas', 'barra_y_discos', 'banco', 'poleas_o_maquinas'],
        trn_preferencias: 'Prefiero algo corto, a primera hora, antes de abrir el negocio.',
        trn_aerobico: ['caminar'],
        trn_no_quiero: 'El peso muerto desde el piso me da miedo por la espalda.',
      },
    },
    NUTRICION: {
      pedido: [-2, '09:52'],
      respondido: [-1, '21:40'],
      respuestas: {
        nut_jornada: 'fuera_horario_fijo',
        nut_comida_en_jornada: ['vuelvo_a_casa', 'compro_cerca'],
        nut_hora_de_entrenamiento: 'temprano',
        nut_quien_cocina: 'compartido',
        nut_tiempo_para_cocinar: 'menos_de_15',
        nut_presupuesto: 'a_veces',
        nut_momentos: ['desayuno', 'almuerzo', 'merienda', 'cena'],
        nut_comidas_habituales: [
          { momento: 'desayuno', que: 'Café con leche y medialunas', veces: '4_a_6', porcion: '1 taza y 2 medialunas', preparacion: 'comprado_hecho', donde: 'afuera', gusto: 'por_costumbre' },
          { momento: 'almuerzo', que: 'Milanesa con papas fritas', veces: '2_o_3', porcion: '1 milanesa y 1 plato de papas', preparacion: 'frito', donde: 'en_casa', gusto: 'me_encanta' },
          { momento: 'almuerzo', que: 'Asado con la familia, los domingos', veces: '1_vez', porcion: '1 plato abundante', preparacion: 'plancha_o_parrilla', donde: 'en_casa', gusto: 'me_encanta' },
          { momento: 'cena', que: 'Fideos con salsa', veces: '2_o_3', porcion: '1 plato hondo', preparacion: 'hervido_o_vapor', donde: 'en_casa', gusto: 'me_da_igual' },
        ],
        nut_mas_hambre: 'noche',
        nut_fin_de_semana: 'bastante',
        nut_fin_de_semana_que_cambia: 'El domingo hacemos asado con la familia.',
        nut_afuera: '1_o_2',
        nut_afuera_que_elegis: 'Empanadas o pizza.',
        nut_picoteo: 'casi_todos_los_dias',
        nut_picoteo_que: 'Galletitas y algo de fiambre en el negocio, a media tarde.',
        nut_saltea: ['no'],
        nut_alimentos_si: ['Carne vacuna', 'Pollo', 'Papa y batata', 'Fideos', 'Huevo', 'Banana', 'Tomate'],
        nut_alimentos_no: [['Berenjena', 'no_me_gusta']],
        nut_alergias: false,
        nut_intolerancias: ['ninguna'],
        nut_estilo: 'de_todo',
        nut_agua: '2_a_4',
        nut_mate: 'con_azucar',
        nut_mate_cuanto: 'un_termo',
        nut_cafe_te: '1_o_2',
        nut_cafe_te_como: ['con_leche', 'con_azucar'],
        nut_gaseosas: 'a_veces_comunes',
        nut_alcohol: 'fines_de_semana',
        nut_alcohol_que: ['vino', 'cerveza'],
        condiciones_declaradas: ['ninguna'],
        medicacion_relevante: false,
        nut_suplementos: ['no_tomo'],
        nut_digestion: 'a_veces',
        nut_digestion_que: ['acidez'],
        nut_peso_reciente: 'subio',
        nut_tca: 'no',
        nut_objetivo: ['bajar_de_peso', 'mas_ordenado'],
        nut_objetivo_propio: 'Bajar la panza sin dejar el asado del domingo con mi familia.',
        nut_planes_previos: true,
        nut_planes_previos_que: 'Hice una dieta hace unos años: bajé rápido y lo recuperé todo.',
        nut_no_negociable: 'El asado del domingo.',
        nut_ritmo_de_cambio: 'de_a_uno',
      },
    },
  },
  carolina: {
    ENTRENAMIENTO: {
      pedido: [-2, '12:15'],
      respondido: [-2, '19:45'],
      respuestas: {
        trn_salud_corazon: false,
        trn_salud_dolor_de_pecho: false,
        trn_salud_mareos: false,
        trn_salud_cronica: false,
        medicacion_relevante: false,
        trn_salud_huesos: false,
        trn_salud_supervision: false,
        trn_apto_medico: 'si',
        fuma: false,
        dolor_o_lesiones: false,
        trn_cirugias: false,
        trn_experiencia: 'Hago yoga una vez por semana desde hace un año. Con pesas, casi nada.',
        trn_experiencia_en_fuerza: 'menos_de_6_meses',
        trn_tecnica: { sentadilla: 'con_dudas', peso_muerto: 'nunca', estocadas: 'con_dudas', puente_de_gluteos: 'con_confianza' },
        trn_resistencia_hoy: 'camino_30',
        trn_rir: 'lo_escuche',
        trn_objetivo_principal: 'bajar_grasa',
        trn_objetivo_declarado: 'Sentirme más firme y hacer sentadillas con buena técnica.',
        trn_dias_y_horario: semana(['tarde', 'varia', 'tarde', 'varia', 'tarde', 'manana', 'no_puedo']),
        trn_dias_por_semana: 3,
        trn_minutos_por_sesion: 60,
        trn_lugar_y_equipamiento: 'gimnasio_completo',
        trn_preferencias: 'Me gusta el yoga y entrenar piernas y glúteos. Prefiero evitar saltar o correr.',
        trn_aerobico: ['caminar', 'clases_grupales'],
        trn_no_quiero: 'Las dominadas me dan un poco de miedo.',
      },
    },
    NUTRICION: {
      pedido: [-2, '12:17'],
      respondido: [-2, '22:30'],
      respuestas: {
        nut_jornada: 'en_casa',
        nut_hora_de_entrenamiento: 'tarde',
        nut_quien_cocina: 'yo',
        nut_tiempo_para_cocinar: '30_a_60',
        nut_equipamiento_cocina: ['horno', 'freezer', 'air_fryer'],
        nut_presupuesto: 'a_veces',
        nut_momentos: ['desayuno', 'almuerzo', 'merienda', 'cena'],
        nut_comidas_habituales: [
          { momento: 'desayuno', que: 'Avena con leche y banana', veces: 'todos_los_dias', porcion: '1 taza', preparacion: 'hervido_o_vapor', donde: 'en_casa', gusto: 'me_encanta' },
          { momento: 'almuerzo', que: 'Tarta de acelga con ensalada', veces: '2_o_3', porcion: '2 porciones', preparacion: 'al_horno', donde: 'en_casa', gusto: 'me_encanta' },
          { momento: 'almuerzo', que: 'Lentejas guisadas con arroz', veces: '2_o_3', porcion: '1 plato hondo', preparacion: 'hervido_o_vapor', donde: 'en_casa', gusto: 'me_encanta' },
          { momento: 'merienda', que: 'Yogur con fruta', veces: '4_a_6', porcion: '1 pote', preparacion: 'crudo', donde: 'en_casa', gusto: 'me_da_igual' },
          { momento: 'cena', que: 'Omelette de espinaca', veces: '2_o_3', porcion: '2 huevos', preparacion: 'salteado', donde: 'en_casa', gusto: 'me_da_igual' },
        ],
        nut_mas_hambre: 'tarde',
        nut_fin_de_semana: 'un_poco',
        nut_fin_de_semana_que_cambia: 'Los sábados salgo a comer: pizza o empanadas de verdura.',
        nut_afuera: '1_o_2',
        nut_afuera_que_elegis: 'Pizza de muzzarella o empanadas de verdura.',
        nut_picoteo: 'a_veces',
        nut_picoteo_que: 'Frutos secos o galletitas mientras trabajo, a la tarde.',
        nut_saltea: ['no'],
        nut_alimentos_si: ['Lentejas', 'Garbanzos', 'Huevo', 'Yogur', 'Espinaca y acelga', 'Palta', 'Quinoa', 'Frutillas y frutos rojos', 'Avena'],
        nut_alimentos_no: [
          ['Carne vacuna', 'por_eleccion'],
          ['Pollo', 'por_eleccion'],
          ['Cerdo', 'por_eleccion'],
          ['Pescado', 'por_eleccion'],
          ['Mariscos', 'por_eleccion'],
          ['Atún o caballa en lata', 'por_eleccion'],
          ['Fiambres', 'por_eleccion'],
        ],
        nut_alergias: false,
        nut_intolerancias: ['ninguna'],
        nut_estilo: 'vegetariano',
        nut_agua: '5_a_8',
        nut_mate: 'amargo',
        nut_mate_cuanto: 'un_termo',
        nut_cafe_te: '1_o_2',
        nut_cafe_te_como: ['con_leche'],
        nut_gaseosas: 'solo_sin_azucar',
        nut_alcohol: 'de_vez_en_cuando',
        nut_alcohol_que: ['vino'],
        condiciones_declaradas: ['ninguna'],
        medicacion_relevante: false,
        nut_suplementos: ['vitaminas'],
        nut_digestion: 'casi_nunca',
        nut_peso_reciente: 'subio',
        nut_tca: 'no',
        nut_objetivo: ['bajar_de_peso', 'mas_ordenado'],
        nut_objetivo_propio: 'Bajar algo de grasa sin dejar de ser ovolactovegetariana y sin pasar hambre.',
        nut_planes_previos: false,
        nut_no_negociable: 'No como carne, pollo ni pescado.',
        nut_ritmo_de_cambio: 'varios',
      },
    },
  },
  silvia: {
    ENTRENAMIENTO: {
      pedido: [-2, '10:15'],
      respondido: [-2, '18:30'],
      respuestas: {
        trn_salud_corazon: false,
        trn_salud_dolor_de_pecho: false,
        trn_salud_mareos: false,
        trn_salud_cronica: true,
        trn_salud_cronica_cual: 'Osteopenia, informada por mi médica.',
        medicacion_relevante: true,
        trn_medicacion_cual: 'Calcio y vitamina D.',
        trn_salud_huesos: true,
        trn_salud_supervision: false,
        trn_apto_medico: 'si',
        fuma: false,
        dolor_o_lesiones: false,
        trn_cirugias: false,
        trn_experiencia: 'Camino tres veces por semana. Nunca hice ejercicios de fuerza.',
        trn_experiencia_en_fuerza: 'nunca',
        trn_tecnica: { sentadilla: 'nunca', puente_de_gluteos: 'nunca' },
        trn_resistencia_hoy: 'camino_30',
        trn_rir: 'no',
        trn_objetivo_principal: { opcion: 'otro', otro: 'Fortalecer los huesos, por indicación de mi médica' },
        trn_objetivo_declarado: 'Subir las escaleras de casa con las bolsas de las compras sin cansarme.',
        trn_dias_y_horario: semana(['manana', 'no_puedo', 'manana', 'no_puedo', 'manana', 'no_puedo', 'no_puedo']),
        trn_dias_por_semana: 3,
        trn_minutos_por_sesion: 60,
        trn_lugar_y_equipamiento: 'gimnasio_chico',
        trn_equipamiento: ['mancuernas', 'poleas_o_maquinas', 'banco'],
        trn_preferencias: 'Me gusta caminar y me siento cómoda con las máquinas. Prefiero evitar saltar.',
        trn_aerobico: ['caminar'],
        trn_no_quiero: 'Me da miedo levantar mucho peso, por los huesos.',
        trn_algo_mas: 'Mi nutricionista es la Lic. Natalia Y.',
      },
    },
  },
};

/** Los campos de una lista de secciones, en el orden del formulario. */
const camposDe = (secciones) => secciones.flatMap((s) => s.fields);

/**
 * Las respuestas en la forma del contrato V2, en el orden del formulario. Un código que no está en las secciones, o una
 * forma corta que no corresponde al tipo del campo, es un error: la respuesta iría a la pregunta equivocada.
 */
export function respuestasV2(secciones, cortas) {
  const campos = new Map(camposDe(secciones).map((c) => [c.fieldCode, c]));
  for (const codigo of Object.keys(cortas)) if (!campos.has(codigo)) throw new Error(`el formulario no tiene la pregunta ${codigo}`);
  const salida = [];
  for (const campo of camposDe(secciones)) {
    if (!(campo.fieldCode in cortas)) continue;
    salida.push({ fieldCode: campo.fieldCode, answer: valorV2(campo, cortas[campo.fieldCode]) });
  }
  return salida;
}

function valorV2(campo, v) {
  const error = () => new Error(`${campo.fieldCode} (${campo.dataType}): ${JSON.stringify(v)} no tiene la forma de ese tipo`);
  switch (campo.dataType) {
    case 'BOOLEAN':
      if (typeof v !== 'boolean') throw error();
      return { type: 'BOOLEAN', yes: v };
    case 'TEXT':
      if (typeof v !== 'string') throw error();
      return { type: 'TEXT', text: v };
    case 'NUMBER':
      if (typeof v !== 'number') throw error();
      return { type: 'NUMBER', number: v, unit: campo.unit ?? null };
    case 'CHOICE':
      if (typeof v === 'string') return { type: 'CHOICE', option: v, otherText: null };
      if (v && typeof v.opcion === 'string') return { type: 'CHOICE', option: v.opcion, otherText: v.otro ?? null };
      throw error();
    case 'MULTI_CHOICE':
      if (Array.isArray(v)) return { type: 'MULTI_CHOICE', options: v, otherText: null };
      if (v && Array.isArray(v.opciones)) return { type: 'MULTI_CHOICE', options: v.opciones, otherText: v.otro ?? null };
      throw error();
    case 'MATRIX':
      if (!v || typeof v !== 'object' || Array.isArray(v)) throw error();
      return { type: 'MATRIX', cells: Object.entries(v).map(([row, column]) => ({ row, column })) };
    case 'LIST':
      if (!Array.isArray(v)) throw error();
      return { type: 'LIST', items: v.map((x) => ({ ...x })) };
    case 'FOODS':
      if (!Array.isArray(v)) throw error();
      return { type: 'FOODS', foods: v.map((x) => (Array.isArray(x) ? { name: x[0], reason: x[1] ?? null } : { name: x, reason: null })) };
    case 'TIMES':
      if (!v || typeof v !== 'object') throw error();
      return { type: 'TIMES', times: Object.entries(v).map(([part, time]) => ({ part, time })) };
    default:
      throw error();
  }
}

/** Lo que se pide al elegir el formulario en el website (`marcadoPorOmision`): las preguntas pedidas y las requeridas. */
export function pedidoPorOmision(secciones) {
  const campos = camposDe(secciones).filter((c) => c.requestedByDefault !== false);
  return { requestedFieldCodes: campos.map((c) => c.fieldCode), requiredFieldCodes: campos.filter((c) => c.requiredByDefault).map((c) => c.fieldCode) };
}

/**
 * Lo que escribió la persona con sus palabras (para R-TXT-01 y R-FRM-03), por código: los campos de texto, los textos de
 * los renglones de una lista y el texto de «Otro».
 */
export function textosDe(secciones, cortas) {
  const textos = [];
  for (const r of respuestasV2(secciones, cortas)) {
    const a = r.answer;
    if (a.type === 'TEXT') textos.push([r.fieldCode, a.text]);
    if ((a.type === 'CHOICE' || a.type === 'MULTI_CHOICE') && a.otherText) textos.push([`${r.fieldCode}.otro`, a.otherText]);
    if (a.type === 'LIST') {
      const campo = camposDe(secciones).find((c) => c.fieldCode === r.fieldCode);
      for (const renglon of a.items) for (const sub of campo.itemFields) if (sub.dataType === 'TEXT' && typeof renglon[sub.code] === 'string') textos.push([`${r.fieldCode}.${sub.code}`, renglon[sub.code]]);
    }
  }
  return textos;
}
