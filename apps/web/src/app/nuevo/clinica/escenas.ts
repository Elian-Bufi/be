/**
 * Cómo se le explica un resultado a una persona: dónde queda en el cuerpo, qué pasa por dentro y con qué palabras. Cada escena dice
 * también qué no muestra su dibujo y qué conviene no decir. Los números salen de la historia y de las cuentas del dominio.
 *
 * - **BE no promete un estudio que nadie pidió.** Si hay un pedido en la historia, se cuenta; si no, queda como pregunta.
 * - **Lo que un estudio no midió, el dibujo no lo inventa.**
 */
import { conComa, edadEn, filtradoHabitual, loQueQuedoAbierto, losQueCruzan, redondear, serieDe, tandasDePresion, vigentes, type Historia, type IdDeValor, type PermisoDeCruce, type PuntoDeLaSerie } from '@be/domain/dist/clinica';
import { DEL_HOMBRO, DESPUES_DE_LA_TSH, HOY, PERSONA, TOMA } from './caso';
import { PRESION_EN_CASA } from './caso-seguimiento';
import { cuando, ENTERO, escrito, filtradoDe, fuentesDe, SANGRE, TENDON, type EnElCuerpo, type FuenteALaVista, type ValorQueSeMira } from './lectura';
import { permisosDeNora } from './permisos-de-nora';
import { sinAnio } from './seguir';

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
/** Un paso de la explicación contada a pantalla completa: una frase, qué parte del cuerpo se mira y qué hace el dibujo mientras se la lee. */
export interface Paso {
  readonly dice: string;
  /** Sigue a la frase del paso anterior: en la lista van juntas. */
  readonly sigue?: true;
  /** Lo que en la pantalla de atrás va aparte de la lista: con qué se compara en casa, y la pregunta del final. */
  readonly aparte?: 'encasa' | 'pregunta';
  /** Cómo se llama la parte en la que se está: un lugar, o la fecha de lo que se ve. */
  readonly parte: string;
  readonly cuerpo: EnElCuerpo;
  readonly dibujo?: PorAdentro;
}
/** Lo que el dibujo ya puede mostrar, porque ya se dijo. Antes de `numero` no lleva ninguno. */
export type YaDicho = 'numero' | 'promedio' | 'cuenta' | 'abertura' | 'corrida' | 'vuelta' | 'reves' | 'falta' | 'viaje';
export interface PorAdentro {
  readonly vez: Vez;
  /** La otra fecha, que queda marcada al lado. */
  readonly otra: Vez | null;
  readonly con: readonly YaDicho[];
}
/** Los pasos, como la lista de frases de la pantalla de atrás: son las mismas palabras. Lo que va aparte no está en la lista. */
export const enFrases = (pasos: readonly Paso[]): readonly string[] => pasos.filter((p) => !p.aparte).reduce<string[]>((l, p) => (p.sigue ? [...l.slice(0, -1), `${l.at(-1)} ${p.dice}`] : [...l, p.dice]), []);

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
  readonly pasos: (esta: Vez, primera: Vez) => readonly Paso[];
  /** El dibujo, dicho entero: lo que se ve y contra qué se compara. */
  readonly dicho: (esta: Vez, primera: Vez) => string;
}
/** Varias partes del cuerpo que tienen que ver entre sí. No tiene un número ni un dibujo aparte: se mira sobre el cuerpo. */
export interface EscenaDelCuerpo extends Explicacion {
  readonly partes: readonly { readonly id: string; readonly texto: string; readonly cuerpo: EnElCuerpo }[];
  readonly cuenta: readonly string[];
  readonly pasos: readonly Paso[];
}

/** Cada gramo de hemoglobina lleva hasta 1,34 ml de oxígeno (1,34 a 1,39 según la fuente: se usa el más bajo). */
export const OXIGENO_POR_GRAMO = 1.34;
export const UNIDAD_DEL_FILTRADO = 'ml/min/1,73 m²';

const EN_EL_CUERPO = 'En el cuerpo';
const POR_DENTRO = 'Por dentro';
/** Adentro de la tiroides y la hipófisis no se entra: la orden se ve sobre la cabeza y el cuello. */
const LA_ORDEN: EnElCuerpo = { luz: ['tiroides', 'hipofisis'], foco: ['tiroides', 'hipofisis'], alto: 0.36, giro: 0.5, dicho: 'La tiroides, en el cuello, y la hipófisis, debajo del cerebro' };
const LOS_OTROS_TENDONES: EnElCuerpo = { ...TENDON, luz: ['m_infraes-', 'm_subesc-', 'm_redmenor-'], loza: ['m_supraes-', ...TENDON.loza!], alto: 0.3, arriba: 0.35, dicho: 'Los otros tres músculos del hombro' };
/** Lo que va aparte de la lista. Son las palabras que ya están en la escena. */
const enCasa = (dice: string, parte: string, cuerpo: EnElCuerpo, dibujo?: PorAdentro): Paso => ({ dice, aparte: 'encasa', parte, cuerpo, ...(dibujo ? { dibujo } : {}) });
/** La última: el cuerpo entero, y ella la que habla. */
const pregunta = (dice: string, luz: readonly string[]): Paso => ({ dice, aparte: 'pregunta', parte: EN_EL_CUERPO, cuerpo: { ...ENTERO, luz, dicho: 'El cuerpo entero' } });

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
  const RINONES: EnElCuerpo = { luz: ['rinones'], foco: ['rinones'], alto: 0.62, giro: Math.PI, dicho: 'Los riñones, desde atrás' };
  const COMO_CANILLA = 'Como una canilla: lo que se mira es cuánta agua pasa por minuto.';
  const LO_QUE_HACEN = '¿Cómo le contarías a alguien de tu casa lo que hacen los riñones?';
  const pasosDelFiltro = (esta: Vez, primera: Vez): readonly Paso[] => {
    const sola = esta === primera;
    const esMenos = esta.dibujo < primera.dibujo;
    const [sigue, alguien] = loQueSigue(historia, ['creatinina', 'filtrado']);
    const adentro = (vez: Vez, con: readonly YaDicho[], otra: Vez | null = null) => ({ parte: con.length ? cuando(vez.fecha) : POR_DENTRO, cuerpo: RINONES, dibujo: { vez, otra, con } });
    const TODO = ['numero', 'promedio'] as const;
    return [
      { dice: 'Tus riñones están acá: debajo de las costillas, uno a cada lado de la columna.', parte: EN_EL_CUERPO, cuerpo: RINONES },
      { dice: 'La sangre pasa por ellos todo el día. La limpian, y lo que sobra se va con el pis.', ...adentro(esta, []) },
      enCasa(COMO_CANILLA, POR_DENTRO, RINONES, { vez: esta, otra: null, con: [] }),
      { dice: `Con la creatinina se estima cuánta limpian. ${sola ? 'En esta fecha dio' : 'En el último análisis dio'} ${esta.informado} mililitros por minuto.`, ...adentro(esta, ['numero']) },
      ...(esta.habitual ? [{ dice: promedio(esta), sigue: true, ...adentro(esta, TODO) } as const] : []),
      // Si ahora es menos, primero se ve la otra fecha y después cómo queda esta. Si no, las dos a la vez.
      ...(sola ? [] : [{ dice: `La primera vez había dado ${primera.informado}.`, ...(esMenos ? adentro(primera, TODO) : adentro(esta, TODO, primera)) }]),
      ...(sola || !esMenos ? [] : [{ dice: `Ahora es menos. ${sigue}`, sigue: true, ...adentro(esta, TODO, primera) } as const]),
      ...(sola || !esMenos || !alguien ? [] : [{ dice: alguien, sigue: true, parte: EN_EL_CUERPO, cuerpo: RINONES } as const]),
      pregunta(LO_QUE_HACEN, RINONES.luz),
    ];
  };

  const LA_SANGRE: EnElCuerpo = { luz: SANGRE, dicho: 'El corazón y las arterias' };
  const MENOS_CAMIONETAS = 'Un reparto con menos camionetas: cada viaje lleva un poco menos.';
  const CUANDO_TE_CANSAS = '¿En qué momento del día notás que te cansás más?';
  const pasosDelOxigeno = (esta: Vez, primera: Vez): readonly Paso[] => {
    const sola = esta === primera;
    const esMenos = esta.dibujo < primera.dibujo;
    const adentro = (vez: Vez, con: readonly YaDicho[], otra: Vez | null = null) => ({ parte: con.includes('numero') ? cuando(vez.fecha) : POR_DENTRO, cuerpo: LA_SANGRE, dibujo: { vez, otra, con } });
    const TODO = ['cuenta', 'numero'] as const;
    const [sigue, alguien] = loQueSigue(historia, ['hemoglobina']);
    return [
      { dice: 'Tu sangre sale del corazón, llega a todo el cuerpo y vuelve.', parte: EN_EL_CUERPO, cuerpo: { ...LA_SANGRE, recorre: true } },
      { dice: 'Los glóbulos rojos llevan el oxígeno.', ...adentro(esta, []) },
      { dice: 'Cada bolita es un mililitro, en medio vaso de sangre: 100 ml.', sigue: true, ...adentro(esta, ['cuenta']) },
      { dice: `${sola ? 'En esta fecha podían' : 'En el último análisis pueden'} llevar ${conComa(esta.dibujo, 1)} ml de oxígeno.`, ...adentro(esta, TODO) },
      ...(sola ? [] : [{ dice: `En el primero, ${conComa(primera.dibujo, 1)}.`, sigue: true, ...(esMenos ? adentro(primera, TODO) : adentro(esta, TODO, primera)) } as const]),
      ...(sola || !esMenos
        ? []
        : [
            { dice: 'Ahora es menos.', ...adentro(esta, TODO, primera) },
            // Habla de menos: va solo si es menos.
            enCasa(MENOS_CAMIONETAS, cuando(esta.fecha), LA_SANGRE, { vez: esta, otra: primera, con: [...TODO, 'viaje'] }),
            { dice: sigue, sigue: true, ...adentro(esta, TODO, primera) } as const,
            ...(alguien ? [{ dice: alguien, sigue: true, parte: EN_EL_CUERPO, cuerpo: LA_SANGRE } as const] : []),
          ]),
      pregunta(CUANDO_TE_CANSAS, SANGRE),
    ];
  };

  const EL_TERMOSTATO = 'El termostato y la estufa: si hace frío, el termostato insiste más.';
  const COMO_LA_TOMAS = '¿Me contás cómo tomás la pastilla, desde que te levantás?';
  const pasosDeLaOrden = (esta: Vez, primera: Vez): readonly Paso[] => {
    const sola = esta === primera;
    const arriba = (con: readonly YaDicho[], otra: Vez | null = null) => ({ parte: con.includes('numero') ? cuando(esta.fecha) : EN_EL_CUERPO, cuerpo: LA_ORDEN, dibujo: { vez: esta, otra, con } });
    const fuerza = esta.dibujo > primera.dibujo ? 'más fuerte que' : esta.dibujo < primera.dibujo ? 'más suave que' : 'igual que';
    return [
      { dice: 'La tiroides está en el cuello.', parte: EN_EL_CUERPO, cuerpo: { ...LA_ORDEN, luz: ['tiroides'], foco: ['tiroides'], alto: 0.5, dicho: 'La tiroides, en el cuello' } },
      { dice: 'La hipófisis, debajo del cerebro.', sigue: true, parte: EN_EL_CUERPO, cuerpo: LA_ORDEN },
      { dice: 'La hipófisis manda una orden, que es la TSH.', ...arriba([]) },
      { dice: 'La tiroides contesta con sus hormonas.', sigue: true, ...arriba(['vuelta']) },
      enCasa(EL_TERMOSTATO, EN_EL_CUERPO, LA_ORDEN, { vez: esta, otra: null, con: ['vuelta'] }),
      { dice: 'Parece al revés: la orden sube cuando falta hormona y baja cuando sobra.', ...arriba(['vuelta', 'reves']) },
      { dice: sola ? `En esta fecha la orden era de ${esta.escrito}.` : `En el último análisis, del ${cuando(esta.fecha)}, la orden es de ${esta.escrito}.`, ...arriba(['vuelta', 'numero']) },
      ...(sola
        ? []
        : [
            { dice: `Es ${fuerza} en el primero, que fue ${primera.escrito}.`, sigue: true, ...arriba(['vuelta', 'numero'], primera) } as const,
            { dice: DESPUES_DE_LA_TSH, sigue: true, ...arriba(['vuelta', 'numero', 'falta'], primera) } as const,
          ]),
      pregunta(COMO_LA_TOMAS, LA_ORDEN.luz),
    ];
  };

  const UNA_SABANA = 'Una sábana con un tramo descosido del borde: el resto sigue tirando.';
  const LO_PRIMERO = '¿Qué es lo primero que querés volver a hacer con ese brazo?';
  const pasosDelTendon = (esta: Vez): readonly Paso[] => {
    const adentro = (con: readonly YaDicho[]) => ({ parte: con.includes('numero') ? cuando(esta.fecha) : POR_DENTRO, cuerpo: TENDON, dibujo: { vez: esta, otra: null, con } });
    return [
      { dice: 'Este músculo pasa por arriba del hombro y ayuda a levantar el brazo.', parte: EN_EL_CUERPO, cuerpo: TENDON },
      { dice: 'Termina en un tendón ancho y chato, agarrado al hueso.', ...adentro([]) },
      enCasa(UNA_SABANA, POR_DENTRO, TENDON, { vez: esta, otra: null, con: ['abertura'] }),
      { dice: `En este estudio, la abertura mide ${esta.escrito} milímetros.`, ...adentro(['abertura', 'numero']) },
      ...(esta.corrida ? [{ dice: `La punta se corrió ${esta.corrida} milímetros hacia adentro.`, sigue: true, ...adentro(['abertura', 'numero', 'corrida']) } as const] : []),
      // Los otros se encienden solo si el estudio los nombra.
      ...(esta.losOtros ? [{ dice: esta.losOtros, parte: EN_EL_CUERPO, cuerpo: esta.corrida ? LOS_OTROS_TENDONES : { ...LOS_OTROS_TENDONES, luz: [], loza: [...LOS_OTROS_TENDONES.luz, ...LOS_OTROS_TENDONES.loza!] } }] : []),
      pregunta(LO_PRIMERO, TENDON.luz),
    ];
  };
  return [
    {
      id: 'filtro',
      nombre: 'Cuánta sangre limpian los riñones',
      que: 'Creatinina',
      unidad: 'mg/dl',
      cuerpo: RINONES,
      veces: punta('creatinina').flatMap((p): readonly Vez[] => {
        const f = filtradoDe(p);
        const h = filtradoHabitual(edadEn(PERSONA.nacimiento, p.fecha) ?? NaN);
        return f ? [{ ...vez(p, 'creatinina', f.valor), informado: f.texto, habitual: h.ok ? h : null }] : [];
      }),
      pasos: pasosDelFiltro,
      cuenta: (esta, primera) => enFrases(pasosDelFiltro(esta, primera)),
      dicho: (esta, primera) => `En esta fecha, ${esta.informado} ${UNIDAD_DEL_FILTRADO}. ${esta === primera ? '' : `La primera vez, el ${cuando(primera.fecha)}, ${primera.informado}. `}${promedio(esta)}`.trim(),
      enCasa: COMO_CANILLA,
      elDibujo: 'El ancho de la corriente es el número estimado, de los dos riñones juntos y ajustado al tamaño del cuerpo. El promedio es de personas de Estados Unidos y no es un mínimo: hay gente con los riñones sanos por debajo y por encima.',
      noDecir: 'Tenés los riñones a la mitad.',
      porQueNo: 'Con un solo análisis no alcanza, y la creatinina también cambia con el músculo, la comida y el ejercicio.',
      preguntale: LO_QUE_HACEN,
      fuentes: [LOS_RINONES, { texto: 'Prueba de creatinina. MedlinePlus', url: 'https://medlineplus.gov/spanish/pruebas-de-laboratorio/prueba-de-creatinina/' }, ...fuentesDe('ckdar', 'ckdarTope', 'niddk', 'nkfEdad', 'viarenal')],
    },
    {
      id: 'oxigeno',
      nombre: 'Cuánto oxígeno lleva la sangre',
      que: 'Hemoglobina',
      unidad: 'g/dl',
      cuerpo: LA_SANGRE,
      veces: punta('hemoglobina').map((p) => vez(p, 'hemoglobina', redondear(p.valor * OXIGENO_POR_GRAMO, 1))),
      pasos: pasosDelOxigeno,
      cuenta: (esta, primera) => enFrases(pasosDelOxigeno(esta, primera)),
      dicho: (esta, primera) => `${conComa(esta.dibujo, 1)} ml de oxígeno en 100 ml de sangre.${esta === primera ? '' : ` La primera vez, el ${cuando(primera.fecha)}, ${conComa(primera.dibujo, 1)}.`}`,
      enCasa: MENOS_CAMIONETAS,
      elDibujo: 'Es lo que la sangre puede llevar como máximo. No dice cuánto oxígeno llega a cada lugar ni cómo se siente la persona.',
      noDecir: 'Te falta hierro.',
      porQueNo: 'Puede ser eso, una pérdida de sangre, los riñones u otra cosa. Con este número solo no se sabe.',
      preguntale: CUANDO_TE_CANSAS,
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
      pasos: pasosDeLaOrden,
      cuenta: (esta, primera) => enFrases(pasosDeLaOrden(esta, primera)),
      dicho: (esta, primera) => `La orden es de ${esta.escrito} mUI/l.${esta === primera ? '' : ` La primera vez, el ${cuando(primera.fecha)}, ${primera.escrito}.`} La respuesta de la tiroides está sin medir.`,
      enCasa: EL_TERMOSTATO,
      elDibujo: `Hay más puntos cuando la orden es más fuerte. La respuesta va cortada porque en los papeles de ${PERSONA.nombre} no hay T4 libre.`,
      noDecir: 'La tiroides te cambió el peso.',
      porQueNo: 'Este análisis solo no explica un cambio de peso.',
      preguntale: COMO_LA_TOMAS,
      fuentes: [{ texto: 'Examen de TSH. MedlinePlus', url: 'https://medlineplus.gov/spanish/ency/article/003684.htm' }],
    },
    {
      id: 'tendon',
      nombre: 'El tendón del hombro',
      que: 'Abertura',
      unidad: 'mm',
      cuerpo: TENDON,
      veces: DEL_HOMBRO.map((m) => ({ id: m.hecho, fecha: m.fecha, escrito: conComa(m.mm), dibujo: m.mm, corrida: m.corrida, losOtros: m.losOtros })),
      pasos: pasosDelTendon,
      cuenta: (esta) => enFrases(pasosDelTendon(esta)),
      dicho: (esta) => `El tendón, mirado desde arriba. Abertura de ${esta.escrito} mm junto al hueso. ${esta.corrida ? `La punta, corrida ${esta.corrida} mm hacia adentro.` : 'Hasta dónde llega hacia adentro está sin medir.'}`,
      enCasa: UNA_SABANA,
      elDibujo: 'A la misma escala van solo las medidas del informe. El ancho del tendón no figura en ninguno de los dos estudios: por eso sus bordes van cortados. Tampoco dicen en qué parte del borde está la abertura: se la dibujó en el medio. La ecografía da una sola medida y no dice en qué dirección: se dibujó de adelante a atrás.',
      noDecir: 'La rotura creció de un estudio al otro.',
      porQueNo: 'Una medida es de una ecografía y la otra, de una resonancia: son dos métodos distintos y no se pueden restar.',
      preguntale: LO_PRIMERO,
      fuentes: [{ texto: 'Problemas del manguito de los rotadores. MedlinePlus', url: 'https://medlineplus.gov/spanish/ency/article/000438.htm' }],
    },
  ];
}

/** El riñón, la presión y lo que toma, sobre el mismo cuerpo. Dice qué tienen que ver en general; de ella, solo qué coincidió. */
/** Lo último que hay de la presión: de dónde sale y de cuándo es. No dice qué quiere decir ni de qué viene. */
function laPresionQueHay(historia: Historia, permisos: readonly PermisoDeCruce[]): string {
  const t = tandasDePresion(losQueCruzan(permisos, 'presion', PRESION_EN_CASA, HOY)).findLast((x) => x.cuenta.ok);
  const enCasa = t?.cuenta.ok ? `La última presión de casa es un promedio de ${t.cuenta.promedio.alta}/${t.cuenta.promedio.baja}: la anotó ella en BE, del ${sinAnio(t.desde)} al ${cuando(t.hasta)}.` : 'La presión que se toma en casa no la comparte.';
  const c = vigentes(historia).findLast((h) => h.presion);
  return c?.presion ? `${enCasa} En el consultorio fue ${c.presion.alta}/${c.presion.baja}, el ${cuando(c.fecha)}.` : enCasa;
}
export function elConjunto(historia: Historia, permisos: readonly PermisoDeCruce[] = permisosDeNora()): EscenaDelCuerpo {
  const corazon = SANGRE.filter((p) => p !== 'art_cabeza');
  const todo: EnElCuerpo = { luz: [...corazon, 'rinones', 'estomago'], foco: ['corazon_d', 'rinones'], alto: 1.05, giro: 0.35, dicho: 'El corazón, las arterias, el estómago y los riñones' };
  const s = serieDe(historia, 'creatinina').filter((p) => !p.comparador);
  const [a, b] = [s[0], s.at(-1)];
  const de = (droga: string) => TOMA.find((t) => t.nombre === droga);
  const [losartan, ibuprofeno] = [de('Losartán'), de('Ibuprofeno')];
  const RINONES = 'Los riñones';
  const [CORAZON, ARTERIAS, ESTOMAGO] = ['El corazón', 'Las arterias', 'El estómago'];
  const MISMA_CANERIA = 'Una misma cañería: conviene mirar los tres lados juntos.';
  const QUE_TOMAS = '¿Qué tomás cuando te duele, aunque nadie te lo haya preguntado?';
  // El camino: del corazón, por la arteria, a los riñones; de ahí, al estómago. Se ve dónde queda cada cosa, no qué le pasa a ella.
  const elCorazon: EnElCuerpo = { luz: corazon, late: true, foco: ['corazon_d'], alto: 0.42, giro: 0.35, dicho: 'El corazón y las arterias' };
  const lasArterias: EnElCuerpo = { ...elCorazon, alto: 0.95 };
  const losRinones: EnElCuerpo = { luz: ['rinones'], foco: ['rinones'], alto: 0.42, giro: Math.PI, dicho: RINONES };
  const elEstomago: EnElCuerpo = { luz: ['estomago'], foco: ['estomago'], alto: 0.5, giro: 0.35, suave: corazon, dicho: ESTOMAGO };
  // Lo que coincidió en el tiempo se ve cada cosa sola en su lugar, y al final todo parejo: nada sale de nada.
  const sola = (...luz: readonly string[]): EnElCuerpo => ({ ...todo, luz, suave: todo.luz.filter((n) => !luz.includes(n)) });
  const parejo = sola();
  const pasos: readonly Paso[] = [
    { dice: 'El corazón empuja la sangre por las arterias.', parte: CORAZON, cuerpo: elCorazon },
    { dice: 'La presión es la fuerza de ese empuje.', sigue: true, parte: ARTERIAS, cuerpo: lasArterias },
    { dice: 'Esa misma sangre pasa por los riñones.', parte: RINONES, cuerpo: { ...losRinones, luz: ['rinones', 'aorta', 'art_tronco'], late: true, alto: 0.6, dicho: 'Los riñones y las arterias que les llegan' } },
    { dice: 'Ellos ajustan el agua y la sal, y con eso ayudan a manejar la presión.', sigue: true, parte: RINONES, cuerpo: losRinones },
    { dice: 'Lo que tomás entra por el estómago y viaja en la sangre.', parte: ESTOMAGO, cuerpo: elEstomago },
    { dice: 'La mayoría de los remedios sale del cuerpo por los riñones.', sigue: true, parte: RINONES, cuerpo: { ...losRinones, luz: ['rinones', 'ureteres', 'vejiga'], alto: 0.56, dicho: 'Los riñones, los uréteres y la vejiga' } },
    enCasa(MISMA_CANERIA, EN_EL_CUERPO, todo),
    ...(losartan && ibuprofeno
      ? ([
          { dice: 'El losartán es para la presión.', parte: ARTERIAS, cuerpo: lasArterias },
          { dice: 'Su ficha pide controlar el riñón si se toma junto con ibuprofeno.', sigue: true, parte: RINONES, cuerpo: losRinones },
          { dice: 'Por eso, quien te atiende tiene que saber todo lo que tomás, también lo de los días de dolor.', sigue: true, parte: EN_EL_CUERPO, cuerpo: todo },
        ] as const)
      : []),
    ...(a && b && a !== b && losartan && ibuprofeno
      ? ([
          { dice: `En tus papeles, la creatinina pasó de ${escrito('creatinina', a)} a ${escrito('creatinina', b)} entre ${a.fecha.slice(0, 4)} y ${b.fecha.slice(0, 4)}.`, parte: RINONES, cuerpo: { ...sola('rinones'), dicho: RINONES } },
          { dice: `El losartán figura desde ${losartan.desde.slice(0, 4)} y el ibuprofeno, desde ${ibuprofeno.desde.slice(0, 4)}.`, sigue: true, parte: ESTOMAGO, cuerpo: { ...sola('estomago'), dicho: ESTOMAGO } },
          { dice: 'Que coincida no quiere decir que una cosa venga de la otra.', sigue: true, parte: EN_EL_CUERPO, cuerpo: parejo },
        ] as const)
      : []),
    pregunta(QUE_TOMAS, todo.luz),
  ];
  return {
    nombre: 'El riñón, la presión y lo que tomás',
    pasos,
    partes: [
      { id: 'todo', texto: 'Todo junto', cuerpo: todo },
      { id: 'presion', texto: 'La presión', cuerpo: { ...todo, luz: corazon, dicho: 'El corazón y las arterias' } },
      { id: 'rinon', texto: 'El riñón', cuerpo: { ...todo, luz: ['rinones'], dicho: 'Los riñones' } },
      { id: 'remedios', texto: 'Lo que toma', cuerpo: { ...todo, luz: ['estomago', 'rinones'], dicho: 'El estómago, por donde entran, y los riñones, por donde sale la mayoría' } },
    ],
    cuenta: enFrases(pasos),
    enCasa: MISMA_CANERIA,
    elDibujo: `Muestra dónde queda cada cosa, no qué le pasa a ${PERSONA.nombre}. ${laPresionQueHay(historia, permisos)}`,
    noDecir: 'El ibuprofeno te dañó los riñones.',
    porQueNo: 'Que dos cosas coincidan en el tiempo no alcanza para decirlo. Tampoco conviene que cambie algo de lo que toma sin hablarlo con quien se lo indicó.',
    preguntale: QUE_TOMAS,
    fuentes: [
      { texto: 'Presión arterial alta en adultos. MedlinePlus', url: 'https://medlineplus.gov/spanish/ency/article/000468.htm' },
      LOS_RINONES,
      { texto: 'Qué le pasa a un remedio en el cuerpo. NIGMS, Estados Unidos, 2023 (en inglés)', url: 'https://nigms.nih.gov/biobeat/2023/09/what-happens-to-medicine-in-your-body' },
      ...fuentesDe('araAine'),
    ],
  };
}
