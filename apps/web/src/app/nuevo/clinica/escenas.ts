/**
 * Cómo se le explica un resultado a una persona: dónde queda en el cuerpo, qué pasa por dentro y con qué palabras. Cada escena dice
 * también qué no muestra su dibujo y qué conviene no decir. Los números salen de la historia y de las cuentas del dominio.
 */
import { conComa, FUENTES_CLINICAS, redondear, serieDe, type Historia, type IdFuenteClinica, type PuntoDeLaSerie } from '@be/domain/dist/clinica';
import { DEL_HOMBRO, DESPUES_DE_LA_TSH, PERSONA } from './caso';
import type { FuenteALaVista } from './comunes';
import { cuando, filtradoDe, type EnElCuerpo } from './lectura';

export type IdDeEscena = 'filtro' | 'oxigeno' | 'orden' | 'tendon';
/** Una de las veces que se midió: el número del informe y el que usa el dibujo. */
export interface Vez {
  readonly id: string;
  readonly fecha: string;
  /** Como lo escribe el informe. */
  readonly escrito: string;
  readonly dibujo: number;
  /** Solo el tendón: cuánto se corrió la punta, si el estudio lo dice. */
  readonly corrida?: number | null;
}
export interface Escena {
  readonly id: IdDeEscena;
  readonly nombre: string;
  readonly que: string;
  readonly unidad: string;
  readonly cuerpo: EnElCuerpo;
  readonly veces: readonly Vez[];
  /** Lo que se le va diciendo, en orden. */
  readonly cuenta: (esta: Vez, primera: Vez) => readonly string[];
  readonly enCasa: string;
  /** Lo que el dibujo no es. */
  readonly elDibujo: string;
  readonly noDecir: string;
  readonly porQueNo: string;
  readonly preguntale: string;
  readonly fuentes: readonly FuenteALaVista[];
}

/** Cada gramo de hemoglobina lleva hasta 1,34 ml de oxígeno (1,34 a 1,39 según la fuente: se usa el más bajo). */
export const OXIGENO_POR_GRAMO = 1.34;
/** El ancho promedio del tendón, para dibujar la abertura a escala. El de la persona no figura en sus estudios. */
export const ANCHO_DEL_TENDON = 25;

const deBe = (...ids: readonly IdFuenteClinica[]): readonly FuenteALaVista[] => ids.map((id) => ({ texto: `${FUENTES_CLINICAS[id].titulo}. ${FUENTES_CLINICAS[id].quien}, ${FUENTES_CLINICAS[id].anio}`, url: FUENTES_CLINICAS[id].url }));
const vez = (p: PuntoDeLaSerie, decimales: number, dibujo: number): Vez => ({ id: p.hecho.id, fecha: p.fecha, escrito: conComa(p.valor, decimales), dibujo });

export function lasEscenas(historia: Historia): readonly Escena[] {
  const punta = (id: 'creatinina' | 'hemoglobina' | 'tsh') => {
    const s = serieDe(historia, id);
    return [s[0], s.at(-1)].filter((p, i, l): p is PuntoDeLaSerie => p !== undefined && l.indexOf(p) === i);
  };
  return [
    {
      id: 'filtro',
      nombre: 'Cuánto filtran los riñones',
      que: 'Creatinina',
      unidad: 'mg/dl',
      cuerpo: { luz: ['rinones'], foco: ['rinones'], alto: 0.62, giro: Math.PI, dicho: 'Los riñones, desde atrás' },
      veces: punta('creatinina').flatMap((p) => {
        const f = filtradoDe(p);
        return f ? [vez(p, 2, f.numero)] : [];
      }),
      cuenta: (esta, primera) => [
        'Tus riñones están acá: debajo de las costillas, uno a cada lado de la columna.',
        'Adentro tienen filtros muy chiquitos. La sangre pasa por ellos, y lo que sobra se va con el pis.',
        esta === primera ? `En esta fecha filtraban ${esta.dibujo} de cada 100.` : `En el último análisis filtran ${esta.dibujo} de cada 100. En el primero, ${primera.dibujo}.`,
        ...(esta.dibujo >= primera.dibujo ? [] : ['Queremos saber por qué bajó. Para eso se repite el análisis y se mira también la orina.']),
      ],
      enCasa: 'Un colador con algunos agujeros tapados: el agua pasa, pero tarda más.',
      elDibujo: 'Compara con 100 ml por minuto. No cuenta filtros de verdad: cada riñón tiene cerca de un millón. Y un punto apagado no es un filtro perdido.',
      noDecir: 'Tenés los riñones a la mitad.',
      porQueNo: 'Con un solo análisis no alcanza, y la creatinina también cambia con el músculo, la comida y el ejercicio.',
      preguntale: '¿Cómo le contarías a alguien de tu casa lo que hacen los riñones?',
      fuentes: [
        { texto: 'Los riñones y su funcionamiento. NIDDK, Estados Unidos', url: 'https://www.niddk.nih.gov/health-information/informacion-de-la-salud/enfermedades-rinones/rinones-funcionamiento' },
        { texto: 'Prueba de creatinina. MedlinePlus', url: 'https://medlineplus.gov/spanish/pruebas-de-laboratorio/prueba-de-creatinina/' },
        ...deBe('ckdar', 'niddk', 'viarenal'),
      ],
    },
    {
      id: 'oxigeno',
      nombre: 'Cuánto oxígeno lleva la sangre',
      que: 'Hemoglobina',
      unidad: 'g/dl',
      cuerpo: { luz: ['corazon_d', 'corazon_i', 'aorta', 'art_brazos', 'art_piernas', 'art_tronco', 'art_cabeza'], dicho: 'El corazón y las arterias' },
      veces: punta('hemoglobina').map((p) => vez(p, 1, redondear(p.valor * OXIGENO_POR_GRAMO, 1))),
      cuenta: (esta, primera) => [
        'Tu sangre sale del corazón, llega a todo el cuerpo y vuelve.',
        'Los glóbulos rojos llevan el oxígeno. Cada bolita es un mililitro, en medio vaso de sangre: 100 ml.',
        esta === primera ? `En esta fecha podían llevar ${conComa(esta.dibujo, 1)} ml de oxígeno.` : `En el último análisis pueden llevar ${conComa(esta.dibujo, 1)} ml de oxígeno. En el primero, ${conComa(primera.dibujo, 1)}.`,
        ...(esta.dibujo >= primera.dibujo ? [] : ['Es menos, y queremos saber de dónde sale esa baja. Hay varias causas posibles y se buscan con otros análisis.']),
      ],
      enCasa: 'Un reparto con menos camionetas: cada viaje lleva un poco menos.',
      elDibujo: 'Es lo que la sangre puede llevar como máximo. No dice cuánto oxígeno llega a cada lugar ni cómo se siente la persona.',
      noDecir: 'Te falta hierro.',
      porQueNo: 'Puede ser eso, una pérdida de sangre, los riñones u otra cosa. Con este número solo no se sabe.',
      preguntale: '¿En qué momento del día notás que te cansás más?',
      fuentes: [
        { texto: 'Hemoglobina. MedlinePlus', url: 'https://medlineplus.gov/spanish/ency/article/003645.htm' },
        { texto: 'Cada gramo lleva de 1,34 a 1,39 ml de oxígeno. Moustafa y otros, Current Cardiology Reviews, 2016', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4861944/' },
        ...deBe('icsacAnemia'),
      ],
    },
    {
      id: 'orden',
      nombre: 'La orden a la tiroides',
      que: 'TSH',
      unidad: 'mUI/l',
      cuerpo: { luz: ['tiroides', 'hipofisis'], foco: ['tiroides', 'hipofisis'], alto: 0.5, giro: 0.5, dicho: 'La tiroides, en el cuello, y la hipófisis, debajo del cerebro' },
      veces: punta('tsh').map((p) => vez(p, 1, p.valor)),
      cuenta: (esta, primera) => [
        'La tiroides está en el cuello. La hipófisis, debajo del cerebro.',
        'La hipófisis manda una orden, que es la TSH. La tiroides contesta con sus hormonas.',
        'Parece al revés: la orden sube cuando falta hormona y baja cuando sobra.',
        esta === primera ? `En esta fecha la orden era de ${esta.escrito}.` : `En el último análisis, del ${cuando(esta.fecha)}, la orden es de ${esta.escrito}: ${esta.dibujo > primera.dibujo ? 'más fuerte que' : esta.dibujo < primera.dibujo ? 'más suave que' : 'igual que'} en el primero, que fue ${primera.escrito}. ${DESPUES_DE_LA_TSH}`,
      ],
      enCasa: 'El termostato y la estufa: si hace frío, el termostato insiste más.',
      elDibujo: `Hay más puntos cuando la orden es más fuerte. La respuesta va cortada porque a ${PERSONA.nombre} no le midieron T4 libre.`,
      noDecir: 'La tiroides te cambió el peso.',
      porQueNo: 'Este análisis solo no explica un cambio de peso.',
      preguntale: '¿Me contás cómo tomás la pastilla, desde que te levantás?',
      fuentes: [{ texto: 'Examen de TSH. MedlinePlus', url: 'https://medlineplus.gov/spanish/ency/article/003684.htm' }],
    },
    {
      id: 'tendon',
      nombre: 'El tendón del hombro, a escala',
      que: 'Abertura',
      unidad: 'mm',
      cuerpo: { luz: ['m_supraes-'], foco: ['HOMBRO'], alto: 0.6, giro: -2.5, arriba: 0.35, huesos: true, dicho: 'El supraespinoso derecho, desde atrás' },
      veces: DEL_HOMBRO.medidas.map((m) => ({ id: m.hecho, fecha: m.fecha, escrito: conComa(m.mm), dibujo: m.mm, corrida: m.corrida })),
      cuenta: (esta) => [
        'Este músculo pasa por arriba del hombro y ayuda a levantar el brazo.',
        'Termina en un tendón ancho y chato, agarrado al hueso. Lo ves desde arriba.',
        `En este estudio, la abertura mide ${esta.escrito} milímetros.${esta.corrida ? ` La punta se corrió ${esta.corrida} milímetros hacia adentro.` : ''}`,
        DEL_HOMBRO.losOtros,
      ],
      enCasa: 'Una sábana que se soltó de una esquina: el resto sigue tirando.',
      elDibujo: 'La abertura está a escala sobre un tendón de 25 mm, que es un promedio de un estudio; otro, que marcó el borde de otra manera, midió 12,6. El ancho del suyo no figura en los estudios.',
      noDecir: 'La rotura creció de un estudio al otro.',
      porQueNo: 'Una medida es de una ecografía y la otra, de una resonancia: son dos métodos distintos y no se pueden restar.',
      preguntale: '¿Qué es lo primero que querés volver a hacer con ese brazo?',
      fuentes: [
        { texto: 'Problemas del manguito de los rotadores. MedlinePlus', url: 'https://medlineplus.gov/spanish/ency/article/000438.htm' },
        { texto: 'El ancho del tendón, 25 mm. Arthroscopy, 2004', url: 'https://pubmed.ncbi.nlm.nih.gov/15007313/' },
        { texto: 'El ancho del tendón, 12,6 mm. Journal of Bone and Joint Surgery, 2008', url: 'https://pubmed.ncbi.nlm.nih.gov/18451386/' },
      ],
    },
  ];
}
