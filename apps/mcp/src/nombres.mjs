/**
 * Los nombres con los que BE muestra su catálogo. Son los de `packages/domain`: `test/nombres.test.mjs` los compara contra
 * la fuente, así un nombre que cambia allá y no acá no pasa la prueba.
 */
export const GRUPOS_MUSCULARES = {
  CHEST: 'Pecho',
  BACK: 'Espalda',
  LEGS: 'Piernas',
  SHOULDERS: 'Hombros',
  ARMS: 'Brazos',
  ABS: 'Abdomen',
  CALVES: 'Pantorrillas',
  CARDIO: 'Cardio',
};
export const EQUIPAMIENTOS = {
  BARBELL: 'Barra',
  EZ_BAR: 'Barra Z',
  DUMBBELL: 'Mancuernas',
  KETTLEBELL: 'Kettlebell',
  CABLE: 'Polea',
  MACHINE: 'Máquina',
  BENCH: 'Banco',
  INCLINE_BENCH: 'Banco inclinado',
  PULL_UP_BAR: 'Barra de dominadas',
  BAND: 'Banda elástica',
  MAT: 'Colchoneta',
  SWISS_BALL: 'Pelota suiza',
  BODYWEIGHT: 'Peso corporal',
  OTHER: 'Otro',
};
export const PATRONES = {
  PUSH: 'Empuje',
  PULL: 'Tracción',
  SQUAT: 'Sentadilla',
  HINGE: 'Bisagra',
  LUNGE: 'Zancada',
  CORE: 'Core',
  CARDIO: 'Cardio',
  OTHER: 'Otro',
};
export const ARTICULACIONES = { SINGLE: 'Monoarticular', MULTI: 'Multiarticular' };
export const ZONAS = {
  trapecio: 'Trapecio',
  deltoides: 'Deltoides',
  pectoral: 'Pectoral',
  romboides: 'Romboides',
  dorsal: 'Dorsal ancho',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  antebrazo: 'Antebrazo',
  'recto-abdominal': 'Recto abdominal',
  oblicuos: 'Oblicuos',
  erectores: 'Erectores espinales',
  gluteos: 'Glúteos',
  cuadriceps: 'Cuádriceps',
  aductores: 'Aductores',
  isquios: 'Isquiotibiales',
  tibial: 'Tibial anterior',
  gemelos: 'Gemelos',
};
export const GRUPOS_DE_ALIMENTO = {
  MEAT: 'Carnes',
  FISH: 'Pescados y mariscos',
  EGGS: 'Huevos',
  DAIRY: 'Lácteos',
  GRAINS: 'Cereales, harinas y panificados',
  LEGUMES: 'Legumbres',
  VEGETABLES: 'Verduras y hortalizas',
  FRUITS: 'Frutas',
  FATS: 'Aceites y grasas',
  NUTS: 'Frutos secos y semillas',
  SWEETS: 'Azúcares y dulces',
  DRINKS: 'Bebidas e infusiones',
  OTHER: 'Otros',
};
export const TIPOS_DE_COMIDA = {
  BREAKFAST_OR_SNACK_MEAL: 'Desayuno o merienda',
  LUNCH_OR_DINNER: 'Almuerzo o cena',
  SNACK: 'Snack',
  DESSERT: 'Postre',
  DRINK: 'Bebida o licuado',
};
export const DIVISIONES = {
  FULL_BODY: 'Cuerpo completo',
  UPPER_LOWER: 'Torso y pierna',
  PUSH_PULL_LEGS: 'Empuje, tracción y pierna',
  BODY_PART_SPLIT: 'Por grupo muscular',
};
export const MEDIDAS = { UNIT: 'unidad', TABLESPOON: 'cucharada', CUP: 'taza', PORTION: 'porción' };

/** Del nombre que escribe quien pregunta al código de BE. */
export const codigoDe = (nombres, nombre) => Object.keys(nombres).find((codigo) => nombres[codigo] === nombre);
