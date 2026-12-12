/**
 * «Ver técnica» (pedido de Elián del 12/12): lo único que dice es cómo hacer bien el ejercicio, en consejos prácticos
 * y cortos. La ficha de la imagen (procedencia, autoría, licencia, revisión) sigue en el website del profesional y de
 * Administración; acá no.
 *
 * El catálogo todavía no guarda consejos de técnica: por ahora viven acá, por el nombre exacto del ejercicio en el
 * catálogo base, para todos los ejercicios del catálogo base (prisma/datos/catalogo-base/ejercicios.json). Se escribieron
 * sin revisión profesional todavía; después del 18/12 pasan al catálogo, con esa revisión.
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
  'Press de banca con agarre cerrado': [
    'Agarre al ancho de los hombros o apenas menos, no con las manos pegadas.',
    'Bajá la barra a la parte baja del pecho con los codos cerca del cuerpo.',
    'Empujá estirando los brazos, con los omóplatos juntos y los pies firmes.',
  ],
  'Press de banca inclinado con barra': [
    'Banco a 30° o 45°; juntá los omóplatos antes de sacar la barra.',
    'Bajá controlado hasta la parte alta del pecho, con los codos algo cerrados.',
    'Empujá sin despegar la cola ni la espalda del banco.',
  ],
  'Press de banca declinado con barra': [
    'Trabá bien las piernas en los soportes antes de sacar la barra.',
    'Bajá controlado hasta la parte baja del pecho.',
    'Empujá en línea recta y volvé a dejar la barra con ayuda si la necesitás.',
  ],
  'Press de banca declinado con mancuernas': [
    'Trabá las piernas y llevá las mancuernas al pecho antes de recostarte.',
    'Bajá a los costados de la parte baja del pecho, con los codos algo cerrados.',
    'Subí controlado, sin chocar las mancuernas arriba.',
  ],
  'Aperturas en máquina': [
    'Ajustá el asiento para que los agarres queden a la altura del pecho.',
    'Codos apenas flexionados y fijos; juntá los brazos adelante sin golpear.',
    'Volvé lento hasta sentir el pecho estirado, sin pasar los hombros hacia atrás.',
  ],
  'Aperturas con mancuernas': [
    'Acostado en el banco, mancuernas arriba con las palmas enfrentadas y los codos apenas flexionados.',
    'Abrí los brazos en arco hasta sentir el pecho estirado, sin bajar más allá de los hombros.',
    'Cerrá con el mismo arco, como si abrazaras un árbol.',
  ],
  'Aperturas con mancuernas en banco inclinado': [
    'Banco a 30° o 45°, omóplatos juntos y codos apenas flexionados.',
    'Abrí en arco hasta sentir estirada la parte alta del pecho.',
    'Cerrá con el mismo arco, sin convertirlo en un press.',
  ],
  'Cruce de poleas': [
    'Poleas altas, un paso adelante y el torso apenas inclinado.',
    'Llevá las manos en arco hacia abajo y adelante hasta juntarlas frente a la cadera.',
    'Volvé controlado, sin dejar que el peso te tire los brazos atrás.',
  ],
  'Aperturas en polea baja': [
    'Poleas abajo, un paso adelante y los codos apenas flexionados.',
    'Subí las manos en arco hasta juntarlas frente al pecho.',
    'Bajá lento, manteniendo el pecho alto.',
  ],
  'Fondos en paralelas': [
    'Arrancá con los brazos estirados y los hombros lejos de las orejas.',
    'Bajá controlado hasta que los codos lleguen a unos 90°, sin hundir los hombros.',
    'Subí empujando las barras; inclinarte adelante carga más el pecho.',
  ],
  'Flexiones de brazos': [
    'Manos algo más anchas que los hombros y el cuerpo en línea de la cabeza a los talones.',
    'Bajá el pecho cerca del piso con los codos a unos 45° del cuerpo.',
    'Apretá abdomen y glúteos para que la cadera no caiga.',
  ],
  'Flexiones diamante': [
    'Juntá las manos debajo del pecho, formando un rombo con pulgares e índices.',
    'Bajá con los codos pegados al cuerpo y el tronco firme.',
    'Si te cuesta, apoyá las rodillas y mantené la misma línea del cuerpo.',
  ],
  'Flexiones inclinadas': [
    'Apoyá las manos en un banco o una mesa firme, algo más anchas que los hombros.',
    'Cuerpo en línea recta; bajá el pecho hacia el borde.',
    'Cuanto más alto el apoyo, más fácil: bajalo a medida que te salga.',
  ],
  'Flexiones de brazos con rodillas apoyadas': [
    'Rodillas en el piso y el cuerpo en línea recta de la cabeza a las rodillas.',
    'Bajá el pecho con los codos a unos 45°, sin doblar la cadera.',
    'Empujá el piso hasta estirar los brazos.',
  ],
  'Press de pecho en el piso con mancuernas': [
    'Acostado boca arriba, rodillas flexionadas y mancuernas a la altura del pecho.',
    'Bajá hasta que los brazos toquen suave el piso, sin rebotar.',
    'Empujá hacia arriba y un poco hacia adentro.',
  ],
  'Pullover con mancuerna': [
    'Tomá la mancuerna con las dos manos sobre el pecho, codos apenas flexionados.',
    'Llevala hacia atrás por encima de la cabeza sin arquear la zona lumbar.',
    'Volvé en el mismo arco hasta tenerla sobre el pecho.',
  ],
  Burpees: [
    'Bajá en sentadilla, apoyá las manos y llevá los pies atrás a la plancha.',
    'Mantené el tronco firme en la plancha: que la cadera no se hunda.',
    'Volvé los pies a las manos, subí y terminá con un salto suave.',
    'Buscá un ritmo parejo que puedas sostener.',
  ],
  'Peso muerto rumano con mancuernas': [
    'Mancuernas delante de los muslos y rodillas apenas flexionadas.',
    'Bajá llevando la cadera atrás, con las mancuernas cerca de las piernas.',
    'Bajá hasta sentir tensión atrás del muslo sin perder la espalda neutra; subí apretando glúteos.',
  ],
  'Peso muerto sumo': [
    'Pies bien separados, puntas hacia afuera y agarre por dentro de las piernas.',
    'Rodillas en la dirección de las puntas y el pecho alto antes de tirar.',
    'Empujá el piso abriendo las rodillas y llevá la barra pegada al cuerpo.',
  ],
  'Peso muerto con piernas rígidas': [
    'Piernas casi estiradas, sin bloquear las rodillas.',
    'Bajá la barra cerca de las piernas llevando la cadera atrás.',
    'Cortá el recorrido donde la espalda empiece a redondearse.',
  ],
  'Peso muerto con kettlebell': [
    'Kettlebell entre los pies, debajo de la cadera.',
    'Bajá llevando la cadera atrás, con la espalda neutra y el pecho alto.',
    'Subí empujando el piso y terminá con la cadera, sin tirar el torso atrás.',
  ],
  'Peso muerto a una pierna con mancuerna': [
    'Apoyá un pie y llevá la otra pierna atrás mientras el torso baja.',
    'Cadera mirando al piso: que no se abra hacia un costado.',
    'Bajá hasta donde mantengas el equilibrio y la espalda neutra.',
  ],
  'Dominadas con agarre prono': [
    'Agarre algo más ancho que los hombros, palmas hacia adelante.',
    'Antes de tirar, bajá los hombros lejos de las orejas.',
    'Subí hasta pasar el mentón por la barra y bajá controlado hasta estirar los brazos.',
  ],
  'Dominadas con agarre supino': [
    'Agarre al ancho de los hombros, palmas hacia vos.',
    'Subí llevando los codos hacia abajo y el pecho hacia la barra.',
    'Bajá controlado, sin balancear las piernas.',
  ],
  'Dominadas con agarre neutro': [
    'Tomá las manijas paralelas con las palmas enfrentadas.',
    'Bajá los hombros y tirá llevando los codos hacia las costillas.',
    'Bajá controlado hasta estirar los brazos, sin balancearte.',
  ],
  'Dominadas asistidas con banda elástica': [
    'Pasá la banda por la barra y apoyá en ella una rodilla o un pie.',
    'Tirá igual que en una dominada: hombros abajo y pecho hacia la barra.',
    'Bajá lento: la banda ayuda arriba pero no debe hacerte rebotar.',
  ],
  'Remo invertido': [
    'Colgate de una barra baja con el cuerpo recto y los talones apoyados.',
    'Tirá el pecho hacia la barra juntando los omóplatos.',
    'Mantené la cadera alineada; cuanto más vertical el cuerpo, más fácil.',
  ],
  'Jalón al pecho con agarre ancho': [
    'Agarre bien ancho y el pecho alto, con el torso apenas inclinado atrás.',
    'Bajá la barra a la parte alta del pecho llevando los codos abajo y afuera.',
    'Subí controlado, sin tirar el cuerpo atrás para ayudarte.',
  ],
  'Jalón al pecho con agarre cerrado': [
    'Agarre angosto y el pecho alto.',
    'Bajá hacia la parte alta del pecho con los codos cerca del cuerpo.',
    'Subí controlado hasta estirar los brazos.',
  ],
  'Jalón al pecho con agarre supino': [
    'Palmas hacia vos, al ancho de los hombros.',
    'Bajá la barra al pecho llevando los codos hacia las costillas.',
    'Subí lento, sin balancear el torso.',
  ],
  'Jalón al pecho con agarre neutro': [
    'Tomá el agarre en V o paralelo con las palmas enfrentadas.',
    'Bajá hacia el pecho llevando los codos abajo, con el pecho alto.',
    'Subí controlado hasta estirar los brazos.',
  ],
  'Jalón al pecho a un brazo': [
    'Sentado de frente a la polea, tomá el agarre con una mano.',
    'Tirá llevando el codo hacia la cadera, sin girar el torso.',
    'Subí lento hasta estirar el brazo y repetí del otro lado.',
  ],
  'Jalón con brazos rectos en polea': [
    'Polea alta, un paso atrás y el torso apenas inclinado.',
    'Con los brazos casi estirados, llevá la barra en arco hasta los muslos.',
    'Volvé lento hasta la altura de los ojos, sin doblar los codos.',
  ],
  'Remo sentado con agarre en V': [
    'Espalda neutra, pecho alto y piernas apenas flexionadas.',
    'Tirá el agarre hacia el abdomen con los codos pegados al cuerpo.',
    'Volvé estirando los brazos sin encorvar la espalda.',
  ],
  'Remo inclinado con barra, agarre supino': [
    'Palmas hacia arriba; inclinate desde la cadera con la espalda neutra.',
    'Tirá la barra hacia la parte baja del abdomen con los codos cerca del cuerpo.',
    'Sostené la inclinación del torso: que no suba en cada repetición.',
  ],
  'Remo con mancuernas en banco inclinado': [
    'Acostate boca abajo en el banco inclinado, con el pecho apoyado.',
    'Tirá las mancuernas llevando los codos atrás y juntando los omóplatos.',
    'Bajá estirando los brazos sin despegar el pecho del banco.',
  ],
  'Remo Pendlay': [
    'Torso casi paralelo al piso y la barra apoyada en el piso al empezar.',
    'Tirá explosivo hacia la parte baja del pecho, sin levantar el torso.',
    'Volvé a apoyar la barra en el piso en cada repetición.',
  ],
  'Remo en T': [
    'Pies a los lados de la barra, rodillas flexionadas y espalda neutra.',
    'Tirá el agarre hacia el pecho llevando los codos atrás.',
    'Bajá controlado sin redondear la espalda.',
  ],
  'Remo unilateral en polea': [
    'De frente a la polea, tomá el agarre con una mano y el torso firme.',
    'Tirá llevando el codo atrás, cerca del cuerpo, sin girar el torso.',
    'Volvé estirando el brazo, controlado.',
  ],
  'Hiperextensiones lumbares': [
    'Ajustá el apoyo para que la cadera quede libre y pueda doblarse.',
    'Bajá el torso con la espalda neutra.',
    'Subí hasta alinear el torso con las piernas, sin pasarte hacia atrás.',
  ],
  Superman: [
    'Acostado boca abajo, con los brazos estirados adelante.',
    'Levantá un poco brazos y piernas a la vez, con la mirada al piso.',
    'Sostené un instante y bajá lento, sin forzar la zona lumbar.',
  ],
  'Aperturas con banda elástica': [
    'Pasá la banda por la espalda o un apoyo firme, a la altura del pecho.',
    'Codos apenas flexionados; juntá las manos adelante en arco.',
    'Volvé lento, sin dejar que la banda te tire los brazos.',
  ],
  'Gato-vaca (movilidad de la columna)': [
    'En cuatro apoyos: manos debajo de los hombros y rodillas debajo de la cadera.',
    'Redondeá la espalda mirando al ombligo y después arqueala con la mirada al frente.',
    'Mové de a poco, siguiendo la respiración y sin forzar los extremos.',
  ],
  'Postura del niño': [
    'De rodillas, sentate sobre los talones y llevá el torso hacia adelante.',
    'Estirá los brazos adelante y apoyá la frente en el piso o en un almohadón.',
    'Respirá lento y aflojá la espalda; abrí las rodillas si te queda más cómodo.',
  ],
  'Encogimientos de hombros con barra': [
    'Barra delante de los muslos, brazos estirados.',
    'Subí los hombros hacia las orejas en línea recta, sin girarlos.',
    'Sostené un instante arriba y bajá lento.',
  ],
  'Encogimientos de hombros con mancuernas': [
    'Mancuernas a los costados, brazos estirados.',
    'Subí los hombros hacia las orejas sin doblar los codos.',
    'Sostené un instante arriba y bajá lento.',
  ],
  'Sentadilla hack en máquina': [
    'Espalda bien apoyada y pies al ancho de los hombros en la plataforma.',
    'Bajá con las rodillas en la dirección de las puntas.',
    'Subí empujando con todo el pie, sin bloquear las rodillas arriba.',
  ],
  'Sentadilla sumo': [
    'Pies bien separados y puntas hacia afuera.',
    'Bajá con el torso erguido y las rodillas abiertas, en la dirección de las puntas.',
    'Subí empujando el piso y apretando glúteos arriba.',
  ],
  'Sentadilla búlgara con mancuernas': [
    'Apoyá el empeine de atrás en un banco y el pie de adelante bien separado.',
    'Bajá en vertical hasta que el muslo de adelante quede casi paralelo al piso.',
    'Rodilla de adelante en línea con el pie; subí empujando con ese talón.',
  ],
  'Sentadilla en máquina Smith': [
    'Barra sobre la parte alta de la espalda y pies algo adelante de la barra.',
    'Bajá controlado con las rodillas en la dirección de las puntas.',
    'Subí empujando con todo el pie, sin bloquear las rodillas arriba.',
  ],
  'Sentadilla al cajón': [
    'Cajón o banco detrás tuyo, a una altura que te deje bajar cómodo.',
    'Bajá llevando la cadera atrás hasta tocar el cajón, sin dejarte caer.',
    'Subí empujando el piso, con el pecho alto.',
  ],
  'Sentadilla con peso corporal': [
    'Pies al ancho de los hombros y brazos adelante para equilibrarte.',
    'Bajá llevando la cadera atrás, con los talones apoyados.',
    'Rodillas en la dirección de las puntas; subí empujando el piso.',
  ],
  'Sentadilla con salto': [
    'Bajá en sentadilla con el pecho alto y los brazos atrás.',
    'Saltá empujando el piso con todo el pie.',
    'Caé suave, con las rodillas flexionadas y en línea con los pies.',
  ],
  'Sentadilla a una pierna (pistol)': [
    'Parado en una pierna, con la otra estirada adelante.',
    'Bajá controlado con el talón apoyado y la rodilla en línea con el pie.',
    'Ayudate con un apoyo o un cajón detrás hasta dominar el recorrido.',
  ],
  'Sentadilla isométrica contra la pared': [
    'Espalda apoyada en la pared y pies un paso adelante.',
    'Bajá hasta que las rodillas queden a unos 90° y sobre los tobillos.',
    'Sostené la posición respirando normal; cortá si perdés la postura.',
  ],
  'Sentadilla cosaca': [
    'Pies bien separados; bajá hacia un costado doblando esa rodilla.',
    'La otra pierna queda estirada, con la punta hacia arriba.',
    'Talón de la pierna flexionada apoyado y pecho alto; volvé y cambiá de lado.',
  ],
  'Curl femoral acostado': [
    'Acostado boca abajo, con las rodillas apenas fuera del banco.',
    'Llevá los talones hacia la cola sin despegar la cadera.',
    'Bajá controlado hasta casi estirar las piernas.',
  ],
  'Abducción de cadera en máquina': [
    'Espalda apoyada y las almohadillas en la parte externa de las rodillas.',
    'Abrí las piernas controlado y sostené un instante.',
    'Volvé lento, sin dejar que las placas choquen.',
  ],
  'Aducción de cadera en máquina': [
    'Espalda apoyada y las almohadillas en la parte interna de las rodillas.',
    'Cerrá las piernas controlado, sin impulso.',
    'Volvé lento hasta una apertura cómoda.',
  ],
  'Zancadas con barra': [
    'Barra sobre la parte alta de la espalda, como en la sentadilla.',
    'Da un paso largo y bajá hasta que la rodilla de atrás casi toque el piso.',
    'Torso erguido; volvé empujando con el talón de adelante.',
  ],
  'Zancadas caminando con mancuernas': [
    'Da un paso largo y bajá hasta que la rodilla de atrás casi toque el piso.',
    'Subí y llevá el pie de atrás adelante para el próximo paso.',
    'Torso erguido y rodilla de adelante en línea con el pie.',
  ],
  'Zancadas con peso corporal': [
    'Da un paso largo y bajá hasta que la rodilla de atrás casi toque el piso.',
    'Torso erguido y rodilla de adelante en línea con el pie.',
    'Empujá con el talón de adelante para volver.',
  ],
  'Zancadas hacia atrás': [
    'Da un paso largo hacia atrás y bajá en vertical.',
    'El peso queda en la pierna de adelante, con la rodilla en línea con el pie.',
    'Volvé empujando con el talón de adelante.',
  ],
  'Subidas al cajón': [
    'Apoyá todo el pie en el cajón.',
    'Subí empujando con la pierna de arriba, sin impulsarte con la de abajo.',
    'Bajá controlado y mantené la rodilla en línea con el pie.',
  ],
  'Patada de glúteo en polea': [
    'Tobillera en la polea baja; apoyate en la máquina con el torso apenas inclinado.',
    'Llevá la pierna atrás con la rodilla casi estirada, sin arquear la zona lumbar.',
    'Volvé controlado y apretá el glúteo en cada repetición.',
  ],
  'Patada de glúteo en cuadrupedia': [
    'En cuatro apoyos, con la espalda neutra.',
    'Subí una pierna flexionada empujando el talón hacia el techo.',
    'Que la cadera no gire ni la zona lumbar se arquee; bajá lento.',
  ],
  'Abducción de cadera acostado de lado': [
    'Acostado de lado, con las piernas estiradas y la cadera alineada.',
    'Subí la pierna de arriba con la punta mirando adelante.',
    'Bajá lento, sin rotar la cadera hacia atrás.',
  ],
  'Almeja (clamshell)': [
    'Acostado de lado, con las rodillas flexionadas y los talones juntos.',
    'Abrí la rodilla de arriba sin separar los talones.',
    'Que la cadera no se vaya atrás; bajá controlado.',
  ],
  'Curl nórdico': [
    'De rodillas, con los talones trabados por un compañero o un apoyo firme.',
    'Bajá el cuerpo recto hacia adelante lo más lento que puedas.',
    'Frená con las manos al llegar abajo y ayudate a volver.',
  ],
  'Buenos días con peso corporal': [
    'Manos detrás de la cabeza o cruzadas en el pecho, rodillas apenas flexionadas.',
    'Inclinate llevando la cadera atrás con la espalda neutra.',
    'Bajá hasta sentir tensión atrás del muslo y subí apretando glúteos.',
  ],
  'Swing con kettlebell': [
    'Pies algo más anchos que los hombros y la kettlebell un poco adelante.',
    'Llevala atrás entre las piernas llevando la cadera atrás, con la espalda neutra.',
    'Impulsala con un empuje fuerte de cadera; los brazos solo la guían.',
  ],
  'Thruster con barra': [
    'Barra sobre los hombros, con los codos altos, como en la sentadilla frontal.',
    'Bajá en sentadilla con el torso erguido.',
    'Al subir, aprovechá el impulso de las piernas para llevar la barra arriba.',
  ],
  'Elevación de talones sentado': [
    'Apoyá la almohadilla sobre los muslos, cerca de las rodillas.',
    'Bajá los talones hasta estirar y subí lo más alto que puedas.',
    'Sostené un instante arriba y bajá lento, sin rebotar.',
  ],
  'Gemelos en prensa': [
    'Apoyá la parte delantera del pie en el borde de la plataforma.',
    'Con las rodillas casi estiradas, empujá con las puntas.',
    'Bajá lento hasta estirar el gemelo, sin rebotar.',
  ],
  'Elevación de puntas de pie': [
    'Apoyá la espalda en una pared, con los talones algo adelante.',
    'Subí las puntas de los pies hacia la canilla y bajalas lento.',
    'Mantené las rodillas estiradas y el peso en los talones.',
  ],
  'Press Arnold': [
    'Arrancá con las mancuernas frente a los hombros y las palmas hacia vos.',
    'Al subir, girá las muñecas hasta que las palmas miren adelante.',
    'Bajá deshaciendo el giro, sin arquear la zona lumbar.',
  ],
  'Press de hombros en máquina': [
    'Ajustá el asiento para que los agarres queden a la altura de los hombros.',
    'Espalda apoyada y abdomen firme.',
    'Empujá sin bloquear los codos y bajá controlado.',
  ],
  'Press de hombros en máquina Smith': [
    'Banco debajo de la barra, de modo que baje frente a la cara.',
    'Espalda apoyada y abdomen firme, sin arquear la zona lumbar.',
    'Bajá hasta la altura del mentón y empujá sin bloquear los codos.',
  ],
  'Push press': [
    'Barra sobre los hombros, con los pies al ancho de la cadera.',
    'Flexioná apenas las rodillas y empujá con las piernas para impulsar la barra.',
    'Terminá con los brazos estirados y la barra sobre la mitad del pie.',
  ],
  'Elevación lateral en polea a un brazo': [
    'De costado a la polea baja, tomá el agarre con la mano más lejana.',
    'Subí el brazo hacia el costado hasta la altura del hombro, con el codo apenas flexionado.',
    'Bajá lento, sin inclinar el torso.',
  ],
  'Elevación lateral en máquina': [
    'Ajustá el asiento para que los hombros queden alineados con el eje.',
    'Subí los brazos hacia los costados hasta la altura de los hombros.',
    'Bajá lento, sin encoger los hombros.',
  ],
  'Elevaciones frontales': [
    'Peso delante de los muslos, con los codos apenas flexionados.',
    'Subí los brazos adelante hasta la altura de los hombros.',
    'Bajá lento, sin balancear el torso.',
  ],
  'Elevaciones posteriores con mancuernas': [
    'Inclinate desde la cadera con la espalda neutra, o apoyá el pecho en un banco.',
    'Abrí los brazos hacia los costados con los codos apenas flexionados.',
    'Subí hasta la altura de los hombros y bajá lento, sin encogerlos.',
  ],
  'Aperturas posteriores en polea': [
    'Poleas cruzadas a la altura de los hombros: cada mano toma la del lado opuesto.',
    'Abrí los brazos hacia atrás con los codos apenas flexionados.',
    'Volvé controlado, sin encoger los hombros.',
  ],
  'Remo al mentón con barra Z': [
    'Agarre al ancho de los hombros o algo más.',
    'Subí la barra pegada al cuerpo llevando los codos hacia arriba y afuera.',
    'Pará cuando los codos lleguen a la altura de los hombros y bajá lento.',
  ],
  'Remo al mentón con mancuernas': [
    'Mancuernas delante de los muslos.',
    'Subí llevando los codos hacia arriba y afuera, cerca del cuerpo.',
    'Pará cuando los codos lleguen a la altura de los hombros y bajá lento.',
  ],
  'Rotación externa de hombro en polea': [
    'De costado a la polea, a la altura del codo, con el codo pegado al cuerpo a 90°.',
    'Girá el antebrazo hacia afuera sin despegar el codo.',
    'Volvé lento; usá poco peso.',
  ],
  'Rotación externa de hombro con mancuerna': [
    'Acostado de lado, con el codo de arriba pegado al cuerpo a 90°.',
    'Girá el antebrazo hacia el techo sin despegar el codo.',
    'Bajá lento; usá poco peso.',
  ],
  'Flexiones en parada de manos': [
    'Manos al ancho de los hombros, a un palmo de la pared, con el cuerpo firme.',
    'Bajá controlado hasta que la cabeza toque suave el piso o un almohadón.',
    'Empujá hasta estirar los brazos; practicá antes la parada contra la pared.',
  ],
  'Flexiones en pica': [
    'Manos y pies apoyados con la cadera alta, como una V invertida.',
    'Bajá la cabeza hacia el piso, delante de las manos, doblando los codos.',
    'Empujá hasta estirar los brazos manteniendo la cadera alta.',
  ],
  'Ángeles en la pared': [
    'Espalda, cabeza y cola apoyadas en la pared, con los brazos en forma de W.',
    'Subí los brazos deslizándolos por la pared sin despegarlos.',
    'Bajá lento; subí solo hasta donde puedas sin arquear la zona lumbar.',
  ],
  'Curl de bíceps con barra': [
    'Agarre al ancho de los hombros, codos pegados al cuerpo.',
    'Subí sin balancear el torso y apretá arriba.',
    'Bajá lento hasta estirar los brazos.',
  ],
  'Curl de bíceps en polea': [
    'De frente a la polea baja, codos pegados al cuerpo.',
    'Subí el agarre sin mover los codos hacia adelante.',
    'Bajá lento hasta estirar los brazos.',
  ],
  'Curl martillo con mancuernas': [
    'Palmas enfrentadas, mirando al cuerpo, y codos pegados.',
    'Subí sin girar las muñecas ni balancear el torso.',
    'Bajá lento hasta estirar el brazo.',
  ],
  'Curl concentrado con mancuerna': [
    'Sentado, apoyá el codo en la cara interna del muslo.',
    'Subí la mancuerna sin despegar el codo.',
    'Bajá lento hasta estirar el brazo.',
  ],
  'Curl en banco Scott': [
    'Apoyá la parte de atrás de los brazos en el banco, con las axilas sobre el borde.',
    'Subí sin despegar los brazos del apoyo.',
    'Bajá lento sin estirar de golpe los codos abajo.',
  ],
  'Curl inclinado con mancuernas': [
    'Banco inclinado hacia atrás, con los brazos colgando a los costados.',
    'Subí sin adelantar los codos.',
    'Bajá lento hasta estirar el brazo.',
  ],
  'Curl invertido': [
    'Palmas hacia abajo y codos pegados al cuerpo.',
    'Subí sin doblar las muñecas ni balancear el torso.',
    'Bajá lento; usá menos peso que en el curl común.',
  ],
  'Curl araña': [
    'Apoyá el pecho en un banco inclinado, con los brazos colgando hacia el piso.',
    'Subí sin mover los codos.',
    'Apretá arriba y bajá lento.',
  ],
  'Curl de bíceps alternado con mancuernas': [
    'Codos pegados al cuerpo y quietos.',
    'Subí un brazo por vez, girando la palma hacia arriba al subir.',
    'Bajá lento antes de arrancar con el otro brazo.',
  ],
  'Curl de muñeca con barra': [
    'Apoyá los antebrazos en el banco o los muslos, con las muñecas fuera del borde.',
    'Dejá bajar la barra con las muñecas y subila flexionándolas.',
    'Mové solo las muñecas, lento y con poco peso.',
  ],
  'Press francés con barra Z': [
    'Acostado, barra sobre la frente con los brazos apuntando arriba.',
    'Bajá doblando solo los codos, sin abrirlos.',
    'Estirá los brazos sin mover los hombros.',
  ],
  'Press francés con mancuernas': [
    'Acostado, mancuernas arriba con las palmas enfrentadas.',
    'Bajá doblando solo los codos, hasta los costados de la cabeza.',
    'Estirá los brazos sin abrir los codos.',
  ],
  'Extensión de tríceps en polea': [
    'Codos pegados al cuerpo y quietos todo el recorrido.',
    'Empujá la barra hacia abajo hasta estirar los brazos.',
    'Volvé controlado hasta que el antebrazo quede casi paralelo al piso.',
  ],
  'Extensión de tríceps sobre la cabeza en polea': [
    'De espaldas a la polea, con la soga detrás de la cabeza y un pie adelante.',
    'Estirá los brazos hacia adelante y arriba, sin mover los codos.',
    'Volvé controlado, con el abdomen firme.',
  ],
  'Extensión de tríceps sobre la cabeza con mancuerna': [
    'Tomá la mancuerna con las dos manos por encima de la cabeza.',
    'Bajala detrás de la cabeza doblando los codos, que apunten al techo.',
    'Estirá los brazos sin arquear la zona lumbar.',
  ],
  'Patada de tríceps con mancuerna': [
    'Inclinado con la espalda neutra y el codo pegado al cuerpo, a la altura del torso.',
    'Estirá el brazo hacia atrás sin mover el codo.',
    'Volvé lento hasta que el antebrazo quede vertical.',
  ],
  'Fondos entre bancos': [
    'Manos en el borde del banco, a los costados de la cadera.',
    'Bajá doblando los codos hacia atrás, con la espalda cerca del banco.',
    'Bajá hasta unos 90° sin forzar los hombros; empujá hasta estirar.',
  ],
  'Tríceps en máquina': [
    'Ajustá el asiento para que los codos queden alineados con el eje.',
    'Empujá hasta estirar los brazos sin despegar la espalda.',
    'Volvé controlado, sin dejar caer el peso.',
  ],
  'Fortalecedor de agarre': [
    'Tomalo con toda la mano, con la muñeca derecha.',
    'Apretá hasta cerrar y sostené un instante.',
    'Abrí lento y controlado.',
  ],
  'Abdominales crunch': [
    'Acostado boca arriba, con las rodillas flexionadas y los pies apoyados.',
    'Subí los hombros despegando solo la parte alta de la espalda.',
    'No tires del cuello con las manos; bajá lento.',
  ],
  'Abdominales completos': [
    'Acostado boca arriba, con las rodillas flexionadas y los pies apoyados.',
    'Subí el torso de a poco hasta quedar sentado.',
    'Bajá controlado, sin dejarte caer ni tirar del cuello.',
  ],
  'Abdominales en bicicleta': [
    'Acostado, con los hombros despegados y las manos a los costados de la cabeza.',
    'Llevá un codo hacia la rodilla opuesta mientras estirás la otra pierna.',
    'Alterná lento, con la zona lumbar apoyada.',
  ],
  'Crunch inverso': [
    'Acostado, con las piernas flexionadas en el aire y los brazos a los costados.',
    'Llevá las rodillas al pecho despegando la cadera del piso.',
    'Bajá lento, sin impulso.',
  ],
  'Abdominales en banco inclinado': [
    'Trabá los pies en el banco, con las rodillas flexionadas.',
    'Subí redondeando la espalda, sin tirar del cuello.',
    'Bajá controlado sin apoyar del todo la espalda.',
  ],
  'Crunch en polea': [
    'De rodillas frente a la polea alta, con la soga junto a la cabeza.',
    'Llevá el pecho hacia las rodillas redondeando la espalda.',
    'La cadera queda quieta; volvé controlado.',
  ],
  'Giro ruso': [
    'Sentado, con las rodillas flexionadas y el torso inclinado atrás.',
    'Girá el torso de un lado al otro, llevando las manos o el peso hacia el piso.',
    'Espalda recta y movimiento controlado; apoyá los pies si te cuesta.',
  ],
  'Elevación de piernas colgado': [
    'Colgado de la barra, con los hombros activos y el cuerpo quieto.',
    'Subí las piernas sin balancearte.',
    'Bajá lento y controlado.',
  ],
  'Elevación de piernas acostado': [
    'Acostado boca arriba, con las manos debajo de la cola.',
    'Subí las piernas estiradas hasta la vertical.',
    'Bajá lento sin despegar la zona lumbar del piso.',
  ],
  'Elevación de rodillas en barra': [
    'Colgado de la barra, con los hombros activos.',
    'Llevá las rodillas al pecho sin balancearte.',
    'Bajá controlado.',
  ],
  'Plancha lateral': [
    'Apoyá el antebrazo con el codo debajo del hombro.',
    'Subí la cadera hasta formar una línea de la cabeza a los pies.',
    'Que la cadera no caiga; respirá normal y cambiá de lado.',
  ],
  'Plancha alta': [
    'Manos debajo de los hombros y brazos estirados.',
    'Cuerpo en línea recta de la cabeza a los talones.',
    'Apretá abdomen y glúteos para que la cadera no caiga; respirá normal.',
  ],
  'Rueda abdominal': [
    'De rodillas, con la rueda debajo de los hombros.',
    'Rodá hacia adelante con el abdomen firme, sin arquear la zona lumbar.',
    'Avanzá solo hasta donde controles y volvé con el abdomen.',
  ],
  'Bicho muerto': [
    'Acostado boca arriba, con brazos arriba y rodillas a 90°.',
    'Estirá el brazo y la pierna opuestos sin despegar la zona lumbar.',
    'Volvé lento y alterná.',
  ],
  'Leñador en polea': [
    'De costado a la polea alta, con los pies al ancho de los hombros.',
    'Llevá el agarre en diagonal hacia la cadera opuesta, girando el torso.',
    'Brazos casi estirados; volvé controlado.',
  ],
  'Flexión lateral de tronco con mancuerna': [
    'Parado, con la mancuerna en una mano a un costado.',
    'Inclinate hacia ese lado sin girar el torso ni ir adelante.',
    'Subí controlado y cambiá de lado.',
  ],
  Escaladores: [
    'En plancha alta, con las manos debajo de los hombros.',
    'Llevá las rodillas al pecho alternando, con un ritmo parejo.',
    'Mantené la cadera baja y el tronco firme.',
  ],
  Tijeras: [
    'Acostado boca arriba, con las manos debajo de la cola.',
    'Subí apenas las piernas estiradas y cruzalas alternando.',
    'Zona lumbar apoyada; si se despega, subí más las piernas.',
  ],
  'Pies a la barra': [
    'Colgado de la barra, con los hombros activos.',
    'Subí las piernas hasta tocar la barra con los pies.',
    'Controlá la bajada para no balancearte.',
  ],
  'Correr en cinta': [
    'Arrancá caminando y subí la velocidad de a poco.',
    'Postura erguida, mirada adelante y pasos cortos.',
    'No te agarres de las barras; bajá el ritmo antes de bajarte.',
  ],
  Correr: [
    'Arrancá suave para entrar en calor.',
    'Postura erguida, brazos relajados y pasos cortos.',
    'Mantené un ritmo que te deje hablar con algo de esfuerzo.',
  ],
  Ciclismo: [
    'Ajustá el asiento: con el pedal abajo, la rodilla queda apenas flexionada.',
    'Pedaleá con un ritmo parejo y los hombros relajados.',
    'Usá casco y respetá la señalización.',
  ],
  'Bicicleta fija': [
    'Ajustá el asiento: con el pedal abajo, la rodilla queda apenas flexionada.',
    'Espalda neutra y hombros relajados.',
    'Pedaleá con un ritmo parejo y sumá resistencia de a poco.',
  ],
  'Elíptico': [
    'Postura erguida y todo el pie apoyado en el pedal.',
    'Acompañá con los brazos en las manijas, sin apoyar el peso en ellas.',
    'Buscá un ritmo parejo y sumá resistencia de a poco.',
  ],
  'Remo ergómetro': [
    'Empujá primero con las piernas, después inclinate atrás y al final tirá con los brazos.',
    'Volvé en el orden inverso: brazos, torso y piernas.',
    'Espalda neutra y tirón hacia la parte baja del pecho.',
  ],
  'Saltar la soga': [
    'Saltos bajos, sobre la parte delantera del pie.',
    'Girá la soga con las muñecas, con los codos cerca del cuerpo.',
    'Arrancá con tandas cortas y un ritmo cómodo.',
  ],
  'Saltos de tijera': [
    'Abrí piernas y brazos al mismo tiempo, y volvé a cerrar.',
    'Caé suave sobre la parte delantera del pie.',
    'Buscá un ritmo parejo que puedas sostener.',
  ],
  'Rodillas arriba': [
    'Trotá en el lugar subiendo las rodillas a la altura de la cadera.',
    'Postura erguida y brazos acompañando.',
    'Apoyá suave la parte delantera del pie.',
  ],
  'Saltos al cajón': [
    'Elegí un cajón firme y de una altura que domines.',
    'Saltá con impulso de brazos y caé suave, con todo el pie sobre el cajón.',
    'Bajá caminando, no saltando hacia atrás.',
  ],
  'Cuerdas de batalla': [
    'Pies al ancho de los hombros, rodillas flexionadas y espalda neutra.',
    'Mové las cuerdas con los brazos, en ondas parejas.',
    'Mantené el tronco firme y respirá con ritmo.',
  ],
  'Lanzamiento de balón medicinal al piso': [
    'Subí el balón por encima de la cabeza con los brazos estirados.',
    'Tiralo con fuerza al piso, delante de los pies, flexionando cadera y rodillas.',
    'Usá un balón que no rebote demasiado y agarralo con la espalda neutra.',
  ],
  'Trote en el lugar': [
    'Trotá apoyando suave la parte delantera del pie.',
    'Postura erguida y brazos acompañando.',
    'Buscá un ritmo parejo que te deje hablar con algo de esfuerzo.',
  ],
  'Natación continua a ritmo suave': [
    'Elegí un estilo que te salga cómodo y mantené un ritmo suave.',
    'Respirá de forma regular, sin aguantar el aire.',
    'Cuerpo largo y alineado en el agua; descansá en el borde si lo necesitás.',
  ],
  'Estiramiento de gemelos de pie': [
    'Apoyá las manos en una pared y llevá una pierna atrás.',
    'Talón de atrás apoyado y rodilla estirada; inclinate hacia la pared.',
    'Sostené sin rebotes, respirando lento, y cambiá de lado.',
  ],
  'Estiramiento de isquiotibiales a una pierna': [
    'Apoyá el talón sobre un escalón o un banco bajo, con la pierna estirada.',
    'Inclinate desde la cadera con la espalda recta.',
    'Sostené sin rebotes, sin forzar, y cambiá de lado.',
  ],
  'Estiramiento de rodilla al pecho': [
    'Acostado boca arriba, abrazá una rodilla con las manos.',
    'Llevala hacia el pecho con la otra pierna relajada.',
    'Sostené respirando lento y cambiá de lado.',
  ],
  'Postura de la cobra': [
    'Acostado boca abajo, con las manos debajo de los hombros.',
    'Empujá suave para subir el pecho, con la cadera apoyada.',
    'Hombros lejos de las orejas; subí solo hasta donde estés cómodo.',
  ],
  'Estiramiento de mariposa': [
    'Sentado, juntá las plantas de los pies y tomalos con las manos.',
    'Espalda recta; dejá que las rodillas bajen hacia el piso.',
    'Sostené sin empujar las rodillas, respirando lento.',
  ],
  'Estiramiento de pectoral en el marco de la puerta': [
    'Apoyá el antebrazo en el marco, con el codo a la altura del hombro.',
    'Da un paso adelante hasta sentir el estiramiento en el pecho.',
    'Sostené sin forzar el hombro y cambiá de lado.',
  ],
  'Estiramiento del piriforme sentado': [
    'Sentado, cruzá el tobillo sobre la rodilla contraria.',
    'Inclinate adelante con la espalda recta.',
    'Sostené respirando lento y cambiá de lado.',
  ],
  'Estiramiento del flexor de cadera con pie trasero elevado': [
    'Rodilla de atrás en el piso y el pie apoyado en un banco o una pared.',
    'Apretá el glúteo de atrás y llevá la cadera apenas adelante.',
    'Torso erguido, sin arquear la zona lumbar; cambiá de lado.',
  ],
  'Retracción cervical': [
    'Sentado o parado, con la espalda erguida y la mirada al frente.',
    'Llevá la cabeza hacia atrás en línea recta, como haciendo papada.',
    'Sostené un instante y volvé, sin inclinar la cabeza.',
  ],
  'Rotación torácica en media rodilla': [
    'Con una rodilla apoyada y la otra pierna adelante, manos juntas al frente.',
    'Girá el torso abriendo un brazo hacia atrás, siguiéndolo con la mirada.',
    'La cadera queda quieta; volvé lento y cambiá de lado.',
  ],
  'Libro abierto': [
    'Acostado de lado, con las rodillas flexionadas y los brazos estirados adelante.',
    'Abrí el brazo de arriba hacia el otro lado, girando el torso.',
    'Las rodillas quedan juntas; volvé lento.',
  ],
  'Círculos de brazos': [
    'Parado, con los brazos estirados hacia los costados.',
    'Hacé círculos chicos y andá agrandándolos.',
    'Cambiá de sentido a mitad de la serie; hombros lejos de las orejas.',
  ],
  'Estiramiento de cuádriceps': [
    'Parado, tomá el empeine y llevá el talón hacia la cola.',
    'Rodillas juntas y cadera apenas adelante.',
    'Apoyate en una pared si lo necesitás; sostené y cambiá de lado.',
  ],
};

/** Los consejos para hacer bien el ejercicio, por su nombre del catálogo; vacío si todavía no los tiene. */
export function consejosDeTecnica(nombreDelEjercicio: string): readonly string[] {
  return CONSEJOS[nombreDelEjercicio.trim()] ?? [];
}

/** Cuántos ejercicios tienen consejos (para las pruebas). */
export const EJERCICIOS_CON_CONSEJOS: readonly string[] = Object.keys(CONSEJOS);
