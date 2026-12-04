/**
 * Los pasos de las ayudas por pasos (pedido de Dirección del 2026-12-01; la pieza, `AyudaPorPasos` de `ui.tsx`; la
 * lógica, `ayuda-por-pasos.ts`). Una por cada una de las cinco funciones más usadas: registrar una comida del plan,
 * «Comí algo diferente», registrar una sesión serie por serie, «Quién ve qué» y «Mi evolución».
 *
 * - **Cortos:** de 2 a 3 pasos, con una o dos frases cada uno. Lo largo sigue en la explicación de siempre.
 * - **Con los nombres reales de los botones**, entre «»: salen de las mismas constantes que dibujan las pantallas, así un
 *   cambio de nombre llega también a la ayuda. La prueba (`ayuda-por-pasos.test.ts`) revisa que cada nombre exista.
 * - **Ubican, no califican** (TEST-PRJ-009): ni cumplimiento, ni adherencia, ni rachas, ni puntajes. Lo indicado y lo
 *   registrado se nombran por separado, sin restar uno del otro.
 */
import { COPY_COMPARTIR, COPY_ENTRENAMIENTO_POR_SERIE, COPY_REGISTRO_DE_COMIDAS } from '@be/domain';
import type { PasoDeAyuda } from './ayuda-por-pasos';
import { TEXTOS_DE_LA_VUELTA } from './textos-de-la-vuelta';

const R = COPY_REGISTRO_DE_COMIDAS;
const V = TEXTOS_DE_LA_VUELTA;

/** Los nombres de las vistas de «Mi evolución», como sus pestañas (`antropometria.tsx`). */
export const VISTAS_DE_MI_EVOLUCION = { mapa: 'Mapa corporal', progreso: 'Progreso', indicadores: 'Indicadores' } as const;

/** Los nombres de la fila fija de la sesión sin su número: el botón dice «Terminar serie 2» (`textos-del-descanso.ts`). */
export const ACCIONES_DE_LA_SERIE = { empezar: 'Empezar serie', terminar: 'Terminar serie' } as const;

/** Nutrición · Hoy: registrar una comida del plan. */
export const AYUDA_DE_LA_COMIDA_DEL_PLAN: { readonly titulo: string; readonly pasos: readonly PasoDeAyuda[] } = {
  titulo: 'Cómo registrar una comida',
  pasos: [
    { titulo: 'Elegí la comida', texto: 'Tocá la comida en las fichas de arriba. Si tiene varias opciones, pasalas con las flechas o deslizando: mirar una opción no la registra.' },
    { titulo: 'Registrá lo que comiste', texto: `Tocá «${R.comiEstaOpcion}» y listo: tu profesional ve que comiste esa opción. Si comiste más o menos, contalo en el paso siguiente.` },
    { titulo: 'Completá si querés', texto: `Con «${R.comiLasPorcionesDelPlan}» o «${R.informarOtraCantidad}» contás cuánto comiste, y con «${R.deshacer}» lo volvés atrás. Si comiste otra cosa, usá «${R.comiAlgoDiferente}».` },
  ],
};

/** «Comí algo diferente», con la foto. El botón de guardar lleva el nombre de la comida: «Guardar almuerzo». */
export function ayudaDeLaComidaDiferente(comida: string): { readonly titulo: string; readonly pasos: readonly PasoDeAyuda[] } {
  return {
    titulo: 'Cómo registrar algo diferente',
    pasos: [
      { titulo: 'Sacá o elegí una foto', texto: `Tocá «${R.camara}» o «${R.galeria}». La foto es opcional y privada: la ven vos y el profesional que te acompaña en Nutrición.` },
      { titulo: 'Contá qué comiste', texto: `Escribilo en «${R.queComiste}»; la cantidad aproximada es opcional. Con la foto o con el texto alcanza.` },
      { titulo: 'Guardalo', texto: `Tocá «${R.guardarComida(comida)}». Volvés a «${R.hoy}» con la comida registrada y los macros sin calcular.` },
    ],
  };
}

/**
 * La sesión serie por serie, con el esfuerzo de la notación del plan: en RIR se escribe, en RPE se elige
 * (`esfuerzo-en-la-app.ts`). Sin pedir el esfuerzo de cada serie (DL-202), el paso no lo nombra.
 */
export function pasosDeLaSesion(esfuerzo: 'RIR' | 'RPE' | null): readonly PasoDeAyuda[] {
  const A = ACCIONES_DE_LA_SERIE;
  const delEsfuerzo =
    esfuerzo === 'RIR' ? ` En «RIR», si querés, anotá cuántas repeticiones más podías hacer.` : esfuerzo === 'RPE' ? ` En «RPE», si querés, elegí qué tan cerca del fallo terminaste.` : '';
  return [
    { titulo: 'Un ejercicio a la vez', texto: 'Arriba ves el ejercicio y en qué serie vas. En la tabla, lo planificado aparece en gris: escribí solo lo que hiciste distinto.' },
    { titulo: 'Registrá cada serie', texto: `Tocá «${A.empezar}» al arrancar y «${A.terminar}» al terminar, o tildá su casilla: se registra lo que escribiste y, en lo vacío, lo planificado.${delEsfuerzo}` },
    { titulo: 'Finalizá', texto: `Tocá «${COPY_ENTRENAMIENTO_POR_SERIE.finalizarEntrenamiento}», elegí cómo resultó y confirmá. Si tu plan lo pide, después te pregunta qué tan duro fue, de 0 a 10.` },
  ];
}

/** «Quién ve qué», desde Perfil. */
export const AYUDA_DE_QUIEN_VE_QUE: { readonly titulo: string; readonly pasos: readonly PasoDeAyuda[] } = {
  titulo: 'Cómo decidir quién ve qué',
  pasos: [
    { titulo: 'Tus datos de salud', texto: `Arriba está si autorizaste el tratamiento de tus datos de salud. Se cambia con «${V.cambiarEnPrivacidad}».` },
    { titulo: 'Cada profesional', texto: `Debajo, una tarjeta por profesional con lo que autorizaste. «${V.queIncluye}» lo detalla y «${V.cambiarEnElVinculo}» lleva a cambiarlo.` },
    {
      titulo: 'Compartir o dejar de compartir',
      texto: `Lo que ve de tus otras áreas tiene un interruptor: apagalo para dejar de compartirlo o prendelo para volver a darlo. Si te piden algo, respondé con «${COPY_COMPARTIR.pedidos.si}» o «${COPY_COMPARTIR.pedidos.ahoraNo}».`,
    },
  ],
};

/** «Mi evolución»: las medidas en el tiempo. */
export const AYUDA_DE_MI_EVOLUCION: { readonly titulo: string; readonly pasos: readonly PasoDeAyuda[] } = {
  titulo: 'Cómo ver tu evolución',
  pasos: [
    {
      titulo: 'Elegí qué ver',
      texto: `«${VISTAS_DE_MI_EVOLUCION.mapa}» muestra tus medidas de una toma, «${VISTAS_DE_MI_EVOLUCION.progreso}» qué cambió en cada parte del cuerpo e «${VISTAS_DE_MI_EVOLUCION.indicadores}» los demás datos y resultados.`,
    },
    { titulo: 'Elegí la toma', texto: 'Cada toma es una evaluación, nombrada por su fecha. Si hay varias, tocá una fecha: todas las vistas pasan a esa toma.' },
    { titulo: 'Seguí una medida en el tiempo', texto: `Tocá un sitio de la figura y «Ver su progreso», o una tarjeta de ${VISTAS_DE_MI_EVOLUCION.progreso}, para ver el gráfico con cada medición y su cambio.` },
  ],
};
