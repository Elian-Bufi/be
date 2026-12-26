/**
 * Lo que es de toda la ficha y se abre desde cualquier pestaña, con `useFicha().abrir(…)`: el contexto, pedir información y lo que
 * está en «Más». Lo dibuja el marco (`ventanas.tsx`), así que cualquiera puede ofrecerlo sin saber cómo está hecho.
 */
import type { Area } from '../../lectura';

/** Las partes del contexto, en orden. */
export const VISTAS_DEL_CONTEXTO = ['respuestas', 'notas', 'equipo', 'pedidos', 'cuerpo'] as const;
export type VistaDelContexto = (typeof VISTAS_DEL_CONTEXTO)[number];
export const esVistaDelContexto = (v: string | null): v is VistaDelContexto => VISTAS_DEL_CONTEXTO.some((x) => x === v);

export type QueAbrir =
  /** Sin decir cuál, la última que se miró. */
  | { readonly que: 'contexto'; readonly ver?: VistaDelContexto }
  | { readonly que: 'pedir'; readonly area?: Area }
  /** Cargar por la persona lo que contó en la charla, o corregir lo que se cargó. */
  | { readonly que: 'cargar'; readonly solicitudId: string }
  /** Pedirle que comparta sus hábitos. */
  | { readonly que: 'habitos'; readonly area?: Area }
  | { readonly que: 'nota'; readonly area?: Area; /** A quién, si ya se sabe: su cuenta. */ readonly para?: string; readonly corrige?: NotaQueSeCorrige }
  | { readonly que: 'historia'; readonly area?: Area }
  | { readonly que: 'acceso' }
  | { readonly que: 'whatsapp' }
  | { readonly que: 'recorrido' };

/** Una nota no se edita: se corrige con otra que la cita. */
export interface NotaQueSeCorrige {
  readonly notaId: string;
  readonly area: Area;
  readonly texto: string;
  /** «10 dic». */
  readonly dia: string;
}

/**
 * La puerta de la dirección: `?contexto=pedidos` abre la ficha con esa parte a la vista. Es para llegar desde afuera (un formulario sin
 * responder, en Personas); después, abierto y cerrado no viajan en la dirección, que es de lo que se mira en cada pestaña.
 */
export const EN_LA_DIRECCION = 'contexto';
