/**
 * «Las revisiones» en la portada (pedido de Elián del 22/12): lo que la persona se lleva de cada revisión. Son las tres
 * salidas reales del informe de una persona de muestra (la presentación, el PDF y una imagen para el teléfono), a la misma
 * altura: cada una crece según su proporción. En el teléfono, la presentación va a lo ancho y las otras dos, a la par.
 */
import type { ReactNode } from 'react';

function Salida({ clase, archivo, ancho, alto, descripcion, children }: { clase: string; archivo: string; ancho: number; alto: number; descripcion: string; children: ReactNode }) {
  return (
    <figure className={`pt-salida pt-salida--${clase}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/presentacion/${archivo}`} width={ancho} height={alto} alt={descripcion} loading="lazy" decoding="async" />
      <figcaption>{children}</figcaption>
    </figure>
  );
}

export function SalidasDeLaRevision() {
  return (
    <div className="pt-salidas">
      <Salida
        clase="presentacion"
        archivo="revision-presentacion.webp"
        ancho={1600}
        alto={900}
        descripcion="Una lámina de la presentación de una revisión de muestra, «El peso y los perímetros, casi iguales»: la figura con sus medidas del 16 de noviembre frente al 12 de octubre, la lista de los cambios y, al lado, la explicación de la profesional para la persona."
      >
        <b>La presentación.</b> Para contársela en la consulta o en una videollamada: un hallazgo por lámina, con tu explicación.
      </Salida>
      <Salida
        clase="pdf"
        archivo="revision-pdf.webp"
        ancho={900}
        alto={1273}
        descripcion="La primera hoja del PDF de la misma revisión: el nombre de la persona, el período, la profesional, un resumen y el primer hallazgo, con la carga, las repeticiones y el RIR del press de banca y tres tramos señalados."
      >
        <b>El PDF.</b> Con tu nombre, para mandárselo.
      </Salida>
      <Salida
        clase="imagen"
        archivo="revision-imagen.webp"
        ancho={600}
        alto={1067}
        descripcion="Una imagen para el teléfono: la fecha de la próxima revisión, 20 de diciembre, «Mantener el plan» y la firma de la profesional, Lic. Julieta Arce."
      >
        <b>Las imágenes.</b> Para su teléfono.
      </Salida>
    </div>
  );
}
