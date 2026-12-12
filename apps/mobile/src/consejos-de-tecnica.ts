/**
 * «Ver técnica» (pedido de Elián del 12/12): lo único que dice es cómo hacer bien el ejercicio, en consejos prácticos
 * y cortos. La ficha de la imagen (procedencia, autoría, licencia, revisión) sigue en el website del profesional y de
 * Administración; acá no.
 *
 * El catálogo todavía no guarda consejos de técnica: por ahora viven acá, por el nombre exacto del ejercicio en el
 * catálogo base, para todos los ejercicios del catálogo base (prisma/datos/catalogo-base/ejercicios.json). El 12/12
 * Elián los hizo auditar (seguridad, claridad, voseo) y estos son los textos corregidos. Todavía sin validación
 * profesional: después del 18/12 pasan al catálogo, con esa revisión.
 */

const CONSEJOS: Readonly<Record<string, readonly string[]>> = {
  'Sentadilla trasera con barra': [
    'Apoyá la barra sobre la parte alta de la espalda, no en la nuca.',
    'Separá los pies a un ancho cómodo y orientá las puntas un poco hacia afuera.',
    'Bajá doblando caderas y rodillas, con todo el pie apoyado; subí empujando el piso.',
    'Ajustá los seguros del soporte y practicá con poco peso.',
  ],
  'Sentadilla frontal con barra': [
    'Apoyá la barra sobre los hombros, no en las manos, y apuntá los codos adelante.',
    'Bajá con el torso firme y los codos altos, hasta donde controles.',
    'Mantené todo el pie apoyado y las rodillas en dirección a las puntas.',
    'Ajustá los seguros del soporte antes de empezar.',
  ],
  'Press de banca plano con barra': [
    'Apoyá los pies, juntá suavemente los omóplatos y agarrá la barra con el pulgar alrededor.',
    'Bajá controlado hacia el pecho, con las muñecas sobre los codos.',
    'Empujá hacia arriba y un poco atrás, sin despegar la cola.',
    'Usá seguros bien ajustados o una persona que sepa asistirte.',
  ],
  'Peso muerto convencional': [
    'Ubicá la barra sobre la mitad de los pies y acercá las canillas al tomarla.',
    'Flexioná caderas y rodillas, afirmá el abdomen y mantené la espalda estable.',
    'Empujá el piso y llevá la barra cerca del cuerpo.',
    'Terminá de pie y bajá la barra controlado, sin echarte hacia atrás.',
  ],
  'Press de hombros con barra': [
    'Apretá abdomen y glúteos para evitar arquear de más la espalda.',
    'Llevá la barra cerca de la cara, apartando apenas la cabeza.',
    'Terminá con la barra sobre el centro del cuerpo y los brazos estirados.',
    'Bajá controlado a los hombros; empezá con poco peso.',
  ],
  'Remo inclinado con barra, agarre prono': [
    'Inclinate desde la cadera, con la espalda firme y las rodillas algo dobladas.',
    'Tirá la barra hacia el abdomen llevando los codos atrás.',
    'Bajá estirando los brazos sin cambiar la inclinación del torso.',
  ],
  'Peso muerto rumano con barra': [
    'Flexioná un poco las rodillas y mantené casi el mismo ángulo.',
    'Llevá la cadera atrás y deslizá la barra cerca de las piernas.',
    'Bajá hasta sentir tensión atrás de los muslos sin perder la postura; volvé de pie.',
  ],
  'Hip thrust con barra': [
    'Asegurá el banco y apoyá la parte baja de los omóplatos; acolchá la barra sobre la cadera.',
    'Colocá los pies para que las canillas queden casi verticales arriba.',
    'Empujá con todo el pie y elevá la cadera sin arquear la espalda.',
    'Bajá controlado y mantené la mirada hacia adelante.',
  ],
  'Press de banca con mancuernas': [
    'Apoyá los pies y juntá suavemente los omóplatos.',
    'Bajá las mancuernas a los costados del pecho, con las muñecas sobre los codos.',
    'Empujá hacia arriba y un poco hacia adentro, sin chocarlas.',
    'Usá un peso que puedas colocar y retirar del banco con control.',
  ],
  'Press inclinado con mancuernas': [
    'Ajustá el banco a unos 30–45° y apoyá la parte alta de la espalda.',
    'Bajá las mancuernas a los costados del pecho hasta donde controles.',
    'Empujá sin despegar la cola ni la parte alta de la espalda.',
    'Mantené los pies firmes y las muñecas sobre los codos.',
  ],
  'Remo con mancuerna a un brazo': [
    'Apoyá una mano y la rodilla del mismo lado en un banco firme.',
    'Tirá la mancuerna hacia la cadera, con el codo cerca del cuerpo.',
    'Bajá estirando el brazo sin girar el torso ni perder el apoyo.',
  ],
  'Jalón al pecho': [
    'Ajustá el apoyo de muslos y agarrá la barra un poco más ancho que los hombros.',
    'Bajá la barra hacia la parte alta del pecho llevando los codos abajo.',
    'Dejá subir los brazos con control, sin balancear el torso.',
    'Mantené la barra siempre delante de la cabeza.',
  ],
  'Remo sentado en polea baja': [
    'Apoyá los pies y sentate con las rodillas algo dobladas y la espalda firme.',
    'Tirá el agarre hacia el abdomen llevando los codos atrás.',
    'Estirá los brazos con control, dejando mover los hombros sin encorvarte.',
  ],
  'Prensa de piernas': [
    'Apoyá la espalda y la cola; colocá todo el pie en la plataforma.',
    'Bajá hasta donde mantengas la cola apoyada y las rodillas alineadas con los pies.',
    'Empujá con todo el pie sin estirar las rodillas de golpe.',
    'Revisá los seguros de la máquina antes de empezar.',
  ],
  'Extensión de cuádriceps en máquina': [
    'Alineá las rodillas con el eje de la máquina y el rodillo sobre las canillas, cerca de los tobillos.',
    'Estirá las piernas con control, sin patear ni forzar las rodillas.',
    'Bajá lento sin dejar caer el peso.',
  ],
  'Curl femoral sentado': [
    'Alineá las rodillas con el eje y ajustá los apoyos de muslos y tobillos.',
    'Llevá los talones abajo y atrás sin despegar la cadera.',
    'Volvé a estirar las piernas con control, sin forzar las rodillas.',
  ],
  'Sentadilla goblet con mancuerna': [
    'Sostené la mancuerna firme contra el pecho, con los codos hacia abajo.',
    'Bajá doblando caderas y rodillas hasta donde mantengas todo el pie apoyado.',
    'Mantené las rodillas en dirección a las puntas y subí empujando el piso.',
  ],
  'Zancadas con mancuernas': [
    'Da un paso adelante a una distancia cómoda y bajá con control.',
    'Mantené el torso firme y la rodilla delantera en dirección al pie.',
    'Empujá con todo el pie de adelante para volver.',
  ],
  'Elevaciones laterales con mancuernas': [
    'Flexioná apenas los codos y mantené las manos relajadas.',
    'Elevá los brazos hacia los costados y un poco adelante hasta una altura cómoda.',
    'Bajá lento sin balancearte; elegí un peso que controles.',
  ],
  'Press de hombros con mancuernas': [
    'Sentate con los pies firmes y la espalda apoyada.',
    'Colocá las mancuernas a la altura de los hombros, con las muñecas sobre los codos.',
    'Empujá hacia arriba sin arquear de más la espalda; bajá controlado.',
  ],
  'Curl de bíceps con mancuernas': [
    'Mantené los codos cerca del cuerpo y las palmas hacia adelante.',
    'Doblá los codos sin balancear el torso ni doblar las muñecas.',
    'Bajá lento hasta estirar los brazos cómodamente.',
  ],
  'Extensión de tríceps en polea con soga': [
    'Mantené los codos cerca del cuerpo y las muñecas firmes.',
    'Estirá los brazos hacia abajo y separá suavemente los extremos de la soga.',
    'Volvé doblando los codos hasta donde controles, sin levantar los brazos.',
  ],
  'Face pull en polea': [
    'Ajustá la polea a la altura de la cara y tomá la soga con las palmas enfrentadas.',
    'Tirá hacia la cara separando las manos, con los codos cerca de la altura de los hombros.',
    'Volvé lento sin arquear la espalda ni encoger los hombros.',
  ],
  'Elevación de talones de pie': [
    'Apoyá la parte delantera de los pies en un escalón firme y agarrate de un soporte.',
    'Bajá los talones hasta una posición cómoda y subí sobre las puntas.',
    'Bajá lento sin rebotar ni torcer los tobillos.',
  ],
  'Press de pecho en máquina': [
    'Ajustá el asiento para que los agarres queden a la altura del pecho.',
    'Apoyá la espalda y los pies; mantené las muñecas firmes.',
    'Empujá y volvé controlado, sin forzar los hombros hacia atrás.',
  ],
  'Plancha sobre antebrazos': [
    'Apoyá los codos debajo de los hombros y alineá cabeza, cadera y talones.',
    'Apretá abdomen y glúteos sin hundir ni levantar de más la cadera.',
    'Respirá normal y terminá la serie si perdés la posición.',
  ],
  'Bird dog': [
    'Apoyá las manos debajo de los hombros y las rodillas debajo de la cadera.',
    'Estirá un brazo y la pierna opuesta sin girar ni arquear la espalda.',
    'Sostené un instante, volvé lento y cambiá de lado.',
  ],
  'Puente de glúteos': [
    'Acostate boca arriba con las rodillas dobladas y los pies apoyados.',
    'Empujá con todo el pie y levantá la cadera hasta alinear hombros, cadera y rodillas.',
    'Apretá los glúteos sin arquear la espalda y bajá controlado.',
  ],
  'Press Pallof': [
    'Parate de costado a una polea a la altura del pecho, con los pies separados.',
    'Empujá el agarre desde el pecho hacia adelante, sin girar el cuerpo.',
    'Volvé al pecho con control, resistiendo el tirón; cambiá de lado.',
  ],
  Caminata: [
    'Empezá a un ritmo cómodo y aumentalo de a poco.',
    'Caminá con la mirada al frente y los brazos relajados.',
    'Usá calzado cómodo y elegí un recorrido seguro.',
  ],
  'Press de banca con agarre cerrado': [
    'Agarrá la barra cerca del ancho de los hombros, con los pulgares alrededor.',
    'Bajala hacia el pecho con los codos cerca del torso y las muñecas firmes.',
    'Empujá sin despegar la cola ni los pies.',
    'Usá seguros ajustados o una persona que sepa asistirte.',
  ],
  'Press de banca inclinado con barra': [
    'Ajustá el banco a unos 30–45° y apoyá los pies.',
    'Bajá la barra hacia la parte alta del pecho con las muñecas sobre los codos.',
    'Empujá sin despegar la cola ni la parte alta de la espalda.',
    'Usá seguros ajustados o una persona que sepa asistirte.',
  ],
  'Press de banca declinado con barra': [
    'Sujetá las piernas en los soportes del banco declinado.',
    'Usá seguros compatibles y bien ajustados o una persona que sepa asistirte.',
    'Bajá la barra hacia la parte baja del pecho, con las muñecas sobre los codos.',
    'Empujá controlado y devolvé la barra a los soportes con ayuda si hace falta.',
  ],
  'Press de banca declinado con mancuernas': [
    'Sujetá las piernas y pedí ayuda para recibir y devolver las mancuernas.',
    'Bajá a los costados del pecho, con las muñecas sobre los codos.',
    'Empujá controlado sin chocar las mancuernas.',
    'Si entrenás sin ayuda, elegí un press plano o en máquina.',
  ],
  'Aperturas en máquina': [
    'Ajustá el asiento para que los agarres o apoyos queden a la altura del pecho.',
    'Juntá los brazos adelante sin cambiar mucho el ángulo de los codos.',
    'Volvé lento hasta sentir un estiramiento cómodo, sin forzar los hombros.',
  ],
  'Aperturas con mancuernas': [
    'Acostate con las mancuernas sobre el pecho y los codos algo doblados.',
    'Abrí los brazos en arco hasta sentir un estiramiento cómodo, sin forzar los hombros.',
    'Cerrá el arco manteniendo casi el mismo ángulo de los codos.',
    'Usá poco peso y controlá cómo colocás y retirás las mancuernas.',
  ],
  'Aperturas con mancuernas en banco inclinado': [
    'Ajustá el banco a unos 30–45° y mantené los codos algo doblados.',
    'Abrí los brazos en arco hasta sentir un estiramiento cómodo del pecho.',
    'Cerrá con el mismo arco sin doblar más los codos.',
    'Usá un peso liviano que puedas manejar sin ayuda.',
  ],
  'Cruce de poleas': [
    'Ajustá las poleas arriba, da un paso adelante y afirmá el torso.',
    'Juntá las manos en arco frente a la cadera, con los codos algo doblados.',
    'Volvé lento sin dejar que el peso te tire los brazos hacia atrás.',
  ],
  'Aperturas en polea baja': [
    'Ajustá las poleas abajo y da un paso adelante con los codos algo doblados.',
    'Juntá las manos en arco frente al pecho.',
    'Bajá lento manteniendo el torso firme y sin forzar los hombros.',
  ],
  'Fondos en paralelas': [
    'Sujetá las barras y mantené los brazos estirados y el cuerpo estable.',
    'Bajá con control hasta una profundidad cómoda para los hombros.',
    'Empujá las barras para volver sin balancearte.',
    'Empezá en una máquina asistida si no dominás tu peso.',
  ],
  'Flexiones de brazos': [
    'Apoyá las manos un poco más anchas que los hombros y alineá el cuerpo.',
    'Bajá el pecho hacia el piso con los codos en diagonal.',
    'Empujá el piso manteniendo el abdomen y los glúteos firmes.',
  ],
  'Flexiones diamante': [
    'Acercá las manos debajo del pecho a un ancho cómodo para las muñecas.',
    'Bajá con los codos cerca del cuerpo y el tronco firme.',
    'Empujá el piso; si cuesta, apoyá las rodillas y alineá cabeza, cadera y rodillas.',
  ],
  'Flexiones inclinadas': [
    'Apoyá las manos en un banco firme que no se deslice.',
    'Mantené el cuerpo alineado, bajá el pecho hacia el apoyo y empujá para volver.',
    'Elegí un apoyo más alto si te cuesta y bajalo de a poco.',
  ],
  'Flexiones de brazos con rodillas apoyadas': [
    'Apoyá las rodillas y alineá cabeza, cadera y rodillas.',
    'Bajá el pecho con los codos en diagonal, sin doblar la cadera.',
    'Empujá el piso hasta estirar los brazos.',
  ],
  'Press de pecho en el piso con mancuernas': [
    'Acostate boca arriba, con los pies apoyados y las mancuernas sobre el pecho.',
    'Bajá hasta que la parte de atrás de los brazos toque suave el piso.',
    'Empujá arriba sin rebotar ni chocar las mancuernas.',
  ],
  'Pullover con mancuerna': [
    'Sujetá una mancuerna con ambas manos de forma segura sobre el pecho.',
    'Llevala detrás de la cabeza con los codos algo doblados, hasta donde controles.',
    'Volvé en arco sin arquear de más la espalda.',
    'Usá poco peso y no fuerces el estiramiento de los hombros.',
  ],
  Burpees: [
    'Agachate, apoyá las manos y llevá los pies atrás, de a uno si hace falta.',
    'Mantené el cuerpo firme en la plancha sin hundir la cadera.',
    'Acercá los pies a las manos y levantate; agregá un salto suave si lo dominás.',
    'Elegí un ritmo que te permita controlar cada repetición.',
  ],
  'Peso muerto rumano con mancuernas': [
    'Sostené las mancuernas delante de los muslos y doblá un poco las rodillas.',
    'Llevá la cadera atrás manteniendo las mancuernas cerca de las piernas.',
    'Bajá hasta sentir tensión atrás de los muslos sin perder la postura y volvé de pie.',
  ],
  'Peso muerto sumo': [
    'Separá los pies a un ancho cómodo, con las puntas hacia afuera y el agarre entre las piernas.',
    'Afirmá el abdomen y alineá las rodillas con las puntas antes de levantar.',
    'Empujá el piso y mantené la barra cerca del cuerpo.',
    'Terminá de pie y bajá controlado sin echarte hacia atrás.',
  ],
  'Peso muerto con piernas rígidas': [
    'Mantené las piernas casi estiradas, sin forzar las rodillas.',
    'Llevá la cadera atrás con la barra cerca de las piernas.',
    'Frená antes de perder la postura o sentir dolor y volvé de pie.',
    'Empezá con poco peso y no busques tocar el piso.',
  ],
  'Peso muerto con kettlebell': [
    'Colocá la pesa entre los pies, con el asa cerca del centro del cuerpo.',
    'Flexioná caderas y rodillas para agarrarla con la espalda firme.',
    'Empujá el piso para quedar de pie y bajá controlado.',
  ],
  'Peso muerto a una pierna con mancuerna': [
    'Sostené la mancuerna y apoyá un pie con la rodilla algo doblada.',
    'Llevá la cadera atrás y la otra pierna atrás, sin girar la pelvis.',
    'Bajá hasta donde mantengas el equilibrio y volvé de pie.',
    'Usá un apoyo de mano si lo necesitás.',
  ],
  'Dominadas con agarre prono': [
    'Agarrá la barra un poco más ancho que los hombros, con las palmas hacia adelante.',
    'Tirá llevando los codos abajo, sin impulso ni estirar el cuello para llegar.',
    'Bajá con control hasta estirar los brazos cómodamente.',
    'Usá una máquina asistida si no dominás tu peso.',
  ],
  'Dominadas con agarre supino': [
    'Agarrá la barra al ancho de los hombros con las palmas hacia vos.',
    'Tirá llevando los codos abajo, sin adelantar la cabeza.',
    'Bajá controlado hasta estirar los brazos sin balancearte.',
    'Usá asistencia si no podés controlar la subida y la bajada.',
  ],
  'Dominadas con agarre neutro': [
    'Tomá las manijas con las palmas enfrentadas.',
    'Tirá llevando los codos hacia las costillas sin balancearte.',
    'Bajá controlado hasta estirar los brazos cómodamente.',
    'Usá asistencia si no dominás tu peso.',
  ],
  'Dominadas asistidas con banda elástica': [
    'Revisá la banda, sujetala bien a la barra y usá un escalón firme para colocarla.',
    'Con ayuda si hace falta, apoyá una rodilla o pie en la banda sin soltarla de golpe.',
    'Tirá llevando los codos abajo y bajá lento, sin rebotes.',
    'Quitá la banda con cuidado desde el escalón; si no dominás el montaje, usá máquina asistida.',
  ],
  'Remo invertido': [
    'Comprobá que la barra baja esté fija y no pueda soltarse.',
    'Sujetala con los talones apoyados y el cuerpo alineado.',
    'Tirá el pecho hacia la barra y bajá sin hundir la cadera.',
    'Colocá el cuerpo más vertical si necesitás hacerlo más fácil.',
  ],
  'Jalón al pecho con agarre ancho': [
    'Ajustá el apoyo de muslos y elegí un agarre más ancho que los hombros, pero cómodo.',
    'Bajá la barra delante de la cabeza hacia la parte alta del pecho.',
    'Dejá subir los brazos con control, sin balancear el torso.',
  ],
  'Jalón al pecho con agarre cerrado': [
    'Ajustá el apoyo de muslos y elegí un agarre angosto cómodo.',
    'Tirá hacia el pecho con los codos cerca del cuerpo.',
    'Estirá los brazos con control sin balancearte.',
  ],
  'Jalón al pecho con agarre supino': [
    'Tomá la barra al ancho de los hombros, con las palmas hacia vos.',
    'Bajala hacia el pecho llevando los codos hacia las costillas.',
    'Dejá subir los brazos controlado sin balancear el torso.',
  ],
  'Jalón al pecho con agarre neutro': [
    'Tomá las manijas paralelas con las palmas enfrentadas.',
    'Llevá el agarre hacia el pecho con los codos hacia abajo.',
    'Estirá los brazos con control sin balancear el torso.',
  ],
  'Jalón al pecho a un brazo': [
    'Sentate de frente a la polea y tomá el agarre con una mano.',
    'Llevá el codo hacia las costillas sin girar el torso.',
    'Estirá el brazo con control y cambiá de lado.',
  ],
  'Jalón con brazos rectos en polea': [
    'Ajustá la polea arriba, da un paso atrás e inclinate un poco.',
    'Llevá la barra en arco hacia los muslos con los codos apenas doblados.',
    'Dejá subir la barra hasta donde controles sin arquear la espalda.',
  ],
  'Remo sentado con agarre en V': [
    'Apoyá los pies y mantené las rodillas algo dobladas y la espalda firme.',
    'Tirá el agarre en V hacia el abdomen con los codos cerca del cuerpo.',
    'Estirá los brazos con control sin balancear el torso.',
  ],
  'Remo inclinado con barra, agarre supino': [
    'Tomá la barra con las palmas hacia arriba e inclinate desde la cadera con las rodillas algo dobladas.',
    'Tirá hacia el abdomen con los codos cerca del cuerpo.',
    'Bajá controlado sin cambiar la inclinación del torso.',
  ],
  'Remo con mancuernas en banco inclinado': [
    'Apoyá el pecho en un banco inclinado firme y los pies en el piso.',
    'Tirá las mancuernas llevando los codos atrás.',
    'Bajá estirando los brazos sin despegar el pecho del banco.',
  ],
  'Remo Pendlay': [
    'Colocá la barra a una altura que te permita inclinar el torso casi paralelo al piso.',
    'Afirmá el abdomen y tirá la barra hacia la parte baja del pecho sin levantar el torso.',
    'Bajá controlado y apoyá la barra antes de cada repetición.',
    'Aprendé primero el remo inclinado y usá poco peso.',
  ],
  'Remo en T': [
    'Asegurá el extremo de la barra o ajustá la máquina y colocá los pies firmes.',
    'Inclinate desde la cadera con las rodillas algo dobladas y tirá el agarre hacia el torso.',
    'Bajá controlado sin levantar el torso ni perder la postura.',
  ],
  'Remo unilateral en polea': [
    'Ubicate de frente a la polea con los pies firmes y tomá el agarre con una mano.',
    'Tirá llevando el codo atrás sin girar el torso.',
    'Estirá el brazo con control y cambiá de lado.',
  ],
  'Hiperextensiones lumbares': [
    'Ajustá el apoyo por debajo del pliegue de la cadera y sujetá los pies.',
    'Inclinate doblando la cadera, con la espalda firme.',
    'Subí hasta alinear el torso con las piernas, sin echarte hacia atrás.',
  ],
  Superman: [
    'Acostate boca abajo y estirá los brazos adelante.',
    'Levantá un poco los brazos y las piernas con la mirada al piso.',
    'Sostené un instante y bajá lento; reducí el recorrido si sentís molestias.',
  ],
  'Aperturas con banda elástica': [
    'Revisá la banda y fijala a un soporte firme a la altura del pecho.',
    'Con los codos algo doblados, juntá las manos adelante en arco.',
    'Volvé lento sin dejar que la banda te tire los brazos ni soltarla de golpe.',
  ],
  'Gato-vaca (movilidad de la columna)': [
    'Apoyá manos debajo de hombros y rodillas debajo de cadera.',
    'Redondeá suavemente la espalda y después arqueala sin forzar el cuello.',
    'Movete despacio acompañando la respiración.',
  ],
  'Postura del niño': [
    'Sentate sobre los talones y llevá el torso adelante hasta donde estés cómodo.',
    'Estirá los brazos y apoyá la frente en el piso o un almohadón.',
    'Respirá lento y separá las rodillas si necesitás más espacio.',
  ],
  'Encogimientos de hombros con barra': [
    'Sostené la barra delante de los muslos con los brazos estirados.',
    'Elevá los hombros hacia las orejas sin girarlos ni doblar los codos.',
    'Sostené un instante y bajá lento.',
  ],
  'Encogimientos de hombros con mancuernas': [
    'Sostené las mancuernas a los costados con los brazos estirados.',
    'Elevá los hombros hacia las orejas sin girarlos ni doblar los codos.',
    'Sostené un instante y bajá lento.',
  ],
  'Sentadilla hack en máquina': [
    'Apoyá la espalda y los pies completos; ajustá los seguros antes de empezar.',
    'Bajá con las rodillas en dirección a las puntas hasta donde mantengas el apoyo.',
    'Empujá con todo el pie sin estirar las rodillas de golpe.',
  ],
  'Sentadilla sumo': [
    'Separá los pies a un ancho cómodo y orientá las puntas hacia afuera.',
    'Bajá doblando caderas y rodillas, con todo el pie apoyado.',
    'Subí empujando el piso sin arquear la espalda al final.',
  ],
  'Sentadilla búlgara con mancuernas': [
    'Apoyá el pie de atrás en un banco firme y ubicá el otro a una distancia cómoda.',
    'Bajá con control manteniendo todo el pie delantero apoyado.',
    'Empujá con la pierna de adelante y mantené su rodilla alineada con el pie.',
    'Practicá sin peso y con un apoyo de mano si te cuesta el equilibrio.',
  ],
  'Sentadilla en máquina Smith': [
    'Apoyá la barra sobre la espalda alta y ubicá los pies donde puedas bajar con control.',
    'Ajustá los topes de seguridad y practicá cómo enganchar la barra.',
    'Bajá con todo el pie apoyado y las rodillas en dirección a las puntas.',
    'Subí controlado sin estirar las rodillas de golpe.',
  ],
  'Sentadilla al cajón': [
    'Colocá un cajón firme detrás tuyo a una altura cómoda.',
    'Bajá doblando caderas y rodillas hasta tocarlo sin dejarte caer.',
    'Subí empujando con todo el pie, sin balancearte.',
  ],
  'Sentadilla con peso corporal': [
    'Separá los pies a un ancho cómodo y estirá los brazos adelante para equilibrarte.',
    'Bajá doblando caderas y rodillas con todo el pie apoyado.',
    'Subí empujando el piso, con las rodillas en dirección a las puntas.',
  ],
  'Sentadilla con salto': [
    'Bajá en una sentadilla cómoda y llevá los brazos atrás.',
    'Saltá hacia arriba empujando el piso con los pies.',
    'Caé suave doblando caderas y rodillas, con las rodillas alineadas con los pies.',
    'Reiniciá cada salto con control; practicá primero la sentadilla sin salto.',
  ],
  'Sentadilla a una pierna (pistol)': [
    'Apoyá un pie y estirá la otra pierna adelante.',
    'Bajá controlado con el talón apoyado y la rodilla en dirección al pie.',
    'Empujá el piso para volver; usá un apoyo de mano o un cajón para empezar.',
  ],
  'Sentadilla isométrica contra la pared': [
    'Apoyá la espalda en la pared y adelantá un poco los pies.',
    'Deslizate hasta una altura cómoda, con las rodillas en dirección a los pies.',
    'Sostené respirando normal y subí si perdés la postura.',
  ],
  'Sentadilla cosaca': [
    'Separá los pies y bajá hacia un costado doblando esa rodilla.',
    'Mantené el otro lado estirado hasta donde estés cómodo.',
    'Apoyá todo el pie de la pierna flexionada, volvé al centro y cambiá de lado.',
  ],
  'Curl femoral acostado': [
    'Alineá las rodillas con el eje y ajustá el rodillo cerca de los tobillos.',
    'Llevá los talones hacia la cola sin levantar la cadera.',
    'Volvé a estirar las piernas con control, sin forzar las rodillas.',
  ],
  'Abducción de cadera en máquina': [
    'Ajustá el asiento y apoyá las almohadillas por fuera de los muslos, cerca de las rodillas.',
    'Abrí las piernas hasta una distancia cómoda sin mover el torso.',
    'Volvé lento sin dejar caer el peso.',
  ],
  'Aducción de cadera en máquina': [
    'Ajustá el asiento y las almohadillas por dentro de los muslos, cerca de las rodillas.',
    'Elegí una apertura inicial cómoda y cerrá las piernas sin impulso.',
    'Volvé lento sin forzar la apertura.',
  ],
  'Zancadas con barra': [
    'Apoyá la barra sobre la espalda alta y practicá primero sin carga.',
    'Da un paso a una distancia cómoda y bajá con control.',
    'Mantené la rodilla delantera en dirección al pie y empujá con todo ese pie para volver.',
    'Usá poco peso hasta dominar el equilibrio.',
  ],
  'Zancadas caminando con mancuernas': [
    'Da un paso adelante a una distancia cómoda y bajá con control.',
    'Empujá con todo el pie de adelante y avanzá con la otra pierna.',
    'Mantené el torso firme y las rodillas en dirección a los pies.',
  ],
  'Zancadas con peso corporal': [
    'Da un paso adelante y bajá hasta una profundidad cómoda.',
    'Mantené el torso firme y la rodilla delantera en dirección al pie.',
    'Empujá con todo el pie delantero para volver y alterná.',
  ],
  'Zancadas hacia atrás': [
    'Da un paso cómodo hacia atrás y bajá doblando las rodillas.',
    'Mantené todo el pie delantero apoyado y su rodilla en dirección a las puntas.',
    'Empujá con el pie delantero para volver y cambiá de lado.',
  ],
  'Subidas al cajón': [
    'Elegí un cajón firme y bajo al empezar; apoyá todo el pie arriba.',
    'Subí empujando con esa pierna, sin tomar impulso con la otra.',
    'Bajá controlado con la rodilla en dirección al pie.',
  ],
  'Patada de glúteo en polea': [
    'Ajustá bien la tobillera y agarrate de un apoyo firme.',
    'Llevá la pierna atrás sin girar la cadera ni arquear la espalda.',
    'Volvé controlado sin dejar que el cable te tire; cambiá de lado.',
  ],
  'Patada de glúteo en cuadrupedia': [
    'Apoyá manos debajo de hombros y rodillas debajo de cadera.',
    'Elevá una pierna doblada llevando el talón hacia el techo.',
    'Frená antes de girar la cadera o arquear la espalda; bajá y alterná.',
  ],
  'Abducción de cadera acostado de lado': [
    'Acostate de lado con las piernas estiradas y la cadera alineada.',
    'Elevá la pierna de arriba con la punta mirando adelante.',
    'Bajá lento sin girar la cadera y cambiá de lado.',
  ],
  'Almeja (clamshell)': [
    'Acostate de lado con las rodillas dobladas y los talones juntos.',
    'Abrí la rodilla de arriba sin separar los talones.',
    'Bajá controlado sin girar la cadera; cambiá de lado.',
  ],
  'Curl nórdico': [
    'Arrodillate sobre una colchoneta y asegurá los tobillos con un soporte firme o un compañero preparado.',
    'Mantené alineados hombros, cadera y rodillas mientras bajás lento.',
    'Apoyá las manos antes de perder el control y ayudate a volver.',
    'Empezá con un recorrido corto o asistencia, sin buscar llegar al piso.',
  ],
  'Buenos días con peso corporal': [
    'Cruzá las manos sobre el pecho y doblá un poco las rodillas.',
    'Inclinate llevando la cadera atrás con la espalda firme.',
    'Bajá hasta sentir tensión atrás de los muslos y volvé de pie.',
  ],
  'Swing con kettlebell': [
    'Colocá la pesa delante tuyo y aprendé primero a llevar la cadera atrás.',
    'Agarrala con ambas manos y llevala entre las piernas manteniendo la espalda firme.',
    'Impulsala con la cadera hasta una altura cómoda, como máximo el pecho; no la levantes con los brazos.',
    'Dejá que vuelva entre las piernas y acompañá el regreso llevando la cadera atrás.',
  ],
  'Thruster con barra': [
    'Apoyá la barra sobre los hombros con un agarre firme y practicá con poco peso.',
    'Bajá en sentadilla con el torso firme y todo el pie apoyado.',
    'Al subir, usá el impulso de las piernas para llevar la barra sobre la cabeza.',
    'Bajá la barra con control a los hombros antes de repetir.',
  ],
  'Elevación de talones sentado': [
    'Ajustá la almohadilla sobre los muslos, cerca de las rodillas, y apoyá los antepiés.',
    'Bajá los talones hasta una posición cómoda y subilos empujando con la parte delantera del pie.',
    'Sostené un instante arriba y bajá lento, sin rebotar.',
  ],
  'Gemelos en prensa': [
    'Usá una prensa apta para gemelos, con los seguros colocados según el fabricante.',
    'Apoyá bien la parte delantera de ambos pies en una superficie antideslizante.',
    'Con las rodillas algo dobladas y quietas, elevá los talones empujando la plataforma.',
    'Bajá lento sin que los pies se deslicen; si no hay apoyo seguro, elegí otra variante.',
  ],
  'Elevación de puntas de pie': [
    'Apoyá la espalda en una pared y adelantá un poco los talones.',
    'Levantá las puntas hacia las canillas y bajalas lento.',
    'Mantené el peso en los talones y las rodillas cómodamente estiradas.',
  ],
  'Press Arnold': [
    'Colocá las mancuernas frente a los hombros con las palmas hacia vos.',
    'Empujá hacia arriba girando los brazos de forma natural hasta que las palmas miren adelante.',
    'Bajá deshaciendo el giro sin arquear de más la espalda.',
  ],
  'Press de hombros en máquina': [
    'Ajustá el asiento para que los agarres queden cerca de la altura de los hombros.',
    'Apoyá espalda y pies; mantené las muñecas sobre los codos.',
    'Empujá y bajá controlado sin forzar los hombros ni estirar los codos de golpe.',
  ],
  'Press de hombros en máquina Smith': [
    'Alineá el banco para que la barra pase delante de la cara y ajustá los topes.',
    'Apoyá espalda y pies, y practicá cómo enganchar la barra.',
    'Bajá hasta una altura cómoda y empujá sin arquear de más la espalda.',
    'Empezá con poco peso y no fuerces el recorrido.',
  ],
  'Push press': [
    'Apoyá la barra sobre los hombros y separá los pies a un ancho cómodo.',
    'Doblá un poco las rodillas con el torso firme y empujá fuerte con las piernas.',
    'Terminá con los brazos estirados y la barra sobre el centro del cuerpo.',
    'Bajá controlado a los hombros, amortiguando con las piernas.',
  ],
  'Elevación lateral en polea a un brazo': [
    'Parate de costado a la polea baja y tomá el agarre con la mano más lejana.',
    'Elevá el brazo hacia el costado y un poco adelante hasta una altura cómoda.',
    'Bajá lento sin inclinar el torso y cambiá de lado.',
  ],
  'Elevación lateral en máquina': [
    'Ajustá el asiento según la máquina y acomodá los brazos en los apoyos.',
    'Elevá los brazos hacia los costados hasta una altura cómoda.',
    'Bajá lento sin balancearte ni encoger de más los hombros.',
  ],
  'Elevaciones frontales': [
    'Sostené el peso delante de los muslos con los codos algo doblados.',
    'Elevá los brazos adelante hasta una altura cómoda, cerca de los hombros.',
    'Bajá lento sin balancear el torso ni arquear la espalda.',
  ],
  'Elevaciones posteriores con mancuernas': [
    'Inclinate desde la cadera con la espalda firme o apoyá el pecho en un banco.',
    'Abrí los brazos hacia los costados con los codos algo doblados.',
    'Frená cuando los brazos lleguen cerca de la línea del torso y bajá lento.',
  ],
  'Aperturas posteriores en polea': [
    'Cruzá las poleas a la altura de los hombros y tomá cada agarre con la mano opuesta.',
    'Abrí los brazos hacia los costados hasta una posición cómoda, con los codos algo doblados.',
    'Volvé lento sin balancear el torso ni forzar los hombros.',
  ],
  'Remo al mentón con barra Z': [
    'Tomá la barra con un agarre cómodo, cerca del ancho de los hombros o algo mayor.',
    'Elevá la barra cerca del cuerpo llevando los codos hacia afuera.',
    'Frená antes de sentir molestias y no subas los codos por encima de los hombros.',
    'Si te molesta el hombro, elegí elevaciones laterales.',
  ],
  'Remo al mentón con mancuernas': [
    'Sostené las mancuernas delante de los muslos.',
    'Elevá los codos hacia afuera dejando que las manos sigan una trayectoria cómoda.',
    'Frená antes de sentir molestias y no pases la altura de los hombros; bajá lento.',
  ],
  'Rotación externa de hombro en polea': [
    'Parate de costado a la polea a la altura del codo y tomala con la mano más alejada.',
    'Doblá el codo a 90° y girá el antebrazo hacia afuera sin separar el brazo del cuerpo.',
    'Volvé lento con poco peso y cambiá de lado.',
  ],
  'Rotación externa de hombro con mancuerna': [
    'Acostate de lado con el codo de arriba doblado a 90° y pegado al cuerpo.',
    'Girá el antebrazo hacia el techo sin girar el torso.',
    'Bajá lento con una mancuerna liviana y cambiá de lado.',
  ],
  'Flexiones en parada de manos': [
    'Practicá primero flexiones en pica y parada de manos con asistencia.',
    'Con supervisión, apoyá las manos firmes y mantené el cuerpo estable contra la pared.',
    'Bajá solo hasta donde puedas frenar con los brazos, sin descargar peso sobre la cabeza.',
    'Empujá para volver y terminá antes de perder el control.',
  ],
  'Flexiones en pica': [
    'Apoyá manos y pies con la cadera alta, como una V invertida.',
    'Doblá los codos en diagonal y acercá la cabeza al piso delante de las manos.',
    'Empujá sin apoyar peso sobre la cabeza y mantené la cadera alta.',
  ],
  'Ángeles en la pared': [
    'Apoyá la espalda contra la pared y colocá los brazos en forma de W.',
    'Deslizá los brazos hacia arriba hasta donde puedas sin molestias.',
    'Bajá lento sin arquear la espalda; no fuerces las manos ni la cabeza contra la pared.',
  ],
  'Curl de bíceps con barra': [
    'Agarrá la barra al ancho de los hombros con las palmas hacia adelante.',
    'Doblá los codos sin balancear el torso ni doblar las muñecas.',
    'Bajá lento hasta estirar los brazos cómodamente.',
  ],
  'Curl de bíceps en polea': [
    'Parate frente a la polea baja con los codos cerca del cuerpo.',
    'Subí el agarre doblando los codos sin balancearte.',
    'Bajá lento hasta estirar los brazos cómodamente.',
  ],
  'Curl martillo con mancuernas': [
    'Sostené las mancuernas con las palmas enfrentadas y los codos cerca del cuerpo.',
    'Doblá los codos sin girar las muñecas ni balancearte.',
    'Bajá lento hasta estirar los brazos.',
  ],
  'Curl concentrado con mancuerna': [
    'Sentate y apoyá la parte de atrás del brazo contra la cara interna del muslo.',
    'Subí la mancuerna doblando el codo sin mover el brazo.',
    'Bajá lento hasta estirar el brazo cómodamente y cambiá de lado.',
  ],
  'Curl en banco Scott': [
    'Ajustá el banco para apoyar la parte de atrás de los brazos sin presionar las axilas.',
    'Doblá los codos sin levantar los brazos del apoyo.',
    'Bajá lento hasta donde controles sin estirar los codos de golpe.',
  ],
  'Curl inclinado con mancuernas': [
    'Ajustá el banco inclinado y dejá colgar los brazos a los costados.',
    'Doblá los codos sin balancearte ni adelantar mucho los brazos.',
    'Bajá lento sin forzar el estiramiento del hombro.',
  ],
  'Curl invertido': [
    'Tomá la barra con las palmas hacia abajo y los codos cerca del cuerpo.',
    'Doblá los codos sin doblar las muñecas ni balancear el torso.',
    'Bajá lento con un peso que puedas controlar.',
  ],
  'Curl araña': [
    'Apoyá el pecho en un banco inclinado y dejá colgar los brazos.',
    'Doblá los codos sin levantar los brazos ni despegar el pecho.',
    'Bajá lento hasta estirar los brazos cómodamente.',
  ],
  'Curl de bíceps alternado con mancuernas': [
    'Sostené las mancuernas con los codos cerca del cuerpo.',
    'Subí una mancuerna girando la palma hacia arriba, sin balancearte.',
    'Bajá con control antes de alternar con el otro brazo.',
  ],
  'Curl de muñeca con barra': [
    'Apoyá los antebrazos con las palmas hacia arriba y las muñecas fuera del borde.',
    'Sujetá la barra firme y movela doblando las muñecas hacia arriba y abajo.',
    'Usá poco peso y un recorrido cómodo, sin dejar que la barra se escape.',
  ],
  'Press francés con barra Z': [
    'Acostate y sostené la barra Z sobre el pecho, con un agarre firme.',
    'Doblá los codos para acercar la barra a la frente sin tocarla.',
    'Estirá los brazos con control, sin abrir mucho los codos.',
    'Usá poco peso y pedí asistencia para colocar y retirar la barra.',
  ],
  'Press francés con mancuernas': [
    'Acostate y sostené las mancuernas arriba con las palmas enfrentadas.',
    'Doblá los codos para bajarlas a los costados de la cabeza sin tocarla.',
    'Estirá los brazos con control manteniendo los codos cerca de su posición inicial.',
    'Usá un peso que puedas colocar y retirar con seguridad.',
  ],
  'Extensión de tríceps en polea': [
    'Mantené los codos cerca del cuerpo y las muñecas firmes.',
    'Empujá la barra hacia abajo hasta estirar los brazos con control.',
    'Volvé doblando los codos sin levantar los brazos ni balancearte.',
  ],
  'Extensión de tríceps sobre la cabeza en polea': [
    'Parate de espaldas a la polea, con un pie adelante y la soga detrás de la cabeza.',
    'Afirmá el abdomen y estirá los codos siguiendo la dirección del cable.',
    'Volvé lento sin forzar los hombros ni mover mucho los brazos.',
  ],
  'Extensión de tríceps sobre la cabeza con mancuerna': [
    'Sujetá una mancuerna firme con ambas manos por encima de la cabeza.',
    'Doblá los codos y bajala detrás de la cabeza hasta donde estés cómodo.',
    'Estirá los brazos sin arquear de más la espalda.',
    'Usá poco peso y controlá cómo colocás y retirás la mancuerna.',
  ],
  'Patada de tríceps con mancuerna': [
    'Inclinate desde la cadera y apoyate con la otra mano si hace falta.',
    'Colocá el brazo cerca del torso y estirá el codo hacia atrás.',
    'Volvé lento doblando el codo sin mover el brazo; cambiá de lado.',
  ],
  'Fondos entre bancos': [
    'Apoyá las manos en un banco firme y los pies en el piso para empezar.',
    'Bajá poco a poco con la espalda cerca del banco, sin forzar los hombros hacia atrás.',
    'Empujá para volver antes de sentir molestias en los hombros.',
    'Si te cuesta o molesta, elegí extensiones de tríceps en polea.',
  ],
  'Tríceps en máquina': [
    'Ajustá el asiento y los apoyos de brazos según la máquina.',
    'Estirá los codos manteniendo el torso y los brazos apoyados donde corresponda.',
    'Volvé lento sin dejar caer el peso.',
  ],
  'Fortalecedor de agarre': [
    'Sujetá el fortalecedor con toda la mano y la muñeca alineada.',
    'Apretá hasta donde puedas sin doblar la muñeca.',
    'Abrí lento sin soltar el aparato y cambiá de mano.',
  ],
  'Abdominales crunch': [
    'Acostate boca arriba con las rodillas dobladas y los pies apoyados.',
    'Acercá las costillas a la cadera despegando la parte alta de la espalda.',
    'Soltá el aire al subir y bajá lento sin tirar del cuello.',
  ],
  'Abdominales completos': [
    'Acostate boca arriba con las rodillas dobladas y los pies apoyados.',
    'Levantá el torso de a poco hasta sentarte, si lo hacés sin impulso ni molestias.',
    'Bajá controlado sin tirar del cuello; si cuesta, hacé un crunch corto.',
  ],
  'Abdominales en bicicleta': [
    'Acostate con las manos a los costados de la cabeza y levantá un poco los hombros.',
    'Girá el torso acercando el hombro a la rodilla opuesta mientras estirás la otra pierna.',
    'Alterná lento sin tirar del cuello ni arquear la espalda.',
  ],
  'Crunch inverso': [
    'Acostate boca arriba con las rodillas dobladas y elevadas.',
    'Enrollá la pelvis acercando las rodillas al pecho hasta despegar un poco la cola.',
    'Bajá lento sin balancear las piernas ni tomar impulso.',
  ],
  'Abdominales en banco inclinado': [
    'Ajustá el banco a una inclinación suave y sujetá bien los pies.',
    'Acercá las costillas a la cadera al subir, sin tirar del cuello.',
    'Bajá controlado hasta donde estés cómodo, sin dejarte caer.',
    'Empezá en el piso si no dominás el movimiento.',
  ],
  'Crunch en polea': [
    'Arrodillate frente a la polea alta con la soga a los costados de la cabeza.',
    'Acercá las costillas a la cadera redondeando la espalda con control.',
    'Mantené la cadera casi quieta y volvé lento sin tirar con los brazos.',
  ],
  'Giro ruso': [
    'Sentate con las rodillas dobladas, los pies apoyados y el torso un poco inclinado atrás.',
    'Girá el pecho de lado a lado con las manos cerca del cuerpo, sin forzar el recorrido.',
    'Movete lento y empezá sin peso; no hace falta tocar el piso.',
  ],
  'Elevación de piernas colgado': [
    'Sujetá una barra firme y colgate sin balancearte, con los hombros estables.',
    'Elevá las piernas hasta donde puedas sin impulso; acercá la pelvis a las costillas.',
    'Bajá lento sin dejar que el cuerpo se balancee.',
    'Empezá con las rodillas dobladas si no controlás las piernas estiradas.',
  ],
  'Elevación de piernas acostado': [
    'Acostate boca arriba con los brazos a los costados o las manos debajo de la cola.',
    'Elevá las piernas hasta donde controles sin tomar impulso.',
    'Bajá solo hasta donde mantengas la espalda firme contra el piso.',
    'Doblá las rodillas si te cuesta controlar el movimiento.',
  ],
  'Elevación de rodillas en barra': [
    'Sujetá una barra firme y mantené los hombros estables sin balancearte.',
    'Elevá las rodillas acercando la pelvis a las costillas, sin impulso.',
    'Bajá lento y terminá si perdés el agarre o el control.',
  ],
  'Plancha lateral': [
    'Apoyá el antebrazo con el codo debajo del hombro y los pies juntos o escalonados.',
    'Elevá la cadera hasta alinear cabeza, torso y piernas.',
    'Respirá normal y cambiá de lado; apoyá las rodillas si necesitás una versión más fácil.',
  ],
  'Plancha alta': [
    'Apoyá las manos debajo de los hombros y estirá los brazos.',
    'Alineá la cabeza, la cadera y los talones.',
    'Apretá abdomen y glúteos, respirá normal y frená si perdés la postura.',
  ],
  'Rueda abdominal': [
    'Arrodillate sobre una colchoneta con la rueda debajo de los hombros.',
    'Rodá hacia adelante solo hasta donde mantengas la espalda firme.',
    'Volvé con control sin hundir la cadera.',
    'Empezá con un recorrido corto o usá una pared para limitarlo.',
  ],
  'Bicho muerto': [
    'Acostate boca arriba, con los brazos arriba y las rodillas y caderas dobladas a 90°.',
    'Alejá un brazo y la pierna opuesta sin despegar la espalda baja del piso.',
    'Volvé lento y alterná; acortá el recorrido si perdés la posición.',
  ],
  'Leñador en polea': [
    'Parate de costado a la polea alta con los pies separados.',
    'Llevá el agarre en diagonal hacia la cadera opuesta, girando el cuerpo con control.',
    'Dejá girar los pies y la cadera si lo necesitás, sin retorcer las rodillas.',
    'Volvé lento sin dejar que el cable te arrastre.',
  ],
  'Flexión lateral de tronco con mancuerna': [
    'Sostené una mancuerna a un costado con los pies firmes.',
    'Inclinate un poco hacia ese lado sin girar ni llevar el torso adelante.',
    'Volvé al centro con control y cambiá de lado.',
  ],
  Escaladores: [
    'Apoyá las manos debajo de los hombros en posición de plancha.',
    'Acercá las rodillas al pecho alternando a un ritmo que controles.',
    'Mantené la cadera cerca de la línea del torso, sin hundirla ni rebotar.',
  ],
  Tijeras: [
    'Acostate boca arriba con las manos a los costados o debajo de la cola.',
    'Elevá las piernas y cruzalas alternando a una altura que controles.',
    'Si la espalda baja se despega del piso, elevá más las piernas o doblá las rodillas.',
  ],
  'Pies a la barra': [
    'Sujetá una barra firme y mantené el cuerpo estable.',
    'Elevá las piernas hacia la barra sin impulso y solo hasta donde controles.',
    'Bajá lento sin balancearte.',
    'Dominá primero las elevaciones de rodillas y piernas antes de intentar tocar la barra.',
  ],
  'Correr en cinta': [
    'Colocá el clip de seguridad si está disponible y empezá caminando.',
    'Aumentá la velocidad de a poco, con la mirada adelante y pasos cómodos.',
    'Si necesitás las barras para sostenerte, bajá la velocidad; usalas al subir o bajar si hace falta.',
    'Reducí el ritmo y detenela por completo antes de bajarte.',
  ],
  Correr: [
    'Empezá caminando o trotando suave para entrar en calor.',
    'Corré con la mirada adelante, los brazos relajados y pasos naturales.',
    'Aumentá el ritmo de a poco; alterná caminata y trote si recién empezás.',
  ],
  Ciclismo: [
    'Ajustá el asiento para que la rodilla quede algo doblada cuando el pedal esté abajo.',
    'Pedaleá con ritmo parejo y los hombros relajados.',
    'Usá casco, revisá frenos y respetá la señalización.',
  ],
  'Bicicleta fija': [
    'Ajustá el asiento para que la rodilla quede algo doblada con el pedal abajo.',
    'Apoyá los pies de forma segura y mantené la espalda cómoda y los hombros relajados.',
    'Pedaleá con ritmo parejo y aumentá la resistencia de a poco.',
  ],
  'Elíptico': [
    'Subí con cuidado y apoyá bien los pies en los pedales.',
    'Mantené el torso firme y acompañá el movimiento con las manijas sin colgarte de ellas.',
    'Empezá suave y aumentá la resistencia de a poco; detené los pedales antes de bajar.',
  ],
  'Remo ergómetro': [
    'Ajustá las correas de los pies y empezá con resistencia moderada o baja.',
    'Empujá con las piernas, después incliná un poco el torso atrás y por último tirá con los brazos.',
    'Llevá el agarre hacia las costillas bajas sin encorvarte.',
    'Volvé en orden inverso: brazos, torso y piernas.',
  ],
  'Saltar la soga': [
    'Hacé saltos bajos y caé suave con las rodillas algo dobladas.',
    'Girá la soga con las muñecas y mantené los codos cerca del cuerpo.',
    'Empezá con tandas cortas en una superficie firme y despejada.',
  ],
  'Saltos de tijera': [
    'Abrí piernas y brazos al mismo tiempo y volvé a cerrarlos.',
    'Caé suave doblando un poco las rodillas.',
    'Mantené un ritmo cómodo; si cuesta, abrí una pierna por vez sin saltar.',
  ],
  'Rodillas arriba': [
    'Trotá en el lugar levantando las rodillas hasta una altura cómoda.',
    'Mantené el torso firme y acompañá con los brazos.',
    'Apoyá los pies suave; empezá marchando si todavía no controlás el trote.',
  ],
  'Saltos al cajón': [
    'Elegí un cajón firme, antideslizante y bajo al empezar.',
    'Saltá con impulso de brazos y caé suave con ambos pies completos sobre el cajón.',
    'Enderezate con control y bajá dando un paso, sin saltar hacia atrás.',
    'Descansá o bajá la altura si perdés precisión.',
  ],
  'Cuerdas de batalla': [
    'Separá los pies, doblá un poco las rodillas y mantené la espalda firme.',
    'Mové las cuerdas con ondas parejas, sin perder la postura.',
    'Respirá con ritmo y empezá con tandas cortas.',
  ],
  'Lanzamiento de balón medicinal al piso': [
    'Usá un balón diseñado para golpear el piso, con poco o ningún rebote, y despejá el espacio.',
    'Elevá el balón sobre la cabeza sin arquear de más la espalda.',
    'Tiralo al piso delante tuyo doblando caderas y rodillas.',
    'Esperá a que se detenga y levantalo con control antes de repetir.',
  ],
  'Trote en el lugar': [
    'Trotá en el lugar con pasos cómodos y apoyos suaves.',
    'Mantené el torso firme y acompañá con los brazos.',
    'Empezá a un ritmo fácil y alterná con marcha si lo necesitás.',
  ],
  'Natación continua a ritmo suave': [
    'Nadá solo si sabés mantenerte a flote y elegí una pileta con guardavidas.',
    'Elegí un estilo que domines y respiración regular, soltando el aire bajo el agua cuando corresponda.',
    'Mantené un ritmo suave y descansá en el borde antes de agotarte.',
    'Si todavía no sabés nadar, empezá con clases supervisadas.',
  ],
  'Estiramiento de gemelos de pie': [
    'Apoyá las manos en una pared y llevá una pierna atrás.',
    'Mantené el talón trasero apoyado, la rodilla estirada y las puntas hacia adelante.',
    'Sostené un estiramiento suave sin rebotes, respirando normal; cambiá de lado.',
  ],
  'Estiramiento de isquiotibiales a una pierna': [
    'Apoyá el talón en un escalón bajo y firme, con la rodilla cómodamente estirada.',
    'Inclinate desde la cadera hasta sentir tensión suave atrás del muslo.',
    'Sostené sin rebotes ni dolor y cambiá de lado.',
  ],
  'Estiramiento de rodilla al pecho': [
    'Acostate boca arriba y sujetá una pierna por detrás del muslo o sobre la canilla.',
    'Acercá la rodilla al pecho sin forzarla; dejá la otra pierna cómoda.',
    'Sostené respirando normal y cambiá de lado.',
  ],
  'Postura de la cobra': [
    'Acostate boca abajo con las manos debajo de los hombros.',
    'Elevá suavemente el pecho manteniendo la pelvis apoyada y los codos algo doblados.',
    'Subí solo hasta donde estés cómodo, sin forzar el cuello ni la espalda.',
  ],
  'Estiramiento de mariposa': [
    'Sentate y juntá las plantas de los pies.',
    'Dejá que las rodillas bajen hasta una posición cómoda, con el torso firme.',
    'Sostené sin empujar las rodillas y respirá normal.',
  ],
  'Estiramiento de pectoral en el marco de la puerta': [
    'Apoyá el antebrazo en el marco a una altura cómoda, cerca del hombro.',
    'Da un paso adelante hasta sentir un estiramiento suave en el pecho.',
    'Sostené sin forzar el hombro y cambiá de lado.',
  ],
  'Estiramiento del piriforme sentado': [
    'Sentate en un apoyo firme y cruzá un tobillo sobre la rodilla opuesta.',
    'Inclinate desde la cadera hasta sentir tensión suave en la cola.',
    'Sostené sin empujar la rodilla ni forzarla; cambiá de lado.',
  ],
  'Estiramiento del flexor de cadera con pie trasero elevado': [
    'Apoyá la rodilla trasera sobre una colchoneta y el pie en un banco bajo o pared.',
    'Apretá el glúteo de atrás y llevá apenas la cadera adelante.',
    'Mantené el torso firme sin arquear la espalda ni forzar la rodilla.',
    'Si cuesta, hacelo con el pie trasero en el piso; cambiá de lado.',
  ],
  'Retracción cervical': [
    'Sentate o parate con la mirada al frente.',
    'Llevá suavemente la cabeza hacia atrás, como haciendo una papada, sin mirar abajo.',
    'Sostené un instante y volvé sin forzar el cuello.',
  ],
  'Rotación torácica en media rodilla': [
    'Apoyá una rodilla sobre una colchoneta y adelantá el otro pie.',
    'Girá el pecho abriendo un brazo hacia atrás, hasta una posición cómoda.',
    'Mantené la cadera estable, volvé lento y cambiá de lado.',
  ],
  'Libro abierto': [
    'Acostate de lado con las rodillas dobladas y los brazos adelante.',
    'Abrí el brazo de arriba girando el pecho sin forzar el hombro.',
    'Mantené las rodillas juntas, volvé lento y cambiá de lado.',
  ],
  'Círculos de brazos': [
    'Parate con los brazos extendidos hacia los costados.',
    'Hacé círculos chicos y agrandalos de a poco hasta una amplitud cómoda.',
    'Cambiá el sentido sin forzar los hombros ni balancearte.',
  ],
  'Estiramiento de cuádriceps': [
    'Agarrate de un apoyo firme y llevá un talón hacia la cola sujetando el empeine.',
    'Mantené las rodillas cerca y llevá apenas la cadera adelante sin arquear la espalda.',
    'Sostené un estiramiento suave, sin dolor de rodilla, y cambiá de lado.',
  ],
};

/** Los consejos para hacer bien el ejercicio, por su nombre del catálogo; vacío si todavía no los tiene. */
export function consejosDeTecnica(nombreDelEjercicio: string): readonly string[] {
  return CONSEJOS[nombreDelEjercicio.trim()] ?? [];
}

/** Cuántos ejercicios tienen consejos (para las pruebas). */
export const EJERCICIOS_CON_CONSEJOS: readonly string[] = Object.keys(CONSEJOS);
