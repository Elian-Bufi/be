/**
 * «Ver técnica» (pedido de Elián del 12/12): lo único que dice es cómo hacer bien el ejercicio, en consejos prácticos
 * y cortos. La ficha de la imagen (procedencia, autoría, licencia, revisión) sigue en el website del profesional y de
 * Administración; acá no.
 *
 * El catálogo todavía no guarda consejos de técnica: por ahora viven acá, por el nombre exacto del ejercicio en el
 * catálogo base, para los ejercicios de la muestra del tutor (scripts/entorno-del-tutor/personas.mjs). Después del 18/12
 * pasan al catálogo, con su revisión profesional, y se completan los demás.
 */

const CONSEJOS: Readonly<Record<string, readonly string[]>> = {
  'Sentadilla trasera con barra': [
    'Apoyá la barra sobre la parte alta de la espalda, no sobre la nuca.',
    'Pies al ancho de los hombros y puntas un poco hacia afuera.',
    'Bajá llevando la cadera atrás y abajo, con las rodillas en la dirección de las puntas.',
    'Mantené el pecho arriba y el peso repartido en todo el pie; subí empujando el piso.',
  ],
  'Sentadilla frontal con barra': [
    'La barra descansa sobre los hombros, con los codos altos y apuntando adelante.',
    'Bajá con el torso lo más vertical posible, sin que los codos caigan.',
    'Rodillas en la dirección de las puntas de los pies; talones apoyados.',
  ],
  'Press de banca plano con barra': [
    'Juntá los omóplatos y apoyá bien los pies en el piso antes de sacar la barra.',
    'Bajá controlado hasta la parte baja del pecho, con los codos algo cerrados respecto del cuerpo.',
    'Empujá la barra hacia arriba y un poco hacia atrás, sin despegar la cola del banco.',
  ],
  'Peso muerto convencional': [
    'La barra arranca pegada a las canillas, sobre la mitad del pie.',
    'Espalda neutra: antes de tirar, tensá el abdomen y "armá" los dorsales.',
    'Empujá el piso con las piernas y llevá la barra pegada al cuerpo todo el recorrido.',
    'Arriba, terminá con la cadera; no tires la espalda para atrás.',
  ],
  'Press de hombros con barra': [
    'Apretá glúteos y abdomen para no arquear la zona lumbar.',
    'Llevá la barra en línea recta y corré la cabeza apenas para dejarla pasar.',
    'Arriba, la barra queda sobre la mitad del pie, con los brazos estirados.',
  ],
  'Remo inclinado con barra, agarre prono': [
    'Inclinate desde la cadera con la espalda neutra y las rodillas un poco flexionadas.',
    'Tirá la barra hacia el ombligo llevando los codos atrás.',
    'Sostené la inclinación del torso: que no suba en cada repetición.',
  ],
  'Peso muerto rumano con barra': [
    'Rodillas apenas flexionadas y fijas durante todo el movimiento.',
    'Bajá llevando la cadera atrás, con la barra pegada a las piernas.',
    'Bajá hasta sentir tensión atrás del muslo sin perder la espalda neutra; subí apretando glúteos.',
  ],
  'Hip thrust con barra': [
    'Apoyá la parte baja de los omóplatos en el banco y la barra sobre la cadera, con protección.',
    'Pies apoyados de modo que arriba las rodillas queden a 90°.',
    'Subí empujando con los talones y apretá glúteos arriba, sin arquear la zona lumbar.',
  ],
  'Press de banca con mancuernas': [
    'Juntá los omóplatos y apoyá bien los pies antes de empezar.',
    'Bajá las mancuernas controlado, a los costados del pecho, con los codos algo cerrados.',
    'Subí empujando hacia arriba y un poco hacia adentro, sin chocarlas.',
  ],
  'Press inclinado con mancuernas': [
    'Banco con poca inclinación (30° a 45°), omóplatos juntos.',
    'Bajá hasta la parte alta del pecho, controlando el recorrido.',
    'Empujá sin despegar la espalda del banco.',
  ],
  'Remo con mancuerna a un brazo': [
    'Apoyá la mano y la rodilla del mismo lado en el banco, con la espalda paralela al piso.',
    'Tirá la mancuerna hacia la cadera, con el codo pegado al cuerpo.',
    'Bajá estirando el brazo sin girar el torso.',
  ],
  'Jalón al pecho': [
    'Agarre algo más ancho que los hombros y el pecho alto.',
    'Bajá la barra hacia la parte alta del pecho llevando los codos hacia abajo.',
    'Subí controlado, sin tirar el cuerpo para atrás para ayudarte.',
  ],
  'Remo sentado en polea baja': [
    'Espalda neutra y pecho alto; las piernas apenas flexionadas.',
    'Tirá del agarre hacia el abdomen juntando los omóplatos.',
    'Volvé estirando los brazos sin encorvar la espalda.',
  ],
  'Prensa de piernas': [
    'Espalda y cola bien apoyadas durante todo el recorrido.',
    'Bajá hasta donde la cola no se despegue del respaldo.',
    'Empujá con todo el pie y no bloquees las rodillas arriba.',
  ],
  'Extensión de cuádriceps en máquina': [
    'Ajustá el asiento para que la rodilla quede alineada con el eje de la máquina.',
    'Subí hasta estirar la pierna y sostené un instante arriba.',
    'Bajá controlado, sin dejar caer el peso.',
  ],
  'Curl femoral sentado': [
    'Ajustá la máquina para que la rodilla quede alineada con el eje.',
    'Llevá los talones hacia abajo y atrás, sin despegar la cadera del asiento.',
    'Volvé controlado hasta casi estirar la pierna.',
  ],
  'Sentadilla goblet con mancuerna': [
    'Sostené la mancuerna pegada al pecho, con los codos hacia abajo.',
    'Bajá entre las piernas, con el torso erguido y los talones apoyados.',
    'Rodillas en la dirección de las puntas; subí empujando el piso.',
  ],
  'Zancadas con mancuernas': [
    'Da un paso largo y bajá hasta que la rodilla de atrás casi toque el piso.',
    'El torso queda erguido y la rodilla de adelante, en línea con el pie.',
    'Empujá con el talón de adelante para volver.',
  ],
  'Elevaciones laterales con mancuernas': [
    'Codos apenas flexionados y fijos.',
    'Subí los brazos hacia los costados hasta la altura de los hombros, sin balancear el cuerpo.',
    'Bajá lento; usá un peso que te deje controlar todo el recorrido.',
  ],
  'Press de hombros con mancuernas': [
    'Espalda apoyada y abdomen firme, sin arquear la zona lumbar.',
    'Arrancá con las mancuernas a la altura de los hombros.',
    'Subí hasta casi estirar los brazos y bajá controlado.',
  ],
  'Curl de bíceps con mancuernas': [
    'Codos pegados al cuerpo y quietos.',
    'Subí sin balancear el torso y apretá arriba.',
    'Bajá lento hasta estirar el brazo.',
  ],
  'Extensión de tríceps en polea con soga': [
    'Codos pegados al cuerpo y quietos todo el recorrido.',
    'Empujá hacia abajo y separá los extremos de la soga al final.',
    'Volvé controlado hasta que el antebrazo quede casi paralelo al piso.',
  ],
  'Face pull en polea': [
    'Polea a la altura de la cara; tomá la soga con las palmas hacia adentro.',
    'Tirá hacia la cara separando las manos y llevando los codos altos y atrás.',
    'Juntá los omóplatos al final y volvé controlado.',
  ],
  'Elevación de talones de pie': [
    'Apoyá la parte delantera del pie en un escalón y dejá bajar el talón.',
    'Subí lo más alto que puedas y sostené un instante arriba.',
    'Bajá lento, sin rebotar abajo.',
  ],
  'Press de pecho en máquina': [
    'Ajustá el asiento para que los agarres queden a la altura del pecho.',
    'Espalda apoyada y omóplatos juntos.',
    'Empujá sin bloquear los codos y volvé controlado.',
  ],
  'Plancha sobre antebrazos': [
    'Codos debajo de los hombros y el cuerpo en línea recta de la cabeza a los talones.',
    'Apretá abdomen y glúteos: que la cadera no caiga ni quede muy alta.',
    'Respirá normal; si perdés la posición, cortá la serie.',
  ],
  'Bird dog': [
    'En cuatro apoyos: manos debajo de los hombros y rodillas debajo de la cadera.',
    'Estirá el brazo y la pierna opuestos sin girar ni arquear la espalda.',
    'Sostené un instante y volvé lento antes de cambiar de lado.',
  ],
  'Puente de glúteos': [
    'Acostado boca arriba, con los pies apoyados cerca de la cola.',
    'Subí la cadera empujando con los talones hasta formar una línea con el torso.',
    'Apretá glúteos arriba, sin arquear la zona lumbar, y bajá controlado.',
  ],
  'Press Pallof': [
    'Parate de costado a la polea, con los pies al ancho de los hombros.',
    'Llevá el agarre desde el pecho hacia adelante con los brazos estirados.',
    'No dejes que la polea te gire el torso: el trabajo es resistir.',
  ],
  Caminata: [
    'Mantené un ritmo que te deje hablar con algo de esfuerzo.',
    'Postura erguida, mirada adelante y brazos acompañando el paso.',
    'Usá calzado cómodo y sumá ritmo de a poco.',
  ],
};

/** Los consejos para hacer bien el ejercicio, por su nombre del catálogo; vacío si todavía no los tiene. */
export function consejosDeTecnica(nombreDelEjercicio: string): readonly string[] {
  return CONSEJOS[nombreDelEjercicio.trim()] ?? [];
}

/** Cuántos ejercicios tienen consejos (para las pruebas). */
export const EJERCICIOS_CON_CONSEJOS: readonly string[] = Object.keys(CONSEJOS);
