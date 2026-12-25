/**
 * «Atrás» y «adelante» del navegador, antes que el enrutador. Los avisos de `popstate` llegan a los que escuchan en la ventana en el orden
 * en que se anotaron, aunque alguno pida ir primero, y el enrutador se anota al arrancar: quien quiera frenarlo tiene que haberse anotado
 * antes. Por eso `SCRIPT_DE_ATRAS` corre en línea en `<head>`, como el de la apariencia. Si nadie cuida la salida, no hace nada.
 */
const QUIEN_LO_CUIDA = '__beAtras';

export const SCRIPT_DE_ATRAS = `addEventListener('popstate',function(e){var c=window.${QUIEN_LO_CUIDA};if(c&&c())e.stopImmediatePropagation();},true);`;

/** `alMoverse` dice, cada vez que el navegador se mueve, si el aviso se frena ahí. */
export function cuidarAtras(alMoverse: () => boolean): void {
  (window as unknown as Record<string, unknown>)[QUIEN_LO_CUIDA] = alMoverse;
}
