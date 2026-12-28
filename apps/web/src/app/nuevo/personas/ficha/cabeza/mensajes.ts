/**
 * Los mensajes que se ofrecen para escribirle por WhatsApp, sin React (`test/nuevo-ficha-cabeza.test.mjs`). Son un comienzo: se cambian
 * antes de abrirlo. Solo se ofrece el que es verdad hoy, y ninguno lleva un dato de salud ni una cifra: el teléfono lo puede ver otro.
 */
import { diasEntreFechas } from '@be/domain';
import { enlaceParaAbrirLaApp, mensajeDePlanNuevo, mensajeDeRecordatorio } from '../../../../../lib/recordatorio-por-whatsapp';
import { AREA, type Area, type Pendiente } from '../../lectura';

export interface Mensaje {
  readonly clave: string;
  /** Lo que dice la pastilla. */
  readonly texto: string;
  readonly mensaje: string;
}

/** Desde cuántos días sin nada registrado se ofrece recordárselo. */
const DIAS_SIN_REGISTRAR = 3;
/** Hasta cuándo un plan recién activado es una novedad. */
const DIAS_DE_PLAN_NUEVO = 7;
export const esUnPlanNuevo = (activadoEl: string | null | undefined, hoy: string): boolean => typeof activadoEl === 'string' && diasEntreFechas(activadoEl, hoy) <= DIAS_DE_PLAN_NUEVO;

/** «Carolina», de «Carolina R.». Una referencia («Persona · d21da6») no es un nombre: no se saluda a nadie con ella. */
export const nombreDePila = (nombre: string): string | null => (nombre.includes('·') ? null : (nombre.trim().split(/\s+/)[0] ?? null) || null);

const deLaRevision = (area: Area): string => `la revisión de ${AREA[area].nombre}`;

export function mensajesParaEscribirle({
  nombre,
  pendientes,
  ultimos,
  planes = {},
  hoy,
  sitio,
}: {
  nombre: string;
  pendientes: readonly Pendiente[];
  /** El último día con algo registrado de cada área que se ve; `null`, todavía nada. */
  ultimos: Readonly<Partial<Record<'nutricion' | 'entrenamiento', string | null>>>;
  /** El día en que se activó el plan que rige en cada área que se ve. */
  planes?: Readonly<Partial<Record<'nutricion' | 'entrenamiento', string | null>>>;
  hoy: string;
  /** La dirección de este sitio: de ahí sale el enlace que abre la app. */
  sitio: string;
}): Mensaje[] {
  const pila = nombreDePila(nombre);
  const hola = pila ? `Hola, ${pila}` : 'Hola';
  const revision = pendientes.find((p) => p.que === 'vencida' || p.que === 'proxima');
  const formulario = pendientes.find((p) => p.que === 'formulario');
  const sinRegistrar = (['nutricion', 'entrenamiento'] as const).filter((a) => typeof ultimos[a] === 'string' && diasEntreFechas(ultimos[a], hoy) >= DIAS_SIN_REGISTRAR);
  const planNuevo = (['nutricion', 'entrenamiento'] as const).filter((a) => esUnPlanNuevo(planes[a], hoy));
  return [
    ...planNuevo.map((area) => ({
      clave: `plan-${area}`,
      texto: `Su plan nuevo de ${AREA[area].nombre}`,
      mensaje: mensajeDePlanNuevo(area === 'nutricion' ? 'NUTRICION' : 'ENTRENAMIENTO', pila, enlaceParaAbrirLaApp(sitio, area === 'nutricion' ? 'NUTRICION' : 'ENTRENAMIENTO')),
    })),
    { clave: 'saludo', texto: '¿Cómo venís?', mensaje: `${hola}: ¿cómo venís con el plan? Cualquier cosa que quieras cambiar, avisame.` },
    ...(revision ? [{ clave: 'revision', texto: 'Acordar la revisión', mensaje: `${hola}: nos toca ${deLaRevision(revision.area)}. ¿Te queda bien esta semana?` }] : []),
    ...(formulario ? [{ clave: 'formulario', texto: 'El formulario pendiente', mensaje: `${hola}: te quedó un formulario sin responder en BE. Cuando puedas, está en la app: ${enlaceParaAbrirLaApp(sitio)}` }] : []),
    ...sinRegistrar.map((area) => ({
      clave: `registrar-${area}`,
      texto: area === 'nutricion' ? 'Que cargue sus comidas' : 'Que cargue sus sesiones',
      mensaje: mensajeDeRecordatorio(area === 'nutricion' ? 'NUTRICION' : 'ENTRENAMIENTO', pila, enlaceParaAbrirLaApp(sitio, area === 'nutricion' ? 'NUTRICION' : 'ENTRENAMIENTO')),
    })),
  ];
}
