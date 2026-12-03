/**
 * DL-211 (Dirección, 2026-12-02), la parte que faltó: los ejemplos de los vacíos **en la ficha del profesional**: el
 * Resumen de un área que todavía no empezó, el Plan sin ningún plan, los Registros de Nutrición, las Sesiones de
 * Entrenamiento y las Revisiones. Las mismas reglas que `ejemplos.ts`:
 * - **Solo ante un vacío confirmado** (lo decide la pantalla): nunca mientras carga, ante una falla ni sin acceso al área.
 *   «Analizar» y «Patrones» no llevan ejemplo: no dejan rastro de un área sin acceso.
 * - **Los nombres llevan «(ejemplo)» adentro**, y las fechas salen de «hoy».
 * - **Nada califica:** lo que se ve son hechos (qué se registró, cuándo, qué se decidió), sin porcentajes de adherencia, sin
 *   rachas y sin colores que juzguen.
 * Son textos ya armados: cada pantalla los dibuja con sus clases, dentro de `VistaDeEjemplo`, inertes.
 */
import { ETIQUETA_DE_RESULTADO } from './copy-nutricion';
import { conMarcaDeEjemplo, sumarDiasAlDiaCivil } from './ejemplos';
import { duracionEstimadaDeLaSesion, duracionEstimadaEnPalabras } from './lectura-del-plan-de-entrenamiento';

export type AreaDelEjemplo = 'NUTRICION' | 'ENTRENAMIENTO';

/** Lo que va después de «Así se va a ver cuando…», en la ficha. */
export const CUANDO_EN_LA_FICHA = {
  resumenDelArea: 'actives el primer plan y la persona empiece a registrar',
  plan: 'actives el primer plan',
  registros: 'la persona registre sus comidas',
  sesiones: 'la persona registre sus entrenamientos',
  revisiones: 'registres la primera revisión',
} as const;

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'] as const;
/** «2 dic»: el día civil, corto, como en la ficha. */
export const diaCortoDelEjemplo = (fecha: string): string => `${Number(fecha.slice(8, 10))} ${MESES[Number(fecha.slice(5, 7)) - 1]}`;

export interface RenglonDeEjemplo {
  readonly rotulo: string;
  readonly valor: string;
}

/** «Estado del seguimiento» de un área ya en marcha: el plan, la última evaluación, lo registrado y la última revisión. */
export function estadoDelAreaDeEjemplo(area: AreaDelEjemplo, hoy: string): readonly RenglonDeEjemplo[] {
  const activado = diaCortoDelEjemplo(sumarDiasAlDiaCivil(hoy, -21));
  const revision = `${ETIQUETA_DE_RESULTADO.MAINTAIN} · ${diaCortoDelEjemplo(sumarDiasAlDiaCivil(hoy, -7))} · aplicada`;
  if (area === 'NUTRICION') {
    return [
      { rotulo: 'Seguimiento nutricional', valor: 'Abierto' },
      { rotulo: 'Plan activo', valor: `Versión 1 · activada el ${activado}` },
      { rotulo: 'Última evaluación', valor: diaCortoDelEjemplo(sumarDiasAlDiaCivil(hoy, -23)) },
      { rotulo: 'Registros, últimos 7 días', valor: '5 días con comidas registradas' },
      { rotulo: 'Última revisión', valor: revision },
    ];
  }
  return [
    { rotulo: 'Seguimiento', valor: 'Abierto' },
    { rotulo: 'Plan activo', valor: `Activado el ${activado}` },
    { rotulo: 'Última sesión registrada', valor: `${conMarcaDeEjemplo('Piernas A')} · ${diaCortoDelEjemplo(sumarDiasAlDiaCivil(hoy, -1))} · Completa` },
    { rotulo: 'Última revisión', valor: revision },
  ];
}

/** Una comida del plan de Nutrición de ejemplo, con lo que indica. */
export interface ComidaDeEjemplo {
  readonly comida: string;
  readonly indicado: string;
}

/** El plan de Nutrición de ejemplo: un día tipo con sus cuatro comidas. */
export function planDeNutricionDeEjemplo(hoy: string): { readonly encabezado: string; readonly comidas: readonly ComidaDeEjemplo[] } {
  return {
    encabezado: `${conMarcaDeEjemplo('Día de entrenamiento')} · versión 1 · desde el ${diaCortoDelEjemplo(hoy)}`,
    comidas: [
      { comida: 'Desayuno', indicado: 'Yogur con avena y fruta · 1 porción' },
      { comida: 'Almuerzo', indicado: 'Arroz, pollo y verduras · 1 plato' },
      { comida: 'Merienda', indicado: 'Tostadas con queso · 2 unidades' },
      { comida: 'Cena', indicado: 'Pescado con puré de calabaza · 1 plato' },
    ],
  };
}

/** Un ejercicio del plan de Entrenamiento de ejemplo, en el renglón del plan. */
export interface EjercicioDeEjemplo {
  readonly ejercicio: string;
  readonly renglon: string;
}

/**
 * El plan de Entrenamiento de ejemplo: una sesión con tres ejercicios y su duración estimada (E01), con la misma cuenta que
 * el plan de verdad.
 */
export function planDeEntrenamientoDeEjemplo(): { readonly sesion: string; readonly ejercicios: readonly EjercicioDeEjemplo[]; readonly duracion: string | null } {
  const series = (n: number, reps: number, descanso: number) => Array.from({ length: n }, () => ({ repetitions: { value: reps }, restSeconds: descanso }));
  const d = duracionEstimadaDeLaSesion({ prescriptions: [{ sets: series(4, 8, 120) }, { sets: series(3, 10, 90) }, { sets: series(3, 12, 60) }] });
  return {
    sesion: conMarcaDeEjemplo('Piernas A'),
    ejercicios: [
      { ejercicio: 'Sentadilla con barra', renglon: '4 × 8 rep. · RIR 2 · descanso 02:00' },
      { ejercicio: 'Peso muerto rumano', renglon: '3 × 10 rep. · RIR 2 · descanso 01:30' },
      { ejercicio: 'Estocadas con mancuernas', renglon: '3 × 12 rep. · RIR 1 · descanso 01:00' },
    ],
    duracion: d ? duracionEstimadaEnPalabras(d) : null,
  };
}

/** Un día de registros de Nutrición de ejemplo: cada comida, con lo registrado y cómo se informó. */
export interface DiaDeRegistrosDeEjemplo {
  readonly fecha: string;
  readonly comidas: readonly { readonly comida: string; readonly registrado: string; readonly como: string }[];
}

export function registrosDeNutricionDeEjemplo(hoy: string): readonly DiaDeRegistrosDeEjemplo[] {
  return [
    {
      fecha: sumarDiasAlDiaCivil(hoy, -1),
      comidas: [
        { comida: 'Desayuno', registrado: 'Yogur con avena y fruta', como: 'la opción del plan' },
        { comida: 'Almuerzo', registrado: 'Arroz, pollo y verduras', como: 'la opción del plan, con la cantidad' },
        { comida: 'Cena', registrado: conMarcaDeEjemplo('Pizza casera'), como: 'otra comida, con foto' },
      ],
    },
    {
      fecha: sumarDiasAlDiaCivil(hoy, -2),
      comidas: [
        { comida: 'Desayuno', registrado: 'Tostadas con queso', como: 'la opción del plan' },
        { comida: 'Almuerzo', registrado: 'Fideos con salsa y carne', como: 'la opción del plan' },
      ],
    },
  ];
}

/** Una sesión registrada de ejemplo, en la lista de Sesiones. */
export interface SesionRegistradaDeEjemplo {
  readonly fecha: string;
  readonly sesion: string;
  readonly condicion: string;
  readonly series: string;
}

export function sesionesDeEntrenamientoDeEjemplo(hoy: string): readonly SesionRegistradaDeEjemplo[] {
  return [
    { fecha: sumarDiasAlDiaCivil(hoy, -1), sesion: conMarcaDeEjemplo('Piernas A'), condicion: 'Completa', series: '10 de 10 series' },
    { fecha: sumarDiasAlDiaCivil(hoy, -3), sesion: conMarcaDeEjemplo('Torso A'), condicion: 'Completa', series: '12 de 12 series' },
    { fecha: sumarDiasAlDiaCivil(hoy, -6), sesion: conMarcaDeEjemplo('Piernas A'), condicion: 'Con cambios', series: '8 de 10 series' },
  ];
}

/** Una revisión registrada de ejemplo: qué se decidió, cuándo, si se aplicó y la próxima acción. */
export function revisionDeEjemplo(area: AreaDelEjemplo, hoy: string): { readonly encabezado: string; readonly fundamento: string; readonly proximaAccion: string } {
  const fecha = sumarDiasAlDiaCivil(hoy, -7);
  return {
    encabezado: `${ETIQUETA_DE_RESULTADO.MAINTAIN} · ${diaCortoDelEjemplo(fecha)} · aplicada el ${diaCortoDelEjemplo(fecha)}`,
    fundamento:
      area === 'NUTRICION'
        ? conMarcaDeEjemplo('Registró la mayoría de las comidas del plan y contó que las cenas le resultan cómodas')
        : conMarcaDeEjemplo('Hizo las sesiones de la semana con la carga indicada y sin molestias'),
    proximaAccion: area === 'NUTRICION' ? 'Volver a mirar las meriendas en dos semanas.' : 'Subir la carga de la sentadilla en la próxima versión.',
  };
}
