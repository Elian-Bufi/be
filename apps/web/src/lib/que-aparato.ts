/**
 * Desde dónde se abrió un enlace de BE, para ofrecer lo que ahí sirve: en Android, la app; en una computadora, un código para seguir en el
 * teléfono; en un iPhone o un iPad, decir que la app es para Android (ofrecer la descarga o el código no lleva a ningún lado).
 */
export type Aparato = 'android' | 'otro-telefono' | 'computadora';

/** La tablet de Apple se presenta como una Mac: la delata el dedo (`dedos`: `navigator.maxTouchPoints`). */
export function queAparato(agente: string, dedos: number): Aparato {
  if (/Android/i.test(agente)) return 'android';
  if (/iPhone|iPad|iPod|Mobile/i.test(agente) || (/Macintosh/.test(agente) && dedos > 1)) return 'otro-telefono';
  return 'computadora';
}

/** La dirección de una página para seguir en otro aparato: sin la consulta ni el fragmento, que pueden llevar algo de quien la abrió. */
export const direccionParaSeguir = ({ origin, pathname }: { readonly origin: string; readonly pathname: string }): string => origin + pathname;
