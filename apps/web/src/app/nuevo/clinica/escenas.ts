/**
 * Cómo se le explica un resultado a una persona: dónde queda en el cuerpo, qué pasa por dentro y con qué palabras. Cada escena dice
 * también qué no muestra su dibujo y qué conviene no decir. Los números salen de la historia y de las cuentas del dominio.
 *
 * - **BE no promete un estudio que nadie pidió.** Si hay un pedido en la historia, se cuenta; si no, queda como pregunta.
 * - **Lo que un estudio no midió, el dibujo no lo inventa.**
 */
import { conComa, edadEn, filtradoHabitual, loQueQuedoAbierto, redondear, serieDe, type Historia, type IdDeValor, type PuntoDeLaSerie } from '@be/domain/dist/clinica';
import { DEL_HOMBRO, DESPUES_DE_LA_TSH, HOY, PERSONA, TOMA } from './caso';
import { cuando, escrito, filtradoDe, fuentesDe, SANGRE, TENDON, type EnElCuerpo, type FuenteALaVista, type ValorQueSeMira } from './lectura';

export type IdDeEscena = 'filtro' | 'oxigeno' | 'orden' | 'tendon';
/** Una de las veces que se midió: el número del informe y el que usa el dibujo. */
export interface Vez {
  readonly id: string;
  readonly fecha: string;
  /** Como lo escribe el informe. */
  readonly escrito: string;
  readonly dibujo: number;
  /** Solo el filtrado: como se informa («49», «mayor a 90») y el promedio a la edad de ese día. */
  readonly informado?: string;
  readonly habitual?: { readonly promedio: number; readonly edades: string } | null;
  /** Solo el tendón: cuánto se corrió la punta, si el estudio lo dice, y qué dice de los otros tendones. */
  readonly corrida?: number | null;
  readonly losOtros?: string;
}
/**
 * Un paso de la explicación contada a pantalla completa: una frase, y qué hace el dibujo mientras se la lee. `muestra` es el cuerpo
 * entero, el órgano de cerca, o lo de adentro con la fecha de ese número.
 */
export interface Paso {
  readonly dice: string;
  /** Sigue a la frase del paso anterior: en la lista van juntas. */
  readonly sigue?: true;
  readonly muestra: 'entero' | 'organo' | PorAdentro;
}
export interface PorAdentro {
  readonly vez: Vez;
  /** Si ya se dijo el número. Antes de eso el dibujo no lleva ninguno. */
  readonly conNumero: boolean;
  readonly conPromedio: boolean;
  /** La otra fecha, que queda marcada debajo. */
  readonly huella: Vez | null;
}
/** Los pasos, como la lista de frases de la pantalla de atrás: son las mismas palabras. */
export const enFrases = (pasos: readonly Paso[]): readonly string[] => pasos.reduce<string[]>((l, p) => (p.sigue ? [...l.slice(0, -1), `${l.at(-1)} ${p.dice}`] : [...l, p.dice]), []);

/** Lo que tiene toda explicación, con fechas o sin ellas. */
interface Explicacion {
  readonly nombre: string;
  readonly enCasa: string;
  /** Lo que el dibujo no es. */
  readonly elDibujo: string;
  readonly noDecir: string;
  readonly porQueNo: string;
  readonly preguntale: string;
  readonly fuentes: readonly FuenteALaVista[];
}
export interface Escena extends Explicacion {
  readonly id: IdDeEscena;
  readonly que: string;
  readonly unidad: string;
  readonly cuerpo: EnElCuerpo;
  readonly veces: readonly Vez[];
  /** Lo que se le va diciendo, en orden. */
  readonly cuenta: (esta: Vez, primera: Vez) => readonly string[];
  /** Las mismas frases, de a una y con lo que hace el dibujo en cada una. */
  readonly pasos?: (esta: Vez, primera: Vez) => readonly Paso[];
  /** El dibujo, dicho entero: lo que se ve y contra qué se compara. */
  readonly dicho: (esta: Vez, primera: Vez) => string;
}
/** Varias partes del cuerpo que tienen que ver entre sí. No tiene un número ni un dibujo aparte: se mira sobre el cuerpo. */
export interface EscenaDelCuerpo extends Explicacion {
  readonly partes: readonly { readonly id: string; readonly texto: string; readonly cuerpo: EnElCuerpo }[];
  readonly cuenta: readonly string[];
}

/** Cada gramo de hemoglobina lleva hasta 1,34 ml de oxígeno (1,34 a 1,39 según la fuente: se usa el más bajo). */
export const OXIGENO_POR_GRAMO = 1.34;
export const UNIDAD_DEL_FILTRADO = 'ml/min/1,73 m²';

const LOS_RINONES: FuenteALaVista = { texto: 'Los riñones y su funcionamiento. NIDDK, Estados Unidos', url: 'https://www.niddk.nih.gov/health-information/informacion-de-la-salud/enfermedades-rinones/rinones-funcionamiento' };
const vez = (p: PuntoDeLaSerie, id: ValorQueSeMira, dibujo: number): Vez => ({ id: p.hecho.id, fecha: p.fecha, escrito: escrito(id, p), dibujo });

/** Qué se le dice de lo que sigue: lo que está pedido, si lo está; si no, una pregunta para quien la atiende. */
function loQueSigue(historia: Historia, valores: readonly IdDeValor[]): readonly string[] {
  const pedido = loQueQuedoAbierto(historia, HOY).find((a) => a.clase === 'pedido' && a.pedido.mide?.some((v) => valores.includes(v)));
  return pedido?.clase === 'pedido' ? [`Ya está pedido, y falta el resultado: ${pedido.pedido.que.toLowerCase()}.`] : ['Con este número no se sabe por qué.', '¿Conviene mirar algo más? Es una buena pregunta para quien te atiende.'];
}

export function lasEscenas(historia: Historia): readonly Escena[] {
  const punta = (id: 'creatinina' | 'hemoglobina' | 'tsh') => {
    // Un resultado que vino con «<» o «>» no tiene un número para dibujar.
    const s = serieDe(historia, id).filter((p) => !p.comparador);
    return [s[0], s.at(-1)].filter((p, i, l): p is PuntoDeLaSerie => p !== undefined && l.indexOf(p) === i);
  };
  const promedio = (v: Vez) => (v.habitual ? `El promedio de ${v.habitual.edades} es ${v.habitual.promedio}.` : '');
  const pasosDelFiltro = (esta: Vez, primera: Vez): readonly Paso[] => {
    const sola = esta === primera;
    const esMenos = esta.dibujo < primera.dibujo;
    const [sigue, pregunta] = loQueSigue(historia, ['creatinina', 'filtrado']);
    const adentro = (mas: Partial<PorAdentro>): PorAdentro => ({ vez: esta, conNumero: true, conPromedio: true, huella: null, ...mas });
    return [
      { dice: 'Tus riñones están acá: debajo de las costillas, uno a cada lado de la columna.', muestra: 'organo' },
      { dice: 'La sangre pasa por ellos todo el día. La limpian, y lo que sobra se va con el pis.', muestra: adentro({ conNumero: false, conPromedio: false }) },
      { dice: `Con la creatinina se estima cuánta limpian. ${sola ? 'En esta fecha dio' : 'En el último análisis dio'} ${esta.informado} mililitros por minuto.`, muestra: adentro({ conPromedio: false }) },
      ...(esta.habitual ? [{ dice: promedio(esta), sigue: true, muestra: adentro({}) } as const] : []),
      // Si ahora es menos, primero se ve la otra fecha y después cómo queda esta. Si no, las dos a la vez.
      ...(sola ? [] : [{ dice: `La primera vez había dado ${primera.informado}.`, muestra: esMenos ? adentro({ vez: primera }) : adentro({ huella: primera }) }]),
      ...(sola || !esMenos ? [] : [{ dice: `Ahora es menos. ${sigue}`, sigue: true, muestra: adentro({ huella: primera }) } as const]),
      ...(sola || !esMenos || !pregunta ? [] : [{ dice: pregunta, sigue: true, muestra: 'entero' } as const]),
    ];
  };
  return [
    {
      id: 'filtro',
      nombre: 'Cuánta sangre limpian los riñones',
      que: 'Creatinina',
      unidad: 'mg/dl',
      cuerpo: { luz: ['rinones'], foco: ['rinones'], alto: 0.62, giro: Math.PI, dicho: 'Los riñones, desde atrás' },
      veces: punta('creatinina').flatMap((p): readonly Vez[] => {
        const f = filtradoDe(p);
        const h = filtradoHabitual(edadEn(PERSONA.nacimiento, p.fecha) ?? NaN);
        return f ? [{ ...vez(p, 'creatinina', f.valor), informado: f.texto, habitual: h.ok ? h : null }] : [];
      }),
      pasos: pasosDelFiltro,
      cuenta: (esta, primera) => enFrases(pasosDelFiltro(esta, primera)),
      dicho: (esta, primera) => `En esta fecha, ${esta.informado} ${UNIDAD_DEL_FILTRADO}. ${esta === primera ? '' : `La primera vez, el ${cuando(primera.fecha)}, ${primera.informado}. `}${promedio(esta)}`.trim(),
      enCasa: 'Como una canilla: lo que se mira es cuánta agua pasa por minuto.',
      elDibujo: 'El ancho de la corriente es el número estimado, de los dos riñones juntos y ajustado al tamaño del cuerpo. El promedio es de personas de Estados Unidos y no es un mínimo: hay gente con los riñones sanos por debajo y por encima.',
      noDecir: 'Tenés los riñones a la mitad.',
      porQueNo: 'Con un solo análisis no alcanza, y la creatinina también cambia con el músculo, la comida y el ejercicio.',
      preguntale: '¿Cómo le contarías a alguien de tu casa lo que hacen los riñones?',
      fuentes: [LOS_RINONES, { texto: 'Prueba de creatinina. MedlinePlus', url: 'https://medlineplus.gov/spanish/pruebas-de-laboratorio/prueba-de-creatinina/' }, ...fuentesDe('ckdar', 'ckdarTope', 'niddk', 'nkfEdad', 'viarenal')],
    },
    {
      id: 'oxigeno',
      nombre: 'Cuánto oxígeno lleva la sangre',
      que: 'Hemoglobina',
      unidad: 'g/dl',
      cuerpo: { luz: SANGRE, dicho: 'El corazón y las arterias' },
      veces: punta('hemoglobina').map((p) => vez(p, 'hemoglobina', redondear(p.valor * OXIGENO_POR_GRAMO, 1))),
      cuenta: (esta, primera) => [
        'Tu sangre sale del corazón, llega a todo el cuerpo y vuelve.',
        'Los glóbulos rojos llevan el oxígeno. Cada bolita es un mililitro, en medio vaso de sangre: 100 ml.',
        esta === primera ? `En esta fecha podían llevar ${conComa(esta.dibujo, 1)} ml de oxígeno.` : `En el último análisis pueden llevar ${conComa(esta.dibujo, 1)} ml de oxígeno. En el primero, ${conComa(primera.dibujo, 1)}.`,
        ...(esta.dibujo >= primera.dibujo ? [] : [`Ahora es menos. ${loQueSigue(historia, ['hemoglobina']).join(' ')}`]),
      ],
      dicho: (esta, primera) => `${conComa(esta.dibujo, 1)} ml de oxígeno en 100 ml de sangre.${esta === primera ? '' : ` La primera vez, el ${cuando(primera.fecha)}, ${conComa(primera.dibujo, 1)}.`}`,
      enCasa: 'Un reparto con menos camionetas: cada viaje lleva un poco menos.',
      elDibujo: 'Es lo que la sangre puede llevar como máximo. No dice cuánto oxígeno llega a cada lugar ni cómo se siente la persona.',
      noDecir: 'Te falta hierro.',
      porQueNo: 'Puede ser eso, una pérdida de sangre, los riñones u otra cosa. Con este número solo no se sabe.',
      preguntale: '¿En qué momento del día notás que te cansás más?',
      fuentes: [
        { texto: 'Hemoglobina. MedlinePlus', url: 'https://medlineplus.gov/spanish/ency/article/003645.htm' },
        { texto: 'Cada gramo lleva de 1,34 a 1,39 ml de oxígeno. Moustafa y otros, Current Cardiology Reviews, 2016', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4861944/' },
        ...fuentesDe('icsacAnemia'),
      ],
    },
    {
      id: 'orden',
      nombre: 'La orden a la tiroides',
      que: 'TSH',
      unidad: 'mUI/l',
      cuerpo: { luz: ['tiroides', 'hipofisis'], foco: ['tiroides', 'hipofisis'], alto: 0.5, giro: 0.5, dicho: 'La tiroides, en el cuello, y la hipófisis, debajo del cerebro' },
      veces: punta('tsh').map((p) => vez(p, 'tsh', p.valor)),
      cuenta: (esta, primera) => [
        'La tiroides está en el cuello. La hipófisis, debajo del cerebro.',
        'La hipófisis manda una orden, que es la TSH. La tiroides contesta con sus hormonas.',
        'Parece al revés: la orden sube cuando falta hormona y baja cuando sobra.',
        esta === primera ? `En esta fecha la orden era de ${esta.escrito}.` : `En el último análisis, del ${cuando(esta.fecha)}, la orden es de ${esta.escrito}: ${esta.dibujo > primera.dibujo ? 'más fuerte que' : esta.dibujo < primera.dibujo ? 'más suave que' : 'igual que'} en el primero, que fue ${primera.escrito}. ${DESPUES_DE_LA_TSH}`,
      ],
      dicho: (esta, primera) => `La orden es de ${esta.escrito} mUI/l.${esta === primera ? '' : ` La primera vez, el ${cuando(primera.fecha)}, ${primera.escrito}.`} La respuesta de la tiroides está sin medir.`,
      enCasa: 'El termostato y la estufa: si hace frío, el termostato insiste más.',
      elDibujo: `Hay más puntos cuando la orden es más fuerte. La respuesta va cortada porque a ${PERSONA.nombre} no le midieron T4 libre.`,
      noDecir: 'La tiroides te cambió el peso.',
      porQueNo: 'Este análisis solo no explica un cambio de peso.',
      preguntale: '¿Me contás cómo tomás la pastilla, desde que te levantás?',
      fuentes: [{ texto: 'Examen de TSH. MedlinePlus', url: 'https://medlineplus.gov/spanish/ency/article/003684.htm' }],
    },
    {
      id: 'tendon',
      nombre: 'El tendón del hombro',
      que: 'Abertura',
      unidad: 'mm',
      cuerpo: TENDON,
      veces: DEL_HOMBRO.map((m) => ({ id: m.hecho, fecha: m.fecha, escrito: conComa(m.mm), dibujo: m.mm, corrida: m.corrida, losOtros: m.losOtros })),
      cuenta: (esta) => [
        'Este músculo pasa por arriba del hombro y ayuda a levantar el brazo.',
        'Termina en un tendón ancho y chato, agarrado al hueso.',
        `En este estudio, la abertura mide ${esta.escrito} milímetros.${esta.corrida ? ` La punta se corrió ${esta.corrida} milímetros hacia adentro.` : ''}`,
        ...(esta.losOtros ? [esta.losOtros] : []),
      ],
      dicho: (esta) => `El tendón, mirado desde arriba. Abertura de ${esta.escrito} mm junto al hueso. ${esta.corrida ? `La punta, corrida ${esta.corrida} mm hacia adentro.` : 'Hasta dónde llega hacia adentro está sin medir.'}`,
      enCasa: 'Una sábana que se soltó de una esquina: el resto sigue tirando.',
      elDibujo: 'A la misma escala van solo las medidas del informe. El ancho del tendón no figura en ninguno de los dos estudios: por eso sus bordes van cortados. La ecografía da una sola medida y no dice en qué dirección: se dibujó de adelante a atrás.',
      noDecir: 'La rotura creció de un estudio al otro.',
      porQueNo: 'Una medida es de una ecografía y la otra, de una resonancia: son dos métodos distintos y no se pueden restar.',
      preguntale: '¿Qué es lo primero que querés volver a hacer con ese brazo?',
      fuentes: [{ texto: 'Problemas del manguito de los rotadores. MedlinePlus', url: 'https://medlineplus.gov/spanish/ency/article/000438.htm' }],
    },
  ];
}

/** El riñón, la presión y lo que toma, sobre el mismo cuerpo. Dice qué tienen que ver en general; de ella, solo qué coincidió. */
export function elConjunto(historia: Historia): EscenaDelCuerpo {
  const corazon = SANGRE.filter((p) => p !== 'art_cabeza');
  const todo: EnElCuerpo = { luz: [...corazon, 'rinones', 'estomago'], foco: ['corazon_d', 'rinones'], alto: 1.05, giro: 0.35, dicho: 'El corazón, las arterias, el estómago y los riñones' };
  const s = serieDe(historia, 'creatinina').filter((p) => !p.comparador);
  const [a, b] = [s[0], s.at(-1)];
  const de = (droga: string) => TOMA.find((t) => t.nombre === droga);
  const [losartan, ibuprofeno] = [de('Losartán'), de('Ibuprofeno')];
  return {
    nombre: 'El riñón, la presión y lo que tomás',
    partes: [
      { id: 'todo', texto: 'Todo junto', cuerpo: todo },
      { id: 'presion', texto: 'La presión', cuerpo: { ...todo, luz: corazon, dicho: 'El corazón y las arterias' } },
      { id: 'rinon', texto: 'El riñón', cuerpo: { ...todo, luz: ['rinones'], dicho: 'Los riñones' } },
      { id: 'remedios', texto: 'Lo que toma', cuerpo: { ...todo, luz: ['estomago', 'rinones'], dicho: 'El estómago, por donde entran, y los riñones, por donde sale la mayoría' } },
    ],
    cuenta: [
      'El corazón empuja la sangre por las arterias. La presión es la fuerza de ese empuje.',
      'Esa misma sangre pasa por los riñones. Ellos ajustan el agua y la sal, y con eso ayudan a manejar la presión.',
      'Lo que tomás entra por el estómago y viaja en la sangre. La mayoría de los remedios sale del cuerpo por los riñones.',
      ...(losartan && ibuprofeno ? ['El losartán es para la presión. Su ficha pide controlar el riñón si se toma junto con ibuprofeno. Por eso, quien te atiende tiene que saber todo lo que tomás, también lo de los días de dolor.'] : []),
      ...(a && b && a !== b && losartan && ibuprofeno ? [`En tus papeles, la creatinina pasó de ${escrito('creatinina', a)} a ${escrito('creatinina', b)} entre ${a.fecha.slice(0, 4)} y ${b.fecha.slice(0, 4)}. El losartán figura desde ${losartan.desde.slice(0, 4)} y el ibuprofeno, desde ${ibuprofeno.desde.slice(0, 4)}. Que coincida no quiere decir que una cosa venga de la otra.`] : []),
    ],
    enCasa: 'Una misma cañería: conviene mirar los tres lados juntos.',
    elDibujo: `Muestra dónde queda cada cosa, no qué le pasa a ${PERSONA.nombre}. En estos papeles no hay ninguna toma de presión: no se puede decir cómo la tiene.`,
    noDecir: 'El ibuprofeno te dañó los riñones.',
    porQueNo: 'Que dos cosas coincidan en el tiempo no alcanza para decirlo. Tampoco conviene que cambie algo de lo que toma sin hablarlo con quien se lo indicó.',
    preguntale: '¿Qué tomás cuando te duele, aunque nadie te lo haya preguntado?',
    fuentes: [
      { texto: 'Presión arterial alta en adultos. MedlinePlus', url: 'https://medlineplus.gov/spanish/ency/article/000468.htm' },
      LOS_RINONES,
      { texto: 'Qué le pasa a un remedio en el cuerpo. NIGMS, Estados Unidos, 2023 (en inglés)', url: 'https://nigms.nih.gov/biobeat/2023/09/what-happens-to-medicine-in-your-body' },
      ...fuentesDe('araAine'),
    ],
  };
}
