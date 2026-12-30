/*
 * Los equipos de un gimnasio: qué lugar ocupa cada uno, qué permite hacer y qué necesita cada uno de los 240 ejercicios de BE.
 *
 * El catálogo de BE dice «Máquina» en 37 ejercicios y «Polea» en 25, sin decir cuál. Acá está el detalle que hace falta para que
 * un filtro sirva: «Prensa de piernas» necesita una prensa. Es una propuesta de clasificación, para revisar antes de llevarla a BE.
 */
/** [clave, nombre, grupo, ancho, fondo, alto, lo que da, cuántas personas a la vez] — en metros. */
const EQUIPOS = [
  ['rack', 'Rack con barra', 'Peso libre', 2.3, 1.7, 2.35, ['rack', 'barra', 'dominadas'], 1],
  ['press-banca', 'Press de banca', 'Peso libre', 2.3, 1.9, 1.35, ['pressb'], 1],
  ['plataforma', 'Plataforma de levantamiento', 'Peso libre', 2.4, 2.4, 0.5, ['plataforma', 'barra'], 1],
  ['banco', 'Banco plano', 'Peso libre', 0.7, 1.3, 0.46, ['banco'], 1],
  ['banco-reg', 'Banco regulable', 'Peso libre', 0.7, 1.4, 1.1, ['banco', 'bancoi'], 1],
  ['banco-dec', 'Banco declinado', 'Peso libre', 0.8, 1.6, 0.9, ['declinado'], 1],
  ['mancuernero', 'Mancuernero', 'Peso libre', 2.4, 0.75, 1.05, ['mancuernas'], 6],
  ['kettlebells', 'Kettlebells', 'Peso libre', 1.4, 0.55, 0.9, ['kettlebell'], 3],
  ['barras', 'Barra Z, hexagonal y landmine', 'Peso libre', 1.5, 1.0, 1.3, ['barraZ', 'hexagonal', 'landmine', 'barra'], 2],
  ['scott', 'Banco Scott', 'Peso libre', 0.9, 1.2, 1.0, ['scott', 'barraZ'], 1],
  ['poleas', 'Torre de poleas', 'Poleas', 3.4, 1.1, 2.3, ['poleaR', 'poleaD', 'poleaA', 'poleaB', 'dominadas'], 2],
  ['poleas-dobles', 'Poleas dobles regulables', 'Poleas', 1.6, 1.1, 2.25, ['poleaR', 'poleaD', 'poleaA', 'poleaB', 'dominadas'], 1],
  ['jalon', 'Polea alta', 'Poleas', 1.3, 1.7, 2.25, ['jalon', 'poleaA'], 1],
  ['remo-bajo', 'Polea baja para remo', 'Poleas', 1.0, 2.3, 1.7, ['remoB', 'poleaB'], 1],
  ['prensa', 'Prensa a 45 grados', 'Piernas', 1.6, 2.4, 1.5, ['prensa'], 1],
  ['prensa-placas', 'Prensa horizontal', 'Piernas', 1.0, 2.1, 1.7, ['prensa'], 1],
  ['cinturon', 'Sentadilla con cinturón', 'Piernas', 1.1, 1.6, 1.65, [], 1],
  ['hack', 'Sentadilla hack', 'Piernas', 1.5, 2.1, 1.6, ['hack'], 1],
  ['pendulo', 'Sentadilla péndulo', 'Piernas', 1.4, 2.2, 1.7, ['pendulo'], 1],
  ['cuadriceps', 'Extensión de cuádriceps', 'Piernas', 1.1, 1.4, 1.5, ['ext'], 1],
  ['femoral-acostado', 'Curl femoral acostado', 'Piernas', 1.0, 1.8, 1.5, ['femA'], 1],
  ['femoral-sentado', 'Curl femoral sentado', 'Piernas', 1.1, 1.6, 1.5, ['femS'], 1],
  ['femoral-pie', 'Curl femoral de pie', 'Piernas', 1.0, 1.2, 1.5, ['femP'], 1],
  ['aductores', 'Aductores y abductores', 'Piernas', 1.6, 1.4, 1.5, ['aduc', 'abduc'], 1],
  ['gemelos-sentado', 'Gemelos sentado', 'Piernas', 0.8, 1.3, 1.0, ['gemS'], 1],
  ['gemelos-pie', 'Gemelos de pie', 'Piernas', 0.9, 1.2, 2.0, ['gemP'], 1],
  ['patada', 'Patada de glúteo', 'Piernas', 1.0, 1.5, 1.5, ['gluteo'], 1],
  ['hip', 'Hip thrust en máquina', 'Piernas', 1.4, 1.8, 1.1, ['hip'], 1],
  ['ghd', 'Banco GHD', 'Piernas', 0.9, 1.9, 1.1, ['hiper'], 1],
  ['hiper-inversa', 'Hiperextensión inversa', 'Piernas', 0.9, 1.9, 1.1, [], 1],
  ['smith', 'Smith', 'Torso', 2.2, 1.5, 2.25, ['smith'], 1],
  ['pecho', 'Press de pecho', 'Torso', 1.4, 1.5, 1.75, ['pechoM'], 1],
  ['pecho-inclinado', 'Press inclinado a discos', 'Torso', 1.5, 1.6, 1.85, [], 1],
  ['contractora', 'Contractora', 'Torso', 1.5, 1.4, 1.95, ['contractora'], 1],
  ['hombros', 'Press de hombros', 'Torso', 1.4, 1.4, 1.75, ['hombroM'], 1],
  ['laterales', 'Elevación lateral', 'Torso', 1.2, 1.2, 1.5, ['lateralM'], 1],
  ['remo-maquina', 'Remo en máquina', 'Torso', 1.2, 1.5, 1.6, ['remoM'], 1],
  ['remo-alto', 'Remo alto a discos', 'Torso', 1.3, 2.1, 1.65, [], 1],
  ['pullover', 'Pullover', 'Torso', 1.0, 1.6, 1.75, [], 1],
  ['remo-t', 'Remo en T', 'Torso', 1.0, 2.0, 1.1, ['remoT'], 1],
  ['biceps', 'Bíceps en máquina', 'Torso', 1.1, 1.3, 1.5, ['bicepsM'], 1],
  ['triceps', 'Tríceps en máquina', 'Torso', 1.1, 1.3, 1.5, ['tricepsM'], 1],
  ['asistidas', 'Dominadas y fondos asistidos', 'Torso', 1.4, 1.5, 2.3, ['asistidas', 'dominadas', 'paralelas'], 1],
  ['torre', 'Torre de dominadas y paralelas', 'Torso', 1.2, 1.3, 2.3, ['dominadas', 'paralelas'], 1],
  ['abdominales', 'Abdominales en máquina', 'Torso', 1.1, 1.3, 1.5, ['absM'], 1],
  ['rotacion', 'Rotación de tronco', 'Torso', 0.9, 1.6, 1.85, [], 1],
  ['hiper', 'Banco de hiperextensiones', 'Torso', 0.8, 1.4, 0.95, ['hiper'], 1],
  ['cinta', 'Cinta', 'Cardio', 0.9, 2.0, 1.45, ['cinta'], 1],
  ['cinta-curva', 'Cinta curva sin motor', 'Cardio', 0.85, 1.75, 1.45, ['cinta'], 1],
  ['bici', 'Bicicleta', 'Cardio', 0.6, 1.2, 1.25, ['bici'], 1],
  ['bici-reclinada', 'Bicicleta reclinada', 'Cardio', 0.7, 1.75, 1.35, ['bici'], 1],
  ['bici-aire', 'Bicicleta de aire', 'Cardio', 0.65, 1.35, 1.35, ['bici'], 1],
  ['eliptico', 'Elíptico', 'Cardio', 0.75, 1.9, 1.65, ['eliptico'], 1],
  ['escaladora', 'Escaladora', 'Cardio', 0.9, 1.5, 2.0, ['escaladora'], 1],
  ['remo-erg', 'Remo ergómetro', 'Cardio', 0.6, 2.4, 0.95, ['remoerg'], 1],
  ['esqui', 'Máquina de esquí', 'Cardio', 0.7, 1.1, 2.15, ['esqui'], 1],
  ['piso', 'Rincón de piso', 'Funcional', 2.6, 2.2, 0.75, ['colchoneta', 'banda', 'rueda', 'pelota', 'soga', 'grip'], 5],
  ['cajon', 'Cajón', 'Funcional', 0.8, 0.65, 0.6, ['cajon'], 1],
  ['anillas', 'Anillas', 'Funcional', 1.6, 1.2, 3.4, ['anillas'], 1],
  ['trineo', 'Pista de trineo', 'Funcional', 1.4, 6.0, 0.9, ['trineo'], 1],
  ['cuerdas', 'Cuerdas de batalla', 'Funcional', 1.1, 4.2, 0.4, ['cuerdas'], 1],
  ['balones', 'Balones y bolsas de arena', 'Funcional', 1.4, 0.55, 1.1, ['balon', 'bolsa'], 3],
  // Lo que no es para entrenar.
  ['recepcion', 'Recepción', 'Muebles', 2.6, 0.95, 1.12, [], 0], ['recepcion-chica', 'Recepción chica', 'Muebles', 1.5, 0.95, 1.12, [], 0], ['molinete', 'Molinete', 'Muebles', 1.1, 1.12, 1.0, [], 0], ['sillon', 'Sillón de espera', 'Muebles', 1.7, 0.85, 0.8, [], 0], ['mesita', 'Mesa baja', 'Muebles', 0.7, 0.7, 0.5, [], 0],
  ['heladera', 'Heladera de bebidas', 'Muebles', 0.7, 0.7, 1.96, [], 0], ['agua', 'Dispenser de agua', 'Muebles', 0.4, 0.45, 1.34, [], 0], ['planta', 'Planta', 'Muebles', 0.65, 0.65, 1.7, [], 0], ['tabique', 'Pared divisoria', 'Muebles', 2.0, 0.12, 2.4, [], 0], ['tabique-corto', 'Divisoria corta', 'Muebles', 1.0, 0.12, 2.4, [], 0], ['tabique-puerta', 'Divisoria con paso', 'Muebles', 1.4, 0.12, 2.4, [], 0],
  ['lockers', 'Lockers', 'Baños', 1.2, 0.5, 1.88, [], 0], ['banca', 'Banca de vestuario', 'Baños', 1.4, 0.4, 0.47, [], 0], ['cabina', 'Cabina con inodoro', 'Baños', 1.0, 1.5, 2.01, [], 0], ['cabina-amplia', 'Cabina amplia con barrales', 'Baños', 1.9, 1.9, 2.01, [], 0], ['lavatorio', 'Lavatorio doble', 'Baños', 1.5, 0.55, 1.98, [], 0], ['ducha', 'Ducha', 'Baños', 0.95, 1.05, 2.1, [], 0],
].map(([k, n, g, w, d, h, da, gente]) => ({ k, n, g, w, d, h, da, gente }));
const EQ = new Map(EQUIPOS.map((q) => [q.k, q]));
/** Las que se sumaron el 28/12/2026: su figura va al final de la lámina, para que las de antes no cambien de lugar. */
const EQ_NUEVOS = ['poleas-dobles', 'prensa-placas', 'cinturon', 'ghd', 'hiper-inversa', 'pecho-inclinado', 'remo-alto', 'pullover', 'rotacion', 'cinta-curva', 'bici-reclinada', 'bici-aire'];
const EN_ORDEN = [...EQUIPOS.filter((q) => !EQ_NUEVOS.includes(q.k)).map((q) => q.k), ...EQ_NUEVOS];
/*
 * Lo que se hace en esas máquinas y BE todavía no tiene. No se cuenta ni se busca con los 240: se ve en la máquina, dicho.
 * Los músculos y los pasos son una propuesta, para que la mire Elián antes de llevarla a BE.
 */
const EJERCICIOS_NUEVOS = {
  'Press inclinado en máquina': { z: { pectoral: 1, deltoides: 0.5, triceps: 0.5 }, c: ['Ajustá el asiento para que los agarres queden a la altura de la parte alta del pecho.', 'Empujá hacia arriba y adelante con la espalda apoyada.', 'Volvé despacio, hasta donde el hombro esté cómodo.'] },
  'Remo alto en máquina': { z: { dorsal: 1, romboides: 0.5, trapecio: 0.5, biceps: 0.5 }, c: ['Apoyá el pecho y tomá los agarres de arriba con los brazos casi estirados.', 'Llevá los codos hacia abajo y atrás, sin despegar el pecho.', 'Volvé con control hasta estirar los brazos.'] },
  'Pullover en máquina': { z: { dorsal: 1, pectoral: 0.5, triceps: 0.5 }, c: ['Ajustá el asiento para que el eje de la máquina quede en línea con los hombros.', 'Bajá la barra en arco, con los codos apenas doblados.', 'Volvé hacia arriba despacio, sin arquear la cintura.'] },
  'Sentadilla con cinturón': { z: { cuadriceps: 1, gluteos: 1, aductores: 0.5 }, c: ['Poné el cinturón apoyado en la cadera, no en la cintura.', 'Bajá con control, con los pies enteros en la plataforma.', 'Subí empujando el piso; las manos acompañan, no tiran.'] },
  'Rotación de tronco en máquina': { z: { oblicuos: 1, 'recto-abdominal': 0.5 }, c: ['Trabá las rodillas y apoyá el pecho en la almohadilla.', 'Girá el tronco despacio, sin envión.', 'Usá poco recorrido al principio y pará antes de que moleste.'] },
  'Hiperextensión inversa': { z: { gluteos: 1, isquios: 1, erectores: 0.5 }, c: ['Apoyá el pecho y el abdomen, con la cadera en el borde.', 'Subí las piernas juntas hasta la línea del cuerpo.', 'Bajalas con control, sin balancearte ni arquear la cintura.'] },
};
/** Pasos propios de una máquina: la cinta curva no tiene motor, así que los de la cinta común no sirven. */
const PASOS_DE_MAQUINA = { 'cinta-curva': ['Subite tomándote de las barras y empezá caminando: la banda se mueve con tus pasos.', 'Para ir más rápido, pisá un poco más adelante; para frenar, dejate llevar hacia el centro.', 'Esperá a que la banda se detenga antes de bajar.'] };
const pasosDe = (k, n) => PASOS_DE_MAQUINA[k] ?? CONSEJOS[n] ?? EJERCICIOS_NUEVOS[n]?.c ?? null;
const GRUPOS_EQ = ['Peso libre', 'Poleas', 'Piernas', 'Torso', 'Cardio', 'Funcional'];
/** Los muebles y los baños: ocupan lugar y se acomodan igual que un equipo, pero no se entrena en ellos. */
const GRUPOS_MUEBLE = ['Muebles', 'Baños'];
const esMueble = (k) => GRUPOS_MUEBLE.includes(EQ.get(k)?.g);
/** Los que se atraviesan caminando, y cuánto mide el paso del medio. */
const PASO_DE = { 'tabique-puerta': 0.92, molinete: 0.68 };

/*
 * Qué necesita cada ejercicio. Cada renglón es una forma de hacerlo: con cualquiera alcanza. El primero de la lista es el lugar
 * donde se hace; lo demás se lleva hasta ahí. Lista vacía: con el cuerpo y un poco de piso.
 */
const SOLO_CUERPO = [[]];
const NECESITA = {
  // En un banco o apoyándose en una silla.
  'Remo con mancuerna a un brazo': [['mancuernas']],
  'Curl nórdico': [['banco'], ['colchoneta']], 'Fondos en paralelas': [['paralelas']], 'Sentadilla al cajón': [['cajon'], ['banco']],
  'Estiramiento del flexor de cadera con pie trasero elevado': [['banco'], ['cajon']],
  'Abdominales en máquina': [['absM']], 'Abducción de cadera en máquina': [['abduc']], 'Aducción de cadera en máquina': [['aduc']], 'Aperturas en máquina': [['contractora']], 'Bicicleta fija': [['bici']], 'Correr en cinta': [['cinta']], 'Curl de bíceps en máquina': [['bicepsM']], 'Curl femoral acostado': [['femA']], 'Curl femoral de pie': [['femP']], 'Curl femoral sentado': [['femS']], 'Dominadas asistidas en máquina': [['asistidas']], 'Elevación de talones sentado': [['gemS']], 'Elevación lateral en máquina': [['lateralM']], Elíptico: [['eliptico']], Escaladora: [['escaladora']], 'Extensión de cuádriceps en máquina': [['ext']], 'Gemelos en prensa': [['prensa']], 'Hip thrust en máquina': [['hip']], 'Máquina de esquí': [['esqui']], 'Patada de glúteo en máquina': [['gluteo']], 'Prensa de piernas': [['prensa']], 'Press de hombros en máquina': [['hombroM']], 'Press de pecho en máquina': [['pechoM']], 'Remo en máquina': [['remoM']], 'Remo ergómetro': [['remoerg']], 'Sentadilla hack en máquina': [['hack']], 'Sentadilla péndulo': [['pendulo']], 'Tríceps en máquina': [['tricepsM']], 'Vuelos posteriores en máquina': [['contractora']],
  'Abducción de cadera en polea': [['poleaB']], 'Aperturas en polea baja': [['poleaD']], 'Aperturas posteriores en polea': [['poleaD']], 'Cruce de poleas': [['poleaD']], 'Crunch en polea': [['poleaA']], 'Curl de bíceps en polea': [['poleaB']], 'Elevación lateral en polea a un brazo': [['poleaB']], 'Extensión de tríceps en polea': [['poleaA']], 'Extensión de tríceps en polea con soga': [['poleaA']], 'Extensión de tríceps sobre la cabeza en polea': [['poleaR'], ['poleaB']], 'Face pull en polea': [['poleaR'], ['poleaA']], 'Jalón al pecho a un brazo': [['jalon'], ['poleaR']], 'Jalón al pecho con agarre ancho': [['jalon']], 'Jalón al pecho con agarre neutro': [['jalon']], 'Jalón con brazos rectos en polea': [['poleaA']], 'Leñador en polea': [['poleaR']], 'Patada de glúteo en polea': [['poleaB']], 'Press Pallof': [['poleaR']], 'Remo sentado con agarre en V': [['remoB']], 'Remo sentado en polea baja': [['remoB']], 'Rotación externa de hombro en polea': [['poleaR']], 'Jalón al pecho': [['jalon']], 'Jalón al pecho con agarre cerrado': [['jalon']], 'Jalón al pecho con agarre supino': [['jalon']], 'Remo unilateral en polea': [['poleaB']],
  Arranque: [['plataforma', 'barra']], 'Cargada de potencia': [['plataforma', 'barra']], Envión: [['plataforma', 'barra']],
  'Buenos días con barra': [['rack', 'barra']], 'Press de hombros con barra': [['rack', 'barra']], 'Push press': [['rack', 'barra']], 'Sentadilla frontal con barra': [['rack', 'barra']], 'Sentadilla overhead': [['rack', 'barra']], 'Sentadilla trasera con barra': [['rack', 'barra']], 'Thruster con barra': [['rack', 'barra']], 'Zancadas con barra': [['rack', 'barra']],
  'Curl de bíceps con barra': [['barra']], 'Encogimientos de hombros con barra': [['barra']], 'Peso muerto con piernas rígidas': [['plataforma', 'barra'], ['barra']], 'Peso muerto convencional': [['plataforma', 'barra'], ['barra']], 'Peso muerto rumano con barra': [['plataforma', 'barra'], ['barra']], 'Peso muerto sumo': [['plataforma', 'barra'], ['barra']], 'Remo Pendlay': [['plataforma', 'barra'], ['barra']], 'Remo inclinado con barra, agarre prono': [['plataforma', 'barra'], ['barra']], 'Remo inclinado con barra, agarre supino': [['plataforma', 'barra'], ['barra']], 'Press landmine': [['landmine', 'barra']],
  'Arrastre de trineo con soga': [['trineo']], 'Empuje de trineo': [['trineo']], 'Cuerdas de batalla': [['cuerdas']], 'Elevación de rodillas en paralelas': [['paralelas']], 'Fortalecedor de agarre': [['grip']], 'Lanzamiento de balón medicinal al piso': [['balon']], 'Lanzamiento rotacional de balón medicinal contra la pared': [['balon']], 'Wall ball': [['balon']], 'Zancada con bolsa de arena': [['bolsa']], 'Muscle-up en anillas': [['anillas']], 'Peso muerto con barra hexagonal': [['hexagonal']], 'Rueda abdominal': [['rueda']], 'Saltar la soga': [['soga']], 'Natación continua a ritmo suave': [['pileta']],
  'Curl de bíceps': [['mancuernas'], ['barra'], ['poleaB']], Dominadas: [['dominadas']], 'Extensión de tríceps': [['mancuernas'], ['poleaA']], 'Hip thrust': [['hip'], ['banco', 'barra']], 'Peso muerto': [['plataforma', 'barra'], ['barra'], ['mancuernas'], ['kettlebell']], 'Press con mancuernas': [['mancuernas']], 'Press de banca': [['pressb'], ['rack', 'barra', 'banco']], 'Press militar': [['rack', 'barra'], ['mancuernas']], 'Remo con barra': [['plataforma', 'barra'], ['barra']],
  'Curl de muñeca con barra': [['banco', 'barra']], 'Hip thrust con barra': [['banco', 'barra']], 'Press de banca con agarre cerrado': [['pressb'], ['rack', 'barra', 'banco']], 'Press de banca plano con barra': [['pressb'], ['rack', 'barra', 'banco']], 'Press de banca declinado con barra': [['declinado', 'barra']], 'Press de banca inclinado con barra': [['rack', 'barra', 'bancoi']], 'Press de banca declinado con mancuernas': [['declinado', 'mancuernas']],
  'Fondos entre bancos': [['banco']], 'Hiperextensiones lumbares': [['hiper']], 'Plancha copenhague': [['banco']], 'Subidas al cajón': [['cajon'], ['banco']], 'Saltos al cajón': [['cajon']], 'Flexiones inclinadas': [['banco'], ['cajon']], 'Abdominales en banco inclinado': [['bancoi'], ['declinado']],
  'Curl invertido': [['barra'], ['mancuernas']], 'Elevaciones frontales': [['mancuernas'], ['barra']], 'Caminata del granjero': [['mancuernas'], ['kettlebell']], 'Levantada turca': [['kettlebell'], ['mancuernas']], 'Curl en banco Scott': [['scott', 'barraZ']], 'Press francés con barra Z': [['banco', 'barraZ']], 'Remo al mentón con barra Z': [['barraZ']], 'Remo en T': [['remoT'], ['landmine', 'barra']], 'Remo invertido': [['rack'], ['smith'], ['anillas']],
  Ciclismo: [['calle']], 'Elevación de talones de pie': [['gemP'], []], 'L-sit': [['paralelas'], []],
  'Press de hombros en máquina Smith': [['smith']], 'Sentadilla en máquina Smith': [['smith']], 'Press de banca en máquina Smith': [['smith', 'banco']], 'Dominadas asistidas con banda elástica': [['dominadas', 'banda']], 'Aperturas con banda elástica': [['banda']], 'Caminata lateral con banda': [['banda']], 'Giro ruso': [['colchoneta'], ['mancuernas'], []],
};
/** Lo que no está escrito renglón por renglón sale del equipo que dice BE, si alcanza para saberlo. */
const DE_BE = { Mancuernas: 'mancuernas', Banco: 'banco', 'Banco inclinado': 'bancoi', 'Barra de dominadas': 'dominadas', Colchoneta: 'colchoneta', Kettlebell: 'kettlebell' };
const necesita = (x) => {
  if (NECESITA[x[0]]) return NECESITA[x[0]];
  const l = (x[2] || '').split(', ').filter((t) => t && t !== 'Peso corporal');
  if (!l.length) return SOLO_CUERPO;
  const c = l.map((t) => DE_BE[t]);
  if (c.some((t) => !t)) return null; // No se sabe con qué se hace: no se filtra a ciegas, se dice.
  // El banco es el lugar; las mancuernas se llevan hasta ahí.
  return [c.sort((a, b) => (/^banco/.test(b) ? 1 : 0) - (/^banco/.test(a) ? 1 : 0))];
};
const NECESITA_DE = new Map(EJERCICIOS.map((x) => [x[0], necesita(x)]));

/*
 * Los músculos del cardio que se ve en movimiento: 1, sobre todo; 0,5, acompañan. BE no los tiene cargados: son una propuesta con
 * fuentes (PROPUESTA-MUSCULOS-CARDIO.md) y Elián dio el OK para mostrarlos acá el 24/12/2026.
 * Van aparte del catálogo a propósito: el cardio no se busca, no se cuenta ni se cambia por músculos. Quien busca un ejercicio de
 * cuádriceps no quiere que le ofrezcan la bicicleta.
 */
const MUSCULOS_DEL_CARDIO = {
  'Correr en cinta': { cuadriceps: 1, gemelos: 1, gluteos: 0.5, isquios: 0.5 },
  Caminata: { gemelos: 1, gluteos: 1, cuadriceps: 0.5, isquios: 0.5 },
  'Bicicleta fija': { cuadriceps: 1, gluteos: 0.5, isquios: 0.5, gemelos: 0.5 },
  Elíptico: { cuadriceps: 1, gluteos: 0.5, isquios: 0.5, gemelos: 0.5 },
  Escaladora: { gluteos: 1, cuadriceps: 1, gemelos: 0.5 },
  'Remo ergómetro': { cuadriceps: 1, dorsal: 1, gluteos: 0.5, isquios: 0.5, erectores: 0.5, biceps: 0.5 },
  'Máquina de esquí': { dorsal: 1, triceps: 1, pectoral: 1, 'recto-abdominal': 0.5, oblicuos: 0.5 },
  'Empuje de trineo': { cuadriceps: 1, gluteos: 1, gemelos: 1, isquios: 0.5 },
  // El mismo movimiento que uno de arriba, en otro lugar.
  Correr: { cuadriceps: 1, gemelos: 1, gluteos: 0.5, isquios: 0.5 },
  'Trote en el lugar': { cuadriceps: 1, gemelos: 1, gluteos: 0.5, isquios: 0.5 },
  Ciclismo: { cuadriceps: 1, gluteos: 0.5, isquios: 0.5, gemelos: 0.5 },
  // Estos cuatro (28/12) salen de mirar el movimiento: todavía no tienen fuente en la propuesta.
  'Rodillas arriba': { cuadriceps: 1, gemelos: 0.5, gluteos: 0.5, 'recto-abdominal': 0.5 },
  'Saltar la soga': { gemelos: 1, cuadriceps: 0.5 },
  Burpees: { cuadriceps: 1, pectoral: 1, gluteos: 0.5, triceps: 0.5, deltoides: 0.5, 'recto-abdominal': 0.5 },
  Escaladores: { 'recto-abdominal': 1, oblicuos: 0.5, deltoides: 0.5, cuadriceps: 0.5 },
};
/** Los músculos que se encienden y se nombran en un ejercicio: los de BE y, si no tiene, los del cardio. */
const enciendeDe = (n) => { const z = EJ.get(n)?.[5] ?? {}; return Object.keys(z).length ? z : MUSCULOS_DEL_CARDIO[n] ?? EJERCICIOS_NUEVOS[n]?.z ?? {}; };
const NOMBRE_DE_LO_QUE_DA = { rack: 'un rack', barra: 'una barra', pressb: 'un press de banca', banco: 'un banco', bancoi: 'un banco regulable', declinado: 'un banco declinado', plataforma: 'una plataforma', mancuernas: 'mancuernas', kettlebell: 'kettlebells', barraZ: 'una barra Z', hexagonal: 'una barra hexagonal', landmine: 'un landmine', scott: 'un banco Scott', poleaR: 'una torre de poleas', poleaD: 'dos poleas enfrentadas', poleaA: 'una polea alta', poleaB: 'una polea baja', jalon: 'una polea alta con asiento', remoB: 'una polea baja para remo', prensa: 'una prensa', hack: 'una hack', pendulo: 'un péndulo', ext: 'una máquina de cuádriceps', femA: 'un femoral acostado', femS: 'un femoral sentado', femP: 'un femoral de pie', aduc: 'una de aductores', abduc: 'una de abductores', gemS: 'una de gemelos sentado', gemP: 'una de gemelos de pie', gluteo: 'una patada de glúteo', hip: 'una de hip thrust', smith: 'una Smith', pechoM: 'un press de pecho', contractora: 'una contractora', hombroM: 'un press de hombros', lateralM: 'una de elevación lateral', remoM: 'un remo en máquina', remoT: 'un remo en T', bicepsM: 'una de bíceps', tricepsM: 'una de tríceps', asistidas: 'dominadas asistidas', dominadas: 'una barra de dominadas', paralelas: 'unas paralelas', absM: 'una de abdominales', hiper: 'un banco de hiperextensiones', cinta: 'una cinta', bici: 'una bicicleta', eliptico: 'un elíptico', escaladora: 'una escaladora', remoerg: 'un remo ergómetro', esqui: 'una máquina de esquí', colchoneta: 'una colchoneta', banda: 'bandas', rueda: 'una rueda abdominal', pelota: 'una pelota', soga: 'una soga', grip: 'un fortalecedor de agarre', cajon: 'un cajón', anillas: 'anillas', trineo: 'un trineo', cuerdas: 'cuerdas', balon: 'un balón medicinal', bolsa: 'una bolsa de arena', pileta: 'una pileta', calle: 'la calle' };

