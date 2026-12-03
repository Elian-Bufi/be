/**
 * El teléfono de la persona en /pro, según «Ocultar nombres» (TB-05, `nombres-ocultos.ts`): con los nombres ocultos la
 * pantalla se muestra a otros (una clase, una reunión, el tribunal), y el número identifica a la persona tanto como su
 * nombre. Ahí no se ve ni se usa: ni el número, ni «Escribir por WhatsApp», ni «Copiar el número», y el recordatorio por
 * WhatsApp va sin número (`wa.me/?text=`), para elegir el contacto.
 * Lógica pura, sin React: se prueba en Node.
 */
export function telefonoALaVista(telefono: string | null | undefined, nombresOcultos: boolean): string | null {
  return nombresOcultos ? null : (telefono ?? null);
}
