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
  /** Un pedido por dentro: cargarlo con ella en la charla, lo que se cargó y espera que lo confirme, o lo que respondió. */
  | { readonly que: 'cargar'; readonly solicitudId: string }
  /** Pedirle que comparta sus hábitos. */
  | { readonly que: 'habitos'; readonly area?: Area }
  | { readonly que: 'nota'; readonly area?: Area; /** A quién, si ya se sabe: su cuenta. */ readonly para?: string; readonly corrige?: NotaQueSeCorrige }
  | { readonly que: 'historia'; readonly area?: Area }
  | { readonly que: 'acceso' }
  /** Pausar un área, reanudarla o terminarla. */
  | { readonly que: 'vinculo'; readonly area: Area; readonly vinculoId: string }
  | { readonly que: 'whatsapp'; /** La clave del mensaje con el que empieza (`mensajes.ts`). */ readonly con?: string }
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
