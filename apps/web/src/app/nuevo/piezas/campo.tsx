'use client';

/**
 * Lo que se escribe o se marca en la versión nueva.
 * - **`Campo`:** el nombre del dato arriba, siempre a la vista; la ayuda y el error, debajo. Cerca del tope dice cuánto queda:
 *   un texto pegado que no entra entero no se corta en silencio. Si es una cantidad, lleva su unidad adentro del cuadro.
 * - **`Casilla`:** algo que se prende o se apaga. Es una casilla de verdad, dibujada con los colores de BE.
 */
import { useId, type ReactNode, type Ref, type RefObject } from 'react';
import { Icono } from '../../../components/icono';

/** Desde qué parte del tope se empieza a decir cuánto queda. */
const CERCA_DEL_TOPE = 0.8;
/** Un código de dos letras o «8-12» no se cuentan: el lugar que tienen es el que ocupan. */
const SE_CUENTA_DESDE = 10;
const EN_PALABRAS = { g: 'gramos', ml: 'mililitros', kcal: 'kilocalorías', kg: 'kilos', lb: 'libras', cm: 'centímetros', años: 'años', días: 'días', min: 'minutos', km: 'kilómetros', m: 'metros', 'g/kg': 'gramos por kilo' } as const;
export type UnidadDelCampo = keyof typeof EN_PALABRAS;

/** Al escribir no se puede pasar del tope; lo que ya venía escrito, sí, y ahí dice cuánto sobra. */
function cuantoQueda(quedan: number, maximo: number): string {
  if (quedan === 0) return `Llegaste al tope de ${maximo} letras.`;
  const cuantas = Math.abs(quedan);
  if (cuantas === 1) return quedan > 0 ? 'Queda 1 letra.' : 'Sobra 1 letra.';
  return quedan > 0 ? `Quedan ${cuantas} letras.` : `Sobran ${cuantas} letras.`;
}

/** Al entrar a una cantidad queda elegida entera: lo que se escribe la reemplaza. Después del clic, que si no pone el cursor. */
export const elegirTodo = ({ currentTarget: campo }: { readonly currentTarget: HTMLInputElement }): void => {
  const antes = campo.value;
  requestAnimationFrame(() => {
    // Si ya se empezó a escribir, elegirlo haría perder la primera cifra.
    if (document.activeElement === campo && campo.value === antes) campo.select();
  });
};

export function Campo({
  etiqueta,
  opcional = false,
  ayuda = null,
  error = null,
  valor,
  alCambiar,
  alSalir,
  maximo,
  renglones = 1,
  unidad = null,
  soloCifras = false,
  id: pedido,
  referencia,
  deshabilitado = false,
}: {
  etiqueta: ReactNode;
  opcional?: boolean;
  ayuda?: ReactNode;
  error?: string | null;
  valor: string;
  alCambiar: (v: string) => void;
  /** Al soltar el campo: para no marcar un número que se está escribiendo. */
  alSalir?: () => void;
  maximo: number;
  /** Con más de uno, un cuadro que crece con lo escrito. */
  renglones?: number;
  /** Es una cantidad, y en esto. En un teléfono abre el teclado de números. */
  unidad?: UnidadDelCampo | null;
  /** Son solo cifras y no una cantidad: un código. */
  soloCifras?: boolean;
  /** Si hace falta encontrarlo desde afuera. */
  id?: string;
  /** Con varios renglones es el cuadro: tienen en común lo que se le pide, que es el foco. */
  referencia?: Ref<HTMLInputElement> | RefObject<HTMLTextAreaElement | null>;
  /** Mientras se guarda: se lee y no se cambia. No se apaga, porque quien guardó con Enter perdería el foco. */
  deshabilitado?: boolean;
}) {
  const propio = useId();
  const id = pedido ?? propio;
  const quedan = maximo - valor.length;
  const seDice = !unidad && !soloCifras && maximo > SE_CUENTA_DESDE && valor.length >= maximo * CERCA_DEL_TOPE;
  const describen = [error ? `${id}-error` : null, ayuda ? `${id}-ayuda` : null, seDice ? `${id}-quedan` : null].filter(Boolean).join(' ');
  const comunes = {
    id,
    value: valor,
    maxLength: maximo,
    readOnly: deshabilitado,
    autoComplete: 'off',
    'aria-describedby': describen || undefined,
    'aria-invalid': error ? true : undefined,
    onBlur: alSalir,
  } as const;
  const cuadro =
    renglones > 1 ? (
      <textarea {...comunes} ref={referencia as Ref<HTMLTextAreaElement>} rows={renglones} onChange={(e) => alCambiar(e.target.value)} />
    ) : (
      <input {...comunes} ref={referencia as Ref<HTMLInputElement>} type="text" inputMode={unidad ? 'decimal' : soloCifras ? 'numeric' : undefined} onFocus={unidad ? elegirTodo : undefined} onChange={(e) => alCambiar(e.target.value)} />
    );
  return (
    <div className="be-campo">
      <label htmlFor={id}>
        {etiqueta}
        {unidad ? <span className="visualmente-oculto">, en {EN_PALABRAS[unidad]}</span> : null}
        {opcional ? <small> (opcional)</small> : null}
      </label>
      {unidad ? (
        <span className="be-con-unidad">
          {cuadro}
          <i aria-hidden="true">{unidad}</i>
        </span>
      ) : (
        cuadro
      )}
      {error ? (
        <p id={`${id}-error`} className="be-campo__error" role="alert">
          <Icono nombre="aviso" tamano={15} />
          {error}
        </p>
      ) : null}
      {ayuda ? (
        <p id={`${id}-ayuda`} className="be-nota">
          {ayuda}
        </p>
      ) : null}
      {seDice ? (
        <p id={`${id}-quedan`} className="be-nota">
          {cuantoQueda(quedan, maximo)}
        </p>
      ) : null}
    </div>
  );
}

export function Casilla({ marcada, alCambiar, detalle = null, deshabilitada = false, children }: { marcada: boolean; alCambiar: (v: boolean) => void; detalle?: ReactNode; deshabilitada?: boolean; children: ReactNode }) {
  return (
    <label className="be-casilla">
      <input type="checkbox" checked={marcada} disabled={deshabilitada} onChange={(e) => alCambiar(e.target.checked)} />
      <span className="be-casilla__marca" aria-hidden="true">
        <Icono nombre="tilde" tamano={15} />
      </span>
      <span>
        {children}
        {detalle ? <small>{detalle}</small> : null}
      </span>
    </label>
  );
}
