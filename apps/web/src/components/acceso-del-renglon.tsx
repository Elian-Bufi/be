'use client';

/**
 * C10 (pedido de Elián, 2/12): el acceso de un renglón título-valor (los de «Estado del seguimiento» y las tarjetas iguales).
 * En lugar de un enlace suelto al final del valor, el renglón entero se toca: el botón cubre el renglón (`::after`), el
 * renglón se resalta al pasar el ratón y muestra el foco del teclado. Sigue diciendo a dónde lleva («Ver plan», «Abrir
 * borrador»), y para el lector de pantalla es **un solo control con el renglón completo**: «Plan activo: versión 3 ·
 * activada el 2 oct. Ver plan».
 *
 * Solo para renglones sin otro control adentro: el que cubre el renglón taparía a los demás.
 */
export function AccesoDelRenglon({ rotulo, valor, accion, onIr }: { rotulo: string; valor: string; accion: string; onIr: () => void }) {
  return (
    <button type="button" className="boton boton--discreto boton--con-flecha acceso-del-renglon" data-navega data-acceso-del-renglon onClick={onIr} aria-label={`${rotulo}: ${valor}. ${accion}`}>
      {accion}
    </button>
  );
}
